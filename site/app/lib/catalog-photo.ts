import { supabase } from "./supabase";

export function catalogPhotoUrl(path: string) {
  if (path.startsWith("guest/")) {
    return "/api/guest-photo?path=" + encodeURIComponent(path.slice(6));
  }
  return supabase.storage.from("property-photos").getPublicUrl(path).data.publicUrl;
}
