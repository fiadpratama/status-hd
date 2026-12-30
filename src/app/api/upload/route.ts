import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { PHOTO_MAX_WHATSAPP_BYTES } from "@/lib/media/photo";
import { MAX_WHATSAPP_BYTES } from "@/lib/media/presets";
import {
  checkRateLimit,
  getClientIp,
  isSameOriginRequest,
} from "@/lib/server/rateLimit";
import { isWhatsAppBotConfigured } from "@/lib/server/whatsapp";

const SAFE_VIDEO_UPLOAD_PATH_RE = /^temp-videos\/[a-zA-Z0-9_-]{1,64}\.mp4$/;
const SAFE_IMAGE_UPLOAD_PATH_RE =
  /^temp-videos\/[a-zA-Z0-9_-]{1,64}\.(jpg|jpeg|webp)$/;
const UPLOAD_RATE_LIMIT = 24;
const UPLOAD_RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_UPLOAD_BODY_BYTES = 64 * 1024;

export async function POST(request: Request): Promise<Response> {
  if (!isWhatsAppBotConfigured()) {
    return Response.json(
      { error: "WhatsApp delivery is not enabled on this deployment." },
      { status: 503 }
    );
  }

  if (!isSameOriginRequest(request)) {
    return Response.json(
      { error: "Cross-origin upload denied." },
      { status: 403 }
    );
  }

  const rate = checkRateLimit({
    key: `upload:${getClientIp(request)}`,
    limit: UPLOAD_RATE_LIMIT,
    windowMs: UPLOAD_RATE_WINDOW_MS,
  });

  if (!rate.allowed) {
    return Response.json(
      { error: "Too many upload requests. Please try again shortly." },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSec) },
      }
    );
  }

  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > MAX_UPLOAD_BODY_BYTES) {
      return Response.json({ error: "Payload too large." }, { status: 413 });
    }
    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_UPLOAD_BODY_BYTES) {
      return Response.json({ error: "Payload too large." }, { status: 413 });
    }
    let body: HandleUploadBody;
    try {
      body = JSON.parse(rawBody) as HandleUploadBody;
    } catch {
      return Response.json({ error: "Invalid JSON payload." }, { status: 400 });
    }
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (SAFE_VIDEO_UPLOAD_PATH_RE.test(pathname)) {
          return {
            allowedContentTypes: ["video/mp4"],
            maximumSizeInBytes: MAX_WHATSAPP_BYTES,
            addRandomSuffix: true,
          };
        }
        if (SAFE_IMAGE_UPLOAD_PATH_RE.test(pathname)) {
          return {
            allowedContentTypes: ["image/jpeg", "image/webp"],
            maximumSizeInBytes: PHOTO_MAX_WHATSAPP_BYTES,
            addRandomSuffix: true,
          };
        }
        throw new Error("Invalid upload path");
      },
      onUploadCompleted: async () => {},
    });

    return Response.json(jsonResponse);
  } catch (error) {
    console.error("Upload token generation failed", error);
    return Response.json(
      {
        error:
          "Upload rejected. Only MP4 clips up to 16 MB or JPG/WebP photos up to 5 MB are allowed.",
      },
      { status: 400 }
    );
  }
}
