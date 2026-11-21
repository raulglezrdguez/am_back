import type { NextFunction, Request, Response } from "express";

import {
  isFirebaseInitialized,
  requireFirebaseAuth,
} from "../config/firebase.ts";
import { serviceUnavailable } from "../errors/appError.ts";
import User from "../models/user.model.ts";
import { logger, sanitizeError } from "./logger.ts";
import {
  isFirebaseAuthError,
  mapFirebaseAuthError,
} from "../utils/firebaseErrors.ts";
import { fail } from "../utils/response.ts";

const BEARER_RE = /^Bearer[ ]+([^\s]+)$/i;

export const extractBearerToken = (req: Request): string | null => {
  const header = req.headers.authorization;
  if (typeof header !== "string") return null;

  const match = BEARER_RE.exec(header.trim());
  return match?.[1] ?? null;
};

const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction,
  token: string,
) => {
  let decoded;

  try {
    // checkRevoked=true: rechaza tokens de sesiones revocadas (logout) y de
    // usuarios deshabilitados. Coste: una llamada extra a Firebase por request.
    decoded = await requireFirebaseAuth().verifyIdToken(token, true);
  } catch (err) {
    const mapped = mapFirebaseAuthError(err);

    req.log?.warn(
      {
        requestId: req.id,
        firebaseCode: isFirebaseAuthError(err) ? "auth_error" : "unknown",
        statusCode: mapped.status,
      },
      "firebase_token_rejected",
    );

    if (mapped.status >= 500) {
      req.log?.error(
        { err: sanitizeError(err), requestId: req.id },
        "firebase_auth_unavailable",
      );
    }

    return fail(res, mapped.status, mapped.message, mapped.code);
  }

  req.firebaseUser = decoded;

  // El perfil puede no existir todavía (flujo: signIn → sync-user → /me).
  try {
    const dbUser = await User.findOne({ firebaseUid: decoded.uid });
    req.dbUser = dbUser;
    req.user = dbUser
      ? {
          id: String(dbUser._id),
          name: dbUser.name,
          email: dbUser.email,
          role: dbUser.role ?? 1,
          status: dbUser.status ?? 1,
        }
      : null;
  } catch (err) {
    logger.error(
      { err: sanitizeError(err), requestId: req.id },
      "firebase_auth_user_lookup_failed",
    );
    return next(serviceUnavailable("User profile temporarily unavailable"));
  }

  return next();
};

/**
 * Middleware obligatorio para /me y /logout.
 *
 * Diferencias deliberadas con middlewares/auth.ts (legacy GraphQL):
 * - NO exige email verificado: sync-user y /me deben funcionar antes de
 *   verificar el email.
 * - NO auto-provisiona usuarios.
 * - Busca por firebaseUid, nunca por email.
 */
export async function firebaseAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (!isFirebaseInitialized()) {
    return fail(
      res,
      503,
      "Authentication service unavailable",
      "AUTH_BACKEND_UNAVAILABLE",
    );
  }

  const token = extractBearerToken(req);

  if (!token) {
    return fail(res, 401, "Missing authentication token", "UNAUTHENTICATED");
  }

  return authenticate(req, res, next, token);
}

/**
 * Para endpoints que aceptan token opcional (email-verification-requested).
 * Sin token → anónimo. Con token inválido → 401 (el cliente debe refrescar).
 */
export async function optionalFirebaseAuth(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const token = extractBearerToken(req);

  if (!token) {
    req.firebaseUser = null;
    req.dbUser = null;
    req.user = null;
    return next();
  }

  return firebaseAuth(req, res, next);
}
