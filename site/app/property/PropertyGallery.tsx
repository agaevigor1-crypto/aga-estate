"use client";

import { useEffect, useState } from "react";

export default function PropertyGallery({
  photos,
  title,
}: {
  photos: string[];
  title: string;
}) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key === "ArrowRight" && photos.length > 0) {
        setActive((current) => (current + 1) % photos.length);
      }
      if (event.key === "ArrowLeft" && photos.length > 0) {
        setActive((current) => (current - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, photos.length]);

  const move = (step: number) => {
    if (photos.length === 0) return;
    setActive((current) => (current + step + photos.length) % photos.length);
  };

  if (photos.length === 0) {
    return (
      <div className="flex h-[420px] items-center justify-center rounded-2xl bg-[#f3eaed] text-sm text-[#806b74]">
        ���������� ������� ���� �� ���������
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block w-full overflow-hidden rounded-2xl bg-[#f3eaed]"
        aria-label="��������� ����������"
      >
        <img
          src={photos[active]}
          alt={`${title} � ���� ${active + 1}`}
          className="h-[clamp(16rem,56vw,26.25rem)] w-full object-contain"
        />
      </button>

      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
        {photos.map((photo, index) => (
          <button
            key={`${photo}-${index}`}
            type="button"
            onClick={() => setActive(index)}
            className={`overflow-hidden rounded-lg border-2 ${
              active === index ? "border-[#8b304c]" : "border-transparent"
            }`}
            aria-label={`�������� ���� ${index + 1}`}
          >
            <img
              src={photo}
              alt={`${title} � ��������� ${index + 1}`}
              className="h-20 w-full bg-[#f3eaed] object-contain"
              loading="lazy"
            />
          </button>
        ))}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`���������� ������� ${title}`}
        >
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="absolute right-6 top-5 text-4xl text-white"
            aria-label="�������"
          >
            ?
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              move(-1);
            }}
            className="absolute left-4 rounded-full bg-white/15 px-4 py-3 text-3xl text-white"
            aria-label="���������� ����"
          >
            �
          </button>
          <img
            src={photos[active]}
            alt={`${title} � ���� ${active + 1}`}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[82vh] max-w-[85vw] rounded-lg object-contain"
          />
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              move(1);
            }}
            className="absolute right-4 rounded-full bg-white/15 px-4 py-3 text-3xl text-white"
            aria-label="��������� ����"
          >
            �
          </button>
          <p className="absolute bottom-5 text-sm text-white">
            {active + 1} / {photos.length}
          </p>
        </div>
      )}
    </div>
  );
}
