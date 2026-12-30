import crypto from "crypto";
import { del, list, put } from "@vercel/blob";

export type JobMediaType = "video" | "image";

export interface JobClip {
  url: string;
  sizeBytes: number;
  durationSec: number;
  mediaType?: JobMediaType;
}

export interface DeliveryJob {
  code: string;
  clips: JobClip[];
  createdAt: string;
  expiresAt: string;
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;
const SAFE_TEMP_BLOB_PATH_RE =
  /^\/temp-videos\/[a-zA-Z0-9_-]{1,120}\.(mp4|jpg|jpeg|webp)$/i;
const BLOB_STORE_TOKEN_RE = /^vercel_blob_rw_([a-zA-Z0-9]+)_/;
export const JOB_TTL_MS = 60 * 60 * 1000;
export const MAX_CLIPS_PER_JOB = 10;

function getExpectedBlobHostname(): string | null {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) {
    return null;
  }
  const match = BLOB_STORE_TOKEN_RE.exec(token);
  if (!match) {
    return null;
  }
  return `${match[1].toLowerCase()}.public.blob.vercel-storage.com`;
}

export function generateJobCode(): string {
  const bytes = crypto.randomBytes(CODE_LENGTH);
  let suffix = "";
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `HD-${suffix}`;
}

export function extractJobCode(text: string): string | null {
  const match = text.toUpperCase().match(/\bHD-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}\b/);
  return match ? match[0] : null;
}

export function isValidTempBlobUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" || parsed.search || parsed.hash) {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    const expectedHost = getExpectedBlobHostname();
    if (expectedHost) {
      if (host !== expectedHost) {
        return false;
      }
    } else if (!host.endsWith(".blob.vercel-storage.com")) {
      return false;
    }
    return SAFE_TEMP_BLOB_PATH_RE.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function isValidTempBlobUrlForType(
  rawUrl: string,
  mediaType: JobMediaType
): boolean {
  if (!isValidTempBlobUrl(rawUrl)) {
    return false;
  }
  const pathname = new URL(rawUrl).pathname.toLowerCase();
  if (mediaType === "image") {
    return (
      pathname.endsWith(".jpg") ||
      pathname.endsWith(".jpeg") ||
      pathname.endsWith(".webp")
    );
  }
  return pathname.endsWith(".mp4");
}

export function jobManifestPath(code: string): string {
  return `jobs/${code}.json`;
}

export async function saveDeliveryJob(clips: JobClip[]): Promise<DeliveryJob> {
  const now = Date.now();
  const code = generateJobCode();
  const job: DeliveryJob = {
    code,
    clips,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + JOB_TTL_MS).toISOString(),
  };

  await put(jobManifestPath(code), JSON.stringify(job), {
    access: "public",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });

  return job;
}

export async function loadDeliveryJob(
  code: string
): Promise<{ job: DeliveryJob; manifestUrl: string } | null> {
  const { blobs } = await list({
    prefix: jobManifestPath(code),
    limit: 1,
  });

  const target = blobs.find((blob) => blob.pathname === jobManifestPath(code));
  if (!target) {
    return null;
  }

  const response = await fetch(target.url, { cache: "no-store" });
  if (!response.ok) {
    return null;
  }

  const job = (await response.json()) as DeliveryJob;
  if (Date.now() > Date.parse(job.expiresAt)) {
    await deleteDeliveryJob(job, target.url);
    return null;
  }

  return { job, manifestUrl: target.url };
}

export async function deleteDeliveryJob(
  job: DeliveryJob,
  manifestUrl?: string
): Promise<void> {
  const urls = job.clips.map((clip) => clip.url);
  if (manifestUrl) {
    urls.push(manifestUrl);
  }
  if (urls.length > 0) {
    await del(urls);
  }
}

export async function purgeExpiredBlobs(nowMs = Date.now()): Promise<number> {
  const cutoffMs = nowMs - JOB_TTL_MS;
  const expiredUrls: string[] = [];

  for (const prefix of ["temp-videos/", "jobs/"]) {
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      for (const blob of page.blobs) {
        if (blob.uploadedAt.getTime() < cutoffMs) {
          expiredUrls.push(blob.url);
        }
      }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  }

  const BATCH_SIZE = 500;
  for (let i = 0; i < expiredUrls.length; i += BATCH_SIZE) {
    await del(expiredUrls.slice(i, i + BATCH_SIZE));
  }

  return expiredUrls.length;
}
