"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { payloadOf, pickRestoreSource, type LocalBackup } from "@/lib/domain/report";
import type { DraftPayload } from "@/lib/domain/types";
import type { ReportDto } from "@/lib/db/repos/reports";
import { saveDraftAction } from "@/app/(invigilator)/invigilator/report/[sessionId]/[roomId]/actions";

export type SaveStatus = { kind: "idle" | "saving" | "saved" | "offline" | "conflict" | "restored"; at?: string };

interface Backup extends LocalBackup {
  payload: DraftPayload;
}

const DEBOUNCE_MS = 1500;
const RETRY_MS = 10_000;
const clock = () => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date());
const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

function read(key: string): Backup | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as Backup) : null;
  } catch {
    return null;
  }
}
function write(key: string, b: Backup | null) {
  try {
    if (b) localStorage.setItem(key, JSON.stringify(b));
    else localStorage.removeItem(key);
  } catch {
    /* storage full or blocked: the server copy still works */
  }
}

/**
 * Keeps the report saved. Every change goes to local storage at once and
 * to the server after a short pause. Each save attempt carries an id that
 * is reused for retries, so a save whose answer was lost on bad Wi-Fi is
 * recognised by the server instead of looking like a conflict.
 */
export function useAutosave(initial: ReportDto, locked: boolean) {
  const key = `ease:report:${initial.id}`;
  const mineKey = `${key}:mine`;
  const [payload, setPayload] = useState<DraftPayload>(() => payloadOf(initial));
  const [status, setStatus] = useState<SaveStatus>({ kind: "idle" });
  const [stashed, setStashed] = useState<DraftPayload | null>(null);
  const version = useRef(initial.version);
  const latest = useRef(payload);
  const confirmed = useRef<DraftPayload | null>(payload); // last payload the server has
  const pending = useRef<{ saveId: string; baseVersion: number } | null>(null);
  const unreachable = useRef(false); // the last save couldn't reach the server
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef(false);
  const again = useRef(false);
  const stopped = useRef(false);
  const lockedRef = useRef(locked);
  lockedRef.current = locked || stopped.current;

  const backup = useCallback(
    (p: DraftPayload, unsent: boolean) =>
      write(key, {
        payload: p,
        baseVersion: pending.current?.baseVersion ?? version.current,
        pendingSaveId: pending.current?.saveId ?? null,
        savedAt: new Date().toISOString(),
        unsent,
      }),
    [key],
  );

  const flush = useCallback(async () => {
    if (lockedRef.current) return;
    if (inflight.current) {
      again.current = true;
      return;
    }
    if (latest.current === confirmed.current) return;
    inflight.current = true;
    const sent = latest.current;
    pending.current ??= { saveId: newId(), baseVersion: version.current };
    backup(sent, true);
    setStatus({ kind: "saving" });
    try {
      const res = await saveDraftAction(initial.id, sent, pending.current.baseVersion, pending.current.saveId);
      unreachable.current = false;
      if (res.ok) {
        version.current = res.version;
        pending.current = null;
        confirmed.current = sent;
        backup(latest.current, latest.current !== sent);
        setStatus({ kind: "saved", at: clock() });
      } else if ("conflict" in res) {
        // Someone saved on another device. Show their version, keep ours to restore.
        write(mineKey, { payload: latest.current, baseVersion: res.current.version, savedAt: new Date().toISOString(), unsent: true });
        setStashed(latest.current);
        const fresh = payloadOf(res.current);
        version.current = res.current.version;
        pending.current = null;
        latest.current = fresh;
        confirmed.current = fresh;
        setPayload(fresh);
        backup(fresh, false);
        setStatus({ kind: "conflict", at: clock() });
      } else {
        window.location.reload();
      }
    } catch {
      // Keep `pending` so the retry reuses the same id and base version.
      unreachable.current = true;
      setStatus({ kind: "offline" });
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), RETRY_MS);
    } finally {
      inflight.current = false;
      if (again.current) {
        again.current = false;
        void flush();
      }
    }
  }, [backup, initial.id, mineKey]);

  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), DEBOUNCE_MS);
  }, [flush]);

  const update = useCallback(
    (fn: (p: DraftPayload) => DraftPayload) => {
      if (lockedRef.current) return;
      setPayload((prev) => {
        const next = fn(prev);
        latest.current = next;
        backup(next, true);
        return next;
      });
      schedule();
    },
    [backup, schedule],
  );

  // On open: restore unsent edits from this browser if the server doesn't have them yet.
  useEffect(() => {
    if (locked) return;
    const local = read(key);
    if (local && pickRestoreSource({ version: initial.version, updatedAt: initial.updatedAt, lastSaveId: initial.lastSaveId }, local) === "local") {
      const restored = { ...local.payload, hasSignature: initial.signatureFileId !== null };
      if (local.pendingSaveId) pending.current = { saveId: local.pendingSaveId, baseVersion: local.baseVersion };
      latest.current = restored;
      setPayload(restored);
      setStatus({ kind: "restored" });
      void flush();
    }
    const mine = read(mineKey);
    if (mine) setStashed(mine.payload);
    const onOnline = () => void flush();
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("online", onOnline);
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** After a conflict: put this device's edits back on top of the other device's version. */
  const restoreMine = useCallback(() => {
    if (!stashed) return;
    const mine = { ...stashed, hasSignature: latest.current.hasSignature };
    write(mineKey, null);
    setStashed(null);
    update(() => mine);
  }, [mineKey, stashed, update]);

  const dismissMine = useCallback(() => {
    write(mineKey, null);
    setStashed(null);
  }, [mineKey]);

  const setSignature = useCallback((has: boolean) => {
    setPayload((p) => {
      const next = { ...p, hasSignature: has };
      latest.current = next;
      if (confirmed.current) confirmed.current = { ...confirmed.current, hasSignature: has };
      return next;
    });
  }, []);

  /**
   * Saves immediately (used before submitting). "saved" only when the server
   * holds exactly what is on screen and nothing changed under us; "offline"
   * when the server couldn't be reached; "changed" otherwise.
   */
  const saveNow = useCallback(async (): Promise<"saved" | "offline" | "changed"> => {
    if (timer.current) clearTimeout(timer.current);
    for (let i = 0; inflight.current && i < 150; i++) await new Promise((r) => setTimeout(r, 100));
    const before = latest.current;
    await flush();
    if (latest.current === before && confirmed.current === before) return "saved";
    return unreachable.current ? "offline" : "changed";
  }, [flush]);

  const finished = useCallback(() => {
    write(key, null);
    write(mineKey, null);
  }, [key, mineKey]);

  /** Stops saving for good and forgets this device's copy (used when the draft is cleared). */
  const stop = useCallback(async () => {
    stopped.current = true;
    lockedRef.current = true;
    if (timer.current) clearTimeout(timer.current);
    for (let i = 0; inflight.current && i < 150; i++) await new Promise((r) => setTimeout(r, 100));
    write(key, null);
    write(mineKey, null);
  }, [key, mineKey]);

  /** Undoes `stop` when clearing failed; unsent edits are saved again. */
  const resume = useCallback(() => {
    stopped.current = false;
    lockedRef.current = locked;
    backup(latest.current, latest.current !== confirmed.current);
    void flush();
  }, [backup, flush, locked]);

  return { payload, update, status, saveNow, setSignature, stashed, restoreMine, dismissMine, finished, stop, resume };
}
