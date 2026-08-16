/**
 * Procedural background scenery: sky, hills, trees, bushes, ferns, grass,
 * livestock and distant wildlife — across three times of day.
 *
 * Shared deliberately between the in-game canvas and the menu backdrop
 * (`components/Scenery.tsx`) so every screen looks like the same field.
 *
 * Seeded PRNG, so the layout is stable frame to frame and identical across
 * re-mounts. The static layers (sky, hills, trees, ground, bushes) are baked
 * once into an offscreen canvas per size/time-of-day change and blitted each
 * frame; only the things that move are re-drawn.
 *
 * Time of day is a palette swap plus a couple of extras (stars at night, bats
 * instead of small birds). Everything that draws on top of the backdrop pulls
 * its colours from `sc.palette`, so nothing has to branch on the mode.
 */

export type TimeOfDay = "day" | "noon" | "night";

/* The setting is chosen between games and has to survive a route change
   (/sets and /leaderboard are separate pages), so it lives in localStorage
   rather than in React state alone. */
const TIME_KEY = "nemesis-hunt:time-of-day";

export function loadTimeOfDay(): TimeOfDay {
  if (typeof window === "undefined") return "day";
  const v = window.localStorage.getItem(TIME_KEY);
  return v === "night" || v === "noon" || v === "day" ? v : "day";
}

export function saveTimeOfDay(t: TimeOfDay) {
  try {
    window.localStorage.setItem(TIME_KEY, t);
  } catch {}
}

export interface Palette {
  skyTop: string;
  skyMid: string;
  skyHaze: string;
  hillFar: string;
  hillNear: string;
  groundTop: string;
  groundMid: string;
  groundBottom: string;
  trunk: string;
  canopy: [string, string, string];
  bush: [string, string, string];
  blades: [string, string, string, string];
  fern: [string, string];
  cloud: string;
  cloudAlpha: number;
  /** Sun or moon baked into the sky. */
  discCore: string;
  discGlow: string;
  discRadius: number;
  stars: number;
  /** Wildlife drifting across the sky, and how dark it reads. */
  wildlife: "birds" | "bats";
  wildlifeColor: string;
  /** Overlay wash tinting the whole field (night blue, evening amber). */
  wash: string | null;
}

export const PALETTES: Record<TimeOfDay, Palette> = {
  day: {
    skyTop: "#5fb3e0",
    skyMid: "#a8d8ef",
    skyHaze: "#f0dfae",
    hillFar: "#8fa07a",
    hillNear: "#5f7350",
    groundTop: "#6f8f3c",
    groundMid: "#557528",
    groundBottom: "#2f4715",
    trunk: "#3b2a17",
    canopy: ["#2f4a24", "#3a5a2b", "#274020"],
    bush: ["#3f6212", "#365314", "#4d7c1f"],
    blades: ["#24390f", "#2f4a14", "#3d5f1a", "#1b2c0a"],
    fern: ["#16240b", "#27400f"],
    cloud: "#ffffff",
    cloudAlpha: 0.85,
    discCore: "#fff3c4",
    discGlow: "rgba(255, 236, 170, 0.95)",
    discRadius: 26,
    stars: 0,
    wildlife: "birds",
    wildlifeColor: "rgba(30, 40, 60, 0.75)",
    wash: null,
  },
  noon: {
    // Late afternoon leaning to evening: low warm sun, amber haze.
    skyTop: "#3f6fae",
    skyMid: "#f0a86a",
    skyHaze: "#ffd9a0",
    hillFar: "#a08a63",
    hillNear: "#6d6247",
    groundTop: "#7d8a35",
    groundMid: "#5c6524",
    groundBottom: "#33380f",
    trunk: "#33220f",
    canopy: ["#3d4419", "#4d5620", "#2e3413"],
    bush: ["#59631a", "#464e15", "#6b7522"],
    blades: ["#2e3110", "#3d4216", "#4e551c", "#20230a"],
    fern: ["#1d2109", "#31360f"],
    cloud: "#ffd3a1",
    cloudAlpha: 0.9,
    discCore: "#ffe9b0",
    discGlow: "rgba(255, 160, 70, 0.85)",
    discRadius: 42,
    stars: 0,
    wildlife: "birds",
    wildlifeColor: "rgba(50, 30, 20, 0.7)",
    wash: "rgba(255, 150, 60, 0.10)",
  },
  night: {
    skyTop: "#070b1c",
    skyMid: "#101a3a",
    skyHaze: "#26304f",
    hillFar: "#232d47",
    hillNear: "#161d31",
    groundTop: "#20321a",
    groundMid: "#152311",
    groundBottom: "#0a1108",
    trunk: "#140f08",
    canopy: ["#12200f", "#182a14", "#0d180b"],
    bush: ["#16260c", "#101d09", "#1c3010"],
    blades: ["#0c1606", "#121f09", "#17280c", "#070f04"],
    fern: ["#060d03", "#0d1706"],
    cloud: "#5a6480",
    cloudAlpha: 0.35,
    discCore: "#eef1ff",
    discGlow: "rgba(200, 214, 255, 0.55)",
    discRadius: 30,
    stars: 110,
    wildlife: "bats",
    wildlifeColor: "rgba(8, 8, 14, 0.85)",
    wash: "rgba(20, 30, 70, 0.22)",
  },
};

export interface Cloud {
  x: number;
  y: number;
  s: number;
  v: number;
}

export interface Fern {
  x: number;
  y: number;
  s: number;
  flip: number;
  phase: number;
  dark: boolean;
}

export interface Blade {
  x: number;
  y: number;
  h: number;
  lean: number;
  w: number;
  color: string;
  phase: number;
}

export interface Livestock {
  kind: "cow" | "horse";
  x: number;
  /** Ground line the animal stands on — also drives its depth scaling. */
  y: number;
  scale: number;
  flip: number;
  phase: number;
}

/** Small birds (or bats) crossing the distant sky. Pure decoration. */
export interface Wildlife {
  x: number;
  y: number;
  s: number;
  v: number;
  phase: number;
}

export interface Scenery {
  /** Logical (CSS pixel) size — all drawing happens in these units. */
  w: number;
  h: number;
  /** Device pixel ratio the backdrop was baked at. */
  dpr: number;
  horizon: number;
  time: TimeOfDay;
  palette: Palette;
  backdrop: HTMLCanvasElement | null;
  clouds: Cloud[];
  ferns: Fern[];
  blades: Blade[];
  livestock: Livestock[];
  wildlife: Wildlife[];
}

/** Small fast seeded PRNG (mulberry32) — we only need repeatability, not quality. */
function rng(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HORIZON_FRAC = 0.65; // matches the sky/grass split the nemesis lanes assume

// ---------------------------------------------------------------- static bake

function drawHills(
  ctx: CanvasRenderingContext2D,
  w: number,
  horizon: number,
  rand: () => number,
  p: Palette
) {
  // Two ridges: a hazy far one and a solid near one, so there's depth at the horizon.
  const ridges = [
    { top: horizon - 74, amp: 26, color: p.hillFar, alpha: 0.75 },
    { top: horizon - 40, amp: 20, color: p.hillNear, alpha: 1 },
  ];
  for (const r of ridges) {
    ctx.save();
    ctx.globalAlpha = r.alpha;
    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.moveTo(0, horizon + 2);
    const step = 60;
    let phase = rand() * 10;
    for (let x = 0; x <= w + step; x += step) {
      const y = r.top + Math.sin(x / 130 + phase) * r.amp + Math.sin(x / 47 + phase * 2) * (r.amp * 0.3);
      ctx.lineTo(x, y);
      phase += 0.0001;
    }
    ctx.lineTo(w, horizon + 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** Tapered trunk with a couple of branches — the thing the old 4px rectangle lacked. */
function drawTrunk(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  s: number,
  height: number,
  p: Palette
) {
  ctx.fillStyle = p.trunk;
  ctx.beginPath();
  ctx.moveTo(x - 4 * s, baseY);
  ctx.lineTo(x - 2 * s, baseY - height * s);
  ctx.lineTo(x + 2 * s, baseY - height * s);
  ctx.lineTo(x + 4 * s, baseY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = p.trunk;
  ctx.lineWidth = 2.2 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, baseY - height * 0.62 * s);
  ctx.lineTo(x - 9 * s, baseY - height * 0.86 * s);
  ctx.moveTo(x, baseY - height * 0.74 * s);
  ctx.lineTo(x + 9 * s, baseY - height * 0.95 * s);
  ctx.stroke();
}

type TreeKind = "oak" | "pine" | "willow" | "gnarled";

function drawTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  s: number,
  kind: TreeKind,
  rand: () => number,
  p: Palette,
  apples: boolean
) {
  if (kind === "pine") {
    drawTrunk(ctx, x, baseY, s, 26, p);
    // three stacked tiers, darkest at the bottom
    for (let i = 0; i < 3; i++) {
      const tierY = baseY - (16 + i * 12) * s;
      const halfW = (18 - i * 4) * s;
      ctx.fillStyle = p.canopy[i % 3];
      ctx.beginPath();
      ctx.moveTo(x, tierY - 18 * s);
      ctx.lineTo(x + halfW, tierY + 4 * s);
      ctx.lineTo(x - halfW, tierY + 4 * s);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  if (kind === "gnarled") {
    // Bare, twisted, barely any leaves — breaks up a horizon of green blobs
    drawTrunk(ctx, x, baseY, s, 30, p);
    ctx.strokeStyle = p.trunk;
    ctx.lineWidth = 1.8 * s;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, baseY - 26 * s);
      ctx.quadraticCurveTo(x + dir * 12 * s, baseY - 38 * s, x + dir * 20 * s, baseY - 34 * s);
      ctx.moveTo(x + dir * 6 * s, baseY - 30 * s);
      ctx.lineTo(x + dir * 14 * s, baseY - 44 * s);
      ctx.stroke();
    }
    ctx.fillStyle = p.canopy[2];
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(
        x + (rand() - 0.5) * 30 * s,
        baseY - (34 + rand() * 10) * s,
        (7 + rand() * 5) * s,
        (5 + rand() * 3) * s,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    return;
  }

  if (kind === "willow") {
    drawTrunk(ctx, x, baseY, s, 22, p);
    ctx.fillStyle = p.canopy[1];
    ctx.beginPath();
    ctx.ellipse(x, baseY - 30 * s, 22 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // drooping fronds
    ctx.strokeStyle = p.canopy[0];
    ctx.lineWidth = 2 * s;
    ctx.lineCap = "round";
    for (let i = -4; i <= 4; i++) {
      const fx = x + i * 5 * s;
      ctx.beginPath();
      ctx.moveTo(fx, baseY - 30 * s);
      ctx.quadraticCurveTo(fx + 3 * s, baseY - 18 * s, fx + (i % 2 ? 4 : -4) * s, baseY - 6 * s);
      ctx.stroke();
    }
    return;
  }

  // oak: layered canopy with a visible crown edge, optionally fruiting
  drawTrunk(ctx, x, baseY, s, 24, p);
  const blobs = 5;
  for (let i = 0; i < blobs; i++) {
    ctx.fillStyle = p.canopy[i % 3];
    ctx.beginPath();
    ctx.ellipse(
      x + (rand() - 0.5) * 26 * s,
      baseY - (30 + rand() * 14) * s,
      (12 + rand() * 9) * s,
      (10 + rand() * 7) * s,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  if (apples) {
    for (let i = 0; i < 5; i++) {
      const ax = x + (rand() - 0.5) * 34 * s;
      const ay = baseY - (26 + rand() * 18) * s;
      ctx.fillStyle = "#c1272d";
      ctx.beginPath();
      ctx.arc(ax, ay, 2.6 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.beginPath();
      ctx.arc(ax - 0.9 * s, ay - 0.9 * s, 0.8 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

const FLOWER_COLORS = ["#f2c318", "#f7f3e4", "#d33a3a"]; // yellow, white, red

function drawBush(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  rand: () => number,
  p: Palette,
  flowering: boolean
) {
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = p.bush[i % 3];
    ctx.beginPath();
    ctx.ellipse(
      x + (rand() - 0.5) * 26 * s,
      y - rand() * 10 * s,
      (12 + rand() * 10) * s,
      (9 + rand() * 6) * s,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  if (!flowering) return;
  // Each bush commits to one colour — a bush speckled with all three reads as
  // confetti rather than a flowering shrub.
  const colour = FLOWER_COLORS[Math.floor(rand() * FLOWER_COLORS.length)];
  const petals = 5 + Math.floor(rand() * 5);
  for (let i = 0; i < petals; i++) {
    const fx = x + (rand() - 0.5) * 30 * s;
    const fy = y - rand() * 16 * s;
    const r = 1.7 * s;
    ctx.fillStyle = colour;
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * r, fy + Math.sin(a) * r, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#8a6b12";
    ctx.beginPath();
    ctx.arc(fx, fy, r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function bakeBackdrop(
  w: number,
  h: number,
  horizon: number,
  rand: () => number,
  p: Palette,
  dpr: number
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  // Baked at device resolution, drawn back at logical size — otherwise the
  // whole backdrop is a low-res image stretched over a high-res canvas.
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const ctx = c.getContext("2d")!;
  ctx.scale(dpr, dpr);

  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, p.skyTop);
  sky.addColorStop(0.55, p.skyMid);
  sky.addColorStop(1, p.skyHaze);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 1);

  // Stars, only where the palette asks for them
  if (p.stars > 0) {
    for (let i = 0; i < p.stars; i++) {
      const sx = rand() * w;
      const sy = rand() * horizon * 0.8;
      const r = rand() * 1.3 + 0.4;
      ctx.globalAlpha = 0.35 + rand() * 0.65;
      ctx.fillStyle = "#eaf0ff";
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Sun or moon
  const discX = w * 0.78;
  const discY = horizon - h * 0.34;
  const glow = ctx.createRadialGradient(discX, discY, 4, discX, discY, p.discRadius * 5);
  glow.addColorStop(0, p.discGlow);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(discX, discY, p.discRadius * 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.discCore;
  ctx.beginPath();
  ctx.arc(discX, discY, p.discRadius, 0, Math.PI * 2);
  ctx.fill();
  if (p.stars > 0) {
    // craters, and a bite out of the moon
    ctx.fillStyle = "rgba(150, 165, 205, 0.5)";
    for (const [cx, cy, cr] of [
      [-8, -6, 5],
      [6, 4, 7],
      [-2, 11, 3.5],
    ]) {
      ctx.beginPath();
      ctx.arc(discX + cx, discY + cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawHills(ctx, w, horizon, rand, p);

  // Treeline sitting on the horizon, with a mix of species
  const kinds: TreeKind[] = ["oak", "pine", "oak", "willow", "pine", "gnarled"];
  const treeCount = Math.round(w / 62) + 4;
  for (let i = 0; i < treeCount; i++) {
    const kind = kinds[Math.floor(rand() * kinds.length)];
    drawTree(
      ctx,
      rand() * (w + 40) - 20,
      horizon + 4 + rand() * 8,
      0.75 + rand() * 0.7,
      kind,
      rand,
      p,
      kind === "oak" && rand() < 0.45
    );
  }

  // Ground
  const ground = ctx.createLinearGradient(0, horizon, 0, h);
  ground.addColorStop(0, p.groundTop);
  ground.addColorStop(0.45, p.groundMid);
  ground.addColorStop(1, p.groundBottom);
  ctx.fillStyle = ground;
  ctx.fillRect(0, horizon, w, h - horizon);

  // Field texture: faint horizontal streaks that compress toward the horizon
  ctx.save();
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 40; i++) {
    const t = rand();
    const y = horizon + Math.pow(t, 1.7) * (h - horizon);
    ctx.strokeStyle = rand() < 0.5 ? p.groundTop : p.groundBottom;
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    const x0 = rand() * w;
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + 40 + rand() * 140, y + (rand() - 0.5) * 4);
    ctx.stroke();
  }
  ctx.restore();

  // Bushes along the treeline and through the mid-field, some in flower
  const bushCount = Math.round(w / 80) + 5;
  for (let i = 0; i < bushCount; i++) {
    const t = rand();
    drawBush(
      ctx,
      rand() * w,
      horizon + 6 + t * (h - horizon) * 0.5,
      0.7 + t * 0.9,
      rand,
      p,
      rand() < 0.55
    );
  }

  return c;
}

// ------------------------------------------------------------------- building

export function buildScenery(
  w: number,
  h: number,
  seed = 7,
  time: TimeOfDay = "day",
  dpr = 1
): Scenery {
  const horizon = Math.round(h * HORIZON_FRAC);
  const palette = PALETTES[time];
  const empty: Scenery = {
    w,
    h,
    dpr,
    horizon,
    time,
    palette,
    backdrop: null,
    clouds: [],
    ferns: [],
    blades: [],
    livestock: [],
    wildlife: [],
  };
  if (w <= 0 || h <= 0) return empty;

  const rand = rng(seed);

  const clouds: Cloud[] = [];
  for (let i = 0; i < 5; i++) {
    clouds.push({
      x: rand() * w,
      y: h * 0.06 + rand() * h * 0.3,
      s: 0.7 + rand() * 0.9,
      v: 3 + rand() * 6,
    });
  }

  // Distant birds — or bats after dark
  const wildlife: Wildlife[] = [];
  const flockSize = 7 + Math.round(rand() * 5);
  for (let i = 0; i < flockSize; i++) {
    wildlife.push({
      x: rand() * w,
      y: h * 0.05 + rand() * horizon * 0.55,
      s: 0.5 + rand() * 0.8,
      v: 10 + rand() * 22,
      phase: rand() * Math.PI * 2,
    });
  }

  // Foreground ferns: big, dark, clustered along the bottom edge
  const ferns: Fern[] = [];
  const fernCount = Math.max(6, Math.round(w / 90));
  for (let i = 0; i < fernCount; i++) {
    ferns.push({
      x: (i + rand() * 0.8) * (w / fernCount),
      y: h - 4 + rand() * 14,
      s: 0.75 + rand() * 0.85,
      flip: rand() < 0.5 ? -1 : 1,
      phase: rand() * Math.PI * 2,
      dark: rand() < 0.6,
    });
  }

  // Foreground grass blades along the bottom band
  const blades: Blade[] = [];
  const bladeCount = Math.max(70, Math.round(w * 0.45));
  for (let i = 0; i < bladeCount; i++) {
    const t = rand();
    blades.push({
      x: rand() * (w + 20) - 10,
      y: h - t * 26 + 6,
      h: 20 + rand() * 46 * (0.5 + t),
      lean: (rand() - 0.5) * 22,
      w: 2 + rand() * 3,
      color: palette.blades[Math.floor(rand() * palette.blades.length)],
      phase: rand() * Math.PI * 2,
    });
  }

  // Grazing livestock in the mid-field. Scenery, not targets — they're drawn by
  // the backdrop pass and never enter the nemesis list, so nothing can hit them.
  const livestock: Livestock[] = [];
  const herd = Math.max(3, Math.round(w / 220));
  for (let i = 0; i < herd; i++) {
    const depth = 0.15 + rand() * 0.5;
    livestock.push({
      kind: rand() < 0.62 ? "cow" : "horse",
      x: rand() * (w + 120) - 60,
      y: horizon + 14 + depth * (h - horizon) * 0.55,
      scale: 0.42 + depth * 0.75,
      flip: rand() < 0.5 ? -1 : 1,
      phase: rand() * Math.PI * 2,
    });
  }
  livestock.sort((a, b) => a.y - b.y); // far animals first

  return {
    w,
    h,
    dpr,
    horizon,
    time,
    palette,
    backdrop: bakeBackdrop(w, h, horizon, rand, palette, dpr),
    clouds,
    ferns,
    blades,
    livestock,
    wildlife,
  };
}

// -------------------------------------------------------------------- drawing

function drawCloud(ctx: CanvasRenderingContext2D, c: Cloud, x: number, p: Palette) {
  ctx.save();
  ctx.globalAlpha = p.cloudAlpha;
  ctx.fillStyle = p.cloud;
  ctx.beginPath();
  ctx.ellipse(x, c.y, 34 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 26 * c.s, c.y + 4 * c.s, 24 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 28 * c.s, c.y + 5 * c.s, 20 * c.s, 10 * c.s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Distant bird: the classic two-stroke silhouette, flapping. */
function drawDistantBird(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, flap: number) {
  const spread = 7 * s;
  const lift = flap * 4 * s;
  ctx.beginPath();
  ctx.moveTo(x - spread, y + lift);
  ctx.quadraticCurveTo(x - spread * 0.4, y - lift - 2 * s, x, y);
  ctx.quadraticCurveTo(x + spread * 0.4, y - lift - 2 * s, x + spread, y + lift);
  ctx.stroke();
}

/** Distant bat: angular membrane wings, no smooth curve to them. */
function drawDistantBat(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, flap: number) {
  const spread = 7 * s;
  const lift = flap * 4 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - spread * 0.45, y - lift * 0.6 - s);
  ctx.lineTo(x - spread * 0.75, y + lift * 0.4);
  ctx.lineTo(x - spread, y - lift * 0.3 - s);
  ctx.lineTo(x - spread * 0.5, y + s * 1.4);
  ctx.lineTo(x, y + s * 0.6);
  ctx.lineTo(x + spread * 0.5, y + s * 1.4);
  ctx.lineTo(x + spread, y - lift * 0.3 - s);
  ctx.lineTo(x + spread * 0.75, y + lift * 0.4);
  ctx.lineTo(x + spread * 0.45, y - lift * 0.6 - s);
  ctx.closePath();
  ctx.fill();
}

/** A grazing cow: white with dark patches, head down in the grass. */
function drawCow(ctx: CanvasRenderingContext2D, s: number, now: number, phase: number) {
  const graze = Math.sin(now / 1600 + phase) * 0.12;
  const swish = Math.sin(now / 480 + phase) * 0.35;

  ctx.fillStyle = "#3c3a38";
  for (const lx of [-22, -12, 14, 24]) {
    ctx.fillRect(lx * s, -20 * s, 5 * s, 21 * s);
  }

  ctx.save();
  ctx.translate(-30 * s, -40 * s);
  ctx.rotate(swish);
  ctx.strokeStyle = "#e8e6e1";
  ctx.lineWidth = 3 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-3 * s, 22 * s);
  ctx.stroke();
  ctx.fillStyle = "#3c3a38";
  ctx.beginPath();
  ctx.arc(-3 * s, 24 * s, 3.4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#f2efe8";
  ctx.beginPath();
  ctx.ellipse(0, -32 * s, 32 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, -32 * s, 32 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "#2f2d2b";
  ctx.beginPath();
  ctx.ellipse(-14 * s, -36 * s, 11 * s, 8 * s, 0.3, 0, Math.PI * 2);
  ctx.ellipse(12 * s, -27 * s, 9 * s, 7 * s, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(30 * s, -34 * s);
  ctx.rotate(0.5 + graze);
  ctx.fillStyle = "#f2efe8";
  ctx.beginPath();
  ctx.ellipse(0, 10 * s, 8 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#d9b9a6";
  ctx.beginPath();
  ctx.ellipse(0, 20 * s, 5.5 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2f2d2b";
  ctx.beginPath();
  ctx.ellipse(-8 * s, 2 * s, 4.5 * s, 2.6 * s, -0.4, 0, Math.PI * 2);
  ctx.ellipse(8 * s, 2 * s, 4.5 * s, 2.6 * s, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e3d4b0";
  ctx.beginPath();
  ctx.ellipse(-5 * s, -3 * s, 3 * s, 1.8 * s, -0.9, 0, Math.PI * 2);
  ctx.ellipse(5 * s, -3 * s, 3 * s, 1.8 * s, 0.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A horse: taller, head up, mane and a long tail. */
function drawHorse(ctx: CanvasRenderingContext2D, s: number, now: number, phase: number) {
  const bob = Math.sin(now / 1900 + phase) * 0.08;
  const swish = Math.sin(now / 520 + phase) * 0.3;
  const coat = "#7b4a24";
  const mane = "#2e1b0c";

  ctx.fillStyle = "#5d3617";
  for (const lx of [-24, -14, 16, 26]) {
    ctx.fillRect(lx * s, -26 * s, 5.5 * s, 27 * s);
  }

  ctx.save();
  ctx.translate(-34 * s, -46 * s);
  ctx.rotate(swish);
  ctx.strokeStyle = mane;
  ctx.lineWidth = 6 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-8 * s, 14 * s, -2 * s, 28 * s);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.ellipse(0, -40 * s, 34 * s, 17 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(26 * s, -48 * s);
  ctx.rotate(-0.45 + bob);
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-8 * s, 8 * s);
  ctx.lineTo(10 * s, 4 * s);
  ctx.lineTo(14 * s, -24 * s);
  ctx.lineTo(0 * s, -24 * s);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(9 * s, -28 * s, 6 * s, 11 * s, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = mane;
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(-4 * s, 6 * s);
  ctx.lineTo(2 * s, -26 * s);
  ctx.stroke();
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(6 * s, -37 * s);
  ctx.lineTo(9 * s, -44 * s);
  ctx.lineTo(11 * s, -36 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Sky, hills, trees, ground, bushes, clouds, distant wildlife, livestock.
 *  Draw before the actors. */
export function drawSceneryBack(ctx: CanvasRenderingContext2D, sc: Scenery, now: number) {
  const p = sc.palette;
  if (sc.backdrop) ctx.drawImage(sc.backdrop, 0, 0, sc.w, sc.h);

  for (const c of sc.clouds) {
    const x = ((c.x + (now / 1000) * c.v) % (sc.w + 200)) - 100;
    drawCloud(ctx, c, x, p);
  }

  // Distant flock, drifting across and flapping on independent phases
  ctx.save();
  ctx.strokeStyle = p.wildlifeColor;
  ctx.fillStyle = p.wildlifeColor;
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  for (const b of sc.wildlife) {
    const x = ((b.x + (now / 1000) * b.v) % (sc.w + 80)) - 40;
    const y = b.y + Math.sin(now / 1400 + b.phase) * 6;
    const flap = Math.sin(now / (p.wildlife === "bats" ? 90 : 190) + b.phase);
    if (p.wildlife === "bats") drawDistantBat(ctx, x, y, b.s, flap);
    else drawDistantBird(ctx, x, y, b.s, flap);
  }
  ctx.restore();

  for (const a of sc.livestock) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = "#1e2f10";
    ctx.beginPath();
    ctx.ellipse(0, 0, 34 * a.scale, 6 * a.scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.scale(a.flip * a.scale, a.scale);
    if (a.kind === "cow") drawCow(ctx, 1, now, a.phase);
    else drawHorse(ctx, 1, now, a.phase);
    ctx.restore();
  }

  // Colour wash last, so the livestock and clouds sit under the same light
  if (p.wash) {
    ctx.fillStyle = p.wash;
    ctx.fillRect(0, 0, sc.w, sc.h);
  }
}

function drawFern(ctx: CanvasRenderingContext2D, f: Fern, sway: number, p: Palette) {
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.flip * f.s, f.s);
  ctx.rotate(sway);

  const len = 74;
  const cx = 10;
  const cy = -len * 0.55;
  const tipX = 30;
  const tipY = -len;

  ctx.strokeStyle = f.dark ? p.fern[0] : p.fern[1];
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(cx, cy, tipX, tipY);
  ctx.stroke();

  ctx.fillStyle = f.dark ? p.fern[0] : p.fern[1];
  for (let i = 1; i <= 9; i++) {
    const t = i / 10;
    const px = 2 * (1 - t) * t * cx + t * t * tipX;
    const py = 2 * (1 - t) * t * cy + t * t * tipY;
    const ll = 17 * (1 - t) + 5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(px + side * ll * 0.45, py - 2, ll * 0.55, 3.4, side * 0.75 - 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Foreground grass and ferns, gently swaying. Draw after the actors. */
export function drawSceneryFront(ctx: CanvasRenderingContext2D, sc: Scenery, now: number) {
  const t = now / 900;

  ctx.save();
  ctx.lineCap = "round";
  for (const b of sc.blades) {
    const sway = Math.sin(t + b.phase) * 5;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = b.w;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.quadraticCurveTo(b.x + b.lean * 0.4, b.y - b.h * 0.55, b.x + b.lean + sway, b.y - b.h);
    ctx.stroke();
  }
  ctx.restore();

  for (const f of sc.ferns) {
    drawFern(ctx, f, Math.sin(t * 0.7 + f.phase) * 0.06, sc.palette);
  }
}

// ------------------------------------------------- time-of-day transition

export interface CelestialSweep {
  to: TimeOfDay;
  born: number;
  duration: number;
}

/** Fraction of the sweep after which the new palette should be swapped in —
 *  the disc is covering the screen at this point, hiding the change. */
export const SWEEP_SWAP_AT = 0.45;

/**
 * The mode-change animation: the incoming sun or moon rushes at the camera,
 * fills the screen, and fades out — covering the palette swap that happens
 * behind it.
 */
export function drawCelestialSweep(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fx: CelestialSweep,
  now: number
) {
  const t = (now - fx.born) / fx.duration;
  if (t < 0 || t >= 1) return;

  const p = PALETTES[fx.to];
  const cx = w / 2;
  const cy = h * 0.4;
  const maxR = Math.hypot(w, h) * 0.75;
  // Ease-out zoom in, then fade the whole thing away
  const grow = 1 - Math.pow(1 - Math.min(1, t / SWEEP_SWAP_AT), 3);
  const r = 18 + grow * maxR;
  const alpha = t < SWEEP_SWAP_AT ? 1 : 1 - (t - SWEEP_SWAP_AT) / (1 - SWEEP_SWAP_AT);

  ctx.save();
  ctx.globalAlpha = alpha;

  const glow = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 1.6);
  glow.addColorStop(0, p.discGlow);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = p.discCore;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  if (fx.to === "night") {
    // craters, scaled with the disc
    ctx.fillStyle = "rgba(150, 165, 205, 0.5)";
    for (const [dx, dy, dr] of [
      [-0.3, -0.22, 0.17],
      [0.22, 0.15, 0.24],
      [-0.07, 0.4, 0.12],
    ]) {
      ctx.beginPath();
      ctx.arc(cx + dx * r, cy + dy * r, dr * r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fx.to === "noon") {
    // the evening sun arrives wrapped in cloud bands
    ctx.fillStyle = "rgba(255, 226, 190, 0.85)";
    for (const [dy, rx, ry] of [
      [-0.35, 1.15, 0.14],
      [0.12, 1.35, 0.18],
      [0.55, 1.0, 0.12],
    ]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy + dy * r, rx * r, ry * r, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // day: bright rays
    ctx.strokeStyle = "rgba(255, 244, 200, 0.85)";
    ctx.lineWidth = Math.max(2, r * 0.03);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + t * 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 1.02, cy + Math.sin(a) * r * 1.02);
      ctx.lineTo(cx + Math.cos(a) * r * 1.3, cy + Math.sin(a) * r * 1.3);
      ctx.stroke();
    }
  }
  ctx.restore();
}
