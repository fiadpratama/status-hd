import { BRAND } from "../brand";
import type { OrientationMode, PresetId } from "./presets";

export type PhotoFormat = "jpeg" | "webp";
export type PhotoMaxEdge = 1280 | 1920 | 2048;
export type PhotoTargetSizeKb = 600 | 1500 | 3000;
export type PhotoRotation = 0 | 90 | 180 | 270;

export const PHOTO_TEMP_MIN = 3500;
export const PHOTO_TEMP_NEUTRAL = 6500;
export const PHOTO_TEMP_MAX = 9500;
export const PHOTO_TEMP_STEP = 100;

export interface PhotoMetadata {
  name: string;
  width: number;
  height: number;
  sizeBytes: number;
  mimeType: string;
}

export interface PhotoAdvancedSettings {
  sharpness: number;
  clarity: number;
  temperature: number;
  saturation: number;
  contrast: number;
  brightness: number;
  rotation: PhotoRotation;
  flipHorizontal: boolean;
  cropOffset: number;
  maxEdge: PhotoMaxEdge;
  format: PhotoFormat;
  quality: number;
  targetSizeKb: PhotoTargetSizeKb;
}

export interface PhotoGeometry {
  sourceX: number;
  sourceY: number;
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
}

export interface EncodedPhoto {
  fileName: string;
  mimeType: "image/jpeg" | "image/webp";
  blob: Blob;
  objectUrl: string;
  transformedBeforeUrl?: string;
  width: number;
  height: number;
  sizeBytes: number;
  qualityUsed: number;
}

export const PHOTO_MAX_WHATSAPP_BYTES = 5 * 1024 * 1024;
export const PHOTO_FORMATS: readonly PhotoFormat[] = ["jpeg", "webp"] as const;
export const PHOTO_MAX_EDGES: readonly PhotoMaxEdge[] = [
  1280,
  1920,
  2048,
] as const;
export const PHOTO_TARGET_SIZES_KB: readonly PhotoTargetSizeKb[] = [
  600,
  1500,
  3000,
] as const;

const PHOTO_PRESET_DEFAULTS: Record<PresetId, PhotoAdvancedSettings> = {
  hd: {
    sharpness: 0,
    clarity: 0,
    temperature: PHOTO_TEMP_NEUTRAL,
    saturation: 0,
    contrast: 0,
    brightness: 0,
    rotation: 0,
    flipHorizontal: false,
    cropOffset: 0,
    maxEdge: 1280,
    format: "jpeg",
    quality: 88,
    targetSizeKb: 1500,
  },
  fhd: {
    sharpness: 25,
    clarity: 12,
    temperature: PHOTO_TEMP_NEUTRAL,
    saturation: 10,
    contrast: 10,
    brightness: 0,
    rotation: 0,
    flipHorizontal: false,
    cropOffset: 0,
    maxEdge: 1920,
    format: "jpeg",
    quality: 92,
    targetSizeKb: 1500,
  },
  "fhd-plus": {
    sharpness: 38,
    clarity: 22,
    temperature: PHOTO_TEMP_NEUTRAL,
    saturation: 13,
    contrast: 13,
    brightness: 0,
    rotation: 0,
    flipHorizontal: false,
    cropOffset: 0,
    maxEdge: 2048,
    format: "jpeg",
    quality: 95,
    targetSizeKb: 3000,
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function clampByte(value: number): number {
  if (value <= 0) {
    return 0;
  }
  if (value >= 255) {
    return 255;
  }
  return Math.round(value);
}

export function getPhotoPresetDefaults(presetId: PresetId): PhotoAdvancedSettings {
  return { ...(PHOTO_PRESET_DEFAULTS[presetId] ?? PHOTO_PRESET_DEFAULTS.fhd) };
}

export function isPhotoAdvancedCustomized(
  presetId: PresetId,
  settings: PhotoAdvancedSettings
): boolean {
  const base = getPhotoPresetDefaults(presetId);
  return (
    settings.sharpness !== base.sharpness ||
    settings.clarity !== base.clarity ||
    settings.temperature !== base.temperature ||
    settings.saturation !== base.saturation ||
    settings.contrast !== base.contrast ||
    settings.brightness !== base.brightness ||
    settings.rotation !== base.rotation ||
    settings.flipHorizontal !== base.flipHorizontal ||
    settings.cropOffset !== base.cropOffset ||
    settings.maxEdge !== base.maxEdge ||
    settings.format !== base.format ||
    settings.quality !== base.quality ||
    settings.targetSizeKb !== base.targetSizeKb
  );
}

export function computePhotoDimensions(
  width: number,
  height: number,
  orientation: OrientationMode = "auto",
  maxEdge: PhotoMaxEdge = 1920,
  rotation: PhotoRotation = 0,
  cropOffset = 0
): PhotoGeometry {
  const rotated = rotation === 90 || rotation === 270;
  const srcW = Math.max(2, Math.round(rotated ? height : width));
  const srcH = Math.max(2, Math.round(rotated ? width : height));

  let cropX = 0;
  let cropY = 0;
  let cropW = srcW;
  let cropH = srcH;

  if (orientation === "portrait" || orientation === "landscape") {
    const targetAspect = orientation === "portrait" ? 9 / 16 : 16 / 9;
    const srcAspect = srcW / srcH;
    const offsetRatio = (clamp(cropOffset, -100, 100) + 100) / 200;
    if (srcAspect > targetAspect) {
      cropW = Math.max(2, Math.round(srcH * targetAspect));
      cropX = Math.round((srcW - cropW) * offsetRatio);
    } else if (srcAspect < targetAspect) {
      cropH = Math.max(2, Math.round(srcW / targetAspect));
      cropY = Math.round((srcH - cropH) * offsetRatio);
    }
  }

  const longest = Math.max(cropW, cropH);
  const scale = longest > maxEdge ? maxEdge / longest : 1;
  const targetWidth = Math.max(2, Math.round(cropW * scale));
  const targetHeight = Math.max(2, Math.round(cropH * scale));

  return {
    sourceX: cropX,
    sourceY: cropY,
    sourceWidth: cropW,
    sourceHeight: cropH,
    targetWidth,
    targetHeight,
  };
}

function boxBlurHorizontal(
  src: Float32Array,
  dst: Float32Array,
  width: number,
  height: number,
  radius: number
): void {
  const windowSize = radius * 2 + 1;
  const invWindow = 1 / windowSize;
  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * width;
    let sum = src[rowOffset] * (radius + 1);
    for (let i = 1; i <= radius; i += 1) {
      sum += src[rowOffset + Math.min(i, width - 1)];
    }
    for (let x = 0; x < width; x += 1) {
      dst[rowOffset + x] = sum * invWindow;
      const addIdx = Math.min(x + radius + 1, width - 1);
      const subIdx = Math.max(x - radius, 0);
      sum += src[rowOffset + addIdx] - src[rowOffset + subIdx];
    }
  }
}

function boxBlurVertical(
  src: Float32Array,
  dst: Float32Array,
  width: number,
  height: number,
  radius: number
): void {
  const windowSize = radius * 2 + 1;
  const invWindow = 1 / windowSize;
  for (let x = 0; x < width; x += 1) {
    let sum = src[x] * (radius + 1);
    for (let i = 1; i <= radius; i += 1) {
      sum += src[Math.min(i, height - 1) * width + x];
    }
    for (let y = 0; y < height; y += 1) {
      dst[y * width + x] = sum * invWindow;
      const addRow = Math.min(y + radius + 1, height - 1);
      const subRow = Math.max(y - radius, 0);
      sum += src[addRow * width + x] - src[subRow * width + x];
    }
  }
}

function blurPlane(
  src: Float32Array,
  scratch: Float32Array,
  out: Float32Array,
  width: number,
  height: number,
  radius: number
): void {
  boxBlurHorizontal(src, scratch, width, height, radius);
  boxBlurVertical(scratch, out, width, height, radius);
}

interface BlurScratchPool {
  capacity: number;
  luma: Float32Array;
  scratch: Float32Array;
  sharpBlur: Float32Array;
  clarityBlur: Float32Array;
}

let blurPool: BlurScratchPool | null = null;

function getBlurPool(pixelCount: number): BlurScratchPool {
  if (blurPool && blurPool.capacity >= pixelCount) {
    return blurPool;
  }
  blurPool = {
    capacity: pixelCount,
    luma: new Float32Array(pixelCount),
    scratch: new Float32Array(pixelCount),
    sharpBlur: new Float32Array(pixelCount),
    clarityBlur: new Float32Array(pixelCount),
  };
  return blurPool;
}

export function applyPhotoPixelAdjustments(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  settings: Pick<
    PhotoAdvancedSettings,
    | "sharpness"
    | "clarity"
    | "temperature"
    | "saturation"
    | "contrast"
    | "brightness"
  >
): void {
  const sharpness = clamp(settings.sharpness, -100, 100);
  const clarity = clamp(settings.clarity, -100, 100);
  const temperature = clamp(
    settings.temperature,
    PHOTO_TEMP_MIN,
    PHOTO_TEMP_MAX
  );
  const tempDelta =
    (temperature - PHOTO_TEMP_NEUTRAL) / (PHOTO_TEMP_MAX - PHOTO_TEMP_NEUTRAL);
  const saturation = clamp(settings.saturation, -100, 100);
  const contrast = clamp(settings.contrast, -100, 100);
  const brightness = clamp(settings.brightness, -100, 100);

  const hasTone =
    saturation !== 0 || contrast !== 0 || brightness !== 0 || tempDelta !== 0;

  if (hasTone) {
    const contrastFactor = 1 + (contrast / 100) * 0.3;
    const brightOffset = (brightness / 100) * 51;
    const satFactor =
      saturation < 0 ? 1 + saturation / 100 : 1 + (saturation / 100) * 0.6;
    const tempShift = tempDelta * 26;

    for (let i = 0; i < data.length; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      if (brightness !== 0) {
        r += brightOffset;
        g += brightOffset;
        b += brightOffset;
      }

      if (contrast !== 0) {
        r = (r - 128) * contrastFactor + 128;
        g = (g - 128) * contrastFactor + 128;
        b = (b - 128) * contrastFactor + 128;
      }

      if (tempDelta !== 0) {
        r += tempShift;
        g += tempShift * 0.1;
        b -= tempShift;
      }

      if (saturation !== 0) {
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = luma + (r - luma) * satFactor;
        g = luma + (g - luma) * satFactor;
        b = luma + (b - luma) * satFactor;
      }

      data[i] = clampByte(r);
      data[i + 1] = clampByte(g);
      data[i + 2] = clampByte(b);
    }
  }

  if (sharpness === 0 && clarity === 0) {
    return;
  }

  const pixelCount = width * height;
  const pool = getBlurPool(pixelCount);
  const luma = pool.luma;
  for (let p = 0, i = 0; p < pixelCount; p += 1, i += 4) {
    luma[p] = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  }

  const scratch = pool.scratch;
  let sharpBlur: Float32Array | null = null;
  if (sharpness !== 0) {
    sharpBlur = pool.sharpBlur;
    blurPlane(luma, scratch, sharpBlur, width, height, sharpness < 0 ? 2 : 1);
  }
  let clarityBlur: Float32Array | null = null;
  if (clarity !== 0) {
    clarityBlur = pool.clarityBlur;
    blurPlane(luma, scratch, clarityBlur, width, height, 4);
  }

  const sharpAmount =
    sharpness > 0 ? (sharpness / 100) * 1.15 : (sharpness / 100) * 0.75;
  const clarityAmount = (clarity / 100) * 0.55;

  for (let p = 0, i = 0; p < pixelCount; p += 1, i += 4) {
    const y = luma[p];
    let delta = 0;

    if (sharpBlur) {
      const highFreq = y - sharpBlur[p];
      if (sharpness > 0) {
        const edgeDamp = 1 / (1 + Math.abs(highFreq) / 42);
        delta += highFreq * sharpAmount * edgeDamp;
      } else {
        delta += highFreq * sharpAmount;
      }
    }

    if (clarityBlur) {
      const yNorm = y / 255;
      const midtoneWeight = 4 * yNorm * (1 - yNorm);
      delta += (y - clarityBlur[p]) * clarityAmount * midtoneWeight;
    }

    if (delta !== 0) {
      data[i] = clampByte(data[i] + delta);
      data[i + 1] = clampByte(data[i + 1] + delta);
      data[i + 2] = clampByte(data[i + 2] + delta);
    }
  }
}

function getPhotoStem(fileName: string): string {
  return (
    fileName
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || BRAND.slug
  );
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: "image/jpeg" | "image/webp",
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("PHOTO_ENCODE_FAILED"));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

function createTransformedSource(
  source: ImageBitmap | HTMLImageElement,
  srcWidth: number,
  srcHeight: number,
  rotation: PhotoRotation,
  flipHorizontal: boolean
): HTMLCanvasElement {
  const swapped = rotation === 90 || rotation === 270;
  const canvas = document.createElement("canvas");
  canvas.width = swapped ? srcHeight : srcWidth;
  canvas.height = swapped ? srcWidth : srcHeight;
  const ctx = canvas.getContext("2d", { colorSpace: "srgb" });
  if (!ctx) {
    throw new Error("CANVAS_CONTEXT_UNAVAILABLE");
  }
  ctx.translate(canvas.width / 2, canvas.height / 2);
  if (rotation !== 0) {
    ctx.rotate((rotation * Math.PI) / 180);
  }
  if (flipHorizontal) {
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, -srcWidth / 2, -srcHeight / 2);
  return canvas;
}

interface DecodedPhotoSource {
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  cleanup: () => void;
}

async function decodePhotoSource(file: Blob): Promise<DecodedPhotoSource> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      if (bitmap.width > 0 && bitmap.height > 0) {
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => bitmap.close(),
        };
      }
      bitmap.close();
    } catch {
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("PHOTO_DECODE_FAILED"));
      el.src = url;
    });
    if (typeof img.decode === "function") {
      try {
        await img.decode();
      } catch {
      }
    }
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      throw new Error("INVALID_PHOTO_METADATA");
    }
    return {
      source: img,
      width,
      height,
      cleanup: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function drawProgressive(
  source: ImageBitmap | HTMLImageElement | HTMLCanvasElement,
  geometry: PhotoGeometry,
  fillOpaqueBackground: boolean
): HTMLCanvasElement {
  let currentCanvas = document.createElement("canvas");
  let currentW = geometry.sourceWidth;
  let currentH = geometry.sourceHeight;

  const firstStepW =
    currentW > geometry.targetWidth * 2
      ? Math.round(currentW / 2)
      : geometry.targetWidth;
  const firstStepH =
    currentH > geometry.targetHeight * 2
      ? Math.round(currentH / 2)
      : geometry.targetHeight;

  currentCanvas.width = firstStepW;
  currentCanvas.height = firstStepH;
  const firstCtx = currentCanvas.getContext("2d", { colorSpace: "srgb" });
  if (!firstCtx) {
    throw new Error("CANVAS_CONTEXT_UNAVAILABLE");
  }
  firstCtx.imageSmoothingEnabled = true;
  firstCtx.imageSmoothingQuality = "high";
  if (fillOpaqueBackground) {
    firstCtx.fillStyle = "#ffffff";
    firstCtx.fillRect(0, 0, firstStepW, firstStepH);
  }
  firstCtx.drawImage(
    source,
    geometry.sourceX,
    geometry.sourceY,
    geometry.sourceWidth,
    geometry.sourceHeight,
    0,
    0,
    firstStepW,
    firstStepH
  );

  currentW = firstStepW;
  currentH = firstStepH;

  while (currentW > geometry.targetWidth || currentH > geometry.targetHeight) {
    const nextW = Math.max(geometry.targetWidth, Math.round(currentW / 2));
    const nextH = Math.max(geometry.targetHeight, Math.round(currentH / 2));
    const nextCanvas = document.createElement("canvas");
    nextCanvas.width = nextW;
    nextCanvas.height = nextH;
    const nextCtx = nextCanvas.getContext("2d", { colorSpace: "srgb" });
    if (!nextCtx) {
      throw new Error("CANVAS_CONTEXT_UNAVAILABLE");
    }
    nextCtx.imageSmoothingEnabled = true;
    nextCtx.imageSmoothingQuality = "high";
    nextCtx.drawImage(currentCanvas, 0, 0, nextW, nextH);
    currentCanvas = nextCanvas;
    currentW = nextW;
    currentH = nextH;
  }

  return currentCanvas;
}

export async function readPhotoMetadata(file: File): Promise<PhotoMetadata> {
  const decoded = await decodePhotoSource(file);
  try {
    return {
      name: file.name || `${BRAND.slug}-photo.jpg`,
      width: decoded.width,
      height: decoded.height,
      sizeBytes: file.size,
      mimeType: file.type || "image/jpeg",
    };
  } finally {
    decoded.cleanup();
  }
}

interface PreparedPhotoBase {
  file: File;
  key: string;
  width: number;
  height: number;
  basePixels: Uint8ClampedArray;
  transformedBeforeBlob: Blob | null;
}

let preparedBaseCache: PreparedPhotoBase | null = null;
let sharedWorkCanvas: HTMLCanvasElement | null = null;

export function clearPhotoCache(): void {
  preparedBaseCache = null;
  blurPool = null;
  if (sharedWorkCanvas) {
    sharedWorkCanvas.width = 0;
    sharedWorkCanvas.height = 0;
    sharedWorkCanvas = null;
  }
}

function getReusableCanvas(width: number, height: number): HTMLCanvasElement {
  if (!sharedWorkCanvas) {
    sharedWorkCanvas = document.createElement("canvas");
  }
  if (sharedWorkCanvas.width !== width || sharedWorkCanvas.height !== height) {
    sharedWorkCanvas.width = width;
    sharedWorkCanvas.height = height;
  }
  return sharedWorkCanvas;
}

async function getOrPreparePhotoBase(
  file: File,
  orientation: OrientationMode,
  settings: PhotoAdvancedSettings
): Promise<PreparedPhotoBase> {
  const key = `${settings.rotation}|${settings.flipHorizontal ? 1 : 0}|${orientation}|${settings.cropOffset}|${settings.maxEdge}|${settings.format === "jpeg" ? 1 : 0}`;
  if (
    preparedBaseCache &&
    preparedBaseCache.file === file &&
    preparedBaseCache.key === key
  ) {
    return preparedBaseCache;
  }

  const decoded = await decodePhotoSource(file);
  try {
    const hasTransform = settings.rotation !== 0 || settings.flipHorizontal;
    const drawableSource: ImageBitmap | HTMLImageElement | HTMLCanvasElement =
      hasTransform
        ? createTransformedSource(
            decoded.source,
            decoded.width,
            decoded.height,
            settings.rotation,
            settings.flipHorizontal
          )
        : decoded.source;

    const geometry = computePhotoDimensions(
      decoded.width,
      decoded.height,
      orientation,
      settings.maxEdge,
      settings.rotation,
      settings.cropOffset
    );
    const baseCanvas = drawProgressive(
      drawableSource,
      geometry,
      settings.format === "jpeg"
    );
    const baseCtx = baseCanvas.getContext("2d", { colorSpace: "srgb" });
    if (!baseCtx) {
      throw new Error("CANVAS_CONTEXT_UNAVAILABLE");
    }

    const baseData = baseCtx.getImageData(
      0,
      0,
      geometry.targetWidth,
      geometry.targetHeight
    );

    let transformedBeforeBlob: Blob | null = null;
    if (hasTransform || (orientation !== "auto" && settings.cropOffset !== 0)) {
      transformedBeforeBlob = await canvasToBlob(baseCanvas, "image/jpeg", 0.94);
    }

    const prepared: PreparedPhotoBase = {
      file,
      key,
      width: geometry.targetWidth,
      height: geometry.targetHeight,
      basePixels: new Uint8ClampedArray(baseData.data),
      transformedBeforeBlob,
    };
    preparedBaseCache = prepared;
    return prepared;
  } finally {
    decoded.cleanup();
  }
}

export async function optimizePhotoForWhatsApp(options: {
  file: File;
  presetId: PresetId;
  orientation: OrientationMode;
  advanced?: PhotoAdvancedSettings;
}): Promise<EncodedPhoto> {
  const settings = options.advanced ?? getPhotoPresetDefaults(options.presetId);
  const prepared = await getOrPreparePhotoBase(
    options.file,
    options.orientation,
    settings
  );

  const canvas = getReusableCanvas(prepared.width, prepared.height);
  const ctx = canvas.getContext("2d", { colorSpace: "srgb" });
  if (!ctx) {
    throw new Error("CANVAS_CONTEXT_UNAVAILABLE");
  }

  const workingPixels = new Uint8ClampedArray(prepared.basePixels);
  const needsPixelPass =
    settings.sharpness !== 0 ||
    settings.clarity !== 0 ||
    settings.temperature !== PHOTO_TEMP_NEUTRAL ||
    settings.saturation !== 0 ||
    settings.contrast !== 0 ||
    settings.brightness !== 0;

  if (needsPixelPass) {
    applyPhotoPixelAdjustments(
      workingPixels,
      prepared.width,
      prepared.height,
      settings
    );
  }

  const imageData = new ImageData(
    workingPixels,
    prepared.width,
    prepared.height
  );
  ctx.putImageData(imageData, 0, 0);

  const transformedBeforeUrl = prepared.transformedBeforeBlob
    ? URL.createObjectURL(prepared.transformedBeforeBlob)
    : undefined;

  const mimeType: "image/jpeg" | "image/webp" =
    settings.format === "webp" ? "image/webp" : "image/jpeg";
  const targetBytes = settings.targetSizeKb * 1024;
  let quality = clamp(settings.quality, 60, 98) / 100;
  let blob = await canvasToBlob(canvas, mimeType, quality);

  if (blob.size > targetBytes) {
    let low = 0.6;
    let high = quality;
    let bestFitBlob: Blob | null = null;
    let bestFitQuality = quality;
    let smallestBlob = blob;
    let smallestQuality = quality;

    for (let step = 0; step < 4; step += 1) {
      const mid = Number(((low + high) / 2).toFixed(3));
      const candidate = await canvasToBlob(canvas, mimeType, mid);
      if (candidate.size < smallestBlob.size) {
        smallestBlob = candidate;
        smallestQuality = mid;
      }
      if (candidate.size <= targetBytes) {
        bestFitBlob = candidate;
        bestFitQuality = mid;
        low = mid;
      } else {
        high = mid;
      }
    }

    if (bestFitBlob) {
      blob = bestFitBlob;
      quality = bestFitQuality;
    } else {
      blob = smallestBlob;
      quality = smallestQuality;
    }
  }

  const ext = settings.format === "webp" ? "webp" : "jpg";
  const stem = getPhotoStem(options.file.name);
  const fileName = `${stem}-${options.presetId}.${ext}`;

  return {
    fileName,
    mimeType,
    blob,
    objectUrl: URL.createObjectURL(blob),
    transformedBeforeUrl,
    width: prepared.width,
    height: prepared.height,
    sizeBytes: blob.size,
    qualityUsed: Math.round(quality * 100),
  };
}
