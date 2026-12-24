import { offersRent } from "../lib/deal-type";
import { cleanComplex } from "../lib/listing-rules";
import { unzipSync, strFromU8 } from "fflate";
import { propertyAmenities } from "../lib/property-amenities";
import { resolveLocation } from "../lib/location";
import { resolveDistrict } from "../lib/listing-districts";

const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const nodes = (root: Element | Document, name: string) => Array.from(root.getElementsByTagNameNS("*", name));

export async function readListing(file: File, { bulkImport = false } = {}) {
  if (file.size > 48 * 1024 ** 2) throw new Error("Документ превышает 48 МБ.");
  let total = 0;
  const parts = unzipSync(new Uint8Array(await file.arrayBuffer()), { filter(entry) {
    if (!/^word\/(?:document\.xml|_rels\/document\.xml\.rels|media\/[^/]+)$/.test(entry.name)) return false;
    total += entry.originalSize;
    if (total > 96 * 1024 ** 2) throw new Error("Слишком большой объём вложений.");
    return true;
  }});
  function xml(path: string) {
    if (!parts[path]) throw new Error("Не удалось прочитать структуру Word.");
    const doc = new DOMParser().parseFromString(strFromU8(parts[path]), "application/xml");
    if (nodes(doc, "parsererror").length) throw new Error("Повреждён XML документа.");
    return doc;
  }
  const body = xml("word/document.xml");
  const relationships = new Map(nodes(xml("word/_rels/document.xml.rels"), "Relationship")
    .filter(r => r.getAttribute("TargetMode") !== "External")
    .map(r => [r.getAttribute("Id"), r.getAttribute("Target")]));
  const images: File[] = [];
  for (const element of Array.from(body.getElementsByTagName("*"))) {
    if (!["blip", "imagedata"].includes(element.localName)) continue;
    const target = relationships.get(element.getAttributeNS(office, "embed") ?? element.getAttributeNS(office, "id"));
    if (!target) continue;
    const path = new URL(target, "https://word.local/word/document.xml").pathname.slice(1);
    const bytes = parts[path];
    if (!bytes || !/\.(jpe?g|png|webp|gif)$/i.test(path)) continue;
    images.push(new File([new Uint8Array(bytes)], path.split("/").pop()!));
  }
  if (images.length > 20) throw new Error("В документе больше 20 фотографий.");
  const lines = nodes(body, "p")
    .map(p => nodes(p, "t").map(t => t.textContent).join("").trim())
    .filter(Boolean);
  const sourceText = lines.join("\n")
    .replace(/([а-яё])([А-ЯЁ][а-яё]{2,})/g, "$1 $2")
    .replace(/(\d)([А-ЯЁа-яё])/g, "$1 $2");
  const packageContact = bulkImport ? sourceText.match(/\nКонтакт:([^\n]*)\nИсточник:[^\n]*$/i) : null;
  const field = (...names: string[]) => {
    const label = names.join("|");
    const pattern = new RegExp("(?:^|\\n)\\s*(?:" + label + ")\\s*:\\s*([^\\n]+)", "i");
    return sourceText.match(pattern)?.[1].trim() ?? "";
  };
  const marketingNoise = /новостройки\s+ташкента|отдел\s+продаж|выбирайте\s+квартир|остальное\s+мы|возьм[её]м\s+на\s+себя|в\s+одном\s+месте\s+собран|предложен\w*\s+(?:от\s+)?ведущ\w*|оставьте\s+заявк|оставьте\s+контакт/i;
  const editorialNoise = /расхождени\w*|проверки?\s+(?:объекта|информации|данных)|(?:в\s+описании\s+)?продавец\s+(?:пишет|указывает|сообщает|отмечает|уточняет|заявляет)|по\s+словам\s+продавца/i;
  const descriptionStart = sourceText.search(/(?:^|\n)\s*Описание\s*\n/i);
  const rawDescriptionSource = descriptionStart < 0
    ? sourceText
    : sourceText.slice(descriptionStart).replace(/^\s*Описание\s*/i, "");
  const descriptionSource = bulkImport
    ? rawDescriptionSource.replace(/\nКонтакт:[^\n]*\nИсточник:[^\n]*$/i, "")
    : rawDescriptionSource;
  const description = descriptionSource.split(/\n(?:ID:|Пожаловаться|Связаться с продавцом|Опубликовано)|\bКонтакт\s*:/i)[0]
    .replace(/(?<![\p{L}\p{N}_])(?:тел(?:ефон)?|моб(?:ильный)?|tel(?:ephone)?|phone)\.?\s*[:\-]?\s*(?:\+?\d[\d\s()\-]{6,}\d)?/giu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const roomLayout = sourceText.match(/(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{1,2})/);
  const rooms = field("Количество комнат", "Комнат") || roomLayout?.[1] || "";
  const floor = field("Этаж") || roomLayout?.[2] || "";
  const floors = field("Этажность дома", "Этажность") || roomLayout?.[3] || "";
  const layouts = Array.from(sourceText.matchAll(/(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{1,2})/g));
  const targetLayout = [rooms, floor, floors].join("/");
  const layoutPrice = layouts
    .filter(match => match.slice(1).map(Number).join("/") === targetLayout)
    .map(match => {
      const start = (match.index ?? 0) + match[0].length;
      const nextLayout = layouts.find(candidate => (candidate.index ?? 0) > (match.index ?? 0));
      const segment = sourceText.slice(start, nextLayout?.index ?? sourceText.length);
      const priceMatch = segment.match(/(?:цена|стоимость)\s*[:\-]?\s*(\d+(?:[\s\u00a0.,]\d{3})+|\d+(?:[.,]\d+)?)/i);
      return priceMatch ? {amount: priceMatch[1], context: segment} : null;
    })
    .filter((value): value is {amount: string; context: string} => value !== null)
    .at(-1);
  const priceNumberPattern = String.raw`(?:\d{1,3}(?:[\s\u00a0.,]\d{3})+|\d+)(?:[.,]\d+)?(?:\s*(?:тыс(?:яч)?|к))?`;
  const labeledPrice = sourceText.match(new RegExp(String.raw`(?:цена|стоимость)(?:\s+объекта)?\s*[:\-]?\s*(?:у\.?\s?е\.?|USD|\$|сум)?\s*(${priceNumberPattern})`, "i"));
  const explicitPrice = field("Цена", "Стоимость").match(new RegExp(priceNumberPattern, "i"))?.[0] ?? "";
  const currencyPrice = sourceText.match(new RegExp(String.raw`(${priceNumberPattern})\s*(?:у\.?\s?е\.?|USD|\$|сум)|(?:у\.?\s?е\.?|USD|\$)\s*(${priceNumberPattern})`, "i"));
  const priceLine = labeledPrice?.[1] || explicitPrice || layoutPrice?.amount || currencyPrice?.[1] || currencyPrice?.[2] || "";
  const priceContext = labeledPrice?.[0] || (explicitPrice ? sourceText : layoutPrice?.context || currencyPrice?.[0] || "");
  const mortgageAmountText = sourceText.match(/(?:сумма\s+под\s+ипотеку|под\s+ипотеку|ипотека\s+до)\s*[:\-]?\s*(\d{1,3}(?:[\s\u00a0.,]\d{3})+|\d{4,8})/i)?.[1]?.trim() ?? "";
  const mortgageAmountValue = Number(mortgageAmountText.replace(/\D/g, ""));
  const mortgageAmount = Number.isFinite(mortgageAmountValue) && mortgageAmountValue > 0 ? String(Math.round(mortgageAmountValue)) : "";
  const mortgageExplicitNo = /ипотек\w*\s*[:\-]\s*(?:нет|не доступна|не предусмотрена)/i.test(sourceText);
  const mortgageAvailable = !mortgageExplicitNo && Boolean(mortgageAmount || /ипотека\s*[:\-]\s*(?:да|доступна|есть)/i.test(sourceText));
  const complexCandidate = cleanComplex(field("ЖК", "Жилой комплекс", "Комплекс")
    || sourceText.match(/(?:^|[\s:])ЖК\s+([^,;\n.]+?)(?=\s+(?:узбум|ор-р|ориентир|м[\s-]*р|район|улица|улича|ул\.?|кирпич|\d{1,2}\s*\/)|[,;\.\n]|$)/i)?.[1].trim());
  const complex = complexCandidate.length <= 60 && !marketingNoise.test(complexCandidate) ? complexCandidate : "";
  const phoneText = sourceText.replace(/(?:цена|стоимость)\s*[:\-]?\s*\d+(?:[\s\u00a0.,]\d{3})+/gi, " ");
  const phonePattern = /(?<!\d)\+?\d[\d \t\u00a0()-]{6,}\d(?!\d)/g;
  const phoneLabelText = packageContact ? packageContact[1].trim() : field("Телефон", "Мобильный", "Номер телефона");
  const phoneCandidates = [
    ...Array.from(phoneLabelText.matchAll(phonePattern), match => match[0].trim()),
    ...(packageContact ? [] : Array.from(phoneText.matchAll(phonePattern), match => match[0].trim())),
  ];
  const phoneDigits = (candidate: string) => candidate.replace(/\D/g, "");
  const internationalPhone = phoneCandidates.find(candidate => /^998\d{9}$/.test(phoneDigits(candidate)));
  const localPhone = phoneCandidates.find(candidate => /^\d{9}$/.test(phoneDigits(candidate)));
  const phone = internationalPhone
    ? "+998 " + phoneDigits(internationalPhone).slice(3, 5) + " " + phoneDigits(internationalPhone).slice(5, 8) + " " + phoneDigits(internationalPhone).slice(8, 10) + " " + phoneDigits(internationalPhone).slice(10)
    : localPhone
      ? "+998 " + phoneDigits(localPhone).slice(0, 2) + " " + phoneDigits(localPhone).slice(2, 5) + " " + phoneDigits(localPhone).slice(5, 7) + " " + phoneDigits(localPhone).slice(7)
      : phoneLabelText.match(phonePattern)?.[0].trim() || "";
  const rawDistrict = field("Район")
    || sourceText.match(/Ташкент\s*,\s*([^,\n]*район)/i)?.[1].trim()
    || sourceText.match(/(Алмазарский|Бектемирский|Мирабадский|Мирзо-Улугбекский|Сергелийский|Учтепинский|Чиланзарский|Шайхантахурский|Юнусабадский|Яккасарайский|Яшнабадский|Янгихаётский)\s+район/i)?.[0]
    || description.match(/\(([^)]*район[^)]*)\)/i)?.[1]
    || "";
  const landmarkText = field("Ориентир", "Ор-р", "Ор-р.")
    || description.match(/(?:ориентир|ор-р\.?|рядом с|возле)\s*[:\-]?\s*([^\n,.]+(?:,\s*(?:ул\.?|улица|улича)\s*[^\n,.]+)?)/i)?.[1].trim()
    || "";
  const addressCandidate = field("Адрес", "Улица");
  const street = addressCandidate.match(/(?:улица|улича|ул\.?|проспект|пр-т|шоссе|проезд|квартал|массив|дом|д\.)\s*[^;\n]+/i)?.[0].trim()
    || description.match(/(?:улица|улича|ул\.?|проспект|пр-т|шоссе|проезд|квартал|массив|дом|д\.)\s*[^,\.\n]+/i)?.[0].trim()
    || "";
  const landmark = (landmarkText.split(/,\s*(?=(?:улица|улича|ул\.?))/i)[0].trim() || rawDistrict)
    .replace(/^\s*(?:ориентир|ор-р|ориентиры)\s*[:—–-]?\s*/i, "")
    .replace(/\s*[([]?\s*$/, "")
    .replace(/^[\s()[\]]+|[\s()[\]]+$/g, "")
    .replace(/\s+/g, " ").trim();
  const address = street
    .replace(/\([^)]*район[^)]*\)/ig, "")
    .replace(/\s*[([]?\s*(?:ориентир|ор-р|рядом с|возле)\b.*$/i, "")
    .replace(/[()[\]]/g, " ")
    .replace(/\s+/g, " ").replace(/[\s,;.-]+$/, "").trim();
  const quarterReference = sourceText.match(/(?:мкр\.?|микрорайон|квартал|кв-?л\.?|массив|мавзе)\s*(?:№\s*)?\d{1,3}(?:[- ]?(?:й|ый))?/i)?.[0].trim()
    || sourceText.match(/\d{1,3}(?:-й)?\s*(?:квартал|массив)/i)?.[0].trim()
    || "";
  const namedPlace = address ? "" : description.match(/(?:^|[\s,])([А-ЯЁ][\p{L}-]{2,})\s+\d{1,3}\s+(?:дом|д\.?|квартира|кв\.?|этаж)/u)?.[1] ?? "";
  const declaredDeal = bulkImport ? field("Тип сделки", "Сделка").toLowerCase() : "";
  const isRent = /^(продажа|sale)$/.test(declaredDeal) ? false
    : /^(аренда|rent)$/.test(declaredDeal) || offersRent(sourceText);
  const declaredType = bulkImport ? field("Тип недвижимости", "Категория").toLowerCase() : "";
  const inferredType = /коммерческ|нежил\w*\s+помещ|офис|торгов\w*\s+помещ|магазин|склад|бизнес[- ]центр/i.test(sourceText)
    ? "commercial"
    : /частн[а-яё]*\s+дом|коттедж|таунхаус|домовладение/i.test(sourceText)
      ? "houses"
      : /новострой\w*|первичн\w*\s+рынок/i.test(sourceText)
        ? "newbuild"
        : "apartment";
  const declaredTypes = new Map([
    ["дом", "houses"], ["частный дом", "houses"], ["квартира", "apartment"],
    ["новостройка", "newbuild"], ["коммерческое помещение", "commercial"],
  ]);
  const propertyType = declaredTypes.get(declaredType) ?? inferredType;
  const categoryType = propertyType === "newbuild" && !bulkImport ? "apartment" : propertyType;
  const listingCategory = categoryType + "-" + (isRent ? "rent" : "sale");
  const titleSeed = field("Название", "Заголовок");
  const usableTitleSeed = titleSeed.length <= 70 && !marketingNoise.test(titleSeed) ? titleSeed : "";
  const titleAnchor = complex ? "ЖК " + complex : landmark && landmark !== rawDistrict ? landmark : namedPlace || quarterReference;
  const titleBase = [rawDistrict, titleAnchor]
    .filter((part, index, all) => Boolean(part) && all.indexOf(part) === index)
    .join(" · ")
    || usableTitleSeed
    || (rooms ? rooms + "-комнатная " + (propertyType === "houses" ? "дом" : propertyType === "commercial" ? "коммерческое помещение" : "квартира") : propertyType === "houses" ? "Дом" : propertyType === "commercial" ? "Коммерческое помещение" : "Квартира");
  const urgentTitle = /срочн/i.test(description) ? "Срочно" : "";
  const area = field("Общая площадь", "Площадь").match(/\d+(?:[.,]\d+)?/)?.[0].replace(",", ".")
    ?? description.match(/площад[ьи][^\d]*(\d+(?:[.,]\d+)?)/i)?.[1].replace(",", ".")
    ?? "";
  const title = [urgentTitle, titleBase, rooms ? rooms + "/" + (floor || "?") + "/" + (floors || "?") : "", area ? area + " м²" : ""]
    .filter(Boolean);
  const condition = field("Ремонт", "Состояние")
    || description.match(/(?:состояние|ремонт)\s*[:\-]?\s*(.+?)(?=\s*(?:укомплект|мебел|срочно|телефон|$))/i)?.[1].trim()
    || "";
  const cleanDescription = description
    .split(/(?<=[.!?])\s+|\n+/)
    .map(sentence => sentence.trim())
    .filter(sentence => sentence.length >= 18 && !marketingNoise.test(sentence) && !editorialNoise.test(sentence))
    .filter(sentence => !/^(?:срочно\s+)?(?:продаю|продается|продаётся|продам|срочная продажа)(?=\s|$|[.,!])/i.test(sentence))
    .filter(sentence => !/^(?:НОВОСТРОЙКИ|ПРОДАЖА|ОТДЕЛ ПРОДАЖ|СООБЩЕНИЕ|ПОЛЬЗОВАТЕЛЬ)(?=\s|$|[.,!])/i.test(sentence))
    .filter(sentence => !/[•·].*[•·]/.test(sentence))
    .filter(sentence => !/^(?:ID|Телефон|Цена|Стоимость|Этаж|Этажность|Площадь|Комнат|Район)\s*:/i.test(sentence))
    .map(sentence => sentence
      .replace(/(?:\+?\d{1,3}[\s()-]*)?(?:\d{2,3}[-\s()]){2,4}\d{2,4}/g, "")
      .replace(/(?:цена|стоимость)\s*[:\-]?\s*[\d\s.,]+/gi, "")
      .replace(/[\d\s.,]+\s*(?:у\.?\s?е\.?|USD|\$|сум)/gi, "")
      .replace(/\s+/g, " ")
      .trim())
    .filter(sentence => sentence.length >= 18)
    .join(" ");
  const detectedAmenities = propertyAmenities
    .filter((amenity) => amenity.terms.test(cleanDescription + "\n" + description))
    .map((amenity) => amenity.id);
  const generatedDescription = [
    complex && `ЖК ${complex}.`,
    rawDistrict && rawDistrict + ".",
    street && `Адрес: ${street}.`,
    landmark && landmark !== rawDistrict && "Ориентир: " + landmark + ".",
    rooms && `${rooms} комнаты.`,
    floor && floors && `Этаж ${floor} из ${floors}.`,
    area && `Площадь ${area} м².`,
    condition && `${condition}.`,
    /кирпич/i.test(description) && "Кирпичный дом.",
    /мебел|укомплект/i.test(description) && /техник/i.test(description)
      ? "С мебелью и бытовой техникой."
      : /мебел|укомплект/i.test(description) ? "С мебелью." : "",
    /срочно/i.test(description) && (isRent ? "Срочная аренда." : "Срочная продажа."),
    cleanDescription,
  ].filter(Boolean).join(" ").replace(/\s+/g, " ").replace(/(?:\.\s*){2,}/g, ". ").trim();
  const amountText = priceLine.replace(/\s*(?:тыс(?:яч)?|к)\s*$/i, "").replace(/[^\d.,]/g, "").trim();
  const priceMultiplier = /(?:тыс(?:яч)?|к)\s*$/i.test(priceLine) ? 1000 : 1;
  const priceNumber = Number(/[.,]\d{3}$/.test(amountText)
    ? amountText.replace(/[.,]/g, "")
    : amountText.replace(/,/g, ".")) * priceMultiplier;
  const amount = Number.isFinite(priceNumber) && priceNumber > 0
    ? String(bulkImport ? priceNumber : Math.round(priceNumber / 1000) * 1000)
    : "";
  return {
    images, title: title.join(" · "), complex, category: listingCategory,
    urgency: /срочн/i.test(description) ? "urgent" as const : "standard" as const,
    districtText: resolveLocation(field("Город"))?.label || resolveLocation(field("Район"))?.label || resolveDistrict(field("Район")) || resolveDistrict(addressCandidate) || resolveDistrict(sourceText),
    description: generatedDescription, price: amount,
    currencyConfirmed: !/(?:^|\s)сум(?:\s|$|[.,])/i.test(priceContext),
    mortgageAvailable,
    mortgageAmount,
    amenities: detectedAmenities,
    rooms, area, floor, floors, phone,
    sellerName: field("Имя продавца", "Продавец", "Контактное лицо"),
    condition,
    address, landmark,
    rent: isRent,
    changedRooms: description.match(/переделан\S*\s+в\s+(\d+)/i)?.[1] ?? "",
  };
}

export async function preparePhoto(original: File, index: number) {
  const bitmap = await createImageBitmap(original);
  try {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d", {willReadFrequently:true});
    if (!ctx) throw new Error("Браузер не поддерживает обработку фото.");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const {width:w, height:h} = canvas;
    const pixels = ctx.getImageData(0,0,w,h).data;
    const luminance = (i:number) => pixels[i]*0.2126 + pixels[i+1]*0.7152 + pixels[i+2]*0.0722;
    let sum = 0, count = 0;
    for (let i=0; i<pixels.length; i+=256) { sum += luminance(i); count++; }
    // Trim only near-solid black or white bands, up to 4% on each edge.
    function margin(vertical:boolean, reverse:boolean) {
      const size = vertical ? w : h, span = vertical ? h : w;
      let inset = 0;
      for (; inset < Math.floor(size * 0.04); inset++) {
        const at = reverse ? size-1-inset : inset;
        let min = 255, max = 0;
        for (let j=0; j<span; j+=Math.max(1,Math.floor(span/100))) {
          const value = luminance(4*(vertical ? j*w+at : at*w+j));
          min=Math.min(min,value); max=Math.max(max,value);
        }
        if (max>4 && min<251) break;
      }
      return inset;
    }
    const x=margin(true,false), y=margin(false,false);
    const width=w-x-margin(true,true), height=h-y-margin(false,true);
    canvas.width=width; canvas.height=height;
    ctx.filter = "brightness("+Math.min(1.15,Math.max(1,110/Math.max(1,sum/count)))+") contrast(1.025)";
    ctx.fillStyle="white"; ctx.fillRect(0,0,width,height);
    ctx.drawImage(bitmap,x*bitmap.width/w,y*bitmap.height/h,width*bitmap.width/w,height*bitmap.height/h,0,0,width,height);
    ctx.filter="none";
    const font=Math.max(1,Math.round(Math.min(width,height)*0.035));
    ctx.font="600 "+font+"px sans-serif"; ctx.textAlign="left"; ctx.textBaseline="top";
    ctx.shadowColor="black"; ctx.shadowBlur=font/5; ctx.fillStyle="rgba(255,255,255,.86)";
    ctx.fillText("A.G.A. Estate",font/2,font/2);
    const jpg = await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("Не удалось создать JPG.")),"image/jpeg",0.9));
    return new File([jpg],"aga-"+(index+1)+".jpg",{type:"image/jpeg"});
  } finally { bitmap.close(); }
}
