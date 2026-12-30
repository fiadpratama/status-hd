"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface UseHoldRepeatOptions {
  disabled?: boolean;
  initialDelayMs?: number;
  intervalMs?: number;
}

export function useHoldRepeat(
  onStep: () => void,
  options?: UseHoldRepeatOptions
) {
  const disabled = options?.disabled ?? false;
  const initialDelayMs = options?.initialDelayMs ?? 320;
  const intervalMs = options?.intervalMs ?? 65;

  const stepRef = useRef(onStep);
  const delayTimerRef = useRef<number | null>(null);
  const repeatTimerRef = useRef<number | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const pointerTriggeredRef = useRef(false);
  const [holding, setHolding] = useState(false);

  useEffect(() => {
    stepRef.current = onStep;
  }, [onStep]);

  const stop = useCallback(() => {
    if (delayTimerRef.current !== null) {
      window.clearTimeout(delayTimerRef.current);
      delayTimerRef.current = null;
    }
    if (repeatTimerRef.current !== null) {
      window.clearInterval(repeatTimerRef.current);
      repeatTimerRef.current = null;
    }
    activePointerIdRef.current = null;
    setHolding(false);
  }, []);

  useEffect(() => {
    if (disabled) {
      const id = window.setTimeout(stop, 0);
      return () => window.clearTimeout(id);
    }
  }, [disabled, stop]);

  useEffect(() => {
    return () => stop();
  }, [stop]);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (disabled) {
        return;
      }
      if (event.pointerType === "mouse" && event.button !== 0) {
        return;
      }
      stop();
      activePointerIdRef.current = event.pointerId;
      pointerTriggeredRef.current = true;
      setHolding(true);
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
      }
      stepRef.current();
      delayTimerRef.current = window.setTimeout(() => {
        repeatTimerRef.current = window.setInterval(() => {
          stepRef.current();
        }, intervalMs);
      }, initialDelayMs);
    },
    [disabled, initialDelayMs, intervalMs, stop]
  );

  const onPointerEnd = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (
        activePointerIdRef.current !== null &&
        event.pointerId === activePointerIdRef.current
      ) {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          try {
            event.currentTarget.releasePointerCapture(event.pointerId);
          } catch {
          }
        }
        stop();
      }
    },
    [stop]
  );

  const onClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      if (disabled) {
        return;
      }
      if (pointerTriggeredRef.current) {
        pointerTriggeredRef.current = false;
        return;
      }
      if (event.detail === 0) {
        stepRef.current();
      }
    },
    [disabled]
  );

  const onContextMenu = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      if (activePointerIdRef.current !== null) {
        event.preventDefault();
      }
    },
    []
  );

  return {
    holding,
    buttonProps: {
      "data-holding": holding ? "true" : "false",
      onPointerDown,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onLostPointerCapture: stop,
      onBlur: stop,
      onClick,
      onContextMenu,
    },
  };
}
