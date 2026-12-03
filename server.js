/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Startup file for cPanel → Setup Node.js App (Phusion Passenger).
 * Passenger starts this file and routes the site's requests to it; it hands
 * every request to the built Next.js app (`npm run build` must have run).
 * Settings come from .env.local in this folder, which Next.js loads itself.
 */
process.env.NODE_ENV = "production";

const { createServer } = require("node:http");
const next = require("next");

const app = next({ dev: false, dir: __dirname });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    // Under Passenger the port is ignored (it takes over listen()); PORT is for running it by hand.
    const port = Number(process.env.PORT) || 3000;
    createServer((req, res) => handle(req, res)).listen(port, () => console.log(`EASE is running (port ${port}).`));
  })
  .catch((err) => {
    console.error("EASE could not start:", err);
    process.exit(1);
  });
