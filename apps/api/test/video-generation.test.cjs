const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  videoFramesForDuration,
  videoSizeForResolution,
} = require("../dist/modules/generations/video-generation.js");

test("maps every Agnes duration to an Agnes-compatible frame count", () => {
  for (let duration = 3; duration <= 18; duration += 1) {
    const frames = videoFramesForDuration("agnes-video-v2.0", duration);
    assert.ok(frames <= 441);
    assert.equal(frames % 8, 1);
  }
  assert.equal(videoFramesForDuration("agnes-video-v2.0"), 121);
});

test("uses model-specific duration limits", () => {
  assert.equal(videoFramesForDuration("agnes-video-v2.0", 1), 73);
  assert.equal(videoFramesForDuration("agnes-video-v2.0", 30), 433);
  assert.equal(videoFramesForDuration("unknown-video-model", 1), 97);
  assert.equal(videoFramesForDuration("unknown-video-model", 30), 361);
});

test("maps selected resolution and ratio to request dimensions", () => {
  assert.deepEqual(videoSizeForResolution("480P", "16:9"), {
    width: 832,
    height: 448,
  });
  assert.deepEqual(videoSizeForResolution("1080P", "9:16"), {
    width: 1080,
    height: 1920,
  });
});
