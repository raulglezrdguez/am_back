import type { NextFunction, Request, Response } from "express";

import { AUTH_REVOKE_ON_LOGOUT } from "../../config/index.ts";
import { requireFirebaseAuth } from "../../config/firebase.ts";
import { AppError } from "../../errors/appError.ts";
import { extractBearerToken } from "../../middlewares/firebaseAuth.middleware.ts";
import { logger, sanitizeError } from "../../middlewares/logger.ts";
import {
  findUserForEmailVerification,
  findUserForPasswordReset,
  syncUserFromToken,
  toPublicUser,
} from "../../services/auth.service.ts";
import {
  isFirebaseAuthError,
  mapFirebaseAuthError,
} from "../../utils/firebaseErrors.ts";
import { logActivity } from "../../utils/logActivity.ts";
import { fail, ok } from "../../utils/response.ts";

const GENERIC_RESET_MESSAGE =
  "If the email is registered, you will receive instructions in your inbox.";

const GENERIC_VERIFICATION_MESSAGE =
  "If the account exists, the client will send a verification email.";

const handleAuthError = (err: unknown, res: Response, next: NextFunction) => {
  // Errores de dominio ya seguros (mensaje pensado para el cliente).
  if (err instanceof AppError) {
    return fail(res, err.statusCode, err.message, err.code);
  }

  // Firebase: mapeado sin filtrar detalles internos.
  if (isFirebaseAuthError(err)) {
    const mapped = mapFirebaseAuthError(err);
    return fail(res, mapped.status, mapped.message, mapped.code);
  }

  // Mongo/desconocido: al handler global (500 genérico, con errorId).
  return next(err);
};

/**
 * POST /api/auth/sync-user
 *
 * ÚNICO endpoint de entrada tras autenticarse en el cliente. Cubre:
 *   - Registro con email/password (createUserWithEmailAndPassword)
 *   - Login con email/password (signInWithEmailAndPassword)
 *   - Login con Google (signInWithPopup + GoogleAuthProvider)
 *
 * En los tres casos el cliente obtiene un ID token; el backend no ve
 * contraseñas ni credenciales OAuth. El proveedor real se lee de
 * `decodedToken.firebase.sign_in_provider`, nunca del body.
 *
 * Acepta el token en `{ idToken }` o en `Authorization: Bearer`. Se
 * recomienda la cabecera para evitar que proxies logueen el body.
 */
export const syncUser = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const bodyToken =
      typeof req.body?.idToken === "string" ? req.body.idToken : null;
    const idToken = bodyToken ?? extractBearerToken(req);

    if (!idToken) {
      return fail(res, 400, "idToken is required", "BAD_USER_INPUT");
    }

    const result = await syncUserFromToken(idToken);

    await logActivity({
      firebaseUid: result.user.firebaseUid,
      userId: result.user._id,
      action: result.action,
      provider: result.user.provider,
      req,
      metadata: result.linked ? { linked: true } : undefined,
    });

    return ok(
      res,
      toPublicUser(result.user),
      result.created ? "User registered" : "User synced",
      result.created ? 201 : 200,
    );
  } catch (err) {
    return handleAuthError(err, res, next);
  }
};

/**
 * POST /api/auth/logout
 *
 * Revoca refresh tokens (todas las sesiones) y registra actividad.
 *
 * Trade-off de revokeRefreshTokens:
 *   + Invalida la sesión en TODOS los dispositivos.
 *   + Con verifyIdToken(token, true), el ID token actual deja de valer en la
 *     siguiente petición (no hay que esperar 1 h).
 *   - Cierra también la sesión en otros dispositivos, que puede no ser lo
 *     deseado. Se controla con AUTH_REVOKE_ON_LOGOUT.
 *   - Añade una llamada a Firebase. Si falla, devolvemos 503 para no mentir
 *     al cliente diciendo que la sesión quedó revocada.
 */
export const logout = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const firebaseUser = req.firebaseUser;

    if (!firebaseUser) {
      return fail(res, 401, "Missing authentication token", "UNAUTHENTICATED");
    }

    if (AUTH_REVOKE_ON_LOGOUT) {
      try {
        await requireFirebaseAuth().revokeRefreshTokens(firebaseUser.uid);
      } catch (err) {
        const code =
          typeof err === "object" && err !== null
            ? (err as { code?: unknown }).code
            : null;

        // Usuario ya borrado: logout idempotente.
        if (code !== "auth/user-not-found") {
          req.log?.error(
            { err: sanitizeError(err), requestId: req.id },
            "logout_revoke_failed",
          );
          return fail(
            res,
            503,
            "Could not revoke session",
            "AUTH_BACKEND_UNAVAILABLE",
          );
        }
      }
    }

    await logActivity({
      firebaseUid: firebaseUser.uid,
      userId: req.dbUser?._id ?? null,
      action: "logout",
      provider: firebaseUser.firebase?.sign_in_provider ?? null,
      req,
    });

    return ok(res, null, "Signed out");
  } catch (err) {
    return handleAuthError(err, res, next);
  }
};

/**
 * POST /api/auth/forgot-password
 *
 * NO envía emails y NO genera links. El cliente llama a
 * sendPasswordResetEmail(auth, email). Aquí solo se registra la INTENCIÓN
 * para auditoría, y solo si el usuario existe en Mongo.
 *
 * Seguridad:
 * - Respuesta 200 genérica SIEMPRE (no se filtra existencia).
 * - La consulta a Mongo ocurre DESPUÉS de responder, para no filtrar por
 *   timing.
 * - No se guarda el email en activity_logs.
 * - 400 solo por formato inválido (lo aplica el validador).
 */
export const forgotPassword = (req: Request, res: Response) => {
  const email = String(req.body.email).trim().toLowerCase();

  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    success: true,
    data: null,
    message: GENERIC_RESET_MESSAGE,
  });

  // Best-effort: si Mongo falla, la respuesta ya se envió y no se filtra nada.
  setImmediate(() => {
    void (async () => {
      try {
        const user = await findUserForPasswordReset(email);
        if (!user) return;

        await logActivity({
          firebaseUid: user.firebaseUid,
          userId: user._id,
          action: "password_reset_requested",
          provider: user.provider,
          req,
          metadata: { source: "api" },
        });
      } catch (err) {
        logger.warn(
          { err: sanitizeError(err), requestId: req.id },
          "password_reset_audit_failed",
        );
      }
    })();
  });
};

/**
 * POST /api/auth/email-verification-requested
 *
 * NO envía email. El cliente llama a sendEmailVerification(user).
 * Si hay token, se usa SIEMPRE su email (no se confía en el body).
 * Respuesta genérica para no filtrar existencia.
 */
export const emailVerificationRequested = (req: Request, res: Response) => {
  const firebaseUser = req.firebaseUser;
  const email = firebaseUser?.email ?? req.body?.email ?? "";

  if (!email) {
    return fail(
      res,
      400,
      "email is required when no bearer token is provided",
      "BAD_USER_INPUT",
    );
  }

  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({
    success: true,
    data: null,
    message: GENERIC_VERIFICATION_MESSAGE,
  });

  setImmediate(() => {
    void (async () => {
      try {
        const user = await findUserForEmailVerification({
          firebaseUid: firebaseUser?.uid ?? null,
          email: firebaseUser ? null : email,
        });
        if (!user) return;

        await logActivity({
          firebaseUid: user.firebaseUid,
          userId: user._id,
          action: "email_verification_requested",
          provider: user.provider,
          req,
        });
      } catch (err) {
        logger.warn(
          { err: sanitizeError(err), requestId: req.id },
          "email_verification_audit_failed",
        );
      }
    })();
  });
};

/**
 * GET /api/auth/me
 *
 * Devuelve el espejo de Mongo. Si el usuario aún no se ha sincronizado
 * (token válido pero sin documento), 404 con instrucción explícita.
 */
export const me = (req: Request, res: Response) => {
  if (!req.dbUser) {
    return fail(
      res,
      404,
      "User profile not synchronized. Call POST /api/auth/sync-user first.",
      "USER_NOT_SYNCED",
    );
  }

  return ok(res, toPublicUser(req.dbUser), "OK");
};
