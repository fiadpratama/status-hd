"use client";

import { ChevronDown, Info, RotateCcw } from "lucide-react";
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
} from "@/lib/photo";
import {
  AUDIO_BITRATE_OPTIONS,
  DENOISE_LEVELS,
  ENCODER_SPEEDS,
  FRAME_RATE_MODES,
  isAdvancedCustomized,
  ORIENTATION_MODES,
  PRESET_SPECS,
  TARGET_SIZE_OPTIONS,
  type AdvancedSettings,
  type OrientationMode,
  type PresetId,
  type SplitDuration,
} from "@/lib/presets";
import { Tooltip } from "./Tooltip";

interface BaseInspectorProps {
  t: Dictionary;
  presetId: PresetId;
  orientation: OrientationMode;
  disabled: boolean;
  onPresetChange: (presetId: PresetId) => void;
  onOrientationChange: (orientation: OrientationMode) => void;
  onAdvancedReset: () => void;
}

interface VideoInspectorProps extends BaseInspectorProps {
  mediaKind: "video";
  splitDuration: SplitDuration;
  advanced: AdvancedSettings;
  show60sHint: boolean;
  onSplitChange: (split: SplitDuration) => void;
  onAdvancedChange: (next: AdvancedSettings) => void;
}

interface PhotoInspectorProps extends BaseInspectorProps {
  mediaKind: "photo";
  photoAdvanced: PhotoAdvancedSettings;
  onPhotoAdvancedChange: (next: PhotoAdvancedSettings) => void;
}

export type PresetSelectorProps = VideoInspectorProps | PhotoInspectorProps;

function formatSignedValue(value: number): string {
  return value > 0 ? `+${value}` : `${value}`;
}

interface BipolarSliderRowProps {
  id: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  neutral?: number;
  trackTone?: "neutral" | "temperature";
  formatValue?: (value: number) => string;
  disabled: boolean;
  resetLabel: string;
  onChange: (value: number) => void;
}

function BipolarSliderRow({
  id,
  label,
  value,
  min = -100,
  max = 100,
  step = 1,
  neutral = 0,
  trackTone = "neutral",
  formatValue = formatSignedValue,
  disabled,
  resetLabel,
  onChange,
}: BipolarSliderRowProps) {
  const span = Math.max(1, max - min);
  const pct = Math.max(0, Math.min(100, ((value - min) / span) * 100));
  const neutralPct = Math.max(
    0,
    Math.min(100, ((neutral - min) / span) * 100)
  );
  const isNeutral = value === neutral;
  const fillLeft = Math.min(pct, neutralPct);
  const fillWidth = Math.abs(pct - neutralPct);
  const display = formatValue(value);

  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="text-(--ink-secondary)">
          {label}
        </label>
        <Tooltip
          label={resetLabel}
          side="top"
          disabled={disabled || isNeutral}
        >
          <button
            type="button"
            disabled={disabled || isNeutral}
            onClick={() => onChange(neutral)}
            className={`font-mono-tech rounded-sm px-1.5 py-0.5 text-[0.72rem] font-medium transition-colors ${isNeutral
                ? "text-(--ink-muted)"
                : "cursor-pointer text-(--ink-primary) hover:bg-(--surface-recessed) hover:text-(--accent)"
              }`}
          >
            {display}
          </button>
        </Tooltip>
      </div>
      <div className="range-wrap">
        <span
          aria-hidden="true"
          className={`range-track-bg ${trackTone === "temperature" ? "range-track-temperature" : ""
            }`}
        />
        {!isNeutral ? (
          <span
            aria-hidden="true"
            className="range-active-fill"
            style={{
              left: `${fillLeft}%`,
              width: `${fillWidth}%`,
            }}
          />
        ) : null}
        <span aria-hidden="true" className="range-center-tick" />
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          value={value}
          aria-valuetext={display}
          data-neutral={isNeutral ? "true" : "false"}
          onDoubleClick={() => {
            if (!disabled) {
              onChange(neutral);
            }
          }}
          onChange={(event) => onChange(Number(event.target.value))}
          className="hd-range"
        />
      </div>
    </div>
  );
}

interface LinearSliderRowProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  disabled: boolean;
  onChange: (value: number) => void;
}

function LinearSliderRow({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  disabled,
  onChange,
}: LinearSliderRowProps) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  const display = `${value}${suffix}`;

  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="text-(--ink-secondary)">
          {label}
        </label>
        <span className="font-mono-tech px-1.5 py-0.5 text-[0.72rem] font-medium text-(--ink-primary)">
          {display}
        </span>
      </div>
      <div className="range-wrap">
        <span aria-hidden="true" className="range-track-bg" />
        <span
          aria-hidden="true"
          className="range-active-fill"
          style={{ left: "0%", width: `${pct}%` }}
        />
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          value={value}
          aria-valuetext={display}
          data-neutral="false"
          onChange={(event) => onChange(Number(event.target.value))}
          className="hd-range"
        />
      </div>
    </div>
  );
}

const SPLIT_OPTIONS: readonly SplitDuration[] = [30, 60, "full"] as const;

export function PresetSelector(props: PresetSelectorProps) {
  const {
    t,
    mediaKind,
    presetId,
    orientation,
    disabled,
    onPresetChange,
    onOrientationChange,
    onAdvancedReset,
  } = props;

  const activeCopy =
    mediaKind === "photo" ? t.photoPresets[presetId] : t.presets[presetId];
  const presetIndex = Math.max(
    0,
    PRESET_SPECS.findIndex((item) => item.id === presetId)
  );
  const orientationIndex = Math.max(
    0,
    ORIENTATION_MODES.findIndex((item) => item === orientation)
  );

  const customized =
    mediaKind === "photo"
      ? isPhotoAdvancedCustomized(presetId, props.photoAdvanced)
      : isAdvancedCustomized(presetId, props.advanced);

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
            const copy =
              mediaKind === "photo"
                ? t.photoPresets[spec.id]
                : t.presets[spec.id];
            const selected = presetId === spec.id;
            return (
              <label
                key={spec.id}
                className={`segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-xs font-semibold text-(--ink-secondary) hover:text-(--ink-primary) ${disabled ? "cursor-not-allowed opacity-60" : ""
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
          key={`${mediaKind}-${presetId}`}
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
                className={`segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap text-(--ink-secondary) hover:text-(--ink-primary) ${disabled ? "cursor-not-allowed opacity-60" : ""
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
              id={mediaKind === "photo" ? "photo-crop-offset" : "video-crop-offset"}
              label={t.cropPositionLabel}
              value={
                mediaKind === "photo"
                  ? props.photoAdvanced.cropOffset
                  : props.advanced.cropOffset
              }
              disabled={disabled}
              resetLabel={t.sliderClickReset}
              onChange={(cropOffset) => {
                if (mediaKind === "photo") {
                  props.onPhotoAdvancedChange({
                    ...props.photoAdvanced,
                    cropOffset,
                  });
                } else {
                  props.onAdvancedChange({
                    ...props.advanced,
                    cropOffset,
                  });
                }
              }}
            />
          </div>
        ) : null}

        {mediaKind === "photo" ? (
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
                  transform: `translateX(${Math.max(
                    0,
                    PHOTO_FORMATS.indexOf(props.photoAdvanced.format)
                  ) * 100
                    }%)`,
                }}
              />
              {PHOTO_FORMATS.map((fmt) => (
                <label
                  key={fmt}
                  className={`segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-xs font-medium text-(--ink-secondary) hover:text-(--ink-primary) ${disabled ? "cursor-not-allowed opacity-60" : ""
                    }`}
                >
                  <input
                    type="radio"
                    name="photo-format"
                    value={fmt}
                    checked={props.photoAdvanced.format === fmt}
                    onChange={() =>
                      props.onPhotoAdvancedChange({
                        ...props.photoAdvanced,
                        format: fmt,
                      })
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
        ) : (
          <fieldset disabled={disabled} className="space-y-1.5">
            <legend className="text-[0.68rem] font-semibold tracking-wider text-(--ink-muted) uppercase">
              {t.splitHeading}
            </legend>
            <div className="segment-track grid-cols-3 rounded-lg bg-(--surface-recessed) p-0.5">
              <span
                aria-hidden="true"
                className="segment-indicator"
                style={{
                  width: "calc((100% - 4px) / 3)",
                  transform: `translateX(${Math.max(0, SPLIT_OPTIONS.indexOf(props.splitDuration)) *
                    100
                    }%)`,
                }}
              />
              {SPLIT_OPTIONS.map((opt) => {
                const label =
                  opt === 30
                    ? t.split30
                    : opt === 60
                      ? t.split60
                      : t.splitFull;
                return (
                  <label
                    key={String(opt)}
                    className={`segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-xs font-medium text-(--ink-secondary) hover:text-(--ink-primary) ${disabled ? "cursor-not-allowed opacity-60" : ""
                      }`}
                  >
                    <input
                      type="radio"
                      name="split-duration"
                      value={String(opt)}
                      checked={props.splitDuration === opt}
                      onChange={() => props.onSplitChange(opt)}
                      className="sr-only"
                    />
                    <span>{label}</span>
                  </label>
                );
              })}
            </div>

            {props.show60sHint ? (
              <p className="reveal-soft flex items-start gap-1.5 pt-1 text-[0.72rem]/relaxed text-(--ink-secondary)">
                <Info
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-(--accent)"
                  aria-hidden="true"
                />
                <span>{t.warning60sBitrate}</span>
              </p>
            ) : null}
          </fieldset>
        )}
      </div>

      {mediaKind === "photo" ? (
        <>
          <div className="space-y-3 px-5 py-4">
            <p className="text-[0.68rem] font-semibold tracking-wider text-(--ink-muted) uppercase">
              {t.advancedGroupImage}
            </p>

            <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 md:grid-cols-2 lg:grid-cols-1">
              <BipolarSliderRow
                id="photo-sharpness"
                label={t.advancedSharpness}
                value={props.photoAdvanced.sharpness}
                disabled={disabled}
                resetLabel={t.sliderClickReset}
                onChange={(sharpness) =>
                  props.onPhotoAdvancedChange({
                    ...props.photoAdvanced,
                    sharpness,
                  })
                }
              />
              <BipolarSliderRow
                id="photo-clarity"
                label={t.advancedClarity}
                value={props.photoAdvanced.clarity}
                disabled={disabled}
                resetLabel={t.sliderClickReset}
                onChange={(clarity) =>
                  props.onPhotoAdvancedChange({
                    ...props.photoAdvanced,
                    clarity,
                  })
                }
              />
              <BipolarSliderRow
                id="photo-temperature"
                label={t.advancedTemperature}
                value={props.photoAdvanced.temperature}
                min={PHOTO_TEMP_MIN}
                max={PHOTO_TEMP_MAX}
                step={PHOTO_TEMP_STEP}
                neutral={PHOTO_TEMP_NEUTRAL}
                trackTone="temperature"
                formatValue={(val) => `${val}K`}
                disabled={disabled}
                resetLabel={t.sliderClickReset}
                onChange={(temperature) =>
                  props.onPhotoAdvancedChange({
                    ...props.photoAdvanced,
                    temperature,
                  })
                }
              />
              <BipolarSliderRow
                id="photo-saturation"
                label={t.advancedSaturation}
                value={props.photoAdvanced.saturation}
                disabled={disabled}
                resetLabel={t.sliderClickReset}
                onChange={(saturation) =>
                  props.onPhotoAdvancedChange({
                    ...props.photoAdvanced,
                    saturation,
                  })
                }
              />
              <BipolarSliderRow
                id="photo-contrast"
                label={t.advancedContrast}
                value={props.photoAdvanced.contrast}
                disabled={disabled}
                resetLabel={t.sliderClickReset}
                onChange={(contrast) =>
                  props.onPhotoAdvancedChange({
                    ...props.photoAdvanced,
                    contrast,
                  })
                }
              />
              <BipolarSliderRow
                id="photo-brightness"
                label={t.advancedBrightness}
                value={props.photoAdvanced.brightness}
                disabled={disabled}
                resetLabel={t.sliderClickReset}
                onChange={(brightness) =>
                  props.onPhotoAdvancedChange({
                    ...props.photoAdvanced,
                    brightness,
                  })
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
                  value={props.photoAdvanced.quality}
                  min={60}
                  max={98}
                  suffix="%"
                  disabled={disabled}
                  onChange={(quality) =>
                    props.onPhotoAdvancedChange({
                      ...props.photoAdvanced,
                      quality,
                    })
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
                      transform: `translateX(${Math.max(
                        0,
                        PHOTO_MAX_EDGES.indexOf(props.photoAdvanced.maxEdge)
                      ) * 100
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
                        checked={props.photoAdvanced.maxEdge === edge}
                        onChange={() =>
                          props.onPhotoAdvancedChange({
                            ...props.photoAdvanced,
                            maxEdge: edge,
                          })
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
                      transform: `translateX(${Math.max(
                        0,
                        PHOTO_TARGET_SIZES_KB.indexOf(
                          props.photoAdvanced.targetSizeKb
                        )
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
                        checked={props.photoAdvanced.targetSizeKb === kb}
                        onChange={() =>
                          props.onPhotoAdvancedChange({
                            ...props.photoAdvanced,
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
        </>
      ) : (
        <details className="studio-disclosure group">
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 text-xs font-medium text-(--ink-primary)">
            <span className="flex items-center gap-2">
              <span>{t.advancedHeading}</span>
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

          <div className="space-y-4 px-5 pb-4">
            <div className="space-y-3 border-t border-(--border-hairline) pt-3.5">
              <p className="text-[0.68rem] font-semibold tracking-wider text-(--ink-muted) uppercase">
                {t.advancedGroupImage}
              </p>

              <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 md:grid-cols-2 lg:grid-cols-1">
                <BipolarSliderRow
                  id="adv-sharpness"
                  label={t.advancedSharpness}
                  value={props.advanced.sharpness}
                  disabled={disabled}
                  resetLabel={t.sliderClickReset}
                  onChange={(sharpness) =>
                    props.onAdvancedChange({ ...props.advanced, sharpness })
                  }
                />
                <BipolarSliderRow
                  id="adv-saturation"
                  label={t.advancedSaturation}
                  value={props.advanced.saturation}
                  disabled={disabled}
                  resetLabel={t.sliderClickReset}
                  onChange={(saturation) =>
                    props.onAdvancedChange({ ...props.advanced, saturation })
                  }
                />
                <BipolarSliderRow
                  id="adv-contrast"
                  label={t.advancedContrast}
                  value={props.advanced.contrast}
                  disabled={disabled}
                  resetLabel={t.sliderClickReset}
                  onChange={(contrast) =>
                    props.onAdvancedChange({ ...props.advanced, contrast })
                  }
                />
                <BipolarSliderRow
                  id="adv-brightness"
                  label={t.advancedBrightness}
                  value={props.advanced.brightness}
                  disabled={disabled}
                  resetLabel={t.sliderClickReset}
                  onChange={(brightness) =>
                    props.onAdvancedChange({ ...props.advanced, brightness })
                  }
                />
              </div>

              <fieldset disabled={disabled} className="space-y-1.5 pt-1">
                <legend className="text-xs text-(--ink-secondary)">
                  {t.advancedDenoise}
                </legend>
                <div className="segment-track grid-cols-3 rounded-lg bg-(--surface-recessed) p-0.5">
                  <span
                    aria-hidden="true"
                    className="segment-indicator"
                    style={{
                      width: "calc((100% - 4px) / 3)",
                      transform: `translateX(${Math.max(
                        0,
                        DENOISE_LEVELS.indexOf(props.advanced.denoise)
                      ) * 100
                        }%)`,
                    }}
                  />
                  {DENOISE_LEVELS.map((level) => (
                    <label
                      key={level}
                      className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1 text-[0.72rem] font-medium text-(--ink-secondary)"
                    >
                      <input
                        type="radio"
                        name="adv-denoise"
                        value={level}
                        checked={props.advanced.denoise === level}
                        onChange={() =>
                          props.onAdvancedChange({
                            ...props.advanced,
                            denoise: level,
                          })
                        }
                        className="sr-only"
                      />
                      <span>{t.denoiseLabels[level]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            <div className="space-y-3 border-t border-(--border-hairline) pt-3.5">
              <p className="text-[0.68rem] font-semibold tracking-wider text-(--ink-muted) uppercase">
                {t.advancedGroupEncoder}
              </p>

              <fieldset disabled={disabled} className="space-y-1.5">
                <legend className="text-xs text-(--ink-secondary)">
                  {t.advancedFrameRate}
                </legend>
                <div className="segment-track grid-cols-3 rounded-lg bg-(--surface-recessed) p-0.5">
                  <span
                    aria-hidden="true"
                    className="segment-indicator"
                    style={{
                      width: "calc((100% - 4px) / 3)",
                      transform: `translateX(${Math.max(
                        0,
                        FRAME_RATE_MODES.indexOf(props.advanced.frameRate)
                      ) * 100
                        }%)`,
                    }}
                  />
                  {FRAME_RATE_MODES.map((fpsMode) => (
                    <label
                      key={fpsMode}
                      className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1 text-[0.72rem] font-medium text-(--ink-secondary)"
                    >
                      <input
                        type="radio"
                        name="adv-fps"
                        value={fpsMode}
                        checked={props.advanced.frameRate === fpsMode}
                        onChange={() =>
                          props.onAdvancedChange({
                            ...props.advanced,
                            frameRate: fpsMode,
                          })
                        }
                        className="sr-only"
                      />
                      <span>{t.frameRateLabels[fpsMode]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset disabled={disabled} className="space-y-1.5">
                <legend className="text-xs text-(--ink-secondary)">
                  {t.advancedEncoderSpeed}
                </legend>
                <div className="segment-track grid-cols-3 rounded-lg bg-(--surface-recessed) p-0.5">
                  <span
                    aria-hidden="true"
                    className="segment-indicator"
                    style={{
                      width: "calc((100% - 4px) / 3)",
                      transform: `translateX(${Math.max(
                        0,
                        ENCODER_SPEEDS.indexOf(props.advanced.encoderSpeed)
                      ) * 100
                        }%)`,
                    }}
                  />
                  {ENCODER_SPEEDS.map((speed) => (
                    <label
                      key={speed}
                      className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1 text-[0.72rem] font-medium text-(--ink-secondary)"
                    >
                      <input
                        type="radio"
                        name="adv-speed"
                        value={speed}
                        checked={props.advanced.encoderSpeed === speed}
                        onChange={() =>
                          props.onAdvancedChange({
                            ...props.advanced,
                            encoderSpeed: speed,
                          })
                        }
                        className="sr-only"
                      />
                      <span>{t.encoderSpeedLabels[speed]}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset disabled={disabled} className="space-y-1.5">
                <legend className="text-xs text-(--ink-secondary)">
                  {t.advancedPasses}
                </legend>
                <div className="segment-track grid-cols-2 rounded-lg bg-(--surface-recessed) p-0.5">
                  <span
                    aria-hidden="true"
                    className="segment-indicator"
                    style={{
                      width: "calc((100% - 4px) / 2)",
                      transform: `translateX(${(props.advanced.passes === 2 ? 1 : 0) * 100
                        }%)`,
                    }}
                  />
                  {([1, 2] as const).map((passes) => (
                    <label
                      key={passes}
                      className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1 text-[0.72rem] font-medium text-(--ink-secondary)"
                    >
                      <input
                        type="radio"
                        name="adv-passes"
                        value={passes}
                        checked={props.advanced.passes === passes}
                        onChange={() =>
                          props.onAdvancedChange({ ...props.advanced, passes })
                        }
                        className="sr-only"
                      />
                      <span>{passes === 1 ? t.pass1Label : t.pass2Label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset disabled={disabled} className="space-y-1.5">
                <legend className="text-xs text-(--ink-secondary)">
                  {t.advancedTargetSize}
                </legend>
                <div className="segment-track grid-cols-4 rounded-lg bg-(--surface-recessed) p-0.5">
                  <span
                    aria-hidden="true"
                    className="segment-indicator"
                    style={{
                      width: "calc((100% - 4px) / 4)",
                      transform: `translateX(${Math.max(
                        0,
                        TARGET_SIZE_OPTIONS.indexOf(
                          props.advanced.targetSizeMb
                        )
                      ) * 100
                        }%)`,
                    }}
                  />
                  {TARGET_SIZE_OPTIONS.map((sizeMb) => (
                    <label
                      key={sizeMb}
                      className="segment-option flex cursor-pointer items-center justify-center rounded-md px-1 py-1 text-[0.7rem] font-medium text-(--ink-secondary)"
                    >
                      <input
                        type="radio"
                        name="adv-target-size"
                        value={sizeMb}
                        checked={props.advanced.targetSizeMb === sizeMb}
                        onChange={() =>
                          props.onAdvancedChange({
                            ...props.advanced,
                            targetSizeMb: sizeMb,
                          })
                        }
                        className="sr-only"
                      />
                      <span className="font-mono-tech">{sizeMb}M</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset disabled={disabled} className="space-y-1.5">
                <legend className="text-xs text-(--ink-secondary)">
                  {t.advancedAudioBitrate}
                </legend>
                <div className="segment-track grid-cols-4 rounded-lg bg-(--surface-recessed) p-0.5">
                  <span
                    aria-hidden="true"
                    className="segment-indicator"
                    style={{
                      width: "calc((100% - 4px) / 4)",
                      transform: `translateX(${Math.max(
                        0,
                        AUDIO_BITRATE_OPTIONS.indexOf(
                          props.advanced.audioBitrateKbps
                        )
                      ) * 100
                        }%)`,
                    }}
                  />
                  {AUDIO_BITRATE_OPTIONS.map((kbps) => (
                    <label
                      key={kbps}
                      className="segment-option flex cursor-pointer items-center justify-center rounded-md px-1 py-1 text-[0.7rem] font-medium text-(--ink-secondary)"
                    >
                      <input
                        type="radio"
                        name="adv-audio"
                        value={kbps}
                        checked={props.advanced.audioBitrateKbps === kbps}
                        onChange={() =>
                          props.onAdvancedChange({
                            ...props.advanced,
                            audioBitrateKbps: kbps,
                          })
                        }
                        className="sr-only"
                      />
                      <span className={kbps === 0 ? "" : "font-mono-tech"}>
                        {kbps === 0 ? t.audioOffLabel : `${kbps}k`}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset disabled={disabled} className="space-y-1.5">
                <legend className="text-xs text-(--ink-secondary)">
                  {t.advancedMaxRes}
                </legend>
                <div className="segment-track grid-cols-2 rounded-lg bg-(--surface-recessed) p-0.5">
                  <span
                    aria-hidden="true"
                    className="segment-indicator"
                    style={{
                      width: "calc((100% - 4px) / 2)",
                      transform: `translateX(${(props.advanced.maxResolution === 1080 ? 1 : 0) * 100
                        }%)`,
                    }}
                  />
                  {([720, 1080] as const).map((res) => (
                    <label
                      key={res}
                      className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1 text-[0.72rem] font-medium text-(--ink-secondary)"
                    >
                      <input
                        type="radio"
                        name="adv-res"
                        value={res}
                        checked={props.advanced.maxResolution === res}
                        onChange={() =>
                          props.onAdvancedChange({
                            ...props.advanced,
                            maxResolution: res,
                          })
                        }
                        className="sr-only"
                      />
                      <span className="font-mono-tech">{res}p</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          </div>
        </details>
      )}
    </div>
  );
}
