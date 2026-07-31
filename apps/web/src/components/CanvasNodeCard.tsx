import {
  AudioLines,
  Clapperboard,
  FileText,
  Image as ImageIcon,
  Layers3,
  UploadCloud,
  Video,
} from "lucide-react";
import {
  Handle,
  NodeToolbar,
  Position,
  useUpdateNodeInternals,
  type NodeProps,
} from "@xyflow/react";
import { useEffect, useRef } from "react";
import type { CanvasNode, CanvasNodeKind } from "../types";
import { isNodeSubmitting } from "../lib/generation-activity";
import { useStableField } from "../lib/use-stable-field";
import { useCanvasNodeEditor } from "./CanvasNodeEditorContext";
import { InlineNodeEditor } from "./InlineNodeEditor";
import {
  NodeGenerationOverlay,
  type NodeGenerationState,
} from "./NodeGenerationOverlay";

const iconByKind = {
  text: FileText,
  image: ImageIcon,
  video: Video,
  audio: AudioLines,
  layer: Layers3,
  upload: UploadCloud,
  compose: Clapperboard,
} satisfies Record<CanvasNodeKind, typeof FileText>;

const labelByKind: Record<CanvasNodeKind, string> = {
  text: "文本节点",
  image: "图片生成",
  video: "视频生成",
  audio: "音频生成",
  layer: "图层编辑",
  upload: "媒体上传",
  compose: "视频合成",
};

const sizeByRatio: Record<string, { width: number; height: number }> = {
  "16:9": { width: 352, height: 198 },
  "9:16": { width: 198, height: 352 },
  "1:1": { width: 266, height: 266 },
  "4:3": { width: 306, height: 230 },
  "3:4": { width: 230, height: 306 },
};

export function CanvasNodeCard({ id, data, selected }: NodeProps<CanvasNode>) {
  const Icon = iconByKind[data.kind];
  const isText = data.kind === "text";
  const hasMedia = Boolean(data.mediaUrl);
  const isVideoMedia = data.kind === "video" || data.mediaType === "video";
  const isAudioMedia = data.kind === "audio" || data.mediaType === "audio";
  const updateNodeInternals = useUpdateNodeInternals();
  const editor = useCanvasNodeEditor();
  const showEditor = Boolean(selected && editor?.activeNodeId === id);
  const onUpdateRef = useRef(editor?.onUpdate);
  onUpdateRef.current = editor?.onUpdate;
  const titleField = useStableField(
    data.title,
    (title) => onUpdateRef.current?.(id, { title }),
    id,
  );
  const submitting = isNodeSubmitting(
    editor?.submittingNodeIds ?? new Set(),
    id,
  );
  const isGenerating =
    submitting || data.status === "queued" || data.status === "running";
  const generationState: NodeGenerationState =
    data.status === "running"
      ? "running"
      : data.status === "queued"
        ? "queued"
        : "submitting";
  const ratioAware = !["text", "audio"].includes(data.kind);
  const nodeSize = ratioAware
    ? sizeByRatio[data.ratio || "16:9"] || sizeByRatio["16:9"]
    : { width: 352, height: 200 };

  useEffect(() => {
    updateNodeInternals(id);
  }, [id, nodeSize.height, nodeSize.width, updateNodeInternals]);

  return (
    <article
      className={`canvas-node-shell node-kind-${data.kind} ${
        selected ? "is-selected" : ""
      }`}
      data-testid={`canvas-node-${data.kind}`}
      data-ratio={data.ratio || "16:9"}
      style={nodeSize}
    >
      <header className="node-floating-title">
        <Icon size={13} strokeWidth={1.8} />
        {selected && editor ? (
          <input
            className="nodrag nopan"
            aria-label="节点名称"
            value={titleField.value}
            onFocus={titleField.onFocus}
            onBlur={titleField.onBlur}
            onChange={(event) => titleField.onChange(event.target.value)}
            onCompositionStart={titleField.onCompositionStart}
            onCompositionEnd={(event) =>
              titleField.onCompositionEnd(event.currentTarget.value)
            }
          />
        ) : (
          <span>{data.title || labelByKind[data.kind]}</span>
        )}
        <i className={`node-status node-status-${data.status ?? "idle"}`} />
      </header>

      <Handle
        className="node-handle node-handle-input"
        type="target"
        position={Position.Left}
      />

      <div className="canvas-node-card">
        <div className={`node-preview ${isText ? "node-preview-text" : ""}`}>
          {hasMedia ? (
            isVideoMedia ? (
              <video
                src={data.mediaUrl}
                controls
                playsInline
                preload="metadata"
              />
            ) : isAudioMedia ? (
              <audio src={data.mediaUrl} controls preload="metadata" />
            ) : (
              <img src={data.mediaUrl} alt="" />
            )
          ) : isText ? (
            <p>
              {showEditor
                ? data.prompt?.trim()
                  ? "正在编辑文本…"
                  : "写下一段旁白、画面描述或提示词。选中节点后可在下方编辑。"
                : data.prompt ||
                  "写下一段旁白、画面描述或提示词。选中节点后可在下方编辑。"}
            </p>
          ) : (
            <>
              <Icon size={26} strokeWidth={1.2} />
              <span>
                {data.kind === "upload"
                  ? data.fileName || "选择本地媒体"
                  : data.prompt
                    ? "提示词已就绪"
                    : data.kind === "image"
                      ? "输入提示词生成图片"
                      : "等待输入提示词"}
              </span>
            </>
          )}
        </div>
        {isGenerating && (
          <NodeGenerationOverlay
            kind={data.kind}
            state={generationState}
            nodeId={id}
          />
        )}
      </div>

      <Handle
        className="node-handle node-handle-output"
        type="source"
        position={Position.Right}
      />

      <NodeToolbar
        className="inline-node-toolbar"
        isVisible={showEditor}
        position={Position.Bottom}
        align="center"
        offset={12}
      >
        {showEditor && editor && (
          <InlineNodeEditor
            nodeId={id}
            data={data}
            providers={editor.providers}
            submitting={submitting}
            onUpdate={editor.onUpdate}
            onUploadAsset={editor.onUploadAsset}
            onGenerate={editor.onGenerate}
          />
        )}
      </NodeToolbar>
    </article>
  );
}
