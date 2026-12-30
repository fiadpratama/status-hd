"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface TooltipProps {
  label: string;
  shortcut?: string;
  side?: "top" | "bottom";
  disabled?: boolean;
  compactOnly?: boolean;
  children: React.ReactNode;
}

interface TooltipCoords {
  left: number;
  top: number;
  placement: "top" | "bottom";
}

export function Tooltip({
  label,
  shortcut,
  side = "bottom",
  disabled = false,
  compactOnly = false,
  children,
}: TooltipProps) {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<TooltipCoords | null>(null);
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const computePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) {
      return;
    }
    const rect = el.getBoundingClientRect();
    const gap = 8;
    const estimatedHeight = 30;
    let placement = side;

    if (side === "top" && rect.top < estimatedHeight + gap + 8) {
      placement = "bottom";
    } else if (
      side === "bottom" &&
      window.innerHeight - rect.bottom < estimatedHeight + gap + 8
    ) {
      placement = "top";
    }

    const centerX = rect.left + rect.width / 2;
    const clampedX = Math.max(72, Math.min(window.innerWidth - 72, centerX));
    const top =
      placement === "top" ? rect.top - gap : rect.bottom + gap;

    setCoords({ left: clampedX, top, placement });
    const dialogHost = el.closest("dialog");
    setPortalTarget(
      dialogHost instanceof HTMLElement ? dialogHost : document.body
    );
  }, [side]);

  const handleOpen = useCallback(
    (immediate: boolean, pointerType?: string) => {
      if (disabled || !label) {
        return;
      }
      if (pointerType === "touch") {
        return;
      }
      if (
        typeof window !== "undefined" &&
        (window.matchMedia("(hover: none)").matches ||
          (compactOnly && window.innerWidth >= 640))
      ) {
        return;
      }
      clearTimer();
      if (immediate) {
        computePosition();
        setOpen(true);
        return;
      }
      timerRef.current = window.setTimeout(() => {
        computePosition();
        setOpen(true);
      }, 180);
    },
    [clearTimer, compactOnly, computePosition, disabled, label]
  );

  const handleClose = useCallback(() => {
    clearTimer();
    setOpen(false);
  }, [clearTimer]);

  useEffect(() => {
    const onDismiss = () => {
      clearTimer();
      setOpen(false);
    };
    window.addEventListener("statushd:dismiss-tooltips", onDismiss);
    document.addEventListener("fullscreenchange", onDismiss);
    return () => {
      window.removeEventListener("statushd:dismiss-tooltips", onDismiss);
      document.removeEventListener("fullscreenchange", onDismiss);
    };
  }, [clearTimer]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    const onScroll = () => setOpen(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  const portalContent =
    open && coords && portalTarget
      ? createPortal(
          <span
            id={tooltipId}
            role="tooltip"
            style={{
              left: `${coords.left}px`,
              top: `${coords.top}px`,
            }}
            className={`tooltip-enter pointer-events-none fixed z-100 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-md bg-(--ink-primary) px-2 py-1 text-[0.7rem]/tight font-medium whitespace-nowrap text-(--surface-canvas) shadow-md ${
              coords.placement === "top" ? "-translate-y-full" : ""
            }`}
          >
            <span>{label}</span>
            {shortcut ? (
              <kbd className="font-mono-tech hidden rounded-xs bg-(--surface-canvas)/15 px-1 py-px text-[0.62rem]/none font-semibold text-(--surface-canvas)/90 sm:inline">
                {shortcut}
              </kbd>
            ) : null}
          </span>,
          portalTarget
        )
      : null;

  return (
    <span
      ref={triggerRef}
      aria-describedby={open ? tooltipId : undefined}
      onPointerEnter={(event) => handleOpen(false, event.pointerType)}
      onPointerLeave={handleClose}
      onPointerDown={handleClose}
      onFocus={() => handleOpen(true)}
      onBlur={handleClose}
      className="inline-flex"
    >
      {children}
      {portalContent}
    </span>
  );
}
