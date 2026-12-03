import { Button, Card, Chip, Select, Textarea } from "@/components/ui";
import { shortDayLabel } from "@/lib/format";
import type { listCheatingReports } from "@/lib/db/repos/cheating";
import { updateCheatingAction } from "./actions";

const TONE = { new: "red", reviewed: "amber", resolved: "green" } as const;
const LABEL = { new: "New", reviewed: "Reviewed", resolved: "Resolved" } as const;

export type CheatingRow = Awaited<ReturnType<typeof listCheatingReports>>[number];

/** The reports as one compact list; evidence opens from a link in a new tab. */
export function CheatingList({ list }: { list: CheatingRow[] }) {
  return (
    <Card>
      {list.length === 0 ? (
        <p className="text-sm text-muted">No reports yet.</p>
      ) : (
        <ul className="-my-1 divide-y divide-line">
          {list.map((r) => {
            const where = [r.session && `session ${r.session}`, r.roomNumber && `room ${r.roomNumber}`, r.subject].filter(Boolean).join(", ");
            const isPhoto = r.evidenceMime?.startsWith("image/");
            return (
              <li key={r.id} id={`c${r.id}`} className="scroll-mt-20 py-3.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <Chip tone={TONE[r.status]}>{LABEL[r.status]}</Chip>
                  <p className="text-sm font-bold text-ink">
                    {shortDayLabel(r.date)}
                    {where && <span className="font-medium text-muted">, {where}</span>}
                  </p>
                  {r.evidenceFileId && (
                    <a
                      href={`/api/files/${r.evidenceFileId}`}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-primary hover:bg-primary-tint"
                    >
                      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        {isPhoto ? <path d="M4 7h3l2-3h6l2 3h3v13H4zM12 17a4 4 0 100-8 4 4 0 000 8" /> : <path d="M6 3h9l4 4v14H6zM14 3v5h5" />}
                      </svg>
                      {isPhoto ? "View photo" : "Open PDF"}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  )}
                </div>
                <p className="mt-1.5 text-sm whitespace-pre-line text-ink">{r.description}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted">
                    Reported by {r.reporterName}, {r.reporterClass}, NIS {r.reporterNis}
                  </p>
                  <form action={updateCheatingAction} className="flex items-center gap-2">
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="adminNotes" value={r.adminNotes ?? ""} />
                    <Select name="status" defaultValue={r.status} aria-label="Status" className="h-8 w-32 text-[13px]">
                      <option value="new">New</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="resolved">Resolved</option>
                    </Select>
                    <Button size="sm" className="h-8">
                      Save
                    </Button>
                  </form>
                </div>
                {r.adminNotes && <p className="mt-2 rounded-lg bg-canvas px-2.5 py-1.5 text-xs whitespace-pre-line text-ink">Note: {r.adminNotes}</p>}
                <details className="mt-1.5">
                  <summary className="w-fit cursor-pointer list-none text-xs font-semibold text-primary hover:underline">{r.adminNotes ? "Edit note" : "Add a note"}</summary>
                  <form action={updateCheatingAction} className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-start">
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="status" value={r.status} />
                    <Textarea name="adminNotes" defaultValue={r.adminNotes ?? ""} aria-label="Internal notes" placeholder="Only you see these notes" className="min-h-16 text-[13px]" />
                    <Button size="sm" className="shrink-0">
                      Save note
                    </Button>
                  </form>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
