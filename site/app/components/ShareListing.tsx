"use client";

import { useState } from "react";

export const shareLimit = 20;

export default function ShareListing({ path, title, label = "Поделиться" }: {
  path: string;
  title: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const url = new URL(path, "https://www.agaestate.uz").href;
  const encodedUrl = encodeURIComponent(url);
  const text = encodeURIComponent(title);
  const destinations = [
    ["Telegram", `https://t.me/share/url?url=${encodedUrl}&text=${text}`],
    ["WhatsApp", `https://wa.me/?text=${encodeURIComponent(title + "\n" + url)}`],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`],
    ["X", `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${text}`],
  ];

  async function share() {
    if (window.matchMedia("(pointer: coarse)").matches && navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    setOpen((previous) => !previous);
  }

  return (
    <div className="inline-flex max-w-full flex-wrap items-center gap-2">
      <button type="button" aria-expanded={open} onClick={() => void share()} className="rounded-xl border border-[#dcbfc9] bg-white px-4 py-2 text-sm font-semibold text-[#781e38]">
        {label}
      </button>
      {open && <nav aria-label="Куда отправить ссылку" className="flex flex-wrap gap-1 rounded-xl border border-[#eadde1] bg-white p-1">
        {destinations.map(([name, href]) => <a className="rounded-lg px-3 py-2 text-sm text-[#781e38] hover:bg-[#f8edf0]" key={name} href={href} target="_blank" rel="noopener noreferrer">{name}</a>)}
      </nav>}
    </div>
  );
}
