import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Autopilot from "../pages/admin/Autopilot";

const test = vi.hoisted(() => ({
  email: "jakeflowers222@gmail.com",
  toast: vi.fn(),
  fetch: vi.fn(),
}));
vi.mock("@/components/ui/use-toast", () => ({ useToast: () => ({ toast: test.toast }) }));
vi.mock("../lib/supabase", () => {
  const user = () => ({ id: "test-owner", email: test.email, email_confirmed_at: "confirmed" });
  return { supabase: {
    auth: {
      getUser: async () => ({ data: { user: user() } }),
      getSession: async () => ({ data: { session: { access_token: "owner-token" } } }),
      onAuthStateChange: (callback: (event: string, session: unknown) => void) => {
        callback("INITIAL_SESSION", { user: user() });
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
    },
    from: () => ({
      select: () => ({
        eq: () => ({ single: async () => ({ data: { id: "test-profile", service_pricing: { prospector_active: true } } }) }),
      }),
    }),
  } };
});
vi.mock("../lib/floorVisualizer", async importOriginal => ({
  ...(await importOriginal<typeof import("../lib/floorVisualizer")>()),
  prepareFloorPhoto: async () => "data:image/jpeg;base64,YmVmb3Jl",
}));

const branches = [
  { id: "alameda", displayName: { text: "Chico's Tacos" }, formattedAddress: "4230 Alameda Ave" },
  { id: "montwood", displayName: { text: "Chico's Tacos" }, formattedAddress: "11381 Montwood Dr" },
];

function CurrentRoute() {
  return <output aria-label="Current route">{useLocation().pathname}</output>;
}

function renderProspector() {
  return render(
    <MemoryRouter initialEntries={["/admin/autopilot?query=chicos%20tacos&location=El%20Paso"]}>
      <Autopilot />
      <CurrentRoute />
    </MemoryRouter>,
  );
}

async function findBranches() {
  fireEvent.click(await screen.findByRole("button", { name: "Scan Local Markets" }));
  await screen.findByText("4230 Alameda Ave");
}

beforeEach(() => {
  test.email = "jakeflowers222@gmail.com";
  test.fetch.mockReset().mockImplementation(async (url: string) => {
    if (url === "/api/places-search") return { json: async () => ({ places: branches }) };
    if (url === "/api/vision-pitch") return { ok: true, json: async () => ({ image: "data:image/png;base64,bW9ja3Vw" }) };
    throw new Error(`Unexpected API call: ${url}`);
  });
  vi.stubGlobal("fetch", test.fetch);
  let image = 0;
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL() { return `blob:${window.location.origin}/pitch-${++image}`; }
    static revokeObjectURL() {}
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("builds and previews two priced renders without leaving Prospector, then resumes the same draft", async () => {
  renderProspector();
  await findBranches();
  fireEvent.click(screen.getAllByRole("button", { name: "Build Vision Pitch" })[0]);
  const pitch = await screen.findByRole("region", { name: "Vision Pitch" });
  expect(screen.getByLabelText("Current route")).toHaveTextContent("/admin/autopilot");
  expect(within(pitch).getByText("4230 Alameda Ave")).toBeVisible();
  expect(within(pitch).getByLabelText("Business name for your pitch")).toHaveValue("chicos tacos");
  const budgets = within(pitch).getAllByLabelText("Budget (optional)");
  expect(budgets).toHaveLength(2);
  fireEvent.change(budgets[0], { target: { value: "$4,500" } });
  fireEvent.change(budgets[1], { target: { value: "$7,000" } });
  fireEvent.change(within(pitch).getByLabelText("Upload existing floor photo"), {
    target: { files: [new File(["approved original"], "floor.jpg", { type: "image/jpeg" })] },
  });
  fireEvent.click(await within(pitch).findByRole("checkbox", { name: /I have permission/ }));
  fireEvent.change(within(pitch).getByLabelText("Option 1 finish"), { target: { value: "solid-epoxy" } });
  fireEvent.change(within(pitch).getByLabelText("Option 2 finish"), { target: { value: "quartz-epoxy" } });
  fireEvent.click(within(pitch).getByRole("button", { name: "Generate option 1 mockup" }));
  await waitFor(() => expect(within(pitch).getByRole("button", { name: "Generate option 2 mockup" })).toBeEnabled());
  fireEvent.click(within(pitch).getByRole("button", { name: "Generate option 2 mockup" }));
  await waitFor(() => expect(within(pitch).getByRole("button", { name: "Preview deck" })).toBeEnabled());
  fireEvent.click(within(pitch).getByRole("button", { name: "Preview deck" }));
  const deck = within(pitch).getByRole("article");
  expect(within(deck).getByText("Budget: $4,500")).toBeVisible();
  expect(within(deck).getByText("Budget: $7,000")).toBeVisible();
  expect(within(deck).getByRole("img", { name: "Priority areas floor concept" })).toHaveAttribute("src", expect.stringContaining("/pitch-2"));
  expect(within(deck).getByRole("img", { name: "Expanded scope floor concept" })).toHaveAttribute("src", expect.stringContaining("/pitch-3"));
  fireEvent.click(within(pitch).getByRole("button", { name: "Back to results" }));
  expect(screen.getByText("11381 Montwood Dr")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Resume Vision Pitch" }));
  expect(within(pitch).getByText("Budget: $7,000")).toBeVisible();
  const requests = test.fetch.mock.calls;
  expect(requests.map(([url]) => url)).toEqual(["/api/places-search", "/api/vision-pitch", "/api/vision-pitch"]);
  expect(requests.slice(1).map(([, request]) => JSON.parse(request.body))).toEqual([
    expect.objectContaining({ action: "render", coatingStyle: "solid-epoxy", imageBase64: "YmVmb3Jl" }),
    expect.objectContaining({ action: "render", coatingStyle: "quartz-epoxy", imageBase64: "YmVmb3Jl" }),
  ]);
});

it("protects the edited draft when switching branches and clears it only after confirmation", async () => {
  renderProspector();
  await findBranches();
  fireEvent.click(screen.getAllByRole("button", { name: "Build Vision Pitch" })[0]);
  const pitch = await screen.findByRole("region", { name: "Vision Pitch" });
  fireEvent.change(within(pitch).getAllByLabelText("Budget (optional)")[0], { target: { value: "$4,500" } });
  fireEvent.click(within(pitch).getByRole("button", { name: "Back to results" }));
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  fireEvent.click(screen.getByRole("button", { name: "Build Vision Pitch" }));
  expect(screen.queryByRole("region", { name: "Vision Pitch" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Build Vision Pitch" }));
  const replacement = await screen.findByRole("region", { name: "Vision Pitch" });
  expect(within(replacement).getByText("11381 Montwood Dr")).toBeVisible();
  expect(within(replacement).getAllByLabelText("Budget (optional)")[0]).toHaveValue("");
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(test.fetch).toHaveBeenCalledTimes(1);
});

it("does not expose the new pitch controls to other accounts", async () => {
  test.email = "other@example.com";
  renderProspector();
  await findBranches();
  expect(screen.queryByRole("button", { name: "Build Vision Pitch" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Pitch without a listing" })).not.toBeInTheDocument();
});
