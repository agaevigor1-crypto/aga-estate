import type { paymentSchedule, MortgageQuote, MortgageInputs } from "./mortgage-rules";
import type { MortgageProgram } from "./programs";

type Schedule = ReturnType<typeof paymentSchedule>;
export type ReportLabels = {
  title: string; price: string; down: string; loan: string; term: string; months: string;
  rate: string; automatic: string; manual: string; payment: string; interestTotal: string;
  columns: [string, string, string, string, string]; source: string; disclaimer: string; page: string;
};

export type MortgageReport = {
  program: MortgageProgram; input: MortgageInputs; quote: MortgageQuote;
  schedule: Schedule; manual: boolean; labels: ReportLabels; locale: string;
};

function filename(report: MortgageReport) {
  return "AGA-Estate-mortgage-" + report.program.id.replace(/[^a-z0-9-]/gi, "-");
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function csvCell(value: string | number) {
  let text = String(value);
  if (typeof value === "string" && /^[\s]*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

export function downloadMortgageCsv(report: MortgageReport) {
  const { program, input, quote, schedule, labels, manual, locale } = report;
  const decimal = (value: number) => new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 2 }).format(value);
  const rows: (string | number)[][] = [
    ["A.G.A. Estate", "https://www.agaestate.uz"],
    [labels.title, program.bank + " · " + program.name],
    [labels.price + " (UZS)", decimal(input.price)],
    [labels.down + " (%)", decimal(input.downPercent)],
    [labels.loan + " (UZS)", decimal(quote.loan)],
    [labels.term, input.months],
    [labels.rate, quote.parts.map((part) => decimal(part.rate) + "%").join(" / "), manual ? labels.manual : labels.automatic],
    [labels.payment + " (UZS)", decimal(quote.payment)],
    [labels.interestTotal + " (UZS)", decimal(quote.interest)],
    ...(program.source ? [[labels.source, program.source]] : []),
    [labels.disclaimer],
    [],
    labels.columns,
    ...schedule.map((row) => [row.month, decimal(row.payment), decimal(row.principal), decimal(row.interest), decimal(row.balance)]),
  ];
  saveBlob(new Blob(["\uFEFF", rows.map((row) => row.map(csvCell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }), filename(report) + ".csv");
}

// Render with system fonts so Cyrillic and Uzbek text work without a remote font
// or a PDF dependency. Each page is embedded as a JPEG in a standard PDF.
async function renderPage(report: MortgageReport, index: number, count: number): Promise<Uint8Array> {
  const canvas = document.createElement("canvas");
  canvas.width = 1190; canvas.height = 1684;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.scale(2, 2);
  const { program, input, quote, schedule, labels, manual, locale } = report;
  const money = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(n) + " UZS";
  const percent = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n) + "%";
  const text = (value: string, x: number, y: number, size = 10, color = "#28171e", bold = false, maxWidth?: number) => {
    ctx.fillStyle = color; ctx.font = (bold ? "bold " : "") + size + "px Arial, sans-serif";
    if (maxWidth) {
      while (value.length > 1 && ctx.measureText(value).width > maxWidth) value = value.slice(0, -1);
    }
    ctx.fillText(value, x, y);
  };
  const line = (y: number) => { ctx.fillStyle = "#eadde1"; ctx.fillRect(28, y, 539, 0.6); };
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 595, 842);
  ctx.fillStyle = "#781e38"; ctx.fillRect(0, 0, 595, 7);
  text("A.G.A. Estate", 28, 36, 19, "#781e38", true);
  text("www.agaestate.uz", 445, 34, 9, "#6c525d");
  text(labels.title, 28, 60, 15, "#28171e", true, 530);
  text(program.bank + " · " + program.name, 28, 78, 11, "#781e38", true, 530);
  let y = 98;
  if (index === 0) {
    const summary = [
      labels.price + ": " + money(input.price),
      labels.down + ": " + percent(input.downPercent) + " (" + money(input.price - quote.loan) + ")",
      labels.loan + ": " + money(quote.loan),
      labels.term + ": " + input.months + " " + labels.months,
      labels.rate + ": " + quote.parts.map((p) => money(p.amount) + " · " + percent(p.rate)).join(" / "),
      manual ? labels.manual : labels.automatic,
      labels.payment + ": " + money(quote.payment),
      labels.interestTotal + ": " + money(quote.interest),
    ];
    for (const item of summary) { text(item, 28, y, 10, "#4b3540", false, 539); y += 14; }
    if (program.source) {
      text(labels.source + ":", 28, y, 8, "#6c525d"); y += 11;
      for (let offset = 0; offset < program.source.length; offset += 105) {
        text(program.source.slice(offset, offset + 105), 28, y, 8, "#6c525d", false, 539); y += 10;
      }
    }
    y += 8;
  }
  ctx.fillStyle = "#f3e7ec"; ctx.fillRect(28, y - 10, 539, 20);
  const xs = [33, 108, 220, 333, 447];
  labels.columns.forEach((name, i) => text(name, xs[i], y + 3, 9, "#781e38", true, i === 0 ? 70 : 110));
  y += 23;
  const start = index === 0 ? 0 : 32 + (index - 1) * 43;
  const end = index === 0 ? Math.min(32, schedule.length) : Math.min(start + 43, schedule.length);
  for (const row of schedule.slice(start, end)) {
    const values = [String(row.month), money(row.payment), money(row.principal), money(row.interest), money(row.balance)];
    values.forEach((value, i) => text(value, xs[i], y, 8, "#28171e", false, i === 0 ? 70 : 109));
    line(y + 4); y += 14;
  }
  line(803);
  const disclaimerWords = labels.disclaimer.split(" ");
  let disclaimerLine = "", disclaimerY = 816;
  for (const word of disclaimerWords) {
    if ((disclaimerLine + " " + word).length > 90) { text(disclaimerLine, 28, disclaimerY, 8, "#6c525d"); disclaimerY += 10; disclaimerLine = ""; }
    disclaimerLine += (disclaimerLine ? " " : "") + word;
  }
  if (disclaimerLine) text(disclaimerLine, 28, disclaimerY, 8, "#6c525d");
  text(labels.page + " " + (index + 1) + "/" + count, 508, 832, 8, "#6c525d");
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
    (value) => value ? resolve(value) : reject(new Error("PDF image unavailable")), "image/jpeg", 0.92
  ));
  return new Uint8Array(await blob.arrayBuffer());
}

export async function downloadMortgagePdf(report: MortgageReport) {
  const count = Math.max(1, 1 + Math.ceil(Math.max(0, report.schedule.length - 32) / 43));
  const pages: Uint8Array[] = [];
  for (let i = 0; i < count; i++) pages.push(await renderPage(report, i, count));
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let length = 0;
  const append = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? encoder.encode(part) : part;
    chunks.push(bytes); length += bytes.byteLength;
  };
  const object = (id: number, content: string) => {
    offsets[id] = length; append(id + " 0 obj\n" + content + "\nendobj\n");
  };
  append("%PDF-1.4\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, "<< /Type /Pages /Count " + count + " /Kids [" + pages.map((_, i) => (3 + i * 3) + " 0 R").join(" ") + "] >>");
  pages.forEach((image, i) => {
    const page = 3 + i * 3, imageId = page + 1, content = page + 2;
    object(page, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 " + imageId + " 0 R >> >> /Contents " + content + " 0 R >>");
    offsets[imageId] = length;
    append(imageId + " 0 obj\n<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + image.byteLength + " >>\nstream\n");
    append(image); append("\nendstream\nendobj\n");
    const stream = "q 595 0 0 842 0 0 cm /Im0 Do Q";
    object(content, "<< /Length " + encoder.encode(stream).byteLength + " >>\nstream\n" + stream + "\nendstream");
  });
  const xref = length;
  append("xref\n0 " + offsets.length + "\n0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i++) append(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
  append("trailer\n<< /Size " + offsets.length + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF");
  const buffers = chunks.map((chunk) => chunk.buffer.slice(chunk.byteOffset, chunk.byteOffset + chunk.byteLength) as ArrayBuffer);
  saveBlob(new Blob(buffers, { type: "application/pdf" }), filename(report) + ".pdf");
}
