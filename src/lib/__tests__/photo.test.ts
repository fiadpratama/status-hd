import { describe, expect, it } from "vitest";
import {
  applyPhotoPixelAdjustments,
  computePhotoDimensions,
  getPhotoPresetDefaults,
  isPhotoAdvancedCustomized,
  PHOTO_MAX_WHATSAPP_BYTES,
} from "../photo";

describe("photo geometry, presets, and unified -100..+100 pixel pipeline", () => {
  it("computes bounding dimensions without upscaling and crops portrait/landscape accurately", () => {
    expect(computePhotoDimensions(4000, 3000, "auto", 1920)).toEqual({
      sourceX: 0,
      sourceY: 0,
      sourceWidth: 4000,
      sourceHeight: 3000,
      targetWidth: 1920,
      targetHeight: 1440,
    });

    expect(computePhotoDimensions(1200, 800, "auto", 1920)).toEqual({
      sourceX: 0,
      sourceY: 0,
      sourceWidth: 1200,
      sourceHeight: 800,
      targetWidth: 1200,
      targetHeight: 800,
    });

    const portrait = computePhotoDimensions(4000, 3000, "portrait", 1920);
    expect(portrait.sourceWidth).toBe(1688);
    expect(portrait.sourceHeight).toBe(3000);
    expect(portrait.targetWidth).toBe(1080);
    expect(portrait.targetHeight).toBe(1920);

    const landscape = computePhotoDimensions(3000, 4000, "landscape", 1920);
    expect(landscape.sourceWidth).toBe(3000);
    expect(landscape.sourceHeight).toBe(1688);
    expect(landscape.targetWidth).toBe(1920);
    expect(landscape.targetHeight).toBe(1080);
  });

  it("exposes calibrated photo preset defaults and detects overrides", () => {
    expect(PHOTO_MAX_WHATSAPP_BYTES).toBe(5 * 1024 * 1024);

    const hd = getPhotoPresetDefaults("hd");
    expect(hd.maxEdge).toBe(1280);
    expect(hd.sharpness).toBe(0);
    expect(hd.clarity).toBe(0);
    expect(hd.saturation).toBe(0);

    const fhd = getPhotoPresetDefaults("fhd");
    expect(fhd.maxEdge).toBe(1920);
    expect(fhd.sharpness).toBe(25);
    expect(fhd.clarity).toBe(12);
    expect(isPhotoAdvancedCustomized("fhd", fhd)).toBe(false);
    expect(isPhotoAdvancedCustomized("fhd", { ...fhd, warmth: 15 })).toBe(true);
    expect(isPhotoAdvancedCustomized("fhd", { ...fhd, format: "webp" })).toBe(
      true
    );

    const fhdPlus = getPhotoPresetDefaults("fhd-plus");
    expect(fhdPlus.maxEdge).toBe(2048);
    expect(fhdPlus.targetSizeKb).toBe(3000);
  });

  it("leaves pixels untouched at neutral 0 and handles tone, monochrome, warmth, and sharpness +/- cleanly", () => {
    const neutral = new Uint8ClampedArray([
      200, 100, 50, 255, 40, 120, 220, 255, 80, 80, 80, 255, 160, 140, 120, 255,
    ]);
    const copy = new Uint8ClampedArray(neutral);
    applyPhotoPixelAdjustments(copy, 2, 2, {
      sharpness: 0,
      clarity: 0,
      saturation: 0,
      contrast: 0,
      brightness: 0,
      warmth: 0,
    });
    expect(Array.from(copy)).toEqual(Array.from(neutral));

    const mono = new Uint8ClampedArray([200, 60, 20, 255]);
    applyPhotoPixelAdjustments(mono, 1, 1, {
      sharpness: 0,
      clarity: 0,
      saturation: -100,
      contrast: 0,
      brightness: 0,
      warmth: 0,
    });
    expect(mono[0]).toBe(mono[1]);
    expect(mono[1]).toBe(mono[2]);
    expect(mono[3]).toBe(255);

    const warm = new Uint8ClampedArray([120, 120, 120, 255]);
    applyPhotoPixelAdjustments(warm, 1, 1, {
      sharpness: 0,
      clarity: 0,
      saturation: 0,
      contrast: 0,
      brightness: 0,
      warmth: 50,
    });
    expect(warm[0]).toBeGreaterThan(120);
    expect(warm[2]).toBeLessThan(120);

    const width = 5;
    const height = 5;
    const edge = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = (y * width + x) * 4;
        const val = x < 2 ? 60 : 180;
        edge[idx] = val;
        edge[idx + 1] = val;
        edge[idx + 2] = val;
        edge[idx + 3] = 255;
      }
    }

    const sharpened = new Uint8ClampedArray(edge);
    applyPhotoPixelAdjustments(sharpened, width, height, {
      sharpness: 60,
      clarity: 20,
      saturation: 0,
      contrast: 0,
      brightness: 0,
      warmth: 0,
    });
    const leftEdgeIdx = (2 * width + 1) * 4;
    const rightEdgeIdx = (2 * width + 2) * 4;
    expect(sharpened[leftEdgeIdx]).toBeLessThan(60);
    expect(sharpened[rightEdgeIdx]).toBeGreaterThan(180);

    const softened = new Uint8ClampedArray(edge);
    applyPhotoPixelAdjustments(softened, width, height, {
      sharpness: -60,
      clarity: 0,
      saturation: 0,
      contrast: 0,
      brightness: 0,
      warmth: 0,
    });
    expect(softened[leftEdgeIdx]).toBeGreaterThan(60);
    expect(softened[rightEdgeIdx]).toBeLessThan(180);
  });
});
