import { describe, expect, it } from "vitest";
import { homePathFor, postLoginPath } from "../src/routes/paths.js";
import { ADMIN, TECH } from "./helpers.jsx";

describe("role-based paths", () => {
  it("sends admins to the dashboard and electricians to service history", () => {
    expect(homePathFor(ADMIN)).toBe("/dashboard");
    expect(homePathFor(TECH)).toBe("/service-history");
  });

  it("returns an electrician to their service history link after login", () => {
    expect(postLoginPath(TECH, "/service-history?location=4")).toBe("/service-history?location=4");
  });

  it("never sends an electrician to the dashboard", () => {
    expect(postLoginPath(TECH, "/dashboard?section=technicians")).toBe("/service-history");
  });

  it("ignores external or unknown destinations", () => {
    expect(postLoginPath(ADMIN, "https://evil.example.com")).toBe("/dashboard");
    expect(postLoginPath(ADMIN, "//evil.example.com")).toBe("/dashboard");
    expect(postLoginPath(ADMIN, "/dashboardx")).toBe("/dashboard");
    expect(postLoginPath(ADMIN, undefined)).toBe("/dashboard");
  });
});
