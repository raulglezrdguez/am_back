import type { Request, Response, NextFunction } from "express";
import { Types } from "mongoose";

import { NODE_ENV } from "../config/index.ts";
import User from "../models/user.model.ts";
import adminFirebase from "../config/admin.firebase.ts";
import type { DecodedIdToken } from "firebase-admin/auth";

import { logger, sanitizeError } from "./logger.ts";
import {
  writeAuditEvent,
  type AuditContext,
} from "../services/audit.service.ts";
import { serviceUnavailable } from "../errors/appError.ts";

const auditContext = (req: Request): AuditContext => ({
  requestId: req.id,
  userId: req.user?.id ?? null,
  userRole: req.user?.role ?? null,
  ip: req.ip ?? null,
  userAgent: req.headers["user-agent"]?.slice(0, 256) ?? null,
});

const auditAuth = (
  req: Request,
  event: Parameters<typeof writeAuditEvent>[0],
) => {
  // Auth no debe bloquearse si la auditoría falla; se alerta por métrica/log.
  void writeAuditEvent(event, auditContext(req), { failClosed: false }).catch(
    () => undefined,
  );
};

type FirebaseFailureReason =
  | "TOKEN_REVOKED"
  | "SESSION_COOKIE_REVOKED"
  | "INVALID_TOKEN"
  | "AUTH_BACKEND_UNAVAILABLE";

type FirebaseTokenResult =
  | {
      user: DecodedIdToken;
      reason?: undefined;
      tokenType: "id_token" | "session_cookie";
    }
  | {
      user: null;
      reason: FirebaseFailureReason;
      tokenType: "id_token" | "session_cookie";
    };

const isAuthTokenError = (code: unknown) =>
  typeof code === "string" && code.startsWith("auth/");

const verifyFirebaseToken = async (
  token: string,
): Promise<FirebaseTokenResult> => {
  try {
    // checkRevoked = true: rechaza tokens de usuarios deshabilitados o sesiones revocadas
    const user = await adminFirebase.auth().verifyIdToken(token, true);
    return { user, tokenType: "id_token" };
  } catch (idTokenError: any) {
    // Si el token fue revocado explícitamente, no intentes session cookie
    if (idTokenError?.code === "auth/id-token-revoked") {
      return { user: null, reason: "TOKEN_REVOKED", tokenType: "id_token" };
    }

    try {
      // checkRevoked = true para session cookies también
      const user = await adminFirebase.auth().verifySessionCookie(token, true);
      return { user, tokenType: "session_cookie" };
    } catch (sessionError: any) {
      if (!isAuthTokenError(sessionError?.code)) {
        return {
          user: null,
          reason: "AUTH_BACKEND_UNAVAILABLE",
          tokenType: "session_cookie",
        };
      }

      return {
        user: null,
        reason:
          sessionError?.code === "auth/session-cookie-revoked"
            ? "SESSION_COOKIE_REVOKED"
            : "INVALID_TOKEN",
        tokenType: "session_cookie",
      };
    }
  }
};

/**
 * Seam de autenticación SOLO para tests.
 *
 * Los tests de integración no pueden obtener ID tokens reales de Firebase sin
 * red ni credenciales. En lugar de reintroducir `jsonwebtoken`, aceptamos
 * `Bearer test:<objectId>` y resolvemos el usuario en Mongo. Es imposible en
 * producción: el bloque está detrás de `NODE_ENV === "test"` y en cualquier
 * otro entorno `test:` se trata como token inválido.
 */
const isTestAuthSeamEnabled = () =>
  NODE_ENV === "test" && process.env.AUTH_TEST_SEAM === "1";

const testUserFromToken = async (token: string) => {
  if (!token.startsWith("test:")) return null;

  const id = token.slice("test:".length);
  if (!Types.ObjectId.isValid(id)) return null;

  const dbUser = await User.findOne({ _id: id, status: 1 }).lean();
  if (!dbUser) return null;

  return {
    id: String(dbUser._id),
    name: dbUser.name,
    email: dbUser.email,
    role: dbUser.role ?? 1,
    status: dbUser.status ?? 1,
  };
};

/**
 * Resuelve el usuario de aplicación a partir del token de Firebase.
 * Si no existe, lo auto-provisiona (lo crea) en la base de datos.
 */
const resolveDbUser = async (firebaseUser: DecodedIdToken) => {
  // 1. Buscar por UID de Firebase
  let dbUser = await User.findOne({ firebaseUid: firebaseUser.uid }).lean();

  // 2. Si no existe, intentar buscar por email (legacy)
  if (!dbUser && firebaseUser.email_verified && firebaseUser.email) {
    dbUser = await User.findOne({
      email: firebaseUser.email,
      firebaseUid: null,
    }).lean();

    // Si lo encontramos por email, actualizamos con el UID de Firebase
    if (dbUser) {
      await User.updateOne(
        { _id: dbUser._id },
        { $set: { firebaseUid: firebaseUser.uid } },
      );
      dbUser.firebaseUid = firebaseUser.uid; // Actualizar objeto local
    }
  }

  // 3. Si aún no existe, CREARLO (Auto-provisionamiento)
  if (!dbUser) {
    // Extraer nombre y datos de Firebase
    const displayName =
      firebaseUser.name || firebaseUser.email?.split("@")[0] || "Usuario";

    const newUser = await User.create({
      firebaseUid: firebaseUser.uid,
      name: displayName,
      displayName: firebaseUser.name || null,
      email: firebaseUser.email!,
      photoURL: firebaseUser.picture || null,
      provider:
        firebaseUser.firebase?.sign_in_provider === "google.com"
          ? "google.com"
          : "password",
      emailVerified: firebaseUser.email_verified,
      lastLogin: new Date(),
      role: 1, // USER por defecto
      status: 1, // ACTIVE por defecto
    });

    // Devolvemos el documento recién creado en formato plano
    return newUser.toObject();
  }

  // 4. Si ya existía, actualizar el lastLogin y datos que puedan haber cambiado
  await User.updateOne(
    { _id: dbUser._id },
    {
      $set: {
        lastLogin: new Date(),
        ...(firebaseUser.name && { displayName: firebaseUser.name }),
        ...(firebaseUser.picture && { photoURL: firebaseUser.picture }),
      },
    },
  );

  return dbUser;
};

export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if ((global as any).__TEST_TEAR_DOWN__) {
    return res.status(503).end(); // servidor cerrado
  }

  const header = req.headers.authorization || req.headers.Authorization;

  if (
    !header ||
    Array.isArray(header) ||
    (!header.startsWith("Bearer ") && !header.startsWith("bearer "))
  ) {
    req.user = null; // sin token → anónimo
    return next();
  }

  const token = header.split(" ")[1];

  try {
    if (isTestAuthSeamEnabled()) {
      // En tests no se llama a Firebase ni se aceptan JWT locales.
      // El flag AUTH_TEST_SEAM lo define jest.config.cjs; sin él, ni siquiera
      // con NODE_ENV=test se aceptan tokens `test:`.
      req.user = await testUserFromToken(token);
      return next();
    }

    // Verificar token de Firebase si es un token de Firebase
    const firebaseResult = await verifyFirebaseToken(token);

    if (firebaseResult.reason === "AUTH_BACKEND_UNAVAILABLE") {
      auditAuth(req, {
        operation: "auth.unexpected",
        operationType: "system",
        resourceType: "Auth",
        result: "error",
        reason: "AUTH_BACKEND_UNAVAILABLE",
        metadata: { method: "firebase" },
      });
      return next(serviceUnavailable());
    }

    if (!firebaseResult.user) {
      // Un único evento, con el motivo específico del fallo.
      auditAuth(req, {
        operation: "auth.token",
        operationType: "system",
        resourceType: "Auth",
        result: "denied",
        reason: firebaseResult.reason,
        metadata: {
          method: "firebase",
          tokenType: firebaseResult.tokenType,
        },
      });
      req.user = null;
      return next();
    }

    const firebaseUser = firebaseResult.user;

    // bloquear cualquier operación con email no verificado
    if (!firebaseUser.email_verified) {
      // Email no verificado: NO loguear el email
      auditAuth(req, {
        operation: "auth.email",
        operationType: "system",
        resourceType: "Auth",
        result: "denied",
        reason: "EMAIL_UNVERIFIED",
        metadata: { method: "firebase", emailVerified: false },
      });
      req.user = null;
      return next();
    }

    const dbUser = await resolveDbUser(firebaseUser);

    if (!dbUser) {
      // Perfil no sincronizado: el cliente debe llamar a POST /api/auth/sync-user.
      auditAuth(req, {
        operation: "auth.firebase.profile",
        operationType: "system",
        resourceType: "Auth",
        result: "denied",
        reason: "PROFILE_NOT_SYNCED",
        metadata: { method: "firebase" },
      });
      req.user = null;
      return next();
    }

    if (dbUser.status === 1) {
      req.user = {
        id: String(dbUser._id),
        name: dbUser.name,
        email: dbUser.email,
        role: dbUser.role ?? 1,
        status: dbUser.status ?? 1,
      };
    } else {
      // Usuario inactivo
      auditAuth(req, {
        operation: "auth.user",
        operationType: "system",
        resourceType: "User",
        resourceId: String(dbUser._id),
        result: "denied",
        reason: "USER_INACTIVE",
        metadata: { method: "firebase" },
      });
      req.user = null;
    }

    next();
  } catch (err) {
    logger.error({ err: sanitizeError(err) }, "auth_unexpected_failure");
    auditAuth(req, {
      operation: "auth.unexpected",
      operationType: "system",
      resourceType: "Auth",
      result: "error",
      reason: "AUTH_PIPELINE_ERROR",
      metadata: { method: "unknown" },
    });
    return next(serviceUnavailable());
  }
}
