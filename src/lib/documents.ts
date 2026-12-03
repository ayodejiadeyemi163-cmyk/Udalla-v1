/**
 * Document download rules. A file is downloadable only when the scanner has
 * marked it clean. Pending, errored and infected files are refused.
 */

export function isDownloadable(
  document: { scanStatus?: string } | null | undefined,
): boolean {
  return document?.scanStatus === "clean";
}

export function isQuarantined(
  document: { scanStatus?: string } | null | undefined,
): boolean {
  return document?.scanStatus === "infected";
}
