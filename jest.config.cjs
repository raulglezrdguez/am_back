// jest.config.cjs  (el nombre .cjs es importante cuando "type":"module")

// Seam de auth SOLO para tests (middlewares/auth.ts). Nunca en producción.
process.env.AUTH_TEST_SEAM = "1";
module.exports = {
  preset: "ts-jest", // <= clave
  testEnvironment: "node",
  extensionsToTreatAsEsm: [".ts"],
  globals: {
    "ts-jest": {
      useESM: true,
    },
  },
  moduleNameMapper: {
    "^(\\.{1,2}/.*)\\.js$": "$1", // quita .js de los imports
  },
  testMatch: ["**/__tests__/**/*.ts", "**/?(*.)+(spec|test).ts"],
};
