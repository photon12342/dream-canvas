import {
  ChevronRight,
  Image as ImageIcon,
  LoaderCircle,
  Play,
  SlidersHorizontal,
  UploadCloud,
  X,
} from "lucide-react";
import type { CanvasNode, CanvasNodeData, ProviderConfig } from "../types";

interface InspectorPanelProps {
  node: CanvasNode;
  providers: ProviderConfig[];
  submitting: boolean;
  onUpdate: (patch: Partial<CanvasNodeData>) => void;
  onClose: () => void;
  onGenerate: () => void;
}

export function InspectorPanel({
  node,
  providers,
  submitting,
  onUpdate,
  onClose,
  onGenerate,
}: InspectorPanelProps) {
  const enabledProviders = providers.filter((provider) => provider.enabled);
  const canGenerate = ["image", "video", "audio", "compose"].includes(
    node.data.kind,
  );

  return (
    <aside className="inspector-panel" data-testid="inspector-panel">
      <header>
        <div>
          <span>NODE INSPECTOR</span>
          <h2>{node.data.title}</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="关闭节点设置"
          onClick={onClose}
        >
          <X size={17} />
        </button>
      </header>

      <div className="inspector-breadcrumb">
        画布 <ChevronRight size={12} /> {node.data.title}
      </div>

      <div className="inspector-scroll">
        <section>
          <div className="inspector-section-title">
            <SlidersHorizontal size={14} />
            基础信息
          </div>
          <label>
            <span>节点名称</span>
            <input
              value={node.data.title}
              onChange={(event) => onUpdate({ title: event.target.value })}
            />
          </label>
          <label>
            <span>{node.data.kind === "text" ? "文本内容" : "提示词"}</span>
            <textarea
              value={node.data.prompt}
              onChange={(event) => onUpdate({ prompt: event.target.value })}
              placeholder="描述你希望生成的画面、运动、声音或剪辑结果…"
              rows={7}
            />
            <small>{node.data.prompt.length} / 12000</small>
          </label>
        </section>

        {node.data.kind === "upload" && (
          <section>
            <div className="inspector-section-title">
              <UploadCloud size={14} />
              本地媒体
            </div>
            <label className="upload-field">
              <UploadCloud size={20} />
              <strong>{node.data.fileName || "选择媒体文件"}</strong>
              <span>图片、视频或音频</span>
              <input
                type="file"
                accept="image/*,video/*,audio/*"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) onUpdate({ fileName: file.name });
                }}
              />
            </label>
          </section>
        )}

        {canGenerate && (
          <section>
            <div className="inspector-section-title">
              <ImageIcon size={14} />
              生成设置
            </div>
            <label>
              <span>API 供应商</span>
              <select
                value={node.data.providerId || ""}
                onChange={(event) =>
                  onUpdate({ providerId: event.target.value })
                }
              >
                <option value="">选择已启用配置</option>
                {enabledProviders.map((provider) => (
                  <option key={provider.id} value={provider.id}>
                    {provider.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>模型</span>
              <input
                value={node.data.model || ""}
                onChange={(event) => onUpdate({ model: event.target.value })}
                placeholder="默认使用供应商路由模型"
              />
            </label>
            <div className="inspector-inline-fields">
              <label>
                <span>画幅</span>
                <select
                  value={node.data.ratio || "16:9"}
                  onChange={(event) => onUpdate({ ratio: event.target.value })}
                >
                  <option>16:9</option>
                  <option>9:16</option>
                  <option>1:1</option>
                  <option>4:3</option>
                  <option>3:4</option>
                </select>
              </label>
              <label>
                <span>清晰度</span>
                <select
                  value={node.data.resolution || "1080P"}
                  onChange={(event) =>
                    onUpdate({ resolution: event.target.value })
                  }
                >
                  <option>720P</option>
                  <option>1080P</option>
                  <option>2K</option>
                  <option>4K</option>
                </select>
              </label>
            </div>
          </section>
        )}
      </div>

      {canGenerate && (
        <footer>
          {enabledProviders.length === 0 && (
            <p>请先前往 API 配置页启用供应商。</p>
          )}
          <button
            type="button"
            className="generate-button"
            onClick={onGenerate}
            disabled={submitting || enabledProviders.length === 0}
          >
            {submitting ? (
              <LoaderCircle size={17} className="spin" />
            ) : (
              <Play size={16} fill="currentColor" />
            )}
            {submitting ? "正在提交…" : "提交生成任务"}
          </button>
        </footer>
      )}
    </aside>
  );
}
