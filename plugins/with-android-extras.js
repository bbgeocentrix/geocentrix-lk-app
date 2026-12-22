// GEOCENTRIX-LK V6 Android manifest extras (config plugin, manifest-only edits).
//  - Android TV: leanback launcher category, touchscreen optional
//  - Tablets / Chromebooks / PC Android runtimes: resizable activity
//  - Picture-in-picture flag + the config changes needed for smooth rotation
const { withAndroidManifest, withMainActivity } = require("expo/config-plugins");

// Home button while audio is playing -> native picture-in-picture (Android 8+)
const PIP = `
  override fun onUserLeaveHint() {
    super.onUserLeaveHint()
    expo.modules.gxpip.GxPipModule.userLeaving(this)
  }

  override fun onPictureInPictureModeChanged(isInPictureInPictureMode: Boolean, newConfig: android.content.res.Configuration) {
    super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
    expo.modules.gxpip.GxPipModule.modeChanged(isInPictureInPictureMode, lifecycle.currentState == androidx.lifecycle.Lifecycle.State.CREATED)
  }
`;
const withPip = (config) => withMainActivity(config, (cfg) => {
  const src = cfg.modResults.contents;
  if (!src.includes("onUserLeaveHint")) {
    const end = src.lastIndexOf("}");
    cfg.modResults.contents = src.slice(0, end) + PIP + src.slice(end);
  }
  return cfg;
});

const NEEDED_CONFIG_CHANGES = [
  "keyboard", "keyboardHidden", "orientation", "screenSize", "smallestScreenSize",
  "screenLayout", "uiMode", "layoutDirection", "density", "navigation",
];

module.exports = function withGxAndroidExtras(config) {
  return withAndroidManifest(withPip(config), (cfg) => {
    const manifest = cfg.modResults.manifest;

    manifest["uses-feature"] = manifest["uses-feature"] || [];
    const addFeature = (name, required) => {
      if (!manifest["uses-feature"].some((f) => f.$ && f.$["android:name"] === name)) {
        manifest["uses-feature"].push({ $: { "android:name": name, "android:required": required ? "true" : "false" } });
      }
    };
    addFeature("android.hardware.touchscreen", false);
    addFeature("android.software.leanback", false);
    addFeature("android.hardware.faketouch", false);
    addFeature("android.hardware.wifi", false);

    const app = manifest.application && manifest.application[0];
    if (!app) return cfg;
    const main = (app.activity || []).find((a) => a.$ && a.$["android:name"] === ".MainActivity");
    if (main) {
      main.$["android:supportsPictureInPicture"] = "true";
      main.$["android:resizeableActivity"] = "true";
      const current = (main.$["android:configChanges"] || "").split("|").filter(Boolean);
      for (const item of NEEDED_CONFIG_CHANGES) if (!current.includes(item)) current.push(item);
      main.$["android:configChanges"] = current.join("|");

      const filters = main["intent-filter"] || [];
      const launcher = filters.find((f) => (f.action || []).some((a) => a.$["android:name"] === "android.intent.action.MAIN"));
      if (launcher) {
        launcher.category = launcher.category || [];
        if (!launcher.category.some((c) => c.$["android:name"] === "android.intent.category.LEANBACK_LAUNCHER")) {
          launcher.category.push({ $: { "android:name": "android.intent.category.LEANBACK_LAUNCHER" } });
        }
      }
    }
    return cfg;
  });
};
