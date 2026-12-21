// V6: wider allow-list for the site store (apps/games) and media, still HTTPS-only.
// Scripts and Windows/Unix executables stay blocked. This is not malware scanning.
const SAFE = [
  "mp4", "mkv", "webm", "avi", "mov", "m4v", "3gp", "ts",
  "mp3", "m4a", "aac", "ogg", "opus", "wav", "flac",
  "pdf", "txt", "epub", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "csv", "srt", "vtt",
  "jpg", "jpeg", "png", "webp", "gif",
  "zip", "7z", "rar", "tar", "gz",
];
const INSTALLERS = ["apk", "apks", "xapk"]; // allowed, but flagged for an extra warning
const ALLOWED_EXTENSIONS = new Set([...SAFE, ...INSTALLERS]);

export type DownloadPolicyResult =
  | { allowed: true; url: string; hostname: string; filename: string; extension: string; installer: boolean }
  | { allowed: false; reason: "invalid-url" | "https-required" | "unsupported-type" };

/** Defense-in-depth allowlist; extension checks are not malware scanning. */
export function inspectDownloadUrl(value: string): DownloadPolicyResult {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return { allowed: false, reason: "invalid-url" };
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
    return { allowed: false, reason: "https-required" };
  }

  let candidate: string;
  try {
    candidate = decodeURIComponent(parsed.pathname.split("/").pop() || "download");
  } catch {
    return { allowed: false, reason: "unsupported-type" };
  }
  const filename = candidate.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-96) || "download";
  const extension = filename.match(/\.([a-zA-Z0-9]+)$/)?.[1]?.toLowerCase();
  if (!extension || !ALLOWED_EXTENSIONS.has(extension)) {
    return { allowed: false, reason: "unsupported-type" };
  }
  return { allowed: true, url: parsed.href, hostname: parsed.hostname, filename, extension, installer: INSTALLERS.includes(extension) };
}
