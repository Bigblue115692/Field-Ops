import { useId, useMemo } from "react";

// Decorative dusk skyline drawn behind the reports chart. It is generated
// from a fixed seed so it looks identical on every render.

function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function buildCity(width, height) {
  const rand = rng(7);
  const far = [];
  for (let x = width * 0.08; x < width; ) {
    const w = 6 + rand() * 12;
    // Taller toward the centre-right, like a downtown core.
    const core = Math.exp(-(((x / width - 0.62) / 0.22) ** 2));
    far.push({ x, w, h: height * (0.1 + rand() * 0.12 + core * 0.2) });
    x += w * (0.7 + rand() * 0.5);
  }
  const near = [];
  for (let x = width * 0.16; x < width * 0.97; ) {
    const w = 6 + rand() * 15;
    const core = Math.exp(-(((x / width - 0.62) / 0.2) ** 2));
    const h = height * (0.05 + rand() * 0.11 + core * rand() * 0.3);
    near.push({ x, w, h, cool: rand() > 0.6, spire: rand() > 0.85 });
    x += w + rand() * 3;
  }
  const lights = Array.from({ length: 70 }, () => ({
    x: width * (0.12 + rand() * 0.86),
    r: 0.8 + rand() * 1.8,
    c: ["#fbbf24", "#f472b6", "#fb923c", "#67e8f9", "#fde68a"][Math.floor(rand() * 5)],
  }));
  return { far, near, lights };
}

export default function Skyline({ x, y, width, height }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const city = useMemo(() => buildCity(width, height), [width, height]);
  const water = height * 0.86; // waterline, relative to the top
  const u = (name) => `url(#${id}-${name})`;

  // Signature supertall tower with twin antennas, plus two landmark towers.
  const tower = { x: width * 0.62, w: width * 0.026, h: height * 0.74 };
  const towers = [
    { x: width * 0.565, w: width * 0.018, h: height * 0.42, cap: "flat" },
    { x: width * 0.7, w: width * 0.017, h: height * 0.47, cap: "spire" },
    { x: width * 0.47, w: width * 0.016, h: height * 0.36, cap: "flat" },
    { x: width * 0.8, w: width * 0.016, h: height * 0.4, cap: "spire" },
  ];

  const skyline = (
    <>
      {city.far.map((b, i) => (
        <rect key={`f${i}`} x={b.x} y={water - b.h} width={b.w} height={b.h} fill="#2b1d5c" fillOpacity="0.75" />
      ))}
      {city.near.map((b, i) => (
        <g key={`n${i}`}>
          <rect x={b.x} y={water - b.h} width={b.w} height={b.h} fill="#120c33" />
          <rect x={b.x + 2} y={water - b.h + 3} width={Math.max(0, b.w - 4)} height={Math.max(0, b.h - 5)} fill={u(b.cool ? "winCool" : "winWarm")} />
          {b.spire && <path d={`M${b.x + b.w / 2} ${water - b.h - 14}v14`} stroke="#c4b5fd" strokeWidth="1" />}
        </g>
      ))}
      {towers.map((t, i) => (
        <g key={`t${i}`}>
          <rect x={t.x} y={water - t.h} width={t.w} height={t.h} fill="#0f0a2c" />
          <rect x={t.x + 2} y={water - t.h + 4} width={t.w - 4} height={t.h - 6} fill={u(i % 2 ? "winCool" : "winWarm")} />
          {t.cap === "spire" ? (
            <path d={`M${t.x} ${water - t.h} L${t.x + t.w / 2} ${water - t.h - 18} L${t.x + t.w} ${water - t.h} Z`} fill="#1e1548" stroke="#a5b4fc" strokeOpacity="0.5" />
          ) : (
            <rect x={t.x + 3} y={water - t.h - 5} width={t.w - 6} height="5" fill="#1e1548" />
          )}
        </g>
      ))}
      {/* Supertall: stepped setbacks and two antennas */}
      <g>
        <rect x={tower.x} y={water - tower.h * 0.72} width={tower.w} height={tower.h * 0.72} fill="#0d0826" />
        <rect x={tower.x + tower.w * 0.12} y={water - tower.h * 0.88} width={tower.w * 0.76} height={tower.h * 0.2} fill="#0d0826" />
        <rect x={tower.x + tower.w * 0.25} y={water - tower.h} width={tower.w * 0.5} height={tower.h * 0.14} fill="#0d0826" />
        <rect x={tower.x + 2} y={water - tower.h * 0.98} width={tower.w - 4} height={tower.h * 0.97} fill={u("winWarm")} opacity="0.8" />
        {[0.36, 0.64].map((f) => (
          <g key={f}>
            <path d={`M${tower.x + tower.w * f} ${water - tower.h}v${-height * 0.13}`} stroke="#e9d5ff" strokeWidth="1.6" />
            <circle cx={tower.x + tower.w * f} cy={water - tower.h - height * 0.13} r="2.2" fill="#f0abfc" filter={u("glow")} />
          </g>
        ))}
      </g>
    </>
  );

  return (
    <g transform={`translate(${x} ${y})`} aria-hidden="true" mask={u("fade")}>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1033" stopOpacity="0" />
          <stop offset="0.35" stopColor="#24175a" stopOpacity="0.7" />
          <stop offset="0.65" stopColor="#6b2190" />
          <stop offset="0.82" stopColor="#c2367a" />
          <stop offset="0.93" stopColor="#f97316" />
          <stop offset="1" stopColor="#fbbf24" />
        </linearGradient>
        <linearGradient id={`${id}-water`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7c2d6b" stopOpacity="0.85" />
          <stop offset="1" stopColor="#0b1033" stopOpacity="0.2" />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="0.62" cy="0.95" r="0.6">
          <stop offset="0" stopColor="#fb923c" stopOpacity="0.95" />
          <stop offset="0.4" stopColor="#db2777" stopOpacity="0.5" />
          <stop offset="1" stopColor="#7c3aed" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-fadeX`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.22" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="0.95" stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.6" />
        </linearGradient>
        <mask id={`${id}-fade`}>
          <rect x="0" y="-40" width={width} height={height + 60} fill={u("fadeX")} />
        </mask>
        <pattern id={`${id}-winWarm`} width="3.4" height="4.2" patternUnits="userSpaceOnUse">
          <rect x="0.5" y="0.6" width="1" height="1.3" fill="#fcd34d" fillOpacity="0.95" />
          <rect x="2.1" y="0.6" width="1" height="1.3" fill="#fb923c" fillOpacity="0.4" />
          <rect x="0.5" y="2.7" width="1" height="1.1" fill="#fde68a" fillOpacity="0.3" />
          <rect x="2.1" y="2.7" width="1" height="1.1" fill="#fbbf24" fillOpacity="0.8" />
        </pattern>
        <pattern id={`${id}-winCool`} width="3.6" height="3.8" patternUnits="userSpaceOnUse">
          <rect x="0.5" y="0.5" width="1.3" height="1" fill="#e0f2fe" fillOpacity="0.9" />
          <rect x="2.3" y="0.5" width="0.9" height="1" fill="#a5b4fc" fillOpacity="0.18" />
          <rect x="0.5" y="2.3" width="1.3" height="0.9" fill="#f0abfc" fillOpacity="0.5" />
          <rect x="2.3" y="2.3" width="0.9" height="0.9" fill="#bae6fd" fillOpacity="0.7" />
        </pattern>
        <filter id={`${id}-glow`} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="2.5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id={`${id}-reflect`} x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation="1.4 0.6" />
        </filter>
      </defs>

      <rect x="0" y="0" width={width} height={water} fill={u("sky")} />
      <rect x="0" y={water - height * 0.55} width={width} height={height * 0.55} fill={u("sun")} />
      {skyline}

      {/* Water with a blurred, mirrored reflection of the skyline */}
      <rect x="0" y={water} width={width} height={height - water} fill={u("water")} />
      <g transform={`translate(0 ${2 * water}) scale(1 -1)`} opacity="0.4" filter={u("reflect")}>
        {skyline}
      </g>
      <rect x="0" y={water} width={width} height="1.5" fill="#fbbf24" fillOpacity="0.55" />
      {city.lights.map((l, i) => (
        <circle key={i} cx={l.x} cy={water + 1 + (i % 3)} r={l.r} fill={l.c} filter={u("glow")} opacity="0.9" />
      ))}
    </g>
  );
}

// Map-pin marker on a light beam, used as a chart accent.
export function BeaconPin({ x, y, beam }) {
  return (
    <g aria-hidden="true" transform={`translate(${x} ${y})`}>
      <path d={`M0 0v${beam}`} stroke="#67e8f9" strokeWidth="2" strokeOpacity="0.8" />
      <path d={`M0 0v${beam}`} stroke="#67e8f9" strokeWidth="6" strokeOpacity="0.18" />
      <path d="M0 0c-6-7-10-11-10-17a10 10 0 0 1 20 0c0 6-4 10-10 17z" fill="#0b2448" stroke="#67e8f9" strokeWidth="1.8" />
      <circle cx="0" cy="-17" r="3.6" fill="none" stroke="#67e8f9" strokeWidth="1.6" />
    </g>
  );
}
