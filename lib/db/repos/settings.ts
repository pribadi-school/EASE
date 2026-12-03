import { eq, inArray, sql } from "drizzle-orm";
import type { Db } from "../client";
import { settings } from "../schema";
import { DEFAULT_SETTINGS, SETTING_KEYS, type SettingKey, type Settings } from "@/lib/settings-defaults";

export async function getSettings(db: Db): Promise<Settings> {
  const rows = await db.select().from(settings).where(inArray(settings.key, [...SETTING_KEYS]));
  const out: Settings = { ...DEFAULT_SETTINGS };
  for (const r of rows) out[r.key as SettingKey] = r.value;
  return out;
}

export async function updateSettings(db: Db, patch: Partial<Settings>): Promise<void> {
  const entries = Object.entries(patch).filter(([k]) => (SETTING_KEYS as readonly string[]).includes(k));
  for (const [key, value] of entries) {
    await db
      .insert(settings)
      .values({ key, value: value ?? "" })
      .onDuplicateKeyUpdate({ set: { value: sql`VALUES(\`value\`)` } });
  }
}

const ADMIN_HASH_KEY = "admin_password_hash";

/** Hash set from Settings → Change password. Not part of SETTING_KEYS, so it is never shown or exported. */
export async function getAdminPasswordHash(db: Db): Promise<string | null> {
  const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, ADMIN_HASH_KEY));
  return row?.value || null;
}

export async function setAdminPasswordHash(db: Db, storedHash: string): Promise<void> {
  await db
    .insert(settings)
    .values({ key: ADMIN_HASH_KEY, value: storedHash })
    .onDuplicateKeyUpdate({ set: { value: storedHash } });
}

/** Inserts default values for keys that have none yet (keeps admin edits). */
export async function ensureDefaultSettings(db: Db): Promise<void> {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.insert(settings).values({ key, value }).onDuplicateKeyUpdate({ set: { key: sql`\`key\`` } });
  }
}
