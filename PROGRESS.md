# Progress log — 16 Aug 2026

A record of the work done in this session, why each change was made, and what's
still open. Companion docs: `CLAUDE.md` (project context), `ASSETS.md` (how to
add your own images and audio).

---

## Where it started

A working game with a flat two-colour gradient background, a purple/cyan menu,
laser-like shot tracers, no on-screen player, and pigeon-shaped nemeses. The
session was a visual and feel overhaul, driven by screenshots after each pass.

## Where it is now

A western/hunting-lodge presentation: every UI surface is a wooden board, the
field has depth (hills, treeline, bushes, ferns, grazing livestock), the player
is a hunter standing in the grass firing real bullets, and the nemeses are black
crows carrying the uploaded faces.

---

## What changed

### New modules

| File | What it does |
| --- | --- |
| `src/lib/scenery.ts` | Procedural field: hills, treeline, bushes, clouds, foreground grass and ferns, grazing cows and horses. Seeded, so layout is stable; static layers baked once per resize into an offscreen canvas. |
| `src/components/Scenery.tsx` | Menu backdrop that renders the same scenery module, so menus and playfield are visibly the same place. |
| `src/lib/hunter.ts` | The player's body — plaid-and-overalls hunter with the character photo as his head — plus gun geometry, bullets, muzzle flash, smoke and dust. |
| `src/lib/bird.ts` | The nemesis crow, and the Buzzkill's steal-bolt effect. |
| `src/lib/dog.ts` | The dog cameo: a drawn hound with the photo as his head, rising out of the grass, shootable, with a canvas speech bubble. |
| `src/lib/audio.ts` | Single-channel audio with priorities, length caps and looping. |
| `src/lib/drawUtils.ts` | `drawFaceCircle` — centre-square crop before circular clip, shared by bird, dog and hunter. |
| `ASSETS.md` | How to supply custom assets. |

### Visual / UI

- **Wooden board theme.** `.panel-wood` rebuilt with layered grain, knots, corner
  nail heads and a carved bevel; new `.wood-btn` / `.wood-btn-hot` (planks that
  press into the board), `.wood-input` (recessed slot), `.wood-row`, `.wood-sign`.
  Applied to every screen and the in-game HUD.
- **Cowboy typography.** Rye for headings, Special Elite for typed accents,
  Rubik for body and button labels.
- **Main menu.** Title board with a cowboy hat hung off the corner on a nail
  (the sway animation was removed on request). PLAY became **OPEN**: saloon
  doors that swing apart to reveal **Vanilla** and **Custom Mode**.
- **Emoji removed** from the entire project — UI and docs. Lives are now
  shotgun-shell pips, leaderboard ranks read "1st/2nd/3rd".
- **Scrollbars fixed.** `overflow-x: hidden` globally (the `100vw` + scrollbar
  combination caused the horizontal one) and the playfield is a `.screen-lock`
  div at `100dvh`.

### Gameplay / feel

- **Real bullets.** The old glowing tracer was replaced with brass slugs drawn
  along their travel angle, fired from the gun muzzle rather than the screen
  edge — `gunGeometry()` is shared by the drawing and the spawn so they can't
  drift apart. Muzzle flash, powder smoke, impact dust.
- **Birds.** All black with one shared carrion palette; ferocity comes from the
  silhouette (ragged primaries, jagged tail, raised hackles, hooked bill, open
  talons). The only per-type colour is the ring around the face.
- **Dog.** Was a DOM headshot pinned to a screen edge; now a canvas hound with a
  body. His "This is who you're hitting btw" line moved to where it belongs —
  it fires when you actually shoot him, not on every stray shot.
- **Saboteur animation.** The theft used to be invisible (your fire rate just
  halved). Now the Buzzkill gets a crackling aura and a jagged bolt arcs to the
  ability HUD dragging a stolen orb, with an "ABILITY STOLEN" / "GUN JAMMED"
  board.
- **Difficulty raised.** Speeds up ~20–25% per tier, sooner charges and steals,
  more hits to down Big Mood, and — the bigger lever — explicit per-difficulty
  `MAX_CONCURRENT` and `SPAWN_INTERVAL_MS` tables replacing one formula.
- **Livestock.** Cows and horses graze in the mid-field. They live in the
  scenery module and never enter the nemesis list, so they can't be shot by
  construction. (A shot at one still counts as a miss.)
- **Hat easter egg.** Tapping the title-board hat fires a full-screen stretched
  jumpscare. Currently inert — see open items.

### Audio

Rebuilt around one channel (`src/lib/audio.ts`), because every call site used to
do its own `new Audio().play()` and cues stacked on top of each other.

- One sound at a time; a new sound stops the previous one (latest-wins).
- **Priorities**: `normal` (0) → `steal` / `attack` (2) → `outcome` (3).
  Warning cues can't be trampled by shot feedback; the round result outranks
  everything.
- The two warning cues are capped at 2.5s with a fade, since they're
  uninterruptible and would otherwise sit on top of every shot.
- **Game over loops** until a control on the game-over screen is clicked
  (`onClickCapture` → `stopSound()`).

---

## Bugs found and fixed along the way

- **Gun pivot at head height** — the shoulder sat level with the head, so the
  barrel swung across the face like a chimney. Shoulder is now 92px above the
  hips, head 150px.
- **Hat covering the face** — brim was at `0.6 × headR`, i.e. across the eyes.
  Now at `1.02 ×`, seated on top of the skull.
- **Photos squashed into circles** — every face was drawn with
  `drawImage(img, x, y, d, d)`, distorting non-square sources. Now centre-square
  cropped via `drawFaceCircle`.
- **Death sound silent** — a regression from adding priorities: the charge cue
  was top-tier and still mid-clip when it killed you, so the death sound was
  dropped. Fixed with the `outcome` tier.
- **Unreadable text, twice** — Rye at body and then at button sizes. It's
  heading-only now, with brighter cream on wood and larger small text.
- **Dog anatomy** — thin neck quad left a gap under the floating head; replaced
  with a filled chest column and thicker legs. Collar and tag removed.
- **Big Mood hit pips** read as a second pair of floating eyes; now a tight bar
  over the head.
- **Dog cameo landing on the hunter** — the bottom position was dead centre,
  hiding both.

---

## Verification status

- `npx tsc --noEmit` — clean.
- `npx eslint src` — 9 problems (5 errors, 4 warnings), **unchanged from before
  this session**. All pre-existing patterns: refs read during render,
  `setState` in an effect, `startGame` used before declaration.
- Dev server compiles and serves `/`, `/sets`, `/leaderboard` with no errors.
- **Canvas rendering was verified visually by the user via screenshots**, not by
  any automated check. There are no tests and no CI in this project.

---

## Open items

**Needs a file from you:**

- `public/assets/jumpscare.png` doesn't exist, so the hat easter egg silently
  does nothing. Drop the image in and it works — no code change.
- `public/assets/dog/krishna-dog-hit.jpg` is a 1080×2340 phone screenshot. It
  now renders as its centre square, which may not be the part you want; cropping
  it square is the clean fix.

**Known gaps, unchanged from before:**

- No real database — `src/lib/db.ts` is a local JSON file and won't survive a
  Vercel deploy.
- No Blob storage; uploaded photos are data URLs.
- Missing a nemesis / letting one escape still costs no life, contrary to the
  original spec.
- Win-condition numbers still unplaytested — the difficulty rebalance made them
  harder to hit, so they may want revisiting.
- Game-start "voice lines" are still a generic tone, not per-character dialogue.

**Small discrepancies found auditing `CLAUDE.md`, not yet patched:**

- The Gooners dog cameo fires every 3rd hit (`hitsTaken % 3 === 0`), not once at
  3 hits — on nightmare, Big Mood needs 6 hits so its quote fires twice.
- `AUDIO.miss` and `AUDIO.extraLife` point at the same file, which is a trap if
  someone swaps one.
- Custom is documented under `CHARACTERS` but actually lives in
  `CustomCharacterCreator.tsx` with `CUSTOM_CHARACTER_ABILITIES`.

**Housekeeping:**

- This directory is not a git repo, and holds two ~8.5 MB zips
  (`nemesis-hunt.zip`, `nemesis-hunt (1).zip`) plus a committed
  `tsconfig.tsbuildinfo`.
- A stray `package-lock.json` in `C:\Users\krish` makes Turbopack print a
  warning on every dev-server start; fixable by deleting it or setting
  `turbopack.root` in `next.config.ts`.
