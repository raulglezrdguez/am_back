import mongoose from "mongoose";

import { AUTH_ACTIVITY_TTL_DAYS } from "../config/index.ts";

export const ACTIVITY_ACTIONS = [
  "register",
  "login",
  "login_google",
  "logout",
  "password_reset_requested",
  "email_verification_requested",
  "profile_update",
] as const;

export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

const activityLogSchema = new mongoose.Schema(
  {
    firebaseUid: {
      type: String,
      trim: true,
      maxlength: 128,
      // Nullable: usuarios legacy sin UID y solicitudes anónimas.
      default: null,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    action: {
      type: String,
      required: true,
      enum: ACTIVITY_ACTIONS as unknown as string[],
    },
    provider: { type: String, trim: true, maxlength: 32, default: null },
    ip: { type: String, trim: true, maxlength: 45, default: null },
    userAgent: { type: String, trim: true, maxlength: 256, default: null },
    // Mixed deliberado, pero logActivity() solo acepta primitivas y limita
    // claves/longitud. Nunca guardar email, nombre, token ni PHI aquí.
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    createdAt: { type: Date, default: Date.now },
  },
  {
    collection: "activity_logs",
    versionKey: false,
    timestamps: false,
    strict: "throw",
  },
);

// En producción los índices se crean con scripts/migrate-auth-indexes.js.
activityLogSchema.set("autoIndex", process.env.NODE_ENV !== "production");

activityLogSchema.index(
  { firebaseUid: 1, createdAt: -1 },
  { name: "activity_firebaseUid_createdAt" },
);
activityLogSchema.index(
  { userId: 1, createdAt: -1 },
  { name: "activity_userId_createdAt" },
);

// TTL: retención de datos personales (IP/userAgent). El índice TTL también
// sirve como índice de createdAt para rangos.
activityLogSchema.index(
  { createdAt: 1 },
  {
    expireAfterSeconds: AUTH_ACTIVITY_TTL_DAYS * 24 * 60 * 60,
    name: "ttl_activity_createdAt",
  },
);

const ActivityLog =
  (mongoose.models.ActivityLog as mongoose.Model<any>) ??
  mongoose.model("ActivityLog", activityLogSchema);

export default ActivityLog;
