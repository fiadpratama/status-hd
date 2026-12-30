import type { Metadata } from "next";
import { cookies } from "next/headers";
import { MediaStudio } from "@/components/studio/MediaStudio";
import { BRAND } from "@/lib/brand";
import { LOCALE_COOKIE_NAME, type Locale } from "@/lib/i18n";
import { isWhatsAppBotConfigured } from "@/lib/server/whatsapp";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams: Promise<{ lang?: string }>;
}

export async function generateMetadata({
  searchParams,
}: HomePageProps): Promise<Metadata> {
  const params = await searchParams;
  if (params.lang !== "id") {
    return {};
  }

  return {
    title: `${BRAND.name} — Optimasi Foto & Video Jernih untuk Status WhatsApp`,
    description:
      "Optimalkan, pertajam, dan siapkan foto serta video langsung di browser agar tetap tajam tanpa pecah di WhatsApp Status, Story, dan Reels.",
    alternates: {
      canonical: `${BRAND.liveUrl}/?lang=id`,
      languages: {
        en: `${BRAND.liveUrl}/`,
        id: `${BRAND.liveUrl}/?lang=id`,
        "x-default": `${BRAND.liveUrl}/`,
      },
    },
    openGraph: {
      type: "website",
      url: `${BRAND.liveUrl}/?lang=id`,
      siteName: BRAND.name,
      locale: "id_ID",
      alternateLocale: ["en_US"],
      title: `${BRAND.name} — Foto & Video Jernih untuk Status WhatsApp`,
      description:
        "Optimalkan, pertajam, dan siapkan foto serta video langsung di browser agar tetap jernih di WhatsApp Status, Story, dan Reels.",
    },
  };
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const [params, cookieStore] = await Promise.all([searchParams, cookies()]);
  const queryLang = params.lang;
  const savedLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  const initialLocale: Locale =
    queryLang === "id"
      ? "id"
      : queryLang === "en"
        ? "en"
        : savedLocale === "id"
          ? "id"
          : "en";
  const whatsappEnabled = isWhatsAppBotConfigured();

  return (
    <MediaStudio
      initialLocale={initialLocale}
      whatsappEnabled={whatsappEnabled}
    />
  );
}
