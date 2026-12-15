/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: "node",
  roots: ["<rootDir>/services"],
  testMatch: ["**/*.integration.test.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
  },
  transform: {
    "^.+\\.tsx?$": ["ts-jest", { tsconfig: "tsconfig.jest.json" }],
  },
  setupFiles: ["<rootDir>/jest.integration.setup.ts"],
  // These tests talk to one shared local database; running files in parallel
  // would let their fixtures collide.
  maxWorkers: 1,
  testTimeout: 30_000,
  clearMocks: true,
};
