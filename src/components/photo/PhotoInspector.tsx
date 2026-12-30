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
import { SegmentedControl } from "@/components/ui/SegmentedControl";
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
              className="group inline-flex items-center gap-1 text-[0.7rem] font-medium text-(--accent) enabled:hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw
                className="icon-nudge-ccw h-3 w-3"
                aria-hidden="true"
              />
              <span>{t.advancedReset}</span>
            </button>
          ) : null}
        </div>

        <SegmentedControl
          name="photo-quality-preset"
          options={PRESET_SPECS.map((spec) => ({
            value: spec.id,
            label: t.photoPresets[spec.id].label,
            mono: true,
          }))}
          value={presetId}
          disabled={disabled}
          optionClassName="font-semibold"
          onChange={onPresetChange}
        />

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

          <SegmentedControl
            name="photo-orientation-mode"
            options={ORIENTATION_MODES.map((mode) => ({
              value: mode,
              label: t.orientations[mode],
            }))}
            value={orientation}
            disabled={disabled}
            optionClassName="font-medium"
            onChange={onOrientationChange}
          />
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
          <SegmentedControl
            name="photo-format"
            options={PHOTO_FORMATS.map((fmt) => ({
              value: fmt,
              label: t.photoFormatLabels[fmt],
              mono: true,
            }))}
            value={photoAdvanced.format}
            disabled={disabled}
            optionClassName="font-medium"
            onChange={(format) =>
              onPhotoAdvancedChange({ ...photoAdvanced, format })
            }
          />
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
            <SegmentedControl
              name="photo-max-edge"
              options={PHOTO_MAX_EDGES.map((edge) => ({
                value: edge,
                label: `${edge}px`,
                mono: true,
              }))}
              value={photoAdvanced.maxEdge}
              disabled={disabled}
              size="sm"
              optionClassName="font-medium"
              onChange={(maxEdge) =>
                onPhotoAdvancedChange({ ...photoAdvanced, maxEdge })
              }
            />
          </fieldset>

          <fieldset disabled={disabled} className="space-y-1.5">
            <legend className="text-xs text-(--ink-secondary)">
              {t.photoTargetSizeLabel}
            </legend>
            <SegmentedControl
              name="photo-target-kb"
              options={PHOTO_TARGET_SIZES_KB.map((kb) => ({
                value: kb,
                label: kb >= 1000 ? `${kb / 1000} MB` : `${kb} KB`,
                mono: true,
              }))}
              value={photoAdvanced.targetSizeKb}
              disabled={disabled}
              size="sm"
              optionClassName="font-medium"
              onChange={(targetSizeKb) =>
                onPhotoAdvancedChange({ ...photoAdvanced, targetSizeKb })
              }
            />
          </fieldset>
        </div>
      </details>
    </div>
  );
}
