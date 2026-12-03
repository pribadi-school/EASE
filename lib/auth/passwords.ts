import bcrypt from "bcryptjs";

/**
 * Next.js expands "$NAME" inside .env files, and bcrypt hashes contain "$".
 * Hashes are therefore stored base64-encoded; raw "$2…" hashes also work
 * (e.g. when pasted into the Vercel dashboard).
 */
export function encodeHash(bcryptHash: string): string {
  return Buffer.from(bcryptHash, "utf8").toString("base64");
}

export function decodeHash(stored: string): string {
  const s = stored.trim();
  if (s.startsWith("$2")) return s;
  return Buffer.from(s, "base64").toString("utf8");
}

export async function verifyPassword(plain: string, stored: string | undefined): Promise<boolean> {
  if (!stored || !plain) return false;
  const hash = decodeHash(stored);
  if (!hash.startsWith("$2")) return false;
  return bcrypt.compare(plain, hash);
}

export async function hashPassword(plain: string): Promise<string> {
  return encodeHash(await bcrypt.hash(plain, 12));
}
