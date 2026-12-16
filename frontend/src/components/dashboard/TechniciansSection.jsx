import { useMemo, useState } from "react";
import Badge from "../common/Badge.jsx";
import Button, { IconButton } from "../common/Button.jsx";
import Card from "../common/Card.jsx";
import EmptyState from "../common/EmptyState.jsx";
import ErrorBanner from "../common/ErrorBanner.jsx";
import Icon from "../common/Icon.jsx";
import { LoadingBlock } from "../common/Spinner.jsx";

const STATUS_FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "inactive", label: "Inactive" },
];

export default function TechniciansSection({ data, onCreate, onEditEmail, onResetPassword, onToggleActive }) {
  const { technicians } = data;
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (technicians.data || []).filter(
      (t) =>
        (!q || t.email.toLowerCase().includes(q)) &&
        (status === "all" || (status === "active" ? t.is_active : !t.is_active)),
    );
  }, [technicians.data, query, status]);

  return (
    <Card
      title={`Technicians${technicians.data ? ` (${rows.length})` : ""}`}
      icon="users"
      bodyClassName=""
      actions={
        <Button onClick={onCreate}>
          <Icon name="userPlus" className="h-4 w-4" /> Register Technician
        </Button>
      }
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-white/5 px-5 py-4">
        <div className="relative min-w-56 flex-1 sm:max-w-md">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input type="search" aria-label="Search technicians by email" placeholder="Search by email…" value={query} onChange={(e) => setQuery(e.target.value)} className="field-input pl-9" />
        </div>
        <div role="group" aria-label="Filter by status" className="flex rounded-lg border border-slate-600/60 p-0.5">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={status === f.key}
              onClick={() => setStatus(f.key)}
              className={`rounded-md px-3 py-1.5 text-sm ${status === f.key ? "bg-blue-600 text-white" : "text-slate-300 hover:text-white"}`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {technicians.error ? (
        <div className="p-5">
          <ErrorBanner message={technicians.error.message} onRetry={technicians.reload} />
        </div>
      ) : technicians.isLoading && !technicians.data ? (
        <LoadingBlock label="Loading technicians…" />
      ) : rows.length === 0 ? (
        <EmptyState icon="users" title={technicians.data?.length ? "No technicians match" : "No technicians registered"} message={technicians.data?.length ? "Try a different search or status." : "Register an electrician to get started."} />
      ) : (
        <ul className="divide-y divide-white/5">
          {rows.map((t) => (
            <li key={t.id} className={`flex flex-wrap items-center gap-3 px-5 py-3 sm:flex-nowrap ${t.is_active ? "" : "opacity-75"}`}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${t.is_active ? "bg-amber-600/30 text-amber-200" : "bg-slate-700/50 text-slate-400"}`}>
                <Icon name="user" />
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-white">{t.email}</span>
              <Badge tone={t.is_active ? "green" : "gray"}>{t.is_active ? "Active" : "Inactive"}</Badge>
              <div className="flex">
                <IconButton label="Update email" onClick={() => onEditEmail(t)}>
                  <Icon name="mail" />
                </IconButton>
                <IconButton label="Reset password" onClick={() => onResetPassword(t)}>
                  <Icon name="key" />
                </IconButton>
                <IconButton
                  label={t.is_active ? "Deactivate account" : "Activate account"}
                  onClick={() => onToggleActive(t)}
                  className={t.is_active ? "hover:text-red-400" : "hover:text-emerald-400"}
                >
                  <Icon name="power" />
                </IconButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
