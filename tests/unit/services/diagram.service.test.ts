import { closeTestDB, connectTestDB } from "./setup.ts";
import Diagram from "../../../models/diagram.model.ts";
import Exam from "../../../models/exam.model.ts";
import User from "../../../models/user.model.ts";
import * as diagramService from "../../../services/diagram.service.ts";
import { CreateDiagramInput } from "../../../types/diagram.js";

beforeAll(async () => {
  await connectTestDB();
});

afterAll(async () => {
  await closeTestDB();
});

afterEach(async () => {
  await User.deleteMany({});
  await Diagram.deleteMany({});
});

describe("Diagram service", () => {
  it("should create a diagram", async () => {
    const user = await User.create({
      name: "Test User",
      email: "test@gmail.com",
      role: 1,
      status: 1,
    });
    const exam = await Exam.create({
      title: "Private Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: false,
      author: `${user._id}`,
      year: 2025,
    });
    const diagramData: CreateDiagramInput = {
      exam: exam._id.toString(),
      nodes: [
        {
          id: "node1",
          type: "question",
          position: { x: 0, y: 0 },
          data: {
            label: "Q1",
            question: "¿Fumas?",
            questionType: "select",
            options: [
              { id: "o1", value: "si" },
              { id: "o2", value: "no" },
            ],
          },
        },
        {
          id: "out",
          type: "output",
          position: { x: 0, y: 100 },
          data: { label: "Out", result: "A" },
        },
      ],
      edges: [{ id: "e1", source: "node1", target: "out" }],
      viewport: { x: 0, y: 0, zoom: 1 },
    };
    const diagram = await diagramService.createDiagram(
      diagramData,
      user._id.toString(),
    );
    expect(diagram).toBeDefined();
    expect(diagram.nodes[0].data.label).toBe("Q1");
    expect(diagram.edges).toBeDefined();
    expect(diagram.edges[0].source).toBe("node1");
    expect(diagram.edges[0].target).toBe("out");
  });

  it("should delete a diagram", async () => {
    const user = await User.create({
      name: "Delete User",
      email: "user@gmail.com",
      role: 1,
      status: 1,
    });
    const exam = await Exam.create({
      title: "Private Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: false,
      author: `${user._id}`,
      year: 2025,
    });
    const diagram = await diagramService.createDiagram(
      {
        exam: exam._id.toString(),
        nodes: [
          {
            id: "node1",
            type: "question",
            position: { x: 0, y: 0 },
            data: {
              label: "Q1",
              question: "¿Fumas?",
              questionType: "select",
              options: [
                { id: "o1", value: "si" },
                { id: "o2", value: "no" },
              ],
            },
          },
          {
            id: "out",
            type: "output",
            position: { x: 0, y: 100 },
            data: { label: "Out", result: "A" },
          },
        ],
        edges: [{ id: "e1", source: "node1", target: "out" }],
        viewport: { x: 0, y: 0, zoom: 1 },
      },
      user._id.toString(),
    );
    const deletedDiagram = await diagramService.deleteDiagram(
      diagram._id.toString(),
      user._id.toString(),
    );
    expect(deletedDiagram).toBeDefined();
    expect(deletedDiagram?._id.toString()).toBe(diagram._id.toString());
  });
});
