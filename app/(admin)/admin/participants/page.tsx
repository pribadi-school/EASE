import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { findStudentById, listStudents } from "@/lib/db/repos/students";
import { listRooms } from "@/lib/db/repos/rooms";
import { Button, Card, Chip, Input, Label, PageHeader, Select } from "@/components/ui";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Flash } from "@/components/admin/flash";
import { deleteStudentAction, saveStudentAction } from "./actions";

export default async function ParticipantsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const db = getDb();
  const rooms = await listRooms(db);
  const roomFilter = Number(sp.room) || undefined;
  const list = await listStudents(db, { q: sp.q, roomId: roomFilter });
  const editing = sp.edit ? await findStudentById(db, Number(sp.edit)) : null;
  const showForm = Boolean(editing || sp.add);

  return (
    <>
      <PageHeader
        title="Participants"
        subtitle={`${list.length} student${list.length === 1 ? "" : "s"}${roomFilter ? " in this room" : ""}`}
        actions={
          <Link href="/admin/participants?add=1">
            <Button variant="primary">Add participant</Button>
          </Link>
        }
      />
      <Flash msg={sp.msg} err={sp.err} />

      {showForm && (
        <Card title={editing ? `Edit ${editing.name}` : "Add participant"} className="mb-5">
          <form action={saveStudentAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div>
              <Label htmlFor="nis">NIS</Label>
              <Input id="nis" name="nis" defaultValue={editing?.nis} required inputMode="numeric" />
            </div>
            <div className="lg:col-span-2">
              <Label htmlFor="name">Full name</Label>
              <Input id="name" name="name" defaultValue={editing?.name} required />
            </div>
            <div>
              <Label htmlFor="className">Class</Label>
              <Input id="className" name="className" defaultValue={editing?.className} placeholder="9A" required />
            </div>
            <div>
              <Label htmlFor="roomId">Exam room</Label>
              <Select id="roomId" name="roomId" defaultValue={editing?.roomId ?? ""}>
                <option value="">No room</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Room {r.number} · {r.gender === "PUTRI" ? "Putri" : "Putra"}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="email">School email</Label>
              <Input id="email" name="email" type="email" defaultValue={editing?.email ?? ""} placeholder="name@pribadidepok.sch.id" />
            </div>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
              <Button variant="primary">Save</Button>
              <Link href="/admin/participants">
                <Button type="button">Cancel</Button>
              </Link>
            </div>
          </form>
        </Card>
      )}

      <Card>
        <form className="mb-4 flex flex-wrap gap-2">
          <Input name="q" defaultValue={sp.q} placeholder="Search name, NIS or email" className="max-w-xs" />
          <Select name="room" defaultValue={sp.room ?? ""} className="max-w-[180px]">
            <option value="">All rooms</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                Room {r.number}
              </option>
            ))}
          </Select>
          <Button>Filter</Button>
        </form>
        <div className="-mx-4 overflow-x-auto sm:mx-0">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted">
                <th className="px-3 py-2 font-semibold">NIS</th>
                <th className="px-3 py-2 font-semibold">Name</th>
                <th className="px-3 py-2 font-semibold">Class</th>
                <th className="px-3 py-2 font-semibold">Room</th>
                <th className="px-3 py-2 font-semibold">Email</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id} className="border-b border-line/70 last:border-0">
                  <td className="px-3 py-2 font-mono text-xs">{s.nis}</td>
                  <td className="px-3 py-2 font-medium">{s.name}</td>
                  <td className="px-3 py-2">
                    <Chip tone={s.level === "SMA" ? "blue" : "grey"}>{s.className}</Chip>
                  </td>
                  <td className="px-3 py-2">{s.roomNumber ?? "—"}</td>
                  <td className="px-3 py-2 text-muted">{s.email ?? "—"}</td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1">
                      <Link href={`/admin/participants?edit=${s.id}`}>
                        <Button size="sm" variant="ghost">
                          Edit
                        </Button>
                      </Link>
                      <form action={deleteStudentAction}>
                        <input type="hidden" name="id" value={s.id} />
                        <ConfirmButton size="sm" variant="ghost" className="text-accent" message={`Delete ${s.name}?

They are removed from the participant list, their room and the student sign-in. Their attendance in submitted reports is kept as a record.`}>
                          Delete
                        </ConfirmButton>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {list.length === 0 && <p className="py-6 text-center text-sm text-muted">No participants match. Import the student list or add one.</p>}
        </div>
      </Card>
    </>
  );
}
