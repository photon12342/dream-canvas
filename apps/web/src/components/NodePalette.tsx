import {
  AudioLines,
  Clapperboard,
  FileText,
  Image as ImageIcon,
  Layers3,
  Video,
  X,
} from "lucide-react";
import type { CanvasNodeKind } from "../types";

interface NodePaletteProps {
  x: number;
  y: number;
  onSelect: (kind: CanvasNodeKind) => void;
  onClose: () => void;
}

const items = [
  { kind: "text", label: "文本", detail: "旁白、脚本和提示词", icon: FileText },
  {
    kind: "image",
    label: "图片生成",
    detail: "文生图与参考图",
    icon: ImageIcon,
  },
  { kind: "video", label: "视频生成", detail: "文生与图生视频", icon: Video },
  {
    kind: "audio",
    label: "音频生成",
    detail: "旁白、音乐和音效",
    icon: AudioLines,
  },
  { kind: "layer", label: "图层编辑", detail: "局部重绘与合成", icon: Layers3 },
  {
    kind: "compose",
    label: "视频合成",
    detail: "渲染最终短片",
    icon: Clapperboard,
  },
] satisfies Array<{
  kind: CanvasNodeKind;
  label: string;
  detail: string;
  icon: typeof FileText;
}>;

export function NodePalette({ x, y, onSelect, onClose }: NodePaletteProps) {
  const safeX = Math.min(Math.max(x, 18), window.innerWidth - 322);
  const safeY = Math.min(Math.max(y, 18), window.innerHeight - 548);

  return (
    <section
      className="node-palette"
      style={{ left: safeX, top: safeY }}
      data-testid="node-palette"
      onMouseDown={(event) => event.stopPropagation()}
    >
      <header>
        <div>
          <span>ADD TO CANVAS</span>
          <strong>添加节点</strong>
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="关闭节点菜单"
          onClick={onClose}
        >
          <X size={16} />
        </button>
      </header>
      <div className="node-palette-list">
        {items.map((item, index) => {
          const Icon = item.icon;
          return (
            <button
              key={item.kind}
              type="button"
              onClick={() => onSelect(item.kind)}
              style={{ animationDelay: `${index * 28}ms` }}
            >
              <span className={`palette-icon palette-${item.kind}`}>
                <Icon size={19} strokeWidth={1.65} />
              </span>
              <span>
                <strong>{item.label}</strong>
                <small>{item.detail}</small>
              </span>
              <kbd>{index + 1}</kbd>
            </button>
          );
        })}
      </div>
    </section>
  );
}
