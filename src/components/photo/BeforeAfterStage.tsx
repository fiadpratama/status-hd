"use client";

import type { CSSProperties } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { MoveHorizontal } from "lucide-react";

export type PhotoViewMode = "split" | "result" | "original";

interface BeforeAfterStageProps {
  beforeUrl: string;
  afterUrl: string | null;
  width: number;
  height: number;
  displayRatio?: number;
  objectPosition?: string;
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
  displayRatio,
  objectPosition = "50% 50%",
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
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const baseLayerRef = useRef<HTMLDivElement | null>(null);
  const splitLayerRef = useRef<HTMLDivElement | null>(null);
  const [split, setSplit] = useState(50);
  const [dragMode, setDragMode] = useState<"split" | "pan" | null>(null);
  const [splitHeld, setSplitHeld] = useState(false);
  const [badgeTopPx, setBadgeTopPx] = useState(10);

  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  const expandedRef = useRef(expanded);
  const onZoomStepRef = useRef(onZoomStep);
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
    mode: "split" | "pan" | "tap-only";
  } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    panRef.current = pan;
  }, [pan]);

  useEffect(() => {
    expandedRef.current = expanded;
  }, [expanded]);

  useEffect(() => {
    onZoomStepRef.current = onZoomStep;
  }, [onZoomStep]);

  useEffect(() => {
    const wrap = stageWrapRef.current;
    if (!wrap) {
      return;
    }
    const onNativeWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) < 4) {
        return;
      }
      if (
        !expandedRef.current &&
        zoomRef.current <= 1.001 &&
        !event.ctrlKey &&
        window.innerWidth < 1024
      ) {
        return;
      }
      event.preventDefault();
      onZoomStepRef.current(event.deltaY < 0 ? 0.25 : -0.25);
    };
    wrap.addEventListener("wheel", onNativeWheel, { passive: false });
    return () => {
      wrap.removeEventListener("wheel", onNativeWheel);
    };
  }, []);

  const showSplit = viewMode === "split" && Boolean(afterUrl);
  const showOriginalOnly = viewMode === "original" || !afterUrl;
  const isZoomed = zoom > 1.001;

  useEffect(() => {
    const el = frameRef.current;
    if (!el || !expanded) {
      return;
    }

    const computeBadgeTop = () => {
      const frameRect = el.getBoundingClientRect();
      if (frameRect.width <= 0 || frameRect.height <= 0) {
        return;
      }
      const hudEl = el
        .closest("dialog")
        ?.querySelector<HTMLElement>("[data-lightbox-top-hud]");
      if (!hudEl) {
        setBadgeTopPx(10);
        return;
      }
      const hudRect = hudEl.getBoundingClientRect();
      if (hudRect.width <= 0 || hudRect.height <= 0) {
        setBadgeTopPx(10);
        return;
      }

      const defaultBadgeTop = frameRect.top + 10;
      const defaultBadgeBottom = defaultBadgeTop + 26;
      const overlapsY =
        defaultBadgeTop < hudRect.bottom + 8 &&
        defaultBadgeBottom > hudRect.top - 4;
      const estBadgeW = 84;
      const leftBadgeRight = frameRect.left + 10 + estBadgeW;
      const rightBadgeLeft = frameRect.right - 10 - estBadgeW;
      const overlapsLeft =
        frameRect.left + 10 < hudRect.right + 8 &&
        leftBadgeRight > hudRect.left - 8;
      const overlapsRight =
        rightBadgeLeft < hudRect.right + 8 &&
        frameRect.right - 10 > hudRect.left - 8;

      if (overlapsY && (overlapsLeft || overlapsRight)) {
        const nextTop = Math.max(
          10,
          Math.round(hudRect.bottom - frameRect.top + 10)
        );
        setBadgeTopPx(nextTop);
      } else {
        setBadgeTopPx(10);
      }
    };

    const rafId = window.requestAnimationFrame(computeBadgeTop);
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(computeBadgeTop)
        : null;
    observer?.observe(el);
    window.addEventListener("resize", computeBadgeTop);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener("resize", computeBadgeTop);
    };
  }, [expanded, width, height]);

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

  const applyTransformDom = useCallback(
    (nextPan: { x: number; y: number }, nextZoom: number) => {
      const value =
        nextZoom > 1.001
          ? `translate3d(${nextPan.x}px, ${nextPan.y}px, 0) scale(${nextZoom})`
          : "";
      if (baseLayerRef.current) {
        baseLayerRef.current.style.transform = value;
      }
      if (splitLayerRef.current) {
        splitLayerRef.current.style.transform = value;
      }
    },
    []
  );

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
    setSplitHeld(false);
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
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
      }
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
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
      }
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

  const handleOrbPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!showSplit || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }
    event.stopPropagation();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
    }
    setSplitHeld(true);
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
          Math.min(
            4,
            pinchRef.current.startZoom * (dist / pinchRef.current.startDist)
          )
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
      applyTransformDom(clampedPan, nextZoom);
      if (onZoomChange) {
        onZoomChange(nextZoom);
      } else {
        onZoomStep(nextZoom - zoom);
      }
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
        applyTransformDom(clamped, zoomRef.current);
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
      onPanChange(panRef.current);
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
      const wasPanOrPinch = gesture.mode === "pan" || gesture.hadPinch;
      const wasCleanTap =
        gesture.mode !== "split" && !gesture.moved && !gesture.hadPinch;
      const pointerType = gesture.pointerType;
      gestureRef.current = null;
      setDragMode(null);
      setSplitHeld(false);

      if (wasPanOrPinch) {
        onPanChange(panRef.current);
      }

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
      setSplitHeld(false);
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
    } else if (event.key === "PageDown") {
      event.preventDefault();
      setSplit((prev) => Math.max(0, prev - 15));
    } else if (event.key === "PageUp") {
      event.preventDefault();
      setSplit((prev) => Math.min(100, prev + 15));
    } else if (event.key === "Home") {
      event.preventDefault();
      setSplit(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setSplit(100);
    }
  };

  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const targetRatio =
    displayRatio && Number.isFinite(displayRatio) && displayRatio > 0
      ? displayRatio
      : safeW / safeH;
  const stageClass = expanded ? "photo-crop-lightbox" : "photo-crop-stage";
  const transformStyle = isZoomed
    ? `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`
    : undefined;
  const touchActionClass =
    expanded || isZoomed ? "touch-none" : "touch-pan-y";
  const roundedSplit = Math.round(split);

  return (
    <div
      ref={stageWrapRef}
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
        style={{ "--crop-ratio": String(targetRatio) } as CSSProperties}
        className={`no-select ${stageClass} relative overflow-clip bg-[#0e0d0c] ${touchActionClass} ${
          expanded ? "shadow-2xl" : ""
        } ${
          isZoomed
            ? dragMode === "pan"
              ? "cursor-grabbing"
              : "cursor-grab"
            : expanded
              ? "cursor-pointer"
              : ""
        }`}
      >
        <div
          ref={baseLayerRef}
          style={{ transform: transformStyle }}
          className={`relative h-full w-full origin-center ${
            isZoomed ? "will-change-transform" : ""
          }`}
        >
          <Image
            src={showOriginalOnly ? beforeUrl : (afterUrl ?? beforeUrl)}
            alt={showOriginalOnly ? beforeLabel : afterLabel}
            fill
            unoptimized
            sizes="100vw"
            draggable={false}
            style={{ objectPosition }}
            className="pointer-events-none object-cover"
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
                ref={splitLayerRef}
                style={{ transform: transformStyle }}
                className={`relative h-full w-full origin-center ${
                  isZoomed ? "will-change-transform" : ""
                }`}
              >
                <Image
                  src={beforeUrl}
                  alt={beforeLabel}
                  fill
                  unoptimized
                  sizes="100vw"
                  draggable={false}
                  style={{ objectPosition }}
                  className="pointer-events-none object-cover"
                />
              </div>
            </div>

            <span
              aria-hidden="true"
              style={{ left: `${split}%` }}
              className="pointer-events-none absolute inset-y-0 z-15 ml-[-0.5px] w-px bg-white/90 shadow-[0_0_6px_rgba(0,0,0,0.55)]"
            />

            <div
              role="slider"
              tabIndex={0}
              aria-label={`${beforeLabel} / ${afterLabel}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={roundedSplit}
              aria-valuetext={`${roundedSplit}%`}
              data-active={splitHeld ? "true" : "false"}
              onPointerDown={handleOrbPointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onKeyDown={handleKeyDown}
              style={{ left: `${split}%` }}
              className="split-orb-hit no-select absolute top-1/2 z-20 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none items-center justify-center rounded-full focus-visible:outline-none"
            >
              <span
                aria-hidden="true"
                className="split-orb pointer-events-none flex h-8.5 w-8.5 items-center justify-center rounded-full"
              >
                <MoveHorizontal className="h-3.5 w-3.5" />
              </span>
            </div>

            <span
              data-hidden={expanded && !hudVisible ? "true" : "false"}
              style={expanded ? { top: `${badgeTopPx}px` } : undefined}
              className={`liquid-media-badge font-mono-tech pointer-events-none absolute left-2.5 z-10 rounded-md px-2 py-0.5 text-[0.65rem] font-medium tracking-wide uppercase ${
                expanded ? "" : "top-2.5"
              }`}
            >
              {beforeLabel}
            </span>
            <span
              data-hidden={expanded && !hudVisible ? "true" : "false"}
              style={expanded ? { top: `${badgeTopPx}px` } : undefined}
              className={`liquid-media-badge font-mono-tech pointer-events-none absolute right-2.5 z-10 rounded-md px-2 py-0.5 text-[0.65rem] font-medium tracking-wide uppercase ${
                expanded ? "" : "top-2.5"
              }`}
            >
              {afterLabel}
            </span>
          </>
        ) : null}

        {updatingLabel ? (
          <span
            role="status"
            aria-live="polite"
            className="liquid-media-badge font-mono-tech pointer-events-none absolute bottom-3 left-1/2 z-30 max-w-[calc(100%-1.5rem)] -translate-x-1/2 truncate rounded-full px-3 py-1 text-[0.68rem] whitespace-nowrap"
          >
            {updatingLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}
