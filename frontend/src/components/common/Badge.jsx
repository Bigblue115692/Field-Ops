const TONES = {
  green: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  gray: "border-slate-500/40 bg-slate-500/15 text-slate-300",
  blue: "border-blue-500/40 bg-blue-500/15 text-blue-300",
};

export default function Badge({ tone = "blue", children }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONES[tone]}`}>
      {children}
    </span>
  );
}
