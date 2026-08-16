"use client";

/**
 * Prepares and uploads a nemesis photo.
 *
 * Two things happen before it leaves the browser:
 *
 *  1. It's cropped to a centred square and downscaled to 512px. The game draws
 *     these into ~60px circles, so a 4000px phone photo is ~99% waste — and
 *     the crop matches what `drawFaceCircle` does at render time, so what you
 *     upload is what you'll see.
 *  2. It's re-encoded as JPEG at 0.82, which turns a typical 4 MB photo into
 *     roughly 40 KB.
 *
 * Falls back to a data URL if the upload fails (no Supabase configured, or
 * offline) so the Set builder still works locally — that Set just won't be
 * shareable until it's re-saved with storage available.
 */

const TARGET_PX = 512;
const JPEG_QUALITY = 0.82;

function squareCrop(img: HTMLImageElement): HTMLCanvasElement {
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = (img.naturalWidth - side) / 2;
  const sy = (img.naturalHeight - side) / 2;

  const canvas = document.createElement("canvas");
  canvas.width = TARGET_PX;
  canvas.height = TARGET_PX;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, side, side, 0, 0, TARGET_PX, TARGET_PX);
  }
  return canvas;
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("could not read image"));
    };
    img.src = url;
  });
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
}

export interface UploadResult {
  /** Storage URL, or a data URL if the upload couldn't happen. */
  sprite: string;
  stored: boolean;
}

export async function uploadPhoto(file: File): Promise<UploadResult> {
  const img = await loadImage(file);
  const canvas = squareCrop(img);
  const blob = await toBlob(canvas);
  if (!blob) throw new Error("could not encode image");

  try {
    const form = new FormData();
    form.append("file", new File([blob], "nemesis.jpg", { type: "image/jpeg" }));
    // Timeout, so a stalled upload on a bad mobile connection can't leave the
    // Save button disabled forever — it falls back to a local copy instead.
    const res = await fetch("/api/upload", {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(30000),
    });
    if (res.ok) {
      const { url } = await res.json();
      if (url) return { sprite: url, stored: true };
    }
  } catch {
    // fall through to the local copy
  }

  return { sprite: canvas.toDataURL("image/jpeg", JPEG_QUALITY), stored: false };
}
