import { formatDateTime } from "../../utils/format.js";
import Icon from "../common/Icon.jsx";
import AttachmentList from "./AttachmentList.jsx";

function MetaItem({ icon, label, value }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <Icon name={icon} className="mt-0.5 h-6 w-6 shrink-0 text-slate-300" />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-white">{label}</p>
        <p className="truncate text-sm text-slate-300" title={value}>
          {value}
        </p>
      </div>
    </div>
  );
}

// Read-only view of one service report and its attachments.
export default function ReportDetail({ report, technicianEmail, address, showTechnician = true }) {
  return (
    <div className="space-y-6">
      {address && (
        <p className="flex items-center gap-2 text-sm text-slate-300">
          <Icon name="pin" className="h-4 w-4 text-blue-400" /> {address}
        </p>
      )}
      <div className={`grid gap-4 border-y border-white/10 py-4 ${showTechnician ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        <MetaItem icon="mail" label="Sender" value={report.sender_email} />
        {showTechnician && <MetaItem icon="user" label="Technician" value={technicianEmail || "Not linked"} />}
        <MetaItem icon="calendar" label="Received" value={formatDateTime(report.received_at)} />
      </div>
      <section>
        <h3 className="mb-3 flex items-center gap-2 text-base font-semibold text-white">
          <Icon name="edit" className="h-5 w-5 text-blue-400" /> Report Details
        </h3>
        <div className="whitespace-pre-wrap break-words rounded-xl border border-white/10 bg-navy-950/60 px-4 py-4 text-sm leading-relaxed text-slate-200">
          {report.report_content}
        </div>
      </section>
      <AttachmentList reportId={report.id} attachments={report.attachments} />
    </div>
  );
}
