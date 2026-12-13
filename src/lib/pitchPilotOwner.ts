import { useEffect, useState } from "react";
import { supabase } from "./supabase";

export function usePitchPilotOwner() {
  const [isOwner, setIsOwner] = useState<boolean | null>(null);
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      setIsOwner(Boolean(user?.email_confirmed_at && user.email?.toLowerCase() === "jakeflowers222@gmail.com"));
    });
    return () => subscription.unsubscribe();
  }, []);
  return isOwner;
}
