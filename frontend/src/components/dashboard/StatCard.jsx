import Spinner from "../common/Spinner.jsx";
import Icon from "../common/Icon.jsx";

const TONES = {
  blue: { card: "border-blue-500/40 from-blue-950/80", icon: "bg-blue-600/30 text-blue-300" },
  violet: { card: "border-violet-500/40 from-violet-950/80", icon: "bg-violet-600/30 text-violet-300" },
  amber: { card: "border-amber-500/40 from-amber-950/60", icon: "bg-amber-600/40 text-amber-200" },
};

export default function StatCard({ icon, label, value, caption, tone = "blue", isLoading, onClick }) {
  const t = TONES[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-4 rounded-2xl border bg-gradient-to-br to-navy-900/80 p-5 text-left transition hover:brightness-125 ${t.card}`}
    >
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl ${t.icon}`}>
        <Icon name={icon} className="h-7 w-7" />
      </span>
      <span className="min-w-0">
        <span className="block text-base font-semibold text-white">{label}</span>
        <span className="block text-3xl font-bold text-white">{isLoading ? <Spinner className="h-6 w-6" /> : value ?? "—"}</span>
        {caption && <span className="block truncate text-sm text-slate-400">{caption}</span>}
      </span>
    </button>
  );
}
