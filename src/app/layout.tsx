import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { JetBrains_Mono, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import { BRAND } from "@/lib/brand";
import { LOCALE_COOKIE_NAME } from "@/lib/i18n";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const newsreader = Newsreader({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.liveUrl),
  applicationName: BRAND.name,
  category: "multimedia",
  title: `${BRAND.name} — Photo & Video Optimizer for WhatsApp Status`,
  description:
    "Free browser-based photo and video optimizer for WhatsApp Status, Stories, and Reels. Sharpen, trim, and export crisp HD/FHD media locally without losing quality.",
  keywords: [
    "Status HD",
    "WhatsApp Status HD",
    "WhatsApp Status video compressor",
    "WhatsApp Status photo optimizer",
    "kompres video status WA jernih",
    "status WA HD tidak pecah",
    "foto status WA tidak buram",
    "browser video optimizer",
    "ffmpeg wasm",
    "Fiad Pratama",
  ],
  authors: [{ name: "Fiad Pratama", url: BRAND.githubProfileUrl }],
  creator: "Fiad Pratama",
  publisher: "Fiad Pratama",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  verification: {
    google: "X049_onwKb6CjmJBV8FkmQL-If_lFno81PFvrlhI3q4",
  },
  alternates: {
    canonical: `${BRAND.liveUrl}/`,
    languages: {
      en: `${BRAND.liveUrl}/`,
      id: `${BRAND.liveUrl}/?lang=id`,
      "x-default": `${BRAND.liveUrl}/`,
    },
  },
  openGraph: {
    type: "website",
    url: `${BRAND.liveUrl}/`,
    siteName: BRAND.name,
    locale: "en_US",
    alternateLocale: ["id_ID"],
    title: `${BRAND.name} — Crisp Photos & Videos for WhatsApp Status`,
    description:
      "Optimize, sharpen, and prepare photos and videos directly in your browser so WhatsApp Status, Stories, and Reels stay razor-sharp.",
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND.name} — Crisp Photos & Videos for WhatsApp Status`,
    description:
      "Optimize, sharpen, and prepare photos and videos directly in your browser so WhatsApp Status, Stories, and Reels stay razor-sharp.",
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${BRAND.liveUrl}/#website`,
      name: BRAND.name,
      alternateName: ["Status HD Optimizer", "getstatushd"],
      url: `${BRAND.liveUrl}/`,
      inLanguage: ["en", "id"],
      publisher: {
        "@id": `${BRAND.liveUrl}/#author`,
      },
    },
    {
      "@type": "WebApplication",
      "@id": `${BRAND.liveUrl}/#app`,
      name: BRAND.name,
      url: `${BRAND.liveUrl}/`,
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Any",
      browserRequirements: "Requires a modern browser with HTML5 Canvas and WebAssembly",
      isAccessibleForFree: true,
      inLanguage: ["en", "id"],
      image: `${BRAND.liveUrl}/opengraph-image`,
      author: {
        "@id": `${BRAND.liveUrl}/#author`,
      },
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      featureList: [
        "100% local browser-side photo and video optimization",
        "Edge-safe photo sharpening, clarity, and color grading up to 2048px",
        "Multi-threaded FFmpeg WebAssembly H.264 MP4 encoding with 30s/60s Status auto-split",
        "Interactive Before/After comparison and frame-accurate video trim timeline",
      ],
      description:
        "Browser-first photo and video optimizer for WhatsApp Status, Stories, and Reels with local sRGB Canvas and FFmpeg WebAssembly processing.",
    },
    {
      "@type": "Person",
      "@id": `${BRAND.liveUrl}/#author`,
      name: "Fiad Pratama",
      url: BRAND.githubProfileUrl,
      sameAs: [
        BRAND.githubProfileUrl,
        BRAND.instagramUrl,
        BRAND.tiktokUrl,
      ],
    },
  ],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf9f5" },
    { media: "(prefers-color-scheme: dark)", color: "#141413" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const lang = cookieStore.get(LOCALE_COOKIE_NAME)?.value === "id" ? "id" : "en";

  return (
    <html
      lang={lang}
      className={`${plusJakartaSans.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-dvh antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        {children}
      </body>
    </html>
  );
}
