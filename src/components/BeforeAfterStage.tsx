"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { MoveHorizontal } from "lucide-react";

interface BeforeAfterStageProps {
  beforeUrl: string;
  afterUrl: string | null;
  width: number;
  height: number;
  beforeLabel: string;
  afterLabel: string;
  updatingLabel?: string | null;
}

export function BeforeAfterStage({
  beforeUrl,
  afterUrl,
  width,
  height,
  beforeLabel,
  afterLabel,
  updatingLabel,
}: BeforeAfterStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [split, setSplit] = useState(50);
  const [dragging, setDragging] = useState(false);

  const updateFromClientX = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) {
      return;
    }
    const next = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.max(0, Math.min(100, next)));
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!afterUrl) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    updateFromClientX(event.clientX);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) {
      return;
    }
    updateFromClientX(event.clientX);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      setDragging(false);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!afterUrl) {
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

  const aspectRatio = `${Math.max(1, width)} / ${Math.max(1, height)}`;

  return (
    <div className="relative flex w-full flex-1 items-center justify-center p-4 sm:p-6">
      <div
        ref={containerRef}
        role="slider"
        tabIndex={afterUrl ? 0 : -1}
        aria-label={`${beforeLabel} / ${afterLabel}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(split)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        style={{ aspectRatio }}
        className={`relative inline-flex max-h-[62dvh] max-w-full select-none overflow-clip bg-[#0e0d0c] touch-none ${
          afterUrl ? "cursor-ew-resize" : ""
        }`}
      >
        <Image
          src={afterUrl ?? beforeUrl}
          alt={afterUrl ? afterLabel : beforeLabel}
          width={Math.max(1, width)}
          height={Math.max(1, height)}
          unoptimized
          draggable={false}
          style={{ aspectRatio }}
          className="block h-auto max-h-[62dvh] w-auto max-w-full object-cover"
        />

        {afterUrl ? (
          <>
            <Image
              src={beforeUrl}
              alt={beforeLabel}
              fill
              unoptimized
              sizes="100vw"
              draggable={false}
              style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
              className="pointer-events-none object-cover"
            />

            <div
              aria-hidden="true"
              style={{ left: `${split}%` }}
              className="pointer-events-none absolute inset-y-0 -ml-px w-0.5 bg-white/90 shadow-[0_0_8px_rgba(0,0,0,0.45)]"
            >
              <span className="absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-(--ink-primary) text-(--surface-canvas) ring-2 ring-white/90">
                <MoveHorizontal className="h-4 w-4" />
              </span>
            </div>

            <span className="font-mono-tech pointer-events-none absolute top-3 left-3 rounded-sm bg-black/65 px-2 py-0.5 text-[0.68rem] font-medium tracking-wide text-white uppercase backdrop-blur-xs">
              {beforeLabel}
            </span>
            <span className="font-mono-tech pointer-events-none absolute top-3 right-3 rounded-sm bg-black/65 px-2 py-0.5 text-[0.68rem] font-medium tracking-wide text-white uppercase backdrop-blur-xs">
              {afterLabel}
            </span>
          </>
        ) : null}

        {updatingLabel ? (
          <span className="font-mono-tech pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/75 px-3 py-1 text-[0.68rem] text-white backdrop-blur-xs">
            {updatingLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}
