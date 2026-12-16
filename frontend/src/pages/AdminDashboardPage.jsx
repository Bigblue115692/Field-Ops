import { useState } from "react";
import { useSearchParams } from "react-router";
import { deleteLocation } from "../api/locations.js";
import { deleteReport } from "../api/reports.js";
import { updateTechnician } from "../api/users.js";
import AccountSettings from "../components/common/AccountSettings.jsx";
import Card from "../components/common/Card.jsx";
import ConfirmDialog from "../components/common/ConfirmDialog.jsx";
import DistributionSection from "../components/dashboard/DistributionSection.jsx";
import LocationFormModal from "../components/dashboard/LocationFormModal.jsx";
import LocationHistoryModal from "../components/dashboard/LocationHistoryModal.jsx";
import LocationsSection from "../components/dashboard/LocationsSection.jsx";
import OverviewSection from "../components/dashboard/OverviewSection.jsx";
import ReportDetailModal from "../components/dashboard/ReportDetailModal.jsx";
import ReportFormModal from "../components/dashboard/ReportFormModal.jsx";
import ReportsSection from "../components/dashboard/ReportsSection.jsx";
import TechnicianFormModal from "../components/dashboard/TechnicianFormModal.jsx";
import TechniciansSection from "../components/dashboard/TechniciansSection.jsx";
import useAdminData from "../hooks/useAdminData.js";
import useAuth from "../hooks/useAuth.js";
import useToast from "../hooks/useToast.js";
import AdminLayout, { ADMIN_SECTIONS } from "../layouts/AdminLayout.jsx";
import { formatAddress, formatDateTime } from "../utils/format.js";

// All admin functionality renders inside this single page; the active
// section lives in ?section= so it survives reloads and back/forward.
export default function AdminDashboardPage() {
  const { logout } = useAuth();
  const toast = useToast();
  const data = useAdminData();
  const [searchParams, setSearchParams] = useSearchParams();
  const [modal, setModal] = useState(null);

  const requested = searchParams.get("section");
  const section = ADMIN_SECTIONS.some((s) => s.key === requested) ? requested : "overview";
  const navigate = (key) => {
    setSearchParams(key === "overview" ? {} : { section: key });
    window.scrollTo({ top: 0 });
  };
  const close = () => setModal(null);

  // ---- Service reports
  const viewReport = (report) => setModal({ type: "reportView", report });
  const editReport = (report) => setModal({ type: "reportForm", report });
  const confirmDeleteReport = (report) => setModal({ type: "reportDelete", report });
  const onReportSaved = (_saved, isEdit) => {
    close();
    data.reports.reload();
    toast.success(isEdit ? "Service report updated." : "Service report created.");
  };

  // ---- Locations
  const onLocationSaved = (_saved, isEdit) => {
    close();
    data.locations.reload();
    toast.success(isEdit ? "Location updated." : "Location added.");
  };

  // ---- Technicians
  const onTechnicianSaved = (_saved, mode) => {
    close();
    data.technicians.reload();
    toast.success(
      { create: "Technician registered.", email: "Email address updated.", password: "Password reset. Existing sessions were signed out." }[mode],
    );
  };

  const quickAction = (key) => {
    if (key === "newReport") {
      navigate("reports");
      setModal({ type: "reportForm" });
    } else if (key === "newLocation") {
      navigate("locations");
      setModal({ type: "locationForm" });
    } else if (key === "newTechnician") {
      navigate("technicians");
      setModal({ type: "techForm", mode: "create" });
    } else {
      navigate("technicians");
    }
  };

  const sectionProps = { data };
  let content;
  if (section === "reports") {
    content = <ReportsSection {...sectionProps} onCreate={() => setModal({ type: "reportForm" })} onView={viewReport} onEdit={editReport} onDelete={confirmDeleteReport} />;
  } else if (section === "locations") {
    content = (
      <LocationsSection
        {...sectionProps}
        onCreate={() => setModal({ type: "locationForm" })}
        onEdit={(location) => setModal({ type: "locationForm", location })}
        onDelete={(location, count) => setModal({ type: "locationDelete", location, count })}
        onHistory={(location) => setModal({ type: "locationHistory", location })}
      />
    );
  } else if (section === "technicians") {
    content = (
      <TechniciansSection
        {...sectionProps}
        onCreate={() => setModal({ type: "techForm", mode: "create" })}
        onEditEmail={(technician) => setModal({ type: "techForm", mode: "email", technician })}
        onResetPassword={(technician) => setModal({ type: "techForm", mode: "password", technician })}
        onToggleActive={(technician) => setModal({ type: "techToggle", technician })}
      />
    );
  } else if (section === "distribution") {
    content = <DistributionSection {...sectionProps} />;
  } else if (section === "account") {
    content = (
      <Card title="My Account" icon="user" className="max-w-2xl">
        <AccountSettings />
      </Card>
    );
  } else {
    content = <OverviewSection {...sectionProps} onNavigate={navigate} onView={viewReport} onEdit={editReport} onQuickAction={quickAction} />;
  }

  return (
    <AdminLayout active={section} onSelect={navigate} onLogout={logout}>
      {content}

      {modal?.type === "reportView" && (
        <ReportDetailModal
          report={modal.report}
          location={data.locationsById.get(modal.report.location)}
          technicianEmail={data.technicianEmail(modal.report.technician)}
          onClose={close}
          onEdit={editReport}
          onDelete={confirmDeleteReport}
        />
      )}
      {modal?.type === "reportForm" && (
        <ReportFormModal report={modal.report} locations={data.locations.data || []} technicians={data.technicians.data || []} onClose={close} onSaved={onReportSaved} />
      )}
      {modal?.type === "reportDelete" && (
        <ConfirmDialog
          title="Delete service report?"
          confirmLabel="Delete report"
          message={
            <>
              The report received <strong className="text-white">{formatDateTime(modal.report.received_at)}</strong> at{" "}
              <strong className="text-white">{formatAddress(data.locationsById.get(modal.report.location))}</strong> and its{" "}
              {modal.report.attachments.length} attachment(s) will be permanently deleted. This cannot be undone.
            </>
          }
          onCancel={close}
          onConfirm={async () => {
            await deleteReport(modal.report.id);
            close();
            data.reports.reload();
            toast.success("Service report deleted.");
          }}
        />
      )}

      {modal?.type === "locationForm" && <LocationFormModal location={modal.location} onClose={close} onSaved={onLocationSaved} />}
      {modal?.type === "locationHistory" && (
        <LocationHistoryModal location={modal.location} technicianEmail={data.technicianEmail} onClose={close} onView={viewReport} />
      )}
      {modal?.type === "locationDelete" && (
        <ConfirmDialog
          title="Delete location?"
          confirmLabel="Delete location"
          message={
            <>
              <strong className="text-white">{formatAddress(modal.location)}</strong> will be permanently deleted.
              {modal.count > 0 && (
                <span className="mt-2 block text-amber-300">
                  This location has {modal.count} service report(s). Locations with service history cannot be deleted.
                </span>
              )}
            </>
          }
          onCancel={close}
          onConfirm={async () => {
            await deleteLocation(modal.location.id);
            close();
            data.locations.reload();
            toast.success("Location deleted.");
          }}
        />
      )}

      {modal?.type === "techForm" && <TechnicianFormModal mode={modal.mode} technician={modal.technician} onClose={close} onSaved={onTechnicianSaved} />}
      {modal?.type === "techToggle" && (
        <ConfirmDialog
          title={modal.technician.is_active ? "Deactivate account?" : "Activate account?"}
          confirmLabel={modal.technician.is_active ? "Deactivate" : "Activate"}
          variant={modal.technician.is_active ? "danger" : "primary"}
          message={
            modal.technician.is_active ? (
              <>
                <strong className="text-white">{modal.technician.email}</strong> will be signed out and unable to log in. Their service reports are kept.
              </>
            ) : (
              <>
                <strong className="text-white">{modal.technician.email}</strong> will be able to log in again.
              </>
            )
          }
          onCancel={close}
          onConfirm={async () => {
            const wasActive = modal.technician.is_active;
            await updateTechnician(modal.technician.id, { is_active: !wasActive });
            close();
            data.technicians.reload();
            toast.success(wasActive ? "Account deactivated." : "Account activated.");
          }}
        />
      )}
    </AdminLayout>
  );
}
