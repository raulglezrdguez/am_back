/**
 * Compatibilidad histórica.
 *
 * La inicialización canónica vive en config/firebase.ts. Este módulo se
 * mantiene para no tocar health.controller.ts ni middlewares/auth.ts, y
 * evita una doble inicialización.
 */
export {
  default,
  auth,
  firebaseApp,
  isFirebaseInitialized,
  getFirebaseInitError,
  requireFirebaseAuth,
  type FirebaseDecodedToken,
} from "./firebase.ts";
