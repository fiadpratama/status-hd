"use client";

import type { CSSProperties } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Tooltip } from "./Tooltip";

function formatSignedValue(value: number): string {
  return value > 0 ? `+${value}` : `${value}`;
}

function snapToStep(raw: number, min: number, max: number, step: number): number {
  const clamped = Math.max(min, Math.min(max, raw));
  const steps = Math.round((clamped - min) / step);
  const decimals = (String(step).split(".")[1] ?? "").length;
  const snapped = min + steps * step;
  return Number(Math.max(min, Math.min(max, snapped)).toFixed(decimals));
}

export interface TactileRangeTrackProps {
  id?: string;
  ariaLabel?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  neutral?: number;
  bipolar?: boolean;
  orientation?: "horizontal" | "vertical";
  material?: "solid" | "glass";
  trackTone?: "neutral" | "temperature";
  ariaValueText?: string;
  disabled: boolean;
  className?: string;
  onChange: (value: number) => void;
}

export function TactileRangeTrack({
  id,
  ariaLabel,
  value,
  min,
  max,
  step = 1,
  neutral = 0,
  bipolar = false,
  orientation = "horizontal",
  material = "solid",
  trackTone = "neutral",
  ariaValueText,
  disabled,
  className = "",
  onChange,
}: TactileRangeTrackProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const glideTimerRef = useRef<number | null>(null);
  const gestureRef = useRef<{
    pointerId: number;
    pointerType: string;
    startX: number;
    startY: number;
    onThumb: boolean;
    dragging: boolean;
    aborted: boolean;
  } | null>(null);

  const [held, setHeld] = useState(false);
  const [gliding, setGliding] = useState(false);

  const isVertical = orientation === "vertical";
  const span = Math.max(0.0001, max - min);
  const ratio = Math.max(0, Math.min(1, (value - min) / span));
  const neutralRatio = Math.max(0, Math.min(1, (neutral - min) / span));
  const isNeutral = bipolar && Math.abs(value - neutral) < step * 0.25;

  const clearGlideTimer = useCallback(() => {
    if (glideTimerRef.current !== null) {
      window.clearTimeout(glideTimerRef.current);
      glideTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearGlideTimer();
  }, [clearGlideTimer]);

  const triggerGlide = useCallback(() => {
    clearGlideTimer();
    setGliding(true);
    glideTimerRef.current = window.setTimeout(() => {
      glideTimerRef.current = null;
      setGliding(false);
    }, 190);
  }, [clearGlideTimer]);

  const valueFromPointer = useCallback(
    (clientX: number, clientY: number): number => {
      const rect = wrapRef.current?.getBoundingClientRect();
      if (!rect) {
        return value;
      }
      if (isVertical) {
        if (rect.height <= 14) {
          return value;
        }
        const usableH = rect.height - 14;
        const fromBottom = rect.bottom - 7 - clientY;
        const clampedY = Math.max(0, Math.min(usableH, fromBottom));
        const nextRaw = min + (clampedY / usableH) * span;
        return snapToStep(nextRaw, min, max, step);
      }
      if (rect.width <= 14) {
        return value;
      }
      const usableW = rect.width - 14;
      const clampedX = Math.max(0, Math.min(usableW, clientX - rect.left - 7));
      const nextRaw = min + (clampedX / usableW) * span;
      return snapToStep(nextRaw, min, max, step);
    },
    [isVertical, max, min, span, step, value]
  );

  const isNearThumb = useCallback(
    (clientX: number, clientY: number, hitRadius: number): boolean => {
      const rect = wrapRef.current?.getBoundingClientRect();
      if (!rect) {
        return false;
      }
      if (isVertical) {
        if (rect.height <= 14) {
          return false;
        }
        const thumbCenterY = rect.bottom - 7 - (rect.height - 14) * ratio;
        return Math.abs(clientY - thumbCenterY) <= hitRadius;
      }
      if (rect.width <= 14) {
        return false;
      }
      const thumbCenterX = rect.left + 7 + (rect.width - 14) * ratio;
      return Math.abs(clientX - thumbCenterX) <= hitRadius;
    },
    [isVertical, ratio]
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) {
      return;
    }
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    const hitRadius = event.pointerType === "mouse" ? 15 : 22;
    const onThumb = isNearThumb(event.clientX, event.clientY, hitRadius);

    gestureRef.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      onThumb,
      dragging: false,
      aborted: false,
    };

    if (event.pointerType === "mouse" || isVertical) {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
      }
      setHeld(true);
      if (onThumb) {
        clearGlideTimer();
        setGliding(false);
        gestureRef.current.dragging = true;
      } else {
        triggerGlide();
        const nextVal = valueFromPointer(event.clientX, event.clientY);
        if (nextVal !== value) {
          onChange(nextVal);
        }
      }
      return;
    }

    if (onThumb) {
      clearGlideTimer();
      setGliding(false);
      setHeld(true);
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== event.pointerId || g.aborted || disabled) {
      return;
    }

    const dx = event.clientX - g.startX;
    const dy = event.clientY - g.startY;
    const primaryDelta = isVertical ? Math.abs(dy) : Math.abs(dx);

    if (g.pointerType === "mouse" || isVertical) {
      if (!g.dragging && primaryDelta > 3) {
        g.dragging = true;
        clearGlideTimer();
        setGliding(false);
      }
      if (g.dragging) {
        const nextVal = valueFromPointer(event.clientX, event.clientY);
        if (nextVal !== value) {
          onChange(nextVal);
        }
      }
      return;
    }

    if (!g.dragging) {
      const moveThresh = g.onThumb ? 4 : 7;
      if (Math.abs(dy) > 6 && Math.abs(dy) >= Math.abs(dx)) {
        g.aborted = true;
        setHeld(false);
        return;
      }
      if (Math.abs(dx) > moveThresh && Math.abs(dx) > Math.abs(dy)) {
        g.dragging = true;
        clearGlideTimer();
        setGliding(false);
        setHeld(true);
        try {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.setPointerCapture(event.pointerId);
          }
        } catch {
        }
      } else {
        return;
      }
    }

    const nextVal = valueFromPointer(event.clientX, event.clientY);
    if (nextVal !== value) {
      onChange(nextVal);
    }
  };

  const finishPointer = (
    event: React.PointerEvent<HTMLDivElement>,
    cancelled: boolean
  ) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== event.pointerId) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
      }
    }

    const dx = event.clientX - g.startX;
    const dy = event.clientY - g.startY;
    const cleanTouchTap =
      !isVertical &&
      !cancelled &&
      !g.aborted &&
      !g.dragging &&
      !g.onThumb &&
      g.pointerType !== "mouse" &&
      Math.hypot(dx, dy) < 6;

    gestureRef.current = null;
    setHeld(false);

    if (cleanTouchTap) {
      triggerGlide();
      const nextVal = valueFromPointer(event.clientX, event.clientY);
      if (nextVal !== value) {
        onChange(nextVal);
      }
    }
  };

  const trackVars = {
    "--slider-ratio": ratio.toFixed(5),
    "--neutral-ratio": neutralRatio.toFixed(5),
  } as CSSProperties;

  return (
    <div
      ref={wrapRef}
      style={trackVars}
      data-orientation={orientation}
      data-material={material}
      data-disabled={disabled ? "true" : "false"}
      data-held={held ? "true" : "false"}
      data-gliding={gliding ? "true" : "false"}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => finishPointer(event, false)}
      onPointerCancel={(event) => finishPointer(event, true)}
      className={`no-select range-wrap ${className}`}
    >
      <span
        aria-hidden="true"
        className={`range-track-bg ${
          trackTone === "temperature" ? "range-track-temperature" : ""
        }`}
      />
      {bipolar && !isVertical ? (
        <>
          <span
            aria-hidden="true"
            className="range-active-fill range-fill-bipolar-neg"
          />
          <span
            aria-hidden="true"
            className="range-active-fill range-fill-bipolar-pos"
          />
          <span aria-hidden="true" className="range-center-tick" />
        </>
      ) : (
        <span
          aria-hidden="true"
          className="range-active-fill range-fill-linear"
        />
      )}
      <span
        aria-hidden="true"
        data-neutral={isNeutral ? "true" : "false"}
        className="hd-slider-thumb"
      />
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={value}
        aria-label={ariaLabel}
        aria-orientation={isVertical ? "vertical" : undefined}
        aria-valuetext={ariaValueText}
        onChange={(event) => onChange(Number(event.target.value))}
        className="hd-range-sr"
      />
    </div>
  );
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
  const isNeutral = value === neutral;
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
                : disabled
                  ? "cursor-not-allowed text-(--ink-primary) opacity-55"
                  : "cursor-pointer text-(--ink-primary) hover:bg-(--surface-recessed) hover:text-(--accent)"
            }`}
          >
            {display}
          </button>
        </Tooltip>
      </div>
      <TactileRangeTrack
        id={id}
        value={value}
        min={min}
        max={max}
        step={step}
        neutral={neutral}
        bipolar
        material="solid"
        trackTone={trackTone}
        ariaValueText={display}
        disabled={disabled}
        onChange={onChange}
      />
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
      <TactileRangeTrack
        id={id}
        value={value}
        min={min}
        max={max}
        step={step}
        material="solid"
        ariaValueText={display}
        disabled={disabled}
        onChange={onChange}
      />
    </div>
  );
}
