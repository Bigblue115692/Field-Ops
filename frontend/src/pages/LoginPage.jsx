import LoginForm from "../components/auth/LoginForm.jsx";
import Icon from "../components/common/Icon.jsx";
import Logo from "../components/common/Logo.jsx";
import useAuth from "../hooks/useAuth.js";

const FEATURES = [
  { icon: "report", title: "Service Reports", text: "Create, track, and manage reports" },
  { icon: "pin", title: "Locations", text: "View service history by address" },
  { icon: "users", title: "Technicians", text: "Manage user access and assignments" },
];

export default function LoginPage() {
  const { login } = useAuth();

  // PublicOnlyRoute redirects once the user is stored (see ProtectedRoute.jsx).
  const handleLogin = (email, password) => login(email, password);

  return (
    <main className="app-backdrop relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      {/* Decorative skyline glow standing in for the wireframe photography. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-blue-900/30 to-transparent" />

      <div className="glass-card relative w-full max-w-md border-blue-400/30 p-6 shadow-[0_0_60px_-15px_rgb(59_130_246/0.6)] sm:p-8">
        <Logo />
        <div className="my-6 h-px bg-gradient-to-r from-transparent via-blue-400/40 to-transparent" />
        <h1 className="text-center text-2xl font-bold text-white">
          Sign In to <span className="text-blue-400">Field Ops</span>
        </h1>
        <p className="mb-6 mt-1 text-center text-sm text-slate-400">
          Manage service reports, locations, and technician operations
        </p>

        <LoginForm onLogin={handleLogin} />

        <div className="mt-8">
          <p className="mb-4 text-center text-[10px] font-semibold tracking-[0.3em] text-slate-500">FIELD OPERATIONS</p>
          <ul className="grid grid-cols-3 divide-x divide-white/10 text-center">
            {FEATURES.map((f) => (
              <li key={f.title} className="px-2">
                <Icon name={f.icon} className="mx-auto h-6 w-6 text-blue-400" />
                <p className="mt-1.5 text-xs font-semibold text-white">{f.title}</p>
                <p className="mt-0.5 text-[11px] leading-tight text-slate-400">{f.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}
