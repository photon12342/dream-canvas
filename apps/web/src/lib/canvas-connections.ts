import type { Connection } from "@xyflow/react";
import type { CanvasEdge, CanvasNode } from "../types";

export interface PendingNodeConnection {
  nodeId: string;
  handleId: string | null;
  handleType: "source" | "target";
}

export function connectionToNewNode(
  pending: PendingNodeConnection,
  newNodeId: string,
): Connection {
  if (pending.handleType === "target") {
    return {
      source: newNodeId,
      sourceHandle: null,
      target: pending.nodeId,
      targetHandle: pending.handleId,
    };
  }

  return {
    source: pending.nodeId,
    sourceHandle: pending.handleId,
    target: newNodeId,
    targetHandle: null,
  };
}

function isImageMediaUrl(url: string) {
  if (url.startsWith("data:image/")) return true;
  if (/\.(png|jpe?g|webp|gif|bmp|avif)(\?|#|$)/i.test(url)) return true;
  if (url.includes("/images/") || url.includes("/api/uploads/")) return true;
  return false;
}

export function isImageSourceNode(node: CanvasNode) {
  const mediaUrl = node.data.mediaUrl?.trim();
  if (!mediaUrl) return false;
  if (node.data.kind === "image" || node.data.mediaType === "image") {
    return true;
  }
  if (node.data.mediaType === "video" || node.data.mediaType === "audio") {
    return false;
  }
  if (node.data.kind === "upload" || node.data.kind === "layer") {
    return isImageMediaUrl(mediaUrl);
  }
  return false;
}

export function firstUpstreamImageUrl(
  nodes: CanvasNode[],
  edges: CanvasEdge[],
  targetNodeId: string,
) {
  for (const edge of edges) {
    if (edge.target !== targetNodeId) continue;
    const sourceNode = nodes.find((node) => node.id === edge.source);
    if (sourceNode && isImageSourceNode(sourceNode)) {
      return sourceNode.data.mediaUrl;
    }
  }
  return undefined;
}
