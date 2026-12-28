import type { PhotoFormat } from "../media/photo";
import type {
  DenoiseLevel,
  EncoderSpeed,
  FrameRateMode,
  OrientationMode,
  PresetId,
} from "../media/presets";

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
