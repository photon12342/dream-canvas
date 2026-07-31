import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NodeGenerationOverlay } from "./NodeGenerationOverlay";

describe("NodeGenerationOverlay", () => {
  it("announces the active generation state inside the owning video node", () => {
    const markup = renderToStaticMarkup(
      createElement(NodeGenerationOverlay, {
        kind: "video",
        state: "running",
        nodeId: "video-node-a",
      }),
    );

    expect(markup).toContain('role="status"');
    expect(markup).toContain("正在生成");
    expect(markup).toContain("正在渲染视频帧");
    expect(markup).toContain("node-loading-video-node-a");
  });
});
