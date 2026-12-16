const dateTimeFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

export const formatDateTime = (iso) => (iso ? dateTimeFormat.format(new Date(iso)) : "—");
export const formatDate = (iso) => (iso ? dateFormat.format(new Date(iso)) : "—");

export const formatAddress = (location) =>
  location ? `${location.street_address}, ${location.city}, ${location.state} ${location.zip_code}` : "Unknown location";

export const cityLine = (location) => (location ? `${location.city}, ${location.state} ${location.zip_code}` : "");

// <input type="datetime-local"> works in local time without a zone.
export function toLocalInputValue(iso) {
  const d = iso ? new Date(iso) : new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const fromLocalInputValue = (value) => new Date(value).toISOString();

export function firstLine(text, max = 90) {
  const line = (text || "").trim().split(/\r?\n/)[0] || "";
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}
