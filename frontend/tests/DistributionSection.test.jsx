import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/api/assignments.js", () => ({ assignAndSend: vi.fn() }));

import * as assignmentsApi from "../src/api/assignments.js";
import DistributionSection from "../src/components/dashboard/DistributionSection.jsx";
import { renderWithProviders } from "./helpers.jsx";

const TECHS = [
  { id: 7, email: "zed@example.com", is_active: true, is_staff: false },
  { id: 3, email: "amy@example.com", is_active: true, is_staff: false },
  { id: 9, email: "gone@example.com", is_active: false, is_staff: false },
];
const LOCATIONS = [
  { id: 4, street_address: "100 Main St", city: "Springfield", state: "IL", zip_code: "62701" },
  { id: 5, street_address: "200 Oak Ave", city: "Shelbyville", state: "IL", zip_code: "62565" },
  { id: 6, street_address: "975516 E2E Test Way", city: "Testburg", state: "IL", zip_code: "60601" },
];

const collection = (data, extra = {}) => ({ data, isLoading: false, error: null, reload: vi.fn(), ...extra });

function makeData(overrides = {}) {
  return {
    technicians: collection(TECHS),
    locations: collection(LOCATIONS),
    techniciansById: new Map(TECHS.map((t) => [t.id, t])),
    locationsById: new Map(LOCATIONS.map((l) => [l.id, l])),
    ...overrides,
  };
}

const renderSection = (data = makeData()) => renderWithProviders(<DistributionSection data={data} />);
const sendButton = () => screen.getByRole("button", { name: /assign & send service history/i });

async function pickLocation(user, text, address) {
  const box = screen.getByRole("combobox", { name: "Job site address" });
  await user.clear(box);
  await user.type(box, text);
  await user.click(screen.getByRole("option", { name: address }));
}

describe("DistributionSection", () => {
  beforeEach(() => vi.resetAllMocks());

  it("lists only active technicians, sorted by email", () => {
    renderSection();
    const options = within(screen.getByLabelText("Technician")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Select a technician", "amy@example.com", "zed@example.com"]);
  });

  it("filters addresses as the admin types", async () => {
    const user = userEvent.setup();
    renderSection();
    const box = screen.getByRole("combobox", { name: "Job site address" });

    const addressOptions = () => within(screen.getByRole("listbox", { name: "Matching addresses" })).queryAllByRole("option");

    await user.click(box);
    expect(addressOptions()).toHaveLength(3);

    await user.type(box, "oak");
    expect(addressOptions().map((o) => o.textContent)).toEqual(["200 Oak Ave, Shelbyville, IL 62565"]);

    await user.clear(box);
    await user.type(box, "nowhere");
    expect(screen.getByText("No matching addresses")).toBeInTheDocument();
  });

  it("supports choosing an address with the keyboard", async () => {
    const user = userEvent.setup();
    assignmentsApi.assignAndSend.mockResolvedValue({ detail: "Service history sent to amy@example.com.", created: true, email_status: "sent" });
    renderSection();

    await user.selectOptions(screen.getByLabelText("Technician"), "3");
    const box = screen.getByRole("combobox", { name: "Job site address" });
    await user.type(box, "test way");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(box).toHaveValue("975516 E2E Test Way, Testburg, IL 60601");

    await user.click(sendButton());
    expect(assignmentsApi.assignAndSend).toHaveBeenCalledWith(3, 6);
  });

  it("requires both a technician and an address before sending", async () => {
    const user = userEvent.setup();
    renderSection();

    await user.click(sendButton());

    expect(screen.getByText("Select a technician.")).toBeInTheDocument();
    expect(screen.getByText("Select a job site address.")).toBeInTheDocument();
    expect(assignmentsApi.assignAndSend).not.toHaveBeenCalled();
  });

  it("editing the address after choosing one clears the selection", async () => {
    const user = userEvent.setup();
    renderSection();
    await user.selectOptions(screen.getByLabelText("Technician"), "3");
    await pickLocation(user, "main", "100 Main St, Springfield, IL 62701");

    await user.type(screen.getByRole("combobox", { name: "Job site address" }), "x");
    await user.click(sendButton());

    expect(screen.getByText("Select a job site address.")).toBeInTheDocument();
    expect(assignmentsApi.assignAndSend).not.toHaveBeenCalled();
  });

  it("assigns, sends and reports success", async () => {
    const user = userEvent.setup();
    let resolve;
    assignmentsApi.assignAndSend.mockReturnValue(new Promise((r) => (resolve = r)));
    renderSection();

    await user.selectOptions(screen.getByLabelText("Technician"), "7");
    await pickLocation(user, "main", "100 Main St, Springfield, IL 62701");
    await user.click(sendButton());

    expect(assignmentsApi.assignAndSend).toHaveBeenCalledWith(7, 4);
    expect(sendButton()).toBeDisabled(); // no double submit while sending

    resolve({ detail: "Service history sent to zed@example.com.", created: true, email_status: "sent" });
    const status = await screen.findByText("Email sent");
    const panel = status.closest("[role=status]");
    expect(within(panel).getByText("Service history sent to zed@example.com.")).toBeInTheDocument();
    expect(within(panel).getByText("zed@example.com · 100 Main St, Springfield, IL 62701")).toBeInTheDocument();
    expect(sendButton()).toBeEnabled();
  });

  it("reports a resend to an existing assignment", async () => {
    const user = userEvent.setup();
    const detail = "amy@example.com was already assigned; the service history email was sent again.";
    assignmentsApi.assignAndSend.mockResolvedValue({ detail, created: false, email_status: "sent" });
    renderSection();

    await user.selectOptions(screen.getByLabelText("Technician"), "3");
    await pickLocation(user, "oak", "200 Oak Ave, Shelbyville, IL 62565");
    await user.click(sendButton());

    expect(await screen.findAllByText(detail)).not.toHaveLength(0);
  });

  it("never reports success when the email fails", async () => {
    const user = userEvent.setup();
    const detail = "amy@example.com was assigned to this location, but the email could not be sent. Try again to resend it.";
    assignmentsApi.assignAndSend.mockRejectedValue({
      response: { status: 502, data: { detail, created: true, email_status: "failed" } },
    });
    renderSection();

    await user.selectOptions(screen.getByLabelText("Technician"), "3");
    await pickLocation(user, "main", "100 Main St, Springfield, IL 62701");
    await user.click(sendButton());

    expect(await screen.findByText("Email not sent")).toBeInTheDocument();
    expect(screen.getByText(detail)).toBeInTheDocument();
    expect(screen.getByText("The service history email was not sent.")).toBeInTheDocument();
    expect(screen.queryByText("Email sent")).not.toBeInTheDocument();
  });

  it("shows server field errors on the matching input", async () => {
    const user = userEvent.setup();
    assignmentsApi.assignAndSend.mockRejectedValue({
      response: { status: 400, data: { technician: ["Select an active, registered technician."] } },
    });
    renderSection();

    await user.selectOptions(screen.getByLabelText("Technician"), "3");
    await pickLocation(user, "main", "100 Main St, Springfield, IL 62701");
    await user.click(sendButton());

    expect(await screen.findByText("Select an active, registered technician.")).toBeInTheDocument();
    expect(screen.getByLabelText("Technician")).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByText("Email sent")).not.toBeInTheDocument();
  });

  it("explains a network failure", async () => {
    const user = userEvent.setup();
    assignmentsApi.assignAndSend.mockRejectedValue(new Error("Network Error"));
    renderSection();

    await user.selectOptions(screen.getByLabelText("Technician"), "3");
    await pickLocation(user, "main", "100 Main St, Springfield, IL 62701");
    await user.click(sendButton());

    expect(await screen.findAllByText(/Unable to reach the server/)).not.toHaveLength(0);
    expect(screen.getByText("Email not sent")).toBeInTheDocument();
  });

  it("shows a load error with retry", async () => {
    const user = userEvent.setup();
    const data = makeData({ locations: collection(null, { error: { message: "Unable to load data." } }) });
    renderSection(data);

    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(data.locations.reload).toHaveBeenCalled();
  });
});
