import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/api/locations.js", () => ({ getLocation: vi.fn(), getLocationSummary: vi.fn() }));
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
  beforeEach(() => {
    vi.resetAllMocks();
    locationsApi.getLocationSummary.mockResolvedValue({ status: "empty" });
  });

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

const READY = {
  status: "ready",
  summary: "- Most recent service: quarterly inspection, all good.\n- Follow-up: none.",
  generated_at: "2026-12-16T12:00:00Z",
  report_count: 2,
  reports_summarized: 2,
  pdfs_included: true,
};
const unavailable = (status) => ({ response: { status, data: { status: "failed", detail: "unavailable" } } });

describe("ServiceHistoryPage AI summary", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    locationsApi.getLocation.mockResolvedValue(LOCATION);
    reportsApi.listReports.mockResolvedValue(REPORTS);
  });
  afterEach(() => vi.useRealTimers());

  const expectReportsAvailable = async () => {
    expect(await screen.findByRole("heading", { name: "100 Main St" })).toBeInTheDocument();
    expect(screen.getByText("Service Reports (2)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open panel.pdf" })).toBeEnabled();
  };

  it("requests the summary in parallel and shows it in its own section", async () => {
    locationsApi.getLocationSummary.mockResolvedValue(READY);
    renderPage(TECH, "/service-history?location=4");

    expect(locationsApi.getLocationSummary).toHaveBeenCalledWith("4");
    const section = (await screen.findByRole("heading", { name: "AI Summary" })).closest("section");
    expect(await within(section).findByText(/quarterly inspection, all good/)).toBeInTheDocument();
    expect(within(section).getByText(/from 2 reports/)).toBeInTheDocument();
    await expectReportsAvailable();
  });

  it("renders the summary as plain text, never as HTML", async () => {
    locationsApi.getLocationSummary.mockResolvedValue({ ...READY, summary: "<img src=x onerror=alert(1)> **bold**" });
    const { container } = renderPage(TECH, "/service-history?location=4");
    expect(await screen.findByText("<img src=x onerror=alert(1)> **bold**")).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });

  it("shows the reports while the summary is still generating, then polls until ready", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    locationsApi.getLocationSummary.mockResolvedValueOnce({ status: "pending" }).mockResolvedValueOnce(READY);
    renderPage(TECH, "/service-history?location=4");

    await expectReportsAvailable();
    expect(screen.getByText(/Generating a summary/)).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(4000));
    expect(await screen.findByText(/quarterly inspection, all good/)).toBeInTheDocument();
    expect(locationsApi.getLocationSummary).toHaveBeenCalledTimes(2);
  });

  it("keeps the original reports available when the summary fails, and can retry", async () => {
    locationsApi.getLocationSummary.mockRejectedValueOnce(unavailable(503)).mockResolvedValueOnce(READY);
    renderPage(TECH, "/service-history?location=4");

    expect(await screen.findByText(/The AI summary is unavailable right now/)).toBeInTheDocument();
    await expectReportsAvailable();
    expect(screen.queryByText("Service history unavailable")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/quarterly inspection, all good/)).toBeInTheDocument();
  });

  it("hides the summary section when the backend refuses it", async () => {
    locationsApi.getLocationSummary.mockRejectedValue(unavailable(403));
    renderPage(TECH, "/service-history?location=4");
    await expectReportsAvailable();
    expect(screen.queryByRole("heading", { name: "AI Summary" })).not.toBeInTheDocument();
  });

  it("shows no summary section for a location without reports", async () => {
    reportsApi.listReports.mockResolvedValue([]);
    locationsApi.getLocationSummary.mockResolvedValue({ status: "empty" });
    renderPage(TECH, "/service-history?location=4");
    expect(await screen.findByText("No service history yet")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "AI Summary" })).not.toBeInTheDocument();
  });

  it("gives up polling after the maximum wait", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    locationsApi.getLocationSummary.mockResolvedValue({ status: "pending" });
    renderPage(TECH, "/service-history?location=4");
    await expectReportsAvailable();

    await act(() => vi.advanceTimersByTimeAsync(6 * 60 * 1000));
    expect(await screen.findByText(/The AI summary is unavailable right now/)).toBeInTheDocument();
    const calls = locationsApi.getLocationSummary.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(60 * 1000));
    expect(locationsApi.getLocationSummary).toHaveBeenCalledTimes(calls);
  });

  it("notes when PDF attachments could not be read", async () => {
    locationsApi.getLocationSummary.mockResolvedValue({ ...READY, pdfs_included: false, reports_summarized: 1 });
    usersApi.listTechnicians.mockResolvedValue([]);
    renderPage(ADMIN, "/service-history?location=4");
    expect(await screen.findByText(/PDF attachments could not be read/)).toBeInTheDocument();
    expect(screen.getByText(/the newest 1 of 2 reports/)).toBeInTheDocument();
  });
});
