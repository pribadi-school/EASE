import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

type Variant = "primary" | "secondary" | "danger" | "ghost";
const VARIANT: Record<Variant, string> = {
  primary: "bg-primary text-white hover:bg-[#195d96] disabled:opacity-60",
  secondary: "bg-white text-ink border border-line hover:bg-canvas",
  danger: "bg-accent text-white hover:bg-[#a82222]",
  ghost: "text-primary hover:bg-primary-tint",
};

export function Button({ variant = "secondary", size = "md", className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg" }) {
  const sz = size === "sm" ? "h-9 px-3 text-sm" : size === "lg" ? "h-12 px-5 text-base" : "h-10 px-4 text-sm";
  return <button className={cn("inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary", sz, VARIANT[variant], className)} {...rest} />;
}

export function Card({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] sm:p-5", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="text-[15px] font-bold text-ink">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-xs font-semibold text-muted">
      {children}
    </label>
  );
}

const field = "w-full rounded-xl border border-line bg-white px-3 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(field, "h-10", props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(field, "h-10 pr-8", props.className)} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cn(field, "min-h-20 py-2", props.className)} />;
}

type Tone = "grey" | "blue" | "green" | "amber" | "red";
const TONE: Record<Tone, string> = {
  grey: "bg-canvas text-muted border-line",
  blue: "bg-primary-tint text-[#14527f] border-[#c9e2f6]",
  green: "bg-success-tint text-[#1b5e20] border-[#b9dfc0]",
  amber: "bg-warning-tint text-[#7a4a00] border-[#f3d9a8]",
  red: "bg-accent-tint text-[#8e1b1b] border-[#f3c4c4]",
};

export function Chip({ tone = "grey", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap", TONE[tone], className)}>{children}</span>;
}

export function StatCard({ label, value, hint, tone = "blue" }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "blue" | "red" | "green" | "amber" }) {
  const bar = { blue: "bg-primary", red: "bg-accent", green: "bg-success", amber: "bg-warning" }[tone];
  return (
    <div className="relative overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface p-4">
      <span className={cn("absolute inset-y-0 left-0 w-1", bar)} />
      <p className="text-xs font-semibold text-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold text-ink">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold text-ink sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Notice({ tone = "blue", children }: { tone?: "blue" | "red" | "amber" | "green"; children: ReactNode }) {
  const t = { blue: "bg-primary-tint text-[#14527f]", red: "bg-accent-tint text-[#8e1b1b]", amber: "bg-warning-tint text-[#7a4a00]", green: "bg-success-tint text-[#1b5e20]" }[tone];
  return <div className={cn("rounded-xl px-3 py-2 text-sm", t)}>{children}</div>;
}

/** Door with an arrow pointing out, shown before "Sign out". */
export function SignOutIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("shrink-0", className)} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
    </svg>
  );
}
