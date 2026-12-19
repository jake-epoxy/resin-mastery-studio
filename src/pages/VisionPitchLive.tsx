import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useParams } from "react-router-dom";
import VisionPitchDeck from "../components/VisionPitchDeck";
import ClientPitchDeck from "../components/ClientPitchDeck";
import { pitchRequest } from "../lib/pitchLibrary";
import { PITCH_ID, type VisionPitchDetails } from "../lib/visionPitch";

export default function VisionPitchLive() {
  const { id = "" } = useParams();
  const [result, setResult] = useState<{ id: string; business?: string; details?: VisionPitchDetails; error?: string }>();

  useEffect(() => {
    if (!PITCH_ID.test(id)) return;
    const controller = new AbortController();
    pitchRequest<{ business: string; details: VisionPitchDetails }>({ action: "view", id }, controller.signal)
      .then(data => { if (!controller.signal.aborted) setResult({ id, ...data }); })
      .catch(error => { if (!controller.signal.aborted) setResult({ id, error: error.message }); });
    return () => controller.abort();
  }, [id]);

  const current = result?.id === id ? result : undefined;
  return <>
    <Helmet>
      <title>{current?.business ? `Flooring concept for ${current.business}` : "Flooring Concept | Jake Epoxy"}</title>
      <meta name="robots" content="noindex, nofollow, noarchive" />
      <meta name="referrer" content="no-referrer" />
    </Helmet>
    {current?.details?.pricing ? <ClientPitchDeck business={current.business || ""} details={current.details} /> :
      current?.details ? <VisionPitchDeck brand="Jake Epoxy" clientName={current.business || ""}
      service="Commercial flooring concepts" details={current.details} installerEmail="jakeflowers222@gmail.com" /> :
      <main className="grid min-h-screen place-items-center bg-[#f7f8f5] p-6 text-center text-[#171d1a]">
        <p role="status">{!PITCH_ID.test(id) ? "Pitch not found." : current?.error || "Loading your flooring concept..."}</p>
      </main>}
  </>;
}
