import request from "supertest";
import { Types } from "mongoose";

import { createServer } from "../../app.ts";
import User from "../../models/user.model.ts";
import Exam from "../../models/exam.model.ts";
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
});

const gql = (q: any) => ({ query: q });

describe("Exam GraphQL", () => {
  it("exams query", async () => {
    const user = await User.create({
      name: "Bob",
      email: "bob@test.com",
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
    const otherUser = await User.create({
      name: "Anna",
      email: "anna@test.com",
    });
    await Exam.create({
      title: "Public Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      author: `${otherUser._id}`,
      public: true,
      year: 2025,
      expression: [],
      questions: [],
    });

    const token = testToken(user._id);

    const query = `{ exams { _id title public author { name } } }`;

    const res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send(gql(query))
      .expect(200);

    if (!res.body.data) {
      console.error(
        "GraphQL errors:",
        JSON.stringify(res.body.errors, null, 2),
      );
    }

    const exams = res.body.data.exams;
    expect(exams).toHaveLength(2);
  });

  it("exam Query", async () => {
    const bob = await User.create({
      name: "Bob",
      email: "bob@test.com",
      status: 1,
      role: 1,
    });
    const exam1 = await Exam.create({
      title: "Bob Private Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: false,
      author: `${bob._id}`,
      year: 2025,
      expression: [],
      questions: [],
    });
    const ana = await User.create({
      name: "ana",
      email: "ana@test.com",
    });
    const exam2 = await Exam.create({
      title: "Ana Public Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      author: `${ana._id}`,
      public: true,
      year: 2025,
      expression: [],
      questions: [],
    });
    const exam3 = await Exam.create({
      title: "Ana Private Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: false,
      author: `${ana._id}`,
      year: 2025,
      expression: [],
      questions: [],
    });

    const token = testToken(bob._id);

    let query = `{ exam(id: "${exam1._id.toString()}") { title author { name } } }`;
    let res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send(gql(query))
      .expect(200);
    expect(res.body.data.exam).toBeDefined();
    expect(res.body.data.exam.title).toBe(exam1.title);
    expect(res.body.data.exam.author.name).toBe(bob.name);

    query = `{ exam(id: "${exam1._id.toString()}") { title author { name } } }`;
    res = await request(httpServer)
      .post("/graphql")
      .send(gql(query))
      .expect(200);
    expect(res.body.data.exam).toBeNull();

    query = `{ exam(id: "${exam2._id.toString()}") { title author { name } } }`;
    res = await request(httpServer)
      .post("/graphql")
      .send(gql(query))
      .expect(200);
    expect(res.body.data.exam).toBeDefined();
    expect(res.body.data.exam.title).toBe(exam2.title);
    expect(res.body.data.exam.author.name).toBe(ana.name);

    query = `{ exam(id: "${exam2._id.toString()}") { title author { name } } }`;
    res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send(gql(query))
      .expect(200);
    expect(res.body.data.exam).toBeDefined();
    expect(res.body.data.exam.title).toBe(exam2.title);
    expect(res.body.data.exam.author.name).toBe(ana.name);

    query = `{ exam(id: "${exam3._id.toString()}") { title author { name } } }`;
    res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send(gql(query))
      .expect(200);
    expect(res.body.data.exam).toBeNull();
  });

  it("myExams query", async () => {
    const charlie = await User.create({
      name: "Charlie",
      email: "charlie@test.com",
      status: 1,
      role: 1,
    });
    await Exam.create({
      title: "Charlie's Exam 1",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: false,
      author: `${charlie._id}`,
      year: 2025,
      expression: [],
      questions: [],
    });
    await Exam.create({
      title: "Charlie's Exam 2",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: true,
      author: `${charlie._id}`,
      year: 2025,
      expression: [],
      questions: [],
    });
    const otherUser = await User.create({
      name: "Other",
      email: "other@test.com",
      status: 1,
      role: 1,
    });
    await Exam.create({
      title: "Other's Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: true,
      author: `${otherUser._id}`,
      year: 2025,
      expression: [],
      questions: [],
    });

    const token = testToken(charlie._id);

    const query = `{ myExams { title author { name } } }`;
    let res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send(gql(query))
      .expect(200);
    const myExams = res.body.data.myExams;
    expect(myExams).toHaveLength(2);
    const titles = myExams.map((exam: any) => exam.title);
    expect(titles).toContain("Charlie's Exam 1");
    expect(titles).toContain("Charlie's Exam 2");
    myExams.forEach((exam: any) => {
      expect(exam.author.name).toBe(charlie.name);
    });

    res = await request(httpServer)
      .post("/graphql")
      .send(gql(query))
      .expect(200);
    expect(res.body.data.myExams).toHaveLength(0);
  });

  it("createExam mutation", async () => {
    const eve = await User.create({
      name: "Eve",
      email: "eve@test.com",
      status: 1,
      role: 1,
    });

    const token = testToken(eve._id);

    const mutation = `
      mutation {
        createExam(input: {
          title: "Eve's Exam",
          subtitle: "Subtitle",
          description: "Description",
          instructions: "Instructions",
          public: true,
          year: 2025,
        }) {
          title
          author {
            name
          }
        }
      }
    `;
    const res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send(gql(mutation))
      .expect(200);
    const createdExam = res.body.data.createExam;
    expect(createdExam).toBeDefined();
    expect(createdExam.title).toBe("Eve's Exam");
    expect(createdExam.author.name).toBe(eve.name);
  });

  it("createExam mutation (without token) → returns error", async () => {
    const mutation = `
      mutation {
        createExam(input: {
          title: "Unauthorized Exam",
          subtitle: "Subtitle",
          description: "Description",
          instructions: "Instructions",
          public: true,
          year: 2025,
        }) {
          title
          author {
            name
          }
        }
      }
    `;
    const res = await request(httpServer)
      .post("/graphql")
      .send(gql(mutation))
      .expect(200);
    expect(res.body.errors).toBeDefined();
    expect(res.body.errors[0].message).toBe("Authentication required");
  });

  it("createExam mutation (invalid token) → returns error", async () => {
    const mutation = `
      mutation {
        createExam(input: {
          title: "Invalid Token Exam",
          subtitle: "Subtitle",
          description: "Description",
          instructions: "Instructions",
          public: true,
          year: 2025,
        }) {
          title
          author {
            name
          }
        }
      }
    `;
    const res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer invalid.token.here`)
      .send(gql(mutation))
      .expect(200);
    expect(res.body.errors).toBeDefined();
    expect(res.body.errors[0].message).toBe("Authentication required");
  });

  it("updateExamProperties mutation", async () => {
    const frank = await User.create({
      name: "Frank",
      email: "frank@test.com",
      status: 1,
      role: 1,
    });
    const exam = await Exam.create({
      title: "Frank's Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: false,
      author: `${frank._id}`,
      year: 2025,
    });

    const token = testToken(frank._id);

    const mutation = `
      mutation {
        updateExamProperties(id: "${exam._id.toString()}", input: {
          title: "Updated Frank's Exam",
          subtitle: "Updated Subtitle",
          description: "Updated Description",
          instructions: "Updated Instructions",
          public: true,
          year: 2026
        }) {
          title
          subtitle
          description
          instructions
          public
          year
        }
      }
    `;
    const res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send(gql(mutation))
      .expect(200);
    const updatedExam = res.body.data.updateExamProperties;
    expect(updatedExam).toBeDefined();
    expect(updatedExam.title).toBe("Updated Frank's Exam");
    expect(updatedExam.subtitle).toBe("Updated Subtitle");
    expect(updatedExam.description).toBe("Updated Description");
    expect(updatedExam.instructions).toBe("Updated Instructions");
    expect(updatedExam.public).toBe(true);
    expect(updatedExam.year).toBe(2026);
  });

  it("updateExamProperties mutation (other author) → returns error", async () => {
    const george = await User.create({
      name: "George",
      email: "george@test.com",
      status: 1,
      role: 1,
    });
    const henry = await User.create({
      name: "Henry",
      email: "henry@test.com",
      status: 1,
      role: 1,
    });
    const exam = await Exam.create({
      title: "George's Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: false,
      author: `${george._id}`,
      year: 2025,
    });

    const token = testToken(henry._id);

    const mutation = `
      mutation {
        updateExamProperties(id: "${exam._id.toString()}", input: {
          title: "Updated Frank's Exam",
        }) {
          title
        }
      }
    `;

    const res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send(gql(mutation))
      .expect(200);
    expect(res.body.errors).toBeDefined();
    expect(res.body.errors[0].message).toBe("Resource not found");
  });

  it("updateExamProperties mutation (without token) → returns error", async () => {
    const ivan = await User.create({
      name: "Ivan",
      email: "ivan@test.com",
      status: 1,
      role: 1,
    });
    const exam = await Exam.create({
      title: "Ivan's Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: false,
      author: `${ivan._id}`,
      year: 2025,
    });

    const mutation = `
      mutation {
        updateExamProperties(id: "${exam._id.toString()}", input: {
          title: "Updated Ivan's Exam",
        }) {
          title
        }
      }
    `;

    const res = await request(httpServer)
      .post("/graphql")
      .send(gql(mutation))
      .expect(200);
    expect(res.body.errors).toBeDefined();
    expect(res.body.errors[0].message).toBe("Authentication required");
  });

  it("deleteExam mutation", async () => {
    const victor = await User.create({
      name: "Victor",
      email: "victor@test.com",
      status: 1,
      role: 1,
    });
    const exam = await Exam.create({
      title: "Victor's Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: false,
      author: `${victor._id}`,
      year: 2025,
    });

    const token = testToken(victor._id);

    const mutation = `
      mutation {
        deleteExam(id: "${exam._id.toString()}") {
          title
        }
      }
    `;
    const res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send(gql(mutation))
      .expect(200);
    const deletedExam = res.body.data.deleteExam;
    expect(deletedExam).toBeDefined();
    expect(deletedExam.title).toBe("Victor's Exam");

    const foundExam = await Exam.findById(exam._id);
    expect(foundExam).toBeNull();
  });

  it("deleteExam mutation (other author) → returns error", async () => {
    const walt = await User.create({
      name: "Walt",
      email: "walt@test.com",
      status: 1,
      role: 1,
    });
    const xander = await User.create({
      name: "Xander",
      email: "xander@test.com",
      status: 1,
      role: 1,
    });
    const exam = await Exam.create({
      title: "Walt's Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: true,
      author: `${walt._id}`,
      year: 2025,
    });

    const token = testToken(xander._id);

    const mutation = `
      mutation {
        deleteExam(id: "${exam._id.toString()}") {
          title
        }
      }
    `;
    const res = await request(httpServer)
      .post("/graphql")
      .set("Authorization", `Bearer ${token}`)
      .send(gql(mutation))
      .expect(200);
    expect(res.body.errors).toBeDefined();
    expect(res.body.errors[0].message).toBe("Not allowed");
  });

  it("deleteExam mutation (without token) → returns error", async () => {
    const yvonne = await User.create({
      name: "Yvonne",
      email: "yvonne@test.com",
      status: 1,
      role: 1,
    });
    const exam = await Exam.create({
      title: "Yvonne's Exam",
      subtitle: "Subtitle",
      description: "Description",
      instructions: "Instructions",
      public: false,
      author: `${yvonne._id}`,
      year: 2025,
    });

    const mutation = `
      mutation {
        deleteExam(id: "${exam._id.toString()}") {
          title
        }
      }
    `;
    const res = await request(httpServer)
      .post("/graphql")
      .send(gql(mutation))
      .expect(200);
    expect(res.body.errors).toBeDefined();
    expect(res.body.errors[0].message).toBe("Authentication required");
  });
});
