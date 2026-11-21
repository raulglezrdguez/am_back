import { Types } from "mongoose";
import type { Request } from "express";

import ActivityLog, {
  type ActivityAction,
} from "../models/activityLog.model.ts";
import { logger, sanitizeError } from "../middlewares/logger.ts";

export type LogActivityInput = {
  firebaseUid?: string | null;
  userId?: string | Types.ObjectId | null;
  action: ActivityAction;
  provider?: string | null;
  req?: Request | null;
  metadata?: Record<string, unknown>;
};

const MAX_METADATA_KEYS = 12;
const MAX_STRING = 128;
const KEY_RE = /^[a-zA-Z][a-zA-Z0-9_]{0,39}$/;

/**
 * Solo primitivas, claves seguras y strings truncados. Evita que un
 * `metadata` libre se convierta en un vertedero de PII o en una inyección
 * de operadores Mongo (claves con "." o "$").
 */
const sanitizeMetadata = (
  metadata: Record<string, unknown> = {},
): Record<string, string | number | boolean | null> => {
  const clean: Record<string, string | number | boolean | null> = {};

  for (const [key, value] of Object.entries(metadata).slice(
    0,
    MAX_METADATA_KEYS,
  )) {
    if (!KEY_RE.test(key)) continue;

    if (value === null) {
      clean[key] = null;
    } else if (typeof value === "string") {
      clean[key] = value.slice(0, MAX_STRING);
    } else if (typeof value === "number" && Number.isFinite(value)) {
      clean[key] = value;
    } else if (typeof value === "boolean") {
      clean[key] = value;
    }
  }

  return clean;
};

const normalizeUserId = (
  value: string | Types.ObjectId | null | undefined,
): Types.ObjectId | null => {
  if (value instanceof Types.ObjectId) return value;
  if (typeof value === "string" && Types.ObjectId.isValid(value)) {
    return new Types.ObjectId(value);
  }
  return null;
};

/**
 * Escritura best-effort. NUNCA lanza: un fallo de activity_logs no puede
 * tumbar un login/logout. El fallo se registra para alertar.
 */
export async function logActivity(input: LogActivityInput): Promise<void> {
  try {
    const req = input.req;

    await ActivityLog.create({
      firebaseUid: input.firebaseUid ?? null,
      userId: normalizeUserId(input.userId),
      action: input.action,
      provider: input.provider ?? null,
      ip: req?.ip ? req.ip.slice(0, 45) : null,
      userAgent:
        typeof req?.headers["user-agent"] === "string"
          ? req.headers["user-agent"].slice(0, 256)
          : null,
      metadata: sanitizeMetadata(input.metadata),
    });
  } catch (err) {
    logger.warn(
      {
        err: sanitizeError(err),
        action: input.action,
        requestId: input.req?.id,
      },
      "activity_log_write_failed",
    );
  }
}
