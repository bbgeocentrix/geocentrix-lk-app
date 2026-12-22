import { createElement, forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from "react-native-webview";

import { buildInjection } from "@/components/geocentrix/media-injection";
import type { GxSettings } from "@/lib/gx-settings";

type NavigationState = { canGoBack: boolean; loading: boolean };

/** Messages sent from the injected page script to the app. */
export type SiteMessage =
  | { type: "fs"; on: boolean }
  | { type: "rotate" }
  | { type: "brightness"; value: number }
  | { type: "deviceVolume"; delta: number }
  | { type: "pip" }
  | { type: "media"; playing: boolean; title?: string; kind?: string; ended?: boolean; current?: number; duration?: number; rate?: number; muted?: boolean }
  | { type: "theme"; color: string }
  | { type: "account"; host: string; items: { k: string; v: string }[] }
  | { type: "exportData"; payload: unknown }
  | { type: "importData"; ok: boolean };

export type BrowserHandle = {
  goBack: () => void;
  reload: () => void;
  clearCache: () => void;
  clearHistory: () => void;
  applySettings: (settings: GxSettings) => void;
  exitFullscreen: () => void;
  mediaCommand: (cmd: "toggle" | "play" | "pause" | "stop" | "pipOn" | "pipOff") => void;
  setBackground: (isBackground: boolean) => void;
  setBrightnessValue: (value: number) => void;
  requestAccount: () => void;
  exportData: () => void;
  importData: (json: string) => void;
};

type Props = {
  uri: string;
  onShouldStartLoad: (request: { url: string }) => boolean;
  onFileDownload: (url: string) => void;
  onNavigationStateChange: (state: NavigationState) => void;
  onLoadStart: () => void;
  onLoadEnd: () => void;
  onError: () => void;
  onHttpError: (statusCode: number) => void;
  onProgress: (progress: number) => void;
  onSiteMessage: (message: SiteMessage) => void;
  settings: GxSettings;
};

export const SiteBrowser = forwardRef<BrowserHandle, Props>(function SiteBrowser(props, forwardedRef) {
  const webViewRef = useRef<WebView<object>>(null);
  const frameRef = useRef<any>(null);
  // Injection is built once per mount; later changes are pushed live with applySettings().
  const initialInjection = useMemo(() => buildInjection(props.settings), []); // eslint-disable-line react-hooks/exhaustive-deps

  const run = (js: string) => {
    if (Platform.OS !== "web") webViewRef.current?.injectJavaScript(`try{${js}}catch(e){};true;`);
  };

  useImperativeHandle(forwardedRef, () => ({
    goBack: () => {
      if (Platform.OS !== "web") webViewRef.current?.goBack();
    },
    reload: () => {
      if (Platform.OS === "web") frameRef.current?.contentWindow?.location.reload();
      else webViewRef.current?.reload();
    },
    clearCache: () => {
      if (Platform.OS !== "web") webViewRef.current?.clearCache(true);
    },
    clearHistory: () => {
      if (Platform.OS !== "web") webViewRef.current?.clearHistory?.();
    },
    applySettings: (s) => {
      run(`window.__gxSet&&window.__gxSet(${JSON.stringify({
        pip: s.autoPip, helpers: s.videoHelpers, tools: s.fullscreenTools, gb: s.gestureBrightness,
        gv: s.gestureVolume, gs: s.gestureSeek, bg: s.backgroundPlay, media: s.mediaNotification, theme: s.themeSync, resume: s.resumePlayback, hold: s.holdSpeed,
      })})`);
    },
    exitFullscreen: () => run("window.__gxExitFs&&window.__gxExitFs()"),
    mediaCommand: (cmd) => run(`window.__gxMedia&&window.__gxMedia(${JSON.stringify(cmd)})`),
    setBackground: (isBackground) => run(`window.__gxBg&&window.__gxBg(${isBackground ? "true" : "false"})`),
    setBrightnessValue: (value) => run(`window.__gxBr&&window.__gxBr(${Number(value) || 0.5})`),
    requestAccount: () => run("window.__gxAccount&&window.__gxAccount()"),
    exportData: () => run("window.__gxExportData&&window.__gxExportData()"),
    importData: (json) => run(`window.__gxImportData&&window.__gxImportData(${JSON.stringify(json)})`),
  }), []);

  const { uri, onLoadStart } = props;
  useEffect(() => {
    if (Platform.OS === "web") onLoadStart();
  }, [uri, onLoadStart]);

  if (Platform.OS === "web") {
    return (
      <View style={styles.fill}>
        {createElement("iframe", {
          ref: frameRef,
          src: props.uri,
          title: "GEOCENTRIX-LK website",
          onLoad: () => {
            props.onLoadEnd();
            props.onNavigationStateChange({ canGoBack: false, loading: false });
          },
          onError: props.onError,
          style: { width: "100%", height: "100%", border: 0, background: "#080808" },
          allow: "autoplay; fullscreen; picture-in-picture; encrypted-media",
          allowFullScreen: true,
          referrerPolicy: "strict-origin-when-cross-origin",
        } as any)}
      </View>
    );
  }

  const navigationChanged = (state: WebViewNavigation) => {
    props.onNavigationStateChange({ canGoBack: state.canGoBack, loading: state.loading });
  };

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const from = new URL(event.nativeEvent.url);
      const h = from.hostname.toLowerCase();
      if (from.protocol !== "https:" || !(h === "geocentrix-lk.up.railway.app" || h === "geocentrix.lk" || h.endsWith(".geocentrix.lk"))) return;
      const data = JSON.parse(event.nativeEvent.data) as SiteMessage;
      if (data && typeof data.type === "string") props.onSiteMessage(data);
    } catch {
      /* ignore messages that are not ours */
    }
  };

  return (
    <View style={styles.fill}>
      <WebView<object>
        ref={webViewRef}
        source={{ uri: props.uri }}
        // Fresh content on every load (no disk/http cache); cache is also cleared on app exit.
        cacheEnabled={false}
        cacheMode="LOAD_NO_CACHE"
        originWhitelist={["https://*", "about:blank"]}
        onShouldStartLoadWithRequest={props.onShouldStartLoad}
        onFileDownload={(event) => props.onFileDownload(event.nativeEvent.downloadUrl)}
        onNavigationStateChange={navigationChanged}
        onLoadStart={props.onLoadStart}
        onLoadEnd={props.onLoadEnd}
        onError={props.onError}
        onHttpError={(event: { nativeEvent: { statusCode: number } }) => props.onHttpError(event.nativeEvent.statusCode)}
        onLoadProgress={({ nativeEvent }: { nativeEvent: { progress: number } }) => props.onProgress(nativeEvent.progress)}
        onMessage={onMessage}
        allowsBackForwardNavigationGestures
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="never"
        allowFileAccess={false}
        allowFileAccessFromFileURLs={false}
        allowUniversalAccessFromFileURLs={false}
        allowsFullscreenVideo
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        javaScriptCanOpenWindowsAutomatically={false}
        setSupportMultipleWindows={false}
        thirdPartyCookiesEnabled={false}
        pullToRefreshEnabled
        overScrollMode="never"
        injectedJavaScriptBeforeContentLoaded={initialInjection}
        style={styles.webview}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: "#080808" },
  webview: { flex: 1, backgroundColor: "#080808" },
});
