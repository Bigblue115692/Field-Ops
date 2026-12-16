import { useState } from "react";
import { parseApiError } from "../../api/errors.js";
import Button from "./Button.jsx";
import ErrorBanner from "./ErrorBanner.jsx";
import Modal from "./Modal.jsx";

// Confirmation prompt for destructive operations. `onConfirm` may be
// async; its errors are shown in the dialog instead of closing it.
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = "Confirm",
  variant = "danger",
  onConfirm,
  onCancel,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const handleConfirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      setError(parseApiError(err).message);
      setBusy(false);
    }
  };

  return (
    <Modal
      title={title}
      onClose={onCancel}
      size="sm"
      busy={busy}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant={variant} onClick={handleConfirm} isLoading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm text-slate-300">
        {error && <ErrorBanner message={error} />}
        <div>{message}</div>
      </div>
    </Modal>
  );
}
