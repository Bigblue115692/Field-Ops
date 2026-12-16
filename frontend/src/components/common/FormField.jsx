import { useId, useState } from "react";
import Icon from "./Icon.jsx";

export function FormField({ label, error, hint, children, id }) {
  return (
    <div>
      {label && (
        <label htmlFor={id} className="field-label">
          {label}
        </label>
      )}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({ label, error, hint, className = "", ...inputProps }) {
  const id = useId();
  return (
    <FormField label={label} error={error} hint={hint} id={id}>
      <input
        id={id}
        className={`field-input ${className}`}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...inputProps}
      />
    </FormField>
  );
}

export function TextAreaField({ label, error, hint, ...props }) {
  const id = useId();
  return (
    <FormField label={label} error={error} hint={hint} id={id}>
      <textarea
        id={id}
        className="field-input min-h-36 resize-y"
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      />
    </FormField>
  );
}

export function SelectField({ label, error, hint, children, ...props }) {
  const id = useId();
  return (
    <FormField label={label} error={error} hint={hint} id={id}>
      <select
        id={id}
        className="field-input"
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      >
        {children}
      </select>
    </FormField>
  );
}

export function PasswordField({ label, error, hint, ...inputProps }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <FormField label={label} error={error} hint={hint} id={id}>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          className="field-input pr-11"
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          {...inputProps}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 hover:text-white"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          <Icon name={visible ? "eyeOff" : "eye"} className="h-5 w-5" />
        </button>
      </div>
    </FormField>
  );
}
