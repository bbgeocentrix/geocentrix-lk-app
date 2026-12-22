import AsyncStorage from "@react-native-async-storage/async-storage";

/** All user-facing toggles for the GEOCENTRIX-LK companion (persisted on device). */
export type GxSettings = {
  autoPip: boolean; // try picture-in-picture when the app goes to background
  videoHelpers: boolean; // double-tap skip (+/-10s) on site video
  fullscreenTools: boolean; // custom fullscreen player + toolbar for site video
  gestureBrightness: boolean; // fullscreen: swipe up/down on left half
  gestureVolume: boolean; // fullscreen: swipe up/down on right half → device volume
  gestureSeek: boolean; // fullscreen: swipe left/right to skip
  backgroundPlay: boolean; // keep site audio/video playing when the app is minimised
  mediaNotification: boolean; // show player notification (title + play/pause/stop + progress)
  downloadNotification: boolean; // show download progress notification
  themeSync: boolean; // follow the website background colour live
  resumePlayback: boolean; // continue long videos where you stopped
  holdSpeed: boolean; // press and hold for 2x
  // V6.1 Privacy & Security
  appLockEnabled: boolean; // require unlock (password / biometric) on launch & after authorize
  deviceLockProtection: boolean; // re-lock when device is locked / app returns from background
  biometricUnlock: boolean; // allow biometric (fingerprint / face) when available
  // V6.1 Cache / history limits (MB). 0 = unlimited
  cacheLimitMb: number;
};

export const CACHE_LIMIT_OPTIONS = [0, 50, 100, 200, 500, 1024] as const; // 0 = no limit, 1024 = 1GB

export const DEFAULT_SETTINGS: GxSettings = {
  autoPip: true,
  videoHelpers: true,
  fullscreenTools: true,
  gestureBrightness: true,
  gestureVolume: true,
  gestureSeek: true,
  backgroundPlay: true,
  mediaNotification: true,
  downloadNotification: true,
  themeSync: true,
  resumePlayback: true,
  holdSpeed: true,
  appLockEnabled: false,
  deviceLockProtection: false,
  biometricUnlock: true,
  cacheLimitMb: 200,
};

const KEY = "geocentrix.settings.v6";
// V4/V5 keys (migrated once)
const LEGACY_PIP = "geocentrix.autoPip.v1";
const LEGACY_HELPERS = "geocentrix.videoHelpers.v1";

export async function loadSettings(): Promise<GxSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GxSettings>) };
    const [pip, helpers] = await Promise.all([
      AsyncStorage.getItem(LEGACY_PIP),
      AsyncStorage.getItem(LEGACY_HELPERS),
    ]);
    return {
      ...DEFAULT_SETTINGS,
      autoPip: pip === "yes",
      videoHelpers: helpers !== "no",
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GxSettings) {
  return AsyncStorage.setItem(KEY, JSON.stringify(settings)).catch(() => {});
}
