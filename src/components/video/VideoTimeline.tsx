"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeftToLine,
  ArrowRightToLine,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipBack,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import { getDeviceProfile } from "@/lib/media/device";
import { formatDuration, type SplitDuration } from "@/lib/media/presets";
import { Tooltip } from "@/components/ui/Tooltip";
import { useHoldRepeat } from "@/components/ui/useHoldRepeat";
import {
  buildTimelineRuler,
  extractFilmstripFrames,
  formatPreciseTime,
} from "./timelineRuler";

interface VideoTimelineProps {
  t: Dictionary;
  videoUrl: string;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  muted: boolean;
  loopSelection: boolean;
  trimStartSec: number;
  trimEndSec: number;
  splitDuration: SplitDuration;
  disabled: boolean;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onToggleLoop: () => void;
  onSeek: (timeSec: number) => void;
  onStepFrame: (deltaFrames: number) => void;
  onSetIn: () => void;
  onSetOut: () => void;
  onTrimChange: (startSec: number, endSec: number) => void;
}

type DragTarget = "start" | "end" | "playhead" | null;

const MIN_TRIM_GAP = 0.5;

export function VideoTimeline({
  t,
  videoUrl,
  videoRef,
  duration,
  currentTime,
  isPlaying,
  muted,
  loopSelection,
  trimStartSec,
  trimEndSec,
  splitDuration,
  disabled,
  onTogglePlay,
  onToggleMute,
  onToggleLoop,
  onSeek,
  onStepFrame,
  onSetIn,
  onSetOut,
  onTrimChange,
}: VideoTimelineProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const desktopTimecodeRef = useRef<HTMLSpanElement | null>(null);
  const mobileTimecodeRef = useRef<HTMLSpanElement | null>(null);
  const [dragTarget, setDragTarget] = useState<DragTarget>(null);
  const [filmstripCount] = useState(() => getDeviceProfile().filmstripCount);
  const [frames, setFrames] = useState<Array<string | null>>(() =>
    Array.from({ length: filmstripCount }, () => null)
  );
  const extractedForUrlRef = useRef<{ url: string; indices: Set<number> }>({
    url: "",
    indices: new Set<number>(),
  });
  const [trackWidth, setTrackWidth] = useState(640);

  const stepBack = useCallback(() => onStepFrame(-1), [onStepFrame]);
  const stepForward = useCallback(() => onStepFrame(1), [onStepFrame]);

  const desktopHoldBack = useHoldRepeat(stepBack, { disabled });
  const desktopHoldFwd = useHoldRepeat(stepForward, { disabled });
  const mobileHoldBack = useHoldRepeat(stepBack, { disabled });
  const mobileHoldFwd = useHoldRepeat(stepForward, { disabled });

  const safeDuration = Math.max(0.5, duration);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) {
      return;
    }
    const updateWidth = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) {
        setTrackWidth(next);
      }
    };
    if (typeof ResizeObserver === "undefined") {
      const rafId = window.requestAnimationFrame(updateWidth);
      window.addEventListener("resize", updateWidth);
      return () => {
        window.cancelAnimationFrame(rafId);
        window.removeEventListener("resize", updateWidth);
      };
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      const next = Math.round(
        entry?.contentRect.width ?? el.getBoundingClientRect().width
      );
      if (next > 0) {
        setTrackWidth(next);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const startPct = Math.max(
    0,
    Math.min(100, (trimStartSec / safeDuration) * 100)
  );
  const endPct = Math.max(
    startPct,
    Math.min(100, (trimEndSec / safeDuration) * 100)
  );
  const initialPlayheadPct = Math.max(
    0,
    Math.min(100, (currentTime / safeDuration) * 100)
  );
  const isTrimmed =
    trimStartSec > 0.05 || trimEndSec < safeDuration - 0.05;
  const selectedLen = Math.max(0, trimEndSec - trimStartSec);

  useEffect(() => {
    const isNewVideo = extractedForUrlRef.current.url !== videoUrl;
    if (isNewVideo) {
      extractedForUrlRef.current = { url: videoUrl, indices: new Set<number>() };
    }

    let cancelled = false;
    let resetTimer: number | null = null;
    if (isNewVideo) {
      resetTimer = window.setTimeout(() => {
        if (!cancelled) {
          setFrames(Array.from({ length: filmstripCount }, () => null));
        }
      }, 0);
    }

    if (disabled) {
      return () => {
        cancelled = true;
        if (resetTimer !== null) {
          window.clearTimeout(resetTimer);
        }
      };
    }

    if (extractedForUrlRef.current.indices.size >= filmstripCount) {
      return () => {
        cancelled = true;
        if (resetTimer !== null) {
          window.clearTimeout(resetTimer);
        }
      };
    }

    const controller = new AbortController();
    const skipIndices = new Set(extractedForUrlRef.current.indices);

    void extractFilmstripFrames(
      videoUrl,
      safeDuration,
      filmstripCount,
      () => cancelled,
      (idx, dataUrl) => {
        if (cancelled) {
          return;
        }
        extractedForUrlRef.current.indices.add(idx);
        setFrames((prev) => {
          const next = [...prev];
          next[idx] = dataUrl;
          return next;
        });
      },
      { signal: controller.signal, skipIndices }
    );

    return () => {
      cancelled = true;
      controller.abort();
      if (resetTimer !== null) {
        window.clearTimeout(resetTimer);
      }
    };
  }, [disabled, filmstripCount, safeDuration, videoUrl]);

  useEffect(() => {
    const syncVisual = (sec: number) => {
      const pct = Math.max(0, Math.min(100, (sec / safeDuration) * 100));
      const formatted = formatPreciseTime(sec);
      if (playheadRef.current) {
        playheadRef.current.style.left = `${pct}%`;
      }
      if (desktopTimecodeRef.current) {
        desktopTimecodeRef.current.textContent = formatted;
      }
      if (mobileTimecodeRef.current) {
        mobileTimecodeRef.current.textContent = formatted;
      }
    };

    if (!isPlaying) {
      syncVisual(currentTime);
      return;
    }

    let rafId = 0;
    const tick = () => {
      const el = videoRef.current;
      if (el) {
        syncVisual(el.currentTime);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [currentTime, isPlaying, safeDuration, videoRef]);

  const splitMarkers: Array<{ pct: number; sec: number; part: number }> = [];
  if (splitDuration !== "full" && selectedLen > splitDuration) {
    let cursor = trimStartSec + splitDuration;
    let part = 2;
    let lastMarkerX = -Infinity;
    while (cursor < trimEndSec - 0.4) {
      const pct = (cursor / safeDuration) * 100;
      const xPx = (pct / 100) * trackWidth;
      if (xPx - lastMarkerX >= 16) {
        splitMarkers.push({
          pct,
          sec: cursor - trimStartSec,
          part,
        });
        lastMarkerX = xPx;
      }
      cursor += splitDuration;
      part += 1;
    }
  }

  const rulerTicks = buildTimelineRuler(safeDuration, trackWidth);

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
    if (disabled || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
    }
    setDragTarget("playhead");
    applyDrag("playhead", event.clientX);
  };

  const startHandleDrag = (
    target: "start" | "end",
    event: React.PointerEvent<HTMLDivElement>
  ) => {
    if (disabled || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }
    event.stopPropagation();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
    }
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
        try {
          event.currentTarget.releasePointerCapture(event.pointerId);
        } catch {
        }
      }
      setDragTarget(null);
    }
  };

  const handleTrimKey = (
    target: "start" | "end",
    event: React.KeyboardEvent<HTMLDivElement>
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
        Math.max(
          0,
          Math.min(trimStartSec + delta, trimEndSec - MIN_TRIM_GAP)
        ).toFixed(2)
      );
      onTrimChange(next, trimEndSec);
      onSeek(next);
    } else {
      const next = Number(
        Math.min(
          safeDuration,
          Math.max(trimEndSec + delta, trimStartSec + MIN_TRIM_GAP)
        ).toFixed(2)
      );
      onTrimChange(trimStartSec, next);
      onSeek(next);
    }
  };

  return (
    <div className="space-y-2.5 border-t border-(--border-hairline) bg-(--surface-canvas) px-3.5 py-2.5 sm:space-y-2 sm:px-5">
      <div className="hidden items-center justify-between gap-3 sm:flex">
        <div className="flex items-center gap-1">
          <Tooltip label={t.jumpToStartLabel} shortcut="Home" side="top" disabled={disabled}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onSeek(trimStartSec)}
              aria-label={t.jumpToStartLabel}
              className="touch-icon-btn inline-flex h-7 w-7 items-center justify-center rounded-md text-(--ink-secondary) enabled:hover:bg-(--surface-recessed) enabled:hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-40"
            >
              <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </Tooltip>

          <Tooltip
            label={isPlaying ? t.pauseLabel : t.playLabel}
            shortcut="Space"
            side="top"
            disabled={disabled}
          >
            <button
              type="button"
              disabled={disabled}
              onClick={onTogglePlay}
              aria-label={isPlaying ? t.pauseLabel : t.playLabel}
              className="touch-icon-btn inline-flex h-7 w-7 items-center justify-center rounded-full bg-(--ink-primary) text-(--surface-canvas) enabled:hover:opacity-90 enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5 translate-x-px" aria-hidden="true" />
              )}
            </button>
          </Tooltip>

          <Tooltip label={t.stepBackLabel} shortcut="," side="top" disabled={disabled}>
            <button
              type="button"
              disabled={disabled}
              aria-label={t.stepBackLabel}
              {...desktopHoldBack.buttonProps}
              className="hold-step-btn no-select touch-icon-btn inline-flex h-7 w-7 items-center justify-center rounded-md text-(--ink-secondary) enabled:hover:bg-(--surface-recessed) enabled:hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </Tooltip>

          <Tooltip label={t.stepForwardLabel} shortcut="." side="top" disabled={disabled}>
            <button
              type="button"
              disabled={disabled}
              aria-label={t.stepForwardLabel}
              {...desktopHoldFwd.buttonProps}
              className="hold-step-btn no-select touch-icon-btn inline-flex h-7 w-7 items-center justify-center rounded-md text-(--ink-secondary) enabled:hover:bg-(--surface-recessed) enabled:hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </Tooltip>

          <Tooltip
            label={muted ? t.unmutePreviewLabel : t.mutePreviewLabel}
            shortcut="M"
            side="top"
            disabled={disabled}
          >
            <button
              type="button"
              disabled={disabled}
              onClick={onToggleMute}
              aria-label={muted ? t.unmutePreviewLabel : t.mutePreviewLabel}
              className={`touch-icon-btn inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                muted
                  ? "bg-(--accent-wash) text-(--accent)"
                  : "text-(--ink-secondary) enabled:hover:bg-(--surface-recessed) enabled:hover:text-(--ink-primary)"
              }`}
            >
              {muted ? (
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </Tooltip>

          <span className="font-mono-tech ml-1 text-xs text-(--ink-primary)">
            <span ref={desktopTimecodeRef}>{formatPreciseTime(currentTime)}</span>
            <span className="mx-1 text-(--ink-muted)">/</span>
            <span className="text-(--ink-secondary)">
              {formatPreciseTime(safeDuration)}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Tooltip label={t.setInLabel} shortcut="I" side="top" disabled={disabled}>
            <button
              type="button"
              disabled={disabled}
              onClick={onSetIn}
              aria-label={t.setInLabel}
              className="touch-icon-btn inline-flex h-7 w-7 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) enabled:hover:border-(--border-strong) enabled:hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowRightToLine className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </Tooltip>

          <Tooltip label={t.setOutLabel} shortcut="O" side="top" disabled={disabled}>
            <button
              type="button"
              disabled={disabled}
              onClick={onSetOut}
              aria-label={t.setOutLabel}
              className="touch-icon-btn inline-flex h-7 w-7 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) enabled:hover:border-(--border-strong) enabled:hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeftToLine className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </Tooltip>

          <Tooltip label={t.loopSelectionLabel} shortcut="L" side="top" disabled={disabled}>
            <button
              type="button"
              disabled={disabled}
              onClick={onToggleLoop}
              aria-label={t.loopSelectionLabel}
              aria-pressed={loopSelection}
              className={`touch-icon-btn inline-flex h-7 w-7 items-center justify-center rounded-md border transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                loopSelection
                  ? "border-(--accent) bg-(--accent-wash) text-(--accent)"
                  : "border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) enabled:hover:border-(--border-strong) enabled:hover:text-(--ink-primary)"
              }`}
            >
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </Tooltip>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono-tech text-[0.7rem] text-(--ink-secondary)">
            {formatDuration(trimStartSec)} → {formatDuration(trimEndSec)} ·{" "}
            <span className="text-(--ink-primary)">
              {formatDuration(selectedLen)}
            </span>
          </span>

          {isTrimmed ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onTrimChange(0, safeDuration)}
              className="group inline-flex items-center gap-1 text-[0.7rem] font-medium text-(--accent) enabled:hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw
                className="icon-nudge-ccw h-3 w-3"
                aria-hidden="true"
              />
              <span>{t.trimReset}</span>
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 sm:hidden">
        <span className="font-mono-tech text-xs text-(--ink-primary)">
          <span ref={mobileTimecodeRef}>{formatPreciseTime(currentTime)}</span>
          <span className="mx-1 text-(--ink-muted)">/</span>
          <span className="text-(--ink-secondary)">
            {formatPreciseTime(safeDuration)}
          </span>
        </span>

        <div className="flex items-center gap-2">
          <span className="font-mono-tech text-[0.7rem] text-(--ink-secondary)">
            {formatDuration(trimStartSec)} → {formatDuration(trimEndSec)}
          </span>
          {isTrimmed ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onTrimChange(0, safeDuration)}
              className="inline-flex items-center gap-1 text-[0.7rem] font-medium text-(--accent) disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>{t.resetViewLabel}</span>
            </button>
          ) : null}
        </div>
      </div>

      <div className="px-4 pt-0.5 pb-0.5 sm:px-3">
        <div
          aria-hidden="true"
          onPointerDown={handleTrackPointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`no-select relative mb-2.5 h-3.5 w-full touch-none ${
            disabled ? "cursor-not-allowed opacity-55" : "cursor-pointer"
          }`}
        >
          {rulerTicks.map((tick) =>
            tick.label !== null ? (
              <span
                key={tick.key}
                style={{ left: `${tick.pct}%` }}
                className={`font-mono-tech absolute top-0 text-[0.62rem]/none text-(--ink-muted) ${
                  tick.align === "center"
                    ? "-translate-x-1/2"
                    : tick.align === "end"
                      ? "-translate-x-full"
                      : ""
                }`}
              >
                {tick.label}
              </span>
            ) : (
              <span
                key={tick.key}
                style={{ left: `${tick.pct}%` }}
                className="absolute top-1.5 h-0.5 w-0.5 -translate-x-1/2 rounded-full bg-(--border-strong)"
              />
            )
          )}
        </div>

        <div
          ref={trackRef}
          role="group"
          aria-label={t.timelineTrimHint}
          onPointerDown={handleTrackPointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`no-select relative h-13 w-full touch-none sm:h-12 ${
            disabled ? "cursor-not-allowed" : "cursor-pointer"
          }`}
        >
          <div className="absolute inset-0 overflow-hidden rounded-sm bg-[#161513]">
            <div className="flex h-full w-full">
              {frames.map((src, idx) => (
                <div
                  key={idx}
                  className="relative h-full flex-1 overflow-hidden not-last:border-r not-last:border-black/25"
                >
                  {src ? (
                    <div
                      aria-hidden="true"
                      style={{ backgroundImage: `url(${src})` }}
                      className="h-full w-full bg-cover bg-center"
                    />
                  ) : (
                    <div className="h-full w-full bg-(--surface-recessed)/30" />
                  )}
                </div>
              ))}
            </div>

            <div
              aria-hidden="true"
              style={{ width: `${startPct}%` }}
              className="pointer-events-none absolute inset-y-0 left-0 bg-black/62"
            />
            <div
              aria-hidden="true"
              style={{ left: `${endPct}%`, right: 0 }}
              className="pointer-events-none absolute inset-y-0 bg-black/62"
            />
            <div
              aria-hidden="true"
              data-processing={disabled ? "true" : "false"}
              className="processing-veil processing-veil-timeline pointer-events-none absolute inset-0 z-1"
            />
          </div>

          <div
            aria-hidden="true"
            data-disabled={disabled ? "true" : "false"}
            style={{
              left: `${startPct}%`,
              width: `${Math.max(0, endPct - startPct)}%`,
            }}
            className="trim-frame-border pointer-events-none absolute inset-y-0 z-10 border-y-2"
          />

          {splitMarkers.map((marker) => (
            <div
              key={marker.part}
              style={{ left: `${marker.pct}%` }}
              className={`pointer-events-none absolute inset-y-0 z-15 transition-opacity ${
                disabled ? "opacity-45" : "opacity-100"
              }`}
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-px border-l border-dashed border-white/80 shadow-[0_0_3px_rgba(0,0,0,0.85)]"
              />
              <div className="pointer-events-auto absolute -top-2.5 left-[-4.5px]">
                <Tooltip
                  label={`${t.clipMarkerLabel(marker.part)} · ${formatDuration(marker.sec)}`}
                  side="top"
                  disabled={disabled}
                >
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`${t.clipMarkerLabel(marker.part)} · ${formatDuration(marker.sec)}`}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSeek(trimStartSec + marker.sec);
                    }}
                    className="flex h-3 w-2.5 items-start justify-center transition-transform enabled:hover:-translate-y-0.5 disabled:cursor-not-allowed"
                  >
                    <svg
                      width="9"
                      height="10"
                      viewBox="0 0 9 10"
                      fill="none"
                      aria-hidden="true"
                      className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]"
                    >
                      <path
                        d="M1 0.5H8C8.28 0.5 8.5 0.72 8.5 1V9L4.5 6.8L0.5 9V1C0.5 0.72 0.72 0.5 1 0.5Z"
                        fill="var(--ink-primary)"
                        stroke="var(--surface-canvas)"
                        strokeWidth="1"
                      />
                    </svg>
                  </button>
                </Tooltip>
              </div>
            </div>
          ))}

          <div
            ref={playheadRef}
            aria-hidden="true"
            data-hidden={disabled ? "true" : "false"}
            style={{ left: `${initialPlayheadPct}%` }}
            className="timeline-playhead pointer-events-none absolute inset-y-0 z-30 -ml-px will-change-[left]"
          >
            <svg
              width="11"
              height="9"
              viewBox="0 0 11 9"
              fill="none"
              className="absolute -top-2.5 left-[-4.5px] drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
            >
              <path
                d="M1 0H10C10.55 0 11 0.45 11 1V4.5L5.5 9L0 4.5V1C0 0.45 0.45 0 1 0Z"
                fill="var(--accent)"
              />
            </svg>
            <span className="block h-full w-0.5 bg-white shadow-[0_0_4px_rgba(0,0,0,0.9)]" />
          </div>

          <div
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-disabled={disabled}
            aria-label={t.trimStartLabel}
            aria-valuemin={0}
            aria-valuemax={Number((trimEndSec - MIN_TRIM_GAP).toFixed(1))}
            aria-valuenow={Number(trimStartSec.toFixed(1))}
            aria-valuetext={formatDuration(trimStartSec)}
            data-active={dragTarget === "start" ? "true" : "false"}
            data-disabled={disabled ? "true" : "false"}
            onPointerDown={(event) => startHandleDrag("start", event)}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={(event) => handleTrimKey("start", event)}
            style={{ left: `${startPct}%` }}
            className={`trim-handle-grip no-select touch-trim-handle absolute inset-y-0 z-20 flex w-3 -translate-x-full touch-none items-center justify-center rounded-l-md text-(--accent-ink) shadow-xs ${
              disabled ? "cursor-not-allowed" : "cursor-ew-resize"
            }`}
          >
            <span
              className={`h-4 w-0.5 rounded-full bg-current transition-opacity duration-200 ${
                disabled ? "opacity-75" : "opacity-100"
              }`}
            />
          </div>

          <div
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-disabled={disabled}
            aria-label={t.trimEndLabel}
            aria-valuemin={Number((trimStartSec + MIN_TRIM_GAP).toFixed(1))}
            aria-valuemax={Number(safeDuration.toFixed(1))}
            aria-valuenow={Number(trimEndSec.toFixed(1))}
            aria-valuetext={formatDuration(trimEndSec)}
            data-active={dragTarget === "end" ? "true" : "false"}
            data-disabled={disabled ? "true" : "false"}
            onPointerDown={(event) => startHandleDrag("end", event)}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={(event) => handleTrimKey("end", event)}
            style={{ left: `${endPct}%` }}
            className={`trim-handle-grip no-select touch-trim-handle absolute inset-y-0 z-20 flex w-3 touch-none items-center justify-center rounded-r-md text-(--accent-ink) shadow-xs ${
              disabled ? "cursor-not-allowed" : "cursor-ew-resize"
            }`}
          >
            <span
              className={`h-4 w-0.5 rounded-full bg-current transition-opacity duration-200 ${
                disabled ? "opacity-75" : "opacity-100"
              }`}
            />
          </div>
        </div>
      </div>

      <div className="space-y-2.5 pt-1 sm:hidden">
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSeek(trimStartSec)}
            aria-label={t.jumpToStartLabel}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-(--ink-secondary) enabled:active:bg-(--surface-recessed) disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SkipBack className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={disabled}
            aria-label={t.stepBackLabel}
            {...mobileHoldBack.buttonProps}
            className="hold-step-btn no-select inline-flex h-9 w-9 items-center justify-center rounded-full text-(--ink-secondary) disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={onTogglePlay}
            aria-label={isPlaying ? t.pauseLabel : t.playLabel}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-(--ink-primary) text-(--surface-canvas) enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 translate-x-px" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            disabled={disabled}
            aria-label={t.stepForwardLabel}
            {...mobileHoldFwd.buttonProps}
            className="hold-step-btn no-select inline-flex h-9 w-9 items-center justify-center rounded-full text-(--ink-secondary) disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={onToggleMute}
            aria-label={muted ? t.unmutePreviewLabel : t.mutePreviewLabel}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              muted
                ? "bg-(--accent-wash) text-(--accent)"
                : "text-(--ink-secondary) enabled:active:bg-(--surface-recessed)"
            }`}
          >
            {muted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={onSetIn}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-(--border-hairline) bg-(--surface-panel) text-xs font-medium text-(--ink-primary) enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowRightToLine
              className="h-3.5 w-3.5 text-(--ink-secondary)"
              aria-hidden="true"
            />
            <span>{t.setInLabel}</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={onSetOut}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-(--border-hairline) bg-(--surface-panel) text-xs font-medium text-(--ink-primary) enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowLeftToLine
              className="h-3.5 w-3.5 text-(--ink-secondary)"
              aria-hidden="true"
            />
            <span>{t.setOutLabel}</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={onToggleLoop}
            aria-pressed={loopSelection}
            className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${
              loopSelection
                ? "border-(--accent) bg-(--accent-wash) text-(--accent)"
                : "border-(--border-hairline) bg-(--surface-panel) text-(--ink-primary)"
            }`}
          >
            <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.loopSelectionLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
