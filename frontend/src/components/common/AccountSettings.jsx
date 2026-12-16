import { useState } from "react";
import { parseApiError } from "../../api/errors.js";
import useAuth from "../../hooks/useAuth.js";
import useToast from "../../hooks/useToast.js";
import { validateNewPassword } from "../../utils/validation.js";
import Badge from "./Badge.jsx";
import Button from "./Button.jsx";
import ErrorBanner from "./ErrorBanner.jsx";
import { PasswordField } from "./FormField.jsx";

const EMPTY = { current: "", next: "", confirm: "" };

// Account details plus a password change form; used by both roles.
export default function AccountSettings() {
  const { user, isAdmin, changePassword } = useAuth();
  const toast = useToast();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  const update = (field) => (event) => setValues((v) => ({ ...v, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!values.current) nextErrors.current = "Current password is required.";
    const pwError = validateNewPassword(values.next);
    if (pwError) nextErrors.next = pwError;
    if (values.next !== values.confirm) nextErrors.confirm = "Passwords do not match.";
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length) return;

    setBusy(true);
    try {
      await changePassword(values.current, values.next);
      setValues(EMPTY);
      toast.success("Password changed. Other sessions have been signed out.");
    } catch (err) {
      const parsed = parseApiError(err);
      setErrors({ current: parsed.fieldErrors.current_password, next: parsed.fieldErrors.new_password });
      setFormError(parsed.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <dl className="grid gap-4 rounded-xl border border-white/10 bg-navy-950/50 p-4 sm:grid-cols-3">
        <div className="min-w-0">
          <dt className="text-xs uppercase tracking-wide text-slate-500">Email</dt>
          <dd className="mt-1 truncate text-sm text-white">{user?.email}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Role</dt>
          <dd className="mt-1 text-sm text-white">{isAdmin ? "Office Admin" : "Electrician"}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-500">Status</dt>
          <dd className="mt-1">
            <Badge tone={user?.is_active ? "green" : "gray"}>{user?.is_active ? "Active" : "Inactive"}</Badge>
          </dd>
        </div>
      </dl>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <h3 className="text-base font-semibold text-white">Change password</h3>
        {formError && <ErrorBanner message={formError} />}
        <PasswordField label="Current password" autoComplete="current-password" value={values.current} onChange={update("current")} error={errors.current} />
        <PasswordField label="New password" autoComplete="new-password" value={values.next} onChange={update("next")} error={errors.next} hint="At least 8 characters; avoid common or all-numeric passwords." />
        <PasswordField label="Confirm new password" autoComplete="new-password" value={values.confirm} onChange={update("confirm")} error={errors.confirm} />
        <div className="flex justify-end">
          <Button type="submit" isLoading={busy}>
            Update password
          </Button>
        </div>
      </form>
    </div>
  );
}
