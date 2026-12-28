import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";

export const alt = `${BRAND.name} — Photo & Video Optimizer for Status`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 84px",
          backgroundColor: "#faf9f5",
          color: "#141413",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <svg width="46" height="46" viewBox="0 0 32 32" fill="none">
            <circle
              cx="16"
              cy="16"
              r="12.5"
              stroke="#141413"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray="60 19"
              transform="rotate(-118 16 16)"
            />
            <circle
              cx="16"
              cy="16"
              r="12.5"
              stroke="#c6613f"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray="13 66"
              transform="rotate(-17 16 16)"
            />
            <path d="M13 11.2L21.6 16L13 20.8V11.2Z" fill="#c6613f" />
          </svg>
          <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
            <span
              style={{
                fontSize: "34px",
                fontWeight: 600,
                letterSpacing: "-0.02em",
                fontFamily: "Georgia, serif",
              }}
            >
              {BRAND.wordmarkPrimary}
            </span>
            <span
              style={{
                fontSize: "26px",
                fontWeight: 800,
                color: "#c6613f",
                letterSpacing: "0.04em",
              }}
            >
              {BRAND.wordmarkAccent}
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "68px",
              fontWeight: 500,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              fontFamily: "Georgia, serif",
              maxWidth: "980px",
            }}
          >
            Crisp photos and videos for Status
          </div>
          <div
            style={{
              fontSize: "26px",
              lineHeight: 1.45,
              color: "#5e5d59",
              maxWidth: "860px",
            }}
          >
            Optimize, sharpen, and prepare media directly in your browser so
            WhatsApp Status, Stories, and Reels stay razor-sharp.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #e4e1d6",
            paddingTop: "26px",
            fontSize: "21px",
            color: "#6f6e67",
          }}
        >
          <div style={{ display: "flex", gap: "24px" }}>
            <span style={{ color: "#c6613f", fontWeight: 700 }}>
              100% Local in Browser
            </span>
            <span>·</span>
            <span>Photo &amp; Video HD / FHD / FHD+</span>
            <span>·</span>
            <span>Free &amp; Open Source</span>
          </div>
          <span style={{ color: "#141413", fontWeight: 600 }}>
            getstatushd.vercel.app
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
