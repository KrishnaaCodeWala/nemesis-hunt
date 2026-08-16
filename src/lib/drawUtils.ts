/**
 * Shared canvas helpers.
 *
 * `drawFaceCircle` exists because every photo in the game was being stretched
 * into a square before being clipped to a circle: `drawImage(img, x, y, d, d)`.
 * Any non-square source (most phone photos, and the letterboxed dog-hit shot)
 * came out squashed or floating inside its own black bars. This crops the
 * largest centred square out of the source first — the canvas equivalent of
 * `object-fit: cover`.
 */

export function drawFaceCircle(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  cx: number,
  cy: number,
  r: number,
  fallback = "#e5e7eb"
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  if (img && img.complete && img.naturalWidth > 0) {
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;
    ctx.drawImage(img, sx, sy, side, side, cx - r, cy - r, r * 2, r * 2);
  } else {
    ctx.fillStyle = fallback;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  ctx.restore();
}
