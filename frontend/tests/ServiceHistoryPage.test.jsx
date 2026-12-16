import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/api/locations.js", () => ({ getLocation: vi.fn() }));
vi.mock("../src/api/reports.js", () => ({ listReports: vi.fn() }));
vi.mock("../src/api/users.js", () => ({ listTechnicians: vi.fn() }));

import * as locationsApi from "../src/api/locations.js";
import * as reportsApi from "../src/api/reports.js";
import * as usersApi from "../src/api/users.js";
import ServiceHistoryPage from "../src/pages/ServiceHistoryPage.jsx";
import { ADMIN, TECH, authValue, renderWithProviders } from "./helpers.jsx";

const LOCATION = { id: 4, street_address: "100 Main St", city: "Springfield", state: "IL", zip_code: "62701" };
const REPORTS = [
  { id: 2, location: 4, technician: 3, sender_email: "office@example.com", received_at: "2026-12-12T16:24:00Z", report_content: "Quarterly inspection.\nAll good.", attachments: [{ id: 9, filename: "panel.pdf" }] },
  { id: 1, location: 4, technician: null, sender_email: "old@example.com", received_at: "2026-03-12T15:00:00Z", report_content: "Replaced smoke detector.", attachments: [] },
];

const renderPage = (user, route) =>
  renderWithProviders(<ServiceHistoryPage />, { auth: authValue({ user }), route, path: "/service-history" });

describe("ServiceHistoryPage", () => {
  beforeEach(() => vi.resetAllMocks());

  it("tells an electrician without an assignment link what to do", () => {
    renderPage(TECH, "/service-history");
    expect(screen.getByText("No job assignment selected")).toBeInTheDocument();
    expect(reportsApi.listReports).not.toHaveBeenCalled();
  });

  it("shows an authorization message when the backend refuses access", async () => {
    locationsApi.getLocation.mockRejectedValue({ response: { status: 403, data: { detail: "Forbidden" } } });
    reportsApi.listReports.mockRejectedValue({ response: { status: 403, data: { detail: "Forbidden" } } });
    renderPage(TECH, "/service-history?location=4");
    expect(await screen.findByText("Service history unavailable")).toBeInTheDocument();
    expect(usersApi.listTechnicians).not.toHaveBeenCalled();
  });

  it("ignores a non-numeric location parameter", () => {
    renderPage(TECH, "/service-history?location=4;drop");
    expect(locationsApi.getLocation).not.toHaveBeenCalled();
  });

  it("renders history newest first, read-only, with attachments", async () => {
    locationsApi.getLocation.mockResolvedValue(LOCATION);
    reportsApi.listReports.mockResolvedValue(REPORTS);
    usersApi.listTechnicians.mockResolvedValue([{ id: 3, email: "tech@example.com", is_active: true, is_staff: false }]);
    renderPage(ADMIN, "/service-history?location=4");

    expect(await screen.findByRole("heading", { name: "100 Main St" })).toBeInTheDocument();
    expect(reportsApi.listReports).toHaveBeenCalledWith({ location: "4" });
    expect(screen.getByText("Service Reports (2)")).toBeInTheDocument();
    expect(screen.getByText("office@example.com")).toBeInTheDocument();
    expect(screen.getByText("panel.pdf")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete|edit/i })).not.toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Search report content"), "smoke");
    const list = screen.getByText("Service Reports (1)").closest("section");
    await userEvent.click(within(list).getByText("Replaced smoke detector."));
    expect(screen.getByText("old@example.com")).toBeInTheDocument();
  });

  it("shows an assigned electrician the read-only history and PDFs", async () => {
    locationsApi.getLocation.mockResolvedValue(LOCATION);
    reportsApi.listReports.mockResolvedValue(REPORTS);
    renderPage(TECH, "/service-history?location=4");

    expect(await screen.findByRole("heading", { name: "100 Main St" })).toBeInTheDocument();
    expect(locationsApi.getLocation).toHaveBeenCalledWith("4");
    expect(reportsApi.listReports).toHaveBeenCalledWith({ location: "4" });
    expect(usersApi.listTechnicians).not.toHaveBeenCalled(); // admin-only lookup
    expect(screen.getByRole("button", { name: "Open panel.pdf" })).toBeEnabled();
    expect(screen.queryByText("Technician")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete|edit/i })).not.toBeInTheDocument();
  });

  it("shows an empty state when a location has no reports", async () => {
    locationsApi.getLocation.mockResolvedValue(LOCATION);
    reportsApi.listReports.mockResolvedValue([]);
    usersApi.listTechnicians.mockResolvedValue([]);
    renderPage(ADMIN, "/service-history?location=4");
    expect(await screen.findByText("No service history yet")).toBeInTheDocument();
  });
});
