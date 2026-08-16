"use client";

import { useEffect, useRef } from "react";
import {
  CelestialSweep,
  SWEEP_SWAP_AT,
  Scenery as SceneryData,
  TimeOfDay,
  buildScenery,
  drawCelestialSweep,
  drawSceneryBack,
  drawSceneryFront,
  loadTimeOfDay,
} from "@/lib/scenery";

/**
 * Live scenery backdrop for the menu screens, drawn with the same module the
 * game canvas uses — so the menus and the playfield are visibly the same place.
 * Purely decorative: fixed, behind everything, and click-through.
 *
 * It also owns the time-of-day transition, because switching is only allowed
 * between games. Pass `time` to drive it; omit it (on /sets, /leaderboard) and
 * it picks up whatever was last chosen.
 */
export default function Scenery({ time }: { time?: TimeOfDay }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneryRef = useRef<SceneryData | null>(null);
  const currentRef = useRef<TimeOfDay>("day");
  const sweepRef = useRef<CelestialSweep | null>(null);
  const viewRef = useRef({ w: 0, h: 0, dpr: 1 });

  // Start a sweep whenever the requested time changes. The first render just
  // adopts the stored value — no animation for something you didn't just press.
  const initialised = useRef(false);
  useEffect(() => {
    const next = time ?? loadTimeOfDay();
    if (!initialised.current) {
      initialised.current = true;
      currentRef.current = next;
      sceneryRef.current = null;
      return;
    }
    if (next === currentRef.current) return;
    sweepRef.current = { to: next, born: performance.now(), duration: 1100 };
  }, [time]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let raf = 0;

    function resize() {
      if (!canvas) return;
      // Same device-pixel treatment as the playfield: the backing store is
      // sized in device pixels, the drawing stays in CSS pixels.
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      viewRef.current = { w: window.innerWidth, h: window.innerHeight, dpr };
      sceneryRef.current = null;
    }
    resize();
    window.addEventListener("resize", resize);

    function tick(now: number) {
      const c = canvasRef.current;
      if (!c) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const ctx = c.getContext("2d");
      const view = viewRef.current;
      if (!ctx || view.w === 0) {
        raf = requestAnimationFrame(tick);
        return;
      }
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);

      // Mid-sweep, once the disc covers the screen, commit the new palette
      const sweep = sweepRef.current;
      if (sweep && (now - sweep.born) / sweep.duration >= SWEEP_SWAP_AT && currentRef.current !== sweep.to) {
        currentRef.current = sweep.to;
        sceneryRef.current = null;
      }
      if (sweep && now - sweep.born > sweep.duration) sweepRef.current = null;

      let sc = sceneryRef.current;
      if (
        !sc ||
        sc.w !== view.w ||
        sc.h !== view.h ||
        sc.dpr !== view.dpr ||
        sc.time !== currentRef.current
      ) {
        sc = buildScenery(view.w, view.h, 7, currentRef.current, view.dpr);
        sceneryRef.current = sc;
      }

      drawSceneryBack(ctx, sc, now);
      drawSceneryFront(ctx, sc, now);
      if (sweepRef.current) drawCelestialSweep(ctx, view.w, view.h, sweepRef.current, now);

      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="fixed inset-0 w-full h-full -z-10 pointer-events-none bg-sky-grass"
    />
  );
}

/** Sun / evening sun in cloud / moon, for the time-of-day buttons. */
export function SkyIcon({ mode }: { mode: TimeOfDay }) {
  if (mode === "night") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
        <path
          d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"
          fill="#eef1ff"
          stroke="#2f1c0c"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (mode === "noon") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
        <circle cx="12" cy="10" r="5.5" fill="#ffd166" stroke="#7d3f10" strokeWidth="1.3" />
        <path d="M3 16.5h18M5.5 19.5h13" stroke="#f6e6c8" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="12" r="5" fill="#ffe9a3" stroke="#7d3f10" strokeWidth="1.3" />
      <path
        d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M19.4 4.6l-2.1 2.1M6.7 17.3l-2.1 2.1"
        stroke="#ffe9a3"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** The three-way switcher shown on the screens between games. */
export function TimeControls({
  value,
  onChange,
}: {
  value: TimeOfDay;
  onChange: (t: TimeOfDay) => void;
}) {
  return (
    <div className="flex gap-2">
      {(["day", "noon", "night"] as TimeOfDay[]).map((mode) => (
        <button
          key={mode}
          onClick={() => onChange(mode)}
          aria-label={mode}
          className={`wood-btn p-2 ${value === mode ? "brightness-125" : "brightness-90"}`}
        >
          <SkyIcon mode={mode} />
        </button>
      ))}
    </div>
  );
}
