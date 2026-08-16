/**
 * The nemesis bird.
 *
 * Replaces the original "coloured ellipse with a face stuck on it": a bird only
 * reads as a bird from its silhouette, so this draws a teardrop body, a swept
 * tail fan, tucked-up legs and two wings that beat out of phase (the far wing
 * behind the body, the near wing over it). The uploaded face is still the head.
 *
 * The whole bird is drawn flipped to face its direction of travel — except the
 * head photo, which is drawn afterwards in unflipped space so nobody's face
 * comes out mirrored.
 */

import { NemesisType } from "./types";
import { drawFaceCircle } from "./drawUtils";

export interface BirdSubject {
  id: number;
  type: NemesisType;
  x: number;
  y: number;
  vx: number;
  size: number;
  hitsTaken: number;
  hitsRequired: number;
  triggered: boolean;
  charging: boolean;
  faceImg: HTMLImageElement | null;
}

/* Every bird is the same black carrion silhouette — the only thing that tells
   the types apart is the ring around the face. Keeping the plumage uniform is
   what makes them read as a hostile flock rather than a parade of colours. */
const PLUMAGE = {
  body: "#141416",
  dark: "#050506",
  light: "#33343a",
  underlight: "#5c1414", // faint red heat under the wings
};

/** Ring colour around the face — the one per-type cue that survives. */
const RING: Record<NemesisType, string> = {
  "cardboard-cutout": "#9ca3af",
  zoomer: "#38bdf8",
  boomer: "#a78bfa",
  "beef-enjoyer": "#ef4444",
  "big-mood": "#fbbf24",
  buzzkill: "#22c55e",
};

/**
 * One wing: a ragged, swept-back crow wing hinged at the shoulder. The primaries
 * are drawn as separate splayed spikes rather than a smooth edge — a torn
 * silhouette is most of what makes these read as menacing instead of cute.
 */
function drawWing(
  ctx: CanvasRenderingContext2D,
  s: number,
  angle: number,
  fill: string,
  edge: string
) {
  ctx.save();
  ctx.translate(s * 0.06, -s * 0.18);
  ctx.rotate(angle);

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-s * 0.36, -s * 0.56, -s * 0.94, -s * 0.44);
  // ragged trailing edge: three splayed primaries
  ctx.lineTo(-s * 0.72, -s * 0.26);
  ctx.lineTo(-s * 0.98, -s * 0.16);
  ctx.lineTo(-s * 0.66, -s * 0.06);
  ctx.lineTo(-s * 0.88, s * 0.1);
  ctx.lineTo(-s * 0.5, s * 0.06);
  ctx.quadraticCurveTo(-s * 0.24, s * 0.12, -s * 0.04, s * 0.12);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = edge;
  ctx.lineWidth = Math.max(1.2, s * 0.028);
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.18, -s * 0.04);
    ctx.lineTo(-s * (0.62 + i * 0.1), -s * (0.34 - i * 0.18));
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Bat wing: a clawed membrane stretched over finger bones. Same hinge and flap
 * as the crow wing so the flight animation is unchanged — only the shape is.
 */
function drawBatWing(
  ctx: CanvasRenderingContext2D,
  s: number,
  angle: number,
  fill: string,
  edge: string
) {
  ctx.save();
  ctx.translate(s * 0.06, -s * 0.18);
  ctx.rotate(angle);

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-s * 0.42, -s * 0.5);
  ctx.lineTo(-s * 1.02, -s * 0.36);
  // scalloped trailing edge between the finger bones
  ctx.quadraticCurveTo(-s * 0.78, -s * 0.06, -s * 0.66, -s * 0.16);
  ctx.quadraticCurveTo(-s * 0.46, s * 0.14, -s * 0.36, s * 0.02);
  ctx.quadraticCurveTo(-s * 0.18, s * 0.2, -s * 0.04, s * 0.12);
  ctx.closePath();
  ctx.fill();

  // finger bones
  ctx.strokeStyle = edge;
  ctx.lineWidth = Math.max(1.1, s * 0.025);
  ctx.lineCap = "round";
  for (const [ex, ey] of [
    [-1.0, -0.34],
    [-0.66, -0.16],
    [-0.36, 0.02],
  ]) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.06, -s * 0.02);
    ctx.lineTo(s * ex, s * ey);
    ctx.stroke();
  }
  // claw at the wrist
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, -s * 0.5);
  ctx.lineTo(-s * 0.48, -s * 0.62);
  ctx.stroke();
  ctx.restore();
}

export function drawBird(
  ctx: CanvasRenderingContext2D,
  n: BirdSubject,
  now: number,
  nocturnal = false
) {
  const { x, y, size: s, faceImg, type } = n;
  const p = PLUMAGE;
  const ring = RING[type];
  const facing = n.vx >= 0 ? 1 : -1;

  // Wing beat: faster while charging, slower for the lumbering types.
  const rate = n.charging ? 55 : type === "zoomer" ? 65 : type === "boomer" ? 190 : 110;
  const beat = Math.sin(now / rate + n.id);
  const bob = beat * s * 0.05;

  ctx.save();
  ctx.translate(x, y + bob);
  ctx.save();
  ctx.scale(facing, 1);

  // ---- far wing (behind the body, beating opposite the near one)
  const wing = nocturnal ? drawBatWing : drawWing;
  wing(ctx, s, -0.5 - beat * 0.5, p.dark, "rgba(0,0,0,0.25)");

  // ---- tail: a stubby membrane on bats, long ragged feathers on crows
  ctx.fillStyle = p.dark;
  ctx.beginPath();
  if (nocturnal) {
    ctx.moveTo(-s * 0.5, -s * 0.1);
    ctx.lineTo(-s * 0.78, s * 0.06);
    ctx.lineTo(-s * 0.6, s * 0.12);
    ctx.lineTo(-s * 0.74, s * 0.28);
    ctx.lineTo(-s * 0.44, s * 0.2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.moveTo(-s * 0.5, s * 0.02);
    ctx.lineTo(-s * 1.12, -s * 0.3);
    ctx.lineTo(-s * 0.9, -s * 0.08);
    ctx.lineTo(-s * 1.16, s * 0.04);
    ctx.lineTo(-s * 0.88, s * 0.16);
    ctx.lineTo(-s * 0.98, s * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.28)";
    ctx.lineWidth = Math.max(1, s * 0.022);
    ctx.beginPath();
    ctx.moveTo(-s * 0.55, s * 0.02);
    ctx.lineTo(-s * 0.98, -s * 0.1);
    ctx.moveTo(-s * 0.55, s * 0.06);
    ctx.lineTo(-s * 0.94, s * 0.12);
    ctx.stroke();
  }

  // ---- talons, hooked and open rather than tucked away
  ctx.strokeStyle = "#c2410c";
  ctx.lineWidth = Math.max(1.6, s * 0.042);
  ctx.lineCap = "round";
  for (const off of [-0.07, 0.07]) {
    const bx = s * (0.1 + off);
    const by = s * 0.36;
    ctx.beginPath();
    ctx.moveTo(bx, s * 0.26);
    ctx.lineTo(bx - s * 0.12, by);
    ctx.stroke();
    for (const claw of [-0.1, 0, 0.08]) {
      ctx.beginPath();
      ctx.moveTo(bx - s * 0.12, by);
      ctx.lineTo(bx - s * (0.2 + claw * 0.4), by + s * (0.12 + Math.abs(claw)));
      ctx.stroke();
    }
  }

  // ---- body: hunched, angular carrion shape rather than a plump breast
  ctx.fillStyle = p.body;
  ctx.beginPath();
  ctx.moveTo(s * 0.54, -s * 0.14);
  ctx.quadraticCurveTo(s * 0.66, s * 0.3, s * 0.14, s * 0.44);
  ctx.quadraticCurveTo(-s * 0.32, s * 0.5, -s * 0.58, s * 0.06);
  ctx.quadraticCurveTo(-s * 0.34, -s * 0.5, s * 0.06, -s * 0.46);
  ctx.quadraticCurveTo(s * 0.44, -s * 0.5, s * 0.54, -s * 0.14);
  ctx.closePath();
  ctx.fill();

  // faint red heat under the body, so the black silhouette still has volume
  ctx.fillStyle = p.underlight;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(s * 0.12, s * 0.24, s * 0.3, s * 0.14, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // raised hackles along the back
  ctx.strokeStyle = p.dark;
  ctx.lineWidth = Math.max(1.4, s * 0.03);
  ctx.lineJoin = "miter";
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.1);
  ctx.lineTo(-s * 0.36, -s * 0.34);
  ctx.lineTo(-s * 0.24, -s * 0.16);
  ctx.lineTo(-s * 0.1, -s * 0.44);
  ctx.lineTo(s * 0.04, -s * 0.2);
  ctx.lineTo(s * 0.18, -s * 0.46);
  ctx.stroke();

  ctx.strokeStyle = "rgba(0,0,0,0.6)";
  ctx.lineWidth = Math.max(1.5, s * 0.035);
  ctx.beginPath();
  ctx.moveTo(s * 0.54, -s * 0.14);
  ctx.quadraticCurveTo(s * 0.66, s * 0.3, s * 0.14, s * 0.44);
  ctx.quadraticCurveTo(-s * 0.32, s * 0.5, -s * 0.58, s * 0.06);
  ctx.stroke();

  // ---- neck, bridging body and head
  ctx.fillStyle = p.body;
  ctx.beginPath();
  ctx.moveTo(s * 0.18, -s * 0.3);
  ctx.lineTo(s * 0.56, -s * 0.22);
  ctx.lineTo(s * 0.5, -s * 0.52);
  ctx.closePath();
  ctx.fill();

  // ---- near wing, over the body
  wing(ctx, s, -0.15 + beat * 0.65, p.body, "rgba(0,0,0,0.3)");

  ctx.restore(); // undo the facing flip

  // ---- head: drawn unflipped so the photo is never mirrored
  const hx = facing * s * 0.44;
  const hy = -s * 0.5;
  const hr = s * 0.29;

  // ---- bat ears, behind the face circle
  if (nocturnal) {
    ctx.fillStyle = p.dark;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx + side * hr * 0.5, hy - hr * 0.7);
      ctx.lineTo(hx + side * hr * 0.95, hy - hr * 1.85);
      ctx.lineTo(hx + side * hr * 1.05, hy - hr * 0.45);
      ctx.closePath();
      ctx.fill();
    }
  }

  // beak, in front of the head
  // hooked black bill, curved down at the tip like a crow's
  ctx.fillStyle = "#1b1b1e";
  ctx.beginPath();
  ctx.moveTo(hx + facing * hr * 0.7, hy - hr * 0.2);
  ctx.quadraticCurveTo(
    hx + facing * hr * 1.6,
    hy - hr * 0.12,
    hx + facing * hr * 1.85,
    hy + hr * 0.3
  );
  ctx.quadraticCurveTo(hx + facing * hr * 1.3, hy + hr * 0.24, hx + facing * hr * 0.68, hy + hr * 0.46);
  ctx.closePath();
  ctx.strokeStyle = "#000";
  ctx.lineWidth = Math.max(1, s * 0.02);
  if (!nocturnal) {
    ctx.fill();
    ctx.stroke();
  }

  drawFaceCircle(ctx, faceImg, hx, hy, hr, p.light);

  // The face ring is the only colour on the bird — it is what identifies the type
  ctx.lineWidth = Math.max(2, s * 0.045);
  ctx.strokeStyle = ring;
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(1, s * 0.02);
  ctx.strokeStyle = "rgba(0,0,0,0.85)";
  ctx.beginPath();
  ctx.arc(hx, hy, hr + s * 0.028, 0, Math.PI * 2);
  ctx.stroke();

  // ---- multi-hit pips for Big Mood
  if (n.hitsRequired > 1) {
    // Tight little bar over the head; the old wide-spaced dots read as a
    // second pair of eyes floating above the bird.
    const pipW = s * 0.1;
    const total = n.hitsRequired * pipW * 1.4;
    for (let i = 0; i < n.hitsRequired; i++) {
      ctx.fillStyle = i < n.hitsTaken ? "rgba(255,255,255,0.22)" : ring;
      ctx.fillRect(hx - total / 2 + i * pipW * 1.4, hy - hr - s * 0.28, pipW, s * 0.07);
    }
    ctx.globalAlpha = 1;
  }

  // ---- saboteur, mid-theft: crackling aura around the thief
  if (n.triggered && type === "buzzkill") {
    ctx.strokeStyle = ring;
    ctx.lineWidth = 3;
    for (let i = 0; i < 2; i++) {
      const pulse = ((now / 420 + i * 0.5) % 1);
      ctx.globalAlpha = 1 - pulse;
      ctx.beginPath();
      ctx.arc(0, 0, s * (0.7 + pulse * 0.7), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // ---- charge warning ring
  if (n.triggered && type === "beef-enjoyer") {
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, s * 1.05, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export interface StealBolt {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  born: number;
  duration: number;
  jam: boolean;
}

/**
 * The Buzzkill's theft, made visible: a jagged bolt arcs from the bird to the
 * ability HUD and drags a stolen orb along it. Before this, the sabotage was
 * invisible — the fire rate just quietly halved and nothing on screen said why.
 */
export function drawStealBolt(ctx: CanvasRenderingContext2D, b: StealBolt, now: number) {
  const t = (now - b.born) / b.duration;
  if (t < 0 || t >= 1) return;

  const cx = (b.x0 + b.x1) / 2;
  const cy = Math.min(b.y0, b.y1) - 140;
  const at = (u: number) => ({
    x: (1 - u) * (1 - u) * b.x0 + 2 * (1 - u) * u * cx + u * u * b.x1,
    y: (1 - u) * (1 - u) * b.y0 + 2 * (1 - u) * u * cy + u * u * b.y1,
  });

  const hot = b.jam ? "#f87171" : "#4ade80";
  const cold = b.jam ? "#7f1d1d" : "#14532d";

  ctx.save();
  ctx.globalAlpha = 1 - t;

  // jagged discharge along the arc
  ctx.strokeStyle = cold;
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    ctx.moveTo(b.x0, b.y0);
    for (let i = 1; i <= 14; i++) {
      const u = i / 14;
      const p = at(u);
      // deterministic zig-zag, so the bolt doesn't reshuffle every frame
      const j = Math.sin(i * 12.9898 + b.born * 0.01 + pass * 3.1) * 14 * (1 - Math.abs(u - 0.5) * 2);
      ctx.lineTo(p.x + j, p.y + j * 0.6);
    }
    ctx.stroke();
    ctx.strokeStyle = hot;
    ctx.lineWidth = 2;
  }

  // drain rings left behind at the bird
  ctx.strokeStyle = hot;
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const rt = (t * 1.6 + i * 0.33) % 1;
    ctx.globalAlpha = (1 - rt) * (1 - t);
    ctx.beginPath();
    ctx.arc(b.x0, b.y0, 12 + rt * 54, 0, Math.PI * 2);
    ctx.stroke();
  }

  // the stolen thing, sliding up the arc
  const p = at(Math.min(1, t * 1.15));
  ctx.globalAlpha = 1 - t * 0.5;
  ctx.fillStyle = hot;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 11 - t * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0b0b0d";
  ctx.beginPath();
  ctx.arc(p.x, p.y, 5 - t * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
