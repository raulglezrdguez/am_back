import request from "supertest";

import { createServer } from "../../app.ts";
import User from "../../models/user.model.ts";
import Patient from "../../models/patient.model.ts";
import Exam from "../../models/exam.model.ts";
import Diagram from "../../models/diagram.model.ts";
import Stat from "../../models/stat.model.ts";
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
  await Exam.deleteMany({});
  await Patient.deleteMany({});
  await Stat.deleteMany({});
});

const gql = (q: any) => ({ query: q });

describe("Stat graphql", () => {
  it("getStatById query", async () => {
    const user = await User.create({
      name: "Bob",
      email: "bob@test.com",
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
    const patient = await Patient.create({
      identifier: "P123",
      name: "Alice",
      owner: `${user._id}`,
      public: false,
    });
    const stat = await Stat.create({
      exam: `${exam._id}`,
      patient: `${patient._id}`,
      author: `${user._id}`,
      completedAt: new Date(),
      result: { value: "A", text: "All good" },
      answers: [
        {
          id: "q1",
          answer: "si",
          nodeType: "question",
          questionText: "¿Fumas?",
          answerType: "SELECT",
        },
      ],
    });

    const token = testToken(user._id);

    let query = `{
        getStatById(id: "${stat._id.toString()}") {
            _id
            result {
                value
                text
            }
            answers {
                id
                answer
            }
            author {
                email
            }
            exam {
                _id
            }
            patient {
                identifier
            }
            address
            completedAt
        }
    }`;

    let res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send(gql(query))
      .expect(200);

    const statById = res.body.data.getStatById;

    expect(statById._id).toBe(stat._id.toString());
    expect(statById.result.value).toBe(stat.result?.value);
    expect(statById.result.text).toBe(stat.result?.text);
    expect(statById.answers.length).toBe(1);
    expect(statById.answers[0].id).toBe(stat.answers[0].id);
    expect(statById.answers[0].answer).toBe(stat.answers[0].answer);
  });

  it("getStatByPatient query", async () => {
    const user = await User.create({
      name: "Bob",
      email: "bob@test.com",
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
    const patient = await Patient.create({
      identifier: "P123",
      name: "Alice",
      owner: `${user._id}`,
      public: false,
    });
    const stat = await Stat.create({
      exam: `${exam._id}`,
      patient: `${patient._id}`,
      author: `${user._id}`,
      completedAt: new Date(),
      result: { value: "A", text: "All good" },
      answers: [
        {
          id: "q1",
          answer: "si",
          nodeType: "question",
          questionText: "¿Fumas?",
          answerType: "SELECT",
        },
      ],
    });

    const token = testToken(user._id);

    let query = `{
        getStatsByPatient(id: "${patient._id.toString()}") {
            _id
            result {
                value
                text
            }
            answers {
                id
                answer
            }
            author {
                email
            }
            exam {
                _id
            }
            patient {
                identifier
            }
            address
            completedAt
        }
    }`;

    let res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send(gql(query))
      .expect(200);

    const statsByPatient = res.body.data.getStatsByPatient;

    expect(statsByPatient.length).toBe(1);

    expect(statsByPatient[0]._id).toBe(stat._id.toString());
    expect(statsByPatient[0].result.value).toBe(stat.result?.value);
    expect(statsByPatient[0].result.text).toBe(stat.result?.text);
    expect(statsByPatient[0].answers.length).toBe(1);
    expect(statsByPatient[0].answers[0].id).toBe(stat.answers[0].id);
    expect(statsByPatient[0].answers[0].answer).toBe(stat.answers[0].answer);
  });

  it("getStatByExam query", async () => {
    const user = await User.create({
      name: "Bob",
      email: "bob@test.com",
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
    const patient = await Patient.create({
      identifier: "P123",
      name: "Alice",
      owner: `${user._id}`,
      public: false,
    });
    const stat = await Stat.create({
      exam: `${exam._id}`,
      patient: `${patient._id}`,
      author: `${user._id}`,
      completedAt: new Date(),
      result: { value: "A", text: "All good" },
      answers: [
        {
          id: "q1",
          answer: "si",
          nodeType: "question",
          questionText: "¿Fumas?",
          answerType: "SELECT",
        },
      ],
    });

    const token = testToken(user._id);

    let query = `{
        getStatsByExam(id: "${exam._id.toString()}") {
            _id
            result {
                value
                text
            }
            answers {
                id
                answer
            }
            author {
                email
            }
            exam {
                _id
            }
            patient {
                identifier
            }
            address
            completedAt
        }
    }`;

    let res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send(gql(query))
      .expect(200);

    const statsByExam = res.body.data.getStatsByExam;

    expect(statsByExam.length).toBe(1);

    expect(statsByExam[0]._id).toBe(stat._id.toString());
    expect(statsByExam[0].result.value).toBe(stat.result?.value);
    expect(statsByExam[0].result.text).toBe(stat.result?.text);
    expect(statsByExam[0].answers.length).toBe(1);
    expect(statsByExam[0].answers[0].id).toBe(stat.answers[0].id);
    expect(statsByExam[0].answers[0].answer).toBe(stat.answers[0].answer);
  });

  it("getStats query", async () => {
    const user = await User.create({
      name: "Bob",
      email: "bob@test.com",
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
    const patient = await Patient.create({
      identifier: "P001",
      name: "John Doe",
      birthDate: "01-01-1990",
      owner: user._id.toString(),
      public: false,
    });
    const stat1 = await Stat.create({
      exam: exam._id.toString(),
      patient: patient._id.toString(),
      author: user._id.toString(),
      completedAt: new Date("2024-01-01"),
      result: { value: "A", text: "text1" },
      answers: [
        {
          id: "q1",
          answer: "si",
          nodeType: "question",
          questionText: "¿Fumas?",
          answerType: "SELECT",
        },
      ],
      address: "Address 1",
    });
    await Stat.create({
      exam: exam._id.toString(),
      patient: patient._id.toString(),
      author: user._id.toString(),
      completedAt: new Date("2024-02-01"),
      result: { value: "B", text: "text2" },
      answers: [
        {
          id: "q1",
          answer: "si",
          nodeType: "question",
          questionText: "¿Fumas?",
          answerType: "SELECT",
        },
      ],
      address: "Address 2",
    });

    let query = `{
        getStats(filter: {examId: "${exam._id.toString()}", completedAt: "${new Date(
          "2024-03-01",
        )}", address: "Address", resultValue: "A"}) {
            result {
                value
                text
            }
            answers {
                id
                answer
            }
            author {
                email
            }
            exam {
                _id
            }
            address
            completedAt
        }
    }`;

    const token = testToken(user._id);

    let res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send(gql(query))
      .expect(200);

    const getStats = res.body.data.getStats;

    expect(getStats.length).toBe(1);
    expect(getStats[0].result.value).toBe(stat1.result?.value);
    expect(getStats[0].result.text).toBe(stat1.result?.text);
    expect(getStats[0].answers.length).toBe(1);
    expect(getStats[0].author.email).toBe(user.email);
    expect(getStats[0].exam._id.toString()).toBe(exam._id.toString());
    expect(getStats[0].address).toBe(stat1.address);
    expect(new Date(getStats[0].completedAt).toISOString()).toBe(
      new Date(stat1.completedAt).toISOString(),
    );
  });

  it("createStat mutation", async () => {
    const user = await User.create({
      name: "Bob",
      email: "bob@test.com",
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
    const patient = await Patient.create({
      identifier: "P123",
      name: "Alice",
      owner: `${user._id}`,
    });

    const token = testToken(user._id);

    const mutation = `
          mutation {
            createStat(input: {
              examId: "${exam._id.toString()}",
              patientId: "${patient._id.toString()}",
              completedAt: "${new Date("2024-01-01").toISOString()}",
              result: {value: "A", text: "B"},
              answers: [
                {
                  id: "q1",
                  answer: "si",
                  nodeType: question,
                  questionText: "¿Fumas?",
                  answerType: SELECT,
                }
              ],
              address: "Address A"
            }) {
              result {
                  value
                  text
              }
              answers {
                  id
                  answer
              }
              author {
                  name
              }
              exam {
                  _id
              }
              address
              completedAt
            }
          }
        `;

    const res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send(gql(mutation))
      .expect(200);

    const createStat = res.body.data.createStat;

    expect(createStat).toBeDefined();
    expect(createStat.result.value).toBe("A");
    expect(createStat.result.text).toBe("B");
    expect(createStat.answers.length).toBe(1);
    expect(createStat.answers[0].id).toBe("q1");
    expect(createStat.answers[0].answer).toBe("si");
    expect(createStat.author.name).toBe(user.name);
    expect(createStat.exam._id.toString()).toBe(exam._id.toString());
    expect(createStat.address).toBe("Address A");
    expect(new Date(createStat.completedAt).toISOString()).toBe(
      new Date("2024-01-01").toISOString(),
    );
  });
});
