import qrcode from "qrcode-generator";
import { wrapCardText, newsSite, newsTelegram } from "./instagram-news-content.mjs";
import type { NewsDraft } from "./instagram-news";

export function InstagramNewsCard({ draft, slide }: { draft: NewsDraft; slide: number }) {
  const qr = qrcode(0, "M");
  let modules = "";
  if (slide === 2) {
    const url = new URL(draft.source_url).href;
    qr.addData(url.length <= 240 ? url : newsSite + "/news#" + draft.id);
    qr.make();
    for (let y = 0; y < qr.getModuleCount(); y++) {
      for (let x = 0; x < qr.getModuleCount(); x++) {
        if (qr.isDark(y, x)) modules += `M${x+4} ${y+4}h1v1h-1z`;
      }
    }
  }
  const paragraphs = draft.caption.split(/\n\s*\n/).map(part => part.trim()).filter(Boolean);
  const summary = paragraphs.find(part => part !== draft.title && !/^(Источник:|Оригинал статьи:|Подробнее)/i.test(part));
  const lines = slide === 1 ? wrapCardText(draft.title, 25, 8) :
    wrapCardText(summary ?? "Читайте новости рынка недвижимости на сайте A.G.A. Estate.", 31, 7);
  return <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column",
    background: "#26131e", color: "#fff7ef", fontFamily: "Geist", padding: "78px 76px",
    border: "18px solid #8c3654" }}>
    <div style={{ display: "flex", fontSize: 38, color: "#e4ad91", letterSpacing: 3 }}>A.G.A. ESTATE</div>
    <div style={{ display: "flex", marginTop: 34, height: 4, background: "#e4ad91" }} />
    <div style={{ display: "flex", marginTop: 54, fontSize: 28, color: "#e4ad91" }}>
      {slide === 1 ? "НОВОСТИ НЕДВИЖИМОСТИ" : "ПОДРОБНОСТИ"}
    </div>
    <div style={{ display: "flex", flexDirection: "column", marginTop: 38, flexGrow: 1,
      fontSize: slide === 1 ? 59 : 41, lineHeight: 1.25 }}>
      {lines.map((line, index) => <div key={index} style={{ display: "flex" }}>{line}</div>)}
    </div>
    {slide === 2 && <div style={{ display: "flex", alignItems: "center", fontSize: 31, marginBottom: 24, color: "#fff7ef" }}>
      <svg width={280} height={280} viewBox={`0 0 ${qr.getModuleCount()+8} ${qr.getModuleCount()+8}`}>
        <rect width={qr.getModuleCount()+8} height={qr.getModuleCount()+8} fill="white" />
        <path fill="black" d={modules} />
      </svg>
      <div style={{ display: "flex", flexDirection: "column", marginLeft: 32 }}>
      <div style={{ display: "flex", color: "#e4ad91", marginBottom: 20 }}>Сканируйте QR для чтения</div>
      <div style={{ display: "flex" }}>Сайт · {newsSite.slice(8)}</div>
      <div style={{ display: "flex" }}>Telegram · {newsTelegram.slice(8)}</div>
      </div>
    </div>}
    <div style={{ display: "flex", height: 3, background: "#8c3654" }} />
    <div style={{ display: "flex", marginTop: 28, fontSize: 27, color: "#e4ad91" }}>
      {slide === 1 ? "Листайте дальше  /  1 из 2" : "Источник: " + draft.source_name.slice(0, 36) + "  /  2 из 2"}
    </div>
  </div>;
}
