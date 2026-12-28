"use client";

import type { CSSProperties } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Share2,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { EncodedSegment } from "@/lib/media/ffmpeg";
import type { Dictionary } from "@/lib/i18n";
import {
  formatBytes,
  formatDuration,
  type OrientationMode,
} from "@/lib/media/presets";
import {
  BeforeAfterStage,
  type PhotoViewMode,
} from "@/components/photo/BeforeAfterStage";
import { Tooltip } from "@/components/ui/Tooltip";

interface MediaLightboxProps {
  open: boolean;
  mediaKind: "photo" | "video";
  t: Dictionary;
  onClose: (resumeVideoSec?: number) => void;
  photoBeforeUrl?: string | null;
  photoAfterUrl?: string | null;
  photoWidth?: number;
  photoHeight?: number;
  photoOriginalBytes?: number;
  photoEncodedBytes?: number | null;
  photoDeltaPercent?: number | null;
  photoFormatLabel?: string;
  photoQualityUsed?: number | null;
  photoUpdating?: boolean;
  photoViewMode?: PhotoViewMode;
  onPhotoViewModeChange?: (mode: PhotoViewMode) => void;
  zoom?: number;
  pan?: { x: number; y: number };
  zoomPercentLabel?: string;
  onPanChange?: (next: { x: number; y: number }) => void;
  onZoomStep?: (delta: number) => void;
  onZoomChange?: (nextZoom: number) => void;
  onCycleZoom?: () => void;
  onResetViewport?: () => void;
  canShare?: boolean;
  onSharePhoto?: () => void;
  onDownloadPhoto?: () => void;
  videoSrc?: string | null;
  videoFilter?: string;
  videoOrientation?: OrientationMode;
  videoCropOffset?: number;
  videoInitialTime?: number;
  videoAutoPlay?: boolean;
  videoMuted?: boolean;
  onToggleVideoMute?: () => void;
  videoTrimStart?: number;
  videoTrimEnd?: number;
  videoDuration?: number;
  videoLoopSelection?: boolean;
  videoIsResult?: boolean;
  videoSegments?: EncodedSegment[];
  videoActiveClipIndex?: number;
  onSelectClip?: (index: number) => void;
  onShareVideo?: () => void;
  onDownloadVideo?: () => void;
}

const HUD_AUTO_HIDE_MS = 3000;

let cachedSupportsDisplayTransition: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (cachedSupportsDisplayTransition !== undefined) {
    return cachedSupportsDisplayTransition;
  }
  if (
    typeof window === "undefined" ||
    !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText =
    "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  void getComputedStyle(probe).display;
  probe.style.display = "none";
  cachedSupportsDisplayTransition = getComputedStyle(probe).display === "block";
  probe.remove();
  return cachedSupportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.CSS?.supports?.("overlay", "auto")) &&
    canTransitionDisplay()
  );
}

function releaseNativeFullscreenAndOrientation(): void {
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      unlock?: () => void;
    };
    orientation?.unlock?.();
  } catch {
  }
  if (typeof document !== "undefined" && document.fullscreenElement) {
    void document.exitFullscreen?.().catch(() => {});
  }
}

export function MediaLightbox({
  open,
  mediaKind,
  t,
  onClose,
  photoBeforeUrl = null,
  photoAfterUrl = null,
  photoWidth = 1,
  photoHeight = 1,
  photoOriginalBytes = 0,
  photoEncodedBytes = null,
  photoDeltaPercent = null,
  photoFormatLabel = "",
  photoQualityUsed = null,
  photoUpdating = false,
  photoViewMode = "split",
  onPhotoViewModeChange,
  zoom = 1,
  pan = { x: 0, y: 0 },
  zoomPercentLabel = "",
  onPanChange,
  onZoomStep,
  onZoomChange,
  onCycleZoom,
  onResetViewport,
  canShare = false,
  onSharePhoto,
  onDownloadPhoto,
  videoSrc = null,
  videoFilter = "none",
  videoOrientation = "auto",
  videoCropOffset = 0,
  videoInitialTime = 0,
  videoAutoPlay = false,
  videoMuted = false,
  onToggleVideoMute,
  videoTrimStart = 0,
  videoTrimEnd = 0,
  videoDuration = 0,
  videoLoopSelection = false,
  videoIsResult = false,
  videoSegments = [],
  videoActiveClipIndex = 0,
  onSelectClip,
  onShareVideo,
  onDownloadVideo,
}: MediaLightboxProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const hudTimerRef = useRef<number | null>(null);
  const hudHoveredRef = useRef(false);
  const videoTapRef = useRef<{
    x: number;
    y: number;
    pointerType: string;
  } | null>(null);
  const backdropPressedRef = useRef(false);
  const closingRef = useRef(false);
  const sawNativeFsRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [hudVisible, setHudVisible] = useState(true);
  const [videoDurationState, setVideoDurationState] = useState(0);

  const clearHudTimer = useCallback(() => {
    if (hudTimerRef.current !== null) {
      window.clearTimeout(hudTimerRef.current);
      hudTimerRef.current = null;
    }
  }, []);

  const scheduleHudHide = useCallback(
    (delayMs = HUD_AUTO_HIDE_MS) => {
      clearHudTimer();
      if (hudHoveredRef.current) {
        return;
      }
      hudTimerRef.current = window.setTimeout(() => {
        if (!hudHoveredRef.current) {
          setHudVisible(false);
        }
      }, delayMs);
    },
    [clearHudTimer]
  );

  const revealHud = useCallback(
    (autoHideAfter = true) => {
      setHudVisible(true);
      if (autoHideAfter) {
        scheduleHudHide();
      } else {
        clearHudTimer();
      }
    },
    [clearHudTimer, scheduleHudHide]
  );

  const hideHudNow = useCallback(() => {
    clearHudTimer();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("statushd:dismiss-tooltips"));
    }
    setHudVisible(false);
  }, [clearHudTimer]);

  const handlePhotoTap = useCallback(() => {
    if (hudVisible) {
      hideHudNow();
    } else {
      revealHud(true);
    }
  }, [hideHudNow, hudVisible, revealHud]);

  const requestClose = useCallback(async () => {
    if (closingRef.current) {
      return;
    }
    closingRef.current = true;
    clearHudTimer();

    const resumeTime =
      mediaKind === "video" ? videoElRef.current?.currentTime : undefined;

    if (videoElRef.current && !videoElRef.current.paused) {
      videoElRef.current.pause();
    }

    releaseNativeFullscreenAndOrientation();

    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      if (!supportsTopLayerExit()) {
        dialog.setAttribute("data-closing", "");
        const animations = dialog.getAnimations({ subtree: true });
        if (animations.length > 0) {
          await Promise.race([
            Promise.allSettled(animations.map((a) => a.finished)),
            new Promise((resolve) => window.setTimeout(resolve, 350)),
          ]);
        }
        dialog.removeAttribute("data-closing");
      }
      if (dialog.open) {
        dialog.close();
      }
    }

    closingRef.current = false;
    onClose(resumeTime);
  }, [clearHudTimer, mediaKind, onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (open) {
      closingRef.current = false;
      hudHoveredRef.current = false;
      sawNativeFsRef.current = Boolean(document.fullscreenElement);
      if (!dialog.open) {
        dialog.removeAttribute("data-closing");
        dialog.showModal();
      }
      scheduleHudHide(HUD_AUTO_HIDE_MS);
    } else if (dialog.open && !closingRef.current) {
      clearHudTimer();
      releaseNativeFullscreenAndOrientation();
      dialog.close();
    }
  }, [clearHudTimer, open, scheduleHudHide]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onFsChange = () => {
      if (document.fullscreenElement) {
        sawNativeFsRef.current = true;
      } else if (sawNativeFsRef.current && !closingRef.current) {
        sawNativeFsRef.current = false;
        void requestClose();
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, [open, requestClose]);

  const togglePlay = useCallback(() => {
    const el = videoElRef.current;
    if (!el) {
      return;
    }
    if (el.paused) {
      if (!videoIsResult && videoTrimEnd > videoTrimStart) {
        if (
          el.currentTime < videoTrimStart ||
          el.currentTime >= videoTrimEnd - 0.1
        ) {
          el.currentTime = videoTrimStart;
        }
      }
      void el.play().catch(() => {});
      revealHud(true);
    } else {
      el.pause();
      revealHud(false);
    }
  }, [revealHud, videoIsResult, videoTrimEnd, videoTrimStart]);

  const stepFrame = useCallback((deltaFrames: number) => {
    const el = videoElRef.current;
    if (!el) {
      return;
    }
    if (!el.paused) {
      el.pause();
    }
    const maxDur =
      Number.isFinite(el.duration) && el.duration > 0
        ? el.duration
        : videoDuration;
    const nextSec = Number(
      Math.max(0, Math.min(maxDur, el.currentTime + deltaFrames / 30)).toFixed(
        3
      )
    );
    el.currentTime = nextSec;
    setCurrentTime(nextSec);
  }, [videoDuration]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (inInput) {
        return;
      }
      const lower = event.key.toLowerCase();
      if (lower === "f") {
        event.preventDefault();
        void requestClose();
        return;
      }
      if (mediaKind === "video") {
        if (event.key === " ") {
          event.preventDefault();
          togglePlay();
        } else if (lower === "m") {
          event.preventDefault();
          onToggleVideoMute?.();
          revealHud(isPlaying);
        } else if (event.key === ",") {
          event.preventDefault();
          stepFrame(-1);
          revealHud(false);
        } else if (event.key === ".") {
          event.preventDefault();
          stepFrame(1);
          revealHud(false);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isPlaying,
    mediaKind,
    onToggleVideoMute,
    open,
    requestClose,
    revealHud,
    stepFrame,
    togglePlay,
  ]);

  useEffect(() => {
    return () => clearHudTimer();
  }, [clearHudTimer]);

  const effectiveDuration =
    videoDurationState > 0 ? videoDurationState : Math.max(0.1, videoDuration);
  const scrubPct = Math.max(
    0,
    Math.min(100, (currentTime / effectiveDuration) * 100)
  );
  const photoViewIndex =
    photoViewMode === "split" ? 0 : photoViewMode === "result" ? 1 : 2;
  const hasTopHud =
    (mediaKind === "photo" && Boolean(onPhotoViewModeChange)) ||
    (mediaKind === "video" &&
      videoIsResult &&
      videoSegments.length > 1 &&
      Boolean(onSelectClip));
  const useVideoCropFrame =
    mediaKind === "video" && !videoIsResult && videoOrientation !== "auto";
  const videoCropRatio = videoOrientation === "portrait" ? 9 / 16 : 16 / 9;
  const videoCropPosPct =
    (Math.max(-100, Math.min(100, videoCropOffset)) + 100) / 2;

  return (
    <dialog
      ref={dialogRef}
      aria-label={t.fullscreenEnterLabel}
      onCancel={(event) => {
        event.preventDefault();
        void requestClose();
      }}
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse" || hudHoveredRef.current) {
          return;
        }
        const dxFromCenter = Math.abs(event.clientX - window.innerWidth / 2);
        const inBottomDockZone =
          event.clientY >= window.innerHeight - 108 &&
          dxFromCenter <= Math.min(340, window.innerWidth * 0.44);
        const inTopDockZone =
          hasTopHud &&
          event.clientY <= 84 &&
          dxFromCenter <= Math.min(280, window.innerWidth * 0.4);
        if (inBottomDockZone || inTopDockZone) {
          revealHud(true);
        }
      }}
      className="media-lightbox fixed inset-0 m-0 h-dvh w-screen max-h-none max-w-none overflow-hidden border-0 bg-transparent p-0 text-(--ink-primary)"
    >
      {open ? (
        <div
          onPointerDown={(event) => {
            backdropPressedRef.current = event.target === event.currentTarget;
          }}
          onPointerUp={(event) => {
            if (
              backdropPressedRef.current &&
              event.target === event.currentTarget
            ) {
              void requestClose();
            }
            backdropPressedRef.current = false;
          }}
          className="lightbox-veil relative flex h-full w-full items-center justify-center"
        >
          {hasTopHud ? (
            <div
              data-hidden={!hudVisible ? "true" : "false"}
              className="lightbox-hud-top pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-center gap-2 px-4 pt-4 sm:px-6"
            >
              <div
                onPointerEnter={() => {
                  hudHoveredRef.current = true;
                  clearHudTimer();
                }}
                onPointerLeave={() => {
                  hudHoveredRef.current = false;
                  scheduleHudHide();
                }}
                className={`flex flex-wrap items-center justify-center gap-2 ${
                  hudVisible ? "pointer-events-auto" : "pointer-events-none"
                }`}
              >
                {mediaKind === "photo" && onPhotoViewModeChange ? (
                  <div className="lightbox-glass segment-track grid-cols-3 rounded-full p-0.5 shadow-sm">
                    <span
                      aria-hidden="true"
                      className="segment-pill-indicator"
                      style={{
                        width: "calc((100% - 4px) / 3)",
                        transform: `translateX(${photoViewIndex * 100}%)`,
                      }}
                    />
                    {(["split", "result", "original"] as const).map((mode) => (
                      <label
                        key={mode}
                        className="segment-option flex cursor-pointer items-center justify-center rounded-full px-3 py-1 text-xs font-medium text-(--ink-secondary) hover:text-(--ink-primary)"
                      >
                        <input
                          type="radio"
                          name="lightbox-photo-view"
                          value={mode}
                          checked={photoViewMode === mode}
                          onChange={() => onPhotoViewModeChange(mode)}
                          className="sr-only"
                        />
                        <span>
                          {mode === "split"
                            ? t.stageSplit
                            : mode === "result"
                              ? t.stageResult
                              : t.stageOriginal}
                        </span>
                      </label>
                    ))}
                  </div>
                ) : null}

                {mediaKind === "photo" && photoWidth > 1 && photoQualityUsed ? (
                  <span className="lightbox-glass font-mono-tech hidden rounded-full px-3 py-1.5 text-[0.7rem] text-(--ink-secondary) shadow-sm sm:inline-flex">
                    {photoWidth}×{photoHeight} · {photoFormatLabel} Q
                    {photoQualityUsed}
                  </span>
                ) : null}

                {mediaKind === "video" &&
                videoIsResult &&
                videoSegments.length > 1 &&
                onSelectClip ? (
                  <div className="lightbox-glass flex items-center gap-1 rounded-full p-1 shadow-sm">
                    {videoSegments.map((seg, idx) => (
                      <button
                        key={seg.fileName}
                        type="button"
                        onClick={() => onSelectClip(idx)}
                        className={`font-mono-tech rounded-full px-2.5 py-1 text-[0.72rem] font-medium ${
                          idx === videoActiveClipIndex
                            ? "bg-(--ink-primary) text-(--surface-canvas)"
                            : "text-(--ink-secondary) hover:text-(--ink-primary)"
                        }`}
                      >
                        {t.partLabel(idx + 1, videoSegments.length)}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}

          {mediaKind === "photo" && photoBeforeUrl ? (
            <BeforeAfterStage
              beforeUrl={photoBeforeUrl}
              afterUrl={photoAfterUrl}
              width={photoWidth}
              height={photoHeight}
              beforeLabel={t.beforeLabel}
              afterLabel={t.afterLabel}
              updatingLabel={photoUpdating ? t.updatingPreview : null}
              viewMode={photoViewMode}
              zoom={zoom}
              pan={pan}
              expanded
              hudVisible={hudVisible}
              onPanChange={(next) => onPanChange?.(next)}
              onZoomStep={(delta) => onZoomStep?.(delta)}
              onZoomChange={(next) => onZoomChange?.(next)}
              onCleanTap={handlePhotoTap}
            />
          ) : mediaKind === "video" && videoSrc ? (
            <div
              style={
                useVideoCropFrame
                  ? ({ "--crop-ratio": String(videoCropRatio) } as CSSProperties)
                  : undefined
              }
              className={
                useVideoCropFrame
                  ? "video-crop-lightbox relative overflow-hidden bg-[#0e0d0c] shadow-2xl"
                  : "contents"
              }
            >
              <video
                ref={videoElRef}
                key={videoSrc}
                src={videoSrc}
                muted={videoMuted}
                playsInline
                preload="metadata"
                onPointerDown={(event) => {
                  if (event.pointerType === "mouse" && event.button !== 0) {
                    return;
                  }
                  videoTapRef.current = {
                    x: event.clientX,
                    y: event.clientY,
                    pointerType: event.pointerType,
                  };
                }}
                onPointerUp={(event) => {
                  const start = videoTapRef.current;
                  videoTapRef.current = null;
                  if (!start) {
                    return;
                  }
                  if (
                    Math.hypot(
                      event.clientX - start.x,
                      event.clientY - start.y
                    ) > 8
                  ) {
                    return;
                  }
                  if (!hudVisible) {
                    revealHud(true);
                    return;
                  }
                  if (start.pointerType === "touch") {
                    hideHudNow();
                  } else {
                    togglePlay();
                  }
                }}
                onPlay={() => {
                  setIsPlaying(true);
                  scheduleHudHide(HUD_AUTO_HIDE_MS);
                }}
                onPause={() => {
                  setIsPlaying(false);
                  scheduleHudHide(HUD_AUTO_HIDE_MS);
                }}
                onLoadedMetadata={(event) => {
                  const el = event.currentTarget;
                  if (Number.isFinite(el.duration) && el.duration > 0) {
                    setVideoDurationState(el.duration);
                    const clamped = Math.max(
                      0,
                      Math.min(videoInitialTime, el.duration)
                    );
                    el.currentTime = clamped;
                    setCurrentTime(clamped);
                  }
                  if (videoAutoPlay) {
                    void el.play().catch(() => {});
                  }
                }}
                onTimeUpdate={(event) => {
                  const cur = event.currentTarget.currentTime;
                  setCurrentTime(cur);
                  if (
                    !videoIsResult &&
                    !event.currentTarget.paused &&
                    videoTrimEnd > videoTrimStart &&
                    cur >= videoTrimEnd
                  ) {
                    if (videoLoopSelection) {
                      event.currentTarget.currentTime = videoTrimStart;
                      setCurrentTime(videoTrimStart);
                    } else {
                      event.currentTarget.pause();
                      event.currentTarget.currentTime = videoTrimStart;
                      setCurrentTime(videoTrimStart);
                    }
                  }
                }}
                style={{
                  objectPosition: useVideoCropFrame
                    ? `${videoCropPosPct}% ${videoCropPosPct}%`
                    : undefined,
                  filter:
                    !videoIsResult && videoFilter !== "none"
                      ? videoFilter
                      : undefined,
                }}
                className={
                  useVideoCropFrame
                    ? "absolute inset-0 h-full w-full cursor-pointer object-cover"
                    : "max-h-dvh max-w-screen h-auto w-auto cursor-pointer object-contain shadow-2xl"
                }
              />
            </div>
          ) : null}

          {mediaKind === "photo" ? (
            <div
              data-hidden={!hudVisible ? "true" : "false"}
              className="lightbox-hud-bottom safe-bottom pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-4"
            >
              <div
                onPointerEnter={() => {
                  hudHoveredRef.current = true;
                  clearHudTimer();
                }}
                onPointerLeave={() => {
                  hudHoveredRef.current = false;
                  scheduleHudHide();
                }}
                className={`lightbox-glass flex flex-wrap items-center justify-center gap-2 rounded-full px-3 py-1.5 shadow-md sm:gap-3 sm:px-4 ${
                  hudVisible ? "pointer-events-auto" : "pointer-events-none"
                }`}
              >
                {photoOriginalBytes > 0 ? (
                  <div className="font-mono-tech hidden items-center gap-1.5 text-xs sm:flex">
                    <span className="text-(--ink-secondary)">
                      {formatBytes(photoOriginalBytes)}
                    </span>
                    <span aria-hidden="true" className="text-(--ink-muted)">
                      →
                    </span>
                    <span className="font-semibold text-(--ink-primary)">
                      {photoEncodedBytes !== null
                        ? formatBytes(photoEncodedBytes)
                        : "..."}
                    </span>
                    {photoDeltaPercent !== null ? (
                      <span
                        className={`rounded-sm px-1.5 py-0.5 text-[0.7rem] font-semibold ${
                          photoDeltaPercent <= 0
                            ? "bg-(--delta-positive-bg) text-(--delta-positive)"
                            : "bg-(--surface-recessed) text-(--ink-secondary)"
                        }`}
                      >
                        {photoDeltaPercent <= 0
                          ? `↓${Math.abs(photoDeltaPercent)}%`
                          : `+${photoDeltaPercent}%`}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                <div className="flex items-center gap-0.5">
                  <Tooltip
                    label={t.zoomOutLabel}
                    side="top"
                    disabled={zoom <= 1.001}
                  >
                    <button
                      type="button"
                      disabled={zoom <= 1.001}
                      onClick={() => onZoomStep?.(-0.5)}
                      aria-label={t.zoomOutLabel}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full text-(--ink-secondary) hover:bg-(--surface-recessed) hover:text-(--ink-primary) disabled:opacity-35"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </Tooltip>

                  <Tooltip label={t.shortcutCycleZoom} side="top">
                    <button
                      type="button"
                      onClick={() => onCycleZoom?.()}
                      className="font-mono-tech min-w-11 rounded-full px-2 py-0.5 text-xs font-medium text-(--ink-primary) hover:bg-(--surface-recessed)"
                    >
                      {zoomPercentLabel}
                    </button>
                  </Tooltip>

                  <Tooltip
                    label={t.zoomInLabel}
                    side="top"
                    disabled={zoom >= 4}
                  >
                    <button
                      type="button"
                      disabled={zoom >= 4}
                      onClick={() => onZoomStep?.(0.5)}
                      aria-label={t.zoomInLabel}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full text-(--ink-secondary) hover:bg-(--surface-recessed) hover:text-(--ink-primary) disabled:opacity-35"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </Tooltip>

                  {zoom > 1.001 ? (
                    <Tooltip label={t.resetViewLabel} shortcut="0" side="top">
                      <button
                        type="button"
                        onClick={() => onResetViewport?.()}
                        aria-label={t.resetViewLabel}
                        className="group inline-flex h-7 w-7 items-center justify-center rounded-full text-(--accent) hover:bg-(--surface-recessed)"
                      >
                        <RotateCcw
                          className="icon-nudge-ccw h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </button>
                    </Tooltip>
                  ) : null}
                </div>

                {canShare && onSharePhoto ? (
                  <button
                    type="button"
                    onClick={onSharePhoto}
                    className="inline-flex items-center gap-1.5 rounded-full border border-(--border-hairline) px-3 py-1 text-xs font-medium text-(--ink-primary) hover:border-(--border-strong)"
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.shareButton}</span>
                  </button>
                ) : null}

                {onDownloadPhoto ? (
                  <button
                    type="button"
                    disabled={photoEncodedBytes === null || photoUpdating}
                    onClick={onDownloadPhoto}
                    className="group inline-flex items-center gap-1.5 rounded-full bg-(--ink-primary) px-3.5 py-1 text-xs font-medium text-(--surface-canvas) hover:opacity-90 disabled:opacity-45"
                  >
                    <Download
                      className="icon-nudge-down h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                    <span>{t.downloadPhotoButton}</span>
                  </button>
                ) : null}

                <span
                  aria-hidden="true"
                  className="h-4 w-px bg-(--border-hairline)"
                />

                <Tooltip label={t.fullscreenExitLabel} shortcut="Esc" side="top">
                  <button
                    type="button"
                    autoFocus
                    onClick={() => void requestClose()}
                    aria-label={t.fullscreenExitLabel}
                    className="group inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-(--ink-secondary) hover:bg-(--surface-recessed) hover:text-(--ink-primary)"
                  >
                    <Minimize2
                      className="icon-expand h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                  </button>
                </Tooltip>
              </div>
            </div>
          ) : (
            <div
              data-hidden={!hudVisible ? "true" : "false"}
              className="lightbox-hud-bottom safe-bottom pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-4"
            >
              <div
                onPointerEnter={() => {
                  hudHoveredRef.current = true;
                  clearHudTimer();
                }}
                onPointerLeave={() => {
                  hudHoveredRef.current = false;
                  scheduleHudHide();
                }}
                className={`lightbox-glass flex w-full max-w-xl items-center gap-2 rounded-full px-3 py-2 shadow-md sm:gap-2.5 sm:px-3.5 ${
                  hudVisible ? "pointer-events-auto" : "pointer-events-none"
                }`}
              >
                <Tooltip
                  label={isPlaying ? t.pauseLabel : t.playLabel}
                  shortcut="Space"
                  side="top"
                >
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? t.pauseLabel : t.playLabel}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-(--ink-primary) text-(--surface-canvas) active:scale-95"
                  >
                    {isPlaying ? (
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Play
                        className="h-3.5 w-3.5 translate-x-px"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </Tooltip>

                <span className="font-mono-tech shrink-0 text-[0.72rem] text-(--ink-primary)">
                  {formatDuration(currentTime)}
                </span>

                <div className="range-wrap flex-1">
                  <span aria-hidden="true" className="range-track-bg" />
                  <span
                    aria-hidden="true"
                    className="range-active-fill"
                    style={{ left: "0%", width: `${scrubPct}%` }}
                  />
                  <input
                    type="range"
                    min={0}
                    max={effectiveDuration}
                    step={0.05}
                    value={Math.min(currentTime, effectiveDuration)}
                    aria-label={t.timelineTrimHint}
                    data-neutral="false"
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      setCurrentTime(next);
                      if (videoElRef.current) {
                        videoElRef.current.currentTime = next;
                      }
                    }}
                    className="hd-range"
                  />
                </div>

                <span className="font-mono-tech shrink-0 text-[0.72rem] text-(--ink-secondary)">
                  {formatDuration(effectiveDuration)}
                </span>

                <Tooltip
                  label={
                    videoMuted ? t.unmutePreviewLabel : t.mutePreviewLabel
                  }
                  shortcut="M"
                  side="top"
                >
                  <button
                    type="button"
                    onClick={() => onToggleVideoMute?.()}
                    aria-label={
                      videoMuted ? t.unmutePreviewLabel : t.mutePreviewLabel
                    }
                    aria-pressed={videoMuted}
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                      videoMuted
                        ? "bg-(--accent-wash) text-(--accent)"
                        : "text-(--ink-secondary) hover:bg-(--surface-recessed) hover:text-(--ink-primary)"
                    }`}
                  >
                    {videoMuted ? (
                      <VolumeX className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </Tooltip>

                {videoIsResult && canShare && onShareVideo ? (
                  <Tooltip label={t.shareButton} side="top">
                    <button
                      type="button"
                      onClick={onShareVideo}
                      aria-label={t.shareButton}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-(--border-hairline) text-(--ink-primary) hover:border-(--border-strong)"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </Tooltip>
                ) : null}

                {videoIsResult && onDownloadVideo ? (
                  <button
                    type="button"
                    onClick={onDownloadVideo}
                    aria-label={t.downloadButton}
                    className="group inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-(--ink-primary) px-3 text-xs font-medium text-(--surface-canvas) hover:opacity-90"
                  >
                    <Download
                      className="icon-nudge-down h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                    <span className="hidden sm:inline">{t.downloadButton}</span>
                  </button>
                ) : null}

                <span
                  aria-hidden="true"
                  className="h-4 w-px shrink-0 bg-(--border-hairline)"
                />

                <Tooltip label={t.fullscreenExitLabel} shortcut="Esc" side="top">
                  <button
                    type="button"
                    autoFocus
                    onClick={() => void requestClose()}
                    aria-label={t.fullscreenExitLabel}
                    className="group inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-(--ink-secondary) hover:bg-(--surface-recessed) hover:text-(--ink-primary)"
                  >
                    <Minimize2
                      className="icon-expand h-4 w-4"
                      aria-hidden="true"
                    />
                  </button>
                </Tooltip>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </dialog>
  );
}
