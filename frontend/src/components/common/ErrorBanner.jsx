import Icon from "./Icon.jsx";

export default function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-3 rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-3 text-sm text-red-200">
      <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
      <span className="flex-1">{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="font-semibold text-red-100 underline underline-offset-2">
          Retry
        </button>
      )}
    </div>
  );
}
