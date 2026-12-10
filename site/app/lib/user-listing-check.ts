const realEstateTerms = /(?:^|[^а-яёa-z0-9_])(?:квартир[а-яё]*|недвижим[а-яё]*|дом|участ[а-яё]*|комнат[а-яё]*|жк|новострой[а-яё]*|аренд[а-яё]*|продаж[а-яё]*|м²|м2|этаж[а-яё]*|район[а-яё]*|ташкент[а-яё]*|офис[а-яё]*|помещени[а-яё]*)(?=$|[^а-яёa-z0-9_])/i;

const prohibitedTerms = [/(?:^|[^а-яёa-z0-9_])(?:бля|бляд|еба|ебл|хуй|пизд|мразь|мудак|сук)[а-яёa-z]*(?=$|[^а-яёa-z0-9_])/i];

export function validateUserListing(title: string, description: string): string | null {
  const text = `${title}\n${description}`.trim();
  if (title.trim().length < 8) return "Добавь более понятный заголовок (не менее 8 символов).";
  if (description.trim().length < 30) return "Опиши объект подробнее (не менее 30 символов).";
  if (!realEstateTerms.test(text)) return "Похоже, текст не относится к недвижимости. Укажи тип объекта или его характеристики.";
  if (prohibitedTerms.some((pattern) => pattern.test(text))) return "В тексте есть недопустимая лексика. Отредактируй объявление.";
  return null;
}
