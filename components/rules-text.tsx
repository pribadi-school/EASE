import { parseRules } from "@/lib/exam-rules";

/** Shows a rules text (see lib/exam-rules.ts for the format) as headings and numbered lists. */
export function RulesText({ text }: { text: string }) {
  const blocks = parseRules(text);
  if (!blocks.length) return <p className="text-sm text-muted">No rules have been added yet. Ask the exam officer.</p>;
  return (
    <div className="space-y-4">
      {blocks.map((b, i) =>
        b.type === "heading" ? (
          <h2 key={i} className="text-base font-bold text-ink">
            {b.text}
          </h2>
        ) : b.type === "p" ? (
          <p key={i} className="text-sm leading-relaxed text-ink">
            {b.text}
          </p>
        ) : (
          <ol key={i} className="space-y-2.5">
            {b.items.map((it, j) => (
              <li key={j} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary-tint text-[13px] font-bold text-primary tabular-nums">{it.n}</span>
                <div className="min-w-0 pt-0.5 text-sm leading-relaxed text-ink">
                  {it.text}
                  {it.sub.length > 0 && (
                    <ul className="mt-1.5 space-y-1">
                      {it.sub.map((s, k) => (
                        <li key={k} className="flex gap-2">
                          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </li>
            ))}
          </ol>
        ),
      )}
    </div>
  );
}
