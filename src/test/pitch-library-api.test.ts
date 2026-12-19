import { afterEach, beforeEach, expect, it, vi } from "vitest";
import handler from "../../api/vision-pitch-decks";
import { clientPitchSnapshot, formatPitchEstimate, normalizeVisionPitch } from "../lib/visionPitch";
import type { VercelRequest, VercelResponse } from "../../api/_types";

const mocks = vi.hoisted(() => ({ user: vi.fn(), from: vi.fn(), send: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getUser: mocks.user }, from: mocks.from }),
}));
vi.mock("resend", () => ({ Resend: class { emails = { send: mocks.send }; } }));

const id = "a0000000-0000-4000-8000-000000000001";
const share = "a0000000-0000-4000-8000-000000000002";
const details = { options: [{ title: "Flake option", finish: "flake-epoxy", budget: "$4,500" }] };
const draft = { id, client_name: "Demo Bistro", recipient_email: "client@example.test", details };

function query(data?: unknown, error: unknown = null) {
  const builder = {
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), not: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(), update: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockReturnThis(), single: vi.fn().mockReturnThis(),
    then(resolve: (result: unknown) => void) { return Promise.resolve({ data, error }).then(resolve); },
  };
  mocks.from.mockReturnValueOnce(builder);
  return builder;
}

async function request(body: Record<string, unknown>, owner = false) {
  const req = { method: "POST", headers: owner ? { authorization: "Bearer token" } : {}, body } as VercelRequest;
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn() };
  await handler(req, res as unknown as VercelResponse);
  return res;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_ANON_KEY", "anon-test");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "server-test");
  vi.stubEnv("RESEND_API_KEY", "email-test");
  vi.stubEnv("VISION_PITCH_PUBLIC_ORIGIN", "https://resin.example.test");
  mocks.user.mockResolvedValue({ data: { user: { id: "owner", email: "jakeflowers222@gmail.com", email_confirmed_at: "confirmed" } } });
});
afterEach(() => vi.unstubAllEnvs());

it("blocks anonymous and non-owner saves and sends before touching drafts or email", async () => {
  expect((await request({ action: "list" })).status).toHaveBeenCalledWith(401);
  mocks.user.mockResolvedValueOnce({ data: { user: { id: "other", email: "other@example.test", email_confirmed_at: "confirmed" } } });
  expect((await request({ action: "send", id, requestId: share }, true)).status).toHaveBeenCalledWith(403);
  expect(mocks.from).not.toHaveBeenCalled();
  expect(mocks.send).not.toHaveBeenCalled();
});

it("saves without sending and keeps destination and deck details private", async () => {
  const saved = query(draft);
  const res = await request({ action: "save", id, business: draft.client_name, recipient: draft.recipient_email, details }, true);
  expect(res.status).toHaveBeenCalledWith(200);
  expect(saved.insert).toHaveBeenCalledWith(expect.objectContaining({ id, owner_id: "owner" }));
  expect(mocks.send).not.toHaveBeenCalled();
  const listing = query([draft]);
  await request({ action: "list" }, true);
  expect(listing.eq).toHaveBeenCalledWith("owner_id", "owner");
  expect(listing.select.mock.calls[0][0]).not.toContain("details");
});

it("rejects a recipient list or remote image before persisting a draft", async () => {
  const base = { action: "save", id, business: draft.client_name, recipient: draft.recipient_email, details };
  expect((await request({ ...base, recipient: "a@example.test,b@example.test" }, true)).status).toHaveBeenCalledWith(400);
  expect((await request({ ...base, details: { ...details, existingImageUrl: "https://example.test/externally-hosted" } }, true)).status).toHaveBeenCalledWith(400);
  expect(mocks.from).not.toHaveBeenCalled();
  expect(mocks.send).not.toHaveBeenCalled();
});

it("sends an immutable snapshot and exposes only that client view, not the email or draft", async () => {
  const ownerRead = query(draft);
  const inserted = query();
  const delivery = query({ id: share, recipient_email: draft.recipient_email, email_id: null, sent_at: null });
  const marked = query();
  query({ ...draft, last_share_id: share });
  mocks.send.mockResolvedValueOnce({ data: { id: "resend-accepted" } });

  const res = await request({ action: "send", id, requestId: share }, true);
  expect(res.status).toHaveBeenCalledWith(200);
  expect(ownerRead.eq).toHaveBeenCalledWith("owner_id", "owner");
  expect(inserted.insert).toHaveBeenCalledWith(expect.objectContaining({ id: share, deck_id: id,
    details: expect.objectContaining({ pricing: "hidden", options: [expect.objectContaining({ budget: "", finish: "flake-epoxy" })] }),
  }));
  expect(delivery.eq).toHaveBeenCalledWith("deck_id", id);
  expect(marked.update).toHaveBeenCalledWith(expect.objectContaining({ email_id: "resend-accepted" }));
  expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({
    to: draft.recipient_email, html: expect.stringContaining(`https://resin.example.test/pitch/${share}`),
  }), { idempotencyKey: `vision-pitch/${share}` });

  const snapshot = query({ client_name: draft.client_name, details });
  const publicRes = await request({ action: "view", id: share });
  expect(publicRes.json).toHaveBeenCalledWith({ business: draft.client_name, details });
  expect(snapshot.select).toHaveBeenCalledWith("client_name,details");
  expect(snapshot.not).toHaveBeenCalledWith("sent_at", "is", null);
  query({ client_name: draft.client_name, details: { ...details, pricing: "hidden" } });
  const hidden = await request({ action: "view", id: share });
  expect(hidden.json.mock.calls[0][0].details.options[0].budget).toBe("");
  query(null);
  expect((await request({ action: "view", id })).status).toHaveBeenCalledWith(404);
});

it("keeps estimates private unless opted in and formats numeric amounts without changing ranges", () => {
  const content = normalizeVisionPitch({ options: [{ title: "Copper", budget: "24000", scope: "", imageUrl: "" },
    { title: "Expanded scope", budget: "", imageUrl: "", scope: "" }] });
  expect(clientPitchSnapshot(content).options).toHaveLength(1);
  expect(clientPitchSnapshot(content).options[0].budget).toBe("");
  expect(clientPitchSnapshot({ ...content, pricing: "show" }).options[0].budget).toBe("24000");
  expect(formatPitchEstimate(content.options[0].budget)).toBe("$24,000");
  expect(formatPitchEstimate("$5,000 to $8,000")).toBe("$5,000 to $8,000");
});

it("does not mark a failed send as sent and uses one identifier for retries", async () => {
  query(draft);
  query();
  query({ id: share, recipient_email: draft.recipient_email });
  mocks.send.mockResolvedValueOnce({ error: { message: "Rejected recipient" } });
  const result = await request({ action: "send", id, requestId: share }, true);
  expect(result.status).toHaveBeenCalledWith(502);
  expect(mocks.from).toHaveBeenCalledTimes(3);
  expect(mocks.send).toHaveBeenCalledWith(expect.anything(), { idempotencyKey: `vision-pitch/${share}` });
});
