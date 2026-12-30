export type DeviceTier = "low" | "standard" | "high";

export interface DeviceProfile {
  tier: DeviceTier;
  isLowMemory: boolean;
  photoDebounceMs: number;
  filmstripCount: number;
  maxEncoderThreads: number;
  workerCycleSegments: number;
}

const SSR_FALLBACK_PROFILE: DeviceProfile = {
  tier: "standard",
  isLowMemory: false,
  photoDebounceMs: 110,
  filmstripCount: 12,
  maxEncoderThreads: 4,
  workerCycleSegments: 4,
};

let cachedClientProfile: {
  isCoarsePointer: boolean;
  profile: DeviceProfile;
} | null = null;

export function getDeviceProfile(): DeviceProfile {
  if (typeof navigator === "undefined" || typeof window === "undefined") {
    return SSR_FALLBACK_PROFILE;
  }

  const isCoarsePointer =
    window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
  if (
    cachedClientProfile &&
    cachedClientProfile.isCoarsePointer === isCoarsePointer
  ) {
    return cachedClientProfile.profile;
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  const memGb = typeof nav.deviceMemory === "number" ? nav.deviceMemory : null;
  const cores =
    typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency > 0
      ? nav.hardwareConcurrency
      : 4;

  const isLow =
    (memGb !== null && memGb <= 4) ||
    cores <= 2 ||
    (isCoarsePointer && cores <= 4);

  let profile: DeviceProfile;
  if (isLow) {
    profile = {
      tier: "low",
      isLowMemory: true,
      photoDebounceMs: 150,
      filmstripCount: 8,
      maxEncoderThreads: 2,
      workerCycleSegments: 2,
    };
  } else if (!isCoarsePointer && cores >= 8 && (memGb === null || memGb >= 8)) {
    profile = {
      tier: "high",
      isLowMemory: false,
      photoDebounceMs: 75,
      filmstripCount: 12,
      maxEncoderThreads: Math.min(6, Math.floor(cores * 0.5)),
      workerCycleSegments: 6,
    };
  } else {
    profile = {
      tier: "standard",
      isLowMemory: false,
      photoDebounceMs: 100,
      filmstripCount: 12,
      maxEncoderThreads: Math.max(2, Math.min(4, Math.floor(cores * 0.5))),
      workerCycleSegments: 4,
    };
  }

  cachedClientProfile = { isCoarsePointer, profile };
  return profile;
}
