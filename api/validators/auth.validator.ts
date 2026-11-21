import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

import { fail } from "../../utils/response.ts";

const emailSchema = z.string().trim().toLowerCase().email().max(254);

export const syncUserBodySchema = z
  .object({
    // Opcional si el token viene en Authorization: Bearer.
    idToken: z.string().trim().min(20).max(8192).optional(),
  })
  .strict();

export const emailBodySchema = z
  .object({
    email: emailSchema,
  })
  .strict();

export const emailVerificationBodySchema = z
  .object({
    email: emailSchema.optional(),
  })
  .strict();

/**
 * Valida y reemplaza req.body por el resultado tipado/normalizado.
 * No devuelve valores recibidos en el error (evita reflejar PII).
 */
export const validateBody =
  (schema: z.ZodType) => (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body ?? {});

    if (!result.success) {
      return fail(
        res,
        400,
        "Invalid input",
        "BAD_USER_INPUT",
        result.error.issues.slice(0, 10).map((issue) => ({
          field: issue.path.join(".") || "_root",
          code: issue.code,
        })),
      );
    }

    req.body = result.data;
    return next();
  };
