import * as examService from "../../services/exam.service.ts";
import type {
  CreateExamInput,
  UpdateExamPropertiesInput,
} from "../../types/exam.d.ts";
import { type ApolloContext } from "../../config/apollo.context.ts";
import { forbidden, notFound, unauthenticated } from "../../errors/appError.ts";
import { gqlError } from "../authz.ts";

export default {
  Exam: {
    diagram: (parent: any) =>
      parent.diagram && typeof parent.diagram === "object"
        ? parent.diagram
        : null,
  },
  Query: {
    exams: async (_: any, __: any, { currentUser }: ApolloContext) => {
      if (!currentUser) return [];
      return (await examService.listExams(currentUser?.id)).items;
    },

    exam: (_: any, { id }: { id: string }, { currentUser }: ApolloContext) => {
      if (!currentUser) {
        return examService.getExamById(id, null);
      }
      return examService.getExamById(id, currentUser.id);
    },

    myExams: async (_: any, __: any, { currentUser }: ApolloContext) => {
      if (!currentUser) return [];
      return (await examService.listExamsByAuthor(currentUser.id)).items;
    },

    searchExamsByQuestion: async (
      _: any,
      {
        filter,
      }: {
        filter: {
          text?: string;
          answerType?: "SELECT" | "TEXT" | "NUMBER";
          optionValue?: string;
        };
      },
      __: ApolloContext,
    ) => examService.searchExamsByQuestion(filter),
  },

  Mutation: {
    createExam: (
      _: any,
      { input }: { input: CreateExamInput },
      { currentUser }: ApolloContext,
    ) => {
      if (!currentUser) throw gqlError(unauthenticated());
      const examInput = { ...input, author: currentUser.id };
      return examService.createExam(examInput);
    },
    updateExamProperties: async (
      _: any,
      { id, input }: { id: string; input: Partial<UpdateExamPropertiesInput> },
      { currentUser }: ApolloContext,
    ) => {
      if (!currentUser) throw gqlError(unauthenticated());

      const exam = await examService.getExamById(id, currentUser.id);
      if (!exam) throw gqlError(notFound("Resource not found"));
      if (exam.author._id.toString() !== currentUser.id)
        throw new Error("Not allowed");

      return examService.updateExamProperties(id, input);
    },
    deleteExam: async (
      _: any,
      { id }: { id: string },
      { currentUser }: ApolloContext,
    ) => {
      if (!currentUser) throw gqlError(unauthenticated());

      const exam = await examService.getExamById(id, currentUser.id);
      if (!exam) throw gqlError(notFound("Resource not found"));
      if (exam.author._id.toString() !== currentUser.id)
        throw gqlError(forbidden("Not allowed"));

      return examService.deleteExam(id);
    },
  },
};
