import { Injectable, OnModuleInit } from "@nestjs/common";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { AppDatabase } from "../../domain/types";

const EMPTY_DATABASE: AppDatabase = {
  projects: [],
  canvases: {},
  providers: [],
  generationJobs: [],
  assets: [],
};

@Injectable()
export class FileDatabaseService implements OnModuleInit {
  private readonly filePath =
    process.env.DATABASE_FILE ??
    join(process.cwd(), "data", "dream-canvas.json");

  private writeQueue: Promise<void> = Promise.resolve();

  async onModuleInit() {
    await mkdir(dirname(this.filePath), { recursive: true });
    try {
      await readFile(this.filePath, "utf8");
    } catch {
      await this.writeDatabase(EMPTY_DATABASE);
    }
  }

  async read(): Promise<AppDatabase> {
    await this.writeQueue;
    const raw = await readFile(this.filePath, "utf8");
    return this.normalizeDatabase(JSON.parse(raw) as AppDatabase);
  }

  async mutate<T>(
    mutation: (database: AppDatabase) => T | Promise<T>,
  ): Promise<T> {
    const operation = this.writeQueue
      .catch(() => undefined)
      .then(async () => {
        const database = await this.readUnsafe();
        const result = await mutation(database);
        await this.writeDatabase(database);
        return result;
      });
    this.writeQueue = operation.then(
      () => undefined,
      () => undefined,
    );
    return operation;
  }

  private async readUnsafe(): Promise<AppDatabase> {
    const raw = await readFile(this.filePath, "utf8");
    return this.normalizeDatabase(JSON.parse(raw) as AppDatabase);
  }

  private normalizeDatabase(database: AppDatabase) {
    database.assets ??= [];
    return database;
  }

  private async writeDatabase(database: AppDatabase) {
    const temporaryPath = `${this.filePath}.tmp`;
    await writeFile(temporaryPath, JSON.stringify(database, null, 2), "utf8");
    await rename(temporaryPath, this.filePath);
  }
}
