"use client";
import { useState, useEffect, type FormEvent } from "react";
import { useSiteLanguage } from "../components/SiteLanguage";
import { siteText } from "../lib/site-language";
import { supabase } from "../lib/supabase";

type Plan = {
  code: string;
  price: number;
  slots: number;
  enabled: boolean;
  days: number;
  hours: number;
  cap: number;
};
type Order = {
  id: string;
  provider: string;
  state: string;
  amount: number;
  owner_id: string;
};
type Promotion = {
  id: string;
  property_id: string;
  plan: string;
  ends_at: string;
  pinned: boolean;
  cost: number;
  cap: number;
  impressions: number;
};
type Data = {
  balance?: { cash: number; bonus: number };
  plans: Plan[];
  orders: Order[];
  payments: Order[];
  enabled: boolean;
  revenue: number;
  promotions: Promotion[];
  jobs: { property_id: string; promotion_id: string }[];
  listings: {
    id: string;
    title: string;
    favorites: number;
    stats: { kind: string; total: number; before: number; after: number }[];
  }[];
  settings: { config: Record<string, string | number>; enabled: boolean };
  codes: { code: string; remaining: number; bonus: number }[];
  audit: { action: string; actor: string; created_at: string }[];
  ledger: {
    id: number;
    kind: string;
    reference: string;
    cash: number;
    bonus: number;
    created_at: string;
  }[];
};
type Result = { result: Data; uid: string; flags: Record<string, boolean> };
const labels: Record<string, string[]> = {
  top: ["Количество лидеров", "Yetakchilar soni", "Leader count"],
  minPeers: ["Минимум аналогов", "Eng kam analoglar", "Minimum peers"],
  maxAge: ["Возраст, дней до", "Yoshi, kun", "Maximum age in days"],
  district: ["Район", "Tuman", "District"],
  exclude: [
    "Исключить через запятую",
    "Istisnolar, vergul bilan",
    "Exclude, comma-separated",
  ],
  minPrice: ["Цена от", "Narxdan", "Price from"],
  maxPrice: ["Цена до", "Narxgacha", "Price to"],
  minArea: ["Площадь от", "Maydondan", "Area from"],
  maxArea: ["Площадь до", "Maydongacha", "Area to"],
  rooms: ["Комнаты", "Xonalar", "Rooms"],
  minFloor: ["Этаж от", "Qavatdan", "Floor from"],
  maxFloor: ["Этаж до", "Qavatgacha", "Floor to"],
  condition: ["Ремонт", "Ta’mir", "Condition"],
  category: ["Тип", "Tur", "Property type"],
  apartment: ["Квартира", "Kvartira", "Apartment"],
  house: ["Дом", "Uy", "House"],
  newbuild: ["Новостройка", "Yangi bino", "New build"],
  commercial: ["Коммерческая", "Tijorat", "Commercial"],
  sale: ["Продажа", "Sotuv", "Sale"],
  rent: ["Аренда", "Ijara", "Rent"],
  deal: ["Сделка", "Bitim", "Deal"],
  minDrop: ["Снижение от %", "Pasayish %", "Min price drop %"],
  maxUnit: ["USD/м² до", "Maks. USD/m²", "Maximum USD/m²"],
  discount: ["Ниже медианы от %", "Medianadan past %", "Min discount %"],
  areaTolerance: ["Разница площади %", "Maydon farqi %", "Area tolerance %"],
  adEvery: ["Интервал рекламы", "Reklama oralig‘i", "Ad interval"],
  price: ["Цена UZS", "Narx UZS", "Price UZS"],
  days: ["Дни", "Kunlar", "Days"],
  hours: ["Шаг, ч", "Oraliq, soat", "Interval, h"],
  slots: ["Объекты", "Obyektlar", "Listings"],
  cap: ["Лимит показов", "Ko‘rish chegarasi", "Impression cap"],
  impression: ["Показы", "Ko‘rsatish", "Impressions"],
  view: ["Просмотры", "Ko‘rishlar", "Views"],
  phone: ["Телефон", "Telefon", "Phone"],
  telegram: ["Telegram", "Telegram", "Telegram"],
  inquiry: ["Обращения", "Murojaatlar", "Inquiries"],
  topup: ["Пополнение", "To‘ldirish", "Top-up"],
  bonus: ["Бонус", "Bonus", "Bonus"],
  purchase: ["Продвижение", "Reklama", "Promotion"],
  refund: ["Возврат", "Qaytarish", "Refund"],
  promo: ["Промокод", "Promokod", "Promo code"],
  paid: ["Оплачен", "To‘langan", "Paid"],
  pending: ["Ожидание", "Kutilmoqda", "Pending"],
  prepared: ["Подготовлен", "Tayyor", "Prepared"],
  cancelled: ["Отменён", "Bekor qilingan", "Cancelled"],
  refunded: ["Возвращён", "Qaytarilgan", "Refunded"],
};
async function api(op: string, args: object = {}) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw Error("auth");
  const r = await fetch("/api/market", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + data.session.access_token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ op, args }),
  });
  if (r.status === 403) throw Error("auth");
  const response = await r.json();
  if (!r.ok) throw Error(response.code);
  return response;
}
const grid = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3";
const box = "rounded-2xl bg-white p-5 shadow-sm space-y-4";
const money = (x: number) => x.toLocaleString("ru-RU") + " UZS";
const date = (value: string) =>
  new Date(value).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent" });
export default function Panel({
  admin = false,
  orderId,
}: {
  admin?: boolean;
  orderId?: string;
}) {
  const { language: l } = useSiteLanguage();
  const t = (ru: string, uz: string, en: string) => siteText(l, ru, uz, en);
  const label = (key: string) =>
    labels[key]?.[{ RU: 0, UZ: 1, EN: 2 }[l]] ?? key;
  const [data, set] = useState<Result>(),
    [message, msg] = useState(""),
    [busy, lock] = useState(false),
    [selected, choose] = useState<string[]>([]);
  const [now] = useState(() => Date.now());
  const mode = admin ? "admin" : "wallet";
  useEffect(() => {
    let active = true;
    api(mode)
      .then((d) => {
        if (active) set(d);
      })
      .catch(() => {
        if (active) msg("auth");
      });
    return () => {
      active = false;
    };
  }, [mode]);
  const d = data?.result,
    f = data?.flags;
  const save = t("Сохранить", "Saqlash", "Save"),
    enable = t("Включить", "Yoqish", "Enable");
  async function act(op: string, args: Record<string, unknown>) {
    if (busy) return;
    lock(true);
    msg("");
    try {
      const request = crypto.randomUUID();
      const reply = await api(op, { ...args, request });
      if (op === "order") {
        window.location.assign(
          "/account/wallet/checkout/" + encodeURIComponent(reply.result.id),
        );
        return;
      }
      set(await api(mode));
      msg("ok");
    } catch (e) {
      msg(e instanceof Error ? e.message : "error");
    } finally {
      lock(false);
    }
  }
  function submit(op: string) {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const args = Object.fromEntries(new FormData(e.currentTarget));
      void act(op, args);
    };
  }
  const uid = t("ID пользователя", "Foydalanuvchi ID", "User ID");
  function numberInput(name: string, max: number, min = 1) {
    return (
      <input
        name={name}
        type="number"
        min={min}
        max={max}
        placeholder={
          name === "amount"
            ? t("Сумма", "Miqdor", "Amount")
            : name === "remaining"
              ? t("Количество", "Soni", "Uses")
              : label(name)
        }
        required
      />
    );
  }
  const notification =
    message === "auth"
      ? t(
          "Войдите в аккаунт с правами доступа",
          "Hisobga kiring",
          "Sign in with an authorized account",
        )
      : message === "ok"
        ? t("Сохранено", "Saqlandi", "Saved")
        : message === "insufficient"
          ? t(
              "Недостаточно средств",
              "Mablag‘ yetarli emas",
              "Insufficient balance",
            )
          : message
            ? t(
                "Операция не выполнена. Проверьте настройки и историю.",
                "Amal bajarilmadi. Tarixni tekshiring.",
                "Operation failed. Check settings and history.",
              )
            : "";
  return (
    <main className="min-h-screen bg-[#f9f5f3] px-4 py-8 text-[#381a27]">
      <div className="mx-auto max-w-5xl space-y-5 break-words [&_button]:rounded-xl [&_button]:bg-[#751f3d] [&_button]:px-4 [&_button]:py-3 [&_button]:text-sm [&_button]:text-white [&_button:disabled]:opacity-40 [&_h2]:text-xl [&_h2]:font-semibold [&_input]:max-w-full [&_input]:rounded-lg [&_input]:border [&_input]:p-2 [&_label]:grid [&_label]:gap-1 [&_label]:text-sm [&_select]:rounded-xl [&_select]:border [&_select]:p-2">
        <h1 className="text-3xl font-semibold">
          {admin
            ? t(
                "Реклама и монетизация",
                "Reklama va monetizatsiya",
                "Ads and monetization",
              )
            : t(
                "Кошелёк и продвижение",
                "Hamyon va reklama",
                "Wallet and promotion",
              )}
        </h1>
        <p className="rounded-xl bg-amber-100 p-3">
          {t(
            "Тестовый режим. Реальные платежи отключены.",
            "Sinov rejimi. Haqiqiy to‘lovlar o‘chirilgan.",
            "Sandbox. Real payments are disabled.",
          )}
        </p>
        {notification && (
          <p
            role="status"
            className="sticky top-24 z-10 rounded-xl bg-stone-800 p-3 text-white"
          >
            {notification}
          </p>
        )}
        {d && f && (
          <fieldset disabled={busy} className="min-w-0 space-y-5">
            {admin ? PanelAdmin() : PanelWallet()}
          </fieldset>
        )}
      </div>
    </main>
  );
  function PanelAdmin() {
    if (!d || !f) return null;
    return (
      <>
        <form
          className={box}
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const config = Object.fromEntries(
              Object.entries(d.settings.config).map(([k, v]) => [
                k,
                typeof v === "number" ? Number(form.get(k)) : form.get(k),
              ]),
            );
            void act("configure", { config, enabled: form.has("enabled") });
          }}
        >
          <h2>
            {t("Лидеры предложений", "Eng yaxshi takliflar", "Best deals")}
          </h2>
          <p>
            {t(
              "0 в фильтре означает без ограничений. Стоимость в USD.",
              "0 — cheklovsiz. Narx USD.",
              "0 removes the filter. Prices in USD.",
            )}
          </p>
          <div className={grid}>
            {Object.entries(d.settings.config).map(([k, v]) => (
              <label key={k}>
                {label(k)}
                {["category", "deal"].includes(k) ? (
                  <select name={k} defaultValue={v}>
                    {[
                      "",
                      ...(k === "category"
                        ? ["apartment", "house", "newbuild", "commercial"]
                        : ["sale", "rent"]),
                    ].map((x) => (
                      <option key={x} value={x}>
                        {x ? label(x) : "—"}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    name={k}
                    type={typeof v === "number" ? "number" : "text"}
                    min="0"
                    required={typeof v === "number"}
                    defaultValue={v}
                  />
                )}
              </label>
            ))}
          </div>
          <label>
            <span>
              <input
                type="checkbox"
                name="enabled"
                defaultChecked={d.settings.enabled}
              />{" "}
              {enable} ·{" "}
              {t("Платные услуги", "Pullik xizmatlar", "Paid services")}
            </span>
          </label>
          <button>{save}</button>
        </form>
        {f.ads && (
          <section className={box}>
            <h2>{t("Тарифы", "Tariflar", "Plans")}</h2>
            {d.plans.map((p) => (
              <details key={p.code}>
                <summary className="cursor-pointer py-2">
                  {p.code} · {money(p.price)} · {p.enabled ? "✓" : "–"}
                </summary>
                <form
                  className={grid}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    void act("plan", {
                      ...Object.fromEntries(fd),
                      code: p.code,
                      enabled: fd.has("enabled"),
                    });
                  }}
                >
                  {(["price", "days", "hours", "slots", "cap"] as const).map(
                    (k) => (
                      <label key={k}>
                        {label(k)}
                        <input
                          type="number"
                          name={k}
                          min="0"
                          defaultValue={p[k]}
                          required
                        />
                      </label>
                    ),
                  )}
                  <label>
                    <span>
                      <input
                        type="checkbox"
                        name="enabled"
                        defaultChecked={p.enabled}
                      />{" "}
                      {enable}
                    </span>
                  </label>
                  <button>{save}</button>
                </form>
              </details>
            ))}
            <form
              className={grid}
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                void act("grant", {
                  ids: [fd.get("id")],
                  plan: fd.get("plan"),
                });
              }}
            >
              <input name="id" placeholder="ID" required />
              <select name="plan">
                <option>TOP</option>
                <option>VIP</option>
                <option>PREMIUM</option>
              </select>
              <button>
                {t(
                  "Назначить бесплатно",
                  "Bepul berish",
                  "Grant free placement",
                )}
              </button>
            </form>
            {d.promotions?.map((p) => (
              <p key={p.id}>
                {p.property_id} · {p.plan}{" "}
                <button
                  onClick={() => act("pin", { id: p.id, pinned: !p.pinned })}
                >
                  {p.pinned
                    ? t("Открепить", "Ajratish", "Unpin")
                    : t("Закрепить", "Mahkamlash", "Pin")}
                </button>
              </p>
            ))}
            {d.jobs?.map((j) => (
              <p key={j.promotion_id}>
                SOCIAL BOOST · {j.property_id}{" "}
                <button onClick={() => act("done", { id: j.promotion_id })}>
                  {t("Отметить выполненным", "Bajarildi", "Mark complete")}
                </button>
              </p>
            ))}
          </section>
        )}
        {f.wallet && (
          <section className={box}>
            <h2>
              {t(
                "Бонусы и промокоды",
                "Bonuslar va promokodlar",
                "Bonuses and codes",
              )}
            </h2>
            <form onSubmit={submit("bonus")} className={grid}>
              <input name="owner" placeholder={uid} required />
              {numberInput("amount", 10000000)}
              <button>
                {t("Начислить бонус", "Bonus berish", "Grant bonus")}
              </button>
            </form>
            <form onSubmit={submit("code")} className={grid}>
              <input name="code" placeholder="CODE" required />
              {numberInput("bonus", 10000000)}
              {numberInput("remaining", 1000000, 0)}
              <input type="date" name="expires_at" required />
              <button>{save}</button>
            </form>
            {d.codes?.map((c) => (
              <p key={c.code}>
                {c.code} · {money(c.bonus)} × {c.remaining}
              </p>
            ))}
            <h2>
              {t("Выручка", "Daromad", "Revenue")} · {money(d.revenue)}
            </h2>
            {d.payments?.map((o) => (
              <div key={o.id}>
                {dateOrder(o)}{" "}
                {o.state === "paid" && (
                  <button
                    onClick={() => {
                      if (
                        confirm(label("refund") + " " + money(o.amount) + "?")
                      )
                        void act("refund", { id: o.id });
                    }}
                  >
                    {label("refund")}
                  </button>
                )}
              </div>
            ))}
          </section>
        )}
        <section className={box}>
          <h2>{t("Журнал действий", "Amallar tarixi", "Audit log")}</h2>
          {d.audit?.map((a, i) => (
            <p key={i}>
              {date(a.created_at)} · {a.action} · {a.actor}
            </p>
          ))}
        </section>
      </>
    );
  }
  function dateOrder(o: Order) {
    return (
      <p>
        {o.provider} · {money(o.amount)} · {label(o.state)} · {o.id}
      </p>
    );
  }
  function PanelWallet() {
    if (!d || !f) return null;
    if (orderId) {
      const order = d.orders?.find((o) => o.id === orderId);
      return (
        <section className={box}>
          <h2>
            {t("Проверка заказа", "Buyurtmani tekshirish", "Review order")}
          </h2>
          {order
            ? dateOrder(order)
            : t(
                "Заказ недоступен",
                "Buyurtma mavjud emas",
                "Order unavailable",
              )}
          {order?.state === "pending" && (
            <button
              onClick={() =>
                act("simulate", { id: order.id, provider: order.provider })
              }
            >
              {t("Имитировать оплату", "Sinov to‘lovi", "Simulate payment")}
            </button>
          )}
          <a className="block underline" href="/account/wallet">
            {t("В кошелёк", "Hamyonga", "Back to wallet")}
          </a>
        </section>
      );
    }
    return (
      <>
        <section className="rounded-2xl bg-[#511329] p-6 text-white">
          <p>{t("Доступно", "Mavjud", "Available")}</p>
          <strong className="text-4xl text-[#ffe5ab]">
            {money(d.balance?.cash || 0)}
          </strong>
          <p className="my-3">
            {label("bonus")} · {money(d.balance?.bonus || 0)}
          </p>
          <small>
            {uid} · {data?.uid}
          </small>
        </section>
        {(f.payme || f.click) && (
          <section className={box}>
            <h2>{label("topup")}</h2>
            <form className={grid} onSubmit={submit("order")}>
              <select name="provider">
                {f.payme && <option value="payme">Payme</option>}
                {f.click && <option value="click">Click</option>}
              </select>
              <label>UZS {numberInput("amount", 10000000, 1000)}</label>
              <button>
                {t("Создать заказ", "Buyurtma yaratish", "Create order")}
              </button>
            </form>
            {d.orders?.map((o) => (
              <div key={o.id}>
                {dateOrder(o)}
                {o.state === "pending" && (
                  <a
                    className="underline"
                    href={"/account/wallet/checkout/" + o.id}
                  >
                    {t("Открыть заказ", "Buyurtmani ochish", "Open order")}
                  </a>
                )}
              </div>
            ))}
          </section>
        )}
        <form className={box} onSubmit={submit("redeem")}>
          <h2>{label("promo")}</h2>
          <input name="code" placeholder="CODE" required />{" "}
          <button>{t("Применить", "Qo‘llash", "Apply")}</button>
        </form>
        {f.ads && (
          <section className={box}>
            <h2>{t("Мои объявления", "E’lonlarim", "My listings")}</h2>
            {d.listings?.map((p) => (
              <div key={p.id} className="border-t py-3">
                <label>
                  <span>
                    <input
                      type="checkbox"
                      checked={selected.includes(p.id)}
                      onChange={() =>
                        choose(
                          selected.includes(p.id)
                            ? selected.filter((x) => x !== p.id)
                            : [...selected, p.id],
                        )
                      }
                    />{" "}
                    {p.title}
                  </span>
                </label>
                <p>
                  {t("В избранном", "Tanlangan", "Favorites")} · {p.favorites} ·{" "}
                  {t("Расходы", "Xarajat", "Spend")} ·{" "}
                  {money(
                    d.promotions
                      ?.filter((x) => x.property_id === p.id)
                      .reduce((a, b) => a + b.cost, 0) || 0,
                  )}
                </p>
                <p>
                  {t(
                    "Всего / 7 дней до / 7 дней после старта",
                    "Jami / 7 kun oldin / 7 kun keyin",
                    "Total / 7 days before / 7 days after",
                  )}
                </p>
                {["impression", "view", "phone", "telegram", "inquiry"].map(
                  (k) => {
                    const m = p.stats?.find((x) => x.kind === k);
                    return (
                      <p key={k}>
                        {label(k)} · {m?.total || 0} / {m?.before || 0} /{" "}
                        {m?.after || 0}
                      </p>
                    );
                  },
                )}
              </div>
            ))}
            {d.enabled && f.paid && (
              <div className={grid}>
                {d.plans?.map((p) => (
                  <button
                    key={p.code}
                    disabled={
                      !selected.length ||
                      selected.length >
                        (p.code === "BUSINESS_PACK" ? p.slots : 1)
                    }
                    onClick={() => {
                      if (confirm(p.code + " · " + money(p.price) + "?"))
                        void act("buy", {
                          plan: p.code,
                          price: p.price,
                          ids: selected,
                        });
                    }}
                  >
                    {p.code} · {money(p.price)} · {p.days}{" "}
                    {t("дн.", "kun", "days")}
                  </button>
                ))}
              </div>
            )}
            {d.promotions?.map((p) => {
              const left = Date.parse(p.ends_at) - now;
              return (
                <p key={p.id}>
                  {p.plan} · {p.property_id} · {date(p.ends_at)} ·{" "}
                  {left <= 0 || (p.cap > 0 && p.impressions >= p.cap)
                    ? t("Завершено", "Tugadi", "Ended")
                    : left < 86400000
                      ? t(
                          "Осталось менее суток",
                          "Bir kundan kam",
                          "Ends within 24 hours",
                        )
                      : t("Активно", "Faol", "Active")}
                </p>
              );
            })}
          </section>
        )}
        <section className={box}>
          <h2>{t("История операций", "Amallar tarixi", "Ledger")}</h2>
          {d.ledger?.map((r) => (
            <details key={r.id}>
              <summary>
                {date(r.created_at)} · {label(r.kind)} ·{" "}
                {money(r.cash + r.bonus)}
              </summary>
              <p>
                {t(
                  "Нефискальная квитанция",
                  "Nofiskal kvitansiya",
                  "Non-fiscal receipt",
                )}{" "}
                #{r.id} · {r.reference}
              </p>
              <p>
                {money(r.cash)} · {label("bonus")} {money(r.bonus)}
              </p>
            </details>
          ))}
        </section>
      </>
    );
  }
}
