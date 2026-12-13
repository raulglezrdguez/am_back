import mongoose from "mongoose";
import {
  buildSearchableQuestions,
  type ServerNode,
} from "./diagram.searchable.ts";

const Schema = mongoose.Schema;
const ObjectId = Schema.ObjectId;

const NODE_TYPES = [
  "input",
  "question",
  "http_request",
  "open_router",
  "output",
] as const;
const ANSWER_TYPES = ["SELECT", "TEXT", "NUMBER"] as const;

const PositionSchema = new Schema(
  { x: { type: Number, required: true }, y: { type: Number, required: true } },
  { _id: false },
);

const QuestionOptionSchema = new Schema(
  {
    id: { type: String, required: true },
    value: { type: String, required: true },
    content: { type: String, required: false },
  },
  { _id: false },
);

const EdgeSchema = new Schema(
  {
    id: { type: String, required: true },
    source: { type: String, required: true },
    target: { type: String, required: true },
    type: { type: String, required: false },
    data: {
      condition: { type: String, required: false },
    },
  },
  { _id: false },
);

const NodeSchema = new Schema(
  {
    id: { type: String, required: true },
    type: { type: String, enum: NODE_TYPES, required: true },
    position: { type: PositionSchema, required: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { _id: false },
);

const SearchableQuestionSchema = new Schema(
  {
    nodeId: { type: String, required: true },
    text: { type: String, required: true },
    answerType: { type: String, enum: ANSWER_TYPES, required: true },
    optionValues: { type: [String], default: [] },
  },
  { _id: false },
);

const validateLabel = (d: any): string | null =>
  d && typeof d.label === "string" && d.label ? null : "label required";

const DATA_VALIDATORS: Record<string, (d: any) => string | null> = {
  input: validateLabel,
  output: (d) => {
    if (validateLabel(d)) return "label required";
    if (typeof d.result !== "string") return "result must be string";
    return null;
  },
  question: (d) => {
    if (validateLabel(d)) return "label required";
    if (typeof d.question !== "string" || !d.question)
      return "question required";
    if (!["text", "select", "number"].includes(d.questionType))
      return "questionType invalid";
    if (d.questionType === "select") {
      if (!Array.isArray(d.options) || d.options.length === 0)
        return "select requires options";
      for (const o of d.options) {
        if (typeof o?.id !== "string" || typeof o?.value !== "string")
          return "option {id,value} required";
      }
    }
    return null;
  },
  http_request: (d) => {
    if (validateLabel(d)) return "label required";
    if (typeof d.endpoint !== "string" || !d.endpoint)
      return "endpoint required";
    if (!["GET", "POST", "PUT", "DELETE"].includes(d.method))
      return "method invalid";
    if (!["json", "text"].includes(d.responseType))
      return "responseType invalid";
    return null;
  },
  open_router: (d) => {
    if (validateLabel(d)) return "label required";
    if (typeof d.prompt !== "string" || !d.prompt) return "prompt required";
    if (d.model !== undefined && d.model !== null && d.model !== "") {
      if (typeof d.model !== "string") return "model must be string";
    }
    if (d.temperature !== undefined && d.temperature !== null) {
      if (typeof d.temperature !== "number" || !d.temperature)
        return "temperature must be a valid number";
    }
    return null;
  },
};

const DiagramSchema = new Schema(
  {
    exam: {
      type: ObjectId,
      ref: "Exam",
      required: true,
      unique: true,
      index: true,
    },
    nodes: { type: [NodeSchema], default: [], required: true },
    edges: { type: [EdgeSchema], default: [], required: true },

    viewport: {
      x: { type: Number, default: 0 },
      y: { type: Number, default: 0 },
      zoom: { type: Number, default: 1 },
    },
    searchableQuestions: { type: [SearchableQuestionSchema], default: [] },
  },
  { timestamps: true },
);

DiagramSchema.pre("validate", function (next) {
  const ids = new Set<string>();
  for (const node of this.nodes) {
    if (ids.has(node.id))
      return next(new Error(`Duplicate node id ${node.id}`));
    ids.add(node.id);
    const validator = DATA_VALIDATORS[node.type];
    if (!validator) return next(new Error(`Unknown node type ${node.type}`));
    const err = validator(node.data);
    if (err) return next(new Error(`Node ${node.id} (${node.type}): ${err}`));
  }
  for (const edge of this.edges) {
    if (!ids.has(edge.source))
      return next(new Error(`Edge ${edge.id}: unknown source ${edge.source}`));
    if (!ids.has(edge.target))
      return next(new Error(`Edge ${edge.id}: unknown target ${edge.target}`));
  }

  next();
});

// Construcción tras validar (datos ya consistentes)
DiagramSchema.pre("save", function (next) {
  this.set(
    "searchableQuestions",
    buildSearchableQuestions(this.nodes as unknown as ServerNode[]),
  );
  next();
});

// También en updates con findByIdAndUpdate (si los usas); con save() no hace falta.
DiagramSchema.pre("findOneAndUpdate", function (next) {
  const update = this.getUpdate() as any;
  const nodes = update?.nodes ?? update?.$set?.nodes;
  if (Array.isArray(nodes)) {
    update.$set = {
      ...(update.$set ?? {}),
      searchableQuestions: buildSearchableQuestions(nodes as ServerNode[]),
    };
    this.setUpdate(update);
  }
  next();
});

DiagramSchema.index({ "searchableQuestions.text": 1 });
DiagramSchema.index({ "searchableQuestions.optionValues": 1 });
DiagramSchema.index({ "searchableQuestions.answerType": 1 });

export default mongoose.model("Diagram", DiagramSchema);
