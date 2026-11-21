import { describe, expect, it } from "@jest/globals";

import {
  isFirebaseAuthError,
  mapFirebaseAuthError,
} from "../../../utils/firebaseErrors.ts";

describe("mapFirebaseAuthError", () => {
  it("token expirado → 401 AUTH_TOKEN_EXPIRED", () => {
    expect(
      mapFirebaseAuthError({ code: "auth/id-token-expired" }),
    ).toMatchObject({ status: 401, code: "AUTH_TOKEN_EXPIRED" });
  });

  it("token revocado → 401 AUTH_TOKEN_REVOKED", () => {
    expect(
      mapFirebaseAuthError({ code: "auth/id-token-revoked" }),
    ).toMatchObject({ status: 401, code: "AUTH_TOKEN_REVOKED" });
  });

  it("usuario deshabilitado → 403", () => {
    expect(mapFirebaseAuthError({ code: "auth/user-disabled" })).toMatchObject({
      status: 403,
      code: "AUTH_USER_DISABLED",
    });
  });

  it("fallo de red → 503, nunca 401", () => {
    expect(
      mapFirebaseAuthError({ code: "auth/network-request-failed" }),
    ).toMatchObject({ status: 503, code: "AUTH_BACKEND_UNAVAILABLE" });
  });

  it("cuota → 503", () => {
    expect(mapFirebaseAuthError({ code: "auth/quota-exceeded" })).toMatchObject(
      { status: 503 },
    );
  });

  it("auth/* desconocido sin token → 503", () => {
    expect(mapFirebaseAuthError({ code: "auth/something-new" })).toMatchObject({
      status: 503,
    });
  });

  it("detecta errores de Firebase", () => {
    expect(isFirebaseAuthError({ code: "auth/internal-error" })).toBe(true);
    expect(isFirebaseAuthError({ code: "E11000" })).toBe(false);
  });
});
