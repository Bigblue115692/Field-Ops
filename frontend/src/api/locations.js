import client from "./client.js";

export const listLocations = () => client.get("/locations/").then((r) => r.data);
export const getLocation = (id) => client.get(`/locations/${id}/`).then((r) => r.data);
export const createLocation = (data) => client.post("/locations/", data).then((r) => r.data);
export const updateLocation = (id, data) => client.patch(`/locations/${id}/`, data).then((r) => r.data);
export const deleteLocation = (id) => client.delete(`/locations/${id}/`);

// AI service history summary. Resolves with { status: "ready", summary, ... },
// { status: "pending" } (HTTP 202, poll again) or { status: "empty" };
// rejects with 503 when generation failed.
export const getLocationSummary = (id) => client.get(`/locations/${id}/summary/`).then((r) => r.data);
