import { regions } from "./location";
const realEstateTerms = /квартир|новостро|недвижим|дом|участ|помещен|комнат|аренд|офис|xonadon|kvartira|ijara|hovli|qavat|uy/i;
const prohibitedTerms = /(^|[^а-яёa-z0-9_])(бля(д[а-яё]*)?|мудак[а-яё]*|хуй[а-яё]*|пизд[а-яё]*)([^а-яёa-z0-9_]|$)/i;
const spamPhrases = /казино|пассивный доход|заработок без вложений|ставки на спорт/i;
const unrelatedSale = /(^|[^а-яё])(продам|продаю|продаётся|продается)\s+(автомобиль|смартфон|ноутбук)([^а-яё]|$)/i;

type ListingFields = {
  title: string;
  description: string;
  district: string;
  phone: string;
  price: string;
  area: string;
  floor: string;
  totalFloors: string;
};

export function getListingFieldErrors(fields: ListingFields, photoCount: number) {
  const errors: Partial<Record<keyof ListingFields | "photos", string>> = {};
  const titleLength = Array.from(fields.title.trim()).length;
  const descriptionLength = Array.from(fields.description.trim()).length;
  if (titleLength < 8 || titleLength > 120) errors.title = "Введите заголовок от 8 до 120 символов.";
  if (!/^[0-9]{1,12}(\.[0-9]{1,2})?$/.test(fields.price) || Number(fields.price) <= 0) {
    errors.price = "Укажите цену больше нуля, например 75000.";
  }
  if (!fields.district.trim() || regions.some(r=>r.id===fields.district)) errors.district = "Укажите регион и город или район.";
  if (!/^[0-9]{1,8}(\.[0-9]{1,2})?$/.test(fields.area) || Number(fields.area) <= 0) {
    errors.area = "Укажите площадь больше нуля, например 47,5 м².";
  }
  if (!/^[0-9]{1,3}$/.test(fields.floor)) errors.floor = "Укажите этаж целым числом от 0 до 999.";
  if (!/^[0-9]{1,3}$/.test(fields.totalFloors) || Number(fields.totalFloors) < 1) {
    errors.totalFloors = "Укажите количество этажей в доме.";
  } else if (!errors.floor && Number(fields.floor) > Number(fields.totalFloors)) {
    errors.floor = "Этаж объекта не может быть выше этажности дома.";
  }
  if (!/^\+?[0-9() -]{9,20}$/.test(fields.phone.trim())) {
    errors.phone = "Укажите телефон, например +998 90 123 45 67.";
  }
  if (descriptionLength < 30 || descriptionLength > 3000) {
    errors.description = "Опишите объект в 30–3000 символах. Например, укажите состояние и что находится рядом.";
  }
  if (!photoCount) errors.photos = "Добавьте хотя бы одну фотографию объекта.";
  return errors;
}

export function getListingTextHint(title: string, description: string): string | null {
  const text = `${title} ${description}`;
  if (prohibitedTerms.test(text)) return "Проверьте заголовок и описание: уберите мат и оскорбления.";
  if (spamPhrases.test(text)) return "Уберите рекламные фразы про казино, ставки или заработок. Оставьте сведения об объекте.";
  if (unrelatedSale.test(text)) return "Уточните, какую недвижимость вы продаёте.";
  if (!realEstateTerms.test(text)) return "Укажите в тексте тип объекта или его характеристики. Это поможет при проверке.";
  return null;
}
