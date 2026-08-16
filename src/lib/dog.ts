/**
 * The dog cameo.
 *
 * He used to be a floating DOM headshot pinned to an edge of the screen. Now he
 * has a body — a side-on hound drawn on the canvas whose head is the photo —
 * and he rises out of the grass, Duck Hunt style, rather than appearing.
 *
 * He is also shootable. That's the point of the "This is who you're hitting
 * btw" line: it fires when you actually hit *him*, not on every stray shot.
 */

import { drawFaceCircle } from "./drawUtils";

export interface DogCameo {
  x: number;
  groundY: number;
  scale: number;
  born: number;
  /** Total time on screen, including the rise and the sink. */
  duration: number;
  /** Bubble shown from the start (Gooners quotes). Empty for a plain pop-up. */
  quote: string;
  /** Line shown once the player shoots him. */
  hitText: string;
  normalSrc: string;
  hitSrc: string;
  hit: boolean;
  hitAt: number;
  faceNormal: HTMLImageElement | null;
  faceHit: HTMLImageElement | null;
}

const RISE_MS = 260;

/** 0 while underground, 1 fully risen — drives the pop-up and the sink. */
function risen(d: DogCameo, now: number) {
  const age = now - d.born;
  if (age < RISE_MS) return Math.max(0, age / RISE_MS);
  const left = d.duration - age;
  if (left < RISE_MS) return Math.max(0, left / RISE_MS);
  return 1;
}

/** Head centre in canvas space — also the target for hit-testing. */
export function dogHeadPoint(d: DogCameo, now: number) {
  const s = d.scale;
  const lift = risen(d, now);
  const baseY = d.groundY + (1 - lift) * 130 * s;
  return { x: d.x + 34 * s, y: baseY - 74 * s, r: 30 * s };
}

export function dogHitTest(d: DogCameo, now: number, px: number, py: number) {
  const h = dogHeadPoint(d, now);
  // Generous box: head plus the body behind it, so a shot at the dog connects.
  const dx = px - h.x;
  const dy = py - h.y;
  if (Math.sqrt(dx * dx + dy * dy) <= h.r * 1.25) return true;
  const bodyX = d.x - 8 * d.scale;
  const bodyY = h.y + 44 * d.scale;
  return Math.abs(px - bodyX) <= 52 * d.scale && Math.abs(py - bodyY) <= 30 * d.scale;
}

export function drawDog(ctx: CanvasRenderingContext2D, d: DogCameo, now: number) {
  const s = d.scale;
  const lift = risen(d, now);
  if (lift <= 0) return;

  const baseY = d.groundY + (1 - lift) * 130 * s;
  const head = dogHeadPoint(d, now);
  const wag = Math.sin(now / 110) * 0.5;

  ctx.save();
  ctx.translate(d.x, baseY);

  // Lean white hound with black spots. Spot positions are derived from the
  // dog's own x, so a given cameo keeps its markings while it's on screen
  // instead of flickering a new coat every frame.
  const coat = "#f4f1ea";
  const coatDark = "#cfc9bd";
  const cream = "#ffffff";
  const spot = "#191919";

  // ---- tail, wagging
  ctx.save();
  ctx.translate(-52 * s, -58 * s);
  ctx.rotate(wag);
  ctx.strokeStyle = coat;
  ctx.lineWidth = 6 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-18 * s, -18 * s, -8 * s, -40 * s);
  ctx.stroke();
  ctx.restore();

  // ---- hind legs (behind the body)
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.ellipse(-34 * s, -30 * s, 11 * s, 20 * s, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-38 * s, -30 * s, 9 * s, 32 * s);
  ctx.fillStyle = spot;
  ctx.beginPath();
  ctx.ellipse(-34 * s, -34 * s, 7 * s, 6 * s, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // ---- body
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.ellipse(-8 * s, -50 * s, 50 * s, 22 * s, -0.06, 0, Math.PI * 2);
  ctx.fill();
  // tuck-up behind the ribs, which is what makes a hound read as lean
  ctx.beginPath();
  ctx.ellipse(-26 * s, -54 * s, 24 * s, 17 * s, -0.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = cream;
  ctx.beginPath();
  ctx.ellipse(4 * s, -42 * s, 26 * s, 12 * s, -0.12, 0, Math.PI * 2);
  ctx.fill();

  // black spots, clipped to the body
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(-8 * s, -50 * s, 50 * s, 22 * s, -0.06, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = spot;
  for (const [sx, sy, sr] of [
    [-30, -56, 9],
    [-12, -44, 6.5],
    [8, -58, 7.5],
    [26, -46, 5.5],
    [-40, -46, 5],
  ]) {
    ctx.beginPath();
    ctx.ellipse(sx * s, sy * s, sr * s, sr * 0.78 * s, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // ---- front legs, tucked under the chest they hang from
  ctx.fillStyle = coat;
  ctx.fillRect(19 * s, -44 * s, 10 * s, 46 * s);
  ctx.fillRect(36 * s, -44 * s, 10 * s, 46 * s);
  ctx.fillStyle = spot;
  ctx.fillRect(19 * s, -30 * s, 10 * s, 7 * s);
  ctx.fillStyle = coatDark;
  ctx.fillRect(19 * s, -4 * s, 10 * s, 6 * s);
  ctx.fillRect(36 * s, -4 * s, 10 * s, 6 * s);

  // ---- chest and neck: one filled column running from the body all the way
  // up behind the head circle, so there's no gap under the face
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.ellipse(31 * s, -58 * s, 20 * s, 34 * s, 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = spot;
  ctx.beginPath();
  ctx.ellipse(22 * s, -72 * s, 8 * s, 7 * s, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // ---- ears, drawn behind the photo so they poke out either side
  ctx.save();
  ctx.fillStyle = spot;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(
      head.x + side * head.r * 0.86,
      head.y - head.r * 0.36,
      head.r * 0.36,
      head.r * 0.6,
      side * 0.5,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  ctx.restore();

  // ---- head: the photo, clipped round
  const face = d.hit ? d.faceHit : d.faceNormal;
  drawFaceCircle(ctx, face, head.x, head.y, head.r, cream);
  ctx.lineWidth = 3 * s;
  ctx.strokeStyle = "#3a2412";
  ctx.beginPath();
  ctx.arc(head.x, head.y, head.r, 0, Math.PI * 2);
  ctx.stroke();

  // ---- speech bubble
  const line = d.hit ? d.hitText : d.quote;
  if (line) drawBubble(ctx, head.x, head.y - head.r - 12 * s, line, s);
}

function drawBubble(ctx: CanvasRenderingContext2D, cx: number, bottomY: number, text: string, s: number) {
  const font = `${Math.round(15 * s)}px Rubik, sans-serif`;
  ctx.font = font;

  // wrap to a sane width
  const maxW = 190 * s;
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const trial = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(trial).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = trial;
    }
  }
  if (cur) lines.push(cur);

  const lineH = 19 * s;
  const padX = 12 * s;
  const padY = 9 * s;
  const w = Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width))) + padX * 2;
  const h = lines.length * lineH + padY * 2;
  const x = cx - w / 2;
  const y = bottomY - h;
  const r = 10 * s;

  ctx.save();
  ctx.fillStyle = "#fdf6e8";
  ctx.strokeStyle = "#3a2412";
  ctx.lineWidth = 2.5 * s;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // tail pointing down at the dog
  ctx.beginPath();
  ctx.moveTo(cx - 8 * s, y + h - 1);
  ctx.lineTo(cx + 2 * s, y + h + 13 * s);
  ctx.lineTo(cx + 10 * s, y + h - 1);
  ctx.closePath();
  ctx.fillStyle = "#fdf6e8";
  ctx.fill();

  ctx.fillStyle = "#241408";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  lines.forEach((l, i) => ctx.fillText(l, cx, y + padY + i * lineH));
  ctx.restore();
}
