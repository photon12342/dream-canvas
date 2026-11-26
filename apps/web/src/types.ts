import type { Edge, Node, Viewport } from "@xyflow/react";

export type ProjectStatus = "draft" | "producing" | "completed";

export interface Project {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  nodeCount: number;
  coverUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export type CanvasNodeKind =
  "text" | "image" | "video" | "audio" | "layer" | "upload" | "compose";

export interface CanvasNodeData extends Record<string, unknown> {
  kind: CanvasNodeKind;
  title: string;
  prompt: string;
  model?: string;
  ratio?: string;
  resolution?: string;
  duration?: number;
  status?: "idle" | "queued" | "running" | "succeeded" | "failed";
  mediaUrl?: string;
  mediaType?: "image" | "video" | "audio";
  fileName?: string;
  providerId?: string;
}

export type CanvasNode = Node<CanvasNodeData>;
export type CanvasEdge = Edge;

export interface CanvasSnapshot {
  projectId: string;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  viewport: Viewport;
  updatedAt: string;
}

export interface ProjectAsset {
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

export type ProviderKind =
  "agnes" | "openai-compatible" | "volcengine" | "kling" | "minimax";

export interface VideoModelCapabilities {
  model: string;
  resolutions: string[];
  defaultResolution: string;
  duration: {
    min: number;
    max: number;
    step: number;
    default: number;
    frameRate: number;
    maxFrames: number;
  };
}

export interface ProviderConfig {
  id: string;
  name: string;
  kind: ProviderKind;
  baseUrl: string;
  imageModel: string;
  videoModel: string;
  audioModel: string;
  enabled: boolean;
  apiKeyPreview?: string;
  hasApiKey: boolean;
  videoCapabilities?: VideoModelCapabilities;
  models?: { image: string[]; video: VideoModelCapabilities[] };
  modelListUnavailable?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderInput {
  id?: string;
  name: string;
  kind: ProviderKind;
  baseUrl: string;
  imageModel: string;
  videoModel: string;
  audioModel: string;
  enabled: boolean;
  apiKey?: string;
}

export interface GenerationJob {
  id: string;
  projectId: string;
  nodeId: string;
  providerId: string;
  kind: "image" | "video" | "audio" | "compose";
  prompt: string;
  model: string;
  status: "queued" | "running" | "succeeded" | "failed";
  error?: string;
  outputUrl?: string;
  externalTaskId?: string;
  externalVideoId?: string;
  externalStatus?: string;
  progress?: number;
  createdAt: string;
  updatedAt: string;
}
