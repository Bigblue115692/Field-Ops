export const PATHS = {
  login: "/login",
  dashboard: "/dashboard",
  serviceHistory: "/service-history",
};

export const homePathFor = (user) => (user?.is_staff ? PATHS.dashboard : PATHS.serviceHistory);

// Only return a remembered destination the user's role may open, so a
// crafted ?from= or history state cannot send a user somewhere unexpected.
export function postLoginPath(user, from) {
  if (typeof from === "string") {
    const allowed = user?.is_staff ? [PATHS.dashboard, PATHS.serviceHistory] : [PATHS.serviceHistory];
    if (allowed.some((p) => from === p || from.startsWith(`${p}?`) || from.startsWith(`${p}/`))) {
      return from;
    }
  }
  return homePathFor(user);
}
