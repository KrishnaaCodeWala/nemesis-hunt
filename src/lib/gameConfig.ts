import { AbilityType, CharacterDef, Difficulty, NemesisDef, NemesisType } from "./types";

export const CHARACTERS: CharacterDef[] = [
  {
    id: "funny",
    name: "Funny",
    sprite: "/assets/characters/funny.jpg",
    ability: "extra-life",
  },
  {
    id: "aahaahyeshaah",
    name: "Aah aah aahyeshaah",
    sprite: "/assets/characters/aahaahyeshaah.jpg",
    ability: "double-bullets",
  },
  {
    id: "krishna",
    name: "Krishna",
    sprite: "/assets/characters/krishna.jpg",
    ability: "time-stop",
    secret: true,
  },
];

export const CUSTOM_CHARACTER_ABILITIES: AbilityType[] = [
  "time-stop",
  "extra-life",
  "double-bullets",
  "segregation",
];

export const ABILITY_LABELS: Record<AbilityType, string> = {
  "time-stop": "Time Stop — freezes all nemeses for 15s",
  "extra-life": "Extra Life — spends a full charge to revive you automatically",
  "double-bullets": "Double Bullets — fires two shots at once for 12s",
  segregation: "Segregation — locks nemeses into 3 fixed lanes for 20s",
};

export const DEFAULT_NEMESES: NemesisDef[] = [
  {
    type: "cardboard-cutout",
    label: "Cardboard Cutout",
    sprite: "/assets/faces/cardboard-cutout.jpg",
    description: "Barely trying. Just stands there.",
  },
  {
    type: "zoomer",
    label: "Zoomer",
    sprite: "/assets/faces/zoomer.jpg",
    description: "Blink and it's gone.",
  },
  {
    type: "boomer",
    label: "Boomer",
    sprite: "/assets/faces/boomer.png",
    description: "Ambling along. No urgency.",
  },
  {
    type: "beef-enjoyer",
    label: "Beef Enjoyer",
    sprite: "/assets/faces/beef-enjoyer.jpg",
    description: "Will throw hands. Or projectiles.",
  },
  {
    type: "big-mood",
    label: "Big Mood",
    sprite: "/assets/faces/big-mood.jpg",
    description: "Takes up the whole screen and your patience.",
  },
  {
    type: "buzzkill",
    label: "Buzzkill",
    sprite: "/assets/faces/buzzkill.jpg",
    description: "Sneaks in and ruins your streak.",
  },
];

export const GOONERS_NEMESES: (NemesisDef & { speechBubble: string })[] = [
  {
    type: "boomer",
    label: "Boomer",
    sprite: "/assets/gooners/boomer.jpg",
    speechBubble: "uh hu",
    description: "Gooner edition.",
  },
  {
    type: "beef-enjoyer",
    label: "Beef Enjoyer",
    sprite: "/assets/gooners/aggressive.jpg",
    speechBubble: "Existing",
    description: "Gooner edition.",
  },
  {
    type: "cardboard-cutout",
    label: "Cardboard Cutout",
    sprite: "/assets/gooners/cardboard-cutout.jpg",
    speechBubble: "Kya chakka hai bey",
    description: "Gooner edition.",
  },
  {
    type: "zoomer",
    label: "Zoomer",
    sprite: "/assets/gooners/zoomer.jpg",
    speechBubble: "I feel like I will take a leave",
    description: "Gooner edition.",
  },
  {
    type: "big-mood",
    label: "Big Mood",
    sprite: "/assets/gooners/giant.jpg",
    speechBubble: "Say that again",
    description: "Gooner edition.",
  },
  {
    type: "buzzkill",
    label: "Buzzkill (Krishna)",
    sprite: "/assets/gooners/buzzkill-krishna.jpg",
    speechBubble: "", // laugh track instead
    description: "Gun-Jamming: can randomly disable your shooting.",
  },
];

// Nemesis flight speed. Bumped twice after playtesting: once across the board
// (the original curve was too forgiving), then again for pace. This is the only
// knob for how fast the birds/bats cross the screen.
export const DIFFICULTY_SPEED: Record<Difficulty, number> = {
  easy: 1.15,
  normal: 1.65,
  hard: 2.45,
  nightmare: 4.0,
};

// Seconds before Beef Enjoyer attacks, scales down with difficulty
export const AGGRESSIVE_TRIGGER_SECONDS: Record<Difficulty, number> = {
  easy: 3.6,
  normal: 2.5,
  hard: 1.7,
  nightmare: 0.9,
};

// Hits required to down Big Mood, scales up with difficulty
export const GIANT_HITS_REQUIRED: Record<Difficulty, number> = {
  easy: 2,
  normal: 4,
  hard: 5,
  nightmare: 7,
};

// Seconds before Buzzkill steals an ability if not shot
export const SABOTEUR_TRIGGER_SECONDS: Record<Difficulty, number> = {
  easy: 2.8,
  normal: 2.0,
  hard: 1.3,
  nightmare: 0.7,
};

/**
 * Missed shots tolerated per life — flat across difficulties on purpose. The
 * per-difficulty version made Hard feel arbitrary rather than hard, and the
 * difficulty already expresses itself through speed, crowding and trigger
 * timings.
 *
 * Three things soften it: a hit clears the meter, a miss expires on its own
 * after MISS_FORGIVE_MS, and shots at an empty sky aren't counted at all.
 */
export const MISSES_PER_LIFE = 6;

/** A miss this old no longer counts — the meter tracks a bad run, not a tally. */
export const MISS_FORGIVE_MS = 20000;

/**
 * Streak thresholds and the score multiplier each one buys. The multiplier is
 * the point of the streak: before this, streak was a number that went up and
 * silently vanished, which is what made it confusing.
 */
export const STREAK_MULTIPLIERS: { at: number; multiplier: number }[] = [
  { at: 30, multiplier: 5 },
  { at: 20, multiplier: 4 },
  { at: 10, multiplier: 3 },
  { at: 5, multiplier: 2 },
  { at: 0, multiplier: 1 },
];

export function streakMultiplier(streak: number): number {
  return STREAK_MULTIPLIERS.find((s) => streak >= s.at)?.multiplier ?? 1;
}

/** Don't shout about losing a trivial streak. */
export const STREAK_BREAK_ANNOUNCE_AT = 3;

/** Every Nth hit, the dog pops up quoting whatever that nemesis says. */
export const DOG_QUOTE_EVERY = 3;

// How many nemeses may be in the air at once, and the gap between spawns (ms).
// Both scale with difficulty — a crowded sky is most of what makes it hard.
export const MAX_CONCURRENT: Record<Difficulty, number> = {
  easy: 6,
  normal: 8,
  hard: 10,
  nightmare: 13,
};

/**
 * Relative spawn frequency per type. The spawner used to pick uniformly from
 * the six, which made the aggressive charger rare enough to be a surprise and
 * the saboteur common enough to be a nuisance. Weights are relative, not
 * percentages — 2 is twice as likely to appear as 1.
 */
export const SPAWN_WEIGHTS: Record<NemesisType, number> = {
  "cardboard-cutout": 1,
  zoomer: 1,
  boomer: 1,
  "beef-enjoyer": 2, // the one that actually threatens you — should show up often
  "big-mood": 0.9,
  buzzkill: 0.5, // sabotage stings, so it should be an event, not background noise
};

export const SPAWN_INTERVAL_MS: Record<Difficulty, number> = {
  easy: 1100,
  normal: 780,
  hard: 560,
  nightmare: 340,
};

// Abilities are earned, not given: every ability now costs a full charge meter,
// and a charge is this many kills. Higher difficulties make you work longer for
// the same help.
export const ABILITY_CHARGE_KILLS: Record<Difficulty, number> = {
  easy: 6,
  normal: 10,
  hard: 15,
  nightmare: 22,
};

/** How long the timed abilities last once spent (ms). */
export const ABILITY_DURATION_MS: Record<string, number> = {
  "time-stop": 15000,
  "double-bullets": 12000,
  segregation: 20000,
};

export const AUDIO = {
  timeStopActivate: "/audio/timestop-activate.mp3",
  timeStopResume: "/audio/timestop-resume.mp3",
  playerHit: "/audio/hit-player.mp3",
  abilityGeneric: "/audio/ability-generic.mp3",
  extraLife: "/audio/miss-extralife.mp3",
  miss: "/audio/miss-extralife.mp3",
  aggressiveAttack: "/audio/aggressive-attack.mp3",
  death: "/audio/death.mp3",
  krishnaLaugh: "/audio/krishna-laugh.mp3", // mp3, not opus: Safari cannot play bare .opus
  gameStart: "/audio/game-start.wav",
  hitGeneric: "/audio/hit-generic.wav",
  unlock: "/audio/unlock.wav",
  roundWin: "/audio/round-win.wav",
  jumpscare: "/audio/jumpscare.mp3",
  jumpscareRare: "/audio/jumpscare2.mp3",
};

// High-priority cues can't be interrupted, so an over-long source file would
// sit on top of every shot for its full length. Cap them to roughly the length
// of the effect they accompany.
export const PRIORITY_SOUND_MS = 2500;

// Global leaderboard: everyone sees the same board, this many rows deep.
export const LEADERBOARD_LIMIT = 50;

// Round win = survive N seconds AND get M kills, scaled by difficulty
export const WIN_CONDITIONS: Record<Difficulty, { kills: number; seconds: number }> = {
  easy: { kills: 15, seconds: 60 },
  normal: { kills: 25, seconds: 90 },
  hard: { kills: 40, seconds: 120 },
  nightmare: { kills: 60, seconds: 150 },
};

// Fixed order for the 6 custom-nemesis upload slots, paired with generic
// names/descriptions so the player knows which behavior each slot maps to.
export const NEMESIS_SLOT_ORDER: NemesisType[] = [
  "cardboard-cutout",
  "zoomer",
  "boomer",
  "beef-enjoyer",
  "big-mood",
  "buzzkill",
];

export const NEMESIS_GENERIC_INFO: Record<NemesisType, { label: string; hint: string }> = {
  "cardboard-cutout": { label: "Cardboard Cutout (Passive)", hint: "Barely moves, easy target" },
  zoomer: { label: "Zoomer (Fast)", hint: "Quick, darts across the screen" },
  boomer: { label: "Boomer (Slow)", hint: "Ambles along slowly" },
  "beef-enjoyer": { label: "Beef Enjoyer (Aggressive)", hint: "Charges at you after a delay" },
  "big-mood": { label: "Big Mood (Giant)", hint: "Large, takes multiple hits" },
  buzzkill: { label: "Buzzkill (Saboteur)", hint: "Steals an ability if not shot in time" },
};

// Easter egg: tapping the hat on the title board. Drop the image in at this
// path to arm it — the egg no-ops (silently) if the file isn't there.
export const JUMPSCARE_IMAGE = "/assets/jumpscare.png";
// Second scare — about a third of hat taps, so it is a coin-toss surprise
// rather than something most players never see.
export const JUMPSCARE_RARE_IMAGE = "/assets/jumpscare2.jpeg";
export const JUMPSCARE_RARE_CHANCE = 0.35;
export const JUMPSCARE_SOUND = AUDIO.jumpscare;
export const JUMPSCARE_RARE_SOUND = AUDIO.jumpscareRare;
/** Safety net if the audio never loads or the browser blocks playback — the
 *  scare must end even when its "ended" event never arrives. */
export const JUMPSCARE_MAX_MS = 8000;

export const UNLOCK_STREAK_TARGET = 50;
export const START_END_GESTURE_TARGET = 5;
export const SEGREGATION_STREAK_TARGET = 10;

export const UNLOCK_POEM = `Fifty strikes, one unbroken thread,
or open and close the door instead—
five times quick, no game between—
and a face long hidden shall be seen.`;
