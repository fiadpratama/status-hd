"use client";

import { useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import { formatDuration, type SplitDuration } from "@/lib/presets";

interface VideoTimelineProps {
  t: Dictionary;
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  trimStartSec: number;
  trimEndSec: number;
  splitDuration: SplitDuration;
  disabled: boolean;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onTrimChange: (startSec: number, endSec: number) => void;
}

type DragTarget = "start" | "end" | "playhead" | null;

const MIN_TRIM_GAP = 0.5;

export function VideoTimeline({
  t,
  duration,
  currentTime,
  isPlaying,
  trimStartSec,
  trimEndSec,
  splitDuration,
  disabled,
  onTogglePlay,
  onSeek,
  onTrimChange,
}: VideoTimelineProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragTarget, setDragTarget] = useState<DragTarget>(null);

  const safeDuration = Math.max(0.5, duration);
  const startPct = Math.max(0, Math.min(100, (trimStartSec / safeDuration) * 100));
  const endPct = Math.max(startPct, Math.min(100, (trimEndSec / safeDuration) * 100));
  const playheadPct = Math.max(
    0,
    Math.min(100, (currentTime / safeDuration) * 100)
  );
  const isTrimmed =
    trimStartSec > 0.05 || trimEndSec < safeDuration - 0.05;
  const selectedLen = Math.max(0, trimEndSec - trimStartSec);

  const splitMarkers: number[] = [];
  if (splitDuration !== "full" && selectedLen > splitDuration) {
    let cursor = trimStartSec + splitDuration;
    while (cursor < trimEndSec - 0.4) {
      splitMarkers.push((cursor / safeDuration) * 100);
      cursor += splitDuration;
    }
  }

  const timeFromClientX = (clientX: number): number => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) {
      return 0;
    }
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Number((ratio * safeDuration).toFixed(2));
  };

  const applyDrag = (target: DragTarget, clientX: number) => {
    const sec = timeFromClientX(clientX);
    if (target === "start") {
      const clamped = Math.max(0, Math.min(sec, trimEndSec - MIN_TRIM_GAP));
      onTrimChange(clamped, trimEndSec);
      onSeek(clamped);
    } else if (target === "end") {
      const clamped = Math.min(
        safeDuration,
        Math.max(sec, trimStartSec + MIN_TRIM_GAP)
      );
      onTrimChange(trimStartSec, clamped);
      onSeek(clamped);
    } else if (target === "playhead") {
      onSeek(sec);
    }
  };

  const handleTrackPointerDown = (
    event: React.PointerEvent<HTMLDivElement>
  ) => {
    if (disabled || event.button !== 0) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragTarget("playhead");
    applyDrag("playhead", event.clientX);
  };

  const startHandleDrag = (
    target: "start" | "end",
    event: React.PointerEvent<HTMLButtonElement>
  ) => {
    if (disabled || event.button !== 0) {
      return;
    }
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragTarget(target);
    applyDrag(target, event.clientX);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (!dragTarget || disabled) {
      return;
    }
    applyDrag(dragTarget, event.clientX);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLElement>) => {
    if (dragTarget) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      setDragTarget(null);
    }
  };

  const handleTrimKey = (
    target: "start" | "end",
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    if (disabled) {
      return;
    }
    const step = event.shiftKey ? 2 : 0.5;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? step : -step;
    if (target === "start") {
      const next = Number(
        Math.max(0, Math.min(trimStartSec + delta, trimEndSec - MIN_TRIM_GAP)).toFixed(2)
      );
      onTrimChange(next, trimEndSec);
      onSeek(next);
    } else {
      const next = Number(
        Math.min(safeDuration, Math.max(trimEndSec + delta, trimStartSec + MIN_TRIM_GAP)).toFixed(2)
      );
      onTrimChange(trimStartSec, next);
      onSeek(next);
    }
  };

  return (
    <div className="space-y-2 border-t border-(--border-hairline) bg-(--surface-canvas) px-4 py-3 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={disabled}
            onClick={onTogglePlay}
            aria-label={isPlaying ? t.pauseLabel : t.playLabel}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-(--ink-primary) text-(--surface-canvas) hover:opacity-90 disabled:opacity-45"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5 translate-x-px" aria-hidden="true" />
            )}
          </button>

          <span className="font-mono-tech text-xs text-(--ink-primary)">
            {formatDuration(currentTime)}
            <span className="mx-1 text-(--ink-muted)">/</span>
            <span className="text-(--ink-secondary)">
              {formatDuration(safeDuration)}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="font-mono-tech text-[0.72rem] text-(--ink-secondary)">
            {formatDuration(trimStartSec)} → {formatDuration(trimEndSec)} (
            {formatDuration(selectedLen)})
          </span>

          {isTrimmed ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onTrimChange(0, safeDuration)}
              className="inline-flex items-center gap-1 text-[0.72rem] font-medium text-(--accent) hover:opacity-80 disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>{t.trimReset}</span>
            </button>
          ) : null}
        </div>
      </div>

      <div
        ref={trackRef}
        role="group"
        aria-label={t.timelineTrimHint}
        onPointerDown={handleTrackPointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="no-select relative h-8 w-full cursor-pointer touch-none overflow-hidden rounded-md bg-(--surface-recessed)"
      >
        <div
          aria-hidden="true"
          style={{ width: `${startPct}%` }}
          className="pointer-events-none absolute inset-y-0 left-0 bg-(--ink-primary)/12"
        />
        <div
          aria-hidden="true"
          style={{ left: `${endPct}%`, right: 0 }}
          className="pointer-events-none absolute inset-y-0 bg-(--ink-primary)/12"
        />

        <div
          aria-hidden="true"
          style={{
            left: `${startPct}%`,
            width: `${Math.max(0, endPct - startPct)}%`,
          }}
          className="pointer-events-none absolute inset-y-0 border-y-2 border-(--accent) bg-(--accent)/12"
        />

        {splitMarkers.map((pct, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            style={{ left: `${pct}%` }}
            className="pointer-events-none absolute inset-y-1 w-px border-l border-dashed border-(--accent)/75"
          />
        ))}

        <span
          aria-hidden="true"
          style={{ left: `${playheadPct}%` }}
          className="pointer-events-none absolute inset-y-0 -ml-px w-0.5 bg-(--ink-primary)"
        />

        <button
          type="button"
          role="slider"
          aria-label={t.trimStartLabel}
          aria-valuemin={0}
          aria-valuemax={Number((trimEndSec - MIN_TRIM_GAP).toFixed(1))}
          aria-valuenow={Number(trimStartSec.toFixed(1))}
          aria-valuetext={formatDuration(trimStartSec)}
          disabled={disabled}
          onPointerDown={(event) => startHandleDrag("start", event)}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={(event) => handleTrimKey("start", event)}
          style={{ left: `${startPct}%` }}
          className="no-select absolute inset-y-0 z-10 flex w-3 -translate-x-1/2 cursor-ew-resize touch-none items-center justify-center rounded-xs bg-(--accent) text-(--accent-ink) disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="h-3.5 w-0.5 rounded-full bg-current" />
        </button>

        <button
          type="button"
          role="slider"
          aria-label={t.trimEndLabel}
          aria-valuemin={Number((trimStartSec + MIN_TRIM_GAP).toFixed(1))}
          aria-valuemax={Number(safeDuration.toFixed(1))}
          aria-valuenow={Number(trimEndSec.toFixed(1))}
          aria-valuetext={formatDuration(trimEndSec)}
          disabled={disabled}
          onPointerDown={(event) => startHandleDrag("end", event)}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={(event) => handleTrimKey("end", event)}
          style={{ left: `${endPct}%` }}
          className="no-select absolute inset-y-0 z-10 flex w-3 -translate-x-1/2 cursor-ew-resize touch-none items-center justify-center rounded-xs bg-(--accent) text-(--accent-ink) disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="h-3.5 w-0.5 rounded-full bg-current" />
        </button>
      </div>
    </div>
  );
}
