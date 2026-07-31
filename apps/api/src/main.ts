import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { AppModule } from "./app.module";

const envCandidates = [
  join(__dirname, "..", ".env"),
  join(process.cwd(), "apps", "api", ".env"),
  join(process.cwd(), ".env"),
];

for (const envPath of envCandidates) {
  if (!existsSync(envPath)) {
    continue;
  }
  try {
    process.loadEnvFile?.(envPath);
    break;
  } catch {
    // Local development can still start without a readable .env file.
  }
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const origin = process.env.WEB_ORIGIN ?? "http://localhost:5173";

  app.setGlobalPrefix("api");
  app.useStaticAssets(join(process.cwd(), "data", "uploads"), {
    prefix: "/api/uploads/",
  });
  app.enableCors({ origin, credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const port = Number(process.env.PORT ?? 4100);
  await app.listen(port);
  console.log(`Dream Canvas API listening on http://localhost:${port}/api`);
}

void bootstrap();
