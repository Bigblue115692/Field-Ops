import { useState } from "react";
import { parseApiError } from "../../api/errors.js";
import { downloadAttachment } from "../../api/reports.js";
import useToast from "../../hooks/useToast.js";
import Icon from "../common/Icon.jsx";
import Spinner from "../common/Spinner.jsx";

// PDFs are fetched through the authenticated API (the backend checks the
// user may see this report) and opened from an in-memory blob, so no file
// URL works without the user's session.
export default function AttachmentList({ reportId, attachments = [] }) {
  const toast = useToast();
  const [openingId, setOpeningId] = useState(null);

  const open = async (attachment) => {
    // Open the tab synchronously (inside the click) so pop-up blockers allow it.
    const tab = window.open("", "_blank");
    setOpeningId(attachment.id);
    try {
      const blob = await downloadAttachment(reportId, attachment.id);
      const url = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
      if (tab) {
        tab.location.href = url;
      } else {
        // Pop-up blocked: download instead.
        const link = document.createElement("a");
        link.href = url;
        link.download = attachment.filename;
        link.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      tab?.close();
      toast.error(parseApiError(err, "Unable to open the attachment.").message);
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-base font-semibold text-white">
          <Icon name="paperclip" className="h-5 w-5 text-blue-400" />
          Attachments ({attachments.length})
        </h3>
        <span className="text-xs text-slate-500">PDF only</span>
      </div>
      {attachments.length === 0 ? (
        <p className="rounded-lg border border-dashed border-white/10 px-4 py-4 text-sm text-slate-500">No attachments for this report.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {attachments.map((a) => (
            <li key={a.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-navy-950/60 px-3 py-3">
              <span className="flex h-10 w-9 shrink-0 items-center justify-center rounded-md bg-red-600 text-[10px] font-bold text-white">PDF</span>
              <span className="min-w-0 flex-1 truncate text-sm text-slate-200" title={a.filename}>
                {a.filename}
              </span>
              <button
                type="button"
                onClick={() => open(a)}
                disabled={openingId === a.id}
                aria-label={`Open ${a.filename}`}
                title="Open PDF"
                className="text-blue-400 hover:text-blue-300 disabled:opacity-60"
              >
                {openingId === a.id ? <Spinner className="h-5 w-5" label="Opening" /> : <Icon name="external" className="h-5 w-5" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
