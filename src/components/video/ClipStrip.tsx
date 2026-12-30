"use client";

import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { EncodedSegment } from "@/lib/media/ffmpeg";

interface ClipStripProps {
  segments: EncodedSegment[];
  activeIndex: number;
  variant?: "toolbar" | "lightbox";
  partLabel: (index: number, total: number) => string;
  onSelect: (index: number) => void;
}

export function ClipStrip({
  segments,
  activeIndex,
  variant = "toolbar",
  partLabel,
  onSelect,
}: ClipStripProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const total = segments.length;
  const compactMode = total > 4;

  useEffect(() => {
    const container = scrollerRef.current;
    if (!container) {
      return;
    }
    const activeBtn = container.querySelector<HTMLButtonElement>(
      `[data-clip-idx="${activeIndex}"]`
    );
    activeBtn?.scrollIntoView({
      inline: "center",
      block: "nearest",
      behavior: "smooth",
    });
  }, [activeIndex]);

  if (total <= 1) {
    return null;
  }

  const isLightbox = variant === "lightbox";
  const canPrev = activeIndex > 0;
  const canNext = activeIndex < total - 1;

  return (
    <div
      className={
        isLightbox
          ? "liquid-glass flex max-w-[min(92vw,28rem)] items-center gap-1 rounded-full p-1"
          : "flex min-w-0 max-w-full items-center gap-1"
      }
    >
      {compactMode ? (
        <button
          type="button"
          disabled={!canPrev}
          onClick={() => onSelect(Math.max(0, activeIndex - 1))}
          aria-label={partLabel(Math.max(1, activeIndex), total)}
          className="inline-flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full text-(--ink-secondary) enabled:hover:bg-(--surface-recessed) enabled:hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : null}

      <div
        ref={scrollerRef}
        className="clip-strip-scroll flex min-w-0 flex-1 items-center gap-1 overflow-x-auto scroll-smooth"
      >
        {segments.map((seg, idx) => {
          const active = idx === activeIndex;
          return (
            <button
              key={seg.fileName}
              type="button"
              data-clip-idx={idx}
              aria-current={active ? "true" : undefined}
              aria-label={partLabel(idx + 1, total)}
              onClick={() => onSelect(idx)}
              className={`font-mono-tech shrink-0 whitespace-nowrap font-medium ${
                isLightbox
                  ? "rounded-full px-2.5 py-1 text-[0.72rem]"
                  : "rounded-md px-2 py-1 text-[0.72rem]"
              } ${
                active
                  ? "bg-(--ink-primary) text-(--surface-canvas)"
                  : isLightbox
                    ? "text-(--ink-secondary) hover:text-(--ink-primary)"
                    : "bg-(--surface-recessed) text-(--ink-secondary) hover:text-(--ink-primary)"
              }`}
            >
              {compactMode ? `#${idx + 1}` : partLabel(idx + 1, total)}
            </button>
          );
        })}
      </div>

      {compactMode ? (
        <>
          <button
            type="button"
            disabled={!canNext}
            onClick={() => onSelect(Math.min(total - 1, activeIndex + 1))}
            aria-label={partLabel(Math.min(total, activeIndex + 2), total)}
            className="inline-flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full text-(--ink-secondary) enabled:hover:bg-(--surface-recessed) enabled:hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="font-mono-tech shrink-0 pr-1.5 pl-0.5 text-[0.68rem] text-(--ink-muted)">
            {activeIndex + 1}/{total}
          </span>
        </>
      ) : null}
    </div>
  );
}
