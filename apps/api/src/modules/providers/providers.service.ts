import { Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { ProviderRecord } from "../../domain/types";
import {
  videoCapabilitiesForModel,
  type VideoModelCapabilities,
} from "../../domain/video-model-capabilities";
import { FileDatabaseService } from "../../infrastructure/database/file-database.service";
import { SecretsService } from "../../infrastructure/security/secrets.service";
import type { UpsertProviderDto } from "./dto/upsert-provider.dto";

export type PublicProvider = Omit<ProviderRecord, "apiKeyEncrypted"> & {
  hasApiKey: boolean;
  videoCapabilities?: VideoModelCapabilities;
  models?: {
    image: string[];
    video: VideoModelCapabilities[];
  };
  modelListUnavailable?: boolean;
};

@Injectable()
export class ProvidersService {
  constructor(
    private readonly database: FileDatabaseService,
    private readonly secrets: SecretsService,
  ) {}

  async list(includeModels = false): Promise<PublicProvider[]> {
    const database = await this.database.read();
    return Promise.all(
      database.providers.map(async (provider) => {
        const publicProvider = this.toPublic(provider);
        if (
          !includeModels ||
          provider.kind !== "agnes" ||
          !provider.enabled ||
          !provider.apiKeyEncrypted
        ) {
          return publicProvider;
        }

        try {
          return {
            ...publicProvider,
            models: await this.fetchAgnesModels(provider),
          };
        } catch {
          return { ...publicProvider, modelListUnavailable: true };
        }
      }),
    );
  }

  private async fetchAgnesModels(
    provider: ProviderRecord,
  ): Promise<NonNullable<PublicProvider["models"]>> {
    const url = new URL(provider.baseUrl);
    url.pathname = url.pathname.replace(/\/+$/, "");
    if (!url.pathname.endsWith("/v1")) url.pathname += "/v1";
    url.pathname += "/models";

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${this.secrets.decrypt(provider.apiKeyEncrypted!)}`,
      },
      redirect: "error",
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok)
      throw new Error(`Agnes model list returned ${response.status}`);

    const body = (await response.json()) as {
      data?: Array<{ id?: unknown }>;
    } | null;
    if (!Array.isArray(body?.data)) throw new Error("Invalid Agnes model list");

    const ids = [
      ...new Set(
        body.data.flatMap((item) =>
          typeof item?.id === "string" && item.id.trim()
            ? [item.id.trim()]
            : [],
        ),
      ),
    ].sort();
    return {
      image: ids.filter((id) => id.startsWith("agnes-image-")),
      video: ids.flatMap((id) => {
        const capabilities = id.startsWith("agnes-video-")
          ? videoCapabilitiesForModel(id)
          : undefined;
        return capabilities ? [capabilities] : [];
      }),
    };
  }

  async upsert(input: UpsertProviderDto): Promise<PublicProvider> {
    return this.database.mutate((database) => {
      const now = new Date().toISOString();
      const existing = input.id
        ? database.providers.find((provider) => provider.id === input.id)
        : undefined;

      const apiKey =
        input.apiKey && !input.apiKey.startsWith("••")
          ? input.apiKey.trim()
          : undefined;

      if (existing) {
        existing.name = input.name.trim();
        existing.kind = input.kind;
        existing.baseUrl = input.baseUrl.trim().replace(/\/$/, "");
        existing.imageModel = input.imageModel?.trim() ?? "";
        existing.videoModel = input.videoModel?.trim() ?? "";
        existing.audioModel = input.audioModel?.trim() ?? "";
        existing.enabled = input.enabled;
        existing.updatedAt = now;
        if (apiKey) {
          existing.apiKeyEncrypted = this.secrets.encrypt(apiKey);
          existing.apiKeyPreview = this.secrets.preview(apiKey);
        }
        return this.toPublic(existing);
      }

      const provider: ProviderRecord = {
        id: randomUUID(),
        name: input.name.trim(),
        kind: input.kind,
        baseUrl: input.baseUrl.trim().replace(/\/$/, ""),
        imageModel: input.imageModel?.trim() ?? "",
        videoModel: input.videoModel?.trim() ?? "",
        audioModel: input.audioModel?.trim() ?? "",
        enabled: input.enabled,
        apiKeyEncrypted: apiKey ? this.secrets.encrypt(apiKey) : undefined,
        apiKeyPreview: apiKey ? this.secrets.preview(apiKey) : undefined,
        createdAt: now,
        updatedAt: now,
      };
      database.providers.push(provider);
      return this.toPublic(provider);
    });
  }

  async remove(id: string): Promise<{ deleted: true }> {
    await this.database.mutate((database) => {
      const index = database.providers.findIndex(
        (provider) => provider.id === id,
      );
      if (index === -1) {
        throw new NotFoundException("供应商配置不存在");
      }
      database.providers.splice(index, 1);
    });
    return { deleted: true };
  }

  async getInternal(id: string): Promise<ProviderRecord | undefined> {
    const database = await this.database.read();
    return database.providers.find((provider) => provider.id === id);
  }

  async getCredentials(
    id: string,
  ): Promise<(ProviderRecord & { apiKey: string }) | undefined> {
    const provider = await this.getInternal(id);
    if (!provider?.apiKeyEncrypted) {
      return undefined;
    }
    return {
      ...provider,
      apiKey: this.secrets.decrypt(provider.apiKeyEncrypted),
    };
  }

  private toPublic(provider: ProviderRecord): PublicProvider {
    const { apiKeyEncrypted, ...safeProvider } = provider;
    return {
      ...safeProvider,
      hasApiKey: Boolean(apiKeyEncrypted),
      videoCapabilities: videoCapabilitiesForModel(provider.videoModel),
    };
  }
}
