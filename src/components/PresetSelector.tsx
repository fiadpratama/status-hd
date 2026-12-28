"use client";

import { ChevronDown, Info, RotateCcw } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import {
  isPhotoAdvancedCustomized,
  PHOTO_FORMATS,
  PHOTO_MAX_EDGES,
  PHOTO_TARGET_SIZES_KB,
  type PhotoAdvancedSettings,
} from "@/lib/photo";
import {
  AUDIO_BITRATE_OPTIONS,
  DENOISE_LEVELS,
  ENCODER_SPEEDS,
  formatDuration,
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
  videoDuration: number;
  trimStartSec: number;
  trimEndSec: number;
  advanced: AdvancedSettings;
  show60sHint: boolean;
  onSplitChange: (split: SplitDuration) => void;
  onTrimChange: (startSec: number, endSec: number) => void;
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

interface CenterSliderRowProps {
  id: string;
  label: string;
  value: number;
  disabled: boolean;
  resetTitle: string;
  onChange: (value: number) => void;
}

function CenterSliderRow({
  id,
  label,
  value,
  disabled,
  resetTitle,
  onChange,
}: CenterSliderRowProps) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="text-(--ink-secondary)">
          {label}
        </label>
        <button
          type="button"
          disabled={disabled || value === 0}
          title={resetTitle}
          onClick={() => onChange(0)}
          className={`font-mono-tech text-[0.72rem] font-medium ${
            value === 0
              ? "text-(--ink-muted)"
              : "cursor-pointer text-(--ink-primary) underline decoration-dotted underline-offset-4"
          }`}
        >
          {formatSignedValue(value)}
        </button>
      </div>
      <div className="range-wrap">
        <span aria-hidden="true" className="range-center-tick" />
        <input
          id={id}
          type="range"
          min={-100}
          max={100}
          step={1}
          disabled={disabled}
          value={value}
          onDoubleClick={() => {
            if (!disabled) {
              onChange(0);
            }
          }}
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
              className="inline-flex items-center gap-1 text-[0.7rem] font-medium text-(--accent) hover:underline underline-offset-4 disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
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
                className={`segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-xs font-semibold text-(--ink-secondary) hover:text-(--ink-primary) ${
                  disabled ? "cursor-not-allowed opacity-60" : ""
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
          className="reveal-soft text-xs leading-relaxed text-(--ink-secondary)"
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
                className={`segment-option flex cursor-pointer items-center justify-center whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium text-(--ink-secondary) hover:text-(--ink-primary) ${
                  disabled ? "cursor-not-allowed opacity-60" : ""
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
                  transform: `translateX(${
                    Math.max(
                      0,
                      PHOTO_FORMATS.indexOf(props.photoAdvanced.format)
                    ) * 100
                  }%)`,
                }}
              />
              {PHOTO_FORMATS.map((fmt) => (
                <label
                  key={fmt}
                  className={`segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-xs font-medium text-(--ink-secondary) hover:text-(--ink-primary) ${
                    disabled ? "cursor-not-allowed opacity-60" : ""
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
                  transform: `translateX(${
                    Math.max(0, SPLIT_OPTIONS.indexOf(props.splitDuration)) *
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
                    className={`segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1.5 text-xs font-medium text-(--ink-secondary) hover:text-(--ink-primary) ${
                      disabled ? "cursor-not-allowed opacity-60" : ""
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
              <p className="reveal-soft flex items-start gap-1.5 pt-1 text-[0.72rem] leading-relaxed text-(--ink-secondary)">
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

      {mediaKind === "video" && props.videoDuration > 1 ? (
        <div className="space-y-2.5 px-5 py-4">
          <div className="flex items-center justify-between">
            <span className="text-[0.68rem] font-semibold tracking-wider text-(--ink-muted) uppercase">
              {t.trimHeading}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono-tech text-[0.72rem] text-(--ink-secondary)">
                {formatDuration(props.trimStartSec)} –{" "}
                {formatDuration(props.trimEndSec)}
              </span>
              {props.trimStartSec > 0.05 ||
              props.trimEndSec < props.videoDuration - 0.05 ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => props.onTrimChange(0, props.videoDuration)}
                  className="text-[0.7rem] font-medium text-(--accent) hover:underline underline-offset-4 disabled:opacity-50"
                >
                  {t.trimReset}
                </button>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[0.7rem] text-(--ink-secondary)">
                <label htmlFor="trim-start">{t.trimStartLabel}</label>
                <span className="font-mono-tech text-(--ink-primary)">
                  {formatDuration(props.trimStartSec)}
                </span>
              </div>
              <input
                id="trim-start"
                type="range"
                min={0}
                max={Math.max(0, Number((props.trimEndSec - 0.5).toFixed(1)))}
                step={0.5}
                disabled={disabled}
                value={props.trimStartSec}
                onChange={(event) => {
                  const nextStart = Number(event.target.value);
                  props.onTrimChange(
                    Math.min(nextStart, props.trimEndSec - 0.5),
                    props.trimEndSec
                  );
                }}
                className="hd-range"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[0.7rem] text-(--ink-secondary)">
                <label htmlFor="trim-end">{t.trimEndLabel}</label>
                <span className="font-mono-tech text-(--ink-primary)">
                  {formatDuration(props.trimEndSec)}
                </span>
              </div>
              <input
                id="trim-end"
                type="range"
                min={Number((props.trimStartSec + 0.5).toFixed(1))}
                max={Number(props.videoDuration.toFixed(1))}
                step={0.5}
                disabled={disabled}
                value={props.trimEndSec}
                onChange={(event) => {
                  const nextEnd = Number(event.target.value);
                  props.onTrimChange(
                    props.trimStartSec,
                    Math.max(nextEnd, props.trimStartSec + 0.5)
                  );
                }}
                className="hd-range"
              />
            </div>
          </div>
        </div>
      ) : null}

      {mediaKind === "photo" ? (
        <>
          <div className="space-y-3 px-5 py-4">
            <div className="flex items-center justify-between">
              <p className="text-[0.68rem] font-semibold tracking-wider text-(--ink-muted) uppercase">
                {t.advancedGroupImage}
              </p>
              <span className="font-mono-tech text-[0.65rem] text-(--ink-muted)">
                -100 · 0 · +100
              </span>
            </div>

            <CenterSliderRow
              id="photo-sharpness"
              label={t.advancedSharpness}
              value={props.photoAdvanced.sharpness}
              disabled={disabled}
              resetTitle={t.sliderResetHint}
              onChange={(sharpness) =>
                props.onPhotoAdvancedChange({
                  ...props.photoAdvanced,
                  sharpness,
                })
              }
            />
            <CenterSliderRow
              id="photo-clarity"
              label={t.advancedClarity}
              value={props.photoAdvanced.clarity}
              disabled={disabled}
              resetTitle={t.sliderResetHint}
              onChange={(clarity) =>
                props.onPhotoAdvancedChange({
                  ...props.photoAdvanced,
                  clarity,
                })
              }
            />
            <CenterSliderRow
              id="photo-saturation"
              label={t.advancedSaturation}
              value={props.photoAdvanced.saturation}
              disabled={disabled}
              resetTitle={t.sliderResetHint}
              onChange={(saturation) =>
                props.onPhotoAdvancedChange({
                  ...props.photoAdvanced,
                  saturation,
                })
              }
            />
            <CenterSliderRow
              id="photo-contrast"
              label={t.advancedContrast}
              value={props.photoAdvanced.contrast}
              disabled={disabled}
              resetTitle={t.sliderResetHint}
              onChange={(contrast) =>
                props.onPhotoAdvancedChange({
                  ...props.photoAdvanced,
                  contrast,
                })
              }
            />
            <CenterSliderRow
              id="photo-brightness"
              label={t.advancedBrightness}
              value={props.photoAdvanced.brightness}
              disabled={disabled}
              resetTitle={t.sliderResetHint}
              onChange={(brightness) =>
                props.onPhotoAdvancedChange({
                  ...props.photoAdvanced,
                  brightness,
                })
              }
            />
            <CenterSliderRow
              id="photo-warmth"
              label={t.advancedWarmth}
              value={props.photoAdvanced.warmth}
              disabled={disabled}
              resetTitle={t.sliderResetHint}
              onChange={(warmth) =>
                props.onPhotoAdvancedChange({
                  ...props.photoAdvanced,
                  warmth,
                })
              }
            />
          </div>

          <details className="group px-5 py-3.5">
            <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-(--ink-primary)">
              <span className="flex items-center gap-2">
                <span>{t.advancedGroupOutput}</span>
                {customized ? (
                  <span className="font-mono-tech rounded-full bg-(--accent-wash) px-2 py-0.5 text-[0.64rem] font-semibold text-(--accent)">
                    {t.advancedCustomBadge}
                  </span>
                ) : null}
              </span>
              <ChevronDown
                className="h-4 w-4 text-(--ink-secondary) transition-transform duration-200 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>

            <div className="reveal-soft mt-3.5 space-y-3.5 border-t border-(--border-hairline) pt-3.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="photo-quality"
                    className="text-(--ink-secondary)"
                  >
                    {t.photoQualityLabel}
                  </label>
                  <span className="font-mono-tech text-[0.72rem] font-medium text-(--ink-primary)">
                    {props.photoAdvanced.quality}%
                  </span>
                </div>
                <input
                  id="photo-quality"
                  type="range"
                  min={60}
                  max={98}
                  step={1}
                  disabled={disabled}
                  value={props.photoAdvanced.quality}
                  onChange={(event) =>
                    props.onPhotoAdvancedChange({
                      ...props.photoAdvanced,
                      quality: Number(event.target.value),
                    })
                  }
                  className="hd-range"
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
                        Math.max(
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
                      transform: `translateX(${
                        Math.max(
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
        <details className="group px-5 py-3.5">
          <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-(--ink-primary)">
            <span className="flex items-center gap-2">
              <span>{t.advancedHeading}</span>
              {customized ? (
                <span className="font-mono-tech rounded-full bg-(--accent-wash) px-2 py-0.5 text-[0.64rem] font-semibold text-(--accent)">
                  {t.advancedCustomBadge}
                </span>
              ) : null}
            </span>
            <ChevronDown
              className="h-4 w-4 text-(--ink-secondary) transition-transform duration-200 group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>

          <div className="reveal-soft mt-3.5 space-y-4 border-t border-(--border-hairline) pt-3.5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-[0.68rem] font-semibold tracking-wider text-(--ink-muted) uppercase">
                  {t.advancedGroupImage}
                </p>
                <span className="font-mono-tech text-[0.65rem] text-(--ink-muted)">
                  -100 · 0 · +100
                </span>
              </div>

              <CenterSliderRow
                id="adv-sharpness"
                label={t.advancedSharpness}
                value={props.advanced.sharpness}
                disabled={disabled}
                resetTitle={t.sliderResetHint}
                onChange={(sharpness) =>
                  props.onAdvancedChange({ ...props.advanced, sharpness })
                }
              />
              <CenterSliderRow
                id="adv-saturation"
                label={t.advancedSaturation}
                value={props.advanced.saturation}
                disabled={disabled}
                resetTitle={t.sliderResetHint}
                onChange={(saturation) =>
                  props.onAdvancedChange({ ...props.advanced, saturation })
                }
              />
              <CenterSliderRow
                id="adv-contrast"
                label={t.advancedContrast}
                value={props.advanced.contrast}
                disabled={disabled}
                resetTitle={t.sliderResetHint}
                onChange={(contrast) =>
                  props.onAdvancedChange({ ...props.advanced, contrast })
                }
              />
              <CenterSliderRow
                id="adv-brightness"
                label={t.advancedBrightness}
                value={props.advanced.brightness}
                disabled={disabled}
                resetTitle={t.sliderResetHint}
                onChange={(brightness) =>
                  props.onAdvancedChange({ ...props.advanced, brightness })
                }
              />

              <fieldset disabled={disabled} className="space-y-1.5">
                <legend className="text-xs text-(--ink-secondary)">
                  {t.advancedDenoise}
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
                      transform: `translateX(${
                        Math.max(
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
                      transform: `translateX(${
                        Math.max(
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
                      transform: `translateX(${
                        (props.advanced.passes === 2 ? 1 : 0) * 100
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
                      transform: `translateX(${
                        Math.max(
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
                <div className="segment-track grid-cols-3 rounded-lg bg-(--surface-recessed) p-0.5">
                  <span
                    aria-hidden="true"
                    className="segment-indicator"
                    style={{
                      width: "calc((100% - 4px) / 3)",
                      transform: `translateX(${
                        Math.max(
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
                      className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2 py-1 text-[0.72rem] font-medium text-(--ink-secondary)"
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
                      <span className="font-mono-tech">{kbps}k</span>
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
                      transform: `translateX(${
                        (props.advanced.maxResolution === 1080 ? 1 : 0) * 100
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
