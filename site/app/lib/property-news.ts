export type PropertyNews = {
  id: string;
  date: string;
  publishedAt?: string;
  title: string;
  titleUz?: string;
  summary?: string;
  source: { name: string; url: string };
};

export const propertyNews: readonly PropertyNews[] = [
  {
    id: "senate-shared-construction",
    date: "2026-12-09",
    title: "Сенат одобрил закон о долевом строительстве",
    titleUz: "Senat ulushli qurilish to‘g‘risidagi qonunni ma’qulladi",
    summary:
      "Одобренный Сенатом закон предусматривает хранение средств дольщиков на эскроу-счетах до передачи объекта. Застройщик должен передать объект в течение трёх месяцев после получения разрешения на эксплуатацию. Сообщение Сената подтверждает одобрение закона, дату вступления в силу следует сверять по официальной публикации.",
    source: {
      name: "Сенат Олий Мажлиса",
      url: "https://senat.uz/ru/plenary-sessions/post-6602",
    },
  },
];
