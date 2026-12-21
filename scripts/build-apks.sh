#!/usr/bin/env bash
# GEOCENTRIX-LK — build every APK locally (Linux/macOS/WSL).
# Needs: Node 20+, pnpm, JDK 17, Android SDK (ANDROID_HOME set).
# Output: ./apk-out/GEOCENTRIX-LK-<abi>.apk
set -euo pipefail
cd "$(dirname "$0")/.."
pnpm install
npx expo install --fix || true
npx expo prebuild --platform android --clean --no-install
mkdir -p apk-out
build() { # $1 = label, $2 = comma-separated ABIs
  echo "==> $1 ($2)"
  (cd android && chmod +x gradlew && ./gradlew assembleRelease --no-daemon -PreactNativeArchitectures="$2")
  cp android/app/build/outputs/apk/release/app-release.apk "apk-out/GEOCENTRIX-LK-$1.apk"
}
build armeabi-v7a armeabi-v7a
build arm64-v8a  arm64-v8a
build x86        x86
build x86_64     x86_64
build universal  armeabi-v7a,arm64-v8a,x86,x86_64
ls -lh apk-out
