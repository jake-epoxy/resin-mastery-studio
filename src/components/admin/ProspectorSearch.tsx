import { useId } from "react";
import { MapPin, Phone, Search, Star } from "lucide-react";
import { safeBusinessUrl, type ProspectorBusiness } from "../../lib/placesSearch";

export function ProspectorSearchFields({ query, location, onQueryChange, onLocationChange, disabled }: {
  query: string;
  location: string;
  onQueryChange: (value: string) => void;
  onLocationChange: (value: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const box = "flex min-h-11 min-w-0 items-center gap-2 rounded-lg border border-white/15 bg-black/30 px-3 focus-within:border-[#78c8ff]";
  const input = "w-full min-w-0 bg-transparent py-2 text-sm text-white outline-none placeholder:text-white/40";
  return (
    <div className="grid min-w-0 gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <label htmlFor={`${id}-query`} className="grid min-w-0 gap-2 text-xs font-semibold text-white/75">
        Business name, type or street
        <span className={box}><Search size={16} className="shrink-0 text-white/45" />
          <input id={`${id}-query`} className={input} value={query} required maxLength={160}
            disabled={disabled} onChange={e => onQueryChange(e.target.value)} placeholder="e.g. a restaurant you passed" />
        </span>
      </label>
      <label htmlFor={`${id}-city`} className="grid min-w-0 gap-2 text-xs font-semibold text-white/75">
        City or ZIP
        <span className={box}><MapPin size={16} className="shrink-0 text-white/45" />
          <input id={`${id}-city`} className={input} value={location} maxLength={100}
            disabled={disabled} onChange={e => onLocationChange(e.target.value)} placeholder="e.g. San Diego, CA" />
        </span>
      </label>
    </div>
  );
}

export function ProspectorBusinessInfo({ business }: { business: ProspectorBusiness }) {
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="min-w-0 break-words font-bold text-white">{business.displayName?.text || "Business listing"}</h3>
        {typeof business.rating === "number" && (
          <span className="inline-flex items-center gap-1 text-xs text-white/80"><Star size={13} className="text-amber-300" />{business.rating.toFixed(1)}</span>
        )}
      </div>
      {business.primaryTypeDisplayName?.text && <p className="text-xs font-semibold text-[#78c8ff]">{business.primaryTypeDisplayName.text}</p>}
      {business.formattedAddress && <p className="flex items-start gap-1.5 text-xs text-white/65">
        <MapPin size={14} className="mt-0.5 shrink-0" /><span className="break-words">{business.formattedAddress}</span>
      </p>}
      {business.nationalPhoneNumber && <p className="flex items-center gap-1.5 text-xs text-white/65"><Phone size={14} />{business.nationalPhoneNumber}</p>}
      {business.attributions?.filter(item => item.provider).map((item, index) => {
        const link = safeBusinessUrl(item.providerUri);
        return link ? <a key={index} className="block text-xs text-white/60 underline" href={link} target="_blank" rel="noreferrer">{item.provider}</a>
          : <p key={index} className="text-xs text-white/60">{item.provider}</p>;
      })}
    </div>
  );
}
