import * as Select from "@radix-ui/react-select";
import * as Slider from "@radix-ui/react-slider";
import {
  ArrowUp,
  Check,
  ChevronDown,
  Clock3,
  Copy,
  Crop,
  Image as ImageIcon,
  Layers3,
  LoaderCircle,
  Maximize2,
  Palette,
  Plus,
  Settings2,
  Sparkles,
  UploadCloud,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { useStableField } from "../lib/use-stable-field";
import type {
  CanvasNodeData,
  ProviderConfig,
  VideoModelCapabilities,
} from "../types";

interface InlineNodeEditorProps {
  nodeId: string;
  data: CanvasNodeData;
  providers: ProviderConfig[];
  submitting: boolean;
  onUpdate: (nodeId: string, patch: Partial<CanvasNodeData>) => void;
  onUploadAsset: (nodeId: string, file: File) => void;
  onGenerate: (nodeId: string) => void;
}

interface SelectOption {
  value: string;
  label: string;
  description?: string;
}

interface ModelSelectOption extends SelectOption {
  providerId: string;
  model: string;
  videoCapabilities?: VideoModelCapabilities;
}

interface InlineSelectMenuProps {
  ariaLabel: string;
  icon: LucideIcon;
  options: SelectOption[];
  value: string;
  variant: "model" | "compact";
  onChange: (value: string) => void;
}

function InlineSelectMenu({
  ariaLabel,
  icon: Icon,
  options,
  value,
  variant,
  onChange,
}: InlineSelectMenuProps) {
  return (
    <Select.Root value={value} onValueChange={onChange}>
      <Select.Trigger
        className={`inline-dropdown-trigger inline-dropdown-${variant}`}
        aria-label={ariaLabel}
      >
        <Icon className="inline-dropdown-leading-icon" size={15} />
        <Select.Value className="inline-dropdown-value" placeholder="请选择" />
        <Select.Icon asChild>
          <ChevronDown className="inline-dropdown-chevron" size={14} />
        </Select.Icon>
      </Select.Trigger>

      <Select.Portal>
        <Select.Content
          className={`inline-dropdown-menu inline-dropdown-menu-${variant} nodrag nopan nowheel`}
          position="popper"
          sideOffset={7}
          align="start"
          collisionPadding={12}
        >
          <Select.ScrollUpButton className="inline-dropdown-scroll-button">
            <ChevronDown size={13} />
          </Select.ScrollUpButton>
          <Select.Viewport className="inline-dropdown-viewport">
            {options.map((option) => (
              <Select.Item
                className="inline-dropdown-item"
                key={option.value}
                value={option.value}
              >
                <span className="inline-dropdown-item-copy">
                  <Select.ItemText>{option.label}</Select.ItemText>
                  {option.description && <small>{option.description}</small>}
                </span>
                <Select.ItemIndicator className="inline-dropdown-indicator">
                  <Check size={14} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
          <Select.ScrollDownButton className="inline-dropdown-scroll-button">
            <ChevronDown size={13} />
          </Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

interface VideoDurationSliderProps {
  value: number;
  capabilities: VideoModelCapabilities["duration"];
  onChange: (value: number) => void;
}

function normalizeDuration(
  value: number | undefined,
  capabilities: VideoModelCapabilities["duration"],
) {
  return Math.min(
    capabilities.max,
    Math.max(capabilities.min, Math.round(value ?? capabilities.default)),
  );
}

function VideoDurationSlider({
  value,
  capabilities,
  onChange,
}: VideoDurationSliderProps) {
  const duration = normalizeDuration(value, capabilities);

  return (
    <div
      className="inline-duration-control"
      title={`当前模型支持 ${capabilities.min}–${capabilities.max} 秒`}
    >
      <Clock3 size={14} aria-hidden="true" />
      <Slider.Root
        className="inline-duration-slider"
        value={[duration]}
        min={capabilities.min}
        max={capabilities.max}
        step={capabilities.step}
        onValueChange={([nextDuration]) => onChange(nextDuration)}
      >
        <Slider.Track className="inline-duration-track">
          <Slider.Range className="inline-duration-range" />
        </Slider.Track>
        <Slider.Thumb
          className="inline-duration-thumb"
          aria-label="选择视频时长"
        />
      </Slider.Root>
      <output className="inline-duration-value">{duration} 秒</output>
    </div>
  );
}

const ratioOptions: SelectOption[] = [
  { value: "16:9", label: "16:9", description: "横屏" },
  { value: "9:16", label: "9:16", description: "竖屏" },
  { value: "1:1", label: "1:1", description: "方形" },
  { value: "4:3", label: "4:3", description: "标准横屏" },
  { value: "3:4", label: "3:4", description: "标准竖屏" },
];

const resolutionOptions: SelectOption[] = [
  { value: "720P", label: "720P", description: "快速" },
  { value: "1080P", label: "1080P", description: "高清" },
  { value: "2K", label: "2K", description: "超清" },
  { value: "4K", label: "4K", description: "极清" },
];

const fallbackVideoCapabilities: VideoModelCapabilities = {
  model: "通用视频模型",
  resolutions: ["720P", "1080P"],
  defaultResolution: "720P",
  duration: {
    min: 4,
    max: 15,
    step: 1,
    default: 5,
    frameRate: 24,
    maxFrames: 361,
  },
};

const videoResolutionDescription: Record<string, string> = {
  "480P": "快速预览",
  "720P": "标准",
  "1080P": "高清",
};

export function InlineNodeEditor({
  nodeId,
  data,
  providers,
  submitting,
  onUpdate,
  onUploadAsset,
  onGenerate,
}: InlineNodeEditorProps) {
  const enabledProviders = providers.filter((provider) => provider.enabled);
  const activeProvider =
    enabledProviders.find((provider) => provider.id === data.providerId) ||
    enabledProviders[0];
  const modelOptions: ModelSelectOption[] = enabledProviders.flatMap(
    (provider) => {
      const model =
        data.kind === "video"
          ? provider.videoModel
          : data.kind === "audio"
            ? provider.audioModel
            : provider.imageModel;
      return model
        ? [
            {
              value: `${provider.id}::${model}`,
              label: model,
              description: provider.name,
              providerId: provider.id,
              model,
              videoCapabilities: provider.videoCapabilities,
            },
          ]
        : [];
    },
  );
  const currentModel = data.model || modelOptions[0]?.model || "";
  const selectedModel =
    modelOptions.find(
      (option) =>
        option.providerId === (data.providerId || activeProvider?.id) &&
        option.model === currentModel,
    ) ||
    modelOptions.find((option) => option.model === currentModel) ||
    modelOptions[0];
  const videoCapabilities =
    data.kind === "video"
      ? selectedModel?.videoCapabilities || fallbackVideoCapabilities
      : undefined;
  const currentResolution =
    videoCapabilities &&
    videoCapabilities.resolutions.includes(data.resolution || "")
      ? data.resolution!
      : videoCapabilities?.defaultResolution || data.resolution || "1080P";
  const currentDuration = videoCapabilities
    ? normalizeDuration(data.duration, videoCapabilities.duration)
    : data.duration;
  const currentResolutionOptions =
    data.kind === "video" && videoCapabilities
      ? videoCapabilities.resolutions.map((resolution) => ({
          value: resolution,
          label: resolution,
          description: videoResolutionDescription[resolution] || "模型支持规格",
        }))
      : resolutionOptions;

  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  useEffect(() => {
    if (data.kind !== "video" || !videoCapabilities) return;

    const patch: Partial<CanvasNodeData> = {};
    if (data.resolution !== currentResolution) {
      patch.resolution = currentResolution;
    }
    if (data.duration !== currentDuration) {
      patch.duration = currentDuration;
    }
    if (Object.keys(patch).length > 0) {
      onUpdateRef.current(nodeId, patch);
    }
  }, [
    currentDuration,
    currentResolution,
    data.duration,
    data.kind,
    data.resolution,
    nodeId,
    videoCapabilities,
  ]);

  const promptField = useStableField(
    data.prompt,
    (prompt) => onUpdateRef.current(nodeId, { prompt }),
    nodeId,
  );

  const canGenerate = ["image", "video", "audio", "compose"].includes(
    data.kind,
  );
  const canUpload = data.kind === "upload";
  const promptLabel =
    data.kind === "text"
      ? "输入文本内容…"
      : data.kind === "video"
        ? "请输入视频描述…"
        : data.kind === "audio"
          ? "请输入音频描述…"
          : "请输入图片描述…";

  return (
    <section
      className={`inline-node-editor nodrag nopan nowheel ${
        data.kind === "video" ? "is-video-editor" : ""
      }`}
      data-testid="inline-node-editor"
      onPointerDown={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <div className="inline-editor-topline">
        <label
          className="inline-reference-button"
          title={canUpload ? "上传媒体" : "添加参考素材"}
        >
          {canUpload ? <UploadCloud size={19} /> : <Plus size={20} />}
          <input
            type="file"
            accept="image/*,video/*,audio/*"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                if (canUpload) {
                  onUploadAsset(nodeId, file);
                } else {
                  onUpdate(nodeId, { fileName: file.name });
                }
              }
              event.currentTarget.value = "";
            }}
          />
        </label>
        <button type="button" className="inline-expand-button" title="展开编辑">
          <Maximize2 size={15} />
        </button>
      </div>

      <div className="inline-editor-tools" aria-label="图像处理工具">
        <button type="button" className="is-active">
          <Layers3 size={15} />
          风格转换
        </button>
        <button type="button">
          <Palette size={15} />
          调色盘
        </button>
      </div>

      <label className="inline-prompt-field">
        <span className="sr-only">{promptLabel}</span>
        <textarea
          value={promptField.value}
          onFocus={promptField.onFocus}
          onBlur={promptField.onBlur}
          onChange={(event) => promptField.onChange(event.target.value)}
          onCompositionStart={promptField.onCompositionStart}
          onCompositionEnd={(event) =>
            promptField.onCompositionEnd(event.currentTarget.value)
          }
          placeholder={promptLabel}
          rows={3}
        />
      </label>

      <div className="inline-editor-footer">
        <div className="inline-setting-group">
          {canGenerate && modelOptions.length > 0 && (
            <InlineSelectMenu
              ariaLabel="选择模型"
              icon={Settings2}
              options={modelOptions}
              value={selectedModel?.value || ""}
              variant="model"
              onChange={(value) => {
                const option = modelOptions.find(
                  (candidate) => candidate.value === value,
                );
                if (option) {
                  const patch: Partial<CanvasNodeData> = {
                    model: option.model,
                    providerId: option.providerId,
                  };
                  if (data.kind === "video") {
                    const capabilities =
                      option.videoCapabilities || fallbackVideoCapabilities;
                    patch.resolution = capabilities.resolutions.includes(
                      data.resolution || "",
                    )
                      ? data.resolution
                      : capabilities.defaultResolution;
                    patch.duration = normalizeDuration(
                      data.duration,
                      capabilities.duration,
                    );
                  }
                  onUpdate(nodeId, patch);
                }
              }}
            />
          )}

          {data.kind !== "audio" && data.kind !== "text" && (
            <>
              <InlineSelectMenu
                ariaLabel="选择画面比例"
                icon={Crop}
                options={ratioOptions}
                value={data.ratio || "16:9"}
                variant="compact"
                onChange={(ratio) => onUpdate(nodeId, { ratio })}
              />
              <InlineSelectMenu
                ariaLabel="选择分辨率"
                icon={ImageIcon}
                options={currentResolutionOptions}
                value={currentResolution}
                variant="compact"
                onChange={(resolution) => onUpdate(nodeId, { resolution })}
              />
              {data.kind === "video" && (
                <VideoDurationSlider
                  value={currentDuration ?? 5}
                  capabilities={videoCapabilities!.duration}
                  onChange={(duration) => onUpdate(nodeId, { duration })}
                />
              )}
            </>
          )}
        </div>

        {canGenerate && (
          <div className="inline-submit-group">
            <button type="button" className="inline-batch-button">
              <Copy size={14} />
              批量
            </button>
            <span className="inline-credit">
              <Sparkles size={14} />
              90
            </span>
            <button
              type="button"
              className="inline-submit-button"
              aria-label="提交生成任务"
              title={
                enabledProviders.length === 0
                  ? "请先在 API 配置中启用供应商"
                  : "提交生成任务"
              }
              onClick={() => onGenerate(nodeId)}
              disabled={submitting || enabledProviders.length === 0}
            >
              {submitting ? (
                <LoaderCircle size={17} className="spin" />
              ) : (
                <ArrowUp size={18} />
              )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
