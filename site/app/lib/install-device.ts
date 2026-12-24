export type InstallDevice = "iphone" | "iphone-inside-app" | "android" | "android-inside-app" | "computer";

/** Which short instruction a guest needs. Apps such as Telegram may open links in a window that cannot install. */
export function installDevice(userAgent: string, touchPoints = 0): InstallDevice {
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1)) {
    return /Safari\//.test(userAgent) ? "iphone" : "iphone-inside-app";
  }
  if (/Android/.test(userAgent)) return /; wv\)/.test(userAgent) ? "android-inside-app" : "android";
  return "computer";
}
