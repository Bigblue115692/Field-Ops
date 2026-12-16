import { Link } from "react-router";
import { listReports } from "../../api/reports.js";
import useApiData from "../../hooks/useApiData.js";
import { PATHS } from "../../routes/paths.js";
import { formatAddress, formatDateTime, firstLine } from "../../utils/format.js";
import EmptyState from "../common/EmptyState.jsx";
import ErrorBanner from "../common/ErrorBanner.jsx";
import Icon from "../common/Icon.jsx";
import Modal from "../common/Modal.jsx";
import { LoadingBlock } from "../common/Spinner.jsx";

// Complete service history for one location, loaded with ?location=.
export default function LocationHistoryModal({ location, technicianEmail, onClose, onView }) {
  const { data, error, isLoading, reload } = useApiData(() => listReports({ location: location.id }), [location.id]);

  return (
    <Modal title="Service History" onClose={onClose} size="lg">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-slate-300">
          <Icon name="pin" className="h-4 w-4 text-blue-400" /> {formatAddress(location)}
        </p>
        <Link
          to={`${PATHS.serviceHistory}?location=${location.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-400 hover:text-blue-300"
        >
          Open service history page <Icon name="external" className="h-4 w-4" />
        </Link>
      </div>
      {error ? (
        <ErrorBanner message={error.message} onRetry={reload} />
      ) : isLoading ? (
        <LoadingBlock label="Loading service history…" />
      ) : data.length === 0 ? (
        <EmptyState title="No service history" message="No service reports exist for this location yet." />
      ) : (
        <ul className="space-y-2">
          {data.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => onView(r)}
                className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-navy-950/50 px-4 py-3 text-left hover:border-blue-400/50"
              >
                <Icon name="report" className="h-5 w-5 shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-white">{formatDateTime(r.received_at)}</span>
                  <span className="block truncate text-xs text-slate-400">{firstLine(r.report_content)}</span>
                </span>
                <span className="hidden text-xs text-slate-500 sm:block">{technicianEmail(r.technician) || r.sender_email}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
