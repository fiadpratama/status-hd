"use client";

import { BRAND } from "@/lib/brand";
import type { Dictionary } from "@/lib/i18n";
import {
  BrandMark,
  GitHubIcon,
  InstagramIcon,
  TikTokIcon,
} from "@/components/ui/BrandMark";
import { Tooltip } from "@/components/ui/Tooltip";

interface StudioFooterProps {
  t: Dictionary;
}

export function StudioFooter({ t }: StudioFooterProps) {
  return (
    <footer className="safe-bottom border-t border-(--border-hairline) px-4 pt-5 sm:px-6 sm:py-5 lg:px-8">
      <div className="flex w-full flex-col items-center gap-3.5 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-(--ink-muted) sm:justify-start">
          <span className="inline-flex items-center gap-1.5 font-medium text-(--ink-primary)">
            <BrandMark size={17} />
            <span>{BRAND.name}</span>
          </span>
          <span aria-hidden="true" className="text-(--ink-secondary)">
            ·
          </span>
          <a
            href={`${BRAND.repoUrl}/blob/main/LICENSE`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-(--ink-primary)"
          >
            {t.footerLicense}
          </a>
        </div>

        <div className="flex flex-col items-center gap-3 text-xs text-(--ink-secondary) sm:flex-row sm:gap-5">
          <nav
            aria-label={t.footerColProject}
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5"
          >
            <a
              href={BRAND.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="py-0.5 hover:text-(--ink-primary)"
            >
              {t.footerRepo}
            </a>
            <a
              href={`${BRAND.repoUrl}/blob/main/SECURITY.md`}
              target="_blank"
              rel="noopener noreferrer"
              className="py-0.5 hover:text-(--ink-primary)"
            >
              {t.footerSecurityLink}
            </a>
            <a
              href={`${BRAND.repoUrl}/issues`}
              target="_blank"
              rel="noopener noreferrer"
              className="py-0.5 hover:text-(--ink-primary)"
            >
              {t.footerIssues}
            </a>
          </nav>

          <span
            aria-hidden="true"
            className="hidden h-3.5 w-px bg-(--border-hairline) sm:inline-block"
          />

          <div className="flex items-center gap-2">
            <Tooltip label={`GitHub ${BRAND.githubHandle}`} side="top">
              <a
                href={BRAND.githubProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`GitHub ${BRAND.githubHandle}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-(--ink-secondary) hover:bg-(--surface-recessed) hover:text-(--ink-primary)"
              >
                <GitHubIcon className="h-4 w-4" />
              </a>
            </Tooltip>
            <Tooltip label={`Instagram ${BRAND.instagramHandle}`} side="top">
              <a
                href={BRAND.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Instagram ${BRAND.instagramHandle}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-(--ink-secondary) hover:bg-(--surface-recessed) hover:text-(--ink-primary)"
              >
                <InstagramIcon className="h-4 w-4" />
              </a>
            </Tooltip>
            <Tooltip label={`TikTok ${BRAND.tiktokHandle}`} side="top">
              <a
                href={BRAND.tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`TikTok ${BRAND.tiktokHandle}`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-(--ink-secondary) hover:bg-(--surface-recessed) hover:text-(--ink-primary)"
              >
                <TikTokIcon className="h-4 w-4" />
              </a>
            </Tooltip>
          </div>
        </div>
      </div>
    </footer>
  );
}
