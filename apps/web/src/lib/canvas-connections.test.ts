import { describe, expect, it } from "vitest";
import type { CanvasEdge, CanvasNode } from "../types";
import {
  connectionToNewNode,
  firstUpstreamImageUrl,
} from "./canvas-connections";

describe("canvas connection helpers", () => {
  it("connects a new node after the source node", () => {
    expect(
      connectionToNewNode(
        {
          nodeId: "source-node",
          handleId: "source-handle",
          handleType: "source",
        },
        "new-node",
      ),
    ).toEqual({
      source: "source-node",
      sourceHandle: "source-handle",
      target: "new-node",
      targetHandle: null,
    });
  });

  it("passes the connected image node output to a downstream video node", () => {
    const nodes = [
      {
        id: "source-image",
        type: "media",
        position: { x: 0, y: 0 },
        data: {
          kind: "image",
          title: "参考图",
          prompt: "",
          mediaUrl: "https://cdn.example.com/reference.png",
        },
      },
      {
        id: "target-video",
        type: "media",
        position: { x: 400, y: 0 },
        data: {
          kind: "video",
          title: "视频",
          prompt: "",
        },
      },
    ] satisfies CanvasNode[];
    const edges = [
      { id: "edge-1", source: "source-image", target: "target-video" },
    ] satisfies CanvasEdge[];

    expect(firstUpstreamImageUrl(nodes, edges, "target-video")).toBe(
      "https://cdn.example.com/reference.png",
    );
  });

  it("passes the connected image node output to a downstream image node", () => {
    const nodes = [
      {
        id: "source-image",
        type: "media",
        position: { x: 0, y: 0 },
        data: {
          kind: "image",
          title: "原图",
          prompt: "",
          mediaUrl: "https://cdn.example.com/source.png",
        },
      },
      {
        id: "target-image",
        type: "media",
        position: { x: 400, y: 0 },
        data: {
          kind: "image",
          title: "图生图",
          prompt: "换成夜景",
        },
      },
    ] satisfies CanvasNode[];
    const edges = [
      { id: "edge-1", source: "source-image", target: "target-image" },
    ] satisfies CanvasEdge[];

    expect(firstUpstreamImageUrl(nodes, edges, "target-image")).toBe(
      "https://cdn.example.com/source.png",
    );
  });

  it("accepts uploaded image nodes as upstream references", () => {
    const nodes = [
      {
        id: "upload-image",
        type: "media",
        position: { x: 0, y: 0 },
        data: {
          kind: "upload",
          title: "上传",
          prompt: "",
          mediaUrl: "/api/uploads/ref.png",
          mediaType: "image",
        },
      },
      {
        id: "target-video",
        type: "media",
        position: { x: 400, y: 0 },
        data: {
          kind: "video",
          title: "视频",
          prompt: "动起来",
        },
      },
    ] satisfies CanvasNode[];
    const edges = [
      { id: "edge-1", source: "upload-image", target: "target-video" },
    ] satisfies CanvasEdge[];

    expect(firstUpstreamImageUrl(nodes, edges, "target-video")).toBe(
      "/api/uploads/ref.png",
    );
  });
});
