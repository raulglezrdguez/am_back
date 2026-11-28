import { Types } from "mongoose";
import { closeTestDB, connectTestDB } from "./setup.ts";
import Exam from "../../../models/exam.model.ts";
import User from "../../../models/user.model.ts";
import * as examService from "../../../services/exam.service.ts";
import type {
  CreateExamInput,
  ExpressionInput,
  QuestionInput,
  UpdateExamPropertiesInput,
} from "../../../types/exam.d.ts";
import { Answer, Operator } from "../../../types/exam_enums.ts";

beforeAll(async () => {
  await connectTestDB();
});

afterAll(async () => {
  await closeTestDB();
});

afterEach(async () => {
  await User.deleteMany({});
  await Exam.deleteMany({});
});

describe("ExamServise", () => {
  it("should list only public exams", async () => {
    const user = await User.create({
      name: "Bob",
      email: "bob@test.com",
      role: 1,
      status: 1,
    });
    await Exam.create({
      title: "Private Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: false,
      author: `${user._id}`,
      year: 2025,
      expression: [],
      questions: [],
    });
    await Exam.create({
      title: "Public Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      author: `${user._id}`,
      public: true,
      year: 2025,
      expression: [],
      questions: [],
    });

    const otherUser = await User.create({
      name: "Ana",
      email: "ana@test.com",
      role: 1,
      status: 1,
    });
    await Exam.create({
      title: "Private Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: false,
      author: `${otherUser._id}`,
      year: 2025,
      expression: [],
      questions: [],
    });

    const page = await examService.listExams();
    expect(page.items).toHaveLength(1);
  });

  it("should list exams by author", async () => {
    const user = await User.create({
      name: "Bob",
      email: "bob@test.com",
      role: 1,
      status: 1,
    });
    await Exam.create({
      title: "Private Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: false,
      author: `${user._id}`,
      year: 2025,
      expression: [],
      questions: [],
    });
    await Exam.create({
      title: "Public Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      author: `${user._id}`,
      public: true,
      year: 2025,
      expression: [],
      questions: [],
    });
    const otherUser = await User.create({
      name: "Any",
      email: "any@test.com",
      role: 1,
      status: 1,
    });
    await Exam.create({
      title: "Private Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: false,
      author: `${otherUser._id}`,
      year: 2025,
      expression: [],
      questions: [],
    });

    const page = await examService.listExamsByAuthor(`${user._id}`);
    expect(page.items).toHaveLength(2);
  });

  it("should get exam by id if public or belongs to author", async () => {
    const user = await User.create({
      name: "Bob",
      email: "bob@test.com",
      role: 1,
      status: 1,
    });
    const userExam1 = await Exam.create({
      title: "Private Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: false,
      author: `${user._id}`,
      year: 2025,
      expression: [],
      questions: [],
    });
    const userExam2 = await Exam.create({
      title: "Public Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      author: `${user._id}`,
      public: true,
      year: 2025,
      expression: [],
      questions: [],
    });
    const otherUser = await User.create({
      name: "Any",
      email: "any@test.com",
      role: 1,
      status: 1,
    });
    const otherUserExam = await Exam.create({
      title: "Other Public Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: true,
      author: `${otherUser._id}`,
      year: 2025,
      expression: [],
      questions: [],
    });

    // Accessing public exam
    const publicExam = await examService.getExamById(`${userExam2._id}`, null);
    expect(publicExam).not.toBeNull();
    expect(publicExam?.title).toBe("Public Exam");
    expect(publicExam?.author).toBeDefined();
    expect(publicExam?.author._id.toString()).toBe(user._id.toString());

    // Accessing user's private exam
    const privateExamAsAuthor = await examService.getExamById(
      `${userExam1._id}`,
      `${user._id}`,
    );
    expect(privateExamAsAuthor).not.toBeNull();
    expect(privateExamAsAuthor?.title).toBe("Private Exam");
    expect(privateExamAsAuthor?.author).toBeDefined();
    expect(privateExamAsAuthor?.author._id.toString()).toBe(
      user._id.toString(),
    );

    // Accessing other user's private exam
    const otherUserPrivateExam = await examService.getExamById(
      `${userExam1._id}`,
      `${otherUser._id}`,
    );
    expect(otherUserPrivateExam).toBeNull();

    // Accessing other user's private exam
    const otherPrivateExam = await examService.getExamById(
      `${userExam1._id}`,
      null,
    );
    expect(otherPrivateExam).toBeNull();

    // Accessing other user's public exam
    const otherPublicExam = await examService.getExamById(
      `${otherUserExam._id}`,
      null,
    );
    expect(otherPublicExam).not.toBeNull();
    expect(otherPublicExam?.title).toBe("Other Public Exam");
    expect(otherPublicExam?.author).toBeDefined();
    expect(otherPublicExam?.author._id.toString()).toBe(
      otherUser._id.toString(),
    );
  });

  it("should create an exam", async () => {
    const user = await User.create({
      name: "Bob",
      email: "bob@test.com",
      role: 1,
      status: 1,
    });
    const input: CreateExamInput = {
      title: "Exam title",
      subtitle: "Exam subtitle",
      description: "Exam description",
      instructions: "Exam instructions",
      author: `${user._id}`,
      public: true,
      year: 2025,
    };

    const exam = await examService.createExam(input);

    if (exam == null) {
      throw new Error("Exam creation failed");
    }
    expect(exam).toBeDefined();
    expect(exam._id).toBeDefined();
    expect(exam.title).toBe("Exam title");
    expect(exam.subtitle).toBe("Exam subtitle");
    expect(exam.description).toBe("Exam description");
    expect(exam.instructions).toBe("Exam instructions");
    expect(exam.author).toBeDefined();
    expect(exam.author._id.toString()).toBe(user._id.toString());
    expect(exam.public).toBe(true);
    expect(exam.year).toBe(2025);
  });

  it("should update exam properties", async () => {
    const user = await User.create({
      name: "Bob",
      email: "bob@test.com",
      role: 1,
      status: 1,
    });
    const exam = await Exam.create({
      title: "Exam title",
      subtitle: "Exam subtitle",
      description: "Exam description",
      instructions: "Exam instructions",
      author: `${user._id}`,
      public: true,
      year: 2025,
    });

    const input: Partial<UpdateExamPropertiesInput> = {
      title: "Updated Exam title",
      public: false,
    };

    const updatedExam = await examService.updateExamProperties(
      `${exam._id}`,
      input,
    );
    expect(updatedExam).not.toBeNull();
    expect(updatedExam?.title).toBe("Updated Exam title");
    expect(updatedExam?.public).toBe(false);
  });

  it("should delete an exam", async () => {
    const user = await User.create({
      name: "Bob",
      email: "bob@test.com",
      role: 1,
      status: 1,
    });
    const input: CreateExamInput = {
      title: "Exam title",
      subtitle: "Exam subtitle",
      description: "Exam description",
      instructions: "Exam instructions",
      author: `${user._id}`,
      public: true,
      year: 2025,
    };

    const exam = await examService.createExam(input);

    if (exam == null) {
      throw new Error("Exam creation failed");
    }
    await examService.deleteExam(exam._id.toString());
    const deletedExam = await Exam.findByIdAndDelete(exam._id.toString());
    expect(deletedExam).toBeNull();
  });

  it("should throw error when deleting non-existing exam", async () => {
    const nonExistingExamId = new Types.ObjectId().toString();

    await expect(examService.deleteExam(nonExistingExamId)).rejects.toThrow(
      "Resource not found",
    );
  });
});
