"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cn } from "@/components/ui";
import { saveAssignmentAction } from "./actions";

export interface CellOption {
  id: number;
  name: string;
  count: number;
  busyElsewhere: boolean;
}

export function RosterCell(props: { sessionId: number; roomId: number; current: number | null; options: CellOption[]; locked: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState(props.current ? String(props.current) : "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div>
      <select
        aria-label="Invigilator"
        value={value}
        disabled={pending || props.locked}
        onChange={(e) => {
          const next = e.target.value;
          const prev = value;
          setValue(next);
          setError(null);
          start(async () => {
            const res = await saveAssignmentAction(props.sessionId, props.roomId, next ? Number(next) : null);
            if (!res.ok) {
              setValue(prev);
              setError(res.message);
            } else router.refresh();
          });
        }}
        className={cn(
          "h-9 w-full rounded-lg border px-2 text-[13px]",
          value ? "border-line bg-white" : "border-dashed border-warning/60 bg-warning-tint/50 text-[#7a4a00]",
          props.locked && "opacity-70",
        )}
      >
        <option value="">— Choose —</option>
        {props.options.map((o) => (
          <option key={o.id} value={o.id} disabled={o.busyElsewhere && String(o.id) !== value}>
            {o.name} ({o.count}){o.busyElsewhere && String(o.id) !== value ? " · busy" : ""}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-xs text-accent">{error}</p>}
    </div>
  );
}
