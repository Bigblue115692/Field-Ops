import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { getLocation } from "../api/locations.js";
import { listReports } from "../api/reports.js";
import { listTechnicians } from "../api/users.js";
import EmptyState from "../components/common/EmptyState.jsx";
import ErrorBanner from "../components/common/ErrorBanner.jsx";
import { LoadingBlock } from "../components/common/Spinner.jsx";
import LocationBanner from "../components/serviceHistory/LocationBanner.jsx";
import ReportDetail from "../components/serviceHistory/ReportDetail.jsx";
import ReportList from "../components/serviceHistory/ReportList.jsx";
import SummaryPanel from "../components/serviceHistory/SummaryPanel.jsx";
import Icon from "../components/common/Icon.jsx";
import useApiData from "../hooks/useApiData.js";
import useAuth from "../hooks/useAuth.js";
import useLocationSummary from "../hooks/useLocationSummary.js";
import ServiceHistoryLayout from "../layouts/ServiceHistoryLayout.jsx";
import { PATHS } from "../routes/paths.js";
import { formatDateTime } from "../utils/format.js";

// Read-only service history for one location (?location=<id>).
// Electricians reach this page from the link in the service history email an
// Office Admin sends them. The backend serves only locations assigned to the
// signed-in electrician and refuses (403) any other.
async function loadHistory(locationId, isAdmin) {
  const [location, reports, technicians] = await Promise.all([
    getLocation(locationId),
    listReports({ location: locationId }),
    // Technician emails are an admin-only lookup.
    isAdmin ? listTechnicians() : Promise.resolve([]),
  ]);
  return { location, reports, technicians };
}

export default function ServiceHistoryPage() {
  const { isAdmin } = useAuth();
  const [searchParams] = useSearchParams();
  const rawId = searchParams.get("location");
  const locationId = rawId && /^\d+$/.test(rawId) ? rawId : null;

  const { data, error, isLoading, reload } = useApiData(
    locationId ? () => loadHistory(locationId, isAdmin) : null,
    [locationId, isAdmin],
  );
  // Requested in parallel with the history and handled on its own: a slow
  // or failed summary never delays or hides the original reports.
  const summary = useLocationSummary(locationId);
  const [selectedId, setSelectedId] = useState(null);
  const detailRef = useRef(null);

  const select = (id) => {
    setSelectedId(id);
    // On small screens the detail panel sits below the list.
    if (window.matchMedia("(max-width: 1023px)").matches) {
      detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  let body;
  if (!locationId) {
    body = isAdmin ? (
      <EmptyState
        icon="pin"
        title="Select a location"
        message="Open a location's service history from the Locations section of the dashboard."
        action={
          <Link to={`${PATHS.dashboard}?section=locations`} className="font-semibold text-blue-400 hover:text-blue-300">
            Go to Locations
          </Link>
        }
      />
    ) : (
      <EmptyState
        icon="calendar"
        title="No job assignment selected"
        message="Open the Field Ops link in your service history email to view the history for your assigned job site."
      />
    );
  } else if (isLoading) {
    body = <LoadingBlock label="Loading service history…" />;
  } else if (error?.status === 403 || error?.status === 404) {
    body = (
      <EmptyState
        icon="shield"
        title="Service history unavailable"
        message="You are not authorized to view the service history for this location, or it no longer exists. Contact the office if you believe this is an error."
      />
    );
  } else if (error) {
    body = <ErrorBanner message={error.message} onRetry={reload} />;
  } else if (data) {
    // Default to the newest report so the detail panel is never blank.
    const selected = data.reports.find((r) => r.id === selectedId) ?? data.reports[0];
    const techById = new Map(data.technicians.map((t) => [t.id, t.email]));
    body = (
      <div className="space-y-6">
        <LocationBanner location={data.location} reports={data.reports} />
        <SummaryPanel status={summary.status} data={summary.data} onRetry={summary.retry} />
        {data.reports.length === 0 ? (
          <div className="glass-card">
            <EmptyState title="No service history yet" message="No service reports have been recorded for this location." />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,26rem)_1fr]">
            <ReportList reports={data.reports} selectedId={selected?.id} onSelect={select} />
            <section ref={detailRef} className="glass-card scroll-mt-4 p-5 sm:p-6" aria-live="polite">
              {selected ? (
                <>
                  <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2.5 text-xl font-semibold text-white">
                      <Icon name="report" className="h-6 w-6 text-blue-400" /> Service Report
                    </h2>
                    <span className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-1.5 text-sm text-slate-200">
                      <Icon name="calendar" className="h-4 w-4" /> {formatDateTime(selected.received_at)}
                    </span>
                  </header>
                  <ReportDetail report={selected} showTechnician={isAdmin} technicianEmail={selected.technician == null ? null : techById.get(selected.technician)} />
                </>
              ) : (
                <EmptyState title="Select a report" message="Choose a service report to view its contents." />
              )}
            </section>
          </div>
        )}
      </div>
    );
  }

  return <ServiceHistoryLayout>{body}</ServiceHistoryLayout>;
}
