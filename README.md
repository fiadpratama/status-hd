# Status HD

English | [Bahasa Indonesia](README.id.md) · [Live App](https://getstatushd.vercel.app)

---

**Status HD** (`status-hd`) is a browser-first photo and video optimizer built for WhatsApp Status and high-clarity mobile sharing. It processes photos via local sRGB Canvas (`ImageBitmap`) with live Before/After comparison and encodes videos locally via WebAssembly (`ffmpeg.wasm`) using WhatsApp-calibrated H.264 profiles to preserve sharpness, smooth motion, and natural colors.

## System Overview

- **Browser Photo Engine:** Runs locally in `<150 ms` using `ImageBitmap` and sRGB Canvas with progressive downscaling, luminance-only edge-adaptive sharpening, midtone clarity, symmetric Kelvin temperature (`3500K–9500K`, neutral `6500K`), Rotate 90° / Flip H, live `9:16` / `16:9` **Crop Position**, Undo/Redo (`Ctrl+Z`), interactive **Split / Result / Original** preview with 2-finger pinch-to-zoom, edge scroll-chaining, `Ctrl+V` clipboard paste, in-memory file buffering, and smart target-size export (`JPEG` / `WebP` for `600 KB`, `1.5 MB`, or `3 MB`).
- **Browser Video Engine:** Runs locally via `@ffmpeg/ffmpeg` with automatic multi-threaded / single-threaded WASM detection, session binary caching, and periodic worker heap recycling for long clips. Includes a frame-by-frame **Filmstrip Timeline** with an adaptive timecode ruler, split-boundary markers, `Set in` (`I`) / `Set out` (`O`) / `Loop` / frame stepping, live `9:16` / `16:9` crop position and CSS filter preview, `30s` / `60s` / `Full` modes, optional audio mute, and target sizes up to `30 MB`.
- **Fullscreen Media Lightbox (`F`):** Native top-layer viewer for both photos and videos with aspect-preserving edge-to-edge framing, theme-aware frosted blur backdrop, auto-hiding floating dock (`3s`), and automatic landscape orientation lock on mobile for landscape media.
- **Symmetric Center-Origin Controls:** Visual adjustments across Photo (`Sharpness`, `Clarity`, `Temperature`, `Saturation`, `Contrast`, `Brightness`) and Video (`Sharpness`, `Saturation`, `Contrast`, `Brightness`) share a unified `-100` to `+100` scale centered on neutral `0` (`6500K` for temperature). Click any value or double-click any slider to reset.
- **WhatsApp Delivery Backend (Optional):** Serverless Next.js API routes on Vercel using direct client uploads to Vercel Blob and the official Meta WhatsApp Cloud API webhook so processed photos (`<= 5 MB`) and video clips (`<= 16 MB`) can be delivered to chat and forwarded straight to **My Status** without mobile re-encoding.
- **Privacy & Automated Cleanup:** Local download and native sharing never leave the browser. Single-use delivery job manifests are deleted immediately upon claim, and temporary files uploaded for WhatsApp chat delivery are purged hourly via a private Vercel Schedule (maximum retention: 1 hour).

## Quality Presets

All presets support **Original**, **Portrait 9:16**, and **Landscape 16:9** framing. Video output uses pure-YUV H.264 High (`L4.2`, B-frames, `aq-mode=2`, `yuv420p`, BT.709, AAC stereo `48 kHz`, `+faststart`) and preserves original frame rate smoothness by default (with **50 fps** and **30 fps** options in **Advanced**). Photo output applies progressive downscaling and edge-safe luminance sharpening cleanly under target limits.

| Preset | Photo Profile | Video Profile | Recommended Use |
| :--- | :--- | :--- | :--- |
| **HD** | Fast `1280 px` downscale with neutral `0` filters (`JPEG`, `1.5 MB` target). | Fast `720p` encoding with original frame rate and zero color or sharpening filters. | Fastest turnaround, `60s` clips, or lower-spec devices; keeps original color and texture untouched. |
| **FHD** *(Default)* | Balanced `1920 px` output with subtle luminance sharpening, clarity, and natural tone (`1.5 MB` target). | Balanced `1080p` encoding with Contrast Adaptive Sharpening (`CAS`) and subtle natural tone tuning. | Everyday WhatsApp Status photos and videos, `4K → 1080p` downscales, and smooth `60 fps` footage. |
| **FHD+** | High-detail `2048 px` output with crisper luminance sharpening and higher `3 MB` ceiling. | `1080p` **2 Pass** encoding (with automatic 1 Pass fallback), firmer sharpening, and dynamic bitrate burst (up to `15.5 Mbps`). | Fast motion, dense textures, fine typography, or shots needing maximum detail. |

## Getting Started

1. **Select a Photo or Video:** Open the web app on mobile or desktop and choose an image (`JPG`, `PNG`, `WebP`, up to `50 MB` — or paste with `Ctrl+V`) or a video (`MP4`, `MOV`, `WebM`, up to `500 MB`).
2. **Choose Preset & Framing:** Pick **HD**, **FHD**, or **FHD+**, select **Original**, **Portrait 9:16**, or **Landscape 16:9**, optionally trim or split video (`30s`, `60s`, or `Full`), and fine-tune **Advanced** controls on the unified `-100` to `+100` scale.
3. **Preview & Export Locally:** Photos update live with an interactive **Before / After** slider ready for instant download; for video, preview filters live and click **Optimize video** to encode locally.
4. **Post to Status:**
   - **Send to WhatsApp Chat (Recommended when enabled):** Tap **Send to WhatsApp** to send the generated one-time code to the bot, receive the HD photo or video clips in chat, then tap **Forward → My Status**.
   - **Download / Share Directly:** Save the optimized photo or MP4 clips directly to your device (100% local and free).

<details>
<summary>Self-Hosting & Local Development (Optional)</summary>

**Prerequisites:** Node.js 22+ and npm. Local browser photo/video optimization and direct download work out of the box without any environment variables.

```bash
git clone https://github.com/fiadpratama/status-hd.git
cd status-hd
npm install
cp .env.example .env.local
npm run dev
```

To enable the **Send to WhatsApp Chat** mode on Vercel:

1. Connect a **Vercel Blob** store to your project (`BLOB_READ_WRITE_TOKEN`).
2. Configure a dedicated phone number in the **Meta Developer Dashboard → WhatsApp → API Setup** and set the variables below:

| Variable | Description |
| :--- | :--- |
| `NEXT_PUBLIC_WHATSAPP_BOT_NUMBER` | Bot phone number in international format without `+` (e.g., `6281234567890`). |
| `WHATSAPP_PHONE_NUMBER_ID` | Phone Number ID from Meta WhatsApp API Setup. |
| `WHATSAPP_ACCESS_TOKEN` | Permanent System User token with `whatsapp_business_messaging` permission. |
| `WHATSAPP_VERIFY_TOKEN` | Random string used for the initial Meta webhook handshake. |
| `WHATSAPP_APP_SECRET` | Meta App Secret used to verify `X-Hub-Signature-256` on every webhook event. |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob token for temporary media storage (auto-injected when connected on Vercel). |

3. Deploy to Vercel (`vercel deploy --prod`) and point your Meta webhook callback to `https://<your-domain>/api/whatsapp/webhook` subscribed to `messages`. Hourly cleanup (`/api/cleanup`) is preconfigured in `vercel.json` via Vercel Schedules.

</details>

## Privacy & Security

- **Local Processing by Default:** Choosing **Download** or **Share** keeps your photos and videos strictly in local browser memory — nothing is uploaded to any server.
- **Short-Lived Media Retention:** Delivery manifests are deleted immediately upon claim to prevent replay, and temporary blobs uploaded for chat delivery are swept hourly by a private Vercel Schedule (maximum retention: 1 hour).
- **Verified Webhooks & Hardened Headers:** Every incoming webhook request is verified via HMAC-SHA256 (`X-Hub-Signature-256`) using constant-time comparison, upload and job endpoints enforce same-origin checks, extension-locked MIME/size caps, and rate limiting, and the application enforces strict CSP, COOP/COEP, HSTS, Referrer-Policy, and Permissions-Policy headers.
- **Minimal Data & No Accounts:** No login is required, no tracking cookies are used (only a functional `statushd_lang` cookie for language preference), no message history is stored, and phone numbers are masked in server logs.

## License

Released under the [MIT License](LICENSE). For privacy guarantees, security boundaries, and vulnerability reporting, see [SECURITY.md](SECURITY.md).
