import { useEffect, useMemo, useState } from "react";
import { formatDateTime, firstLine } from "../../utils/format.js";
import EmptyState from "../common/EmptyState.jsx";
import Icon from "../common/Icon.jsx";

const PAGE_SIZE = 6;
const EMPTY_FILTERS = { query: "", from: "", to: "" };

export default function ReportList({ reports, selectedId, onSelect }) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [order, setOrder] = useState("desc");
  const [page, setPage] = useState(1);

  const rows = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    const from = filters.from ? new Date(`${filters.from}T00:00:00`) : null;
    const to = filters.to ? new Date(`${filters.to}T23:59:59.999`) : null;
    const list = reports.filter((r) => {
      const received = new Date(r.received_at);
      if (from && received < from) return false;
      if (to && received > to) return false;
      if (q && !`${r.report_content} ${r.sender_email}`.toLowerCase().includes(q)) return false;
      return true;
    });
    list.sort((a, b) => (new Date(a.received_at) - new Date(b.received_at)) * (order === "asc" ? 1 : -1));
    return list;
  }, [reports, filters, order]);

  useEffect(() => setPage(1), [filters, order]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const setFilter = (field) => (e) => setFilters((f) => ({ ...f, [field]: e.target.value }));
  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <section className="glass-card flex flex-col">
      <header className="flex items-center justify-between gap-3 px-5 pt-5">
        <h2 className="flex items-center gap-2.5 whitespace-nowrap text-base font-semibold text-white sm:text-lg">
          <Icon name="report" className="h-6 w-6 text-blue-400" /> Service Reports ({rows.length})
        </h2>
        <label htmlFor="history-order" className="sr-only">
          Sort order
        </label>
        <select id="history-order" value={order} onChange={(e) => setOrder(e.target.value)} className="field-input w-auto py-1.5">
          <option value="desc">Most Recent</option>
          <option value="asc">Oldest First</option>
        </select>
      </header>

      <div className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-2">
        <div className="relative sm:col-span-2">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input type="search" aria-label="Search report content" placeholder="Search report content…" value={filters.query} onChange={setFilter("query")} className="field-input pl-9" />
        </div>
        <input type="date" aria-label="Received from" value={filters.from} onChange={setFilter("from")} className="field-input" />
        <input type="date" aria-label="Received to" value={filters.to} onChange={setFilter("to")} className="field-input" />
        {hasFilters && (
          <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="justify-self-start text-xs font-semibold text-blue-400 hover:text-blue-300 sm:col-span-2">
            Clear filters
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No reports match your filters" message="Try a different search or date range." />
      ) : (
        <ul className="flex-1 space-y-2 px-5">
          {visible.map((r) => {
            const selected = r.id === selectedId;
            return (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => onSelect(r.id)}
                  aria-current={selected ? "true" : undefined}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition ${
                    selected
                      ? "border-blue-400 bg-blue-600/25 shadow-[0_0_20px_-6px_rgb(59_130_246/0.8)]"
                      : "border-white/10 bg-navy-950/40 hover:border-blue-400/50"
                  }`}
                >
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${selected ? "bg-blue-600 text-white" : "bg-navy-800 text-slate-300"}`}>
                    <Icon name="report" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-white">{formatDateTime(r.received_at)}</span>
                    <span className="block truncate text-xs text-slate-400">{firstLine(r.report_content, 70)}</span>
                  </span>
                  {r.attachments.length > 0 && (
                    <span className="flex items-center gap-1 text-xs text-slate-400" title={`${r.attachments.length} attachment(s)`}>
                      <Icon name="paperclip" className="h-4 w-4" />
                      {r.attachments.length}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {pageCount > 1 && (
        <nav aria-label="Report pages" className="flex items-center justify-center gap-2 px-5 py-4">
          <button type="button" aria-label="Previous page" disabled={current === 1} onClick={() => setPage(current - 1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-slate-300 disabled:opacity-30">
            <Icon name="chevronLeft" className="h-4 w-4" />
          </button>
          {pageCount > 7 ? (
            <span className="px-2 text-sm text-slate-300">
              Page {current} of {pageCount}
            </span>
          ) : Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              aria-label={`Page ${n}`}
              aria-current={n === current ? "page" : undefined}
              onClick={() => setPage(n)}
              className={`h-9 w-9 rounded-lg text-sm font-semibold ${n === current ? "bg-blue-600 text-white" : "border border-white/10 text-slate-300 hover:border-blue-400/50"}`}
            >
              {n}
            </button>
          ))}
          <button type="button" aria-label="Next page" disabled={current === pageCount} onClick={() => setPage(current + 1)} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-slate-300 disabled:opacity-30">
            <Icon name="chevronRight" className="h-4 w-4" />
          </button>
        </nav>
      )}
      {pageCount <= 1 && <div className="h-5" />}
    </section>
  );
}
