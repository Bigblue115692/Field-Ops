import client from "./client.js";

export const listReports = (params = {}) =>
  client.get("/reports/", { params }).then((r) => r.data);

export const getReport = (id) => client.get(`/reports/${id}/`).then((r) => r.data);

// Builds multipart form data; new PDFs are appended to the report.
function toFormData({ files = [], ...fields }) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    form.append(key, value === null ? "" : value);
  }
  for (const file of files) {
    form.append("attachment_files", file);
  }
  return form;
}

export const createReport = (data) =>
  client.post("/reports/", toFormData(data)).then((r) => r.data);

export const updateReport = (id, data) =>
  client.patch(`/reports/${id}/`, toFormData(data)).then((r) => r.data);

export const deleteReport = (id) => client.delete(`/reports/${id}/`);

// Streams one PDF attachment (admins, or technicians assigned to the
// report's location). Resolves with a Blob.
export const downloadAttachment = (reportId, attachmentId) =>
  client
    .get(`/reports/${reportId}/attachments/${attachmentId}/`, { responseType: "blob" })
    .then((r) => r.data);
