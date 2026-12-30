"use client";

import type { CSSProperties } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertCircle,
  Download,
  Info,
  Share2,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { BRAND } from "@/lib/brand";
import { DICTIONARIES, saveLocalePreference, type Locale } from "@/lib/i18n";
import { getDeviceProfile } from "@/lib/media/device";
import type { EncodedSegment, EncodeProgress } from "@/lib/media/ffmpeg";
import {
  clearPhotoCache,
  computePhotoDimensions,
  getPhotoPresetDefaults,
  optimizePhotoForWhatsApp,
  readPhotoMetadata,
  type EncodedPhoto,
  type PhotoAdvancedSettings,
  type PhotoMetadata,
  type PhotoRotation,
} from "@/lib/media/photo";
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
} from "@/lib/media/presets";
import type { PhotoViewMode } from "@/components/photo/BeforeAfterStage";
import { Tooltip } from "@/components/ui/Tooltip";
import { ZoomPopover } from "@/components/ui/ZoomPopover";
import { LandingHero } from "./LandingHero";
import { OutputList } from "./OutputList";
import { StageToolbar } from "./StageToolbar";
import { StudioFooter } from "./StudioFooter";
import { StudioHeader } from "./StudioHeader";

const MediaLightbox = dynamic(
  () =>
    import("@/components/lightbox/MediaLightbox").then(
      (mod) => mod.MediaLightbox
    ),
  { ssr: false }
);

const BeforeAfterStage = dynamic(
  () =>
    import("@/components/photo/BeforeAfterStage").then(
      (mod) => mod.BeforeAfterStage
    ),
  { ssr: false }
);

const PhotoInspector = dynamic(
  () =>
    import("@/components/photo/PhotoInspector").then(
      (mod) => mod.PhotoInspector
    ),
  { ssr: false }
);

const VideoInspector = dynamic(
  () =>
    import("@/components/video/VideoInspector").then(
      (mod) => mod.VideoInspector
    ),
  { ssr: false }
);

const VideoTimeline = dynamic(
  () =>
    import("@/components/video/VideoTimeline").then((mod) => mod.VideoTimeline),
  { ssr: false }
);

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

const MAX_HISTORY = 30;
const MIN_TRIM_GAP = 0.5;
const VIDEO_MEMORY_BUFFER_LIMIT_BYTES = 30 * 1024 * 1024;

async function snapshotFileToMemory(
  file: File,
  fallbackType: string
): Promise<File> {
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

async function predecodeImageUrl(url: string): Promise<HTMLImageElement | null> {
  if (typeof window === "undefined") {
    return null;
  }
  const img = new window.Image();
  img.src = url;
  if (typeof img.decode === "function") {
    await img.decode().catch(() => {});
    return img;
  }
  await new Promise<void>((resolve) => {
    img.onload = () => resolve();
    img.onerror = () => resolve();
  });
  return img;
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
  const [photoMorphing, setPhotoMorphing] = useState(false);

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
  const [mediaSessionKey, setMediaSessionKey] = useState(0);
  const [exitingStudio, setExitingStudio] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const ffmpegModuleLoadedRef = useRef(false);
  const segmentsRef = useRef<EncodedSegment[]>([]);
  const encodedPhotoRef = useRef<EncodedPhoto | null>(null);
  const previewRef = useRef<string | null>(null);
  const photoRunIdRef = useRef(0);
  const lastTimeStateSyncRef = useRef(0);
  const exitTimerRef = useRef<number | null>(null);
  const morphTimerRef = useRef<number | null>(null);
  const predecodedImagesRef = useRef<Array<HTMLImageElement | null>>([]);
  const prevPhotoRatioRef = useRef<{ session: number; ratio: number } | null>(
    null
  );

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
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
      if (morphTimerRef.current !== null) {
        window.clearTimeout(morphTimerRef.current);
      }
      abortRef.current?.abort();
      if (previewRef.current) {
        URL.revokeObjectURL(previewRef.current);
      }
      clearPhotoCache();
      predecodedImagesRef.current = [];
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
    clearPhotoCache();
    predecodedImagesRef.current = [];
    revokeEncodedPhotoUrls(encodedPhotoRef.current);
    setPhotoMorphing(false);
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

  const resetFfmpegIfLoaded = useCallback(() => {
    if (!ffmpegModuleLoadedRef.current) {
      return;
    }
    void import("@/lib/media/ffmpeg").then((mod) => {
      mod.resetFfmpegEngine();
    });
  }, []);

  const handleClearMedia = useCallback(() => {
    if (processingVideo || exitingStudio) {
      return;
    }
    const performClear = () => {
      photoRunIdRef.current += 1;
      clearOutputs();
      clearPhotoCache();
      resetFfmpegIfLoaded();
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
      setExitingStudio(false);
      resetViewport();
    };

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion) {
      performClear();
      return;
    }

    setExitingStudio(true);
    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      performClear();
    }, 150);
  }, [
    clearOutputs,
    exitingStudio,
    processingVideo,
    resetFfmpegIfLoaded,
    resetViewport,
  ]);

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
          resetFfmpegIfLoaded();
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
          setMediaSessionKey((prev) => prev + 1);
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
        const { readVideoMetadata } = await import("@/lib/media/ffmpeg");
        ffmpegModuleLoadedRef.current = true;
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
        setMediaSessionKey((prev) => prev + 1);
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
      resetFfmpegIfLoaded,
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
    const current = videoRef.current?.currentTime ?? 0;
    const clamped = Number(
      Math.max(0, Math.min(current, trimEndSec - MIN_TRIM_GAP)).toFixed(2)
    );
    setTrimStartSec(clamped);
  }, [trimEndSec]);

  const handleVideoSetOut = useCallback(() => {
    if (!videoMeta) {
      return;
    }
    const current = videoRef.current?.currentTime ?? 0;
    const clamped = Number(
      Math.min(
        videoMeta.duration,
        Math.max(current, trimStartSec + MIN_TRIM_GAP)
      ).toFixed(2)
    );
    setTrimEndSec(clamped);
  }, [trimStartSec, videoMeta]);

  const handleOpenLightbox = useCallback(() => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("statushd:dismiss-tooltips"));
    }
    if (mediaKind === "video") {
      const el = videoRef.current;
      const startTime = el?.currentTime ?? 0;
      const wasPlaying = Boolean(el && !el.paused);
      if (el && !el.paused) {
        el.pause();
      }
      setLightboxVideoInit({ time: startTime, autoPlay: wasPlaying });
    }
    setLightboxOpen(true);
  }, [mediaKind]);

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
        if (
          item.kind === "file" &&
          (item.type.startsWith("image/") || item.type.startsWith("video/"))
        ) {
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
        if (processingVideo) {
          return;
        }
        event.preventDefault();
        handleOpenLightbox();
        return;
      }

      if (mediaKind === "photo") {
        if (event.key === "0") {
          event.preventDefault();
          resetViewport();
        } else if (event.key === "+" || event.key === "=") {
          event.preventDefault();
          handleZoomStep(0.25);
        } else if (event.key === "-") {
          event.preventDefault();
          handleZoomStep(-0.25);
        }
        return;
      }

      if (mediaKind === "video" && stageTab === "original" && !processingVideo) {
        if (event.key === " ") {
          event.preventDefault();
          handleVideoTogglePlay();
        } else if (event.key === "Home") {
          event.preventDefault();
          handleVideoSeek(trimStartSec);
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
        } else if (lower === "l") {
          event.preventDefault();
          setLoopSelection((prev) => !prev);
        } else if (lower === "m") {
          event.preventDefault();
          setVideoMuted((prev) => !prev);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    file,
    handleOpenLightbox,
    handleRedo,
    handleUndo,
    handleVideoSeek,
    handleVideoSetIn,
    handleVideoSetOut,
    handleVideoStepFrame,
    handleVideoTogglePlay,
    handleZoomStep,
    lightboxOpen,
    mediaKind,
    processingVideo,
    resetViewport,
    stageTab,
    trimStartSec,
  ]);

  const targetPhotoDims = useMemo(() => {
    if (!photoMeta) {
      return null;
    }
    return computePhotoDimensions(
      photoMeta.width,
      photoMeta.height,
      orientation,
      photoAdvanced.maxEdge,
      photoAdvanced.rotation,
      photoAdvanced.cropOffset
    );
  }, [
    orientation,
    photoAdvanced.cropOffset,
    photoAdvanced.maxEdge,
    photoAdvanced.rotation,
    photoMeta,
  ]);
  const photoDisplayRatio = targetPhotoDims
    ? targetPhotoDims.targetWidth / Math.max(1, targetPhotoDims.targetHeight)
    : 1;

  useEffect(() => {
    if (morphTimerRef.current !== null) {
      window.clearTimeout(morphTimerRef.current);
      morphTimerRef.current = null;
    }
    if (mediaKind !== "photo" || !photoMeta) {
      prevPhotoRatioRef.current = null;
      return;
    }
    const prev = prevPhotoRatioRef.current;
    prevPhotoRatioRef.current = {
      session: mediaSessionKey,
      ratio: photoDisplayRatio,
    };
    if (!prev || prev.session !== mediaSessionKey) {
      return;
    }
    if (Math.abs(prev.ratio - photoDisplayRatio) <= 0.01) {
      return;
    }
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      return;
    }
    const startTimer = window.setTimeout(() => {
      setPhotoMorphing(true);
    }, 0);
    morphTimerRef.current = window.setTimeout(() => {
      morphTimerRef.current = null;
      setPhotoMorphing(false);
    }, 320);
    return () => {
      window.clearTimeout(startTimer);
      if (morphTimerRef.current !== null) {
        window.clearTimeout(morphTimerRef.current);
        morphTimerRef.current = null;
      }
    };
  }, [mediaKind, mediaSessionKey, photoDisplayRatio, photoMeta]);

  useEffect(() => {
    if (mediaKind !== "photo" || !file || !photoMeta) {
      return;
    }

    const runId = photoRunIdRef.current + 1;
    photoRunIdRef.current = runId;

    const currentEncoded = encodedPhotoRef.current;
    const isRatioChanging = Boolean(
      currentEncoded &&
        Math.abs(
          currentEncoded.width / Math.max(1, currentEncoded.height) -
            photoDisplayRatio
        ) > 0.025
    );
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const debounceMs =
      isRatioChanging && !reducedMotion
        ? 310
        : getDeviceProfile().photoDebounceMs;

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

        const decodeTasks = [predecodeImageUrl(nextEncoded.objectUrl)];
        if (nextEncoded.transformedBeforeUrl) {
          decodeTasks.push(predecodeImageUrl(nextEncoded.transformedBeforeUrl));
        }
        const decodedImgs = await Promise.all(decodeTasks);

        if (photoRunIdRef.current !== runId) {
          revokeEncodedPhotoUrls(nextEncoded);
          return;
        }

        const prevEncoded = encodedPhotoRef.current;
        predecodedImagesRef.current = decodedImgs;
        setEncodedPhoto(nextEncoded);
        setOutputBatchId((prev) => prev + 1);
        if (prevEncoded) {
          window.requestAnimationFrame(() => {
            revokeEncodedPhotoUrls(prevEncoded);
          });
        }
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
    }, debounceMs);

    return () => window.clearTimeout(timer);
  }, [
    file,
    mediaKind,
    orientation,
    photoAdvanced,
    photoDisplayRatio,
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

    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
    }
    setVideoPlaying(false);
    setLightboxOpen(false);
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
      const { encodeVideoForWhatsApp } = await import("@/lib/media/ffmpeg");
      ffmpegModuleLoadedRef.current = true;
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
  const zoomPercentLabel =
    zoom <= 1.001 ? t.zoomFitLabel : `${Math.round(zoom * 100)}%`;
  const rotatedBaseW =
    photoMeta && photoAdvanced.rotation % 180 !== 0
      ? photoMeta.height
      : (photoMeta?.width ?? 1);
  const rotatedBaseH =
    photoMeta && photoAdvanced.rotation % 180 !== 0
      ? photoMeta.width
      : (photoMeta?.height ?? 1);
  const basePhotoRatio = Math.max(1, rotatedBaseW) / Math.max(1, rotatedBaseH);
  const photoEncodedRatioMismatch = Boolean(
    encodedPhoto &&
      Math.abs(
        encodedPhoto.width / Math.max(1, encodedPhoto.height) -
          photoDisplayRatio
      ) > 0.025
  );
  const encodedMatchesBaseRatio = Boolean(
    encodedPhoto &&
      Math.abs(
        encodedPhoto.width / Math.max(1, encodedPhoto.height) - basePhotoRatio
      ) <= 0.025
  );
  const holdPhotoForMorph = photoMorphing || photoEncodedRatioMismatch;
  const keepEnhancedDuringMorph = Boolean(
    holdPhotoForMorph && encodedMatchesBaseRatio && encodedPhoto
  );
  const useUncroppedPhotoMorph = Boolean(
    holdPhotoForMorph &&
      !keepEnhancedDuringMorph &&
      photoAdvanced.rotation === 0 &&
      !photoAdvanced.flipHorizontal &&
      previewUrl
  );
  const photoCropPosPct =
    (Math.max(-100, Math.min(100, photoAdvanced.cropOffset)) + 100) / 2;
  const stagePhotoObjectPosition =
    (keepEnhancedDuringMorph || useUncroppedPhotoMorph) && orientation !== "auto"
      ? `${photoCropPosPct}% ${photoCropPosPct}%`
      : "50% 50%";
  const fallbackStalePhotoUrl =
    encodedPhoto?.transformedBeforeUrl ??
    encodedPhoto?.objectUrl ??
    previewUrl;
  const stagePhotoBeforeUrl = keepEnhancedDuringMorph
    ? (encodedPhoto?.transformedBeforeUrl ?? previewUrl)
    : useUncroppedPhotoMorph
      ? previewUrl
      : holdPhotoForMorph
        ? fallbackStalePhotoUrl
        : (encodedPhoto?.transformedBeforeUrl ?? previewUrl);
  const stagePhotoAfterUrl = keepEnhancedDuringMorph
    ? (encodedPhoto?.objectUrl ?? null)
    : useUncroppedPhotoMorph
      ? previewUrl
      : holdPhotoForMorph
        ? fallbackStalePhotoUrl
        : (encodedPhoto?.objectUrl ?? null);
  const useVideoCropPreview =
    mediaKind === "video" &&
    stageTab === "original" &&
    orientation !== "auto";
  const videoCropRatio = orientation === "portrait" ? 9 / 16 : 16 / 9;
  const videoStageRatio =
    orientation !== "auto" && (stageTab === "original" || Boolean(activeSegment))
      ? videoCropRatio
      : videoMeta && videoMeta.width > 0 && videoMeta.height > 0
        ? videoMeta.width / videoMeta.height
        : 16 / 9;
  const videoCropPosPct =
    (Math.max(-100, Math.min(100, videoAdvanced.cropOffset)) + 100) / 2;

  return (
    <div className="flex min-h-dvh w-full flex-col bg-(--surface-canvas) text-(--ink-primary)">
      <a
        href="#studio-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-100 focus:rounded-md focus:bg-(--ink-primary) focus:px-3 focus:py-1.5 focus:text-xs focus:font-semibold focus:text-(--surface-canvas)"
      >
        {BRAND.name}
      </a>
      <StudioHeader
        t={t}
        locale={locale}
        hasMedia={hasMedia}
        mediaKind={mediaKind}
        activeFileName={activeFileName}
        processingVideo={processingVideo}
        onLocaleChange={handleLocaleChange}
        onReplaceFile={() => fileInputRef.current?.click()}
        onClearMedia={handleClearMedia}
      />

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
        <LandingHero
          t={t}
          draggingOver={draggingOver}
          errorMessage={errorMessage}
          onDragStateChange={setDraggingOver}
          onFileDrop={(dropped) => void handleFileSelected(dropped)}
        />
      ) : (
        <main
          id="studio-main"
          className={`reveal-soft grid w-full flex-1 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_360px] ${
            exitingStudio ? "studio-shell-exit pointer-events-none" : ""
          }`}
        >
          <section className="studio-stage-grid flex min-h-104 flex-col justify-between lg:h-[calc(100dvh-3.25rem)]">
            <StageToolbar
              t={t}
              mediaKind={mediaKind}
              activeFileName={activeFileName}
              processingVideo={processingVideo}
              onReplaceFile={() => fileInputRef.current?.click()}
              onClearMedia={handleClearMedia}
              onOpenLightbox={handleOpenLightbox}
              photoViewMode={photoViewMode}
              onPhotoViewModeChange={setPhotoViewMode}
              photoFlipHorizontal={photoAdvanced.flipHorizontal}
              rotateTick={rotateTick}
              canUndo={canUndo}
              canRedo={canRedo}
              onRotatePhoto={handleRotatePhoto}
              onFlipPhoto={handleFlipPhoto}
              onUndo={handleUndo}
              onRedo={handleRedo}
              photoMeta={photoMeta}
              encodedPhoto={encodedPhoto}
              targetPhotoWidth={targetPhotoDims?.targetWidth}
              targetPhotoHeight={targetPhotoDims?.targetHeight}
              photoFormat={photoAdvanced.format}
              videoMeta={videoMeta}
              segments={segments}
              stageTab={stageTab}
              onStageTabChange={setStageTab}
              activeClipIndex={activeClipIndex}
              onSelectClip={setActiveClipIndex}
              estimatedClipCount={estimatedClipCount}
            />

            {mediaKind === "photo" && previewUrl && photoMeta ? (
              <div
                key={`photo-stage-${mediaSessionKey}`}
                className="reveal-media flex w-full flex-1"
              >
                <BeforeAfterStage
                  beforeUrl={stagePhotoBeforeUrl ?? previewUrl}
                  afterUrl={stagePhotoAfterUrl}
                  width={targetPhotoDims?.targetWidth ?? encodedPhoto?.width ?? photoMeta.width}
                  height={targetPhotoDims?.targetHeight ?? encodedPhoto?.height ?? photoMeta.height}
                  displayRatio={photoDisplayRatio}
                  objectPosition={stagePhotoObjectPosition}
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
              </div>
            ) : mediaKind === "video" && previewUrl && videoMeta ? (
              <div
                key={`video-stage-${mediaSessionKey}`}
                className="reveal-media flex w-full flex-1 items-center justify-center p-3 sm:p-4"
              >
                <div
                  style={
                    {
                      "--crop-ratio": String(videoStageRatio),
                    } as CSSProperties
                  }
                  className="video-crop-stage relative overflow-hidden bg-[#0e0d0c]"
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
                    controls={stageTab === "result" && !processingVideo}
                    playsInline
                    preload="metadata"
                    onClick={() => {
                      if (stageTab === "original" && !processingVideo) {
                        handleVideoTogglePlay();
                      }
                    }}
                    onPlay={() => setVideoPlaying(true)}
                    onPause={(event) => {
                      setVideoPlaying(false);
                      setVideoCurrentTime(event.currentTarget.currentTime);
                    }}
                    onEnded={(event) => {
                      if (stageTab === "original") {
                        if (loopSelection) {
                          event.currentTarget.currentTime = trimStartSec;
                          setVideoCurrentTime(trimStartSec);
                          void event.currentTarget.play().catch(() => {});
                        } else {
                          event.currentTarget.currentTime = trimStartSec;
                          setVideoCurrentTime(trimStartSec);
                          setVideoPlaying(false);
                        }
                      }
                    }}
                    onTimeUpdate={(event) => {
                      const current = event.currentTarget.currentTime;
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
                        return;
                      }
                      const now = Date.now();
                      if (
                        event.currentTarget.paused ||
                        now - lastTimeStateSyncRef.current >= 450
                      ) {
                        lastTimeStateSyncRef.current = now;
                        setVideoCurrentTime(current);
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
                    className={`absolute inset-0 h-full w-full ${
                      stageTab === "original" ? "object-cover" : "object-contain"
                    } ${
                      processingVideo
                        ? "pointer-events-none"
                        : stageTab === "original"
                          ? "cursor-pointer"
                          : ""
                    }`}
                  />
                  <div
                    aria-hidden="true"
                    data-processing={processingVideo ? "true" : "false"}
                    className="processing-veil pointer-events-none absolute inset-0 z-10"
                  />
                </div>
              </div>
            ) : null}

            {mediaKind === "photo" && photoMeta ? (
              <div className="flex items-center justify-between gap-2 border-t border-(--border-hairline) bg-(--surface-canvas) px-3.5 py-2 sm:px-5">
                <div className="font-mono-tech flex min-w-0 items-center gap-1.5 text-xs whitespace-nowrap sm:gap-2">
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

                <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                  {encodedPhoto ? (
                    <Tooltip
                      label={t.shareButton}
                      side="top"
                      compactOnly
                      disabled={updatingPhoto}
                    >
                      <button
                        type="button"
                        disabled={updatingPhoto}
                        aria-label={t.shareButton}
                        onClick={() =>
                          triggerShare(
                            encodedPhoto.blob,
                            encodedPhoto.fileName,
                            encodedPhoto.mimeType,
                            encodedPhoto.objectUrl
                          )
                        }
                        className="inline-flex h-7 w-7 items-center justify-center gap-1.5 rounded-full border border-(--border-hairline) bg-(--surface-canvas) text-xs font-medium text-(--ink-primary) enabled:hover:border-(--border-strong) disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto sm:px-3"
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
                    variant="stage"
                    onZoomStep={handleZoomStep}
                    onZoomChange={applyZoom}
                  />
                </div>
              </div>
            ) : mediaKind === "video" && videoMeta && previewUrl ? (
              stageTab === "result" && activeSegment ? (
                <div className="flex items-center justify-between gap-2 border-t border-(--border-hairline) bg-(--surface-canvas) px-3.5 py-2 sm:px-5">
                  <div className="font-mono-tech flex min-w-0 items-center gap-1.5 truncate text-xs text-(--ink-secondary) sm:gap-2">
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

                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    <Tooltip label={t.shareButton} side="top" compactOnly>
                      <button
                        type="button"
                        aria-label={t.shareButton}
                        onClick={() =>
                          triggerShare(
                            activeSegment.blob,
                            activeSegment.fileName,
                            "video/mp4",
                            activeSegment.objectUrl
                          )
                        }
                        className="inline-flex h-7.5 w-7.5 items-center justify-center gap-1.5 rounded-full border border-(--border-hairline) bg-(--surface-canvas) text-xs font-medium text-(--ink-primary) hover:border-(--border-strong) sm:w-auto sm:px-3.5"
                      >
                        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">
                          {t.shareButton}
                        </span>
                      </button>
                    </Tooltip>

                    <button
                      type="button"
                      onClick={() =>
                        triggerDownload(
                          activeSegment.objectUrl,
                          activeSegment.fileName
                        )
                      }
                      className="group inline-flex h-7.5 items-center gap-1.5 rounded-full bg-(--ink-primary) px-3.5 text-xs font-medium whitespace-nowrap text-(--surface-canvas) hover:opacity-90 sm:px-4"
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
                <PhotoInspector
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
                <VideoInspector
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
                disabled={updatingPhoto || processingVideo}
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

      {!hasMedia ? <StudioFooter t={t} /> : null}

      {hasMedia && mediaKind && lightboxOpen ? (
        <MediaLightbox
          open={lightboxOpen}
          mediaKind={mediaKind}
          t={t}
          onClose={handleCloseLightbox}
          photoBeforeUrl={stagePhotoBeforeUrl}
          photoAfterUrl={stagePhotoAfterUrl}
          photoWidth={targetPhotoDims?.targetWidth ?? encodedPhoto?.width ?? photoMeta?.width ?? 1}
          photoHeight={targetPhotoDims?.targetHeight ?? encodedPhoto?.height ?? photoMeta?.height ?? 1}
          photoDisplayRatio={photoDisplayRatio}
          photoObjectPosition={stagePhotoObjectPosition}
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
              ? () =>
                  triggerDownload(encodedPhoto.objectUrl, encodedPhoto.fileName)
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
          videoDisplayRatio={videoStageRatio}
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
                  triggerDownload(
                    activeSegment.objectUrl,
                    activeSegment.fileName
                  )
              : undefined
          }
        />
      ) : null}
    </div>
  );
}
