/**
 * Removes personal metadata from uploaded images before storage.
 *
 * JPEG: every APPn segment except APP0 (JFIF) and APP14 (Adobe colour) is
 * dropped, along with COM comments. That removes EXIF (including GPS), XMP,
 * IPTC, Photoshop data and the ICC profile.
 * PNG: eXIf, tEXt, zTXt and iTXt chunks are dropped.
 * WEBP: EXIF and XMP chunks are dropped.
 *
 * A file that cannot be parsed cleanly is rejected. The original is never
 * stored as a fallback.
 *
 * Side effects to expect:
 * - EXIF orientation is removed, so a phone photo is no longer auto rotated.
 * - The ICC colour profile is removed, so colours may shift very slightly.
 * - PDF files are accepted and are NOT stripped here. Their Info dictionary
 *   and XMP packet are left in place.
 */

export type StripResult =
  | { ok: true; bytes: Uint8Array; removed: string[] }
  | { ok: false; reason: string };

function fail(reason: string): StripResult {
  return { ok: false, reason };
}

function concat(pieces: Uint8Array[]): Uint8Array {
  const length = pieces.reduce((total, piece) => total + piece.length, 0);
  const out = new Uint8Array(length);
  let offset = 0;
  for (const piece of pieces) {
    out.set(piece, offset);
    offset += piece.length;
  }
  return out;
}

const JPEG_NAMES: Record<number, string> = {
  0xe1: "EXIF or XMP (APP1)",
  0xe2: "ICC profile (APP2)",
  0xe3: "APP3",
  0xe4: "APP4",
  0xe5: "APP5",
  0xe6: "APP6",
  0xe7: "APP7",
  0xe8: "APP8",
  0xe9: "APP9",
  0xea: "APP10",
  0xeb: "APP11",
  0xec: "APP12",
  0xed: "IPTC (APP13)",
  0xee: "APP14 metadata",
  0xef: "APP15",
  0xfe: "comment",
};

function stripJpeg(bytes: Uint8Array): StripResult {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return fail("The JPEG header is not valid.");
  }

  const pieces: Uint8Array[] = [bytes.slice(0, 2)];
  const removed: string[] = [];
  let index = 2;

  while (index < bytes.length) {
    if (bytes[index] !== 0xff) return fail("The JPEG structure is not valid.");
    const markerStart = index;
    while (index < bytes.length && bytes[index] === 0xff) index += 1;
    if (index >= bytes.length) return fail("The JPEG ends inside a marker.");
    const marker = bytes[index]!;
    index += 1;

    if (marker === 0xd9) {
      pieces.push(bytes.slice(markerStart, index));
      break;
    }
    if (marker === 0xda) {
      // Start of scan. The compressed data runs to the end of the file.
      pieces.push(bytes.slice(markerStart));
      index = bytes.length;
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      pieces.push(bytes.slice(markerStart, index));
      continue;
    }

    if (index + 2 > bytes.length) return fail("The JPEG segment length is missing.");
    const length = (bytes[index]! << 8) | bytes[index + 1]!;
    if (length < 2 || index + length > bytes.length) {
      return fail("The JPEG segment length is not valid.");
    }

    const drop = (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;
    if (drop) {
      removed.push(JPEG_NAMES[marker] ?? "APP segment");
    } else {
      pieces.push(bytes.slice(markerStart, index + length));
    }
    index += length;
  }

  if (index !== bytes.length) return fail("The JPEG has trailing data after the scan.");
  return { ok: true, bytes: concat(pieces), removed };
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PNG_DROP = new Set(["eXIf", "tEXt", "zTXt", "iTXt"]);

function stripPng(bytes: Uint8Array): StripResult {
  if (bytes.length < 8) return fail("The PNG is too short.");
  for (let index = 0; index < PNG_SIGNATURE.length; index += 1) {
    if (bytes[index] !== PNG_SIGNATURE[index]) return fail("The PNG signature is not valid.");
  }

  const pieces: Uint8Array[] = [bytes.slice(0, 8)];
  const removed: string[] = [];
  let index = 8;
  let sawHeader = false;
  let sawEnd = false;

  while (index < bytes.length) {
    if (index + 8 > bytes.length) return fail("The PNG chunk header is truncated.");
    const length =
      (bytes[index]! << 24) |
      (bytes[index + 1]! << 16) |
      (bytes[index + 2]! << 8) |
      bytes[index + 3]!;
    if (length < 0) return fail("The PNG chunk length is not valid.");
    const type = String.fromCharCode(
      bytes[index + 4]!,
      bytes[index + 5]!,
      bytes[index + 6]!,
      bytes[index + 7]!,
    );
    const end = index + 12 + length;
    if (end > bytes.length) return fail("The PNG chunk length exceeds the file.");

    if (type === "IHDR") sawHeader = true;
    if (type === "IEND") sawEnd = true;
    if (PNG_DROP.has(type)) {
      removed.push(type);
    } else {
      pieces.push(bytes.slice(index, end));
    }
    index = end;
  }

  if (!sawHeader || !sawEnd) return fail("The PNG is missing its header or end chunk.");
  if (index !== bytes.length) return fail("The PNG has trailing data.");
  return { ok: true, bytes: concat(pieces), removed };
}

function stripWebp(bytes: Uint8Array): StripResult {
  if (bytes.length < 12) return fail("The WEBP is too short.");
  const tag = String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!);
  const kind = String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!);
  if (tag !== "RIFF" || kind !== "WEBP") return fail("The WEBP header is not valid.");

  const pieces: Uint8Array[] = [];
  const removed: string[] = [];
  let index = 12;

  while (index < bytes.length) {
    if (index + 8 > bytes.length) return fail("The WEBP chunk header is truncated.");
    const fourcc = String.fromCharCode(
      bytes[index]!,
      bytes[index + 1]!,
      bytes[index + 2]!,
      bytes[index + 3]!,
    );
    const size =
      (bytes[index + 4]! | (bytes[index + 5]! << 8) | (bytes[index + 6]! << 16) | (bytes[index + 7]! << 24)) >>> 0;
    const padded = size + (size % 2);
    const end = index + 8 + padded;
    if (end > bytes.length) return fail("The WEBP chunk length exceeds the file.");

    if (fourcc === "EXIF" || fourcc === "XMP ") {
      removed.push(fourcc === "EXIF" ? "EXIF" : "XMP");
    } else {
      pieces.push(bytes.slice(index, end));
    }
    index = end;
  }

  if (index !== bytes.length) return fail("The WEBP has trailing data.");

  const body = concat(pieces);
  const header = new Uint8Array(12);
  header.set(bytes.slice(0, 4));
  const riffSize = body.length + 4;
  header[4] = riffSize & 0xff;
  header[5] = (riffSize >>> 8) & 0xff;
  header[6] = (riffSize >>> 16) & 0xff;
  header[7] = (riffSize >>> 24) & 0xff;
  header.set(bytes.slice(8, 12), 8);

  return { ok: true, bytes: concat([header, body]), removed };
}

export function stripImageMetadata(bytes: Uint8Array, mime: string): StripResult {
  if (mime === "image/jpeg") return stripJpeg(bytes);
  if (mime === "image/png") return stripPng(bytes);
  if (mime === "image/webp") return stripWebp(bytes);
  return fail("That file type is not an image we can clean.");
}

/** True when the MIME type is an image this module cleans. */
export function isCleanableImage(mime: string): boolean {
  return mime === "image/jpeg" || mime === "image/png" || mime === "image/webp";
}
