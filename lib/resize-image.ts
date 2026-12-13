/** New size with the longest side at `max`, or null when the image already fits. */
export function fitWithin(w: number, h: number, max: number): [number, number] | null {
  const k = max / Math.max(w, h);
  return k >= 1 ? null : [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

/**
 * Shrinks a picked photo in the browser before upload, so guests never download a 12 MP file.
 * JPEG stays JPEG. PNG and WebP become WebP, which keeps transparency (Safari writes PNG instead, which does too).
 * Anything that goes wrong returns the original file: a big photo beats no photo.
 */
export async function shrinkImage(file: File, max: number): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const size = fitWithin(bmp.width, bmp.height, max);
    if (!size) return file;
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = size;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bmp, 0, 0, ...size);
    bmp.close();
    const want = file.type === "image/jpeg" ? "image/jpeg" : "image/webp";
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, want, 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `photo.${blob.type.split("/")[1].replace("jpeg", "jpg")}`, { type: blob.type });
  } catch {
    return file;
  }
}
