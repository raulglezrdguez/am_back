import mongoose from "mongoose";

const Schema = mongoose.Schema;

// ---------- Province ----------
const provinceSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, match: /^\d{2}$/ },
    name: { type: String, required: true, trim: true },
  },
  { timestamps: true },
);
provinceSchema.index({ name: 1 });

// ---------- Municipality ----------
const municipalitySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, match: /^\d{4}$/ },
    name: { type: String, required: true, trim: true },
    provinceId: {
      type: String,
      required: true,
      ref: "Province", // ref a Province.id (string)
      match: /^\d{2}$/,
    },
  },
  { timestamps: true },
);
municipalitySchema.index({ provinceId: 1, name: 1 });

// ---------- Center ----------
const centerSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, match: /^\d{8}$/ },
    name: { type: String, required: true, trim: true },
    municipalityId: {
      type: String,
      required: true,
      ref: "Municipality", // ref a Municipality.id (string)
      match: /^\d{4}$/,
    },
    // Derivados del id (opcionales pero útiles para queries)
    provinceId: { type: String, required: true, match: /^\d{2}$/ },
    centerType: { type: String, required: true, match: /^\d{2}$/ },
    consecutive: { type: String, required: true, match: /^\d{2}$/ },
    address: { type: String, required: false },
  },
  { timestamps: true },
);
centerSchema.index({ municipalityId: 1, name: 1 });
centerSchema.index({ provinceId: 1, municipalityId: 1 });
centerSchema.index({ name: 1 });

export const ProvinceModel = mongoose.model("Province", provinceSchema);
export const MunicipalityModel = mongoose.model(
  "Municipality",
  municipalitySchema,
);
export const CenterModel = mongoose.model("Center", centerSchema);
export default CenterModel;
