import { useMemo, useState } from "react";

const RANGES = [7, 30, 90];
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const labelFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

// Daily report counts over a selectable range, drawn as a plain SVG bar chart.
export default function ReportsChart({ reports = [] }) {
  const [range, setRange] = useState(30);

  const buckets = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = [];
    for (let i = range - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      days.push({ date: d, key: dayKey(d), count: 0 });
    }
    const index = new Map(days.map((d) => [d.key, d]));
    for (const r of reports) {
      const bucket = index.get(dayKey(new Date(r.received_at)));
      if (bucket) bucket.count += 1;
    }
    return days;
  }, [reports, range]);

  const total = buckets.reduce((sum, b) => sum + b.count, 0);
  const max = Math.max(4, ...buckets.map((b) => b.count));
  const niceMax = Math.ceil(max / 4) * 4;
  const ticks = [0, 1, 2, 3, 4].map((i) => (niceMax / 4) * i);

  const W = 720;
  const H = 220;
  const pad = { l: 32, r: 8, t: 10, b: 28 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const slot = innerW / buckets.length;
  const barW = Math.max(2, slot * 0.6);
  const labelEvery = Math.ceil(buckets.length / 8);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm text-slate-400">
          <span className="font-semibold text-white">{total}</span> report{total === 1 ? "" : "s"} received in the last {range} days
        </p>
        <label className="sr-only" htmlFor="chart-range">
          Chart range
        </label>
        <select id="chart-range" value={range} onChange={(e) => setRange(Number(e.target.value))} className="field-input w-auto py-1.5">
          {RANGES.map((r) => (
            <option key={r} value={r}>
              Last {r} Days
            </option>
          ))}
        </select>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Bar chart: ${total} service reports received over the last ${range} days`}>
        <defs>
          <linearGradient id="bar-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3b82f6" />
            <stop offset="1" stopColor="#1d4ed8" stopOpacity="0.7" />
          </linearGradient>
        </defs>
        {ticks.map((t) => {
          const y = pad.t + innerH - (t / niceMax) * innerH;
          return (
            <g key={t}>
              <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} stroke="#ffffff" strokeOpacity="0.07" />
              <text x={pad.l - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#94a3b8">
                {t}
              </text>
            </g>
          );
        })}
        {buckets.map((b, i) => {
          const h = (b.count / niceMax) * innerH;
          const x = pad.l + i * slot + (slot - barW) / 2;
          return (
            <g key={b.key}>
              <rect x={x} y={pad.t + innerH - h} width={barW} height={h} rx="2" fill="url(#bar-fill)">
                <title>{`${labelFormat.format(b.date)}: ${b.count} report${b.count === 1 ? "" : "s"}`}</title>
              </rect>
              {i % labelEvery === 0 && (
                <text x={x + barW / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="#94a3b8">
                  {labelFormat.format(b.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
