import client from "./client.js";

// Technician accounts only; the backend excludes admin accounts.
export const listTechnicians = () => client.get("/users/").then((r) => r.data);

export const createTechnician = (email, password) =>
  client.post("/users/", { email, password }).then((r) => r.data);

// Accepts any of: email, is_active, password.
export const updateTechnician = (id, changes) =>
  client.patch(`/users/${id}/`, changes).then((r) => r.data);
