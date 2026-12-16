import { useState } from "react";
import { Link } from "react-router";
import AccountMenu from "../components/common/AccountMenu.jsx";
import AccountSettings from "../components/common/AccountSettings.jsx";
import Icon from "../components/common/Icon.jsx";
import Logo from "../components/common/Logo.jsx";
import Modal from "../components/common/Modal.jsx";
import useAuth from "../hooks/useAuth.js";
import { PATHS } from "../routes/paths.js";

export default function ServiceHistoryLayout({ children }) {
  const { logout, isAdmin } = useAuth();
  const [accountOpen, setAccountOpen] = useState(false);

  return (
    <div className="app-backdrop min-h-screen">
      <header className="border-b border-white/5 bg-navy-950/60 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-4 sm:px-6">
          <Logo compact className="shrink-0 sm:hidden" />
          <Logo className="hidden shrink-0 sm:flex" />
          <span aria-hidden="true" className="hidden h-12 w-px bg-white/10 md:block" />
          <div className="hidden min-w-0 flex-1 items-center gap-3 md:flex">
            <span aria-hidden="true" className="h-12 w-1.5 rounded-full bg-blue-500" />
            <div className="min-w-0">
              <h1 className="text-2xl font-bold text-white">Service History</h1>
              <p className="truncate text-sm text-slate-400">View complete service history for your assigned location</p>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {isAdmin && (
              <Link to={PATHS.dashboard} className="hidden items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2.5 text-sm text-slate-200 hover:border-blue-400/50 sm:inline-flex">
                <Icon name="home" className="h-4 w-4" /> Dashboard
              </Link>
            )}
            <AccountMenu onOpenAccount={() => setAccountOpen(true)} onLogout={logout} />
            <button
              type="button"
              onClick={logout}
              className="hidden items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:border-blue-400/50 sm:inline-flex"
            >
              <Icon name="logout" className="h-4 w-4" /> Log Out
            </button>
          </div>
        </div>
        <div className="px-4 pb-4 md:hidden">
          <h1 className="text-xl font-bold text-white">Service History</h1>
          <p className="text-sm text-slate-400">View complete service history for your assigned location</p>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>

      {accountOpen && (
        <Modal title="Account Settings" onClose={() => setAccountOpen(false)}>
          <AccountSettings />
        </Modal>
      )}
    </div>
  );
}
