const ALLOWED_EXTENSIONS = new Set(["mp4", "mp3", "m4a", "pdf", "jpg", "jpeg", "png", "webp", "zip"]);

export type DownloadPolicyResult =
  | { allowed: true; url: string; hostname: string; filename: string; extension: string }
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
  return { allowed: true, url: parsed.href, hostname: parsed.hostname, filename, extension };
}
