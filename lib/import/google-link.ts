/**
 * Import from a Google Sheets / Drive link. The server never requests what the
 * user pasted: it extracts the file id and builds the download address itself,
 * and only for docs.google.com and drive.google.com. The file must be shared as
 * "Anyone with the link can view" (the server has no Google sign-in).
 */

export type GoogleRef = { type: "sheet" | "drive"; id: string };

const ID = /^[A-Za-z0-9_-]{20,}$/;
export const MAX_LINK_BYTES = 4 * 1024 * 1024;

export function parseGoogleLink(raw: string): GoogleRef | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
  if (u.hostname === "docs.google.com") {
    const m = u.pathname.match(/^\/spreadsheets\/d\/([^/]+)/);
    return m && ID.test(m[1]) ? { type: "sheet", id: m[1] } : null;
  }
  if (u.hostname === "drive.google.com") {
    const m = u.pathname.match(/^\/file\/d\/([^/]+)/);
    const id = m?.[1] ?? (u.pathname === "/open" || u.pathname === "/uc" ? u.searchParams.get("id") : null);
    return id && ID.test(id) ? { type: "drive", id } : null;
  }
  return null;
}

export function exportUrl(ref: GoogleRef): string {
  return ref.type === "sheet"
    ? `https://docs.google.com/spreadsheets/d/${ref.id}/export?format=xlsx`
    : `https://drive.google.com/uc?export=download&id=${ref.id}`;
}

const NOT_SHARED =
  "The app couldn't open that file. In Google, open Share and set General access to “Anyone with the link” (Viewer), then paste the link again.";

export type FetchedFile = { ok: true; buf: Buffer; filename: string } | { ok: false; message: string };

export async function fetchGoogleFile(link: string, fetchImpl: typeof fetch = fetch): Promise<FetchedFile> {
  const ref = parseGoogleLink(link);
  if (!ref) return { ok: false, message: "That isn't a Google Sheets or Google Drive link. Copy it from the Share button." };
  let res: Response;
  try {
    res = await fetchImpl(exportUrl(ref), { redirect: "follow", signal: AbortSignal.timeout(20_000) });
  } catch {
    return { ok: false, message: "Couldn't reach Google. Check the connection and try again." };
  }
  if (res.status === 404) return { ok: false, message: "Google couldn't find that file. Check the link." };
  if (!res.ok) return { ok: false, message: NOT_SHARED };
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > MAX_LINK_BYTES) return { ok: false, message: "That file is over 4 MB." };
  const head = bytes.subarray(0, 64).toString("utf8").trimStart().toLowerCase();
  if (head.startsWith("<!doctype") || head.startsWith("<html") || (res.headers.get("content-type") ?? "").includes("text/html")) return { ok: false, message: NOT_SHARED };
  const isXlsx = bytes[0] === 0x50 && bytes[1] === 0x4b; // "PK" — a zip container
  return { ok: true, buf: bytes, filename: isXlsx ? "google-file.xlsx" : "google-file.csv" };
}
