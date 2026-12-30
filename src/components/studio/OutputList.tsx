"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
} from "lucide-react";
import type { EncodedSegment } from "@/lib/media/ffmpeg";
import type { Dictionary } from "@/lib/i18n";
import {
  PHOTO_MAX_WHATSAPP_BYTES,
  type EncodedPhoto,
} from "@/lib/media/photo";
import { MAX_WHATSAPP_BYTES } from "@/lib/media/presets";

interface OutputListProps {
  t: Dictionary;
  mediaKind: "photo" | "video";
  segments: EncodedSegment[];
  photo: EncodedPhoto | null;
  disabled?: boolean;
  whatsappEnabled: boolean;
}

interface DeliveryResult {
  code: string;
  waLink: string;
  expiresAt: string;
}

export function OutputList({
  t,
  mediaKind,
  segments,
  photo,
  disabled = false,
  whatsappEnabled,
}: OutputListProps) {
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [delivery, setDelivery] = useState<DeliveryResult | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const hasOutput =
    mediaKind === "photo" ? Boolean(photo) : segments.length > 0;
  if (!hasOutput) {
    return null;
  }

  const exceedsWhatsAppLimit =
    mediaKind === "photo"
      ? Boolean(photo && photo.sizeBytes > PHOTO_MAX_WHATSAPP_BYTES)
      : segments.length > 10 ||
        segments.some((seg) => seg.sizeBytes > MAX_WHATSAPP_BYTES);

  const totalItems = mediaKind === "photo" ? 1 : segments.length;

  const handlePrepareWhatsApp = async () => {
    if (!hasOutput || exceedsWhatsAppLimit) {
      return;
    }

    setUploadError(null);
    setDelivery(null);

    try {
      const { upload } = await import("@vercel/blob/client");
      const uploadedClips: Array<{
        url: string;
        sizeBytes: number;
        durationSec: number;
        mediaType: "image" | "video";
      }> = [];

      const uniqueBase =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID().slice(0, 8)
          : Math.random().toString(36).slice(2, 10);

      if (mediaKind === "photo" && photo) {
        setUploadingIndex(1);
        const ext = photo.mimeType === "image/webp" ? "webp" : "jpg";
        const file = new File([photo.blob], photo.fileName, {
          type: photo.mimeType,
        });
        const safePath = `temp-videos/photo-${Date.now()}-${uniqueBase}.${ext}`;
        const blob = await upload(safePath, file, {
          access: "public",
          handleUploadUrl: "/api/upload",
        });

        uploadedClips.push({
          url: blob.url,
          sizeBytes: photo.sizeBytes,
          durationSec: 1,
          mediaType: "image",
        });
      } else {
        for (let i = 0; i < segments.length; i += 1) {
          setUploadingIndex(i + 1);
          const seg = segments[i];
          const file = new File([seg.blob], seg.fileName, {
            type: "video/mp4",
          });
          const safePath = `temp-videos/clip-${Date.now()}-${uniqueBase}-${i + 1}.mp4`;
          const blob = await upload(safePath, file, {
            access: "public",
            handleUploadUrl: "/api/upload",
          });

          uploadedClips.push({
            url: blob.url,
            sizeBytes: seg.sizeBytes,
            durationSec: seg.durationSec,
            mediaType: "video",
          });
        }
      }

      const response = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clips: uploadedClips }),
      });

      if (!response.ok) {
        throw new Error("JOB_CREATE_FAILED");
      }

      const data = (await response.json()) as DeliveryResult;
      setDelivery(data);
    } catch {
      setUploadError(t.errorUploadFailed);
    } finally {
      setUploadingIndex(null);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
    }
  };

  return (
    <div className="border-t border-(--border-hairline) px-5 py-4">
      <div className="flex items-start gap-2.5">
        <MessageCircle
          className="mt-0.5 h-4 w-4 shrink-0 text-(--accent)"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 space-y-2.5">
          <div>
            <h3 className="text-xs font-semibold text-(--ink-primary)">
              {whatsappEnabled ? t.whatsappHeading : t.whatsappTipTitle}
            </h3>
            <p className="mt-0.5 text-xs/relaxed text-(--ink-secondary)">
              {whatsappEnabled
                ? exceedsWhatsAppLimit
                  ? t.whatsappLimitExceeded
                  : t.whatsappDescription
                : mediaKind === "photo"
                  ? t.whatsappPhotoTip
                  : t.whatsappVideoTip}
            </p>
          </div>

          {whatsappEnabled && !exceedsWhatsAppLimit && !delivery ? (
            <div className="space-y-2">
              <button
                type="button"
                disabled={disabled || uploadingIndex !== null}
                onClick={handlePrepareWhatsApp}
                className="inline-flex items-center gap-1.5 rounded-lg border border-(--border-strong) bg-(--surface-canvas) px-3.5 py-1.5 text-xs font-semibold text-(--ink-primary) enabled:hover:border-(--accent) enabled:hover:text-(--accent) disabled:cursor-not-allowed disabled:opacity-50"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {uploadingIndex !== null
                    ? t.uploadingClips(uploadingIndex, totalItems)
                    : t.sendToWhatsappButton}
                </span>
              </button>

              {uploadingIndex !== null ? (
                <progress
                  className="hd-progress"
                  aria-label={t.uploadingClips(uploadingIndex, totalItems)}
                />
              ) : null}

              {uploadError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 border-l-2 border-(--danger) pl-2.5 text-xs text-(--danger)"
                >
                  <AlertCircle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{uploadError}</span>
                </div>
              ) : null}
            </div>
          ) : null}

          {delivery ? (
            <div className="reveal-soft space-y-2.5 border-t border-(--border-hairline) pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-(--ink-primary)">
                  {t.whatsappReadyTitle}
                </span>
                <div className="flex items-center gap-1.5">
                  <code className="font-mono-tech rounded-sm bg-(--accent-wash) px-2 py-0.5 text-xs font-semibold text-(--ink-primary)">
                    {delivery.code}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(delivery.code)}
                    className="inline-flex items-center gap-1 rounded-sm border border-(--border-hairline) px-2 py-0.5 text-[0.72rem] font-medium text-(--ink-primary) hover:border-(--border-strong)"
                  >
                    {copied ? (
                      <Check className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{copied ? t.copiedLabel : t.copyCodeButton}</span>
                  </button>
                </div>
              </div>

              <ol className="list-decimal space-y-1 pl-4 text-xs/relaxed text-(--ink-secondary)">
                {t.whatsappReadySteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>

              <a
                href={delivery.waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="cta-primary group inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
              >
                <span>{t.openWhatsappButton}</span>
                <ExternalLink
                  className="icon-nudge-ne h-3.5 w-3.5"
                  aria-hidden="true"
                />
              </a>

              <p className="text-[0.7rem] text-(--ink-muted)">
                {t.expiresNote}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
