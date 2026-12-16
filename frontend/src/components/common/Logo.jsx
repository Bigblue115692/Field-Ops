import { useId } from "react";

export default function Logo({ compact = false, className = "" }) {
  // Unique per instance: a gradient defined inside a hidden copy of the
  // logo would otherwise leave visible copies without a fill.
  const gradientId = useId();
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div className="flex items-center gap-1.5">
        <svg viewBox="0 0 24 24" className={compact ? "h-7 w-7" : "h-9 w-9"} aria-hidden="true">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#60a5fa" />
              <stop offset="1" stopColor="#2563eb" />
            </linearGradient>
          </defs>
          <path fill={`url(#${gradientId})`} d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" />
        </svg>
        <span className={`font-bold italic tracking-tight text-white ${compact ? "text-xl" : "text-2xl"}`}>
          Field Ops
        </span>
      </div>
      {!compact && (
        <span className="mt-1 text-[10px] font-semibold tracking-[0.3em] text-slate-300">
          SERVICE OPERATIONS MANAGEMENT
        </span>
      )}
    </div>
  );
}
