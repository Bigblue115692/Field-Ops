import Icon from "./Icon.jsx";

export default function Card({ title, icon, actions, children, className = "", bodyClassName = "p-5", divider = true }) {
  return (
    <section className={`glass-card ${className}`}>
      {(title || actions) && (
        <header className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6 ${divider ? "border-b border-white/10" : ""}`}>
          <h2 className="flex items-center gap-3 text-lg font-bold text-white sm:text-xl">
            {icon && <Icon name={icon} className="h-6 w-6 text-cyan-300 drop-shadow-[0_0_8px_rgb(34_211_238/0.7)]" strokeWidth={2} />}
            {title}
          </h2>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}
