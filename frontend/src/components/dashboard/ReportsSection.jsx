import { useMemo, useState } from "react";
import { formatAddress, formatDateTime, firstLine } from "../../utils/format.js";
import Button, { IconButton } from "../common/Button.jsx";
import Card from "../common/Card.jsx";
import EmptyState from "../common/EmptyState.jsx";
import ErrorBanner from "../common/ErrorBanner.jsx";
import Icon from "../common/Icon.jsx";
import { LoadingBlock } from "../common/Spinner.jsx";
import SortHeader from "./SortHeader.jsx";

const EMPTY_FILTERS = { query: "", location: "", technician: "", from: "", to: "" };

// Filtering and sorting run in the browser: the API returns every report
// and only supports a ?location= filter.
export default function ReportsSection({ data, onCreate, onView, onEdit, onDelete }) {
  const { reports, locations, technicians, locationsById, technicianEmail } = data;
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [sort, setSort] = useState({ field: "received", dir: "desc" });

  const setFilter = (field) => (e) => setFilters((f) => ({ ...f, [field]: e.target.value }));

  const onSort = (field) =>
    setSort((s) => (s.field === field ? { field, dir: s.dir === "asc" ? "desc" : "asc" } : { field, dir: field === "received" ? "desc" : "asc" }));

  const rows = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    const from = filters.from ? new Date(`${filters.from}T00:00:00`) : null;
    const to = filters.to ? new Date(`${filters.to}T23:59:59.999`) : null;

    const list = (reports.data || [])
      .map((r) => ({
        report: r,
        address: formatAddress(locationsById.get(r.location)),
        technician: technicianEmail(r.technician) || "",
        received: new Date(r.received_at),
      }))
      .filter(({ report, address, technician, received }) => {
        if (filters.location && String(report.location) !== filters.location) return false;
        if (filters.technician === "none" && report.technician != null) return false;
        if (filters.technician && filters.technician !== "none" && String(report.technician) !== filters.technician) return false;
        if (from && received < from) return false;
        if (to && received > to) return false;
        if (q) {
          const haystack = `${address} ${technician} ${report.sender_email} ${report.report_content}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      });

    const dir = sort.dir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      if (sort.field === "received") return (a.received - b.received) * dir;
      return a[sort.field].localeCompare(b[sort.field]) * dir;
    });
    return list;
  }, [reports.data, filters, sort, locationsById, technicianEmail]);

  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <Card
      title={`All Service Reports${reports.data ? ` (${rows.length})` : ""}`}
      icon="report"
      bodyClassName=""
      actions={
        <Button onClick={onCreate}>
          <Icon name="plus" className="h-4 w-4" /> New Report
        </Button>
      }
    >
      <div className="grid gap-3 border-b border-white/5 px-5 py-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="relative sm:col-span-2 xl:col-span-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            aria-label="Search reports"
            placeholder="Search address, technician, content…"
            value={filters.query}
            onChange={setFilter("query")}
            className="field-input pl-9"
          />
        </div>
        <select aria-label="Filter by location" value={filters.location} onChange={setFilter("location")} className="field-input">
          <option value="">All locations</option>
          {(locations.data || []).map((l) => (
            <option key={l.id} value={l.id}>
              {l.street_address}, {l.city}
            </option>
          ))}
        </select>
        <select aria-label="Filter by technician" value={filters.technician} onChange={setFilter("technician")} className="field-input">
          <option value="">All technicians</option>
          <option value="none">Not linked</option>
          {(technicians.data || []).map((t) => (
            <option key={t.id} value={t.id}>
              {t.email}
            </option>
          ))}
        </select>
        <input type="date" aria-label="Received from" value={filters.from} onChange={setFilter("from")} className="field-input" />
        <div className="flex gap-2">
          <input type="date" aria-label="Received to" value={filters.to} onChange={setFilter("to")} className="field-input" />
          {hasFilters && (
            <IconButton label="Clear filters" onClick={() => setFilters(EMPTY_FILTERS)} className="shrink-0 self-center">
              <Icon name="close" />
            </IconButton>
          )}
        </div>
      </div>

      {reports.error ? (
        <div className="p-5">
          <ErrorBanner message={reports.error.message} onRetry={reports.reload} />
        </div>
      ) : reports.isLoading && !reports.data ? (
        <LoadingBlock label="Loading service reports…" />
      ) : rows.length === 0 ? (
        <EmptyState
          title={hasFilters ? "No reports match your filters" : "No service reports yet"}
          message={hasFilters ? "Try adjusting the search or filters." : "Create a report to get started."}
        />
      ) : (
        <>
          <table className="hidden w-full text-sm md:table">
            <thead className="bg-white/[0.03] text-slate-300">
              <tr>
                <SortHeader label="Received" field="received" sort={sort} onSort={onSort} />
                <SortHeader label="Address" field="address" sort={sort} onSort={onSort} />
                <SortHeader label="Technician" field="technician" sort={sort} onSort={onSort} />
                <th scope="col" className="px-4 py-3 text-left font-semibold">
                  Attachments
                </th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map(({ report, address, technician }) => (
                <tr key={report.id} className="hover:bg-white/[0.03]">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-200">{formatDateTime(report.received_at)}</td>
                  <td className="px-4 py-3 text-slate-300">
                    <p>{address}</p>
                    <p className="max-w-md truncate text-xs text-slate-500">{firstLine(report.report_content)}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-300">{technician || <span className="text-slate-500">Not linked</span>}</td>
                  <td className="px-4 py-3 text-slate-400">{report.attachments.length}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <IconButton label="View report" onClick={() => onView(report)}>
                      <Icon name="eye" />
                    </IconButton>
                    <IconButton label="Edit report" onClick={() => onEdit(report)}>
                      <Icon name="edit" />
                    </IconButton>
                    <IconButton label="Delete report" onClick={() => onDelete(report)} className="hover:text-red-400">
                      <Icon name="trash" />
                    </IconButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="divide-y divide-white/5 md:hidden">
            {rows.map(({ report, address, technician }) => (
              <li key={report.id} className="px-4 py-4">
                <button type="button" onClick={() => onView(report)} className="block w-full text-left">
                  <p className="text-sm font-semibold text-white">{formatDateTime(report.received_at)}</p>
                  <p className="text-sm text-slate-300">{address}</p>
                  <p className="text-xs text-slate-500">{technician || "Not linked"}</p>
                </button>
                <div className="mt-2 flex gap-1">
                  <IconButton label="Edit report" onClick={() => onEdit(report)}>
                    <Icon name="edit" />
                  </IconButton>
                  <IconButton label="Delete report" onClick={() => onDelete(report)}>
                    <Icon name="trash" />
                  </IconButton>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
