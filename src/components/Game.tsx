"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  ABILITY_CHARGE_KILLS,
  ABILITY_DURATION_MS,
  AGGRESSIVE_TRIGGER_SECONDS,
  AUDIO,
  DIFFICULTY_SPEED,
  GIANT_HITS_REQUIRED,
  MAX_CONCURRENT,
  DOG_QUOTE_EVERY,
  MISSES_PER_LIFE,
  MISS_FORGIVE_MS,
  STREAK_BREAK_ANNOUNCE_AT,
  streakMultiplier,
  SABOTEUR_TRIGGER_SECONDS,
  SPAWN_INTERVAL_MS,
  SPAWN_WEIGHTS,
  PRIORITY_SOUND_MS,
  WIN_CONDITIONS,
} from "@/lib/gameConfig";
import { CharacterDef, Difficulty, NemesisDef, NemesisType } from "@/lib/types";
import {
  Scenery,
  TimeOfDay,
  buildScenery,
  drawSceneryBack,
  drawSceneryFront,
} from "@/lib/scenery";
import { StealBolt, drawBird, drawStealBolt } from "@/lib/bird";
import { DogCameo, dogHitTest, drawDog } from "@/lib/dog";
import { PlayOptions, SOUND_PRIORITY, playSound } from "@/lib/audio";
import {
  BulletFx,
  Puff,
  drawBullet,
  drawHunter,
  drawPuffs,
  gunGeometry,
  spawnPuffs,
} from "@/lib/hunter";

interface RuntimeNemesis {
  id: number;
  type: NemesisType;
  def: NemesisDef & { speechBubble?: string };
  x: number;
  y: number;
  vx: number;
  vy: number;
  spawnedAt: number;
  hitsTaken: number;
  hitsRequired: number;
  size: number;
  laneIndex: number;
  triggered: boolean; // aggressive/saboteur triggered state
  charging: boolean; // aggressive charging toward player
  timesHit3Bubble: boolean; // gooners: already showed bubble for this 3-hit cycle
  faceImg: HTMLImageElement | null;
  dead: boolean;
}

export interface GameProps {
  character: CharacterDef;
  difficulty: Difficulty;
  nemeses: (NemesisDef & { speechBubble?: string })[];
  isGooners: boolean;
  /** Chosen between games — the playfield never changes it mid-round. */
  timeOfDay: TimeOfDay;
  dogNormalSrc: string;
  dogHitSrc: string;
  dogHitText: string;
  onGameOver: (result: {
    score: number;
    streak: number;
    kills: number;
    /** Round length in seconds — the server uses it to sanity-check the score. */
    seconds: number;
    won: boolean;
  }) => void;
}

/** Short labels for the charge meter and its button. */
const ABILITY_SHORT: Record<string, string> = {
  "time-stop": "Time Stop",
  "extra-life": "Extra Life",
  "double-bullets": "Double Shot",
  segregation: "Segregation",
};

let nemesisIdCounter = 0;

export default function Game({
  character,
  difficulty,
  nemeses,
  isGooners,
  timeOfDay,
  dogNormalSrc,
  dogHitSrc,
  dogHitText,
  onGameOver,
}: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const runtimeNemesesRef = useRef<RuntimeNemesis[]>([]);
  const bulletsRef = useRef<BulletFx[]>([]);
  const puffsRef = useRef<Puff[]>([]);
  const sceneryRef = useRef<Scenery | null>(null);
  /**
   * Logical canvas size in CSS pixels, plus the device pixel ratio.
   *
   * The canvas backing store is sized w*dpr, but every piece of drawing and
   * layout code works in CSS pixels — the context carries a dpr transform.
   * Before this, the backing store was set to the CSS size, so on a phone with
   * dpr 3 the whole game was rendered at a third of the screen's resolution and
   * upscaled, which no amount of asset quality could fix.
   */
  const viewRef = useRef({ w: 0, h: 0, dpr: 1 });
  const stealBoltRef = useRef<StealBolt | null>(null);
  const dogRef = useRef<DogCameo | null>(null);
  // Where the shotgun is pointing. Starts aimed up-field so the hunter isn't
  // stood there with the barrel flat before the first shot.
  const aimRef = useRef<{ x: number; y: number } | null>(null);
  const faceImgCache = useRef<Map<string, HTMLImageElement>>(new Map());
  const playerFaceRef = useRef<HTMLImageElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastSpawnRef = useRef(0);
  const lastFrameRef = useRef(0);
  const gunJammedUntilRef = useRef(0);
  const fireRateMultiplierRef = useRef(1); // buzzkill sabotage slows fire rate
  const fireRateMultiplierExpiresRef = useRef(0);
  const lastShotAtRef = useRef(0);
  const timeStopUntilRef = useRef(0);
  const segregationActiveRef = useRef(false);
  const segregationUntilRef = useRef(0);
  const doubleBulletsUntilRef = useRef(0);
  const chargeRef = useRef(0);
  const missesRef = useRef(0);
  const lastMissAtRef = useRef(0);
  const streakRefLive = useRef(0); // read inside handleShoot, which setStreak can't
  const hitCounterRef = useRef(0); // every Nth hit triggers a dog quote
  const floatersRef = useRef<{ x: number; y: number; text: string; born: number }[]>([]);
  const extraLifeUsedRef = useRef(false);
  const killCountRef = useRef(0);
  const startedAtRef = useRef(0);
  const wonRef = useRef(false);

  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  // Kills banked toward the next ability use
  const [charge, setCharge] = useState(0);
  const [misses, setMisses] = useState(0);
  const [streakBanner, setStreakBanner] = useState<string | null>(null);
  const [missWarning, setMissWarning] = useState(false);
  // When the active ability expires, so the HUD can count it down
  const [abilityUntil, setAbilityUntil] = useState(0);
  const [nowTick, setNowTick] = useState(0);
  const [segregationOn, setSegregationOn] = useState(false);
  const gameOverFiredRef = useRef(false);
  const [extraLifeFlash, setExtraLifeFlash] = useState(false);
  const [stealBanner, setStealBanner] = useState<string | null>(null);
  const livesRef = useRef(lives);
  const scoreRef = useRef(score);
  const streakRef = useRef(streak);
  // Mirrored for the animation loop, which closes over these once and would
  // otherwise read the values from the frame it was created on. Assigning during
  // render breaks React's concurrent guarantees; the loop runs after commit, so
  // an effect is both legal and in time.
  useEffect(() => {
    livesRef.current = lives;
    scoreRef.current = score;
    streakRef.current = streak;
  }, [lives, score, streak]);

  const speedMult = DIFFICULTY_SPEED[difficulty];
  const aggressiveTrigger = AGGRESSIVE_TRIGGER_SECONDS[difficulty];
  const giantHits = GIANT_HITS_REQUIRED[difficulty];
  const saboteurTrigger = SABOTEUR_TRIGGER_SECONDS[difficulty];
  const maxConcurrent = MAX_CONCURRENT[difficulty];
  const spawnInterval = SPAWN_INTERVAL_MS[difficulty];
  const chargeNeeded = ABILITY_CHARGE_KILLS[difficulty];
  const missesAllowed = MISSES_PER_LIFE;
  const abilityReady = charge >= chargeNeeded;
  const multiplier = streakMultiplier(streak);

  // One sound at a time, app-wide — see lib/audio.ts
  const play = useCallback(
    (src: string, vol = 0.9, opts?: PlayOptions) => playSound(src, vol, opts),
    []
  );

  const loadFace = useCallback((src: string): HTMLImageElement => {
    const cached = faceImgCache.current.get(src);
    if (cached) return cached;
    const img = new Image();
    img.src = src;
    faceImgCache.current.set(src, img);
    return img;
  }, []);

  const laneY = useCallback((canvasH: number, laneIndex: number) => {
    const usable = canvasH * 0.6;
    const top = canvasH * 0.15;
    return top + (usable / 2) * laneIndex + usable / 4;
  }, []);

  const spawnNemesis = useCallback(
    (canvasW: number, canvasH: number) => {
      // Weighted pick rather than uniform — see SPAWN_WEIGHTS. Falls back to
      // the last entry only if floating-point drift overshoots the total.
      const total = nemeses.reduce((sum, n) => sum + (SPAWN_WEIGHTS[n.type] ?? 1), 0);
      let roll = Math.random() * total;
      let def = nemeses[nemeses.length - 1];
      for (const candidate of nemeses) {
        roll -= SPAWN_WEIGHTS[candidate.type] ?? 1;
        if (roll <= 0) {
          def = candidate;
          break;
        }
      }
      const laneIndex = Math.floor(Math.random() * 3);
      const size =
        def.type === "big-mood" ? 90 : def.type === "boomer" ? 60 : 55;
      const baseSpeed = (30 + Math.random() * 30) * speedMult;
      const speedByType: Record<NemesisType, number> = {
        "cardboard-cutout": baseSpeed * 0.4,
        zoomer: baseSpeed * 2.2,
        boomer: baseSpeed * 0.3,
        "beef-enjoyer": baseSpeed * 0.9,
        "big-mood": Math.min(baseSpeed * 0.7, baseSpeed * 1.3),
        buzzkill: baseSpeed * 0.8,
      };
      const dir = Math.random() < 0.5 ? -1 : 1;
      const rt: RuntimeNemesis = {
        id: ++nemesisIdCounter,
        type: def.type,
        def,
        x: dir === 1 ? -size : canvasW + size,
        y: segregationActiveRef.current
          ? laneY(canvasH, laneIndex)
          : canvasH * 0.15 + Math.random() * canvasH * 0.5,
        vx: dir * speedByType[def.type],
        vy: 0,
        spawnedAt: performance.now(),
        hitsTaken: 0,
        hitsRequired: def.type === "big-mood" ? giantHits : 1,
        size,
        laneIndex,
        triggered: false,
        charging: false,
        timesHit3Bubble: false,
        faceImg: loadFace(def.sprite),
        dead: false,
      };
      runtimeNemesesRef.current.push(rt);
    },
    [nemeses, speedMult, giantHits, laneY, loadFace]
  );

  const triggerDogCameo = useCallback(
    (variant: "miss" | "gooners-quote", text?: string) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (variant === "miss") play(AUDIO.miss, 0.5);
      dogRef.current = {
        // Pops up somewhere across the field, out of the middle where the
        // hunter stands.
        x:
          viewRef.current.w * (0.12 + Math.random() * 0.28) +
          (Math.random() < 0.5 ? 0 : viewRef.current.w * 0.44),
        groundY: viewRef.current.h * 0.9,
        scale: Math.min(1.15, Math.max(0.8, viewRef.current.w / 460)),
        born: performance.now(),
        duration: 2400,
        quote: variant === "gooners-quote" ? text ?? "" : "",
        hitText: dogHitText,
        normalSrc: dogNormalSrc,
        hitSrc: dogHitSrc,
        hit: false,
        hitAt: 0,
        faceNormal: loadFace(dogNormalSrc),
        faceHit: loadFace(dogHitSrc),
      };
    },
    [dogHitSrc, dogHitText, dogNormalSrc, loadFace, play]
  );

  const endGame = useCallback(
    (won = false) => {
      // Ref, not state: `setGameOverFired(true)` doesn't take effect until the
      // next render, so two callers in the same tick both saw false and the
      // round was submitted to the leaderboard twice.
      if (gameOverFiredRef.current) return;
      gameOverFiredRef.current = true;
      if (won) {
        play(AUDIO.roundWin, 1, { priority: SOUND_PRIORITY.critical });
      } else {
        // Loops until the player hits a button on the game-over screen, which
        // calls stopSound() — see the onClickCapture in app/page.tsx.
        play(AUDIO.death, 0.9, { priority: SOUND_PRIORITY.critical, loop: true });
      }
      onGameOver({
        score: scoreRef.current,
        streak: streakRef.current,
        kills: killCountRef.current,
        seconds: (performance.now() - startedAtRef.current) / 1000,
        won,
      });
    },
    [onGameOver, play]
  );

  const loseLife = useCallback(() => {
    // Extra Life is the one ability that spends itself automatically — but it
    // still costs a full charge, so it can save you more than once per round.
    if (
      character.ability === "extra-life" &&
      livesRef.current <= 1 &&
      chargeRef.current >= chargeNeeded
    ) {
      extraLifeUsedRef.current = true;
      chargeRef.current = 0;
      setCharge(0);
      play(AUDIO.extraLife, 1);
      setExtraLifeFlash(true);
      setTimeout(() => setExtraLifeFlash(false), 900);
      setLives(1); // flashbang revive keeps them at 1 life
      return;
    }
    setLives((l) => {
      const next = l - 1;
      if (next <= 0) {
        endGame();
      }
      return Math.max(next, 0);
    });
  }, [character.ability, chargeNeeded, endGame, play]);

  /**
   * Spend a full charge on the character's ability. Replaces the old gating —
   * Time Stop's fixed cooldown, Double Bullets being permanently on, and
   * Segregation firing off a streak — so every ability is earned the same way.
   */
  const activateAbility = useCallback(() => {
    if (chargeRef.current < chargeNeeded) return;
    const now = performance.now();
    chargeRef.current = 0;
    setCharge(0);
    setNowTick(now); // seeds the countdown; the interval takes over from here

    switch (character.ability) {
      case "time-stop": {
        const ms = ABILITY_DURATION_MS["time-stop"];
        play(AUDIO.timeStopActivate, 1, { priority: SOUND_PRIORITY.timeStop });
        timeStopUntilRef.current = now + ms;
        setAbilityUntil(now + ms);
        setTimeout(() => play(AUDIO.timeStopResume, 1, { priority: SOUND_PRIORITY.timeStop }), ms);
        break;
      }
      case "double-bullets":
        doubleBulletsUntilRef.current = now + ABILITY_DURATION_MS["double-bullets"];
        setAbilityUntil(doubleBulletsUntilRef.current);
        play(AUDIO.abilityGeneric, 0.9);
        break;
      case "segregation":
        segregationActiveRef.current = true;
        segregationUntilRef.current = now + ABILITY_DURATION_MS.segregation;
        setAbilityUntil(segregationUntilRef.current);
        setSegregationOn(true);
        play(AUDIO.abilityGeneric, 0.9);
        break;
      default:
        break;
    }
  }, [character.ability, chargeNeeded, play]);

  const handleShoot = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const now = performance.now();

      if (now < gunJammedUntilRef.current) return; // Gooners Buzzkill gun-jamming

      const interval =
        90 * (now < fireRateMultiplierExpiresRef.current ? fireRateMultiplierRef.current : 1);
      if (now - lastShotAtRef.current < interval) return;
      lastShotAtRef.current = now;

      // Both the rect and our drawing space are CSS pixels, so this is 1:1
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * viewRef.current.w;
      const y = ((clientY - rect.top) / rect.height) * viewRef.current.h;

      const shotPoints = [{ x, y }];
      if (now < doubleBulletsUntilRef.current) {
        shotPoints.push({ x: x + 18, y: y + 6 });
      }

      // Bullets leave the barrel, not the bottom of the screen — same geometry
      // the hunter is drawn with, so the two can't disagree.
      aimRef.current = { x, y };
      const geom = gunGeometry(viewRef.current.w, viewRef.current.h, x, y);
      for (const point of shotPoints) {
        bulletsRef.current.push({
          x0: geom.muzzleX,
          y0: geom.muzzleY,
          x1: point.x,
          y1: point.y,
          angle: Math.atan2(point.y - geom.muzzleY, point.x - geom.muzzleX),
          spawnedAt: now,
          duration: 110,
        });
      }
      spawnPuffs(puffsRef.current, geom.muzzleX, geom.muzzleY, 3, "smoke", now);

      let hitSomething = false;

      // The dog is a legitimate target — hitting him is what triggers his line.
      const dog = dogRef.current;
      if (dog && !dog.hit && shotPoints.some((pt) => dogHitTest(dog, now, pt.x, pt.y))) {
        dog.hit = true;
        dog.hitAt = now;
        dog.duration = Math.max(dog.duration, now - dog.born + 2000); // linger so the line can be read
        play(AUDIO.krishnaLaugh, 0.9, { priority: SOUND_PRIORITY.laugh });
        spawnPuffs(puffsRef.current, dog.x, dog.groundY - 60, 6, "dust", now);
        return; // not a miss, and it shouldn't also shoot a bird behind him
      }

      for (const point of shotPoints) {
        const list = runtimeNemesesRef.current;
        for (let i = list.length - 1; i >= 0; i--) {
          const n = list[i];
          if (n.dead) continue;
          const dx = point.x - n.x;
          const dy = point.y - n.y;
          if (Math.sqrt(dx * dx + dy * dy) <= n.size) {
            hitSomething = true;
            // Landing a shot forgives the misses that came before it, so the
            // meter tracks a bad *run* rather than accumulating all round.
            if (missesRef.current !== 0) {
              missesRef.current = 0;
              setMisses(0);
              setMissWarning(false);
            }
            n.hitsTaken += 1;
            play(AUDIO.hitGeneric, 0.5);
            spawnPuffs(puffsRef.current, point.x, point.y, 5, "dust", now);

            // Every hit counts toward the streak — a Big Mood that takes four
            // shots now rewards all four, not just the one that downs it.
            streakRefLive.current += 1;
            setStreak(streakRefLive.current);

            // Every Nth hit, the dog quotes whatever that nemesis says. Gooners
            // have their own lines; everyone else falls back to their blurb.
            hitCounterRef.current += 1;
            const line = n.def.speechBubble || n.def.description;
            if (hitCounterRef.current % DOG_QUOTE_EVERY === 0 && line) {
              triggerDogCameo("gooners-quote", line);
            }

            if (isGooners && n.type === "buzzkill" && n.hitsTaken === 1) {
              play(AUDIO.krishnaLaugh, 1, { priority: SOUND_PRIORITY.laugh });
            }

            if (n.hitsTaken >= n.hitsRequired) {
              n.dead = true;
              killCountRef.current += 1;
              const base = n.type === "big-mood" ? 40 : n.type === "buzzkill" ? 25 : 10;
              const mult = streakMultiplier(streakRefLive.current);
              const points = base * mult;
              setScore((s) => s + points);
              floatersRef.current.push({
                x: n.x,
                y: n.y - n.size * 0.6,
                text: mult > 1 ? `+${points}  x${mult}` : `+${points}`,
                born: now,
              });

              const win = WIN_CONDITIONS[difficulty];
              const elapsedSec = (performance.now() - startedAtRef.current) / 1000;
              if (!wonRef.current && killCountRef.current >= win.kills && elapsedSec >= win.seconds) {
                wonRef.current = true;
                setTimeout(() => endGame(true), 0);
              }

              // Bank the kill toward the next ability charge
              chargeRef.current = Math.min(chargeNeeded, chargeRef.current + 1);
              setCharge(chargeRef.current);
            }
            break;
          }
        }
      }

      if (!hitSomething) {
        // Shooting at an empty sky is not a miss — there was nothing to hit,
        // and punishing it made checking the gun cost a life.
        const targetsUp = runtimeNemesesRef.current.some((n) => !n.dead);
        if (!targetsUp) return;

        if (streakRefLive.current >= STREAK_BREAK_ANNOUNCE_AT) {
          setStreakBanner(`STREAK LOST - ${streakRefLive.current}`);
        }
        streakRefLive.current = 0;
        setStreak(0);
        triggerDogCameo("miss");

        // A miss decays on its own, so a bad patch spread over a minute isn't
        // the same as fumbling three shots in a row.
        if (now - lastMissAtRef.current > MISS_FORGIVE_MS) missesRef.current = 0;
        lastMissAtRef.current = now;

        missesRef.current += 1;
        if (missesRef.current >= missesAllowed) {
          missesRef.current = 0;
          setMissWarning(false);
          loseLife();
        } else {
          setMissWarning(missesRef.current === missesAllowed - 1);
        }
        setMisses(missesRef.current);
      }
    },
    [chargeNeeded, isGooners, loseLife, missesAllowed, play, triggerDogCameo]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    function resize() {
      if (!canvas) return;
      const parent = canvas.parentElement;
      if (!parent) return;
      // Capped at 2: beyond that the pixel count costs more than it shows
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = parent.clientWidth;
      const cssH = parent.clientHeight;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      viewRef.current = { w: cssW, h: cssH, dpr };
      sceneryRef.current = buildScenery(cssW, cssH, 7, timeOfDay, dpr);
    }
    resize();
    window.addEventListener("resize", resize);
    playerFaceRef.current = loadFace(character.sprite); // the hunter's head
    startedAtRef.current = performance.now();
    play(AUDIO.gameStart, 0.7);

    function tick(now: number) {
      const canvas2 = canvasRef.current;
      if (!canvas2) return;
      const ctx = canvas2.getContext("2d");
      if (!ctx) return;
      const view = viewRef.current;
      if (view.w === 0) return;
      // Re-applied every frame: the drawing code below is written in CSS pixels
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      const dt = lastFrameRef.current ? (now - lastFrameRef.current) / 1000 : 0;
      lastFrameRef.current = now;

      // Field: hills, treeline, bushes, drifting clouds (foreground grass and
      // ferns go on last, in front of the actors)
      let scenery = sceneryRef.current;
      if (
        !scenery ||
        scenery.w !== view.w ||
        scenery.h !== view.h ||
        scenery.dpr !== view.dpr ||
        scenery.time !== timeOfDay
      ) {
        scenery = buildScenery(view.w, view.h, 7, timeOfDay, view.dpr);
        sceneryRef.current = scenery;
      }
      drawSceneryBack(ctx, scenery, now);

      const timeStopped = now < timeStopUntilRef.current;

      if (segregationActiveRef.current && now > segregationUntilRef.current) {
        segregationActiveRef.current = false;
        setSegregationOn(false);
      }

      // spawn
      if (now - lastSpawnRef.current > spawnInterval) {
        lastSpawnRef.current = now;
        if (runtimeNemesesRef.current.filter((n) => !n.dead).length < maxConcurrent) {
          spawnNemesis(view.w, view.h);
        }
      }

      const list = runtimeNemesesRef.current;
      for (const n of list) {
        if (n.dead) continue;
        const ageSec = (now - n.spawnedAt) / 1000;

        if (!timeStopped) {
          // Beef Enjoyer aggressive trigger
          if (n.type === "beef-enjoyer" && !n.triggered && ageSec > aggressiveTrigger) {
            n.triggered = true;
            n.charging = true;
            play(AUDIO.aggressiveAttack, 0.8, { priority: SOUND_PRIORITY.aggressive, maxMs: PRIORITY_SOUND_MS });
            const dx = view.w / 2 - n.x;
            const dy = view.h * 0.85 - n.y;
            const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
            n.vx = (dx / dist) * 260;
            n.vy = (dy / dist) * 260;
          }

          // Buzzkill saboteur trigger
          if (n.type === "buzzkill" && !n.triggered && ageSec > saboteurTrigger) {
            n.triggered = true;
            fireRateMultiplierRef.current = 2.4;
            fireRateMultiplierExpiresRef.current = now + 4000;
            let jam = false;
            if (isGooners && Math.random() < 0.7) {
              // Gun-Jamming: randomly disable shooting entirely for a bit
              jam = true;
              gunJammedUntilRef.current = now + 1500 + Math.random() * 1500;
              play(AUDIO.krishnaLaugh, 1, { priority: SOUND_PRIORITY.laugh, maxMs: PRIORITY_SOUND_MS });
            } else {
              play(AUDIO.abilityGeneric, 0.8, { priority: SOUND_PRIORITY.saboteur, maxMs: PRIORITY_SOUND_MS });
            }
            // Show the theft: a bolt from the bird up to the ability HUD
            stealBoltRef.current = {
              x0: n.x,
              y0: n.y,
              x1: view.w - 60,
              y1: 44,
              born: now,
              duration: 1100,
              jam,
            };
            setStealBanner(jam ? "GUN JAMMED" : "ABILITY STOLEN");
          }

          if (n.charging) {
            n.x += n.vx * dt;
            n.y += n.vy * dt;
            if (n.y > view.h * 0.8) {
              n.dead = true;
              play(AUDIO.playerHit, 0.9);
              loseLife();
              continue;
            }
          } else {
            n.x += n.vx * dt;
            if (!segregationActiveRef.current) {
              n.y += Math.sin(now / 500 + n.id) * 0.4;
            }
          }

          if (n.x < -n.size * 2 || n.x > view.w + n.size * 2) {
            n.dead = true;
          }
        }

        drawBird(ctx, n, now, timeOfDay === "night");
      }

      runtimeNemesesRef.current = runtimeNemesesRef.current.filter((n) => !n.dead);

      // Dog cameo, standing in the field with the birds
      if (dogRef.current) {
        drawDog(ctx, dogRef.current, now);
        if (now - dogRef.current.born > dogRef.current.duration) dogRef.current = null;
      }

      // The player, standing in the foreground field
      const aim = aimRef.current ?? { x: view.w / 2, y: view.h * 0.2 };
      const geom = gunGeometry(view.w, view.h, aim.x, aim.y);
      drawHunter(ctx, {
        w: view.w,
        h: view.h,
        now,
        face: playerFaceRef.current,
        geom,
        lastShotAt: lastShotAtRef.current,
        jammed: now < gunJammedUntilRef.current,
      });

      // Bullets + powder smoke and impact dust
      const bullets = bulletsRef.current;
      for (const b of bullets) drawBullet(ctx, b, now);
      bulletsRef.current = bullets.filter((b) => now - b.spawnedAt < b.duration);

      if (stealBoltRef.current) {
        drawStealBolt(ctx, stealBoltRef.current, now);
        if (now - stealBoltRef.current.born > stealBoltRef.current.duration) {
          stealBoltRef.current = null;
        }
      }

      // Floating score text, so the multiplier is visible where the kill happened
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "bold 20px Rubik, sans-serif";
      for (const f of floatersRef.current) {
        const age = (now - f.born) / 900;
        if (age >= 1) continue;
        ctx.globalAlpha = 1 - age;
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(20,10,2,0.85)";
        ctx.fillStyle = f.text.includes("x") ? "#ffd166" : "#fff6e6";
        const y = f.y - age * 34;
        ctx.strokeText(f.text, f.x, y);
        ctx.fillText(f.text, f.x, y);
      }
      ctx.restore();
      floatersRef.current = floatersRef.current.filter((f) => now - f.born < 900);

      drawPuffs(ctx, puffsRef.current, now);
      puffsRef.current = puffsRef.current.filter((p) => now - p.born < p.life);

      // Grass and ferns in front of everything, for depth
      drawSceneryFront(ctx, scenery, now);

      // Win condition: survive N seconds AND reach M kills (checked every frame
      // in case the time threshold is crossed after the kill threshold already was)
      if (!wonRef.current) {
        const win = WIN_CONDITIONS[difficulty];
        const elapsedSec = (now - startedAtRef.current) / 1000;
        if (killCountRef.current >= win.kills && elapsedSec >= win.seconds) {
          wonRef.current = true;
          endGame(true);
        }
      }

      // Time stop overlay
      if (timeStopped) {
        ctx.fillStyle = "rgba(147, 197, 253, 0.25)";
        ctx.fillRect(0, 0, view.w, view.h);
      }

      rafRef.current = requestAnimationFrame(tick);
    }

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
    };
  }, [
    aggressiveTrigger,
    character.sprite,
    difficulty,
    endGame,
    isGooners,
    loadFace,
    loseLife,
    maxConcurrent,
    play,
    saboteurTrigger,
    spawnInterval,
    timeOfDay,
    spawnNemesis,
    speedMult,
  ]);

  // Drive the ability countdown. Runs only while one is active — no idle timer.
  useEffect(() => {
    if (!abilityUntil) return;
    const id = setInterval(() => {
      if (performance.now() >= abilityUntil) {
        setAbilityUntil(0);
        setNowTick(0);
      } else {
        setNowTick(performance.now());
      }
    }, 100);
    return () => clearInterval(id);
  }, [abilityUntil]);

  useEffect(() => {
    if (!streakBanner) return;
    const t = setTimeout(() => setStreakBanner(null), 1300);
    return () => clearTimeout(t);
  }, [streakBanner]);

  // clear the sabotage banner once the bolt animation has landed
  useEffect(() => {
    if (!stealBanner) return;
    const t = setTimeout(() => setStealBanner(null), 1400);
    return () => clearTimeout(t);
  }, [stealBanner]);

  useEffect(() => {
    if (lives <= 0) endGame();
  }, [lives, endGame]);

  return (
    <div className="relative w-full h-full select-none touch-none">
      <canvas
        ref={canvasRef}
        className="w-full h-full block cursor-crosshair"
        onClick={(e) => handleShoot(e.clientX, e.clientY)}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) handleShoot(t.clientX, t.clientY);
        }}
      />

      {/* HUD */}
      <div className="absolute top-2 left-2 right-2 flex justify-between items-start pointer-events-none text-amber-100">
        <div className="panel-wood rounded-lg px-3 py-2 text-sm space-y-0.5">
          <div className="font-display text-lg leading-tight">
            Score {score}
            {multiplier > 1 && <span className="text-amber-300"> x{multiplier}</span>}
          </div>
          <div className="text-sm font-semibold">
            Streak {streak}
            {multiplier > 1 && <span className="text-amber-300"> (x{multiplier} points)</span>}
          </div>
          <div className={`text-xs ${missWarning ? "text-red-300 font-bold" : "text-amber-100/85"}`}>
            Misses {misses}/{missesAllowed}
            {missWarning ? " - last one!" : ""}
          </div>
          {/* Lives as shotgun-shell pips rather than heart emoji */}
          <div className="flex gap-1.5 pt-0.5">
            {Array.from({ length: 3 }).map((_, i) => (
              <span
                key={i}
                className={`w-3 h-4 rounded-sm border-2 ${
                  i < lives ? "bg-red-600 border-amber-300" : "bg-black/50 border-amber-100/30"
                }`}
              />
            ))}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          {/* Charge meter: kills banked toward the next ability use */}
          <div className="panel-wood rounded-lg px-2.5 py-1.5 w-36">
            <div className="flex justify-between text-[11px] font-semibold leading-none mb-1">
              <span>{ABILITY_SHORT[character.ability]}</span>
              <span className={abilityReady ? "text-amber-300" : ""}>
                {charge}/{chargeNeeded}
              </span>
            </div>
            <div className="h-2 rounded-full bg-black/55 overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  abilityReady ? "bg-amber-300" : "bg-amber-600/80"
                }`}
                style={{ width: `${Math.min(100, (charge / chargeNeeded) * 100)}%` }}
              />
            </div>
          </div>
          {/* Active ability: how much of it is left */}
          {abilityUntil > 0 && (
            <div className="panel-wood rounded-lg px-2.5 py-1.5 w-36">
              <div className="flex justify-between text-[11px] font-semibold leading-none mb-1">
                <span className="text-amber-300">Active</span>
                <span className="tabular-nums">
                  {Math.max(0, (abilityUntil - nowTick) / 1000).toFixed(1)}s
                </span>
              </div>
              <div className="h-2 rounded-full bg-black/55 overflow-hidden">
                <div
                  className="h-full bg-cyan-300"
                  style={{
                    width: `${Math.max(
                      0,
                      ((abilityUntil - nowTick) /
                        (ABILITY_DURATION_MS[character.ability] ?? 1)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}
          {/* Extra Life spends itself, so it gets a readout rather than a button */}
          {character.ability === "extra-life" ? (
            <div className="panel-wood rounded-lg px-2 py-1 text-xs">
              {abilityReady ? "Revive ready" : "Charging revive"}
            </div>
          ) : (
            <button
              className="wood-btn pointer-events-auto text-xs px-3 py-2"
              disabled={!abilityReady}
              onClick={activateAbility}
            >
              {abilityReady ? ABILITY_SHORT[character.ability] : "Charging…"}
            </button>
          )}
          {segregationOn && (
            <div className="panel-wood rounded-lg px-2 py-1 text-xs text-fuchsia-200">
              Segregation active
            </div>
          )}
        </div>
      </div>

      {/* Streak break: the old silent reset is what made the streak confusing */}
      {streakBanner && (
        <div className="absolute inset-x-0 top-1/3 flex justify-center pointer-events-none z-40">
          <div className="panel-wood rounded-xl px-5 py-2 pop-in">
            <span className="font-display text-xl text-red-300">{streakBanner}</span>
          </div>
        </div>
      )}

      {/* One miss from losing a life */}
      {missWarning && (
        <div className="absolute inset-0 pointer-events-none z-30 ring-8 ring-inset ring-red-600/40" />
      )}

      {/* Sabotage callout, paired with the bolt drawn on the canvas */}
      {stealBanner && (
        <div className="absolute inset-x-0 top-1/4 flex justify-center pointer-events-none z-40">
          <div className="panel-wood rounded-xl px-6 py-3 pop-in border-red-900">
            <span className="font-display text-2xl text-red-300">{stealBanner}</span>
          </div>
        </div>
      )}

      {/* Extra Life flashbang: full-screen stretched, zoomed-in flash of the character's photo */}
      {extraLifeFlash && (
        <div className="fixed inset-0 z-50 overflow-hidden flashbang-overlay pointer-events-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={character.sprite}
            alt="extra life"
            className="absolute inset-0 w-full h-full object-cover stretch-flash"
            style={{ objectPosition: "center 25%" }}
          />
        </div>
      )}
    </div>
  );
}
