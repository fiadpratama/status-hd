import { describe, expect, it } from "vitest";
import {
  applyPhotoPixelAdjustments,
  computePhotoDimensions,
  getPhotoPresetDefaults,
  isPhotoAdvancedCustomized,
  PHOTO_MAX_WHATSAPP_BYTES,
  PHOTO_TEMP_MAX,
  PHOTO_TEMP_MIN,
  PHOTO_TEMP_NEUTRAL,
} from "../media/photo";

describe("photo geometry, Kelvin temperature, transforms, and pixel pipeline", () => {
  it("computes bounding dimensions without upscaling and handles 90-degree rotation and portrait/landscape crops", () => {
    expect(computePhotoDimensions(4000, 3000, "auto", 1920)).toEqual({
      sourceX: 0,
      sourceY: 0,
      sourceWidth: 4000,
      sourceHeight: 3000,
      targetWidth: 1920,
      targetHeight: 1440,
    });

    expect(computePhotoDimensions(4000, 3000, "auto", 1920, 90)).toEqual({
      sourceX: 0,
      sourceY: 0,
      sourceWidth: 3000,
      sourceHeight: 4000,
      targetWidth: 1440,
      targetHeight: 1920,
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

    const portraitLeft = computePhotoDimensions(4000, 3000, "portrait", 1920, 0, -100);
    const portraitRight = computePhotoDimensions(4000, 3000, "portrait", 1920, 0, 100);
    expect(portraitLeft.sourceX).toBe(0);
    expect(portraitRight.sourceX).toBe(4000 - 1688);

    const landscape = computePhotoDimensions(3000, 4000, "landscape", 1920);
    expect(landscape.sourceWidth).toBe(3000);
    expect(landscape.sourceHeight).toBe(1688);
    expect(landscape.targetWidth).toBe(1920);
    expect(landscape.targetHeight).toBe(1080);
  });

  it("exposes symmetric Kelvin temperature defaults and detects overrides", () => {
    expect(PHOTO_MAX_WHATSAPP_BYTES).toBe(5 * 1024 * 1024);
    expect((PHOTO_TEMP_MIN + PHOTO_TEMP_MAX) / 2).toBe(PHOTO_TEMP_NEUTRAL);

    const hd = getPhotoPresetDefaults("hd");
    expect(hd.maxEdge).toBe(1280);
    expect(hd.sharpness).toBe(0);
    expect(hd.clarity).toBe(0);
    expect(hd.temperature).toBe(6500);
    expect(hd.saturation).toBe(0);

    const fhd = getPhotoPresetDefaults("fhd");
    expect(fhd.maxEdge).toBe(1920);
    expect(fhd.sharpness).toBe(25);
    expect(fhd.clarity).toBe(12);
    expect(isPhotoAdvancedCustomized("fhd", fhd)).toBe(false);
    expect(
      isPhotoAdvancedCustomized("fhd", { ...fhd, temperature: 7200 })
    ).toBe(true);
    expect(isPhotoAdvancedCustomized("fhd", { ...fhd, rotation: 90 })).toBe(
      true
    );
    expect(
      isPhotoAdvancedCustomized("fhd", { ...fhd, flipHorizontal: true })
    ).toBe(true);
    expect(isPhotoAdvancedCustomized("fhd", { ...fhd, format: "webp" })).toBe(
      true
    );

    const fhdPlus = getPhotoPresetDefaults("fhd-plus");
    expect(fhdPlus.maxEdge).toBe(2048);
    expect(fhdPlus.targetSizeKb).toBe(3000);
  });

  it("leaves pixels untouched at neutral (0 / 6500K) and shifts monochrome, Kelvin warm/cool, and sharpness cleanly", () => {
    const neutral = new Uint8ClampedArray([
      200, 100, 50, 255, 40, 120, 220, 255, 80, 80, 80, 255, 160, 140, 120, 255,
    ]);
    const copy = new Uint8ClampedArray(neutral);
    applyPhotoPixelAdjustments(copy, 2, 2, {
      sharpness: 0,
      clarity: 0,
      temperature: PHOTO_TEMP_NEUTRAL,
      saturation: 0,
      contrast: 0,
      brightness: 0,
    });
    expect(Array.from(copy)).toEqual(Array.from(neutral));

    const mono = new Uint8ClampedArray([200, 60, 20, 255]);
    applyPhotoPixelAdjustments(mono, 1, 1, {
      sharpness: 0,
      clarity: 0,
      temperature: PHOTO_TEMP_NEUTRAL,
      saturation: -100,
      contrast: 0,
      brightness: 0,
    });
    expect(mono[0]).toBe(mono[1]);
    expect(mono[1]).toBe(mono[2]);
    expect(mono[3]).toBe(255);

    const warm = new Uint8ClampedArray([120, 120, 120, 255]);
    applyPhotoPixelAdjustments(warm, 1, 1, {
      sharpness: 0,
      clarity: 0,
      temperature: 8000,
      saturation: 0,
      contrast: 0,
      brightness: 0,
    });
    expect(warm[0]).toBeGreaterThan(120);
    expect(warm[2]).toBeLessThan(120);

    const cool = new Uint8ClampedArray([120, 120, 120, 255]);
    applyPhotoPixelAdjustments(cool, 1, 1, {
      sharpness: 0,
      clarity: 0,
      temperature: 4500,
      saturation: 0,
      contrast: 0,
      brightness: 0,
    });
    expect(cool[0]).toBeLessThan(120);
    expect(cool[2]).toBeGreaterThan(120);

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
      temperature: PHOTO_TEMP_NEUTRAL,
      saturation: 0,
      contrast: 0,
      brightness: 0,
    });
    const leftEdgeIdx = (2 * width + 1) * 4;
    const rightEdgeIdx = (2 * width + 2) * 4;
    expect(sharpened[leftEdgeIdx]).toBeLessThan(60);
    expect(sharpened[rightEdgeIdx]).toBeGreaterThan(180);

    const softened = new Uint8ClampedArray(edge);
    applyPhotoPixelAdjustments(softened, width, height, {
      sharpness: -60,
      clarity: 0,
      temperature: PHOTO_TEMP_NEUTRAL,
      saturation: 0,
      contrast: 0,
      brightness: 0,
    });
    expect(softened[leftEdgeIdx]).toBeGreaterThan(60);
    expect(softened[rightEdgeIdx]).toBeLessThan(180);
  });
});
