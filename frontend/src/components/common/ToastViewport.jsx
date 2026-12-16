import Icon from "./Icon.jsx";

export default function ToastViewport({ toasts, onDismiss }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-4 sm:items-end">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.type === "error" ? "alert" : "status"}
          className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur ${
            toast.type === "error"
              ? "border-red-500/40 bg-red-950/90 text-red-100"
              : "border-emerald-500/40 bg-emerald-950/90 text-emerald-100"
          }`}
        >
          <Icon name={toast.type === "error" ? "alert" : "check"} className="mt-0.5 h-5 w-5 shrink-0" />
          <span className="flex-1">{toast.message}</span>
          <button type="button" onClick={() => onDismiss(toast.id)} aria-label="Dismiss notification" className="opacity-70 hover:opacity-100">
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
