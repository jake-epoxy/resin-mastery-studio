import { supabase } from "./supabase";

export const COATING_STYLES = [
  { id: 'marble-epoxy', name: 'Marble Epoxy', description: 'Realistic marble veining with deep gloss', colors: ['Pearl White w/ Grey Veins', 'All Black w/ White Veins', 'Carrara White w/ Gold Veins', 'Dark Gray w/ Silver Veins', 'Cream w/ Brown Veins'] },
  { id: 'metallic-epoxy', name: 'Metallic Epoxy', description: 'High-gloss swirling metallic finish', colors: ['Charcoal & Silver', 'Copper & Bronze', 'Pearl White', 'Ocean Blue', 'Champagne Gold'] },
  { id: 'flake-epoxy', name: 'Flake Epoxy', description: 'Vinyl flake broadcast with clear topcoat', colors: ['Multi-Color Granite', 'Saddle Tan', 'Midnight Black', 'Domino', 'Earth Tone'] },
  { id: 'solid-epoxy', name: 'Solid Color Epoxy', description: 'Mirror-smooth single color finish', colors: ['Medium Gray', 'Beige', 'Light Gray', 'Black', 'White'] },
  { id: 'quartz-epoxy', name: 'Quartz Broadcast', description: 'Natural quartz aggregate in clear resin', colors: ['Tan & Brown', 'Gray Blend', 'Sahara', 'Mojave', 'Alpine'] },
  { id: 'polished-concrete', name: 'Polished Concrete', description: 'Ground & polished exposed aggregate', colors: ['Natural Gray', 'Salt & Pepper', 'Cream', 'Dark Charcoal', 'Warm Concrete'] },
];

export function prepareFloorPhoto(file: File) {
  return new Promise<string>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 1024;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Image preparation is unavailable in this browser.");
        context.drawImage(image, 0, 0, 1024, 1024);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      } catch (error) {
        reject(error);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Couldn't read that image. Try a JPG, PNG or WebP."));
    };
    image.src = url;
  });
}

export function floorMockupFile(image: string, name: string) {
  const match = /^data:(image\/(png|jpeg|webp));base64,([a-z0-9+/=]+)$/i.exec(image);
  if (!match) throw new Error("The mockup could not be saved. Generate another preview and try again.");
  const [, type, extension, data] = match;
  if (data.length > Math.ceil(10 * 1024 * 1024 / 3) * 4) throw new Error("The mockup is larger than 10 MB.");
  const bytes = Uint8Array.from(atob(data), character => character.charCodeAt(0));
  return new File([bytes], `${name}.${extension}`, { type });
}

export async function generateFloorVisualization(imageBase64: string, coatingStyle: string, colorDescription: string, customNotes?: string) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Sign in again to render a mockup.");
  headers.Authorization = `Bearer ${session.access_token}`;
  const response = await fetch("/api/vision-pitch", {
    method: "POST",
    headers,
    body: JSON.stringify({ action: "render", imageBase64, coatingStyle, colorDescription, customNotes }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || typeof data?.image !== "string" || !/^data:image\/(?:png|jpeg|webp);base64,/.test(data.image)) {
    const message = typeof data?.error === "string" ? data.error : "";
    if (/no credits remaining|credit_balance_exhausted/i.test(message)) {
      throw new Error("The OpenAI API is out of credits. You can still attach an existing mockup.");
    }
    throw new Error(message || "Could not generate the floor mockup.");
  }
  return data.image as string;
}
