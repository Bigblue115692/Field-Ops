import { useMemo, useState } from "react";
import { assignAndSend } from "../../api/assignments.js";
import { parseApiError } from "../../api/errors.js";
import useToast from "../../hooks/useToast.js";
import { formatAddress } from "../../utils/format.js";
import Button from "../common/Button.jsx";
import Card from "../common/Card.jsx";
import ErrorBanner from "../common/ErrorBanner.jsx";
import { SelectField } from "../common/FormField.jsx";
import Icon from "../common/Icon.jsx";
import { LoadingBlock } from "../common/Spinner.jsx";
import LocationCombobox from "./LocationCombobox.jsx";

// Assign a technician to a job site and email them the link to its
// service history. The backend grants the technician read-only access
// to that location and reports whether the email was actually sent.
export default function DistributionSection({ data }) {
  const { technicians, locations, locationsById, techniciansById } = data;
  const toast = useToast();
  const [technicianId, setTechnicianId] = useState("");
  const [locationId, setLocationId] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [result, setResult] = useState(null);

  const activeTechnicians = useMemo(
    () => (technicians.data || []).filter((t) => t.is_active).sort((a, b) => a.email.localeCompare(b.email)),
    [technicians.data],
  );
  const sortedLocations = useMemo(
    () => [...(locations.data || [])].sort((a, b) => formatAddress(a).localeCompare(formatAddress(b))),
    [locations.data],
  );

  const submit = async (e) => {
    e.preventDefault();
    if (!technicianId || locationId == null) {
      setFieldErrors({
        technician: technicianId ? undefined : "Select a technician.",
        location: locationId == null ? "Select a job site address." : undefined,
      });
      return;
    }
    setIsSending(true);
    setFieldErrors({});
    setResult(null);
    const summary = {
      technician: techniciansById.get(Number(technicianId))?.email,
      address: formatAddress(locationsById.get(locationId)),
    };
    try {
      const response = await assignAndSend(Number(technicianId), locationId);
      setResult({ ok: true, message: response.detail, created: response.created, ...summary });
      toast.success(response.detail);
    } catch (err) {
      const body = err?.response?.data;
      if (err?.response?.status === 502 && body?.email_status === "failed") {
        // Assigned, but the email was not sent: never shown as success.
        setResult({ ok: false, message: body.detail, ...summary });
        toast.error("The service history email was not sent.");
      } else {
        const parsed = parseApiError(err, "Unable to send the service history.");
        setFieldErrors(parsed.fieldErrors);
        setResult({ ok: false, message: parsed.message, ...summary });
        toast.error(parsed.message);
      }
    } finally {
      setIsSending(false);
    }
  };

  const isLoading = (technicians.isLoading && !technicians.data) || (locations.isLoading && !locations.data);
  const loadError = technicians.error || locations.error;

  return (
    <Card title="Send Service History" icon="mail" className="max-w-3xl">
      {isLoading ? (
        <LoadingBlock />
      ) : loadError ? (
        <ErrorBanner message={loadError.message} onRetry={() => (technicians.error ? technicians.reload() : locations.reload())} />
      ) : (
        <form onSubmit={submit} noValidate className="space-y-5">
          <p className="text-sm text-slate-300">
            Assign a technician to a job site. They are emailed a secure link to the site's complete service history and
            can view it, read-only, after signing in.
          </p>
          <SelectField
            label="Technician"
            value={technicianId}
            error={fieldErrors.technician}
            disabled={isSending}
            onChange={(e) => {
              setTechnicianId(e.target.value);
              setFieldErrors((f) => ({ ...f, technician: undefined }));
            }}
          >
            <option value="">{activeTechnicians.length ? "Select a technician" : "No active technicians"}</option>
            {activeTechnicians.map((t) => (
              <option key={t.id} value={t.id}>
                {t.email}
              </option>
            ))}
          </SelectField>
          <LocationCombobox
            locations={sortedLocations}
            value={locationId}
            error={fieldErrors.location}
            disabled={isSending}
            onChange={(id) => {
              setLocationId(id);
              setFieldErrors((f) => ({ ...f, location: undefined }));
            }}
          />
          <Button type="submit" isLoading={isSending} className="w-full sm:w-auto">
            <Icon name="mail" className="h-4 w-4" /> Assign &amp; Send Service History
          </Button>

          {result && (
            <div
              role="status"
              className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${
                result.ok ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-100" : "border-red-500/40 bg-red-950/40 text-red-100"
              }`}
            >
              <Icon name={result.ok ? "check" : "alert"} className={`mt-0.5 h-5 w-5 shrink-0 ${result.ok ? "text-emerald-400" : "text-red-400"}`} />
              <div className="space-y-1">
                <p className="font-semibold">{result.ok ? "Email sent" : "Email not sent"}</p>
                <p>{result.message}</p>
                {result.technician && (
                  <p className="text-xs opacity-80">
                    {result.technician} · {result.address}
                  </p>
                )}
              </div>
            </div>
          )}
        </form>
      )}
    </Card>
  );
}
