import { useState } from "react";
import { parseApiError } from "../../api/errors.js";
import { createReport, updateReport } from "../../api/reports.js";
import { formatAddress, fromLocalInputValue, toLocalInputValue } from "../../utils/format.js";
import { validateEmail, validatePdfFiles } from "../../utils/validation.js";
import Button from "../common/Button.jsx";
import ErrorBanner from "../common/ErrorBanner.jsx";
import { FormField, SelectField, TextAreaField, TextField } from "../common/FormField.jsx";
import Modal from "../common/Modal.jsx";

export default function ReportFormModal({ report, locations, technicians, onClose, onSaved }) {
  const isEdit = Boolean(report);
  const [values, setValues] = useState({
    location: report?.location ?? "",
    technician: report?.technician ?? "",
    sender_email: report?.sender_email ?? "",
    received_at: toLocalInputValue(report?.received_at),
    report_content: report?.report_content ?? "",
  });
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }));

  const validate = () => {
    const e = {};
    if (!values.location) e.location = "Select a location.";
    if (!values.received_at) e.received_at = "Received date and time are required.";
    if (!values.report_content.trim()) e.report_content = "Report content is required.";
    if (values.sender_email.trim()) {
      const emailError = validateEmail(values.sender_email);
      if (emailError) e.sender_email = emailError;
    } else if (isEdit) {
      e.sender_email = "Sender email is required.";
    } else if (!values.technician) {
      e.sender_email = "Provide a sender email or select a technician.";
    }
    const fileError = validatePdfFiles(files);
    if (fileError) e.attachment_files = fileError;
    return e;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const e = validate();
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) return;

    const payload = {
      location: values.location,
      // An empty value clears the technician on edit; on create it is omitted.
      technician: values.technician || (isEdit ? null : undefined),
      // Omitted on create so the backend defaults it to the technician's email.
      sender_email: values.sender_email.trim() || undefined,
      received_at: fromLocalInputValue(values.received_at),
      report_content: values.report_content,
      files,
    };

    setBusy(true);
    try {
      const saved = isEdit ? await updateReport(report.id, payload) : await createReport(payload);
      onSaved(saved, isEdit);
    } catch (err) {
      const parsed = parseApiError(err);
      setErrors(parsed.fieldErrors);
      setFormError(parsed.message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={isEdit ? "Edit Service Report" : "New Service Report"}
      onClose={onClose}
      size="lg"
      busy={busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="report-form" isLoading={busy}>
            {isEdit ? "Save changes" : "Create report"}
          </Button>
        </>
      }
    >
      <form id="report-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <ErrorBanner message={formError} />}
        <SelectField label="Location" value={values.location} onChange={set("location")} error={errors.location}>
          <option value="">Select a location…</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {formatAddress(l)}
            </option>
          ))}
        </SelectField>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="Technician (optional)" value={values.technician} onChange={set("technician")} error={errors.technician}>
            <option value="">Not linked</option>
            {technicians.map((t) => (
              <option key={t.id} value={t.id}>
                {t.email}
                {t.is_active ? "" : " (inactive)"}
              </option>
            ))}
          </SelectField>
          <TextField
            label={isEdit ? "Sender email" : "Sender email (optional)"}
            type="email"
            value={values.sender_email}
            onChange={set("sender_email")}
            error={errors.sender_email}
            hint={isEdit ? undefined : "Defaults to the technician's email."}
          />
        </div>
        <TextField label="Received" type="datetime-local" value={values.received_at} onChange={set("received_at")} error={errors.received_at} />
        <TextAreaField label="Report content" value={values.report_content} onChange={set("report_content")} error={errors.report_content} />

        <FormField label="Add PDF attachments" id="report-files" error={errors.attachment_files} hint="PDF only, up to 10 MB each.">
          <input
            id="report-files"
            type="file"
            accept="application/pdf,.pdf"
            multiple
            onChange={(e) => setFiles(Array.from(e.target.files || []))}
            className="block w-full text-sm text-slate-300 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-600 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-blue-500"
          />
        </FormField>
        {isEdit && report.attachments.length > 0 && (
          <div className="text-sm text-slate-400">
            <p className="mb-1">Existing attachments (new files are added to these):</p>
            <ul className="list-inside list-disc">
              {report.attachments.map((a) => (
                <li key={a.id} className="truncate">
                  {a.filename}
                </li>
              ))}
            </ul>
          </div>
        )}
      </form>
    </Modal>
  );
}
