import { describe, expect, test } from "vitest";
import { canSubmit, pickRestoreSource, sanitizeDraftPayload } from "@/lib/domain/report";
import { validateUpload } from "@/lib/domain/upload";
import { CHECKLIST } from "@/lib/checklist";
import type { DraftPayload } from "@/lib/domain/types";

const allChecked = Object.fromEntries(CHECKLIST.map((c) => [c.key, "yes"])) as DraftPayload["checklist"];
const complete = (): DraftPayload => ({
  actualStart: "08:00",
  actualEnd: "10:00",
  attendance: { a: { status: "present" }, b: { status: "absent", reason: "sick" } },
  checklist: { ...allChecked },
  notes: "",
  hasSignature: true,
});

describe("canSubmit", () => {
  test("a complete report can be submitted", () => {
    expect(canSubmit(complete(), ["a", "b"])).toEqual({ ok: true });
  });
  test("an unmarked student blocks submit and is named", () => {
    const d = complete();
    d.attendance.b = { status: null };
    expect(canSubmit(d, ["a", "b"])).toEqual({ ok: false, gap: "attendance", ref: "b" });
  });
  test("a student missing from the attendance map counts as unmarked", () => {
    expect(canSubmit(complete(), ["a", "b", "c"])).toEqual({ ok: false, gap: "attendance", ref: "c" });
  });
  test("an absent student needs a reason", () => {
    const d = complete();
    d.attendance.b = { status: "absent", reason: null };
    expect(canSubmit(d, ["a", "b"])).toEqual({ ok: false, gap: "reason", ref: "b" });
  });
  test("reason Other needs a note", () => {
    const d = complete();
    d.attendance.b = { status: "absent", reason: "other", note: "  " };
    expect(canSubmit(d, ["a", "b"])).toEqual({ ok: false, gap: "reason", ref: "b" });
  });
  test("every checklist item must be answered", () => {
    const d = complete();
    delete d.checklist.essay_identity;
    expect(canSubmit(d, ["a", "b"])).toEqual({ ok: false, gap: "checklist", ref: "essay_identity" });
  });
  test("a signature is required", () => {
    const d = complete();
    d.hasSignature = false;
    expect(canSubmit(d, ["a", "b"])).toEqual({ ok: false, gap: "signature" });
  });
  test("attendance gaps are reported before checklist gaps", () => {
    const d = complete();
    d.checklist = {};
    d.attendance.a = { status: null };
    expect(canSubmit(d, ["a", "b"])).toMatchObject({ gap: "attendance" });
  });
});

describe("pickRestoreSource", () => {
  const server = { version: 3, updatedAt: "2026-12-09 01:40:00" };
  test("an unsent local copy made on the current version wins", () => {
    expect(pickRestoreSource(server, { baseVersion: 3, savedAt: "2026-12-09T01:42:00Z", unsent: true })).toBe("local");
  });
  test("a local copy that was already sent is ignored", () => {
    expect(pickRestoreSource(server, { baseVersion: 3, savedAt: "2026-12-09T01:42:00Z", unsent: false })).toBe("server");
  });
  test("a local copy based on an older version loses (someone saved on another device)", () => {
    expect(pickRestoreSource(server, { baseVersion: 2, savedAt: "2026-12-09T01:42:00Z", unsent: true })).toBe("server");
  });
  test("no local copy uses the server", () => {
    expect(pickRestoreSource(server, null)).toBe("server");
  });
});

describe("validateUpload", () => {
  test("an 8 MB photo is refused with a clear message", () => {
    expect(validateUpload({ mime: "image/jpeg", size: 8_000_000 }, "evidence")).toEqual({ ok: false, message: "That file is over 4 MB. Choose a smaller one." });
  });
  test("a video is refused", () => {
    expect(validateUpload({ mime: "video/quicktime", size: 1000 }, "evidence")).toEqual({ ok: false, message: "Upload a photo (JPG, PNG, WebP) or a PDF." });
  });
  test("photos and PDFs under 4 MB are accepted as evidence", () => {
    expect(validateUpload({ mime: "image/webp", size: 300_000 }, "evidence")).toEqual({ ok: true });
    expect(validateUpload({ mime: "application/pdf", size: 300_000 }, "evidence")).toEqual({ ok: true });
  });
  test("signatures must be PNG", () => {
    expect(validateUpload({ mime: "image/png", size: 20_000 }, "signature")).toEqual({ ok: true });
    expect(validateUpload({ mime: "image/jpeg", size: 20_000 }, "signature").ok).toBe(false);
  });
});

describe("pickRestoreSource with a save whose response was lost", () => {
  test("the backup's pending save reached the server: keep the newer local edits", () => {
    expect(pickRestoreSource({ version: 4, updatedAt: "x", lastSaveId: "s1" }, { baseVersion: 3, savedAt: "x", unsent: true, pendingSaveId: "s1" })).toBe("local");
  });
  test("a different save reached the server: the server wins", () => {
    expect(pickRestoreSource({ version: 4, updatedAt: "x", lastSaveId: "other" }, { baseVersion: 3, savedAt: "x", unsent: true, pendingSaveId: "s1" })).toBe("server");
  });
});

describe("sanitizeDraftPayload", () => {
  test("keeps valid values and drops anything else", () => {
    const p = sanitizeDraftPayload({
      actualStart: "08:00",
      actualEnd: "10:00:00",
      attendance: { a: { status: "present", reason: "sick" }, b: { status: "absent", reason: "bribe", note: 42 }, c: { status: "maybe" }, d: "x" },
      checklist: { exam_card: "yes", live_caption: "na", made_up: "yes", screen_check: "sure" },
      notes: { evil: true },
      hasSignature: "yes",
    });
    expect(p).toEqual({
      actualStart: "08:00",
      actualEnd: null,
      attendance: { a: { status: "present", reason: null, note: null }, b: { status: "absent", reason: null, note: null }, c: { status: null, reason: null, note: null } },
      checklist: { exam_card: "yes", live_caption: "na" },
      notes: "",
      hasSignature: false,
    });
  });
  test("caps long text", () => {
    const p = sanitizeDraftPayload({ notes: "x".repeat(9000), attendance: { a: { status: "absent", reason: "other", note: "y".repeat(900) } } });
    expect(p.notes).toHaveLength(5000);
    expect(p.attendance.a.note).toHaveLength(500);
  });
  test("rubbish input becomes an empty draft", () => {
    expect(sanitizeDraftPayload(null)).toEqual({ actualStart: null, actualEnd: null, attendance: {}, checklist: {}, notes: "", hasSignature: false });
  });
});
