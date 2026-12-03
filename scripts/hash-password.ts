/**
 * Prints the value for ADMIN_PASSWORD_HASH / SUPERVISOR_PASSWORD_HASH.
 *   npm run hash-password -- "the password"
 * The output is a base64-encoded bcrypt hash (safe to paste into .env files and Vercel).
 */
import { hashPassword } from "@/lib/auth/passwords";

const plain = process.argv[2];
if (!plain) {
  console.error('Usage: npm run hash-password -- "the password"');
  process.exit(1);
}
hashPassword(plain).then((h) => console.log(h));
