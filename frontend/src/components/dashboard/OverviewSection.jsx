import Card from "../common/Card.jsx";
import ErrorBanner from "../common/ErrorBanner.jsx";
import Icon from "../common/Icon.jsx";
import { LoadingBlock } from "../common/Spinner.jsx";
import QuickActions from "./QuickActions.jsx";
import RecentReports from "./RecentReports.jsx";
import ReportsChart from "./ReportsChart.jsx";
import StatCard from "./StatCard.jsx";

export default function OverviewSection({ data, onNavigate, onView, onEdit, onQuickAction }) {
  const { reports, locations, technicians, locationsById, technicianEmail } = data;
  const activeTechs = (technicians.data || []).filter((t) => t.is_active).length;
  const inactiveTechs = (technicians.data?.length || 0) - activeTechs;
  // The API already orders reports newest first.
  const recent = (reports.data || []).slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard icon="report" label="Service Reports" value={reports.data?.length} caption="total received" isLoading={reports.isLoading && !reports.data} onClick={() => onNavigate("reports")} />
        <StatCard icon="pin" label="Locations" tone="violet" value={locations.data?.length} caption="registered addresses" isLoading={locations.isLoading && !locations.data} onClick={() => onNavigate("locations")} />
        <StatCard
          icon="users"
          label="Electricians"
          tone="amber"
          value={technicians.data?.length}
          caption={technicians.data ? `${activeTechs} active · ${inactiveTechs} inactive` : "registered accounts"}
          isLoading={technicians.isLoading && !technicians.data}
          onClick={() => onNavigate("technicians")}
        />
      </div>

      {[reports, locations, technicians].map((r, i) => r.error && <ErrorBanner key={i} message={r.error.message} onRetry={r.reload} />)}

      <section className="glass-card relative overflow-hidden">
        <ReportsChart reports={reports.data || []} isLoading={reports.isLoading && !reports.data} />
      </section>

      <div className="grid gap-6 xl:grid-cols-[1fr_26rem]">
        <Card
          title="Recent Service Reports"
          icon="report"
          divider={false}
          bodyClassName=""
          actions={
            <button type="button" onClick={() => onNavigate("reports")} className="inline-flex items-center gap-1.5 text-[15px] font-bold text-sky-400 drop-shadow-[0_0_8px_rgb(56_189_248/0.5)] hover:text-sky-300">
              View All Reports <Icon name="arrowRight" className="h-5 w-5" strokeWidth={2.2} />
            </button>
          }
        >
          {reports.isLoading && !reports.data ? (
            <LoadingBlock />
          ) : (
            <RecentReports reports={recent} locationsById={locationsById} technicianEmail={technicianEmail} onView={onView} onEdit={onEdit} />
          )}
        </Card>
        <Card title="Quick Actions" icon="bolt" divider={false} bodyClassName="px-5 pb-5 sm:px-6">
          <QuickActions onAction={onQuickAction} />
        </Card>
      </div>
    </div>
  );
}
