"use client";

import type { CSSProperties } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  Minimize2,
  Pause,
  Play,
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
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { TactileRangeTrack } from "@/components/ui/SliderRows";
import { Tooltip } from "@/components/ui/Tooltip";
import { ZoomPopover } from "@/components/ui/ZoomPopover";
import { ClipStrip } from "@/components/video/ClipStrip";

interface MediaLightboxProps {
  open: boolean;
  mediaKind: "photo" | "video";
  t: Dictionary;
  onClose: (resumeVideoSec?: number) => void;
  photoBeforeUrl?: string | null;
  photoAfterUrl?: string | null;
  photoWidth?: number;
  photoHeight?: number;
  photoDisplayRatio?: number;
  photoObjectPosition?: string;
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
  onSharePhoto?: () => void;
  onDownloadPhoto?: () => void;
  videoSrc?: string | null;
  videoFilter?: string;
  videoOrientation?: OrientationMode;
  videoCropOffset?: number;
  videoDisplayRatio?: number;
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
const EXIT_DURATION_MS = 240;

export function MediaLightbox({
  open,
  mediaKind,
  t,
  onClose,
  photoBeforeUrl = null,
  photoAfterUrl = null,
  photoWidth = 1,
  photoHeight = 1,
  photoDisplayRatio,
  photoObjectPosition,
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
  onSharePhoto,
  onDownloadPhoto,
  videoSrc = null,
  videoFilter = "none",
  videoOrientation = "auto",
  videoCropOffset = 0,
  videoDisplayRatio,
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
  const veilRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const hudTimerRef = useRef<number | null>(null);
  const hudHoveredRef = useRef(false);
  const zoomPopoverOpenRef = useRef(false);
  const videoTapRef = useRef<{
    x: number;
    y: number;
    pointerType: string;
  } | null>(null);
  const backdropPressedRef = useRef(false);
  const closingRef = useRef(false);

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
      if (hudHoveredRef.current || zoomPopoverOpenRef.current) {
        return;
      }
      hudTimerRef.current = window.setTimeout(() => {
        if (!hudHoveredRef.current && !zoomPopoverOpenRef.current) {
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
    if (zoomPopoverOpenRef.current) {
      return;
    }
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
    zoomPopoverOpenRef.current = false;
    clearHudTimer();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("statushd:dismiss-tooltips"));
    }

    const resumeTime =
      mediaKind === "video" ? videoElRef.current?.currentTime : undefined;

    if (videoElRef.current && !videoElRef.current.paused) {
      videoElRef.current.pause();
    }

    if (typeof document !== "undefined" && document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    }

    const dialog = dialogRef.current;
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (dialog && dialog.open) {
      dialog.setAttribute("data-closing", "true");
      veilRef.current?.setAttribute("data-state", "closed");
      shellRef.current?.setAttribute("data-state", "closed");

      if (!reducedMotion) {
        await new Promise((resolve) =>
          window.setTimeout(resolve, EXIT_DURATION_MS)
        );
      }

      dialog.removeAttribute("data-closing");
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
      zoomPopoverOpenRef.current = false;
      if (!dialog.open) {
        dialog.removeAttribute("data-closing");
        dialog.showModal();
      }

      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          veilRef.current?.setAttribute("data-state", "open");
          shellRef.current?.setAttribute("data-state", "open");
        });
      });

      scheduleHudHide(HUD_AUTO_HIDE_MS);
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    if (dialog.open && !closingRef.current) {
      clearHudTimer();
      veilRef.current?.setAttribute("data-state", "closed");
      shellRef.current?.setAttribute("data-state", "closed");
      dialog.close();
    }
  }, [clearHudTimer, open, scheduleHudHide]);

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

  const stepFrame = useCallback(
    (deltaFrames: number) => {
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
    },
    [videoDuration]
  );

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
      if (mediaKind === "photo") {
        if (event.key === "0") {
          event.preventDefault();
          onZoomChange?.(1);
          onPanChange?.({ x: 0, y: 0 });
        } else if (event.key === "+" || event.key === "=") {
          event.preventDefault();
          onZoomStep?.(0.25);
        } else if (event.key === "-") {
          event.preventDefault();
          onZoomStep?.(-0.25);
        }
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
    onPanChange,
    onToggleVideoMute,
    onZoomChange,
    onZoomStep,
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
  const hasTopHud =
    (mediaKind === "photo" && Boolean(onPhotoViewModeChange)) ||
    (mediaKind === "video" &&
      videoIsResult &&
      videoSegments.length > 1 &&
      Boolean(onSelectClip));
  const useVideoCropFrame =
    mediaKind === "video" && !videoIsResult && videoOrientation !== "auto";
  const videoCropRatio = videoOrientation === "portrait" ? 9 / 16 : 16 / 9;
  const resolvedVideoRatio =
    videoDisplayRatio && Number.isFinite(videoDisplayRatio) && videoDisplayRatio > 0
      ? videoDisplayRatio
      : useVideoCropFrame
        ? videoCropRatio
        : 16 / 9;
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
        <div className="relative h-full w-full">
          <div
            ref={veilRef}
            data-state="closed"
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
            className="lightbox-veil fixed inset-0 z-0"
          />

          <div
            ref={shellRef}
            data-state="closed"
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
            className="lightbox-stage-shell relative z-10 flex h-full w-full items-center justify-center"
          >
            {hasTopHud ? (
              <div
                data-hidden={!hudVisible ? "true" : "false"}
                className="lightbox-hud-top pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-center gap-2 px-4 pt-4 sm:px-6"
              >
                <div
                  data-lightbox-top-hud=""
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
                    <SegmentedControl
                      name="lightbox-photo-view"
                      ariaLabel={t.mediaPhotoLabel}
                      options={[
                        { value: "split" as const, label: t.stageSplit },
                        { value: "result" as const, label: t.stageResult },
                        { value: "original" as const, label: t.stageOriginal },
                      ]}
                      value={photoViewMode}
                      shape="pill"
                      surface="glass"
                      size="sm"
                      fullWidth={false}
                      optionClassName="px-3.5 text-xs font-medium"
                      onChange={onPhotoViewModeChange}
                    />
                  ) : null}

                  {mediaKind === "photo" && photoWidth > 1 && photoQualityUsed ? (
                    <span className="liquid-glass font-mono-tech hidden rounded-full px-3 py-1.5 text-[0.7rem] text-(--ink-secondary) sm:inline-flex">
                      {photoWidth}×{photoHeight} · {photoFormatLabel} Q
                      {photoQualityUsed}
                    </span>
                  ) : null}

                  {mediaKind === "video" &&
                  videoIsResult &&
                  videoSegments.length > 1 &&
                  onSelectClip ? (
                    <ClipStrip
                      segments={videoSegments}
                      activeIndex={videoActiveClipIndex}
                      variant="lightbox"
                      partLabel={t.partLabel}
                      onSelect={onSelectClip}
                    />
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="lightbox-media-frame flex items-center justify-center">
              {mediaKind === "photo" && photoBeforeUrl ? (
                <BeforeAfterStage
                  beforeUrl={photoBeforeUrl}
                  afterUrl={photoAfterUrl}
                  width={photoWidth}
                  height={photoHeight}
                  displayRatio={photoDisplayRatio}
                  objectPosition={photoObjectPosition}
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
                    { "--crop-ratio": String(resolvedVideoRatio) } as CSSProperties
                  }
                  className="video-crop-lightbox relative overflow-hidden bg-[#0e0d0c] shadow-2xl"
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
                    onEnded={(event) => {
                      if (!videoIsResult) {
                        if (videoLoopSelection) {
                          event.currentTarget.currentTime = videoTrimStart;
                          setCurrentTime(videoTrimStart);
                          void event.currentTarget.play().catch(() => {});
                        } else {
                          event.currentTarget.currentTime = videoTrimStart;
                          setCurrentTime(videoTrimStart);
                          setIsPlaying(false);
                          revealHud(false);
                        }
                      }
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
                    className={`absolute inset-0 h-full w-full cursor-pointer ${
                      !videoIsResult ? "object-cover" : "object-contain"
                    }`}
                  />
                </div>
              ) : null}
            </div>

            {mediaKind === "photo" ? (
              <div
                data-hidden={!hudVisible ? "true" : "false"}
                className="lightbox-hud-bottom safe-bottom pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-3 sm:px-4"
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
                  className={`liquid-glass flex max-w-full items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 sm:gap-2.5 sm:px-4 ${
                    hudVisible ? "pointer-events-auto" : "pointer-events-none"
                  }`}
                >
                  {photoOriginalBytes > 0 ? (
                    <div className="font-mono-tech hidden items-center gap-1.5 text-xs whitespace-nowrap sm:flex">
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

                  {onSharePhoto ? (
                    <Tooltip
                      label={t.shareButton}
                      side="top"
                      compactOnly
                      disabled={photoEncodedBytes === null || photoUpdating}
                    >
                      <button
                        type="button"
                        disabled={photoEncodedBytes === null || photoUpdating}
                        onClick={onSharePhoto}
                        aria-label={t.shareButton}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-full text-xs font-medium text-(--ink-primary) enabled:hover:bg-(--surface-recessed) disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto sm:px-2.5"
                      >
                        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">{t.shareButton}</span>
                      </button>
                    </Tooltip>
                  ) : null}

                  <ZoomPopover
                    t={t}
                    zoom={zoom}
                    zoomLabel={zoomPercentLabel}
                    variant="lightbox"
                    onZoomStep={(delta) => onZoomStep?.(delta)}
                    onZoomChange={(next) => onZoomChange?.(next)}
                    onOpenChange={(isOpen) => {
                      zoomPopoverOpenRef.current = isOpen;
                      if (isOpen) {
                        revealHud(false);
                      } else {
                        scheduleHudHide();
                      }
                    }}
                  />

                  {onDownloadPhoto ? (
                    <button
                      type="button"
                      disabled={photoEncodedBytes === null || photoUpdating}
                      onClick={onDownloadPhoto}
                      className="group inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-(--ink-primary) px-3.5 text-xs font-medium whitespace-nowrap text-(--surface-canvas) enabled:hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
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
                    className="h-4 w-px shrink-0 bg-(--border-hairline)"
                  />

                  <Tooltip
                    label={t.fullscreenExitLabel}
                    shortcut="Esc"
                    side="top"
                  >
                    <button
                      type="button"
                      autoFocus
                      onClick={() => void requestClose()}
                      aria-label={t.fullscreenExitLabel}
                      className="group inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-(--ink-secondary) hover:bg-(--surface-recessed) hover:text-(--ink-primary)"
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
                className="lightbox-hud-bottom safe-bottom pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-3 sm:px-4"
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
                  className={`liquid-glass flex w-full max-w-xl items-center gap-2 rounded-full px-3 py-2 sm:gap-2.5 sm:px-3.5 ${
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

                  <TactileRangeTrack
                    ariaLabel={t.timelineTrimHint}
                    value={Math.min(currentTime, effectiveDuration)}
                    min={0}
                    max={effectiveDuration}
                    step={0.05}
                    material="glass"
                    ariaValueText={formatDuration(currentTime)}
                    disabled={false}
                    className="flex-1"
                    onChange={(next) => {
                      setCurrentTime(next);
                      if (videoElRef.current) {
                        videoElRef.current.currentTime = next;
                      }
                    }}
                  />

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

                  {videoIsResult && onShareVideo ? (
                    <Tooltip label={t.shareButton} side="top">
                      <button
                        type="button"
                        onClick={onShareVideo}
                        aria-label={t.shareButton}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-(--ink-primary) hover:bg-(--surface-recessed)"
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
                      <span className="hidden sm:inline">
                        {t.downloadButton}
                      </span>
                    </button>
                  ) : null}

                  <span
                    aria-hidden="true"
                    className="h-4 w-px shrink-0 bg-(--border-hairline)"
                  />

                  <Tooltip
                    label={t.fullscreenExitLabel}
                    shortcut="Esc"
                    side="top"
                  >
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
        </div>
      ) : null}
    </dialog>
  );
}
