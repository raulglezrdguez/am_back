import mongoose from "mongoose";

const Schema = mongoose.Schema;
const ObjectId = Schema.ObjectId;

const examSchema = new Schema(
  {
    title: { type: String, required: true },
    subtitle: { type: String, required: true },
    instructions: { type: String, required: true },
    description: { type: String, required: true },
    author: { type: ObjectId, ref: "User", required: true },
    year: { type: Number, required: true },
    public: { type: Boolean, required: true, default: false },
    diagram: {
      type: ObjectId,
      ref: "Diagram",
      required: false,
      unique: true,
      sparse: true,
    },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true },
);

examSchema.index({ author: 1, createdAt: -1 });
examSchema.index({ public: 1, createdAt: -1 });

export default mongoose.model("Exam", examSchema);
