import { requireAdmin } from "@/lib/auth/guards";
import { getDb } from "@/lib/db/client";
import { getSettings } from "@/lib/db/repos/settings";
import { listAdmins } from "@/lib/db/repos/access";
import { listDays } from "@/lib/db/repos/timetable";
import { Button, Card, Input, Label, PageHeader } from "@/components/ui";
import { Flash } from "@/components/admin/flash";
import { ScrollTo } from "@/components/admin/scroll-to";
import { dayLabel } from "@/lib/format";
import { ImportForm } from "../import/import-form";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { addAdminAction, changePasswordAction, removeAdminAction, saveDatesAction, saveSettingsAction, shiftWeekAction } from "./actions";

const FIELDS: { key: string; label: string; hint?: string }[] = [
  { key: "exam_officer_name", label: "Exam Officer / Head of EASE", hint: "Printed in the left signature block of both PDFs, e.g. “Muhammad Dhzuhri Agistian, S.Pd.”" },
  { key: "exam_officer_title", label: "Signature title", hint: "Line above the name, e.g. “Exam Officer / Kepala EASE”" },
  { key: "exam_period_name", label: "Exam period", hint: "e.g. EASE 1. Shown on every page, the exam card and the PDFs" },
  { key: "semester", label: "Semester" },
  { key: "academic_year", label: "Academic year", hint: "e.g. 2026/2027" },
  { key: "wordmark_small", label: "Letterhead: small line beside the logo", hint: "e.g. SD-SMP-SMA" },
  { key: "wordmark_big", label: "Letterhead: large red name beside the logo", hint: "e.g. PRIBADI" },
  { key: "school_name", label: "School name (sign-in pages)" },
  { key: "foundation_name", label: "Foundation name (letterhead)", hint: "Bold, top right of every PDF" },
  { key: "letterhead_address", label: "Address" },
  { key: "letterhead_phone", label: "Telephone" },
  { key: "letterhead_email", label: "Email" },
  { key: "letterhead_website", label: "Website" },
  { key: "footer_tagline", label: "Footer tagline", hint: "White text on the red band at the bottom of every PDF" },
  { key: "signing_city", label: "Signing city", hint: "Shown as “Depok, 9 Desember 2026”" },
];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const db = getDb();
  const [s, days, admins] = await Promise.all([getSettings(db), listDays(db), listAdmins(db)]);
  const fileInput = "text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary-tint file:px-3 file:py-2 file:font-semibold file:text-primary";

  return (
    <>
      <PageHeader title="Settings" subtitle="Exam dates, the schedule, the printed reports, the admins and the admin password." />
      {/* A message belongs to the section whose form was submitted, so it is shown there. */}
      {sp.at && <ScrollTo id={sp.at} />}

      <section id="dates" className="mb-8 scroll-mt-4 space-y-4">
        <h2 className="text-lg font-bold">Exam dates and schedule</h2>
        {sp.at === "dates" && <Flash msg={sp.msg} err={sp.err} />}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Change the dates">
            <form action={saveDatesAction} className="space-y-2">
              {days.map((d) => (
                <div key={d.id} className="grid grid-cols-[1fr_170px] items-center gap-3">
                  <label htmlFor={`day_${d.id}`} className="text-sm font-semibold">
                    {dayLabel(d.date)}
                  </label>
                  <Input id={`day_${d.id}`} name={`day_${d.id}`} type="date" defaultValue={d.date} required />
                </div>
              ))}
              {days.length === 0 && <p className="text-sm text-muted">No exam days yet. Upload a schedule below.</p>}
              {days.length > 0 && (
                <div className="pt-2">
                  <Button variant="primary">Save dates</Button>
                  <p className="mt-2 text-xs text-muted">The day name (Monday, Tuesday…) follows the date. The timetable, duty roster and reports move with each day.</p>
                </div>
              )}
            </form>
          </Card>
          <Card title="Move the whole week">
            <form action={shiftWeekAction} className="space-y-3">
              <div>
                <Label htmlFor="firstDay">New first exam day</Label>
                <Input id="firstDay" name="firstDay" type="date" defaultValue={days[0]?.date} className="max-w-[200px]" required />
              </div>
              <p className="text-xs text-muted">Every exam day moves by the same amount, so the gaps between days stay the same.</p>
              <Button disabled={days.length === 0}>Move the week</Button>
            </form>
          </Card>
        </div>
        <div>
          <h3 className="mb-2 text-base font-bold">Upload a new schedule</h3>
          <ImportForm only={["schedule"]} />
        </div>
      </section>

      <section id="printed" className="mb-8 scroll-mt-4">
        <h2 className="mb-3 text-lg font-bold">Printed reports</h2>
        {sp.at === "printed" && <Flash msg={sp.msg} err={sp.err} />}
        <form action={saveSettingsAction}>
          <Card>
            <div className="grid gap-4 md:grid-cols-2">
              {FIELDS.map((f) => (
                <div key={f.key}>
                  <Label htmlFor={f.key}>{f.label}</Label>
                  <Input id={f.key} name={f.key} defaultValue={s[f.key as keyof typeof s]} />
                  {f.hint && <p className="mt-1 text-xs text-muted">{f.hint}</p>}
                </div>
              ))}
              <div>
                <Label htmlFor="logo">Logo for the letterhead (PNG or JPG)</Label>
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.logo_file_id ? `/api/files/${s.logo_file_id}` : "/logo-pribadi.png"} alt="Current logo" className="size-12 rounded-lg border border-line object-contain" />
                  <input id="logo" name="logo" type="file" accept="image/png,image/jpeg" className={fileInput} />
                </div>
                <p className="mt-1 text-xs text-muted">Leave empty to keep the current logo.</p>
              </div>
            </div>
            <div className="mt-5">
              <Button variant="primary">Save settings</Button>
            </div>
          </Card>
        </form>
      </section>

      <section id="admins" className="mb-8 scroll-mt-4">
        <h2 className="mb-3 text-lg font-bold">Admins (Synapse sign-in)</h2>
        {sp.at === "admins" && <Flash msg={sp.msg} err={sp.err} />}
        <Card>
          <p className="mb-3 text-sm text-muted">Only these school emails become admin when they use “Sign in with Synapse”. The admin password below keeps working.</p>
          <ul className="mb-4 max-w-xl divide-y divide-line">
            {admins.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-2 py-2 text-sm font-medium">
                <span className="min-w-0 break-all">{a.email}</span>
                <form action={removeAdminAction}>
                  <input type="hidden" name="id" value={a.id} />
                  <ConfirmButton size="sm" variant="ghost" className="text-accent" message={`Remove ${a.email} from the admins?`}>
                    Remove
                  </ConfirmButton>
                </form>
              </li>
            ))}
            {admins.length === 0 && <li className="py-2 text-sm text-muted">No admins listed yet.</li>}
          </ul>
          <form action={addAdminAction} className="flex max-w-xl flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1">
              <Label htmlFor="email">School email</Label>
              <Input id="email" name="email" type="email" placeholder="name@pribadidepok.sch.id" autoComplete="off" required />
            </div>
            <Button variant="primary">Add admin</Button>
          </form>
        </Card>
      </section>

      <section id="password" className="scroll-mt-4">
        <h2 className="mb-3 text-lg font-bold">Admin password</h2>
        {sp.at === "password" && <Flash msg={sp.msg} err={sp.err} />}
        <Card>
          <form action={changePasswordAction} className="grid max-w-xl gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label htmlFor="current">Current password</Label>
              <Input id="current" name="current" type="password" autoComplete="current-password" required />
            </div>
            <div>
              <Label htmlFor="next">New password</Label>
              <Input id="next" name="next" type="password" autoComplete="new-password" minLength={8} required />
            </div>
            <div>
              <Label htmlFor="confirm">Repeat the new password</Label>
              <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required />
            </div>
            <div className="sm:col-span-2">
              <Button variant="primary">Change password</Button>
              <p className="mt-2 text-xs text-muted">At least 8 characters. Invigilators don&apos;t need a password: they only choose their name.</p>
            </div>
          </form>
        </Card>
      </section>
    </>
  );
}
