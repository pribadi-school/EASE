"use client";

import { useActionState, useState, useTransition } from "react";
import { Button, Card, Input, Label, Notice, Select } from "@/components/ui";
import { runImport, type ImportState } from "./actions";

const KINDS = [
  { id: "students-workbook", label: "Student workbook (.xlsx, one tab per room)", accept: ".xlsx", hint: "Tabs named like “1-22-7A PUTRI” with NO. / NIS / NAMES / CLASS. Replaces the participant list and rooms." },
  { id: "students-csv", label: "Students list (.xlsx or .csv: room, nis, name, class, email)", accept: ".xlsx,.csv", hint: "One sheet with the columns room, nis, name, class and (optional) email. Adds or updates students; nobody is removed." },
  {
    id: "student-emails",
    label: "Student emails (Google Admin Console export, or name + email)",
    accept: ".xlsx,.csv",
    hint: "The “Download users” CSV from admin.google.com as it is, or a sheet with name and email (one tab per class, named like 7A, or a class column). Emails are matched to students by name, inside the class when the file says it. Only emails change. The file holds student data: delete it after the import.",
  },
  { id: "rooms-csv", label: "Rooms (.xlsx or .csv: number, capacity, homeroom, gender)", accept: ".xlsx,.csv", hint: "One sheet with the columns number, capacity, homeroom and gender (PUTRI or PUTRA)." },
  { id: "supervisors", label: "Invigilators (.xlsx or .csv: Invigilator name, Gender)", accept: ".xlsx,.csv", hint: "Gender is F or M." },
  { id: "schedule", label: "Exam schedule (.xlsx or .csv)", accept: ".xlsx,.csv", hint: "The original “Schedule” layout (Grade 7 … Grade 12 columns, one row per time block), or a clean sheet: date, session, grade, subject, start, end. Replaces the whole timetable; exam days that are no longer used are removed." },
] as const;

type KindId = (typeof KINDS)[number]["id"];

export function ImportForm({ only }: { only?: KindId[] }) {
  const kinds = only ? KINDS.filter((k) => only.includes(k.id)) : KINDS;
  const [kind, setKind] = useState<string>(kinds[0].id);
  const [state, action, pending] = useActionState<ImportState, FormData>(runImport, { stage: "idle" });
  // The chosen file lives in state: React resets form fields after an action,
  // and Import must send exactly the file that was previewed.
  const [file, setFile] = useState<File | null>(null);
  const [link, setLink] = useState("");
  const [previewed, setPreviewed] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const trimmed = link.trim();
  const sourceKey = trimmed ? `link:${trimmed}` : file ? `file:${file.name}:${file.size}:${file.lastModified}` : "";
  const send = (mode: "preview" | "commit") => {
    if (!sourceKey) return;
    const fd = new FormData();
    fd.set("kind", kind);
    fd.set("mode", mode);
    if (trimmed) fd.set("link", trimmed);
    else if (file) fd.set("file", file);
    if (mode === "preview") setPreviewed(`${kind}|${sourceKey}`);
    startTransition(() => action(fd));
  };
  const meta = kinds.find((k) => k.id === kind)!;
  const blocked = (state.errors?.length ?? 0) > 0;
  const previewMatches = state.stage === "preview" && state.kind === kind && !blocked && previewed === `${kind}|${sourceKey}`;

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        send((e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "commit" ? "commit" : "preview");
      }}
    >
      <Card title="1. Choose the data">
        <div className="grid gap-3 sm:grid-cols-2">
          {kinds.length > 1 && (
            <div className="sm:col-span-2">
              <Label htmlFor="kind">What are you importing?</Label>
              <Select
                id="kind"
                name="kind"
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value);
                  setPreviewed(null);
                }}
              >
                {kinds.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <div className="text-xs text-muted sm:col-span-2">
            <p>{meta.hint}</p>
            <a href={`/api/templates/${kind}`} className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-primary-tint px-3 py-1.5 text-[13px] font-semibold text-primary hover:bg-[#d6eafa]">
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
              </svg>
              Download the template for this import (.xlsx)
            </a>
          </div>
          <div>
            <Label htmlFor="file">Upload a file</Label>
            <input
              id="file"
              name="file"
              type="file"
              accept={meta.accept}
              disabled={Boolean(trimmed)}
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setPreviewed(null);
              }}
              className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary-tint file:px-3 file:py-2 file:font-semibold file:text-primary disabled:opacity-50"
            />
          </div>
          <div>
            <Label htmlFor="link">Or paste a Google Sheets / Drive link</Label>
            <Input
              id="link"
              name="link"
              type="url"
              inputMode="url"
              value={link}
              placeholder="https://docs.google.com/spreadsheets/d/…"
              onChange={(e) => {
                setLink(e.target.value);
                setPreviewed(null);
              }}
            />
            <p className="mt-1 text-xs text-muted">The file must be shared as “Anyone with the link” (Viewer).</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button name="mode" value="preview" disabled={pending || !sourceKey}>
            {pending ? "Reading…" : "Preview"}
          </Button>
          {previewMatches && (
            <Button name="mode" value="commit" variant="primary" disabled={pending}>
              Import {state.fileName}
            </Button>
          )}
        </div>
      </Card>

      {state.stage === "done" && <Notice tone="green">{state.message}</Notice>}

      {(state.errors?.length ?? 0) > 0 && (
        <Card title="Fix these before importing">
          <ul className="space-y-1 text-sm text-[#8e1b1b]">
            {state.errors!.map((e, i) => (
              <li key={i}>
                {e.sheet ? `${e.sheet}: ` : ""}
                {e.message}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {state.stage === "preview" && (
        <Card title="2. Check the preview">
          <ul className="mb-3 list-disc pl-5 text-sm">
            {state.summary?.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          {(state.warnings?.length ?? 0) > 0 && (
            <div className="mb-3 space-y-1">
              {state.warnings!.map((w, i) => (
                <Notice key={i} tone="amber">
                  {w.sheet ? `${w.sheet}: ` : ""}
                  {w.message}
                </Notice>
              ))}
            </div>
          )}
          {state.sample && state.sample.rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-muted">
                    {state.sample.head.map((h) => (
                      <th key={h} className="px-2 py-1.5 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {state.sample.rows.map((r, i) => (
                    <tr key={i} className="border-b border-line/60">
                      {r.map((c, j) => (
                        <td key={j} className="px-2 py-1.5">
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-muted">First rows shown. Nothing is saved until you press Import.</p>
            </div>
          )}
        </Card>
      )}
    </form>
  );
}
