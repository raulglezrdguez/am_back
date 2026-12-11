import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IOpenRouterConfig extends Document {
  user: Types.ObjectId;
  label: string;
  encryptedKey: string;
  iv: string;
  authTag: string;
  keyHint: string;
  defaultModel: string;
  models: string[];
  temperature: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const DEFAULT_OPENROUTER_MODELS = [
  "nvidia/nemotron-3-ultra-550b-a55b:free",
  "google/gemma-4-31b-it:free",
  "meta/muse-ember-1.1:free",
  "google/gemini-2.5-flash",
  "google/gemini-2.5-pro",
  "google/gemini-2.0-flash-001",
];

const OpenRouterConfigSchema = new Schema<IOpenRouterConfig>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    label: {
      type: String,
      trim: true,
      default: "Default OpenRouter",
    },
    encryptedKey: {
      type: String,
      required: true,
    },
    iv: {
      type: String,
      required: true,
    },
    authTag: {
      type: String,
      required: true,
    },
    keyHint: {
      type: String,
      required: true,
    },
    defaultModel: {
      type: String,
      trim: true,
      default: "google/gemini-2.5-flash",
    },
    models: {
      type: [String],
      default: DEFAULT_OPENROUTER_MODELS,
    },
    temperature: {
      type: Number,
      min: 0,
      max: 2,
      default: 1.0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

export const OpenRouterConfigModel: Model<IOpenRouterConfig> =
  mongoose.models.OpenRouterConfig ||
  mongoose.model<IOpenRouterConfig>("OpenRouterConfig", OpenRouterConfigSchema);
