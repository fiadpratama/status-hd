"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: React.ReactNode;
  mono?: boolean;
}

interface SegmentedControlProps<T extends string | number> {
  name?: string;
  ariaLabel?: string;
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  disabled?: boolean;
  shape?: "rect" | "pill";
  surface?: "recessed" | "panel" | "glass";
  size?: "xs" | "sm" | "md";
  fullWidth?: boolean;
  className?: string;
  optionClassName?: string;
  onChange: (next: T) => void;
}

const COLS_CLASS: Record<number, string> = {
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
};

export function SegmentedControl<T extends string | number>({
  name,
  ariaLabel,
  options,
  value,
  disabled = false,
  shape = "rect",
  surface = "recessed",
  size = "md",
  fullWidth = true,
  className = "",
  optionClassName = "",
  onChange,
}: SegmentedControlProps<T>) {
  const autoName = useId();
  const groupName = name ?? autoName;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const gestureRef = useRef<{
    pointerId: number;
    pointerType: string;
    startX: number;
    startY: number;
    engaged: boolean;
    dragging: boolean;
    aborted: boolean;
    previewIdx: number;
  } | null>(null);

  const count = Math.max(1, options.length);
  const activeIndex = Math.max(
    0,
    options.findIndex((item) => item.value === value)
  );

  const [held, setHeld] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dragTranslatePct, setDragTranslatePct] = useState<number | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number>(activeIndex);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearHoldTimer();
  }, [clearHoldTimer]);

  const computeDragPosition = useCallback(
    (clientX: number): { translatePct: number; nearestIndex: number } => {
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 8) {
        return {
          translatePct: activeIndex * 100,
          nearestIndex: activeIndex,
        };
      }
      const innerW = rect.width - 4;
      const segW = innerW / count;
      const rawIdx = (clientX - rect.left - 2 - segW / 2) / segW;
      const maxIdx = count - 1;
      const clampedIdx = Math.max(0, Math.min(maxIdx, rawIdx));
      const nearestIndex = Math.round(clampedIdx);
      return {
        translatePct: Number((clampedIdx * 100).toFixed(2)),
        nearestIndex,
      };
    },
    [activeIndex, count]
  );

  const engageHoldAt = useCallback(
    (clientX: number, captureEl?: HTMLDivElement | null, pointerId?: number) => {
      if (captureEl && typeof pointerId === "number") {
        try {
          if (!captureEl.hasPointerCapture(pointerId)) {
            captureEl.setPointerCapture(pointerId);
          }
        } catch {
        }
      }
      const pos = computeDragPosition(clientX);
      setHeld(true);
      setPreviewIndex(pos.nearestIndex);
      if (gestureRef.current) {
        gestureRef.current.engaged = true;
        gestureRef.current.previewIdx = pos.nearestIndex;
      }
    },
    [computeDragPosition]
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) {
      return;
    }
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    clearHoldTimer();
    const initialPos = computeDragPosition(event.clientX);
    const pressedOnActive = initialPos.nearestIndex === activeIndex;

    gestureRef.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      engaged: false,
      dragging: false,
      aborted: false,
      previewIdx: initialPos.nearestIndex,
    };

    if (event.pointerType === "mouse" && pressedOnActive) {
      engageHoldAt(event.clientX, event.currentTarget, event.pointerId);
      return;
    }

    const clientX = event.clientX;
    const pointerId = event.pointerId;
    holdTimerRef.current = window.setTimeout(() => {
      holdTimerRef.current = null;
      const g = gestureRef.current;
      if (!g || g.aborted || g.engaged) {
        return;
      }
      engageHoldAt(clientX, trackRef.current, pointerId);
      setDragTranslatePct(computeDragPosition(clientX).translatePct);
    }, event.pointerType === "mouse" ? 110 : 125);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== event.pointerId || g.aborted || disabled) {
      return;
    }

    const dx = event.clientX - g.startX;
    const dy = event.clientY - g.startY;

    if (!g.engaged) {
      if (
        g.pointerType !== "mouse" &&
        Math.abs(dy) > 6 &&
        Math.abs(dy) >= Math.abs(dx)
      ) {
        g.aborted = true;
        clearHoldTimer();
        return;
      }
      const threshold = g.pointerType === "mouse" ? 4 : 7;
      if (Math.abs(dx) > threshold && Math.abs(dx) > Math.abs(dy)) {
        clearHoldTimer();
        engageHoldAt(event.clientX, event.currentTarget, event.pointerId);
      } else {
        return;
      }
    }

    if (!g.dragging && Math.abs(dx) > 2) {
      g.dragging = true;
      setDragging(true);
    }

    const pos = computeDragPosition(event.clientX);
    g.previewIdx = pos.nearestIndex;
    setPreviewIndex(pos.nearestIndex);
    setDragTranslatePct(pos.translatePct);
  };

  const finishGesture = (
    event: React.PointerEvent<HTMLDivElement>,
    cancelled: boolean
  ) => {
    const g = gestureRef.current;
    if (!g || g.pointerId !== event.pointerId) {
      return;
    }
    clearHoldTimer();

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
      }
    }

    const shouldCommit = !cancelled && !g.aborted && g.engaged;
    const targetOption = options[g.previewIdx];
    gestureRef.current = null;

    setHeld(false);
    setDragging(false);
    setDragTranslatePct(null);

    if (shouldCommit && targetOption && targetOption.value !== value) {
      onChange(targetOption.value);
    }
  };

  const material = surface === "glass" ? "glass" : "solid";
  const colsClass = COLS_CLASS[count] ?? "grid-cols-3";
  const trackRadiusClass = shape === "pill" ? "rounded-full" : "rounded-lg";
  const optionRadiusClass = shape === "pill" ? "rounded-full" : "rounded-md";
  const surfaceClass =
    surface === "glass"
      ? "liquid-glass"
      : surface === "panel"
        ? "border border-(--border-hairline) bg-(--surface-panel)"
        : "bg-(--surface-recessed)";
  const sizePaddingClass =
    size === "xs"
      ? "px-2 py-1 text-[0.7rem]"
      : size === "sm"
        ? "px-2.5 py-1 text-[0.72rem]"
        : "px-2 py-1.5 text-xs";
  const indicatorTranslate =
    dragTranslatePct !== null ? dragTranslatePct : activeIndex * 100;

  return (
    <div
      ref={trackRef}
      role={ariaLabel ? "radiogroup" : undefined}
      aria-label={ariaLabel}
      data-material={material}
      data-held={held ? "true" : "false"}
      data-dragging={dragging ? "true" : "false"}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => finishGesture(event, false)}
      onPointerCancel={(event) => finishGesture(event, true)}
      className={`no-select segment-track ${colsClass} ${trackRadiusClass} ${surfaceClass} p-0.5 ${
        fullWidth ? "w-full" : ""
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={
          shape === "pill" ? "segment-pill-indicator" : "segment-indicator"
        }
        style={{
          width: `calc((100% - 4px) / ${count})`,
          translate: `${indicatorTranslate}% 0`,
        }}
      />
      {options.map((opt, idx) => {
        const selected = opt.value === value;
        const isPreview = held && idx === previewIndex;
        return (
          <label
            key={String(opt.value)}
            data-selected={selected ? "true" : "false"}
            data-preview={isPreview ? "true" : "false"}
            className={`segment-option flex items-center justify-center whitespace-nowrap text-(--ink-secondary) ${optionRadiusClass} ${sizePaddingClass} ${
              disabled
                ? "cursor-not-allowed opacity-60"
                : "cursor-pointer hover:text-(--ink-primary)"
            } ${optionClassName}`}
          >
            <input
              type="radio"
              name={groupName}
              value={String(opt.value)}
              checked={selected}
              disabled={disabled}
              onChange={() => {
                if (!disabled) {
                  onChange(opt.value);
                }
              }}
              className="sr-only"
            />
            <span className={opt.mono ? "font-mono-tech" : ""}>
              {opt.label}
            </span>
          </label>
        );
      })}
    </div>
  );
}
