"use client";

import { ChevronDown, Info, RotateCcw } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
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
} from "@/lib/media/presets";
import { BipolarSliderRow } from "@/components/ui/SliderRows";

const SPLIT_OPTIONS: readonly SplitDuration[] = [30, 60, "full"] as const;

interface VideoInspectorProps {
  t: Dictionary;
  presetId: PresetId;
  splitDuration: SplitDuration;
  orientation: OrientationMode;
  advanced: AdvancedSettings;
  show60sHint: boolean;
  disabled: boolean;
  onPresetChange: (presetId: PresetId) => void;
  onSplitChange: (split: SplitDuration) => void;
  onOrientationChange: (orientation: OrientationMode) => void;
  onAdvancedChange: (next: AdvancedSettings) => void;
  onAdvancedReset: () => void;
}

export function VideoInspector({
  t,
  presetId,
  splitDuration,
  orientation,
  advanced,
  show60sHint,
  disabled,
  onPresetChange,
  onSplitChange,
  onOrientationChange,
  onAdvancedChange,
  onAdvancedReset,
}: VideoInspectorProps) {
  const activeCopy = t.presets[presetId];
  const presetIndex = Math.max(
    0,
    PRESET_SPECS.findIndex((item) => item.id === presetId)
  );
  const orientationIndex = Math.max(
    0,
    ORIENTATION_MODES.findIndex((item) => item === orientation)
  );
  const customized = isAdvancedCustomized(presetId, advanced);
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
            const copy = t.presets[spec.id];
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
          key={`video-${presetId}`}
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
              id="video-crop-offset"
              label={t.cropPositionLabel}
              value={advanced.cropOffset}
              disabled={disabled}
              resetLabel={t.sliderClickReset}
              onChange={(cropOffset) =>
                onAdvancedChange({ ...advanced, cropOffset })
              }
            />
          </div>
        ) : null}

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
                  Math.max(0, SPLIT_OPTIONS.indexOf(splitDuration)) * 100
                }%)`,
              }}
            />
            {SPLIT_OPTIONS.map((opt) => {
              const label =
                opt === 30 ? t.split30 : opt === 60 ? t.split60 : t.splitFull;
              return (
                <label
                  key={String(opt)}
                  className={`segment-option flex items-center justify-center rounded-md px-2 py-1.5 text-xs font-medium text-(--ink-secondary) hover:text-(--ink-primary) ${
                    disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                  }`}
                >
                  <input
                    type="radio"
                    name="split-duration"
                    value={String(opt)}
                    checked={splitDuration === opt}
                    onChange={() => onSplitChange(opt)}
                    className="sr-only"
                  />
                  <span>{label}</span>
                </label>
              );
            })}
          </div>

          {show60sHint ? (
            <p className="reveal-soft flex items-start gap-1.5 pt-1 text-[0.72rem]/relaxed text-(--ink-secondary)">
              <Info
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-(--accent)"
                aria-hidden="true"
              />
              <span>{t.warning60sBitrate}</span>
            </p>
          ) : null}
        </fieldset>
      </div>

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
                value={advanced.sharpness}
                disabled={disabled}
                resetLabel={t.sliderClickReset}
                onChange={(sharpness) =>
                  onAdvancedChange({ ...advanced, sharpness })
                }
              />
              <BipolarSliderRow
                id="adv-saturation"
                label={t.advancedSaturation}
                value={advanced.saturation}
                disabled={disabled}
                resetLabel={t.sliderClickReset}
                onChange={(saturation) =>
                  onAdvancedChange({ ...advanced, saturation })
                }
              />
              <BipolarSliderRow
                id="adv-contrast"
                label={t.advancedContrast}
                value={advanced.contrast}
                disabled={disabled}
                resetLabel={t.sliderClickReset}
                onChange={(contrast) =>
                  onAdvancedChange({ ...advanced, contrast })
                }
              />
              <BipolarSliderRow
                id="adv-brightness"
                label={t.advancedBrightness}
                value={advanced.brightness}
                disabled={disabled}
                resetLabel={t.sliderClickReset}
                onChange={(brightness) =>
                  onAdvancedChange({ ...advanced, brightness })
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
                    transform: `translateX(${
                      Math.max(0, DENOISE_LEVELS.indexOf(advanced.denoise)) *
                      100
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
                      checked={advanced.denoise === level}
                      onChange={() =>
                        onAdvancedChange({ ...advanced, denoise: level })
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
                        FRAME_RATE_MODES.indexOf(advanced.frameRate)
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
                      checked={advanced.frameRate === fpsMode}
                      onChange={() =>
                        onAdvancedChange({ ...advanced, frameRate: fpsMode })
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
                        ENCODER_SPEEDS.indexOf(advanced.encoderSpeed)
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
                      checked={advanced.encoderSpeed === speed}
                      onChange={() =>
                        onAdvancedChange({ ...advanced, encoderSpeed: speed })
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
                      (advanced.passes === 2 ? 1 : 0) * 100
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
                      checked={advanced.passes === passes}
                      onChange={() => onAdvancedChange({ ...advanced, passes })}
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
                        TARGET_SIZE_OPTIONS.indexOf(advanced.targetSizeMb)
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
                      checked={advanced.targetSizeMb === sizeMb}
                      onChange={() =>
                        onAdvancedChange({ ...advanced, targetSizeMb: sizeMb })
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
                    transform: `translateX(${
                      Math.max(
                        0,
                        AUDIO_BITRATE_OPTIONS.indexOf(advanced.audioBitrateKbps)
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
                      checked={advanced.audioBitrateKbps === kbps}
                      onChange={() =>
                        onAdvancedChange({
                          ...advanced,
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
                    transform: `translateX(${
                      (advanced.maxResolution === 1080 ? 1 : 0) * 100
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
                      checked={advanced.maxResolution === res}
                      onChange={() =>
                        onAdvancedChange({ ...advanced, maxResolution: res })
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
    </div>
  );
}
