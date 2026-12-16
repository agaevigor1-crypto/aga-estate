export type PhotoEditAction = "brighten" | "crop" | "watermark" | "mask";

export async function editListingPhoto(
  source: File | string,
  action: PhotoEditAction,
  point?: { x: number; y: number },
): Promise<File> {
  const blob = source instanceof File
    ? source
    : await fetch(source).then((response) => {
        if (!response.ok) throw new Error("Photo preview could not be loaded.");
        return response.blob();
      });
  const bitmap = await createImageBitmap(blob);
  const originalWidth = bitmap.width;
  const originalHeight = bitmap.height;
  const marginX = action === "crop" ? Math.round(originalWidth * 0.04) : 0;
  const marginY = action === "crop" ? Math.round(originalHeight * 0.04) : 0;
  const width = Math.max(1, originalWidth - marginX * 2);
  const height = Math.max(1, originalHeight - marginY * 2);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) { bitmap.close(); throw new Error("Canvas unavailable."); }

  if (action === "brighten") context.filter = "brightness(1.16) contrast(1.04)";
  context.drawImage(bitmap, marginX, marginY, width, height, 0, 0, width, height);
  context.filter = "none";

  if (action === "mask" && point) {
    const regionWidth = Math.max(64, Math.round(width * 0.24));
    const regionHeight = Math.max(36, Math.round(height * 0.14));
    const centerX = Math.max(0, Math.min(width, point.x * width));
    const centerY = Math.max(0, Math.min(height, point.y * height));
    const x = Math.max(0, Math.min(width - regionWidth, centerX - regionWidth / 2));
    const y = Math.max(0, Math.min(height - regionHeight, centerY - regionHeight / 2));
    const patch = document.createElement("canvas");
    patch.width = regionWidth;
    patch.height = regionHeight;
    const patchContext = patch.getContext("2d");
    if (patchContext) {
      patchContext.filter = `blur(${Math.max(8, Math.round(Math.min(width, height) * 0.018))}px)`;
      patchContext.drawImage(canvas, x, y, regionWidth, regionHeight, 0, 0, regionWidth, regionHeight);
      context.drawImage(patch, x, y, regionWidth, regionHeight);
    }
  }

  if (action === "watermark") {
    const fontSize = Math.max(18, Math.round(Math.min(width, height) * 0.045));
    const padding = Math.round(fontSize * 0.65);
    const label = "A.G.A. ESTATE";
    context.font = `600 ${fontSize}px Arial, sans-serif`;
    const labelWidth = context.measureText(label).width;
    context.fillStyle = "rgba(38, 16, 25, 0.58)";
    context.fillRect(width - labelWidth - padding * 2, height - fontSize - padding * 1.35, labelWidth + padding * 2, fontSize + padding);
    context.fillStyle = "rgba(255, 255, 255, 0.92)";
    context.textBaseline = "middle";
    context.fillText(label, width - labelWidth - padding, height - padding);
  }

  bitmap.close();
  const output = await new Promise<Blob>((resolve, reject) => canvas.toBlob(
    (result) => result ? resolve(result) : reject(new Error("Photo processing failed.")),
    "image/jpeg",
    0.9,
  ));
  const baseName = source instanceof File ? source.name.replace(/\.[^.]+$/, "") : "property-photo";
  return new File([output], `${baseName || "property-photo"}.jpg`, { type: "image/jpeg", lastModified: Date.now() });
}
