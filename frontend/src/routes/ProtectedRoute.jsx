import { Navigate, useLocation } from "react-router";
import { LoadingBlock } from "../components/common/Spinner.jsx";
import useAuth from "../hooks/useAuth.js";
import { PATHS, homePathFor, postLoginPath } from "./paths.js";

export function FullPageLoader() {
  return (
    <div className="app-backdrop flex min-h-screen items-center justify-center">
      <LoadingBlock label="Checking your session…" />
    </div>
  );
}

// UI-level guard only: the backend enforces every permission regardless.
export default function ProtectedRoute({ adminOnly = false, children }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <FullPageLoader />;
  if (!user) {
    return <Navigate to={PATHS.login} replace state={{ from: location.pathname + location.search }} />;
  }
  if (adminOnly && !user.is_staff) return <Navigate to={homePathFor(user)} replace />;
  return children;
}

// Owns the redirect after sign-in: once login() stores the user, this guard
// sends them to the page they were trying to open (e.g. the emailed
// /service-history?location=<id> link) if their role allows it, else home.
// It must be the only post-login redirect; a second, different one races it.
export function PublicOnlyRoute({ children }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <FullPageLoader />;
  if (user) return <Navigate to={postLoginPath(user, location.state?.from)} replace />;
  return children;
}

export function HomeRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <FullPageLoader />;
  return <Navigate to={user ? homePathFor(user) : PATHS.login} replace />;
}
