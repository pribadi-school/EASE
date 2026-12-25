/** Runs scripts/cpanel-deploy.sh against a pretend server: the live build must survive every failure. */
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

const script = path.resolve(import.meta.dirname, "../../scripts/cpanel-deploy.sh");
let home: string;
let app: string;

const put = (file: string, text: string, mode?: number) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
  if (mode) chmodSync(file, mode);
};
const liveBuild = () => readFileSync(path.join(app, ".next/BUILD_ID"), "utf8").trim();
const maintenance = () => existsSync(path.join(app, "tmp/maintenance.on"));
const calls = () => readFileSync(path.join(home, "calls"), "utf8");

function deploy(env: Record<string, string> = {}) {
  return spawnSync("bash", [script], { encoding: "utf8", env: { ...process.env, HOME: home, PATH: `${home}/bin:${process.env.PATH}`, ...env } });
}

/** A packed build, as scripts/publish.sh uploads it. */
function packed(id: string): string {
  put(path.join(home, "pack/.next-new/BUILD_ID"), id);
  const file = path.join(home, "build.tgz");
  spawnSync("tar", ["czf", file, "-C", path.join(home, "pack"), ".next-new"]);
  return file;
}

beforeEach(() => {
  home = mkdtempSync(path.join(tmpdir(), "ease-deploy-"));
  app = path.join(home, "repositories/EASE");
  put(path.join(app, ".env.local"), "DATABASE_URL=x\nAUTH_SECRET=y\n");
  put(path.join(app, ".next/BUILD_ID"), "old");
  put(path.join(app, "public/maintenance.html"), "");
  put(path.join(home, "nodevenv/repositories/EASE/20/bin/activate"), "");
  put(path.join(home, "bin/git"), '#!/bin/sh\n[ "$1" = rev-parse ] && echo abc123\nexit 0\n', 0o755);
  put(path.join(home, "bin/node"), '#!/bin/sh\necho "node $*" >>"$HOME/calls"\n', 0o755);
  // `npm run build` writes into NEXT_DIST_DIR like Next does, or dies half way.
  put(
    path.join(home, "bin/npm"),
    `#!/bin/sh
echo "npm $*" >>"$HOME/calls"
[ "$1" = "$FAIL" ] && exit 1
if [ "$1" = run ]; then
  dir="\${NEXT_DIST_DIR:-.next}"; rm -f "$dir/BUILD_ID"; mkdir -p "$dir"
  [ "$FAIL" = build ] && exit 134
  echo new >"$dir/BUILD_ID"
fi
exit 0
`,
    0o755,
  );
});
afterEach(() => rmSync(home, { recursive: true, force: true }));

describe.skipIf(process.platform === "win32")("cpanel-deploy.sh", () => {
  test("a good build replaces the live one and keeps the old one aside", () => {
    const r = deploy();
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(liveBuild()).toBe("new");
    expect(readFileSync(path.join(app, ".next-old/BUILD_ID"), "utf8")).toBe("old");
    expect(maintenance()).toBe(false);
  });
  test("a build that dies leaves the old site running", () => {
    expect(deploy({ FAIL: "build" }).status).not.toBe(0);
    expect(liveBuild()).toBe("old");
    expect(maintenance()).toBe(false);
  });
  test("if installing packages fails the maintenance page stays", () => {
    expect(deploy({ FAIL: "install" }).status).not.toBe(0);
    expect(liveBuild()).toBe("old");
    expect(maintenance()).toBe(true);
  });
  test("an uploaded build is used instead of building on the server", () => {
    const r = deploy({ EASE_PREBUILT: packed("from-mac"), EASE_EXPECT_COMMIT: "abc123" });
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(liveBuild()).toBe("from-mac");
    expect(calls()).not.toContain("npm run build");
  });
  test("a damaged upload changes nothing", () => {
    put(path.join(home, "bad.tgz"), "not a tar file");
    expect(deploy({ EASE_PREBUILT: path.join(home, "bad.tgz") }).status).not.toBe(0);
    expect(liveBuild()).toBe("old");
    expect(maintenance()).toBe(false);
  });
  test("a build made from other code than the server has is refused", () => {
    expect(deploy({ EASE_PREBUILT: packed("from-mac"), EASE_EXPECT_COMMIT: "zzz999" }).status).not.toBe(0);
    expect(liveBuild()).toBe("old");
    expect(maintenance()).toBe(false);
  });
});
