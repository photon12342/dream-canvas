import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import type { GenerationJobRecord, ProviderRecord } from "../../domain/types";
import { videoCapabilitiesForModel } from "../../domain/video-model-capabilities";
import { FileDatabaseService } from "../../infrastructure/database/file-database.service";
import type { CreateGenerationDto } from "./dto/create-generation.dto";
import {
  videoFramesForDuration,
  videoSizeForResolution,
} from "./video-generation";
import { ProvidersService } from "../providers/providers.service";

type AgnesProvider = ProviderRecord & { apiKey: string };

interface AgnesImageResponse {
  data?: Array<{
    url?: string | null;
    b64_json?: string | null;
  }>;
}

interface AgnesVideoTask {
  id?: string;
  task_id?: string;
  video_id?: string;
  status?: string;
  progress?: number;
  error?: unknown;
  url?: string;
  output_url?: string;
  video_url?: string;
  metadata?: {
    url?: string;
  };
}

class AgnesHttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly retryAfterMs?: number,
  ) {
    super(message);
  }
}

@Injectable()
export class GenerationsService {
  constructor(
    private readonly database: FileDatabaseService,
    private readonly providers: ProvidersService,
  ) {}

  async create(input: CreateGenerationDto): Promise<GenerationJobRecord> {
    const provider = await this.providers.getInternal(input.providerId);
    if (!provider || !provider.enabled) {
      throw new UnprocessableEntityException("请先在 API 配置中启用生成供应商");
    }
    if (!provider.apiKeyEncrypted) {
      throw new UnprocessableEntityException("当前供应商尚未配置 API Key");
    }

    const now = new Date().toISOString();
    const model =
      input.model?.trim() ||
      (input.kind === "image"
        ? provider.imageModel
        : input.kind === "video"
          ? provider.videoModel
          : provider.audioModel);

    if (!model && input.kind !== "compose") {
      throw new UnprocessableEntityException("请先配置该类型的模型名称");
    }

    if (
      provider.kind !== "agnes" ||
      (input.kind !== "image" && input.kind !== "video")
    ) {
      throw new UnprocessableEntityException(
        "当前版本已接通 Agnes 图片和视频生成，其他供应商与节点类型尚未接入",
      );
    }

    if (input.kind === "video") {
      const capabilities = videoCapabilitiesForModel(model);
      if (!capabilities) {
        throw new UnprocessableEntityException("视频模型尚未配置");
      }
      const duration = input.duration ?? capabilities.duration.default;
      if (
        duration < capabilities.duration.min ||
        duration > capabilities.duration.max
      ) {
        throw new UnprocessableEntityException(
          `${model} 支持 ${capabilities.duration.min}–${capabilities.duration.max} 秒视频`,
        );
      }
      const resolution = input.resolution || capabilities.defaultResolution;
      if (!capabilities.resolutions.includes(resolution)) {
        throw new UnprocessableEntityException(
          `${model} 不支持 ${resolution}，可选 ${capabilities.resolutions.join("、")}`,
        );
      }
    }

    const job: GenerationJobRecord = {
      id: randomUUID(),
      projectId: input.projectId,
      nodeId: input.nodeId,
      providerId: input.providerId,
      kind: input.kind,
      prompt: input.prompt,
      model,
      status: "queued",
      createdAt: now,
      updatedAt: now,
    };

    await this.database.mutate((database) => {
      const projectExists = database.projects.some(
        (project) => project.id === input.projectId,
      );
      if (!projectExists) {
        throw new NotFoundException("项目不存在");
      }
      database.generationJobs.push(job);
    });

    void this.process(job.id, input);
    return job;
  }

  async get(id: string): Promise<GenerationJobRecord> {
    const database = await this.database.read();
    const job = database.generationJobs.find(
      (candidate) => candidate.id === id,
    );
    if (!job) {
      throw new NotFoundException("生成任务不存在");
    }
    return job;
  }

  private async process(jobId: string, input: CreateGenerationDto) {
    try {
      await this.updateJob(jobId, { status: "running" });
      const job = await this.get(jobId);
      const provider = await this.providers.getCredentials(job.providerId);
      if (!provider) {
        throw new Error("API Key 不可用，请重新保存供应商配置");
      }

      const outputUrl =
        job.kind === "image"
          ? await this.generateImage(provider, job, input)
          : await this.generateVideo(provider, job, input);

      await this.updateJob(jobId, {
        status: "succeeded",
        outputUrl,
        error: undefined,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "未知的生成服务错误";
      await this.updateJob(jobId, {
        status: "failed",
        error: message.slice(0, 1_000),
      });
    }
  }

  private async generateImage(
    provider: AgnesProvider,
    job: GenerationJobRecord,
    input: CreateGenerationDto,
  ): Promise<string> {
    const referenceImage = await this.resolveReferenceImage(input.image);
    const payload: Record<string, unknown> = {
      model: job.model,
      prompt: job.prompt,
      size: this.toImageSize(input.resolution),
      ratio: input.ratio || "16:9",
      extra_body: {
        response_format: "url",
        ...(referenceImage ? { image: [referenceImage] } : {}),
      },
    };

    const response = await this.requestJson<AgnesImageResponse>(
      `${this.cleanBaseUrl(provider.baseUrl)}/images/generations`,
      {
        method: "POST",
        headers: this.headers(provider.apiKey),
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5 * 60 * 1000),
      },
    );

    const result = response.data?.[0];
    if (result?.url) {
      return result.url;
    }
    if (result?.b64_json) {
      return `data:image/png;base64,${result.b64_json}`;
    }
    throw new Error("Agnes 图片任务未返回可用的图片地址");
  }

  private async generateVideo(
    provider: AgnesProvider,
    job: GenerationJobRecord,
    input: CreateGenerationDto,
  ): Promise<string> {
    const capabilities = videoCapabilitiesForModel(job.model);
    if (!capabilities) {
      throw new Error("视频模型尚未配置");
    }
    const referenceImage = await this.resolveReferenceImage(input.image);
    const durationStr = input.duration ? String(input.duration) : "5";
    const isFlashModel = job.model.includes("flash");
    const resolution = isFlashModel
      ? "720P"
      : input.resolution || capabilities.defaultResolution;

    const payload: Record<string, unknown> = referenceImage
      ? {
          model: job.model,
          prompt: job.prompt,
          mode: "reference",
          seconds: durationStr,
          size: resolution,
          aspect_ratio: input.ratio || "16:9",
          images: [referenceImage],
        }
      : {
          model: job.model,
          prompt: job.prompt,
          mode: "text",
          seconds: durationStr,
          size: resolution,
          aspect_ratio: input.ratio || "16:9",
        };

    const task = await this.requestJsonWithRateLimit<AgnesVideoTask>(
      `${this.cleanBaseUrl(provider.baseUrl)}/videos`,
      {
        method: "POST",
        headers: this.headers(provider.apiKey),
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(90_000),
      },
    );

    const videoId = task.video_id || task.task_id || task.id;
    if (!videoId) {
      throw new Error("Agnes 视频任务未返回 video_id 或 task_id");
    }
    await this.updateJob(job.id, {
      externalTaskId: task.task_id || task.id,
      externalVideoId: videoId,
    });

    for (let attempt = 0; attempt < 48; attempt += 1) {
      await this.wait(attempt === 0 ? 10_000 : 8_000);

      let result: AgnesVideoTask;
      try {
        result = await this.requestJson<AgnesVideoTask>(
          `${this.agnesApiRoot(provider.baseUrl)}/agnesapi?video_id=${encodeURIComponent(videoId)}&model_name=${encodeURIComponent(job.model)}`,
          {
            method: "GET",
            headers: this.headers(provider.apiKey, false),
            signal: AbortSignal.timeout(60_000),
          },
        );
      } catch (error) {
        if (this.isRateLimit(error)) {
          const retryAfterMs =
            error instanceof AgnesHttpError ? error.retryAfterMs : undefined;
          await this.wait(Math.max(retryAfterMs ?? 0, 15_000));
          continue;
        }
        throw error;
      }

      await this.updateJob(job.id, {
        externalStatus: result.status,
        progress: result.progress,
      });

      const outputUrl =
        result.metadata?.url ||
        result.output_url ||
        result.url ||
        result.video_url;

      if (result.status === "completed" && outputUrl) {
        return outputUrl;
      }
      if (result.status === "failed") {
        throw new Error(
          `Agnes 视频生成失败：${this.describeError(result.error)}`,
        );
      }
    }

    throw new Error("Agnes 视频生成超时，请稍后重新提交");
  }

  private async updateJob(
    id: string,
    patch: Partial<
      Pick<
        GenerationJobRecord,
        | "status"
        | "error"
        | "outputUrl"
        | "externalTaskId"
        | "externalVideoId"
        | "externalStatus"
        | "progress"
      >
    >,
  ) {
    await this.database.mutate((database) => {
      const job = database.generationJobs.find(
        (candidate) => candidate.id === id,
      );
      if (!job) return;
      Object.assign(job, patch, { updatedAt: new Date().toISOString() });
    });
  }

  private async requestJson<T>(url: string, init: RequestInit): Promise<T> {
    const response = await fetch(url, init);
    if (!response.ok) {
      const body = await response.text();
      const retryAfterSeconds = Number(response.headers.get("retry-after"));
      throw new AgnesHttpError(
        response.status,
        `Agnes API 请求失败（${response.status} ${new URL(url).pathname}）：${body.slice(0, 500)}`,
        Number.isFinite(retryAfterSeconds)
          ? retryAfterSeconds * 1_000
          : undefined,
      );
    }
    return (await response.json()) as T;
  }

  private async requestJsonWithRateLimit<T>(
    url: string,
    init: RequestInit,
  ): Promise<T> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        return await this.requestJson<T>(url, init);
      } catch (error) {
        if (!this.isRateLimit(error) || attempt === 4) {
          throw error;
        }
        const retryAfterMs =
          error instanceof AgnesHttpError ? error.retryAfterMs : undefined;
        const defaultWait =
          error instanceof AgnesHttpError && error.status === 503
            ? 8_000
            : 20_000;
        await this.wait(Math.max(retryAfterMs ?? 0, defaultWait));
      }
    }
    throw new Error("Agnes API 请求重试次数已耗尽");
  }

  private cleanBaseUrl(value: string) {
    return value.replace(/\/+$/, "");
  }

  private agnesApiRoot(value: string) {
    const url = new URL(this.cleanBaseUrl(value));
    url.pathname = url.pathname.replace(/\/v1$/, "");
    return `${url.origin}${url.pathname}`.replace(/\/+$/, "");
  }

  private headers(apiKey: string, json = true): Record<string, string> {
    return {
      Authorization: `Bearer ${apiKey}`,
      ...(json ? { "Content-Type": "application/json" } : {}),
    };
  }

  private toImageSize(resolution?: string) {
    if (resolution === "4K") return "4K";
    if (resolution === "2K") return "2K";
    return "1K";
  }

  /**
   * Agnes cannot fetch localhost upload paths. Convert local uploads to data URLs.
   */
  private async resolveReferenceImage(image?: string) {
    const value = image?.trim();
    if (!value) return undefined;
    if (
      value.startsWith("data:") ||
      value.startsWith("http://") ||
      value.startsWith("https://")
    ) {
      return value;
    }

    const prefix = "/api/uploads/";
    if (!value.startsWith(prefix)) {
      return value;
    }

    const fileName = basename(value.slice(prefix.length));
    if (!fileName || fileName.includes("..")) {
      throw new Error("参考图路径无效");
    }

    try {
      const buffer = await readFile(
        join(process.cwd(), "data", "uploads", fileName),
      );
      const extension = extname(fileName).toLowerCase();
      const mimeType =
        extension === ".jpg" || extension === ".jpeg"
          ? "image/jpeg"
          : extension === ".webp"
            ? "image/webp"
            : extension === ".gif"
              ? "image/gif"
              : "image/png";
      return `data:${mimeType};base64,${buffer.toString("base64")}`;
    } catch {
      throw new Error("参考图文件不存在或无法读取");
    }
  }

  private describeError(error: unknown) {
    if (typeof error === "string") return error;
    if (error && typeof error === "object") {
      return JSON.stringify(error).slice(0, 500);
    }
    return "服务未提供详细错误";
  }

  private wait(milliseconds: number) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
  }

  private isRateLimit(error: unknown) {
    const status =
      error instanceof AgnesHttpError
        ? error.status
        : Boolean(error && typeof error === "object" && "status" in error)
          ? (error as { status?: number }).status
          : undefined;
    return status === 429 || status === 503;
  }
}
