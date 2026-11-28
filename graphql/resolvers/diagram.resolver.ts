import * as diagramService from "../../services/diagram.service.ts";
import type {
  CreateDiagramInput,
  UpdateDiagramInput,
} from "../../types/diagram.d.ts";
import { type ApolloContext } from "../../config/apollo.context.ts";
import { forbidden, notFound, unauthenticated } from "../../errors/appError.ts";
import { gqlError } from "../authz.ts";

export default {
  Diagram: {
    exam: (parent: any) =>
      parent.exam && typeof parent.exam === "object" ? parent.exam : null,
  },
  Query: {
    myDiagrams: (_: any, __: any, { currentUser }: ApolloContext) => {
      if (!currentUser) {
        return { items: [], nextCursor: null, hasMore: false };
      }
      return diagramService.listDiagramsByExamAuthor(currentUser.id);
    },
    myDiagram: (
      _: any,
      { examId }: { examId: string },
      { currentUser }: ApolloContext,
    ) => {
      if (!currentUser) return null;
      return diagramService.getDiagramByExam(examId); // diagrama de un examen
    },
    publicDiagrams: async () =>
      (await diagramService.listPublicDiagrams()).items,
    publicDiagram: (_: any, { examId }: { examId: string }) =>
      diagramService.getDiagramByExam(examId), // diagrama de un examen
    rootDiagrams: async (_: any, __: any, { currentUser }: ApolloContext) => {
      if (!currentUser || currentUser.role !== 0) return [];
      return (await diagramService.rootListDiagrams()).items;
    },
    rootDiagram: (
      _: any,
      { id }: { id: string },
      { currentUser }: ApolloContext,
    ) => {
      if (!currentUser || currentUser.role !== 0) return null;
      return diagramService.rootGetDiagram(id);
    },
    diagramByExam: (
      _: any,
      { examId }: { examId: string },
      { currentUser }: ApolloContext,
    ) => {
      if (!currentUser) return null;
      return diagramService.getDiagramByExam(examId);
    },
  },
  Mutation: {
    createDiagram: (
      _: any,
      { input }: { input: CreateDiagramInput },
      { currentUser }: ApolloContext,
    ) => {
      if (!currentUser) throw gqlError(unauthenticated());
      return diagramService.createDiagram(input, currentUser.id);
    },
    updateDiagram: async (
      _: any,
      { id, input }: { id: string; input: Partial<UpdateDiagramInput> },
      { currentUser }: ApolloContext,
    ) => {
      if (!currentUser) throw gqlError(unauthenticated());

      return diagramService.updateDiagram(
        id,
        input as UpdateDiagramInput,
        currentUser.id,
      );
    },
    deleteDiagram: async (
      _: any,
      { id }: { id: string },
      { currentUser }: ApolloContext,
    ) => {
      if (!currentUser) throw gqlError(unauthenticated());

      return diagramService.deleteDiagram(id, currentUser.id);
    },
    rootUpdateDiagram: async (
      _: any,
      { id, input }: { id: string; input: Partial<UpdateDiagramInput> },
      { currentUser }: ApolloContext,
    ) => {
      if (!currentUser) throw gqlError(unauthenticated());

      // admin: sin chequeo de autor; reusa updateDiagram con actor = autor del exam
      const diagram = await diagramService.rootGetDiagram(id);
      if (!diagram) throw gqlError(notFound("Resource not found"));
      return diagramService.updateDiagram(
        id,
        input as UpdateDiagramInput,
        String((diagram.exam as any)._id ?? diagram.exam),
      );
    },
    rootDeleteDiagram: async (
      _: any,
      { id }: { id: string },
      { currentUser }: ApolloContext,
    ) => {
      if (!currentUser) throw gqlError(unauthenticated());

      const diagram = await diagramService.rootGetDiagram(id);
      if (!diagram) throw gqlError(notFound("Resource not found"));
      return diagramService.deleteDiagram(
        id,
        String((diagram.exam as any)._id ?? diagram.exam),
      );
    },
  },
};
