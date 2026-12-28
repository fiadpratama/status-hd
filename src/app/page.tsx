import { cookies } from "next/headers";
import { MediaStudio } from "@/components/studio/MediaStudio";
import { LOCALE_COOKIE_NAME, type Locale } from "@/lib/i18n";
import { isWhatsAppBotConfigured } from "@/lib/server/whatsapp";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cookieStore = await cookies();
  const savedLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  const initialLocale: Locale = savedLocale === "id" ? "id" : "en";
  const whatsappEnabled = isWhatsAppBotConfigured();

  return (
    <MediaStudio
      initialLocale={initialLocale}
      whatsappEnabled={whatsappEnabled}
    />
  );
}
