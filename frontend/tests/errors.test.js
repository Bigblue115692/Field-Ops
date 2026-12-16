import { describe, expect, it } from "vitest";
import { parseApiError } from "../src/api/errors.js";

const err = (status, data) => ({ response: { status, data } });

describe("parseApiError", () => {
  it("reports network failures", () => {
    expect(parseApiError({}).message).toMatch(/unable to reach the server/i);
  });

  it("maps DRF field errors", () => {
    const parsed = parseApiError(err(400, { email: ["A user with this email already exists."] }));
    expect(parsed.fieldErrors.email).toBe("A user with this email already exists.");
    expect(parsed.message).toMatch(/correct the highlighted fields/i);
  });

  it("uses detail and non_field_errors as the message", () => {
    expect(parseApiError(err(409, { detail: "Location has service reports and cannot be deleted." })).message).toBe(
      "Location has service reports and cannot be deleted.",
    );
    expect(parseApiError(err(400, { non_field_errors: ["Bad."] })).message).toBe("Bad.");
  });

  it("explains rate limiting", () => {
    expect(parseApiError(err(429, { detail: "Request was throttled." })).message).toMatch(/too many attempts/i);
  });

  it("hides server error details", () => {
    expect(parseApiError(err(500, { detail: "Traceback…" })).message).toMatch(/server encountered an error/i);
  });
});
