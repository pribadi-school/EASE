/**
 * Prints the value for ADMIN_PASSWORD_HASH.
 *   npm run hash-password                    → asks for the password (typing is hidden)
 *   npm run hash-password -- "the password"  → takes it from the command line
 * The output is a base64-encoded bcrypt hash (safe to paste into .env files).
 */
import readline from "node:readline";
import { Writable } from "node:stream";
import { hashPassword } from "@/lib/auth/passwords";

/** Reads one line without showing what is typed. */
function askHidden(question: string): Promise<string> {
  let muted = false;
  const output = new Writable({
    write(chunk, _enc, done) {
      if (!muted) process.stdout.write(chunk);
      done();
    },
  });
  const rl = readline.createInterface({ input: process.stdin, output, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
    muted = true;
  });
}

async function main() {
  let plain = process.argv[2];
  if (!plain) {
    plain = await askHidden("Admin password (typing is hidden): ");
    const again = await askHidden("Type it again: ");
    if (plain !== again) {
      console.error("The two passwords are different. Nothing was made; run it again.");
      process.exit(1);
    }
  }
  if (plain.length < 8) {
    console.error("Use at least 8 characters.");
    process.exit(1);
  }
  const hash = await hashPassword(plain);
  console.log("\nCopy this whole line into .env.local:\n");
  console.log(`ADMIN_PASSWORD_HASH=${hash}\n`);
}

main();
