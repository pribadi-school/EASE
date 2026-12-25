/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Startup file for cPanel → Setup Node.js App (Phusion Passenger).
 * Passenger starts this file and routes the site's requests to it; it hands
 * every request to the built Next.js app (`npm run build` must have run).
 * Settings come from .env.local in this folder, which Next.js loads itself.
 *
 * Until Next.js can answer, visitors get public/maintenance.html (HTTP 503) in
 * one of its three versions:
 *  - "starting":    the app is starting, e.g. the first visit after the site was
 *                   idle (the host stops idle apps). A loading screen that opens
 *                   the site by itself once it is ready.
 *  - "maintenance": scripts/cpanel-deploy.sh is updating the site (it creates tmp/maintenance.on).
 *  - "error":       the app can't start (the reason goes to stderr.log).
 */
process.env.NODE_ENV = "production";

const fs = require("node:fs");
const path = require("node:path");
const { createServer } = require("node:http");

const STATUS_PAGE = path.join(__dirname, "public", "maintenance.html");
const MAINTENANCE_FLAG = path.join(__dirname, "tmp", "maintenance.on");
// Seconds a browser (or the page itself) should wait before asking again.
const RETRY_AFTER = { starting: "2", maintenance: "15", error: "30" };
const FALLBACK = {
  starting: "EASE is starting. Please wait a few seconds and reload the page.",
  maintenance: "EASE is being updated. Please try again in a few seconds.",
  error: "EASE can't open right now (error 503). Please try again in a minute.",
};

let handle = null; // set once Next.js is ready
let failed = false; // Next.js could not start

// Checking the flag on every request would touch the disk each time; once a second is plenty.
let flagOn = false;
let flagCheckedAt = 0;
function maintenanceOn() {
  const now = Date.now();
  if (now - flagCheckedAt > 1000) {
    flagCheckedAt = now;
    flagOn = fs.existsSync(MAINTENANCE_FLAG);
  }
  return flagOn;
}

function sendStatusPage(res, mode) {
  let html;
  try {
    // The file shows the error version unless told otherwise (that is what the web server's own 503 copy needs).
    html = fs.readFileSync(STATUS_PAGE, "utf8").replace('<body data-mode="error">', `<body data-mode="${mode}">`);
  } catch {
    html = `<!doctype html><title>EASE Exams Pribadi Depok</title><p>${FALLBACK[mode]}</p>`;
  }
  res.writeHead(503, { "Content-Type": "text/html; charset=utf-8", "Retry-After": RETRY_AFTER[mode], "Cache-Control": "no-store" });
  res.end(html);
}

// Under Passenger the port is ignored (it takes over listen()); PORT is for running it by hand.
// Listen straight away so visitors get the loading screen while Next.js starts, not a wait or an error.
const port = Number(process.env.PORT) || 3000;
createServer((req, res) => {
  if (maintenanceOn()) return sendStatusPage(res, "maintenance");
  if (failed) return sendStatusPage(res, "error");
  if (!handle) return sendStatusPage(res, "starting");
  handle(req, res);
}).listen(port, () => console.log(`EASE is listening (port ${port}).`));

function cannotStart(err) {
  failed = true;
  console.error("EASE could not start, so it shows the error page:", err);
}

try {
  const next = require("next");
  const app = next({ dev: false, dir: __dirname });
  app
    .prepare()
    .then(() => {
      // After a server action redirects (sign-in, save), Next.js requests the next
      // page from itself. Its guess, localhost, has nothing listening under
      // Passenger, so give it the site's address (.env.local is loaded by now).
      if (process.env.AUTH_URL) process.env.__NEXT_PRIVATE_ORIGIN = process.env.AUTH_URL.replace(/\/+$/, "");
      handle = app.getRequestHandler();
      console.log("EASE is running.");
    })
    .catch(cannotStart);
} catch (err) {
  cannotStart(err);
}
