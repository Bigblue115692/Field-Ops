import { useId } from "react";

// Hard-hat mark with a light trail. `layout="row"` puts the wordmark beside
// the mark (sidebar); the default stacks it centred (login, headers).
function Mark({ className }) {
  // Unique per instance: a gradient defined inside a hidden copy of the
  // logo would otherwise leave visible copies without a fill.
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true" fill="none">
      <defs>
        <linearGradient id={`${id}-hat`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7dd3fc" />
          <stop offset="1" stopColor="#2563eb" />
        </linearGradient>
        <linearGradient id={`${id}-trail`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#a855f7" />
        </linearGradient>
      </defs>
      <path d="M9 27a15 15 0 0 1 30 0" stroke={`url(#${id}-hat)`} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M20 12.5V8.5h8v4" stroke="#7dd3fc" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M24 9v18" stroke="#7dd3fc" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M5 28.5h38" stroke={`url(#${id}-hat)`} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M8 36c8 6 24 6 32-1" stroke={`url(#${id}-trail)`} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export default function Logo({ compact = false, layout = "stack", className = "" }) {
  if (layout === "row") {
    return (
      <div className={`flex items-center gap-3 ${className}`}>
        <Mark className="h-14 w-14 shrink-0 drop-shadow-[0_0_10px_rgb(56_189_248/0.6)]" />
        <div className="leading-none">
          <span className="block text-[1.85rem] font-bold italic tracking-tight text-white">Field Ops</span>
          <span className="mt-1.5 block text-[10.5px] font-semibold tracking-[0.2em] text-slate-200">SERVICE OPERATIONS</span>
          <span className="mt-0.5 block text-[10.5px] font-semibold tracking-[0.32em] text-slate-200">MANAGEMENT</span>
        </div>
      </div>
    );
  }
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="flex items-center gap-1.5">
        <Mark className={compact ? "h-8 w-8" : "h-10 w-10"} />
        <span className={`font-bold italic tracking-tight text-white ${compact ? "text-xl" : "text-2xl"}`}>Field Ops</span>
      </div>
      {!compact && <span className="mt-1 text-[10px] font-semibold tracking-[0.3em] text-slate-300">SERVICE OPERATIONS MANAGEMENT</span>}
    </div>
  );
}
