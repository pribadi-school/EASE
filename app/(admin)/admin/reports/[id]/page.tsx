import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getReport } from "@/lib/db/repos/reports";
import { auditFor } from "@/lib/db/repos/audit";
import { listSupervisors } from "@/lib/db/repos/supervisors";
import { CHECKLIST, ANSWER_LABEL_EN } from "@/lib/checklist";
import { Button, Card, Chip, PageHeader } from "@/components/ui";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Flash } from "@/components/admin/flash";
import { dayLabel } from "@/lib/format";
import { unlockReportAction } from "./actions";

const REASON = { sick: "Sick", permission: "Permission", no_info: "No information", other: "Other" } as const;
const wib = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
const fromUtc = (s: string) => wib.format(new Date(`${s.replace(" ", "T")}Z`));

export default async function ReportView({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const id = Number((await params).id);
  const sp = await searchParams;
  const db = getDb();
  const r = await getReport(db, id).catch(() => null);
  if (!r) notFound();
  const [audit, sups] = await Promise.all([auditFor(db, "exam_report", id), listSupervisors(db, { includeDeleted: true })]);
  const supName = new Map(sups.map((x) => [x.id, x.name]));
  const who = (role: string, actorId: number | null) => (role === "supervisor" && actorId ? (supName.get(actorId) ?? "invigilator") : role === "admin" ? "Exam officer" : role);
  const students = r.participants.flatMap((g) => g.students);
  const absent = students.filter((s) => r.attendance[s.nis]?.status === "absent");
  const present = students.filter((s) => r.attendance[s.nis]?.status === "present").length;

  return (
    <>
      <PageHeader
        title={`Room ${r.roomNumber} · Session ${r.session}`}
        subtitle={`${dayLabel(r.date)} · ${r.supervisorName}`}
        actions={
          <>
            <a href={`/api/pdf/report/${r.id}?type=berita`}>
              <Button>Berita acara PDF</Button>
            </a>
            <a href={`/api/pdf/report/${r.id}?type=hadir`}>
              <Button>Attendance PDF</Button>
            </a>
            <a href={`/api/pdf/report/${r.id}?type=both`}>
              <Button>Both PDFs</Button>
            </a>
            {r.status === "submitted" && (
              <form action={unlockReportAction}>
                <input type="hidden" name="id" value={r.id} />
                <ConfirmButton variant="danger" message="Unlock this report so the invigilator can change it? They will need to submit it again.">
                  Unlock
                </ConfirmButton>
              </form>
            )}
          </>
        }
      />
      <Flash msg={sp.msg} err={sp.err} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Chip tone={r.status === "submitted" ? "green" : "amber"}>{r.status === "submitted" ? `Submitted ${r.submittedAt ? fromUtc(r.submittedAt) : ""}` : "Draft"}</Chip>
        <Chip>
          {present} present · {absent.length} absent · {students.length} registered
        </Chip>
        {r.unlockedCount > 0 && <Chip tone="red">Unlocked {r.unlockedCount}×</Chip>}
        <Link href={`/admin/submissions?day=${r.date}`} className="text-sm font-semibold text-primary">
          ← Back to submissions
        </Link>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <Card title="Attendance">
            {r.participants.map((g) => (
              <div key={`${g.subject}-${g.end}`} className="mb-4">
                <p className="mb-1 rounded-lg bg-primary-tint px-2.5 py-1.5 text-xs font-bold text-[#14527f]">
                  Grade {g.grades.join(", ")} · {g.subject} · {g.start}–{g.end}
                </p>
                <ul className="divide-y divide-line/60 text-sm">
                  {g.students.map((s) => {
                    const a = r.attendance[s.nis];
                    return (
                      <li key={s.nis} className="flex items-center justify-between gap-2 py-1.5">
                        <span>
                          {s.name} <span className="text-xs text-muted">· {s.className}</span>
                        </span>
                        {a?.status === "present" ? <Chip tone="green">Present</Chip> : a?.status === "absent" ? <Chip tone="red">Absent{a.reason ? ` · ${REASON[a.reason]}` : ""}</Chip> : <Chip>Not marked</Chip>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </Card>
          {absent.length > 0 && (
            <Card title="Absent students">
              <ul className="space-y-1.5 text-sm">
                {absent.map((s) => (
                  <li key={s.nis}>
                    <span className="font-semibold">{s.name}</span> ({s.className}) — {r.attendance[s.nis]?.reason ? REASON[r.attendance[s.nis]!.reason!] : "no reason"}
                    {r.attendance[s.nis]?.note ? `: ${r.attendance[s.nis]!.note}` : ""}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
        <div className="space-y-5">
          <Card title="Details">
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt className="text-muted">Actual start</dt>
              <dd className="font-semibold">{r.actualStart ?? "—"}</dd>
              <dt className="text-muted">Actual end</dt>
              <dd className="font-semibold">{r.actualEnd ?? "—"}</dd>
            </dl>
          </Card>
          <Card title="Procedure checklist">
            <ul className="space-y-1.5 text-sm">
              {CHECKLIST.map((c) => {
                const v = r.checklist[c.key];
                return (
                  <li key={c.key} className="flex items-start justify-between gap-3">
                    <span>{c.en}</span>
                    <Chip tone={v === "yes" ? "green" : v === "no" ? "red" : "grey"}>{v ? ANSWER_LABEL_EN[v] : "—"}</Chip>
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card title="Notes">
            <p className="text-sm whitespace-pre-line">{r.notes || "—"}</p>
          </Card>
          <Card title="Signature">
            {r.signatureFileId ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/files/${r.signatureFileId}`} alt="Invigilator signature" className="h-24 w-full rounded-lg border border-line object-contain" />
            ) : (
              <p className="text-sm text-muted">Not signed yet.</p>
            )}
          </Card>
          <Card title="Activity">
            <ul className="max-h-64 space-y-1 overflow-y-auto text-xs">
              {audit.map((a) => (
                <li key={a.id} className="flex justify-between gap-2">
                  <span>
                    {a.action.replace("report.", "")} · {who(a.actorRole, a.actorId)}
                    {a.ip ? ` · ${a.ip}` : ""}
                  </span>
                  <span className="shrink-0 text-muted">{fromUtc(a.createdAt)}</span>
                </li>
              ))}
              {audit.length === 0 && <li className="text-muted">No activity yet.</li>}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
