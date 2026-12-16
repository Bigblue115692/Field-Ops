import Icon from "./Icon.jsx";

export default function Card({ title, icon, actions, children, className = "", bodyClassName = "p-5" }) {
  return (
    <section className={`glass-card ${className}`}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 px-5 py-4">
          <h2 className="flex items-center gap-2.5 text-lg font-semibold text-white">
            {icon && <Icon name={icon} className="h-5 w-5 text-blue-400" />}
            {title}
          </h2>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}
