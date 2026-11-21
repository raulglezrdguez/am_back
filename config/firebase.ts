import admin from "firebase-admin";
import type { Auth, DecodedIdToken } from "firebase-admin/auth";

import {
  FIREBASE_CLIENT_EMAIL,
  FIREBASE_PRIVATE_KEY,
  FIREBASE_PROJECT_ID,
  FIREBASE_SERVICE_ACCOUNT,
  NODE_ENV,
} from "./index.ts";
import { logger, sanitizeError } from "../middlewares/logger.ts";
import { serviceUnavailable } from "../errors/appError.ts";

/**
 * Inicialización única de Firebase Admin.
 *
 * Fuente de credenciales, por orden:
 *   1. FIREBASE_SERVICE_ACCOUNT (JSON crudo o base64; formato histórico).
 *   2. FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY.
 *
 * `getApps()` / `admin.apps` evitan doble inicialización si otro módulo
 * (health, tests, futuros workers) importa este fichero varias veces.
 *
 * En NODE_ENV=test NO se inicializa: los tests deben mockear este módulo.
 */
let initError: string | null = null;

const parseServiceAccount = (): admin.ServiceAccount | null => {
  if (FIREBASE_SERVICE_ACCOUNT) {
    const value = FIREBASE_SERVICE_ACCOUNT.trim();
    // Base64 no contiene "{", así que es un discriminador seguro.
    const json = value.startsWith("{")
      ? value
      : Buffer.from(value, "base64").toString("utf8");

    return JSON.parse(json) as admin.ServiceAccount;
  }

  if (FIREBASE_PROJECT_ID && FIREBASE_CLIENT_EMAIL && FIREBASE_PRIVATE_KEY) {
    return {
      projectId: FIREBASE_PROJECT_ID,
      clientEmail: FIREBASE_CLIENT_EMAIL,
      // Algunos gestores guardan "\n" literales en lugar de saltos reales.
      privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    };
  }

  return null;
};

if (NODE_ENV !== "test" && admin.apps.length === 0) {
  try {
    const serviceAccount = parseServiceAccount();

    if (!serviceAccount) {
      initError = "missing_service_account";
      logger.error("firebase_service_account_missing");
    } else {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
      logger.info("firebase_admin_initialized");
    }
  } catch (err) {
    // No matar el proceso aquí: en dev se permite arrancar degradado.
    // En producción, AUTH_FIREBASE_REQUIRED hace el fail-fast en index.ts.
    initError = "invalid_service_account";
    logger.error(
      { err: sanitizeError(err) },
      "firebase_service_account_invalid",
    );
  }
}

export const firebaseApp = admin.apps[0] ?? null;

export const isFirebaseInitialized = (): boolean => admin.apps.length > 0;

/**
 * Puede ser null si faltan credenciales. Los endpoints deben usar
 * requireFirebaseAuth() para devolver 503 en lugar de un 500.
 */
export const auth: Auth | null = isFirebaseInitialized() ? admin.auth() : null;

export const requireFirebaseAuth = (): Auth => {
  if (!auth) throw serviceUnavailable("Service temporarily unavailable");
  return auth;
};

export const getFirebaseInitError = (): string | null => initError;

export type FirebaseDecodedToken = DecodedIdToken;

// Compatibilidad con imports existentes (`import admin from ...`).
export default admin;
