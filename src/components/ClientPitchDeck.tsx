import { useState } from "react";
import { ArrowDown, ArrowUpRight, CalendarDays, Check, Heart, Layers3, Mail, Printer, ShieldCheck } from "lucide-react";
import {
  formatPitchEstimate, hasPitchConcept, normalizeVisionPitch, pitchConceptTitle, PITCH_FINISHES, PITCH_TOPCOATS,
  type VisionPitchDetails,
} from "../lib/visionPitch";

const shell = "mx-auto max-w-6xl px-5 sm:px-8 lg:px-12";
const text = "text-sm leading-relaxed text-[#3d4945] sm:text-base";
const label = "text-xs font-bold uppercase text-[#376257]";
const process = [
  { icon: Layers3, title: "Check the slab", body: "Walk the space, check moisture and the existing surface, and confirm the preparation the floor needs." },
  { icon: ShieldCheck, title: "Match protection to traffic", body: "Review foot traffic, chairs, carts, and cleaning so the system and texture fit how you use the space." },
  { icon: CalendarDays, title: "Plan around your hours", body: "Review access, work phases, and the reopening window before anything is scheduled." },
];

export default function ClientPitchDeck({ business, details, localPreview = false }: {
  business: string;
  details: VisionPitchDetails;
  localPreview?: boolean;
}) {
  const { area, squareFeet, condition, existingImageUrl, options: draftOptions, siteNotes, nextStep, pricing } = normalizeVisionPitch(details, localPreview);
  const options = draftOptions.filter(hasPitchConcept);
  const [favorite, setFavorite] = useState<number>();
  const preference = favorite !== undefined && options[favorite] ? `Concept ${favorite + 1}: ${pitchConceptTitle(options[favorite])}` : "";
  const name = business.trim() || "Your space";
  const coverOption = options.find(option => option.featured && option.imageUrl) || options.find(option => option.imageUrl);
  const cover = coverOption?.imageUrl || existingImageUrl;
  const estimates = pricing === "show" ? options.filter(option => option.budget) : [];
  const finishKeys = [...new Set(options.flatMap(option => option.finish ? [option.finish] : []))];
  const guides = finishKeys.length ? finishKeys : ["flake-epoxy", "metallic-epoxy"];
  const walkthrough = `mailto:jakeflowers222@gmail.com?subject=${encodeURIComponent(`Flooring walkthrough for ${name}`)}&body=${encodeURIComponent(
    `Hi Jake,\n\nI'd like to schedule a walkthrough for ${name}.${preference ? ` I'd like to explore ${preference}.` : ""}\n\nA good day and time would be: \n\nThanks!`
  )}`;

  return <article className="bg-[#f7f8f5] font-inter text-[#172521] [overflow-wrap:anywhere] print:bg-white">
    <header className={`relative isolate flex flex-col justify-between overflow-hidden bg-[#172521] text-white print:min-h-0 print:bg-white print:text-black ${cover ? "min-h-[410px] md:min-h-[520px]" : "min-h-[290px]"}`}>
      {cover && <>
        <img src={cover} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover object-[center_68%] print:hidden" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#0c1816] via-[#13201c]/55 to-[#13201c]/35 md:bg-gradient-to-r md:from-[#0c1816]/95 md:via-[#13201c]/55 md:to-transparent print:hidden" />
      </>}
      <div className={`${shell} flex w-full flex-wrap items-center justify-between gap-3 py-5`}>
        <p className="flex items-center gap-2 text-sm font-bold"><Layers3 size={18} className="shrink-0 text-[#bde8d8] print:text-black" /> Jake Epoxy</p>
        <button type="button" title="Print or save as PDF" aria-label="Print or save as PDF" onClick={() => window.print()}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-md border border-white/40 bg-[#14201c]/75 text-white hover:bg-[#1f352e] print:hidden"><Printer size={17} /></button>
      </div>
      <div className={`${shell} w-full space-y-4 pb-8 pt-10 md:pb-12 print:py-4`}>
        <p className="text-xs font-bold uppercase text-[#c8ebdc] print:text-black">Flooring concepts prepared for</p>
        <h1 className="max-w-2xl text-4xl font-bold leading-[1.08] sm:text-5xl lg:text-6xl">{name}</h1>
        <p className="max-w-xl text-base font-medium text-white/95 sm:text-lg print:text-black">
          {coverOption ? pitchConceptTitle(coverOption) : area || "A better first impression, starting with the floor."}
        </p>
        {options.length > 0 && <a href="#flooring-concepts"
          className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#daeee5] px-4 text-sm font-bold text-[#152a23] transition-colors hover:bg-white print:hidden">
          {options.length > 1 ? "Compare concepts" : "View concept"} <ArrowDown size={16} className="shrink-0" />
        </a>}
        {cover && <p className="text-xs text-white/80 print:hidden">{coverOption ? "Illustrative flooring concept" : "Existing space"}</p>}
      </div>
    </header>

    {(area || squareFeet || condition || existingImageUrl) && <section className="border-b border-[#d5dfd7] bg-[#edf2ee]">
      <div className={`${shell} grid items-start gap-6 py-8 sm:py-10 ${existingImageUrl ? "md:grid-cols-2" : ""}`}>
        <div className="space-y-3">
          <p className={label}>01 / Your space</p>
          <h2 className="text-2xl font-bold sm:text-3xl">{area || "The space today"}</h2>
          {!!squareFeet && <p className="text-sm font-semibold text-[#376257]">{Number(squareFeet).toLocaleString("en-US")} sq ft</p>}
          {condition && <p className={`${text} whitespace-pre-wrap`}>{condition}</p>}
        </div>
        {existingImageUrl && <figure className="min-w-0 break-inside-avoid">
          <img src={existingImageUrl} alt="Existing floor" loading="lazy" className="aspect-[4/3] w-full rounded-lg bg-[#dfe7e1] object-contain" />
          <figcaption className="mt-2 text-xs font-semibold text-[#376257]">Existing floor</figcaption>
        </figure>}
      </div>
    </section>}

    {options.length > 0 && <section id="flooring-concepts" className={`${shell} scroll-mt-5 py-10 md:py-14`}>
      <div className="mb-7 space-y-2">
        <p className={label}>02 / The transformation</p>
        <h2 className="text-3xl font-bold sm:text-4xl">{options.length > 1 ? "Compare the flooring concepts" : "See the flooring concept"}</h2>
      </div>
      <ol className={`grid gap-x-7 gap-y-9 ${options.length > 1 ? "md:grid-cols-2" : ""}`}>
        {options.map((option, index) => {
          const title = pitchConceptTitle(option);
          const finish = option.finish ? PITCH_FINISHES[option.finish] : undefined;
          const subtitle = [finish?.name, option.design].filter(value => value && value !== title).join(" · ");
          const topcoat = option.topcoat ? PITCH_TOPCOATS[option.topcoat] : undefined;
          return <li key={index} className={`flex min-w-0 flex-col border-t-2 pt-4 ${option.featured ? "border-[#437c68]" : "border-[#d5dfd7]"}`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className={label}>Concept {String(index + 1).padStart(2, "0")}</p>
              {option.featured && <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#285148]"><Check size={15} className="shrink-0" /> Our recommendation</p>}
            </div>
            <h3 className="text-2xl font-bold leading-tight">{title}</h3>
            {subtitle && <p className="mt-1 text-sm font-semibold text-[#376257]">{subtitle}</p>}
            {option.imageUrl && <figure className="mt-4 min-w-0 break-inside-avoid">
              <img src={option.imageUrl} alt={`${title} floor concept`} loading="lazy"
                className="mx-auto max-h-[580px] w-full rounded-lg object-contain" />
              <figcaption className="mt-2 text-xs font-medium text-[#4d6059]">Illustrative concept. Actual color, sheen, and texture are confirmed with samples.</figcaption>
            </figure>}
            {option.bestFor && <p className={`${text} mt-4 whitespace-pre-wrap`}><strong className="text-[#172521]">Best fit:</strong> {option.bestFor}</p>}
            {option.scope && <p className={`${text} mt-3 whitespace-pre-wrap`}><strong className="text-[#172521]">Proposed scope:</strong> {option.scope}</p>}
            {topcoat && <p className="mt-4 flex items-start gap-2 text-sm font-semibold text-[#376257]">
              <ShieldCheck size={17} className="mt-0.5 shrink-0" /> Proposed protection: {topcoat.name}
            </p>}
            {options.length > 1 && <div className="mt-auto pt-5 print:hidden">
              <button type="button" aria-pressed={favorite === index} aria-label={`Favorite concept ${index + 1}: ${title}`}
                onClick={() => setFavorite(favorite === index ? undefined : index)}
                className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[#74978b] px-4 text-sm font-bold text-[#285148] hover:bg-[#e2eee8] aria-pressed:bg-[#285148] aria-pressed:text-white">
                <Heart size={16} fill={favorite === index ? "currentColor" : "none"} /> {favorite === index ? "My favorite" : "I prefer this one"}
              </button>
            </div>}
          </li>;
        })}
      </ol>
    </section>}

    <section className="border-y border-[#d5dfd7] bg-[#edf2ee]">
      <div className={`${shell} py-10 md:py-14`}>
        <p className={label}>03 / Performance</p>
        <h2 className="mt-2 text-3xl font-bold">Built around how you use the space</h2>
        <dl className="mt-6 grid gap-5 sm:grid-cols-2">
          {[...guides.map(finish => PITCH_FINISHES[finish]), ...Object.values(PITCH_TOPCOATS)].map(item => (
            <div key={item.name} className="break-inside-avoid border-t border-[#c8d7cd] pt-3">
              <dt className="font-bold">{item.name}</dt>
              <dd className={`${text} mt-1`}>{item.benefit}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 text-sm leading-relaxed text-[#4d6059]">We confirm the coating, texture, and reopening window for the actual site. This deck shows concepts, not a final specification.</p>
      </div>
    </section>

    <section className={`${shell} py-10 md:py-14`}>
      <p className={label}>04 / The walkthrough</p>
      <h2 className="mt-2 text-3xl font-bold">What we’ll confirm before you commit</h2>
      <ol className="mt-6 grid gap-5 md:grid-cols-3">
        {process.map(({ icon: Icon, title, body }) => <li key={title} className="break-inside-avoid border-t border-[#d5dfd7] pt-4">
          <Icon size={21} className="mb-3 text-[#376257]" />
          <h3 className="font-bold">{title}</h3>
          <p className={`${text} mt-1`}>{body}</p>
        </li>)}
      </ol>
      {siteNotes && <p className={`${text} mt-6 whitespace-pre-wrap border-l-2 border-[#72a491] pl-4`}>{siteNotes}</p>}
    </section>

    {estimates.length > 0 && <section className="border-y border-[#d5dfd7] bg-[#fffdf7]">
      <div className={`${shell} py-8 md:py-10`}>
        <h2 className="text-2xl font-bold">Planning estimates</h2>
        <dl className="mt-4 divide-y divide-[#deded2]">
          {estimates.map((option, index) => <div key={index} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
            <dt className="font-medium">{pitchConceptTitle(option)}</dt>
            <dd className="font-bold tabular-nums">{formatPitchEstimate(option.budget)}</dd>
          </div>)}
        </dl>
        <p className="mt-4 text-sm text-[#4d6059]">For planning only. We confirm the scope and final price in a written quote after the walkthrough.</p>
      </div>
    </section>}

    <footer className="bg-[#172a25] text-white print:bg-white print:text-black">
      <div className={`${shell} space-y-4 py-9 md:py-12`}>
        <h2 className="text-3xl font-bold">Let’s walk the space together.</h2>
        {preference && <p aria-live="polite" className="font-semibold text-[#c8ebdc] print:hidden">{preference}</p>}
        <p className="max-w-2xl whitespace-pre-wrap text-sm leading-relaxed text-white/90 sm:text-base print:text-black">
          {nextStep || "When would be a good time to come by? We’ll compare samples in your space, talk through your priorities, and follow up with a written scope and quote."}
        </p>
        <a href={walkthrough} className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-md bg-[#daeee5] px-4 py-2 text-sm font-bold text-[#152a23] hover:bg-white print:hidden">
          <Mail size={16} className="shrink-0" /> Request a walkthrough <ArrowUpRight size={15} className="shrink-0" />
        </a>
        <p className="border-t border-white/25 pt-4 text-xs font-semibold text-white/75 print:text-black">Jake Epoxy · jakeflowers222@gmail.com</p>
      </div>
    </footer>
  </article>;
}
