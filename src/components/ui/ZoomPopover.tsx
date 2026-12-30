"use client";

import type { CSSProperties } from "react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Minus, Plus, Search } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import { TactileRangeTrack } from "./SliderRows";
import { Tooltip } from "./Tooltip";

const VERTICAL_PANEL_WIDTH = 38;
const VERTICAL_PANEL_HEIGHT = 158;
const HORIZONTAL_PANEL_WIDTH = 196;
const HORIZONTAL_PANEL_HEIGHT = 38;
const EXIT_DURATION_MS = 180;

interface ZoomPopoverProps {
  t: Dictionary;
  zoom: number;
  zoomLabel: string;
  variant?: "stage" | "lightbox";
  onZoomStep: (delta: number) => void;
  onZoomChange: (nextZoom: number) => void;
  onOpenChange?: (open: boolean) => void;
}

interface PopoverCoords {
  left: number;
  top: number;
  placement: "top" | "bottom";
  originXPercent: number;
  width: number;
}

export function ZoomPopover({
  t,
  zoom,
  zoomLabel,
  variant = "stage",
  onZoomStep,
  onZoomChange,
  onOpenChange,
}: ZoomPopoverProps) {
  const panelId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  const isGlass = variant === "lightbox";
  const isZoomed = zoom > 1.001;

  const clearExitTimer = useCallback(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  }, []);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === "undefined") {
      return;
    }
    const rect = el.getBoundingClientRect();
    const gap = isGlass ? 18 : 14;
    const panelWidth = isGlass ? HORIZONTAL_PANEL_WIDTH : VERTICAL_PANEL_WIDTH;
    const panelHeight = isGlass ? HORIZONTAL_PANEL_HEIGHT : VERTICAL_PANEL_HEIGHT;
    const placement: "top" | "bottom" =
      rect.top < panelHeight + gap + 12 ? "bottom" : "top";

    const triggerCenterX = rect.left + rect.width / 2;
    const minLeft = 10;
    const maxLeft = Math.max(minLeft, window.innerWidth - panelWidth - 10);
    const panelLeft = Math.max(
      minLeft,
      Math.min(maxLeft, triggerCenterX - panelWidth / 2)
    );
    const originXPercent = Math.max(
      14,
      Math.min(86, Math.round(((triggerCenterX - panelLeft) / panelWidth) * 100))
    );
    const top = placement === "top" ? rect.top - gap : rect.bottom + gap;

    setCoords({
      left: panelLeft,
      top,
      placement,
      originXPercent,
      width: panelWidth,
    });
    const dialogHost = el.closest("dialog");
    setPortalTarget(
      dialogHost instanceof HTMLElement ? dialogHost : document.body
    );
  }, [isGlass]);

  const closePopover = useCallback(() => {
    clearExitTimer();
    setOpen(false);
    onOpenChange?.(false);
    panelRef.current?.setAttribute("data-state", "closed");

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion) {
      setMounted(false);
      return;
    }

    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      setMounted(false);
    }, EXIT_DURATION_MS);
  }, [clearExitTimer, onOpenChange]);

  const openPopover = useCallback(() => {
    clearExitTimer();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("statushd:dismiss-tooltips"));
    }
    updatePosition();
    setMounted(true);
    setOpen(true);
    onOpenChange?.(true);
  }, [clearExitTimer, onOpenChange, updatePosition]);

  const togglePopover = useCallback(() => {
    if (open) {
      closePopover();
    } else {
      openPopover();
    }
  }, [closePopover, open, openPopover]);

  useEffect(() => {
    if (!open || !mounted) {
      return;
    }
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        panelRef.current?.setAttribute("data-state", "open");
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [mounted, open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        (triggerRef.current?.contains(target) ||
          panelRef.current?.contains(target))
      ) {
        return;
      }
      closePopover();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closePopover();
        triggerRef.current?.focus();
      }
    };

    const onRelayout = () => updatePosition();

    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onRelayout);
    window.addEventListener("scroll", onRelayout, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onRelayout);
      window.removeEventListener("scroll", onRelayout, true);
    };
  }, [closePopover, open, updatePosition]);

  useEffect(() => {
    return () => clearExitTimer();
  }, [clearExitTimer]);

  const zoomPct = Math.round(zoom * 100);

  const triggerClass =
    variant === "lightbox"
      ? `inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-full px-2.5 text-xs font-medium ${
          open || isZoomed
            ? "bg-(--accent-wash) text-(--accent)"
            : "text-(--ink-primary) hover:bg-(--surface-recessed)"
        }`
      : `inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-full border px-2.5 text-xs font-medium ${
          open || isZoomed
            ? "border-(--accent) bg-(--accent-wash) text-(--accent)"
            : "border-(--border-hairline) bg-(--surface-canvas) text-(--ink-primary) hover:border-(--border-strong)"
        }`;

  const panelSurfaceClass = isGlass ? "liquid-glass" : "zoom-popover-solid";
  const stepBtnHoverClass = isGlass
    ? "enabled:hover:bg-(--surface-recessed)/70"
    : "enabled:hover:bg-(--surface-recessed)";

  const panel =
    mounted && coords && portalTarget
      ? createPortal(
          <div
            ref={panelRef}
            id={panelId}
            role="group"
            aria-label={t.shortcutCycleZoom}
            data-state="closed"
            style={
              {
                left: `${coords.left}px`,
                top: `${coords.top}px`,
                width: `${coords.width}px`,
                "--popover-origin": `${coords.originXPercent}% ${
                  coords.placement === "top" ? "100%" : "0%"
                }`,
              } as CSSProperties
            }
            className={`zoom-popover-panel ${panelSurfaceClass} fixed z-90 flex items-center justify-center gap-1.5 rounded-full ${
              isGlass ? "flex-row px-2 py-1.5" : "flex-col py-1.5"
            } ${coords.placement === "top" ? "-translate-y-full" : ""}`}
          >
            {isGlass ? (
              <>
                <button
                  type="button"
                  disabled={zoom <= 1.001}
                  onClick={() => onZoomStep(-0.25)}
                  aria-label={t.zoomOutLabel}
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-(--ink-secondary) ${stepBtnHoverClass} enabled:hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-35`}
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                <TactileRangeTrack
                  ariaLabel={t.shortcutCycleZoom}
                  value={zoomPct}
                  min={100}
                  max={400}
                  step={5}
                  orientation="horizontal"
                  material="glass"
                  ariaValueText={`${zoomPct}%`}
                  disabled={false}
                  className="flex-1"
                  onChange={(nextPct) =>
                    onZoomChange(Number((nextPct / 100).toFixed(2)))
                  }
                />

                <button
                  type="button"
                  disabled={zoom >= 4}
                  onClick={() => onZoomStep(0.25)}
                  aria-label={t.zoomInLabel}
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-(--ink-secondary) ${stepBtnHoverClass} enabled:hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-35`}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={zoom >= 4}
                  onClick={() => onZoomStep(0.25)}
                  aria-label={t.zoomInLabel}
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-(--ink-secondary) ${stepBtnHoverClass} enabled:hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-35`}
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                <TactileRangeTrack
                  ariaLabel={t.shortcutCycleZoom}
                  value={zoomPct}
                  min={100}
                  max={400}
                  step={5}
                  orientation="vertical"
                  material="solid"
                  ariaValueText={`${zoomPct}%`}
                  disabled={false}
                  onChange={(nextPct) =>
                    onZoomChange(Number((nextPct / 100).toFixed(2)))
                  }
                />

                <button
                  type="button"
                  disabled={zoom <= 1.001}
                  onClick={() => onZoomStep(-0.25)}
                  aria-label={t.zoomOutLabel}
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-(--ink-secondary) ${stepBtnHoverClass} enabled:hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-35`}
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            )}
          </div>,
          portalTarget
        )
      : null;

  return (
    <>
      <Tooltip label={t.shortcutCycleZoom} shortcut="+/-" side="top" disabled={open}>
        <button
          ref={triggerRef}
          type="button"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={togglePopover}
          className={triggerClass}
        >
          <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-mono-tech inline-block w-[4.4ch] text-center text-[0.72rem]">
            {zoomLabel}
          </span>
        </button>
      </Tooltip>
      {panel}
    </>
  );
}
