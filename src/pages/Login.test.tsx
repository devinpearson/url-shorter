import { screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import * as api from "../lib/api";
import { renderPage } from "../test/render";
import Login from "./Login";

vi.mock("../lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/api")>()),
  fetchCurrentUser: vi.fn(),
  startLogin: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.fetchCurrentUser).mockResolvedValue(null);
});

it("says how you signed in before, and lets you choose again", async () => {
  const { user } = renderPage(<Login />, { route: "/login?used=google" });
  expect(await screen.findByRole("alert")).toHaveTextContent(/choose Google/);
  await user.click(await screen.findByRole("button", { name: "Continue" }));
  expect(api.startLogin).toHaveBeenCalledWith("/dashboard", { choose: true });
});

it("shows nothing extra on an ordinary login", async () => {
  renderPage(<Login />, { route: "/login?used=nonsense" });
  expect(await screen.findByRole("button", { name: "Continue" })).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
