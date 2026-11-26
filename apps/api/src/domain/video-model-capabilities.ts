export interface VideoDurationCapabilities {
  min: number;
  max: number;
  step: number;
  default: number;
  frameRate: number;
  maxFrames: number;
}

export interface VideoModelCapabilities {
  model: string;
  resolutions: string[];
  defaultResolution: string;
  duration: VideoDurationCapabilities;
}

const GENERIC_VIDEO_CAPABILITIES: Omit<VideoModelCapabilities, "model"> = {
  resolutions: ["720P", "1080P"],
  defaultResolution: "720P",
  duration: {
    min: 4,
    max: 15,
    step: 1,
    default: 5,
    frameRate: 24,
    maxFrames: 361,
  },
};

const AGNES_VIDEO_25_DURATION: VideoDurationCapabilities = {
  ...GENERIC_VIDEO_CAPABILITIES.duration,
  max: 12,
  maxFrames: 289,
};

const VIDEO_MODEL_CAPABILITIES: Record<
  string,
  Omit<VideoModelCapabilities, "model">
> = {
  "agnes-video-2.5": {
    resolutions: ["720P", "1080P", "1K", "2K"],
    defaultResolution: "720P",
    duration: AGNES_VIDEO_25_DURATION,
  },
  "agnes-video-2.5-flash": {
    resolutions: ["720P"],
    defaultResolution: "720P",
    duration: AGNES_VIDEO_25_DURATION,
  },
  "agnes-video-v2.0": {
    resolutions: ["480P", "720P", "1080P"],
    defaultResolution: "720P",
    duration: {
      min: 3,
      max: 18,
      step: 1,
      default: 5,
      frameRate: 24,
      maxFrames: 441,
    },
  },
};

export function videoCapabilitiesForModel(
  model?: string,
): VideoModelCapabilities | undefined {
  const normalizedModel = model?.trim().toLowerCase();
  if (!normalizedModel) return undefined;

  const capabilities =
    VIDEO_MODEL_CAPABILITIES[normalizedModel] ?? GENERIC_VIDEO_CAPABILITIES;

  return {
    model: model!.trim(),
    resolutions: [...capabilities.resolutions],
    defaultResolution: capabilities.defaultResolution,
    duration: { ...capabilities.duration },
  };
}
