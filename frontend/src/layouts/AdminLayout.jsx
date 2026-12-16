import { useState } from "react";
import AccountMenu from "../components/common/AccountMenu.jsx";
import { Blueprint, FireAlarmPanel, NeonArc, SmokeDetector } from "../components/common/Decor.jsx";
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
    <nav aria-label="Dashboard sections" className="space-y-2">
      {ADMIN_SECTIONS.map((section) => (
        <div key={section.key}>
          <button
            type="button"
            onClick={() => onSelect(section.key)}
            aria-current={active === section.key ? "page" : undefined}
            className={`flex w-full items-center gap-4 rounded-xl border-[1.5px] whitespace-nowrap px-5 py-3 text-left text-base transition ${
              active === section.key
                ? "border-sky-300/80 bg-[linear-gradient(90deg,#1d4ed8_0%,#2563eb_55%,#0ea5e9_100%)] font-semibold text-white shadow-[0_0_24px_-2px_rgb(56_189_248/0.75),inset_0_1px_0_rgb(255_255_255/0.25)]"
                : "border-transparent text-slate-100 hover:border-white/10 hover:bg-white/5 hover:text-white"
            }`}
          >
            <Icon name={section.icon} className="h-6 w-6" strokeWidth={1.9} />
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
    <div className="relative flex h-full flex-col overflow-hidden">
      <FireAlarmPanel className="absolute bottom-16 left-0 h-[46%] w-full opacity-90" />
      <NeonArc className="absolute right-0 bottom-0 h-[62%] w-20" />
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl" />
      <Logo layout="row" className="relative px-6 pt-7 pb-8" />
      <div className="relative flex-1 px-4">
        <NavItems active={active} onSelect={select} />
      </div>
      <div className="relative px-4 pb-6">
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-4 rounded-xl px-5 py-3 text-base text-slate-100 transition hover:bg-white/5 hover:text-white"
        >
          <Icon name="logout" className="h-6 w-6" strokeWidth={1.9} /> Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="app-backdrop min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-sky-400/25 bg-[linear-gradient(180deg,#071434_0%,#060f2b_50%,#07102e_100%)] shadow-[4px_0_30px_-10px_rgb(56_189_248/0.45)] lg:block">
        {sidebar}
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/60" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-sky-400/25 bg-[linear-gradient(180deg,#071434_0%,#060f2b_100%)]">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-20 overflow-hidden border-b border-white/5 bg-navy-950/80 backdrop-blur lg:static lg:overflow-visible lg:border-b-0 lg:bg-transparent lg:backdrop-blur-none">
          <Blueprint className="absolute top-0 left-[38%] hidden h-32 w-[42%] opacity-60 lg:block" />
          <SmokeDetector className="absolute top-2 right-[23rem] hidden h-24 w-40 xl:block" />
          <div className="relative flex items-center gap-3 px-4 py-4 sm:px-6 lg:px-8 lg:pt-5 lg:pb-3">
            <IconButton label="Open menu" className="lg:hidden" onClick={() => setDrawerOpen(true)}>
              <Icon name="menu" className="h-6 w-6" />
            </IconButton>
            <div className="flex min-w-0 flex-1 items-center gap-5">
              <span aria-hidden="true" className="hidden h-16 w-1.5 rounded-full bg-gradient-to-b from-sky-300 to-blue-600 shadow-[0_0_14px_rgb(56_189_248/0.9)] sm:block" />
              <div className="min-w-0">
                <h1 className="neon-text truncate text-xl font-bold text-white sm:text-2xl lg:text-[2.35rem] lg:leading-tight">{current.title}</h1>
                <p className="hidden truncate text-[15px] text-slate-200 sm:block lg:text-[17px]">{current.subtitle}</p>
              </div>
            </div>
            <AccountMenu onOpenAccount={() => select("account")} onLogout={onLogout} />
          </div>
        </header>
        <main className="px-4 pt-3 pb-8 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
