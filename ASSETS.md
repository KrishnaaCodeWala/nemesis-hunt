# Adding your own assets

Everything the game loads at runtime lives under `public/`. Anything in there is
served at the same path minus `public` — `public/assets/faces/zoomer.jpg` is
fetched as `/assets/faces/zoomer.jpg`.

**The short version:** drop the file into the right folder below, then point the
matching entry in `src/lib/gameConfig.ts` at it. Two exceptions (the dog and the
jumpscare) are noted where they come up.

The dev server picks up new files in `public/` immediately — no restart. If a
replaced file still looks like the old one locally, that's the browser cache:
hard-refresh (Ctrl+Shift+R). **In production it is not that simple — read the
next section before you overwrite anything.**

---

## Rules that apply to every image

- **Faces are drawn into circles.** The canvas crops the largest centred square
  out of your image and fits that to the circle (`src/lib/drawUtils.ts`,
  `drawFaceCircle` — the canvas equivalent of `object-fit: cover`). So:
  **supply square images with the face centred.** A tall phone screenshot will
  load fine but you'll only see its middle square.
- **Formats:** `.jpg`, `.png`, `.webp`. Use PNG only when you need
  transparency — photos are much smaller as JPG.
- **Filenames:** lowercase, hyphens, no spaces. Windows treats `Zoomer.JPG` and
  `zoomer.jpg` as the same file but **Vercel's Linux servers do not** — a name
  that works locally can 404 in production. Match the case exactly, extension
  included (`.jpeg` and `.jpg` are different files).
- **Run the resizer afterwards** (below). It handles the "keep them small" part
  for you, so you can drop in a full-size phone photo and let the script deal
  with it.

### Replacing a file: rename it, don't overwrite it

`next.config.ts` serves everything under `/assets` and `/audio` with
`Cache-Control: public, max-age=31536000, immutable` — a full year, no
revalidation. That's deliberate (the default made every visit re-check ~25 files
before the first frame), but it has one consequence:

**A returning player keeps the old file for up to a year after you replace it in
place.** You'll see the change on your machine after a hard-refresh and assume
it shipped; they won't see it at all.

So when you swap an asset that's already live: **give the new file a new name**
and update its path in `src/lib/gameConfig.ts`. Overwriting in place is only
safe for a file that has never been deployed.

---

## Run this after adding any image

```bash
node scripts/resize-assets.mjs
```

Every photo is squared, downscaled to the size its folder calls for, and
re-encoded (mozjpeg q86, or PNG when there's real transparency to keep). Files
already small enough are left alone, so it's safe to re-run — and originals are
copied to `.asset-originals/` before anything is touched.

This is not optional polish. The art was 8 MB of phone-camera detail before the
script existed, for images that reach the screen as ~60 px circles; it's 0.8 MB
now. First load on a phone is the whole point.

---

## 1. Nemesis faces (the birds)

| Where | `public/assets/faces/` |
| --- | --- |
| Wired in | `DEFAULT_NEMESES` in `src/lib/gameConfig.ts` |
| Size | square, **512×512** (drawn at ~60–120 px) |

Six files, one per behaviour type. The filenames aren't magic — the `sprite`
path in the config is what matters — but keeping them matched to the type makes
the folder readable:

| File | Behaviour |
| --- | --- |
| `cardboard-cutout.jpg` | Passive, barely moves |
| `zoomer.jpg` | Fast |
| `boomer.png` | Slow |
| `beef-enjoyer.jpg` | Aggressive — charges the player |
| `big-mood.jpg` | Giant, takes several hits |
| `buzzkill.jpg` | Saboteur — steals an ability |

To swap one, add the new file under a new name and change its `sprite` line
(see the caching note above — overwriting in place won't reach players who have
already loaded the old one):

```ts
{
  type: "zoomer",
  label: "Zoomer",
  sprite: "/assets/faces/my-new-face.jpg",  // <- here
  description: "Blink and it's gone.",
},
```

**The six behaviours are fixed.** `type` must be one of the values in
`NEMESIS_SLOT_ORDER`, because the movement, hit points and spawn weighting for
each are written in code (`src/lib/bird.ts`, `SPAWN_WEIGHTS`). You're swapping
the face, not adding a seventh enemy.

Note the birds themselves are drawn in code and are always black — only the face
photo and the coloured ring around it change per type. You can't supply a bird
body image.

---

## 2. Playable characters

| Where | `public/assets/characters/` |
| --- | --- |
| Wired in | `CHARACTERS` in `src/lib/gameConfig.ts` |
| Size | square, **1024×1024** — see below |

These need to be higher resolution than the nemesis faces because the same image
is used three ways: the hunter's head on the canvas (small), the character-select
tile (medium), and — for the Extra Life ability — a **full-screen** stretched
flashbang. A 256 px image will look fine in the menu and awful during the flash.
That's why the resizer allows characters 1024 px while everything else gets 512.

Adding a character:

```ts
{
  id: "my-character",                          // unique, lowercase
  name: "My Character",                        // shown in the menu
  sprite: "/assets/characters/my-character.jpg",
  ability: "double-bullets",                   // see below
  secret: true,                                // optional: hidden until unlocked
}
```

`ability` must be one of `"time-stop"`, `"extra-life"`, `"double-bullets"`,
`"segregation"` — those four are implemented in `Game.tsx`, so a new string
won't do anything on its own.

---

## 3. Gooners set

| Where | `public/assets/gooners/` |
| --- | --- |
| Wired in | `GOONERS_NEMESES` in `src/lib/gameConfig.ts` |
| Size | square, 512×512 |

Same six behaviour slots as the default nemeses, plus a `speechBubble` line per
entry — that's the text the dog quotes when that Gooner has been hit three
times. Edit the string right there in the config:

```ts
{
  type: "zoomer",
  label: "Zoomer",
  sprite: "/assets/gooners/zoomer.jpg",
  speechBubble: "I feel like I will take a leave",  // <- their line
  description: "Gooner edition.",
},
```

The Buzzkill slot (`buzzkill-krishna.jpg`) has an empty `speechBubble` on
purpose — it plays the laugh instead of showing text.

---

## 4. The dog

| Where | `public/assets/dog/` |
| --- | --- |
| Wired in | **`src/app/page.tsx`**, not gameConfig — the `dogNormalSrc` / `dogHitSrc` / `dogHitText` props passed to `<Game>` (search for `dogNormalSrc`) |
| Size | square, 512×512 |

The dog has a drawn body; your image is only his head, so a **square, tightly
framed** photo works best. He needs two images:

- **normal** — shown when he pops up to mock a missed shot
- **hit** — shown when you actually shoot him, alongside the "who are you tryna
  hit" line (that text is the `dogHitText` prop on the same lines)

Each mode has its own pair, chosen by a ternary on `goonersMode`: the standard
game uses `krishna-dog-normal.jpg` / `krishna-dog-hit.jpeg`, and the Gooners set
uses `gooners-dog.jpg` for both with an empty `dogHitText` (the laugh plays
instead of a line).

---

## 5. Jumpscares (hat easter egg)

| Where | `public/assets/jumpscare.png` and `public/assets/jumpscare2.jpeg` |
| --- | --- |
| Wired in | `JUMPSCARE_IMAGE` / `JUMPSCARE_RARE_IMAGE` in `src/lib/gameConfig.ts` |
| Size | portrait, 1080×1920 or similar (the resizer caps these at 1280) |

Tapping the cowboy hat on the title board fires one of two scares: the common
one, or `jumpscare2` about 35% of the time (`JUMPSCARE_RARE_CHANCE`). Each has
its own sound — `JUMPSCARE_SOUND` and `JUMPSCARE_RARE_SOUND`, right below the
images in the config.

They're drawn full-screen with `object-cover` and zoomed to about 2.5×, so a
low-res image is visibly soft. To swap one, add the new file and repoint the
constant.

If an image fails to load the egg silently does nothing rather than showing a
broken frame, and `JUMPSCARE_MAX_MS` (8s) ends the scare even when the audio
never fires — a browser that blocks autoplay would otherwise leave it stuck.

---

## 6. Audio

| Where | `public/audio/` |
| --- | --- |
| Wired in | the `AUDIO` map in `src/lib/gameConfig.ts` |
| Formats | **`.mp3`, `.wav` or `.m4a`** |

**Avoid `.opus`** — Safari won't play a bare opus file, which is why
`krishna-laugh` is an mp3. `ffmpeg-static` is already a devDependency if you
need to convert something:

```bash
npx ffmpeg -i clip.opus -b:a 128k public/audio/clip.mp3
```

| Key | File | Plays when |
| --- | --- | --- |
| `gameStart` | `game-start.wav` | a round begins |
| `hitGeneric` | `hit-generic.wav` | a nemesis is hit; also the menu select click |
| `miss` | `miss-extralife.mp3` | you shoot nothing and the dog pops up |
| `extraLife` | `miss-extralife.mp3` | Extra Life revive (same file as `miss`) |
| `aggressiveAttack` | `aggressive-attack.mp3` | Beef Enjoyer starts its charge |
| `playerHit` | `hit-player.mp3` | that charge reaches you |
| `abilityGeneric` | `ability-generic.mp3` | Buzzkill steals an ability; Segregation activates |
| `krishnaLaugh` | `krishna-laugh.mp3` | Gooners gun-jam, shooting the dog |
| `timeStopActivate` | `timestop-activate.mp3` | Time Stop starts |
| `timeStopResume` | `timestop-resume.mp3` | Time Stop ends, 15s later |
| `death` | `death.mp3` | game over |
| `roundWin` | `round-win.wav` | you win the round |
| `unlock` | `unlock.wav` | Krishna / Gooners unlocked |
| `jumpscare` | `jumpscare.mp3` | common hat scare |
| `jumpscareRare` | `jumpscare2.mp3` | rare hat scare |

Swap any of them by adding the new clip and pointing the key at it:

```ts
export const AUDIO = {
  death: "/audio/my-death-sound.mp3",   // <- here
  ...
};
```

### Things worth knowing before you record

- **Only one sound plays at a time** (`src/lib/audio.ts`). A new sound stops the
  previous one, so **keep clips short** — 1–2 seconds for feedback sounds. A
  five-second clip will be cut off by the next shot anyway.
- **Some cues can't be interrupted.** Sounds are ranked by `SOUND_PRIORITY`, and
  a playing clip can only be cut short by something at least as important. The
  Buzzkill's steal and the Beef Enjoyer's charge warning would otherwise sit on
  top of everything, so both are hard-capped at 2.5s (`PRIORITY_SOUND_MS`) with
  a fade. Longer files are fine, you just won't hear past 2.5s.
- **`death` loops** until you press a button on the game-over screen, so it
  wants a clip that tolerates repeating.
- These four are **placeholder tones I generated**, not real audio, and are the
  best candidates for replacement: `game-start.wav`, `hit-generic.wav`,
  `unlock.wav`, `round-win.wav`.

---

## 7. Custom nemeses without touching any files

The **Custom Mode** screen (`/sets`) lets you upload six photos in the browser
and save them as a Set — nothing to add to `public/`, nothing to edit in the
config.

The browser does the same preparation the resize script does, before anything is
sent (`src/lib/uploadPhoto.ts`): centre-cropped square, 512 px, JPEG q0.82,
which turns a typical 4 MB phone photo into about 40 KB. So uploading straight
from a camera roll is fine.

Where the bytes end up depends on configuration:

- **With Supabase configured** — the photo goes to the `nemesis-photos` bucket
  via `/api/upload`, and the Set stores a public URL. This is the shareable case.
- **Without it** (fresh clone with no `.env.local`, or the upload times out) —
  the Set inlines a data URL instead. Still works locally; just not shareable
  until it's re-saved with storage available.

Use this for one-offs; use `public/assets/` for anything permanent.

---

## Quick reference

```
public/
├─ assets/
│  ├─ characters/       playable characters      square, 1024px
│  ├─ faces/            the six nemesis faces    square, 512px
│  ├─ gooners/          the Gooners set          square, 512px
│  ├─ dog/              dog head, normal + hit   square, 512px
│  ├─ jumpscare.png     hat easter egg           portrait, 1280px
│  └─ jumpscare2.jpeg   rare hat easter egg      portrait, 1280px
└─ audio/               all sound effects        short clips, 1–2s
```

Config to edit: `src/lib/gameConfig.ts` for everything except the dog, which is
wired in `src/app/page.tsx`. Then run `node scripts/resize-assets.mjs`.
