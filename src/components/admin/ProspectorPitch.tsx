import { useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { ArrowLeft, Eye, Library, MapPin, Pencil } from "lucide-react";
import ClientPitchDeck from "../ClientPitchDeck";
import VisionPitchFields from "./VisionPitchFields";
import PitchDelivery from "./PitchDelivery";
import type { ProspectorBusiness } from "../../lib/placesSearch";
import type { PitchSummary } from "../../lib/pitchLibrary";
import type { VisionPitchDetails } from "../../lib/visionPitch";

export interface ProspectorPitchTarget {
  id: string;
  initialName: string;
  listing?: ProspectorBusiness;
  photoIndex?: number;
  savedPlaceId?: string;
}

export default function ProspectorPitch({
  target, active, onBack, onEdit, details, setDetails, upload, onOpenVisualizer, pendingMockup, onUsePendingMockup,
  dockedSimulator, simulatorBusy, onRemoveOption, saved, onSaved, onOpenLibrary, onRestoreListing,
}: {
  target: ProspectorPitchTarget;
  active: boolean;
  onBack: () => void;
  onEdit: () => void;
  details: VisionPitchDetails;
  setDetails: Dispatch<SetStateAction<VisionPitchDetails>>;
  upload: (file: File) => Promise<string>;
  onOpenVisualizer: (photoName: string, optionIndex?: number) => void;
  pendingMockup: boolean;
  onUsePendingMockup: (optionIndex: number) => void;
  dockedSimulator?: ReactNode;
  simulatorBusy: boolean;
  onRemoveOption: (optionIndex: number) => void;
  saved: PitchSummary | null;
  onSaved: (item: PitchSummary) => void;
  onOpenLibrary: (opener: HTMLButtonElement) => void;
  onRestoreListing: () => Promise<void>;
}) {
  const [business, setBusiness] = useState(target.initialName);
  const [busy, setBusy] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [deliveryBusy, setDeliveryBusy] = useState(false);
  const [loadingPhoto, setLoadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (active) heading.current?.focus();
  }, [active]);

  function updateDetails(update: React.SetStateAction<VisionPitchDetails>) {
    onEdit();
    setDetails(update);
  }

  const finished = details.options.filter(option => option.imageUrl).length;
  const control = "inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-md px-3.5 text-sm font-semibold transition-colors sm:flex-none";
  return (
    <section aria-labelledby="prospector-pitch-title" className="mx-auto min-w-0 max-w-6xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
      <button type="button" onClick={onBack} disabled={busy || simulatorBusy || deliveryBusy}
        className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-[#a8b8b8] transition-colors hover:text-white disabled:opacity-50">
        <ArrowLeft size={16} /> Back to results
      </button>
      <button type="button" onClick={event => onOpenLibrary(event.currentTarget)} disabled={busy || simulatorBusy || deliveryBusy}
        className="inline-flex min-h-10 items-center gap-2 rounded-md border border-white/20 px-3 text-sm font-semibold text-white disabled:opacity-50">
        <Library size={16} /> Pitch Library
      </button>
      </div>
      <header className="border-y border-white/10 bg-[#111716] px-4 py-5 sm:px-6 print:hidden">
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
            <button type="button" aria-pressed={showPreview} disabled={busy || simulatorBusy || !business.trim()} onClick={() => setShowPreview(true)}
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
          <label className="flex min-h-9 items-center gap-2 text-sm font-medium text-white sm:ml-auto">
            <input type="checkbox" checked={details.pricing === "show"} disabled={deliveryBusy}
              className="size-4 accent-[#a6dbc6]" onChange={event => {
                const show = event.target.checked;
                updateDetails(old => ({ ...old, pricing: show ? "show" : "hidden" }));
              }} />
            Show planning estimates in client deck
          </label>
        </div>
      </header>
      <div hidden={showPreview}>
        <fieldset disabled={deliveryBusy} className="min-w-0">
        <div className={dockedSimulator ? "grid min-w-0 items-start gap-x-4 xl:grid-cols-[minmax(0,1fr)_minmax(21rem,0.47fr)]" : undefined}>
          {dockedSimulator && <aside aria-label="Prospector visualizer"
            className="relative mt-5 min-w-0 rounded-lg border border-white/15 bg-[#101614] p-3 sm:p-4 xl:sticky xl:top-4 xl:order-2 xl:max-h-[calc(100dvh-2rem)] xl:overflow-y-auto xl:overscroll-contain">
            {dockedSimulator}
          </aside>}
          <div className="min-w-0">
            <VisionPitchFields details={details} setDetails={updateDetails} upload={upload} onBusyChange={setBusy}
              business={business} setBusiness={value => { onEdit(); setBusiness(value); }}
              listing={target.listing} photoIndex={target.photoIndex} onOpenVisualizer={onOpenVisualizer}
              pendingMockup={pendingMockup} onUsePendingMockup={onUsePendingMockup}
              simulatorBusy={simulatorBusy} onRemoveOption={onRemoveOption}
              listingAction={target.savedPlaceId && !target.listing ? <>
                <button type="button" disabled={loadingPhoto} className="min-h-10 rounded-md border border-white/20 px-3 text-xs font-semibold text-[#abdcfa]"
                  onClick={async () => {
                    setLoadingPhoto(true);
                    setPhotoError("");
                    try { await onRestoreListing(); } catch (error) {
                      setPhotoError(error instanceof Error ? error.message : "Listing photos are unavailable.");
                    } finally { setLoadingPhoto(false); }
                  }}>{loadingPhoto ? "Loading listing photos..." : "Load listing photos"}</button>
                {photoError && <p role="alert" className="text-xs text-red-300">{photoError}</p>}
              </> : undefined} />
          </div>
        </div>
        </fieldset>
      </div>
      {showPreview && <div className="mt-5 overflow-hidden rounded-lg border border-white/15">
        <ClientPitchDeck business={business} details={details} localPreview />
      </div>}
      <PitchDelivery business={business} details={details} placeId={target.listing?.id || target.savedPlaceId}
        saved={saved} onSaved={onSaved} onEdit={onEdit}
        onBusyChange={setDeliveryBusy} disabled={busy || simulatorBusy} />
    </section>
  );
}
