import { useState } from "react";
import { Camera, Check, ImagePlus, Layers3, Plus, Sparkles, X } from "lucide-react";
import { emptyPitchOption, MAX_PITCH_OPTIONS, PITCH_FINISHES, PITCH_TOPCOATS, type PitchOption, type VisionPitchDetails } from "../../lib/visionPitch";
import type { ProspectorBusiness } from "../../lib/placesSearch";
import PitchMockupDialog from "./PitchMockupDialog";
import ProspectorPhotos from "./ProspectorPhotos";

const inputStyle = "w-full min-w-0 rounded-md border border-white/15 bg-[#0c1110] px-3 py-2.5 text-sm font-medium text-white placeholder:text-[#83938e] focus:border-[#a6dbc6] focus:outline-none focus:ring-1 focus:ring-[#a6dbc6]";
const fieldStyle = "grid min-w-0 content-start gap-2 text-xs font-semibold text-[#ccd7d3]";
const sectionStyle = "min-w-0 border-b border-white/10 py-6 sm:px-6";

function PhotoActions({ label, value, busy, onUpload, onRemove }: {
  label: string;
  value: string;
  busy: boolean;
  onUpload: (file: File) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <label className="inline-flex min-h-10 min-w-0 cursor-pointer items-center gap-2 rounded-md border border-white/15 px-3 py-2 text-xs font-semibold text-white/85 transition-colors hover:bg-white/5 focus-within:ring-2 focus-within:ring-[#78c8ff]">
        <ImagePlus size={16} className="shrink-0" />
        <span>{value ? "Replace photo" : label}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy}
          aria-label={value ? `Replace ${label.toLowerCase()}` : label}
          onChange={event => {
            const file = event.currentTarget.files?.[0];
            if (file) onUpload(file);
            event.currentTarget.value = "";
          }} />
      </label>
      {value && <button type="button" disabled={busy} onClick={onRemove}
        title={`Remove ${label.toLowerCase()}`} aria-label={`Remove ${label.toLowerCase()}`}
        className="rounded-md p-2.5 text-white/70 hover:bg-white/10"><X size={16} /></button>}
    </div>
  );
}

interface VisionPitchFieldsProps {
  business: string;
  setBusiness: (name: string) => void;
  details: VisionPitchDetails;
  setDetails: React.Dispatch<React.SetStateAction<VisionPitchDetails>>;
  upload: (file: File) => Promise<string | null>;
  onBusyChange: (busy: boolean) => void;
  listing?: ProspectorBusiness;
  photoIndex?: number;
  onOpenVisualizer?: (photoName: string, optionIndex?: number) => void;
  pendingMockup: boolean;
  onUsePendingMockup: (optionIndex: number) => void;
  simulatorBusy: boolean;
  onRemoveOption: (optionIndex: number) => void;
  listingAction?: React.ReactNode;
  sampleMode?: boolean;
}

export default function VisionPitchFields({
  business, setBusiness, details, setDetails, upload, onBusyChange,
  listing, photoIndex, onOpenVisualizer, pendingMockup, onUsePendingMockup, simulatorBusy, onRemoveOption, listingAction, sampleMode = false,
}: VisionPitchFieldsProps) {
  const [uploading, setUploading] = useState(false);
  const [mockup, setMockup] = useState<{ index: number; opener: HTMLButtonElement } | null>(null);
  const [source, setSource] = useState<{ file: File; url: string } | null>(null);
  const [photoPermission, setPhotoPermission] = useState(false);
  const [listingPhotoIndex, setListingPhotoIndex] = useState(photoIndex ?? 0);
  const [error, setError] = useState("");
  const busy = uploading || mockup !== null;
  const activeOption = mockup ? details.options[mockup.index] : undefined;
  const sourceFile = source?.url === details.existingImageUrl ? source?.file : undefined;
  const hasListingPhotos = Boolean(listing?.photos?.length);
  const listingPhoto = listing?.photos?.[listingPhotoIndex] ?? listing?.photos?.[0];
  const patch = (values: Partial<VisionPitchDetails>) => setDetails(old => ({ ...old, ...values }));
  const optionPatch = (index: number, values: Partial<PitchOption>) =>
    setDetails(old => ({ ...old, options: old.options.map((option, i) => i === index ? { ...option, ...values } : option) }));

  async function saveImage(file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || !file.size || file.size > 10 * 1024 * 1024) {
      throw new Error("Choose a JPG, PNG or WebP image under 10 MB.");
    }
    const url = await upload(file);
    if (!url) throw new Error("Could not save the photo. Try again.");
    return url;
  }

  async function saveOriginal(file: File) {
    const url = await saveImage(file);
    setPhotoPermission(false);
    setSource({ file, url });
    patch({ existingImageUrl: url });
  }

  async function uploadPhoto(action: () => Promise<void>) {
    if (busy) return;
    setError("");
    setUploading(true);
    onBusyChange(true);
    try {
      await action();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the photo.");
    } finally {
      setUploading(false);
      onBusyChange(false);
    }
  }

  return (
    <div className="mb-6">
      <section aria-labelledby="pitch-space" className={sectionStyle}>
        <h2 id="pitch-space" className="mb-4 flex items-center gap-3 text-lg font-bold text-white">
          <span className="font-mono text-xs text-[#a6dbc6]" aria-hidden="true">01</span> Existing space
        </h2>
        <div className="grid min-w-0 gap-5 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] sm:items-start sm:gap-6">
          <div className="grid min-w-0 gap-4">
            <label className={fieldStyle}>Business name for your pitch
              <input value={business} onChange={event => setBusiness(event.target.value)} required
                maxLength={120} className={inputStyle} />
            </label>
            <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <label className={fieldStyle}>Facility or project area
                <input value={details.area} onChange={e => patch({ area: e.target.value })}
                  maxLength={120} placeholder="Lobby and entrance" className={inputStyle} />
              </label>
              <label className={fieldStyle}>Total square footage
                <input value={details.squareFeet} onChange={e => patch({ squareFeet: e.target.value.replace(/\D/g, '') })}
                  inputMode="numeric" maxLength={9} placeholder="Optional" className={inputStyle} />
              </label>
            </div>
            <label className={fieldStyle}>Current condition and facility use
              <textarea value={details.condition} onChange={e => patch({ condition: e.target.value })}
                maxLength={1500} rows={2} placeholder="Worn coating in a high-traffic hallway"
                className={inputStyle} />
            </label>
          </div>
          <div className="min-w-0 space-y-3">
            {listingAction}
            {listing && hasListingPhotos && <ProspectorPhotos business={listing} loadFirst initialIndex={photoIndex}
              onOpenVisualizer={busy || sampleMode || simulatorBusy ? undefined : onOpenVisualizer} onPhotoChange={setListingPhotoIndex} />}
            {(!hasListingPhotos || details.existingImageUrl) && <figure className="relative grid aspect-video place-items-center overflow-hidden rounded-lg border border-white/15 bg-[#161e1c]">
              {details.existingImageUrl ? <img src={details.existingImageUrl} alt="Existing floor photo" className="absolute inset-0 size-full object-contain" />
                : <Camera size={36} strokeWidth={1.25} aria-hidden="true" className="text-[#92b1a5]" />}
              <figcaption className="absolute bottom-2 left-2 right-2 w-fit max-w-[calc(100%-1rem)] break-words rounded bg-[#0b100f]/90 px-2 py-1 text-xs font-semibold text-white/90">Original floor</figcaption>
            </figure>}
            {!hasListingPhotos && <PhotoActions label="Upload existing floor photo" value={details.existingImageUrl} busy={busy}
              onUpload={file => void uploadPhoto(() => saveOriginal(file))}
              onRemove={() => {
                setPhotoPermission(false);
                setSource(null);
                patch({ existingImageUrl: "" });
              }} />}
          </div>
        </div>
        {sampleMode && <p className="text-xs text-white/65">AI rendering is off in the local demo.</p>}
      </section>

      <section aria-labelledby="pitch-options" className={sectionStyle}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="pitch-options" className="flex items-center gap-3 text-lg font-bold text-white">
            <span className="font-mono text-xs text-[#a6dbc6]" aria-hidden="true">02</span> Scope options
          </h2>
          <button type="button" disabled={details.options.length >= MAX_PITCH_OPTIONS || busy}
            onClick={() => setDetails(old => ({ ...old, options: [...old.options, emptyPitchOption()] }))}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-white/20 px-3 text-xs font-semibold text-white/90 transition-colors hover:bg-white/5 disabled:opacity-40">
            <Plus size={16} /> Add option
          </button>
        </div>
        {pendingMockup && <p role="status" className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#a6dbc6]">
          <Check size={16} className="shrink-0" /> Mockup ready. Choose an option to replace or remove an option to make room.
        </p>}
        {details.options.length === 0 && <p className="border-y border-dashed border-white/15 py-5 text-sm text-white/65">No scope options yet.</p>}
        <div className="grid min-w-0 auto-rows-fr grid-cols-[repeat(auto-fit,minmax(min(100%,21rem),1fr))] items-stretch gap-4">
        {details.options.map((option, index) => (
          <article key={index} aria-label={`Scope option ${index + 1}`} className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-white/15 bg-[#151c1a]">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 sm:px-4">
              <h3 className="text-xs font-semibold uppercase text-white/85">Option <span className="font-mono text-[#a6dbc6]">{String(index + 1).padStart(2, "0")}</span></h3>
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                {!sampleMode && <button type="button" disabled={busy || simulatorBusy} aria-haspopup={listingPhoto ? undefined : "dialog"}
                  aria-label={`${option.imageUrl ? "Replace" : "Create"} mockup for option ${index + 1}`}
                  onClick={event => {
                    setError("");
                    if (listingPhoto && onOpenVisualizer) {
                      onOpenVisualizer(listingPhoto.name, index);
                    } else {
                      setMockup({ index, opener: event.currentTarget });
                    }
                  }}
                  className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#abdcfa] px-3 text-xs font-bold text-[#10202b] transition-colors hover:bg-[#caeaff] disabled:opacity-50">
                  <Sparkles size={15} className="shrink-0" /> {option.imageUrl ? "Replace mockup" : "Create mockup"}
                </button>}
                <button type="button" disabled={busy || simulatorBusy}
                  onClick={() => {
                    onRemoveOption(index);
                    setDetails(old => ({ ...old, options: old.options.filter((_, i) => index !== i) }));
                  }}
                  className="rounded-md p-2 text-[#a8b8b8] transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50" title={`Remove option ${index + 1}`} aria-label={`Remove option ${index + 1}`}>
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="relative grid aspect-video min-w-0 place-items-center overflow-hidden border-y border-white/10 bg-[#0d1211]">
              {option.imageUrl ? <>
                <img src={option.imageUrl} alt={`Option ${index + 1} floor mockup`} className="absolute inset-0 size-full object-contain" />
                <span className="absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded bg-[#0b100f]/95 px-2 py-1 text-xs font-semibold text-[#c8f1de]"><Check size={13} /> Attached</span>
              </>
                : <div className="grid justify-items-center gap-2 p-3 text-center text-xs font-medium text-[#a8b8b8]">
                  <Layers3 size={33} strokeWidth={1.25} className="text-[#91b1a5]" aria-hidden="true" />
                  No mockup attached
                </div>}
            </div>
            {(!hasListingPhotos || option.imageUrl || pendingMockup) && <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3.5 py-2 sm:px-4">
              {pendingMockup && <button type="button" disabled={busy}
                aria-label={`Use Prospector mockup for option ${index + 1}`}
                onClick={() => onUsePendingMockup(index)}
                className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#a6dbc6]/40 px-3 py-2 text-left text-xs font-semibold text-[#c8f1de] hover:bg-white/5 disabled:opacity-50">
                <Check size={15} className="shrink-0" /> Use Prospector mockup
              </button>}
              {hasListingPhotos ? option.imageUrl && <button type="button" disabled={busy}
                onClick={() => optionPatch(index, { imageUrl: "" })}
                aria-label={`Remove mockup from option ${index + 1}`} title="Remove mockup"
                className="rounded-md p-2.5 text-white/70 hover:bg-white/10"><X size={16} /></button> :
                <PhotoActions label={`Upload option ${index + 1} concept`} value={option.imageUrl} busy={busy}
                onUpload={file => void uploadPhoto(async () => optionPatch(index, { imageUrl: await saveImage(file) }))}
                onRemove={() => optionPatch(index, { imageUrl: "" })} />}
            </div>}
            <div className="grid min-w-0 grow content-start gap-4 p-3.5 sm:p-4">
              <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              <label className={fieldStyle}>Option name
                <input value={option.title} onChange={e => optionPatch(index, { title: e.target.value })}
                  maxLength={90} placeholder={index === 0 ? "Priority areas" : "Expanded scope"} className={inputStyle} />
              </label>
              <label className={fieldStyle}>Budget (optional)
                <input value={option.budget} onChange={e => optionPatch(index, { budget: e.target.value })}
                  maxLength={60} placeholder="e.g. $4,500" className={`${inputStyle} tabular-nums`} />
              </label>
              </div>
              <div className="grid min-w-0 gap-3 md:grid-cols-2">
                <label className={fieldStyle}>Flooring system
                  <select value={option.finish || ""} onChange={e => optionPatch(index, { finish: e.target.value })} className={inputStyle}>
                    <option value="">Not specified</option>
                    {Object.entries(PITCH_FINISHES).map(([value, finish]) => <option key={value} value={value}>{finish.name}</option>)}
                  </select>
                </label>
                <label className={fieldStyle}>Proposed topcoat
                  <select value={option.topcoat || ""} onChange={e => optionPatch(index, { topcoat: e.target.value })} className={inputStyle}>
                    <option value="">To be confirmed</option>
                    {Object.entries(PITCH_TOPCOATS).map(([value, topcoat]) => <option key={value} value={value}>{topcoat.name}</option>)}
                  </select>
                </label>
              </div>
              <label className={fieldStyle}>Design name or color
                <input value={option.design || ""} onChange={e => optionPatch(index, { design: e.target.value })}
                  maxLength={100} placeholder="Warm copper and bronze" className={inputStyle} />
              </label>
              <label className={fieldStyle}>Best fit for this space
                <textarea value={option.bestFor || ""} onChange={e => optionPatch(index, { bestFor: e.target.value })}
                  maxLength={320} rows={3} placeholder="Copper picks up the wood tones at your counter and carries that warmth into the dining area." className={inputStyle} />
              </label>
              <label className={fieldStyle}>Included areas, system and finish
                <textarea value={option.scope} onChange={e => optionPatch(index, { scope: e.target.value })}
                  maxLength={1300} rows={3} className={inputStyle} />
              </label>
              <label className="flex min-h-9 items-center gap-2 text-sm font-semibold text-[#a6dbc6]">
                <input type="checkbox" className="size-4 accent-[#a6dbc6]" checked={Boolean(option.featured)}
                  onChange={event => {
                    const checked = event.target.checked;
                    setDetails(old => ({ ...old, options: old.options.map((item, i) => ({
                      ...item, featured: checked && index === i,
                    })) }));
                  }} />
                Recommend this concept
              </label>
            </div>
          </article>
        ))}
        </div>
      </section>

      <section aria-labelledby="pitch-next" className={sectionStyle}>
        <h2 id="pitch-next" className="mb-4 flex items-center gap-3 text-lg font-bold text-white">
          <span className="font-mono text-xs text-[#a6dbc6]" aria-hidden="true">03</span> Next steps
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
        <label className={fieldStyle}>Site checks and downtime
          <textarea value={details.siteNotes} onChange={e => patch({ siteNotes: e.target.value })}
            maxLength={1500} rows={3} placeholder="Confirm slab condition and moisture; agree on a work window around production."
            className={inputStyle} />
        </label>
        <label className={fieldStyle}>Next step for the client
          <textarea value={details.nextStep} onChange={e => patch({ nextStep: e.target.value })}
            maxLength={800} rows={3} placeholder="Select a scope option and schedule a walkthrough." className={inputStyle} />
        </label>
        </div>
      </section>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {mockup && activeOption && <PitchMockupDialog optionNumber={mockup.index + 1} optionTitle={activeOption.title}
        beforeUrl={details.existingImageUrl} attachedUrl={activeOption.imageUrl}
        sourceFile={sourceFile} photoPermission={Boolean(sourceFile && photoPermission)}
        onPermissionChange={setPhotoPermission} onSourceUpload={saveOriginal}
        onAttach={async (file, finish, design) => optionPatch(mockup.index, { imageUrl: await saveImage(file), finish, design })}
        onBusyChange={onBusyChange} onClose={() => setMockup(null)} opener={mockup.opener} />}
    </div>
  );
}
