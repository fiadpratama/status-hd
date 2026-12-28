"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Download,
  Film,
  Image as ImageIcon,
  Info,
  RefreshCw,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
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
import { BeforeAfterStage } from "./BeforeAfterStage";
import { BrandMark } from "./BrandMark";
import { OutputList } from "./OutputList";
import { PresetSelector } from "./PresetSelector";

interface MediaStudioProps {
  initialLocale: Locale;
  whatsappEnabled: boolean;
}

type MediaKind = "photo" | "video";

const PHOTO_EXT_RE = /\.(jpe?g|png|webp|bmp|avif)$/i;
const VIDEO_EXT_RE = /\.(mp4|mov|webm|mkv|m4v|3gp)$/i;

function detectMediaKind(file: File): MediaKind | null {
  if (file.type.startsWith("image/") || PHOTO_EXT_RE.test(file.name)) {
    return "photo";
  }
  if (file.type.startsWith("video/") || VIDEO_EXT_RE.test(file.name)) {
    return "video";
  }
  return null;
}

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.59 2 12.253c0 4.53 2.865 8.374 6.839 9.73.5.095.683-.222.683-.494 0-.244-.009-.89-.014-1.747-2.782.62-3.369-1.374-3.369-1.374-.455-1.183-1.11-1.498-1.11-1.498-.908-.637.069-.624.069-.624 1.003.072 1.531 1.057 1.531 1.057.892 1.566 2.341 1.114 2.91.852.091-.663.349-1.114.635-1.371-2.221-.259-4.555-1.139-4.555-5.069 0-1.12.39-2.035 1.029-2.752-.103-.259-.446-1.302.098-2.714 0 0 .84-.276 2.75 1.051A9.35 9.35 0 0 1 12 6.844c.85.004 1.705.118 2.504.346 1.909-1.327 2.748-1.051 2.748-1.051.546 1.412.202 2.455.1 2.714.64.717 1.028 1.632 1.028 2.752 0 3.94-2.338 4.807-4.566 5.061.359.317.679.941.679 1.897 0 1.37-.012 2.474-.012 2.81 0 .274.18.594.688.493C19.138 20.623 22 16.781 22 12.253 22 6.59 17.523 2 12 2Z" />
    </svg>
  );
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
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
      <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48Z" />
    </svg>
  );
}

export function MediaStudio({
  initialLocale,
  whatsappEnabled,
}: MediaStudioProps) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const [dragging, setDragging] = useState(false);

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
  const [processingVideo, setProcessingVideo] = useState(false);
  const [progress, setProgress] = useState<EncodeProgress | null>(null);
  const [segments, setSegments] = useState<EncodedSegment[]>([]);
  const [stageTab, setStageTab] = useState<"original" | "result">("original");
  const [activeClipIndex, setActiveClipIndex] = useState(0);

  const [photoAdvanced, setPhotoAdvanced] = useState<PhotoAdvancedSettings>(
    () => getPhotoPresetDefaults("fhd")
  );
  const [encodedPhoto, setEncodedPhoto] = useState<EncodedPhoto | null>(null);
  const [updatingPhoto, setUpdatingPhoto] = useState(false);

  const [outputBatchId, setOutputBatchId] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const segmentsRef = useRef<EncodedSegment[]>([]);
  const encodedPhotoRef = useRef<EncodedPhoto | null>(null);
  const previewRef = useRef<string | null>(null);
  const photoRunIdRef = useRef(0);

  const t = DICTIONARIES[locale];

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
      if (encodedPhotoRef.current) {
        URL.revokeObjectURL(encodedPhotoRef.current.objectUrl);
      }
      for (const seg of segmentsRef.current) {
        URL.revokeObjectURL(seg.objectUrl);
      }
    };
  }, []);

  const clearOutputs = useCallback(() => {
    for (const seg of segmentsRef.current) {
      URL.revokeObjectURL(seg.objectUrl);
    }
    if (encodedPhotoRef.current) {
      URL.revokeObjectURL(encodedPhotoRef.current.objectUrl);
    }
    setSegments([]);
    setEncodedPhoto(null);
    setStageTab("original");
    setActiveClipIndex(0);
    setOutputBatchId((prev) => prev + 1);
  }, []);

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
  }, [clearOutputs, processingVideo]);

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
          setFile(nextFile);
          setMediaKind("photo");
          setPhotoMeta(nextPhotoMeta);
          setVideoMeta(null);
          setPreviewUrl(nextPreview);
          setPhotoAdvanced(getPhotoPresetDefaults(presetId));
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
      } catch {
        setErrorMessage(t.errorInvalidMedia);
      }
    },
    [
      clearOutputs,
      presetId,
      processingVideo,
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
      for (const item of Array.from(items)) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const pasted = item.getAsFile();
          if (pasted) {
            event.preventDefault();
            const ext = pasted.type === "image/png" ? "png" : "jpg";
            const namedFile =
              pasted.name && pasted.name !== "image.png"
                ? pasted
                : new File([pasted], `${BRAND.slug}-paste.${ext}`, {
                    type: pasted.type || "image/png",
                  });
            void handleFileSelected(namedFile);
            return;
          }
        }
      }
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleFileSelected, processingVideo]);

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
          URL.revokeObjectURL(nextEncoded.objectUrl);
          return;
        }

        if (encodedPhotoRef.current) {
          URL.revokeObjectURL(encodedPhotoRef.current.objectUrl);
        }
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

  const handlePresetChange = (nextPreset: PresetId) => {
    setPresetId(nextPreset);
    setVideoAdvanced(getPresetDefaults(nextPreset));
    setPhotoAdvanced(getPhotoPresetDefaults(nextPreset));
  };

  const handleAdvancedReset = () => {
    if (mediaKind === "photo") {
      setPhotoAdvanced(getPhotoPresetDefaults(presetId));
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

  const percent = progress
    ? Math.round(progress.overallProgress * 100)
    : 0;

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
    file && ((mediaKind === "photo" && photoMeta) || (mediaKind === "video" && videoMeta))
  );

  const activeFileName = photoMeta?.name ?? videoMeta?.name ?? "";

  return (
    <div className="flex min-h-dvh w-full flex-col bg-(--surface-canvas) text-(--ink-primary)">
      <header className="border-b border-(--border-hairline) px-5 sm:px-8">
        <div className="mx-auto flex h-14 max-w-400 items-center justify-between gap-4">
          {hasMedia ? (
            <button
              type="button"
              disabled={processingVideo}
              onClick={handleClearMedia}
              title={t.closeFile}
              className="flex min-w-0 cursor-pointer items-center gap-2.5 text-left disabled:cursor-not-allowed disabled:opacity-60"
            >
              <BrandMark size={26} />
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
              <BrandMark size={26} />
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
                <span className="font-mono-tech text-[0.7rem] text-(--ink-muted) uppercase">
                  {mediaKind === "photo"
                    ? t.mediaPhotoLabel
                    : t.mediaVideoLabel}
                </span>
                <span aria-hidden="true" className="text-(--border-strong)">
                  /
                </span>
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
                  className={`relative z-10 rounded-full px-3 py-1 text-xs font-semibold uppercase ${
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
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-5 py-16 text-center sm:px-8 sm:py-24">
          <div className="reveal-up w-full space-y-8">
            <div className="space-y-2.5">
              <h1 className="font-display text-[clamp(1.75rem,1.25rem+1.8vw,2.65rem)] leading-[1.14] font-normal tracking-tight text-(--ink-primary)">
                {t.heroTitle}
              </h1>
              <p className="mx-auto max-w-xl text-sm leading-relaxed text-(--ink-secondary) sm:text-[0.95rem]">
                {t.tagline}
              </p>
            </div>

            <label
              htmlFor="media-file-input"
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                const dropped = event.dataTransfer.files?.[0];
                if (dropped) {
                  void handleFileSelected(dropped);
                }
              }}
              className={`drop-surface group flex min-h-60 w-full cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 transition-colors ${
                dragging
                  ? "border-(--accent) bg-(--accent-wash)"
                  : "border-(--border-strong) bg-(--surface-stage)/60 hover:border-(--accent) hover:bg-(--surface-stage)"
              }`}
            >
              <Upload
                className="mb-3 h-5 w-5 text-(--accent) transition-transform group-hover:-translate-y-0.5"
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
        <main className="mx-auto grid w-full max-w-400 flex-1 lg:grid-cols-[minmax(0,1fr)_356px]">
          <section className="studio-stage-grid flex min-h-96 flex-col justify-between lg:min-h-[calc(100dvh-3.5rem)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--border-hairline) bg-(--surface-canvas)/85 px-4 py-2.5 backdrop-blur-xs sm:px-6">
              <div className="flex min-w-0 items-center gap-2 md:hidden">
                <span className="truncate text-xs font-medium text-(--ink-primary)">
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
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-(--border-hairline) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary) disabled:opacity-50"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>

              {mediaKind === "video" && segments.length > 0 ? (
                <div className="flex flex-wrap items-center gap-3">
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
                          {t.partLabel(seg.index, seg.total)}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                <span className="font-mono-tech hidden text-[0.72rem] text-(--ink-secondary) md:inline">
                  {mediaKind === "photo" && photoMeta
                    ? `${photoMeta.width}×${photoMeta.height} · ${formatBytes(photoMeta.sizeBytes)}`
                    : videoMeta
                      ? `${videoMeta.width}×${videoMeta.height} · ${formatDuration(videoMeta.duration)} · ${formatBytes(videoMeta.sizeBytes)}`
                      : ""}
                </span>
              )}

              <span className="font-mono-tech text-[0.7rem] text-(--ink-muted)">
                {mediaKind === "photo" && encodedPhoto
                  ? `${encodedPhoto.width}×${encodedPhoto.height} · ${photoAdvanced.format.toUpperCase()} Q${encodedPhoto.qualityUsed}`
                  : mediaKind === "video" && videoMeta
                    ? `${estimatedClipCount} ${t.clipsUnit}`
                    : ""}
              </span>
            </div>

            {mediaKind === "photo" && photoMeta && previewUrl ? (
              <BeforeAfterStage
                beforeUrl={previewUrl}
                afterUrl={encodedPhoto?.objectUrl ?? null}
                width={encodedPhoto?.width ?? photoMeta.width}
                height={encodedPhoto?.height ?? photoMeta.height}
                beforeLabel={t.beforeLabel}
                afterLabel={t.afterLabel}
                updatingLabel={updatingPhoto ? t.updatingPreview : null}
              />
            ) : mediaKind === "video" && previewUrl ? (
              <div className="flex flex-1 items-center justify-center p-4 sm:p-6">
                <div className="w-full max-w-3xl overflow-clip bg-[#0e0d0c]">
                  {stageTab === "result" && activeSegment ? (
                    <video
                      key={activeSegment.objectUrl}
                      src={activeSegment.objectUrl}
                      controls
                      playsInline
                      preload="metadata"
                      className="mx-auto block max-h-[62dvh] w-full object-contain"
                    />
                  ) : (
                    <video
                      key={previewUrl}
                      src={previewUrl}
                      controls
                      playsInline
                      preload="metadata"
                      style={{ filter: videoCssFilter }}
                      className="mx-auto block max-h-[62dvh] w-full object-contain"
                    />
                  )}
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-(--border-hairline) bg-(--surface-canvas) px-4 py-3 sm:px-6">
              {mediaKind === "photo" && photoMeta ? (
                <>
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
                        className="inline-flex items-center gap-1.5 rounded-full border border-(--border-hairline) px-3.5 py-1.5 text-xs font-medium text-(--ink-primary) hover:border-(--border-strong)"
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
                      className="inline-flex items-center gap-1.5 rounded-full bg-(--ink-primary) px-4 py-1.5 text-xs font-medium text-(--surface-canvas) hover:opacity-90 disabled:opacity-45 lg:hidden"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.downloadPhotoButton}</span>
                    </button>
                  </div>
                </>
              ) : mediaKind === "video" && videoMeta ? (
                <>
                  <div className="font-mono-tech flex flex-wrap items-center gap-2 text-xs text-(--ink-secondary)">
                    {activeSegment ? (
                      <>
                        <span className="font-semibold text-(--ink-primary)">
                          {formatBytes(activeSegment.sizeBytes)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDuration(activeSegment.durationSec)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{activeSegment.videoBitrateKbps} kbps</span>
                      </>
                    ) : (
                      <>
                        <span>
                          {videoMeta.width}×{videoMeta.height}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDuration(trimmedDuration)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatBytes(videoMeta.sizeBytes)}</span>
                      </>
                    )}
                  </div>

                  {activeSegment ? (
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
                  ) : null}
                </>
              ) : null}
            </div>
          </section>

          <aside className="flex flex-col border-t border-(--border-hairline) bg-(--surface-canvas) lg:h-[calc(100dvh-3.5rem)] lg:border-t-0 lg:border-l">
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
                  onOrientationChange={setOrientation}
                  onPhotoAdvancedChange={setPhotoAdvanced}
                  onAdvancedReset={handleAdvancedReset}
                />
              ) : videoMeta ? (
                <PresetSelector
                  mediaKind="video"
                  t={t}
                  presetId={presetId}
                  splitDuration={splitDuration}
                  orientation={orientation}
                  videoDuration={videoMeta.duration}
                  trimStartSec={trimStartSec}
                  trimEndSec={trimEndSec}
                  advanced={videoAdvanced}
                  show60sHint={show60sHint}
                  disabled={processingVideo}
                  onPresetChange={handlePresetChange}
                  onSplitChange={setSplitDuration}
                  onOrientationChange={setOrientation}
                  onTrimChange={(s, e) => {
                    setTrimStartSec(s);
                    setTrimEndSec(e);
                  }}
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

            <div className="space-y-2.5 border-t border-(--border-hairline) bg-(--surface-canvas) px-5 py-4">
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
                  className="cta-primary inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed"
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
                    className="cta-primary inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed"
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
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-(--border-hairline) px-3.5 py-2.5 text-sm font-medium text-(--ink-primary) hover:border-(--border-strong)"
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

      <footer className="border-t border-(--border-hairline) px-5 py-8 sm:px-8">
        <div className="mx-auto flex max-w-400 flex-col justify-between gap-8 sm:flex-row sm:items-stretch">
          <div className="flex max-w-sm flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <BrandMark size={20} />
                <span className="flex items-baseline gap-1 text-base leading-none tracking-tight text-(--ink-primary)">
                  <span className="font-display font-medium">
                    {BRAND.wordmarkPrimary}
                  </span>
                  <span className="font-sans text-[0.76em] font-bold tracking-wide text-(--accent)">
                    {BRAND.wordmarkAccent}
                  </span>
                </span>
              </div>
              <p className="text-xs leading-relaxed text-(--ink-secondary)">
                {t.footerSummary}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-(--ink-muted)">
              <span>
                © {BRAND.copyrightYear} {BRAND.name}
              </span>
              <span aria-hidden="true">·</span>
              <span>{t.footerLicense}</span>
              <span aria-hidden="true">·</span>
              <span>{t.footerPrivacy}</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-12 sm:gap-16">
            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold text-(--ink-primary)">
                {t.footerColProject}
              </h2>
              <ul className="space-y-1.5 text-xs text-(--ink-secondary)">
                <li>
                  <a
                    href={BRAND.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-(--ink-primary) hover:underline underline-offset-4"
                  >
                    {t.footerRepo}
                  </a>
                </li>
                <li>
                  <a
                    href={`${BRAND.repoUrl}/blob/main/SECURITY.md`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-(--ink-primary) hover:underline underline-offset-4"
                  >
                    {t.footerSecurityLink}
                  </a>
                </li>
                <li>
                  <a
                    href={`${BRAND.repoUrl}/issues`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-(--ink-primary) hover:underline underline-offset-4"
                  >
                    {t.footerIssues}
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold text-(--ink-primary)">
                {t.footerColConnect}
              </h2>
              <ul className="space-y-1.5 text-xs text-(--ink-secondary)">
                <li>
                  <a
                    href={BRAND.githubProfileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`GitHub ${BRAND.githubHandle}`}
                    className="inline-flex items-center gap-2 hover:text-(--ink-primary) hover:underline underline-offset-4"
                  >
                    <GitHubIcon className="h-3.5 w-3.5" />
                    <span>{BRAND.githubHandle}</span>
                  </a>
                </li>
                <li>
                  <a
                    href={BRAND.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Instagram ${BRAND.instagramHandle}`}
                    className="inline-flex items-center gap-2 hover:text-(--ink-primary) hover:underline underline-offset-4"
                  >
                    <InstagramIcon className="h-3.5 w-3.5" />
                    <span>{BRAND.instagramHandle}</span>
                  </a>
                </li>
                <li>
                  <a
                    href={BRAND.tiktokUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`TikTok ${BRAND.tiktokHandle}`}
                    className="inline-flex items-center gap-2 hover:text-(--ink-primary) hover:underline underline-offset-4"
                  >
                    <TikTokIcon className="h-3.5 w-3.5" />
                    <span>{BRAND.tiktokHandle}</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
