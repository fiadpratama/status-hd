"use client";

import { ChevronDown, RotateCcw } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import {
  isPhotoAdvancedCustomized,
  PHOTO_FORMATS,
  PHOTO_MAX_EDGES,
  PHOTO_TARGET_SIZES_KB,
  PHOTO_TEMP_MAX,
  PHOTO_TEMP_MIN,
  PHOTO_TEMP_NEUTRAL,
  PHOTO_TEMP_STEP,
  type PhotoAdvancedSettings,
} from "@/lib/media/photo";
import {
  ORIENTATION_MODES,
  PRESET_SPECS,
  type OrientationMode,
  type PresetId,
} from "@/lib/media/presets";
import { BipolarSliderRow, LinearSliderRow } from "@/components/ui/SliderRows";

interface PhotoInspectorProps {
  t: Dictionary;
  presetId: PresetId;
  orientation: OrientationMode;
  photoAdvanced: PhotoAdvancedSettings;
  disabled: boolean;
  onPresetChange: (presetId: PresetId) => void;
  onOrientationChange: (orientation: OrientationMode) => void;
  onPhotoAdvancedChange: (next: PhotoAdvancedSettings) => void;
  onAdvancedReset: () => void;
}

export function PhotoInspector({
  t,
  presetId,
  orientation,
  photoAdvanced,
  disabled,
  onPresetChange,
  onOrientationChange,
  onPhotoAdvancedChange,
  onAdvancedReset,
}: PhotoInspectorProps) {
  const activeCopy = t.photoPresets[presetId];
  const presetIndex = Math.max(
    0,
    PRESET_SPECS.findIndex((item) => item.id === presetId)
  );
  const orientationIndex = Math.max(
    0,
    ORIENTATION_MODES.findIndex((item) => item === orientation)
  );
  const customized = isPhotoAdvancedCustomized(presetId, photoAdvanced);
  const showCropOffset = orientation !== "auto";

  return (
    <div className="divide-y divide-(--border-hairline)">
      <fieldset disabled={disabled} className="space-y-2.5 px-5 py-4">
        <div className="flex items-center justify-between">
          <legend className="text-[0.68rem] font-semibold tracking-wider text-(--ink-muted) uppercase">
            {t.presetHeading}
          </legend>
          {customized ? (
            <button
              type="button"
              disabled={disabled}
              onClick={onAdvancedReset}
              className="group inline-flex items-center gap-1 text-[0.7rem] font-medium text-(--accent) hover:opacity-80 disabled:opacity-50"
            >
              <RotateCcw
                className="icon-nudge-ccw h-3 w-3"
                aria-hidden="true"
              />
              <span>{t.advancedReset}</span>
            </button>
          ) : null}
        </div>

        <div className="segment-track grid-cols-3 rounded-lg bg-(--surface-recessed) p-0.5">
          <span
            aria-hidden="true"
            className="segment-indicator"
            style={{
              width: "calc((100% - 4px) / 3)",
              transform: `translateX(${presetIndex * 100}%)`,
            }}
          />
          {PRESET_SPECS.map((spec) => {
            const copy = t.photoPresets[spec.id];
            const selected = presetId === spec.id;
            return (
              <label
                key={spec.id}
                className={`segment-option flex items-center justify-center rounded-md px-2 py-1.5 text-xs font-semibold text-(--ink-secondary) hover:text-(--ink-primary) ${
                  disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                }`}
              >
                <input
                  type="radio"
                  name="quality-preset"
                  value={spec.id}
                  checked={selected}
                  onChange={() => onPresetChange(spec.id)}
                  className="sr-only"
                />
                <span className="font-mono-tech">{copy.label}</span>
              </label>
            );
          })}
        </div>

        <p
          key={`photo-${presetId}`}
          className="reveal-soft text-xs/relaxed text-(--ink-secondary)"
        >
          {activeCopy.description}
        </p>
      </fieldset>

      <div className="space-y-3.5 px-5 py-4">
        <fieldset disabled={disabled} className="space-y-1.5">
          <legend className="text-[0.68rem] font-semibold tracking-wider text-(--ink-muted) uppercase">
            {t.orientationHeading}
          </legend>

          <div className="segment-track grid-cols-3 rounded-lg bg-(--surface-recessed) p-0.5">
            <span
              aria-hidden="true"
              className="segment-indicator"
              style={{
                width: "calc((100% - 4px) / 3)",
                transform: `translateX(${orientationIndex * 100}%)`,
              }}
            />
            {ORIENTATION_MODES.map((mode) => (
              <label
                key={mode}
                className={`segment-option flex items-center justify-center rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap text-(--ink-secondary) hover:text-(--ink-primary) ${
                  disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                }`}
              >
                <input
                  type="radio"
                  name="orientation-mode"
                  value={mode}
                  checked={orientation === mode}
                  onChange={() => onOrientationChange(mode)}
                  className="sr-only"
                />
                <span>{t.orientations[mode]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {showCropOffset ? (
          <div className="reveal-soft">
            <BipolarSliderRow
              id="photo-crop-offset"
              label={t.cropPositionLabel}
              value={photoAdvanced.cropOffset}
              disabled={disabled}
              resetLabel={t.sliderClickReset}
              onChange={(cropOffset) =>
                onPhotoAdvancedChange({ ...photoAdvanced, cropOffset })
              }
            />
          </div>
        ) : null}

        <fieldset disabled={disabled} className="space-y-1.5">
          <legend className="text-[0.68rem] font-semibold tracking-wider text-(--ink-muted) uppercase">
            {t.photoFormatHeading}
          </legend>
          <div className="segment-track grid-cols-2 rounded-lg bg-(--surface-recessed) p-0.5">
            <span
              aria-hidden="true"
              className="segment-indicator"
              style={{
                width: "calc((100% - 4px) / 2)",
                transform: `translateX(${
                  Math.max(0, PHOTO_FORMATS.indexOf(photoAdvanced.format)) * 100
                }%)`,
              }}
            />
            {PHOTO_FORMATS.map((fmt) => (
              <label
                key={fmt}
                className={`segment-option flex items-center justify-center rounded-md px-2 py-1.5 text-xs font-medium text-(--ink-secondary) hover:text-(--ink-primary) ${
                  disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                }`}
              >
                <input
                  type="radio"
                  name="photo-format"
                  value={fmt}
                  checked={photoAdvanced.format === fmt}
                  onChange={() =>
                    onPhotoAdvancedChange({ ...photoAdvanced, format: fmt })
                  }
                  className="sr-only"
                />
                <span className="font-mono-tech">
                  {t.photoFormatLabels[fmt]}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="space-y-3 px-5 py-4">
        <p className="text-[0.68rem] font-semibold tracking-wider text-(--ink-muted) uppercase">
          {t.advancedGroupImage}
        </p>

        <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 md:grid-cols-2 lg:grid-cols-1">
          <BipolarSliderRow
            id="photo-sharpness"
            label={t.advancedSharpness}
            value={photoAdvanced.sharpness}
            disabled={disabled}
            resetLabel={t.sliderClickReset}
            onChange={(sharpness) =>
              onPhotoAdvancedChange({ ...photoAdvanced, sharpness })
            }
          />
          <BipolarSliderRow
            id="photo-clarity"
            label={t.advancedClarity}
            value={photoAdvanced.clarity}
            disabled={disabled}
            resetLabel={t.sliderClickReset}
            onChange={(clarity) =>
              onPhotoAdvancedChange({ ...photoAdvanced, clarity })
            }
          />
          <BipolarSliderRow
            id="photo-temperature"
            label={t.advancedTemperature}
            value={photoAdvanced.temperature}
            min={PHOTO_TEMP_MIN}
            max={PHOTO_TEMP_MAX}
            step={PHOTO_TEMP_STEP}
            neutral={PHOTO_TEMP_NEUTRAL}
            trackTone="temperature"
            formatValue={(val) => `${val}K`}
            disabled={disabled}
            resetLabel={t.sliderClickReset}
            onChange={(temperature) =>
              onPhotoAdvancedChange({ ...photoAdvanced, temperature })
            }
          />
          <BipolarSliderRow
            id="photo-saturation"
            label={t.advancedSaturation}
            value={photoAdvanced.saturation}
            disabled={disabled}
            resetLabel={t.sliderClickReset}
            onChange={(saturation) =>
              onPhotoAdvancedChange({ ...photoAdvanced, saturation })
            }
          />
          <BipolarSliderRow
            id="photo-contrast"
            label={t.advancedContrast}
            value={photoAdvanced.contrast}
            disabled={disabled}
            resetLabel={t.sliderClickReset}
            onChange={(contrast) =>
              onPhotoAdvancedChange({ ...photoAdvanced, contrast })
            }
          />
          <BipolarSliderRow
            id="photo-brightness"
            label={t.advancedBrightness}
            value={photoAdvanced.brightness}
            disabled={disabled}
            resetLabel={t.sliderClickReset}
            onChange={(brightness) =>
              onPhotoAdvancedChange({ ...photoAdvanced, brightness })
            }
          />
        </div>
      </div>

      <details className="studio-disclosure group">
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-xs font-medium text-(--ink-primary)">
          <span className="flex items-center gap-2">
            <span>{t.advancedGroupOutput}</span>
            {customized ? (
              <span className="font-mono-tech rounded-full bg-(--accent-wash) px-2 py-0.5 text-[0.64rem] font-semibold text-(--accent)">
                {t.advancedCustomBadge}
              </span>
            ) : null}
          </span>
          <ChevronDown
            className="h-4 w-4 text-(--ink-secondary) transition-transform group-open:rotate-180"
            aria-hidden="true"
          />
        </summary>

        <div className="space-y-3.5 px-5 pb-4">
          <div className="border-t border-(--border-hairline) pt-3.5">
            <LinearSliderRow
              id="photo-quality"
              label={t.photoQualityLabel}
              value={photoAdvanced.quality}
              min={60}
              max={98}
              suffix="%"
              disabled={disabled}
              onChange={(quality) =>
                onPhotoAdvancedChange({ ...photoAdvanced, quality })
              }
            />
          </div>

          <fieldset disabled={disabled} className="space-y-1.5">
            <legend className="text-xs text-(--ink-secondary)">
              {t.photoMaxEdgeLabel}
            </legend>
            <div className="segment-track grid-cols-3 rounded-lg bg-(--surface-recessed) p-0.5">
              <span
                aria-hidden="true"
                className="segment-indicator"
                style={{
                  width: "calc((100% - 4px) / 3)",
                  transform: `translateX(${
                    Math.max(0, PHOTO_MAX_EDGES.indexOf(photoAdvanced.maxEdge)) *
                    100
                  }%)`,
                }}
              />
              {PHOTO_MAX_EDGES.map((edge) => (
                <label
                  key={edge}
                  className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1 text-[0.72rem] font-medium text-(--ink-secondary)"
                >
                  <input
                    type="radio"
                    name="photo-max-edge"
                    value={edge}
                    checked={photoAdvanced.maxEdge === edge}
                    onChange={() =>
                      onPhotoAdvancedChange({ ...photoAdvanced, maxEdge: edge })
                    }
                    className="sr-only"
                  />
                  <span className="font-mono-tech">{edge}px</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset disabled={disabled} className="space-y-1.5">
            <legend className="text-xs text-(--ink-secondary)">
              {t.photoTargetSizeLabel}
            </legend>
            <div className="segment-track grid-cols-3 rounded-lg bg-(--surface-recessed) p-0.5">
              <span
                aria-hidden="true"
                className="segment-indicator"
                style={{
                  width: "calc((100% - 4px) / 3)",
                  transform: `translateX(${
                    Math.max(
                      0,
                      PHOTO_TARGET_SIZES_KB.indexOf(photoAdvanced.targetSizeKb)
                    ) * 100
                  }%)`,
                }}
              />
              {PHOTO_TARGET_SIZES_KB.map((kb) => (
                <label
                  key={kb}
                  className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1 text-[0.72rem] font-medium text-(--ink-secondary)"
                >
                  <input
                    type="radio"
                    name="photo-target-kb"
                    value={kb}
                    checked={photoAdvanced.targetSizeKb === kb}
                    onChange={() =>
                      onPhotoAdvancedChange({
                        ...photoAdvanced,
                        targetSizeKb: kb,
                      })
                    }
                    className="sr-only"
                  />
                  <span className="font-mono-tech">
                    {kb >= 1000 ? `${kb / 1000} MB` : `${kb} KB`}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </details>
    </div>
  );
}
