import client from "./client.js";

export const listLocations = () => client.get("/locations/").then((r) => r.data);
export const getLocation = (id) => client.get(`/locations/${id}/`).then((r) => r.data);
export const createLocation = (data) => client.post("/locations/", data).then((r) => r.data);
export const updateLocation = (id, data) => client.patch(`/locations/${id}/`, data).then((r) => r.data);
export const deleteLocation = (id) => client.delete(`/locations/${id}/`);
