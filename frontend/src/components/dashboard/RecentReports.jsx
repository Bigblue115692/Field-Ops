import { formatAddress, formatDateTime } from "../../utils/format.js";
import { IconButton } from "../common/Button.jsx";
import EmptyState from "../common/EmptyState.jsx";
import Icon from "../common/Icon.jsx";

const actionButton = "h-10 w-10 border border-white/15 bg-white/[0.06] shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] hover:border-sky-300/60 hover:bg-sky-400/10";

export default function RecentReports({ reports, locationsById, technicianEmail, onView, onEdit }) {
  if (!reports.length) {
    return <EmptyState title="No service reports yet" message="Reports appear here as they are received or created." />;
  }
  return (
    <ul className="px-4 pb-3 sm:px-6">
      {reports.map((r) => (
        <li key={r.id} className="flex items-center gap-3 border-b border-white/10 py-3.5 last:border-b-0">
          <Icon name="report" className="hidden h-6 w-6 shrink-0 text-slate-300 sm:block" />
          <div className="grid min-w-0 flex-1 gap-0.5 text-[15px] md:grid-cols-[12.5rem_1fr_15rem] md:gap-0">
            <span className="text-slate-100 md:pr-4">{formatDateTime(r.received_at)}</span>
            <span className="truncate text-slate-100 md:border-l md:border-white/20 md:px-6">{formatAddress(locationsById.get(r.location))}</span>
            <span className="truncate text-slate-200 md:border-l md:border-white/20 md:px-6 md:text-center">{technicianEmail(r.technician) || r.sender_email}</span>
          </div>
          <IconButton label="View report" className={actionButton} onClick={() => onView(r)}>
            <Icon name="eye" />
          </IconButton>
          <IconButton label="Edit report" className={actionButton} onClick={() => onEdit(r)}>
            <Icon name="edit" />
          </IconButton>
        </li>
      ))}
    </ul>
  );
}
