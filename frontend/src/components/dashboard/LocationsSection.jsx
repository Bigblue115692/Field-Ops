import { useMemo, useState } from "react";
import { formatAddress } from "../../utils/format.js";
import Button, { IconButton } from "../common/Button.jsx";
import Card from "../common/Card.jsx";
import EmptyState from "../common/EmptyState.jsx";
import ErrorBanner from "../common/ErrorBanner.jsx";
import Icon from "../common/Icon.jsx";
import { LoadingBlock } from "../common/Spinner.jsx";

export default function LocationsSection({ data, onCreate, onEdit, onDelete, onHistory }) {
  const { locations, reports } = data;
  const [query, setQuery] = useState("");

  const reportCounts = useMemo(() => {
    const counts = new Map();
    for (const r of reports.data || []) counts.set(r.location, (counts.get(r.location) || 0) + 1);
    return counts;
  }, [reports.data]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (locations.data || [])
      .filter((l) => !q || formatAddress(l).toLowerCase().includes(q))
      .sort((a, b) => a.street_address.localeCompare(b.street_address));
  }, [locations.data, query]);

  return (
    <Card
      title={`Locations${locations.data ? ` (${rows.length})` : ""}`}
      icon="pin"
      bodyClassName=""
      actions={
        <Button onClick={onCreate}>
          <Icon name="plus" className="h-4 w-4" /> Add Location
        </Button>
      }
    >
      <div className="border-b border-white/5 px-5 py-4">
        <div className="relative max-w-md">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            aria-label="Search locations by address"
            placeholder="Search by address…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="field-input pl-9"
          />
        </div>
      </div>

      {locations.error ? (
        <div className="p-5">
          <ErrorBanner message={locations.error.message} onRetry={locations.reload} />
        </div>
      ) : locations.isLoading && !locations.data ? (
        <LoadingBlock label="Loading locations…" />
      ) : rows.length === 0 ? (
        <EmptyState icon="pin" title={query ? "No locations match your search" : "No locations yet"} message={query ? "Try a different address." : "Add a location to get started."} />
      ) : (
        <ul className="divide-y divide-white/5">
          {rows.map((l) => {
            const count = reportCounts.get(l.id) || 0;
            return (
              <li key={l.id} className="flex flex-wrap items-center gap-3 px-5 py-3 sm:flex-nowrap">
                <button type="button" onClick={() => onHistory(l)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-600/20 text-violet-300">
                    <Icon name="pin" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-white">{l.street_address}</span>
                    <span className="block truncate text-xs text-slate-400">
                      {l.city}, {l.state} {l.zip_code}
                    </span>
                  </span>
                </button>
                <span className="text-xs text-slate-400">
                  {reports.data ? `${count} report${count === 1 ? "" : "s"}` : ""}
                </span>
                <div className="flex">
                  <IconButton label="View service history" onClick={() => onHistory(l)}>
                    <Icon name="eye" />
                  </IconButton>
                  <IconButton label="Edit location" onClick={() => onEdit(l)}>
                    <Icon name="edit" />
                  </IconButton>
                  <IconButton label="Delete location" onClick={() => onDelete(l, count)} className="hover:text-red-400">
                    <Icon name="trash" />
                  </IconButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
