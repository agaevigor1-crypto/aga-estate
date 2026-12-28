// Станции метро Ташкента и поиск их в тексте объявления. Станция берётся только из текста, не с карты.
export const metroStations = [
  // [id, русское название, латиница, другие написания]
  ["buyuk-ipak-yuli", "Буюк Ипак Йули", "Buyuk Ipak Yo‘li", "буюк ипак йули|буюк ипак|buyuk ipak yoli|buyuk ipak|максим горький|горького|горький"],
  ["pushkin", "Пушкинская", "Pushkin", "пушкинская|пушкин|pushkin"],
  ["hamid-olimjon", "Хамид Алимджан", "Hamid Olimjon", "хамид алимджан|хамида алимджана|хамид олимжон|hamid olimjon"],
  ["amir-temur", "Амир Темур хиёбони", "Amir Temur xiyoboni", "амир темур хиебони|сквер амира темура|амир темур|amir temur xiyoboni|amir temur"],
  ["mustakillik", "Мустакиллик майдони", "Mustaqillik maydoni", "мустакиллик майдони|мустакиллик|mustaqillik maydoni|mustaqillik"],
  ["pakhtakor", "Пахтакор", "Paxtakor", "пахтакор|paxtakor|pakhtakor"],
  ["halklar-dustligi", "Бунёдкор", "Bunyodkor", "бунедкор|халклар дустлиги|дружба народов|bunyodkor|xalqlar dostligi"],
  ["milliy-bog", "Миллий бог", "Milliy bog‘", "миллий бог|milliy bog"],
  ["novza", "Новза", "Novza", "новза|хамза|novza"],
  ["mirzo-ulugbek", "Мирзо Улугбек", "Mirzo Ulug‘bek", "мирзо улугбек|мирзо улугбека|mirzo ulugbek"],
  ["chilanzar", "Чиланзар", "Chilonzor", "чиланзар|чилонзор|chilonzor"],
  ["olmazor", "Алмазар", "Olmazor", "алмазар|олмазор|olmazor"],
  ["choshtepa", "Чоштепа", "Choshtepa", "чоштепа|чоштепе|choshtepa"],
  ["uzgarish", "Узгариш", "O‘zgarish", "узгариш|ozgarish"],
  ["sergeli", "Сергели", "Sergeli", "сергели|sergeli"],
  ["yangihayot", "Янгихаёт", "Yangihayot", "янгихает|янги хает|yangihayot"],
  ["chinor", "Чинор", "Chinor", "чинор|chinor"],
  ["beruni", "Беруни", "Beruniy", "беруни|beruniy|beruni"],
  ["tinchlik", "Тинчлик", "Tinchlik", "тинчлик|tinchlik"],
  ["chorsu", "Чорсу", "Chorsu", "чорсу|chorsu"],
  ["gafur-gulom", "Гафур Гулям", "G‘afur G‘ulom", "гафур гулям|гафура гуляма|гафур гулом|gafur gulom"],
  ["navoi", "Алишер Навои", "Alisher Navoiy", "алишер навои|алишера навои|навои|alisher navoiy|navoiy"],
  ["uzbekistan", "Узбекистан", "O‘zbekiston", "узбекистан|ozbekiston"],
  ["kosmonavtlar", "Космонавтов", "Kosmonavtlar", "космонавтлар|космонавтов|kosmonavtlar"],
  ["oybek", "Ойбек", "Oybek", "ойбек|айбек|oybek"],
  ["tashkent", "Ташкент (вокзал)", "Toshkent", "ташкент|toshkent"],
  ["mashinasozlar", "Машинасозлар", "Mashinasozlar", "машинасозлар|mashinasozlar"],
  ["dustlik", "Дустлик", "Do‘stlik", "дустлик|чкаловская|чкалова|dostlik"],
  ["ming-urik", "Минг Урик", "Ming O‘rik", "минг урик|ming orik"],
  ["yunus-rajabi", "Юнус Раджаби", "Yunus Rajabiy", "юнус раджаби|yunus rajabiy"],
  ["kadiri", "Абдулла Кадыри", "Abdulla Qodiriy", "абдулла кадыри|абдуллы кадыри|abdulla qodiriy"],
  ["minor", "Минор", "Minor", "минор|minor"],
  ["bodomzor", "Бодомзор", "Bodomzor", "бодомзор|бадамзар|bodomzor"],
  ["shahriston", "Шахристан", "Shahriston", "шахристан|шахристон|shahriston"],
  ["yunusabad", "Юнусабад", "Yunusobod", "юнусабад|юнусобод|yunusobod|yunusabad"],
  ["turkiston", "Туркистон", "Turkiston", "туркистон|туркестан|turkiston"],
  ["texnopark", "Технопарк", "Texnopark", "технопарк|texnopark"],
  ["yashnobod", "Яшнабад", "Yashnobod", "яшнабад|яшнобод|yashnobod"],
  ["tuzel", "Тузель", "Tuzel", "тузель|тузел|tuzel"],
  ["olmos", "Олмос", "Olmos", "олмос|olmos"],
  ["rohat", "Рохат", "Rohat", "рохат|rohat"],
  ["yangiobod", "Янгиабад", "Yangiobod", "янгиабад|янгиобод|yangiobod"],
  ["quyliq", "Куйлюк", "Qo‘yliq", "куйлюк|куйлик|qoyliq"],
  ["matonat", "Матонат", "Matonat", "матонат|matonat"],
  ["qiyot", "Киёт", "Qiyot", "киет|qiyot"],
  ["tolariq", "Толарик", "Tolariq", "толарик|tolariq"],
  ["xonobod", "Хонобод", "Xonobod", "хонобод|xonobod"],
  ["quruvchilar", "Курувчилар", "Quruvchilar", "курувчилар|quruvchilar"],
  ["turon", "Турон", "Turon", "турон|turon"],
  ["qipchoq", "Кипчак", "Qipchoq", "кипчак|кипчок|qipchoq"],
] as const;

// После названия: окончание слова и не номер квартала («метро, Чиланзар 5» — это квартал).
const end = "(?!\\p{L})(?!\\s*-?\\s*\\d)";
// «кв. м.» и «54 м.» — это метры, а не метро.
const word = "(?:метро|(?<!\\p{L})metro(?:si)?|(?<![\\p{L}\\d]\\s?|кв\\.\\s?)(?:ст\\.\\s?)?м\\.)";
const gap = "[\\s:(«\"-]*(?:(?:станци\\p{L}*|ст\\.|bekati)[\\s:«\"-]*)?";

const patterns = metroStations.map(([id, , , names]) => ({
  id,
  before: new RegExp(`${word}${gap}(?:[\\p{L} ]{2,25}\\s*(?:,|/| и )\\s*)?(?:${names})${end}`, "u"),
  after: new RegExp(`(?<!\\p{L})(?:${names})[»"]?\\s*(?:метро|metro(?:si)?(?!\\p{L}))(?![\\s:«"]*\\p{Lu})`, "u"),
}));

function normalize(text: string) {
  return text.toLowerCase().replaceAll("ё", "е").replace(/['‘’ʻʼ`]/g, "").replace(/[-–—]/g, " ").replace(/[ \t]+/g, " ");
}

export function findMetro(...texts: (string | undefined | null)[]): string[] {
  const text = normalize(texts.filter(Boolean).join("\n"));
  if (!/метро|metro|м\./.test(text)) return [];
  return patterns.filter(({ before, after }) => before.test(text) || after.test(text)).map(({ id }) => id);
}

export const metroIds: readonly string[] = metroStations.map(([id]) => id);
