"use client";

import { AlertCircle, ShieldCheck, Upload } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";

interface LandingHeroProps {
  t: Dictionary;
  draggingOver: boolean;
  errorMessage: string | null;
  onDragStateChange: (active: boolean) => void;
  onFileDrop: (file: File) => void;
}

export function LandingHero({
  t,
  draggingOver,
  errorMessage,
  onDragStateChange,
  onFileDrop,
}: LandingHeroProps) {
  return (
    <main
      id="studio-main"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 py-10 sm:px-8 sm:py-16"
    >
      <div className="reveal-up w-full max-w-2xl space-y-8 text-center">
        <div className="space-y-3">
          <h1 className="font-display text-4xl/[1.08] font-medium tracking-tight text-(--ink-primary) sm:text-5xl/[1.08]">
            {t.heroTitle}
          </h1>
          <p className="mx-auto max-w-lg text-sm/relaxed text-(--ink-secondary) sm:text-base/relaxed">
            {t.tagline}
          </p>
        </div>

        <label
          htmlFor="media-file-input"
          onDragOver={(event) => {
            event.preventDefault();
            onDragStateChange(true);
          }}
          onDragLeave={() => onDragStateChange(false)}
          onDrop={(event) => {
            event.preventDefault();
            onDragStateChange(false);
            const dropped = event.dataTransfer.files?.[0];
            if (dropped) {
              onFileDrop(dropped);
            }
          }}
          className={`drop-surface group flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 transition-colors sm:py-16 ${
            draggingOver
              ? "border-(--accent) bg-(--accent-wash)"
              : "border-(--border-strong) bg-(--surface-panel)/60 hover:border-(--accent) hover:bg-(--surface-panel)"
          }`}
        >
          <Upload
            className={`icon-lift mb-4 h-6 w-6 text-(--accent) ${
              draggingOver ? "-translate-y-1 scale-105" : ""
            }`}
            aria-hidden="true"
          />
          <span className="text-sm font-semibold text-(--ink-primary)">
            {t.dropTitle}
          </span>
          <span className="font-mono-tech mt-1 text-xs text-balance text-(--ink-secondary)">
            {t.dropSubtitle}
          </span>
          <span className="cta-primary mt-5 inline-flex items-center rounded-full px-5 py-2 text-xs font-semibold">
            {t.dropAction}
          </span>
          <span className="font-mono-tech mt-3 hidden text-[0.7rem] text-(--ink-muted) sm:block">
            {t.pasteHint}
          </span>
        </label>

        {errorMessage ? (
          <div
            role="alert"
            className="reveal-soft mx-auto flex max-w-lg items-center justify-center gap-2 text-xs text-(--danger)"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <p className="mx-auto inline-flex max-w-md items-start justify-center gap-2 text-left text-xs text-(--ink-muted) sm:max-w-none sm:items-center sm:text-center">
          <ShieldCheck
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-(--accent) sm:mt-0"
            aria-hidden="true"
          />
          <span>{t.privacyLine}</span>
        </p>
      </div>
    </main>
  );
}
