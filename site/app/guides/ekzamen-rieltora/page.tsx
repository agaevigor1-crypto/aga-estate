import type { Metadata } from "next";
import Link from "next/link";
import { checkedOn } from "../content";
import Practice from "./Practice";

export const metadata: Metadata = {
  title: "Экзамен риэлтора в Узбекистане: порядок и тренировочный тест",
  description: "Кому нужен сертификат риэлтора, как проходит экзамен, сколько вопросов и какой проходной балл. Тренировочный тест на 20 вопросов.",
  alternates: { canonical: "/guides/ekzamen-rieltora" },
};

const link = "font-semibold text-[#781e38] underline decoration-[#c6a1af] underline-offset-4 hover:decoration-current";
const panel = "mt-4 rounded-2xl border border-[#e8dce0] bg-white p-5 sm:p-6";
const facts = [["Вопросов", "не менее 50"], ["Время", "50 минут"], ["Нужно верных", "от 70%"], ["Сбор", "1 БРВ"], ["Язык", "узбекский или русский"], ["Сертификат", "на 5 лет"]] as const;
const officialTopics = [
  ["Закон о риэлторах", "сертификат, договор с клиентом, права, обязанности и тайна клиента"],
  ["Собственность и кадастр", "что считается недвижимостью, регистрация прав, сервитут, самовольная постройка"],
  ["Сделки", "форма, недействительность, задаток и аванс, доверенность, дети и подопечные"],
  ["Договоры", "купля-продажа, дарение, аренда и субаренда, рента, доверительное управление"],
  ["Ипотека и залог", "закладная, взыскание, поручительство, неустойка"],
  ["Наследство", "очереди, обязательная доля, завещание и сроки"],
  ["Жильё", "права собственника, перепланировка, перевод в нежилое, приватизация, выписка"],
  ["Торги", "аукцион и конкурс, комиссия, задаток, протокол"],
  ["Противодействие отмыванию денег", "подозрительные операции, ответственный сотрудник, хранение данных"],
] as const;
const officialLists = [
  ["Примерный перечень, около 300 вопросов", "https://davbaho.uz/ru/2011-05-19-11-04-13/313-2011-06-13-13-05-06"],
  ["Дополнительный перечень № 1, 116 вопросов", "https://davbaho.uz/ru/2011-05-19-11-04-13/799-2016-03-28-13-13-43"],
  ["Дополнительный перечень № 2, 125 вопросов", "https://davbaho.uz/ru/2011-05-19-11-04-13/881-2-48"],
] as const;
const steps = [
  ["Пройдите обучение", "Специальный курс в центре подготовки риэлторов. Сохраните копию сертификата о курсе."],
  ["Подайте заявление", "Через my.gov.uz или Центр госуслуг. Решение принимают за 3 рабочих дня."],
  ["Дождитесь даты", "Расписание публикуют за 15 дней, список участников — за 5 дней."],
  ["Сдайте тест", "На компьютере, под видеозапись. Возьмите паспорт и не опаздывайте."],
  ["Узнайте результат", "В течение 3 рабочих дней. Электронный сертификат с QR-кодом приходит через портал."],
  ["Не сдали?", "Пересдача не раньше чем через месяц, сбор платят снова. На апелляцию есть 30 рабочих дней."],
] as const;

export default function RealtorExamPage() {
  return <main lang="ru" className="min-h-screen bg-[#faf7f7] text-[#25171d]">
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <Link href="/guides" className={link}>← Полезное и нужное</Link>
      <h1 className="mt-4 text-3xl font-bold leading-tight sm:text-5xl">Экзамен риэлтора</h1>
      <p className="mt-3 leading-7 text-[#57434b]">С 8 ноября 2026 года действует новый закон о риэлторской деятельности. Правила сверены <time dateTime={checkedOn.iso}>{checkedOn.text}</time>.</p>

      <section className={panel}>
        <h2 className="text-xl font-bold">Кому что нужно</h2>
        <dl className="mt-3 space-y-3 leading-7">
          <div><dt className="font-semibold">Риэлтор</dt><dd className="text-[#4b3540]">Сертификат и работа в одной риэлторской организации.</dd></div>
          <div><dt className="font-semibold">Риэлторская организация</dt><dd className="text-[#4b3540]">Запись в Едином реестре, сертификат у руководителя, не менее двух сотрудников с сертификатом и страховой полис.</dd></div>
          <div><dt className="font-semibold">Агент по недвижимости</dt><dd className="text-[#4b3540]">Регистрация ИП или самозанятого, запись в Едином реестре и страховой полис. Агент консультирует и рекламирует, а вести сделки как посредник вправе риэлторская организация. Сертификат в условиях для агента закон не называет.</dd></div>
        </dl>
        <p className="mt-4 leading-7 text-[#4b3540]">Обычного собственника, который сам продаёт или сдаёт своё жильё, эти требования не касаются. Клиент вправе попросить у агентства сертификат, страховой полис и запись в реестре, а услуги оформляют договором.</p>
      </section>

      <section className="mt-8">
        <h2 className="text-2xl font-bold">Как проходит экзамен</h2>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {facts.map(([name, value]) => <div key={name} className="rounded-xl border border-[#e8dce0] bg-white p-4"><dt className="text-sm text-[#65515a]">{name}</dt><dd className="mt-1 text-lg font-bold text-[#781e38]">{value}</dd></div>)}
        </dl>
        <ol className={panel + " space-y-4"}>
          {steps.map(([title, text], index) => <li key={title} className="flex gap-4"><span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#f8eef1] font-bold text-[#781e38]">{index + 1}</span><span><strong className="block">{title}</strong><span className="leading-7 text-[#4b3540]">{text}</span></span></li>)}
        </ol>
        <p className="mt-4 leading-7 text-[#4b3540]">Последний экзамен был назначен на 22–23 декабря 2026 года. Новую дату смотрите в новостях ассоциации. По новому закону правительство должно обновить порядок экзамена, поэтому перед подачей проверьте цифры ещё раз.</p>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <a className={link} href="https://my.gov.uz/ru/service/381" target="_blank" rel="noopener noreferrer">Подать заявление · my.gov.uz ↗</a>
          <a className={link} href="https://arouz.uz/news/list" target="_blank" rel="noopener noreferrer">Даты экзаменов · ассоциация ↗</a>
          <a className={link} href="https://www.lex.uz/ru/docs/8385395" target="_blank" rel="noopener noreferrer">Закон ЗРУ-1163 · LexUZ ↗</a>
          <a className={link} href="https://lex.uz/uz/docs/7962865" target="_blank" rel="noopener noreferrer">Порядок экзамена № 838 · LexUZ ↗</a>
          <a className={link} href="https://davaktiv.uz/oz/menu/imtihon-test-savollari" target="_blank" rel="noopener noreferrer">Вопросы агентства · davaktiv.uz ↗</a>
        </p>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">Что спрашивали на экзамене</h2>
        <p className="mt-2 leading-7 text-[#4b3540]">Темы из перечней, которые публиковал портал регулятора. Ответов в них нет, а сами перечни составлены до нового закона. Учите темы, а ответы сверяйте с действующими законами.</p>
        <dl className={panel + " space-y-3"}>
          {officialTopics.map(([title, text]) => <div key={title} className="leading-7"><dt className="inline font-semibold">{title}: </dt><dd className="inline text-[#4b3540]">{text}.</dd></div>)}
        </dl>
        <ul className="mt-3 space-y-2">
          {officialLists.map(([label, href]) => <li key={href}><a className={link} href={href} target="_blank" rel="noopener noreferrer">{label} ↗</a></li>)}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-bold">Тренировочный тест</h2>
        <p className="mt-2 leading-7 text-[#4b3540]">20 вопросов составила A.G.A. Estate по тексту законов. Это не официальный тест, но темы те же, с которыми риэлтор работает каждый день.</p>
        <Practice />
      </section>
    </div>
  </main>;
}
