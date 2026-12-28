"use client";

import { Tooltip } from "./Tooltip";

function formatSignedValue(value: number): string {
  return value > 0 ? `+${value}` : `${value}`;
}

export interface BipolarSliderRowProps {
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

export function BipolarSliderRow({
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
            className={`font-mono-tech rounded-sm px-1.5 py-0.5 text-[0.72rem] font-medium transition-colors ${
              isNeutral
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
          className={`range-track-bg ${
            trackTone === "temperature" ? "range-track-temperature" : ""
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

export interface LinearSliderRowProps {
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

export function LinearSliderRow({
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
