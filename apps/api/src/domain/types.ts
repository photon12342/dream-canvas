export type ProjectStatus = "draft" | "producing" | "completed";

export interface ProjectRecord {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  nodeCount: number;
  coverUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CanvasSnapshot {
  projectId: string;
  nodes: unknown[];
  edges: unknown[];
  viewport: {
    x: number;
    y: number;
    zoom: number;
  };
  updatedAt: string;
}

export type ProviderKind =
  "agnes" | "openai-compatible" | "volcengine" | "kling" | "minimax";

export interface ProviderRecord {
  id: string;
  name: string;
  kind: ProviderKind;
  baseUrl: string;
  imageModel: string;
  videoModel: string;
  audioModel: string;
  enabled: boolean;
  apiKeyEncrypted?: string;
  apiKeyPreview?: string;
  createdAt: string;
  updatedAt: string;
}

export type GenerationKind = "image" | "video" | "audio" | "compose";
export type GenerationStatus =
  "configuration_required" | "queued" | "running" | "succeeded" | "failed";

export interface GenerationJobRecord {
  id: string;
  projectId: string;
  nodeId: string;
  providerId: string;
  kind: GenerationKind;
  prompt: string;
  model: string;
  status: GenerationStatus;
  error?: string;
  outputUrl?: string;
  externalTaskId?: string;
  externalVideoId?: string;
  externalStatus?: string;
  progress?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectAssetRecord {
  id: string;
  projectId: string;
  name: string;
  kind: "image" | "video" | "audio";
  mimeType: string;
  url: string;
  source: "uploaded";
  createdAt: string;
}

export interface AppDatabase {
  projects: ProjectRecord[];
  canvases: Record<string, CanvasSnapshot>;
  providers: ProviderRecord[];
  generationJobs: GenerationJobRecord[];
  assets: ProjectAssetRecord[];
}
