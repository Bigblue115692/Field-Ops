import client from "./client.js";

export const login = (email, password) =>
  client.post("/auth/login/", { email, password }).then((r) => r.data);

export const logout = () => client.post("/auth/logout/");

export const getMe = () => client.get("/users/me/").then((r) => r.data);

// Returns a rotated token; every other session for the user is signed out.
export const changePassword = (currentPassword, newPassword) =>
  client
    .patch("/users/me/", { current_password: currentPassword, new_password: newPassword })
    .then((r) => r.data);
