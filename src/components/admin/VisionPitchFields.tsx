import { useState } from "react";
import { ImagePlus, Plus, Sparkles, X } from "lucide-react";
import { COATING_STYLES, generateFloorVisualization, prepareFloorPhoto } from "../../lib/floorVisualizer";
import { emptyPitchOption, type PitchOption, type VisionPitchDetails } from "../../lib/visionPitch";

const inputStyle = "w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2.5 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#78c8ff]";
const fieldStyle = "grid min-w-0 gap-2 text-sm font-semibold text-white/80";

function PhotoField({ label, value, busy, onUpload, onRemove }: {
  label: string;
  value: string;
  busy: boolean;
  onUpload: (file: File) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {value && <img src={value} alt={label} className="h-14 w-20 rounded bg-white/5 object-cover" />}
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-white/15 px-3 py-2 text-xs text-white/80 focus-within:ring-2 focus-within:ring-[#78c8ff]">
        <ImagePlus size={16} /> {busy ? "Uploading..." : value ? `Replace ${label.toLowerCase()}` : label}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy}
          onChange={event => {
            const file = event.currentTarget.files?.[0];
            if (file) onUpload(file);
            event.currentTarget.value = "";
          }} />
      </label>
      {value && <button type="button" disabled={busy} onClick={onRemove}
        title={`Remove ${label.toLowerCase()}`} aria-label={`Remove ${label.toLowerCase()}`}
        className="rounded-md p-2 text-white/70 hover:bg-white/10"><X size={16} /></button>}
    </div>
  );
}

function MockupControls({ number, busy, onRender }: {
  number: number;
  busy: boolean;
  onRender: (style: typeof COATING_STYLES[number], color: string) => void;
}) {
  const [style, setStyle] = useState(COATING_STYLES[0]);
  const [color, setColor] = useState(style.colors[0]);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className={fieldStyle}>Option {number} finish
        <select className={inputStyle} value={style.id} disabled={busy} onChange={event => {
          const selected = COATING_STYLES.find(item => item.id === event.target.value);
          if (selected) {
            setStyle(selected);
            setColor(selected.colors[0]);
          }
        }}>
          {COATING_STYLES.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className={fieldStyle}>Option {number} color
        <select className={inputStyle} value={color} disabled={busy} onChange={event => setColor(event.target.value)}>
          {style.colors.map(item => <option key={item}>{item}</option>)}
        </select>
      </label>
      <button type="button" onClick={() => onRender(style, color)} disabled={busy}
        className="inline-flex min-h-10 w-fit items-center gap-2 rounded-md border border-[#78c8ff]/40 px-3 text-xs font-semibold text-[#78c8ff] disabled:opacity-50">
        <Sparkles size={15} /> Generate option {number} mockup
      </button>
    </div>
  );
}

interface VisionPitchFieldsProps {
  details: VisionPitchDetails;
  setDetails: React.Dispatch<React.SetStateAction<VisionPitchDetails>>;
  upload: (file: File) => Promise<string | null>;
  onBusyChange: (busy: boolean) => void;
  sampleMode?: boolean;
}

export default function VisionPitchFields({ details, setDetails, upload, onBusyChange, sampleMode = false }: VisionPitchFieldsProps) {
  const [uploading, setUploading] = useState<string | null>(null);
  const [rendering, setRendering] = useState<number | null>(null);
  const [source, setSource] = useState<{ file: File; url: string } | null>(null);
  const [photoPermission, setPhotoPermission] = useState(false);
  const [error, setError] = useState("");
  const busy = uploading !== null || rendering !== null;
  const hasSource = !!source && source.url === details.existingImageUrl;
  const patch = (values: Partial<VisionPitchDetails>) => setDetails(old => ({ ...old, ...values }));
  const optionPatch = (index: number, values: Partial<PitchOption>) =>
    setDetails(old => ({ ...old, options: old.options.map((option, i) => i === index ? { ...option, ...values } : option) }));

  async function uploadPhoto(file: File, key: string, setUrl: (url: string) => void) {
    if (busy) return;
    setError("");
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      setError('Choose a JPG, PNG or WebP image under 10 MB.');
      return;
    }
    setUploading(key);
    onBusyChange(true);
    try {
      const url = await upload(file);
      if (!url) throw new Error('Could not upload the photo. Try again.');
      setUrl(url);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Could not upload the photo.');
    } finally {
      setUploading(null);
      onBusyChange(false);
    }
  }

  async function renderOption(index: number, style: typeof COATING_STYLES[number], color: string) {
    if (!source || !hasSource || !photoPermission || busy || sampleMode) return;
    setError("");
    setRendering(index);
    onBusyChange(true);
    try {
      const photo = await prepareFloorPhoto(source.file);
      const image = await generateFloorVisualization(photo.split(",")[1], style.id, color);
      const [header, data] = image.split(",", 2);
      const type = header.slice(5, -7);
      const bytes = Uint8Array.from(atob(data), character => character.charCodeAt(0));
      if (!bytes.length || bytes.length > 10 * 1024 * 1024) throw new Error("The render could not be saved. Try again.");
      const url = await upload(new File([bytes], `option-${index + 1}.${type.split("/")[1]}`, { type }));
      if (!url) throw new Error("The mockup was generated but could not be saved. Try again.");
      setDetails(old => ({ ...old, options: old.options.map((option, i) => i === index ?
        { ...option, imageUrl: url, title: option.title.trim() ? option.title : style.name } : option) }));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not generate the mockup.");
    } finally {
      setRendering(null);
      onBusyChange(false);
    }
  }

  return (
    <div className="mb-6 grid gap-6 border-t border-white/10 pt-5">
      <fieldset className="grid gap-4">
        <legend className="mb-3 text-base font-bold text-white">Existing space</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={fieldStyle}>Facility or project area
            <input value={details.area} onChange={e => patch({ area: e.target.value })}
              maxLength={120} placeholder="Entrance, offices and production rooms" className={inputStyle} />
          </label>
          <label className={fieldStyle}>Total square footage
            <input value={details.squareFeet} onChange={e => patch({ squareFeet: e.target.value.replace(/\D/g, '') })}
              inputMode="numeric" maxLength={9} placeholder="Optional" className={inputStyle} />
          </label>
        </div>
        <label className={fieldStyle}>Current condition and facility use
          <textarea value={details.condition} onChange={e => patch({ condition: e.target.value })}
            maxLength={1500} rows={3} placeholder="Worn coating in the hallway; daily cart traffic in the work rooms."
            className={inputStyle} />
        </label>
        <PhotoField label="Upload existing floor photo" value={details.existingImageUrl} busy={busy}
          onUpload={file => void uploadPhoto(file, 'existing', url => {
            setPhotoPermission(false);
            setSource({ file, url });
            patch({ existingImageUrl: url });
          })}
          onRemove={() => {
            setPhotoPermission(false);
            setSource(null);
            patch({ existingImageUrl: "" });
          }} />
        {hasSource && !sampleMode && <label className="flex items-start gap-2 text-sm text-white/80">
          <input type="checkbox" checked={photoPermission} disabled={busy} onChange={event => setPhotoPermission(event.target.checked)} className="mt-1 accent-[#78c8ff]" />
          I have permission to use this photo for AI mockups and in the pitch.
        </label>}
        {sampleMode && <p className="text-xs text-white/65">AI rendering is off in the local demo.</p>}
      </fieldset>

      <section className="border-t border-white/10 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold text-white">Scope options</h3>
          <button type="button" disabled={details.options.length >= 4 || busy}
            onClick={() => setDetails(old => ({ ...old, options: [...old.options, emptyPitchOption()] }))}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#78c8ff]/30 px-3 py-2 text-xs font-semibold text-[#78c8ff] disabled:opacity-40">
            <Plus size={16} /> Add option
          </button>
        </div>
        {details.options.map((option, index) => (
          <div key={index} className="mt-4 grid gap-3 border-t border-white/10 pt-4">
            <div className="flex items-center justify-between text-xs font-semibold uppercase text-white/55">
              Option {index + 1}
              <button type="button" disabled={busy}
                onClick={() => setDetails(old => ({ ...old, options: old.options.filter((_, i) => index !== i) }))}
                className="rounded-md p-1.5 hover:bg-white/10" title={`Remove option ${index + 1}`} aria-label={`Remove option ${index + 1}`}>
                <X size={16} />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={fieldStyle}>Option name
                <input value={option.title} onChange={e => optionPatch(index, { title: e.target.value })}
                  maxLength={90} placeholder={index === 0 ? "Priority areas" : "Expanded scope"} className={inputStyle} />
              </label>
              <label className={fieldStyle}>Budget (optional)
                <input value={option.budget} onChange={e => optionPatch(index, { budget: e.target.value })}
                  maxLength={60} placeholder="$___ or price to be confirmed" className={inputStyle} />
              </label>
            </div>
            <label className={fieldStyle}>Included areas, system and finish
              <textarea value={option.scope} onChange={e => optionPatch(index, { scope: e.target.value })}
                maxLength={1300} rows={3} className={inputStyle} />
            </label>
            {hasSource && photoPermission && !sampleMode && <MockupControls number={index + 1} busy={busy} onRender={(style, color) => void renderOption(index, style, color)} />}
            {rendering === index && <p role="status" className="text-sm text-[#78c8ff]">Generating option {index + 1} mockup...</p>}
            <PhotoField label={`Upload option ${index + 1} concept`} value={option.imageUrl} busy={busy}
              onUpload={file => void uploadPhoto(file, String(index), url => optionPatch(index, { imageUrl: url }))}
              onRemove={() => optionPatch(index, { imageUrl: "" })} />
          </div>
        ))}
      </section>

      <section className="grid gap-4 border-t border-white/10 pt-5">
        <label className={fieldStyle}>Site checks and downtime
          <textarea value={details.siteNotes} onChange={e => patch({ siteNotes: e.target.value })}
            maxLength={1500} rows={3} placeholder="Confirm slab condition and moisture; agree on a work window around production."
            className={inputStyle} />
        </label>
        <label className={fieldStyle}>Next step for the client
          <textarea value={details.nextStep} onChange={e => patch({ nextStep: e.target.value })}
            maxLength={800} rows={2} placeholder="Select a scope option and schedule a walkthrough." className={inputStyle} />
        </label>
      </section>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    </div>
  );
}
