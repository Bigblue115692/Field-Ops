import Icon from "../common/Icon.jsx";

const ACTIONS = [
  { key: "newReport", icon: "report", label: "New Service Report" },
  { key: "newLocation", icon: "pin", label: "Add Location" },
  { key: "newTechnician", icon: "userPlus", label: "Register Technician" },
  { key: "viewTechnicians", icon: "users", label: "View Technicians" },
];

export default function QuickActions({ onAction }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {ACTIONS.map((a) => (
        <button
          key={a.key}
          type="button"
          onClick={() => onAction(a.key)}
          className="flex flex-col items-center gap-3 rounded-xl border border-blue-500/30 bg-navy-800/60 px-3 py-5 text-center text-sm font-medium text-white transition hover:border-blue-400 hover:bg-navy-700"
        >
          <Icon name={a.icon} className="h-8 w-8 text-blue-300" />
          {a.label}
        </button>
      ))}
    </div>
  );
}
