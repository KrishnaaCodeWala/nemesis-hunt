# Nemesis Hunt

Duck Hunt, but the ducks are your friends (pigeon edition).

## Run locally
```
npm install
npm run dev
```
Open http://localhost:3000

## Deploying to Vercel
1. Push this repo to GitHub, import into Vercel.
2. **Storage**: `src/lib/db.ts` currently uses a local JSON file (`data/db.json`) — this works for `npm run dev` but Vercel's serverless filesystem is read-only/ephemeral, so scores/sets/unlocks won't persist in production as-is.
   - Provision **Vercel Postgres** (or Vercel KV) from your project's Storage tab.
   - Replace the functions in `src/lib/db.ts` with real queries — the function signatures (`addScore`, `getTopScores`, `saveSet`, `getSetsForPlayer`, `deleteSet`, `getUnlockState`, `setUnlockState`) are the only thing the rest of the app touches, so this is a contained swap.
3. **Custom character / custom nemesis photos**: currently held as data URLs (in-memory for the custom character, or saved directly into a Set's JSON for custom nemeses) — per "no localStorage" they don't use browser storage, but they also aren't durable across a real deploy without a backend. To persist across sessions/devices, wire uploads to **Vercel Blob** and store the resulting URL via the same `db.ts` layer.
4. No env vars required for the current JSON-file version. Once you add Postgres/Blob, Vercel auto-injects the connection env vars for you.

## What's built
- Character select (Funny, Aah aah aahyeshaah, secret Krishna, + Custom upload) with abilities
- Custom character creator: upload → auto-suggested circular crop → drag to nudge → confirm → pick ability
- 6 nemesis types (pigeon body + your friends' faces), difficulty-scaled behavior
- "Challenge the Gooners" unlockable Nightmare-difficulty set with its own dog cameo and Krishna's Gun-Jamming
- Unlock system: 50x Normal streak OR 5x quick start/quit, poetic hint on locked items
- Dog cameo: random side + upside-down spawn, hit-state photo + speech bubble
- Per-difficulty leaderboard, Set builder/saver with a 6-slot custom nemesis uploader (each slot labeled with its generic behavior name/hint so it's clear what you're replacing)
- Round win condition: survive the difficulty's time threshold AND reach its kill threshold (see `WIN_CONDITIONS` in `src/lib/gameConfig.ts`) — Easy 15 kills/60s, Normal 25/90s, Hard 40/120s, Nightmare 60/150s. Tune freely.
- Full audio trigger map (time stop, hits, misses, streaks, death, ability use, game start, unlock, round win)

## Known simplifications (by design, given scope)
- The "5x start/end" unlock gesture is approximated as: game ended with 0 score, 5 times in a row.
- Face cropping is a manual-nudge circular crop (auto-centered), not ML face detection — reliable and fast; can be upgraded to `face-api.js` later for true auto-detect.
- Four "generic" sound effects (game start, regular hit, unlock, round win) are simple synthesized tones (`public/audio/*.wav`, generated with a small Python script — see bottom of this file), not recorded/produced audio. Functional placeholders — swap the files for real SFX whenever you want, same filenames.
- Custom-nemesis 6-slot uploader (Set builder) stores uploaded photos as data URLs directly inside the Set — fine for the local JSON store, but will bloat a Postgres row; move these to Vercel Blob when you wire up real storage.
- Character-select and win-condition sounds currently reuse the synthesized `hit-generic.wav`/`round-win.wav` tones as stand-ins for "gunshot" and "party poppers + trumpet" respectively — no real gunshot/fanfare audio has been sourced yet.

## Regenerating the placeholder tones
```python
# see the tone generator used for public/audio/game-start.wav,
# hit-generic.wav, unlock.wav, round-win.wav — plain stdlib `wave` + `math`,
# no external audio libraries needed.
```
