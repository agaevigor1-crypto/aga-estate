import Link from "next/link";
import { getSiteLanguage } from "../lib/site-language-server";
import { siteText } from "../lib/site-language";

export const metadata = {
  title: "Политика конфиденциальности",
  description: "Как A.G.A. Estate учитывает посещения сайта и использует аналитику.",
};

export default async function PrivacyPage() {
  const language = await getSiteLanguage();
  return (
    <>
      <main className="mx-auto w-full max-w-4xl space-y-8 px-4 py-12 text-[#30232a] sm:px-6">
        <div>
          <Link href="/" className="text-sm text-[#781e38] underline">← {siteText(language, "На главную", "Bosh sahifaga", "Home")}</Link>
          <h1 className="mt-3 text-3xl font-bold">{siteText(language, "Политика конфиденциальности", "Maxfiylik siyosati", "Privacy policy")}</h1>
          <p className="mt-2 text-sm text-[#806b74]">{siteText(language, "Информация о данных, связанных с посещением сайта agaestate.uz.", "agaestate.uz saytiga tashrif bilan bog‘liq ma’lumotlar haqida.", "Information about data related to visits to agaestate.uz.")}</p>
        </div>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">{siteText(language, "Что учитывает сайт", "Sayt nimalarni qayd etadi", "What the site records")}</h2>
          <p>{siteText(language, "Для понимания посещаемости сайт записывает случайный идентификатор сессии, просмотренные страницы, приблизительную длительность активного посещения и домен источника перехода. В собственном журнале сайта не сохраняются IP-адрес, имя или телефон посетителя.", "Tashriflar statistikasini tushunish uchun sayt tasodifiy sessiya identifikatori, ko‘rilgan sahifalar, faol tashrifning taxminiy davomiyligi va o‘tish manbasi domenini qayd etadi. Saytning o‘z jurnalida tashrifchining IP-manzili, ismi yoki telefon raqami saqlanmaydi.", "To understand site traffic, we record a random session identifier, pages viewed, approximate active visit duration and the referring domain. The site’s own logs do not store a visitor’s IP address, name or phone number.")}</p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">{siteText(language, "Обращения", "Murojaatlar", "Requests")}</h2>
          <p>{siteText(language, "При отправке обращения мы сохраняем номер телефона, заполненные поля и источник перехода. Сотрудники используют эти сведения, чтобы обработать обращение и связаться с вами. Доступ к обращениям ограничен правами сотрудников.", "Murojaat yuborilganda telefon raqami, to‘ldirilgan maydonlar va tashrif manbasi saqlanadi. Xodimlar bu ma’lumotlardan murojaatni ko‘rib chiqish va siz bilan bog‘lanish uchun foydalanadi. Murojaatlarga kirish xodimlar huquqlari bilan cheklangan.", "When you submit a request, we store your phone number, the information you entered, and the referral source. Staff use this information to handle your request and contact you. Access is restricted to authorized staff.")}</p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Яндекс.Метрика</h2>
          <p>{siteText(language, "Сайт использует Яндекс.Метрику для статистики посещений, просмотров страниц, переходов по ссылкам и нажатий на телефон и Telegram. Для работы сервиса могут использоваться cookie-файлы и технические идентификаторы браузера. Метрика обрабатывает технические данные в соответствии со своей политикой конфиденциальности.", "Sayt tashriflar, sahifalar ko‘rishlari, havolalar va telefon hamda Telegram tugmalariga bosishlar statistikasini yuritish uchun Yandex.Metrica’dan foydalanadi. Xizmat cookie-fayllar va brauzerning texnik identifikatorlaridan foydalanishi mumkin. Metrica texnik ma’lumotlarni o‘z maxfiylik siyosatiga muvofiq qayta ishlaydi.", "The site uses Yandex Metrica to measure visits, page views, link clicks, and clicks on phone and Telegram links. The service may use cookies and technical browser identifiers. Metrica processes technical data under its own privacy policy.")}</p>
          <p>{siteText(language, "На сайте отключены Вебвизор, запись действий в сессии, карта скроллинга и аналитика заполнения форм. Номера телефона, содержание форм и сообщения посетителей в Метрику не передаются.", "Saytda Webvisor, sessiya yozuvi, sahifani aylantirish xaritasi va shakllarni to‘ldirish tahlili o‘chirilgan. Telefon raqamlari, shakl mazmuni va tashrifchi xabarlari Metrica’ga yuborilmaydi.", "Webvisor, session replay, scroll maps and form analytics are disabled. Phone numbers, form contents and visitor messages are not sent to Metrica.")}</p>
          <a href="https://yandex.ru/legal/confidential/" target="_blank" rel="noreferrer" className="text-[#781e38] underline">{siteText(language, "Политика конфиденциальности Яндекса", "Yandex maxfiylik siyosati", "Yandex privacy policy")}</a>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">{siteText(language, "Как отключить сбор Метрикой", "Metrica ma’lumot yig‘ishini qanday cheklash mumkin", "How to limit Metrica data collection")}</h2>
          <p>{siteText(language, "Посетитель может ограничить использование cookie в настройках браузера. При этом некоторые функции сайта или точность статистики могут измениться.", "Tashrifchi brauzer sozlamalarida cookie-fayllardan foydalanishni cheklashi mumkin. Bunda saytning ayrim funksiyalari yoki statistika aniqligi o‘zgarishi mumkin.", "You can restrict cookies in your browser settings. Some site features or analytics accuracy may change as a result.")}</p>
        </section>

        <p className="border-t border-[#eadde1] pt-5 text-sm text-[#806b74]">{siteText(language, "Политика действует с 12 декабря 2026 года.", "Siyosat 2026-yil 12-dekabrdan kuchga kiradi.", "Effective from 12 December 2026.")}</p>
      </main>
    </>
  );
}
