import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { WebView, type WebViewNavigation } from "react-native-webview";

type NavigationState = { canGoBack: boolean; loading: boolean };
export type BrowserHandle = {
  goBack: () => void;
  reload: () => void;
  clearCache: () => void;
  clearHistory: () => void;
  setAutoPip: (enabled: boolean) => void;
  setVideoHelpers: (enabled: boolean) => void;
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
  autoPipEnabled: boolean;
  videoHelpersEnabled?: boolean;
};

/** Injected helpers for trusted site video elements only. Does not replace third-party players. */
function buildMediaInjection(autoPip: boolean, videoHelpers: boolean) {
  return `(function(){
  'use strict';
  window.__geocentrixAutoPip=${autoPip ? "true" : "false"};
  window.__geocentrixVideoHelpers=${videoHelpers ? "true" : "false"};

  function prepareMedia(){
    document.querySelectorAll('video').forEach(function(video){
      video.setAttribute('playsinline','');
      video.setAttribute('webkit-playsinline','');
      video.style.maxWidth='100%';
      video.style.maxHeight='100%';
      if(window.__geocentrixVideoHelpers && !video.__geocentrixBound){
        video.__geocentrixBound=true;
        // Double-tap left/right seek (~10s) when helpers are on
        var lastTap=0, lastX=0;
        video.addEventListener('touchend', function(ev){
          if(!window.__geocentrixVideoHelpers) return;
          var now=Date.now();
          var t=ev.changedTouches&&ev.changedTouches[0];
          if(!t) return;
          if(now-lastTap<320 && Math.abs(t.clientX-lastX)<40){
            var rect=video.getBoundingClientRect();
            var mid=rect.left+rect.width/2;
            try{
              if(t.clientX<mid) video.currentTime=Math.max(0,(video.currentTime||0)-10);
              else video.currentTime=Math.min(video.duration||1e9,(video.currentTime||0)+10);
            }catch(e){}
            lastTap=0;
          } else {
            lastTap=now; lastX=t.clientX;
          }
        }, {passive:true});
      }
    });
  }
  prepareMedia();
  try { new MutationObserver(prepareMedia).observe(document.documentElement,{childList:true,subtree:true}); } catch(e) {}

  document.addEventListener('visibilitychange',function(){
    if(document.visibilityState!=='hidden'||!window.__geocentrixAutoPip)return;
    var active=document.querySelector('video:not([paused])');
    if(!active){
      var videos=document.querySelectorAll('video');
      for(var i=0;i<videos.length;i++){ if(!videos[i].paused){ active=videos[i]; break; } }
    }
    if(active&&document.pictureInPictureEnabled&&typeof active.requestPictureInPicture==='function'){
      try{ var result=active.requestPictureInPicture(); if(result&&result.catch) result.catch(function(){}); }catch(e){}
    }
  });
  true;
})();`;
}

export const SiteBrowser = forwardRef<BrowserHandle, Props>(function SiteBrowser(props, forwardedRef) {
  const webViewRef = useRef<WebView<object>>(null);
  const frameRef = useRef<any>(null);
  const videoHelpers = props.videoHelpersEnabled !== false;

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
    setAutoPip: (enabled) => {
      if (Platform.OS !== "web") {
        webViewRef.current?.injectJavaScript(`window.__geocentrixAutoPip=${enabled ? "true" : "false"};true;`);
      }
    },
    setVideoHelpers: (enabled) => {
      if (Platform.OS !== "web") {
        webViewRef.current?.injectJavaScript(`window.__geocentrixVideoHelpers=${enabled ? "true" : "false"};true;`);
      }
    },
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

  return (
    <View style={styles.fill}>
      <WebView<object>
        ref={webViewRef}
        source={{ uri: props.uri }}
        // Ultra-fast loading path: skip disk/http cache for fresh site content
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
        allowsBackForwardNavigationGestures
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="never"
        allowFileAccess={false}
        allowFileAccessFromFileURLs={false}
        allowUniversalAccessFromFileURLs={false}
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction={false}
        javaScriptCanOpenWindowsAutomatically={false}
        setSupportMultipleWindows={false}
        thirdPartyCookiesEnabled={false}
        pullToRefreshEnabled
        injectedJavaScriptBeforeContentLoaded={buildMediaInjection(props.autoPipEnabled, videoHelpers)}
        style={styles.webview}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: "#080808" },
  webview: { flex: 1, backgroundColor: "#080808" },
});
