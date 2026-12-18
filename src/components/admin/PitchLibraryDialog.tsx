import { useEffect, useState } from "react";
import { ArrowUpRight, Pencil } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { pitchRequest, type PitchSummary, type SavedPitch } from "../../lib/pitchLibrary";

export default function PitchLibraryDialog({ onClose, onOpen }: {
  onClose: () => void;
  onOpen: (pitch: SavedPitch) => void;
}) {
  const [items, setItems] = useState<PitchSummary[]>([]);
  const [offset, setOffset] = useState<number | null>(0);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState("");
  const [error, setError] = useState("");

  async function load(page: number, signal?: AbortSignal) {
    setLoading(true);
    setError("");
    try {
      const data = await pitchRequest<{ items: PitchSummary[]; nextOffset: number | null }>({ action: "list", offset: page }, signal);
      if (signal?.aborted) return;
      setItems(old => {
        if (page === 0) return data.items;
        const ids = new Set(old.map(item => item.id));
        return [...old, ...data.items.filter(item => !ids.has(item.id))];
      });
      setOffset(data.nextOffset);
    } catch (failure) {
      if (!signal?.aborted) setError(failure instanceof Error ? failure.message : "The library could not be loaded.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const request = new AbortController();
    void load(0, request.signal);
    return () => request.abort();
  }, []);

  async function open(id: string) {
    setOpening(id);
    setError("");
    try {
      const { item } = await pitchRequest<{ item: SavedPitch }>({ action: "get", id });
      onOpen(item);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "This pitch could not be opened.");
    } finally {
      setOpening("");
    }
  }

  return <Dialog open onOpenChange={value => { if (!value && !opening) onClose(); }}>
    <DialogContent onEscapeKeyDown={event => { if (opening) event.preventDefault(); }}
      className="max-h-[85vh] w-[calc(100%-1.25rem)] max-w-2xl overflow-y-auto rounded-lg border-white/15 bg-[#111716] p-4 text-white sm:p-6">
      <DialogTitle className="pr-8 text-xl">Pitch Library</DialogTitle>
      <DialogDescription className="sr-only">Saved Vision Pitch drafts and previously sent links.</DialogDescription>
      <ul className="divide-y divide-white/10 border-y border-white/10">
        {items.map(item => <li key={item.id} className="flex min-w-0 flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="break-words font-semibold">{item.client_name}</p>
            <p className="break-words text-xs text-white/65">{item.last_sent_at
              ? `Last sent ${new Date(item.last_sent_at).toLocaleDateString()} to ${item.last_sent_to}`
              : `Draft · Updated ${new Date(item.updated_at).toLocaleDateString()}`}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {item.last_share_id && <a href={`/pitch/${item.last_share_id}`} target="_blank" rel="noreferrer"
              className="inline-flex min-h-10 items-center gap-1 px-2 text-xs font-semibold text-[#abdcfa]">Sent pitch <ArrowUpRight size={14} /></a>}
            <button type="button" disabled={Boolean(opening)} onClick={() => void open(item.id)}
              aria-label={`Edit ${item.client_name}`}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-white/20 px-3 text-xs font-semibold disabled:opacity-45">
              <Pencil size={14} /> {opening === item.id ? "Opening..." : "Edit"}
            </button>
          </div>
        </li>)}
      </ul>
      {loading && <p role="status" className="text-sm text-white/65">Loading pitches...</p>}
      {!loading && !error && !items.length && <p className="text-sm text-white/65">No saved pitches yet.</p>}
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {!loading && offset !== null && (items.length > 0 || error) && <button type="button" disabled={Boolean(opening)}
        onClick={() => void load(offset)} className="justify-self-start rounded-md border border-white/20 px-3 py-2 text-sm">
        {error ? "Retry" : "Load more"}
      </button>}
    </DialogContent>
  </Dialog>;
}
