import type {
  CanvasNodeData,
  ProviderConfig,
  VideoModelCapabilities,
} from "../types";

export interface NodeModelOption {
  value: string;
  label: string;
  description: string;
  providerId: string;
  model: string;
  preferred: boolean;
  videoCapabilities?: VideoModelCapabilities;
}

export function nodeModelOptions(
  providers: ProviderConfig[],
  kind: CanvasNodeData["kind"],
): NodeModelOption[] {
  return providers
    .filter((provider) => provider.enabled)
    .flatMap((provider) => {
      const configuredModel =
        kind === "video"
          ? provider.videoModel
          : kind === "audio"
            ? provider.audioModel
            : provider.imageModel;
      const usesAgnesCatalog =
        provider.kind === "agnes" && (kind === "image" || kind === "video");
      const videoModels = kind === "video" ? provider.models?.video : undefined;
      const modelIds = usesAgnesCatalog
        ? ((kind === "video"
            ? videoModels?.map(({ model }) => model)
            : provider.models?.image) ?? [])
        : configuredModel
          ? [configuredModel]
          : [];

      return modelIds.map((model) => ({
        value: `${provider.id}::${model}`,
        label: model,
        description: provider.name,
        providerId: provider.id,
        model,
        preferred: model === configuredModel,
        videoCapabilities: usesAgnesCatalog
          ? videoModels?.find((capabilities) => capabilities.model === model)
          : provider.videoCapabilities,
      }));
    });
}

export function selectNodeModel(
  options: NodeModelOption[],
  data: CanvasNodeData,
) {
  const candidates = data.providerId
    ? options.filter((option) => option.providerId === data.providerId)
    : options;
  if (data.model)
    return candidates.find((option) => option.model === data.model);

  const first = candidates[0];
  return (
    candidates.find(
      (option) => option.providerId === first?.providerId && option.preferred,
    ) ?? first
  );
}

export function nodeModelMessage(
  providers: ProviderConfig[],
  data: CanvasNodeData,
) {
  const unavailable = providers.some(
    (provider) =>
      provider.modelListUnavailable &&
      (!data.providerId || provider.id === data.providerId),
  );
  if (unavailable) return "暂时无法获取 Agnes 模型列表，请刷新画布重试";
  if (data.model) return `${data.model} 当前不可选，请选择可用模型`;
  return "没有可用模型，请检查 API 配置";
}

export function normalizeDuration(
  value: number | undefined,
  capabilities: VideoModelCapabilities["duration"],
) {
  return Math.min(
    capabilities.max,
    Math.max(capabilities.min, Math.round(value ?? capabilities.default)),
  );
}
