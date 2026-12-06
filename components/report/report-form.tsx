"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { CHECKLIST, ANSWER_LABEL_EN } from "@/lib/checklist";
import { canSubmit, payloadOf } from "@/lib/domain/report";
import type { AbsenceReason, AttendanceStatus, ChecklistAnswer, DraftPayload } from "@/lib/domain/types";
import type { ReportDto } from "@/lib/db/repos/reports";
import { Button, Card, Chip, Input, Label, Notice, Textarea, cn } from "@/components/ui";
import { dayLabel, roomLabel } from "@/lib/format";
import { useAutosave } from "./use-autosave";
import { SignatureField } from "./signature-field";
import { ThanksPopup } from "./thanks-popup";
import { NetworkErrorPopup } from "./network-error-popup";
import { discardDraftAction, submitReportAction } from "@/app/(invigilator)/invigilator/report/[sessionId]/[roomId]/actions";

const REASONS: { id: AbsenceReason; label: string }[] = [
  { id: "sick", label: "Sick" },
  { id: "permission", label: "Permission" },
  { id: "no_info", label: "No information" },
  { id: "other", label: "Other" },
];

function Segmented<T extends string>({ value, options, onChange, disabled, small }: { value: T | null | undefined; options: { id: T; label: string }[]; onChange: (v: T) => void; disabled?: boolean; small?: boolean }) {
  return (
    <div className="inline-flex overflow-hidden rounded-xl border border-line bg-white">
      {options.map((o, i) => (
        <button
          key={o.id}
          type="button"
          disabled={disabled}
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            small ? "h-9 px-2.5 text-[13px]" : "h-10 px-3 text-sm",
            "font-semibold transition-colors",
            i > 0 && "border-l border-line",
            value === o.id ? "bg-primary text-white" : "text-ink hover:bg-canvas",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ReportForm({ initial, supervisorName }: { initial: ReportDto; supervisorName: string }) {
  const [submitted, setSubmitted] = useState(initial.status === "submitted");
  const locked = submitted;
  const { payload, update, status, saveNow, setSignature, stashed, restoreMine, dismissMine, finished, stop, resume } = useAutosave(initial, locked);
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [clearing, setClearing] = useState<"ask" | "busy" | null>(null);
  const [clearError, setClearError] = useState<string | null>(null);
  const filledIn = (p: DraftPayload) =>
    !!p.actualStart || !!p.actualEnd || !!p.notes || p.hasSignature || Object.keys(p.checklist).length > 0 || Object.values(p.attendance).some((a) => a?.status);
  const hasContent = filledIn(payload);
  const [openedWithDraft] = useState(() => filledIn(payloadOf(initial)));

  const doClear = async () => {
    setClearing("busy");
    setClearError(null);
    await stop();
    try {
      const res = await discardDraftAction(initial.id);
      if (res.ok) {
        router.replace("/invigilator");
        router.refresh();
        return;
      }
      setClearError(res.message);
    } catch {
      setClearError("Couldn't reach the server, so nothing was cleared. Try again when the connection is back.");
    }
    resume();
    setClearing(null);
  };
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [thanks, setThanks] = useState(false);
  const [netError, setNetError] = useState(false);
  const closeNetError = useCallback(() => setNetError(false), []);
  const backToSchedule = useCallback(() => {
    router.replace("/invigilator");
    router.refresh();
  }, [router]);

  const students = useMemo(() => initial.participants.flatMap((g) => g.students), [initial.participants]);
  const nisList = useMemo(() => students.map((s) => s.nis), [students]);
  const absent = students.filter((s) => payload.attendance[s.nis]?.status === "absent");
  const present = students.filter((s) => payload.attendance[s.nis]?.status === "present").length;
  const sessionStart = initial.participants.map((g) => g.start).sort()[0] ?? "";
  const sessionEnd = initial.participants.map((g) => g.end).sort().at(-1) ?? "";

  const setAtt = (nis: string, status: AttendanceStatus) =>
    update((p) => ({ ...p, attendance: { ...p.attendance, [nis]: { ...(p.attendance[nis] ?? {}), status, ...(status === "present" ? { reason: null, note: null } : {}) } } }));
  const setReason = (nis: string, reason: AbsenceReason) => update((p) => ({ ...p, attendance: { ...p.attendance, [nis]: { ...p.attendance[nis], reason } } }));
  const setNote = (nis: string, note: string) => update((p) => ({ ...p, attendance: { ...p.attendance, [nis]: { ...p.attendance[nis], note } } }));
  const markAllPresent = () =>
    update((p) => {
      const att = { ...p.attendance };
      for (const n of nisList) if (!att[n]?.status) att[n] = { status: "present" };
      return { ...p, attendance: att };
    });
  const setCheck = (key: string, v: ChecklistAnswer) => update((p) => ({ ...p, checklist: { ...p.checklist, [key]: v } }));
  const setField = <K extends keyof DraftPayload>(k: K, v: DraftPayload[K]) => update((p) => ({ ...p, [k]: v }));

  const nameOf = (nis: string) => students.find((s) => s.nis === nis)?.name ?? nis;
  const gapMessage = (g: ReturnType<typeof canSubmit>) => {
    if (g.ok) return null;
    if (g.gap === "attendance") return `Mark ${nameOf(g.ref!)} as present or absent.`;
    if (g.gap === "reason") return `Choose a reason for ${nameOf(g.ref!)} (and add a note for “Other”).`;
    if (g.gap === "checklist") return `Answer every item in the exam procedure checklist.`;
    return "Sign the report before submitting.";
  };
  const scrollTo = (g: ReturnType<typeof canSubmit>) => {
    if (g.ok) return;
    const id = g.gap === "attendance" ? `att-${g.ref}` : g.gap === "reason" ? `reason-${g.ref}` : g.gap === "checklist" ? `chk-${g.ref}` : "signature";
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const trySubmit = () => {
    const check = canSubmit(payload, nisList);
    if (!check.ok) {
      setSubmitError(gapMessage(check));
      scrollTo(check);
      return;
    }
    setSubmitError(null);
    setConfirming(true);
  };

  // No connection: close the confirmation and show the network error pop-up instead.
  const showNetError = () => {
    setConfirming(false);
    setSubmitError(null);
    setNetError(true);
  };

  const doSubmit = async () => {
    if (!navigator.onLine) return showNetError();
    setSubmitting(true);
    try {
      const saved = await saveNow();
      if (saved === "offline") return showNetError();
      if (saved === "changed") {
        setSubmitError("Your latest changes haven't reached the server yet. Check the connection and try again.");
        return;
      }
      const res = await submitReportAction(initial.id);
      if (res.ok) {
        setSubmitted(true);
        setConfirming(false);
        setNetError(false);
        finished();
        setThanks(true);
      } else {
        setSubmitError(gapMessage(res));
        setConfirming(false);
        scrollTo(res);
      }
    } catch {
      showNetError();
    } finally {
      setSubmitting(false);
    }
  };

  const strip =
    status.kind === "saving"
      ? "Saving…"
      : status.kind === "saved"
        ? `Draft saved at ${status.at}`
        : status.kind === "offline"
          ? "Not saved yet — retrying"
          : status.kind === "conflict"
            ? `Changed on another device — loaded at ${status.at}`
            : status.kind === "restored"
              ? "Restored your unsaved changes"
              : openedWithDraft
                ? "Draft loaded"
                : "Changes save automatically";

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {thanks && <ThanksPopup onDone={backToSchedule} />}
      {netError && <NetworkErrorPopup onRetry={doSubmit} onClose={closeNetError} retrying={submitting} />}
      <div className="no-print sticky top-[57px] z-20 -mx-4 flex items-center justify-between bg-primary-tint px-4 py-2 text-xs font-semibold text-[#14527f]">
        <span className={cn(status.kind === "offline" && "text-accent")}>{submitted ? "Submitted — this report is locked" : strip}</span>
        <span>
          {present} / {students.length} present
        </span>
      </div>

      <div className="flex items-center justify-between">
        <Link href="/invigilator" className="text-sm font-semibold text-primary">
          ← My schedule
        </Link>
        {submitted && <Chip tone="green">Submitted</Chip>}
      </div>

      {submitted && <Notice tone="green">Report submitted. Thank you! If something needs correcting, ask the exam officer to unlock it.</Notice>}

      {stashed && !submitted && (
        <Notice tone="amber">
          <p className="font-semibold">This report was changed on another device.</p>
          <p className="mt-0.5">You&apos;re now seeing that version. Your changes from this device were kept.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={restoreMine}>
              Restore my changes
            </Button>
            <Button size="sm" onClick={dismissMine}>
              Keep the other version
            </Button>
          </div>
        </Notice>
      )}

      <Card title="Details">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <div>
            <dt className="text-xs text-muted">Room</dt>
            <dd className="font-semibold">
              {roomLabel(initial.roomNumber, initial.roomHomeroom)} ({initial.roomGender === "PUTRI" ? "Putri" : "Putra"})
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Session</dt>
            <dd className="font-semibold">
              Session {initial.session} · {sessionStart}–{sessionEnd}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Date</dt>
            <dd className="font-semibold">{dayLabel(initial.date)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Invigilator</dt>
            <dd className="font-semibold">{supervisorName}</dd>
          </div>
        </dl>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="actualStart">Actual start</Label>
            <Input id="actualStart" type="time" value={payload.actualStart ?? ""} placeholder={sessionStart} disabled={locked} onChange={(e) => setField("actualStart", e.target.value || null)} />
          </div>
          <div>
            <Label htmlFor="actualEnd">Actual end</Label>
            <Input id="actualEnd" type="time" value={payload.actualEnd ?? ""} placeholder={sessionEnd} disabled={locked} onChange={(e) => setField("actualEnd", e.target.value || null)} />
          </div>
        </div>
      </Card>

      <Card
        title="Attendance"
        action={
          !locked && (
            <button type="button" onClick={markAllPresent} className="rounded-lg px-2 py-1 text-sm font-bold text-primary hover:bg-primary-tint">
              Mark all present
            </button>
          )
        }
      >
        <div className="space-y-3">
          {initial.participants.map((g) => (
            <div key={`${g.subject}-${g.end}`}>
              <p className="mb-1 rounded-lg bg-primary-tint px-2.5 py-1.5 text-xs font-bold text-[#14527f]">
                Grade {g.grades.join(", ")} · {g.subject} · {g.start}–{g.end}
              </p>
              <ul className="divide-y divide-line/70">
                {g.students.map((s) => {
                  const st = payload.attendance[s.nis]?.status;
                  return (
                    <li key={s.nis} id={`att-${s.nis}`} className="flex items-center justify-between gap-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{s.name}</p>
                        <p className="text-xs text-muted">{s.className}</p>
                      </div>
                      <div className="flex shrink-0 gap-1.5">
                        <button
                          type="button"
                          aria-label={`${s.name} present`}
                          aria-pressed={st === "present"}
                          disabled={locked}
                          onClick={() => setAtt(s.nis, "present")}
                          className={cn("h-11 w-12 rounded-xl border text-lg font-bold", st === "present" ? "border-success bg-success-tint text-[#1b5e20]" : "border-line bg-white text-muted")}
                        >
                          ✓
                        </button>
                        <button
                          type="button"
                          aria-label={`${s.name} absent`}
                          aria-pressed={st === "absent"}
                          disabled={locked}
                          onClick={() => setAtt(s.nis, "absent")}
                          className={cn("h-11 w-12 rounded-xl border text-lg font-bold", st === "absent" ? "border-accent bg-accent-tint text-[#8e1b1b]" : "border-line bg-white text-muted")}
                        >
                          ✗
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {students.length === 0 && <p className="text-sm text-muted">No students in this room have an exam this session.</p>}
        </div>
      </Card>

      {absent.length > 0 && (
        <Card title={<span className="text-[#8e1b1b]">Absent ({absent.length})</span>} className="border-[#f3c4c4]">
          <ul className="space-y-4">
            {absent.map((s) => {
              const a = payload.attendance[s.nis];
              return (
                <li key={s.nis} id={`reason-${s.nis}`}>
                  <p className="mb-1.5 text-sm font-semibold">
                    {s.name} · {s.className}
                  </p>
                  <div className="overflow-x-auto pb-1">
                    <Segmented small value={a?.reason ?? null} options={REASONS} disabled={locked} onChange={(r) => setReason(s.nis, r)} />
                  </div>
                  <Input
                    className="mt-2"
                    value={a?.note ?? ""}
                    disabled={locked}
                    placeholder={a?.reason === "other" ? "What happened? (required)" : "Add a note (optional)"}
                    onChange={(e) => setNote(s.nis, e.target.value)}
                  />
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card title="Exam procedure">
        <ul className="divide-y divide-line/70">
          {CHECKLIST.map((c) => (
            <li key={c.key} id={`chk-${c.key}`} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-sm">{c.en}</span>
              <Segmented
                small
                value={payload.checklist[c.key] ?? null}
                disabled={locked}
                options={(["yes", "no", "na"] as const).map((id) => ({ id, label: ANSWER_LABEL_EN[id] }))}
                onChange={(v) => setCheck(c.key, v)}
              />
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Notes during the exam">
        <Textarea value={payload.notes} disabled={locked} placeholder="Incidents, late arrivals, device problems…" onChange={(e) => setField("notes", e.target.value)} className="min-h-24" />
      </Card>

      <Card title="Invigilator signature">
        <SignatureField reportId={initial.id} fileId={initial.signatureFileId} locked={locked} onChange={setSignature} />
      </Card>

      {submitError && <Notice tone="red">{submitError}</Notice>}

      {!locked && (
        <div className="pb-4">
          <Button variant="primary" size="lg" className="w-full" onClick={trySubmit}>
            Submit report
          </Button>
          <p className="mt-2 text-center text-xs text-muted">After you submit, only the exam officer can unlock this report.</p>
          {hasContent && (
            <div className="mt-6 flex flex-col items-center gap-1 border-t border-dashed border-line pt-4">
              <button type="button" onClick={() => setClearing("ask")} className="rounded-lg px-3 py-2 text-sm font-semibold text-accent hover:bg-accent-tint">
                Clear draft and start over
              </button>
              <p className="text-center text-xs text-muted">Not finished yet? This erases what you filled in and marks the duty “Not started” again.</p>
            </div>
          )}
          {clearError && (
            <div className="mt-3">
              <Notice tone="red">{clearError}</Notice>
            </div>
          )}
        </div>
      )}

      {clearing && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal aria-labelledby="clear-title">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 id="clear-title" className="text-lg font-bold">
              Clear this draft?
            </h2>
            <p className="mt-1 text-sm text-muted">
              Attendance, times, checklist answers, notes and your signature for {roomLabel(initial.roomNumber, initial.roomHomeroom)}, session {initial.session} will be erased. The duty goes back to “Not started”. This can&apos;t be undone.
            </p>
            <div className="mt-4 flex gap-2">
              <Button className="flex-1" onClick={() => setClearing(null)} disabled={clearing === "busy"}>
                Keep draft
              </Button>
              <Button variant="danger" className="flex-1" onClick={doClear} disabled={clearing === "busy"}>
                {clearing === "busy" ? "Clearing…" : "Clear draft"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {confirming && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal aria-labelledby="confirm-title">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 id="confirm-title" className="text-lg font-bold">
              Submit this report?
            </h2>
            <p className="mt-1 text-sm text-muted">
              {roomLabel(initial.roomNumber, initial.roomHomeroom)}, session {initial.session}: {present} present, {absent.length} absent. You won&apos;t be able to change it afterwards.
            </p>
            <div className="mt-4 flex gap-2">
              <Button className="flex-1" onClick={() => setConfirming(false)} disabled={submitting}>
                Go back
              </Button>
              <Button variant="primary" className="flex-1" onClick={doSubmit} disabled={submitting}>
                {submitting ? "Submitting…" : "Submit"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
