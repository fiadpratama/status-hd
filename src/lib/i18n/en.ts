import { BRAND } from "../brand";
import type { Dictionary } from "./types";

export const EN_DICTIONARY: Dictionary = {
  appName: BRAND.name,
  heroTitle: "Crisp photos and videos for Status",
  tagline:
    "Optimize, sharpen, and prepare media directly in your browser so uploads stay sharp on WhatsApp Status, Stories, and Reels.",
  privacyLine:
    "Runs locally in your browser. Files stay on your device unless you choose WhatsApp chat delivery.",
  dropTitle: "Drop a photo or video here",
  dropSubtitle: "MP4, MOV, WebM, JPG, PNG, or WebP · 100% local",
  dropAction: "Select file",
  pasteHint: "or paste an image with Ctrl+V",
  changeFile: "Replace",
  closeFile: "Close",
  mediaPhotoLabel: "Photo",
  mediaVideoLabel: "Video",
  stageSplit: "Split",
  stageOriginal: "Original",
  stageResult: "Result",
  beforeLabel: "Before",
  afterLabel: "After",
  rotateLabel: "Rotate 90°",
  flipLabel: "Flip",
  undoLabel: "Undo",
  redoLabel: "Redo",
  zoomFitLabel: "Fit",
  zoomInLabel: "Zoom in",
  zoomOutLabel: "Zoom out",
  resetViewLabel: "Reset",
  fullscreenEnterLabel: "Fullscreen",
  fullscreenExitLabel: "Exit",
  playLabel: "Play",
  pauseLabel: "Pause",
  timelineTrimHint: "Drag handles to trim clip range",
  jumpToStartLabel: "To start",
  stepBackLabel: "Frame -1",
  stepForwardLabel: "Frame +1",
  mutePreviewLabel: "Mute",
  unmutePreviewLabel: "Unmute",
  setInLabel: "Set in",
  setOutLabel: "Set out",
  loopSelectionLabel: "Loop",
  cropPositionLabel: "Crop position",
  audioOffLabel: "Mute",
  shortcutCycleZoom: "Zoom",
  sliderClickReset: "Reset",
  clipMarkerLabel: (index) => `Part ${index}`,
  clipsUnit: "clip(s)",
  presetHeading: "Quality",
  presets: {
    hd: {
      label: "HD",
      description:
        "720p smooth output with original frame rate and neutral color. Fastest encoding.",
    },
    fhd: {
      label: "FHD",
      description:
        "1080p balanced output with adaptive sharpening and natural contrast for daily status.",
    },
    "fhd-plus": {
      label: "FHD+",
      description:
        "1080p 2 pass encoding with higher edge clarity and dynamic bitrate for fast motion.",
    },
  },
  photoPresets: {
    hd: {
      label: "HD",
      description:
        "1280px light sRGB export with zero filters. Fast and compact.",
    },
    fhd: {
      label: "FHD",
      description:
        "1920px sRGB export with edge-safe sharpening and balanced clarity for WhatsApp Status.",
    },
    "fhd-plus": {
      label: "FHD+",
      description:
        "2048px maximum HD photo ceiling with stronger detail preservation and high fidelity.",
    },
  },
  splitHeading: "Clip length",
  split30: "30s",
  split60: "60s",
  splitFull: "Full",
  trimHeading: "Trim",
  trimStartLabel: "Start",
  trimEndLabel: "End",
  trimReset: "Reset trim",
  orientationHeading: "Orientation",
  orientations: {
    auto: "Original",
    portrait: "9:16",
    landscape: "16:9",
  },
  photoFormatHeading: "Format",
  photoFormatLabels: {
    jpeg: "JPEG",
    webp: "WebP",
  },
  photoQualityLabel: "Quality",
  photoMaxEdgeLabel: "Max edge",
  photoTargetSizeLabel: "Target size",
  advancedHeading: "Advanced",
  advancedCustomBadge: "Custom",
  advancedReset: "Reset to preset",
  advancedGroupImage: "Image",
  advancedGroupEncoder: "Encoder",
  advancedGroupOutput: "Output",
  advancedSharpness: "Sharpness",
  advancedClarity: "Clarity",
  advancedSaturation: "Saturation",
  advancedContrast: "Contrast",
  advancedBrightness: "Brightness",
  advancedTemperature: "Temperature",
  sliderResetHint: "Click value or double-click slider to reset to 0",
  sliderTempResetHint: "Click value or double-click slider to reset to 6500K",
  advancedFrameRate: "Frame rate",
  frameRateLabels: {
    "30": "30 fps",
    "50": "50 fps",
    original: "Original",
  },
  advancedDenoise: "Noise reduction",
  denoiseLabels: {
    off: "Off",
    light: "Light",
    medium: "Medium",
  },
  advancedPasses: "Encoding pass",
  pass1Label: "1 Pass",
  pass2Label: "2 Pass",
  advancedEncoderSpeed: "Encoder speed",
  encoderSpeedLabels: {
    fast: "Fast",
    balanced: "Balanced",
    best: "Best",
  },
  advancedTargetSize: "Target file size",
  advancedAudioBitrate: "Audio bitrate",
  advancedMaxRes: "Max resolution",
  warning60sBitrate:
    "60s clips under 16 MB share ~1.9 Mbps. For fast motion, 30s clips or 30 MB target (for Stories/Reels) stay sharper.",
  warningLargeVideo:
    "Large or long videos may take a few minutes to encode in the browser.",
  processButton: "Optimize video",
  reoptimizeButton: "Re-optimize video",
  exportPhotoButton: "Download photo",
  updatingPreview: "Updating preview...",
  cancelButton: "Cancel",
  loadingEngine: (percent) =>
    percent > 0 && percent < 100
      ? `Loading encoder — ${percent}%`
      : "Initializing encoder...",
  analyzingProgress: (current, total, percent) =>
    total > 1
      ? `Pass 1/2 · Analyzing clip ${current}/${total} — ${percent}%`
      : `Pass 1/2 · Analyzing video — ${percent}%`,
  encodingProgress: (current, total, percent, passNumber, totalPasses) => {
    const target = total > 1 ? `clip ${current}/${total}` : "video";
    return totalPasses === 2
      ? `Pass ${passNumber}/2 · Encoding ${target} — ${percent}%`
      : `Encoding ${target} — ${percent}%`;
  },
  engineMultiThread: "Multi-thread",
  engineSingleThread: "Single-thread",
  partLabel: (index, total) =>
    total > 1 ? `Clip ${index}/${total}` : "Clip 1",
  downloadButton: "Download MP4",
  downloadPhotoButton: "Download",
  shareButton: "Share",
  whatsappHeading: "Send to WhatsApp",
  whatsappDescription:
    "Receive the file in your WhatsApp chat, then forward it to My Status without mobile re-compression.",
  sendToWhatsappButton: "Send to WhatsApp",
  uploadingClips: (current, total) =>
    `Uploading ${current} of ${total}...`,
  whatsappReadyTitle: "Delivery code ready",
  whatsappReadySteps: [
    "Open WhatsApp below and send the pre-filled code.",
    "Wait a few seconds for the bot to send your file.",
    "Forward it to My Status without trimming or editing.",
  ],
  openWhatsappButton: "Open WhatsApp",
  copyCodeButton: "Copy code",
  copiedLabel: "Copied",
  expiresNote: "Temporary files are deleted automatically within 1 hour.",
  whatsappLimitExceeded:
    "This clip exceeds WhatsApp's 16 MB bot limit. Download it directly for Stories/Reels, or lower target size to 15 MB for WhatsApp.",
  whatsappTipTitle: "Upload sharp to WhatsApp Status",
  whatsappVideoTip:
    "Send the downloaded MP4 with the HD toggle to Message Yourself, then tap Forward → My Status.",
  whatsappPhotoTip:
    "Select the downloaded photo with the HD toggle enabled when posting to WhatsApp Status or Message Yourself → Forward.",
  errorInvalidMedia:
    "Unable to read this file. Choose a standard MP4, MOV, WebM, JPG, PNG, or WebP file.",
  errorVideoTooLarge:
    "Video is too large for browser encoding. Maximum size is 500 MB.",
  errorPhotoTooLarge:
    "Photo is too large for browser processing. Maximum size is 50 MB.",
  errorUnsupportedCodec:
    "This video codec is not supported by the browser encoder (for example, AV1). Convert it to H.264 or HEVC MP4 first.",
  errorEncodeFailed:
    "Encoding failed. Try trimming shorter or choosing another preset.",
  errorPhotoFailed:
    "Could not optimize this photo. Try another JPG, PNG, or WebP image.",
  errorFileExpired:
    "File access expired while idle. Please select the file again.",
  errorCancelled: "Encoding cancelled.",
  errorUploadFailed:
    "Could not upload for WhatsApp delivery. You can still download directly.",
  footerPrivacy: "100% browser-side",
  footerSummary: "Open-source photo & video optimizer for crisp Status uploads.",
  footerColProject: "Project",
  footerColConnect: "Connect",
  footerRepo: "Repository",
  footerSecurityLink: "Security",
  footerIssues: "Issues",
  footerLicense: "MIT License",
};
