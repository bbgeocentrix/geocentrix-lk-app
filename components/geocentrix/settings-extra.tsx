import { Alert, Linking, Platform, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import * as IntentLauncher from "expo-intent-launcher";

import { AppIcon } from "@/components/geocentrix/app-icon";
import type { IconName } from "@/components/geocentrix/catalog";
import type { GxSettings } from "@/lib/gx-settings";

const C = { panel: "#0D1220", line: "#25375B", white: "#F4F7FF", muted: "#9AA7BF", dim: "#64718B", cyan: "#45D8FF", blue: "#245BFF", blueSoft: "#6EA0FF", green: "#5CE3B0" };

type ToggleDef = { key: keyof GxSettings; title: string; text: string; icon: IconName };

const PLAYER_TOGGLES: ToggleDef[] = [
  { key: "fullscreenTools", icon: "film", title: "Custom full-screen player", text: "Adds a ⛶ button over site videos. Full screen gets a toolbar: close, rotate, picture-in-picture, speed, ±10s, seek bar." },
  { key: "gestureBrightness", icon: "spark", title: "Swipe for brightness", text: "Full screen: slide up/down on the left half of the video." },
  { key: "gestureVolume", icon: "bell", title: "Swipe for volume", text: "Full screen: slide up/down on the right half. Changes the video volume (the phone's volume keys still work too)." },
  { key: "gestureSeek", icon: "play", title: "Slide to skip", text: "Full screen: slide left/right to skip back/forward. Double-tap left/right edges = ±10s, double-tap centre = play/pause." },
  { key: "videoHelpers", icon: "film", title: "Double-tap skip (inline video)", text: "Double-tap left/right on a site video outside full screen to skip about 10s." },
  { key: "autoPip", icon: "play", title: "Auto picture-in-picture", text: "When you leave the app while a site video plays, ask for a PiP window. Depends on the Android/WebView version." },
];

const BACKGROUND_TOGGLES: ToggleDef[] = [
  { key: "backgroundPlay", icon: "play", title: "Background play", text: "Keeps site audio/video playing when the app is minimised or the screen is off." },
  { key: "mediaNotification", icon: "bell", title: "Player notification", text: "Shows what is playing with Play/Pause and Stop buttons." },
  { key: "downloadNotification", icon: "download", title: "Download notification", text: "Shows % complete and speed while a file downloads." },
  { key: "themeSync", icon: "globe", title: "Sync website theme", text: "The app background follows the website's colour, updating live." },
];

type Props = {
  settings: GxSettings;
  onChange: (patch: Partial<GxSettings>) => void;
  notificationLabel: string;
  notificationGranted: boolean;
  onRequestNotifications: () => void;
};

export function ExtraSettings({ settings, onChange, notificationLabel, notificationGranted, onRequestNotifications }: Props) {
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
      await IntentLauncher.startActivityAsync("android.settings.APP_NOTIFICATION_SETTINGS", { extra: { "android.provider.extra.APP_PACKAGE": "bb.geocentrix.lk.app" } });
    } catch {
      void Linking.openSettings();
    }
  };

  return (
    <View>
      <Text style={styles.group}>VIDEO PLAYER & GESTURES</Text>
      {PLAYER_TOGGLES.map((t) => <ToggleRow key={t.key} def={t} value={settings[t.key]} onChange={(v) => onChange({ [t.key]: v })} />)}
      <Text style={styles.group}>BACKGROUND, NOTIFICATIONS & THEME</Text>
      {BACKGROUND_TOGGLES.map((t) => <ToggleRow key={t.key} def={t} value={settings[t.key]} onChange={(v) => onChange({ [t.key]: v })} />)}
      <Text style={styles.group}>PERMISSIONS & ACCESS</Text>
      <PermRow icon="globe" title="Internet & network state" status="Allowed" good text="Full internet, network-state and Wi-Fi-state access are declared in the app manifest (granted at install)." />
      <PermRow icon="bell" title="Notifications" status={notificationLabel} good={notificationGranted} text="Needed for the player and download notifications on Android 13+." />
      {!notificationGranted ? (
        <Pressable onPress={onRequestNotifications} style={styles.action}><Text style={styles.actionText}>Allow notifications</Text><AppIcon name="chevron" size={15} color={C.white} /></Pressable>
      ) : null}
      <Pressable onPress={openNotificationSettings} style={styles.linkRow}><Text style={styles.linkText}>Notification channels (Android settings)</Text><AppIcon name="external" size={14} color={C.blueSoft} /></Pressable>
      <PermRow icon="play" title="Background run & foreground media" status="Allowed" good text="Wake-lock and foreground-service (media playback) permissions are declared. For the longest background play, also exempt the app from battery optimisation." />
      <Pressable onPress={openBatterySettings} style={styles.linkRow}><Text style={styles.linkText}>Battery optimisation settings</Text><AppIcon name="external" size={14} color={C.blueSoft} /></Pressable>
      <PermRow icon="film" title="Pop-up / picture-in-picture" status="Enabled" good text="The activity supports picture-in-picture. Android may also let you switch it off per app." />
      <Pressable onPress={() => void Linking.openSettings()} style={styles.linkRow}><Text style={styles.linkText}>App info & all permissions</Text><AppIcon name="external" size={14} color={C.blueSoft} /></Pressable>
      <Pressable
        onPress={() => Alert.alert("Phone, contacts & storage", "The app does not ask for phone-state, contacts, SMS or broad storage access. Nothing in the app uses them, and unused sensitive permissions make installs look suspicious to Android. Downloads are saved in the app's own storage.")}
        style={styles.linkRow}
      >
        <Text style={styles.linkText}>Why no phone / contacts / storage permission?</Text><AppIcon name="info" size={14} color={C.blueSoft} />
      </Pressable>
    </View>
  );
}

function ToggleRow({ def, value, onChange }: { def: ToggleDef; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.card}>
      <View style={styles.iconBox}><AppIcon name={def.icon} size={19} color={C.cyan} /></View>
      <View style={styles.textWrap}><Text style={styles.title}>{def.title}</Text><Text style={styles.desc}>{def.text}</Text></View>
      <Switch value={value} onValueChange={onChange} trackColor={{ false: "#26334A", true: "#1E4B9A" }} thumbColor={value ? C.cyan : C.muted} />
    </View>
  );
}

function PermRow({ icon, title, status, text, good }: { icon: IconName; title: string; status: string; text: string; good: boolean }) {
  return (
    <View style={styles.card}>
      <View style={styles.iconBox}><AppIcon name={icon} size={19} color={good ? C.green : C.blueSoft} /></View>
      <View style={styles.textWrap}><Text style={styles.title}>{title} · {status}</Text><Text style={styles.desc}>{text}</Text></View>
      <View style={[styles.dot, { backgroundColor: good ? C.green : C.dim }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { color: C.dim, fontSize: 8, fontWeight: "900", letterSpacing: 1.6, marginTop: 25, marginBottom: 4 },
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 13, backgroundColor: C.panel, borderWidth: 1, borderColor: C.line, borderRadius: 14, marginTop: 8 },
  iconBox: { width: 38, height: 38, borderRadius: 12, backgroundColor: "#11213D", alignItems: "center", justifyContent: "center" },
  textWrap: { flex: 1 },
  title: { color: C.white, fontSize: 11, fontWeight: "800" },
  desc: { color: C.muted, fontSize: 9, lineHeight: 15, marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  action: { minHeight: 42, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 13, marginTop: 8, borderRadius: 12, backgroundColor: C.blue },
  actionText: { color: C.white, fontSize: 10, fontWeight: "800" },
  linkRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 11, paddingHorizontal: 4 },
  linkText: { color: C.blueSoft, fontSize: 10, fontWeight: "700" },
});
