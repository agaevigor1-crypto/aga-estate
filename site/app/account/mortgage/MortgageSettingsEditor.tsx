"use client";

import { useSiteLanguage } from "../../components/SiteLanguage";
import { siteText } from "../../lib/site-language";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { importMortgageFile, templateCsv } from "../../mortgage/import-programs";
import { defaultMortgageSettings, upgradeMortgageSettings, validMortgageProgram, validSettings, type MortgageSettings } from "../../mortgage/program-settings";
import type { MortgageProgram, MortgageTariff, RateRule } from "../../mortgage/programs";

const input = "mt-1 block w-full rounded-lg border border-[#dbc7d0] bg-white px-3 py-2 text-sm";
const button = "rounded-lg border border-[#caa6b4] px-3 py-2 text-sm font-semibold text-[#781e38] disabled:opacity-50";
const primary = "rounded-lg bg-[#781e38] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const blankTariff = (): MortgageTariff => ({ minDown: 30, construction: { base: 0 }, registered: { base: 0 } });
const showNumber = (value: number | null | undefined) => value == null || !Number.isFinite(value) ? "" : String(value);
type Income = "confirmed" | "self-employed" | "unverified";
const incomes: [Income, string][] = [["confirmed", "Подтверждённый"], ["self-employed", "Самозанятый"], ["unverified", "Без подтверждения"]];
function IncomeFields({ value, onChange }: { value?: Income[]; onChange: (next: Income[] | undefined) => void }) {
  const selected = value ?? incomes.map(([key]) => key);
  return <fieldset className="space-y-1 text-sm"><legend className="font-semibold">Тип дохода</legend>
    {incomes.map(([key, label]) => <label key={key} className="mr-3 inline-flex items-center gap-1">
      <input type="checkbox" checked={selected.includes(key)} onChange={(event) => {
        const next = event.target.checked ? [...selected, key] : selected.filter((item) => item !== key);
        if (next.length) onChange(next.length === incomes.length ? undefined : next);
      }} />{label}</label>)}
  </fieldset>;
}

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url; link.download = name; link.click();
  URL.revokeObjectURL(url);
}

export default function MortgageSettingsEditor() {
  const {language}=useSiteLanguage();
  const t=(ru:string,uz:string,en:string)=>siteText(language,ru,uz,en);
  const [access, setAccess] = useState<"loading" | "denied" | "ready" | "unavailable">("loading");
  const [settings, setSettings] = useState<MortgageSettings>(defaultMortgageSettings);
  const [revision, setRevision] = useState<number | null>(null);
  const [selected, setSelected] = useState(0);
  const [preview, setPreview] = useState<MortgageProgram[]>([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [jsonText, setJsonText] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!active) return;
        if (user?.app_metadata?.aga_moderator !== true) { setAccess("denied"); return; }
        const { data, error } = await supabase.from("mortgage_settings").select("settings,revision").eq("id", 1).maybeSingle();
        if (!active) return;
        if (error || (data && !validSettings(data.settings))) { setAccess("unavailable"); return; }
        if (data) { setSettings(upgradeMortgageSettings(data.settings)); setRevision(data.revision); }
        setAccess("ready");
      } catch { if (active) setAccess("unavailable"); }
    }
    void load();
    return () => { active = false; };
  }, []);

  const program = settings.programs[selected];
  function replaceProgram(next: MortgageProgram) {
    setSettings((current) => ({ ...current, programs: current.programs.map((item, index) => index === selected ? next : item) }));
  }
  function change(fields: Partial<MortgageProgram>) {
    if (program) replaceProgram({ ...program, checkedAt: undefined, ...fields });
  }
  function changeTariff(index: number, fields: Partial<MortgageTariff>) {
    if (program) change({ tariffs: program.tariffs.map((item, i) => i === index ? { ...item, ...fields } : item) });
  }
  function changeRate(index: number, phase: "construction" | "registered", rule: RateRule) {
    changeTariff(index, { [phase]: rule });
  }
  function addProgram() {
    const next: MortgageProgram = {
      id: "program-" + crypto.randomUUID().slice(0, 8), bank: "", name: "", kind: "housing",
      maxLoan: null, maxMonths: null, tariffs: [blankTariff()],
    };
    setSelected(settings.programs.length);
    setSettings((current) => ({ ...current, programs: [...current.programs, next] }));
    setJsonOpen(false); setNotice("Заполните новую программу и сохраните изменения.");
  }
  function removeProgram() {
    if (!program || settings.programs.length <= 1 || !window.confirm("Удалить эту программу из списка? Изменение вступит в силу после сохранения.")) return;
    setSettings((current) => ({ ...current, programs: current.programs.filter((_, i) => i !== selected) }));
    setSelected(Math.max(0, selected - 1)); setJsonOpen(false);
  }
  async function readFile(file: File) {
    setPreview([]); setNotice(""); setBusy(true);
    try { setPreview(await importMortgageFile(file, settings.sheetDate)); setNotice("Проверьте список перед добавлением."); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Не удалось прочитать файл."); }
    finally { setBusy(false); }
  }
  function applyImport() {
    const merged = [...settings.programs];
    for (const item of preview) {
      const index = merged.findIndex((existing) => existing.id === item.id);
      if (index < 0) merged.push(item); else {
        const {hidden,market,partnerId,sponsored} = merged[index];
        merged[index] = {hidden,market,partnerId,sponsored,...item,checkedAt:undefined};
      }
    }
    if (merged.length > 500) { setNotice("В списке может быть до 500 программ."); return; }
    setSettings({ ...settings, programs: merged }); setSelected(merged.findIndex((p) => p.id === preview[0]?.id));
    setPreview([]); setJsonOpen(false); setNotice("Данные добавлены в черновик. Проверьте их и сохраните для калькулятора.");
  }
  async function publish() {
    if (!validSettings(settings)) { setNotice("Проверьте названия, уникальные ID, дату, ставки, сроки и суммы всех программ."); return; }
    setBusy(true); setNotice("");
    try {
      const result = revision === null
        ? await supabase.from("mortgage_settings").insert({ id: 1, settings }).select("revision").single()
        : await supabase.from("mortgage_settings").update({ settings }).eq("id", 1).eq("revision", revision).select("revision").maybeSingle();
      if (result.error || !result.data) {
        setNotice("Не удалось сохранить. Возможно, условия уже изменил другой администратор. Обновите страницу и проверьте данные.");
        return;
      }
      setRevision(result.data.revision);
      setNotice("Условия сохранены. Калькулятор использует обновлённые программы.");
    } catch { setNotice("Не удалось сохранить. Проверьте соединение."); }
    finally { setBusy(false); }
  }
  function applyJson() {
    try {
      const next: unknown = JSON.parse(jsonText);
      if (!validMortgageProgram(next)) throw new Error();
      replaceProgram({...next,checkedAt:undefined}); setJsonOpen(false); setNotice("Программа обновлена в черновике.");
    } catch { setNotice("JSON программы некорректен. Проверьте поля и ставки."); }
  }

  return <main className="min-h-screen bg-[#faf7f7] px-4 py-8 text-[#25171d]">
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap gap-4 text-sm text-[#781e38]">
        <Link href="/account" className="underline">← Личный кабинет</Link>
        <Link href="/mortgage" className="underline">Открыть калькулятор</Link>
      </div>
      <div><p className="text-sm font-bold tracking-wider text-[#781e38]">A.G.A. Estate</p><h1 className="text-3xl font-bold">Условия банков</h1></div>
      {access === "loading" && <p>Загрузка…</p>}
      {access === "denied" && <p>Войдите в личный кабинет с правом администратора.</p>}
      {access === "unavailable" && <p role="alert">Раздел базы ещё не подключён или недоступен. Данные калькулятора сохранены в прежнем виде.</p>}
      {access === "ready" && <>
        <section className="space-y-3 rounded-2xl border border-[#eadde1] bg-white p-5">
          <h2 className="text-xl font-semibold">Загрузка таблицы</h2>
          <p className="text-sm text-[#6c525d]">Загрузите XLSX, CSV по шаблону или JSON до 5 МБ. Первая вкладка Excel должна содержать заголовки из шаблона. Программы с одинаковым ID будут заменены после добавления в черновик.</p>
          <div className="flex flex-wrap gap-2">
            <button className={button} onClick={() => download("mortgage-template.csv", templateCsv, "text/csv;charset=utf-8")}>Скачать шаблон CSV для Excel</button>
            <button className={button} onClick={() => download("mortgage-programs.json", JSON.stringify(settings, null, 2), "application/json")}>Скачать текущие условия JSON</button>
          </div>
          <label className="block text-sm font-semibold">Выбрать файл
            <input type="file" accept=".xlsx,.csv,.json" disabled={busy} className={input}
              onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void readFile(file); }} />
          </label>
          {preview.length > 0 && <div className="space-y-2 rounded-lg bg-[#faf3f6] p-3">
            <p className="font-semibold">Найдено программ: {preview.length}</p>
            <ul className="max-h-40 overflow-y-auto text-sm">{preview.map((item) => <li key={item.id}>{item.bank} · {item.name} · {item.id}</li>)}</ul>
            <button className={primary} onClick={applyImport}>Добавить в черновик</button>{" "}
            <button className={button} onClick={() => setPreview([])}>Отменить загрузку</button>
          </div>}
        </section>
        <section className="space-y-4 rounded-2xl border border-[#eadde1] bg-white p-5">
          <h2 className="text-xl font-semibold">Программы и ставки</h2>
          <label className="block text-sm">Дата обновления условий
            <input type="date" className={input} value={settings.sheetDate} onChange={(e) => setSettings({ ...settings, sheetDate: e.target.value })} />
          </label>
          <label className="block text-sm">Программа
            <select className={input} value={selected} onChange={(e) => { setSelected(Number(e.target.value)); setJsonOpen(false); }}>
              {settings.programs.map((item, i) => <option key={i} value={i}>{item.bank || "Новый банк"} · {item.name || "Новая программа"}</option>)}
            </select>
          </label>
          <button className={button} onClick={addProgram} disabled={settings.programs.length >= 500}>Добавить программу</button>
          {program && <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {([["id", "ID (латиница, цифры, дефис)"], ["bank", "Банк"], ["name", "Название программы"], ["developer", "Застройщик"], ["source", "Ссылка на условия банка"]] as const).map(([key, label]) =>
                <label key={key} className="text-sm">{label}<input className={input} value={program[key] ?? ""} onChange={(e) => change({ [key]: e.target.value || (key === "developer" || key === "source" ? undefined : "") })} /></label>)}
              <label className="text-sm">Тип объекта
                <select className={input} value={program.kind} onChange={(e) => change({ kind: e.target.value as MortgageProgram["kind"] })}>
                  <option value="housing">Жильё</option><option value="parking">Паркинг и кладовые</option><option value="commercial">Коммерция</option>
                </select>
              </label>
              <label className="text-sm">Максимальный кредит, сум
                <input type="number" min="1" className={input} value={showNumber(program.maxLoan)} onChange={(e) => change({ maxLoan: e.target.value ? Number(e.target.value) : null })} />
              </label>
              <label className="text-sm">Максимальный срок, месяцев
                <input type="number" min="1" step="1" className={input} value={showNumber(program.maxMonths)} onChange={(e) => change({ maxMonths: e.target.value ? Number(e.target.value) : null })} />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">Минимальный срок, месяцев
                <input type="number" min="1" step="1" className={input} value={showNumber(program.minMonths)} onChange={(e) => change({ minMonths: e.target.value ? Number(e.target.value) : undefined })} />
              </label>
              <label className="text-sm">Акция до
                <input type="date" className={input} value={program.validUntil ?? ""} onChange={(e) => change({ validUntil: e.target.value || undefined })} />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!program.termBands} onChange={(e) => change({ termBands: e.target.checked })} /> Тариф действует до указанного срока</label>
            <div className="grid gap-3 rounded-xl bg-[#faf3f6] p-4 sm:grid-cols-2">
              <label>{t("ПСК по данным банка, % годовых","Bank kreditining to‘liq qiymati, yillik %","Bank-disclosed APR, %")}<input className={input} type="number" step="any" min="0" value={program.apr ?? ""} onChange={e=>change({apr:e.target.value ? Number(e.target.value) : undefined})}/></label>
              <label>{t("Рынок","Bozor","Market")}<select className={input} value={program.market ?? ""} onChange={e=>change({market: (e.target.value || undefined) as MortgageProgram["market"]})}>
                <option value="">{t("Уточнить","Aniqlang","Check")}</option><option value="primary">{t("Первичный","Birlamchi","Primary")}</option><option value="secondary">{t("Вторичный","Ikkilamchi","Secondary")}</option><option value="both">{t("Оба рынка","Ikkala bozor","Both markets")}</option>
              </select></label>
              <label>{t("Государственная субсидия","Davlat subsidiyasi","State subsidy")}<select className={input} value={String(program.subsidy ?? "")} onChange={e=>change({subsidy:e.target.value === "" ? undefined : e.target.value === "true"})}>
                <option value="">{t("Уточнить","Aniqlang","Check")}</option><option value="true">{t("Возможна","Mumkin","Possible")}</option><option value="false">{t("Нет","Yo‘q","No")}</option>
              </select></label>
              {(["fees","insurance"] as const).map(k=><label key={k}>{k==="fees"?t("Комиссии","Komissiya","Fees"):t("Страхование","Sug‘urta","Insurance")} {t("за весь срок, сум","butun muddat uchun, so‘m","over full term, UZS")}
                <input className={input} type="number" min="0" placeholder={t("Уточнить","Aniqlang","Check")} value={program[k] ?? ""} onChange={e=>change({[k]: e.target.value ? Number(e.target.value) : undefined})}/>
              </label>)}
              <label><input type="checkbox" checked={!!program.hidden} onChange={e=>change({hidden:e.target.checked})}/> {t("Скрыть из сравнения","Taqqoslashdan yashirish","Hide from comparison")}</label>
              <button type="button" className={button} disabled={!program.source} onClick={()=>change({checkedAt:new Date(Date.now()+18000000).toISOString().slice(0,10)})}>{t("Условия сверены с источником","Manba bilan tekshirildi","Mark terms as reviewed")} {program.checkedAt}</button>
              <p className="text-sm sm:col-span-2">{t("Для переменных расходов оставьте поле пустым. Ноль означает подтверждённое отсутствие расходов. После изменения условий проверьте их снова перед сохранением.","O‘zgaruvchan xarajatni bo‘sh qoldiring. Nol xarajat yo‘qligini tasdiqlaydi. Tahrirdan so‘ng qayta tekshiring.","Leave variable costs blank. Zero means confirmed free. Review terms again after editing.")}</p>
            </div>
            <IncomeFields value={program.incomeTypes} onChange={(incomeTypes) => change({ incomeTypes })} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!program.archived} onChange={(e) => change({ archived: e.target.checked })} /> Архивная программа</label>
            {program.tariffs.map((tariff, i) => <fieldset key={i} className="space-y-3 rounded-xl border border-[#eadde1] p-3">
              <legend className="px-1 text-sm font-semibold">Тариф {i + 1}</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm">Первый взнос, %
                  <input type="number" min="0" max="99.99" step="0.01" className={input} value={showNumber(tariff.minDown)}
                    onChange={(e) => changeTariff(i, { minDown: e.target.value ? Number(e.target.value) : NaN })} />
                </label>
                <label className="text-sm">Срок тарифа, месяцев
                  <input type="number" min="1" className={input} value={showNumber(tariff.months)}
                    onChange={(e) => changeTariff(i, { months: e.target.value ? Number(e.target.value) : undefined })} />
                </label>
                {(["construction", "registered"] as const).map((phase) =>
                  <RateField key={phase} label={phase === "construction" ? "Ставка до кадастра" : "Ставка после кадастра"}
                    rule={tariff[phase]} onChange={(rule) => changeRate(i, phase, rule)} />)}
              </div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!tariff.minDownExclusive} onChange={(e) => changeTariff(i, { minDownExclusive: e.target.checked })} /> Взнос строго больше указанного</label>
              <IncomeFields value={tariff.incomeTypes} onChange={(incomeTypes) => changeTariff(i, { incomeTypes })} />
              {program.tariffs.length > 1 && <button className={button} onClick={() => change({ tariffs: program.tariffs.filter((_, n) => n !== i) })}>Удалить тариф</button>}
            </fieldset>)}
            <div className="flex flex-wrap gap-2">
              <button className={button} onClick={() => change({ tariffs: [...program.tariffs, blankTariff()] })}>Добавить тариф</button>
              <button className={button} onClick={() => { setJsonText(JSON.stringify(program, null, 2)); setJsonOpen(!jsonOpen); }}>Расширенные условия JSON</button>
              <button className={button} disabled={settings.programs.length <= 1} onClick={removeProgram}>Удалить программу</button>
            </div>
            {jsonOpen && <div className="space-y-2">
              <p className="text-sm">Для порогов, ставок ЦБ и дополнительных требований можно изменить полную структуру программы.</p>
              <textarea className={input + " min-h-72 font-mono"} value={jsonText} onChange={(e) => setJsonText(e.target.value)} />
              <button className={button} onClick={applyJson}>Применить JSON к программе</button>
            </div>}
          </div>}
        </section>
        <button className={primary} disabled={busy} onClick={() => void publish()}>{busy ? "Сохраняю…" : "Сохранить условия для калькулятора"}</button>
      </>}
      {notice && <p role="status" className="rounded-xl bg-[#f3e7ec] p-3 text-sm">{notice}</p>}
    </div>
  </main>;
}

function RateField({ label, rule, onChange }: { label: string; rule: RateRule; onChange: (rule: RateRule) => void }) {
  const mode = typeof rule.base === "number" ? "fixed" : rule.base;
  return <div className="text-sm">
    <label className="block">{label}
      <select className={input} value={mode} onChange={(e) => onChange({ ...rule, base: e.target.value === "fixed" ? 0 : e.target.value as RateRule["base"] })}>
        <option value="fixed">Фиксированная, %</option>
        <option value="cbu+2.5">Ставка ЦБ + 2,5</option>
        <option value="refinance">Ставка рефинансирования</option>
      </select>
    </label>
    {typeof rule.base === "number" && <input aria-label={label + ", %"} type="number" min="0" step="0.01" className={input}
      value={showNumber(rule.base)} onChange={(e) => onChange({ ...rule, base: e.target.value ? Number(e.target.value) : NaN })} />}
  </div>;
}
