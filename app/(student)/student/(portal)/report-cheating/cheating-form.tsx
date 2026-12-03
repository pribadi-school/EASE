"use client";

import { useActionState, useState, useTransition } from "react";
import { Button, Card, Label, Notice, Select, Textarea } from "@/components/ui";
import { dayLabel } from "@/lib/format";
import { submitCheatingReport, type CheatingState } from "./actions";

const MAX = 4 * 1024 * 1024;

/** Shrinks photos to at most 1600 px (JPEG) in the browser before upload. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.82));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export function CheatingForm(props: { dates: string[]; defaultDate?: string; rooms: number[]; defaultRoom: number; subjects: string[] }) {
  const [state, action, pending] = useActionState<CheatingState, FormData>(submitCheatingReport, {});
  const [fileError, setFileError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [, startTransition] = useTransition();
  const busy = pending || preparing;

  if (state.ok) {
    return (
      <Card>
        <Notice tone="green">Your report was received confidentially. Thank you. The exam officer will look into it.</Notice>
      </Card>
    );
  }

  return (
    <Card>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          // Not a form action: React would clear what the student typed if anything goes wrong.
          e.preventDefault();
          if (busy) return;
          setFileError(null);
          setPreparing(true);
          const fd = new FormData(e.currentTarget);
          try {
            const f = fd.get("evidence");
            if (f instanceof File && f.size > 0) {
              const small = await shrink(f);
              if (small.size > MAX) {
                setFileError("That file is over 4 MB. Choose a smaller one.");
                return;
              }
              fd.set("evidence", small);
            }
            startTransition(() => action(fd));
          } finally {
            setPreparing(false);
          }
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="date">Date</Label>
            <Select id="date" name="date" defaultValue={props.defaultDate}>
              {props.dates.map((d) => (
                <option key={d} value={d}>
                  {dayLabel(d)}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="session">Session</Label>
            <Select id="session" name="session" defaultValue="1">
              <option value="1">Session 1</option>
              <option value="2">Session 2</option>
              <option value="3">Session 3</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="room">Room</Label>
            <Select id="room" name="room" defaultValue={props.defaultRoom}>
              {props.rooms.map((r) => (
                <option key={r} value={r}>
                  Room {r}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="subject">Subject</Label>
            <Select id="subject" name="subject" defaultValue="">
              <option value="">Not sure</option>
              {props.subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <div>
          <Label htmlFor="description">What happened?</Label>
          <Textarea id="description" name="description" required minLength={10} className="min-h-32" placeholder="Describe what you saw, when, and where in the room." />
        </div>
        <div>
          <Label htmlFor="evidence">Evidence (optional)</Label>
          <input id="evidence" name="evidence" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary-tint file:px-3 file:py-2 file:font-semibold file:text-primary" />
          <p className="mt-1 text-xs text-muted">A photo or PDF, up to 4 MB. Photos are made smaller automatically.</p>
        </div>
        {(fileError || state.error) && <Notice tone="red">{fileError ?? state.error}</Notice>}
        <Button variant="danger" size="lg" className="w-full" disabled={busy}>
          {busy ? "Sending…" : "Send report confidentially"}
        </Button>
      </form>
    </Card>
  );
}
