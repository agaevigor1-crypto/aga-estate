import Link from "next/link";
import SiteHeader from "../components/SiteHeader";

export const metadata = {
  title: "Политика конфиденциальности",
  description: "Как A.G.A. Estate учитывает посещения сайта и использует аналитику.",
};

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl space-y-8 px-4 py-12 text-[#30232a] sm:px-6">
        <div>
          <Link href="/" className="text-sm text-[#781e38] underline">← На главную</Link>
          <h1 className="mt-3 text-3xl font-bold">Политика конфиденциальности</h1>
          <p className="mt-2 text-sm text-[#806b74]">Информация о данных, связанных с посещением сайта agaestate.uz.</p>
        </div>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Что учитывает сайт</h2>
          <p>Для понимания посещаемости сайт записывает случайный идентификатор сессии, просмотренные страницы, приблизительную длительность активного посещения и домен источника перехода. В собственном журнале сайта не сохраняются IP-адрес, имя или телефон посетителя.</p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Яндекс.Метрика</h2>
          <p>Сайт использует Яндекс.Метрику для статистики посещений, просмотров страниц, переходов по ссылкам и нажатий на телефон и Telegram. Для работы сервиса могут использоваться cookie-файлы и технические идентификаторы браузера. Метрика обрабатывает технические данные в соответствии со своей политикой конфиденциальности.</p>
          <p>На сайте отключены Вебвизор, запись действий в сессии, карта скроллинга и аналитика заполнения форм. Номера телефона, содержание форм и сообщения посетителей в Метрику не передаются.</p>
          <a href="https://yandex.ru/legal/confidential/" target="_blank" rel="noreferrer" className="text-[#781e38] underline">Политика конфиденциальности Яндекса</a>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Как отключить сбор Метрикой</h2>
          <p>Посетитель может ограничить использование cookie в настройках браузера. При этом некоторые функции сайта или точность статистики могут измениться.</p>
        </section>

        <p className="border-t border-[#eadde1] pt-5 text-sm text-[#806b74]">Политика действует с 12 декабря 2026 года.</p>
      </main>
    </>
  );
}
