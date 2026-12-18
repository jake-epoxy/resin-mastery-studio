import { ArrowDown, ArrowUpRight, Calendar, Mail, Printer, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { normalizeVisionPitch, pitchImageUrl, PITCH_FINISHES, PITCH_TOPCOATS, type VisionPitchDetails } from "../lib/visionPitch";

interface VisionPitchDeckProps {
  localPreview?: boolean;
  brand: string;
  clientName: string;
  service: string;
  recommendation?: string;
  logo?: string;
  renderUrl?: string;
  accent?: string;
  details?: Partial<VisionPitchDetails>;
  bookingSlug?: string;
  installerEmail?: string;
  compact?: boolean;
}

function DeckSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="border-b border-[#d9ded8] py-8 md:py-12">
      <h2 className="mb-4 text-[11px] font-bold uppercase text-[#426456]">{label}</h2>
      {children}
    </section>
  );
}

export default function VisionPitchDeck(props: VisionPitchDeckProps) {
  const { brand, clientName, service, recommendation, bookingSlug, installerEmail, compact } = props;
  const { area, squareFeet, condition, existingImageUrl, options, siteNotes, nextStep } = normalizeVisionPitch(props.details, props.localPreview);
  const logo = pitchImageUrl(props.logo);
  const concept = pitchImageUrl(props.renderUrl);
  const cover = concept || options.find(option => option.imageUrl)?.imageUrl || existingImageUrl;
  const caption = concept || cover !== existingImageUrl ? "Illustrative concept" : "Existing space";
  const book = bookingSlug && /^[a-z\d-]+$/i.test(bookingSlug) ? `/book/${bookingSlug}` : "";
  const email = installerEmail && /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(installerEmail) ? installerEmail : "";
  const accent = /^#[\da-f]{6}$/i.test(props.accent || "") ? props.accent : "#78c8ff";
  const title = clientName.trim() || area || "Flooring Concept";
  const missingFinishes = ["flake-epoxy", "metallic-epoxy"].filter(finish => !options.some(option => option.finish === finish));
  return (
    <article className="bg-[#f7f8f5] text-[#171d1a] font-inter [overflow-wrap:anywhere] print:bg-white">
      <header className={`relative isolate flex flex-col justify-between overflow-hidden bg-[#141a18] p-5 text-white print:break-inside-avoid print:min-h-0 print:bg-white print:text-black print:[&_p]:text-black ${compact ? 'min-h-[320px]' : 'min-h-[410px] md:min-h-[540px] md:p-10'}`}>
        {cover && <>
          <img src={cover} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover object-[center_72%] print:hidden" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/25 to-black/70 print:hidden" />
        </>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-sm font-semibold">
            {logo && <img src={logo} alt="" className="size-8 shrink-0 rounded bg-white object-contain p-0.5" />}
            {brand}
          </div>
          {!compact && (
            <button type="button" className="flex items-center gap-2 rounded-md border border-white/40 bg-black/60 px-3 py-2 text-xs font-semibold print:hidden"
              onClick={() => window.print()}><Printer size={15} /> Print / PDF</button>
          )}
        </div>
        <div className="mt-20 space-y-3 print:mt-6">
          <p className="flex items-center gap-2 text-xs font-bold uppercase">
            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: accent }} /> Flooring concept
          </p>
          <h1 className={`font-space font-bold leading-tight ${compact ? 'text-2xl' : 'text-3xl md:text-5xl'}`}>{title}</h1>
          {service && <p className={compact ? "text-sm text-white/90" : "text-lg text-white/90"}>{service}</p>}
          {cover && <p className="text-xs text-white/80 print:hidden">{caption}</p>}
        </div>
      </header>

      <div className={`mx-auto ${compact ? 'px-4' : 'max-w-5xl px-5 md:px-10'}`}>
        {(area || squareFeet || condition || existingImageUrl || concept) && (
          <DeckSection label="01 / Your space">
            {(area || squareFeet) && (
              <div className="mb-5 flex flex-wrap items-baseline gap-x-5 gap-y-2">
                {area && <h3 className="text-lg font-semibold">{area}</h3>}
                {squareFeet && <p className="font-mono text-sm text-[#426456]">{Number(squareFeet).toLocaleString("en-US")} sq ft</p>}
              </div>
            )}
            <div className={`grid gap-4 ${!compact && concept && existingImageUrl ? 'md:grid-cols-2' : ''}`}>
              {[{ image: existingImageUrl, label: 'Existing floor' }, { image: concept, label: 'Proposed finish (illustrative)' }]
                .filter(item => item.image).map(item => (
                  <figure key={item.label} className="min-w-0 break-inside-avoid">
                    <img src={item.image} alt={item.label} loading="lazy" className="aspect-[4/3] w-full rounded-lg bg-[#e7ebe5] object-contain" />
                    <figcaption className="mt-2 text-xs font-semibold text-[#426456]">{item.label}</figcaption>
                  </figure>
                ))}
            </div>
            {condition && <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[#37433d]">{condition}</p>}
          </DeckSection>
        )}
        {(recommendation || options.length > 0) && (
          <DeckSection label="02 / Recommended approach">
            {recommendation && <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#37433d]">{recommendation}</p>}
            {options.length > 0 && (
              <ol className={`mt-4 grid gap-x-6 ${!compact && options.length > 1 ? 'md:grid-cols-2' : ''}`}>
                {options.map((option, index) => (
                  <li key={index} className="min-w-0 break-inside-avoid border-t border-[#d9ded8] py-5">
                    <p className="text-xs font-bold uppercase text-[#426456]">Option {String(index + 1).padStart(2, "0")}</p>
                    <h3 className="mt-2 text-lg font-bold">{option.title}</h3>
                    {option.finish && <p className="mt-1 text-sm font-semibold text-[#426456]">{PITCH_FINISHES[option.finish]?.name}</p>}
                    {option.budget && <p className="mt-1 text-sm font-semibold">Budget: {option.budget}</p>}
                    {option.scope && <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#37433d]">{option.scope}</p>}
                    {option.imageUrl && <figure className="mt-4">
                      <img src={option.imageUrl} alt={`${option.title} floor concept`} loading="lazy"
                        className="aspect-[4/3] w-full rounded-lg bg-[#e7ebe5] object-contain" />
                      <figcaption className="mt-2 text-xs text-[#426456]">Illustrative concept</figcaption>
                    </figure>}
                    {option.finish && <p className="mt-4 text-sm leading-relaxed text-[#37433d]">{PITCH_FINISHES[option.finish]?.benefit}</p>}
                    {option.topcoat && <p className="mt-3 flex items-start gap-2 border-l-2 border-[#7ca88e] pl-3 text-sm font-semibold text-[#234436]">
                      <ShieldCheck size={17} className="mt-0.5 shrink-0" /> Proposed protection: {PITCH_TOPCOATS[option.topcoat]?.name}
                    </p>}
                  </li>
                ))}
              </ol>
            )}
          </DeckSection>
        )}
        {missingFinishes.length > 0 && <DeckSection label="Finish comparison">
          <div className={`grid gap-5 ${!compact ? "md:grid-cols-2" : ""}`}>
            {missingFinishes.map(finish => <div key={finish} className="break-inside-avoid">
              <h3 className="text-base font-bold">{PITCH_FINISHES[finish].name}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[#37433d]">{PITCH_FINISHES[finish].benefit}</p>
            </div>)}
          </div>
        </DeckSection>}
        <DeckSection label="Topcoat options">
          <div className={`grid gap-5 ${!compact ? "md:grid-cols-2" : ""}`}>
            {Object.values(PITCH_TOPCOATS).map(topcoat => <div key={topcoat.name} className="break-inside-avoid">
              <h3 className="flex items-start gap-2 text-base font-bold"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-[#426456]" /> {topcoat.name}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[#37433d]">{topcoat.benefit}</p>
            </div>)}
          </div>
          <p className="mt-5 text-xs leading-relaxed text-[#4a5b52]">Final topcoat, texture, and return-to-service timing are confirmed after reviewing the slab, traffic, and cleaning needs. Only the written quote confirms what is included.</p>
        </DeckSection>
        {siteNotes && <DeckSection label="Site and scheduling">
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#37433d]">{siteNotes}</p>
        </DeckSection>}
        <footer className="space-y-4 py-8 md:py-12">
          <h2 className="flex items-center gap-2 text-lg font-bold"><ArrowDown size={18} /> Next step</h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#37433d]">
            {nextStep || 'Review the concept with your contractor to confirm the scope and next steps.'}
          </p>
          {(book || email) && <a href={book || `mailto:${email}`}
            className="inline-flex flex-wrap items-center gap-2 rounded-md bg-[#1c342b] px-4 py-3 text-sm font-semibold text-white print:hidden"
            onClick={compact ? event => event.preventDefault() : undefined}>
            {book ? <Calendar size={16} /> : <Mail size={16} />}
            {book ? 'Schedule a site visit' : 'Contact your contractor'} <ArrowUpRight size={14} />
          </a>}
          <p className="border-t border-[#d9ded8] pt-4 text-xs text-[#4a5b52]">For discussion only. Final scope, pricing, and timing are confirmed in the written quote.</p>
        </footer>
      </div>
    </article>
  );
}
