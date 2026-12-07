import { unzipSync, strFromU8 } from "fflate";

const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const nodes = (root: Element | Document, name: string) => Array.from(root.getElementsByTagNameNS("*", name));

export async function readListing(file: File) {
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
    if (!bytes || !/\.(jpe?g|png|webp|gif)$/i.test(path)) throw new Error("В документе есть неподдерживаемое изображение.");
    images.push(new File([new Uint8Array(bytes)], path.split("/").pop()!));
  }
  if (images.length > 20) throw new Error("В документе больше 20 фотографий.");
  const lines = nodes(body, "p")
    .map(p => nodes(p, "t").map(t => t.textContent).join("").trim())
    .filter(Boolean);
  const sourceText = lines.join("\n")
    .replace(/([а-яё])([А-ЯЁ][а-яё]{2,})/g, "$1 $2")
    .replace(/(\d)([А-ЯЁа-яё])/g, "$1 $2");
  const field = (...names: string[]) => {
    const label = names.join("|");
    const pattern = new RegExp("(?:^|\\n)\\s*(?:" + label + ")\\s*:\\s*([^\\n]+)", "i");
    return sourceText.match(pattern)?.[1].trim() ?? "";
  };
  const descriptionStart = sourceText.search(/(?:^|\n)\s*Описание\s*\n/i);
  const descriptionSource = descriptionStart < 0
    ? sourceText
    : sourceText.slice(descriptionStart).replace(/^\s*Описание\s*/i, "");
  const description = descriptionSource.split(/\n(?:ID:|Пожаловаться|Связаться с продавцом|Опубликовано)/i)[0].trim();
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
  const explicitPrice = field("Цена", "Стоимость").match(/\d+(?:[\s\u00a0.,]\d{3})+|\d+(?:[.,]\d+)?/)?.[0] ?? "";
  const currencyPrice = sourceText.match(/(?:цена\s*:?\s*)?([\d\s.,]+?\s*(?:у\.?\s?е\.?|USD|\$|сум))/i);
  const priceLine = layoutPrice?.amount || explicitPrice || currencyPrice?.[1]?.trim() || "";
  const priceContext = layoutPrice?.context || (explicitPrice ? sourceText : currencyPrice?.[0] || "");
  const complex = field("ЖК", "Жилой комплекс", "Комплекс")
    || sourceText.match(/(?:^|[\s:])ЖК\s+([^,;\n.]+?)(?=\s+(?:узбум|ор-р|ориентир|м[\s-]*р|район|улица|улича|ул\.?|кирпич|\d{1,2}\s*\/)|[,;\.\n]|$)/i)?.[1].trim()
    || "";
  const phoneText = sourceText.replace(/(?:цена|стоимость)\s*[:\-]?\s*\d+(?:[\s\u00a0.,]\d{3})+/gi, " ");
  const phonePattern = /(?<!\d)\+?\d[\d \t\u00a0()-]{6,}\d(?!\d)/g;
  const phoneLabelText = field("Телефон", "Мобильный", "Номер телефона");
  const phoneCandidates = [
    ...Array.from(phoneLabelText.matchAll(phonePattern), match => match[0].trim()),
    ...Array.from(phoneText.matchAll(phonePattern), match => match[0].trim()),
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
  const street = field("Адрес", "Улица")
    || description.match(/(?:улица|улича|ул\.?)\s*([^,\.\n]+)/i)?.[0].trim().replace(/^улича/i, "улица")
    || "";
  const landmark = landmarkText.split(/,\s*(?=(?:улица|улича|ул\.?))/i)[0].trim() || rawDistrict;
  const address = street || landmarkText.match(/(?:улица|улича|ул\.?)\s*[^,\.\n]+/i)?.[0].trim() || "";
  const titleSeed = field("Название", "Заголовок");
  const titleBase = complex ? "ЖК " + complex : rawDistrict || titleSeed || (rooms ? rooms + "-комнатная квартира" : "Квартира");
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
    .replace(/срочно\s+\d+\s+квартир[\s\S]*$/i, " ")
    .replace(/\b(?:ЖК\s+)?[A-ZА-ЯЁ][\w -]{1,35}\b(?=\s+(?:3?\s*\/\s*\d{1,2}\/\d{1,2}))/g, "")
    .replace(/\bЖК\s+.+?(?=\s+(?:узбум|м[\s-]*р|район|улица|ул\.?|\d{1,2}\s*\/))/i, "")
    .replace(/(?:ориентир|ор-р\.?)\s*[:\-]?\s*[^.\n]+/gi, "")
    .replace(/\([^)]*район[^)]*\)/gi, "")
    .replace(/(?:улица|улича|ул\.?)\s*[^,.\n]+/gi, "")
    .replace(/площад[ьи]\s*[:\-]?\s*\d+(?:[.,]\d+)?\s*(?:м2|м²)?/gi, "")
    .replace(/(?:состояние|ремонт)\s*[:\-]?\s*[^.\n]+?(?=\s*(?:укомплект|мебел|срочно|телефон|$))/gi, "")
    .replace(/дом\s+кирпичный/gi, "")
    .replace(/(?:укомплект|мебел|техник)[^.\n]*/gi, "")
    .replace(/срочно\s*\d+\s*квартир\S*:?/gi, "Срочная продажа.")
    .replace(/\b\d{1,2}\s*\/\s*\d{1,2}\s*\/\s*\d{1,2}\b/g, "")
    .replace(/(?:\+?\d{1,3}[\s()-]*)?(?:\d{2,3}[-\s()]){2,4}\d{2,4}/g, "")
    .replace(/(?:цена|стоимость)\s*[:\-]?\s*[\d\s.,]+/gi, "")
    .replace(/[\d\s.,]+\s*(?:у\.?\s?е\.?|USD|\$|сум)/gi, "")
    .replace(/срочно\s*/gi, "")
    .replace(/\d+\s*х?\s*комнатн\w*\s*(?:квартир\w*)?/gi, "")
    .replace(/\d+(?:[.,]\d+)?\s*(?:кв\.?\s*м|м2|м²)/gi, "")
    .replace(/(?:продам|продать|продаю|прода[её]тся)\s*/gi, "")
    .replace(/свою\s*/gi, "")
    .replace(/новые окна\s+акфа/gi, "Новые окна Акфа. ")
    .replace(/новые батареи/gi, "Новые батареи. ")
    .replace(/входная дверь\s+новая/gi, "Новая входная дверь. ")
    .replace(/красивый двор/gi, "Красивый двор. ")
    .replace(/\s+/g, " ")
    .replace(/\s*([,.;])\s*/g, "$1 ")
    .trim();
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
    /срочно/i.test(description) && "Срочная продажа.",
    cleanDescription,
  ].filter(Boolean).join(" ").replace(/\s+/g, " ").replace(/(?:\.\s*){2,}/g, ". ").trim();
  const amountText = priceLine.replace(/[^\d.,]/g, "").trim();
  const priceNumber = Number(/[.,]\d{3}$/.test(amountText)
    ? amountText.replace(/[.,]/g, "")
    : amountText.replace(/,/g, "."));
  const amount = Number.isFinite(priceNumber) && priceNumber > 0
    ? String(Math.round(priceNumber / 1000) * 1000)
    : "";
  return {
    images, title: title.join(" · "), complex,
    urgency: /срочн/i.test(description) ? "urgent" as const : "standard" as const,
    districtText: rawDistrict,
    description: generatedDescription, price: amount,
    currencyConfirmed: /USD|\$/.test(priceContext),
    rooms, area, floor, floors, phone,
    sellerName: field("Имя продавца", "Продавец", "Контактное лицо"),
    condition,
    address, landmark,
    rent: /сда[её]тся|в аренду/i.test(description),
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
