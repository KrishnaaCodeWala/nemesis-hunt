# Nemesis Hunt — Project Context

Mobile-first Duck Hunt clone (Next.js + canvas). Deployed target: Vercel. Player shoots
"nemeses" (pigeon bodies + real uploaded faces) instead of ducks.

## Stack
- Next.js (App Router) + TypeScript + Tailwind
- Game engine: plain canvas 2D in `src/components/Game.tsx` (no game library)
- Data layer: `src/lib/db.ts` — currently a local JSON file (`data/db.json`). **Not
  production-safe on Vercel** (read-only/ephemeral filesystem) — needs to be swapped for
  Vercel Postgres or KV before real deployment. Function signatures in `db.ts` are the only
  contract the rest of the app depends on, so the swap is contained to that one file.
- Custom character/nemesis photos: stored as data URLs (in-memory for the character creator,
  or inline in a Set's JSON for custom nemeses). No Blob storage wired up yet.
- Fonts: loaded via a `<link>` tag in `src/app/layout.tsx` head (NOT `next/font/google`) —
  this was a deliberate choice, not an oversight, because the sandbox this was built in
  couldn't reach fonts.googleapis.com at build time. `next/font` would work fine on Vercel's
  build servers if you want to switch back, but the current approach also has the benefit of
  never failing a build over a flaky font CDN.

## Characters (`src/lib/gameConfig.ts` → `CHARACTERS`)
- **Funny** — Extra Life ability (full-screen stretched/zoomed flashbang of the character's
  own photo when they'd otherwise go from last life to zero; no circle crop, no text, by
  design per user feedback)
- **Aah aah aahyeshaah** — Double Bullets, always on
- **Krishna** — secret character, Time Stop ability (15s freeze, ~35s total cooldown).
  Unlocks together with the "Challenge the Gooners" set via: 50x streak on Normal difficulty,
  OR 5 consecutive games ended with 0 score (approximates "start and immediately quit 5x").
- **Custom** — user-uploaded photo, circular crop (manual drag-to-nudge, auto-centered
  default — not ML face detection), picks any of the 4 abilities including Segregation
  (auto-activates at 10x streak, locks nemeses to 3 fixed lanes)

## Nemeses (6 fixed behavior types, `NEMESIS_SLOT_ORDER` in gameConfig.ts)
Cardboard Cutout (passive) · Zoomer (fast) · Boomer (slow) · Beef Enjoyer (aggressive, charges
player after a difficulty-scaled delay) · Big Mood (giant, multi-hit) · Buzzkill (saboteur,
steals an ability + slows fire rate if not shot in time)

"Challenge the Gooners" is a separate unlockable Set using real friend photos in the same 6
slots, difficulty forced to "nightmare" (deliberately near-unbeatable), with its own dog cameo
that quotes each Gooner's own line when that Gooner is hit 3 times, plus a unique Gun-Jamming
special for the Buzzkill slot (Krishna).

## Win/lose
- 3 lives, lost only when the Aggressive nemesis's charge reaches the player (NOT on missed
  shots or nemeses leaving the screen — this is a known gap vs. the original spec, which said
  missing nemeses should also cost a life; flagged but not yet implemented)
- Round win = survive the difficulty's time threshold AND reach its kill threshold
  (`WIN_CONDITIONS` in gameConfig.ts) — numbers are a first guess, not playtested

## Custom "Set" builder (`src/app/sets/page.tsx`)
6 fixed upload slots (one per nemesis behavior type), each labeled with the generic
name/hint so it's clear what behavior the uploaded photo inherits. Linked from the main flow
as "Custom Mode" (this used to be a hard-to-find `/sets` link — was reported as "I can't
pick custom mode" and fixed by surfacing it as a prominent button).

## Audio (`AUDIO` map in gameConfig.ts)
Most sound files are real assets the user provided (Voicemod clips, RDR2 clip, etc.) mapped to
specific triggers. A handful are placeholder tones I synthesized with a stdlib Python script
(`public/audio/game-start.wav`, `hit-generic.wav`, `unlock.wav`, `round-win.wav`) because no
real audio existed for those triggers yet — swap-in-ready, same filenames.

## Known gaps / things flagged but not built
- No real database (see Stack section above)
- No Blob storage for uploaded photos
- Miss/escaped-nemesis life loss not implemented (see Win/lose)
- Win condition numbers unplaytested
- Game-start "voice lines" are a generic tone, not per-character dialogue (user said "write
  during build" for actual line content — never followed up)

## Style conventions established during build
- Sky-to-grass gradient (`.bg-sky-grass` in globals.css) used consistently across all menu
  screens for visual continuity with the in-game canvas
- `.panel-wood` — dark wood-panel card style for menus/forms
- `.pop-in`, `.flashbang-overlay`, `.stretch-flash` — animation utility classes in globals.css
- Display font: Bangers (headings), body: Rubik, handwritten accents: Permanent Marker
- Difficulty color coding: green (easy) / blue (normal) / orange (hard) / pulsing red
  (nightmare/Gooners)

## When picking this up in Claude Code
Nothing here is a strict rule — it's a handoff summary of decisions made in a prior chat
session so you don't have to rediscover them by reading every file cold. Feel free to
challenge or change any of it if the user asks for something different.
