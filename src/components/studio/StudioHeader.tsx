"use client";

import { Film, Image as ImageIcon, RefreshCw, X } from "lucide-react";
import { BRAND } from "@/lib/brand";
import type { Dictionary, Locale } from "@/lib/i18n";
import { BrandMark } from "@/components/ui/BrandMark";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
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

const LOCALE_OPTIONS = [
  { value: "en" as const, label: "EN", mono: true },
  { value: "id" as const, label: "ID", mono: true },
] as const;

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
              processingVideo ? "cursor-not-allowed" : "cursor-pointer"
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
              className="group inline-flex items-center gap-1.5 rounded-full border border-(--border-hairline) px-3 py-1 text-xs font-medium text-(--ink-primary) enabled:hover:border-(--border-strong) disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                className="icon-nudge-cw h-3 w-3"
                aria-hidden="true"
              />
              <span>{t.changeFile}</span>
            </button>
            <Tooltip label={t.closeFile} side="bottom" disabled={processingVideo}>
              <button
                type="button"
                disabled={processingVideo}
                onClick={onClearMedia}
                aria-label={t.closeFile}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-(--border-hairline) text-(--ink-secondary) enabled:hover:border-(--border-strong) enabled:hover:text-(--ink-primary) disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </Tooltip>
          </div>
        ) : null}

        <SegmentedControl
          name="studio-locale"
          ariaLabel="Language"
          options={LOCALE_OPTIONS}
          value={locale}
          shape="pill"
          surface="panel"
          size="xs"
          fullWidth={false}
          optionClassName="px-3 font-semibold uppercase"
          onChange={onLocaleChange}
        />
      </div>
    </header>
  );
}
