import { describe, expect, it } from "vitest";

import { formatBytes, imageTypeLabel, isImageFile } from "./index";

describe("formatBytes", () => {
  it("formats common sizes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("handles invalid values", () => {
    expect(formatBytes(-1)).toBe("0 B");
    expect(formatBytes(Number.NaN)).toBe("0 B");
  });
});

describe("isImageFile", () => {
  it("accepts image MIME types and extensions", () => {
    expect(isImageFile({ type: "image/png", name: "a.bin" })).toBe(true);
    expect(isImageFile({ type: "", name: "photo.WEBP" })).toBe(true);
    expect(isImageFile({ type: "application/octet-stream", name: "pic.svg" })).toBe(true);
  });

  it("rejects non-image files", () => {
    expect(isImageFile({ type: "text/plain", name: "note.txt" })).toBe(false);
    expect(isImageFile({ type: "", name: "archive.zip" })).toBe(false);
  });
});

describe("imageTypeLabel", () => {
  it("prefers MIME subtype and falls back to extension", () => {
    expect(imageTypeLabel({ type: "image/jpeg", name: "a.jpg" })).toBe("JPEG");
    expect(imageTypeLabel({ type: "", name: "a.svg" })).toBe("SVG");
    expect(imageTypeLabel({ type: "", name: "noext" })).toBe("IMAGE");
  });
});
