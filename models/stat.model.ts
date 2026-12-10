import mongoose from "mongoose";

const Schema = mongoose.Schema;
const ObjectId = Schema.ObjectId;

const ANSWER_TYPES = ["SELECT", "TEXT", "NUMBER"] as const;
const NODE_TYPES = [
  "input",
  "question",
  "http_request",
  "open_router",
  "output",
] as const;

const statSchema = new Schema(
  {
    exam: { type: ObjectId, ref: "Exam", required: true },
    patient: { type: ObjectId, ref: "Patient", required: true },
    author: { type: ObjectId, ref: "User", required: true },
    completedAt: { type: Date, required: true },
    result: {
      value: { type: String, required: true },
      text: { type: String, required: true },
    },
    answers: [
      {
        id: { type: String, required: true },
        answer: { type: String, required: true },
        nodeType: { type: String, enum: NODE_TYPES, required: true },
        questionText: { type: String, required: false },
        answerType: { type: String, enum: ANSWER_TYPES, required: false },
      },
    ],
    address: { type: String, required: false },
    // Referencia al Center por su id de negocio (string de 8 dígitos)
    center: {
      type: String,
      ref: "Center",
      required: false,
      match: /^\d{8}$/,
    },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

statSchema.index({ author: 1, completedAt: -1 }); // listados por autor
statSchema.index({ exam: 1, completedAt: -1 }); // stats por examen
statSchema.index({ patient: 1, completedAt: -1 }); // stats por paciente
statSchema.index({ center: 1, completedAt: -1 }); // stats por centro
statSchema.index({ completedAt: -1 }); // listado global admin
statSchema.index({ "answers.questionText": 1, "answers.answer": 1 });
statSchema.index({ "answers.id": 1, "answers.answer": 1 });

export default mongoose.model("Stat", statSchema);
