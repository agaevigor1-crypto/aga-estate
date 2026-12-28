import type { Article, HouseArt, PlanArt } from "./journal";

const wine = "#781e38";
const walls = { old: "#d9b48a", stalin: "#e8cf9f", brick: "#c98263", panel: "#d5d2cf", gallery: "#d5d2cf", dorm: "#dccfb4", tower: "#d5d2cf", glass: "#e9e4e6" };

/** Условный фасад: показывает этажность и характер дома, а не конкретное здание. */
export function House({ floors, columns, kind }: HouseArt) {
  const storey = Math.min(22, 104 / floors), height = floors * storey, width = columns * 16 + 10;
  const x = (200 - width) / 2, top = 124 - height;
  return <g>
    {kind === "old" || kind === "stalin" || kind === "brick"
      ? <path d={`M${x - 5} ${top}L100 ${top - (kind === "old" ? 24 : 12)}L${x + width + 5} ${top}Z`} fill={kind === "old" ? "#9a5b3c" : "#8c5a48"} />
      : <rect x={x - 2} y={top - 4} width={width + 4} height="4" fill="#7d7276" />}
    <rect x={x} y={top} width={width} height={height} fill={walls[kind]} />
    {Array.from({ length: floors }, (_, floor) => <g key={floor}>
      {(kind === "panel" || kind === "gallery") && <path d={`M${x} ${top + floor * storey}h${width}`} stroke="#a9a3a3" strokeWidth=".8" />}
      {Array.from({ length: columns }, (_, column) => <rect key={column} x={x + 9 + column * 16} y={top + floor * storey + storey * .22} width={kind === "glass" ? 12 : 8} height={storey * .5} rx={kind === "stalin" ? 3 : .6} fill={(floor + column * 2) % 5 === 0 ? "#ffdf91" : "#55707f"} />)}
      {kind === "gallery" && <rect x={x} y={top + (floor + 1) * storey - storey * .3} width={width} height={storey * .22} fill="#8b7d80" />}
      {kind === "panel" && columns > 4 && <rect x={x + 37} y={top + (floor + 1) * storey - storey * .34} width="18" height={storey * .24} fill="#b5a9a9" />}
    </g>)}
    <rect x="96" y={124 - Math.min(14, storey * .8)} width="8" height={Math.min(14, storey * .8)} fill={wine} />
  </g>;
}

export function HousePicture({ house, className = "" }: { house: HouseArt; className?: string }) {
  return <svg viewBox="0 0 200 134" aria-hidden="true" className={className}>
    <rect width="200" height="134" fill="#eaf1f4" /><House {...house} /><rect y="124" width="200" height="10" fill="#a9bd93" />
  </svg>;
}

export function PlanPicture({ plan, title }: { plan: PlanArt; title: string }) {
  return <svg viewBox="-3 -3 206 126" role="img" aria-label={"Схема: " + title + ". " + plan.map(([, , , , label]) => label).join(", ")} className="w-full">
    {plan.map(([x, y, w, h, label]) => {
      const words = label.split(" "), size = 9;
      return <g key={label}>
        <rect x={x * 2} y={y * 2} width={w * 2} height={h * 2} fill={/Вход|Коридор|Санузел|↕/.test(label) ? "#f1e6ea" : "#fff"} stroke={wine} strokeWidth="2.5" />
        {(w > 60 ? [label] : words).map((word, index, all) => <text key={index} x={x * 2 + w} y={y * 2 + h + 3 + (index - (all.length - 1) / 2) * 11} textAnchor="middle" fontSize={size} fontWeight="600" fill="#3b2830">{word}</text>)}
      </g>;
    })}
  </svg>;
}

/** Обложка статьи в списке. */
export function Cover({ art, className = "" }: { art: Article["art"]; className?: string }) {
  if (typeof art !== "string") return <svg viewBox="0 0 200 134" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={className}><rect width="200" height="134" fill="#eaf1f4" /><House {...art} /><rect y="124" width="200" height="10" fill="#a9bd93" /></svg>;
  return <svg viewBox="0 0 200 134" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={className}>
    {art === "plan" && <><rect width="200" height="134" fill="#f3e6ea" /><g fill="#fff" stroke={wine} strokeWidth="4"><path d="M35 22h130v90H35z" /><path d="M95 22v52M95 58h70M35 74h38M89 74h6" fill="none" /></g><path d="M73 74a16 16 0 0 1 16 16" fill="none" stroke={wine} strokeWidth="1.5" /></>}
    {art === "wall" && <><rect width="200" height="134" fill="#e4d3c8" />{Array.from({ length: 7 }, (_, row) => Array.from({ length: 6 }, (_, column) => <rect key={row + "-" + column} x={column * 40 - (row % 2) * 20 + 1} y={row * 20 + 1} width="37" height="17" fill={column > 2 ? "#dfe1e1" : (row + column) % 3 ? "#bd6d4c" : "#a95a3c"} />))}</>}
    {art === "water" && <><rect width="200" height="134" fill="#d7e8ee" /><svg x="66" y="10.5" width="110" height="74" viewBox="0 0 200 134"><House floors={6} columns={5} kind="brick" /></svg><path d="M0 79h200v12H0z" fill="#a9bd93" /><path d="M0 91h200v43H0z" fill="#3f8197" /><path d="M10 103q12-6 24 0t24 0 24 0 24 0 24 0 24 0 24 0M-4 118q12-6 24 0t24 0 24 0 24 0 24 0 24 0 24 0" fill="none" stroke="#c5e2ea" strokeWidth="3" /></>}
    {art === "sun" && <><rect width="200" height="134" fill="#fbe3bd" /><circle cx="46" cy="42" r="19" fill="#e98b2c" /><path d="M46 12v-8M46 80v-8M16 42H8M84 42h-8M25 21l-6-6M73 69l-6-6M25 63l-6 6M73 15l-6 6" stroke="#e98b2c" strokeWidth="4" strokeLinecap="round" /><svg x="70" y="20" width="140" height="106" viewBox="0 0 200 134"><House floors={8} columns={5} kind="panel" /></svg><rect y="118" width="200" height="16" fill="#a9bd93" /></>}
    {art === "tips" && <><rect width="200" height="134" fill="#dfeae2" /><rect x="58" y="18" width="84" height="104" rx="8" fill="#fff" stroke={wine} strokeWidth="3" /><rect x="82" y="11" width="36" height="14" rx="5" fill={wine} />{[43, 67, 91].map((y) => <g key={y}><path d={`M70 ${y + 5}l5 6 10-12`} fill="none" stroke="#2f7a4d" strokeWidth="4" strokeLinecap="round" /><rect x="94" y={y + 2} width="36" height="5" rx="2" fill="#cbb7bf" /></g>)}</>}
    {art === "words" && <><rect width="200" height="134" fill="#e6e1f0" /><rect x="22" y="34" width="156" height="66" rx="14" fill="#fff" stroke={wine} strokeWidth="3" /><text x="100" y="80" textAnchor="middle" fontSize="38" fontWeight="800" fill={wine}>2/3/9</text></>}
  </svg>;
}
