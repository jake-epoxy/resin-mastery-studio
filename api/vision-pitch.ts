import { createClient } from '@supabase/supabase-js';
import type { VercelRequest, VercelResponse } from './_types.js';

const OWNER_EMAIL = 'jakeflowers222@gmail.com';
const placeFields = 'id,displayName,formattedAddress,websiteUri,googleMapsUri,primaryTypeDisplayName,attributions,photos';
const searchFields = placeFields.split(',').map(field => `places.${field}`).join(',');
const finishes = new Set(['marble-epoxy', 'metallic-epoxy', 'flake-epoxy', 'solid-epoxy', 'quartz-epoxy', 'polished-concrete']);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const header = req.headers.authorization;
  const token = typeof header === 'string' ? /^Bearer (\S+)$/i.exec(header)?.[1] : undefined;
  if (!token) return res.status(401).json({ error: 'Sign in to Vision Pitch.' });
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return res.status(503).json({ error: 'Vision Pitch sign-in is not configured.' });

  try {
    const { data: { user }, error } = await createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    }).auth.getUser(token);
    if (error || !user?.email_confirmed_at) return res.status(401).json({ error: 'Sign in to Vision Pitch.' });
    if (user.email?.toLowerCase() !== OWNER_EMAIL) return res.status(403).json({ error: 'Owner access only.' });

    const body = req.body ?? {};
    if (body.action === 'render') {
      if (typeof body.imageBase64 !== 'string' || !body.imageBase64 || body.imageBase64.length > 3 * 1024 * 1024 ||
          !finishes.has(body.coatingStyle) || typeof body.colorDescription !== 'string' || body.colorDescription.length > 160) {
        return res.status(400).json({ error: 'A photo, finish, and color are required.' });
      }
      if (body.customNotes !== undefined && (typeof body.customNotes !== 'string' || body.customNotes.length > 800)) {
        return res.status(400).json({ error: 'Keep custom render directives to 800 characters or fewer.' });
      }
      if (!process.env.OPENAI_API_KEY) return res.status(503).json({ error: 'The renderer is not configured.' });
      req.body = { imageBase64: body.imageBase64, coatingStyle: body.coatingStyle, colorDescription: body.colorDescription,
        ...(body.customNotes?.trim() ? { customNotes: body.customNotes.trim() } : {}) };
      const { renderVisionPitch } = await import('./visualize.js');
      return await renderVisionPitch(req, res);
    }

    const mapsKey = process.env.GOOGLE_PLACES_API_KEY;
    if (!mapsKey) return res.status(503).json({ error: 'Google Places is not configured.' });
    const base = 'https://places.googleapis.com/v1';

    if (body.action === 'photo') {
      const { name } = body;
      if (typeof name !== 'string' || name.length > 1024 || !/^places\/[\w-]+\/photos\/[\w-]+$/.test(name)) {
        return res.status(400).json({ error: 'Invalid photo reference.' });
      }
      const endpoint = new URL(`${base}/${name}/media`);
      endpoint.search = new URLSearchParams({ key: mapsKey, maxWidthPx: '640', maxHeightPx: '640' }).toString();
      const upstream = await fetch(endpoint);
      const type = upstream.headers.get('content-type')?.split(';')[0];
      if (!upstream.ok || !type || !/^image\/(jpeg|png|webp)$/.test(type)) {
        return res.status(502).json({ error: 'Listing photo unavailable.' });
      }
      const image = Buffer.from(await upstream.arrayBuffer());
      if (image.length > 3 * 1024 * 1024) return res.status(502).json({ error: 'Listing photo unavailable.' });
      res.setHeader('Content-Type', type);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.status(200).send(image);
    }

    const { query, location, placeId } = body;
    if (body.action !== 'find' || typeof query !== 'string' || !query.trim() || query.length > 160 ||
        typeof location !== 'string' || location.length > 100 ||
        (placeId != null && (typeof placeId !== 'string' || !/^[\w-]{1,255}$/.test(placeId)))) {
      return res.status(400).json({ error: 'Enter a valid business name and city.' });
    }
    const upstream = await fetch(placeId ? `${base}/places/${placeId}` : `${base}/places:searchText`, {
      method: placeId ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': mapsKey,
        'X-Goog-FieldMask': placeId ? placeFields : searchFields },
      body: placeId ? undefined : JSON.stringify({
        textQuery: location.trim() ? `${query.trim()} in ${location.trim()}` : query.trim(), pageSize: 8,
      }),
    });
    if (upstream.status === 401 || upstream.status === 403) {
      return res.status(503).json({ error: 'Google Places denied access for Resin OS. You can still start a pitch manually.' });
    }
    if (!upstream.ok) return res.status(upstream.status === 429 ? 429 : 502).json({ error: 'Google Places is unavailable.' });
    const data = await upstream.json();
    return res.status(200).json(placeId ? { places: [data] } : data);
  } catch {
    return res.status(502).json({ error: 'Vision Pitch is unavailable. Try again shortly.' });
  }
}
