"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSiteLanguage } from "./SiteLanguage";
import { siteText } from "../lib/site-language";
import { captchaOptions, type CaptchaTicket } from "../lib/auth-captcha";

const enabled = process.env.NEXT_PUBLIC_AUTH_CAPTCHA_ENABLED === "true";
const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";
type Turnstile = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  remove: (widgetId: string) => void;
};
type TurnstileWindow = Window & { turnstile?: Turnstile };
let pending: Promise<Turnstile> | undefined;
function loadTurnstile(): Promise<Turnstile> {
  const win = window as TurnstileWindow;
  if (win.turnstile) return Promise.resolve(win.turnstile);
  if (!pending) {
    pending = new Promise<Turnstile>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      const finish = (api?: Turnstile) => {
        clearTimeout(timeout);
        if (api) resolve(api);
        else { script.remove(); reject(new Error("captcha unavailable")); }
      };
      const timeout = window.setTimeout(() => finish(), 15_000);
      script.onload = () => finish(win.turnstile);
      script.onerror = () => finish();
      document.head.append(script);
    }).catch(error => { pending = undefined; throw error; });
  }
  return pending;
}

type WidgetState = "loading" | "ready" | "error" | "expired";
function Widget({ scope, onToken, retry }: {
  scope: string;
  onToken: (scope: string, token: string | null) => void;
  retry: () => void;
}) {
  const { language } = useSiteLanguage();
  const label = (ru: string, uz: string, en: string) => siteText(language, ru, uz, en);
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<WidgetState>("loading");
  useEffect(() => {
    let live = true;
    let api: Turnstile | undefined;
    let widget: string | undefined;
    const fail = (next: WidgetState) => {
      if (!live) return;
      onToken(scope, null);
      setState(next);
    };
    if (!sitekey) fail("error");
    else void loadTurnstile().then(turnstile => {
      if (!live || !host.current) return;
      api = turnstile;
      widget = turnstile.render(host.current, {
        sitekey, appearance: "interaction-only", size: host.current.getBoundingClientRect().width < 300 ? "compact" : "flexible", theme: "auto",
        language: language === "UZ" ? "auto" : language.toLowerCase(), "response-field": false,
        retry: "never", "refresh-expired": "manual", "refresh-timeout": "manual",
        callback: (token: string) => {
          if (!live) return;
          onToken(scope, token);
          setState("ready");
        },
        "error-callback": () => { fail("error"); return true; },
        "expired-callback": () => fail("expired"),
        "timeout-callback": () => fail("expired"),
      });
    }).catch(() => fail("error"));
    return () => {
      live = false;
      onToken(scope, null);
      if (api && widget) api.remove(widget);
    };
  }, [scope, language, onToken]);
  return <div className="min-w-0 max-w-full py-2">
    <div ref={host} className="w-full max-w-full" />
    {state === "loading" && <p role="status" className="text-xs text-gray-600">{label("Проверка безопасности…", "Xavfsizlik tekshiruvi…", "Security check…")}</p>}
    {(state === "error" || state === "expired") && <div role="alert" className="text-sm text-red-700">
      {label("Проверка не завершена. Повторите её.", "Tekshiruv yakunlanmadi. Qayta urinib ko‘ring.", "Security check incomplete. Please retry.")}
      <button type="button" onClick={retry} className="ml-2 underline">{label("Повторить", "Qayta urinish", "Retry")}</button>
    </div>}
  </div>;
}

export function useAuthCaptcha(active: boolean, formScope: string) {
  const [generation, setGeneration] = useState(0);
  const { language } = useSiteLanguage();
  const scope = formScope + ":" + language + ":" + generation;
  const ticket = useRef<CaptchaTicket | null>(null);
  const [status, setStatus] = useState<CaptchaTicket | null>(null);
  const onToken = useCallback((nextScope: string, token: string | null) => {
    if (!token && ticket.current?.scope !== nextScope) return;
    const next = token ? { token, scope: nextScope, issuedAt: Date.now() } : null;
    ticket.current = next;
    setStatus(next);
  }, []);
  const reset = useCallback(() => {
    ticket.current = null;
    setStatus(null);
    setGeneration(g => g + 1);
  }, []);
  const take = () => {
    const result = captchaOptions(enabled, active ? ticket.current : null, scope, Date.now());
    // Clear synchronously before network I/O, including duplicate click/Enter.
    if (enabled) { ticket.current = null; setStatus(null); }
    return result;
  };
  return {
    enabled, take, reset,
    blocked: enabled && (!active || !status || status.scope !== scope),
    widget: enabled && active ? <Widget key={scope} scope={scope} onToken={onToken} retry={reset} /> : null,
  };
}
