import { LoaderCircle } from "lucide-react";
import type { CanvasNodeKind } from "../types";

export type NodeGenerationState = "submitting" | "queued" | "running";

interface NodeGenerationOverlayProps {
  kind: CanvasNodeKind;
  state: NodeGenerationState;
  nodeId: string;
}

const labelByState: Record<NodeGenerationState, string> = {
  submitting: "正在提交",
  queued: "正在排队",
  running: "正在生成",
};

export function NodeGenerationOverlay({
  kind,
  state,
  nodeId,
}: NodeGenerationOverlayProps) {
  return (
    <div
      className="node-generation-overlay"
      role="status"
      aria-live="polite"
      data-testid={`node-loading-${nodeId}`}
    >
      <LoaderCircle
        className="node-generation-spinner"
        size={31}
        strokeWidth={1.35}
      />
      <strong>{labelByState[state]}</strong>
      <small>{kind === "video" ? "正在渲染视频帧" : "正在创作画面"}</small>
    </div>
  );
}
