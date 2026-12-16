import { useState, type ReactNode } from "react";
import { Camera, Check, ImagePlus, Layers3, Loader2, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { COATING_STYLES, generateFloorVisualization, prepareFloorPhoto } from "../../lib/floorVisualizer";

interface Props {
  optionNumber: number;
  optionTitle: string;
  beforeUrl: string;
  attachedUrl: string;
  sourceFile?: File;
  photoPermission: boolean;
  onPermissionChange: (checked: boolean) => void;
  onSourceUpload: (file: File) => Promise<void>;
  onAttach: (file: File) => Promise<void>;
  onBusyChange: (busy: boolean) => void;
  onClose: () => void;
  opener: HTMLButtonElement | null;
}

const choice = "min-h-9 min-w-0 break-words rounded-md border px-2.5 py-2 text-left text-xs font-semibold transition-colors disabled:opacity-50";
const selected = "border-[#a6dbc6]/70 bg-[#203832] text-[#d0f1e3]";
const unselected = "border-white/15 bg-[#111716] text-white/80 hover:border-white/30";

function ImagePanel({ title, url, alt, empty, proposed = false }: {
  title: string; url: string; alt: string; empty: ReactNode; proposed?: boolean;
}) {
  return (
    <figure className="min-w-0 overflow-hidden rounded-lg border border-white/15 bg-[#0c1110]">
      <figcaption className={`flex items-center gap-2 border-b border-white/10 px-3 py-2.5 text-xs font-semibold ${proposed ? "bg-[#21312c] text-[#d0f1e3]" : "bg-[#181f1d] text-white/85"}`}>
        {proposed ? <Sparkles size={14} aria-hidden="true" /> : <Camera size={14} aria-hidden="true" />} {title}
      </figcaption>
      <div className="relative grid aspect-video place-items-center overflow-hidden">
        {url ? <img className="absolute inset-0 size-full object-contain" src={url} alt={alt} />
          : <div className="grid justify-items-center gap-2 p-3 text-center text-xs font-medium text-[#a8b8b8] sm:text-sm">{empty}</div>}
      </div>
    </figure>
  );
}

function asFile(image: string, number: number) {
  const [header, data] = image.split(",", 2);
  const type = header.slice(5, -7);
  const bytes = Uint8Array.from(atob(data), character => character.charCodeAt(0));
  if (!bytes.length || bytes.length > 10 * 1024 * 1024) {
    throw new Error("The mockup could not be saved. Generate another preview and try again.");
  }
  return new File([bytes], `option-${number}.${type.split("/")[1]}`, { type });
}

export default function PitchMockupDialog({
  optionNumber, optionTitle, beforeUrl, attachedUrl, sourceFile,
  photoPermission, onPermissionChange, onSourceUpload, onAttach, onBusyChange, onClose, opener,
}: Props) {
  const [style, setStyle] = useState(COATING_STYLES[0]);
  const [color, setColor] = useState(style.colors[0]);
  const [draft, setDraft] = useState("");
  const [operation, setOperation] = useState<"upload" | "render" | "attach" | null>(null);
  const [error, setError] = useState("");
  const busy = operation !== null;

  async function run(action: NonNullable<typeof operation>, task: () => Promise<void>) {
    if (busy) return;
    setOperation(action);
    setError("");
    onBusyChange(true);
    try {
      await task();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not finish that action.");
    } finally {
      setOperation(null);
      onBusyChange(false);
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose(); }}>
      <DialogContent
        className="max-h-[calc(100vh-1.25rem)] w-[calc(100%-1.25rem)] max-w-5xl grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-lg border-white/15 bg-[#131a18] p-0 text-white supports-[height:100dvh]:max-h-[calc(100dvh-1.25rem)]"
        onEscapeKeyDown={event => { if (busy) event.preventDefault(); }}
        onInteractOutside={event => { if (busy) event.preventDefault(); }}
        onCloseAutoFocus={event => { if (opener?.isConnected) { event.preventDefault(); opener.focus(); } }}>
        <div className="min-w-0 border-b border-white/10 px-4 py-4 pr-11 sm:px-5 sm:pr-12">
          <DialogTitle className="flex items-center gap-2.5 text-base tracking-normal sm:text-lg"><Sparkles size={17} aria-hidden="true" className="shrink-0 text-[#a6dbc6]" /> Create mockup</DialogTitle>
          <DialogDescription className="mt-1 break-words text-xs text-white/65">
            Option {optionNumber}{optionTitle.trim() ? `: ${optionTitle}` : ""}
          </DialogDescription>
        </div>
        <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <ImagePanel title="Before" url={beforeUrl} alt="Original floor photo" empty={<><Camera size={30} strokeWidth={1.25} aria-hidden="true" /> No floor photo selected</>} />
            <ImagePanel proposed title={draft ? "After" : attachedUrl ? "Current mockup" : "After"} url={draft || attachedUrl}
              alt={draft ? "Generated floor mockup" : "Currently attached mockup"}
              empty={operation === "render" ? <><Loader2 size={24} aria-hidden="true" className="motion-safe:animate-spin" /> Rendering...</> : <><Layers3 size={30} strokeWidth={1.25} aria-hidden="true" /> No mockup yet</>} />
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-md border border-white/20 px-3 text-xs font-semibold text-white/85 focus-within:ring-2 focus-within:ring-[#78c8ff]">
              <ImagePlus size={15} />
              {operation === "upload" ? "Uploading..." : beforeUrl ? "Replace floor photo" : "Upload floor photo"}
              <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" disabled={busy}
                onChange={event => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (!file) return;
                  void run("upload", async () => {
                    await onSourceUpload(file);
                    setDraft("");
                  });
                }} />
            </label>
            {sourceFile && <label className="flex min-w-0 items-start gap-2 text-xs text-white/80">
              <input type="checkbox" className="mt-0.5 accent-[#78c8ff]" disabled={busy} checked={photoPermission}
                onChange={event => { onPermissionChange(event.target.checked); setDraft(""); }} />
              I have permission to use this photo for AI mockups and in the pitch.
            </label>}
          </div>
          <fieldset disabled={busy} className="min-w-0">
            <legend className="mb-2 text-xs font-semibold text-white/80">Coating finish</legend>
            <div className="grid min-w-0 grid-cols-2 gap-2 md:grid-cols-3">
              {COATING_STYLES.map(item => (
                <button key={item.id} type="button" aria-pressed={style.id === item.id}
                  onClick={() => {
                    if (item.id === style.id) return;
                    setStyle(item);
                    setColor(item.colors[0]);
                    setDraft("");
                    setError("");
                  }} className={`${choice} ${style.id === item.id ? selected : unselected}`}>
                  {item.name}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset disabled={busy} className="min-w-0">
            <legend className="mb-2 text-xs font-semibold text-white/80">Color</legend>
            <div className="flex min-w-0 flex-wrap gap-2">
              {style.colors.map(item => (
                <button key={item} type="button" aria-pressed={color === item} onClick={() => {
                  if (item === color) return;
                  setColor(item);
                  setDraft("");
                  setError("");
                }} className={`${choice} ${color === item ? selected : unselected}`}>{item}</button>
              ))}
            </div>
          </fieldset>
          {error && <p role="alert" className="break-words text-sm text-red-300">{error}</p>}
        </div>
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 bg-[#0c1110] px-4 py-3 sm:px-5">
          {draft && <span role="status" className="mr-auto text-xs font-semibold text-[#a6dbc6]">Preview ready</span>}
          <button type="button" disabled={busy} onClick={onClose}
            className="inline-flex min-h-10 items-center rounded-md px-3 text-xs font-semibold text-white/70 hover:bg-white/5 disabled:opacity-50">
            Cancel
          </button>
          <button type="button" disabled={!sourceFile || !photoPermission || busy} onClick={() => {
            if (!sourceFile || !photoPermission) return;
            void run("render", async () => {
              setDraft("");
              const photo = await prepareFloorPhoto(sourceFile);
              setDraft(await generateFloorVisualization(photo.split(",")[1], style.id, color));
            });
          }} className="inline-flex min-h-10 items-center gap-2 rounded-md border border-[#78c8ff]/40 px-3 text-xs font-semibold text-[#9dd8ff] disabled:opacity-50">
            {operation === "render" ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
            {operation === "render" ? "Rendering..." : "Generate mockup"}
          </button>
          <button type="button" disabled={!draft || busy} onClick={() => void run("attach", async () => {
            await onAttach(asFile(draft, optionNumber));
            onClose();
          })} className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#abdcfa] px-3 text-xs font-bold text-[#10202b] transition-colors hover:bg-[#caeaff] disabled:opacity-50">
            <Check size={15} /> {operation === "attach" ? "Attaching..." : "Use this mockup"}
          </button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
