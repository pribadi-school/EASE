import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { dutyCounts, listSupervisors } from "@/lib/db/repos/supervisors";
import { Button, Card, Chip, Input, Label, PageHeader, Select } from "@/components/ui";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Flash } from "@/components/admin/flash";
import { deleteSupervisorAction, saveEmailsAction, saveSupervisorAction } from "./actions";

export default async function SupervisorsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const db = getDb();
  const [list, duties] = await Promise.all([listSupervisors(db), dutyCounts(db)]);
  const editing = sp.edit ? list.find((s) => s.id === Number(sp.edit)) : undefined;
  const groups = [
    { g: "F" as const, title: "Female invigilators · girls' rooms (Putri)" },
    { g: "M" as const, title: "Male invigilators · boys' rooms (Putra)" },
  ];

  return (
    <>
      <PageHeader
        title="Invigilators"
        subtitle={`${list.filter((s) => s.isActive).length} active. Female invigilators take Putri rooms, male invigilators take Putra rooms.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/invigilators?emails=1">
              <Button>School emails</Button>
            </Link>
            <Link href="/admin/invigilators?add=1">
              <Button variant="primary">Add invigilator</Button>
            </Link>
          </div>
        }
      />
      <Flash msg={sp.msg} err={sp.err} />
      {(editing || sp.add) && (
        <Card title={editing ? `Edit ${editing.name}` : "Add invigilator"} className="mb-5">
          <form action={saveSupervisorAction} className="grid items-end gap-3 sm:grid-cols-[1fr_180px_auto]">
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div>
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" defaultValue={editing?.name} required />
            </div>
            <div>
              <Label htmlFor="gender">Gender</Label>
              <Select id="gender" name="gender" defaultValue={editing?.gender ?? "F"}>
                <option value="F">Female (F)</option>
                <option value="M">Male (M)</option>
              </Select>
            </div>
            <label className="flex h-10 items-center gap-2 text-sm">
              <input type="checkbox" name="isActive" defaultChecked={editing?.isActive ?? true} className="size-4 accent-[var(--color-primary)]" />
              Active
            </label>
            <div className="flex gap-2 sm:col-span-3">
              <Button variant="primary">Save</Button>
              <Link href="/admin/invigilators">
                <Button type="button">Cancel</Button>
              </Link>
            </div>
          </form>
        </Card>
      )}
      {sp.emails && (
        <Card title={`School emails for Synapse sign-in (${list.filter((s) => s.email).length} of ${list.length} linked)`} className="mb-5">
          <p className="mb-3 text-sm text-muted">
            Type each invigilator&apos;s school email. They can then press “Sign in with Synapse” and see their own duties. Leave a box empty to unlink.
          </p>
          <form action={saveEmailsAction}>
            <div className="grid gap-x-6 gap-y-2 xl:grid-cols-2">
              {list.map((s) => (
                <div key={s.id} className="grid items-center gap-1 sm:grid-cols-[1fr_1.2fr] sm:gap-3">
                  <label htmlFor={`email_${s.id}`} className="text-sm font-medium">
                    {s.name}
                  </label>
                  <Input id={`email_${s.id}`} name={`email_${s.id}`} type="email" defaultValue={s.email ?? ""} placeholder="name@pribadidepok.sch.id" autoComplete="off" />
                </div>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <Button variant="primary">Save emails</Button>
              <Link href="/admin/invigilators">
                <Button type="button">Close</Button>
              </Link>
            </div>
          </form>
        </Card>
      )}
      <div className="grid gap-5 xl:grid-cols-2">
        {groups.map(({ g, title }) => (
          <Card key={g} title={title}>
            <ul className="divide-y divide-line">
              {list
                .filter((s) => s.gender === g)
                .map((s, i) => (
                  <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                    <div className="flex items-baseline gap-2">
                      <span className="w-6 shrink-0 text-right text-xs font-semibold text-muted tabular-nums">{i + 1}.</span>
                      <div>
                        <p className="text-sm font-medium">{s.name}</p>
                        <p className="text-xs text-muted">
                          {duties.get(s.id) ?? 0} dut{(duties.get(s.id) ?? 0) === 1 ? "y" : "ies"}
                          {!s.isActive && " · inactive"}
                          {s.email && ` · ${s.email}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {!s.isActive && <Chip>Inactive</Chip>}
                      <Link href={`/admin/invigilators?edit=${s.id}`}>
                        <Button size="sm" variant="ghost">
                          Edit
                        </Button>
                      </Link>
                      <form action={deleteSupervisorAction}>
                        <input type="hidden" name="id" value={s.id} />
                        <ConfirmButton size="sm" variant="ghost" className="text-accent" message={`Delete ${s.name}?

Their room and corridor duties are removed from the roster (those rooms will need another invigilator). Exam reports they already wrote are kept as records.`}>
                          Delete
                        </ConfirmButton>
                      </form>
                    </div>
                  </li>
                ))}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}
