import request from "supertest";

import { createServer } from "../../app.ts";
import User from "../../models/user.model.ts";
import Exam from "../../models/exam.model.ts";
import Diagram from "../../models/diagram.model.ts";
import { closeTestDB, connectTestDB } from "./setup.ts";
import { testToken } from "./auth.helper.ts";

let httpServer: import("http").Server;
let apolloServer: import("@apollo/server").ApolloServer<any>;
beforeAll(async () => {
  await connectTestDB();
  ({ httpServer, apolloServer } = await createServer());
});

afterAll(async () => {
  (global as any).__TEST_TEAR_DOWN__ = true;

  await apolloServer.stop();
  await closeTestDB();

  await new Promise((resolve) => httpServer.close(resolve));

  const admin = await import("firebase-admin");
  const apps = admin.apps;
  for (let i = 0; i < apps?.length; i++) {
    await apps[i]?.delete();
  }
});

afterEach(async () => {
  await User.deleteMany({});
  await Diagram.deleteMany({});
});

const gql = (q: any) => ({ query: q });

describe("Diagram Resolvers", () => {
  describe("Query diagrams", () => {
    it("myDiagrams query", async () => {
      const user = await User.create({
        name: "Test User",
        email: "user@gmail.com",
        status: 1,
        role: 1,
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
      const diagram = await Diagram.create({
        exam: exam._id,
        nodes: [
          {
            id: "q1",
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
        edges: [{ id: "e1", source: "q1", target: "out" }],
      });
      await Exam.findByIdAndUpdate(exam._id, { diagram: diagram._id });

      const token = testToken(user._id);

      const query = `{
        myDiagrams {
          items {
            _id
          }
        }
      }`;

      const response = await request(httpServer)
        .post("/graphql")
        .set("Authorization", `Bearer ${token}`)
        .send(gql(query));

      expect(response.status).toBe(200);

      const myDiagrams = response.body.data.myDiagrams.items;
      expect(myDiagrams).toBeDefined();
      expect(myDiagrams).toHaveLength(1);
    });

    it("myDiagram query", async () => {
      const user = await User.create({
        name: "Test User",
        email: "user@gmail.com",
        status: 1,
        role: 1,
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
      const diagram = await Diagram.create({
        exam: exam._id,
        nodes: [
          {
            id: "q1",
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
        edges: [{ id: "e1", source: "q1", target: "out" }],
      });
      await Exam.findByIdAndUpdate(exam._id, { diagram: diagram._id });

      const token = testToken(user._id);

      const query = `{
        myDiagram(examId: "${exam._id.toString()}") {
            _id
        }
    }`;

      const response = await request(httpServer)
        .post("/graphql")
        .set("Authorization", `Bearer ${token}`)
        .send(gql(query));

      expect(response.status).toBe(200);
      const myDiagram = response.body.data.myDiagram;
      expect(myDiagram).toBeDefined();
    });

    it("publicDiagrams query", async () => {
      const user = await User.create({
        name: "Test User",
        email: "test@gmail.com",
        status: 1,
        role: 1,
      });
      const exam = await Exam.create({
        title: "Private Exam",
        subtitle: "Subtitle",
        description: "Description",
        instructions: "Instructions",
        public: true,
        author: `${user._id}`,
        year: 2025,
      });
      const diagram = await Diagram.create({
        exam: exam._id,
        nodes: [
          {
            id: "q1",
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
        edges: [{ id: "e1", source: "q1", target: "out" }],
      });
      await Exam.findByIdAndUpdate(exam._id, { diagram: diagram._id });

      const query = `{
        publicDiagrams {
            _id
        }
    }`;

      const response = await request(httpServer)
        .post("/graphql")
        .send(gql(query));

      expect(response.status).toBe(200);
      const publicDiagrams = response.body.data.publicDiagrams;
      expect(publicDiagrams).toBeDefined();
      expect(publicDiagrams).toHaveLength(1);
    });

    it("publicDiagram query", async () => {
      const user = await User.create({
        name: "Test User",
        email: "test@gmail.com",
        status: 1,
        role: 1,
      });
      const exam = await Exam.create({
        title: "Private Exam",
        subtitle: "Subtitle",
        description: "Description",
        instructions: "Instructions",
        public: true,
        author: `${user._id}`,
        year: 2025,
      });
      const diagram = await Diagram.create({
        exam: exam._id,
        nodes: [
          {
            id: "q1",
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
        edges: [{ id: "e1", source: "q1", target: "out" }],
      });
      await Exam.findByIdAndUpdate(exam._id, { diagram: diagram._id });

      const query = `{
        publicDiagram(examId: "${diagram._id.toString()}") {
            _id
        }
    }`;

      const response = await request(httpServer)
        .post("/graphql")
        .send(gql(query));

      expect(response.status).toBe(200);
      const publicDiagram = response.body.data.publicDiagram;
      expect(publicDiagram).toBeDefined();
    });

    it("rootDiagrams query", async () => {
      const adminUser = await User.create({
        name: "Admin User",
        email: "admin@gmail.com",
        status: 1,
        role: 0,
      });
      const user = await User.create({
        name: "Normal User",
        email: "user@gmail.com",
        status: 1,
        role: 1,
      });
      const exam = await Exam.create({
        title: "Private Exam",
        subtitle: "Subtitle",
        description: "Description",
        instructions: "Instructions",
        public: true,
        author: `${user._id}`,
        year: 2025,
      });
      const diagram = await Diagram.create({
        exam: exam._id,
        nodes: [
          {
            id: "q1",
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
        edges: [{ id: "e1", source: "q1", target: "out" }],
      });
      await Exam.findByIdAndUpdate(exam._id, { diagram: diagram._id });

      const token = testToken(adminUser._id);

      const query = `{
        rootDiagrams {
            _id
        }
    }`;

      const response = await request(httpServer)
        .post("/graphql")
        .set("Authorization", `Bearer ${token}`)
        .send(gql(query));

      expect(response.status).toBe(200);
      const rootDiagrams = response.body.data.rootDiagrams;
      expect(rootDiagrams).toBeDefined();
      expect(rootDiagrams).toHaveLength(1);
    });

    it("rootDiagram query", async () => {
      const adminUser = await User.create({
        name: "Admin User",
        email: "admin@gmail.com",
        status: 1,
        role: 0,
      });
      const user = await User.create({
        name: "Normal User",
        email: "user@gmail.com",
        status: 1,
        role: 1,
      });
      const exam = await Exam.create({
        title: "Private Exam",
        subtitle: "Subtitle",
        description: "Description",
        instructions: "Instructions",
        public: true,
        author: `${user._id}`,
        year: 2025,
      });
      const diagram = await Diagram.create({
        exam: exam._id,
        nodes: [
          {
            id: "q1",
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
        edges: [{ id: "e1", source: "q1", target: "out" }],
      });
      await Exam.findByIdAndUpdate(exam._id, { diagram: diagram._id });

      const token = testToken(adminUser._id);

      const query = `{
        rootDiagram(id: "${diagram._id.toString()}") {
            _id
        }
    }`;

      const response = await request(httpServer)
        .post("/graphql")
        .set("Authorization", `Bearer ${token}`)
        .send(gql(query));

      expect(response.status).toBe(200);
      const rootDiagram = response.body.data.rootDiagram;
    });
  });

  describe("Mutation createDiagram", () => {
    it("creates a new diagram", async () => {
      const user = await User.create({
        name: "Test User",
        email: "test@gmail.com",
        status: 1,
        role: 1,
      });
      const exam = await Exam.create({
        title: "Private Exam",
        subtitle: "Subtitle",
        description: "Description",
        instructions: "Instructions",
        public: true,
        author: `${user._id}`,
        year: 2025,
      });

      const token = testToken(user._id);

      const mutation = `mutation {
        createDiagram(input: {
            exam: "${exam._id.toString()}",
            nodes: [
              {
                id: "q1",
                type: question,
                position: { x: 0, y: 0 },
                data: {
                  label: "Q1",
                  question: "¿Fumas?",
                  questionType: select,
                  options: [
                    { id: "o1", value: "si" },
                    { id: "o2", value: "no" },
                  ],
                },
              },
              {
                id: "out",
                type: output,
                position: { x: 0, y: 100 },
                data: { label: "Out", result: "A" },
              },
            ],
            edges: [{ id: "e1", source: "q1", target: "out" }],
            viewport:  { x: 0, y: 0, zoom: 1 }
        }) {
            _id
        }
    }`;

      const response = await request(httpServer)
        .post("/graphql")
        .set("Authorization", `Bearer ${token}`)
        .send(gql(mutation));

      expect(response.status).toBe(200);
      const createdDiagram = response.body.data.createDiagram;
      expect(createdDiagram).toBeDefined();
      expect(createdDiagram._id).toBeDefined();
    });

    it("fails to create diagram when not authenticated", async () => {
      const user = await User.create({
        name: "Test User",
        email: "test@gmail.com",
        status: 1,
        role: 1,
      });
      const exam = await Exam.create({
        title: "Private Exam",
        subtitle: "Subtitle",
        description: "Description",
        instructions: "Instructions",
        public: true,
        author: `${user._id}`,
        year: 2025,
      });
      const mutation = `mutation {
        createDiagram(input: {
            exam: "${exam._id.toString()}",
            nodes: [
              {
                id: "q1",
                type: question,
                position: { x: 0, y: 0 },
                data: {
                  label: "Q1",
                  question: "¿Fumas?",
                  questionType: select,
                  options: [
                    { id: "o1", value: "si" },
                    { id: "o2", value: "no" },
                  ],
                },
              },
              {
                id: "out",
                type: output,
                position: { x: 0, y: 100 },
                data: { label: "Out", result: "A" },
              },
            ],
            edges: [{ id: "e1", source: "q1", target: "out" }],
            viewport:  { x: 0, y: 0, zoom: 1 }
          }) {
              _id
          }
      }`;

      const response = await request(httpServer)
        .post("/graphql")
        .send(gql(mutation));

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toBe("Authentication required");
    });

    it("fails to create diagram with invalid token", async () => {
      const user = await User.create({
        name: "Test User",
        email: "test@gmail.com",
        status: 1,
        role: 1,
      });
      const exam = await Exam.create({
        title: "Private Exam",
        subtitle: "Subtitle",
        description: "Description",
        instructions: "Instructions",
        public: true,
        author: `${user._id}`,
        year: 2025,
      });
      const mutation = `mutation {
        createDiagram(input: {
            exam: "${exam._id.toString()}",
            nodes: [
              {
                id: "q1",
                type: question,
                position: { x: 0, y: 0 },
                data: {
                  label: "Q1",
                  question: "¿Fumas?",
                  questionType: select,
                  options: [
                    { id: "o1", value: "si" },
                    { id: "o2", value: "no" },
                  ],
                },
              },
              {
                id: "out",
                type: output,
                position: { x: 0, y: 100 },
                data: { label: "Out", result: "A" },
              },
            ],
            edges: [{ id: "e1", source: "q1", target: "out" }],
            viewport:  { x: 0, y: 0, zoom: 1 }
          }) {
              _id
          }
      }`;

      const response = await request(httpServer)
        .post("/graphql")
        .set("Authorization", `Bearer invalidtoken`)
        .send(gql(mutation));

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toBe("Authentication required");
    });

    it("fails to create diagram when missing required fields", async () => {
      const user = await User.create({
        name: "Test User",
        email: "test@gmail.com",
        status: 1,
        role: 1,
      });

      const mutation = `mutation {
        createDiagram(input: {
            nodes: [
              {
                id: "q1",
                type: question,
                position: { x: 0, y: 0 },
                data: {
                  label: "Q1",
                  question: "¿Fumas?",
                  questionType: select,
                  options: [
                    { id: "o1", value: "si" },
                    { id: "o2", value: "no" },
                  ],
                },
              },
              {
                id: "out",
                type: output,
                position: { x: 0, y: 100 },
                data: { label: "Out", result: "A" },
              },
            ],
            edges: [{ id: "e1", source: "q1", target: "out" }],
            viewport:  { x: 0, y: 0, zoom: 1 }
          }) {
              _id
          }
      }`;

      const token = testToken(user._id);

      const response = await request(httpServer)
        .post("/graphql")
        .set("Authorization", `Bearer ${token}`)
        .send(gql(mutation));

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toContain(
        'Field "CreateDiagramInput.exam" of required type "ID!" was not provided.',
      );
    });

    it("fails to create diagram when user does not exist", async () => {
      const token = testToken("609e129e1c4ae12f34567890");

      const user = await User.create({
        name: "Test User",
        email: "test@gmail.com",
        status: 1,
        role: 1,
      });
      const exam = await Exam.create({
        title: "Private Exam",
        subtitle: "Subtitle",
        description: "Description",
        instructions: "Instructions",
        public: true,
        author: `${user._id}`,
        year: 2025,
      });
      const mutation = `mutation {
        createDiagram(input: {
            exam: "${exam._id.toString()}",
            nodes: [
              {
                id: "q1",
                type: question,
                position: { x: 0, y: 0 },
                data: {
                  label: "Q1",
                  question: "¿Fumas?",
                  questionType: select,
                  options: [
                    { id: "o1", value: "si" },
                    { id: "o2", value: "no" },
                  ],
                },
              },
              {
                id: "out",
                type: output,
                position: { x: 0, y: 100 },
                data: { label: "Out", result: "A" },
              },
            ],
            edges: [{ id: "e1", source: "q1", target: "out" }],
            viewport:  { x: 0, y: 0, zoom: 1 }
          }) {
              _id
          }
      }`;

      const response = await request(httpServer)
        .post("/graphql")
        .set("Authorization", `Bearer ${token}`)
        .send(gql(mutation));

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toContain(
        "Authentication required",
      );
    });
  });

  describe("Mutation updateDiagram", () => {
    it("updates an existing diagram", async () => {
      const user = await User.create({
        name: "Test User",
        email: "test@gmail.com",
        status: 1,
        role: 1,
      });
      const exam = await Exam.create({
        title: "Private Exam",
        subtitle: "Subtitle",
        description: "Description",
        instructions: "Instructions",
        public: true,
        author: `${user._id}`,
        year: 2025,
      });

      const diagram = await Diagram.create({
        exam: exam._id,
        nodes: [
          {
            id: "q1",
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
        edges: [{ id: "e1", source: "q1", target: "out" }],
      });
      await Exam.findByIdAndUpdate(exam._id, { diagram: diagram._id });

      const token = testToken(user._id);

      const mutation = `mutation {
        updateDiagram(id: "${diagram._id.toString()}", input: {
            nodes: [
              {
                id: "q1",
                type: "question",
                position: { x: 0, y: 0 },
                data: {
                  label: "Q1",
                  question: "¿Fumas?",
                  questionType: "select",
                  options: [
                    { id: "o1", value: "SI" },
                    { id: "o2", value: "NO" },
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
            edges: [{ id: "e1", source: "q1", target: "out" }],
        }) {
            _id
        }
    }`;

      const response = await request(httpServer)
        .post("/graphql")
        .set("Authorization", `Bearer ${token}`)
        .send(gql(mutation));

      expect(response.status).toBe(200);
      const updatedDiagram = response.body.data.updateDiagram;
      expect(updatedDiagram).toBeDefined();
      expect(updatedDiagram._id).toBe(diagram._id.toString());
    });

    it("fails to update diagram when not authenticated", async () => {
      const user = await User.create({
        name: "Test User",
        email: "test@gmail.com",
        status: 1,
        role: 1,
      });
      const exam = await Exam.create({
        title: "Private Exam",
        subtitle: "Subtitle",
        description: "Description",
        instructions: "Instructions",
        public: true,
        author: `${user._id}`,
        year: 2025,
      });

      const diagram = await Diagram.create({
        exam: exam._id,
        nodes: [
          {
            id: "q1",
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
        edges: [{ id: "e1", source: "q1", target: "out" }],
      });
      await Exam.findByIdAndUpdate(exam._id, { diagram: diagram._id });

      const mutation = `mutation {
        updateDiagram(id: "${diagram._id.toString()}", input: {
            nodes: [
              {
                id: "q1",
                type: "question",
                position: { x: 0, y: 0 },
                data: {
                  label: "Q1",
                  question: "¿Fumas?",
                  questionType: "select",
                  options: [
                    { id: "o1", value: "SI" },
                    { id: "o2", value: "NO" },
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
            edges: [{ id: "e1", source: "q1", target: "out" }],
        }) {
            _id
        }
    }`;

      const response = await request(httpServer)
        .post("/graphql")
        .send(gql(mutation));

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toBe("Authentication required");
    });
  });

  describe("Mutation deleteDiagram", () => {
    it("deletes an existing diagram", async () => {
      const user = await User.create({
        name: "Test User",
        email: "test@gmail.com",
        status: 1,
        role: 1,
      });
      const exam = await Exam.create({
        title: "Private Exam",
        subtitle: "Subtitle",
        description: "Description",
        instructions: "Instructions",
        public: true,
        author: `${user._id}`,
        year: 2025,
      });

      const diagram = await Diagram.create({
        exam: exam._id,
        nodes: [
          {
            id: "q1",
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
        edges: [{ id: "e1", source: "q1", target: "out" }],
      });
      await Exam.findByIdAndUpdate(exam._id, { diagram: diagram._id });

      const token = testToken(user._id);

      const mutation = `mutation {
        deleteDiagram(id: "${diagram._id.toString()}") {
            _id
        }
      }`;

      const response = await request(httpServer)
        .post("/graphql")
        .set("Authorization", `Bearer ${token}`)
        .send(gql(mutation));

      expect(response.status).toBe(200);
      const deletedDiagram = response.body.data.deleteDiagram;
      expect(deletedDiagram).toBeDefined();
      expect(deletedDiagram._id).toBe(diagram._id.toString());
    });

    it("fails to delete diagram when not authenticated", async () => {
      const user = await User.create({
        name: "Test User",
        email: "test@gmail.com",
        status: 1,
        role: 1,
      });
      const exam = await Exam.create({
        title: "Private Exam",
        subtitle: "Subtitle",
        description: "Description",
        instructions: "Instructions",
        public: true,
        author: `${user._id}`,
        year: 2025,
      });

      const diagram = await Diagram.create({
        exam: exam._id,
        nodes: [
          {
            id: "q1",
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
        edges: [{ id: "e1", source: "q1", target: "out" }],
      });
      await Exam.findByIdAndUpdate(exam._id, { diagram: diagram._id });

      const mutation = `mutation {
        deleteDiagram(id: "${diagram._id.toString()}") {
            _id
        }
      }`;

      const response = await request(httpServer)
        .post("/graphql")
        .send(gql(mutation));

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toBe("Authentication required");
    });

    it("fails to delete diagram when not found", async () => {
      const user = await User.create({
        name: "Test User",
        email: "test@gmail.com",
        status: 1,
        role: 1,
      });

      const token = testToken(user._id);

      const mutation = `mutation {
        deleteDiagram(id: "609e129e1c4ae12f34567890") {
            _id
        }
      }`;

      const response = await request(httpServer)
        .post("/graphql")
        .set("Authorization", `Bearer ${token}`)
        .send(gql(mutation));

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toBe("Resource not found");
    });

    it("fails to delete diagram when user is not the author", async () => {
      const otherUser = await User.create({
        name: "Other User",
        email: "other@example.com",
        status: 1,
        role: 1,
      });

      const user = await User.create({
        name: "Test User",
        email: "test@gmail.com",
        status: 1,
        role: 1,
      });
      const exam = await Exam.create({
        title: "Private Exam",
        subtitle: "Subtitle",
        description: "Description",
        instructions: "Instructions",
        public: true,
        author: `${user._id}`,
        year: 2025,
      });

      const diagram = await Diagram.create({
        exam: exam._id,
        nodes: [
          {
            id: "q1",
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
        edges: [{ id: "e1", source: "q1", target: "out" }],
      });
      await Exam.findByIdAndUpdate(exam._id, { diagram: diagram._id });

      const token = testToken(otherUser._id);

      const mutation = `mutation {
        deleteDiagram(id: "${diagram._id.toString()}") {
            _id
        }
    }`;

      const response = await request(httpServer)
        .post("/graphql")
        .set("Authorization", `Bearer ${token}`)
        .send(gql(mutation));

      expect(response.status).toBe(200);
      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].message).toBe("Resource not found");
    });
  });
});
