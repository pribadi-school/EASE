/**
 * The little blue EASE buddy. "happy" waves with hearts (report submitted);
 * "worried" looks at a broken Wi-Fi sign (no connection).
 * public/maintenance.html draws the same buddy in plain HTML.
 */
export function Buddy({ mood }: { mood: "happy" | "worried" }) {
  const happy = mood === "happy";
  return (
    <svg viewBox="0 0 120 120" className="size-32" aria-hidden>
      {happy ? (
        <>
          {/* floating hearts */}
          <path className="thanks-heart" style={{ animationDelay: "0s" }} d="M96 30c-2-4-8-3-8 1 0 3 4 6 8 9 4-3 8-6 8-9 0-4-6-5-8-1z" fill="#ef6b8a" />
          <path className="thanks-heart" style={{ animationDelay: "0.9s" }} d="M20 40c-1.5-3-6-2.2-6 .8 0 2.2 3 4.5 6 6.7 3-2.2 6-4.5 6-6.7 0-3-4.5-3.8-6-.8z" fill="#4fa3e0" />
        </>
      ) : (
        /* Wi-Fi sign with a red line through it */
        <g className="buddy-blink" strokeLinecap="round" fill="none">
          <path d="M90 22a22 22 0 0 1 28 0M95 28a14 14 0 0 1 18 0M100 34a6 6 0 0 1 8 0" stroke="#1f3a5f" strokeWidth="3" />
          <circle cx="104" cy="39" r="2" fill="#1f3a5f" stroke="none" />
          <path d="M92 14l24 28" stroke="#c62828" strokeWidth="3.5" />
        </g>
      )}
      <g className={happy ? "thanks-buddy" : "buddy-sway"}>
        {/* shadow */}
        <ellipse cx="60" cy="110" rx="26" ry="4" fill="#1f3a5f" opacity="0.15" />
        {/* body */}
        <path d="M60 24c22 0 34 16 34 38 0 24-14 42-34 42S26 86 26 62c0-22 12-38 34-38z" fill="#4fa3e0" stroke="#1f3a5f" strokeWidth="3" />
        {/* shine */}
        <ellipse cx="48" cy="44" rx="7" ry="4" fill="#fff" opacity="0.55" transform="rotate(-25 48 44)" />
        {/* left arm */}
        <path d="M30 72c-5 2-7 7-6 11" stroke="#1f3a5f" strokeWidth="3" strokeLinecap="round" fill="none" />
        {/* cheeks */}
        <ellipse cx="42" cy="70" rx="5" ry="3" fill="#ef6b8a" opacity="0.6" />
        <ellipse cx="78" cy="70" rx="5" ry="3" fill="#ef6b8a" opacity="0.6" />
        {happy ? (
          <>
            {/* happy closed eyes and a big smile */}
            <path d="M44 60q5-6 10 0M66 60q5-6 10 0" stroke="#1f3a5f" strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M52 72q8 9 16 0" stroke="#1f3a5f" strokeWidth="3" strokeLinecap="round" fill="#fff" />
            {/* waving arm */}
            <path className="thanks-arm" d="M88 66c6-4 10-12 9-19" stroke="#1f3a5f" strokeWidth="9" strokeLinecap="round" fill="none" />
            <path className="thanks-arm" d="M88 66c6-4 10-12 9-19" stroke="#4fa3e0" strokeWidth="5" strokeLinecap="round" fill="none" />
          </>
        ) : (
          <>
            {/* worried eyebrows, round eyes, small wobbly mouth, a sweat drop */}
            <path d="M43 52l9-3M77 52l-9-3" stroke="#1f3a5f" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <circle cx="49" cy="60" r="3.5" fill="#1f3a5f" />
            <circle cx="71" cy="60" r="3.5" fill="#1f3a5f" />
            <circle cx="50.2" cy="58.8" r="1.1" fill="#fff" />
            <circle cx="72.2" cy="58.8" r="1.1" fill="#fff" />
            <path d="M53 77q3.5-4 7 0t7 0" stroke="#1f3a5f" strokeWidth="2.5" strokeLinecap="round" fill="none" />
            <path d="M86 40c-3 5-4 8-1.5 10s5.5-1 1.5-10z" fill="#bfe3ff" stroke="#1f3a5f" strokeWidth="1.5" />
            {/* right arm, down */}
            <path d="M90 72c5 2 7 7 6 11" stroke="#1f3a5f" strokeWidth="3" strokeLinecap="round" fill="none" />
          </>
        )}
        {/* antenna */}
        <path d="M60 24c0-6 3-10 7-11" stroke="#1f3a5f" strokeWidth="3" strokeLinecap="round" fill="none" />
        <circle cx="68" cy="12" r="4" fill={happy ? "#f5b400" : "#c9d3de"} stroke="#1f3a5f" strokeWidth="2.5" />
      </g>
    </svg>
  );
}
