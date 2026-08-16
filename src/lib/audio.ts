/**
 * Single-channel audio.
 *
 * Every caller used to do `new Audio(src).play()`, so a burst of hits, a dog
 * cameo and an ability cue could all stack on top of each other. This routes
 * every sound through one channel: starting a new sound stops whatever was
 * already playing, so exactly one thing is ever audible.
 *
 * Latest-wins rather than first-wins on purpose — in a shooter the newest cue
 * is the one that matches what the player just did, so a long clip shouldn't be
 * able to swallow the feedback for the next ten shots.
 */

/**
 * Priority levels. Latest-wins applies only *within* a level: a clip that's
 * still playing can only be cut short by something at least as important, so
 * the sabotage cue can't be trampled by the next shot's hit sound.
 */
export const SOUND_PRIORITY = {
  /** Shots, hits, misses, the dog, menu clicks, ability activations. */
  normal: 0,
  /** Buzzkill stealing an ability. */
  saboteur: 2,
  /** Beef Enjoyer beginning its charge. */
  aggressive: 3,
  /** The laugh — gun-jam, shooting the dog. */
  laugh: 4,
  /** Time Stop starting and ending: nothing may talk over it. */
  timeStop: 5,
  /**
   * Not part of the gameplay ladder. The round result and the jumpscare drive
   * something visual that must not be cut, and the round result in particular
   * has to be immune to the charge cue that just killed you — a lower tier
   * there is exactly what made the death sound silent once before.
   */
  critical: 6,
} as const;

export interface PlayOptions {
  priority?: number;
  /** Cut the clip short at this many ms, with a short fade. */
  maxMs?: number;
  /** Repeat until something stops it. */
  loop?: boolean;
  /** Fires when the clip finishes on its own — not when it's cut short. Lets a
   *  visual hold for exactly as long as its sound does. */
  onEnded?: () => void;
}

let current: HTMLAudioElement | null = null;
let currentPriority = 0;
let cutoff: ReturnType<typeof setTimeout> | null = null;
let fade: ReturnType<typeof setInterval> | null = null;

const FADE_MS = 250;

function clearTimers() {
  if (cutoff) clearTimeout(cutoff);
  if (fade) clearInterval(fade);
  cutoff = null;
  fade = null;
}

/**
 * Cut a clip short at `maxMs`, fading over the last quarter-second. Used for
 * long source files whose full length outstays the effect they go with — a
 * hard stop mid-waveform clicks, hence the ramp.
 */
function scheduleCutoff(audio: HTMLAudioElement, maxMs: number, volume: number) {
  cutoff = setTimeout(() => {
    const started = performance.now();
    fade = setInterval(() => {
      if (current !== audio) return clearTimers();
      const t = (performance.now() - started) / FADE_MS;
      if (t >= 1) {
        stopSound();
        return;
      }
      audio.volume = Math.max(0, volume * (1 - t));
    }, 25);
  }, Math.max(0, maxMs - FADE_MS));
}

export function playSound(src: string, volume = 0.9, opts: PlayOptions = {}) {
  const { priority = SOUND_PRIORITY.normal, maxMs, loop = false, onEnded } = opts;
  try {
    // Something more important is mid-clip — drop this one rather than queue it;
    // a stale cue arriving seconds late is worse than no cue.
    if (current && !current.ended && priority < currentPriority) return;

    stopSound();
    const audio = new Audio(src);
    audio.volume = volume;
    audio.loop = loop;
    current = audio;
    currentPriority = priority;
    audio.addEventListener("ended", () => {
      if (current === audio) {
        clearTimers();
        current = null;
        currentPriority = 0;
      }
      onEnded?.();
    });
    audio.play().catch(() => {});
    if (maxMs) scheduleCutoff(audio, maxMs, volume);
  } catch {}
}

export function stopSound() {
  clearTimers();
  if (!current) return;
  try {
    current.pause();
    current.currentTime = 0;
  } catch {}
  current = null;
  currentPriority = 0;
}
