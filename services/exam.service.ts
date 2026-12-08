import Exam from "../models/exam.model.ts";
import Stat from "../models/stat.model.ts";
import Diagram from "../models/diagram.model.ts";
import mongoose from "mongoose";

import { UPDATE_OPTS } from "./utils.ts";

import type {
  CreateExamInput,
  UpdateExamPropertiesInput,
} from "../types/exam.d.ts";
import {
  clampLimit,
  buildCursorFilter,
  encodeCursor,
  type CursorPage,
} from "./utils.ts";
import { loadPopulated } from "./load.ts";
import { conflict, notFound } from "../errors/appError.ts";

const EXAM_LIST_PROJECTION =
  "_id title subtitle instructions description author year public diagram createdAt";
const EXAM_POPULATES = [
  { path: "author", select: "id name email role status createdAt updatedAt" },
];
const NOT_DELETED = { deletedAt: null };

// List public or author's exams
export const listExams = async (
  userId: string | undefined,
  cursor?: string,
  limitInput?: number,
): Promise<CursorPage<any>> => {
  const limit = clampLimit(limitInput);
  const filter = userId
    ? {
        ...NOT_DELETED,
        $or: [{ public: true }, { author: userId }],
        ...buildCursorFilter("createdAt", cursor),
      }
    : {
        ...NOT_DELETED,
        public: true,
        ...buildCursorFilter("createdAt", cursor),
      };
  const rows = await Exam.find(filter)
    .select(EXAM_LIST_PROJECTION) // ← sin questions/expression
    .populate(EXAM_POPULATES[0])
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items,
    hasMore,
    nextCursor: hasMore
      ? encodeCursor(
          items[items.length - 1].createdAt,
          String(items[items.length - 1]._id),
        )
      : null,
  };
};

// Get exam by ID only if it's public or belongs to the author
export const getExamById = async (id: string, userId: string | null) => {
  const filter = userId
    ? { ...NOT_DELETED, _id: id, $or: [{ public: true }, { author: userId }] }
    : { ...NOT_DELETED, _id: id, public: true };
  const exam = await Exam.findOne(filter).populate(EXAM_POPULATES[0]);
  return exam ? exam.toObject({ virtuals: true }) : null;
};

// List exams by author
export const listExamsByAuthor = async (
  authorId: string,
  cursor?: string,
  limitInput?: number,
): Promise<CursorPage<any>> => {
  const limit = clampLimit(limitInput);
  const rows = await Exam.find({
    ...NOT_DELETED,
    author: authorId,
    ...buildCursorFilter("createdAt", cursor),
  })
    .select(EXAM_LIST_PROJECTION)
    .populate(EXAM_POPULATES[0])
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();

  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return {
    items,
    hasMore,
    nextCursor: hasMore
      ? encodeCursor(
          items[items.length - 1].createdAt,
          String(items[items.length - 1]._id),
        )
      : null,
  };
};

// Create a new exam
export const createExam = async (input: CreateExamInput) => {
  const exam = await Exam.create(input);
  return loadPopulated(Exam, exam._id.toString(), EXAM_POPULATES);
};

// Update exam properties
export const updateExamProperties = async (
  id: string,
  input: Partial<UpdateExamPropertiesInput>,
) => {
  const exam = await Exam.findByIdAndUpdate(id, input, UPDATE_OPTS).populate(
    EXAM_POPULATES[0],
  );
  if (!exam || exam.deletedAt) throw notFound("Resource not found");
  return exam.toObject({ virtuals: true });
};

// Delete an exam
export const deleteExam = async (id: string) => {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const statsCount = await Stat.countDocuments({ exam: id }).session(
        session,
      );
      if (statsCount > 0) throw conflict("Conflict");

      const exam = await Exam.findByIdAndDelete(id)
        .session(session)
        .populate(EXAM_POPULATES[0]);
      if (!exam) throw notFound("Resource not found");

      await Diagram.deleteOne({ exam: id }, { session });
      return exam.toObject({ virtuals: true });
    });
  } finally {
    await session.endSession();
  }
};

// búsqueda de exámenes por pregunta (sobre Diagram.searchableQuestions)
export const searchExamsByQuestion = async (filter: {
  text?: string;
  answerType?: "SELECT" | "TEXT" | "NUMBER";
  optionValue?: string;
}) => {
  const elem: Record<string, any> = {};
  if (filter.text)
    elem.text = {
      $regex: filter.text.replace(/[.*?^${}()|[\]\\]/g, "\\$&"),
      $options: "i",
    };
  if (filter.answerType) elem.answerType = filter.answerType;
  if (filter.optionValue) elem.optionValues = filter.optionValue;
  if (Object.keys(elem).length === 0) return [];

  const diagrams = await Diagram.find({
    searchableQuestions: { $elemMatch: elem },
  })
    .select("exam")
    .lean();
  const examIds = diagrams.map((d: any) => d.exam);
  return Exam.find({ _id: { $in: examIds }, ...NOT_DELETED, public: true })
    .select(EXAM_LIST_PROJECTION)
    .populate(EXAM_POPULATES[0])
    .lean();
};
