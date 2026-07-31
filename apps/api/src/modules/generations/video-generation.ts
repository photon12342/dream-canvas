import { videoCapabilitiesForModel } from "../../domain/video-model-capabilities";

export function videoFramesForDuration(model: string, duration?: number) {
  const capabilities = videoCapabilitiesForModel(model);
  if (!capabilities) {
    throw new Error("视频模型尚未配置");
  }

  const safeDuration = Math.min(
    capabilities.duration.max,
    Math.max(
      capabilities.duration.min,
      Math.round(duration ?? capabilities.duration.default),
    ),
  );
  const desiredFrames = safeDuration * capabilities.duration.frameRate;
  const alignedFrames = Math.round((desiredFrames - 1) / 8) * 8 + 1;
  return Math.min(capabilities.duration.maxFrames, alignedFrames);
}

const VIDEO_SIZE_PRESETS: Record<
  string,
  Record<string, { width: number; height: number }>
> = {
  "480P": {
    "16:9": { width: 832, height: 448 },
    "9:16": { width: 448, height: 832 },
    "1:1": { width: 512, height: 512 },
    "4:3": { width: 640, height: 480 },
    "3:4": { width: 480, height: 640 },
  },
  "720P": {
    "16:9": { width: 1280, height: 720 },
    "9:16": { width: 720, height: 1280 },
    "1:1": { width: 720, height: 720 },
    "4:3": { width: 960, height: 720 },
    "3:4": { width: 720, height: 960 },
  },
  "1080P": {
    "16:9": { width: 1920, height: 1080 },
    "9:16": { width: 1080, height: 1920 },
    "1:1": { width: 1080, height: 1080 },
    "4:3": { width: 1440, height: 1080 },
    "3:4": { width: 1080, height: 1440 },
  },
};

export function videoSizeForResolution(resolution: string, ratio = "16:9") {
  const preset = VIDEO_SIZE_PRESETS[resolution] ?? VIDEO_SIZE_PRESETS["720P"];
  return preset[ratio] ?? preset["16:9"];
}
