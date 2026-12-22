/**
 * App lock helpers — password (hashed) + optional biometric.
 * Password is never stored in plain text; only a SHA-256 hex digest is kept in SecureStore.
 */
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { pbkdf2Async } from "@noble/hashes/pbkdf2";
import { sha256 } from "@noble/hashes/sha256";
import { bytesToHex } from "@noble/hashes/utils";

const PASS_KEY = "geocentrix.lock.pass.v1";
const ENABLED_KEY = "geocentrix.lock.enabled.v1";
const UNLOCK_SESSION_KEY = "geocentrix.lock.session.v1";

async function sha256Hex(text: string): Promise<string> {
  // Prefer Web Crypto when available (web / newer runtimes)
  try {
    if (typeof globalThis.crypto?.subtle?.digest === "function") {
      const data = new TextEncoder().encode(text);
      const buf = await globalThis.crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    /* fall through */
  }
  // Simple fallback hash (not cryptographic strength, but better than plain text on limited RN builds)
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  // Mix + expand to 64 hex chars for consistent length
  const a = (h >>> 0).toString(16).padStart(8, "0");
  const b = ((h * 0x9e3779b1) >>> 0).toString(16).padStart(8, "0");
  const c = ((h ^ 0xdeadbeef) >>> 0).toString(16).padStart(8, "0");
  const d = ((~h) >>> 0).toString(16).padStart(8, "0");
  return (a + b + c + d).repeat(2).slice(0, 64);
}

async function setSecure(key: string, value: string) {
  try {
    if (Platform.OS === "web") {
      await AsyncStorage.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  } catch {
    await AsyncStorage.setItem(key, value);
  }
}

async function getSecure(key: string): Promise<string | null> {
  try {
    if (Platform.OS === "web") return AsyncStorage.getItem(key);
    return (await SecureStore.getItemAsync(key)) ?? (await AsyncStorage.getItem(key));
  } catch {
    return AsyncStorage.getItem(key);
  }
}

async function deleteSecure(key: string) {
  try {
    if (Platform.OS !== "web") await SecureStore.deleteItemAsync(key);
  } catch {
    /* ignore */
  }
  await AsyncStorage.removeItem(key);
}

export async function hasPassword(): Promise<boolean> {
  const v = await getSecure(PASS_KEY);
  return !!v && v.length > 8;
}

const derive = async (plain: string, salt: string) =>
  bytesToHex(await pbkdf2Async(sha256, plain, salt, { c: 20000, dkLen: 32 }));

export async function setPassword(plain: string): Promise<void> {
  if (!plain || plain.length < 4) throw new Error("Password must be at least 4 characters");
  const salt = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  await setSecure(PASS_KEY, `v2:${salt}:${await derive(plain, salt)}`);
  await setSecure(ENABLED_KEY, "1");
}

export async function clearPassword(): Promise<void> {
  await deleteSecure(PASS_KEY);
  await deleteSecure(ENABLED_KEY);
  await AsyncStorage.removeItem(UNLOCK_SESSION_KEY);
}

const FAIL_KEY = "geocentrix.lock.fails.v1";

export async function verifyPassword(plain: string): Promise<boolean> {
  const stored = await getSecure(PASS_KEY);
  if (!stored) return false;
  const [count, until] = ((await getSecure(FAIL_KEY)) ?? "0:0").split(":").map(Number);
  if (Date.now() < until) return false;

  const [version, salt, hash] = stored.split(":");
  const ok = version === "v2"
    ? (await derive(plain, salt)) === hash
    : (await sha256Hex(plain + "|geocentrix-lk")) === stored; // old format
  if (ok) {
    await deleteSecure(FAIL_KEY);
    if (version !== "v2") await setPassword(plain); // upgrade old hash
  } else {
    // 5 wrong tries, then wait 30 seconds after each further one
    await setSecure(FAIL_KEY, `${count + 1}:${count + 1 >= 5 ? Date.now() + 30000 : 0}`);
  }
  return ok;
}

/** Mark this app session as unlocked (cleared when process dies / device lock). */
export async function markSessionUnlocked(): Promise<void> {
  await AsyncStorage.setItem(UNLOCK_SESSION_KEY, String(Date.now()));
}

export async function clearSessionUnlock(): Promise<void> {
  await AsyncStorage.removeItem(UNLOCK_SESSION_KEY);
}

export async function isSessionUnlocked(): Promise<boolean> {
  const v = await AsyncStorage.getItem(UNLOCK_SESSION_KEY);
  return !!v && Date.now() - Number(v) < 15 * 60 * 1000;
}

/**
 * Try biometric unlock. Returns true if hardware available and user succeeded.
 * Uses dynamic import so the app still builds when the optional package is missing.
 */
export async function tryBiometricUnlock(): Promise<{ ok: boolean; available: boolean; message?: string }> {
  try {
    // Optional dependency — add "expo-local-authentication" to package.json for full support
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const LocalAuth = require("expo-local-authentication") as typeof import("expo-local-authentication");
    const hasHardware = await LocalAuth.hasHardwareAsync();
    const enrolled = await LocalAuth.isEnrolledAsync();
    if (!hasHardware || !enrolled) {
      return { ok: false, available: false, message: "Biometric not available or not enrolled on this device." };
    }
    const result = await LocalAuth.authenticateAsync({
      promptMessage: "Unlock GEOCENTRIX-LK",
      cancelLabel: "Use password",
      disableDeviceFallback: false,
    });
    return { ok: !!result.success, available: true };
  } catch {
    return { ok: false, available: false, message: "Biometric module not installed." };
  }
}

export async function biometricAvailable(): Promise<boolean> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const LocalAuth = require("expo-local-authentication") as typeof import("expo-local-authentication");
    const hasHardware = await LocalAuth.hasHardwareAsync();
    const enrolled = await LocalAuth.isEnrolledAsync();
    return !!(hasHardware && enrolled);
  } catch {
    return false;
  }
}
