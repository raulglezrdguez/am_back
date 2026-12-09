import mongoose from "mongoose";
import { escapeRegex } from "./utils.ts";
import { conflict, notFound } from "../errors/appError.ts";
import { gqlError } from "../graphql/authz.ts";
import {
  ProvinceModel,
  MunicipalityModel,
  CenterModel as Center,
} from "../models/geo.model.ts";

import type {
  CreateProvinceInput,
  CreateMunicipalityInput,
  CreateCenterInput,
  UpdateCenterInput,
  GeoFilterInput,
} from "../types/geo.d.ts";

const CENTER_PROJECTION =
  "id name municipalityId provinceId centerType consecutive address createdAt";

// ----- Province -----
export const getProvinces = () => ProvinceModel.find().sort({ name: 1 }).lean();

export const createProvince = async (input: CreateProvinceInput) => {
  const exists = await ProvinceModel.findOne({ id: input.id }).lean();
  if (exists) throw gqlError(conflict("Province already exists"));
  return ProvinceModel.create({ id: input.id, name: input.name });
};

export const deleteProvince = async (id: string) => {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const munCount = await MunicipalityModel.countDocuments({
        provinceId: id,
      }).session(session);
      if (munCount > 0) throw gqlError(conflict("Province has municipalities"));

      const prov = await ProvinceModel.findOneAndDelete({ id })
        .session(session)
        .lean();
      if (!prov) throw gqlError(notFound("Resource not found"));
      return prov;
    });
  } finally {
    await session.endSession();
  }
};

// ----- Municipality -----
export const getMunicipalities = (provinceId?: string) => {
  const filter: Record<string, any> = {};
  if (provinceId) filter.provinceId = provinceId;
  return MunicipalityModel.find(filter).sort({ name: 1 }).lean();
};

export const createMunicipality = async (input: CreateMunicipalityInput) => {
  if (!input.id.startsWith(input.provinceId))
    throw gqlError(conflict("Municipality id does not match provinceId"));

  const province = await ProvinceModel.findOne({ id: input.provinceId }).lean();
  if (!province) throw gqlError(notFound("Resource not found"));

  const exists = await MunicipalityModel.findOne({ id: input.id }).lean();
  if (exists) throw gqlError(conflict("Municipality already exists"));

  return MunicipalityModel.create({
    id: input.id,
    name: input.name,
    provinceId: input.provinceId,
  });
};

export const deleteMunicipality = async (id: string) => {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const centerCount = await Center.countDocuments({
        municipalityId: id,
      }).session(session);
      if (centerCount > 0) throw gqlError(conflict("Municipality has centers"));

      const mun = await MunicipalityModel.findOneAndDelete({ id })
        .session(session)
        .lean();
      if (!mun) throw gqlError(notFound("Resource not found"));
      return mun;
    });
  } finally {
    await session.endSession();
  }
};

// ----- Center -----
export const getCenters = (filter: GeoFilterInput) => {
  const mongoFilter: Record<string, any> = {};
  if (filter.provinceId) mongoFilter.provinceId = filter.provinceId;
  if (filter.municipalityId) mongoFilter.municipalityId = filter.municipalityId;
  if (filter.name) {
    mongoFilter.name = {
      $regex: escapeRegex(filter.name),
      $options: "i",
    };
  }
  return Center.find(mongoFilter).sort({ name: 1 }).lean();
};

export const getCenterById = (id: string) => Center.findOne({ id }).lean();

export const createCenter = async (input: CreateCenterInput) => {
  if (!/^\d{8}$/.test(input.id))
    throw gqlError(conflict("Center id must be 8 digits"));
  if (!input.id.startsWith(input.municipalityId))
    throw gqlError(conflict("Center id does not match municipalityId"));

  const municipality = await MunicipalityModel.findOne({
    id: input.municipalityId,
  }).lean();
  if (!municipality) throw gqlError(notFound("Resource not found"));

  const exists = await Center.findOne({ id: input.id }).lean();
  if (exists) throw gqlError(conflict("Center already exists"));

  const provinceId = input.id.slice(0, 2);
  const centerType = input.id.slice(4, 6);
  const consecutive = input.id.slice(6, 8);

  return Center.create({
    id: input.id,
    name: input.name,
    municipalityId: input.municipalityId,
    provinceId,
    centerType,
    consecutive,
    address: input.address,
  });
};

export const updateCenter = async (id: string, input: UpdateCenterInput) => {
  const center = await Center.findOneAndUpdate(
    { id },
    { $set: { ...input } },
    { new: true, projection: CENTER_PROJECTION },
  ).lean();
  if (!center) throw gqlError(notFound("Resource not found"));
  return center;
};

export const deleteCenter = async (id: string) => {
  const center = await Center.findOneAndDelete({ id })
    .select(CENTER_PROJECTION)
    .lean();
  if (!center) throw gqlError(notFound("Resource not found"));
  return center;
};
