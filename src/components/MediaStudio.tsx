"use client";

import type { CSSProperties } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Download,
  Film,
  FlipHorizontal2,
  Image as ImageIcon,
  Info,
  Maximize2,
  Minus,
  Plus,
  Redo2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import {
  encodeVideoForWhatsApp,
  readVideoMetadata,
  resetFfmpegEngine,
  type EncodedSegment,
  type EncodeProgress,
} from "@/lib/ffmpeg";
import { DICTIONARIES, saveLocalePreference, type Locale } from "@/lib/i18n";
import {
  getPhotoPresetDefaults,
  optimizePhotoForWhatsApp,
  readPhotoMetadata,
  type EncodedPhoto,
  type PhotoAdvancedSettings,
  type PhotoMetadata,
  type PhotoRotation,
} from "@/lib/photo";
import {
  buildVideoPreviewCssFilter,
  formatBytes,
  formatDuration,
  getPresetDefaults,
  planSegments,
  type AdvancedSettings,
  type OrientationMode,
  type PresetId,
  type SplitDuration,
  type VideoMetadata,
} from "@/lib/presets";
import { BeforeAfterStage, type PhotoViewMode } from "./BeforeAfterStage";
import { MediaLightbox } from "./MediaLightbox";
import { OutputList } from "./OutputList";
import { PresetSelector } from "./PresetSelector";
import { Tooltip } from "./Tooltip";
import { VideoTimeline } from "./VideoTimeline";

interface MediaStudioProps {
  initialLocale: Locale;
  whatsappEnabled: boolean;
}

type MediaKind = "photo" | "video";

interface PhotoSnapshot {
  presetId: PresetId;
  orientation: OrientationMode;
  advanced: PhotoAdvancedSettings;
}

const ZOOM_PRESETS = [1, 1.5, 2, 3] as const;
const MAX_HISTORY = 30;
const MIN_TRIM_GAP = 0.5;
const VIDEO_MEMORY_BUFFER_LIMIT_BYTES = 30 * 1024 * 1024;

async function snapshotFileToMemory(file: File, fallbackType: string): Promise<File> {
  const bytes = await file.arrayBuffer();
  return new File([bytes], file.name, {
    type: file.type || fallbackType,
    lastModified: file.lastModified,
  });
}

function isFileAccessExpiredError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === "NotReadableError") {
    return true;
  }
  if (error instanceof Error) {
    return /NotReadableError|permission|could not be read/i.test(
      `${error.name} ${error.message}`
    );
  }
  return false;
}

function revokeEncodedPhotoUrls(photo: EncodedPhoto | null): void {
  if (!photo) {
    return;
  }
  URL.revokeObjectURL(photo.objectUrl);
  if (photo.transformedBeforeUrl) {
    URL.revokeObjectURL(photo.transformedBeforeUrl);
  }
}

function BrandMark({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle
        cx="16"
        cy="16"
        r="12.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="60 19"
        transform="rotate(-118 16 16)"
      />
      <circle
        cx="16"
        cy="16"
        r="12.5"
        stroke="var(--accent)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="13 66"
        transform="rotate(-17 16 16)"
      />
      <path d="M13 11.2L21.6 16L13 20.8V11.2Z" fill="var(--accent)" />
    </svg>
  );
}

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1Z" />
    </svg>
  );
}

function detectMediaKind(file: File): MediaKind | null {
  if (file.type.startsWith("image/")) {
    return "photo";
  }
  if (file.type.startsWith("video/")) {
    return "video";
  }
  const lower = file.name.toLowerCase();
  if (/\.(jpe?g|png|webp|avif|bmp)$/.test(lower)) {
    return "photo";
  }
  if (/\.(mp4|mov|webm|m4v|mkv)$/.test(lower)) {
    return "video";
  }
  return null;
}

export function MediaStudio({
  initialLocale,
  whatsappEnabled,
}: MediaStudioProps) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const t = DICTIONARIES[locale];

  const [file, setFile] = useState<File | null>(null);
  const [mediaKind, setMediaKind] = useState<MediaKind | null>(null);
  const [videoMeta, setVideoMeta] = useState<VideoMetadata | null>(null);
  const [photoMeta, setPhotoMeta] = useState<PhotoMetadata | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [presetId, setPresetId] = useState<PresetId>("fhd");
  const [orientation, setOrientation] = useState<OrientationMode>("auto");
  const [splitDuration, setSplitDuration] = useState<SplitDuration>(30);
  const [trimStartSec, setTrimStartSec] = useState(0);
  const [trimEndSec, setTrimEndSec] = useState(0);
  const [videoAdvanced, setVideoAdvanced] = useState<AdvancedSettings>(() =>
    getPresetDefaults("fhd")
  );
  const [photoAdvanced, setPhotoAdvanced] = useState<PhotoAdvancedSettings>(
    () => getPhotoPresetDefaults("fhd")
  );

  const [photoViewMode, setPhotoViewMode] = useState<PhotoViewMode>("split");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxVideoInit, setLightboxVideoInit] = useState<{
    time: number;
    autoPlay: boolean;
  }>({ time: 0, autoPlay: false });
  const [rotateTick, setRotateTick] = useState(0);

  const [photoHistory, setPhotoHistory] = useState<PhotoSnapshot[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const lastHistoryPushRef = useRef(0);

  const [encodedPhoto, setEncodedPhoto] = useState<EncodedPhoto | null>(null);
  const [updatingPhoto, setUpdatingPhoto] = useState(false);

  const [processingVideo, setProcessingVideo] = useState(false);
  const [progress, setProgress] = useState<EncodeProgress | null>(null);
  const [segments, setSegments] = useState<EncodedSegment[]>([]);
  const [stageTab, setStageTab] = useState<"original" | "result">("original");
  const [activeClipIndex, setActiveClipIndex] = useState(0);
  const [outputBatchId, setOutputBatchId] = useState(0);

  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoMuted, setVideoMuted] = useState(false);
  const [loopSelection, setLoopSelection] = useState(false);

  const [draggingOver, setDraggingOver] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const segmentsRef = useRef<EncodedSegment[]>([]);
  const encodedPhotoRef = useRef<EncodedPhoto | null>(null);
  const previewRef = useRef<string | null>(null);
  const photoRunIdRef = useRef(0);

  const canShareFiles =
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function";

  const handleLocaleChange = (nextLocale: Locale) => {
    setLocale(nextLocale);
    saveLocalePreference(nextLocale);
  };

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    segmentsRef.current = segments;
  }, [segments]);

  useEffect(() => {
    encodedPhotoRef.current = encodedPhoto;
  }, [encodedPhoto]);

  useEffect(() => {
    previewRef.current = previewUrl;
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
      }
      revokeEncodedPhotoUrls(encodedPhotoRef.current);
      for (const seg of segmentsRef.current) {
        URL.revokeObjectURL(seg.objectUrl);
      }
    };
  }, []);

  const clearOutputs = useCallback(() => {
    for (const seg of segmentsRef.current) {
      URL.revokeObjectURL(seg.objectUrl);
    }
    revokeEncodedPhotoUrls(encodedPhotoRef.current);
    setSegments([]);
    setEncodedPhoto(null);
    setStageTab("original");
    setActiveClipIndex(0);
    setOutputBatchId((prev) => prev + 1);
  }, []);

  const resetViewport = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const applyZoom = useCallback((nextZoom: number) => {
    const clamped = Number(Math.max(1, Math.min(4, nextZoom)).toFixed(2));
    setZoom(clamped);
    if (clamped <= 1.001) {
      setPan({ x: 0, y: 0 });
    }
  }, []);

  const handleZoomStep = useCallback((delta: number) => {
    setZoom((prev) => {
      const next = Number(Math.max(1, Math.min(4, prev + delta)).toFixed(2));
      if (next <= 1.001) {
        setPan({ x: 0, y: 0 });
      }
      return next;
    });
  }, []);

  const handleCycleZoom = useCallback(() => {
    const currentIdx = ZOOM_PRESETS.findIndex((z) => Math.abs(z - zoom) < 0.08);
    const nextZoom =
      currentIdx === -1
        ? 1
        : ZOOM_PRESETS[(currentIdx + 1) % ZOOM_PRESETS.length];
    applyZoom(nextZoom);
  }, [applyZoom, zoom]);

  const recordPhotoHistory = useCallback(
    (snapshot: PhotoSnapshot, coalesce = false) => {
      const now = Date.now();
      const shouldCoalesce =
        coalesce &&
        now - lastHistoryPushRef.current < 450 &&
        historyIndex >= 0;

      setPhotoHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        if (shouldCoalesce && sliced.length > 0) {
          sliced[sliced.length - 1] = snapshot;
          return sliced;
        }
        const next = [...sliced, snapshot].slice(-MAX_HISTORY);
        setHistoryIndex(next.length - 1);
        return next;
      });
      lastHistoryPushRef.current = now;
    },
    [historyIndex]
  );

  const canUndo = mediaKind === "photo" && historyIndex > 0;
  const canRedo =
    mediaKind === "photo" &&
    historyIndex >= 0 &&
    historyIndex < photoHistory.length - 1;

  const handleUndo = useCallback(() => {
    if (!canUndo) {
      return;
    }
    const nextIdx = historyIndex - 1;
    const snap = photoHistory[nextIdx];
    if (!snap) {
      return;
    }
    setHistoryIndex(nextIdx);
    setPresetId(snap.presetId);
    setOrientation(snap.orientation);
    setPhotoAdvanced(snap.advanced);
  }, [canUndo, historyIndex, photoHistory]);

  const handleRedo = useCallback(() => {
    if (!canRedo) {
      return;
    }
    const nextIdx = historyIndex + 1;
    const snap = photoHistory[nextIdx];
    if (!snap) {
      return;
    }
    setHistoryIndex(nextIdx);
    setPresetId(snap.presetId);
    setOrientation(snap.orientation);
    setPhotoAdvanced(snap.advanced);
  }, [canRedo, historyIndex, photoHistory]);

  const handleClearMedia = useCallback(() => {
    if (processingVideo) {
      return;
    }
    photoRunIdRef.current += 1;
    clearOutputs();
    resetFfmpegEngine();
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
    }
    setFile(null);
    setMediaKind(null);
    setPhotoMeta(null);
    setVideoMeta(null);
    setPreviewUrl(null);
    setErrorMessage(null);
    setProgress(null);
    setUpdatingPhoto(false);
    setTrimStartSec(0);
    setTrimEndSec(0);
    setVideoCurrentTime(0);
    setVideoPlaying(false);
    setVideoMuted(false);
    setLoopSelection(false);
    setLightboxOpen(false);
    setRotateTick(0);
    setPhotoHistory([]);
    setHistoryIndex(-1);
    resetViewport();
  }, [clearOutputs, processingVideo, resetViewport]);

  const handleFileSelected = useCallback(
    async (nextFile: File) => {
      if (processingVideo) {
        return;
      }

      setErrorMessage(null);
      setProgress(null);

      const detected = detectMediaKind(nextFile);
      if (!detected) {
        setErrorMessage(t.errorInvalidMedia);
        return;
      }

      if (detected === "photo") {
        if (nextFile.size > BRAND.maxPhotoInputBytes) {
          setErrorMessage(t.errorPhotoTooLarge);
          return;
        }
        try {
          const stablePhotoFile = await snapshotFileToMemory(
            nextFile,
            "image/jpeg"
          );
          const nextPhotoMeta = await readPhotoMetadata(stablePhotoFile);
          clearOutputs();
          resetFfmpegEngine();
          if (previewRef.current) {
            URL.revokeObjectURL(previewRef.current);
          }
          const nextPreview = URL.createObjectURL(stablePhotoFile);
          const initialPhotoAdv = getPhotoPresetDefaults(presetId);
          setFile(stablePhotoFile);
          setMediaKind("photo");
          setPhotoMeta(nextPhotoMeta);
          setVideoMeta(null);
          setPreviewUrl(nextPreview);
          setPhotoAdvanced(initialPhotoAdv);
          setPhotoViewMode("split");
          setLightboxOpen(false);
          setRotateTick(0);
          resetViewport();
          setPhotoHistory([
            {
              presetId,
              orientation,
              advanced: initialPhotoAdv,
            },
          ]);
          setHistoryIndex(0);
          lastHistoryPushRef.current = 0;
        } catch {
          setErrorMessage(t.errorInvalidMedia);
        }
        return;
      }

      if (nextFile.size > BRAND.maxVideoInputBytes) {
        setErrorMessage(t.errorVideoTooLarge);
        return;
      }

      try {
        const stableVideoFile =
          nextFile.size <= VIDEO_MEMORY_BUFFER_LIMIT_BYTES
            ? await snapshotFileToMemory(nextFile, "video/mp4")
            : nextFile;
        const nextVideoMeta = await readVideoMetadata(stableVideoFile);
        clearOutputs();
        if (previewRef.current) {
          URL.revokeObjectURL(previewRef.current);
        }
        const nextPreview = URL.createObjectURL(stableVideoFile);
        setFile(stableVideoFile);
        setMediaKind("video");
        setVideoMeta(nextVideoMeta);
        setPhotoMeta(null);
        setPreviewUrl(nextPreview);
        setTrimStartSec(0);
        setTrimEndSec(Number(nextVideoMeta.duration.toFixed(1)));
        setVideoCurrentTime(0);
        setVideoPlaying(false);
        setVideoMuted(false);
        setLoopSelection(false);
        setLightboxOpen(false);
        resetViewport();
        setPhotoHistory([]);
        setHistoryIndex(-1);
      } catch {
        setErrorMessage(t.errorInvalidMedia);
      }
    },
    [
      clearOutputs,
      orientation,
      presetId,
      processingVideo,
      resetViewport,
      t.errorInvalidMedia,
      t.errorPhotoTooLarge,
      t.errorVideoTooLarge,
    ]
  );

  const handleVideoTogglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) {
      return;
    }
    if (el.paused) {
      if (el.currentTime < trimStartSec || el.currentTime >= trimEndSec - 0.1) {
        el.currentTime = trimStartSec;
      }
      void el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [trimEndSec, trimStartSec]);

  const handleVideoSeek = useCallback((sec: number) => {
    const el = videoRef.current;
    setVideoCurrentTime(sec);
    if (el) {
      el.currentTime = sec;
    }
  }, []);

  const handleVideoStepFrame = useCallback(
    (deltaFrames: number) => {
      const el = videoRef.current;
      if (!el || !videoMeta) {
        return;
      }
      if (!el.paused) {
        el.pause();
      }
      const nextSec = Number(
        Math.max(
          0,
          Math.min(videoMeta.duration, el.currentTime + deltaFrames / 30)
        ).toFixed(3)
      );
      el.currentTime = nextSec;
      setVideoCurrentTime(nextSec);
    },
    [videoMeta]
  );

  const handleVideoSetIn = useCallback(() => {
    const current = videoRef.current?.currentTime ?? videoCurrentTime;
    const clamped = Number(
      Math.max(0, Math.min(current, trimEndSec - MIN_TRIM_GAP)).toFixed(2)
    );
    setTrimStartSec(clamped);
  }, [trimEndSec, videoCurrentTime]);

  const handleVideoSetOut = useCallback(() => {
    if (!videoMeta) {
      return;
    }
    const current = videoRef.current?.currentTime ?? videoCurrentTime;
    const clamped = Number(
      Math.min(
        videoMeta.duration,
        Math.max(current, trimStartSec + MIN_TRIM_GAP)
      ).toFixed(2)
    );
    setTrimEndSec(clamped);
  }, [trimStartSec, videoCurrentTime, videoMeta]);

  const isLandscapeMedia =
    mediaKind === "photo"
      ? encodedPhoto
        ? encodedPhoto.width > encodedPhoto.height
        : photoMeta
          ? photoMeta.width > photoMeta.height
          : false
      : orientation === "landscape"
        ? true
        : orientation === "portrait"
          ? false
          : videoMeta
            ? videoMeta.width > videoMeta.height
            : false;

  const handleOpenLightbox = useCallback(() => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("statushd:dismiss-tooltips"));
    }
    if (mediaKind === "video") {
      const el = videoRef.current;
      const startTime = el?.currentTime ?? videoCurrentTime;
      const wasPlaying = Boolean(el && !el.paused);
      if (el && !el.paused) {
        el.pause();
      }
      setLightboxVideoInit({ time: startTime, autoPlay: wasPlaying });
    }
    setLightboxOpen(true);

    if (typeof document === "undefined" || typeof window === "undefined") {
      return;
    }

    const isMobileLike =
      window.matchMedia("(pointer: coarse)").matches ||
      window.innerWidth < 1024;
    const rootEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const lockLandscapeIfNeeded = () => {
      if (!isMobileLike || !isLandscapeMedia) {
        return;
      }
      try {
        const scrOrientation = screen.orientation as ScreenOrientation & {
          lock?: (mode: string) => Promise<void>;
        };
        void scrOrientation?.lock?.("landscape")?.catch(() => {});
      } catch {
      }
    };

    try {
      if (!document.fullscreenElement) {
        if (typeof rootEl.requestFullscreen === "function") {
          void rootEl
            .requestFullscreen()
            .then(lockLandscapeIfNeeded)
            .catch(() => {});
        } else if (typeof rootEl.webkitRequestFullscreen === "function") {
          void Promise.resolve(rootEl.webkitRequestFullscreen())
            .then(lockLandscapeIfNeeded)
            .catch(() => {});
        }
      } else {
        lockLandscapeIfNeeded();
      }
    } catch {
    }
  }, [isLandscapeMedia, mediaKind, videoCurrentTime]);

  const handleCloseLightbox = useCallback((resumeVideoSec?: number) => {
    setLightboxOpen(false);
    if (typeof resumeVideoSec === "number" && Number.isFinite(resumeVideoSec)) {
      setVideoCurrentTime(resumeVideoSec);
      if (videoRef.current) {
        videoRef.current.currentTime = resumeVideoSec;
      }
    }
  }, []);

  const triggerDownload = useCallback((url: string, fileName: string) => {
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, []);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (processingVideo) {
        return;
      }
      const items = event.clipboardData?.items;
      if (!items) {
        return;
      }
      for (const item of items) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const pasted = item.getAsFile();
          if (pasted) {
            event.preventDefault();
            void handleFileSelected(pasted);
            return;
          }
        }
      }
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleFileSelected, processingVideo]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (lightboxOpen) {
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        if (mediaKind === "photo") {
          event.preventDefault();
          if (event.shiftKey) {
            handleRedo();
          } else {
            handleUndo();
          }
        }
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
        if (mediaKind === "photo") {
          event.preventDefault();
          handleRedo();
        }
        return;
      }

      if (inInput || !file) {
        return;
      }

      const lower = event.key.toLowerCase();

      if (lower === "f") {
        event.preventDefault();
        handleOpenLightbox();
        return;
      }

      if (mediaKind === "photo") {
        if (event.key === "0") {
          event.preventDefault();
          resetViewport();
        } else if (event.key === "1") {
          event.preventDefault();
          applyZoom(2);
        }
        return;
      }

      if (mediaKind === "video" && stageTab === "original" && !processingVideo) {
        if (event.key === " ") {
          event.preventDefault();
          handleVideoTogglePlay();
        } else if (event.key === ",") {
          event.preventDefault();
          handleVideoStepFrame(-1);
        } else if (event.key === ".") {
          event.preventDefault();
          handleVideoStepFrame(1);
        } else if (lower === "i") {
          event.preventDefault();
          handleVideoSetIn();
        } else if (lower === "o") {
          event.preventDefault();
          handleVideoSetOut();
        } else if (lower === "m") {
          event.preventDefault();
          setVideoMuted((prev) => !prev);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    applyZoom,
    file,
    handleOpenLightbox,
    handleRedo,
    handleUndo,
    handleVideoSetIn,
    handleVideoSetOut,
    handleVideoStepFrame,
    handleVideoTogglePlay,
    lightboxOpen,
    mediaKind,
    processingVideo,
    resetViewport,
    stageTab,
  ]);

  useEffect(() => {
    if (mediaKind !== "photo" || !file || !photoMeta) {
      return;
    }

    const runId = photoRunIdRef.current + 1;
    photoRunIdRef.current = runId;

    const timer = window.setTimeout(async () => {
      if (photoRunIdRef.current !== runId) {
        return;
      }
      setUpdatingPhoto(true);
      setErrorMessage(null);
      try {
        const nextEncoded = await optimizePhotoForWhatsApp({
          file,
          presetId,
          orientation,
          advanced: photoAdvanced,
        });

        if (photoRunIdRef.current !== runId) {
          revokeEncodedPhotoUrls(nextEncoded);
          return;
        }

        revokeEncodedPhotoUrls(encodedPhotoRef.current);
        setEncodedPhoto(nextEncoded);
        setOutputBatchId((prev) => prev + 1);
      } catch (error) {
        if (photoRunIdRef.current === runId) {
          setErrorMessage(
            isFileAccessExpiredError(error)
              ? t.errorFileExpired
              : t.errorPhotoFailed
          );
        }
      } finally {
        if (photoRunIdRef.current === runId) {
          setUpdatingPhoto(false);
        }
      }
    }, 110);

    return () => window.clearTimeout(timer);
  }, [
    file,
    mediaKind,
    orientation,
    photoAdvanced,
    photoMeta,
    presetId,
    t.errorFileExpired,
    t.errorPhotoFailed,
  ]);

  const handlePresetChange = (nextPreset: PresetId) => {
    setPresetId(nextPreset);
    setVideoAdvanced({
      ...getPresetDefaults(nextPreset),
      cropOffset: videoAdvanced.cropOffset,
    });
    const nextPhotoAdv: PhotoAdvancedSettings = {
      ...getPhotoPresetDefaults(nextPreset),
      rotation: photoAdvanced.rotation,
      flipHorizontal: photoAdvanced.flipHorizontal,
      cropOffset: photoAdvanced.cropOffset,
    };
    setPhotoAdvanced(nextPhotoAdv);
    if (mediaKind === "photo") {
      recordPhotoHistory({
        presetId: nextPreset,
        orientation,
        advanced: nextPhotoAdv,
      });
    }
  };

  const handleOrientationChange = (nextOrientation: OrientationMode) => {
    setOrientation(nextOrientation);
    resetViewport();
    if (nextOrientation === "auto") {
      setVideoAdvanced((prev) => ({ ...prev, cropOffset: 0 }));
    }
    if (mediaKind === "photo") {
      const nextPhotoAdv =
        nextOrientation === "auto"
          ? { ...photoAdvanced, cropOffset: 0 }
          : photoAdvanced;
      setPhotoAdvanced(nextPhotoAdv);
      recordPhotoHistory({
        presetId,
        orientation: nextOrientation,
        advanced: nextPhotoAdv,
      });
    }
  };

  const handlePhotoAdvancedChange = (next: PhotoAdvancedSettings) => {
    setPhotoAdvanced(next);
    recordPhotoHistory({ presetId, orientation, advanced: next }, true);
  };

  const handleRotatePhoto = () => {
    const nextRotation = ((photoAdvanced.rotation + 90) % 360) as PhotoRotation;
    const next = { ...photoAdvanced, rotation: nextRotation };
    setRotateTick((prev) => prev + 1);
    setPhotoAdvanced(next);
    resetViewport();
    recordPhotoHistory({ presetId, orientation, advanced: next });
  };

  const handleFlipPhoto = () => {
    const next = {
      ...photoAdvanced,
      flipHorizontal: !photoAdvanced.flipHorizontal,
    };
    setPhotoAdvanced(next);
    recordPhotoHistory({ presetId, orientation, advanced: next });
  };

  const handleAdvancedReset = () => {
    if (mediaKind === "photo") {
      const next = getPhotoPresetDefaults(presetId);
      setPhotoAdvanced(next);
      resetViewport();
      recordPhotoHistory({ presetId, orientation, advanced: next });
    } else {
      setVideoAdvanced(getPresetDefaults(presetId));
    }
  };

  const handleProcessVideo = async () => {
    if (!file || !videoMeta || processingVideo) {
      return;
    }

    setErrorMessage(null);
    for (const seg of segmentsRef.current) {
      URL.revokeObjectURL(seg.objectUrl);
    }
    setSegments([]);
    setStageTab("original");
    setActiveClipIndex(0);
    setOutputBatchId((prev) => prev + 1);
    setProcessingVideo(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await encodeVideoForWhatsApp({
        file,
        metadata: videoMeta,
        presetId,
        splitDuration,
        orientation,
        advanced: videoAdvanced,
        trimStartSec,
        trimEndSec,
        signal: controller.signal,
        onProgress: (nextProgress) => {
          setProgress(nextProgress);
        },
      });
      setSegments(result.segments);
      setActiveClipIndex(0);
      setStageTab("result");
      setOutputBatchId((prev) => prev + 1);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setErrorMessage(t.errorCancelled);
      } else if (
        error instanceof Error &&
        error.message.startsWith("UNSUPPORTED_VIDEO_CODEC")
      ) {
        setErrorMessage(t.errorUnsupportedCodec);
      } else if (isFileAccessExpiredError(error)) {
        setErrorMessage(t.errorFileExpired);
      } else {
        console.error("Video optimization failed:", error);
        setErrorMessage(t.errorEncodeFailed);
      }
    } finally {
      abortRef.current = null;
      setProcessingVideo(false);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const triggerShare = async (
    blob: Blob,
    fileName: string,
    mimeType: string,
    fallbackUrl: string
  ) => {
    const shareFile = new File([blob], fileName, { type: mimeType });
    if (navigator.canShare && navigator.canShare({ files: [shareFile] })) {
      try {
        await navigator.share({ files: [shareFile], title: fileName });
        return;
      } catch {
        return;
      }
    }
    triggerDownload(fallbackUrl, fileName);
  };

  const percent = progress ? Math.round(progress.overallProgress * 100) : 0;

  const estimatedClipCount = useMemo(() => {
    if (!videoMeta) {
      return 0;
    }
    return planSegments(videoMeta.duration, splitDuration, {
      targetSizeMb: videoAdvanced.targetSizeMb,
      audioBitrateKbps: videoAdvanced.audioBitrateKbps,
      trimStartSec,
      trimEndSec,
    }).length;
  }, [
    splitDuration,
    trimEndSec,
    trimStartSec,
    videoAdvanced.audioBitrateKbps,
    videoAdvanced.targetSizeMb,
    videoMeta,
  ]);

  const trimmedDuration = Math.max(0.5, trimEndSec - trimStartSec);
  const show60sHint = Boolean(
    videoMeta &&
      trimmedDuration > 30 &&
      splitDuration === 60 &&
      videoAdvanced.maxResolution === 1080 &&
      videoAdvanced.targetSizeMb <= 15
  );

  const showLargeHint = Boolean(
    videoMeta &&
      (videoMeta.sizeBytes > BRAND.largeVideoWarningBytes ||
        trimmedDuration > BRAND.largeVideoWarningSec)
  );

  const progressLabel = progress
    ? progress.phase === "loading"
      ? t.loadingEngine(percent)
      : progress.phase === "analyzing"
        ? t.analyzingProgress(
            progress.segmentIndex,
            progress.segmentTotal,
            percent
          )
        : t.encodingProgress(
            progress.segmentIndex,
            progress.segmentTotal,
            percent,
            progress.passNumber,
            progress.totalPasses
          )
    : "";

  const activeSegment = segments[activeClipIndex] ?? segments[0] ?? null;
  const videoCssFilter = useMemo(
    () => buildVideoPreviewCssFilter(videoAdvanced),
    [videoAdvanced]
  );

  const photoDeltaPercent =
    photoMeta && encodedPhoto && photoMeta.sizeBytes > 0
      ? Math.round(
          ((encodedPhoto.sizeBytes - photoMeta.sizeBytes) /
            photoMeta.sizeBytes) *
            100
        )
      : null;

  const hasMedia = Boolean(
    file &&
      ((mediaKind === "photo" && photoMeta) ||
        (mediaKind === "video" && videoMeta))
  );

  const activeFileName = photoMeta?.name ?? videoMeta?.name ?? "";
  const photoViewIndex =
    photoViewMode === "split" ? 0 : photoViewMode === "result" ? 1 : 2;
  const zoomPercentLabel =
    zoom <= 1.001 ? t.zoomFitLabel : `${Math.round(zoom * 100)}%`;
  const useVideoCropPreview =
    mediaKind === "video" &&
    stageTab === "original" &&
    orientation !== "auto";
  const videoCropRatio = orientation === "portrait" ? 9 / 16 : 16 / 9;
  const videoCropPosPct =
    (Math.max(-100, Math.min(100, videoAdvanced.cropOffset)) + 100) / 2;

  return (
    <div className="flex min-h-dvh w-full flex-col bg-(--surface-canvas) text-(--ink-primary)">
      <header className="border-b border-(--border-hairline) px-4 sm:px-6 lg:px-8">
        <div className="flex h-13 w-full items-center justify-between gap-4">
            {hasMedia ? (
              <button
                type="button"
                disabled={processingVideo}
                onClick={handleClearMedia}
                aria-label={`${BRAND.name} — ${t.closeFile}`}
                className={`flex min-w-0 items-center gap-2.5 text-left ${
                  processingVideo
                    ? "cursor-not-allowed opacity-60"
                    : "cursor-pointer"
                }`}
              >
                <BrandMark size={25} />
                <span className="flex items-baseline gap-1 text-lg/none tracking-tight text-(--ink-primary)">
                  <span className="font-display font-medium">
                    {BRAND.wordmarkPrimary}
                  </span>
                  <span className="font-sans text-[0.76em] font-bold tracking-wide text-(--accent)">
                    {BRAND.wordmarkAccent}
                  </span>
                </span>
              </button>
            ) : (
              <div className="flex min-w-0 items-center gap-2.5">
                <BrandMark size={25} />
                <span className="flex items-baseline gap-1 text-lg/none tracking-tight text-(--ink-primary)">
                  <span className="font-display font-medium">
                    {BRAND.wordmarkPrimary}
                  </span>
                  <span className="font-sans text-[0.76em] font-bold tracking-wide text-(--accent)">
                    {BRAND.wordmarkAccent}
                  </span>
                </span>
              </div>
            )}

            {hasMedia ? (
              <div className="hidden min-w-0 items-center gap-2 md:flex">
                <span className="inline-flex items-center gap-1.5 text-xs text-(--ink-secondary)">
                  {mediaKind === "photo" ? (
                    <ImageIcon
                      className="h-3.5 w-3.5 text-(--accent)"
                      aria-hidden="true"
                    />
                  ) : (
                    <Film
                      className="h-3.5 w-3.5 text-(--accent)"
                      aria-hidden="true"
                    />
                  )}
                  <span className="max-w-64 truncate font-medium text-(--ink-primary)">
                    {activeFileName}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={processingVideo}
                  onClick={() => fileInputRef.current?.click()}
                  className="group inline-flex items-center gap-1.5 rounded-full border border-(--border-hairline) px-3 py-1 text-xs font-medium text-(--ink-primary) hover:border-(--border-strong) disabled:opacity-50"
                >
                  <RefreshCw
                    className="icon-nudge-cw h-3 w-3"
                    aria-hidden="true"
                  />
                  <span>{t.changeFile}</span>
                </button>
                <Tooltip label={t.closeFile} side="bottom">
                  <button
                    type="button"
                    disabled={processingVideo}
                    onClick={handleClearMedia}
                    aria-label={t.closeFile}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-(--border-hairline) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary) disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </Tooltip>
              </div>
            ) : null}

            <div
              role="group"
              aria-label="Language"
              className="relative grid grid-cols-2 rounded-full border border-(--border-hairline) bg-(--surface-panel) p-0.5"
            >
              <span
                aria-hidden="true"
                className="segment-pill-indicator"
                style={{
                  width: "calc((100% - 4px) / 2)",
                  transform: `translateX(${locale === "id" ? 100 : 0}%)`,
                }}
              />
              {(["en", "id"] as const).map((code) => {
                const active = locale === code;
                return (
                  <button
                    key={code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleLocaleChange(code)}
                    className={`font-mono-tech relative z-10 rounded-full px-3 py-1 text-[0.7rem] font-semibold uppercase ${
                      active
                        ? "text-(--surface-canvas)"
                        : "text-(--ink-secondary) hover:text-(--ink-primary)"
                    }`}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
        </div>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,video/*,image/jpeg,image/png,image/webp,image/*"
        disabled={processingVideo}
        className="sr-only"
        id="media-file-input"
        onChange={(event) => {
          const picked = event.target.files?.[0];
          if (picked) {
            void handleFileSelected(picked);
          }
          event.target.value = "";
        }}
      />

      {!hasMedia ? (
        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 py-10 sm:px-8 sm:py-16">
          <div className="reveal-up w-full max-w-2xl space-y-8 text-center">
            <div className="space-y-3">
              <h1 className="font-display text-4xl/[1.08] font-medium tracking-tight text-(--ink-primary) sm:text-5xl/[1.08]">
                {t.heroTitle}
              </h1>
              <p className="mx-auto max-w-lg text-sm/relaxed text-(--ink-secondary) sm:text-base/relaxed">
                {t.tagline}
              </p>
            </div>

            <label
              htmlFor="media-file-input"
              onDragOver={(event) => {
                event.preventDefault();
                setDraggingOver(true);
              }}
              onDragLeave={() => setDraggingOver(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDraggingOver(false);
                const dropped = event.dataTransfer.files?.[0];
                if (dropped) {
                  void handleFileSelected(dropped);
                }
              }}
              className={`drop-surface group flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 transition-colors sm:py-16 ${
                draggingOver
                  ? "border-(--accent) bg-(--accent-wash)"
                  : "border-(--border-strong) bg-(--surface-panel)/60 hover:border-(--accent) hover:bg-(--surface-panel)"
              }`}
            >
              <Upload
                className={`icon-lift mb-4 h-6 w-6 text-(--accent) ${
                  draggingOver ? "-translate-y-1 scale-105" : ""
                }`}
                aria-hidden="true"
              />
              <span className="text-sm font-semibold text-(--ink-primary)">
                {t.dropTitle}
              </span>
              <span className="font-mono-tech mt-1 text-xs text-balance text-(--ink-secondary)">
                {t.dropSubtitle}
              </span>
              <span className="cta-primary mt-5 inline-flex items-center rounded-full px-5 py-2 text-xs font-semibold">
                {t.dropAction}
              </span>
              <span className="font-mono-tech mt-3 hidden text-[0.7rem] text-(--ink-muted) sm:block">
                {t.pasteHint}
              </span>
            </label>

            {errorMessage ? (
              <div
                role="alert"
                className="reveal-soft mx-auto flex max-w-lg items-center justify-center gap-2 text-xs text-(--danger)"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            <p className="mx-auto inline-flex max-w-md items-start justify-center gap-2 text-left text-xs text-(--ink-muted) sm:max-w-none sm:items-center sm:text-center">
              <ShieldCheck
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-(--accent) sm:mt-0"
                aria-hidden="true"
              />
              <span>{t.privacyLine}</span>
            </p>
          </div>
        </main>
      ) : (
        <main className="reveal-soft grid w-full flex-1 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px]">
          <section className="studio-stage-grid flex min-h-104 flex-col justify-between lg:h-[calc(100dvh-3.25rem)]">
            <div className="border-b border-(--border-hairline) bg-(--surface-canvas)">
              <div className="flex items-center justify-between gap-2 border-b border-(--border-hairline) px-4 py-2 md:hidden">
                <span className="inline-flex min-w-0 items-center gap-1.5 text-xs">
                  {mediaKind === "photo" ? (
                    <ImageIcon
                      className="h-3.5 w-3.5 shrink-0 text-(--accent)"
                      aria-hidden="true"
                    />
                  ) : (
                    <Film
                      className="h-3.5 w-3.5 shrink-0 text-(--accent)"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate font-medium text-(--ink-primary)">
                    {activeFileName}
                  </span>
                </span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={processingVideo}
                    onClick={() => fileInputRef.current?.click()}
                    className="group inline-flex items-center gap-1 rounded-full border border-(--border-hairline) px-2.5 py-1 text-xs font-medium text-(--ink-primary) disabled:opacity-50"
                  >
                    <RefreshCw
                      className="icon-nudge-cw h-3 w-3"
                      aria-hidden="true"
                    />
                    <span>{t.changeFile}</span>
                  </button>
                  <button
                    type="button"
                    disabled={processingVideo}
                    onClick={handleClearMedia}
                    aria-label={t.closeFile}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-(--border-hairline) text-(--ink-secondary) disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div
                className={
                  mediaKind === "photo"
                    ? "flex flex-col gap-2 px-3.5 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                    : "flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 sm:px-5"
                }
              >
                {mediaKind === "photo" ? (
                  <>
                    <div className="segment-track w-full grid-cols-3 rounded-lg bg-(--surface-recessed) p-0.5 sm:w-auto">
                      <span
                        aria-hidden="true"
                        className="segment-indicator"
                        style={{
                          width: "calc((100% - 4px) / 3)",
                          transform: `translateX(${photoViewIndex * 100}%)`,
                        }}
                      />
                      {(["split", "result", "original"] as const).map((mode) => (
                        <label
                          key={mode}
                          className="segment-option flex cursor-pointer items-center justify-center rounded-md px-2.5 py-1 text-[0.72rem] font-medium text-(--ink-secondary) hover:text-(--ink-primary)"
                        >
                          <input
                            type="radio"
                            name="photo-view-mode"
                            value={mode}
                            checked={photoViewMode === mode}
                            onChange={() => setPhotoViewMode(mode)}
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

                    <div className="flex w-full items-center justify-between sm:w-auto sm:justify-start sm:gap-1">
                      <div className="flex items-center gap-1">
                        <Tooltip label={t.rotateLabel} side="bottom">
                          <button
                            type="button"
                            onClick={handleRotatePhoto}
                            aria-label={t.rotateLabel}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary) sm:h-7 sm:w-7"
                          >
                            <RotateCw
                              style={{
                                transform: `rotate(${rotateTick * 90}deg)`,
                              }}
                              className="h-3.5 w-3.5 transition-transform"
                              aria-hidden="true"
                            />
                          </button>
                        </Tooltip>

                        <Tooltip label={t.flipLabel} side="bottom">
                          <button
                            type="button"
                            onClick={handleFlipPhoto}
                            aria-label={t.flipLabel}
                            aria-pressed={photoAdvanced.flipHorizontal}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors sm:h-7 sm:w-7 ${
                              photoAdvanced.flipHorizontal
                                ? "border-(--accent) bg-(--accent-wash) text-(--accent)"
                                : "border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary)"
                            }`}
                          >
                            <FlipHorizontal2
                              className={`h-3.5 w-3.5 transition-transform ${
                                photoAdvanced.flipHorizontal
                                  ? "-scale-x-100"
                                  : ""
                              }`}
                              aria-hidden="true"
                            />
                          </button>
                        </Tooltip>
                      </div>

                      <span
                        aria-hidden="true"
                        className="mx-1 hidden h-4 w-px bg-(--border-hairline) sm:inline-block"
                      />

                      <div className="flex items-center gap-1">
                        <Tooltip
                          label={t.undoLabel}
                          shortcut="Ctrl+Z"
                          side="bottom"
                          disabled={!canUndo}
                        >
                          <button
                            type="button"
                            disabled={!canUndo}
                            onClick={handleUndo}
                            aria-label={t.undoLabel}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-35 sm:h-7 sm:w-7"
                          >
                            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </Tooltip>

                        <Tooltip
                          label={t.redoLabel}
                          shortcut="Ctrl+Shift+Z"
                          side="bottom"
                          disabled={!canRedo}
                        >
                          <button
                            type="button"
                            disabled={!canRedo}
                            onClick={handleRedo}
                            aria-label={t.redoLabel}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-35 sm:h-7 sm:w-7"
                          >
                            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </Tooltip>

                        <Tooltip
                          label={t.fullscreenEnterLabel}
                          shortcut="F"
                          side="bottom"
                        >
                          <button
                            type="button"
                            onClick={handleOpenLightbox}
                            aria-label={t.fullscreenEnterLabel}
                            className="group inline-flex h-8 w-8 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary) sm:hidden"
                          >
                            <Maximize2
                              className="icon-expand h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        </Tooltip>
                      </div>
                    </div>

                    <div className="hidden items-center gap-1.5 sm:flex">
                      {photoMeta && encodedPhoto ? (
                        <span className="font-mono-tech mr-1 text-[0.7rem] text-(--ink-secondary)">
                          {photoMeta.width}×{photoMeta.height} →{" "}
                          <span className="text-(--ink-primary)">
                            {encodedPhoto.width}×{encodedPhoto.height}
                          </span>{" "}
                          · {t.photoFormatLabels[photoAdvanced.format]} Q
                          {encodedPhoto.qualityUsed}
                        </span>
                      ) : null}

                      <Tooltip
                        label={t.fullscreenEnterLabel}
                        shortcut="F"
                        side="bottom"
                      >
                        <button
                          type="button"
                          onClick={handleOpenLightbox}
                          aria-label={t.fullscreenEnterLabel}
                          className="group inline-flex h-7 w-7 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary)"
                        >
                          <Maximize2
                            className="icon-expand h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </button>
                      </Tooltip>
                    </div>
                  </>
                ) : (
                  <>
                    {segments.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="segment-track grid-cols-2 rounded-lg bg-(--surface-recessed) p-0.5">
                          <span
                            aria-hidden="true"
                            className="segment-indicator"
                            style={{
                              width: "calc((100% - 4px) / 2)",
                              transform: `translateX(${stageTab === "result" ? 100 : 0}%)`,
                            }}
                          />
                          {(["original", "result"] as const).map((tab) => (
                            <label
                              key={tab}
                              className="segment-option flex cursor-pointer items-center justify-center rounded-md px-3 py-1 text-xs font-medium text-(--ink-secondary)"
                            >
                              <input
                                type="radio"
                                name="stage-tab"
                                value={tab}
                                checked={stageTab === tab}
                                onChange={() => setStageTab(tab)}
                                className="sr-only"
                              />
                              <span>
                                {tab === "original"
                                  ? t.stageOriginal
                                  : t.stageResult}
                              </span>
                            </label>
                          ))}
                        </div>

                        {stageTab === "result" && segments.length > 1 ? (
                          <div className="flex flex-wrap items-center gap-1">
                            {segments.map((seg, idx) => (
                              <button
                                key={seg.fileName}
                                type="button"
                                onClick={() => setActiveClipIndex(idx)}
                                className={`font-mono-tech rounded-md px-2.5 py-1 text-[0.72rem] font-medium ${
                                  idx === activeClipIndex
                                    ? "bg-(--ink-primary) text-(--surface-canvas)"
                                    : "bg-(--surface-recessed) text-(--ink-secondary) hover:text-(--ink-primary)"
                                }`}
                              >
                                {t.partLabel(idx + 1, segments.length)}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ) : videoMeta ? (
                      <span className="font-mono-tech text-xs text-(--ink-secondary)">
                        {videoMeta.width}×{videoMeta.height} ·{" "}
                        {formatBytes(videoMeta.sizeBytes)}
                      </span>
                    ) : null}

                    <div className="flex items-center gap-1.5">
                      {videoMeta ? (
                        <span className="font-mono-tech mr-1 text-[0.72rem] text-(--ink-secondary)">
                          {estimatedClipCount} {t.clipsUnit}
                        </span>
                      ) : null}

                      <Tooltip
                        label={t.fullscreenEnterLabel}
                        shortcut="F"
                        side="bottom"
                      >
                        <button
                          type="button"
                          onClick={handleOpenLightbox}
                          aria-label={t.fullscreenEnterLabel}
                          className="group inline-flex h-8 w-8 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary) sm:h-7 sm:w-7"
                        >
                          <Maximize2
                            className="icon-expand h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </button>
                      </Tooltip>
                    </div>
                  </>
                )}
              </div>
            </div>

            {mediaKind === "photo" && previewUrl && photoMeta ? (
              <BeforeAfterStage
                beforeUrl={encodedPhoto?.transformedBeforeUrl ?? previewUrl}
                afterUrl={encodedPhoto?.objectUrl ?? null}
                width={encodedPhoto?.width ?? photoMeta.width}
                height={encodedPhoto?.height ?? photoMeta.height}
                beforeLabel={t.beforeLabel}
                afterLabel={t.afterLabel}
                updatingLabel={updatingPhoto ? t.updatingPreview : null}
                viewMode={photoViewMode}
                zoom={zoom}
                pan={pan}
                expanded={false}
                onPanChange={setPan}
                onZoomStep={handleZoomStep}
                onZoomChange={applyZoom}
              />
            ) : mediaKind === "video" && previewUrl && videoMeta ? (
              <div className="flex w-full flex-1 items-center justify-center p-3 sm:p-4">
                <div
                  style={
                    useVideoCropPreview
                      ? ({ "--crop-ratio": String(videoCropRatio) } as CSSProperties)
                      : undefined
                  }
                  className={
                    useVideoCropPreview
                      ? "video-crop-stage relative overflow-hidden bg-[#0e0d0c]"
                      : "contents"
                  }
                >
                  <video
                    ref={videoRef}
                    key={
                      stageTab === "result" && activeSegment
                        ? activeSegment.objectUrl
                        : previewUrl
                    }
                    src={
                      stageTab === "result" && activeSegment
                        ? activeSegment.objectUrl
                        : previewUrl
                    }
                    muted={stageTab === "original" ? videoMuted : false}
                    controls={stageTab === "result"}
                    playsInline
                    preload="metadata"
                    onClick={() => {
                      if (stageTab === "original") {
                        handleVideoTogglePlay();
                      }
                    }}
                    onPlay={() => setVideoPlaying(true)}
                    onPause={() => setVideoPlaying(false)}
                    onTimeUpdate={(event) => {
                      const current = event.currentTarget.currentTime;
                      setVideoCurrentTime(current);
                      if (
                        stageTab === "original" &&
                        !event.currentTarget.paused &&
                        current >= trimEndSec
                      ) {
                        if (loopSelection) {
                          event.currentTarget.currentTime = trimStartSec;
                          setVideoCurrentTime(trimStartSec);
                        } else {
                          event.currentTarget.pause();
                          event.currentTarget.currentTime = trimStartSec;
                          setVideoCurrentTime(trimStartSec);
                        }
                      }
                    }}
                    style={{
                      objectPosition: useVideoCropPreview
                        ? `${videoCropPosPct}% ${videoCropPosPct}%`
                        : undefined,
                      filter:
                        stageTab === "original" && videoCssFilter !== "none"
                          ? videoCssFilter
                          : undefined,
                    }}
                    className={
                      useVideoCropPreview
                        ? "absolute inset-0 h-full w-full cursor-pointer object-cover"
                        : `max-h-[52svh] max-w-full bg-[#0e0d0c] object-contain lg:max-h-[calc(100dvh-15rem)] ${
                            stageTab === "original" ? "cursor-pointer" : ""
                          }`
                    }
                  />
                </div>
              </div>
            ) : null}

            {mediaKind === "photo" && photoMeta ? (
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-(--border-hairline) bg-(--surface-canvas) px-3.5 py-2.5 sm:px-5">
                <div className="font-mono-tech flex flex-wrap items-center gap-1.5 text-xs sm:gap-2">
                  <span className="text-(--ink-secondary)">
                    {formatBytes(photoMeta.sizeBytes)}
                  </span>
                  <span aria-hidden="true" className="text-(--ink-muted)">
                    →
                  </span>
                  <span className="font-semibold text-(--ink-primary)">
                    {encodedPhoto ? formatBytes(encodedPhoto.sizeBytes) : "..."}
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

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-0.5 rounded-full border border-(--border-hairline) bg-(--surface-panel) p-0.5">
                    <Tooltip
                      label={t.zoomOutLabel}
                      side="top"
                      disabled={zoom <= 1.001}
                    >
                      <button
                        type="button"
                        disabled={zoom <= 1.001}
                        onClick={() => handleZoomStep(-0.5)}
                        aria-label={t.zoomOutLabel}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-(--ink-secondary) hover:bg-(--surface-canvas) hover:text-(--ink-primary) disabled:opacity-35"
                      >
                        <Minus className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </Tooltip>

                    <Tooltip label={t.shortcutCycleZoom} side="top">
                      <button
                        type="button"
                        onClick={handleCycleZoom}
                        className="font-mono-tech min-w-11 rounded-full px-1.5 py-0.5 text-[0.7rem] font-medium text-(--ink-primary) hover:bg-(--surface-canvas)"
                      >
                        {zoomPercentLabel}
                      </button>
                    </Tooltip>

                    <Tooltip label={t.zoomInLabel} side="top" disabled={zoom >= 4}>
                      <button
                        type="button"
                        disabled={zoom >= 4}
                        onClick={() => handleZoomStep(0.5)}
                        aria-label={t.zoomInLabel}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-(--ink-secondary) hover:bg-(--surface-canvas) hover:text-(--ink-primary) disabled:opacity-35"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </Tooltip>

                    {zoom > 1.001 ? (
                      <Tooltip label={t.resetViewLabel} shortcut="0" side="top">
                        <button
                          type="button"
                          onClick={resetViewport}
                          aria-label={t.resetViewLabel}
                          className="group inline-flex h-6 w-6 items-center justify-center rounded-full text-(--accent) hover:bg-(--surface-canvas)"
                        >
                          <RotateCcw
                            className="icon-nudge-ccw h-3 w-3"
                            aria-hidden="true"
                          />
                        </button>
                      </Tooltip>
                    ) : null}
                  </div>

                  {canShareFiles && encodedPhoto ? (
                    <button
                      type="button"
                      onClick={() =>
                        triggerShare(
                          encodedPhoto.blob,
                          encodedPhoto.fileName,
                          encodedPhoto.mimeType,
                          encodedPhoto.objectUrl
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-(--border-hairline) px-3 py-1 text-xs font-medium text-(--ink-primary) hover:border-(--border-strong)"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.shareButton}</span>
                    </button>
                  ) : null}
                </div>
              </div>
            ) : mediaKind === "video" && videoMeta && previewUrl ? (
              stageTab === "result" && activeSegment ? (
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-(--border-hairline) bg-(--surface-canvas) px-4 py-2.5 sm:px-5">
                  <div className="font-mono-tech flex flex-wrap items-center gap-2 text-xs text-(--ink-secondary)">
                    <span className="font-semibold text-(--ink-primary)">
                      {formatBytes(activeSegment.sizeBytes)}
                    </span>
                    <span aria-hidden="true" className="text-(--ink-secondary)">
                ·
              </span>
                    <span>{formatDuration(activeSegment.durationSec)}</span>
                    <span aria-hidden="true" className="text-(--ink-secondary)">
                ·
              </span>
                    <span>{activeSegment.videoBitrateKbps} kbps</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {canShareFiles ? (
                      <button
                        type="button"
                        onClick={() =>
                          triggerShare(
                            activeSegment.blob,
                            activeSegment.fileName,
                            "video/mp4",
                            activeSegment.objectUrl
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-full border border-(--border-hairline) px-3.5 py-1.5 text-xs font-medium text-(--ink-primary) hover:border-(--border-strong)"
                      >
                        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.shareButton}</span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() =>
                        triggerDownload(
                          activeSegment.objectUrl,
                          activeSegment.fileName
                        )
                      }
                      className="group inline-flex items-center gap-1.5 rounded-full bg-(--ink-primary) px-4 py-1.5 text-xs font-medium text-(--surface-canvas) hover:opacity-90"
                    >
                      <Download
                        className="icon-nudge-down h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span>{t.downloadButton}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <VideoTimeline
                  t={t}
                  videoUrl={previewUrl}
                  videoRef={videoRef}
                  duration={videoMeta.duration}
                  currentTime={videoCurrentTime}
                  isPlaying={videoPlaying}
                  muted={videoMuted}
                  loopSelection={loopSelection}
                  trimStartSec={trimStartSec}
                  trimEndSec={trimEndSec}
                  splitDuration={splitDuration}
                  disabled={processingVideo}
                  onTogglePlay={handleVideoTogglePlay}
                  onToggleMute={() => setVideoMuted((prev) => !prev)}
                  onToggleLoop={() => setLoopSelection((prev) => !prev)}
                  onSeek={handleVideoSeek}
                  onStepFrame={handleVideoStepFrame}
                  onSetIn={handleVideoSetIn}
                  onSetOut={handleVideoSetOut}
                  onTrimChange={(s, e) => {
                    setTrimStartSec(s);
                    setTrimEndSec(e);
                  }}
                />
              )
            ) : null}
          </section>

          <aside className="flex flex-col border-t border-(--border-hairline) bg-(--surface-canvas) lg:h-[calc(100dvh-3.25rem)] lg:border-t-0 lg:border-l">
            <div className="inspector-scroll flex-1 lg:overflow-y-auto">
              {mediaKind === "photo" ? (
                <PresetSelector
                  mediaKind="photo"
                  t={t}
                  presetId={presetId}
                  orientation={orientation}
                  photoAdvanced={photoAdvanced}
                  disabled={false}
                  onPresetChange={handlePresetChange}
                  onOrientationChange={handleOrientationChange}
                  onPhotoAdvancedChange={handlePhotoAdvancedChange}
                  onAdvancedReset={handleAdvancedReset}
                />
              ) : videoMeta ? (
                <PresetSelector
                  mediaKind="video"
                  t={t}
                  presetId={presetId}
                  splitDuration={splitDuration}
                  orientation={orientation}
                  advanced={videoAdvanced}
                  show60sHint={show60sHint}
                  disabled={processingVideo}
                  onPresetChange={handlePresetChange}
                  onSplitChange={setSplitDuration}
                  onOrientationChange={handleOrientationChange}
                  onAdvancedChange={setVideoAdvanced}
                  onAdvancedReset={handleAdvancedReset}
                />
              ) : null}

              <OutputList
                key={outputBatchId}
                t={t}
                mediaKind={mediaKind === "photo" ? "photo" : "video"}
                segments={segments}
                photo={encodedPhoto}
                whatsappEnabled={whatsappEnabled}
              />
            </div>

            <div className="safe-bottom sticky bottom-0 z-30 space-y-2.5 border-t border-(--border-hairline) bg-(--surface-canvas) px-4 pt-3 shadow-[0_2px_0_var(--surface-canvas)] sm:px-5 sm:pt-3.5 lg:static lg:shadow-none">
                {mediaKind === "video" && showLargeHint && !processingVideo ? (
                  <p className="flex items-start gap-1.5 text-[0.72rem]/relaxed text-(--ink-secondary)">
                    <Info
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-(--accent)"
                      aria-hidden="true"
                    />
                    <span>{t.warningLargeVideo}</span>
                  </p>
                ) : null}

                {processingVideo && progress ? (
                  <div className="reveal-soft space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span
                        role="status"
                        aria-live="polite"
                        className="font-medium text-(--ink-primary)"
                      >
                        {progressLabel}
                      </span>
                      <span className="font-mono-tech shrink-0 text-[0.68rem] text-(--ink-secondary)">
                        {progress.engineMode === "multi-thread"
                          ? t.engineMultiThread
                          : t.engineSingleThread}
                      </span>
                    </div>
                    {progress.phase === "loading" &&
                    (percent === 0 || percent >= 100) ? (
                      <progress
                        className="hd-progress"
                        aria-label={progressLabel}
                      />
                    ) : (
                      <progress
                        className="hd-progress"
                        max={100}
                        value={percent}
                        aria-label={progressLabel}
                      />
                    )}
                  </div>
                ) : null}

                {errorMessage ? (
                  <div
                    role="alert"
                    className="reveal-soft flex items-start gap-2 border-l-2 border-(--danger) pl-2.5 text-xs text-(--danger)"
                  >
                    <AlertCircle
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{errorMessage}</span>
                  </div>
                ) : null}

                {mediaKind === "photo" ? (
                  <button
                    type="button"
                    disabled={!encodedPhoto || updatingPhoto}
                    onClick={() => {
                      if (encodedPhoto) {
                        triggerDownload(
                          encodedPhoto.objectUrl,
                          encodedPhoto.fileName
                        );
                      }
                    }}
                    className="cta-primary group inline-flex min-h-10.5 w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed"
                  >
                    <Download
                      className="icon-nudge-down h-4 w-4"
                      aria-hidden="true"
                    />
                    <span>{t.exportPhotoButton}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!file || !videoMeta || processingVideo}
                      onClick={handleProcessVideo}
                      className="cta-primary inline-flex min-h-10.5 flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed"
                    >
                      <SlidersHorizontal
                        className="h-4 w-4"
                        aria-hidden="true"
                      />
                      <span>
                        {segments.length > 0
                          ? t.reoptimizeButton
                          : t.processButton}
                      </span>
                    </button>

                    {processingVideo ? (
                      <button
                        type="button"
                        onClick={handleCancel}
                        className="inline-flex min-h-10.5 items-center gap-1.5 rounded-lg border border-(--border-hairline) px-3.5 py-2.5 text-sm font-medium text-(--ink-primary) hover:border-(--border-strong)"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                        <span>{t.cancelButton}</span>
                      </button>
                    ) : null}
                  </div>
                )}
              </div>
            </aside>
        </main>
      )}

      {!hasMedia ? (
        <footer className="safe-bottom border-t border-(--border-hairline) px-4 pt-5 sm:px-6 sm:py-5 lg:px-8">
          <div className="flex w-full flex-col items-center gap-3.5 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-(--ink-muted) sm:justify-start">
              <span className="inline-flex items-center gap-1.5 font-medium text-(--ink-primary)">
                <BrandMark size={17} />
                <span>{BRAND.name}</span>
              </span>
              <span aria-hidden="true" className="text-(--ink-secondary)">
                ·
              </span>
              <a
                href={`${BRAND.repoUrl}/blob/main/LICENSE`}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-(--ink-primary)"
              >
                {t.footerLicense}
              </a>
            </div>

            <div className="flex flex-col items-center gap-3 text-xs text-(--ink-secondary) sm:flex-row sm:gap-5">
              <nav
                aria-label={t.footerColProject}
                className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5"
              >
                <a
                  href={BRAND.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-0.5 hover:text-(--ink-primary)"
                >
                  {t.footerRepo}
                </a>
                <a
                  href={`${BRAND.repoUrl}/blob/main/SECURITY.md`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-0.5 hover:text-(--ink-primary)"
                >
                  {t.footerSecurityLink}
                </a>
                <a
                  href={`${BRAND.repoUrl}/issues`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-0.5 hover:text-(--ink-primary)"
                >
                  {t.footerIssues}
                </a>
              </nav>

              <span
                aria-hidden="true"
                className="hidden h-3.5 w-px bg-(--border-hairline) sm:inline-block"
              />

              <div className="flex items-center gap-2">
                <Tooltip label={`GitHub ${BRAND.githubHandle}`} side="top">
                  <a
                    href={BRAND.githubProfileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`GitHub ${BRAND.githubHandle}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-(--ink-secondary) hover:bg-(--surface-recessed) hover:text-(--ink-primary)"
                  >
                    <GitHubIcon className="h-4 w-4" />
                  </a>
                </Tooltip>
                <Tooltip label={`Instagram ${BRAND.instagramHandle}`} side="top">
                  <a
                    href={BRAND.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Instagram ${BRAND.instagramHandle}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-(--ink-secondary) hover:bg-(--surface-recessed) hover:text-(--ink-primary)"
                  >
                    <InstagramIcon className="h-4 w-4" />
                  </a>
                </Tooltip>
                <Tooltip label={`TikTok ${BRAND.tiktokHandle}`} side="top">
                  <a
                    href={BRAND.tiktokUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`TikTok ${BRAND.tiktokHandle}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-(--ink-secondary) hover:bg-(--surface-recessed) hover:text-(--ink-primary)"
                  >
                    <TikTokIcon className="h-4 w-4" />
                  </a>
                </Tooltip>
              </div>
            </div>
          </div>
        </footer>
      ) : null}

      {hasMedia && mediaKind ? (
        <MediaLightbox
          open={lightboxOpen}
          mediaKind={mediaKind}
          t={t}
          onClose={handleCloseLightbox}
          photoBeforeUrl={encodedPhoto?.transformedBeforeUrl ?? previewUrl}
          photoAfterUrl={encodedPhoto?.objectUrl ?? null}
          photoWidth={encodedPhoto?.width ?? photoMeta?.width ?? 1}
          photoHeight={encodedPhoto?.height ?? photoMeta?.height ?? 1}
          photoOriginalBytes={photoMeta?.sizeBytes ?? 0}
          photoEncodedBytes={encodedPhoto?.sizeBytes ?? null}
          photoDeltaPercent={photoDeltaPercent}
          photoFormatLabel={t.photoFormatLabels[photoAdvanced.format]}
          photoQualityUsed={encodedPhoto?.qualityUsed ?? null}
          photoUpdating={updatingPhoto}
          photoViewMode={photoViewMode}
          onPhotoViewModeChange={setPhotoViewMode}
          zoom={zoom}
          pan={pan}
          zoomPercentLabel={zoomPercentLabel}
          onPanChange={setPan}
          onZoomStep={handleZoomStep}
          onZoomChange={applyZoom}
          onCycleZoom={handleCycleZoom}
          onResetViewport={resetViewport}
          canShare={canShareFiles}
          onSharePhoto={
            encodedPhoto
              ? () =>
                  triggerShare(
                    encodedPhoto.blob,
                    encodedPhoto.fileName,
                    encodedPhoto.mimeType,
                    encodedPhoto.objectUrl
                  )
              : undefined
          }
          onDownloadPhoto={
            encodedPhoto
              ? () => triggerDownload(encodedPhoto.objectUrl, encodedPhoto.fileName)
              : undefined
          }
          videoSrc={
            stageTab === "result" && activeSegment
              ? activeSegment.objectUrl
              : previewUrl
          }
          videoFilter={videoCssFilter}
          videoOrientation={orientation}
          videoCropOffset={videoAdvanced.cropOffset}
          videoInitialTime={lightboxVideoInit.time}
          videoAutoPlay={lightboxVideoInit.autoPlay}
          videoMuted={videoMuted}
          onToggleVideoMute={() => setVideoMuted((prev) => !prev)}
          videoTrimStart={trimStartSec}
          videoTrimEnd={trimEndSec}
          videoDuration={videoMeta?.duration ?? 0}
          videoLoopSelection={loopSelection}
          videoIsResult={stageTab === "result" && Boolean(activeSegment)}
          videoSegments={segments}
          videoActiveClipIndex={activeClipIndex}
          onSelectClip={(idx) => {
            setActiveClipIndex(idx);
            setLightboxVideoInit({ time: 0, autoPlay: true });
          }}
          onShareVideo={
            activeSegment
              ? () =>
                  triggerShare(
                    activeSegment.blob,
                    activeSegment.fileName,
                    "video/mp4",
                    activeSegment.objectUrl
                  )
              : undefined
          }
          onDownloadVideo={
            activeSegment
              ? () =>
                  triggerDownload(activeSegment.objectUrl, activeSegment.fileName)
              : undefined
          }
        />
      ) : null}
    </div>
  );
}
