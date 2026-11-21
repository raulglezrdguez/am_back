import type { ErrorCode } from "../errors/errorCatalog.ts";

export type FirebaseErrorMapping = {
  status: number;
  code: ErrorCode;
  message: string;
};

const INVALID_TOKEN: FirebaseErrorMapping = {
  status: 401,
  code: "AUTH_TOKEN_INVALID",
  message: "Invalid authentication token",
};

const BACKEND_UNAVAILABLE: FirebaseErrorMapping = {
  status: 503,
  code: "AUTH_BACKEND_UNAVAILABLE",
  message: "Authentication service unavailable",
};

/**
 * Regla de oro: un fallo de infraestructura NUNCA se traduce a 401.
 * Un 401 hace que el cliente cierre sesión; un 503 permite reintentar.
 */
const BY_CODE: Record<string, FirebaseErrorMapping> = {
  "auth/id-token-expired": {
    status: 401,
    code: "AUTH_TOKEN_EXPIRED",
    message: "Authentication token expired",
  },
  "auth/id-token-revoked": {
    status: 401,
    code: "AUTH_TOKEN_REVOKED",
    message: "Authentication session revoked",
  },
  "auth/session-cookie-revoked": {
    status: 401,
    code: "AUTH_TOKEN_REVOKED",
    message: "Authentication session revoked",
  },
  "auth/invalid-id-token": INVALID_TOKEN,
  "auth/argument-error": INVALID_TOKEN,
  "auth/invalid-argument": INVALID_TOKEN,
  "auth/user-not-found": INVALID_TOKEN,
  "auth/user-disabled": {
    status: 403,
    code: "AUTH_USER_DISABLED",
    message: "User account disabled",
  },
  "auth/insufficient-permission": BACKEND_UNAVAILABLE,
  "auth/internal-error": BACKEND_UNAVAILABLE,
  "auth/network-request-failed": BACKEND_UNAVAILABLE,
  "auth/project-not-found": BACKEND_UNAVAILABLE,
  "auth/certificate-fetch-failed": BACKEND_UNAVAILABLE,
  "auth/quota-exceeded": BACKEND_UNAVAILABLE,
};

export const getFirebaseErrorCode = (err: unknown): string | null => {
  if (!err || typeof err !== "object") return null;
  const code = (err as { code?: unknown }).code;
  return typeof code === "string" ? code : null;
};

export const isFirebaseAuthError = (err: unknown): boolean => {
  const code = getFirebaseErrorCode(err);
  return code !== null && code.startsWith("auth/");
};

export const mapFirebaseAuthError = (err: unknown): FirebaseErrorMapping => {
  const code = getFirebaseErrorCode(err);

  if (code && BY_CODE[code]) return BY_CODE[code];

  // Token/credencial desconocido: 401.
  if (code && /token|credential|session-cookie/i.test(code)) {
    return INVALID_TOKEN;
  }

  // Cualquier otro auth/* (o error no reconocido) es infraestructura.
  return BACKEND_UNAVAILABLE;
};
