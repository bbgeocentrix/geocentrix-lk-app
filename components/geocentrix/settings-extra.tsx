import { Alert, Linking, Platform, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import * as IntentLauncher from "expo-intent-launcher";

import { AppIcon } from "@/components/geocentrix/app-icon";
import type { IconName } from "@/components/geocentrix/catalog";
import { CACHE_LIMIT_OPTIONS, type GxSettings } from "@/lib/gx-settings";

const C = {
  panel: "#070B1C",
  line: "#1F3FBF",
  white: "#F4F7FF",
  muted: "#9AA7BF",
  dim: "#64718B",
  cyan: "#22E4FF",
  blue: "#2F5BFF",
  blueSoft: "#6EA0FF",
  green: "#5CE3B0",
};

type ToggleDef = { key: keyof GxSettings; title: string; text: string; icon: IconName };

const PLAYER_TOGGLES: ToggleDef[] = [
  { key: "resumePlayback", icon: "play", title: "Resume where you stopped", text: "Long videos continue from the last position saved on this device." },
  { key: "holdSpeed", icon: "spark", title: "Hold for 2× speed", text: "Full screen: press and hold the video." },
  {
    key: "fullscreenTools",
    icon: "film",
    title: "Custom full-screen player",
    text: "Adds a ⛶ button over site videos. Toolbar: close, rotate, PiP, speed, mute, ±10s, seek bar.",
  },
  {
    key: "gestureBrightness",
    icon: "spark",
    title: "Swipe for brightness",
    text: "Full screen: slide up/down on the left half of the video.",
  },
  {
    key: "gestureVolume",
    icon: "bell",
    title: "Swipe for volume",
    text: "Full screen: slide up/down on the right half. Changes the player volume; use the phone keys for device volume.",
  },
  {
    key: "gestureSeek",
    icon: "play",
    title: "Slide to skip",
    text: "Full screen: slide left/right to skip. Double-tap left/right edges = ±10s, centre = play/pause.",
  },
  {
    key: "videoHelpers",
    icon: "film",
    title: "Double-tap skip (inline video)",
    text: "Double-tap left/right on a site video outside full screen to skip about 10s.",
  },
  {
    key: "autoPip",
    icon: "play",
    title: "Auto picture-in-picture",
    text: "When you leave the app while a site video plays, open a PiP window (or fall back to the notification player).",
  },
];

const BACKGROUND_TOGGLES: ToggleDef[] = [
  {
    key: "backgroundPlay",
    icon: "play",
    title: "Background play",
    text: "Keeps site audio/video playing when the app is minimised or the screen is off. Blocks unwanted auto-stop.",
  },
  {
    key: "mediaNotification",
    icon: "bell",
    title: "Player notification",
    text: "Media-style notification with title, progress, Play/Pause and Stop.",
  },
  {
    key: "downloadNotification",
    icon: "download",
    title: "Download notification",
    text: "Shows % complete and speed while a file downloads.",
  },
  {
    key: "themeSync",
    icon: "globe",
    title: "Sync website theme",
    text: "App UI background follows the website colour live. Text and chrome animate with the theme system.",
  },
];

const PRIVACY_TOGGLES: ToggleDef[] = [
  {
    key: "appLockEnabled",
    icon: "info",
    title: "App lock (password / biometric)",
    text: "After you set a password, the app asks for unlock on launch. Use biometric when enrolled.",
  },
  {
    key: "deviceLockProtection",
    icon: "info",
    title: "Re-lock with device lock",
    text: "When the phone is locked or the app returns from background, require unlock again.",
  },
  {
    key: "biometricUnlock",
    icon: "spark",
    title: "Biometric unlock (auto)",
    text: "Fingerprint / face is attempted automatically on lock screen. No button press required when enrolled.",
  },
];

type Props = {
  settings: GxSettings;
  onChange: (patch: Partial<GxSettings>) => void;
  notificationLabel: string;
  notificationGranted: boolean;
  onRequestNotifications: () => void;
  onSetupPassword?: () => void;
  onClearPassword?: () => void;
  hasPassword?: boolean;
  onOpenDownloads?: () => void;
  onCycleOrientation?: () => void;
  onClearCache?: () => void;
  onHardReload?: () => void;
  orientationLabel?: string;
};

export function ExtraSettings({
  settings,
  onChange,
  notificationLabel,
  notificationGranted,
  onRequestNotifications,
  onSetupPassword,
  onClearPassword,
  hasPassword,
  onOpenDownloads,
  onCycleOrientation,
  onClearCache,
  onHardReload,
  orientationLabel,
}: Props) {
  const openBatterySettings = async () => {
    if (Platform.OS !== "android") return;
    try {
      await IntentLauncher.startActivityAsync("android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS");
    } catch {
      void Linking.openSettings();
    }
  };
  const openNotificationSettings = async () => {
    if (Platform.OS !== "android") return;
    try {
      await IntentLauncher.startActivityAsync("android.settings.APP_NOTIFICATION_SETTINGS", {
        extra: { "android.provider.extra.APP_PACKAGE": "bb.geocentrix.lk.app" },
      });
    } catch {
      void Linking.openSettings();
    }
  };

  const cacheLabel = (mb: number) => (mb === 0 ? "No limit" : mb >= 1024 ? "1 GB" : `${mb} MB`);

  return (
    <View>
      <Text style={styles.group}>VIDEO PLAYER & GESTURES</Text>
      {PLAYER_TOGGLES.map((t) => (
        <ToggleRow key={t.key} def={t} value={!!settings[t.key]} onChange={(v) => onChange({ [t.key]: v })} />
      ))}

      <Text style={styles.group}>BACKGROUND, NOTIFICATIONS & THEME</Text>
      {BACKGROUND_TOGGLES.map((t) => (
        <ToggleRow key={t.key} def={t} value={!!settings[t.key]} onChange={(v) => onChange({ [t.key]: v })} />
      ))}

      <Text style={styles.group}>PRIVACY & SECURITY</Text>
      {PRIVACY_TOGGLES.map((t) => (
        <ToggleRow key={t.key} def={t} value={!!settings[t.key]} onChange={(v) => onChange({ [t.key]: v })} />
      ))}
      <Pressable
        onPress={() => {
          if (onSetupPassword) onSetupPassword();
          else Alert.alert("Password lock", "Open the lock setup from the profile / security panel.");
        }}
        style={styles.action}
      >
        <Text style={styles.actionText}>{hasPassword ? "Change lock password" : "Set lock password"}</Text>
        <AppIcon name="chevron" size={15} color={C.white} />
      </Pressable>
      {hasPassword ? (
        <Pressable
          onPress={() => {
            if (onClearPassword) onClearPassword();
          }}
          style={styles.dangerAction}
        >
          <Text style={styles.dangerText}>Remove password lock</Text>
        </Pressable>
      ) : null}
      <Text style={styles.hint}>
        Password is stored only as a one-way hash on this device. Biometric uses the system prompt when available.
      </Text>

      <Text style={styles.group}>HISTORY & CACHE LIMIT</Text>
      <Text style={styles.hint}>
        When the estimated cache / download history exceeds the limit, the app auto-clears the oldest entries and website cache.
      </Text>
      <View style={styles.chipRow}>
        {CACHE_LIMIT_OPTIONS.map((mb) => {
          const active = settings.cacheLimitMb === mb;
          return (
            <Pressable
              key={mb}
              onPress={() => onChange({ cacheLimitMb: mb })}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{cacheLabel(mb)}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.group}>PERMISSIONS & ACCESS</Text>
      <PermRow
        icon="globe"
        title="Internet & network state"
        status="Allowed"
        good
        text="Full internet, network-state and Wi-Fi-state access are declared in the app manifest (granted at install)."
      />
      <PermRow
        icon="bell"
        title="Notifications"
        status={notificationLabel}
        good={notificationGranted}
        text="Needed for the player and download notifications on Android 13+."
      />
      {!notificationGranted ? (
        <Pressable onPress={onRequestNotifications} style={styles.action}>
          <Text style={styles.actionText}>Allow notifications</Text>
          <AppIcon name="chevron" size={15} color={C.white} />
        </Pressable>
      ) : null}
      <Pressable onPress={openNotificationSettings} style={styles.linkRow}>
        <Text style={styles.linkText}>Notification channels (Android settings)</Text>
        <AppIcon name="external" size={14} color={C.blueSoft} />
      </Pressable>
      <PermRow
        icon="play"
        title="Background run & foreground media"
        status="Allowed"
        good
        text="Wake-lock and foreground-service (media playback) permissions are declared. For longest background play, exempt from battery optimisation."
      />
      <Pressable onPress={openBatterySettings} style={styles.linkRow}>
        <Text style={styles.linkText}>Battery optimisation settings</Text>
        <AppIcon name="external" size={14} color={C.blueSoft} />
      </Pressable>
      <PermRow
        icon="film"
        title="Pop-up / picture-in-picture"
        status="Enabled"
        good
        text="The activity supports picture-in-picture. Android may also let you switch it off per app."
      />
      <PermRow
        icon="spark"
        title="Biometric / device credential"
        status="Optional"
        good
        text="Used only when App lock + Biometric unlock are enabled. Falls back to password."
      />
      <Pressable onPress={() => void Linking.openSettings()} style={styles.linkRow}>
        <Text style={styles.linkText}>App info & all permissions</Text>
        <AppIcon name="external" size={14} color={C.blueSoft} />
      </Pressable>
      <Pressable
        onPress={() =>
          Alert.alert(
            "Phone, contacts & storage",
            "The app does not ask for phone-state, contacts, SMS or broad storage access. Downloads stay in the app's own storage.",
          )
        }
        style={styles.linkRow}
      >
        <Text style={styles.linkText}>Why no phone / contacts / storage permission?</Text>
        <AppIcon name="info" size={14} color={C.blueSoft} />
      </Pressable>

      <Text style={styles.group}>EXTRA SHORTCUTS</Text>
      {onOpenDownloads ? (
        <Pressable onPress={onOpenDownloads} style={styles.action}>
          <Text style={styles.actionText}>Open downloads</Text>
          <AppIcon name="download" size={15} color={C.white} />
        </Pressable>
      ) : null}
      {onHardReload ? (
        <Pressable onPress={onHardReload} style={styles.action}>
          <Text style={styles.actionText}>Hard reload (fresh page)</Text>
          <AppIcon name="refresh" size={15} color={C.white} />
        </Pressable>
      ) : null}
      {onCycleOrientation ? (
        <Pressable onPress={onCycleOrientation} style={styles.linkRow}>
          <Text style={styles.linkText}>
            Orientation · {orientationLabel || "auto"}
          </Text>
          <AppIcon name="refresh" size={14} color={C.blueSoft} />
        </Pressable>
      ) : null}
      {onClearCache ? (
        <Pressable onPress={onClearCache} style={styles.dangerAction}>
          <Text style={styles.dangerText}>Clear site cache & history</Text>
        </Pressable>
      ) : null}
      <Pressable
        onPress={() => {
          if (Platform.OS === "android") {
            void IntentLauncher.startActivityAsync("android.settings.APPLICATION_DETAILS_SETTINGS", {
              data: "package:bb.geocentrix.lk.app",
            }).catch(() => void Linking.openSettings());
          } else {
            void Linking.openSettings();
          }
        }}
        style={styles.linkRow}
      >
        <Text style={styles.linkText}>Open app system settings</Text>
        <AppIcon name="external" size={14} color={C.blueSoft} />
      </Pressable>
      <Pressable
        onPress={() => {
          if (Platform.OS === "android") {
            void IntentLauncher.startActivityAsync("android.settings.PICTURE_IN_PICTURE_SETTINGS").catch(() =>
              void Linking.openSettings(),
            );
          } else {
            void Linking.openSettings();
          }
        }}
        style={styles.linkRow}
      >
        <Text style={styles.linkText}>Picture-in-picture system settings</Text>
        <AppIcon name="external" size={14} color={C.blueSoft} />
      </Pressable>
      <Pressable
        onPress={() => {
          if (Platform.OS === "android") {
            void IntentLauncher.startActivityAsync("android.settings.DISPLAY_SETTINGS").catch(() =>
              void Linking.openSettings(),
            );
          } else {
            void Linking.openSettings();
          }
        }}
        style={styles.linkRow}
      >
        <Text style={styles.linkText}>Display & brightness settings</Text>
        <AppIcon name="external" size={14} color={C.blueSoft} />
      </Pressable>
    </View>
  );
}

function ToggleRow({ def, value, onChange }: { def: ToggleDef; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.card}>
      <View style={styles.iconBox}>
        <AppIcon name={def.icon} size={19} color={C.cyan} />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.title}>{def.title}</Text>
        <Text style={styles.desc}>{def.text}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: "#26334A", true: "#1E4B9A" }}
        thumbColor={value ? C.cyan : C.muted}
      />
    </View>
  );
}

function PermRow({
  icon,
  title,
  status,
  text,
  good,
}: {
  icon: IconName;
  title: string;
  status: string;
  text: string;
  good: boolean;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.iconBox}>
        <AppIcon name={icon} size={19} color={good ? C.green : C.blueSoft} />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.title}>
          {title} · {status}
        </Text>
        <Text style={styles.desc}>{text}</Text>
      </View>
      <View style={[styles.dot, { backgroundColor: good ? C.green : C.dim }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    color: C.dim,
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 1.6,
    marginTop: 25,
    marginBottom: 4,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    backgroundColor: C.panel,
    borderWidth: 1.5,
    borderColor: "rgba(47,91,255,0.35)",
    borderRadius: 16,
    marginTop: 8,
    shadowColor: C.blue,
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 2,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#11213D",
    borderWidth: 1.5,
    borderColor: "rgba(47,91,255,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  textWrap: { flex: 1 },
  title: { color: C.white, fontSize: 11, fontWeight: "800", letterSpacing: 0.2 },
  desc: { color: C.muted, fontSize: 9, lineHeight: 15, marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  action: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    marginTop: 8,
    borderRadius: 14,
    backgroundColor: C.blue,
    borderWidth: 1.5,
    borderColor: "#5A8AFF",
  },
  actionText: { color: C.white, fontSize: 11, fontWeight: "800", letterSpacing: 0.2 },
  dangerAction: {
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#5A2030",
    backgroundColor: "#1A0C12",
  },
  dangerText: { color: "#FF8A9A", fontSize: 10, fontWeight: "800" },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
    paddingHorizontal: 4,
  },
  linkText: { color: C.blueSoft, fontSize: 10, fontWeight: "700" },
  hint: { color: C.muted, fontSize: 9, lineHeight: 14, marginTop: 8, paddingHorizontal: 4 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: C.line,
    backgroundColor: C.panel,
  },
  chipActive: { borderColor: C.cyan, backgroundColor: "#11213D", shadowColor: C.cyan, shadowOpacity: 0.3, shadowRadius: 4, elevation: 2 },
  chipText: { color: C.muted, fontSize: 10, fontWeight: "700" },
  chipTextActive: { color: C.cyan },
});
