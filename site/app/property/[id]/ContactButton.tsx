
"use client";

import { useState } from "react";
import { useSiteLanguage } from "../../components/SiteLanguage";
import { siteText } from "../../lib/site-language";

type Props = {
  phone: string;
};

export default function ContactButton({ phone }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const cleanPhone = phone.replace(/[^\d+]/g, "");
  const displayPhone =
    cleanPhone === "+998887519999"
      ? "+998 88 751 99 99"
      : phone;

  const { language } = useSiteLanguage();
  // Личка открывается по номеру. Объявления агентства идут на номер, где Telegram принимает сообщения.
  const digits = cleanPhone.replace(/\D/g, "");
  const full = digits.length === 9 ? "998" + digits : digits;
  const chat = full === "998887519999" ? "998977502894" : full;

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
          setIsOpen(true);
          setCopied(false);
        }}
        className="mt-7 block w-full rounded-xl bg-[#8b304c] px-6 py-4 text-center font-semibold text-white hover:bg-[#70243c] transition"
      >
        {siteText(language, "Связаться с продавцом", "Sotuvchi bilan bog‘lanish", "Contact the seller")}
      </button>

      {chat.length >= 11 && (
        <a href={`https://t.me/+${chat}`} target="_blank" rel="noopener noreferrer"
          className="mt-3 block rounded-xl bg-[#1f7fb8] px-6 py-4 text-center font-semibold text-white hover:bg-[#17679a]">
          ✉️ {siteText(language, "Написать продавцу в Telegram", "Sotuvchiga Telegramda yozish", "Message the seller on Telegram")}
        </a>
      )}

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
              aria-label={siteText(language, "Закрыть", "Yopish", "Close")}
            >
              ×
            </button>

            <h2 className="mb-5 text-xl font-bold text-gray-900">
              {siteText(language, "Телефон продавца", "Sotuvchining telefon raqami", "Seller phone number")}
            </h2>

            <div className="mb-6 rounded-xl bg-gray-100 px-4 py-5 text-2xl font-bold tracking-wide text-gray-900">
              {displayPhone}
            </div>

            <button
              type="button"
              onClick={copyPhone}
              className="w-full rounded-xl bg-[#8b304c] px-5 py-4 font-semibold text-white hover:bg-[#70243c]"
            >
              {copied ? siteText(language, "Номер скопирован ✓", "Raqam nusxalandi ✓", "Number copied ✓") : siteText(language, "Скопировать номер", "Raqamdan nusxa olish", "Copy number")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
