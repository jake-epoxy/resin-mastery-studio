import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, ExternalLink, Globe, Loader2, MapPin, Search } from "lucide-react";
import { safeBusinessUrl, searchPlaces, type ProspectorBusiness } from "../../lib/placesSearch";
import { ProspectorBusinessInfo, ProspectorSearchFields } from "./ProspectorSearch";
import ProspectorPhotos from "./ProspectorPhotos";

export interface ProspectSearchLaunch {
  query: string;
  location: string;
  placeId: string;
}

export default function PitchProspectFinder({ launch, onChoose, disabled, replacingDraft, sampleSearch }: {
  launch?: ProspectSearchLaunch;
  onChoose: (verifiedBusinessName: string) => void | Promise<void>;
  replacingDraft: boolean;
  disabled: boolean;
  sampleSearch?: { query: string; location: string };
}) {
  const [query, setQuery] = useState(launch?.query || "");
  const [location, setLocation] = useState(launch?.location || "");
  const [results, setResults] = useState<ProspectorBusiness[]>([]);
  const [picked, setPicked] = useState<ProspectorBusiness | null>(null);
  const [verifiedName, setVerifiedName] = useState("");
  const [manual, setManual] = useState(false);
  const [searching, setSearching] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const started = useRef(false);

  async function runSearch(match?: string, input = { query, location }) {
    if (!input.query.trim() || searching || choosing || disabled) return;
    setSearching(true);
    setManual(false);
    setPicked(null);
    setVerifiedName("");
    setError("");
    setResults([]);
    try {
      const data = await searchPlaces({ query: input.query.trim(), location: input.location.trim(), placeId: match || undefined });
      setResults(data.places.filter(item => typeof item.id === "string" && Boolean(item.displayName?.text)).slice(0, 8));
      if (match) {
        const business = data.places.find(item => item.id === match);
        if (business) select(business);
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : "Business search failed.");
    } finally {
      setSearched(true);
      setSearching(false);
    }
  }

  useEffect(() => {
    if (launch?.query && !started.current && !disabled) {
      started.current = true;
      void runSearch(launch.placeId);
    }
  }, [launch, disabled]);

  function select(business: ProspectorBusiness) {
    setManual(false);
    setPicked(business);
    const typedName = query.trim();
    setVerifiedName(typedName.toLowerCase() === business.displayName?.text.trim().toLowerCase() ? typedName : "");
    setError("");
  }

  async function startPitch(event: FormEvent) {
    event.preventDefault();
    if (!verifiedName.trim() || (!picked && !manual) || choosing || disabled) return;
    setChoosing(true);
    setError("");
    try {
      await onChoose(verifiedName.trim());
      setManual(false);
      setPicked(null);
      setResults([]);
      setSearched(false);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not add the business.");
    } finally {
      setChoosing(false);
    }
  }

  const site = safeBusinessUrl(picked?.websiteUri);
  const map = safeBusinessUrl(picked?.googleMapsUri);
  const mapsQuery = [query.trim(), location.trim()].filter(Boolean).join(", ");
  const mapsLink = query.trim() && !sampleSearch
    ? `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: mapsQuery })}`
    : "";

  return (
    <section id="pitch-find" className="scroll-mt-24 space-y-4 rounded-lg border border-[#78c8ff]/20 bg-[#101719] p-4 md:p-5">
      <h2 className="flex items-center gap-2 text-base font-bold text-white"><MapPin size={19} className="text-[#78c8ff]" /> Find a business</h2>
      {sampleSearch && <p className="text-sm font-semibold text-amber-200">Local demo: sample listings only</p>}
      <form onSubmit={event => { event.preventDefault(); void runSearch(); }} className="space-y-3">
        <ProspectorSearchFields query={query} location={location} onQueryChange={setQuery} onLocationChange={setLocation} disabled={searching || choosing} />
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={!query.trim() || searching || choosing || disabled}
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#78c8ff] px-4 py-2 text-sm font-bold text-[#081217] disabled:opacity-50">
            {searching ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />} {searching ? "Searching..." : "Search businesses"}
          </button>
          {!sampleSearch && !picked && !manual && <button type="button" disabled={searching || choosing || disabled} onClick={() => {
            setVerifiedName(query.trim().slice(0, 120));
            setManual(true);
          }} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-white/20 px-3 py-2 text-sm font-semibold text-white/85 disabled:opacity-50">
            Enter business manually
          </button>}
          {sampleSearch && <button type="button" disabled={searching || choosing || disabled} onClick={() => {
            setQuery(sampleSearch.query);
            setLocation(sampleSearch.location);
            void runSearch(undefined, sampleSearch);
          }} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[#78c8ff]/40 px-3 py-2 text-sm font-semibold text-[#78c8ff] disabled:opacity-50">
            <ArrowRight size={16} /> Try {sampleSearch.query}
          </button>}
        </div>
      </form>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {mapsLink && !searching && !results.length && (searched || manual) &&
        <a href={mapsLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#78c8ff]">
          <ExternalLink size={14} /> Open search in Google Maps
        </a>}
      {searched && !results.length && !error && !searching && <p role="status" className="text-sm text-white/65">
        {sampleSearch ? "No sample matches. This demo does not search Google Maps." : "No matches. Try the business name and ZIP."}
      </p>}
      {!!results.length && (
        <div className="space-y-2 border-t border-white/10 pt-3">
          <ul className="max-h-72 divide-y divide-white/10 overflow-y-auto rounded-md border border-white/10">
            {results.map(business => (
              <li key={business.id}>
                <button type="button" aria-pressed={picked?.id === business.id} onClick={() => select(business)} disabled={choosing}
                  className="flex w-full items-start justify-between gap-3 px-3 py-3 text-left hover:bg-white/5 aria-pressed:bg-[#78c8ff]/10">
                  <div className="min-w-0">
                    <span className="block break-words text-sm font-semibold text-white">{business.displayName?.text}</span>
                    {business.formattedAddress && <span className="mt-1 block break-words text-xs text-white/65">{business.formattedAddress}</span>}
                  </div>
                  <ArrowRight size={16} className="mt-0.5 shrink-0 text-[#78c8ff]" />
                </button>
              </li>
            ))}
          </ul>
          <p className="text-xs font-semibold text-white/70">{sampleSearch ? "Fictional sample listings" : "Google Maps"}</p>
        </div>
      )}
      {(picked || manual) && (
        <div className="space-y-3 border-t border-white/10 pt-4">
          {picked && <ProspectorBusinessInfo business={picked} />}
          {!!picked?.photos?.length && <div className="max-w-md overflow-hidden rounded-lg border border-white/10">
            <ProspectorPhotos key={picked.id} business={picked} loadFirst />
          </div>}
          {(site || map) && <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-[#78c8ff]">
            {site && <a className="inline-flex items-center gap-1.5" href={site} target="_blank" rel="noreferrer"><Globe size={14} /> Business website</a>}
            {map && <a className="inline-flex items-center gap-1.5" href={map} target="_blank" rel="noreferrer"><ExternalLink size={14} /> View on Google Maps</a>}
          </div>}
          <form onSubmit={startPitch} className="flex flex-wrap items-end gap-3">
            <label className="grid min-w-0 flex-1 basis-56 gap-1.5 text-xs font-semibold text-white/75">{manual ? "Business name for your pitch" : "Verified business name for your pitch"}
              <input required value={verifiedName} maxLength={120} onChange={e => setVerifiedName(e.target.value)}
                className="min-h-11 min-w-0 rounded-md border border-white/15 bg-black/30 px-3 py-2 text-sm text-white" />
            </label>
            <button type="submit" disabled={disabled || choosing || !verifiedName.trim()}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[#78c8ff]/40 px-4 py-2 text-sm font-bold text-[#78c8ff] disabled:opacity-50">
              {choosing ? "Preparing pitch..." : "Start pitch"} <ArrowRight size={16} />
            </button>
          </form>
          {replacingDraft && <p className="text-xs text-white/65">Starting a pitch replaces the open draft.</p>}
        </div>
      )}
    </section>
  );
}
