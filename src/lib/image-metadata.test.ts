import { describe, expect, it } from "vitest";

import { isCleanableImage, stripImageMetadata } from "./image-metadata";

function segment(marker: number, payload: number[]): number[] {
  const length = payload.length + 2;
  return [0xff, marker, (length >> 8) & 0xff, length & 0xff, ...payload];
}

function ascii(text: string): number[] {
  return Array.from(text, (character) => character.charCodeAt(0));
}

function jpegWithMetadata(): Uint8Array {
  return Uint8Array.from([
    0xff, 0xd8,
    // APP0 JFIF, kept
    ...segment(0xe0, [...ascii("JFIF\0"), 1, 1, 0, 0, 1, 0, 1, 0, 0]),
    // APP1 EXIF with a GPS tag, dropped
    ...segment(0xe1, [...ascii("Exif\0\0"), ...ascii("GPS 51.5074 N 0.1278 W")]),
    // APP1 XMP, dropped
    ...segment(0xe1, [...ascii("http://ns.adobe.com/xap/1.0/\0"), ...ascii("<x:xmpmeta>creator</x:xmpmeta>")]),
    // APP2 ICC profile, dropped
    ...segment(0xe2, [...ascii("ICC_PROFILE\0"), 1, 1, ...ascii("profile-bytes")]),
    // COM, dropped
    ...segment(0xfe, ascii("taken at home")),
    // SOS then compressed data then EOI
    0xff, 0xda, 0x00, 0x02, 0x11, 0x22, 0x33,
    0xff, 0xd9,
  ]);
}

function pngWithMetadata(): Uint8Array {
  const chunk = (type: string, data: number[]) => {
    const length = data.length;
    return [
      (length >>> 24) & 0xff,
      (length >>> 16) & 0xff,
      (length >>> 8) & 0xff,
      length & 0xff,
      ...ascii(type),
      ...data,
      0, 0, 0, 0,
    ];
  };
  return Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ...chunk("IHDR", [0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]),
    ...chunk("eXIf", ascii("GPS metadata")),
    ...chunk("tEXt", ascii("Author\0Some Person")),
    ...chunk("IDAT", [1, 2, 3]),
    ...chunk("IEND", []),
  ]);
}

function webpWithMetadata(): Uint8Array {
  const chunk = (fourcc: string, data: number[]) => {
    const padded = data.length + (data.length % 2);
    const bytes = [
      ...ascii(fourcc),
      data.length & 0xff,
      (data.length >>> 8) & 0xff,
      (data.length >>> 16) & 0xff,
      (data.length >>> 24) & 0xff,
      ...data,
    ];
    while (bytes.length < 8 + padded) bytes.push(0);
    return bytes;
  };
  const body = [
    ...chunk("VP8X", [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    ...chunk("EXIF", ascii("GPS 40.7 N 74 W")),
    ...chunk("XMP ", ascii("<xmp>creator</xmp>")),
    ...chunk("VP8 ", [9, 9, 9]),
  ];
  const size = body.length + 4;
  return Uint8Array.from([
    ...ascii("RIFF"),
    size & 0xff,
    (size >>> 8) & 0xff,
    (size >>> 16) & 0xff,
    (size >>> 24) & 0xff,
    ...ascii("WEBP"),
    ...body,
  ]);
}

function text(bytes: Uint8Array): string {
  return String.fromCharCode(...Array.from(bytes.slice(0, 4000)));
}

describe("image metadata stripping", () => {
  it("removes EXIF, XMP, ICC and comments from a JPEG and keeps the image", () => {
    const input = jpegWithMetadata();
    const result = stripImageMetadata(input, "image/jpeg");
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const output = text(result.bytes);
    expect(output).not.toContain("GPS");
    expect(output).not.toContain("xmpmeta");
    expect(output).not.toContain("ICC_PROFILE");
    expect(output).not.toContain("taken at home");
    expect(output).toContain("JFIF");
    // The scan data and the end marker survive.
    expect(output).toContain("\u0011\u0022\u0033");
    expect(result.bytes[0]).toBe(0xff);
    expect(result.removed.length).toBeGreaterThan(0);
  });

  it("removes eXIf and text chunks from a PNG and keeps the image chunks", () => {
    const result = stripImageMetadata(pngWithMetadata(), "image/png");
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const output = text(result.bytes);
    expect(output).not.toContain("GPS metadata");
    expect(output).not.toContain("Some Person");
    expect(output).toContain("IHDR");
    expect(output).toContain("IDAT");
    expect(output).toContain("IEND");
  });

  it("removes EXIF and XMP chunks from a WEBP and keeps the image chunks", () => {
    const result = stripImageMetadata(webpWithMetadata(), "image/webp");
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const output = text(result.bytes);
    expect(output).not.toContain("GPS 40.7");
    expect(output).not.toContain("xmp>creator");
    expect(output).toContain("VP8X");
    expect(output).toContain("VP8 ");
  });

  it("rejects a malformed JPEG instead of storing it", () => {
    const broken = Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x40, 1, 2, 3]);
    const result = stripImageMetadata(broken, "image/jpeg");
    expect(result.ok).toBe(false);
  });

  it("rejects a PNG with a truncated chunk", () => {
    const result = stripImageMetadata(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 9]), "image/png");
    expect(result.ok).toBe(false);
  });

  it("rejects a WEBP with no RIFF header", () => {
    const result = stripImageMetadata(Uint8Array.from(ascii("not a webp file")), "image/webp");
    expect(result.ok).toBe(false);
  });

  it("knows which types it cleans", () => {
    expect(isCleanableImage("image/jpeg")).toBe(true);
    expect(isCleanableImage("image/png")).toBe(true);
    expect(isCleanableImage("image/webp")).toBe(true);
    expect(isCleanableImage("application/pdf")).toBe(false);
  });
});
