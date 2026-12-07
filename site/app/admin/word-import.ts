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
  const lines = nodes(body, "p").map(p => nodes(p, "t").map(t => t.textContent).join("").trim()).filter(Boolean);
  const field = (name: string) => lines.find(l => l.startsWith(name + ":"))?.slice(name.length + 1).trim() ?? "";
  const priceIndex = lines.findIndex(l => /^(?:Цена:\s*)?[\d\s.,]+\s*(у\.?\s?е\.?|USD|\$|сум)\s*$/i.test(l));
  const priceLine = lines[priceIndex] ?? "";
  const start = lines.indexOf("Описание");
  const description = start < 0 ? "" : lines.slice(start + 1).join("\n").split(/\n(?:ID:|Пожаловаться|Связаться с продавцом|Опубликовано)/)[0];
  return {
    images, title: field("Название") || (priceIndex > 0 ? lines[priceIndex - 1] : ""),
    districtText: lines.find(l => /район/i.test(l) && /Ташкент/i.test(l)) ?? "",
    description, price: priceLine.replace(/[^\d.,]/g, "").replace(/[.,]+$/, "").replace(",", "."),
    currencyConfirmed: /USD|\$/.test(priceLine),
    rooms: field("Количество комнат"), area: field("Общая площадь").match(/\d+(?:[.,]\d+)?/)?.[0].replace(",", ".") ?? "",
    floor: field("Этаж"), floors: field("Этажность дома"), condition: field("Ремонт"),
    address: field("Адрес") || description.match(/ул\.\s*[^,(\n]+/)?.[0].trim() || "",
    landmark: description.match(/ориентир\s*[-:–]\s*([^),.\n]+)/i)?.[1].trim() || "",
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
