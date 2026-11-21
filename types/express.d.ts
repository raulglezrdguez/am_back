import type { Logger } from "pino";
import type { DecodedIdToken } from "firebase-admin/auth";

import type { User } from "./user.d.ts";
import type { UserDocument } from "../models/user.model.ts";

declare global {
  namespace Express {
    interface Request {
      id: string;
      log: Logger;

      // Usuario "de aplicación" (compatibilidad con GraphQL/logger).
      user?: User | null;

      // Token de Firebase verificado por firebaseAuth.middleware.ts.
      firebaseUser?: DecodedIdToken | null;

      // Espejo en Mongo; null si aún no se ha llamado a sync-user.
      dbUser?: UserDocument | null;
    }
  }
}

export {};
