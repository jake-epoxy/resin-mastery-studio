import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Eye, MapPin, Pencil } from "lucide-react";
import VisionPitchDeck from "../VisionPitchDeck";
import VisionPitchFields from "./VisionPitchFields";
import type { ProspectorBusiness } from "../../lib/placesSearch";
import { emptyPitchOption, emptyVisionPitch, type VisionPitchDetails } from "../../lib/visionPitch";

export interface ProspectorPitchTarget {
  id: string;
  initialName: string;
  listing?: ProspectorBusiness;
  photoIndex?: number;
}

function initialDetails(): VisionPitchDetails {
  return {
    ...emptyVisionPitch(),
    options: [
      { ...emptyPitchOption(), title: "Priority areas" },
      { ...emptyPitchOption(), title: "Expanded scope" },
    ],
  };
}

export default function ProspectorPitch({ target, active, onBack, onEdit, onOpenVisualizer, prospectorMockup }: {
  target: ProspectorPitchTarget;
  active: boolean;
  onBack: () => void;
  onEdit: () => void;
  onOpenVisualizer: (photoName: string) => void;
  prospectorMockup?: string;
}) {
  const [business, setBusiness] = useState(target.initialName);
  const [details, setDetails] = useState(initialDetails);
  const [busy, setBusy] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const images = useRef(new Set<string>());
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    const urls = images.current;
    return () => {
      mounted.current = false;
      for (const url of urls) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);
  useEffect(() => {
    if (active) heading.current?.focus();
  }, [active]);

  async function addImage(file: File) {
    if (!mounted.current) return null;
    const url = URL.createObjectURL(file);
    images.current.add(url);
    return url;
  }

  function updateDetails(update: React.SetStateAction<VisionPitchDetails>) {
    onEdit();
    setDetails(update);
  }

  const finished = details.options.filter(option => option.imageUrl).length;
  const control = "inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-md px-3.5 text-sm font-semibold transition-colors sm:flex-none";
  return (
    <section aria-labelledby="prospector-pitch-title" className="mx-auto min-w-0 max-w-6xl">
      <button type="button" onClick={onBack} disabled={busy}
        className="mb-3 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-[#a8b8b8] transition-colors hover:text-white disabled:opacity-50">
        <ArrowLeft size={16} /> Back to results
      </button>
      <header className="border-y border-white/10 bg-[#111716] px-4 py-5 sm:px-6">
        <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase text-[#a6dbc6]">
              <span aria-hidden="true" className="h-px w-5 bg-current" /> Pitch Studio
            </p>
            <h1 id="prospector-pitch-title" ref={heading} tabIndex={-1} className="text-3xl font-bold leading-tight text-white focus:outline-none">Vision Pitch</h1>
            {target.listing?.displayName?.text && <p className="mt-2 break-words text-sm font-semibold text-white/90">{target.listing.displayName.text}</p>}
            {target.listing?.formattedAddress && <p className="mt-1 flex items-start gap-1.5 text-xs text-[#a8b8b8]">
              <MapPin size={13} className="shrink-0" /><span className="min-w-0 [overflow-wrap:anywhere]">{target.listing.formattedAddress}</span>
            </p>}
          </div>
          <div role="group" aria-label="Pitch view" className="flex min-w-0 shrink-0 rounded-lg border border-white/15 bg-[#0a0e0d] p-1">
            <button type="button" aria-pressed={!showPreview} onClick={() => setShowPreview(false)}
              className={`${control} ${!showPreview ? "bg-[#25322f] text-white" : "text-[#a8b8b8] hover:text-white"}`}>
              <Pencil size={15} className="shrink-0" /> Edit
            </button>
            <button type="button" aria-pressed={showPreview} disabled={busy || !business.trim()} onClick={() => setShowPreview(true)}
              className={`${control} ${showPreview ? "bg-[#25322f] text-white" : "bg-[#abdcfa] text-[#10202b] hover:bg-[#caeaff] disabled:opacity-50"}`}>
              <Eye size={16} className="shrink-0" /> Preview deck
            </button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-white/10 pt-3 text-xs font-semibold text-[#a8b8b8]">
          <span aria-hidden="true" className="flex gap-1">
            {details.options.map((option, index) => (
              <span key={index} className={`h-1 w-5 rounded-sm ${option.imageUrl ? "bg-[#a6dbc6]" : "bg-white/20"}`} />
            ))}
          </span>
          <span aria-live="polite">{finished} of {details.options.length} mockups attached</span>
        </div>
      </header>
      <div hidden={showPreview}>
        <VisionPitchFields details={details} setDetails={updateDetails} upload={addImage} onBusyChange={setBusy}
          business={business} setBusiness={value => { onEdit(); setBusiness(value); }}
          listing={target.listing} photoIndex={target.photoIndex} onOpenVisualizer={onOpenVisualizer}
          prospectorMockup={prospectorMockup} />
      </div>
      {showPreview && <div className="mt-5 overflow-hidden rounded-lg border border-white/15">
        <VisionPitchDeck brand="Jake Epoxy" clientName={business}
          service="Commercial flooring concepts" details={details} localPreview />
      </div>}
    </section>
  );
}
