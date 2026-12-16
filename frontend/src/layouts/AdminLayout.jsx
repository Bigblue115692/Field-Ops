import { useState } from "react";
import AccountMenu from "../components/common/AccountMenu.jsx";
import { IconButton } from "../components/common/Button.jsx";
import Icon from "../components/common/Icon.jsx";
import Logo from "../components/common/Logo.jsx";

export const ADMIN_SECTIONS = [
  { key: "overview", label: "Dashboard", icon: "home", title: "Office Admin Dashboard", subtitle: "Manage service reports, locations, and technician operations" },
  { key: "reports", label: "Service Reports", icon: "report", title: "Service Reports", subtitle: "Search, review, and manage every service report" },
  { key: "locations", label: "Locations", icon: "pin", title: "Locations", subtitle: "Registered service locations and their history" },
  { key: "technicians", label: "Technicians", icon: "users", title: "Technicians", subtitle: "Register and manage electrician accounts" },
  { key: "distribution", label: "Send Service History", icon: "mail", title: "Send Service History", subtitle: "Assign a technician to a job site and email them its service history" },
  { key: "account", label: "Account Settings", icon: "settings", title: "Account Settings", subtitle: "Your account details and password", divider: true },
];

function NavItems({ active, onSelect }) {
  return (
    <nav aria-label="Dashboard sections" className="space-y-1">
      {ADMIN_SECTIONS.map((section) => (
        <div key={section.key}>
          {section.divider && <div className="my-4 h-px bg-white/10" />}
          <button
            type="button"
            onClick={() => onSelect(section.key)}
            aria-current={active === section.key ? "page" : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-[15px] transition ${
              active === section.key
                ? "bg-gradient-to-r from-blue-600 to-blue-500 font-semibold text-white shadow-[0_0_20px_-4px_rgb(59_130_246/0.7)]"
                : "text-slate-300 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Icon name={section.icon} className="h-5 w-5" />
            {section.label}
          </button>
        </div>
      ))}
    </nav>
  );
}

export default function AdminLayout({ active, onSelect, onLogout, children }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const current = ADMIN_SECTIONS.find((s) => s.key === active) || ADMIN_SECTIONS[0];

  const select = (key) => {
    setDrawerOpen(false);
    onSelect(key);
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <Logo className="px-4 py-6" />
      <div className="mx-4 mb-4 h-px bg-white/10" />
      <div className="flex-1 px-3">
        <NavItems active={active} onSelect={select} />
      </div>
      <div className="px-3 pb-6">
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-[15px] text-slate-300 transition hover:bg-white/5 hover:text-white"
        >
          <Icon name="logout" className="h-5 w-5" /> Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="app-backdrop min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-white/10 bg-navy-950/80 backdrop-blur lg:block">
        {sidebar}
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-white/10 bg-navy-950">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-white/5 bg-navy-950/70 px-4 py-4 backdrop-blur sm:px-6 lg:px-8">
          <IconButton label="Open menu" className="lg:hidden" onClick={() => setDrawerOpen(true)}>
            <Icon name="menu" className="h-6 w-6" />
          </IconButton>
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <span aria-hidden="true" className="hidden h-12 w-1.5 rounded-full bg-blue-500 sm:block" />
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold text-white sm:text-2xl lg:text-3xl">{current.title}</h1>
              <p className="hidden truncate text-sm text-slate-400 sm:block">{current.subtitle}</p>
            </div>
          </div>
          <AccountMenu onOpenAccount={() => select("account")} onLogout={onLogout} />
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
