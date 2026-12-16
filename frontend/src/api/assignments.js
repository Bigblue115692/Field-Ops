import client from "./client.js";

// Assigns the technician to the location and emails them its service
// history link. Resolves with { detail, created, email_status, assignment }.
// A failed email is a 502 whose body carries the same fields.
export const assignAndSend = (technicianId, locationId) =>
  client.post("/assignments/", { technician: technicianId, location: locationId }).then((r) => r.data);
