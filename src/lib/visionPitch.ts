export interface PitchOption {
  title: string;
  scope: string;
  budget: string;
  imageUrl: string;
  finish?: string;
  topcoat?: string;
  design?: string;
  bestFor?: string;
  featured?: boolean;
}

export interface VisionPitchDetails {
  area: string;
  squareFeet: string;
  condition: string;
  existingImageUrl: string;
  options: PitchOption[];
  siteNotes: string;
  nextStep: string;
  pricing?: "hidden" | "show";
}

export const MAX_PITCH_OPTIONS = 4;
export const PITCH_FINISHES: Record<string, { name: string; benefit: string }> = {
  "flake-epoxy": { name: "Flake epoxy", benefit: "A multi-color flake blend gives busy floors a consistent look and makes everyday marks less noticeable. The sealed surface is easy to sweep and mop, and the texture can be specified for areas that need more traction." },
  "metallic-epoxy": { name: "Metallic epoxy", benefit: "Layered metallic pigments create movement and depth that shift with the lighting. A seamless finish gives lobbies, dining rooms, and showrooms a distinctive look without grout lines to clean." },
  "marble-epoxy": { name: "Marble-look epoxy", benefit: "Custom veining gives reception and gathering spaces the look of polished stone in a continuous finish without grout lines." },
  "solid-epoxy": { name: "Solid color epoxy", benefit: "A clean, uniform finish is easy to coordinate with brand colors and simplify across connected work areas." },
  "quartz-epoxy": { name: "Quartz broadcast", benefit: "Colored quartz combines a decorative look with a textured surface that can be specified for demanding traffic and cleaning routines." },
  "polished-concrete": { name: "Polished concrete", benefit: "A refined concrete finish brings out the character of the slab for a clean, understated look. Appearance varies with the existing concrete." },
};
export const PITCH_TOPCOATS: Record<string, { name: string; benefit: string }> = {
  polyaspartic: { name: "Polyaspartic topcoat", benefit: "A compatible, UV-stable clear coat can help preserve the finish around windows and entrances while taking everyday wear. Fast-cure products may shorten downtime when the site and full system allow it." },
  industrial: { name: "Industrial scratch-resistant topcoat", benefit: "A high-wear finish adds protection against abrasion from foot traffic, chairs, and carts. It helps protect the decorative layer underneath, but no coating is scratch-proof." },
};
export const PITCH_IMAGE_LIMIT = 650_000;
export const PITCH_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function isStoredPitchImage(value: unknown): boolean {
  return typeof value === "string" && value.length <= PITCH_IMAGE_LIMIT && /^data:image\/jpeg;base64,[a-z0-9+/]+={0,2}$/i.test(value);
}
export function isPitchRecipient(value: unknown): boolean {
  return typeof value === "string" && value.length <= 254 &&
    /^[a-z0-9.!#$%&'*+/=?^_{}|~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value);
}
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
  if (isStoredPitchImage(value)) return value;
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
  let hasFeatured = false;
  return {
    area: trimText(value?.area, 120),
    squareFeet: /^[1-9]\d{0,8}$/.test(squareFeet) ? squareFeet : "",
    condition: trimText(value?.condition, 1500),
    ...(value?.pricing === "show" || value?.pricing === "hidden" ? { pricing: value.pricing } : {}),
    existingImageUrl: pitchImageUrl(value?.existingImageUrl, localPreview),
    options: Array.isArray(value?.options) ? value.options.slice(0, MAX_PITCH_OPTIONS).flatMap((option, index) => {
      const title = trimText(option?.title, 90);
      const finish = typeof option?.finish === "string" && Object.prototype.hasOwnProperty.call(PITCH_FINISHES, option.finish) ? option.finish : "";
      const topcoat = typeof option?.topcoat === "string" && Object.prototype.hasOwnProperty.call(PITCH_TOPCOATS, option.topcoat) ? option.topcoat : "";
      const design = trimText(option?.design, 100);
      const bestFor = trimText(option?.bestFor, 320);
      if (!title && !option?.imageUrl && !option?.scope && !option?.budget && !finish && !topcoat && !design && !bestFor) return [];
      const featured = !hasFeatured && option?.featured === true;
      hasFeatured ||= featured;
      return [{
        title: title || `Option ${index + 1}`,
        scope: trimText(option.scope, 1300),
        budget: trimText(option.budget, 60),
        imageUrl: pitchImageUrl(option.imageUrl, localPreview),
        finish,
        topcoat,
        design,
        bestFor,
        featured,
      }];
    }) : [],
    siteNotes: trimText(value?.siteNotes, 1500),
    nextStep: trimText(value?.nextStep, 800),
  };
}

export function clientPitchSnapshot(details: VisionPitchDetails): VisionPitchDetails {
  const pricing = details.pricing === "show" ? "show" : "hidden";
  const snapshot = normalizeVisionPitch(details);
  const options = snapshot.options.filter(hasPitchConcept);
  return {
    ...snapshot,
    pricing,
    options: pricing === "show" ? options : options.map(option => ({ ...option, budget: "" })),
  };
}

const templateNames = /^(priority areas|expanded scope|option \d+)$/i;

export function hasPitchConcept(option: PitchOption) {
  return Boolean((option.title.trim() && !templateNames.test(option.title.trim())) ||
    option.design?.trim() || option.imageUrl || option.scope.trim() || option.finish || option.bestFor?.trim());
}

export function pitchConceptTitle(option: PitchOption) {
  if (option.title && !templateNames.test(option.title)) return option.title;
  const finish = option.finish ? PITCH_FINISHES[option.finish]?.name : "";
  return option.design || finish || option.title || "Flooring concept";
}

export function formatPitchEstimate(value: string) {
  const text = value.trim();
  if (!/^\$?\s*(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text)) return text;
  return new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2,
  }).format(Number(text.replace(/[$,\s]/g, "")));
}
