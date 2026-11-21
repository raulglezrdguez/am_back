import type { DecodedIdToken } from "firebase-admin/auth";

import User, {
  AUTH_PROVIDERS,
  type AuthProvider,
  type UserDocument,
} from "../models/user.model.ts";
import { requireFirebaseAuth } from "../config/firebase.ts";
import { AppError, badInput, conflict } from "../errors/appError.ts";

const ALLOWED_PROVIDERS = new Set<string>(AUTH_PROVIDERS);

const normalizeEmail = (value?: string | null): string =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

/** Elimina caracteres de control y limita longitud. No escapa HTML. */
const cleanText = (value: unknown, max: number): string =>
  typeof value === "string"
    ? value
        .replace(/[\u0000-\u001f\u007f]/g, "")
        .trim()
        .slice(0, max)
    : "";

/** Solo HTTPS: evita javascript:, data: y pixels HTTP. */
const safePhotoURL = (value: unknown): string | null => {
  if (typeof value !== "string" || value.trim() === "") return null;

  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString().slice(0, 2048) : null;
  } catch {
    return null;
  }
};

const isDuplicateKey = (err: unknown): boolean =>
  typeof err === "object" &&
  err !== null &&
  (err as { code?: unknown }).code === 11000;

const displayNameFrom = (decoded: DecodedIdToken, email: string): string =>
  cleanText(decoded.name, 120) || cleanText(email.split("@")[0], 120) || "User";

export const resolveProvider = (decoded: DecodedIdToken): AuthProvider => {
  const provider = decoded.firebase?.sign_in_provider;

  if (typeof provider === "string" && ALLOWED_PROVIDERS.has(provider)) {
    return provider as AuthProvider;
  }

  // phone, anonymous, custom, etc.: no soportados por este producto.
  throw new AppError(
    "AUTH_PROVIDER_UNSUPPORTED",
    "Authentication provider not supported",
  );
};

type Profile = {
  email: string;
  displayName: string;
  photoURL: string | null;
  provider: AuthProvider;
  emailVerified: boolean;
  lastLogin: Date;
};

const profileFromToken = (
  decoded: DecodedIdToken,
  provider: AuthProvider,
  email: string,
  now: Date,
): Profile => ({
  email,
  displayName: displayNameFrom(decoded, email),
  photoURL: safePhotoURL(decoded.picture),
  provider,
  emailVerified: decoded.email_verified === true,
  lastLogin: now,
});

const applyProfile = (
  user: UserDocument,
  profile: Profile,
  isNew: boolean,
): void => {
  user.email = profile.email;
  user.displayName = profile.displayName;

  // No pisar un nombre editado localmente por un admin.
  if (isNew || !user.name) user.name = profile.displayName;

  user.photoURL = profile.photoURL;
  user.provider = profile.provider;
  user.emailVerified = profile.emailVerified;
  user.lastLogin = profile.lastLogin;
};

export type SyncUserResult = {
  user: UserDocument;
  created: boolean;
  linked: boolean;
  action: "register" | "login" | "login_google";
};

/**
 * Punto único de sincronización Firebase → Mongo.
 *
 * - Verifica el ID token con checkRevoked=true.
 * - El proveedor sale de `decodedToken.firebase.sign_in_provider`.
 * - Upsert por `firebaseUid`.
 * - Si no existe por UID pero sí por email (usuario legacy), enlaza SOLO si
 *   el email está verificado. Nunca sobrescribe un UID existente.
 * - Tolera carreras (dos sync simultáneos) mediante la unique parcial y
 *   relectura tras E11000.
 */
export const syncUserFromToken = async (
  idToken: string,
): Promise<SyncUserResult> => {
  const decoded = await requireFirebaseAuth().verifyIdToken(idToken, true);
  const provider = resolveProvider(decoded);
  const email = normalizeEmail(decoded.email);

  if (!email) {
    throw badInput("Invalid input");
  }

  const now = new Date();
  const profile = profileFromToken(decoded, provider, email, now);

  // 1. Camino normal: ya está sincronizado.
  const existing = await User.findOne({ firebaseUid: decoded.uid });
  if (existing) {
    applyProfile(existing, profile, false);

    try {
      await existing.save();
    } catch (err) {
      if (isDuplicateKey(err)) throw conflict("Conflict");
      throw err;
    }

    return {
      user: existing,
      created: false,
      linked: false,
      action: provider === "google.com" ? "login_google" : "login",
    };
  }

  // 2. Usuario legacy (sin firebaseUid) o colisión de email.
  const byEmail = await User.findOne({ email });
  if (byEmail) {
    if (byEmail.firebaseUid && byEmail.firebaseUid !== decoded.uid) {
      // El email ya pertenece a otra identidad de Firebase.
      throw conflict("Conflict");
    }

    // Seguridad: solo se enlaza una cuenta existente si Firebase confirma
    // que el usuario controla el email. Sin esto hay account takeover.
    if (decoded.email_verified !== true) {
      throw new AppError(
        "AUTH_EMAIL_NOT_VERIFIED",
        "Verify your email before linking this account",
      );
    }

    byEmail.firebaseUid = decoded.uid;
    applyProfile(byEmail, profile, false);

    try {
      await byEmail.save();
    } catch (err) {
      if (isDuplicateKey(err)) {
        throw conflict("Conflict");
      }
      throw err;
    }

    return {
      user: byEmail,
      created: false,
      linked: true,
      action: provider === "google.com" ? "login_google" : "login",
    };
  }

  // 3. Alta nueva.
  try {
    const createdUser = await User.create({
      firebaseUid: decoded.uid,
      name: profile.displayName,
      ...profile,
    });

    return {
      user: createdUser,
      created: true,
      linked: false,
      action: "register",
    };
  } catch (err) {
    if (!isDuplicateKey(err)) throw err;

    // Carrera: otra petición creó el usuario entre findOne y create.
    const raced = await User.findOne({ firebaseUid: decoded.uid });
    if (!raced) throw conflict("Conflict");

    applyProfile(raced, profile, false);
    await raced.save();

    return {
      user: raced,
      created: false,
      linked: false,
      action: provider === "google.com" ? "login_google" : "login",
    };
  }
};

export type PublicUser = {
  id: string;
  firebaseUid: string | null;
  email: string;
  name: string;
  displayName: string | null;
  photoURL: string | null;
  provider: string;
  role: number;
  isActive: boolean;
  emailVerified: boolean;
  lastLogin: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

/** DTO: nunca devuelve password/__v ni campos internos. */
export const toPublicUser = (user: UserDocument): PublicUser => ({
  id: String(user._id),
  firebaseUid: user.firebaseUid ?? null,
  email: user.email,
  name: user.name,
  displayName: user.displayName ?? user.name,
  photoURL: user.photoURL ?? null,
  provider: user.provider ?? "password",
  role: user.role ?? 1,
  isActive: user.status === 1,
  emailVerified: user.emailVerified === true,
  lastLogin: user.lastLogin ?? null,
  createdAt: user.createdAt ?? null,
  updatedAt: user.updatedAt ?? null,
});

/** Solo para auditoría: selecciona lo mínimo, nunca el documento completo. */
export const findUserForPasswordReset = (email: string) =>
  User.findOne({ email: normalizeEmail(email) })
    .select("_id firebaseUid provider")
    .lean();

export const findUserForEmailVerification = async (input: {
  firebaseUid?: string | null;
  email?: string | null;
}) => {
  if (input.firebaseUid) {
    const byUid = await User.findOne({ firebaseUid: input.firebaseUid })
      .select("_id firebaseUid provider")
      .lean();
    if (byUid) return byUid;
  }

  const email = normalizeEmail(input.email);
  if (!email) return null;

  return User.findOne({ email }).select("_id firebaseUid provider").lean();
};
