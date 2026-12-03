import { config } from "dotenv";
import { runMigrations } from "../scripts/migrate";

export default async function setup() {
  config({ path: ".env.local", quiet: true });
  const url = process.env.DATABASE_URL_TEST;
  if (url) await runMigrations(url);
}
