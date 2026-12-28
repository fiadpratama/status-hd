"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  hudVisible?: boolean;
  onPanChange: (next: { x: number; y: number }) => void;
  onZoomStep: (delta: number) => void;
  onZoomChange?: (nextZoom: number) => void;
  onCleanTap?: (pointerType: string) => void;
}

interface PointerPoint {
  x: number;
  y: number;
}

interface PinchState {
  startDist: number;
  startZoom: number;
  startPanX: number;
  startPanY: number;
  startMidX: number;
  startMidY: number;
}

function pointerDistance(a: PointerPoint, b: PointerPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function pointerMidpoint(a: PointerPoint, b: PointerPoint): PointerPoint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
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
  hudVisible = true,
  onPanChange,
  onZoomStep,
  onZoomChange,
  onCleanTap,
}: BeforeAfterStageProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [split, setSplit] = useState(50);
  const [dragMode, setDragMode] = useState<"split" | "pan" | null>(null);

  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  const activePointersRef = useRef<Map<number, PointerPoint>>(new Map());
  const pinchRef = useRef<PinchState | null>(null);
  const gestureRef = useRef<{
    pointerId: number;
    pointerType: string;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
    hadPinch: boolean;
    mode: "pending-split" | "split" | "pan" | "tap-only";
  } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    panRef.current = pan;
  }, [pan]);

  const showSplit = viewMode === "split" && Boolean(afterUrl);
  const showOriginalOnly = viewMode === "original" || !afterUrl;
  const isZoomed = zoom > 1.001;

  useEffect(() => {
    const el = frameRef.current;
    if (!el) {
      return;
    }
    const preventMultiTouchBrowserZoom = (event: TouchEvent) => {
      if (event.touches.length >= 2) {
        event.preventDefault();
      }
    };
    el.addEventListener("touchmove", preventMultiTouchBrowserZoom, {
      passive: false,
    });
    return () => {
      el.removeEventListener("touchmove", preventMultiTouchBrowserZoom);
    };
  }, []);

  const clampPanForZoom = useCallback(
    (x: number, y: number, targetZoom: number): { x: number; y: number } => {
      const rect = frameRef.current?.getBoundingClientRect();
      if (!rect || targetZoom <= 1.001) {
        return { x: 0, y: 0 };
      }
      const maxX = ((targetZoom - 1) * rect.width) / 2;
      const maxY = ((targetZoom - 1) * rect.height) / 2;
      return {
        x: Math.max(-maxX, Math.min(maxX, x)),
        y: Math.max(-maxY, Math.min(maxY, y)),
      };
    },
    []
  );

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) {
      return;
    }
    const next = ((clientX - rect.left) / rect.width) * 100;
    setSplit(Math.max(0, Math.min(100, next)));
  }, []);

  const startPinchFromPointers = useCallback(() => {
    const pts = Array.from(activePointersRef.current.values());
    if (pts.length < 2) {
      return;
    }
    const dist = Math.max(12, pointerDistance(pts[0], pts[1]));
    const mid = pointerMidpoint(pts[0], pts[1]);
    pinchRef.current = {
      startDist: dist,
      startZoom: zoomRef.current,
      startPanX: panRef.current.x,
      startPanY: panRef.current.y,
      startMidX: mid.x,
      startMidY: mid.y,
    };
    setDragMode(null);
    if (gestureRef.current) {
      gestureRef.current.hadPinch = true;
      gestureRef.current.moved = true;
    }
  }, []);

  const handleFramePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    activePointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });

    if (activePointersRef.current.size === 2) {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
        }
      }
      startPinchFromPointers();
      return;
    }

    if (activePointersRef.current.size > 2) {
      return;
    }

    const zoomedNow = zoomRef.current > 1.001;
    if (zoomedNow) {
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragMode("pan");
      gestureRef.current = {
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        moved: false,
        hadPinch: false,
        mode: "pan",
      };
      return;
    }

    if (expanded) {
      event.currentTarget.setPointerCapture(event.pointerId);
      gestureRef.current = {
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        moved: false,
        hadPinch: false,
        mode: showSplit ? "pending-split" : "tap-only",
      };
      return;
    }

    if (showSplit && event.pointerType === "mouse") {
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragMode("split");
      gestureRef.current = {
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        moved: false,
        hadPinch: false,
        mode: "split",
      };
      updateSplitFromClientX(event.clientX);
      return;
    }

    gestureRef.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false,
      hadPinch: false,
      mode: "tap-only",
    };
  };

  const handleHandlePointerDown = (
    event: React.PointerEvent<HTMLDivElement>
  ) => {
    if (!showSplit || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragMode("split");
    gestureRef.current = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: true,
      hadPinch: false,
      mode: "split",
    };
    updateSplitFromClientX(event.clientX);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (activePointersRef.current.has(event.pointerId)) {
      activePointersRef.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
    }

    if (activePointersRef.current.size >= 2 && pinchRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = pointerDistance(pts[0], pts[1]);
      const mid = pointerMidpoint(pts[0], pts[1]);
      const nextZoom = Number(
        Math.max(
          1,
          Math.min(4, pinchRef.current.startZoom * (dist / pinchRef.current.startDist))
        ).toFixed(2)
      );
      const scaleChange = nextZoom / Math.max(1, pinchRef.current.startZoom);
      const nextPanRawX =
        pinchRef.current.startPanX * scaleChange +
        (mid.x - pinchRef.current.startMidX);
      const nextPanRawY =
        pinchRef.current.startPanY * scaleChange +
        (mid.y - pinchRef.current.startMidY);
      const clampedPan = clampPanForZoom(nextPanRawX, nextPanRawY, nextZoom);

      zoomRef.current = nextZoom;
      panRef.current = clampedPan;
      if (onZoomChange) {
        onZoomChange(nextZoom);
      } else {
        onZoomStep(nextZoom - zoom);
      }
      onPanChange(clampedPan);
      return;
    }

    const gesture = gestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) {
      return;
    }

    const totalDx = event.clientX - gesture.startX;
    const totalDy = event.clientY - gesture.startY;
    if (!gesture.moved && Math.hypot(totalDx, totalDy) > 6) {
      gesture.moved = true;
      if (gesture.mode === "pending-split") {
        if (Math.abs(totalDx) >= Math.abs(totalDy)) {
          gesture.mode = "split";
          setDragMode("split");
        } else {
          gesture.mode = "tap-only";
        }
      }
    }

    if (gesture.mode === "split") {
      updateSplitFromClientX(event.clientX);
    } else if (gesture.mode === "pan") {
      const stepDx = event.clientX - gesture.lastX;
      const stepDy = event.clientY - gesture.lastY;
      const rawX = panRef.current.x + stepDx;
      const rawY = panRef.current.y + stepDy;
      const clamped = clampPanForZoom(rawX, rawY, zoomRef.current);
      const overflowY = rawY - clamped.y;

      if (clamped.x !== panRef.current.x || clamped.y !== panRef.current.y) {
        panRef.current = clamped;
        onPanChange(clamped);
      }

      if (!expanded && Math.abs(overflowY) > 0.5) {
        window.scrollBy(0, -overflowY);
      }
    }

    gesture.lastX = event.clientX;
    gesture.lastY = event.clientY;
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLElement>) => {
    activePointersRef.current.delete(event.pointerId);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
      }
    }

    if (pinchRef.current && activePointersRef.current.size < 2) {
      pinchRef.current = null;
      if (activePointersRef.current.size === 1) {
        const [remainId, remainPt] = Array.from(
          activePointersRef.current.entries()
        )[0];
        if (zoomRef.current > 1.001) {
          setDragMode("pan");
          gestureRef.current = {
            pointerId: remainId,
            pointerType: event.pointerType,
            startX: remainPt.x,
            startY: remainPt.y,
            lastX: remainPt.x,
            lastY: remainPt.y,
            moved: true,
            hadPinch: true,
            mode: "pan",
          };
          return;
        }
      }
    }

    const gesture = gestureRef.current;
    if (gesture && gesture.pointerId === event.pointerId) {
      const wasCleanTap = !gesture.moved && !gesture.hadPinch;
      const pointerType = gesture.pointerType;
      gestureRef.current = null;
      setDragMode(null);

      if (wasCleanTap) {
        if (expanded && onCleanTap) {
          onCleanTap(pointerType);
        } else if (!expanded && pointerType === "touch" && onZoomChange) {
          const now = Date.now();
          const prev = lastTapRef.current;
          if (
            prev &&
            now - prev.time < 280 &&
            Math.hypot(event.clientX - prev.x, event.clientY - prev.y) < 28
          ) {
            lastTapRef.current = null;
            if (zoomRef.current > 1.001) {
              onZoomChange(1);
              onPanChange({ x: 0, y: 0 });
            } else {
              onZoomChange(2);
            }
          } else {
            lastTapRef.current = {
              time: now,
              x: event.clientX,
              y: event.clientY,
            };
          }
        }
      }
    } else if (activePointersRef.current.size === 0) {
      setDragMode(null);
      gestureRef.current = null;
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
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
    if (
      !expanded &&
      !isZoomed &&
      !event.ctrlKey &&
      typeof window !== "undefined" &&
      window.innerWidth < 1024
    ) {
      return;
    }
    event.preventDefault();
    onZoomStep(event.deltaY < 0 ? 0.25 : -0.25);
  };

  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const aspectRatio = `${safeW} / ${safeH}`;
  const heightClass = expanded
    ? "max-h-dvh max-w-screen"
    : "max-h-[60svh] max-w-full lg:max-h-[calc(100dvh-10.25rem)]";
  const transformStyle = isZoomed
    ? `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`
    : undefined;
  const touchActionClass =
    expanded || isZoomed ? "touch-none" : "touch-pan-y";

  return (
    <div
      onWheel={handleWheel}
      className={
        expanded
          ? "relative flex items-center justify-center overflow-hidden p-0"
          : "relative flex w-full flex-1 items-center justify-center overflow-hidden p-3 sm:p-4"
      }
    >
      <div
        ref={frameRef}
        onPointerDown={handleFramePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{ aspectRatio }}
        className={`no-select relative inline-flex overflow-clip bg-[#0e0d0c] ${touchActionClass} ${heightClass} ${
          expanded ? "shadow-2xl" : ""
        } ${
          isZoomed
            ? dragMode === "pan"
              ? "cursor-grabbing"
              : "cursor-grab"
            : showSplit
              ? "cursor-ew-resize"
              : expanded
                ? "cursor-pointer"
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

            <div
              role="slider"
              tabIndex={0}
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
              className="no-select absolute inset-y-0 z-20 -ml-5 flex w-10 cursor-ew-resize touch-none items-center justify-center bg-transparent focus-visible:outline-none"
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
            </div>

            <span
              className={`font-mono-tech pointer-events-none absolute top-2.5 left-2.5 z-10 rounded-sm bg-black/55 px-2 py-0.5 text-[0.65rem] font-medium tracking-wide text-white/95 uppercase backdrop-blur-xs transition-opacity ${
                expanded && !hudVisible ? "opacity-0" : "opacity-100"
              }`}
            >
              {beforeLabel}
            </span>
            <span
              className={`font-mono-tech pointer-events-none absolute top-2.5 right-2.5 z-10 rounded-sm bg-black/55 px-2 py-0.5 text-[0.65rem] font-medium tracking-wide text-white/95 uppercase backdrop-blur-xs transition-opacity ${
                expanded && !hudVisible ? "opacity-0" : "opacity-100"
              }`}
            >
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
