"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/components/ui";

export interface NavItem {
  href: string;
  label: string;
  /** SVG path data for the icon (24×24, stroked) */
  icon: string;
}

/** The current page is the item with the longest matching href ("/student/card" beats "/student"). */
function useActive(items: NavItem[]) {
  const path = usePathname();
  return items
    .filter((n) => path === n.href || path.startsWith(`${n.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

/**
 * Page frame for the invigilator and student pages: a header in the school blue of the
 * sign-in page, tabs in the header on a wide screen and a
 * bottom bar on a phone.
 */
export function AppFrame(props: { name: string; role: string; nav: NavItem[]; signOut: ReactNode; width?: "md" | "lg"; children: ReactNode }) {
  const active = useActive(props.nav);
  const max = props.width === "lg" ? "max-w-5xl" : "max-w-3xl";
  return (
    <div className="min-h-dvh pb-24 lg:pb-10">
      <header className="no-print sticky top-0 z-30 bg-primary text-white shadow-[0_2px_12px_-4px_rgba(31,111,178,0.5)]">
        <div className={cn("mx-auto flex items-center gap-3 px-4 py-2.5", max)}>
          <Image src="/logo-pribadi-white.png" alt="SD-SMP-SMA Pribadi" width={89} height={36} className="h-9 w-auto shrink-0" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-bold">{props.name}</p>
            <p className="truncate text-xs text-white/75">{props.role}</p>
          </div>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {props.nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active === n.href ? "page" : undefined}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                  active === n.href ? "bg-white text-primary" : "text-white/85 hover:bg-white/10 hover:text-white",
                )}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          {props.signOut}
        </div>
      </header>
      <main className={cn("mx-auto px-4 py-5", max)}>{props.children}</main>
      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Main">
        <div className={cn("mx-auto grid", max)} style={{ gridTemplateColumns: `repeat(${props.nav.length}, minmax(0, 1fr))` }}>
          {props.nav.map((n) => {
            const on = active === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={on ? "page" : undefined}
                className={cn("relative flex h-16 flex-col items-center justify-center text-[11px] font-semibold", on ? "text-primary" : "text-muted hover:text-ink")}
              >
                {on && <span className="absolute top-0 h-[3px] w-10 rounded-b-full bg-primary" aria-hidden />}
                <svg viewBox="0 0 24 24" className="mb-1 size-[22px]" fill="none" stroke="currentColor" strokeWidth={on ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={n.icon} />
                </svg>
                {n.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
