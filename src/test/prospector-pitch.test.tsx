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
  const pitch = await screen.findByRole("region", { name: "Vision Pitch" }, { timeout: 3000 });
  expect(screen.getByLabelText("Current route")).toHaveTextContent("/admin/autopilot");
  expect(within(pitch).getByText("4230 Alameda Ave")).toBeVisible();
  expect(within(pitch).getByLabelText("Business name for your pitch")).toHaveValue("chicos tacos");
  const budgets = within(pitch).getAllByLabelText("Budget (optional)");
  expect(budgets).toHaveLength(2);
  fireEvent.change(budgets[0], { target: { value: "$4,500" } });
  fireEvent.change(budgets[1], { target: { value: "$7,000" } });
  fireEvent.click(within(pitch).getByRole("button", { name: "Create mockup for option 1" }));
  const first = screen.getByRole("dialog", { name: "Create mockup" });
  expect(within(first).getByRole("button", { name: "Generate mockup" })).toBeDisabled();
  fireEvent.change(within(first).getByLabelText("Upload floor photo"), {
    target: { files: [new File(["approved original"], "floor.jpg", { type: "image/jpeg" })] },
  });
  expect(await within(first).findByRole("img", { name: "Original floor photo" })).toHaveAttribute("src", expect.stringContaining("/pitch-1"));
  expect(within(first).getByRole("button", { name: "Generate mockup" })).toBeDisabled();
  fireEvent.click(within(first).getByRole("checkbox", { name: /I have permission/ }));
  fireEvent.click(within(first).getByRole("button", { name: "Solid Color Epoxy" }));
  fireEvent.click(within(first).getByRole("button", { name: "Generate mockup" }));
  await within(first).findByRole("img", { name: "Generated floor mockup" });
  expect(screen.queryByAltText("Option 1 floor mockup")).not.toBeInTheDocument();
  fireEvent.click(within(first).getByRole("button", { name: "Use this mockup" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(within(pitch).getByText("1 of 2 mockups attached")).toBeVisible();
  expect(budgets[0]).toHaveValue("$4,500");
  expect(budgets[1]).toHaveValue("$7,000");

  fireEvent.click(within(pitch).getByRole("button", { name: "Create mockup for option 2" }));
  const second = screen.getByRole("dialog", { name: "Create mockup" });
  expect(within(second).getByRole("img", { name: "Original floor photo" })).toHaveAttribute("src", expect.stringContaining("/pitch-1"));
  fireEvent.click(within(second).getByRole("button", { name: "Quartz Broadcast" }));
  fireEvent.click(within(second).getByRole("button", { name: "Generate mockup" }));
  await within(second).findByRole("img", { name: "Generated floor mockup" });
  fireEvent.click(within(second).getByRole("button", { name: "Use this mockup" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(within(pitch).getByText("2 of 2 mockups attached")).toBeVisible();
  const picks = within(pitch).getAllByLabelText("Recommend this concept");
  fireEvent.click(picks[0]);
  fireEvent.click(picks[1]);
  expect(picks[0]).not.toBeChecked();
  fireEvent.change(within(pitch).getAllByLabelText("Best fit for this space")[1], { target: { value: "Coordinates with your counter." } });
  fireEvent.click(within(pitch).getByRole("button", { name: "Preview deck" }));
  const deck = within(pitch).getByRole("article");
  expect(within(deck).getByText("Our recommendation")).toBeVisible();
  expect(deck).toHaveTextContent("Coordinates with your counter.");
  fireEvent.click(within(deck).getByRole("button", { name: /Favorite concept 1/ }));
  expect(within(deck).getByText("Concept 1: Medium Gray")).toBeVisible();
  expect(deck.querySelector('a[href^="mailto:"]')).toBeNull();
  expect(deck).not.toHaveTextContent(/4,500|7,000|Planning estimates/);
  expect(within(deck).getByRole("img", { name: "Medium Gray floor concept" })).toHaveAttribute("src", expect.stringContaining("/pitch-2"));
  expect(within(deck).getByRole("img", { name: "Tan & Brown floor concept" })).toHaveAttribute("src", expect.stringContaining("/pitch-3"));
  fireEvent.click(within(pitch).getByLabelText("Show planning estimates in client deck"));
  expect(within(deck).getByText("$4,500")).toBeVisible();
  expect(deck.textContent!.indexOf("Planning estimates")).toBeGreaterThan(deck.textContent!.indexOf("Plan around your hours"));
  expect(within(deck).getByRole("link", { name: "Call Jake at (915) 800-0038" })).toHaveAttribute("href", "tel:+19158000038");
  fireEvent.click(within(pitch).getByRole("button", { name: "Back to results" }));
  expect(screen.getByText("11381 Montwood Dr")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Resume Vision Pitch" }));
  expect(within(pitch).getByText("$7,000")).toBeVisible();
  const requests = test.fetch.mock.calls;
  expect(requests.map(([url]) => url)).toEqual(["/api/places-search", "/api/vision-pitch", "/api/vision-pitch"]);
  expect(requests.slice(1).map(([, request]) => JSON.parse(request.body))).toEqual([
    expect.objectContaining({ action: "render", coatingStyle: "solid-epoxy", imageBase64: "YmVmb3Jl" }),
    expect.objectContaining({ action: "render", coatingStyle: "quartz-epoxy", imageBase64: "YmVmb3Jl" }),
  ]);
}, 10000);

it("adds finish benefits to the deck and saves, reopens, and resends from the library", async () => {
  let stored: Record<string, any> | undefined;
  const originalFetch = test.fetch.getMockImplementation()!;
  const sentRequests: string[] = [];
  test.fetch.mockImplementation(async (url: string, init?: RequestInit) => {
    if (url !== "/api/vision-pitch-decks") return originalFetch(url);
    const body = JSON.parse(String(init?.body));
    expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer owner-token");
    if (body.action === "save") {
      stored = { ...stored, id: body.id, client_name: body.business, recipient_email: body.recipient,
        updated_at: "2026-12-18T22:00:00Z", details: body.details };
      return { ok: true, json: async () => ({ item: stored }) };
    }
    if (body.action === "list") return { ok: true, json: async () => ({ items: stored ? [stored] : [], nextOffset: null }) };
    if (body.action === "get") return { ok: true, json: async () => ({ item: stored }) };
    if (body.action === "send") {
      sentRequests.push(body.requestId);
      stored = { ...stored, last_sent_at: "2026-12-18T22:01:00Z", last_sent_to: "client@example.test", last_share_id: body.requestId };
      return { ok: true, json: async () => ({ item: stored }) };
    }
    throw new Error(`Unexpected library action: ${body.action}`);
  });

  renderProspector();
  await findBranches();
  fireEvent.click(screen.getAllByRole("button", { name: "Build Vision Pitch" })[0]);
  let pitch = await screen.findByRole("region", { name: "Vision Pitch" }, { timeout: 3000 });
  fireEvent.change(within(pitch).getAllByLabelText("Flooring system")[0], { target: { value: "flake-epoxy" } });
  fireEvent.change(within(pitch).getAllByLabelText("Flooring system")[1], { target: { value: "metallic-epoxy" } });
  fireEvent.change(within(pitch).getAllByLabelText("Proposed topcoat")[0], { target: { value: "polyaspartic" } });
  fireEvent.change(within(pitch).getAllByLabelText("Budget (optional)")[0], { target: { value: "$4,500" } });
  fireEvent.click(within(pitch).getByRole("button", { name: "Preview deck" }));
  const deck = within(pitch).getByRole("article");
  expect(within(deck).getByText(/multi-color flake blend/)).toBeVisible();
  expect(within(deck).getByText(/metallic pigments create movement/)).toBeVisible();
  expect(within(deck).getByText(/Fast-cure products may shorten downtime/)).toBeVisible();
  expect(within(deck).getByText(/no coating is scratch-proof/)).toBeVisible();
  fireEvent.change(within(pitch).getByLabelText("Client email"), { target: { value: "client@example.test" } });
  fireEvent.click(within(pitch).getByRole("button", { name: "Save draft" }));
  expect(await within(pitch).findByText("Saved to Pitch Library.")).toBeVisible();
  expect(sentRequests).toHaveLength(0);
  expect(stored?.details.pricing).toBe("hidden");
  expect(stored?.details.options[0]).toMatchObject({ budget: "$4,500", finish: "flake-epoxy", topcoat: "polyaspartic" });
  fireEvent.click(within(pitch).getByRole("button", { name: "Send to client" }));
  expect(await within(pitch).findByText(/Pitch email accepted for/)).toBeVisible();
  expect(sentRequests).toHaveLength(1);

  fireEvent.click(within(pitch).getByRole("button", { name: "Back to results" }));
  fireEvent.click(screen.getByRole("button", { name: "Build Vision Pitch" }));
  fireEvent.click(screen.getByRole("button", { name: "Pitch Library" }));
  const library = await screen.findByRole("dialog", { name: "Pitch Library" }, { timeout: 3000 });
  fireEvent.click(await within(library).findByRole("button", { name: /Edit chicos tacos/i }));
  await waitFor(() => expect(library).not.toBeInTheDocument());
  pitch = screen.getByRole("region", { name: "Vision Pitch" });
  const budget = within(pitch).getAllByLabelText("Budget (optional)")[0];
  expect(budget).toHaveValue("$4,500");
  fireEvent.change(budget, { target: { value: "$5,000" } });
  fireEvent.click(within(pitch).getByRole("button", { name: "Resend pitch" }));
  expect(await within(pitch).findByText(/Pitch email accepted for/)).toBeVisible();
  expect(stored?.details.options[0].budget).toBe("$5,000");
  expect(new Set(sentRequests).size).toBe(2);
}, 15000);

it("keeps the old mockup and price after a rejected render and a canceled retry", async () => {
  renderProspector();
  await findBranches();
  fireEvent.click(screen.getAllByRole("button", { name: "Build Vision Pitch" })[0]);
  const pitch = await screen.findByRole("region", { name: "Vision Pitch" });
  const price = within(pitch).getAllByLabelText("Budget (optional)")[0];
  fireEvent.change(price, { target: { value: "$4,500" } });
  fireEvent.change(within(pitch).getByLabelText("Upload option 1 concept"), {
    target: { files: [new File(["existing render"], "original.png", { type: "image/png" })] },
  });
  await within(pitch).findByRole("img", { name: "Option 1 floor mockup" });
  fireEvent.click(within(pitch).getByRole("button", { name: "Replace mockup for option 1" }));
  const dialog = screen.getByRole("dialog", { name: "Create mockup" });
  expect(within(dialog).getByRole("img", { name: "Currently attached mockup" })).toHaveAttribute("src", expect.stringContaining("/pitch-1"));
  fireEvent.change(within(dialog).getByLabelText("Upload floor photo"), {
    target: { files: [new File(["approved original"], "floor.jpg", { type: "image/jpeg" })] },
  });
  fireEvent.click(await within(dialog).findByRole("checkbox", { name: /I have permission/ }));
  test.fetch.mockResolvedValueOnce({
    ok: false, status: 422, json: async () => ({ error: "This mockup looks incomplete. Nothing was attached." }),
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Generate mockup" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("Nothing was attached");
  expect(within(dialog).getByRole("button", { name: "Use this mockup" })).toBeDisabled();
  expect(within(dialog).getByRole("img", { name: "Currently attached mockup" })).toHaveAttribute("src", expect.stringContaining("/pitch-1"));
  expect(price).toHaveValue("$4,500");
  fireEvent.click(within(dialog).getByRole("button", { name: "Generate mockup" }));
  await within(dialog).findByRole("img", { name: "Generated floor mockup" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(within(pitch).getByRole("img", { name: "Option 1 floor mockup" })).toHaveAttribute("src", expect.stringContaining("/pitch-1"));
  expect(price).toHaveValue("$4,500");
  expect(within(pitch).getByRole("button", { name: "Replace mockup for option 1" })).toHaveFocus();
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

it("attaches the completed render and keeps the original simulator docked for another option", async () => {
  const photos = [
    { name: "places/alameda/photos/front", googleMapsUri: "https://www.google.com/maps", authorAttributions: [{ displayName: "Listing photographer" }] },
    { name: "places/alameda/photos/interior" },
  ];
  const image = "data:image/png;base64,bW9ja3Vw";
  test.fetch.mockImplementation(async (url: string, options?: RequestInit) => {
    if (url === "/api/places-search") return { json: async () => ({ places: [{ ...branches[0], photos }, branches[1]] }) };
    if (url === "/api/vision-pitch") {
      if (JSON.parse(String(options?.body)).action === "photo") {
        return { ok: true, blob: async () => new Blob(["reference"], { type: "image/jpeg" }) };
      }
      return { ok: true, json: async () => ({ image }) };
    }
    if (url.startsWith("/api/places-photo?") && url.includes("base64=true")) return { json: async () => ({ image }) };
    throw new Error(`Unexpected API call: ${url}`);
  });

  renderProspector();
  await findBranches();
  fireEvent.click(screen.getByRole("button", { name: "Visualize Epoxy" }));
  let original = screen.getByRole("dialog", { name: "Epoxy Visualization Simulator" });
  fireEvent.click(within(original).getByRole("button", { name: "Simulate Epoxy Floor" }));
  fireEvent.click(await within(original).findByRole("button", { name: "Add mockup to Vision Pitch" }));
  const pitch = await screen.findByRole("region", { name: "Vision Pitch" }, { timeout: 3000 });
  const firstMockup = within(pitch).getByRole("img", { name: "Option 1 floor mockup" }).getAttribute("src");
  let dock = within(pitch).getByRole("complementary", { name: "Prospector visualizer" });
  expect(within(dock).getByRole("img", { name: "Rendered result" })).toBeVisible();
  expect(within(dock).getByText("Mockup transferred to pitch")).toBeVisible();
  expect(within(dock).queryByRole("button", { name: /Add mockup/ })).not.toBeInTheDocument();
  expect(within(pitch).getByText("1 of 2 mockups attached")).toBeVisible();
  expect(within(pitch).queryByRole("button", { name: /Use Prospector mockup/ })).not.toBeInTheDocument();
  expect(within(pitch).queryByLabelText(/Upload/)).not.toBeInTheDocument();
  expect(await within(pitch).findByText("Listing photographer")).toBeVisible();
  expect(within(pitch).getByRole("link", { name: "Google Maps photo 1/2" })).toHaveAttribute("href", "https://www.google.com/maps");
  const budgets = within(pitch).getAllByLabelText("Budget (optional)");
  fireEvent.change(budgets[0], { target: { value: "$4,500" } });
  fireEvent.change(budgets[1], { target: { value: "$7,000" } });
  fireEvent.click(within(pitch).getByRole("button", { name: "Next listing photo" }));
  await within(pitch).findByRole("img", { name: "Listing photo 2" });
  fireEvent.click(within(pitch).getByRole("button", { name: "Open Prospector visualizer" }));
  dock = within(pitch).getByRole("complementary", { name: "Prospector visualizer" });
  expect(within(dock).getByRole("img", { name: "Original" })).toHaveAttribute("src", expect.stringContaining(encodeURIComponent(photos[1].name)));
  fireEvent.click(within(dock).getByRole("button", { name: "Close Prospector visualizer" }));
  expect(within(pitch).getByRole("img", { name: "Listing photo 2" })).toBeVisible();
  expect(budgets[1]).toHaveValue("$7,000");
  fireEvent.click(within(pitch).getByRole("button", { name: "Create mockup for option 2" }));
  dock = within(pitch).getByRole("complementary", { name: "Prospector visualizer" });
  expect(within(dock).getByRole("img", { name: "Original" })).toHaveAttribute("src", expect.stringContaining(encodeURIComponent(photos[1].name)));
  expect(within(dock).getByRole("combobox", { name: "Pitch option" })).toHaveValue("1");
  fireEvent.change(within(dock).getByPlaceholderText(/Highly reflective finish/), { target: { value: "Leave the walls untouched." } });
  fireEvent.click(within(dock).getByRole("button", { name: "Simulate Epoxy Floor" }));
  fireEvent.click(await within(dock).findByRole("button", { name: "Add mockup to option 2" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(within(pitch).getByRole("img", { name: "Option 2 floor mockup" })).toBeVisible();
  expect(within(pitch).getByRole("img", { name: "Option 1 floor mockup" })).toHaveAttribute("src", firstMockup);
  expect(within(pitch).getByText("2 of 2 mockups attached")).toBeVisible();
  expect(within(dock).getByRole("button", { name: "Simulate Epoxy Floor" })).toBeEnabled();
  expect(budgets[0]).toHaveValue("$4,500");
  expect(budgets[1]).toHaveValue("$7,000");
  fireEvent.click(within(pitch).getByRole("button", { name: "Preview deck" }));
  const deck = within(pitch).getByRole("article");
  expect(within(deck).getAllByRole("img", { name: /Pearl White.*floor concept/ })).toHaveLength(2);
  expect(within(deck).getAllByText(/Custom veining gives/)).toHaveLength(1);
  expect(within(deck).queryByRole("img", { name: "Existing floor" })).not.toBeInTheDocument();
  expect(test.fetch.mock.calls.map(([url]) => url)).toEqual([
    "/api/places-search", `/api/places-photo?name=${encodeURIComponent(photos[0].name)}&base64=true`, "/api/vision-pitch",
    "/api/vision-pitch", "/api/vision-pitch",
    `/api/places-photo?name=${encodeURIComponent(photos[1].name)}&base64=true`, "/api/vision-pitch",
  ]);
  const renderRequest = test.fetch.mock.calls.at(-1)?.[1];
  expect(renderRequest.headers.Authorization).toBe("Bearer owner-token");
  expect(JSON.parse(renderRequest.body)).toMatchObject({ action: "render", customNotes: "Leave the walls untouched." });
}, 10000);
