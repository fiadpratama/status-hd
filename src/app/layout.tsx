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
    "browser video optimizer",
    "ffmpeg wasm",
  ],
  authors: [{ name: "Fiad Pratama", url: BRAND.githubProfileUrl }],
  creator: "Fiad Pratama",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: BRAND.liveUrl,
    siteName: BRAND.name,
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
  "@type": "WebApplication",
  name: BRAND.name,
  url: BRAND.liveUrl,
  applicationCategory: "MultimediaApplication",
  operatingSystem: "Any",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  description:
    "Browser-first photo and video optimizer for WhatsApp Status, Stories, and Reels with local sRGB Canvas and FFmpeg WebAssembly processing.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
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
