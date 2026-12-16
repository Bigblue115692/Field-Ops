import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import LoginForm from "../src/components/auth/LoginForm.jsx";

describe("LoginForm", () => {
  it("validates required fields without calling the API", async () => {
    const onLogin = vi.fn();
    render(<LoginForm onLogin={onLogin} />);
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(screen.getByText("Email address is required.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
    expect(onLogin).not.toHaveBeenCalled();
  });

  it("rejects a malformed email", async () => {
    const onLogin = vi.fn();
    render(<LoginForm onLogin={onLogin} />);
    await userEvent.type(screen.getByLabelText("Email address"), "not-an-email");
    await userEvent.type(screen.getByLabelText("Password"), "secret");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
    expect(onLogin).not.toHaveBeenCalled();
  });

  it("toggles password visibility", async () => {
    render(<LoginForm onLogin={vi.fn()} />);
    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(input).toHaveAttribute("type", "text");
    await userEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(input).toHaveAttribute("type", "password");
  });

  it("shows a loading state, then a generic error for bad credentials", async () => {
    let reject;
    const onLogin = vi.fn(() => new Promise((_, r) => (reject = r)));
    render(<LoginForm onLogin={onLogin} />);
    await userEvent.type(screen.getByLabelText("Email address"), "tech@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrong-password");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));

    expect(onLogin).toHaveBeenCalledWith("tech@example.com", "wrong-password");
    expect(screen.getByRole("button", { name: /signing in/i })).toBeDisabled();

    reject({ response: { status: 400, data: { non_field_errors: ["Unable to log in with the provided credentials."] } } });
    expect(await screen.findByText("Invalid email address or password.")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveValue("");
  });

  it("explains login throttling", async () => {
    const onLogin = vi.fn().mockRejectedValue({ response: { status: 429, data: { detail: "throttled" } } });
    render(<LoginForm onLogin={onLogin} />);
    await userEvent.type(screen.getByLabelText("Email address"), "tech@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "pw");
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByText(/too many attempts/i)).toBeInTheDocument();
  });
});
