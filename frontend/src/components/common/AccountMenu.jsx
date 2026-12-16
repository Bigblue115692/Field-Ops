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
        className="flex items-center gap-3 rounded-xl border border-sky-400/40 bg-[linear-gradient(135deg,rgb(12_26_66/0.92),rgb(8_14_42/0.92))] px-3 py-2.5 text-left shadow-[0_0_20px_-6px_rgb(56_189_248/0.55)] transition hover:border-sky-300/70 sm:px-4"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-400 to-blue-700 text-white shadow-[0_0_14px_-2px_rgb(56_189_248/0.8)] sm:h-11 sm:w-11">
          <Icon name="user" className="h-5 w-5 sm:h-6 sm:w-6" strokeWidth={2} />
        </span>
        <span className="hidden min-w-0 pr-2 sm:block">
          <span className="inline-block rounded-md bg-gradient-to-r from-blue-600 to-sky-500 px-2 py-px text-[10px] font-bold uppercase tracking-wider text-white shadow-[0_0_10px_-2px_rgb(56_189_248/0.8)]">
            {isAdmin ? "Admin" : "Electrician"}
          </span>
          <span className="mt-0.5 block max-w-[14rem] truncate text-[15px] text-white">{user?.email}</span>
        </span>
        <Icon name="chevronDown" className="h-5 w-5 text-slate-200" />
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
