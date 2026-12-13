import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Eye } from "lucide-react";
import PitchProspectFinder from "../../components/admin/PitchProspectFinder";
import VisionPitchFields from "../../components/admin/VisionPitchFields";
import VisionPitchDeck from "../../components/VisionPitchDeck";
import { emptyVisionPitch } from "../../lib/visionPitch";
import { usePitchPilotOwner } from "../../lib/pitchPilotOwner";

function PitchEditor() {
  const [params] = useSearchParams();
  const [launch] = useState(() => {
    const query = params.get("prospectQuery")?.slice(0, 160);
    return query ? {
      query,
      location: (params.get("prospectCity") || "").slice(0, 100),
      placeId: (params.get("prospectPlace") || "").slice(0, 255),
    } : undefined;
  });
  const [business, setBusiness] = useState("");
  const [details, setDetails] = useState(emptyVisionPitch);
  const [busy, setBusy] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [version, setVersion] = useState(0);
  const images = useRef(new Set<string>());
  const pending = useRef(false);
  const clearImages = () => {
    for (const url of images.current) URL.revokeObjectURL(url);
    images.current.clear();
  };
  useEffect(() => {
    pending.current = true;
    return () => { pending.current = false; clearImages(); };
  }, []);

  function chooseBusiness(name: string) {
    clearImages();
    setVersion(n => n + 1);
    setBusiness(name);
    setDetails(emptyVisionPitch());
    setShowPreview(false);
  }

  async function addImage(file: File) {
    if (!pending.current) return null;
    const url = URL.createObjectURL(file);
    images.current.add(url);
    return url;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/admin/autopilot" className="inline-flex items-center gap-1.5 text-sm text-[#78c8ff]"><ArrowLeft size={15} /> AI Prospector</Link>
          <h1 className="mt-2 text-2xl font-bold text-white">Vision Pitch</h1>
        </div>
        <span className="text-xs font-semibold text-white/65">Private preview</span>
      </header>
      {!showPreview && <PitchProspectFinder launch={launch} onChoose={chooseBusiness} disabled={busy} replacingDraft={Boolean(business)} />}
      {business && <section className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <h2 className="min-w-0 break-words font-bold text-white">{business}</h2>
          <button type="button" disabled={busy} onClick={() => setShowPreview(current => !current)}
            className="inline-flex min-h-10 items-center gap-2 rounded-md bg-[#78c8ff] px-3 text-sm font-semibold text-black disabled:opacity-50">
            <Eye size={16} /> {showPreview ? "Back to editor" : "Preview deck"}
          </button>
        </div>
        <div hidden={showPreview}>
          <VisionPitchFields key={version} details={details} setDetails={setDetails} upload={addImage} onBusyChange={setBusy} />
        </div>
        {showPreview && <VisionPitchDeck brand="Jake Epoxy" clientName={business}
          service="Commercial flooring concepts" details={details} localPreview />}
      </section>}
    </div>
  );
}

export default function VisionPitchPilot() {
  const isOwner = usePitchPilotOwner();
  if (!isOwner) return <p role="status" className="p-6 text-white/70">
    {isOwner === null ? "Checking access..." : "Vision Pitch is only available to the owner during this pilot."}
  </p>;
  return <PitchEditor />;
}
