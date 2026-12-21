import AsyncStorage from "@react-native-async-storage/async-storage";

/** All user-facing toggles for the GEOCENTRIX-LK companion (persisted on device). */
export type GxSettings = {
  autoPip: boolean;          // try picture-in-picture when the app goes to background
  videoHelpers: boolean;     // double-tap skip (+/-10s) on site video
  fullscreenTools: boolean;  // custom fullscreen player + toolbar for site video
  gestureBrightness: boolean; // fullscreen: swipe up/down on left half
  gestureVolume: boolean;     // fullscreen: swipe up/down on right half
  gestureSeek: boolean;       // fullscreen: swipe left/right to skip
  backgroundPlay: boolean;    // keep site audio/video playing when the app is minimised
  mediaNotification: boolean; // show player notification (title + play/pause/stop)
  downloadNotification: boolean; // show download progress notification
  themeSync: boolean;         // follow the website background colour live
};

export const DEFAULT_SETTINGS: GxSettings = {
  autoPip: false,
  videoHelpers: true,
  fullscreenTools: true,
  gestureBrightness: true,
  gestureVolume: true,
  gestureSeek: true,
  backgroundPlay: true,
  mediaNotification: true,
  downloadNotification: true,
  themeSync: true,
};

const KEY = "geocentrix.settings.v6";
// V4/V5 keys (migrated once)
const LEGACY_PIP = "geocentrix.autoPip.v1";
const LEGACY_HELPERS = "geocentrix.videoHelpers.v1";

export async function loadSettings(): Promise<GxSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<GxSettings>) };
    const [pip, helpers] = await Promise.all([AsyncStorage.getItem(LEGACY_PIP), AsyncStorage.getItem(LEGACY_HELPERS)]);
    return { ...DEFAULT_SETTINGS, autoPip: pip === "yes", videoHelpers: helpers !== "no" };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GxSettings) {
  return AsyncStorage.setItem(KEY, JSON.stringify(settings)).catch(() => {});
}
