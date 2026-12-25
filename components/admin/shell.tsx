"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { cn } from "@/components/ui";

const NAV: { href: string; label: string; icon: string }[] = [
  { href: "/admin", label: "Dashboard", icon: "M3 12l9-8 9 8M5 10v10h14V10" },
  { href: "/admin/submissions", label: "Submissions", icon: "M4 4h16v16H4zM4 9h16M9 4v16" },
  { href: "/admin/absences", label: "Absences", icon: "M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8M17 8l5 5M22 8l-5 5" },
  { href: "/admin/notes", label: "Report notes", icon: "M4 4h12l4 4v12H4zM15 4v5h5M8 13h8M8 17h5" },
  { href: "/admin/roster", label: "Duty roster", icon: "M8 7a4 4 0 108 0 4 4 0 00-8 0M4 21a8 8 0 0116 0" },
  { href: "/admin/timetable", label: "Timetable", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
  { href: "/admin/participants", label: "Participants", icon: "M17 20v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2M10 4a3 3 0 110 6 3 3 0 010-6M21 20v-2a4 4 0 00-3-3.9" },
  { href: "/admin/rooms", label: "Rooms", icon: "M3 21h18M5 21V5h14v16M9 9h2M13 9h2M9 13h2M13 13h2" },
  { href: "/admin/invigilators", label: "Invigilators", icon: "M12 12a4 4 0 100-8 4 4 0 000 8M6 21v-1a6 6 0 0112 0v1" },
  { href: "/admin/subjects", label: "Subjects", icon: "M4 19V5a2 2 0 012-2h12v16H6a2 2 0 00-2 2zm0 0a2 2 0 002 2h12" },
  { href: "/admin/info", label: "Exam information", icon: "M9 5h10M9 12h10M9 19h10M5 5h.01M5 12h.01M5 19h.01" },
  { href: "/admin/rules", label: "Exam rules", icon: "M9 4h6v3H9zM7 5H5v16h14V5h-2M8 12h8M8 16h5" },
  { href: "/admin/pointers", label: "Pointers", icon: "M10 14a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1M14 10a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1" },
  { href: "/admin/cheating", label: "Cheating reports", icon: "M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" },
  { href: "/admin/import", label: "Import", icon: "M12 3v12M7 10l5 5 5-5M5 21h14" },
  { href: "/admin/export", label: "Export", icon: "M12 21V9M7 14l5-5 5 5M5 3h14" },
  { href: "/admin/settings", label: "Settings", icon: "M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" },
];

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

/** Red count bubble, e.g. new cheating reports. */
function CountBadge({ n, onBlue }: { n: number; onBlue?: boolean }) {
  return (
    <span className={cn("ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] leading-none font-bold tabular-nums", onBlue ? "bg-white text-accent" : "bg-accent text-white")}>
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function AdminShell({
  children,
  signOut,
  periodLabel,
  badges = {},
}: {
  children: ReactNode;
  signOut: ReactNode;
  periodLabel: string;
  /** count bubbles on menu items, by href (e.g. new cheating reports) */
  badges?: Record<string, number>;
}) {
  const totalBadges = Object.values(badges).reduce((a, b) => a + b, 0);
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));

  const nav = (
    <nav className="flex flex-col gap-0.5">
      {NAV.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          onClick={() => setOpen(false)}
          className={cn(
            "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium",
            active(n.href) ? "bg-primary text-white shadow-sm" : "text-[#3b4656] hover:bg-primary-tint hover:text-primary",
          )}
        >
          <Icon d={n.icon} />
          {n.label}
          {(badges[n.href] ?? 0) > 0 && (
            <>
              <CountBadge n={badges[n.href]} onBlue={active(n.href)} />
              <span className="sr-only"> new</span>
            </>
          )}
        </Link>
      ))}
    </nav>
  );

  const brand = (
    <div className="flex flex-col items-start gap-1.5 rounded-xl bg-primary px-3 py-2.5 text-white">
      <Image src="/logo-pribadi-white.png" alt="SD-SMP-SMA Pribadi" width={99} height={40} className="h-10 w-auto" />
      <p className="text-[11px] leading-tight text-white/80">
        <span className="font-bold text-white">EASE Exams</span> · {periodLabel}
      </p>
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="no-print sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r border-line bg-surface p-4 lg:flex">
        {brand}
        {nav}
        <div className="mt-auto border-t border-line pt-3">{signOut}</div>
      </aside>

      {/* Phone and tablet: the menu button on the left, on the same side the menu slides in from. */}
      <header className="no-print sticky top-0 z-30 flex items-center gap-1 border-b border-line bg-surface/95 px-2 py-2.5 backdrop-blur sm:px-3 lg:hidden">
        <button
          aria-label={totalBadges ? `Open menu (${totalBadges} new)` : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="relative rounded-lg p-2 text-ink hover:bg-canvas"
        >
          {totalBadges > 0 && (
            <span className="absolute -top-0.5 -right-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-white ring-2 ring-surface tabular-nums">
              {totalBadges > 99 ? "99+" : totalBadges}
            </span>
          )}
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        {brand}
      </header>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal>
          <button aria-label="Close menu" className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col gap-5 overflow-y-auto bg-surface p-4 shadow-xl">
            {brand}
            {nav}
            <div className="mt-auto border-t border-line pt-3">{signOut}</div>
          </div>
        </div>
      )}

      <main className="min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
