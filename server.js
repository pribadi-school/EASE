/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Startup file for cPanel → Setup Node.js App (Phusion Passenger).
 * Passenger starts this file and routes the site's requests to it; it hands
 * every request to the built Next.js app (`npm run build` must have run).
 * Settings come from .env.local in this folder, which Next.js loads itself.
 *
 * Visitors see the maintenance page (public/maintenance.html, HTTP 503):
 *  - while the app is starting,
 *  - while scripts/cpanel-deploy.sh is updating the site (it creates tmp/maintenance.on),
 *  - if the app can't start (the reason goes to stderr.log).
 */
process.env.NODE_ENV = "production";

const fs = require("node:fs");
const path = require("node:path");
const { createServer } = require("node:http");

const MAINTENANCE_PAGE = path.join(__dirname, "public", "maintenance.html");
const MAINTENANCE_FLAG = path.join(__dirname, "tmp", "maintenance.on");

let handle = null; // set once Next.js is ready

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

function sendMaintenance(res) {
  let html;
  try {
    html = fs.readFileSync(MAINTENANCE_PAGE);
  } catch {
    html = "<!doctype html><title>EASE Exams Pribadi Depok</title><p>EASE is being updated. Please try again in a few seconds.</p>";
  }
  res.writeHead(503, { "Content-Type": "text/html; charset=utf-8", "Retry-After": "15", "Cache-Control": "no-store" });
  res.end(html);
}

// Under Passenger the port is ignored (it takes over listen()); PORT is for running it by hand.
// Listen straight away so visitors get the maintenance page while Next.js starts, not a wait or an error.
const port = Number(process.env.PORT) || 3000;
createServer((req, res) => {
  if (!handle || maintenanceOn()) return sendMaintenance(res);
  handle(req, res);
}).listen(port, () => console.log(`EASE is listening (port ${port}).`));

try {
  const next = require("next");
  const app = next({ dev: false, dir: __dirname });
  app
    .prepare()
    .then(() => {
      handle = app.getRequestHandler();
      console.log("EASE is running.");
    })
    .catch((err) => console.error("EASE could not start, so it shows the maintenance page:", err));
} catch (err) {
  console.error("EASE could not start, so it shows the maintenance page:", err);
}
