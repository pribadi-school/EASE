import { describe, expect, test } from "vitest";
import { exportUrl, fetchGoogleFile, parseGoogleLink } from "@/lib/import/google-link";

const ID = "1udY07pUlQa7acIT0llYZtWYOc460_Dl8BTRGgLmSdlA";

describe("parseGoogleLink", () => {
  test("a Google Sheets link, with or without extras", () => {
    expect(parseGoogleLink(`https://docs.google.com/spreadsheets/d/${ID}/edit?usp=sharing`)).toEqual({ type: "sheet", id: ID });
    expect(parseGoogleLink(`  https://docs.google.com/spreadsheets/d/${ID}/edit#gid=0 `)).toEqual({ type: "sheet", id: ID });
  });
  test("a Drive file link in both common shapes", () => {
    expect(parseGoogleLink(`https://drive.google.com/file/d/${ID}/view?usp=drivesdk`)).toEqual({ type: "drive", id: ID });
    expect(parseGoogleLink(`https://drive.google.com/open?id=${ID}`)).toEqual({ type: "drive", id: ID });
  });
  test("anything that isn't a Google Sheets or Drive link is refused", () => {
    for (const bad of [
      "",
      "not a link",
      `http://docs.google.com/spreadsheets/d/${ID}/edit`,
      `https://evil.example.com/spreadsheets/d/${ID}/edit`,
      `https://docs.google.com.evil.example.com/spreadsheets/d/${ID}/edit`,
      `https://docs.google.com/document/d/${ID}/edit`,
      "https://docs.google.com/spreadsheets/d/short/edit",
      "https://127.0.0.1/spreadsheets/d/" + ID,
      `javascript:alert(1)//docs.google.com/spreadsheets/d/${ID}`,
    ]) {
      expect(parseGoogleLink(bad), bad).toBeNull();
    }
  });
  test("the download address is built by the app, never taken from the pasted text", () => {
    expect(exportUrl({ type: "sheet", id: ID })).toBe(`https://docs.google.com/spreadsheets/d/${ID}/export?format=xlsx`);
    expect(exportUrl({ type: "drive", id: ID })).toBe(`https://drive.google.com/uc?export=download&id=${ID}`);
  });
});

const reply = (body: Uint8Array | string, init: { status?: number; type?: string } = {}) =>
  (async () => new Response(typeof body === "string" ? body : new Uint8Array(body), { status: init.status ?? 200, headers: { "content-type": init.type ?? "application/octet-stream" } })) as unknown as typeof fetch;

describe("fetchGoogleFile", () => {
  const link = `https://docs.google.com/spreadsheets/d/${ID}/edit`;

  test("an xlsx file is returned with an .xlsx name", async () => {
    const res = await fetchGoogleFile(link, reply(Uint8Array.from([0x50, 0x4b, 3, 4, 1, 2, 3])));
    expect(res).toMatchObject({ ok: true, filename: "google-file.xlsx" });
  });
  test("a sign-in page means the file isn't shared by link", async () => {
    const res = await fetchGoogleFile(link, reply("<!DOCTYPE html><html>Sign in</html>", { type: "text/html" }));
    expect(res).toEqual({ ok: false, message: expect.stringContaining("Anyone with the link") });
  });
  test("a missing file gets a clear message", async () => {
    const res = await fetchGoogleFile(link, reply("nope", { status: 404 }));
    expect(res).toMatchObject({ ok: false });
  });
  test("a very large file is refused", async () => {
    const big = new Uint8Array(4 * 1024 * 1024 + 10);
    big[0] = 0x50;
    big[1] = 0x4b;
    expect(await fetchGoogleFile(link, reply(big))).toEqual({ ok: false, message: "That file is over 4 MB." });
  });
  test("a network failure is reported, not thrown", async () => {
    const boom = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    expect(await fetchGoogleFile(link, boom)).toMatchObject({ ok: false });
  });
  test("a pasted link that isn't Google is refused without any request", async () => {
    let called = false;
    const spy = (async () => {
      called = true;
      return new Response("x");
    }) as unknown as typeof fetch;
    expect(await fetchGoogleFile("https://evil.example.com/a", spy)).toMatchObject({ ok: false });
    expect(called).toBe(false);
  });
});
