"use client";
import { useEffect, useState, useRef } from "react";
import { processPhoto, runQueue, type Options } from "./declutter";

type Result = { output?: File; settings: string; accepted?: boolean };
function Picture({ file, alt }: { file: File; alt: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <img ref={ref} alt={alt} className="h-full w-full object-contain" />;
}
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export default function DeclutterPanel({
  language = "RU",
  files,
  apply,
  busy,
}: {
  language?: "RU" | "EN" | "UZ";
  files: File[];
  apply: (files: File[]) => void;
  busy: boolean;
}) {
  const [sourceMap, setSourceMap] = useState(new Map<File, File>());
  const originals = files.map((f) => sourceMap.get(f) ?? f);
  const [results, setResults] = useState(new Map<File, Result>());
  const [index, select] = useState(0),
    [split, slide] = useState(50);
  const [all, batch] = useState(true),
    [running, setRunning] = useState(false);
  const [options, set] = useState<Options>({
    light: true,
    mark: true,
    corner: "right",
  });
  const [progress, report] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const i = Math.min(index, files.length - 1),
    source = originals[i],
    current = results.get(source);
  const settings = JSON.stringify(options);
  const ready = originals.filter((f) => results.get(f)?.output);
  function save(f: File, r: Result) {
    setResults((prev) => new Map(prev).set(f, r));
  }
  async function start(retry = false) {
    if (controller.current) return;
    const jobs = [...new Set(retry || !all ? [source] : originals)];
    const task = new AbortController();
    controller.current = task;
    setRunning(true);
    let done = 0;
    function tick() {
      report(
        Math.round((100 * done) / jobs.length) +
          "% · " +
          done +
          " / " +
          jobs.length,
      );
    }
    tick();
    await runQueue(
      jobs,
      task.signal,
      async (f) => {
        const last = results.get(f);
        if (retry || !last?.output || last.settings !== settings) {
          const output = await processPhoto(f, options);
          if (task.signal.aborted) return;
          save(f, { output, settings });
        }
        done++;
        tick();
      },
      (f) => {
        save(f, { settings });
        done++;
        tick();
      },
    );
    if (task.signal.aborted) report("Отменено · " + done + " / " + jobs.length);
    controller.current = null;
    setRunning(false);
  }
  function replace(restore = false) {
    const map = new Map(sourceMap);
    const next = originals.map((f, n) => {
      if (restore) return n === i ? f : files[n];
      const result = results.get(f);
      if (!result?.accepted || !result.output) return files[n];
      map.set(result.output, f);
      return result.output;
    });
    setSourceMap(map);
    apply(next);
    if (restore && current) save(source, { ...current, accepted: false });
  }
  const name = (f: File, n: number) =>
    "aga-" + (n + 1) + (f.type === "image/png" ? ".png" : ".jpg");
  async function zip() {
    setRunning(true);
    try {
      const { zipSync } = await import("fflate");
      const entries: Record<string, Uint8Array> = {};
      let total = 0;
      for (const [n, f] of originals.entries()) {
        const out = results.get(f)?.output;
        if (!out) continue;
        total += out.size;
        if (total > 80000000) throw Error();
        entries[name(out, n)] = new Uint8Array(await out.arrayBuffer());
      }
      download(
        new Blob([new Uint8Array(zipSync(entries, { level: 0 }))], {
          type: "application/zip",
        }),
        "aga.zip",
      );
    } catch {
      report("ZIP недоступен (лимит 80 МБ). Скачайте по одному.");
    } finally {
      setRunning(false);
    }
  }
  const label = language.toLowerCase();
  return (
    <details className="my-4 rounded-xl border p-4 text-sm">
      <summary className="cursor-pointer font-bold">
        {label === "uz"
          ? "AI yordamida suratlarni tartibga keltirish"
          : label === "en"
            ? "AI Declutter"
            : "✨ AI Уборка фото"}
      </summary>
      <p className="my-2">
        Удаление предметов отключено до проверки модели. Свет и знак
        обрабатываются на устройстве. Оригиналы доступны до закрытия формы.
      </p>
      <fieldset
        disabled={busy || running}
        className="flex flex-wrap items-center gap-3 [&_button]:rounded-lg [&_button]:border [&_button]:p-2 [&_button:disabled]:opacity-40"
      >
        <select disabled aria-label="Режим" defaultValue="STANDARD">
          {["LIGHT", "STANDARD", "EMPTY ROOM"].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <select
          aria-label="Фото"
          value={i}
          onChange={(e) => select(+e.target.value)}
        >
          {originals.map((f, n) => (
            <option key={n} value={n}>
              Фото {n + 1}{" "}
              {results.get(f)?.accepted
                ? "✓"
                : results.has(f)
                  ? results.get(f)?.output
                    ? "готово"
                    : "ошибка"
                  : ""}
            </option>
          ))}
        </select>
        <label>
          <input type="checkbox" checked={all} onChange={() => batch(!all)} />{" "}
          Все фото
        </label>
        <label>
          <input
            type="checkbox"
            checked={options.light}
            onChange={() => set({ ...options, light: !options.light })}
          />{" "}
          Свет
        </label>
        <label>
          <input
            type="checkbox"
            checked={options.mark}
            onChange={() => set({ ...options, mark: !options.mark })}
          />{" "}
          Знак
        </label>
        <select
          aria-label="Угол знака"
          value={options.corner}
          onChange={() =>
            set({
              ...options,
              corner: options.corner === "left" ? "right" : "left",
            })
          }
        >
          <option value="right">Справа</option>
          <option value="left">Слева</option>
        </select>
        <p className="w-full">
          Провайдеру $0 за {all ? files.length : 1} фото. Если знак уже есть,
          снимите галочку. Проверьте расположение знака перед принятием.
        </p>
        <button
          type="button"
          className="bg-[#781e38] text-white"
          onClick={() => start()}
        >
          Запустить / продолжить
        </button>
        <button type="button" onClick={() => start(true)}>
          Повторить фото
        </button>
        {current && !current.output && (
          <p role="alert">Ошибка фото. Проверьте JPEG/PNG до 12 МБ и 16 Мп.</p>
        )}
        {current?.output && (
          <>
            <div className="w-full">
              ДО / ПОСЛЕ · без ИИ{" "}
              {current.settings !== settings ? "· предыдущие настройки" : ""}
              <div className="relative h-64 bg-stone-100">
                <Picture file={source} alt="До" />
                <div
                  className="absolute inset-0"
                  style={{ clipPath: "inset(0 0 0 " + split + "%)" }}
                >
                  <Picture file={current.output} alt="После" />
                </div>
                <div
                  className="absolute inset-y-0 border-l-2 border-white"
                  style={{ left: split + "%" }}
                />
              </div>
              <input
                className="w-full"
                type="range"
                aria-label="До и после"
                value={split}
                onChange={(e) => slide(+e.target.value)}
              />
            </div>
            <button
              type="button"
              onClick={() =>
                save(source, { ...current, accepted: !current.accepted })
              }
            >
              {current.accepted ? "Отменить принятие" : "Принять"}
            </button>
            <button
              type="button"
              onClick={() =>
                download(current.output!, name(current.output!, i))
              }
            >
              Скачать фото
            </button>
          </>
        )}
        <button
          type="button"
          disabled={files[i] === source}
          onClick={() => replace(true)}
        >
          Вернуть оригинал
        </button>
        <button type="button" disabled={!ready.length} onClick={zip}>
          Скачать готовые ZIP
        </button>
        <button
          type="button"
          disabled={!ready.some((f) => results.get(f)?.accepted)}
          onClick={() => replace()}
        >
          Применить принятые к объявлению
        </button>
      </fieldset>
      <p aria-live="polite">
        {progress} · Готово {ready.length} из {files.length}
      </p>
      {running && (
        <button type="button" onClick={() => controller.current?.abort()}>
          Отмена
        </button>
      )}
    </details>
  );
}
