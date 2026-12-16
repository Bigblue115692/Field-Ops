import { useState } from "react";
import { parseApiError } from "../../api/errors.js";
import { createLocation, updateLocation } from "../../api/locations.js";
import Button from "../common/Button.jsx";
import ErrorBanner from "../common/ErrorBanner.jsx";
import { TextField } from "../common/FormField.jsx";
import Modal from "../common/Modal.jsx";

const FIELDS = [
  { name: "street_address", label: "Street address", max: 255 },
  { name: "city", label: "City", max: 100 },
  { name: "state", label: "State", max: 50 },
  { name: "zip_code", label: "ZIP code", max: 10 },
];

export default function LocationFormModal({ location, onClose, onSaved }) {
  const isEdit = Boolean(location);
  const [values, setValues] = useState(() => Object.fromEntries(FIELDS.map((f) => [f.name, location?.[f.name] ?? ""])));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmed = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]));
    const e = {};
    for (const f of FIELDS) {
      if (!trimmed[f.name]) e[f.name] = `${f.label} is required.`;
      else if (trimmed[f.name].length > f.max) e[f.name] = `${f.label} must be at most ${f.max} characters.`;
    }
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) return;

    setBusy(true);
    try {
      const saved = isEdit ? await updateLocation(location.id, trimmed) : await createLocation(trimmed);
      onSaved(saved, isEdit);
    } catch (err) {
      const parsed = parseApiError(err);
      setErrors(parsed.fieldErrors);
      setFormError(parsed.message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={isEdit ? "Edit Location" : "Add Location"}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="location-form" isLoading={busy}>
            {isEdit ? "Save changes" : "Add location"}
          </Button>
        </>
      }
    >
      <form id="location-form" onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
        {formError && (
          <div className="sm:col-span-2">
            <ErrorBanner message={formError} />
          </div>
        )}
        {FIELDS.map((f) => (
          <div key={f.name} className={f.name === "street_address" ? "sm:col-span-2" : ""}>
            <TextField
              label={f.label}
              value={values[f.name]}
              maxLength={f.max}
              onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
              error={errors[f.name]}
            />
          </div>
        ))}
      </form>
    </Modal>
  );
}
