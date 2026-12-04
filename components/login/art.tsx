import { useId } from "react";

/**
 * A repeating pattern of exam doodles (pencil, ticked box, clock, answer
 * sheet, A+, question mark) drawn in one colour, for backgrounds.
 */
export function ExamDoodles({ className, color = "currentColor" }: { className?: string; color?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={className} aria-hidden width="100%" height="100%">
      <defs>
        <pattern id={`doodles-${id}`} width="220" height="220" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">
          <g fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            {/* pencil */}
            <g transform="translate(18 26) rotate(-35)">
              <rect x="0" y="0" width="46" height="11" rx="2" />
              <path d="M46 0l12 5.5L46 11M8 0v11" />
            </g>
            {/* ticked box */}
            <rect x="128" y="18" width="24" height="24" rx="4" />
            <path d="M133 30l6 6 10-12" />
            {/* clock */}
            <circle cx="52" cy="128" r="17" />
            <path d="M52 117v11l8 5" />
            {/* answer sheet */}
            <path d="M118 96h40v52h-40zM126 108h24M126 118h24M126 128h16" />
            {/* A+ */}
            <path d="M178 186l9-24 9 24M181 178h12M203 170v12M197 176h12" />
            {/* question mark */}
            <path d="M28 186c0-8 14-8 14 0 0 6-7 6-7 12M35 206v.5" />
            {/* stars */}
            <path d="M196 70l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6-4.5-4 6-1z" />
            <path d="M96 192l2 4 4 .6-3 2.8.8 4.2-3.8-2-3.8 2 .8-4.2-3-2.8 4-.6z" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#doodles-${id})`} />
    </svg>
  );
}

const NAVY = "#1f3a5f";

/** An answer sheet with ticked answers, an A+ stamp and a pencil, in the sticker style of the cards. */
export function ExamSheetArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 300" className={className} aria-hidden>
      {/* sheet behind */}
      <g transform="rotate(-9 150 150)">
        <rect x="58" y="40" width="168" height="218" rx="14" fill="#dbeaf7" stroke={NAVY} strokeWidth="4" />
      </g>
      {/* front sheet with a hard shadow */}
      <g transform="rotate(5 150 150)">
        <rect x="80" y="40" width="168" height="218" rx="14" fill={NAVY} />
        <rect x="72" y="32" width="168" height="218" rx="14" fill="#fff" stroke={NAVY} strokeWidth="4" />
        <rect x="72" y="32" width="168" height="40" rx="14" fill="#1f6fb2" stroke={NAVY} strokeWidth="4" />
        <rect x="74" y="56" width="164" height="14" fill="#1f6fb2" />
        <path d="M90 52h70" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
        {[94, 128, 162, 196].map((y, i) => (
          <g key={y}>
            <rect x="90" y={y} width="20" height="20" rx="5" fill="#fff" stroke={NAVY} strokeWidth="3.5" />
            {i < 3 && <path d={`M94 ${y + 10}l5 5 9-11`} fill="none" stroke="#1f6fb2" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
            <path d={`M122 ${y + 10}h${i % 2 ? 70 : 92}`} stroke="#c9d6e3" strokeWidth="7" strokeLinecap="round" />
          </g>
        ))}
      </g>
      {/* A+ stamp */}
      <g transform="rotate(-14 236 70)">
        <circle cx="236" cy="70" r="36" fill="#fff" stroke="#c62828" strokeWidth="5" />
        <circle cx="236" cy="70" r="27" fill="none" stroke="#c62828" strokeWidth="2" strokeDasharray="4 4" />
        <text x="236" y="81" textAnchor="middle" fontSize="30" fontWeight="800" fill="#c62828" fontFamily="var(--font-jakarta), Arial, sans-serif">
          A+
        </text>
      </g>
      {/* pencil */}
      <g transform="translate(40 236) rotate(-40)">
        <rect x="0" y="0" width="118" height="24" rx="4" fill="#f6c443" stroke={NAVY} strokeWidth="4" />
        <rect x="0" y="0" width="22" height="24" rx="4" fill="#e86a6a" stroke={NAVY} strokeWidth="4" />
        <path d="M22 0v24" stroke={NAVY} strokeWidth="4" />
        <path d="M118 0l26 12-26 12z" fill="#f3e1c0" stroke={NAVY} strokeWidth="4" strokeLinejoin="round" />
        <path d="M136 8l8 4-8 4z" fill={NAVY} />
      </g>
    </svg>
  );
}

/** Small line icons used on the sign-in page. */
export function LoginIcon({ name, className = "size-5" }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}

const PATHS = {
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h3M8 17h6",
  pin: "M12 21s-7-6.2-7-11.5a7 7 0 1114 0C19 14.8 12 21 12 21zM12 12.5a3 3 0 100-6 3 3 0 000 6z",
  card: "M3 6h18v12H3zM7 10h4M7 14h6M16 10h2M16 14h2",
  book: "M4 19V5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zm0 0a2 2 0 002 2h13M9 7h6",
  clipboard: "M9 4h6v3H9zM7 5H5v16h14V5h-2M8 13l3 3 5-6",
  list: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  cap: "M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M21 9v6",
  badge: "M8 3h8v4H8zM5 7h14v14H5zM12 12a2 2 0 100-4 2 2 0 000 4zM8.5 17c.6-2 2-3 3.5-3s2.9 1 3.5 3",
} as const;
