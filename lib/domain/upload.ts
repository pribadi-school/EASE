export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const EVIDENCE = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export function validateUpload(f: { mime: string; size: number }, kind: "signature" | "evidence" | "logo"): { ok: true } | { ok: false; message: string } {
  if (f.size > MAX_UPLOAD_BYTES) return { ok: false, message: "That file is over 4 MB. Choose a smaller one." };
  if (f.size === 0) return { ok: false, message: "That file is empty." };
  if (kind === "signature") return f.mime === "image/png" ? { ok: true } : { ok: false, message: "The signature must be a PNG image." };
  if (kind === "logo") return ["image/png", "image/jpeg"].includes(f.mime) ? { ok: true } : { ok: false, message: "Upload the logo as a PNG or JPG." };
  return EVIDENCE.includes(f.mime) ? { ok: true } : { ok: false, message: "Upload a photo (JPG, PNG, WebP) or a PDF." };
}
