"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Download,
  Film,
  FlipHorizontal2,
  Image as ImageIcon,
  Info,
  Maximize2,
  Minimize2,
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
import { OutputList } from "./OutputList";
import { PresetSelector } from "./PresetSelector";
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
  const [stageExpanded, setStageExpanded] = useState(false);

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
    setStageExpanded(false);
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
          const nextPhotoMeta = await readPhotoMetadata(nextFile);
          clearOutputs();
          if (previewRef.current) {
            URL.revokeObjectURL(previewRef.current);
          }
          const nextPreview = URL.createObjectURL(nextFile);
          const initialPhotoAdv = getPhotoPresetDefaults(presetId);
          setFile(nextFile);
          setMediaKind("photo");
          setPhotoMeta(nextPhotoMeta);
          setVideoMeta(null);
          setPreviewUrl(nextPreview);
          setPhotoAdvanced(initialPhotoAdv);
          setPhotoViewMode("split");
          setStageExpanded(false);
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
        const nextVideoMeta = await readVideoMetadata(nextFile);
        clearOutputs();
        if (previewRef.current) {
          URL.revokeObjectURL(previewRef.current);
        }
        const nextPreview = URL.createObjectURL(nextFile);
        setFile(nextFile);
        setMediaKind("video");
        setVideoMeta(nextVideoMeta);
        setPhotoMeta(null);
        setPreviewUrl(nextPreview);
        setTrimStartSec(0);
        setTrimEndSec(Number(nextVideoMeta.duration.toFixed(1)));
        setVideoCurrentTime(0);
        setVideoPlaying(false);
        setStageExpanded(false);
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

      if (event.key === "Escape" && stageExpanded) {
        event.preventDefault();
        setStageExpanded(false);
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

      if (!inInput && event.key.toLowerCase() === "f" && file) {
        event.preventDefault();
        setStageExpanded((prev) => !prev);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [file, handleRedo, handleUndo, mediaKind, stageExpanded]);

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
      } catch {
        if (photoRunIdRef.current === runId) {
          setErrorMessage(t.errorPhotoFailed);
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
    t.errorPhotoFailed,
  ]);

  const handlePresetChange = (nextPreset: PresetId) => {
    setPresetId(nextPreset);
    setVideoAdvanced(getPresetDefaults(nextPreset));
    const nextPhotoAdv: PhotoAdvancedSettings = {
      ...getPhotoPresetDefaults(nextPreset),
      rotation: photoAdvanced.rotation,
      flipHorizontal: photoAdvanced.flipHorizontal,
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
    if (mediaKind === "photo") {
      recordPhotoHistory({
        presetId,
        orientation: nextOrientation,
        advanced: photoAdvanced,
      });
    }
  };

  const handlePhotoAdvancedChange = (next: PhotoAdvancedSettings) => {
    setPhotoAdvanced(next);
    recordPhotoHistory(
      { presetId, orientation, advanced: next },
      true
    );
  };

  const handleRotatePhoto = () => {
    const nextRotation = (((photoAdvanced.rotation + 90) % 360) as PhotoRotation);
    const next = { ...photoAdvanced, rotation: nextRotation };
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

  const handleVideoTogglePlay = () => {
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
  };

  const handleVideoSeek = (sec: number) => {
    const el = videoRef.current;
    setVideoCurrentTime(sec);
    if (el) {
      el.currentTime = sec;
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

  const triggerDownload = (url: string, fileName: string) => {
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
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

  return (
    <div className="flex min-h-dvh w-full flex-col bg-(--surface-canvas) text-(--ink-primary)">
      {!stageExpanded ? (
        <header className="border-b border-(--border-hairline) px-5 sm:px-8">
          <div className="mx-auto flex h-13 max-w-400 items-center justify-between gap-4">
            {hasMedia ? (
              <button
                type="button"
                disabled={processingVideo}
                onClick={handleClearMedia}
                title={t.closeFile}
                className="flex min-w-0 cursor-pointer items-center gap-2.5 text-left disabled:cursor-not-allowed disabled:opacity-60"
              >
                <BrandMark size={25} />
                <span className="flex items-baseline gap-1 text-lg leading-none tracking-tight text-(--ink-primary)">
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
                <span className="flex items-baseline gap-1 text-lg leading-none tracking-tight text-(--ink-primary)">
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
                  className="inline-flex items-center gap-1.5 rounded-full border border-(--border-hairline) px-3 py-1 text-xs font-medium text-(--ink-primary) hover:border-(--border-strong) disabled:opacity-50"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>{t.changeFile}</span>
                </button>
                <button
                  type="button"
                  disabled={processingVideo}
                  onClick={handleClearMedia}
                  aria-label={t.closeFile}
                  title={t.closeFile}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-(--border-hairline) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary) disabled:opacity-50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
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
      ) : null}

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
        <main className="mx-auto flex w-full max-w-400 flex-1 flex-col items-center justify-center px-5 py-12 sm:px-8 sm:py-16">
          <div className="reveal-up w-full max-w-2xl space-y-8 text-center">
            <div className="space-y-3">
              <h1 className="font-display text-4xl leading-[1.08] font-medium tracking-tight text-(--ink-primary) sm:text-5xl">
                {t.heroTitle}
              </h1>
              <p className="mx-auto max-w-lg text-sm leading-relaxed text-(--ink-secondary) sm:text-base">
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
                className="mb-4 h-6 w-6 text-(--accent)"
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
        <main
          className={
            stageExpanded
              ? "fixed inset-0 z-50 flex flex-col bg-(--surface-canvas)"
              : "mx-auto grid w-full max-w-400 flex-1 lg:grid-cols-[minmax(0,1fr)_340px]"
          }
        >
          <section
            className={`studio-stage-grid flex flex-col justify-between ${
              stageExpanded
                ? "h-dvh w-full"
                : "min-h-104 lg:h-[calc(100dvh-3.25rem)]"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--border-hairline) bg-(--surface-canvas)/90 px-4 py-2 backdrop-blur-xs sm:px-5">
              <div className="flex min-w-0 items-center gap-2 md:hidden">
                <span className="max-w-36 truncate text-xs font-medium text-(--ink-primary)">
                  {activeFileName}
                </span>
                <button
                  type="button"
                  disabled={processingVideo}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-(--accent) disabled:opacity-50"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>{t.changeFile}</span>
                </button>
                <button
                  type="button"
                  disabled={processingVideo}
                  onClick={handleClearMedia}
                  aria-label={t.closeFile}
                  title={t.closeFile}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-(--border-hairline) text-(--ink-secondary)"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>

              {mediaKind === "photo" ? (
                <>
                  <div className="segment-track grid-cols-3 rounded-lg bg-(--surface-recessed) p-0.5">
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

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleRotatePhoto}
                      aria-label={t.rotateLabel}
                      title={t.rotateLabel}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary)"
                    >
                      <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={handleFlipPhoto}
                      aria-label={t.flipLabel}
                      aria-pressed={photoAdvanced.flipHorizontal}
                      title={t.flipLabel}
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-md border transition-colors ${
                        photoAdvanced.flipHorizontal
                          ? "border-(--accent) bg-(--accent-wash) text-(--accent)"
                          : "border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary)"
                      }`}
                    >
                      <FlipHorizontal2
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                    </button>

                    <span
                      aria-hidden="true"
                      className="mx-1 h-4 w-px bg-(--border-hairline)"
                    />

                    <button
                      type="button"
                      disabled={!canUndo}
                      onClick={handleUndo}
                      aria-label={t.undoLabel}
                      title={`${t.undoLabel} (Ctrl+Z)`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={!canRedo}
                      onClick={handleRedo}
                      aria-label={t.redoLabel}
                      title={`${t.redoLabel} (Ctrl+Shift+Z)`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {photoMeta && encodedPhoto ? (
                      <span className="font-mono-tech hidden text-[0.7rem] text-(--ink-secondary) sm:inline">
                        {photoMeta.width}×{photoMeta.height} →{" "}
                        <span className="text-(--ink-primary)">
                          {encodedPhoto.width}×{encodedPhoto.height}
                        </span>{" "}
                        · {t.photoFormatLabels[photoAdvanced.format]} Q
                        {encodedPhoto.qualityUsed}
                      </span>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => setStageExpanded((prev) => !prev)}
                      aria-label={
                        stageExpanded
                          ? t.fullscreenExitLabel
                          : t.fullscreenEnterLabel
                      }
                      title={
                        stageExpanded
                          ? `${t.fullscreenExitLabel} (Esc)`
                          : `${t.fullscreenEnterLabel} (F)`
                      }
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary)"
                    >
                      {stageExpanded ? (
                        <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {segments.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-2.5">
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

                  <div className="flex items-center gap-2">
                    {videoMeta ? (
                      <span className="font-mono-tech hidden text-[0.72rem] text-(--ink-secondary) sm:inline">
                        {estimatedClipCount} {t.clipsUnit}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setStageExpanded((prev) => !prev)}
                      aria-label={
                        stageExpanded
                          ? t.fullscreenExitLabel
                          : t.fullscreenEnterLabel
                      }
                      title={
                        stageExpanded
                          ? `${t.fullscreenExitLabel} (Esc)`
                          : `${t.fullscreenEnterLabel} (F)`
                      }
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary)"
                    >
                      {stageExpanded ? (
                        <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </>
              )}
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
                expanded={stageExpanded}
                onPanChange={setPan}
                onZoomStep={handleZoomStep}
              />
            ) : mediaKind === "video" && previewUrl && videoMeta ? (
              <div className="flex w-full flex-1 items-center justify-center p-3 sm:p-4">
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
                      event.currentTarget.pause();
                      event.currentTarget.currentTime = trimStartSec;
                      setVideoCurrentTime(trimStartSec);
                    }
                  }}
                  style={
                    stageTab === "original" && videoCssFilter !== "none"
                      ? { filter: videoCssFilter }
                      : undefined
                  }
                  className={`max-w-full bg-[#0e0d0c] object-contain ${
                    stageExpanded
                      ? "max-h-[calc(100dvh-10rem)]"
                      : "max-h-[58dvh] lg:max-h-[calc(100dvh-13.5rem)]"
                  } ${stageTab === "original" ? "cursor-pointer" : ""}`}
                />
              </div>
            ) : null}

            {mediaKind === "photo" && photoMeta ? (
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-(--border-hairline) bg-(--surface-canvas) px-4 py-2.5 sm:px-5">
                <div className="font-mono-tech flex flex-wrap items-center gap-2 text-xs">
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

                <div className="flex items-center gap-1 rounded-full border border-(--border-hairline) bg-(--surface-panel) p-0.5">
                  <button
                    type="button"
                    disabled={zoom <= 1.001}
                    onClick={() => handleZoomStep(-0.5)}
                    aria-label={t.zoomOutLabel}
                    title={t.zoomOutLabel}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-(--ink-secondary) hover:bg-(--surface-canvas) hover:text-(--ink-primary) disabled:opacity-35"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCycleZoom}
                    title={t.zoomInLabel}
                    className="font-mono-tech min-w-12 rounded-full px-2 py-0.5 text-[0.7rem] font-medium text-(--ink-primary) hover:bg-(--surface-canvas)"
                  >
                    {zoomPercentLabel}
                  </button>
                  <button
                    type="button"
                    disabled={zoom >= 4}
                    onClick={() => handleZoomStep(0.5)}
                    aria-label={t.zoomInLabel}
                    title={t.zoomInLabel}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full text-(--ink-secondary) hover:bg-(--surface-canvas) hover:text-(--ink-primary) disabled:opacity-35"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  {zoom > 1.001 ? (
                    <button
                      type="button"
                      onClick={resetViewport}
                      aria-label={t.resetViewLabel}
                      title={t.resetViewLabel}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full text-(--accent) hover:bg-(--surface-canvas)"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <div className="flex items-center gap-2">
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
                    className={`inline-flex items-center gap-1.5 rounded-full bg-(--ink-primary) px-3.5 py-1 text-xs font-medium text-(--surface-canvas) hover:opacity-90 disabled:opacity-45 ${
                      stageExpanded ? "" : "lg:hidden"
                    }`}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.downloadPhotoButton}</span>
                  </button>
                </div>
              </div>
            ) : mediaKind === "video" && videoMeta ? (
              stageTab === "result" && activeSegment ? (
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-(--border-hairline) bg-(--surface-canvas) px-4 py-2.5 sm:px-5">
                  <div className="font-mono-tech flex flex-wrap items-center gap-2 text-xs text-(--ink-secondary)">
                    <span className="font-semibold text-(--ink-primary)">
                      {formatBytes(activeSegment.sizeBytes)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDuration(activeSegment.durationSec)}</span>
                    <span aria-hidden="true">·</span>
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
                      className="inline-flex items-center gap-1.5 rounded-full bg-(--ink-primary) px-4 py-1.5 text-xs font-medium text-(--surface-canvas) hover:opacity-90"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.downloadButton}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <VideoTimeline
                  t={t}
                  duration={videoMeta.duration}
                  currentTime={videoCurrentTime}
                  isPlaying={videoPlaying}
                  trimStartSec={trimStartSec}
                  trimEndSec={trimEndSec}
                  splitDuration={splitDuration}
                  disabled={processingVideo}
                  onTogglePlay={handleVideoTogglePlay}
                  onSeek={handleVideoSeek}
                  onTrimChange={(s, e) => {
                    setTrimStartSec(s);
                    setTrimEndSec(e);
                  }}
                />
              )
            ) : null}
          </section>

          {!stageExpanded ? (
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

              <div className="space-y-2.5 border-t border-(--border-hairline) bg-(--surface-canvas) px-5 py-3.5">
                {mediaKind === "video" && showLargeHint && !processingVideo ? (
                  <p className="flex items-start gap-1.5 text-[0.72rem] leading-relaxed text-(--ink-secondary)">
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
                    className="cta-primary inline-flex min-h-10.5 w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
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
          ) : null}
        </main>
      )}

      {!hasMedia ? (
        <footer className="border-t border-(--border-hairline) px-5 py-5 sm:px-8">
          <div className="mx-auto flex max-w-400 flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-(--ink-muted)">
              <span className="inline-flex items-center gap-1.5 font-medium text-(--ink-primary)">
                <BrandMark size={17} />
                <span>{BRAND.name}</span>
              </span>
              <span aria-hidden="true">·</span>
              <a
                href={`${BRAND.repoUrl}/blob/main/LICENSE`}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-(--ink-primary)"
              >
                {t.footerLicense}
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-(--ink-secondary)">
              <a
                href={BRAND.repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-(--ink-primary)"
              >
                {t.footerRepo}
              </a>
              <a
                href={`${BRAND.repoUrl}/blob/main/SECURITY.md`}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-(--ink-primary)"
              >
                {t.footerSecurityLink}
              </a>
              <a
                href={`${BRAND.repoUrl}/issues`}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-(--ink-primary)"
              >
                {t.footerIssues}
              </a>

              <span
                aria-hidden="true"
                className="hidden h-3.5 w-px bg-(--border-hairline) sm:inline-block"
              />

              <div className="flex items-center gap-3">
                <a
                  href={BRAND.githubProfileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`GitHub ${BRAND.githubHandle}`}
                  title={`GitHub ${BRAND.githubHandle}`}
                  className="text-(--ink-secondary) hover:text-(--ink-primary)"
                >
                  <GitHubIcon className="h-4 w-4" />
                </a>
                <a
                  href={BRAND.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Instagram ${BRAND.instagramHandle}`}
                  title={`Instagram ${BRAND.instagramHandle}`}
                  className="text-(--ink-secondary) hover:text-(--ink-primary)"
                >
                  <InstagramIcon className="h-4 w-4" />
                </a>
                <a
                  href={BRAND.tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`TikTok ${BRAND.tiktokHandle}`}
                  title={`TikTok ${BRAND.tiktokHandle}`}
                  className="text-(--ink-secondary) hover:text-(--ink-primary)"
                >
                  <TikTokIcon className="h-4 w-4" />
                </a>
              </div>
            </div>
          </div>
        </footer>
      ) : null}
    </div>
  );
}
