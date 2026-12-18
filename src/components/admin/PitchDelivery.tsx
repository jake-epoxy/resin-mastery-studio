import { useRef, useState } from "react";
import { ArrowUpRight, Mail, Save } from "lucide-react";
import { pitchRequest, preparePitchDetails, type PitchSummary } from "../../lib/pitchLibrary";
import { isPitchRecipient, type VisionPitchDetails } from "../../lib/visionPitch";

export default function PitchDelivery({ business, details, placeId, saved, onSaved, onEdit, onBusyChange, disabled }: {
  business: string;
  details: VisionPitchDetails;
  placeId?: string;
  saved: PitchSummary | null;
  onSaved: (item: PitchSummary) => void;
  onEdit: () => void;
  onBusyChange: (busy: boolean) => void;
  disabled: boolean;
}) {
  const [recipient, setRecipient] = useState(saved?.recipient_email || "");
  const [busy, setBusy] = useState<"save" | "send" | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const draftId = useRef<string>();
  const lastAttempt = useRef<{ id: string; details: VisionPitchDetails; business: string; recipient: string }>();
  const validRecipient = isPitchRecipient(recipient.trim());
  const canSave = Boolean(business.trim()) && (!recipient.trim() || validRecipient);
  const canSend = validRecipient && canSave && details.options.some(option => option.title.trim() || option.scope.trim() || option.imageUrl);

  async function submit(action: "save" | "send") {
    if (disabled || busy || (action === "send" ? !canSend : !canSave)) return;
    setBusy(action);
    onBusyChange(true);
    setError("");
    setNotice("");
    try {
      draftId.current ??= saved?.id || crypto.randomUUID();
      const id = draftId.current;
      const recipientAddress = recipient.trim();
      const content = await preparePitchDetails(details);
      const draft = await pitchRequest<{ item: PitchSummary }>({ action: "save", id, business, recipient: recipientAddress, placeId, details: content });
      onSaved(draft.item);
      if (action === "send") {
        const previous = lastAttempt.current;
        if (!previous || previous.details !== details || previous.business !== business || previous.recipient !== recipientAddress) {
          lastAttempt.current = { id: crypto.randomUUID(), details, business, recipient: recipientAddress };
        }
        const sent = await pitchRequest<{ item: PitchSummary }>({ action: "send", id, requestId: lastAttempt.current.id });
        onSaved(sent.item);
        lastAttempt.current = undefined;
        setNotice(`Pitch email accepted for ${recipientAddress}.`);
      } else {
        setNotice("Saved to Pitch Library.");
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The pitch could not be saved.");
    } finally {
      setBusy(null);
      onBusyChange(false);
    }
  }

  return <section aria-labelledby="pitch-delivery" className="mt-6 border-y border-white/10 bg-[#111716] p-4 sm:p-6 print:hidden">
    <h2 id="pitch-delivery" className="text-lg font-bold text-white">Save & send</h2>
    <div className="mt-4 flex flex-wrap items-end gap-3">
      <label className="grid min-w-0 flex-[1_1_16rem] gap-2 text-xs font-semibold text-white/80">Client email
        <input type="email" autoComplete="off" maxLength={254} value={recipient} disabled={Boolean(busy)}
          onChange={event => { onEdit(); setRecipient(event.target.value); setNotice(""); }}
          className="min-h-11 w-full min-w-0 rounded-md border border-white/20 bg-[#0c1110] px-3 text-sm text-white"
          placeholder="client@example.com" />
      </label>
      <button type="button" disabled={disabled || Boolean(busy) || !canSave} onClick={() => void submit("save")}
        className="inline-flex min-h-11 items-center gap-2 rounded-md border border-white/20 px-3 text-sm font-semibold text-white disabled:opacity-50">
        <Save size={16} /> {busy === "save" ? "Saving..." : "Save draft"}
      </button>
      <button type="button" disabled={disabled || Boolean(busy) || !canSend} onClick={() => void submit("send")}
        className="inline-flex min-h-11 items-center gap-2 rounded-md bg-[#abdcfa] px-3 text-sm font-bold text-[#10202b] disabled:opacity-50">
        <Mail size={16} /> {busy === "send" ? "Sending..." : saved?.last_sent_at ? "Resend pitch" : "Send to client"}
      </button>
    </div>
    {recipient && !validRecipient && <p className="mt-3 text-xs text-white/65">Enter a valid email address.</p>}
    {notice && <p role="status" className="mt-3 break-words text-sm text-[#a6dbc6]">{notice}</p>}
    {error && <p role="alert" className="mt-3 break-words text-sm text-red-300">{error}</p>}
    {saved?.last_share_id && <a href={`/pitch/${saved.last_share_id}`} target="_blank" rel="noreferrer"
      className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#abdcfa] underline">
      Open last sent pitch <ArrowUpRight size={14} />
    </a>}
  </section>;
}
