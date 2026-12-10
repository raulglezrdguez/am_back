import mongoose from "mongoose";
import {
  escapeRegex,
  clampLimit,
  buildCursorFilter,
  encodeCursor,
  type CursorPage,
} from "./utils.ts";
import Stat from "../models/stat.model.ts";
import Patient from "../models/patient.model.ts";
import Exam from "../models/exam.model.ts";
import Diagram from "../models/diagram.model.ts";
import Center from "../models/geo.model.ts"; // CenterModel (default export)
import { conflict } from "../errors/appError.ts";
import type {
  CreateStatInput,
  StatFilterInput,
  StatResult,
} from "../types/stat.d.ts";

import { buildAuthorScope, type StatActor } from "./stat.policy.ts";
import { gqlError } from "../graphql/authz.ts";
import { notFound } from "../errors/appError.ts";

const NOT_DELETED = { deletedAt: null };

const populateExamMinimal = {
  path: "exam",
  select: "title subtitle year",
  populate: { path: "author", select: "name" },
};
const populateExamFull = {
  path: "exam",
  select: "title subtitle year author",
  populate: {
    path: "author",
    select: "name email role status createdAt updatedAt",
  },
};

const populatePatientMin = {
  path: "patient",
  select: "identifier name birthDate sex",
};
const populateAuthorFull = {
  path: "author",
  select: "id name email role status createdAt updatedAt",
};
// Center se popula por su id de negocio (string de 8 dígitos), no por _id
const populateCenter = {
  path: "center",
  select: "id name municipalityId provinceId centerType consecutive address",
  foreignField: "id",
  justOne: true,
};

const STAT_PROJECTION =
  "exam patient author completedAt result answers address center createdAt";

export type StatListOptions = {
  actor: StatActor;
  limit?: number;
  cursor?: string;
};

const buildBaseScope = (actor: StatActor) => buildAuthorScope(actor);

function toCursorPage<T extends { _id: any; completedAt: Date }>(
  rows: T[],
  limit: number,
  cursorOf: (row: T) => string,
): CursorPage<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? cursorOf(items[items.length - 1]) : null;
  return { items, nextCursor, hasMore };
}

export const getStatById = async (id: string, actor: StatActor) => {
  const stat = await Stat.findOne({ _id: id, ...buildAuthorScope(actor) })
    .select(STAT_PROJECTION)
    .populate(populateExamFull)
    .populate(populatePatientMin)
    .populate(populateAuthorFull)
    .populate(populateCenter)
    .lean();
  return stat;
};

export const getStatsByPatient = async (
  id: string,
  actor: StatActor,
  options: StatListOptions = { actor },
): Promise<CursorPage<Record<string, any>>> => {
  const limit = clampLimit(options.limit);
  const filter = {
    patient: id,
    ...buildBaseScope(actor),
    ...buildCursorFilter("completedAt", options.cursor),
  };

  const items = await Stat.find(filter)
    .select(STAT_PROJECTION)
    .populate(populateExamMinimal)
    .populate(populatePatientMin)
    .populate(populateAuthorFull)
    .populate(populateCenter)
    .sort({ completedAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();

  return toCursorPage(items, limit, (s: any) =>
    encodeCursor(s.completedAt, String(s._id)),
  );
};

export const getStatsByExam = async (
  id: string,
  actor: StatActor,
  options: StatListOptions = { actor },
): Promise<CursorPage<Record<string, any>>> => {
  const limit = clampLimit(options.limit);
  const filter = {
    exam: id,
    ...buildBaseScope(actor),
    ...buildCursorFilter("completedAt", options.cursor),
  };

  const items = await Stat.find(filter)
    .select(STAT_PROJECTION)
    .populate(populateExamMinimal)
    .populate(populatePatientMin)
    .populate(populateAuthorFull)
    .populate(populateCenter)
    .sort({ completedAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();

  return toCursorPage(items, limit, (s: any) =>
    encodeCursor(s.completedAt, String(s._id)),
  );
};

// getStats (listado con filtros) con cursor
export const getStats = async (
  filter: StatFilterInput,
  options: StatListOptions,
): Promise<CursorPage<Record<string, any>>> => {
  const { actor } = options;
  const limit = clampLimit(options.limit);
  const mongoFilter: Record<string, any> = { ...buildAuthorScope(actor) };

  if (filter.examId) mongoFilter.exam = filter.examId;
  if (filter.resultValue) mongoFilter["result.value"] = filter.resultValue;
  if (filter.address) {
    mongoFilter.address = {
      $regex: escapeRegex(filter.address),
      $options: "i",
    };
  }
  if (filter.centerId) mongoFilter.center = filter.centerId;
  if (filter.completedAt) {
    mongoFilter.completedAt = { $lte: new Date(filter.completedAt) };
  }

  Object.assign(mongoFilter, buildCursorFilter("completedAt", options.cursor));

  const items = await Stat.find(mongoFilter)
    .select(STAT_PROJECTION)
    .populate(populateExamMinimal)
    .populate(populateAuthorFull)
    .populate(populatePatientMin)
    .populate(populateCenter)
    .sort({ completedAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();

  return toCursorPage(items, limit, (s: any) =>
    encodeCursor(s.completedAt, String(s._id)),
  );
};

export const createStat = async (input: CreateStatInput, actor: StatActor) => {
  if (!actor || (actor.role !== 0 && input.authorId !== actor.id)) {
    throw gqlError(notFound("Resource not found"));
  }

  const session = await mongoose.startSession();
  try {
    const created = await session.withTransaction(async () => {
      const patientFilter =
        actor.role === 0
          ? { _id: input.patientId }
          : {
              _id: input.patientId,
              $or: [{ owner: actor.id }, { sharedWith: actor.id }],
            };
      const patient = await Patient.findOne(patientFilter)
        .session(session)
        .lean();
      if (!patient) throw gqlError(notFound("Resource not found"));

      const examFilter =
        actor.role === 0
          ? { _id: input.examId }
          : {
              _id: input.examId,
              $or: [{ public: true }, { author: actor.id }],
            };
      const exam = await Exam.findOne(examFilter).session(session).lean();
      if (!exam) throw gqlError(notFound("Resource not found"));

      // Validar center si viene
      if (input.centerId) {
        if (!/^\d{8}$/.test(input.centerId))
          throw gqlError(conflict("Invalid centerId format"));
        const center = await Center.findOne({ id: input.centerId })
          .session(session)
          .lean();
        if (!center) throw gqlError(notFound("Center not found"));
      }

      const diagram = await Diagram.findOne({ exam: input.examId })
        .session(session)
        .lean();
      if (!diagram) throw gqlError(notFound("Resource not found"));
      const nodesById = new Map(
        ((diagram.nodes ?? []) as any[]).map((n) => [n.id as string, n]),
      );
      const ANSWER_TYPE_MAP: Record<string, "SELECT" | "TEXT" | "NUMBER"> = {
        select: "SELECT",
        text: "TEXT",
        number: "NUMBER",
      };
      const answersToPersist = input.answers.map((ans) => {
        const node = nodesById.get(ans.id);
        if (!node) throw gqlError(notFound("Resource not found"));
        if (ans.nodeType !== node.type)
          throw gqlError(conflict("Answer nodeType does not match diagram"));
        if (node.type === "question") {
          const d = node.data as any;
          const expected = ANSWER_TYPE_MAP[d.questionType];
          if (ans.questionText !== d.question || ans.answerType !== expected)
            throw gqlError(conflict("Answer does not match diagram question"));
          if (d.questionType === "select") {
            const valid = (d.options ?? []).some(
              (o: any) => String(o.value) === String(ans.answer),
            );
            if (!valid)
              throw gqlError(conflict("Answer is not a valid option"));
          }
          if (
            d.questionType === "number" &&
            !Number.isFinite(Number(ans.answer))
          )
            throw gqlError(conflict("Answer is not a valid number"));
          return {
            id: ans.id,
            answer: String(ans.answer),
            nodeType: node.type,
            questionText: d.question,
            answerType: expected,
          };
        }
        return { id: ans.id, answer: String(ans.answer), nodeType: node.type };
      });

      const [doc] = await Stat.create(
        [
          {
            exam: input.examId,
            patient: input.patientId,
            author: input.authorId,
            completedAt: input.completedAt,
            result: {
              value: input.result.value,
              text: input.result.text,
            } as StatResult,
            answers: answersToPersist,
            address: input.address,
            center: input.centerId,
          },
        ],
        { session },
      );

      return await Stat.findOne({ _id: doc._id, ...buildAuthorScope(actor) })
        .session(session)
        .populate(populateExamFull)
        .populate(populatePatientMin)
        .populate(populateAuthorFull)
        .populate(populateCenter)
        .lean();
    });
    if (!created) throw gqlError(notFound("Resource not found"));
    return created;
  } finally {
    await session.endSession();
  }
};

export const deleteStat = async (id: string) => {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const stat = await Stat.findByIdAndDelete(id)
        .session(session)
        .select(STAT_PROJECTION)
        .populate(populateExamMinimal)
        .populate(populatePatientMin)
        .populate(populateAuthorFull)
        .populate(populateCenter)
        .lean();
      if (!stat) throw gqlError(notFound("Resource not found"));

      return stat;
    });
  } finally {
    await session.endSession();
  }
};

export const countStatsByAnswer = async (
  questionText: string,
  answer: string,
  actor: StatActor,
) =>
  Stat.countDocuments({
    ...buildAuthorScope(actor),
    answers: { $elemMatch: { questionText, answer } },
  });
