import { act, render, screen, waitFor } from "@testing-library/react";
import { useContext } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/api/auth.js", () => ({
  login: vi.fn(),
  logout: vi.fn(),
  getMe: vi.fn(),
  changePassword: vi.fn(),
}));

import * as authApi from "../src/api/auth.js";
import { AuthContext, AuthProvider } from "../src/context/AuthContext.jsx";
import { ADMIN } from "./helpers.jsx";

let ctx;
function Capture() {
  ctx = useContext(AuthContext);
  return <p>{ctx.isLoading ? "loading" : ctx.user?.email || "anonymous"}</p>;
}

const renderProvider = () =>
  render(
    <AuthProvider>
      <Capture />
    </AuthProvider>,
  );

describe("AuthProvider", () => {
  beforeEach(() => vi.resetAllMocks());

  it("stores the token in sessionStorage on login and clears it on logout", async () => {
    authApi.login.mockResolvedValue({ token: "abc123", user: ADMIN });
    authApi.logout.mockResolvedValue({});
    renderProvider();

    await act(() => ctx.login("admin@example.com", "pw"));
    expect(sessionStorage.getItem("fieldops.token")).toBe("abc123");
    expect(localStorage.length).toBe(0);
    expect(screen.getByText(ADMIN.email)).toBeInTheDocument();

    await act(() => ctx.logout());
    expect(authApi.logout).toHaveBeenCalled();
    expect(sessionStorage.getItem("fieldops.token")).toBeNull();
    expect(screen.getByText("anonymous")).toBeInTheDocument();
  });

  it("clears the local session even if the logout request fails", async () => {
    authApi.login.mockResolvedValue({ token: "abc123", user: ADMIN });
    authApi.logout.mockRejectedValue(new Error("network"));
    renderProvider();
    await act(() => ctx.login("admin@example.com", "pw"));
    await act(() => ctx.logout());
    expect(sessionStorage.getItem("fieldops.token")).toBeNull();
  });

  it("restores the session from a stored token using the server's user", async () => {
    sessionStorage.setItem("fieldops.token", "stored");
    authApi.getMe.mockResolvedValue(ADMIN);
    renderProvider();
    expect(screen.getByText("loading")).toBeInTheDocument();
    expect(await screen.findByText(ADMIN.email)).toBeInTheDocument();
  });

  it("drops an invalid stored token", async () => {
    sessionStorage.setItem("fieldops.token", "revoked");
    authApi.getMe.mockRejectedValue({ response: { status: 401 } });
    renderProvider();
    await waitFor(() => expect(screen.getByText("anonymous")).toBeInTheDocument());
    expect(sessionStorage.getItem("fieldops.token")).toBeNull();
  });

  it("saves the rotated token after a password change", async () => {
    authApi.login.mockResolvedValue({ token: "old", user: ADMIN });
    authApi.changePassword.mockResolvedValue({ token: "rotated", user: ADMIN });
    renderProvider();
    await act(() => ctx.login("admin@example.com", "pw"));
    await act(() => ctx.changePassword("pw", "N3w-Passw0rd!"));
    expect(sessionStorage.getItem("fieldops.token")).toBe("rotated");
  });
});
