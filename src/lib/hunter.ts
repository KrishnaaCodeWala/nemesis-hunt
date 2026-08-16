/**
 * The player's on-screen body (a hunter/farmer in plaid and overalls whose head
 * is the chosen character's photo) plus the gun FX: real bullets, muzzle flash,
 * smoke and impact dust.
 *
 * Why bullets are geometry and not a glowing line: the old shot FX was a bright
 * tracer with `shadowBlur`, which read as a laser. A bullet reads as a bullet
 * because of its silhouette (short brass slug, dark tip) and because it leaves
 * powder smoke behind it — so the glow is gone entirely and the trail is dust.
 *
 * The muzzle position is the single source of truth for where a shot starts:
 * `gunGeometry()` is used both to draw the gun and to spawn the bullet, so the
 * two can't drift apart.
 */

import { drawFaceCircle } from "./drawUtils";

export interface GunGeom {
  scale: number;
  shoulderX: number;
  shoulderY: number;
  angle: number;
  muzzleX: number;
  muzzleY: number;
}

export interface BulletFx {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  angle: number;
  spawnedAt: number;
  duration: number;
}

export interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  born: number;
  life: number;
  kind: "smoke" | "dust";
}

/** Figure scales a little with viewport width so it isn't comical on a tablet. */
function figureScale(w: number) {
  return Math.min(1.25, Math.max(0.82, w / 430));
}

const GUN_LENGTH = 86; // shoulder -> muzzle, before scaling

/* Figure layout, all measured up from the bottom edge of the canvas. The
   shoulder (and therefore the gun pivot) has to sit well below the head or the
   barrel swings across the face — which is exactly what it did on the first
   pass. Hips sit just off-screen so the hunter is waist-deep in the grass. */
const HIP_DY = 26; // below the bottom edge
const SHOULDER_DY = 92; // above the hips
const HEAD_DY = 150; // above the hips
const HEAD_R = 28;

export function gunGeometry(w: number, h: number, aimX: number, aimY: number): GunGeom {
  const scale = figureScale(w);
  const shoulderX = w / 2 + 14 * scale;
  const shoulderY = h + (HIP_DY - SHOULDER_DY) * scale;

  // Keep the barrel pointing upward-ish: atan2 gives (-PI, PI], and anything
  // >= 0 means the tap was below the shoulder, which would swing the gun into
  // the hunter's own lap. Snap those to the nearest near-horizontal bound.
  const min = -Math.PI + 0.09;
  const max = -0.09;
  let angle = Math.atan2(aimY - shoulderY, aimX - shoulderX);
  if (angle >= 0) angle = aimX >= shoulderX ? max : min;
  angle = Math.min(max, Math.max(min, angle));

  const len = GUN_LENGTH * scale;
  return {
    scale,
    shoulderX,
    shoulderY,
    angle,
    muzzleX: shoulderX + Math.cos(angle) * len,
    muzzleY: shoulderY + Math.sin(angle) * len,
  };
}

function plaidTorso(ctx: CanvasRenderingContext2D, s: number) {
  // Torso is drawn in local space with the hips at (0, 0) and shoulders up top.
  const halfW = 40 * s;
  const topW = 34 * s;
  const topY = -104 * s;

  ctx.beginPath();
  ctx.moveTo(-halfW, 30 * s);
  ctx.lineTo(halfW, 30 * s);
  ctx.lineTo(topW, topY);
  ctx.lineTo(-topW, topY);
  ctx.closePath();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#8c3b2f"; // flannel red
  ctx.fillRect(-halfW, topY, halfW * 2, 140 * s);
  ctx.strokeStyle = "rgba(0,0,0,0.30)";
  ctx.lineWidth = 2 * s;
  for (let x = -halfW; x < halfW; x += 13 * s) {
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x, 30 * s);
    ctx.stroke();
  }
  for (let y = topY; y < 30 * s; y += 13 * s) {
    ctx.beginPath();
    ctx.moveTo(-halfW, y);
    ctx.lineTo(halfW, y);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,225,170,0.22)";
  ctx.lineWidth = 1 * s;
  for (let x = -halfW + 6 * s; x < halfW; x += 13 * s) {
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x, 30 * s);
    ctx.stroke();
  }
  ctx.restore();

  // Denim overalls over the flannel
  ctx.fillStyle = "#31527d";
  ctx.beginPath();
  ctx.moveTo(-halfW, 30 * s);
  ctx.lineTo(halfW, 30 * s);
  ctx.lineTo(topW * 0.86, -58 * s);
  ctx.lineTo(-topW * 0.86, -58 * s);
  ctx.closePath();
  ctx.fill();
  // Straps
  ctx.strokeStyle = "#31527d";
  ctx.lineWidth = 8 * s;
  ctx.beginPath();
  ctx.moveTo(-18 * s, -58 * s);
  ctx.lineTo(-24 * s, topY);
  ctx.moveTo(18 * s, -58 * s);
  ctx.lineTo(24 * s, topY);
  ctx.stroke();
  // Brass buckles
  ctx.fillStyle = "#d8a13a";
  ctx.fillRect(-27 * s, -62 * s, 8 * s, 7 * s);
  ctx.fillRect(19 * s, -62 * s, 8 * s, 7 * s);
  // Pocket stitch
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 1.5 * s;
  ctx.strokeRect(-14 * s, -46 * s, 28 * s, 22 * s);
}

function drawShotgun(ctx: CanvasRenderingContext2D, g: GunGeom, recoil: number) {
  const s = g.scale;
  ctx.save();
  ctx.translate(g.shoulderX, g.shoulderY);
  ctx.rotate(g.angle);
  ctx.translate(-8 * s * recoil, 0); // kick back along the barrel

  // Wooden stock behind the shoulder
  ctx.fillStyle = "#5b3a1c";
  ctx.beginPath();
  ctx.moveTo(-4 * s, -6 * s);
  ctx.lineTo(-34 * s, -2 * s);
  ctx.lineTo(-34 * s, 10 * s);
  ctx.lineTo(-4 * s, 6 * s);
  ctx.closePath();
  ctx.fill();

  // Barrel
  ctx.fillStyle = "#3f4348";
  ctx.fillRect(0, -5 * s, GUN_LENGTH * s, 8 * s);
  ctx.fillStyle = "#585e64";
  ctx.fillRect(0, -5 * s, GUN_LENGTH * s, 3 * s);

  // Fore-end wood + trigger guard
  ctx.fillStyle = "#6b4423";
  ctx.fillRect(18 * s, -3 * s, 26 * s, 9 * s);
  ctx.strokeStyle = "#2b2f33";
  ctx.lineWidth = 2.5 * s;
  ctx.beginPath();
  ctx.arc(6 * s, 10 * s, 5 * s, 0, Math.PI);
  ctx.stroke();

  // Front bead sight
  ctx.fillStyle = "#c9a227";
  ctx.fillRect(GUN_LENGTH * s - 5 * s, -8 * s, 3 * s, 4 * s);
  ctx.restore();
}

function drawMuzzleFlash(ctx: CanvasRenderingContext2D, g: GunGeom, t: number) {
  // t: 0..1 through the flash. Short, hot, and gone — no lingering glow.
  const s = g.scale * (1 - t) * 1.4;
  if (s <= 0) return;
  ctx.save();
  ctx.translate(g.muzzleX, g.muzzleY);
  ctx.rotate(g.angle);
  ctx.globalAlpha = 1 - t;
  ctx.fillStyle = "#ffe9a3";
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = (i % 2 === 0 ? 20 : 8) * s;
    ctx.lineTo(Math.cos(a) * r * (i % 2 === 0 ? 1.2 : 1), Math.sin(a) * r * 0.7);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fff6d8";
  ctx.beginPath();
  ctx.ellipse(4 * s, 0, 9 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export interface HunterOpts {
  w: number;
  h: number;
  now: number;
  face: HTMLImageElement | null;
  geom: GunGeom;
  lastShotAt: number;
  jammed: boolean;
}

export function drawHunter(ctx: CanvasRenderingContext2D, o: HunterOpts) {
  const { w, h, now, face, geom } = o;
  const s = geom.scale;
  const cx = w / 2;
  const hipY = h + HIP_DY * s;

  const sinceShot = now - o.lastShotAt;
  const recoil = sinceShot < 110 ? 1 - sinceShot / 110 : 0;

  // Ground shadow
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = "#12200a";
  ctx.beginPath();
  ctx.ellipse(cx, h - 6 * s, 64 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(cx, hipY + recoil * 3 * s);
  plaidTorso(ctx, s);
  ctx.restore();

  // Support arm reaching to the fore-end of the barrel
  const foreX = geom.shoulderX + Math.cos(geom.angle) * 44 * s;
  const foreY = geom.shoulderY + Math.sin(geom.angle) * 44 * s;
  ctx.save();
  ctx.strokeStyle = "#8c3b2f";
  ctx.lineWidth = 13 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 26 * s, hipY - 86 * s);
  ctx.lineTo(foreX, foreY + 6 * s);
  ctx.stroke();
  ctx.restore();

  drawShotgun(ctx, geom, recoil);

  // Trigger arm, drawn over the stock
  ctx.save();
  ctx.strokeStyle = "#8c3b2f";
  ctx.lineWidth = 13 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx + 20 * s, hipY - 82 * s);
  ctx.lineTo(geom.shoulderX, geom.shoulderY + 5 * s);
  ctx.stroke();
  ctx.restore();

  // Head: the character's own photo, clipped to a circle, on a neck
  const headR = HEAD_R * s;
  const headY = hipY - HEAD_DY * s;
  ctx.save();
  ctx.fillStyle = "#c98d63";
  // Neck runs from the head down to the top of the torso (HEAD_DY - 104)
  ctx.fillRect(cx - 8 * s, headY, 16 * s, (HEAD_DY - 104) * s);

  drawFaceCircle(ctx, face, cx, headY, headR, "#e5c9a8");
  ctx.lineWidth = 3 * s;
  ctx.strokeStyle = "#2a1b0d";
  ctx.beginPath();
  ctx.arc(cx, headY, headR, 0, Math.PI * 2);
  ctx.stroke();

  // Cowboy hat. Crown first, then the band, then the brim over the top of both
  // so the crown looks seated in it rather than hovering above it.
  // Brim rides above the top of the head — at 0.6R it sat across the eyes and
  // hid the face the whole hat is there to frame.
  const brimY = headY - headR * 1.02;
  ctx.fillStyle = "#6b4423";
  ctx.beginPath();
  ctx.moveTo(cx - headR * 0.66, brimY + headR * 0.08);
  ctx.bezierCurveTo(
    cx - headR * 0.72,
    headY - headR * 1.95,
    cx + headR * 0.72,
    headY - headR * 1.95,
    cx + headR * 0.66,
    brimY + headR * 0.08
  );
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#3a2412";
  ctx.lineWidth = 2.5 * s;
  ctx.stroke();
  // crown crease
  ctx.strokeStyle = "#4f3018";
  ctx.lineWidth = 2.5 * s;
  ctx.beginPath();
  ctx.moveTo(cx, headY - headR * 1.78);
  ctx.lineTo(cx, headY - headR * 1.28);
  ctx.stroke();
  // band
  ctx.fillStyle = "#2f1c0c";
  ctx.fillRect(cx - headR * 0.66, brimY - headR * 0.24, headR * 1.32, headR * 0.24);
  ctx.fillStyle = "#c9a227";
  ctx.fillRect(cx + headR * 0.24, brimY - headR * 0.22, headR * 0.16, headR * 0.2);
  // brim, wide and slightly turned up at the edges
  ctx.fillStyle = "#7a4e26";
  ctx.beginPath();
  ctx.ellipse(cx, brimY, headR * 1.5, headR * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#3a2412";
  ctx.lineWidth = 2.5 * s;
  ctx.stroke();
  ctx.strokeStyle = "#9a6a36";
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  ctx.ellipse(cx, brimY - headR * 0.05, headR * 1.24, headR * 0.2, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();

  if (recoil > 0 && !o.jammed) drawMuzzleFlash(ctx, geom, 1 - recoil);
}

/** Brass slug with a dark tip, drawn along its own travel direction. */
export function drawBullet(ctx: CanvasRenderingContext2D, b: BulletFx, now: number) {
  const t = Math.min(1, (now - b.spawnedAt) / b.duration);
  if (t >= 1) return;
  const x = b.x0 + (b.x1 - b.x0) * t;
  const y = b.y0 + (b.y1 - b.y0) * t;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(b.angle);

  // Faint motion streak — short and grey, not a tracer
  ctx.strokeStyle = "rgba(90, 80, 60, 0.35)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(-5, 0);
  ctx.stroke();

  const brass = ctx.createLinearGradient(0, -3, 0, 3);
  brass.addColorStop(0, "#f2d27a");
  brass.addColorStop(0.5, "#c9992f");
  brass.addColorStop(1, "#8a6414");
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.ellipse(0, 0, 7, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#4a3a18";
  ctx.beginPath();
  ctx.ellipse(5, 0, 3, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPuffs(ctx: CanvasRenderingContext2D, puffs: Puff[], now: number) {
  ctx.save();
  for (const p of puffs) {
    const t = (now - p.born) / p.life;
    if (t >= 1) continue;
    const age = (now - p.born) / 1000;
    ctx.globalAlpha = (1 - t) * (p.kind === "smoke" ? 0.45 : 0.6);
    ctx.fillStyle = p.kind === "smoke" ? "#d8d3c6" : "#b49a6b";
    ctx.beginPath();
    ctx.arc(p.x + p.vx * age, p.y + p.vy * age, p.r * (1 + t * 1.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function spawnPuffs(
  puffs: Puff[],
  x: number,
  y: number,
  count: number,
  kind: Puff["kind"],
  now: number
) {
  for (let i = 0; i < count; i++) {
    puffs.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 40,
      vy: -10 - Math.random() * 30,
      r: 3 + Math.random() * 5,
      born: now,
      life: 420 + Math.random() * 380,
      kind,
    });
  }
}
