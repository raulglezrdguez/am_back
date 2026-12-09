import { mergeResolvers } from "@graphql-tools/merge";
import { scalars } from "../scalars.ts";

import userResolvers from "./user.resolver.ts";
import examResolvers from "./exam.resolver.ts";
import patientResolvers from "./patient.resolver.ts";
import diagramResolvers from "./diagram.resolver.ts";
import statResolvers from "./stat.resolver.ts";
import openRouterResolvers from "./openRouter.resolver.ts";
import geoResolver from "./geo.resolver.ts";

export const resolvers = mergeResolvers([
  scalars,
  userResolvers,
  examResolvers,
  patientResolvers,
  diagramResolvers,
  statResolvers,
  openRouterResolvers,
  geoResolver,
]);
