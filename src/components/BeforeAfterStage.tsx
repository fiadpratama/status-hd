"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { MoveHorizontal } from "lucide-react";

export type PhotoViewMode = "split" | "result" | "original";

interface BeforeAfterStageProps {
  beforeUrl: string;
  afterUrl: string | null;
  width: number;
  height: number;
  beforeLabel: string;
  afterLabel: string;
  updatingLabel?: string | null;
  viewMode: PhotoViewMode;
  zoom: number;
  pan: { x: number; y: number };
  expanded: boolean;
  onPanChange: (next: { x: number; y: number }) => void;
  onZoomStep: (delta: number) => void;
}

export function BeforeAfterStage({
  beforeUrl,
  afterUrl,
  width,
  height,
  beforeLabel,
  afterLabel,
  updatingLabel,
  viewMode,
  zoom,
  pan,
  expanded,
  onPanChange,
  onZoomStep,
}: BeforeAfterStageProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [split, setSplit] = useState(50);
  const [dragMode, setDragMode] = useState<"split" | "pan" | null>(null);
  const panStartRef = useRef<{
    clientX: number;
    clientY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const showSplit = viewMode === "split" && Boolean(afterUrl);
  const showOriginalOnly = viewMode === "original" || !afterUrl;
  const isZoomed = zoom > 1.001;

  const clampPan = (x: number, y: number): { x: number; y: number } => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || zoom <= 1) {
      return { x: 0, y: 0 };
    }
    const maxX = ((zoom - 1) * rect.width) / 2;
    const maxY = ((zoom - 1) * rect.height) / 2;
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  };

  const updateSplitFromClientX = (clientX: number) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) {
      return;
    }
    const next = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.max(0, Math.min(100, next)));
  };

  const handleFramePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }
    if (isZoomed) {
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragMode("pan");
      panStartRef.current = {
        clientX: event.clientX,
        clientY: event.clientY,
        originX: pan.x,
        originY: pan.y,
      };
      return;
    }
    if (showSplit) {
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragMode("split");
      updateSplitFromClientX(event.clientX);
    }
  };

  const handleHandlePointerDown = (
    event: React.PointerEvent<HTMLButtonElement>
  ) => {
    if (!showSplit || event.button !== 0) {
      return;
    }
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragMode("split");
    updateSplitFromClientX(event.clientX);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (dragMode === "split") {
      updateSplitFromClientX(event.clientX);
    } else if (dragMode === "pan" && panStartRef.current) {
      const dx = event.clientX - panStartRef.current.clientX;
      const dy = event.clientY - panStartRef.current.clientY;
      onPanChange(
        clampPan(
          panStartRef.current.originX + dx,
          panStartRef.current.originY + dy
        )
      );
    }
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLElement>) => {
    if (dragMode) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      setDragMode(null);
      panStartRef.current = null;
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!showSplit) {
      return;
    }
    const step = event.shiftKey ? 1 : 5;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setSplit((prev) => Math.max(0, prev - step));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      setSplit((prev) => Math.min(100, prev + step));
    } else if (event.key === "Home") {
      event.preventDefault();
      setSplit(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setSplit(100);
    }
  };

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(event.deltaY) < 4) {
      return;
    }
    event.preventDefault();
    onZoomStep(event.deltaY < 0 ? 0.25 : -0.25);
  };

  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const aspectRatio = `${safeW} / ${safeH}`;
  const heightClass = expanded
    ? "max-h-[calc(100dvh-7.5rem)] max-w-[calc(100vw-2rem)]"
    : "max-h-[64dvh] max-w-full lg:max-h-[calc(100dvh-10.25rem)]";
  const transformStyle = isZoomed
    ? `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`
    : undefined;

  return (
    <div
      onWheel={handleWheel}
      className="relative flex w-full flex-1 items-center justify-center overflow-hidden p-3 sm:p-4"
    >
      <div
        ref={frameRef}
        onPointerDown={handleFramePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ aspectRatio }}
        className={`no-select relative inline-flex touch-none overflow-clip bg-[#0e0d0c] ${heightClass} ${
          isZoomed
            ? dragMode === "pan"
              ? "cursor-grabbing"
              : "cursor-grab"
            : showSplit
              ? "cursor-ew-resize"
              : ""
        }`}
      >
        <div
          style={{ transform: transformStyle }}
          className="relative h-full w-full origin-center will-change-transform"
        >
          <Image
            src={showOriginalOnly ? beforeUrl : (afterUrl ?? beforeUrl)}
            alt={showOriginalOnly ? beforeLabel : afterLabel}
            width={safeW}
            height={safeH}
            unoptimized
            draggable={false}
            style={{ aspectRatio }}
            className={`block h-auto w-auto object-cover ${heightClass}`}
          />
        </div>

        {showSplit ? (
          <>
            <div
              aria-hidden="true"
              style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
              className="pointer-events-none absolute inset-0 overflow-clip"
            >
              <div
                style={{ transform: transformStyle }}
                className="relative h-full w-full origin-center will-change-transform"
              >
                <Image
                  src={beforeUrl}
                  alt={beforeLabel}
                  fill
                  unoptimized
                  sizes="100vw"
                  draggable={false}
                  className="pointer-events-none object-cover"
                />
              </div>
            </div>

            <button
              type="button"
              role="slider"
              aria-label={`${beforeLabel} / ${afterLabel}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(split)}
              onPointerDown={handleHandlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleKeyDown}
              style={{ left: `${split}%` }}
              className="no-select absolute inset-y-0 z-20 -ml-4 flex w-8 cursor-ew-resize touch-none items-center justify-center bg-transparent focus-visible:outline-none"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-1/2 ml-[-0.5px] w-px bg-white/90 shadow-[0_0_6px_rgba(0,0,0,0.55)]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none relative flex h-8 w-8 items-center justify-center rounded-full border border-white/90 bg-black/45 text-white shadow-[0_2px_10px_rgba(0,0,0,0.4)] backdrop-blur-xs"
              >
                <MoveHorizontal className="h-3.5 w-3.5" />
              </span>
            </button>

            <span className="font-mono-tech pointer-events-none absolute top-2.5 left-2.5 z-10 rounded-sm bg-black/55 px-2 py-0.5 text-[0.65rem] font-medium tracking-wide text-white/95 uppercase backdrop-blur-xs">
              {beforeLabel}
            </span>
            <span className="font-mono-tech pointer-events-none absolute top-2.5 right-2.5 z-10 rounded-sm bg-black/55 px-2 py-0.5 text-[0.65rem] font-medium tracking-wide text-white/95 uppercase backdrop-blur-xs">
              {afterLabel}
            </span>
          </>
        ) : null}

        {updatingLabel ? (
          <span className="font-mono-tech pointer-events-none absolute bottom-3 left-1/2 z-30 -translate-x-1/2 rounded-full bg-black/75 px-3 py-1 text-[0.68rem] text-white backdrop-blur-xs">
            {updatingLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}
