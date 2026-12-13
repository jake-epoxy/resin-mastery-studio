import { supabase } from "./supabase";

export interface ProspectorBusiness {
  id: string;
  displayName?: { text: string; languageCode?: string };
  formattedAddress?: string;
  rating?: number;
  websiteUri?: string;
  googleMapsUri?: string;
  nationalPhoneNumber?: string;
  primaryTypeDisplayName?: { text: string };
  photos?: {
    name: string;
    googleMapsUri?: string;
    authorAttributions?: { displayName?: string; uri?: string }[];
  }[];
  attributions?: { provider?: string; providerUri?: string }[];
}

export function safeBusinessUrl(value?: string) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

export async function fetchProspectorPhoto(name: string, signal: AbortSignal) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Sign in to view listing photos.");
  const response = await fetch("/api/vision-pitch", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ action: "photo", name }),
    signal,
  });
  if (!response.ok) throw new Error("Listing photo unavailable.");
  return response.blob();
}

export async function searchPlaces({ query, location, placeId }: {
  query: string;
  location: string;
  placeId?: string;
}) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Sign in again to search for a business.");
  const response = await fetch("/api/vision-pitch", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ action: "find", query, location, placeId }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "Business search is unavailable. Try again.");
  return { places: Array.isArray(data.places) ? data.places as ProspectorBusiness[] : [],
    nextPageToken: typeof data.nextPageToken === "string" ? data.nextPageToken : null };
}
