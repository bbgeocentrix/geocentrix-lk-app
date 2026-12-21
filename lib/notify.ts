import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const DOWNLOAD_ID = "gx-download-progress";
const MEDIA_ID = "gx-media-player";
let ready = false;

export const MEDIA_ACTION_TOGGLE = "gx-toggle";
export const MEDIA_ACTION_STOP = "gx-stop";

/** Channels, categories and the foreground handler. Safe to call repeatedly. */
export async function setupNotifications() {
  if (Platform.OS !== "android" || ready) return;
  ready = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
    await Notifications.setNotificationChannelAsync("gx-downloads", {
      name: "Downloads",
      importance: Notifications.AndroidImportance.LOW,
      sound: null,
      vibrationPattern: null,
    });
    await Notifications.setNotificationChannelAsync("gx-media", {
      name: "Media player",
      importance: Notifications.AndroidImportance.LOW,
      sound: null,
      vibrationPattern: null,
    });
    await Notifications.setNotificationCategoryAsync("gx-media", [
      { identifier: MEDIA_ACTION_TOGGLE, buttonTitle: "Play / Pause", options: { opensAppToForeground: false } },
      { identifier: MEDIA_ACTION_STOP, buttonTitle: "Stop", options: { opensAppToForeground: false } },
    ]);
  } catch {
    // Notifications are optional; the app keeps working without them.
  }
}

export type DownloadNote = {
  name: string;
  status: "downloading" | "complete" | "error" | "cancelled";
  bytes: number;
  total: number;
  speed: number; // bytes per second
  error?: string;
};

function bar(pct: number) {
  const filled = Math.max(0, Math.min(10, Math.round(pct / 10)));
  return "▰".repeat(filled) + "▱".repeat(10 - filled);
}

/** One notification that is updated in place (same identifier) with % and speed. */
export async function showDownloadNotification(info: DownloadNote) {
  if (Platform.OS !== "android") return;
  try {
    const pct = info.total > 0 ? Math.floor((info.bytes / info.total) * 100) : 0;
    const title =
      info.status === "downloading" ? `Downloading · ${info.name}`
      : info.status === "complete" ? `Download complete · ${info.name}`
      : info.status === "cancelled" ? `Download cancelled · ${info.name}`
      : `Download failed · ${info.name}`;
    const body =
      info.status === "downloading"
        ? `${bar(pct)} ${info.total > 0 ? `${pct}%` : "…"} · ${(info.bytes / 1048576).toFixed(1)} MB · ${(info.speed / 1048576).toFixed(2)} MB/s`
        : info.status === "complete" ? "Saved in GEOCENTRIX-LK downloads"
        : info.error || "Transfer ended";
    await Notifications.scheduleNotificationAsync({
      identifier: DOWNLOAD_ID,
      content: { title, body, sticky: info.status === "downloading", autoDismiss: info.status !== "downloading", data: { type: "download" } },
      trigger: { channelId: "gx-downloads" },
    });
  } catch {
    /* in-app progress still works */
  }
}

function fmtTime(t?: number) {
  if (t == null || !isFinite(t) || t < 0) return "";
  const s = Math.floor(t);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? "0" : ""}${r}`;
}

export async function showMediaNotification(
  title: string,
  playing: boolean,
  current?: number,
  duration?: number,
) {
  if (Platform.OS !== "android") return;
  try {
    const pos =
      duration && duration > 0 && current != null
        ? ` · ${fmtTime(current)} / ${fmtTime(duration)}`
        : current != null && current > 0
          ? ` · ${fmtTime(current)}`
          : "";
    await Notifications.scheduleNotificationAsync({
      identifier: MEDIA_ID,
      content: {
        title: title || "GEOCENTRIX-LK",
        body: (playing ? "▶ Playing" : "⏸ Paused") + pos,
        sticky: true,
        autoDismiss: false,
        categoryIdentifier: "gx-media",
        data: { type: "media", current, duration },
      },
      trigger: { channelId: "gx-media" },
    });
  } catch {
    /* optional */
  }
}

export async function clearMediaNotification() {
  if (Platform.OS !== "android") return;
  try {
    await Notifications.dismissNotificationAsync(MEDIA_ID);
  } catch {
    /* optional */
  }
}
