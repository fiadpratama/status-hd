import { BRAND } from "../brand";
import type { Dictionary } from "./types";

export const ID_DICTIONARY: Dictionary = {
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
};
