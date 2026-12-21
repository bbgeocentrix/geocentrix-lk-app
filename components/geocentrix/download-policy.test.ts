import assert from "node:assert/strict";
import test from "node:test";
import { inspectDownloadUrl } from "./download-policy";

test("accepts secure allowlisted downloads and excludes query strings from filenames", () => {
  const result = inspectDownloadUrl("https://cdn.example.test/media/clip.mp4?token=abc");
  assert.equal(result.allowed, true);
  if (result.allowed) {
    assert.equal(result.filename, "clip.mp4");
    assert.equal(result.hostname, "cdn.example.test");
    assert.equal(result.extension, "mp4");
  }
});

test("sanitizes encoded path separators in filenames", () => {
  const result = inspectDownloadUrl("https://cdn.example.test/files/sub%2Ffolder%20name.pdf");
  assert.equal(result.allowed, true);
  if (result.allowed) assert.equal(result.filename, "sub_folder_name.pdf");
});

test("rejects HTTP, credentials, and non-HTTPS schemes", () => {
  assert.deepEqual(inspectDownloadUrl("http://cdn.example.test/movie.mp4"), { allowed: false, reason: "https-required" });
  assert.deepEqual(inspectDownloadUrl("https://user:pass@cdn.example.test/movie.mp4"), { allowed: false, reason: "https-required" });
  assert.deepEqual(inspectDownloadUrl("file:///tmp/movie.mp4"), { allowed: false, reason: "https-required" });
});

test("rejects executables, double extensions, extensionless routes, and malformed URLs", () => {
  assert.deepEqual(inspectDownloadUrl("https://cdn.example.test/file.mp4.exe"), { allowed: false, reason: "unsupported-type" });
  assert.deepEqual(inspectDownloadUrl("https://cdn.example.test/setup.exe"), { allowed: false, reason: "unsupported-type" });
  assert.deepEqual(inspectDownloadUrl("https://cdn.example.test/run.sh"), { allowed: false, reason: "unsupported-type" });
  assert.deepEqual(inspectDownloadUrl("https://cdn.example.test/download?id=abc"), { allowed: false, reason: "unsupported-type" });
  assert.deepEqual(inspectDownloadUrl("not a URL"), { allowed: false, reason: "invalid-url" });
});

test("allows APK installers but flags them for an extra warning", () => {
  const result = inspectDownloadUrl("https://cdn.example.test/store/game.apk");
  assert.equal(result.allowed, true);
  if (result.allowed) assert.equal(result.installer, true);
});

test("allows extra media and archive types", () => {
  for (const name of ["a.mkv", "b.flac", "c.7z", "d.docx"]) {
    assert.equal(inspectDownloadUrl(`https://cdn.example.test/${name}`).allowed, true);
  }
});
