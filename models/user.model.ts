import mongoose, { Schema, type HydratedDocument, type Model } from "mongoose";

// Dominio explícito: 0=ADMIN, 1=USER.
export const USER_ROLES = [0, 1] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = [0, 1] as const; // 0=INACTIVE, 1=ACTIVE
export type UserStatus = (typeof USER_STATUSES)[number];

export const AUTH_PROVIDERS = ["password", "google.com"] as const;
export type AuthProvider = (typeof AUTH_PROVIDERS)[number];

/**
 * Espejo de perfil. Las credenciales viven SOLO en Firebase.
 * NO hay password, hash, salt ni proveedor de contraseñas aquí.
 */
const userSchema = new Schema(
  {
    // Único cuando existe. Se indexa con partialFilterExpression para no
    // romper documentos legacy sin UID durante el backfill.
    firebaseUid: {
      type: String,
      trim: true,
      maxlength: 128,
      // Nullable a propósito: quedan documentos legacy sin UID. La
      // obligatoriedad se aplica en sync-user y, tras el backfill, se puede
      // endurecer a nivel de colección. El índice es único PARCIAL, así que
      // varios documentos sin UID no colisionan.
      default: null,
    },

    // `name` se mantiene por compatibilidad con GraphQL y renames locales.
    name: { type: String, required: true, trim: true, maxlength: 120 },

    // Espejo del claim `name` de Firebase.
    displayName: { type: String, trim: true, maxlength: 120, default: null },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },

    photoURL: { type: String, trim: true, maxlength: 2048, default: null },

    provider: {
      type: String,
      enum: AUTH_PROVIDERS as unknown as string[],
      default: "password",
    },

    emailVerified: { type: Boolean, default: false },
    lastLogin: { type: Date, default: null },

    role: {
      type: Number,
      required: true,
      default: 1,
      enum: {
        values: USER_ROLES as unknown as number[],
        message: `role must be one of ${USER_ROLES.join(", ")}`,
      },
    },

    status: {
      type: Number,
      required: true,
      default: 1,
      enum: {
        values: USER_STATUSES as unknown as number[],
        message: `status must be one of ${USER_STATUSES.join(", ")}`,
      },
    },
  },
  { timestamps: true },
);

// Unique parcial: solo indexa firebaseUid de tipo string. Los documentos
// legacy (null/ausente) no colisionan entre sí.
userSchema.index(
  { firebaseUid: 1 },
  {
    unique: true,
    partialFilterExpression: { firebaseUid: { $type: "string" } },
    name: "uniq_firebase_uid",
  },
);

export type UserRaw = {
  firebaseUid?: string | null;
  name: string;
  displayName?: string | null;
  email: string;
  photoURL?: string | null;
  provider?: AuthProvider;
  emailVerified?: boolean;
  lastLogin?: Date | null;
  role?: UserRole;
  status?: UserStatus;
  createdAt?: Date;
  updatedAt?: Date;
};

export type UserDocument = HydratedDocument<UserRaw>;

const User: Model<UserRaw> =
  (mongoose.models.User as Model<UserRaw> | undefined) ??
  (mongoose.model("User", userSchema) as unknown as Model<UserRaw>);

export default User;
