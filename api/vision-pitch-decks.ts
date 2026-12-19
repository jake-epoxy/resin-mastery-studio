import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { clientPitchSnapshot, isPitchRecipient, isStoredPitchImage, normalizeVisionPitch, PITCH_ID, visionPitchEmail } from "../src/lib/visionPitch.js";
import type { VercelRequest, VercelResponse } from "./_types.js";

const OWNER_EMAIL = "jakeflowers222@gmail.com";
const PAGE_SIZE = 25;
const summaryFields = "id,client_name,recipient_email,place_id,updated_at,last_sent_at,last_sent_to,last_share_id";
const isId = (value: unknown): value is string => typeof value === "string" && PITCH_ID.test(value);
const validImage = (value: unknown) => !value || isStoredPitchImage(value);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed." });
  const body = req.body ?? {};
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
  const options = { auth: { persistSession: false, autoRefreshToken: false } };

  try {
    if (body.action === "view") {
      if (!isId(body.id)) return res.status(404).json({ error: "Pitch not found." });
      if (!url || !key) return res.status(503).json({ error: "This pitch is temporarily unavailable." });
      const db = createClient(url, key, options);
      const { data, error } = await db.from("vision_pitch_deliveries")
        .select("client_name,details").eq("id", body.id).not("sent_at", "is", null).maybeSingle();
      if (error) throw error;
      return data ? res.status(200).json({ business: data.client_name,
        details: data.details?.pricing === "hidden" ? clientPitchSnapshot(data.details) : data.details })
        : res.status(404).json({ error: "Pitch not found." });
    }

    const auth = req.headers.authorization;
    const token = typeof auth === "string" ? /^Bearer (\S+)$/i.exec(auth)?.[1] : undefined;
    if (!token) return res.status(401).json({ error: "Sign in to Vision Pitch." });
    const anon = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
    if (!url || !key || !anon) return res.status(503).json({ error: "The pitch library is not configured." });
    const { data: { user }, error: authError } = await createClient(url, anon, options).auth.getUser(token);
    if (authError || !user?.email_confirmed_at) return res.status(401).json({ error: "Sign in to Vision Pitch." });
    if (user.email?.toLowerCase() !== OWNER_EMAIL) return res.status(403).json({ error: "Owner access only." });
    const db = createClient(url, key, options);

    if (body.action === "list") {
      const offset = Number.isSafeInteger(body.offset) && body.offset >= 0 ? body.offset : 0;
      const { data, error } = await db.from("vision_pitch_decks").select(summaryFields)
        .eq("owner_id", user.id).order("updated_at", { ascending: false }).order("id")
        .range(offset, offset + PAGE_SIZE);
      if (error) throw error;
      return res.status(200).json({ items: data.slice(0, PAGE_SIZE), nextOffset: data.length > PAGE_SIZE ? offset + PAGE_SIZE : null });
    }
    if (!isId(body.id)) return res.status(400).json({ error: "Invalid pitch reference." });

    if (body.action === "save") {
      const business = typeof body.business === "string" ? body.business.trim().slice(0, 120) : "";
      const recipient = typeof body.recipient === "string" ? body.recipient.trim() : "";
      if (!business || (recipient && !isPitchRecipient(recipient))) return res.status(400).json({ error: "Enter the business name and a valid email, if provided." });
      const source = body.details;
      if (!source || !validImage(source.existingImageUrl) ||
          (Array.isArray(source.options) && source.options.some((item: { imageUrl?: unknown } | null) => !validImage(item?.imageUrl)))) {
        return res.status(400).json({ error: "One of the pitch images could not be saved." });
      }
      const details = normalizeVisionPitch(source);
      const placeId = typeof body.placeId === "string" && /^[a-z0-9_-]{1,255}$/i.test(body.placeId) ? body.placeId : null;
      const payload = { client_name: business, recipient_email: recipient, place_id: placeId, details, updated_at: new Date().toISOString() };
      const created = await db.from("vision_pitch_decks").insert({ ...payload, id: body.id, owner_id: user.id })
        .select(summaryFields).single();
      if (created.error && created.error.code !== "23505") throw created.error;
      const result = created.error
        ? await db.from("vision_pitch_decks").update(payload).eq("id", body.id).eq("owner_id", user.id).select(summaryFields).maybeSingle()
        : created;
      if (result.error) throw result.error;
      return result.data ? res.status(200).json({ item: result.data }) : res.status(404).json({ error: "Pitch not found." });
    }
    if (body.action !== "get" && body.action !== "send") return res.status(400).json({ error: "Invalid pitch action." });
    const { data: deck, error: deckError } = await db.from("vision_pitch_decks").select(`${summaryFields},details`)
      .eq("id", body.id).eq("owner_id", user.id).maybeSingle();
    if (deckError) throw deckError;
    if (!deck) return res.status(404).json({ error: "Pitch not found." });
    if (body.action === "get") return res.status(200).json({ item: deck });

    const snapshot = deck.details && clientPitchSnapshot(deck.details);
    if (!isPitchRecipient(deck.recipient_email) || !snapshot?.options.length || !isId(body.requestId)) {
      return res.status(400).json({ error: "Add a client email and at least one flooring option before sending." });
    }
    if (!process.env.RESEND_API_KEY) return res.status(503).json({ error: "Pitch email is not configured. Your draft is saved." });
    const host = new URL(process.env.VISION_PITCH_PUBLIC_ORIGIN || "https://www.resinacademics.com");
    if (host.protocol !== "https:") return res.status(503).json({ error: "The pitch link configuration is invalid." });
    const link = new URL(`/pitch/${body.requestId}`, host.origin).href;
    const event = { id: body.requestId, deck_id: deck.id, owner_id: user.id, client_name: deck.client_name,
      recipient_email: deck.recipient_email, details: snapshot };
    const stored = await db.from("vision_pitch_deliveries").insert(event);
    if (stored.error && stored.error.code !== "23505") throw stored.error;
    const { data: delivery, error: deliveryError } = await db.from("vision_pitch_deliveries")
      .select("id,recipient_email,email_id,sent_at").eq("id", body.requestId)
      .eq("owner_id", user.id).eq("deck_id", deck.id).maybeSingle();
    if (deliveryError) throw deliveryError;
    if (!delivery || delivery.recipient_email !== deck.recipient_email) return res.status(409).json({ error: "Start a new send for this recipient." });
    let sentAt = delivery.sent_at;
    if (!delivery.email_id) {
      const sent = await new Resend(process.env.RESEND_API_KEY).emails.send({
        from: "Jake Epoxy <updates@resinacademics.com>", to: delivery.recipient_email, replyTo: OWNER_EMAIL,
        ...visionPitchEmail("Jake Epoxy", link),
      }, { idempotencyKey: `vision-pitch/${delivery.id}` });
      if (sent.error || !sent.data?.id) return res.status(502).json({ error: "Email was not confirmed. Your draft is saved; retry when ready." });
      sentAt = new Date().toISOString();
      const marked = await db.from("vision_pitch_deliveries").update({ email_id: sent.data.id, sent_at: sentAt })
        .eq("id", delivery.id).eq("owner_id", user.id);
      if (marked.error) throw marked.error;
    }
    const item = await db.from("vision_pitch_decks")
      .update({ last_sent_at: sentAt, last_sent_to: delivery.recipient_email, last_share_id: delivery.id })
      .eq("id", deck.id).eq("owner_id", user.id).select(summaryFields).single();
    if (item.error) throw item.error;
    return res.status(200).json({ item: item.data, link });
  } catch (error) {
    // Keep personal data and rendered image bytes out of provider and database error logs.
    const code = typeof error === "object" && error && "code" in error ? error.code : undefined;
    if (body.action === "view") return res.status(503).json({ error: "This pitch is temporarily unavailable." });
    if (code === "42P01" || code === "PGRST205") return res.status(503).json({ error: "The pitch library database migration is not installed yet." });
    return res.status(502).json({ error: "The pitch request could not be confirmed. Try again." });
  }
}
