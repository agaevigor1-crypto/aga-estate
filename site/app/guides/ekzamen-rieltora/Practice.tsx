"use client";

import { useState } from "react";
import { questions } from "./questions";

export default function Practice() {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const done = Object.keys(answers).length;
  const right = questions.filter(({ answer }, index) => answers[index] === answer).length;
  const needed = Math.ceil(questions.length * 0.7);
  return <>
    <p className="mt-3 font-semibold" aria-live="polite">Отвечено {done} из {questions.length}, верно {right}</p>
    <ol className="mt-4 space-y-4">
      {questions.map(({ text, options, answer, why }, index) => {
        const chosen = answers[index];
        const locked = chosen !== undefined;
        return <li key={text} className="rounded-2xl border border-[#e8dce0] bg-white p-5">
          <h3 className="font-bold leading-6">{index + 1}. {text}</h3>
          <div role="group" aria-label={text} className="mt-3 grid gap-2">
            {options.map((option, position) => <button key={option} type="button" disabled={locked} onClick={() => setAnswers((current) => ({ ...current, [index]: position }))}
              className={"min-h-12 rounded-xl border px-4 py-2 text-left " + (locked && position === answer ? "border-emerald-700 bg-emerald-50 font-semibold text-emerald-950" : locked && position === chosen ? "border-[#8b183a] bg-[#fcf0f3] text-[#751937]" : "border-[#dccbd2] text-[#3f2c34] enabled:hover:bg-[#faf4f6]")}>{option}</button>)}
          </div>
          {locked && <p role="status" className="mt-3 leading-7 text-[#59454d]"><strong>{chosen === answer ? "Верно." : "Неверно."}</strong> {why}</p>}
        </li>;
      })}
    </ol>
    {done === questions.length && <div role="status" className="mt-5 rounded-2xl bg-[#781e38] p-5 text-white">
      <p className="text-xl font-bold">{right >= needed ? "Порог 70% пройден" : "До порога 70% не хватило"}: {right} из {questions.length}</p>
      <button type="button" onClick={() => setAnswers({})} className="mt-3 min-h-12 rounded-xl bg-white px-5 font-semibold text-[#781e38]">Пройти ещё раз</button>
    </div>}
  </>;
}
