import { cityLine, formatDate } from "../../utils/format.js";
import Icon from "../common/Icon.jsx";

function Stat({ icon, label, value }) {
  return (
    <div className="flex items-center gap-3">
      <Icon name={icon} className="h-8 w-8 shrink-0 text-blue-400" strokeWidth={1.5} />
      <div>
        <p className="text-xs text-slate-400 sm:text-sm">{label}</p>
        <p className="whitespace-nowrap text-base font-bold text-white sm:text-lg">{value}</p>
      </div>
    </div>
  );
}

export default function LocationBanner({ location, reports }) {
  // Reports arrive newest first.
  const last = reports[0]?.received_at;
  const first = reports[reports.length - 1]?.received_at;

  return (
    <section className="glass-card flex flex-col gap-6 border-blue-400/40 p-5 shadow-[0_0_40px_-10px_rgb(59_130_246/0.6)] lg:flex-row lg:items-center sm:p-6">
      <div className="flex min-w-0 flex-1 items-center gap-5">
        <span className="hidden h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600/40 to-navy-800 text-blue-200 sm:flex">
          <Icon name="pin" className="h-10 w-10" strokeWidth={1.4} />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.3em] text-slate-400">SERVICE LOCATION</p>
          <h2 className="mt-1 break-words text-2xl font-bold text-white sm:text-3xl">{location.street_address}</h2>
          <p className="text-base text-slate-300 sm:text-lg">{cityLine(location)}</p>
        </div>
      </div>
      <div className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-3 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
        <Stat icon="report" label="Total Reports" value={reports.length} />
        <Stat icon="calendar" label="First Service" value={formatDate(first)} />
        <Stat icon="check" label="Last Service" value={formatDate(last)} />
      </div>
    </section>
  );
}
