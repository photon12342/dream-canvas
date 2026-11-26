import type {
  CanvasSnapshot,
  GenerationJob,
  Project,
  ProjectAsset,
  ProviderConfig,
  ProviderInput,
} from "../types";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/api";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      message?: string | string[];
    } | null;
    const message = Array.isArray(payload?.message)
      ? payload.message.join("；")
      : payload?.message || `请求失败（${response.status}）`;
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

export const api = {
  listProjects: () => request<Project[]>("/projects"),
  getProject: (projectId: string) => request<Project>(`/projects/${projectId}`),
  createProject: (name?: string) =>
    request<Project>("/projects", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  updateProject: (projectId: string, input: { name: string }) =>
    request<Project>(`/projects/${projectId}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  uploadProjectCover: (projectId: string, file: File) => {
    const body = new FormData();
    body.append("cover", file);
    return request<Project>(`/projects/${projectId}/cover`, {
      method: "POST",
      body,
    });
  },
  deleteProject: (projectId: string) =>
    request<{ deleted: true }>(`/projects/${projectId}`, {
      method: "DELETE",
    }),
  getCanvas: (projectId: string) =>
    request<CanvasSnapshot>(`/projects/${projectId}/canvas`),
  saveCanvas: (
    projectId: string,
    snapshot: Pick<CanvasSnapshot, "nodes" | "edges" | "viewport">,
  ) =>
    request<CanvasSnapshot>(`/projects/${projectId}/canvas`, {
      method: "PUT",
      body: JSON.stringify(snapshot),
    }),
  listProviders: (includeModels = false) =>
    request<ProviderConfig[]>(
      includeModels ? "/providers?includeModels=true" : "/providers",
    ),
  saveProvider: (provider: ProviderInput) =>
    request<ProviderConfig>("/providers", {
      method: "POST",
      body: JSON.stringify(provider),
    }),
  deleteProvider: (providerId: string) =>
    request<{ deleted: true }>(`/providers/${providerId}`, {
      method: "DELETE",
    }),
  createGeneration: (input: {
    projectId: string;
    nodeId: string;
    providerId: string;
    kind: "image" | "video" | "audio" | "compose";
    prompt: string;
    model?: string;
    ratio?: string;
    resolution?: string;
    duration?: number;
    image?: string;
  }) =>
    request<GenerationJob>("/generations", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  getGeneration: (generationId: string) =>
    request<GenerationJob>(`/generations/${generationId}`),
  listAssets: (projectId: string) =>
    request<ProjectAsset[]>(`/projects/${projectId}/assets`),
  uploadAsset: (projectId: string, file: File) => {
    const body = new FormData();
    body.append("file", file);
    return request<ProjectAsset>(`/projects/${projectId}/assets`, {
      method: "POST",
      body,
    });
  },
  deleteAsset: (projectId: string, assetId: string) =>
    request<{ deleted: true }>(
      `/projects/${projectId}/assets/${encodeURIComponent(assetId)}`,
      { method: "DELETE" },
    ),
  purgeNodeAssets: (
    projectId: string,
    input: { nodeIds: string[]; mediaUrls?: string[] },
  ) =>
    request<{ deleted: number }>(`/projects/${projectId}/assets/purge-nodes`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
};
