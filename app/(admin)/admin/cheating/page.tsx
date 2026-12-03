import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { listCheatingReports } from "@/lib/db/repos/cheating";
import { Button, Card, Chip, Label, PageHeader, Select, Textarea } from "@/components/ui";
import { Flash } from "@/components/admin/flash";
import { dayLabel } from "@/lib/format";
import { updateCheatingAction } from "./actions";

const TONE = { new: "red", reviewed: "amber", resolved: "green" } as const;
const LABEL = { new: "New", reviewed: "Reviewed", resolved: "Resolved" } as const;

export default async function CheatingInbox({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const list = await listCheatingReports(getDb());
  const open = list.filter((r) => r.status === "new").length;
  return (
    <>
      <PageHeader title="Cheating reports" subtitle={`${open} new · ${list.length} in total. Reporters are shown only here, to you.`} />
      <Flash msg={sp.msg} err={sp.err} />
      <div className="space-y-4">
        {list.map((r) => (
          <Card
            key={r.id}
            title={
              <span id={`c${r.id}`}>
                {dayLabel(r.date)}
                {r.session ? ` · Session ${r.session}` : ""}
                {r.roomNumber ? ` · Room ${r.roomNumber}` : ""}
                {r.subject ? ` · ${r.subject}` : ""}
              </span>
            }
            action={<Chip tone={TONE[r.status]}>{LABEL[r.status]}</Chip>}
          >
            <p className="text-sm whitespace-pre-line">{r.description}</p>
            {r.evidenceFileId && (
              <div className="mt-3">
                {r.evidenceMime?.startsWith("image/") ? (
                  <a href={`/api/files/${r.evidenceFileId}`} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/files/${r.evidenceFileId}`} alt="Evidence" className="max-h-56 rounded-xl border border-line" />
                  </a>
                ) : (
                  <a href={`/api/files/${r.evidenceFileId}`} target="_blank" rel="noreferrer" className="text-sm font-semibold text-primary">
                    Open evidence (PDF)
                  </a>
                )}
              </div>
            )}
            <p className="mt-3 text-xs text-muted">
              Reported by {r.reporterName} ({r.reporterClass}, NIS {r.reporterNis}) — confidential
            </p>
            <form action={updateCheatingAction} className="mt-3 grid gap-2 rounded-xl bg-canvas p-3 sm:grid-cols-[160px_1fr_auto] sm:items-end">
              <input type="hidden" name="id" value={r.id} />
              <div>
                <Label>Status</Label>
                <Select name="status" defaultValue={r.status}>
                  <option value="new">New</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="resolved">Resolved</option>
                </Select>
              </div>
              <div>
                <Label>Internal notes</Label>
                <Textarea name="adminNotes" defaultValue={r.adminNotes ?? ""} className="min-h-10" />
              </div>
              <Button variant="primary">Save</Button>
            </form>
          </Card>
        ))}
        {list.length === 0 && (
          <Card>
            <p className="text-sm text-muted">No reports yet.</p>
          </Card>
        )}
      </div>
    </>
  );
}
