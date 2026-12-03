import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { listRooms } from "@/lib/db/repos/rooms";
import { Button, Card, Chip, Input, Label, PageHeader, Select } from "@/components/ui";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Flash } from "@/components/admin/flash";
import { deleteRoomAction, saveRoomAction } from "./actions";

export default async function RoomsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const rooms = await listRooms(getDb());
  const editing = sp.edit ? rooms.find((r) => r.id === Number(sp.edit)) : undefined;

  return (
    <>
      <PageHeader
        title="Exam rooms"
        subtitle="Rooms 1–5 are for girls (Putri), the rest for boys (Putra). Each student keeps the same room all week."
        actions={
          <Link href="/admin/rooms?add=1">
            <Button variant="primary">Add room</Button>
          </Link>
        }
      />
      <Flash msg={sp.msg} err={sp.err} />
      {(editing || sp.add) && (
        <Card title={editing ? `Edit room ${editing.number}` : "Add room"} className="mb-5">
          <form action={saveRoomAction} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <div>
              <Label htmlFor="number">Number</Label>
              <Input id="number" name="number" type="number" min={1} defaultValue={editing?.number} required />
            </div>
            <div>
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" defaultValue={editing?.name} placeholder="Ruang 1" />
            </div>
            <div>
              <Label htmlFor="capacity">Capacity</Label>
              <Input id="capacity" name="capacity" type="number" min={1} defaultValue={editing?.capacity} required />
            </div>
            <div>
              <Label htmlFor="homeroomClass">Homeroom</Label>
              <Input id="homeroomClass" name="homeroomClass" defaultValue={editing?.homeroomClass} placeholder="7A" required />
            </div>
            <div>
              <Label htmlFor="gender">Students</Label>
              <Select id="gender" name="gender" defaultValue={editing?.gender ?? "PUTRI"}>
                <option value="PUTRI">Putri (girls)</option>
                <option value="PUTRA">Putra (boys)</option>
              </Select>
            </div>
            <div className="flex gap-2 sm:col-span-3 lg:col-span-5">
              <Button variant="primary">Save</Button>
              <Link href="/admin/rooms">
                <Button type="button">Cancel</Button>
              </Link>
            </div>
          </form>
        </Card>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rooms.map((r) => {
          const n = Number(r.studentCount);
          return (
            <Card key={r.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-muted">{r.name}</p>
                  <p className="text-lg font-bold">Room {r.number}</p>
                </div>
                <Chip tone={r.gender === "PUTRI" ? "red" : "blue"}>{r.gender === "PUTRI" ? "Putri" : "Putra"}</Chip>
              </div>
              <p className="mt-2 text-sm text-muted">
                Homeroom {r.homeroomClass} · {n} / {r.capacity} students
              </p>
              <div className="mt-2 h-1.5 rounded-full bg-canvas">
                <div className="h-1.5 rounded-full bg-primary" style={{ width: `${Math.min(100, Math.round((n / r.capacity) * 100))}%` }} />
              </div>
              <div className="mt-3 flex gap-1">
                <Link href={`/admin/participants?room=${r.id}`}>
                  <Button size="sm" variant="ghost">
                    Students
                  </Button>
                </Link>
                <Link href={`/admin/rooms?edit=${r.id}`}>
                  <Button size="sm" variant="ghost">
                    Edit
                  </Button>
                </Link>
                <form action={deleteRoomAction}>
                  <input type="hidden" name="id" value={r.id} />
                  <ConfirmButton size="sm" variant="ghost" className="text-accent" message={`Delete room ${r.number}?`}>
                    Delete
                  </ConfirmButton>
                </form>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
