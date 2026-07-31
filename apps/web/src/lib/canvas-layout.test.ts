import { describe, expect, it } from "vitest";
import type { CanvasNode } from "../types";
import {
  arrangeNodes,
  groupNodes,
  NODE_WIDTH,
  ungroupNodes,
} from "./canvas-layout";

function node(id: string, x: number, y: number): CanvasNode {
  return {
    id,
    type: "media",
    position: { x, y },
    data: { kind: "image", title: id, prompt: "" },
  };
}

describe("canvas layout helpers", () => {
  it("arranges only selected nodes", () => {
    const result = arrangeNodes(
      [node("a", 10, 20), node("b", 500, 90), node("c", 800, 300)],
      new Set(["a", "b"]),
      "horizontal",
    );

    expect(result[0].position).toEqual({ x: 10, y: 20 });
    expect(result[1].position).toEqual({ x: 10 + NODE_WIDTH + 72, y: 20 });
    expect(result[2].position).toEqual({ x: 800, y: 300 });
  });

  it("groups and restores absolute positions", () => {
    const initial = [node("a", 100, 120), node("b", 520, 140)];
    const grouped = groupNodes(initial, new Set(["a", "b"]), "group-1");
    const restored = ungroupNodes(grouped, new Set(["group-1"]));

    expect(restored.find((item) => item.id === "a")?.position).toEqual({
      x: 100,
      y: 120,
    });
    expect(restored.find((item) => item.id === "b")?.position).toEqual({
      x: 520,
      y: 140,
    });
  });
});
