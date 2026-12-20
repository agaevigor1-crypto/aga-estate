
"use client";

import {track} from "../../market/Events";
import { useState } from "react";

type Props = {
  id?:string; phone: string;
};

export default function ContactButton({ phone,id }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const cleanPhone = phone.replace(/[^\d+]/g, "");
  const displayPhone =
    cleanPhone === "+998887519999"
      ? "+998 88 751 99 99"
      : phone;

  async function copyPhone() {
    try {
      await navigator.clipboard.writeText(cleanPhone);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if(id)void track(id,"phone");
          setIsOpen(true);
          setCopied(false);
        }}
        className="mt-7 block w-full rounded-xl bg-[#8b304c] px-6 py-4 text-center font-semibold text-white hover:bg-[#70243c] transition"
      >
        Связаться с продавцом
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="relative w-full max-w-md rounded-2xl bg-white p-7 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="absolute right-4 top-3 text-2xl text-gray-500 hover:text-black"
              aria-label="Закрыть"
            >
              ×
            </button>

            <h2 className="mb-5 text-xl font-bold text-gray-900">
              Телефон продавца
            </h2>

            <div className="mb-6 rounded-xl bg-gray-100 px-4 py-5 text-2xl font-bold tracking-wide text-gray-900">
              {displayPhone}
            </div>

            <button
              type="button"
              onClick={copyPhone}
              className="w-full rounded-xl bg-[#8b304c] px-5 py-4 font-semibold text-white hover:bg-[#70243c]"
            >
              {copied ? "Номер скопирован ✓" : "Скопировать номер"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
