import { asAuditId, auditResolvers } from "../audit.ts";
import * as geoService from "../../services/geo.service.ts";
import type {
  CreateProvinceInput,
  CreateMunicipalityInput,
  CreateCenterInput,
  UpdateCenterInput,
  GeoFilterInput,
} from "../../types/geo.d.ts";
import { type ApolloContext } from "../../config/apollo.context.ts";
import { forbidden, unauthenticated } from "../../errors/appError.ts";
import { gqlError } from "../authz.ts";

const requireAdmin = (currentUser: ApolloContext["currentUser"]) => {
  if (!currentUser) throw gqlError(unauthenticated());
  if (currentUser.role !== 0) throw gqlError(forbidden("Not allowed"));
  return currentUser;
};

const Query = {
  getProvinces: () => geoService.getProvinces(),
  getMunicipalities: (_: any, { provinceId }: { provinceId?: string }) =>
    geoService.getMunicipalities(provinceId),
  getCenters: (_: any, { filter }: { filter?: GeoFilterInput }) =>
    geoService.getCenters(filter || {}),
  getCenterById: (_: any, { id }: { id: string }) =>
    geoService.getCenterById(id),
};

const Mutation = {
  createProvince: (
    _: any,
    { input }: { input: CreateProvinceInput },
    { currentUser }: ApolloContext,
  ) => {
    requireAdmin(currentUser);
    return geoService.createProvince(input);
  },

  createMunicipality: (
    _: any,
    { input }: { input: CreateMunicipalityInput },
    { currentUser }: ApolloContext,
  ) => {
    requireAdmin(currentUser);
    return geoService.createMunicipality(input);
  },

  createCenter: (
    _: any,
    { input }: { input: CreateCenterInput },
    { currentUser }: ApolloContext,
  ) => {
    requireAdmin(currentUser);
    return geoService.createCenter(input);
  },

  updateCenter: (
    _: any,
    { id, input }: { id: string; input: UpdateCenterInput },
    { currentUser }: ApolloContext,
  ) => {
    requireAdmin(currentUser);
    return geoService.updateCenter(id, input);
  },

  deleteCenter: (
    _: any,
    { id }: { id: string },
    { currentUser }: ApolloContext,
  ) => {
    requireAdmin(currentUser);
    return geoService.deleteCenter(id);
  },

  deleteMunicipality: (
    _: any,
    { id }: { id: string },
    { currentUser }: ApolloContext,
  ) => {
    requireAdmin(currentUser);
    return geoService.deleteMunicipality(id);
  },

  deleteProvince: (
    _: any,
    { id }: { id: string },
    { currentUser }: ApolloContext,
  ) => {
    requireAdmin(currentUser);
    return geoService.deleteProvince(id);
  },
};

export default {
  Query: auditResolvers(Query, {
    getProvinces: { resourceType: "Province" },
    getMunicipalities: {
      resourceType: "Municipality",
      metadata: (args) => ({ hasProvinceFilter: Boolean(args.provinceId) }),
    },
    getCenters: {
      resourceType: "Center",
      metadata: (_args, result) => ({
        resultCount: Array.isArray(result) ? result.length : 0,
      }),
    },
    getCenterById: {
      resourceType: "Center",
      resourceId: (args) => asAuditId(args.id),
    },
  }),
  Mutation: auditResolvers(Mutation, {
    createProvince: {
      resourceType: "Province",
      resourceId: (_args, result) => asAuditId(result?.id),
    },
    createMunicipality: {
      resourceType: "Municipality",
      resourceId: (_args, result) => asAuditId(result?.id),
    },
    createCenter: {
      resourceType: "Center",
      resourceId: (_args, result) => asAuditId(result?.id),
    },
    updateCenter: {
      resourceType: "Center",
      resourceId: (args) => asAuditId(args.id),
    },
    deleteCenter: {
      resourceType: "Center",
      resourceId: (args) => asAuditId(args.id),
    },
    deleteMunicipality: {
      resourceType: "Municipality",
      resourceId: (args) => asAuditId(args.id),
    },
    deleteProvince: {
      resourceType: "Province",
      resourceId: (args) => asAuditId(args.id),
    },
  }),
};
