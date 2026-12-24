"use client";

import { useState, useSyncExternalStore } from "react";
import { labels, modes, readReview, sections, sources, summarize, type Mark, type Mode, type Review } from "./inspection";

const changed = "aga:inspection";
function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener(changed, update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener(changed, update);
  };
}

const colors = {
  ok: "bg-emerald-800 border-emerald-800 text-white",
  ask: "bg-amber-100 border-amber-500 text-amber-950",
  risk: "bg-[#8b183a] border-[#8b183a] text-white",
};
const link = "text-[#811b3c] underline decoration-[#c6a1af] underline-offset-4 hover:decoration-current";
const panel = "rounded-2xl border border-[#e8dce0] bg-white";

export default function Inspection({ listing, initialMode }: { listing: string; initialMode: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [temporary, setTemporary] = useState<Partial<Record<Mode, Review | null>>>({});
  return (
    <>
      <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-[#ece3e6] p-1 text-sm font-semibold sm:text-base" role="group" aria-label="Стадия строительства">
        {(Object.keys(modes) as Mode[]).map(key => (
          <button type="button" key={key} aria-pressed={mode === key} onClick={() => setMode(key)}
            className={`min-h-12 cursor-pointer rounded-xl p-2 ${mode === key ? "bg-[#781e38] text-white shadow-sm" : "text-[#623843] hover:bg-white/60"}`}>
            {modes[key]}
          </button>
        ))}
      </div>
      <Worksheet mode={mode} listing={listing} fallback={temporary[mode]}
        setFallback={value => setTemporary(previous => ({ ...previous, [mode]: value }))} />
    </>
  );
}

function Worksheet({ mode, listing, fallback, setFallback }: {
  mode: Mode;
  listing: string;
  fallback?: Review | null;
  setFallback: (value: Review | null) => void;
}) {
  const key = `aga:inspection:v1:${listing ? "listing:" + listing : "general"}:${mode}`;
  const raw = useSyncExternalStore(subscribe, () => {
    try { return localStorage.getItem(key); } catch { return undefined; }
  }, () => null);
  const draft = fallback ?? readReview(mode, raw ?? null);
  const { marks, note } = draft;
  const groups = sections(mode);
  const { items, risks, questions, pending, critical } = summarize(mode, draft);
  const answered = items.length - pending.length;
  const open = [...risks, ...questions, ...pending.filter(item => item.important)];

  function save(next: Review) {
    try {
      if (!next.note && !Object.keys(next.marks).length) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(next));
      if (fallback) setFallback(null);
      window.dispatchEvent(new Event(changed));
    } catch { setFallback(next); }
  }

  function mark(id: string, value: Mark) {
    const next = { ...marks };
    if (next[id] === value) delete next[id];
    else next[id] = value;
    save({ marks: next, note });
  }

  function download() {
    const lines = [
      "A.G.A. Estate · " + modes[mode],
      new Date().toLocaleDateString("ru-RU"),
      listing ? "https://www.agaestate.uz/property/" + listing : "Общий список",
      `Отмечено ${answered} из ${items.length}. Рисков: ${risks.length}. Без отметки: ${pending.length}.`,
      "", "Мои заметки", note || "—", "", "Вопросы до оплаты",
      ...open.map(item => "• " + item.question),
    ];
    for (const group of groups) {
      lines.push("", group.title);
      for (const item of group.items) {
        const value = marks[item.id];
        lines.push(`[${value ? labels[value] : "Без отметки"}] ${item.title}`, item.hint);
      }
    }
    lines.push("", ...Object.values(sources).map(([name, url]) => name + " — " + url));
    const url = URL.createObjectURL(new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `AGA-${listing || "checklist"}-${mode}.txt`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className={`${panel} p-5 lg:sticky lg:top-48`}>
        <div className="flex items-baseline justify-between gap-3 font-semibold" aria-live="polite">
          <span>Отмечено</span><span className="text-[#781e38]">{answered} из {items.length}</span>
        </div>
        <progress aria-label="Отмечено пунктов" value={answered} max={items.length} className="my-3 block h-2 w-full overflow-hidden rounded-full accent-[#781e38]" />
        <nav aria-label="Разделы проверки" className="grid gap-1">
          {groups.map(({ title, items }, i) => (
            <a key={title} href={`#part-${i}`} className="flex min-h-10 items-center justify-between gap-2 border-b border-[#eee5e7] py-2 text-sm hover:text-[#8b183a]">
              {title}<span className="shrink-0 text-[#785e68]">{items.filter(item => marks[item.id]).length}/{items.length}</span>
            </a>
          ))}
          <a className="mt-2 flex min-h-10 items-center justify-between font-semibold text-[#781e38]" href="#result">Итоги и вопросы <span aria-hidden="true">↓</span></a>
        </nav>
        <p className="mt-2 text-xs leading-5 text-[#66525a]" role="status">
          {fallback || raw === undefined
            ? "Сохранение недоступно. Скачайте результат до закрытия или перезагрузки страницы."
            : `Отметки остаются в этом браузере. ${listing ? "У каждого объявления свой список." : "Это общий список. Скачайте его перед новым осмотром."}`}
        </p>
      </aside>
      <div className="min-w-0 space-y-5">
        {groups.map(({ title, items }, i) => (
          <section key={title} id={`part-${i}`} className={`${panel} scroll-mt-72 lg:scroll-mt-48 px-4 sm:px-6`}>
            <h2 className="flex items-baseline gap-3 py-5 text-xl font-bold"><span className="text-sm text-[#99506a]">0{i + 1}</span>{title}</h2>
            {items.map(item => (
              <div key={item.id} id={item.id} className="scroll-mt-72 lg:scroll-mt-48 border-t border-[#eee5e7] py-5">
                <h3 className="font-bold">{item.title}</h3>
                <p className="mt-1 text-[15px] leading-6 text-[#59454d]">{item.hint}</p>
                {item.links?.map(id => (
                  <a className={`${link} mt-2 block w-fit text-sm leading-6`} key={id} href={sources[id][1]} target="_blank" rel="noopener noreferrer">{sources[id][0]} ↗</a>
                ))}
                <div role="group" aria-label={item.title} className="mt-3 flex flex-wrap gap-1.5">
                  {(Object.keys(labels) as Mark[]).map(value => (
                    <button type="button" key={value} aria-pressed={marks[item.id] === value}
                      className={`min-h-11 cursor-pointer rounded-xl border px-2 text-[13px] font-semibold sm:px-4 sm:text-sm ${marks[item.id] === value ? colors[value] : "border-[#dccbd2] text-[#624451] hover:bg-[#faf4f6]"}`}
                      onClick={() => mark(item.id, value)}>{labels[value]}</button>
                  ))}
                </div>
                {(marks[item.id] === "risk" || marks[item.id] === "ask") &&
                  <p className="mt-3 rounded-lg bg-[#f9f0e5] p-3 text-sm leading-6 text-[#653e1c]">{item.question}</p>}
              </div>
            ))}
          </section>
        ))}
        <section id="result" className={`${panel} scroll-mt-72 lg:scroll-mt-48 p-5 sm:p-6`}>
          <h2 className="text-2xl font-bold">Итоги осмотра</h2>
          <p className="mt-2 text-sm leading-6" aria-live="polite">Есть риск — {risks.length} · Уточнить — {questions.length} · Без отметки — {pending.length}</p>
          {risks.length > 0 || critical.length > 0 ? (
            <p className="my-4 rounded-xl border-l-4 border-[#922549] bg-[#fcf0f3] p-4 font-semibold text-[#751937]">
              {risks.length > 0 ? "Отложите оплату, пока не разберётесь с отмеченными рисками." : "До оплаты проверьте важные пункты, которые остались без подтверждения."}
            </p>
          ) : <p className="my-4">{pending.length || questions.length ? "Завершите проверку оставшихся пунктов." : "Все пункты отмечены. Перед оплатой подтвердите документы у нотариуса и обсудите состояние объекта со специалистом."}</p>}
          {open.length > 0 && <>
            <h3 className="font-semibold">Что спросить {mode === "build" ? "у застройщика" : "у продавца"}</h3>
            <ul className="mt-3 space-y-3 text-[15px] leading-6">
              {open.map(item => {
                const value = marks[item.id];
                return <li key={item.id}>
                  <a className={`${link} text-sm font-semibold`} href={"#" + item.id}>{value ? labels[value] : "Без отметки"} · {item.title}</a>
                  <p>{item.question}</p>
                </li>;
              })}
            </ul>
          </>}
          <label className="mt-6 block font-semibold" htmlFor="notes">Мои заметки</label>
          <p id="privacy" className="my-2 text-xs leading-5 text-[#65515a]">Не записывайте паспортные данные и номера документов. Заметки видны другим пользователям этого браузера.</p>
          <textarea id="notes" className="ym-disable-keys w-full rounded-xl border border-[#d7c3ca] p-3" rows={4} maxLength={1500} value={note}
            aria-describedby="privacy" placeholder="Цена, расходы на ремонт, что обещали исправить и к какой дате…" onChange={event => save({ marks, note: event.target.value })} />
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <button type="button" className="min-h-12 cursor-pointer rounded-full bg-[#781e38] px-5 py-3 text-sm font-semibold text-white" onClick={download}>Скачать итог и вопросы (.txt)</button>
            <button type="button" disabled={!answered && !note} className="min-h-11 cursor-pointer text-sm underline underline-offset-4 disabled:opacity-50" onClick={() => {
              if (window.confirm("Очистить отметки и заметки только в этом списке?")) save({ marks: {}, note: "" });
            }}>Очистить список</button>
          </div>
        </section>
      </div>
    </div>
  );
}
