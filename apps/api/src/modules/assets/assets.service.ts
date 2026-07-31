import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { basename, extname, join } from "node:path";
import { randomUUID } from "node:crypto";
import type {
  GenerationJobRecord,
  ProjectAssetRecord,
} from "../../domain/types";
import { FileDatabaseService } from "../../infrastructure/database/file-database.service";

interface UploadedAssetFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
}

export interface PublicProjectAsset {
  id: string;
  projectId: string;
  name: string;
  kind: "image" | "video" | "audio";
  mimeType: string;
  url: string;
  source: "uploaded" | "generated";
  nodeId?: string;
  createdAt: string;
}

@Injectable()
export class AssetsService {
  constructor(private readonly database: FileDatabaseService) {}

  async list(projectId: string): Promise<PublicProjectAsset[]> {
    const database = await this.database.read();
    if (!database.projects.some((project) => project.id === projectId)) {
      throw new NotFoundException("项目不存在");
    }

    const uploaded = database.assets.filter(
      (asset) => asset.projectId === projectId,
    );
    const generated = database.generationJobs
      .filter(
        (job) =>
          job.projectId === projectId &&
          job.status === "succeeded" &&
          Boolean(job.outputUrl),
      )
      .map((job) => this.fromGeneration(job));

    return [...uploaded, ...generated].sort((left, right) =>
      right.createdAt.localeCompare(left.createdAt),
    );
  }

  async upload(
    projectId: string,
    file: UploadedAssetFile,
  ): Promise<ProjectAssetRecord> {
    const database = await this.database.read();
    if (!database.projects.some((project) => project.id === projectId)) {
      throw new NotFoundException("项目不存在");
    }

    const kind = this.kindFromMimeType(file.mimetype);
    const extension =
      extname(file.originalname)
        .toLowerCase()
        .replace(/[^a-z0-9.]/g, "") ||
      this.extensionFromMimeType(file.mimetype);
    const fileName = `${randomUUID()}${extension}`;
    const uploadDirectory = join(process.cwd(), "data", "uploads");
    await mkdir(uploadDirectory, { recursive: true });
    await writeFile(join(uploadDirectory, fileName), file.buffer);

    const asset: ProjectAssetRecord = {
      id: randomUUID(),
      projectId,
      name: file.originalname,
      kind,
      mimeType: file.mimetype,
      url: `/api/uploads/${fileName}`,
      source: "uploaded",
      createdAt: new Date().toISOString(),
    };

    await this.database.mutate((nextDatabase) => {
      nextDatabase.assets.push(asset);
    });
    return asset;
  }

  async removeByNodes(
    projectId: string,
    input: { nodeIds: string[]; mediaUrls?: string[] },
  ): Promise<{ deleted: number }> {
    const database = await this.database.read();
    if (!database.projects.some((project) => project.id === projectId)) {
      throw new NotFoundException("项目不存在");
    }

    const nodeIds = new Set(input.nodeIds.filter(Boolean));
    const mediaUrls = new Set((input.mediaUrls ?? []).filter(Boolean));
    if (nodeIds.size === 0 && mediaUrls.size === 0) {
      return { deleted: 0 };
    }

    const uploadedToRemove = database.assets.filter(
      (asset) =>
        asset.projectId === projectId && mediaUrls.has(asset.url),
    );
    const generationIdsToRemove = new Set(
      database.generationJobs
        .filter(
          (job) =>
            job.projectId === projectId && nodeIds.has(job.nodeId),
        )
        .map((job) => job.id),
    );

    if (uploadedToRemove.length === 0 && generationIdsToRemove.size === 0) {
      return { deleted: 0 };
    }

    await this.database.mutate((nextDatabase) => {
      if (uploadedToRemove.length > 0) {
        const uploadedIds = new Set(uploadedToRemove.map((asset) => asset.id));
        nextDatabase.assets = nextDatabase.assets.filter(
          (asset) => !uploadedIds.has(asset.id),
        );
      }
      if (generationIdsToRemove.size > 0) {
        nextDatabase.generationJobs = nextDatabase.generationJobs.filter(
          (job) => !generationIdsToRemove.has(job.id),
        );
      }
    });

    await Promise.all(
      uploadedToRemove.map((asset) => this.tryDeleteUploadFile(asset.url)),
    );

    return {
      deleted: uploadedToRemove.length + generationIdsToRemove.size,
    };
  }

  async remove(
    projectId: string,
    assetId: string,
  ): Promise<{ deleted: true }> {
    const database = await this.database.read();
    if (!database.projects.some((project) => project.id === projectId)) {
      throw new NotFoundException("项目不存在");
    }

    const uploaded = database.assets.find(
      (asset) => asset.projectId === projectId && asset.id === assetId,
    );
    if (uploaded) {
      await this.database.mutate((nextDatabase) => {
        nextDatabase.assets = nextDatabase.assets.filter(
          (asset) => asset.id !== assetId,
        );
      });
      await this.tryDeleteUploadFile(uploaded.url);
      return { deleted: true };
    }

    const generationId = assetId.startsWith("generation-")
      ? assetId.slice("generation-".length)
      : null;
    if (generationId) {
      const job = database.generationJobs.find(
        (candidate) =>
          candidate.id === generationId && candidate.projectId === projectId,
      );
      if (job) {
        await this.database.mutate((nextDatabase) => {
          nextDatabase.generationJobs = nextDatabase.generationJobs.filter(
            (candidate) => candidate.id !== generationId,
          );
        });
        return { deleted: true };
      }
    }

    throw new NotFoundException("资产不存在");
  }

  private async tryDeleteUploadFile(url: string) {
    const prefix = "/api/uploads/";
    if (!url.startsWith(prefix)) {
      return;
    }
    const fileName = basename(url.slice(prefix.length));
    if (!fileName || fileName.includes("..")) {
      return;
    }
    try {
      await unlink(join(process.cwd(), "data", "uploads", fileName));
    } catch {
      // File may already be missing; database row is the source of truth.
    }
  }

  private fromGeneration(job: GenerationJobRecord): PublicProjectAsset {
    const kind =
      job.kind === "video" ? "video" : job.kind === "audio" ? "audio" : "image";
    return {
      id: `generation-${job.id}`,
      projectId: job.projectId,
      name:
        kind === "video"
          ? `生成视频 ${job.createdAt.slice(11, 16)}`
          : `生成图片 ${job.createdAt.slice(11, 16)}`,
      kind,
      mimeType:
        kind === "video"
          ? "video/mp4"
          : kind === "audio"
            ? "audio/mpeg"
            : "image/*",
      url: job.outputUrl!,
      source: "generated",
      nodeId: job.nodeId,
      createdAt: job.createdAt,
    };
  }

  private kindFromMimeType(mimeType: string) {
    if (mimeType.startsWith("image/")) return "image" as const;
    if (mimeType.startsWith("video/")) return "video" as const;
    if (mimeType.startsWith("audio/")) return "audio" as const;
    throw new BadRequestException("仅支持上传图片、视频和音频文件");
  }

  private extensionFromMimeType(mimeType: string) {
    if (mimeType === "video/mp4") return ".mp4";
    if (mimeType === "audio/mpeg") return ".mp3";
    if (mimeType === "image/png") return ".png";
    if (mimeType === "image/webp") return ".webp";
    return ".bin";
  }
}
