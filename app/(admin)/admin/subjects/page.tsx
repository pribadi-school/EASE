import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { listSubjects } from "@/lib/db/repos/subjects";
import { Button, Card, Chip, Input, Label, PageHeader, Select } from "@/components/ui";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Flash } from "@/components/admin/flash";
import { deleteSubjectAction, saveSubjectAction } from "./actions";

export default async function SubjectsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const list = await listSubjects(getDb());
  const editing = sp.edit ? list.find((s) => s.id === Number(sp.edit)) : undefined;

  return (
    <>
      <PageHeader
        title="Subjects"
        subtitle="Created automatically from the schedule import. Arabic is SMP only, Arabic/Turkish is SMA only."
        actions={
          <Link href="/admin/subjects?add=1">
            <Button variant="primary">Add subject</Button>
          </Link>
        }
      />
      <Flash msg={sp.msg} err={sp.err} />
      {(editing || sp.add) && (
        <Card title={editing ? `Edit ${editing.name}` : "Add subject"} className="mb-5">
          <form action={saveSubjectAction} className="grid items-end gap-3 sm:grid-cols-[1fr_200px_auto]">
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div>
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" defaultValue={editing?.name} required />
            </div>
            <div>
              <Label htmlFor="level">Level</Label>
              <Select id="level" name="level" defaultValue={editing?.level ?? ""}>
                <option value="">SMP and SMA</option>
                <option value="SMP">SMP only</option>
                <option value="SMA">SMA only</option>
              </Select>
            </div>
            <div className="flex gap-2">
              <Button variant="primary">Save</Button>
              <Link href="/admin/subjects">
                <Button type="button">Cancel</Button>
              </Link>
            </div>
          </form>
        </Card>
      )}
      <Card>
        <ul className="divide-y divide-line">
          {list.map((s, i) => (
            <li key={s.id} className="flex items-center justify-between gap-2 py-2">
              <div className="flex items-center gap-2">
                <span className="w-6 shrink-0 text-right text-xs font-semibold text-muted tabular-nums">{i + 1}.</span>
                <span className="text-sm font-medium">{s.name}</span>
                {s.level && <Chip tone="blue">{s.level} only</Chip>}
                <span className="text-xs text-muted">{Number(s.entries)} timetable slots</span>
              </div>
              <div className="flex gap-1">
                <Link href={`/admin/subjects?edit=${s.id}`}>
                  <Button size="sm" variant="ghost">
                    Edit
                  </Button>
                </Link>
                <form action={deleteSubjectAction}>
                  <input type="hidden" name="id" value={s.id} />
                  <ConfirmButton size="sm" variant="ghost" className="text-accent" message={`Delete ${s.name}?

Its timetable entries, exam information and pointer link are deleted too. Reports already submitted don't change.`}>
                    Delete
                  </ConfirmButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
