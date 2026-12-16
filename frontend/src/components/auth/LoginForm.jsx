import { useState } from "react";
import { parseApiError } from "../../api/errors.js";
import { validateEmail } from "../../utils/validation.js";
import Button from "../common/Button.jsx";
import ErrorBanner from "../common/ErrorBanner.jsx";
import { PasswordField, TextField } from "../common/FormField.jsx";
import Icon from "../common/Icon.jsx";

export default function LoginForm({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    const emailError = validateEmail(email);
    if (emailError) nextErrors.email = emailError;
    if (!password) nextErrors.password = "Password is required.";
    setErrors(nextErrors);
    setFormError(null);
    if (Object.keys(nextErrors).length) return;

    setBusy(true);
    try {
      await onLogin(email.trim(), password);
    } catch (err) {
      const parsed = parseApiError(err);
      // Never reveal whether the email or the password was wrong.
      setFormError(parsed.status === 400 ? "Invalid email address or password." : parsed.message);
      setPassword("");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError && <ErrorBanner message={formError} />}
      <TextField
        label="Email address"
        type="email"
        autoComplete="email"
        inputMode="email"
        placeholder="you@company.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={errors.email}
        disabled={busy}
      />
      <PasswordField
        label="Password"
        autoComplete="current-password"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={errors.password}
        disabled={busy}
      />
      <Button type="submit" isLoading={busy} className="w-full py-3">
        {busy ? "Signing in…" : "Sign In"}
        {!busy && <Icon name="login" className="h-4 w-4" />}
      </Button>
    </form>
  );
}
