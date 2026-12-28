import { BRAND } from "./brand";
import type { PhotoFormat } from "./photo";
import type {
  DenoiseLevel,
  EncoderSpeed,
  FrameRateMode,
  OrientationMode,
  PresetId,
} from "./presets";

export type Locale = "en" | "id";
export const LOCALE_COOKIE_NAME = "statushd_lang";

export function saveLocalePreference(locale: Locale): void {
  if (typeof document !== "undefined") {
    document.cookie = `${LOCALE_COOKIE_NAME}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }
}

export interface Dictionary {
  appName: string;
  heroTitle: string;
  tagline: string;
  privacyLine: string;
  dropTitle: string;
  dropSubtitle: string;
  dropAction: string;
  pasteHint: string;
  changeFile: string;
  closeFile: string;
  mediaPhotoLabel: string;
  mediaVideoLabel: string;
  stageSplit: string;
  stageOriginal: string;
  stageResult: string;
  beforeLabel: string;
  afterLabel: string;
  rotateLabel: string;
  flipLabel: string;
  undoLabel: string;
  redoLabel: string;
  zoomFitLabel: string;
  zoomInLabel: string;
  zoomOutLabel: string;
  resetViewLabel: string;
  fullscreenEnterLabel: string;
  fullscreenExitLabel: string;
  playLabel: string;
  pauseLabel: string;
  timelineTrimHint: string;
  jumpToStartLabel: string;
  stepBackLabel: string;
  stepForwardLabel: string;
  mutePreviewLabel: string;
  unmutePreviewLabel: string;
  setInLabel: string;
  setOutLabel: string;
  loopSelectionLabel: string;
  cropPositionLabel: string;
  audioOffLabel: string;
  shortcutCycleZoom: string;
  sliderClickReset: string;
  clipMarkerLabel: (index: number) => string;
  clipsUnit: string;
  presetHeading: string;
  presets: Record<PresetId, { label: string; description: string }>;
  photoPresets: Record<PresetId, { label: string; description: string }>;
  splitHeading: string;
  split30: string;
  split60: string;
  splitFull: string;
  trimHeading: string;
  trimStartLabel: string;
  trimEndLabel: string;
  trimReset: string;
  orientationHeading: string;
  orientations: Record<OrientationMode, string>;
  photoFormatHeading: string;
  photoFormatLabels: Record<PhotoFormat, string>;
  photoQualityLabel: string;
  photoMaxEdgeLabel: string;
  photoTargetSizeLabel: string;
  advancedHeading: string;
  advancedCustomBadge: string;
  advancedReset: string;
  advancedGroupImage: string;
  advancedGroupEncoder: string;
  advancedGroupOutput: string;
  advancedSharpness: string;
  advancedClarity: string;
  advancedSaturation: string;
  advancedContrast: string;
  advancedBrightness: string;
  advancedTemperature: string;
  sliderResetHint: string;
  sliderTempResetHint: string;
  advancedFrameRate: string;
  frameRateLabels: Record<FrameRateMode, string>;
  advancedDenoise: string;
  denoiseLabels: Record<DenoiseLevel, string>;
  advancedPasses: string;
  pass1Label: string;
  pass2Label: string;
  advancedEncoderSpeed: string;
  encoderSpeedLabels: Record<EncoderSpeed, string>;
  advancedTargetSize: string;
  advancedAudioBitrate: string;
  advancedMaxRes: string;
  warning60sBitrate: string;
  warningLargeVideo: string;
  processButton: string;
  reoptimizeButton: string;
  exportPhotoButton: string;
  updatingPreview: string;
  cancelButton: string;
  loadingEngine: (percent: number) => string;
  analyzingProgress: (current: number, total: number, percent: number) => string;
  encodingProgress: (
    current: number,
    total: number,
    percent: number,
    passNumber: 1 | 2,
    totalPasses: 1 | 2
  ) => string;
  engineMultiThread: string;
  engineSingleThread: string;
  partLabel: (index: number, total: number) => string;
  downloadButton: string;
  downloadPhotoButton: string;
  shareButton: string;
  whatsappHeading: string;
  whatsappDescription: string;
  sendToWhatsappButton: string;
  uploadingClips: (current: number, total: number) => string;
  whatsappReadyTitle: string;
  whatsappReadySteps: string[];
  openWhatsappButton: string;
  copyCodeButton: string;
  copiedLabel: string;
  expiresNote: string;
  whatsappLimitExceeded: string;
  whatsappTipTitle: string;
  whatsappVideoTip: string;
  whatsappPhotoTip: string;
  errorInvalidMedia: string;
  errorVideoTooLarge: string;
  errorPhotoTooLarge: string;
  errorUnsupportedCodec: string;
  errorEncodeFailed: string;
  errorPhotoFailed: string;
  errorFileExpired: string;
  errorCancelled: string;
  errorUploadFailed: string;
  footerPrivacy: string;
  footerSummary: string;
  footerColProject: string;
  footerColConnect: string;
  footerRepo: string;
  footerSecurityLink: string;
  footerIssues: string;
  footerLicense: string;
}

export const DICTIONARIES: Record<Locale, Dictionary> = {
  en: {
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
  },
  id: {
    appName: BRAND.name,
    heroTitle: "Foto & video jernih untuk Status",
    tagline:
      "Optimalkan, pertajam, dan siapkan media langsung di browser agar tetap tajam di WhatsApp Status, Story, maupun Reels.",
    privacyLine:
      "Berjalan lokal di browser. File tetap di perangkatmu kecuali saat memakai pengiriman chat WhatsApp.",
    dropTitle: "Letakkan foto atau video di sini",
    dropSubtitle: "MP4, MOV, WebM, JPG, PNG, atau WebP · 100% lokal",
    dropAction: "Pilih file",
    pasteHint: "atau tempel gambar dengan Ctrl+V",
    changeFile: "Ganti",
    closeFile: "Tutup",
    mediaPhotoLabel: "Foto",
    mediaVideoLabel: "Video",
    stageSplit: "Banding",
    stageOriginal: "Asli",
    stageResult: "Hasil",
    beforeLabel: "Sebelum",
    afterLabel: "Sesudah",
    rotateLabel: "Putar 90°",
    flipLabel: "Balik",
    undoLabel: "Urungkan",
    redoLabel: "Ulangi",
    zoomFitLabel: "Pas",
    zoomInLabel: "Perbesar",
    zoomOutLabel: "Perkecil",
    resetViewLabel: "Reset",
    fullscreenEnterLabel: "Layar penuh",
    fullscreenExitLabel: "Keluar",
    playLabel: "Putar",
    pauseLabel: "Jeda",
    timelineTrimHint: "Geser tepi untuk memotong durasi",
    jumpToStartLabel: "Ke awal",
    stepBackLabel: "Frame -1",
    stepForwardLabel: "Frame +1",
    mutePreviewLabel: "Bisukan",
    unmutePreviewLabel: "Suara",
    setInLabel: "Mulai",
    setOutLabel: "Akhir",
    loopSelectionLabel: "Loop",
    cropPositionLabel: "Posisi crop",
    audioOffLabel: "Mati",
    shortcutCycleZoom: "Zoom",
    sliderClickReset: "Reset",
    clipMarkerLabel: (index) => `Klip ${index}`,
    clipsUnit: "klip",
    presetHeading: "Kualitas",
    presets: {
      hd: {
        label: "HD",
        description:
          "720p halus sesuai frame rate asli dengan warna netral. Encoding tercepat.",
      },
      fhd: {
        label: "FHD",
        description:
          "1080p seimbang dengan ketajaman adaptif dan kontras natural untuk status harian.",
      },
      "fhd-plus": {
        label: "FHD+",
        description:
          "1080p 2 pass dengan ketajaman maksimal dan alokasi bitrate tinggi untuk gerak cepat.",
      },
    },
    photoPresets: {
      hd: {
        label: "HD",
        description:
          "1280px sRGB ringan tanpa filter. Cepat dan hemat ukuran.",
      },
      fhd: {
        label: "FHD",
        description:
          "1920px sRGB dengan ketajaman halus tanpa halo dan clarity seimbang untuk WhatsApp Status.",
      },
      "fhd-plus": {
        label: "FHD+",
        description:
          "2048px batas maksimal foto HD WhatsApp dengan detail tajam dan kualitas tinggi.",
      },
    },
    splitHeading: "Durasi klip",
    split30: "30d",
    split60: "60d",
    splitFull: "Penuh",
    trimHeading: "Potong durasi",
    trimStartLabel: "Mulai",
    trimEndLabel: "Akhir",
    trimReset: "Reset potong",
    orientationHeading: "Orientasi",
    orientations: {
      auto: "Asli",
      portrait: "9:16",
      landscape: "16:9",
    },
    photoFormatHeading: "Format",
    photoFormatLabels: {
      jpeg: "JPEG",
      webp: "WebP",
    },
    photoQualityLabel: "Kualitas",
    photoMaxEdgeLabel: "Resolusi maks",
    photoTargetSizeLabel: "Batas ukuran",
    advancedHeading: "Pengaturan lanjutan",
    advancedCustomBadge: "Kustom",
    advancedReset: "Reset ke preset",
    advancedGroupImage: "Gambar",
    advancedGroupEncoder: "Encoder",
    advancedGroupOutput: "Output",
    advancedSharpness: "Ketajaman",
    advancedClarity: "Kejernihan",
    advancedSaturation: "Saturasi",
    advancedContrast: "Kontras",
    advancedBrightness: "Kecerahan",
    advancedTemperature: "Suhu",
    sliderResetHint: "Klik angka atau klik ganda slider untuk reset ke 0",
    sliderTempResetHint: "Klik angka atau klik ganda slider untuk reset ke 6500K",
    advancedFrameRate: "Frame rate",
    frameRateLabels: {
      "30": "30 fps",
      "50": "50 fps",
      original: "Asli",
    },
    advancedDenoise: "Redam noise",
    denoiseLabels: {
      off: "Mati",
      light: "Ringan",
      medium: "Sedang",
    },
    advancedPasses: "Mode encoding",
    pass1Label: "1 Pass",
    pass2Label: "2 Pass",
    advancedEncoderSpeed: "Kecepatan encoder",
    encoderSpeedLabels: {
      fast: "Cepat",
      balanced: "Seimbang",
      best: "Terbaik",
    },
    advancedTargetSize: "Batas ukuran",
    advancedAudioBitrate: "Bitrate audio",
    advancedMaxRes: "Resolusi maks",
    warning60sBitrate:
      "Klip 60 detik di bawah 16 MB berbagi ~1,9 Mbps. Untuk adegan gerak cepat, pilih 30 detik atau batas 30 MB (untuk Story/Reels).",
    warningLargeVideo:
      "Video berukuran besar atau panjang membutuhkan waktu encoding lebih lama di browser.",
    processButton: "Optimasi video",
    reoptimizeButton: "Optimasi ulang",
    exportPhotoButton: "Download foto",
    updatingPreview: "Memperbarui preview...",
    cancelButton: "Batal",
    loadingEngine: (percent) =>
      percent > 0 && percent < 100
        ? `Memuat encoder — ${percent}%`
        : "Menyiapkan encoder...",
    analyzingProgress: (current, total, percent) =>
      total > 1
        ? `Pass 1/2 · Menganalisis klip ${current}/${total} — ${percent}%`
        : `Pass 1/2 · Menganalisis video — ${percent}%`,
    encodingProgress: (current, total, percent, passNumber, totalPasses) => {
      const target = total > 1 ? `klip ${current}/${total}` : "video";
      return totalPasses === 2
        ? `Pass ${passNumber}/2 · Mengencode ${target} — ${percent}%`
        : `Memproses ${target} — ${percent}%`;
    },
    engineMultiThread: "Multi-thread",
    engineSingleThread: "Single-thread",
    partLabel: (index, total) =>
      total > 1 ? `Klip ${index}/${total}` : "Klip 1",
    downloadButton: "Download MP4",
    downloadPhotoButton: "Download",
    shareButton: "Bagikan",
    whatsappHeading: "Kirim ke WhatsApp",
    whatsappDescription:
      "Terima file di chat WhatsApp, lalu teruskan ke Status Saya agar tidak dikompres ulang oleh aplikasi HP.",
    sendToWhatsappButton: "Kirim ke WhatsApp",
    uploadingClips: (current, total) =>
      `Mengunggah ${current} dari ${total}...`,
    whatsappReadyTitle: "Kode pengiriman siap",
    whatsappReadySteps: [
      "Buka WhatsApp di bawah lalu kirim kode yang sudah terisi.",
      "Tunggu beberapa detik hingga bot mengirim file kamu.",
      "Teruskan ke Status Saya tanpa memotong atau mengedit ulang.",
    ],
    openWhatsappButton: "Buka WhatsApp",
    copyCodeButton: "Salin kode",
    copiedLabel: "Tersalin",
    expiresNote: "File sementara dihapus otomatis maksimal dalam 1 jam.",
    whatsappLimitExceeded:
      "Klip ini melebihi batas bot WhatsApp 16 MB. Download langsung untuk Story/Reels, atau turunkan batas ukuran ke 15 MB untuk WhatsApp.",
    whatsappTipTitle: "Tips upload tajam ke WhatsApp Status",
    whatsappVideoTip:
      "Kirim MP4 hasil download dengan tombol HD ke chat diri sendiri (Message Yourself), lalu tekan Teruskan → Status Saya.",
    whatsappPhotoTip:
      "Pilih foto hasil download dengan tombol HD aktif saat mengunggah ke WhatsApp Status atau kirim ke diri sendiri → Teruskan.",
    errorInvalidMedia:
      "File tidak dapat dibaca. Pilih file MP4, MOV, WebM, JPG, PNG, atau WebP standar.",
    errorVideoTooLarge:
      "Ukuran video terlalu besar untuk browser. Batas maksimum adalah 500 MB.",
    errorPhotoTooLarge:
      "Ukuran foto terlalu besar untuk diproses. Batas maksimum adalah 50 MB.",
    errorUnsupportedCodec:
      "Codec video ini belum didukung oleh encoder browser (misalnya AV1). Konversi dulu ke MP4 H.264 atau HEVC standar.",
    errorEncodeFailed:
      "Encoding gagal. Coba potong durasi lebih pendek atau pilih preset lain.",
    errorPhotoFailed:
      "Gagal mengoptimalkan foto ini. Coba gambar JPG, PNG, atau WebP lain.",
    errorFileExpired:
      "Akses file terputus karena terlalu lama dibiarkan. Pilih ulang file untuk melanjutkan.",
    errorCancelled: "Encoding dibatalkan.",
    errorUploadFailed:
      "Gagal mengunggah untuk pengiriman WhatsApp. Kamu tetap bisa download langsung.",
    footerPrivacy: "100% di browser",
    footerSummary: "Pengoptimal foto & video open-source untuk Status yang jernih.",
    footerColProject: "Proyek",
    footerColConnect: "Sosial",
    footerRepo: "Repositori",
    footerSecurityLink: "Keamanan",
    footerIssues: "Laporkan masalah",
    footerLicense: "Lisensi MIT",
  },
};
