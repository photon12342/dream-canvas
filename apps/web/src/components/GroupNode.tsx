import type { NodeProps } from "@xyflow/react";
import type { CanvasNode } from "../types";

export function GroupNode({ data, selected }: NodeProps<CanvasNode>) {
  return (
    <div className={`group-node-frame ${selected ? "is-selected" : ""}`}>
      <span>{data.title || "镜头组"}</span>
    </div>
  );
}
