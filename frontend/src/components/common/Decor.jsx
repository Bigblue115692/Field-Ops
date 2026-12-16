import { useId } from "react";

// Purely decorative vector art for the admin layout. Everything here is
// aria-hidden and pointer-events-none; none of it carries data.

const svgId = (id) => id.replace(/[^a-zA-Z0-9_-]/g, "");

// Ceiling-mounted smoke detector with a glowing red status LED.
export function SmokeDetector({ className = "" }) {
  const id = svgId(useId());
  return (
    <svg viewBox="0 0 200 120" className={`pointer-events-none ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b3f5c" />
          <stop offset="0.45" stopColor="#1c1f36" />
          <stop offset="1" stopColor="#0b0d1f" />
        </linearGradient>
        <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#64748b" stopOpacity="0.2" />
          <stop offset="0.5" stopColor="#e2e8f0" stopOpacity="0.85" />
          <stop offset="1" stopColor="#64748b" stopOpacity="0.2" />
        </linearGradient>
        <radialGradient id={`${id}-led`}>
          <stop offset="0" stopColor="#fff1f2" />
          <stop offset="0.3" stopColor="#fb7185" />
          <stop offset="1" stopColor="#e11d48" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-halo`}>
          <stop offset="0" stopColor="#c026d3" stopOpacity="0.55" />
          <stop offset="1" stopColor="#c026d3" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="100" cy="98" rx="70" ry="16" fill={`url(#${id}-halo)`} />
      <path d="M22 26c0-14 35-22 78-22s78 8 78 22v12c0 16-35 28-78 28S22 54 22 38z" fill={`url(#${id}-body)`} />
      <ellipse cx="100" cy="26" rx="78" ry="20" fill="#2a2e4a" />
      <ellipse cx="100" cy="26" rx="78" ry="20" fill="none" stroke={`url(#${id}-rim)`} strokeWidth="1.5" />
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M${34 + i * 3} ${40 + i * 6}c18 ${8 - i} 114 ${8 - i} ${132 - i * 6} 0`} fill="none" stroke="#94a3b8" strokeOpacity={0.28 - i * 0.04} strokeWidth="1.2" />
      ))}
      <path d="M60 62c8 10 72 10 80 0v6c-6 12-74 12-80 0z" fill="#11132a" />
      <ellipse cx="100" cy="76" rx="20" ry="6" fill="#0d0f22" stroke="#475569" strokeOpacity="0.6" />
      <ellipse cx="100" cy="80" rx="26" ry="10" fill={`url(#${id}-led)`} />
      <ellipse cx="100" cy="78" rx="5" ry="2.5" fill="#fff1f2" />
    </svg>
  );
}

// Faint architectural line drawing (building elevation in perspective).
export function Blueprint({ className = "" }) {
  const verticals = Array.from({ length: 14 }, (_, i) => 40 + i * 34);
  const floors = Array.from({ length: 6 }, (_, i) => 22 + i * 16);
  return (
    <svg viewBox="0 0 560 130" className={`pointer-events-none ${className}`} aria-hidden="true" fill="none" stroke="#60a5fa" strokeWidth="0.8">
      <g strokeOpacity="0.45">
        <path d="M20 120 L120 18 L540 6" />
        <path d="M20 120 L540 118" />
        {verticals.map((x, i) => (
          <path key={x} d={`M${x} ${118 - i * 0.2} L${x + (x - 300) * 0.06} ${16 - i * 0.6}`} />
        ))}
        {floors.map((y) => (
          <path key={y} d={`M40 ${y + 8} L540 ${y}`} strokeOpacity="0.6" />
        ))}
      </g>
      <g strokeOpacity="0.7">
        <rect x="150" y="46" width="70" height="44" />
        <path d="M150 68h70M185 46v44" />
        <rect x="300" y="30" width="96" height="62" />
        <path d="M300 61h96M348 30v62" />
        <circle cx="348" cy="61" r="10" />
        <rect x="440" y="40" width="60" height="50" />
        <path d="M440 65h60" />
      </g>
    </svg>
  );
}

// Line-art fire alarm control panel on a blueprint grid, for the sidebar.
export function FireAlarmPanel({ className = "" }) {
  const id = svgId(useId());
  return (
    <svg viewBox="0 0 260 340" className={`pointer-events-none ${className}`} aria-hidden="true" fill="none">
      <defs>
        <pattern id={`${id}-grid`} width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M16 0H0V16" stroke="#3b82f6" strokeOpacity="0.14" strokeWidth="0.6" />
        </pattern>
        <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.25" stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.9" />
        </linearGradient>
        <mask id={`${id}-mask`}>
          <rect width="260" height="340" fill={`url(#${id}-fade)`} />
        </mask>
      </defs>
      <g mask={`url(#${id}-mask)`}>
        <rect width="260" height="340" fill={`url(#${id}-grid)`} />
        <g stroke="#60a5fa" strokeOpacity="0.55" strokeWidth="1.1">
          {/* conduits */}
          <path d="M60 0v70M72 0v62M60 70h-30v120M72 62h-50v160" />
          <path d="M150 0v90M162 0v84M230 30v300M242 20v320" />
          <path d="M30 190h-14v40h40" />
          <path d="M150 300v40M170 300v40" />
        </g>
        {/* panel body, isometric */}
        <g stroke="#7dd3fc" strokeOpacity="0.75" strokeWidth="1.3">
          <path d="M70 100 L196 120 L196 296 L70 278 Z" fill="#0c1a3d" fillOpacity="0.55" />
          <path d="M70 100 L58 94 L58 270 L70 278" />
          <path d="M58 94 L184 112 L196 120" />
          <path d="M84 116 L182 131 L182 282 L84 268 Z" strokeOpacity="0.45" />
          <rect x="80" y="160" width="0" height="0" />
          <path d="M60 200h-26M60 214h-26" />
          <rect x="22" y="192" width="12" height="30" rx="2" />
        </g>
        <g fill="#bfdbfe" fillOpacity="0.85" fontFamily="Inter, sans-serif" fontWeight="700" transform="rotate(8.5 132 150)">
          <text x="132" y="148" fontSize="12.5" textAnchor="middle" letterSpacing="0.5">FIRE ALARM</text>
          <text x="132" y="164" fontSize="8.5" textAnchor="middle" letterSpacing="0.6">CONTROL PANEL</text>
        </g>
        <g stroke="#7dd3fc" strokeOpacity="0.6" strokeWidth="1.1">
          <circle cx="112" cy="214" r="5" />
          <circle cx="126" cy="216" r="5" />
          <circle cx="168" cy="222" r="4" />
          <rect x="102" y="240" width="40" height="10" rx="2" transform="rotate(8.5 122 245)" />
        </g>
      </g>
    </svg>
  );
}

// Curved neon light trail along the sidebar's lower edge.
export function NeonArc({ className = "" }) {
  const id = svgId(useId());
  return (
    <svg viewBox="0 0 120 600" preserveAspectRatio="none" className={`pointer-events-none ${className}`} aria-hidden="true" fill="none">
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#38bdf8" stopOpacity="0" />
          <stop offset="0.35" stopColor="#38bdf8" />
          <stop offset="0.75" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#c084fc" stopOpacity="0.2" />
        </linearGradient>
        <filter id={`${id}-blur`} x="-50%" y="-10%" width="200%" height="120%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>
      <path d="M118 0 C 116 260, 90 420, 0 600" stroke={`url(#${id}-g)`} strokeWidth="10" filter={`url(#${id}-blur)`} opacity="0.7" />
      <path d="M118 0 C 116 260, 90 420, 0 600" stroke={`url(#${id}-g)`} strokeWidth="2" />
      <path d="M104 120 C 100 320, 70 450, -10 600" stroke={`url(#${id}-g)`} strokeWidth="1" opacity="0.45" />
    </svg>
  );
}

// Light swoosh drawn in the lower-right corner of a stat card.
export function Swoosh({ from, to, className = "" }) {
  const id = svgId(useId());
  return (
    <svg viewBox="0 0 300 100" preserveAspectRatio="none" className={`pointer-events-none ${className}`} aria-hidden="true" fill="none">
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={from} stopOpacity="0" />
          <stop offset="0.55" stopColor={from} stopOpacity="0.9" />
          <stop offset="1" stopColor={to} />
        </linearGradient>
        <linearGradient id={`${id}-f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={from} stopOpacity="0.28" />
          <stop offset="1" stopColor={from} stopOpacity="0" />
        </linearGradient>
        <filter id={`${id}-blur`} x="-10%" y="-50%" width="120%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <path d="M0 100 C 110 96, 190 70, 300 18 L300 100 Z" fill={`url(#${id}-f)`} />
      <path d="M20 100 C 120 92, 200 62, 300 16" stroke={`url(#${id}-g)`} strokeWidth="8" filter={`url(#${id}-blur)`} />
      <path d="M20 100 C 120 92, 200 62, 300 16" stroke={`url(#${id}-g)`} strokeWidth="2.2" />
      <path d="M60 100 C 150 90, 220 70, 300 40" stroke={`url(#${id}-g)`} strokeWidth="1" opacity="0.5" />
    </svg>
  );
}
