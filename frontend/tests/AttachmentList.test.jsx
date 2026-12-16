import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/api/reports.js", () => ({ downloadAttachment: vi.fn() }));

import * as reportsApi from "../src/api/reports.js";
import AttachmentList from "../src/components/serviceHistory/AttachmentList.jsx";
import { renderWithProviders } from "./helpers.jsx";

const ATTACHMENTS = [{ id: 9, filename: "panel.pdf" }];

describe("AttachmentList", () => {
  let tab;

  beforeEach(() => {
    vi.resetAllMocks();
    tab = { location: { href: "" }, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(tab);
    URL.createObjectURL = vi.fn(() => "blob:pdf-1");
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => vi.restoreAllMocks());

  it("shows an empty state", () => {
    renderWithProviders(<AttachmentList reportId={2} attachments={[]} />);
    expect(screen.getByText("No attachments for this report.")).toBeInTheDocument();
  });

  it("opens the PDF through the authenticated API", async () => {
    reportsApi.downloadAttachment.mockResolvedValue(new Blob(["%PDF-1.4"]));
    renderWithProviders(<AttachmentList reportId={2} attachments={ATTACHMENTS} />);

    await userEvent.click(screen.getByRole("button", { name: "Open panel.pdf" }));

    expect(window.open).toHaveBeenCalledWith("", "_blank");
    expect(reportsApi.downloadAttachment).toHaveBeenCalledWith(2, 9);
    await vi.waitFor(() => expect(tab.location.href).toBe("blob:pdf-1"));
    expect(URL.createObjectURL.mock.calls[0][0].type).toBe("application/pdf");
  });

  it("downloads instead when the pop-up is blocked", async () => {
    window.open.mockReturnValue(null);
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    reportsApi.downloadAttachment.mockResolvedValue(new Blob(["%PDF-1.4"]));
    renderWithProviders(<AttachmentList reportId={2} attachments={ATTACHMENTS} />);

    await userEvent.click(screen.getByRole("button", { name: "Open panel.pdf" }));

    await vi.waitFor(() => expect(click).toHaveBeenCalled());
    expect(click.mock.contexts[0].download).toBe("panel.pdf");
  });

  it("closes the tab and explains a refusal", async () => {
    reportsApi.downloadAttachment.mockRejectedValue({ response: { status: 403, data: { detail: "You do not have permission to perform this action." } } });
    renderWithProviders(<AttachmentList reportId={2} attachments={ATTACHMENTS} />);

    await userEvent.click(screen.getByRole("button", { name: "Open panel.pdf" }));

    expect(await screen.findByText("You do not have permission to perform this action.")).toBeInTheDocument();
    expect(tab.close).toHaveBeenCalled();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});
