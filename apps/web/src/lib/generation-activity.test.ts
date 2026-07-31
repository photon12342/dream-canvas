import { describe, expect, it } from "vitest";
import { isNodeSubmitting } from "./generation-activity";

describe("node generation activity", () => {
  it("only marks the node that owns the generation task as submitting", () => {
    const activeNodeIds = new Set(["video-node-a"]);

    expect(isNodeSubmitting(activeNodeIds, "video-node-a")).toBe(true);
    expect(isNodeSubmitting(activeNodeIds, "image-node-b")).toBe(false);
  });
});
