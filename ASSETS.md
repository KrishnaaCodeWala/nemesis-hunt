# Adding your own assets

Everything the game loads at runtime lives under `public/`. Anything in there is
served at the same path minus `public` — `public/assets/faces/zoomer.jpg` is
fetched as `/assets/faces/zoomer.jpg`.

**The short version:** drop the file into the right folder below, then point the
matching entry in `src/lib/gameConfig.ts` at it. Two exceptions (the dog and the
jumpscare) are noted where they come up.

The dev server picks up new files in `public/` immediately — no restart. If a
replaced file still looks like the old one, that's the browser cache: hard-refresh
(Ctrl+Shift+R).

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
  that works locally can 404 in production. Match the case exactly.
- **Keep them small.** These are loaded over the network on a phone; 200–400 KB
  per photo is plenty.

---

## 1. Nemesis faces (the birds)

| Where | `public/assets/faces/` |
| --- | --- |
| Wired in | `DEFAULT_NEMESES` in `src/lib/gameConfig.ts` |
| Size | square, **512×512** is ample (drawn at ~60–120 px) |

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

To swap one, either overwrite the file with the same name (nothing to edit), or
add a new file and change its `sprite` line:

```ts
{
  type: "zoomer",
  label: "Zoomer",
  sprite: "/assets/faces/my-new-face.jpg",  // <- here
  description: "Blink and it's gone.",
},
```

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
`"segregation"`.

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

---

## 4. The dog

| Where | `public/assets/dog/` |
| --- | --- |
| Wired in | **`src/app/page.tsx`**, not gameConfig — the `dogNormalSrc` / `dogHitSrc` props passed to `<Game>` (around line 246) |
| Size | square, 512×512 |

The dog has a drawn body; your image is only his head, so a **square, tightly
framed** photo works best. He needs two images:

- **normal** — shown when he pops up to mock a missed shot
- **hit** — shown when you actually shoot him, alongside the "who are you tryna
  hit" line (that text is the `dogHitText` prop on the same lines)

Each mode has its own pair: the standard game uses `krishna-dog-normal.png` /
`krishna-dog-hit.jpg`, the Gooners set uses `gooners-dog.jpg` for both.

> Heads up: the current `krishna-dog-hit.jpg` is a full 1080×2340 phone
> screenshot. It renders as its centre square, which may not be the part you
> want. Cropping it square would fix it properly.

---

## 5. Jumpscare (hat easter egg)

| Where | `public/assets/jumpscare.png` |
| --- | --- |
| Wired in | `JUMPSCARE_IMAGE` in `src/lib/gameConfig.ts` |
| Size | portrait, **1080×1920** or similar |

Tapping the cowboy hat on the title board fires this. It's shown full-screen,
stretched and zoomed to about 2.5× — so a low-res image will be visibly soft.

**This file does not exist yet.** Until it does the easter egg silently does
nothing (it catches the load error rather than showing a broken image), which is
why tapping the hat currently only flashes. Drop the file in and it works — no
code change needed.

The sound it plays is `JUMPSCARE_SOUND`, right below it in the config.

---

## 6. Audio

| Where | `public/audio/` |
| --- | --- |
| Wired in | the `AUDIO` map in `src/lib/gameConfig.ts` |
| Formats | `.mp3`, `.wav`, `.ogg`, `.opus`, `.m4a` |

| Key | File | Plays when |
| --- | --- | --- |
| `gameStart` | `game-start.wav` | a round begins |
| `hitGeneric` | `hit-generic.wav` | a nemesis is hit; also the menu select click |
| `miss` | `miss-extralife.mp3` | you shoot nothing and the dog pops up |
| `extraLife` | `miss-extralife.mp3` | Extra Life revive (same file as `miss`) |
| `aggressiveAttack` | `aggressive-attack.mp3` | Beef Enjoyer starts its charge |
| `playerHit` | `hit-player.mp3` | that charge reaches you |
| `abilityGeneric` | `ability-generic.mp3` | Buzzkill steals an ability; Segregation activates |
| `krishnaLaugh` | `krishna-laugh.opus` | Gooners gun-jam, shooting the dog, jumpscare |
| `timeStopActivate` | `timestop-activate.mp3` | Time Stop starts |
| `timeStopResume` | `timestop-resume.mp3` | Time Stop ends, 15s later |
| `death` | `death.mp3` | game over |
| `roundWin` | `round-win.wav` | you win the round |
| `unlock` | `unlock.wav` | Krishna / Gooners unlocked |

Swap any of them by overwriting the file, or point the key at a new one:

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
- **Two cues can't be interrupted**: the Buzzkill's steal and the Beef Enjoyer's
  charge warning. Because they'd otherwise sit on top of everything, both are
  hard-capped at 2.5s (`PRIORITY_SOUND_MS`) with a fade. Longer files are fine,
  you just won't hear past 2.5s.
- **`death` loops** until you press a button on the game-over screen, so it
  wants a clip that tolerates repeating.
- These four are **placeholder tones I generated**, not real audio, and are the
  best candidates for replacement: `game-start.wav`, `hit-generic.wav`,
  `unlock.wav`, `round-win.wav`.

---

## 7. Custom nemeses without touching any files

The **Custom Mode** screen (`/sets`) lets you upload six photos in the browser
and save them as a Set. Those are stored as data URLs inside the saved Set, not
as files on disk — nothing to add to `public/`, and nothing to edit in the
config. Use this for one-offs; use `public/assets/` for anything permanent.

Be aware the Sets store is a local JSON file (`data/db.json`) that **will not
survive a Vercel deploy** — the data layer needs swapping for a hosted
database before that matters.

---

## Quick reference

```
public/
├─ assets/
│  ├─ characters/     playable characters      square, 1024px
│  ├─ faces/          the six nemesis faces    square, 512px
│  ├─ gooners/        the Gooners set          square, 512px
│  ├─ dog/            dog head, normal + hit   square, 512px
│  └─ jumpscare.png   hat easter egg           portrait, 1080×1920
└─ audio/             all sound effects        short clips, 1–2s
```

Config to edit: `src/lib/gameConfig.ts` for everything except the dog, which is
wired in `src/app/page.tsx`.
