import { Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import type { CanvasSnapshot, ProjectRecord } from "../../domain/types";
import { FileDatabaseService } from "../../infrastructure/database/file-database.service";
import type { CreateProjectDto } from "./dto/create-project.dto";
import type { SaveCanvasDto } from "./dto/save-canvas.dto";
import type { UpdateProjectDto } from "./dto/update-project.dto";

@Injectable()
export class ProjectsService {
  constructor(private readonly database: FileDatabaseService) {}

  async list(): Promise<ProjectRecord[]> {
    const database = await this.database.read();
    return database.projects
      .slice()
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  }

  async findOne(id: string): Promise<ProjectRecord> {
    const database = await this.database.read();
    const project = database.projects.find((candidate) => candidate.id === id);
    if (!project) {
      throw new NotFoundException("项目不存在");
    }
    return project;
  }

  async create(input: CreateProjectDto): Promise<ProjectRecord> {
    const now = new Date().toISOString();
    const project: ProjectRecord = {
      id: randomUUID(),
      name: input.name?.trim() || `未命名项目 ${now.slice(5, 10)}`,
      description:
        input.description?.trim() || "从一个空白的短视频创作画布开始。",
      status: "draft",
      nodeCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    await this.database.mutate((database) => {
      database.projects.push(project);
      database.canvases[project.id] = {
        projectId: project.id,
        nodes: [],
        edges: [],
        viewport: { x: 0, y: 0, zoom: 1 },
        updatedAt: now,
      };
    });

    return project;
  }

  async update(id: string, input: UpdateProjectDto): Promise<ProjectRecord> {
    return this.database.mutate((database) => {
      const project = database.projects.find(
        (candidate) => candidate.id === id,
      );
      if (!project) {
        throw new NotFoundException("项目不存在");
      }

      project.name = input.name.trim();
      project.updatedAt = new Date().toISOString();
      return project;
    });
  }

  async updateCover(id: string, coverUrl: string): Promise<ProjectRecord> {
    return this.database.mutate((database) => {
      const project = database.projects.find(
        (candidate) => candidate.id === id,
      );
      if (!project) {
        throw new NotFoundException("项目不存在");
      }

      project.coverUrl = coverUrl;
      project.updatedAt = new Date().toISOString();
      return project;
    });
  }

  async remove(id: string): Promise<{ deleted: true }> {
    await this.database.mutate((database) => {
      const index = database.projects.findIndex(
        (candidate) => candidate.id === id,
      );
      if (index === -1) {
        throw new NotFoundException("项目不存在");
      }
      database.projects.splice(index, 1);
      delete database.canvases[id];
      database.generationJobs = database.generationJobs.filter(
        (job) => job.projectId !== id,
      );
      database.assets = database.assets.filter(
        (asset) => asset.projectId !== id,
      );
    });
    return { deleted: true };
  }

  async getCanvas(projectId: string): Promise<CanvasSnapshot> {
    const database = await this.database.read();
    const project = database.projects.find(
      (candidate) => candidate.id === projectId,
    );
    if (!project) {
      throw new NotFoundException("项目不存在");
    }

    return (
      database.canvases[projectId] ?? {
        projectId,
        nodes: [],
        edges: [],
        viewport: { x: 0, y: 0, zoom: 1 },
        updatedAt: project.updatedAt,
      }
    );
  }

  async saveCanvas(
    projectId: string,
    input: SaveCanvasDto,
  ): Promise<CanvasSnapshot> {
    return this.database.mutate((database) => {
      const project = database.projects.find(
        (candidate) => candidate.id === projectId,
      );
      if (!project) {
        throw new NotFoundException("项目不存在");
      }

      const now = new Date().toISOString();
      const snapshot: CanvasSnapshot = {
        projectId,
        nodes: input.nodes,
        edges: input.edges,
        viewport: input.viewport,
        updatedAt: now,
      };

      database.canvases[projectId] = snapshot;
      project.nodeCount = input.nodes.filter(
        (node) =>
          typeof node === "object" &&
          node !== null &&
          (node as { type?: string }).type !== "group",
      ).length;
      project.updatedAt = now;
      return snapshot;
    });
  }
}
