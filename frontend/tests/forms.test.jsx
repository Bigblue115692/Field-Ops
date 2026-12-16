import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/api/reports.js", () => ({ createReport: vi.fn(), updateReport: vi.fn() }));
vi.mock("../src/api/users.js", () => ({ createTechnician: vi.fn(), updateTechnician: vi.fn() }));

import * as reportsApi from "../src/api/reports.js";
import * as usersApi from "../src/api/users.js";
import AccountSettings from "../src/components/common/AccountSettings.jsx";
import ConfirmDialog from "../src/components/common/ConfirmDialog.jsx";
import ReportFormModal from "../src/components/dashboard/ReportFormModal.jsx";
import TechnicianFormModal from "../src/components/dashboard/TechnicianFormModal.jsx";
import { ADMIN, authValue, renderWithProviders } from "./helpers.jsx";

const LOCATIONS = [{ id: 7, street_address: "100 Main St", city: "Springfield", state: "IL", zip_code: "62701" }];
const TECHS = [{ id: 3, email: "tech@example.com", is_staff: false, is_active: true }];

describe("ReportFormModal", () => {
  it("requires location, content and a sender or technician", async () => {
    renderWithProviders(<ReportFormModal locations={LOCATIONS} technicians={TECHS} onClose={vi.fn()} onSaved={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Create report" }));
    expect(screen.getByText("Select a location.")).toBeInTheDocument();
    expect(screen.getByText("Report content is required.")).toBeInTheDocument();
    expect(screen.getByText("Provide a sender email or select a technician.")).toBeInTheDocument();
    expect(reportsApi.createReport).not.toHaveBeenCalled();
  });

  it("rejects non-PDF attachments before upload", async () => {
    renderWithProviders(<ReportFormModal locations={LOCATIONS} technicians={TECHS} onClose={vi.fn()} onSaved={vi.fn()} />);
    await userEvent.selectOptions(screen.getByLabelText("Location"), "7");
    await userEvent.selectOptions(screen.getByLabelText("Technician (optional)"), "3");
    await userEvent.type(screen.getByLabelText("Report content"), "Inspection complete.");
    const file = new File(["hello"], "notes.txt", { type: "text/plain" });
    await userEvent.upload(screen.getByLabelText("Add PDF attachments"), file, { applyAccept: false });
    await userEvent.click(screen.getByRole("button", { name: "Create report" }));
    expect(screen.getByText("notes.txt is not a PDF.")).toBeInTheDocument();
    expect(reportsApi.createReport).not.toHaveBeenCalled();
  });

  it("submits a valid report with its PDF", async () => {
    const onSaved = vi.fn();
    reportsApi.createReport.mockResolvedValue({ id: 1 });
    renderWithProviders(<ReportFormModal locations={LOCATIONS} technicians={TECHS} onClose={vi.fn()} onSaved={onSaved} />);
    await userEvent.selectOptions(screen.getByLabelText("Location"), "7");
    await userEvent.selectOptions(screen.getByLabelText("Technician (optional)"), "3");
    await userEvent.type(screen.getByLabelText("Report content"), "Inspection complete.");
    const pdf = new File(["%PDF-1.4"], "report.pdf", { type: "application/pdf" });
    await userEvent.upload(screen.getByLabelText("Add PDF attachments"), pdf);
    await userEvent.click(screen.getByRole("button", { name: "Create report" }));

    const payload = reportsApi.createReport.mock.calls[0][0];
    expect(payload).toMatchObject({ location: "7", technician: "3", report_content: "Inspection complete.", sender_email: undefined });
    expect(payload.files).toHaveLength(1);
    expect(onSaved).toHaveBeenCalled();
  });
});

describe("TechnicianFormModal", () => {
  it("requires matching passwords when registering", async () => {
    renderWithProviders(<TechnicianFormModal mode="create" onClose={vi.fn()} onSaved={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Email address"), "new@example.com");
    await userEvent.type(screen.getByLabelText("Initial password"), "Sup3r-Secret!");
    await userEvent.type(screen.getByLabelText("Confirm password"), "different");
    await userEvent.click(screen.getByRole("button", { name: "Register" }));
    expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();
    expect(usersApi.createTechnician).not.toHaveBeenCalled();
  });

  it("shows the server's field errors", async () => {
    usersApi.createTechnician.mockRejectedValue({
      response: { status: 400, data: { email: ["A user with this email already exists."] } },
    });
    renderWithProviders(<TechnicianFormModal mode="create" onClose={vi.fn()} onSaved={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Email address"), "dupe@example.com");
    await userEvent.type(screen.getByLabelText("Initial password"), "Sup3r-Secret!");
    await userEvent.type(screen.getByLabelText("Confirm password"), "Sup3r-Secret!");
    await userEvent.click(screen.getByRole("button", { name: "Register" }));
    expect(await screen.findByText("A user with this email already exists.")).toBeInTheDocument();
  });
});

describe("ConfirmDialog", () => {
  it("does nothing until confirmed and keeps the dialog open on failure", async () => {
    const onConfirm = vi.fn().mockRejectedValue({
      response: { status: 409, data: { detail: "Location has service reports and cannot be deleted." } },
    });
    renderWithProviders(<ConfirmDialog title="Delete location?" message="Sure?" confirmLabel="Delete" onConfirm={onConfirm} onCancel={vi.fn()} />);
    expect(onConfirm).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Location has service reports and cannot be deleted.")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

describe("AccountSettings", () => {
  it("validates the new password confirmation", async () => {
    const auth = authValue({ user: ADMIN });
    renderWithProviders(<AccountSettings />, { auth });
    expect(screen.getByText(ADMIN.email)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Current password"), "old-pass");
    await userEvent.type(screen.getByLabelText("New password"), "N3w-Passw0rd!");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "mismatch");
    await userEvent.click(screen.getByRole("button", { name: "Update password" }));
    expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();
    expect(auth.changePassword).not.toHaveBeenCalled();
  });
});
