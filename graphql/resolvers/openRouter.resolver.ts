import { type ApolloContext } from "../../config/apollo.context.ts";
import { unauthenticated } from "../../errors/appError.ts";
import {
  deleteOpenRouterConfig,
  executeOpenRouterForUser,
  getOpenRouterConfigByUser,
  upsertOpenRouterConfig,
  UpsertOpenRouterConfigInput,
  ExecuteOpenRouterInput,
} from "../../services/openRouter.service.ts";
import { gqlError } from "../authz.ts";

export default {
  Query: {
    myOpenRouterConfig: async (
      _: any,
      __: any,
      { currentUser }: ApolloContext,
    ) => {
      if (!currentUser) throw gqlError(unauthenticated());
      return getOpenRouterConfigByUser(currentUser.id);
    },
  },

  Mutation: {
    upsertOpenRouterConfig: async (
      _: any,
      { input }: { input: UpsertOpenRouterConfigInput },
      { currentUser }: ApolloContext,
    ) => {
      if (!currentUser) throw gqlError(unauthenticated());
      return upsertOpenRouterConfig(currentUser.id, input);
    },
    deleteOpenRouterConfig: async (
      _: any,
      __: any,
      { currentUser }: ApolloContext,
    ) => {
      if (!currentUser) throw gqlError(unauthenticated());
      return deleteOpenRouterConfig(currentUser.id);
    },
    executeOpenRouterNode: async (
      _: any,
      { input }: { input: ExecuteOpenRouterInput },
      { currentUser }: ApolloContext,
    ) => {
      if (!currentUser) throw gqlError(unauthenticated());
      return executeOpenRouterForUser(currentUser.id, input);
    },
  },
};
