# Nemesis Hunt

Duck Hunt, but the ducks are your friends. A mobile-first canvas shooter where
black crows carry the faces of people you know, and you stand in a field with a
shotgun doing something about it.

**Play: https://nemesis-hunt.vercel.app**

---

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. It runs with no configuration — the data layer falls
back to a local JSON file (`data/db.json`) when no database is configured, so
scores, Sets and unlocks all work offline. Custom-Set photos fall back to data
URLs in the same situation.

To run against a real backend, create `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable key>
SUPABASE_SERVICE_ROLE_KEY=<secret key>       # server only, never NEXT_PUBLIC_
```

then run `supabase/schema.sql` in the Supabase SQL editor. Restart the dev
server afterwards — Next only reads env files at startup.

---

## The game

**Six nemesis types**, each a fixed behaviour, told apart in flight only by the
coloured ring around the face:

| Type | Ring | Behaviour |
| --- | --- | --- |
| Cardboard Cutout | grey | Barely moves |
| Zoomer | blue | Fast |
| Boomer | purple | Slow |
| Beef Enjoyer | red | Charges the player after a delay — the only thing that can kill you directly |
| Big Mood | amber | Giant, takes several hits |
| Buzzkill | green | Steals an ability and slows your fire rate if not shot in time |

**Four characters**, three fixed and one you upload. Each has an ability that is
*earned*: kills fill a charge meter, and a full charge buys one use.

| Ability | Effect |
| --- | --- |
| Time Stop | Freezes everything for 15s |
| Extra Life | Spends a charge to revive you automatically |
| Double Shot | Two bullets per tap for 12s |
| Segregation | Locks nemeses into three fixed lanes for 20s |

Charge cost scales with difficulty: 6 kills on Easy, 10 on Normal, 15 on Hard,
22 on Nightmare.

**Losing lives.** Three lives. You lose one when a Beef Enjoyer's charge reaches
you, or when you burn through your miss allowance — 3 misses on Easy, 2 on
Normal, 1 on Hard, and 3 again on Nightmare, which is punishing enough already.

**Winning** means surviving the difficulty's time threshold *and* hitting its
kill threshold (`WIN_CONDITIONS` in `src/lib/gameConfig.ts`).

**Time of day** — day, evening or night, switchable between games. Night swaps
the crows for bats and the distant birds for a colony of them.

**Custom Mode** lets you build a Set: pick a character and difficulty, then
upload your own face into any of the six behaviour slots. Saved Sets get a share
code (`HUNT-7K2M`).

**Challenge the Gooners** is an unlockable Set on forced Nightmare, with its own
dog cameo that quotes each Gooner's own line, and a Gun-Jamming special that can
disable your shooting outright. Unlocks alongside the secret Krishna character
via a 50x streak on Normal, or five consecutive zero-score games.

There is also an easter egg on the title screen. You'll find it.

---

## How it's built

Plain canvas 2D — no game library. The drawing is split by subject so each piece
is readable on its own:

| Module | Responsibility |
| --- | --- |
| `src/components/Game.tsx` | Game loop, input, collision, state |
| `src/lib/scenery.ts` | Sky, hills, trees, bushes, grass, livestock, wildlife, across three times of day |
| `src/lib/bird.ts` | The nemesis crow/bat, and the saboteur's steal effect |
| `src/lib/hunter.ts` | The player figure, gun geometry, bullets and smoke |
| `src/lib/dog.ts` | The dog cameo |
| `src/lib/audio.ts` | Single-channel audio with a priority hierarchy |
| `src/lib/db.ts` | The only file that knows where data lives (server side) |
| `src/lib/api.ts` | The only file that knows the API's URLs and shapes (browser side) |
| `src/lib/gameConfig.ts` | Every tunable number in the game |

Three design points worth knowing before changing things:

- **Scenery is seeded and baked.** Static layers are drawn once into an
  offscreen canvas per size/time-of-day change and blitted each frame; only
  things that move are redrawn. Layout comes from a seeded PRNG, so it never
  reshuffles between frames.
- **One sound plays at a time**, with an explicit hierarchy: Time Stop > laugh >
  aggressive charge > saboteur > everything else. Lower tiers are dropped rather
  than queued, because a cue arriving two seconds late is worse than no cue.
- **No component calls `fetch` directly.** Every request goes through
  `src/lib/api.ts`, which owns the URLs, unwraps the `{ scores }` / `{ sets }` /
  `{ state }` envelopes and throws `ApiError` (carrying status and body) on a
  non-2xx. Most callers deliberately swallow that — a failed unlock sync must
  never break a round — but that's the call site's choice, not the client's.

### Checks

`npm run lint`, `npm run typecheck`, `npm run check-assets` and `npm run build`
all run on every push and pull request (`.github/workflows/ci.yml`).

`check-assets` exists because neither tsc nor `next build` looks inside
`public/` — an asset path is just a string. It resolves every `/assets/...` and
`/audio/...` reference in `src/` against the real files, case-exactly, which is
the one class of break that passes locally on Windows and 404s on Vercel.

---

## Deploying

1. Push to GitHub and import the repo into Vercel. Framework settings are
   auto-detected.
2. Add the three environment variables above under **Settings → Environment
   Variables**, ticking Production, Preview and Development.
3. Deploy. Every push to `main` deploys automatically after that.

If the env vars are missing the site still builds, but `db.ts` falls back to the
JSON file — which on Vercel is read-only and wiped between invocations, so
scores appear to save and then vanish. It fails quietly, so check the
leaderboard after your first deploy.

---

## Adding your own assets

See [ASSETS.md](ASSETS.md) — it covers every folder, the sizes to use, and the
gotchas (photos are centre-cropped to squares; filename case matters on Linux;
assets are cached for a year, so rename rather than overwrite).

---

## Known gaps

- **Score submissions are only sanity-checked**, not verified. The server
  rejects impossible numbers — score beyond what those kills can be worth, more
  kills than the fire rate allows — but anyone willing to craft a request can
  still post a fake score. Fine for a game you share with friends; not a
  competitive ladder.
- **Identity is a cookie.** Clearing cookies or switching device means starting
  over: new unlocks, new Sets.
- **A nemesis escaping off-screen costs nothing** — only your own missed shots
  and the aggressive charger can take a life.
- **The tuning is barely playtested.** Spawn weights, charge costs, miss
  allowances and win thresholds are considered guesses.
- Four sound effects (`game-start.wav`, `hit-generic.wav`, `unlock.wav`,
  `round-win.wav`) are synthesized placeholder tones, not real audio.
- If an upload succeeds but saving the Set then fails, that photo is orphaned in
  storage. Rare, and small.
