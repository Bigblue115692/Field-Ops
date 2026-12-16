import Icon from "../common/Icon.jsx";

const ACTIONS = [
  { key: "newReport", icon: "report", label: "New Service Report", tone: "blue" },
  { key: "newLocation", icon: "pin", label: "Add Location", tone: "violet" },
  { key: "newTechnician", icon: "userPlus", label: "Register Technician", tone: "violet" },
  { key: "viewTechnicians", icon: "users", label: "View Technicians", tone: "blue" },
];

const TONES = {
  blue: "border-sky-400/80 bg-[linear-gradient(160deg,#1e4fd8_0%,#0f2f8f_45%,#0a1a55_100%)] shadow-[0_0_22px_-4px_rgb(56_189_248/0.65),inset_0_0_24px_-8px_rgb(125_211_252/0.6)] hover:shadow-[0_0_30px_-2px_rgb(56_189_248/0.8),inset_0_0_24px_-8px_rgb(125_211_252/0.7)]",
  violet: "border-violet-400/80 bg-[linear-gradient(160deg,#5b2bd6_0%,#3a1a9a_45%,#1d1060_100%)] shadow-[0_0_22px_-4px_rgb(167_139_250/0.65),inset_0_0_24px_-8px_rgb(196_181_253/0.6)] hover:shadow-[0_0_30px_-2px_rgb(167_139_250/0.8),inset_0_0_24px_-8px_rgb(196_181_253/0.7)]",
};

export default function QuickActions({ onAction }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      {ACTIONS.map((a) => (
        <button
          key={a.key}
          type="button"
          onClick={() => onAction(a.key)}
          className={`relative flex min-h-[8.5rem] flex-col items-center justify-center gap-3 overflow-hidden rounded-xl border-[1.5px] px-3 py-4 text-center text-[17px] leading-snug font-bold text-white transition duration-200 hover:-translate-y-0.5 hover:brightness-110 ${TONES[a.tone]}`}
        >
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent" />
          <Icon name={a.icon} className="h-9 w-9 text-sky-100 drop-shadow-[0_0_6px_rgb(125_211_252/0.9)]" strokeWidth={2} />
          {a.label}
        </button>
      ))}
    </div>
  );
}
