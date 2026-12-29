/** Pure helpers for fetch.mjs (tested): which Wikimedia files may be shipped, and how to credit them. */
export const FREE = /^(cc0|public domain|pd|cc[ -]by([ -]sa)?([ -]\d\.\d)?)/i;

const plain = (s) => (s ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

/** From an imageinfo answer (iiprop=url|extmetadata): the picture and its credit, or null if not free. */
export function pick(info) {
  const meta = info?.extmetadata ?? {};
  const license = plain(meta.LicenseShortName?.value);
  if (!info?.thumburl || !FREE.test(license) || /\b(nc|nd)\b/i.test(license)) return null;
  return { src: info.thumburl, author: plain(meta.Artist?.value) || "unknown", license, url: info.descriptionurl };
}
