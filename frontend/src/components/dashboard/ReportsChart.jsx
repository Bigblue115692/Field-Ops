import { useId, useMemo, useState } from "react";
import Icon from "../common/Icon.jsx";
import { LoadingBlock } from "../common/Spinner.jsx";
import Skyline, { BeaconPin } from "./Skyline.jsx";

const RANGES = [7, 30, 90];
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const labelFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" });

// Daily report counts over a selectable range, drawn as a plain SVG bar
// chart over a decorative skyline.
export default function ReportsChart({ reports = [], isLoading = false }) {
  const [range, setRange] = useState(30);
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");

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

  const W = 1000;
  const H = 330;
  const pad = { l: 44, r: 10, t: 34, b: 40 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const baseline = pad.t + innerH;
  const slot = innerW / buckets.length;
  const barW = Math.min(36, Math.max(3, slot * 0.72));
  const labelEvery = Math.ceil(buckets.length / 8);

  return (
    <div className="relative px-5 pt-5 pb-3 sm:px-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-3 text-xl font-bold text-white sm:text-2xl">
            <Icon name="chart" className="h-7 w-7 text-cyan-300 drop-shadow-[0_0_8px_rgb(34_211_238/0.7)]" strokeWidth={2.4} />
            Service Reports Over Time
          </h2>
          <p className="mt-2 text-[15px] text-slate-300">
            <span className="font-semibold text-white">{total}</span> report{total === 1 ? "" : "s"} received in the last {range} days
          </p>
        </div>
        <label className="sr-only" htmlFor="chart-range">
          Chart range
        </label>
        <div className="relative">
          <select
            id="chart-range"
            value={range}
            onChange={(e) => setRange(Number(e.target.value))}
            className="appearance-none rounded-lg border border-blue-400/40 bg-navy-950/80 py-2 pr-10 pl-4 text-[15px] text-white shadow-[inset_0_0_12px_-4px_rgb(59_130_246/0.6)] transition hover:border-blue-300/70 focus:border-blue-300 focus:outline-none"
          >
            {RANGES.map((r) => (
              <option key={r} value={r} className="bg-navy-900">
                Last {r} Days
              </option>
            ))}
          </select>
          <Icon name="chevronDown" className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-200" />
        </div>
      </div>

      {isLoading ? (
        <LoadingBlock />
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 h-auto w-full" role="img" aria-label={`Bar chart: ${total} service reports received over the last ${range} days`}>
          <defs>
            <linearGradient id={`${id}-bar`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#67e8f9" />
              <stop offset="0.45" stopColor="#22d3ee" />
              <stop offset="1" stopColor="#3b82f6" stopOpacity="0.75" />
            </linearGradient>
            <linearGradient id={`${id}-barHot`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#67e8f9" />
              <stop offset="0.5" stopColor="#818cf8" />
              <stop offset="1" stopColor="#c026d3" stopOpacity="0.85" />
            </linearGradient>
            <filter id={`${id}-glow`} x="-60%" y="-20%" width="220%" height="140%">
              <feGaussianBlur stdDeviation="6" />
            </filter>
          </defs>

          <Skyline x={pad.l} y={pad.t - 30} width={innerW} height={innerH + 30} />
          <BeaconPin x={pad.l + innerW * 0.27} y={pad.t + innerH * 0.47} beam={innerH * 0.4} />
          <BeaconPin x={pad.l + innerW * 0.46} y={pad.t + innerH * 0.35} beam={innerH * 0.52} />
          <BeaconPin x={pad.l + innerW * 0.78} y={pad.t + innerH * 0.35} beam={innerH * 0.5} />

          {ticks.map((t) => {
            const y = baseline - (t / niceMax) * innerH;
            return (
              <g key={t}>
                <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} stroke="#cbd5e1" strokeOpacity="0.28" strokeDasharray="2 4" />
                <text x={pad.l - 16} y={y + 6} textAnchor="end" fontSize="17" fill="#e2e8f0">
                  {t}
                </text>
              </g>
            );
          })}
          <line x1={pad.l} x2={W - pad.r} y1={baseline} y2={baseline} stroke="#94a3b8" strokeOpacity="0.6" />

          {buckets.map((b, i) => {
            const h = (b.count / niceMax) * innerH;
            const x = pad.l + i * slot + (slot - barW) / 2;
            // The newest bars glow violet, older ones cyan.
            const fill = `url(#${id}-${i >= buckets.length - 4 ? "barHot" : "bar"})`;
            return (
              <g key={b.key}>
                {h > 0 && (
                  <>
                    <rect x={x - 2} y={baseline - h} width={barW + 4} height={h} rx="4" fill={fill} filter={`url(#${id}-glow)`} opacity="0.85" />
                    <rect x={x} y={baseline - h} width={barW} height={h} rx="3" fill={fill} />
                    <rect x={x + 1.5} y={baseline - h + 1.5} width={barW - 3} height="2.5" rx="1.2" fill="#ecfeff" fillOpacity="0.85" />
                  </>
                )}
                <rect x={pad.l + i * slot} y={pad.t} width={slot} height={innerH} fill="transparent">
                  <title>{`${labelFormat.format(b.date)}: ${b.count} report${b.count === 1 ? "" : "s"}`}</title>
                </rect>
                {i % labelEvery === 0 && (
                  <text x={x + barW / 2} y={H - 8} textAnchor="middle" fontSize="17" fill="#e2e8f0">
                    {labelFormat.format(b.date)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
