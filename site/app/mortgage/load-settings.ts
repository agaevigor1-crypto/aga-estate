import { createClient } from "@supabase/supabase-js";
import { defaultMortgageSettings, upgradeMortgageSettings, validSettings, type MortgageSettings } from "./program-settings";

export async function loadMortgageSettings(): Promise<MortgageSettings> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return defaultMortgageSettings;
  try {
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    });
    const { data, error } = await client.from("mortgage_settings").select("settings").eq("id", 1).maybeSingle();
    return !error && validSettings(data?.settings) ? upgradeMortgageSettings(data.settings) : defaultMortgageSettings;
  } catch {
    return defaultMortgageSettings;
  }
}
