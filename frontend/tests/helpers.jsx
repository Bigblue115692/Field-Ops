import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { AuthContext } from "../src/context/AuthContext.jsx";
import { ToastProvider } from "../src/context/ToastContext.jsx";

export const ADMIN = { id: 1, email: "admin@example.com", is_staff: true, is_active: true };
export const TECH = { id: 2, email: "tech@example.com", is_staff: false, is_active: true };

export function authValue(overrides = {}) {
  const user = overrides.user ?? null;
  return {
    user,
    isAuthenticated: Boolean(user),
    isAdmin: Boolean(user?.is_staff),
    isLoading: false,
    login: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
    ...overrides,
  };
}

export function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

// Renders `ui` with a fake auth context, toasts and an in-memory router.
export function renderWithProviders(ui, { auth = authValue(), route = "/", path = "*" } = {}) {
  return render(
    <AuthContext.Provider value={auth}>
      <ToastProvider>
        <MemoryRouter initialEntries={[route]}>
          <Routes>
            <Route path={path} element={ui} />
            <Route path="*" element={<LocationProbe />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </AuthContext.Provider>,
  );
}
