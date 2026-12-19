export type Options = {
  light: boolean;
  mark: boolean;
  corner: "left" | "right";
};
export interface LocalRemoval {
  version: string;
  process(
    file: File,
    mode: "LIGHT" | "STANDARD" | "EMPTY ROOM",
    signal: AbortSignal,
  ): Promise<File>;
}
// No provider until commercial licensing, resource and preservation checks pass.
export const removal: LocalRemoval | null = null;

export function adjust(data: Uint8ClampedArray) {
  let sum = 0,
    count = 0;
  for (let i = 0; i < data.length; i += 64) {
    sum += 0.213 * data[i] + 0.715 * data[i + 1] + 0.072 * data[i + 2];
    count++;
  }
  const lift = Math.max(-12, Math.min(20, (120 - sum / count) * 0.28));
  for (let i = 0; i < data.length; i += 4) {
    const y =
      (0.213 * data[i] + 0.715 * data[i + 1] + 0.072 * data[i + 2]) / 255;
    const delta = 4 * y * (1 - y) * (lift + (y - 0.5) * 6);
    for (let j = i; j < i + 3; j++) data[j] += delta;
  }
}

export async function processPhoto(file: File, options: Options) {
  const invalid = new Error("Нужен JPEG или PNG до 12 МБ и 16 Мп");
  if (!file.size || file.size > 12 * 1024 * 1024) throw invalid;
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (!(
    (file.type === "image/jpeg" &&
      bytes[0] === 255 &&
      bytes[1] === 216 &&
      bytes[2] === 255) ||
    (file.type === "image/png" && bytes.join() === "137,80,78,71,13,10,26,10")
  ))
    throw invalid;
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  try {
    const { width: w, height: h } = bitmap;
    if (w * h > 16000000 || Math.max(w, h) > 8192 || Math.min(w, h) < 64)
      throw invalid;

    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Нет памяти");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0);
    if (options.light) {
      const pixels = ctx.getImageData(0, 0, w, h);
      adjust(pixels.data);
      ctx.putImageData(pixels, 0, 0);
    }
    if (options.mark) {
      const size = Math.round(Math.min(w, h) * 0.038);
      ctx.font = "600 " + size + "px sans-serif";
      ctx.textAlign = options.corner;
      ctx.shadowColor = "#0009";
      ctx.shadowBlur = size / 5;
      ctx.fillStyle = "rgba(255,255,255,.65)";
      ctx.fillText(
        "A.G.A Estate",
        options.corner === "left" ? size : w - size,
        h - size,
      );
    }
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.94),
    );
    if (!blob) throw new Error("Ошибка JPEG");
    return new File([blob], "aga-preview.jpg", { type: blob.type });
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 0;
  }
}

export async function runQueue<T>(
  items: T[],
  signal: AbortSignal,
  work: (item: T) => Promise<void>,
  fail: (item: T) => void,
) {
  for (const item of new Set(items)) {
    if (signal.aborted) break;
    try {
      await work(item);
    } catch {
      if (!signal.aborted) fail(item);
    }
  }
}
