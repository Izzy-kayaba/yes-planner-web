// Restrict source formats and verify file signatures without opening or executing uploads.
export const SMART_IMPORT_ACCEPT = ".jpg,.jpeg,.png,.webp,.pdf,.xlsx,.xls,.csv,.docx,.txt";
export const SMART_IMPORT_MAX_FILE = 3_000_000;
export const SMART_IMPORT_FORMATS = "JPG, PNG, WebP, PDF, Excel, CSV, Word, TXT";
export const smartImportExtensions = SMART_IMPORT_ACCEPT.split(",");
export function smartFileExtension(name: string) { return name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? ""; }
export function isSmartFileName(name: string) { return smartImportExtensions.includes(smartFileExtension(name)); }

export function detectSmartFile(name: string, bytes: Uint8Array): { mime: string; image: boolean; filename: string } | null {
  const extension = smartFileExtension(name);
  const prefix = (...values: number[]) => values.every((value, index) => bytes[index] === value);
  const ascii = (offset: number, length: number) => String.fromCharCode(...bytes.slice(offset, offset + length));
  let mime = "", image = false;
  if ((extension === ".jpg" || extension === ".jpeg") && prefix(255,216,255)) { mime = "image/jpeg"; image = true; }
  if (extension === ".png" && prefix(137,80,78,71,13,10,26,10)) { mime = "image/png"; image = true; }
  if (extension === ".webp" && ascii(0,4) === "RIFF" && ascii(8,4) === "WEBP") { mime = "image/webp"; image = true; }
  if (extension === ".pdf" && ascii(0,5) === "%PDF-") mime = "application/pdf";
  if (extension === ".xlsx" && prefix(80,75,3,4)) mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  if (extension === ".xls" && prefix(208,207,17,224,161,177,26,225)) mime = "application/vnd.ms-excel";
  if (extension === ".docx" && prefix(80,75,3,4)) mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (extension === ".csv" || extension === ".txt") {
    let text: string;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return null; }
    if (text.trim() && !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text)) mime = extension === ".csv" ? "text/csv" : "text/plain";
  }
  // Use a neutral filename so personal file names are not sent to the AI provider.
  return mime ? { mime, image, filename: `import${extension}` } : null;
}
