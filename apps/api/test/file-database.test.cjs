const assert = require("node:assert/strict");
const { mkdtemp, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { test } = require("node:test");
const {
  FileDatabaseService,
} = require("../dist/infrastructure/database/file-database.service.js");

test("file database keeps accepting writes after a failed mutation", async () => {
  const temporaryDirectory = await mkdtemp(
    join(tmpdir(), "dream-canvas-database-"),
  );
  process.env.DATABASE_FILE = join(temporaryDirectory, "database.json");

  try {
    const database = new FileDatabaseService();
    await database.onModuleInit();

    await database.mutate((state) => {
      state.projects.push({
        id: "project-1",
        name: "Test project",
        description: "",
        status: "draft",
        nodeCount: 0,
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      });
    });

    await assert.rejects(
      database.mutate(() => {
        throw new Error("expected mutation failure");
      }),
      /expected mutation failure/,
    );

    await database.mutate((state) => {
      state.projects[0].name = "Recovered write";
    });

    const state = await database.read();
    assert.equal(state.projects[0].name, "Recovered write");
  } finally {
    delete process.env.DATABASE_FILE;
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
});
