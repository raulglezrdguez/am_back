import request from "supertest";
import {
  beforeAll,
  afterAll,
  afterEach,
  describe,
  it,
  expect,
  jest,
} from "@jest/globals";

import User from "../../models/user.model.ts";
import ActivityLog from "../../models/activityLog.model.ts";
import { closeTestDB, connectTestDB } from "./setup.ts";

const verifyIdToken =
  jest.fn<(token: string, checkRevoked?: boolean) => Promise<any>>();
const revokeRefreshTokens =
  jest.fn<(uid: string) => Promise<void>>();

// Debe declararse ANTES de importar app.ts (que arrastra config/firebase.ts).
jest.unstable_mockModule("../../config/firebase.ts", () => ({
  default: {},
  auth: {},
  firebaseApp: {},
  isFirebaseInitialized: () => true,
  getFirebaseInitError: () => null,
  requireFirebaseAuth: () => ({ verifyIdToken, revokeRefreshTokens }),
}));

const { createServer } = await import("../../app.ts");

let httpServer: import("http").Server;
let apolloServer: import("@apollo/server").ApolloServer<any>;

const decodedFor = (overrides: Record<string, unknown> = {}) => ({
  uid: "firebase-uid-1",
  email: "ana@example.com",
  email_verified: true,
  name: "Ana",
  picture: "https://example.com/a.png",
  firebase: { sign_in_provider: "password" },
  ...overrides,
});

beforeAll(async () => {
  await connectTestDB();
  ({ httpServer, apolloServer } = await createServer());
});

afterAll(async () => {
  (global as any).__TEST_TEAR_DOWN__ = true;
  await apolloServer.stop();
  await closeTestDB();
  await new Promise((resolve) => httpServer.close(resolve));
});

afterEach(async () => {
  await User.deleteMany({});
  await ActivityLog.deleteMany({});
  verifyIdToken.mockReset();
  revokeRefreshTokens.mockReset();
});

describe("POST /api/auth/sync-user", () => {
  it("sin token → 400", async () => {
    const res = await request(httpServer).post("/api/auth/sync-user").send({});
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ success: false, code: "BAD_USER_INPUT" });
  });

  it("token inválido/expirado → 401", async () => {
    verifyIdToken.mockRejectedValueOnce({ code: "auth/id-token-expired" });

    const res = await request(httpServer)
      .post("/api/auth/sync-user")
      .send({ idToken: "a".repeat(40) });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe("AUTH_TOKEN_EXPIRED");
  });

  it("usuario nuevo email/password → 201 register", async () => {
    verifyIdToken.mockResolvedValueOnce(decodedFor());

    const res = await request(httpServer)
      .post("/api/auth/sync-user")
      .send({ idToken: "a".repeat(40) });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      email: "ana@example.com",
      provider: "password",
      isActive: true,
    });

    const user = await User.findOne({ firebaseUid: "firebase-uid-1" }).lean();
    expect(user).not.toBeNull();
    expect(await ActivityLog.countDocuments({ action: "register" })).toBe(1);
  });

  it("usuario existente Google → 200 login_google y actualiza perfil", async () => {
    await User.create({
      firebaseUid: "firebase-uid-1",
      name: "Ana",
      email: "ana@example.com",
    });
    verifyIdToken.mockResolvedValueOnce(
      decodedFor({
        email_verified: true,
        name: "Ana G",
        firebase: { sign_in_provider: "google.com" },
      }),
    );

    const res = await request(httpServer)
      .post("/api/auth/sync-user")
      .send({ idToken: "b".repeat(40) });

    expect(res.status).toBe(200);
    expect(res.body.data.provider).toBe("google.com");
    expect(res.body.data.displayName).toBe("Ana G");
    expect(await ActivityLog.countDocuments({ action: "login_google" })).toBe(1);
  });

  it("email legacy sin verificar → 403 y no enlaza", async () => {
    await User.create({ name: "Ana", email: "ana@example.com" });
    verifyIdToken.mockResolvedValueOnce(decodedFor({ email_verified: false }));

    const res = await request(httpServer)
      .post("/api/auth/sync-user")
      .send({ idToken: "c".repeat(40) });

    expect(res.status).toBe(403);
    expect(res.body.code).toBe("AUTH_EMAIL_NOT_VERIFIED");

    const user = await User.findOne({ email: "ana@example.com" }).lean();
    expect(user?.firebaseUid ?? null).toBeNull();
  });
});

describe("GET /api/auth/me", () => {
  it("sin perfil sincronizado → 404 USER_NOT_SYNCED", async () => {
    verifyIdToken.mockResolvedValueOnce(decodedFor());
    const res = await request(httpServer)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${"e".repeat(40)}`);

    expect(res.status).toBe(404);
    expect(res.body.code).toBe("USER_NOT_SYNCED");
  });

  it("con perfil sincronizado → 200 sin datos sensibles", async () => {
    await User.create({
      firebaseUid: "firebase-uid-1",
      name: "Ana",
      email: "ana@example.com",
    });
    verifyIdToken.mockResolvedValueOnce(decodedFor());

    const res = await request(httpServer)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${"f".repeat(40)}`);

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe("ana@example.com");
    expect(res.body.data.password).toBeUndefined();
  });
});

describe("POST /api/auth/logout", () => {
  it("revoca refresh tokens y registra logout", async () => {
    await User.create({
      firebaseUid: "firebase-uid-1",
      name: "Ana",
      email: "ana@example.com",
    });
    verifyIdToken.mockResolvedValueOnce(decodedFor());
    revokeRefreshTokens.mockResolvedValueOnce(undefined);

    const res = await request(httpServer)
      .post("/api/auth/logout")
      .set("Authorization", "Bearer " + "d".repeat(40));

    expect(res.status).toBe(200);
    expect(revokeRefreshTokens).toHaveBeenCalledWith("firebase-uid-1");
    expect(await ActivityLog.countDocuments({ action: "logout" })).toBe(1);
  });
});

describe("POST /api/auth/forgot-password", () => {
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  it("email existente → 200 genérico y auditoría", async () => {
    await User.create({
      firebaseUid: "firebase-uid-1",
      name: "Ana",
      email: "ana@example.com",
    });

    const res = await request(httpServer)
      .post("/api/auth/forgot-password")
      .send({ email: "ana@example.com" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    await wait(50);
    expect(
      await ActivityLog.countDocuments({ action: "password_reset_requested" }),
    ).toBe(1);
  });

  it("email inexistente → 200 y cero registros", async () => {
    const res = await request(httpServer)
      .post("/api/auth/forgot-password")
      .send({ email: "nadie@example.com" });

    expect(res.status).toBe(200);
    await wait(50);
    expect(await ActivityLog.countDocuments({})).toBe(0);
  });

  it("formato inválido → 400", async () => {
    const res = await request(httpServer)
      .post("/api/auth/forgot-password")
      .send({ email: "no-es-email" });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe("BAD_USER_INPUT");
  });
});
