import { Types } from "mongoose";

/**
 * Token de test: `Bearer test:<objectId>`.
 *
 * `middlewares/auth.ts` lo resuelve contra Mongo SOLO cuando
 * NODE_ENV === "test". No sustituye a Firebase en producción; evita tener
 * que firmar JWT locales (jsonwebtoken) en los tests de integración.
 */
export const testToken = (id: string | Types.ObjectId): string =>
  `test:${String(id)}`;
