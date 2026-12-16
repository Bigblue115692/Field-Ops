import Spinner from "./Spinner.jsx";

const VARIANTS = {
  primary:
    "bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-[0_0_20px_-6px_rgb(59_130_246/0.8)] hover:from-blue-500 hover:to-blue-400",
  secondary: "border border-slate-600/70 bg-navy-800/80 text-slate-100 hover:border-blue-400/60 hover:bg-navy-700",
  danger: "bg-red-600 text-white hover:bg-red-500",
  ghost: "text-slate-300 hover:bg-white/5 hover:text-white",
};

export default function Button({
  variant = "primary",
  isLoading = false,
  disabled = false,
  className = "",
  children,
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {isLoading && <Spinner className="h-4 w-4 text-current" label="Working" />}
      {children}
    </button>
  );
}

export function IconButton({ label, className = "", children, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white disabled:opacity-40 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
