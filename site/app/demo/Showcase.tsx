"use client";
import Image from "next/image";
import { useState } from "react";
import { useSiteLanguage } from "../components/SiteLanguage";

const plans = [
  "BUMP",
  "AUTO BUMP",
  "TOP",
  "VIP",
  "PREMIUM",
  "TURBO",
  "SOCIAL BOOST",
  "BUSINESS PACK",
];
const prices = [10000, 30000, 50000, 90000, 120000, 150000, 200000, 300000];
const fmt = (x: number) => x.toLocaleString("ru-RU");
const panel = "rounded-3xl border border-[#e9ded5] bg-white p-5 shadow-sm";
const action =
  "rounded-full bg-[#741c39] px-5 py-3 text-sm font-semibold text-white hover:bg-[#551129]";
export default function Showcase() {
  const { language } = useSiteLanguage();
  const t = (ru: string, uz: string, en: string) =>
    language === "RU" ? ru : language === "UZ" ? uz : en;
  const [tab, select] = useState(0),
    [plan, pick] = useState(2),
    [amount, setAmount] = useState(100000),
    [provider, choose] = useState("Payme"),
    [limit, setLimit] = useState(5),
    [expanded, expand] = useState(-1);
  const tabs = [
    t("Каталог", "Katalog", "Catalog"),
    t("Продвижение", "Reklama", "Promotion"),
    t("Кошелёк", "Hamyon", "Wallet"),
    t("Аналитика", "Statistika", "Analytics"),
    t("Админка", "Boshqaruv", "Admin"),
  ];
  const names = [
    t("Юнусабад", "Yunusobod", "Yunusabad"),
    t("Мирабад", "Mirobod", "Mirabad"),
    t("Чиланзар", "Chilonzor", "Chilanzar"),
    t("Яккасарай", "Yakkasaroy", "Yakkasaray"),
    t("Мирзо-Улугбек", "Mirzo Ulug‘bek", "Mirzo Ulugbek"),
  ];
  const descriptions = [
    t("Разовое поднятие", "Bir marta ko‘tarish", "Single boost"),
    t("Поднятие каждый день", "Har kuni ko‘tarish", "Daily boost"),
    t("В начале ленты", "Ro‘yxat boshida", "Priority placement"),
    t("На главной странице", "Bosh sahifada", "Homepage"),
    t("Крупная карточка", "Katta kartochka", "Large card"),
    t(
      "VIP, крупная карточка и поднятия",
      "VIP, katta kartochka va ko‘tarish",
      "VIP, large card and boosts",
    ),
    t("Публикация в соцсетях", "Ijtimoiy tarmoqlar", "Social media"),
    t("До пяти объявлений", "Beshtagacha e’lon", "Up to five listings"),
  ];
  const example = t("Пример", "Misol", "Example");
  return (
    <main className="min-h-screen bg-[#faf7f4] px-4 py-6 text-[#351622]">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#e2cc99] bg-[#fff5dc] p-4 text-sm">
          <strong className="uppercase tracking-wider">
            {t("В разработке", "Ishlab chiqilmoqda", "In development")}
          </strong>
          {t(
            "Примеры объявлений и тарифов. Оплата и публикация отключены.",
            "Namunaviy e’lonlar va tariflar. To‘lov va nashr o‘chirilgan.",
            "Sample listings and rates. Payments and publishing are disabled.",
          )}
        </div>
        <nav className="flex flex-wrap gap-1.5">
          {tabs.map((x, i) => (
            <button
              type="button"
              key={i}
              aria-pressed={tab === i}
              onClick={() => select(i)}
              className={
                tab === i
                  ? action
                  : "rounded-full border border-[#ddcfc8] bg-white px-4 py-2 text-sm"
              }
            >
              {x}
            </button>
          ))}
        </nav>
        {tab === 0 ? (
          <>
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold sm:text-3xl">
                {t("Лидеры предложений", "Eng yaxshi takliflar", "Best deals")}
              </h1>
              <b className="text-[#895d2f]">TOP {limit}</b>
            </div>
            <div className="flex snap-x gap-4 overflow-x-auto pb-3">
              {names.slice(0, limit).map((name, i) => {
                const price = [64000, 92000, 54000, 105000, 78000][i],
                  area = [64, 80, 60, 84, 75][i],
                  old = price + 6000,
                  discount = 17 - i * 2;
                return (
                  <article
                    key={i}
                    className="w-[85%] shrink-0 snap-start overflow-hidden rounded-3xl border border-[#eaded6] bg-white sm:w-[46%] lg:w-[31%]"
                  >
                    <div className="relative h-48">
                      <Image
                        src={"/properties/object-1/photo-0" + (i + 1) + ".jpg"}
                        alt=""
                        fill
                        unoptimized
                        className="object-cover"
                      />
                      <span className="absolute left-3 top-3 rounded-full bg-[#501129] px-3 py-1.5 text-sm font-bold text-[#ffdf9d]">
                        {t("Ниже рынка", "Bozordan past", "Below market")} −
                        {discount}%
                      </span>
                    </div>
                    <div className="space-y-2 p-4">
                      <p className="text-sm text-stone-500">
                        {example} № {i + 1} · {area} м²
                      </p>
                      <h2 className="text-xl font-bold">{name}</h2>
                      <p>
                        <del className="text-stone-500">${fmt(old)}</del>{" "}
                        <span className="text-emerald-800">
                          {" "}
                          ↓ {(600000 / old).toFixed(1)}%
                        </span>
                      </p>
                      <p className="text-2xl font-bold">${fmt(price)}</p>
                      <p>${fmt(price / area)}/м²</p>
                      <button
                        className="font-bold text-[#751f3d]"
                        aria-expanded={expanded === i}
                        onClick={() => expand(expanded === i ? -1 : i)}
                      >
                        {t("Подробнее", "Batafsil", "Details")}{" "}
                        {expanded === i ? "−" : "+"}
                      </button>
                      {expanded === i && (
                        <p>
                          {t("Медиана", "Mediana", "Median")} · $
                          {fmt(Math.round(price / area / (1 - discount / 100)))}
                          /м² ·{" "}
                          {t(
                            "8 аналогов",
                            "8 ta o‘xshash obyekt",
                            "8 comparables",
                          )}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
            <section className="grid overflow-hidden rounded-3xl bg-gradient-to-r from-[#401326] to-[#771936] text-white sm:grid-cols-2">
              <div className="relative min-h-48">
                <Image
                  fill
                  unoptimized
                  alt=""
                  className="object-cover"
                  src="/properties/object-1/photo-07.jpg"
                />
              </div>
              <div className="space-y-3 p-6">
                <b className="text-sm tracking-widest text-[#eccd8c]">
                  PREMIUM · {t("Реклама", "Reklama", "Ad")}
                </b>
                <h2 className="text-2xl font-semibold">
                  {t(
                    "Квартира в центре",
                    "Markazdagi kvartira",
                    "City centre apartment",
                  )}
                </h2>
                <p>96 м² · $126 000</p>
                <button
                  onClick={() => {
                    pick(4);
                    select(1);
                  }}
                  className="rounded-full bg-[#f3d697] px-5 py-3 font-semibold text-[#47152b]"
                >
                  {t(
                    "Продвинуть объявление",
                    "E’lonni ilgari surish",
                    "Promote listing",
                  )}
                </button>
              </div>
            </section>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-bold">{tabs[tab]}</h1>
            {tab === 1 && (
              <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {plans.map((name, i) => (
                    <button
                      key={name}
                      aria-pressed={plan === i}
                      onClick={() => pick(i)}
                      className={
                        panel +
                        " space-y-2 text-left " +
                        (plan === i ? "ring-2 ring-[#a47734]" : "")
                      }
                    >
                      <strong>{name}</strong>
                      <p>{descriptions[i]}</p>
                      <b>{fmt(prices[i])} UZS</b>
                    </button>
                  ))}
                </div>
                <button className={action} onClick={() => select(2)}>
                  {tabs[2]} · {plans[plan]} →
                </button>
              </>
            )}
            {tab === 2 && (
              <div className="grid gap-5 md:grid-cols-2">
                <section className="space-y-4 rounded-3xl bg-gradient-to-br from-[#431121] to-[#852144] p-7 text-white">
                  <p>
                    {example} · {t("Баланс", "Balans", "Balance")}
                  </p>
                  <h2 className="text-3xl font-bold text-[#ffe0a1]">
                    150 000 UZS
                  </h2>
                  <p>{t("Бонусы", "Bonuslar", "Bonuses")} · 25 000 UZS</p>
                  <hr />
                  <p>
                    {plans[plan]} · {fmt(prices[plan])} UZS
                  </p>
                  <button className="underline" onClick={() => select(1)}>
                    {tabs[1]}
                  </button>
                </section>
                <section className={panel + " space-y-4"}>
                  <h2 className="text-xl font-bold">
                    {t("Пополнение", "To‘ldirish", "Top up")}
                  </h2>
                  <div className="flex gap-2">
                    {["Payme", "Click"].map((x) => (
                      <button
                        key={x}
                        onClick={() => choose(x)}
                        aria-pressed={provider === x}
                        className={
                          provider === x ? action : "rounded-full border px-5"
                        }
                      >
                        {x}
                      </button>
                    ))}
                  </div>
                  <select
                    className="w-full rounded-xl border p-3"
                    aria-label="UZS"
                    value={amount}
                    onChange={(e) => setAmount(+e.target.value)}
                  >
                    {[50000, 100000, 200000, 500000].map((x) => (
                      <option key={x} value={x}>
                        {fmt(x)} UZS
                      </option>
                    ))}
                  </select>
                  <button disabled className={action + " opacity-60"}>
                    {provider} · {fmt(amount)} UZS ·{" "}
                    {t("Скоро", "Tez kunda", "Soon")}
                  </button>
                </section>
              </div>
            )}
            {tab === 3 && (
              <section className={panel + " space-y-5"}>
                <h2>
                  {example} ·{" "}
                  {t(
                    "До и после продвижения за 7 дней",
                    "7 kunlik oldin va keyin",
                    "7 days before and after",
                  )}
                </h2>
                {[
                  t("Показы", "Ko‘rsatishlar", "Impressions"),
                  t("Просмотры", "Ko‘rishlar", "Views"),
                  t("Телефон", "Telefon", "Phone"),
                  "Telegram",
                  t("Обращения", "Murojaatlar", "Inquiries"),
                  t("Избранное", "Tanlangan", "Favorites"),
                ].map((x, i) => {
                  const a = [1200, 160, 12, 7, 4, 17][i],
                    b = [3450, 380, 21, 20, 11, 28][i];
                  return (
                    <div key={i}>
                      <p className="mb-2 flex justify-between">
                        {x}
                        <b>
                          {fmt(a)} → {fmt(b)}
                        </b>
                      </p>
                      <div className="h-3 rounded-full bg-[#711e3b]">
                        <div
                          className="h-3 rounded-full bg-[#d7ad62]"
                          style={{ width: (a / b) * 100 + "%" }}
                        />
                      </div>
                    </div>
                  );
                })}
              </section>
            )}
            {tab === 4 && (
              <section className={panel + " space-y-5"}>
                <h2 className="text-xl font-bold">
                  {t(
                    "Реклама и монетизация",
                    "Reklama va monetizatsiya",
                    "Advertising and monetization",
                  )}
                </h2>
                <p>
                  {t(
                    "Макет. Изменения видны только до обновления страницы.",
                    "O‘zgarishlar sahifa yangilanguncha saqlanadi.",
                    "Preview. Changes reset on reload.",
                  )}
                </p>
                <label className="block">
                  TOP {limit}
                  <input
                    type="range"
                    className="ml-4 accent-[#721936]"
                    min="1"
                    max="5"
                    value={limit}
                    onChange={(e) => setLimit(+e.target.value)}
                  />
                </label>
                <p>10:00 · 16:00 · Asia/Tashkent</p>
                <button className={action} onClick={() => select(0)}>
                  {tabs[0]} →
                </button>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
