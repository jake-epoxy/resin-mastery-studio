export interface PitchOption {
  title: string;
  scope: string;
  budget: string;
  imageUrl: string;
}

export interface VisionPitchDetails {
  area: string;
  squareFeet: string;
  condition: string;
  existingImageUrl: string;
  options: PitchOption[];
  siteNotes: string;
  nextStep: string;
}

export const MAX_PITCH_OPTIONS = 4;
export const emptyPitchOption = (): PitchOption => ({ title: "", scope: "", budget: "", imageUrl: "" });
export const emptyVisionPitch = (): VisionPitchDetails => ({
  area: "", squareFeet: "", condition: "", existingImageUrl: "", options: [], siteNotes: "", nextStep: "",
});

export function visionPitchEmail(brand: string, link: string) {
  const escape = (value: string) => value.replace(/[&<>"']/g, ch =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);
  return {
    subject: `Flooring concepts from ${brand.replace(/[\r\n]/g, ' ').trim() || 'your contractor'}`,
    html: `<h1>Your flooring concept</h1><p>${escape(brand)} has put together a concept for your space. Review the visuals and scope, then let us know which direction you'd like to explore.</p><p><a href="${escape(link)}">Open your Vision Pitch</a></p>`,
  };
}

const trimText = (value: unknown, limit: number) => typeof value === "string" ? value.trim().slice(0, limit) : "";

export function pitchImageUrl(value: unknown, localPreview = false): string {
  if (typeof value !== "string" || !value) return "";
  if (/^\/(?!\/)/.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" || (localPreview && url.protocol === "blob:" && url.origin === window.location.origin) ? url.href : "";
  } catch {
    return "";
  }
}

export function normalizeVisionPitch(value?: Partial<VisionPitchDetails> | null, localPreview = false): VisionPitchDetails {
  const squareFeet = trimText(value?.squareFeet, 12);
  return {
    area: trimText(value?.area, 120),
    squareFeet: /^[1-9]\d{0,8}$/.test(squareFeet) ? squareFeet : "",
    condition: trimText(value?.condition, 1500),
    existingImageUrl: pitchImageUrl(value?.existingImageUrl, localPreview),
    options: Array.isArray(value?.options) ? value.options.slice(0, MAX_PITCH_OPTIONS).flatMap((option) => {
      const title = trimText(option?.title, 90);
      return title ? [{
        title,
        scope: trimText(option.scope, 1300),
        budget: trimText(option.budget, 60),
        imageUrl: pitchImageUrl(option.imageUrl, localPreview),
      }] : [];
    }) : [],
    siteNotes: trimText(value?.siteNotes, 1500),
    nextStep: trimText(value?.nextStep, 800),
  };
}
