import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/api/locations.js", () => ({ getLocation: vi.fn(), listLocations: vi.fn() }));
vi.mock("../src/api/reports.js", () => ({ listReports: vi.fn() }));
vi.mock("../src/api/users.js", () => ({ listTechnicians: vi.fn() }));

import * as locationsApi from "../src/api/locations.js";
import * as reportsApi from "../src/api/reports.js";
import * as usersApi from "../src/api/users.js";
import { AuthContext } from "../src/context/AuthContext.jsx";
import { ToastProvider } from "../src/context/ToastContext.jsx";
import AppRoutes from "../src/routes/AppRoutes.jsx";
import { ADMIN, TECH, authValue } from "./helpers.jsx";

// Like the real AuthContext: login() stores the user, which re-renders
// every route guard before LoginPage's own navigate() runs.
function StatefulAuth({ signInAs, children }) {
  const [user, setUser] = useState(null);
  const login = async () => {
    setUser(signInAs);
    return signInAs;
  };
  return <AuthContext.Provider value={authValue({ user, login })}>{children}</AuthContext.Provider>;
}

function renderApp(startUrl, signInAs) {
  return render(
    <StatefulAuth signInAs={signInAs}>
      <ToastProvider>
        <MemoryRouter initialEntries={[startUrl]}>
          <AppRoutes />
        </MemoryRouter>
      </ToastProvider>
    </StatefulAuth>,
  );
}

async function signIn() {
  await userEvent.type(await screen.findByLabelText("Email address"), "tech@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "Str0ng-Test-Passw0rd!");
  await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
}

describe("emailed service history link", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    locationsApi.getLocation.mockResolvedValue({ id: 1, street_address: "975516 E2E Test Way", city: "Testburg", state: "IL", zip_code: "60000" });
    reportsApi.listReports.mockResolvedValue([]);
    usersApi.listTechnicians.mockResolvedValue([]);
  });

  it("keeps ?location= through sign-in for an electrician", async () => {
    renderApp("/service-history?location=1", TECH);

    await signIn();

    expect(await screen.findByRole("heading", { name: "975516 E2E Test Way" })).toBeInTheDocument();
    expect(locationsApi.getLocation).toHaveBeenCalledWith("1");
    expect(screen.queryByText("No job assignment selected")).not.toBeInTheDocument();
  });

  it("sends an electrician to their home page when there was no link", async () => {
    renderApp("/login", TECH);

    await signIn();

    expect(await screen.findByText("No job assignment selected")).toBeInTheDocument();
  });

  it("does not let a remembered admin-only path redirect an electrician", async () => {
    renderApp("/dashboard?section=technicians", TECH);

    await signIn();

    expect(await screen.findByText("No job assignment selected")).toBeInTheDocument();
  });

  it("keeps ?location= for an admin previewing the link", async () => {
    renderApp("/service-history?location=1", ADMIN);

    await signIn();

    expect(await screen.findByRole("heading", { name: "975516 E2E Test Way" })).toBeInTheDocument();
  });
});
