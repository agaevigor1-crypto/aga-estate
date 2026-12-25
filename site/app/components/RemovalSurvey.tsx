"use client";

import { useState } from "react";
import { removalIssues, removalReasons } from "../lib/removal-survey";

export type RemovalAnswer = { reason: string; issues: string[]; comment: string };

export default function RemovalSurvey({ title, action, onConfirm, onCancel }: {
  title: string; action: string; onConfirm: (answer: RemovalAnswer) => void; onCancel: () => void;
}) {
  const [reason, setReason] = useState("");
  const [issues, setIssues] = useState<string[]>([]);
  const [comment, setComment] = useState("");

  return <div role="dialog" aria-modal="true" aria-label={action} className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-black/60 p-4">
    <div className="w-full max-w-md rounded-2xl bg-white p-5 text-[#28171e]">
      <p className="text-lg font-semibold">{action}: «{title}»</p>
      <fieldset className="mt-4"><legend className="font-semibold">Почему убираете?</legend>
        {Object.entries(removalReasons).map(([key, label]) => <label key={key} className="flex min-h-10 items-center gap-2">
          <input type="radio" name="removal-reason" checked={reason === key} onChange={() => setReason(key)} />{label}</label>)}
      </fieldset>
      <fieldset className="mt-3"><legend className="font-semibold">Что не понравилось?</legend>
        {Object.entries(removalIssues).map(([key, label]) => <label key={key} className="flex min-h-10 items-center gap-2">
          <input type="checkbox" checked={issues.includes(key)} onChange={(event) => setIssues(event.target.checked ? [...issues, key] : issues.filter((item) => item !== key))} />{label}</label>)}
      </fieldset>
      <textarea value={comment} onChange={(event) => setComment(event.target.value)} maxLength={500} rows={2}
        placeholder="Комментарий (необязательно)" className="mt-3 w-full rounded-xl border border-[#eadde1] p-3" />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button" onClick={onCancel} className="min-h-12 rounded-xl border border-[#eadde1]">Отмена</button>
        <button type="button" onClick={() => onConfirm({ reason, issues, comment })} className="min-h-12 rounded-xl bg-[#781e38] font-semibold text-white">{action}</button>
      </div>
    </div>
  </div>;
}
