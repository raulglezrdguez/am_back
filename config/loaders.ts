import DataLoader from "dataloader";
import Diagram from "../models/diagram.model.ts";
import Exam from "../models/exam.model.ts";

const AUTHOR_POPULATE = "id name email role status createdAt updatedAt";

const batchDiagramsByExam = async (examIds: readonly string[]) => {
  const rows = await Diagram.find({ exam: { $in: examIds } })
    .populate("exam")
    .lean();
  const byExam = new Map(
    rows.map((d: any) => [String(d.exam?._id ?? d.exam), d]),
  );
  return examIds.map((id) => byExam.get(String(id)) ?? null);
};

const batchExamsById = async (examIds: readonly string[]) => {
  const rows = await Exam.find({ _id: { $in: examIds } })
    .populate("author", AUTHOR_POPULATE)
    .lean();
  const byId = new Map(rows.map((e: any) => [String(e._id), e]));
  return examIds.map((id) => byId.get(String(id)) ?? null);
};

export const createLoaders = () => ({
  diagramByExam: new DataLoader<string, any>(batchDiagramsByExam),
  examById: new DataLoader<string, any>(batchExamsById),
});

export type Loaders = ReturnType<typeof createLoaders>;
