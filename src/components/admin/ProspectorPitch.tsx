import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Eye, Pencil } from "lucide-react";
import VisionPitchDeck from "../VisionPitchDeck";
import VisionPitchFields from "./VisionPitchFields";
import { emptyPitchOption, emptyVisionPitch, type VisionPitchDetails } from "../../lib/visionPitch";

export interface ProspectorPitchTarget {
  id: string;
  initialName: string;
  listingName?: string;
  listingAddress?: string;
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

export default function ProspectorPitch({ target, active, onBack, onEdit }: {
  target: ProspectorPitchTarget;
  active: boolean;
  onBack: () => void;
  onEdit: () => void;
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
  const control = "inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold sm:flex-none";
  return (
    <section aria-labelledby="prospector-pitch-title" className="mx-auto max-w-5xl min-w-0 space-y-5">
      <button type="button" onClick={onBack} disabled={busy}
        className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#78c8ff] disabled:opacity-50">
        <ArrowLeft size={16} /> Back to results
      </button>
      <header className="flex min-w-0 flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div className="min-w-0">
          <h1 id="prospector-pitch-title" ref={heading} tabIndex={-1} className="text-2xl font-bold text-white focus:outline-none">Vision Pitch</h1>
          {target.listingName && <p className="mt-1 break-words text-sm font-semibold text-white/80">{target.listingName}</p>}
          {target.listingAddress && <p className="mt-1 break-words text-xs text-white/60">{target.listingAddress}</p>}
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <span className="text-xs font-semibold text-white/65">{details.options.length} options &middot; {finished} mockups</span>
          <div role="group" aria-label="Pitch view" className="flex min-w-0 flex-1 rounded-lg border border-white/10 bg-[#111719] p-1 sm:flex-none">
            <button type="button" aria-pressed={!showPreview} onClick={() => setShowPreview(false)}
              className={`${control} ${!showPreview ? "bg-white/10 text-white" : "text-white/65 hover:text-white"}`}>
              <Pencil size={14} /> Edit
            </button>
            <button type="button" aria-pressed={showPreview} disabled={busy || !business.trim()} onClick={() => setShowPreview(true)}
              className={`${control} ${showPreview ? "bg-white/10 text-white" : "text-[#78c8ff] disabled:opacity-50"}`}>
              <Eye size={15} /> Preview deck
            </button>
          </div>
        </div>
      </header>
      <div hidden={showPreview}>
        <label className="mb-5 grid max-w-lg gap-2 text-sm font-semibold text-white/80">Business name for your pitch
          <input value={business} required maxLength={120} onChange={event => {
            onEdit();
            setBusiness(event.target.value);
          }} className="min-h-11 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm text-white focus:border-[#78c8ff] focus:outline-none" />
        </label>
        <VisionPitchFields details={details} setDetails={updateDetails} upload={addImage} onBusyChange={setBusy} />
      </div>
      {showPreview && <VisionPitchDeck brand="Jake Epoxy" clientName={business}
        service="Commercial flooring concepts" details={details} localPreview />}
    </section>
  );
}
