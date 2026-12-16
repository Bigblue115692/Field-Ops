import { Swoosh } from "../common/Decor.jsx";
import Icon from "../common/Icon.jsx";
import Spinner from "../common/Spinner.jsx";

const TONES = {
  blue: {
    card: "border-sky-400/70 bg-[linear-gradient(135deg,#0b2a6e_0%,#081a4a_45%,#06123a_100%)] shadow-[0_0_26px_-6px_rgb(56_189_248/0.6),inset_0_0_30px_-12px_rgb(56_189_248/0.5)]",
    icon: "border-sky-400/50 bg-[linear-gradient(145deg,#1d4ed8,#0c2a6b)] text-sky-200 shadow-[0_0_18px_-4px_rgb(56_189_248/0.7)]",
    swoosh: ["#38bdf8", "#e0f2fe"],
  },
  violet: {
    card: "border-fuchsia-400/70 bg-[linear-gradient(135deg,#3b1287_0%,#24106a_45%,#140b45_100%)] shadow-[0_0_26px_-6px_rgb(192_132_252/0.6),inset_0_0_30px_-12px_rgb(192_132_252/0.5)]",
    icon: "border-fuchsia-300/50 bg-[linear-gradient(145deg,#8b5cf6,#5b21b6)] text-white shadow-[0_0_18px_-4px_rgb(192_132_252/0.8)]",
    swoosh: ["#a855f7", "#f5d0fe"],
  },
  amber: {
    card: "border-amber-400/80 bg-[linear-gradient(135deg,#4a2a08_0%,#2a1a0a_45%,#150f12_100%)] shadow-[0_0_26px_-6px_rgb(251_191_36/0.6),inset_0_0_30px_-12px_rgb(251_191_36/0.45)]",
    icon: "border-amber-300/50 bg-[linear-gradient(145deg,#d97706,#78350f)] text-amber-100 shadow-[0_0_18px_-4px_rgb(251_191_36/0.8)]",
    swoosh: ["#f59e0b", "#fef3c7"],
  },
};

export default function StatCard({ icon, label, value, caption, tone = "blue", isLoading, onClick }) {
  const t = TONES[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative flex items-center gap-5 overflow-hidden rounded-2xl border-[1.5px] px-6 py-5 text-left transition duration-200 hover:-translate-y-0.5 hover:brightness-125 ${t.card}`}
    >
      <Swoosh from={t.swoosh[0]} to={t.swoosh[1]} className="absolute right-0 bottom-0 h-3/4 w-3/5" />
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
      <span className={`relative flex h-[4.25rem] w-[4.25rem] shrink-0 items-center justify-center rounded-2xl border ${t.icon}`}>
        <Icon name={icon} className="h-9 w-9" strokeWidth={2} />
      </span>
      <span className="relative min-w-0">
        <span className="block text-[17px] font-semibold text-white">{label}</span>
        <span className="block text-[2.4rem] leading-tight font-bold text-white">{isLoading ? <Spinner className="h-6 w-6" /> : value ?? "—"}</span>
        {caption && <span className="block truncate text-[15px] text-slate-200">{caption}</span>}
      </span>
    </button>
  );
}
