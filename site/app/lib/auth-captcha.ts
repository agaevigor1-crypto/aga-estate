export type CaptchaTicket = { token: string; scope: string; issuedAt: number };
const maxTokenAgeMs = 295_000; // Cloudflare's limit is 300s; keep a small margin.
export function validCaptcha(ticket: CaptchaTicket | null, scope: string, now: number) {
  return !!ticket?.token && ticket.scope === scope && now >= ticket.issuedAt && now - ticket.issuedAt < maxTokenAgeMs;
}
export function captchaOptions(enabled: boolean, ticket: CaptchaTicket | null, scope: string, now: number): { captchaToken?: string } | null {
  if (!enabled) return {};
  return ticket && validCaptcha(ticket, scope, now) ? { captchaToken: ticket.token } : null;
}
