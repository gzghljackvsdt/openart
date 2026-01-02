export const NOVITA_MODELS = {
  txt2img: [
    { id: "z-image-turbo.safetensors", name: "Z-Image Turbo (Alibaba) 🔥" },
    { id: "hunyuan-image-3", name: "Hunyuan Image 3 (Tencent) 🔥" },
    { id: "flux-1-dev", name: "Flux.1 Dev (Black Forest) 🔥" },
    { id: "flux-1-schnell", name: "Flux.1 Schnell (Black Forest) ⚡" },
  ],
  img2img: [
    { id: "flux-1-dev", name: "Flux.1 Dev (Black Forest) 🔥" },
    { id: "qwen-image-edit", name: "Qwen Image Edit (Alibaba) 🔥" },
  ],
  txt2video: [
    { id: "wan2.1-t2v", name: "Wan 2.1 T2V (Default)" },
    { id: "wan2.2-t2v", name: "Wan 2.2 T2V 🔥" },
  ],
  img2video: [
    { id: "wan2.1-i2v", name: "Wan 2.1 I2V (Default)" },
    { id: "wan2.2-i2v", name: "Wan 2.2 I2V 🔥" },
  ],
};

export const ASPECT_RATIOS = [
  { label: "1:1", width: 1024, height: 1024, description: "Square" },
  { label: "2:3", width: 832, height: 1216, description: "Portrait" },
  { label: "3:4", width: 768, height: 1024, description: "Portrait" },
  { label: "9:16", width: 720, height: 1280, description: "Mobile Video" },
  { label: "16:9", width: 1280, height: 720, description: "Landscape Video" },
  { label: "3:2", width: 1216, height: 832, description: "Landscape" },
  { label: "4:3", width: 1024, height: 768, description: "Landscape" },
];

export const QUALITY_LEVELS = [
  { value: "standard", label: "Standard" },
  { value: "high", label: "High (HD/2k)" },
];

export const WAN_2_2_RESOLUTIONS = {
  standard: {
    "16:9": { width: 1280, height: 720 }, // 720P
    "9:16": { width: 720, height: 1280 }, // 720P
    "1:1": { width: 624, height: 624 },   // 480P (720P tier doesn't support 1:1)
    // Map unsupported ratios to closest valid ones
    "2:3": { width: 720, height: 1280 }, // -> 9:16
    "3:4": { width: 624, height: 624 },   // -> 1:1
    "3:2": { width: 1280, height: 720 }, // -> 16:9
    "4:3": { width: 624, height: 624 },   // -> 1:1
  },
  high: {
    "16:9": { width: 1920, height: 1080 }, // 1080P
    "9:16": { width: 1080, height: 1920 }, // 1080P
    "1:1": { width: 1440, height: 1440 }, // 1080P
    "2:3": { width: 1080, height: 1920 }, // -> 9:16
    "3:4": { width: 1248, height: 1632 }, // 1080P specific ratio
    "3:2": { width: 1920, height: 1080 }, // -> 16:9
    "4:3": { width: 1632, height: 1248 }, // 1080P specific ratio
  }
};


export const VIDEO_RESOLUTIONS = ASPECT_RATIOS.filter(r => ["16:9", "9:16"].includes(r.label));

export const VIDEO_DURATIONS = [5]; // Wan 2.2 mostly supports 5s

export const DEFAULT_CONFIG = {
  txt2img: {
    model: "z-image-turbo.safetensors",
    width: 1280,
    height: 720,
    steps: 30,
    guidance: 5,
  },
  img2img: {
    model: "qwen-image-edit",
    width: 1280,
    height: 720,
    steps: 30,
    guidance: 5,
    strength: 0.75,
  },
  txt2video: {
    model: "wan2.2-t2v",
    width: 1280,
    height: 720,
    duration: 5,
    steps: 30,
    guidance: 5,
  },
  img2video: {
    model: "wan2.2-i2v",
    width: 1280,
    height: 720,
    duration: 5,
    steps: 30,
    guidance: 5,
    strength: 1.0, // flow_shift or similar
  },
};
