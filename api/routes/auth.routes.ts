import { Router } from "express";

import * as controller from "../controllers/auth.controller.ts";
import {
  emailBodySchema,
  emailVerificationBodySchema,
  syncUserBodySchema,
  validateBody,
} from "../validators/auth.validator.ts";
import {
  firebaseAuth,
  optionalFirebaseAuth,
} from "../../middlewares/firebaseAuth.middleware.ts";
import { createAuthRateLimit } from "../../middlewares/rateLimit.ts";

/**
 * Factory, no router a nivel de módulo: se invoca desde createServer()
 * DESPUÉS de conectar Redis, para que el rate limit use el store compartido.
 */
export function createAuthRouter() {
  const router = Router();

  const syncLimiter = createAuthRateLimit({
    prefix: "sync",
    windowMs: 60_000,
    limit: 30,
  });

  const emailLimiter = createAuthRateLimit({
    prefix: "email",
    windowMs: 15 * 60_000,
    limit: 5,
  });

  // Nunca cachear respuestas de autenticación.
  router.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  router.post(
    "/sync-user",
    syncLimiter,
    validateBody(syncUserBodySchema),
    controller.syncUser,
  );

  router.post("/logout", firebaseAuth, controller.logout);

  router.post(
    "/forgot-password",
    emailLimiter,
    validateBody(emailBodySchema),
    controller.forgotPassword,
  );

  router.post(
    "/email-verification-requested",
    optionalFirebaseAuth,
    validateBody(emailVerificationBodySchema),
    controller.emailVerificationRequested,
  );

  router.get("/me", firebaseAuth, controller.me);

  return router;
}
