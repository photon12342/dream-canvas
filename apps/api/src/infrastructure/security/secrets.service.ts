import { Injectable, Logger } from "@nestjs/common";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

@Injectable()
export class SecretsService {
  private readonly logger = new Logger(SecretsService.name);
  private readonly key: Buffer;

  constructor() {
    const configuredKey = process.env.APP_ENCRYPTION_KEY;
    if (!configuredKey) {
      this.logger.warn(
        "APP_ENCRYPTION_KEY 未配置，当前仅使用本地开发密钥；生产环境必须显式配置。",
      );
    }
    this.key = createHash("sha256")
      .update(configuredKey ?? "dream-canvas-local-dev-only-key")
      .digest();
  }

  encrypt(value: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const encrypted = Buffer.concat([
      cipher.update(value, "utf8"),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return [iv, tag, encrypted]
      .map((part) => part.toString("base64url"))
      .join(".");
  }

  decrypt(value: string): string {
    const [ivEncoded, tagEncoded, encryptedEncoded] = value.split(".");
    const decipher = createDecipheriv(
      "aes-256-gcm",
      this.key,
      Buffer.from(ivEncoded, "base64url"),
    );
    decipher.setAuthTag(Buffer.from(tagEncoded, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(encryptedEncoded, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  }

  preview(value: string): string {
    if (value.length <= 6) {
      return "••••••";
    }
    return `••••••${value.slice(-4)}`;
  }
}
