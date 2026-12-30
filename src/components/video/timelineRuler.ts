import { formatDuration } from "@/lib/media/presets";

const RULER_STEPS = [1, 2, 5, 10, 15, 20, 30, 60, 120, 300, 600] as const;

export interface RulerTick {
  pct: number;
  label: string | null;
  align: "start" | "center" | "end";
  key: string;
}

export function formatPreciseTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${mins}:${secs.toString().padStart(2, "0")}.${tenths}`;
}

export function buildTimelineRuler(
  duration: number,
  trackWidthPx: number
): RulerTick[] {
  const safe = Math.max(0.5, duration);
  const width = Math.max(240, trackWidthPx);
  const minMajorGapPx = width < 480 ? 86 : 112;
  const maxMajors = Math.max(2, Math.floor(width / minMajorGapPx));
  const rawStep = safe / maxMajors;
  const majorStep =
    RULER_STEPS.find((step) => step >= rawStep) ??
    RULER_STEPS[RULER_STEPS.length - 1];

  const desiredSubDivisions =
    safe <= 12 ? 2 : safe <= 45 ? 5 : safe <= 120 ? 6 : safe <= 240 ? 8 : 10;
  const majorGapPx = (majorStep / safe) * width;
  const maxFitSubDivisions = Math.max(2, Math.floor(majorGapPx / 12));
  const subDivisions = Math.min(desiredSubDivisions, maxFitSubDivisions);
  const minorStep = majorStep / subDivisions;

  const ticks: RulerTick[] = [];
  const occupiedRanges: Array<[number, number]> = [];
  const labelPadding = 7;

  const estimateLabelWidth = (text: string) => text.length * 6.5;

  const startLabel = formatDuration(0);
  const startWidth = estimateLabelWidth(startLabel);
  ticks.push({
    pct: 0,
    label: startLabel,
    align: "start",
    key: "M-0",
  });
  occupiedRanges.push([0, startWidth + labelPadding]);

  const endLabel = formatDuration(Math.round(safe));
  const endWidth = estimateLabelWidth(endLabel);
  const endLeftEdge = width - endWidth - labelPadding;

  for (let sec = majorStep; sec < safe - 0.01; sec += majorStep) {
    const pct = (sec / safe) * 100;
    const x = (pct / 100) * width;
    const label = formatDuration(Math.round(sec));
    const halfW = estimateLabelWidth(label) / 2;
    const left = x - halfW - labelPadding;
    const right = x + halfW + labelPadding;

    if (left <= occupiedRanges[occupiedRanges.length - 1][1] + 8) {
      continue;
    }
    if (right >= endLeftEdge - 8) {
      continue;
    }

    ticks.push({
      pct,
      label,
      align: "center",
      key: `M-${Math.round(sec)}`,
    });
    occupiedRanges.push([left, right]);
  }

  ticks.push({
    pct: 100,
    label: endLabel,
    align: "end",
    key: "M-end",
  });
  occupiedRanges.push([endLeftEdge, width]);

  let lastDotX = -Infinity;
  const minDotSpacing = width < 480 ? 11 : 10;

  for (let stepIdx = 1; stepIdx < 160; stepIdx += 1) {
    const sec = stepIdx * minorStep;
    if (sec >= safe - 0.01) {
      break;
    }
    if (stepIdx % subDivisions === 0) {
      continue;
    }
    const pct = (sec / safe) * 100;
    const x = (pct / 100) * width;
    if (x - lastDotX < minDotSpacing) {
      continue;
    }
    const overlapsLabel = occupiedRanges.some(
      ([left, right]) => x >= left && x <= right
    );
    if (overlapsLabel) {
      continue;
    }
    ticks.push({
      pct,
      label: null,
      align: "center",
      key: `m-${stepIdx}`,
    });
    lastDotX = x;
  }

  return ticks;
}

export async function extractFilmstripFrames(
  videoUrl: string,
  duration: number,
  count: number,
  isCancelled: () => boolean,
  onFrame: (index: number, dataUrl: string) => void,
  options?: {
    signal?: AbortSignal;
    skipIndices?: ReadonlySet<number>;
  }
): Promise<void> {
  const signal = options?.signal;
  const skipIndices = options?.skipIndices;
  const aborted = () => isCancelled() || Boolean(signal?.aborted);
  if (aborted()) {
    return;
  }

  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = videoUrl;

  let canvas: HTMLCanvasElement | null = null;

  const waitLoaded = new Promise<void>((resolve, reject) => {
    const onLoaded = () => {
      cleanupWait();
      resolve();
    };
    const onError = () => {
      cleanupWait();
      reject(new Error("FRAME_LOAD_FAILED"));
    };
    const onAbort = () => {
      cleanupWait();
      resolve();
    };
    const cleanupWait = () => {
      video.removeEventListener("loadeddata", onLoaded);
      video.removeEventListener("error", onError);
      signal?.removeEventListener("abort", onAbort);
    };
    video.addEventListener("loadeddata", onLoaded, { once: true });
    video.addEventListener("error", onError, { once: true });
    signal?.addEventListener("abort", onAbort, { once: true });
  });

  try {
    await waitLoaded;
    if (aborted() || !video.videoWidth || !video.videoHeight) {
      return;
    }

    canvas = document.createElement("canvas");
    const targetH = 64;
    const aspect = video.videoWidth / video.videoHeight;
    const targetW = Math.max(48, Math.min(140, Math.round(targetH * aspect)));
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    const safeDur = Math.max(0.2, duration);
    for (let i = 0; i < count; i += 1) {
      if (aborted()) {
        return;
      }
      if (skipIndices?.has(i)) {
        continue;
      }
      const targetTime = Math.min(
        Math.max(0, safeDur - 0.05),
        ((i + 0.5) / count) * safeDur
      );

      await new Promise<void>((resolve) => {
        const finish = () => {
          window.clearTimeout(timer);
          video.removeEventListener("seeked", finish);
          signal?.removeEventListener("abort", finish);
          resolve();
        };
        const timer = window.setTimeout(finish, 450);
        video.addEventListener("seeked", finish, { once: true });
        signal?.addEventListener("abort", finish, { once: true });
        try {
          video.currentTime = targetTime;
        } catch {
          finish();
        }
      });

      if (aborted()) {
        return;
      }

      ctx.drawImage(video, 0, 0, targetW, targetH);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.55);
      onFrame(i, dataUrl);
    }
  } catch {
  } finally {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
    video.removeAttribute("src");
    video.load();
  }
}
