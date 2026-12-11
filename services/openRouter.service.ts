import crypto from "crypto";
import { Types } from "mongoose";
import {
  OpenRouterConfigModel,
  IOpenRouterConfig,
} from "../models/openRouter.model.ts";

const OPENROUTER_CHAT_URL = "https://openrouter.ai/api/v1/chat/completions";

function getEncryptionKey(): Buffer {
  const secret =
    process.env.OPENROUTER_ENCRYPTION_SECRET ||
    "hQHSQYBnY1N9hxXFc18q3hdb11iFFOwUbdKflDwUY";
  return crypto.createHash("sha256").update(secret).digest();
}

function encryptApiKey(plainKey: string): {
  encryptedKey: string;
  iv: string;
  authTag: string;
  keyHint: string;
} {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plainKey, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  const trimmed = plainKey.trim();
  const suffix = trimmed.slice(-4);
  const keyHint = `sk-or-...${suffix}`;

  return {
    encryptedKey: encrypted.toString("hex"),
    iv: iv.toString("hex"),
    authTag: authTag.toString("hex"),
    keyHint,
  };
}

function decryptApiKey(
  doc: Pick<IOpenRouterConfig, "encryptedKey" | "iv" | "authTag">,
): string {
  const key = getEncryptionKey();
  const iv = Buffer.from(doc.iv, "hex");
  const authTag = Buffer.from(doc.authTag, "hex");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(doc.encryptedKey, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export interface UpsertOpenRouterConfigInput {
  key?: string;
  label?: string;
  defaultModel?: string;
  models?: string[];
  temperature?: number;
  isActive?: boolean;
}

export interface SanitizedOpenRouterConfig {
  _id: string;
  user: string;
  label: string;
  hasKey: boolean;
  keyHint: string;
  defaultModel: string;
  models: string[];
  temperature: number;
  isActive: boolean;
  updatedAt: Date;
}

function sanitizeConfig(doc: IOpenRouterConfig): SanitizedOpenRouterConfig {
  return {
    _id: String(doc._id),
    user: String(doc.user),
    label: doc.label,
    hasKey: Boolean(doc.encryptedKey),
    keyHint: doc.keyHint,
    defaultModel: doc.defaultModel,
    models: doc.models ?? [],
    temperature: doc.temperature,
    isActive: doc.isActive,
    updatedAt: doc.updatedAt,
  };
}

export async function getOpenRouterConfigByUser(
  userId: string,
): Promise<SanitizedOpenRouterConfig | null> {
  if (!Types.ObjectId.isValid(userId)) return null;
  const doc = await OpenRouterConfigModel.findOne({
    user: new Types.ObjectId(userId),
  });
  return doc ? sanitizeConfig(doc) : null;
}

export async function upsertOpenRouterConfig(
  userId: string,
  input: UpsertOpenRouterConfigInput,
): Promise<SanitizedOpenRouterConfig> {
  if (!Types.ObjectId.isValid(userId)) {
    throw new Error("Invalid user ID");
  }

  const userObjectId = new Types.ObjectId(userId);
  const existing = await OpenRouterConfigModel.findOne({ user: userObjectId });

  const cleanModels = Array.isArray(input.models)
    ? input.models.map((m) => m.trim()).filter(Boolean)
    : undefined;

  if (!existing) {
    if (!input.key || !input.key.trim()) {
      throw new Error(
        "OpenRouter API key is required when creating configuration",
      );
    }
    const encrypted = encryptApiKey(input.key.trim());
    const created = await OpenRouterConfigModel.create({
      user: userObjectId,
      label: input.label?.trim() || "Default OpenRouter",
      ...encrypted,
      defaultModel:
        input.defaultModel?.trim() ||
        cleanModels?.[0] ||
        "google/gemini-2.5-flash",
      models:
        cleanModels && cleanModels.length > 0
          ? cleanModels
          : ["google/gemini-2.5-flash", "google/gemini-2.5-pro"],
      temperature:
        typeof input.temperature === "number" ? input.temperature : 1.0,
      isActive: input.isActive ?? true,
    });
    return sanitizeConfig(created);
  }

  if (input.key && input.key.trim()) {
    const encrypted = encryptApiKey(input.key.trim());
    existing.encryptedKey = encrypted.encryptedKey;
    existing.iv = encrypted.iv;
    existing.authTag = encrypted.authTag;
    existing.keyHint = encrypted.keyHint;
  }

  if (typeof input.label === "string" && input.label.trim()) {
    existing.label = input.label.trim();
  }
  if (typeof input.defaultModel === "string" && input.defaultModel.trim()) {
    existing.defaultModel = input.defaultModel.trim();
  }
  if (cleanModels && cleanModels.length > 0) {
    existing.models = cleanModels;
  }
  if (typeof input.temperature === "number") {
    existing.temperature = input.temperature;
  }
  if (typeof input.isActive === "boolean") {
    existing.isActive = input.isActive;
  }

  await existing.save();
  return sanitizeConfig(existing);
}

export async function deleteOpenRouterConfig(userId: string): Promise<boolean> {
  if (!Types.ObjectId.isValid(userId)) return false;
  const res = await OpenRouterConfigModel.deleteOne({
    user: new Types.ObjectId(userId),
  });
  return (res.deletedCount ?? 0) > 0;
}

export interface ExecuteOpenRouterInput {
  prompt: string;
  model?: string;
  temperature?: number;
}

export interface ExecuteOpenRouterResult {
  output: string;
  modelUsed: string;
}

export async function executeOpenRouterForUser(
  userId: string,
  input: ExecuteOpenRouterInput,
): Promise<ExecuteOpenRouterResult> {
  if (!Types.ObjectId.isValid(userId)) {
    throw new Error("Invalid user ID");
  }

  const config = await OpenRouterConfigModel.findOne({
    user: new Types.ObjectId(userId),
  });

  if (!config || !config.isActive || !config.encryptedKey) {
    throw new Error(
      "User does not have an active OpenRouter API key configured",
    );
  }

  const apiKey = decryptApiKey(config);

  const candidateModels = Array.from(
    new Set(
      [
        input.model?.trim(),
        config.defaultModel?.trim(),
        ...(config.models ?? []),
      ].filter((m): m is string => Boolean(m)),
    ),
  );

  if (candidateModels.length === 0) {
    candidateModels.push("google/gemma-4-31b-it:free");
  }

  const effectiveTemperature =
    typeof input.temperature === "number"
      ? input.temperature
      : (config.temperature ?? 1.0);

  let lastError: Error | null = null;

  for (const modelName of candidateModels) {
    try {
      const response = await fetch(OPENROUTER_CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: modelName,
          temperature: effectiveTemperature,
          messages: [{ role: "user", content: input.prompt }],
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => response.statusText);
        lastError = new Error(
          `OpenRouter model "${modelName}" failed (${response.status}): ${errText}`,
        );
        continue;
      }

      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;

      const textOutput =
        typeof content === "string"
          ? content
          : Array.isArray(content)
            ? content
                .map((part: { text?: string }) => part?.text ?? "")
                .join("")
            : "";

      if (!textOutput) {
        lastError = new Error(
          `OpenRouter model "${modelName}" returned empty content`,
        );
        continue;
      }

      return {
        output: textOutput,
        modelUsed: modelName,
      };
    } catch (err) {
      lastError = err as Error;
    }
  }

  throw lastError || new Error("All OpenRouter fallback models failed");
}
