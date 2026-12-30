import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

const LAST_MODIFIED = new Date("2026-12-29T00:00:00.000Z");

export default function sitemap(): MetadataRoute.Sitemap {
  const rootUrl = `${BRAND.liveUrl}/`;
  const idUrl = `${BRAND.liveUrl}/?lang=id`;

  return [
    {
      url: rootUrl,
      lastModified: LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 1,
      alternates: {
        languages: {
          en: rootUrl,
          id: idUrl,
        },
      },
    },
    {
      url: idUrl,
      lastModified: LAST_MODIFIED,
      changeFrequency: "weekly",
      priority: 0.9,
      alternates: {
        languages: {
          en: rootUrl,
          id: idUrl,
        },
      },
    },
  ];
}
