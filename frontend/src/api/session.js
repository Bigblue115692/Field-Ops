// The DRF token lives in sessionStorage: it survives reloads and in-app
// navigation but is discarded when the tab is closed. It is never logged.
const TOKEN_KEY = "fieldops.token";

export function getToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  sessionStorage.removeItem(TOKEN_KEY);
}
