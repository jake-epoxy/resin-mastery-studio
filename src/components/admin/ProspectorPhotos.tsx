import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Image, Loader2, Sparkles } from "lucide-react";
import { fetchProspectorPhoto, safeBusinessUrl, type ProspectorBusiness } from "../../lib/placesSearch";

export default function ProspectorPhotos({ business, loadFirst = false, initialIndex = 0, onOpenVisualizer, onPhotoChange }: {
  business: ProspectorBusiness;
  loadFirst?: boolean;
  initialIndex?: number;
  onOpenVisualizer?: (photoName: string) => void;
  onPhotoChange?: (index: number) => void;
}) {
  const [index, setIndex] = useState(initialIndex);
  const [opened, setOpened] = useState(loadFirst);
  const count = business.photos?.length || 0;
  const photo = business.photos?.[index % count];
  const [loaded, setLoaded] = useState<{ name: string; url: string }>();
  const name = photo?.name;

  useEffect(() => {
    if (!name || !opened) return;
    const controller = new AbortController();
    let localUrl: string | undefined;
    fetchProspectorPhoto(name, controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      localUrl = URL.createObjectURL(blob);
      setLoaded({ name, url: localUrl });
    }).catch(() => {
      if (!controller.signal.aborted) setLoaded({ name, url: "" });
    });
    return () => {
      controller.abort();
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [name, opened]);

  const source = safeBusinessUrl(photo?.googleMapsUri || business.googleMapsUri);
  const shown = loaded?.name === name ? loaded : undefined;
  const move = (delta: number) => {
    const next = (index + count + delta) % count;
    setLoaded(undefined);
    setIndex(next);
    onPhotoChange?.(next);
  };
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-white/10 bg-black/25">
      <div className="relative flex aspect-video items-center justify-center bg-black/40">
        {photo && !opened ? <button type="button" onClick={() => setOpened(true)}
          className="flex items-center gap-2 rounded-md border border-white/20 px-3 py-2 text-sm text-white">
          <Image size={16} /> View listing photos
        </button> : shown?.url ? <img src={shown.url} alt={`Listing photo ${index + 1}`} className="h-full w-full object-contain" /> :
          <div role="status" className="flex items-center gap-2 p-2 text-center text-xs text-white/70">
            {photo && !shown ? <Loader2 size={16} className="animate-spin" /> : <Image size={16} />}
            {photo ? shown ? "Photo unavailable" : "Loading listing photo..." : "No listing photos"}
          </div>}
        {opened && count > 1 && <>
          <button type="button" onClick={() => move(-1)} aria-label="Previous listing photo"
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-md bg-black/80 p-2 text-white"><ChevronLeft size={17} /></button>
          <button type="button" onClick={() => move(1)} aria-label="Next listing photo"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md bg-black/80 p-2 text-white"><ChevronRight size={17} /></button>
        </>}
      </div>
      {photo && opened && <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2 text-xs text-white/70">
        {source ? <a href={source} target="_blank" rel="noreferrer" className="font-semibold underline">Google Maps photo {index + 1}/{count}</a> : <span>Google Maps photo {index + 1}/{count}</span>}
        {photo.authorAttributions?.filter(author => author.displayName).map((author, i) => {
          const url = safeBusinessUrl(author.uri);
          return url ? <a key={i} href={url} target="_blank" rel="noreferrer" className="break-words underline">{author.displayName}</a> :
            <span key={i} className="break-words">{author.displayName}</span>;
        })}
      </div>}
      {photo && opened && shown?.url && onOpenVisualizer && <div className="border-t border-white/10 p-2">
        <button type="button" onClick={() => onOpenVisualizer(photo.name)}
          className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#abdcfa] px-3 py-2 text-left text-xs font-bold text-[#10202b] hover:bg-[#caeaff]">
          <Sparkles size={15} className="shrink-0" /> Open Prospector visualizer
        </button>
      </div>}
    </div>
  );
}
