import Diagram from "../models/diagram.model.ts";
import Exam from "../models/exam.model.ts";
import Stat from "../models/stat.model.ts";
import mongoose from "mongoose";

import {
  clampLimit,
  buildCursorFilter,
  encodeCursor,
  type CursorPage,
} from "./utils.ts";
import type {
  CreateDiagramInput,
  UpdateDiagramInput,
} from "../types/diagram.d.ts";
import { conflict, notFound } from "../errors/appError.ts";

const DIAGRAM_LIST_PROJECTION = "_id exam createdAt updatedAt"; // sin nodes/edges

const toDiagramPage = (rows: any[], limit: number): CursorPage<any> => {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore
    ? encodeCursor(
        items[items.length - 1].createdAt,
        String(items[items.length - 1]._id),
      )
    : null;
  return { items, nextCursor, hasMore };
};

export const listDiagramsByExamAuthor = async (
  authorId: string,
  cursor?: string,
  limitInput?: number,
) => {
  const limit = clampLimit(limitInput);
  const examIds = (
    await Exam.find({ author: authorId, deletedAt: null }).select("_id").lean()
  ).map((e: any) => e._id);
  const rows = await Diagram.find({
    exam: { $in: examIds },
    ...buildCursorFilter("createdAt", cursor),
  })
    .select(DIAGRAM_LIST_PROJECTION)
    .populate("exam")
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();
  return toDiagramPage(rows, limit);
};

export const listPublicDiagrams = async (
  cursor?: string,
  limitInput?: number,
) => {
  const limit = clampLimit(limitInput);
  const rows = await Diagram.find({ ...buildCursorFilter("createdAt", cursor) })
    .select(DIAGRAM_LIST_PROJECTION)
    .populate({ path: "exam", match: { public: true, deletedAt: null } })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();
  return toDiagramPage(
    rows.filter((r: any) => r.exam),
    limit,
  );
};

export const getDiagramByExam = async (examId: string) =>
  Diagram.findOne({ exam: examId }).populate("exam").lean();

export const createDiagram = async (
  input: CreateDiagramInput,
  actorId: string,
) => {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const exam = await Exam.findOne({
        _id: input.exam,
        author: actorId,
      }).session(session);
      if (!exam) throw notFound("Resource not found");
      if (exam.diagram) throw conflict("Exam already has a diagram");
      const [diagram] = await Diagram.create(
        [
          {
            exam: input.exam,
            nodes: input.nodes ?? [],
            edges: input.edges ?? [],
            viewport: input.viewport,
          },
        ],
        { session },
      );
      await Exam.findByIdAndUpdate(
        input.exam,
        { diagram: diagram._id },
        { session },
      );
      return diagram.populate("exam");
    });
  } finally {
    await session.endSession();
  }
};

export const updateDiagram = async (
  id: string,
  input: UpdateDiagramInput,
  actorId: string,
) => {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const diagram = await Diagram.findById(id).session(session);
      if (!diagram) throw notFound("Resource not found");
      const exam = await Exam.findOne({
        _id: diagram.exam,
        author: actorId,
      }).session(session);
      if (!exam) throw notFound("Resource not found");
      const statsCount = await Stat.countDocuments({
        exam: diagram.exam,
      }).session(session);
      if (statsCount > 0)
        throw conflict("Cannot edit diagram of an exam with stats");
      Object.assign(diagram, input);
      await diagram.save({ session });
      return diagram.populate("exam");
    });
  } finally {
    await session.endSession();
  }
};

export const deleteDiagram = async (id: string, actorId: string) => {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const diagram = await Diagram.findById(id).session(session);
      if (!diagram) throw notFound("Resource not found");
      const exam = await Exam.findOne({
        _id: diagram.exam,
        author: actorId,
      }).session(session);
      if (!exam) throw notFound("Resource not found");
      const statsCount = await Stat.countDocuments({
        exam: diagram.exam,
      }).session(session);
      if (statsCount > 0)
        throw conflict("Cannot delete diagram of an exam with stats");
      await Exam.findByIdAndUpdate(
        diagram.exam,
        { $unset: { diagram: 1 } },
        { session },
      );
      await Diagram.deleteOne({ _id: id }, { session });
      return diagram;
    });
  } finally {
    await session.endSession();
  }
};

export const rootGetDiagram = async (id: string) =>
  Diagram.findById(id).populate("exam").lean();
export const rootListDiagrams = async (
  cursor?: string,
  limitInput?: number,
) => {
  const limit = clampLimit(limitInput);
  const rows = await Diagram.find({ ...buildCursorFilter("createdAt", cursor) })
    .select(DIAGRAM_LIST_PROJECTION)
    .populate("exam")
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();
  return toDiagramPage(rows, limit);
};
