"use client";

import {
  Film,
  FlipHorizontal2,
  Image as ImageIcon,
  Maximize2,
  Redo2,
  RefreshCw,
  RotateCw,
  Undo2,
  X,
} from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import type { EncodedSegment } from "@/lib/media/ffmpeg";
import type { EncodedPhoto, PhotoFormat, PhotoMetadata } from "@/lib/media/photo";
import { formatBytes, type VideoMetadata } from "@/lib/media/presets";
import type { PhotoViewMode } from "@/components/photo/BeforeAfterStage";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Tooltip } from "@/components/ui/Tooltip";
import { ClipStrip } from "@/components/video/ClipStrip";

interface StageToolbarProps {
  t: Dictionary;
  mediaKind: "photo" | "video" | null;
  activeFileName: string;
  processingVideo: boolean;
  onReplaceFile: () => void;
  onClearMedia: () => void;
  onOpenLightbox: () => void;
  photoViewMode: PhotoViewMode;
  onPhotoViewModeChange: (mode: PhotoViewMode) => void;
  photoFlipHorizontal: boolean;
  rotateTick: number;
  canUndo: boolean;
  canRedo: boolean;
  onRotatePhoto: () => void;
  onFlipPhoto: () => void;
  onUndo: () => void;
  onRedo: () => void;
  photoMeta: PhotoMetadata | null;
  encodedPhoto: EncodedPhoto | null;
  targetPhotoWidth?: number;
  targetPhotoHeight?: number;
  photoFormat: PhotoFormat;
  videoMeta: VideoMetadata | null;
  segments: EncodedSegment[];
  stageTab: "original" | "result";
  onStageTabChange: (tab: "original" | "result") => void;
  activeClipIndex: number;
  onSelectClip: (index: number) => void;
  estimatedClipCount: number;
}

export function StageToolbar({
  t,
  mediaKind,
  activeFileName,
  processingVideo,
  onReplaceFile,
  onClearMedia,
  onOpenLightbox,
  photoViewMode,
  onPhotoViewModeChange,
  photoFlipHorizontal,
  rotateTick,
  canUndo,
  canRedo,
  onRotatePhoto,
  onFlipPhoto,
  onUndo,
  onRedo,
  photoMeta,
  encodedPhoto,
  targetPhotoWidth,
  targetPhotoHeight,
  photoFormat,
  videoMeta,
  segments,
  stageTab,
  onStageTabChange,
  activeClipIndex,
  onSelectClip,
  estimatedClipCount,
}: StageToolbarProps) {
  return (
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
            onClick={onReplaceFile}
            className="group inline-flex items-center gap-1 rounded-full border border-(--border-hairline) px-2.5 py-1 text-xs font-medium text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className="icon-nudge-cw h-3 w-3" aria-hidden="true" />
            <span>{t.changeFile}</span>
          </button>
          <button
            type="button"
            disabled={processingVideo}
            onClick={onClearMedia}
            aria-label={t.closeFile}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-(--border-hairline) text-(--ink-secondary) disabled:cursor-not-allowed disabled:opacity-50"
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
            <SegmentedControl
              name="photo-view-mode"
              ariaLabel={t.mediaPhotoLabel}
              options={[
                { value: "split" as const, label: t.stageSplit },
                { value: "result" as const, label: t.stageResult },
                { value: "original" as const, label: t.stageOriginal },
              ]}
              value={photoViewMode}
              size="sm"
              className="sm:w-auto"
              optionClassName="font-medium"
              onChange={onPhotoViewModeChange}
            />

            <div className="flex w-full items-center justify-between sm:w-auto sm:justify-start sm:gap-1">
              <div className="flex items-center gap-1">
                <Tooltip label={t.rotateLabel} side="bottom">
                  <button
                    type="button"
                    onClick={onRotatePhoto}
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
                    onClick={onFlipPhoto}
                    aria-label={t.flipLabel}
                    aria-pressed={photoFlipHorizontal}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors sm:h-7 sm:w-7 ${
                      photoFlipHorizontal
                        ? "border-(--accent) bg-(--accent-wash) text-(--accent)"
                        : "border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary)"
                    }`}
                  >
                    <FlipHorizontal2
                      className={`h-3.5 w-3.5 transition-transform ${
                        photoFlipHorizontal ? "-scale-x-100" : ""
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
                    onClick={onUndo}
                    aria-label={t.undoLabel}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) enabled:hover:border-(--border-strong) enabled:hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-35 sm:h-7 sm:w-7"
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
                    onClick={onRedo}
                    aria-label={t.redoLabel}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) enabled:hover:border-(--border-strong) enabled:hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-35 sm:h-7 sm:w-7"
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
                    onClick={onOpenLightbox}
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
                    {targetPhotoWidth ?? encodedPhoto.width}×
                    {targetPhotoHeight ?? encodedPhoto.height}
                  </span>{" "}
                  · {t.photoFormatLabels[photoFormat]} Q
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
                  onClick={onOpenLightbox}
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
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <SegmentedControl
                  name="stage-tab"
                  ariaLabel={t.mediaVideoLabel}
                  options={[
                    { value: "original" as const, label: t.stageOriginal },
                    { value: "result" as const, label: t.stageResult },
                  ]}
                  value={stageTab}
                  size="sm"
                  fullWidth={false}
                  className="shrink-0"
                  optionClassName="px-3 font-medium"
                  onChange={onStageTabChange}
                />

                {stageTab === "result" && segments.length > 1 ? (
                  <ClipStrip
                    segments={segments}
                    activeIndex={activeClipIndex}
                    variant="toolbar"
                    partLabel={t.partLabel}
                    onSelect={onSelectClip}
                  />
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
                disabled={processingVideo}
              >
                <button
                  type="button"
                  disabled={processingVideo}
                  onClick={onOpenLightbox}
                  aria-label={t.fullscreenEnterLabel}
                  className="group inline-flex h-8 w-8 items-center justify-center rounded-md border border-(--border-hairline) bg-(--surface-canvas) text-(--ink-secondary) enabled:hover:border-(--border-strong) enabled:hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-40 sm:h-7 sm:w-7"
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
  );
}
