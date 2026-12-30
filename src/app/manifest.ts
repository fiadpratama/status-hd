import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND.name} — Photo & Video Optimizer for Status`,
    short_name: BRAND.name,
    description:
      "Optimize, sharpen, and prepare photos and videos directly in your browser so WhatsApp Status, Stories, and Reels stay razor-sharp.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf9f5",
    theme_color: "#faf9f5",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
