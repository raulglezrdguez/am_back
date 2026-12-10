import { asAuditId, auditResolvers } from "../audit.ts";
import * as statService from "../../services/stat.service.ts";
import type { CreateStatInput, StatFilterInput } from "../../types/stat.d.ts";

import { type ApolloContext } from "../../config/apollo.context.ts";
import { NotFoundError } from "../../services/stat.policy.ts";
import { forbidden, notFound, unauthenticated } from "../../errors/appError.ts";
import { gqlError } from "../authz.ts";

export const toActor = (currentUser: ApolloContext["currentUser"]) => {
  if (!currentUser) throw gqlError(unauthenticated());
  return { id: currentUser.id, role: currentUser.role };
};

const wrap = async <T>(fn: () => Promise<T>): Promise<T> => {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof NotFoundError) {
      throw gqlError(err); // NotFoundError extends AppError
    }
    throw err;
  }
};

const Query = {
  getStatById: (
    _: any,
    { id }: { id: string },
    { currentUser }: ApolloContext,
  ) => wrap(() => statService.getStatById(id, toActor(currentUser))),

  getStatsByPatient: {
    resolve: (_: any, { id }: { id: string }, { currentUser }: ApolloContext) =>
      wrap(
        async () =>
          (await statService.getStatsByPatient(id, toActor(currentUser))).items,
      ),
    extensions: { complexity: 5 },
  },

  getStatsByExam: {
    resolve: (_: any, { id }: { id: string }, { currentUser }: ApolloContext) =>
      wrap(
        async () =>
          (await statService.getStatsByExam(id, toActor(currentUser))).items,
      ),
    extensions: { complexity: 5 },
  },

  getStats: {
    resolve: (
      _: any,
      { filter }: { filter: StatFilterInput },
      { currentUser }: ApolloContext,
    ) =>
      wrap(
        async () =>
          (
            await statService.getStats(filter || {}, {
              actor: toActor(currentUser),
              limit: 50,
            })
          ).items,
      ),
    extensions: { complexity: 5 },
  },

  countStatsByAnswer: {
    resolve: (
      _: any,
      { questionText, answer }: { questionText: string; answer: string },
      { currentUser }: ApolloContext,
    ) =>
      wrap(() =>
        statService.countStatsByAnswer(
          questionText,
          answer,
          toActor(currentUser),
        ),
      ),
    extensions: { complexity: 5 },
  },
};

const Mutation = {
  createStat: (
    _: any,
    { input }: { input: CreateStatInput },
    { currentUser }: ApolloContext,
  ) =>
    wrap(() =>
      statService.createStat(
        { ...input, authorId: currentUser!.id },
        toActor(currentUser),
      ),
    ),
  deleteStat: async (
    _: any,
    { id }: { id: string },
    { currentUser }: ApolloContext,
  ) => {
    if (!currentUser) throw gqlError(unauthenticated());
    const stat = await statService.getStatById(id, toActor(currentUser));
    if (!stat) throw gqlError(notFound("Resource not found"));
    const authorId =
      (stat.author as any)._id?.toString() ?? stat.author.toString();
    if (currentUser.role !== 0 && authorId !== currentUser.id) {
      throw gqlError(forbidden("Not allowed"));
    }
    return statService.deleteStat(id);
  },
};

export default {
  Query: auditResolvers(Query, {
    getStatById: {
      resourceType: "Stat",
      resourceId: (args) => asAuditId(args.id),
    },
    getStatsByPatient: {
      resourceType: "Patient",
      resourceId: (args) => asAuditId(args.id),
      metadata: (_args, result) => ({
        statCount: Array.isArray(result) ? result.length : 0,
      }),
    },
    getStatsByExam: {
      resourceType: "Exam",
      resourceId: (args) => asAuditId(args.id),
      metadata: (_args, result) => ({
        statCount: Array.isArray(result) ? result.length : 0,
      }),
    },
    getStats: {
      resourceType: "Stat",
      metadata: (args, result) => ({
        resultCount: Array.isArray(result) ? result.length : 0,
        filterExam: Boolean(args.filter?.examId),
        filterResult: Boolean(args.filter?.resultValue),
        filterAddress: Boolean(args.filter?.address),
        filterCenter: Boolean(args.filter?.centerId),
        filterCompletedAt: Boolean(args.filter?.completedAt),
      }),
    },
    countStatsByAnswer: {
      resourceType: "Stat",
      metadata: (args) => ({
        hasQuestionText: Boolean(args.questionText),
        hasAnswer: Boolean(args.answer),
      }),
    },
  }),
  Mutation: auditResolvers(Mutation, {
    createStat: {
      resourceType: "Stat",
      resourceId: (_args, result) => asAuditId(result?._id?.toString()),
      metadata: (args) => ({
        patientId: asAuditId(args.input?.patientId),
        examId: asAuditId(args.input?.examId),
        centerId: args.input?.centerId
          ? asAuditId(args.input.centerId)
          : undefined,
      }),
    },
    deleteStat: {
      resourceType: "Stat",
      resourceId: (args) => asAuditId(args.id),
      metadata: (args, result) => ({
        statId: asAuditId(args?.id),
        patientId: asAuditId(result?.patient?._id ?? result?.patient),
        examId: asAuditId(result?.exam?._id ?? result?.exam),
        centerId: result?.center?._id
          ? asAuditId(result.center._id)
          : result?.center
            ? asAuditId(result.center)
            : undefined,
      }),
    },
  }),
};
