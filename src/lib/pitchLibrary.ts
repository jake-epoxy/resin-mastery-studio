import { supabase } from "./supabase";
import { isStoredPitchImage, normalizeVisionPitch, PITCH_IMAGE_LIMIT, type VisionPitchDetails } from "./visionPitch";

export interface PitchSummary {
  id: string;
  client_name: string;
  recipient_email: string;
  place_id: string | null;
  updated_at: string;
  last_sent_at: string | null;
  last_sent_to: string | null;
  last_share_id: string | null;
}
export type SavedPitch = PitchSummary & { details: VisionPitchDetails };

export async function pitchRequest<T>(body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (body.action !== "view") {
    const { data } = await supabase.auth.getSession();
    if (!data.session?.access_token) throw new Error("Sign in again to use the pitch library.");
    headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  const response = await fetch("/api/vision-pitch-decks", { method: "POST", headers, body: JSON.stringify(body), signal });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "The pitch library is unavailable.");
  return data as T;
}

async function storedImage(url: string) {
  if (!url || isStoredPitchImage(url)) return url;
  if (!url.startsWith(`blob:${window.location.origin}/`)) throw new Error("This pitch has an image that cannot be saved.");
  const img = new Image();
  img.src = url;
  await img.decode().catch(() => { throw new Error("A pitch image could not be read. Your draft is still open."); });
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context || !img.naturalWidth || !img.naturalHeight) throw new Error("A pitch image could not be prepared.");
  for (const limit of [1440, 1080, 800, 640]) {
    const scale = Math.min(1, limit / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", 0.84);
    if (data.length <= PITCH_IMAGE_LIMIT && isStoredPitchImage(data)) return data;
  }
  throw new Error("A pitch image is too large to save. Your draft is still open.");
}

export async function preparePitchDetails(details: VisionPitchDetails): Promise<VisionPitchDetails> {
  const value = normalizeVisionPitch(details, true);
  const existingImageUrl = await storedImage(value.existingImageUrl);
  const options = [];
  for (const option of value.options) options.push({ ...option, imageUrl: await storedImage(option.imageUrl) });
  return { ...value, pricing: value.pricing === "show" ? "show" : "hidden", existingImageUrl, options };
}
