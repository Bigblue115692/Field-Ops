import { useState } from "react";
import { parseApiError } from "../../api/errors.js";
import { createTechnician, updateTechnician } from "../../api/users.js";
import { validateEmail, validateNewPassword } from "../../utils/validation.js";
import Button from "../common/Button.jsx";
import ErrorBanner from "../common/ErrorBanner.jsx";
import { PasswordField, TextField } from "../common/FormField.jsx";
import Modal from "../common/Modal.jsx";

const MODES = {
  create: { title: "Register Technician", submit: "Register", email: true, password: true },
  email: { title: "Update Email Address", submit: "Save email", email: true, password: false },
  password: { title: "Reset Password", submit: "Reset password", email: false, password: true },
};

// mode: "create" (email + initial password), "email" or "password".
export default function TechnicianFormModal({ mode, technician, onClose, onSaved }) {
  const config = MODES[mode];
  const [email, setEmail] = useState(technician?.email ?? "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const e = {};
    if (config.email) {
      const emailError = validateEmail(email);
      if (emailError) e.email = emailError;
    }
    if (config.password) {
      const pwError = validateNewPassword(password);
      if (pwError) e.password = pwError;
      if (password !== confirm) e.confirm = "Passwords do not match.";
    }
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) return;

    setBusy(true);
    try {
      let saved;
      if (mode === "create") saved = await createTechnician(email.trim(), password);
      else if (mode === "email") saved = await updateTechnician(technician.id, { email: email.trim() });
      else saved = await updateTechnician(technician.id, { password });
      onSaved(saved, mode);
    } catch (err) {
      const parsed = parseApiError(err);
      setErrors(parsed.fieldErrors);
      setFormError(parsed.message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={config.title}
      onClose={onClose}
      size="sm"
      busy={busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="technician-form" isLoading={busy}>
            {config.submit}
          </Button>
        </>
      }
    >
      <form id="technician-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && <ErrorBanner message={formError} />}
        {mode === "password" && (
          <p className="text-sm text-slate-400">
            Set a new password for <span className="text-white">{technician.email}</span>. Their current sessions will be signed out.
          </p>
        )}
        {config.email && (
          <TextField label="Email address" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        )}
        {config.password && (
          <>
            <PasswordField
              label={mode === "create" ? "Initial password" : "New password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              hint="At least 8 characters; avoid common or all-numeric passwords."
            />
            <PasswordField label="Confirm password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
          </>
        )}
      </form>
    </Modal>
  );
}
