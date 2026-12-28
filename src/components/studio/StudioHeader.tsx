"use client";

import { Film, Image as ImageIcon, RefreshCw, X } from "lucide-react";
import { BRAND } from "@/lib/brand";
import type { Dictionary, Locale } from "@/lib/i18n";
import { BrandMark } from "@/components/ui/BrandMark";
import { Tooltip } from "@/components/ui/Tooltip";

interface StudioHeaderProps {
  t: Dictionary;
  locale: Locale;
  hasMedia: boolean;
  mediaKind: "photo" | "video" | null;
  activeFileName: string;
  processingVideo: boolean;
  onLocaleChange: (next: Locale) => void;
  onReplaceFile: () => void;
  onClearMedia: () => void;
}

export function StudioHeader({
  t,
  locale,
  hasMedia,
  mediaKind,
  activeFileName,
  processingVideo,
  onLocaleChange,
  onReplaceFile,
  onClearMedia,
}: StudioHeaderProps) {
  return (
    <header className="border-b border-(--border-hairline) px-4 sm:px-6 lg:px-8">
      <div className="flex h-13 w-full items-center justify-between gap-4">
        {hasMedia ? (
          <button
            type="button"
            disabled={processingVideo}
            onClick={onClearMedia}
            aria-label={`${BRAND.name} — ${t.closeFile}`}
            className={`flex min-w-0 items-center gap-2.5 text-left ${
              processingVideo
                ? "cursor-not-allowed opacity-60"
                : "cursor-pointer"
            }`}
          >
            <BrandMark size={25} />
            <span className="flex items-baseline gap-1 text-lg/none tracking-tight text-(--ink-primary)">
              <span className="font-display font-medium">
                {BRAND.wordmarkPrimary}
              </span>
              <span className="font-sans text-[0.76em] font-bold tracking-wide text-(--accent)">
                {BRAND.wordmarkAccent}
              </span>
            </span>
          </button>
        ) : (
          <div className="flex min-w-0 items-center gap-2.5">
            <BrandMark size={25} />
            <span className="flex items-baseline gap-1 text-lg/none tracking-tight text-(--ink-primary)">
              <span className="font-display font-medium">
                {BRAND.wordmarkPrimary}
              </span>
              <span className="font-sans text-[0.76em] font-bold tracking-wide text-(--accent)">
                {BRAND.wordmarkAccent}
              </span>
            </span>
          </div>
        )}

        {hasMedia ? (
          <div className="hidden min-w-0 items-center gap-2 md:flex">
            <span className="inline-flex items-center gap-1.5 text-xs text-(--ink-secondary)">
              {mediaKind === "photo" ? (
                <ImageIcon
                  className="h-3.5 w-3.5 text-(--accent)"
                  aria-hidden="true"
                />
              ) : (
                <Film
                  className="h-3.5 w-3.5 text-(--accent)"
                  aria-hidden="true"
                />
              )}
              <span className="max-w-64 truncate font-medium text-(--ink-primary)">
                {activeFileName}
              </span>
            </span>
            <button
              type="button"
              disabled={processingVideo}
              onClick={onReplaceFile}
              className="group inline-flex items-center gap-1.5 rounded-full border border-(--border-hairline) px-3 py-1 text-xs font-medium text-(--ink-primary) hover:border-(--border-strong) disabled:opacity-50"
            >
              <RefreshCw
                className="icon-nudge-cw h-3 w-3"
                aria-hidden="true"
              />
              <span>{t.changeFile}</span>
            </button>
            <Tooltip label={t.closeFile} side="bottom">
              <button
                type="button"
                disabled={processingVideo}
                onClick={onClearMedia}
                aria-label={t.closeFile}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-(--border-hairline) text-(--ink-secondary) hover:border-(--border-strong) hover:text-(--ink-primary) disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </Tooltip>
          </div>
        ) : null}

        <div
          role="group"
          aria-label="Language"
          className="relative grid grid-cols-2 rounded-full border border-(--border-hairline) bg-(--surface-panel) p-0.5"
        >
          <span
            aria-hidden="true"
            className="segment-pill-indicator"
            style={{
              width: "calc((100% - 4px) / 2)",
              transform: `translateX(${locale === "id" ? 100 : 0}%)`,
            }}
          />
          {(["en", "id"] as const).map((code) => {
            const active = locale === code;
            return (
              <button
                key={code}
                type="button"
                aria-pressed={active}
                onClick={() => onLocaleChange(code)}
                className={`font-mono-tech relative z-10 rounded-full px-3 py-1 text-[0.7rem] font-semibold uppercase ${
                  active
                    ? "text-(--surface-canvas)"
                    : "text-(--ink-secondary) hover:text-(--ink-primary)"
                }`}
              >
                {code}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
