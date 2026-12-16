import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ProtectedRoute, { PublicOnlyRoute } from "../src/routes/ProtectedRoute.jsx";
import { ADMIN, TECH, authValue, renderWithProviders } from "./helpers.jsx";

const Secret = () => <p>secret content</p>;

describe("ProtectedRoute", () => {
  it("redirects unauthenticated users to the login page", () => {
    renderWithProviders(
      <ProtectedRoute adminOnly>
        <Secret />
      </ProtectedRoute>,
      { route: "/dashboard", path: "/dashboard" },
    );
    expect(screen.queryByText("secret content")).not.toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/login");
  });

  it("keeps electricians out of admin-only pages", () => {
    renderWithProviders(
      <ProtectedRoute adminOnly>
        <Secret />
      </ProtectedRoute>,
      { route: "/dashboard", path: "/dashboard", auth: authValue({ user: TECH }) },
    );
    expect(screen.queryByText("secret content")).not.toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/service-history");
  });

  it("lets admins into admin pages", () => {
    renderWithProviders(
      <ProtectedRoute adminOnly>
        <Secret />
      </ProtectedRoute>,
      { route: "/dashboard", path: "/dashboard", auth: authValue({ user: ADMIN }) },
    );
    expect(screen.getByText("secret content")).toBeInTheDocument();
  });

  it("shows a loader while the session is being restored", () => {
    renderWithProviders(
      <ProtectedRoute>
        <Secret />
      </ProtectedRoute>,
      { route: "/service-history", path: "/service-history", auth: authValue({ isLoading: true }) },
    );
    expect(screen.getByText(/checking your session/i)).toBeInTheDocument();
  });
});

describe("PublicOnlyRoute", () => {
  it("sends a signed-in user away from the login page", () => {
    renderWithProviders(
      <PublicOnlyRoute>
        <p>login form</p>
      </PublicOnlyRoute>,
      { route: "/login", path: "/login", auth: authValue({ user: ADMIN }) },
    );
    expect(screen.getByTestId("location")).toHaveTextContent("/dashboard");
  });

  // The emailed link (/service-history?location=<id>) must survive sign-in.
  it("sends a signed-in electrician to the page they were opening, query included", () => {
    renderWithProviders(
      <PublicOnlyRoute>
        <p>login form</p>
      </PublicOnlyRoute>,
      {
        route: { pathname: "/login", state: { from: "/service-history?location=4" } },
        path: "/login",
        auth: authValue({ user: TECH }),
      },
    );
    expect(screen.getByTestId("location")).toHaveTextContent("/service-history?location=4");
  });

  it("ignores a remembered page the user's role may not open", () => {
    renderWithProviders(
      <PublicOnlyRoute>
        <p>login form</p>
      </PublicOnlyRoute>,
      {
        route: { pathname: "/login", state: { from: "/dashboard?section=technicians" } },
        path: "/login",
        auth: authValue({ user: TECH }),
      },
    );
    expect(screen.getByTestId("location").textContent).toBe("/service-history");
  });

  it("ignores a remembered page outside the app", () => {
    renderWithProviders(
      <PublicOnlyRoute>
        <p>login form</p>
      </PublicOnlyRoute>,
      {
        route: { pathname: "/login", state: { from: "https://evil.example/service-history" } },
        path: "/login",
        auth: authValue({ user: ADMIN }),
      },
    );
    expect(screen.getByTestId("location").textContent).toBe("/dashboard");
  });
});
