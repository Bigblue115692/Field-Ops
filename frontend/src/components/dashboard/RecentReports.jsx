import { formatAddress, formatDateTime } from "../../utils/format.js";
import { IconButton } from "../common/Button.jsx";
import EmptyState from "../common/EmptyState.jsx";
import Icon from "../common/Icon.jsx";

export default function RecentReports({ reports, locationsById, technicianEmail, onView, onEdit }) {
  if (!reports.length) {
    return <EmptyState title="No service reports yet" message="Reports appear here as they are received or created." />;
  }
  return (
    <ul className="divide-y divide-white/5">
      {reports.map((r) => (
        <li key={r.id} className="flex items-center gap-3 px-5 py-3">
          <Icon name="report" className="hidden h-5 w-5 shrink-0 text-slate-400 sm:block" />
          <div className="grid min-w-0 flex-1 gap-0.5 md:grid-cols-[11rem_1fr_13rem] md:gap-4">
            <span className="text-sm text-slate-200">{formatDateTime(r.received_at)}</span>
            <span className="truncate text-sm text-slate-300">{formatAddress(locationsById.get(r.location))}</span>
            <span className="truncate text-sm text-slate-400">{technicianEmail(r.technician) || r.sender_email}</span>
          </div>
          <IconButton label="View report" onClick={() => onView(r)}>
            <Icon name="eye" />
          </IconButton>
          <IconButton label="Edit report" onClick={() => onEdit(r)}>
            <Icon name="edit" />
          </IconButton>
        </li>
      ))}
    </ul>
  );
}
