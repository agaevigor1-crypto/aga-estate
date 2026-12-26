"use client";

import { useEffect, useState } from "react";
import { supabase } from "./supabase";

/** null: ещё проверяем вход. */
export function useModerator(): boolean | null {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) setAllowed(data.user?.app_metadata?.aga_moderator === true);
    });
    return () => { active = false; };
  }, []);
  return allowed;
}
