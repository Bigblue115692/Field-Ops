import { formatDateTime } from "../../utils/format.js";
import Badge from "../common/Badge.jsx";
import Button from "../common/Button.jsx";
import Icon from "../common/Icon.jsx";
import Spinner from "../common/Spinner.jsx";

// AI summary of the location's service history. Read-only and separate
// from the original reports: whatever happens here, the reports below stay
// fully available. The summary is rendered as plain text, never as HTML.
export default function SummaryPanel({ status, data, onRetry }) {
  if (status === "idle" || status === "hidden" || status === "empty") return null;

  let body;
  if (status === "ready") {
    const partial = data.reports_summarized < data.report_count;
    body = (
      <>
        <p className="whitespace-pre-line leading-relaxed text-slate-200">{data.summary}</p>
        <p className="mt-4 border-t border-white/10 pt-3 text-xs text-slate-400">
          Generated {formatDateTime(data.generated_at)} from{" "}
          {partial ? `the newest ${data.reports_summarized} of ${data.report_count}` : data.report_count}{" "}
          {data.report_count === 1 ? "report" : "reports"}.
          {data.pdfs_included === false && " PDF attachments could not be read for this summary."} AI-generated:
          check important details against the original reports below.
        </p>
      </>
    );
  } else if (status === "failed") {
    body = (
      <div className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
        <Icon name="alert" className="h-5 w-5 shrink-0 text-amber-400" />
        <span className="flex-1">
          The AI summary is unavailable right now. The original service reports below are not affected.
        </span>
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  } else {
    body = (
      <div className="flex items-center gap-3 text-sm text-slate-300">
        <Spinner label="Generating summary" />
        <span>Generating a summary of this site&apos;s service history… The reports below are ready to use.</span>
      </div>
    );
  }

  return (
    <section aria-labelledby="ai-summary-heading" aria-live="polite" className="glass-card p-5 sm:p-6">
      <header className="mb-3 flex flex-wrap items-center gap-3">
        <h2 id="ai-summary-heading" className="flex items-center gap-2.5 text-xl font-semibold text-white">
          <Icon name="bolt" className="h-6 w-6 text-blue-400" /> AI Summary
        </h2>
        <Badge tone="blue">AI-generated</Badge>
      </header>
      {body}
    </section>
  );
}
