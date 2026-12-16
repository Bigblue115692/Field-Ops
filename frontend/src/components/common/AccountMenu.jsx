import { useEffect, useRef, useState } from "react";
import useAuth from "../../hooks/useAuth.js";
import Icon from "./Icon.jsx";

// Header account chip with a dropdown for account settings and log out.
export default function AccountMenu({ onOpenAccount, onLogout }) {
  const { user, isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (event) => {
      if (event.type === "keydown" ? event.key === "Escape" : !ref.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="glass-card flex items-center gap-3 rounded-xl px-3 py-2 text-left hover:border-blue-400/50"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600/80 text-white">
          <Icon name="user" className="h-5 w-5" />
        </span>
        <span className="hidden min-w-0 sm:block">
          <span className="inline-block rounded-full bg-blue-600 px-2 text-[10px] font-semibold uppercase tracking-wide text-white">
            {isAdmin ? "Admin" : "Electrician"}
          </span>
          <span className="block max-w-[14rem] truncate text-sm text-slate-200">{user?.email}</span>
        </span>
        <Icon name="chevronDown" className="h-4 w-4 text-slate-400" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-xl border border-blue-500/30 bg-navy-900 shadow-2xl">
          <p className="truncate border-b border-white/10 px-4 py-3 text-xs text-slate-400 sm:hidden">{user?.email}</p>
          <button
            role="menuitem"
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenAccount();
            }}
            className="flex w-full items-center gap-3 px-4 py-3 text-sm text-slate-200 hover:bg-white/5"
          >
            <Icon name="settings" className="h-4 w-4" /> Account settings
          </button>
          <button
            role="menuitem"
            type="button"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
            className="flex w-full items-center gap-3 px-4 py-3 text-sm text-red-300 hover:bg-white/5"
          >
            <Icon name="logout" className="h-4 w-4" /> Log out
          </button>
        </div>
      )}
    </div>
  );
}
