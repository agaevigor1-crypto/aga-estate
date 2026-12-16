"use client";

import { useEffect, useState } from "react";
import { supabase } from "./supabase";

export function useAdminAccess() {
  const [access, setAccess] = useState<"checking" | "signed-out" | "denied" | "allowed">("checking");

  useEffect(() => {
    let revision = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const request = ++revision;
      clearTimeout(timer);
      if (!session) {
        setAccess("signed-out");
        return;
      }

      // Supabase emits auth events while holding its session lock.
      timer = setTimeout(async () => {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (request !== revision) return;
        setAccess(!error && user?.app_metadata?.aga_moderator === true ? "allowed" : "denied");
      }, 0);
    });

    return () => {
      revision++;
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, []);

  return access;
}
