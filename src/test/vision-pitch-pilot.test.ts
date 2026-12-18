import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VercelRequest, VercelResponse } from '../../api/_types';
import handler from '../../api/vision-pitch';
import { normalizeVisionPitch, pitchImageUrl } from '../lib/visionPitch';

const { getUser, render } = vi.hoisted(() => ({ getUser: vi.fn(), render: vi.fn() }));
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { getUser } }) }));
vi.mock('../../api/visualize.js', () => ({ renderVisionPitch: render }));

async function request(body: Record<string, unknown>, authorization?: string) {
  const req = { method: 'POST', body, headers: { authorization } } as VercelRequest;
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn(), send: vi.fn() };
  await handler(req, res as unknown as VercelResponse);
  return res;
}

describe('owner-only Vision Pitch', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon');
    vi.stubEnv('GOOGLE_PLACES_API_KEY', 'test-google');
    vi.stubEnv('OPENAI_API_KEY', 'test-openai');
    getUser.mockReset().mockResolvedValue({
      data: { user: { email: 'jakeflowers222@gmail.com', email_confirmed_at: 'confirmed' } },
      error: null,
    });
    render.mockReset();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('rejects anonymous and non-owner callers before using paid providers', async () => {
    const search = { action: 'find', query: "Chico's Tacos", location: 'El Paso' };
    expect((await request(search)).status).toHaveBeenCalledWith(401);
    const imageEdit = { action: 'render', imageBase64: 'abcd', coatingStyle: 'solid-epoxy', colorDescription: 'Gray' };
    expect((await request(imageEdit)).status).toHaveBeenCalledWith(401);
    getUser.mockResolvedValueOnce({
      data: { user: { email: 'other@example.com', email_confirmed_at: 'confirmed' } },
      error: null,
    });
    expect((await request({ ...imageEdit, email: 'jakeflowers222@gmail.com' }, 'Bearer other')).status).toHaveBeenCalledWith(403);
    expect(fetch).not.toHaveBeenCalled();
    expect(render).not.toHaveBeenCalled();
  });

  it('uses the existing Places provider for the confirmed owner', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response('{"places":[{"id":"demo"}]}'));
    const result = await request({ action: 'find', query: "Chico's Tacos", location: 'El Paso, TX' }, 'Bearer owner');
    expect(getUser).toHaveBeenCalledWith('owner');
    const [endpoint, init] = vi.mocked(fetch).mock.calls[0];
    expect(endpoint).toBe('https://places.googleapis.com/v1/places:searchText');
    expect(JSON.parse(String(init?.body))).toEqual({ textQuery: "Chico's Tacos in El Paso, TX", pageSize: 8 });
    expect(result.setHeader).toHaveBeenCalledWith('Cache-Control', 'private, no-store');
    expect(result.json).toHaveBeenCalledWith({ places: [{ id: 'demo' }] });
  });

  it('distinguishes an upstream Google denial from an owner sign-in failure', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response('{"error":{"status":"PERMISSION_DENIED"}}', { status: 403 }));
    const result = await request({ action: 'find', query: "Chico's Tacos", location: 'El Paso' }, 'Bearer owner');
    expect(result.status).toHaveBeenCalledWith(503);
    expect(result.json).toHaveBeenCalledWith({ error: expect.stringContaining('start a pitch manually') });
  });

  it('validates approved upload render inputs before handing off to the existing visualizer', async () => {
    expect((await request({ action: 'render', imageBase64: 'abcd', coatingStyle: 'unknown', colorDescription: 'Gray' }, 'Bearer owner')).status)
      .toHaveBeenCalledWith(400);
    const body = { action: 'render', imageBase64: 'abcd', coatingStyle: 'solid-epoxy', colorDescription: 'Gray' };
    expect((await request({ ...body, customNotes: 'x'.repeat(801) }, 'Bearer owner')).status).toHaveBeenCalledWith(400);
    await request({ ...body, customNotes: ' Keep the doorway intact. ', model: 'ignored' }, 'Bearer owner');
    expect(render).toHaveBeenCalledTimes(1);
    expect(render.mock.calls[0][0].body).toEqual({
      imageBase64: 'abcd', coatingStyle: 'solid-epoxy', colorDescription: 'Gray', customNotes: 'Keep the doorway intact.',
    });
  });

  it('allows local image previews only when rendering the private deck', () => {
    const url = `blob:${window.location.origin}/test-image`;
    expect(pitchImageUrl(url)).toBe('');
    expect(pitchImageUrl('blob:https://another-origin.example/asset', true)).toBe('');
    const pitch = { existingImageUrl: url, options: [
      { title: 'Entrance', budget: '$4,500', scope: 'Entry', imageUrl: url },
      { title: 'Full dining room', budget: '$7,000', scope: 'Expanded', imageUrl: url },
    ] };
    const preview = normalizeVisionPitch(pitch, true);
    expect(preview.existingImageUrl).toBe(url);
    expect(preview.options.map(({ budget, imageUrl }) => ({ budget, imageUrl })))
      .toEqual([{ budget: '$4,500', imageUrl: url }, { budget: '$7,000', imageUrl: url }]);
  });
});
