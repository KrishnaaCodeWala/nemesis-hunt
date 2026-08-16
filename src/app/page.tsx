"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Game from "@/components/Game";
import CustomCharacterCreator from "@/components/CustomCharacterCreator";
import Scenery, { TimeControls } from "@/components/Scenery";
import {
  AUDIO,
  CHARACTERS,
  JUMPSCARE_IMAGE,
  JUMPSCARE_MAX_MS,
  JUMPSCARE_RARE_CHANCE,
  JUMPSCARE_RARE_IMAGE,
  JUMPSCARE_RARE_SOUND,
  JUMPSCARE_SOUND,
  DEFAULT_NEMESES,
  GOONERS_NEMESES,
  NEMESIS_SLOT_ORDER,
  UNLOCK_POEM,
} from "@/lib/gameConfig";
import { AbilityType, CharacterDef, Difficulty, NemesisDef, Set as GameSet } from "@/lib/types";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SOUND_PRIORITY, playSound, stopSound } from "@/lib/audio";
import { useTimeOfDay } from "@/lib/useTimeOfDay";

type Stage = "menu" | "select-character" | "select-difficulty" | "playing" | "gameover";

/**
 * Full-screen jumpscare, armed by tapping the hat. Two variants:
 *
 *  - the common one holds on screen for exactly as long as its sound runs,
 *  - the rare one fades to black over the length of its (shorter) sound.
 *
 * Both end on the audio's "ended" event rather than a hardcoded duration, with
 * JUMPSCARE_MAX_MS as a safety net — a browser that blocks autoplay never fires
 * "ended", and a scare that never dismisses would trap the player.
 *
 * Silently does nothing if the image is missing: an easter egg that throws a
 * broken-image icon is worse than one that doesn't fire.
 */
function Jumpscare({ onDone }: { onDone: () => void }) {
  const [ok, setOk] = useState(true);
  // Rolled once when the egg fires, not per render, so it can't swap mid-scare
  const [rare] = useState(() => Math.random() < JUMPSCARE_RARE_CHANCE);
  const src = rare ? JUMPSCARE_RARE_IMAGE : JUMPSCARE_IMAGE;

  useEffect(() => {
    playSound(rare ? JUMPSCARE_RARE_SOUND : JUMPSCARE_SOUND, 1, {
      priority: SOUND_PRIORITY.critical,
      onEnded: onDone,
    });
    const t = setTimeout(onDone, JUMPSCARE_MAX_MS);
    return () => {
      clearTimeout(t);
      stopSound();
    };
  }, [rare, onDone]);

  if (!ok) return null;
  return (
    <div className="fixed inset-0 z-[100] bg-black jumpscare" onClick={onDone}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        onError={() => {
          setOk(false);
          onDone();
        }}
        className={`w-full h-full object-cover ${rare ? "jumpscare-fade" : "jumpscare-img"}`}
      />
    </div>
  );
}

/** Felt cowboy hat, hung off a nail at the corner of the title board. Tapping
 *  it is the easter egg — hence the button wrapper and the hit padding. */
function HangingHat({ onClick }: { onClick: () => void }) {
  return (
    <button className="hat-hook" onClick={onClick} aria-label="hat">
    <svg viewBox="0 0 120 84" fill="none" aria-hidden>
      {/* nail it hangs from */}
      <circle cx="94" cy="17" r="4" fill="#d9c08a" stroke="#4a3a18" strokeWidth="1.5" />
      {/* crown, with a pinched crease down the middle */}
      <path
        d="M32 54c-3-20 2-36 28-38 26 2 31 18 28 38z"
        fill="#6b4423"
        stroke="#2f1c0c"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M60 17c-5 10-6 24-5 36" stroke="#4a2e15" strokeWidth="3" strokeLinecap="round" />
      {/* band */}
      <path d="M31 50h58v10H31z" fill="#31200e" />
      <circle cx="78" cy="55" r="3.4" fill="#c9a227" />
      {/* brim, turned up at the sides */}
      <path
        d="M6 62c0-9 24-14 54-14s54 5 54 14-24 15-54 15S6 71 6 62z"
        fill="#7a4e26"
        stroke="#2f1c0c"
        strokeWidth="3"
      />
      <path d="M16 60c14 6 74 6 88 0" stroke="#9a6a36" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
    </button>
  );
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeInner />
    </Suspense>
  );
}

function HomeInner() {
  const searchParams = useSearchParams();
  const [stage, setStage] = useState<Stage>("menu");
  const [unlocks, setUnlocks] = useState({ krishnaUnlocked: false, goonersUnlocked: false });
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterDef | null>(null);
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [goonersMode, setGoonersMode] = useState(false);
  const [activeNemeses, setActiveNemeses] = useState<(NemesisDef & { speechBubble?: string })[]>(
    DEFAULT_NEMESES
  );
  const [showCustomCreator, setShowCustomCreator] = useState(false);
  const [customCharacter, setCustomCharacter] = useState<CharacterDef | null>(null);
  const [lockedHint, setLockedHint] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{ score: number; streak: number; kills: number; seconds: number; won: boolean } | null>(
    null
  );
  const [playerName, setPlayerName] = useState("");
  const [nameSaved, setNameSaved] = useState(false);
  const [doorsOpen, setDoorsOpen] = useState(false);
  const [jumpscare, setJumpscare] = useState(false);
  // Time of day is picked between games only — never mid-round — so it lives
  // here rather than in Game, and persists across route changes.
  const [timeOfDay, changeTime] = useTimeOfDay();

  useEffect(() => {
    fetch("/api/unlocks")
      .then((r) => r.json())
      .then((d) => {
        setUnlocks((prev) => {
          if ((d.state.krishnaUnlocked && !prev.krishnaUnlocked) || (d.state.goonersUnlocked && !prev.goonersUnlocked)) {
            playSound(AUDIO.unlock, 0.8);
          }
          return d.state;
        });
      })
      .catch(() => {});
    fetch("/api/player")
      .then((r) => r.json())
      .then((d) => {
        if (d.name) {
          setPlayerName(d.name);
          setNameSaved(true);
        }
      })
      .catch(() => {});
  }, []);

  // Play a set directly via /?setId=xxx (from the Sets page "Play" link)
  useEffect(() => {
    const setId = searchParams.get("setId");
    if (!setId) return;
    fetch("/api/sets")
      .then((r) => r.json())
      .then((d) => {
        const set: GameSet | undefined = d.sets.find((s: GameSet) => s.id === setId);
        if (!set) return;
        const character = CHARACTERS.find((c) => c.id === set.characterId) ?? CHARACTERS[0];
        const nemeses = NEMESIS_SLOT_ORDER.map((type) => {
          const custom = set.customNemeses?.find((n) => n.behaviorType === type);
          if (custom) return { type, label: custom.label, sprite: custom.sprite, description: "Custom" };
          return DEFAULT_NEMESES.find((n) => n.type === type)!;
        });
        setActiveNemeses(nemeses);
        setGoonersMode(false);
        startGame(character, set.difficulty, false);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const savePlayerName = useCallback(async () => {
    if (!playerName.trim()) return;
    await fetch("/api/player", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: playerName.trim() }),
    });
    setNameSaved(true);
  }, [playerName]);

  const allCharacters: CharacterDef[] = customCharacter
    ? [...CHARACTERS.filter((c) => !c.secret), customCharacter, ...CHARACTERS.filter((c) => c.secret)]
    : CHARACTERS;

  const startGame = useCallback((char: CharacterDef, diff: Difficulty, gooners: boolean) => {
    setSelectedCharacter(char);
    setDifficulty(diff);
    setGoonersMode(gooners);
    if (gooners) setActiveNemeses(GOONERS_NEMESES);
    else if (!goonersMode) setActiveNemeses((prev) => (prev.length ? prev : DEFAULT_NEMESES));
    setLastResult(null);
    setStage("playing");
    playSound(AUDIO.gameStart, 0.5);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGameOver = useCallback(
    async (result: { score: number; streak: number; kills: number; seconds: number; won: boolean }) => {
      setLastResult(result);
      setStage("gameover");

      if (difficulty === "normal" && !goonersMode) {
        await fetch("/api/unlocks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "streak", difficulty: "normal", value: result.streak }),
        }).catch(() => {});
      }

      if (result.score === 0) {
        await fetch("/api/unlocks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "gesture" }),
        }).catch(() => {});
      } else {
        await fetch("/api/unlocks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type: "reset-gesture" }),
        }).catch(() => {});
      }

      if (selectedCharacter) {
        await fetch("/api/scores", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            score: result.score,
            streak: result.streak,
            kills: result.kills,
            seconds: result.seconds,
            difficulty,
            characterId: selectedCharacter.id,
            playerName: playerName || "Anonymous",
          }),
        }).catch(() => {});
      }

      fetch("/api/unlocks")
        .then((r) => r.json())
        .then((d) => setUnlocks(d.state))
        .catch(() => {});
    },
    [difficulty, goonersMode, selectedCharacter, playerName]
  );

  if (stage === "playing" && selectedCharacter) {
    return (
      <div className="screen-lock relative">
        <Game
          character={selectedCharacter}
          difficulty={goonersMode ? "nightmare" : difficulty}
          nemeses={activeNemeses}
          isGooners={goonersMode}
          timeOfDay={timeOfDay}
          dogNormalSrc={goonersMode ? "/assets/dog/gooners-dog.jpg" : "/assets/dog/krishna-dog-normal.png"}
          dogHitSrc={goonersMode ? "/assets/dog/gooners-dog.jpg" : "/assets/dog/krishna-dog-hit.jpeg"}
          dogHitText={goonersMode ? "" : "who are you tryna hit"}
          onGameOver={handleGameOver}
        />
        <button
          className="wood-btn absolute bottom-3 right-3 text-xs px-3 py-2"
          onClick={() => handleGameOver({ score: 0, streak: 0, kills: 0, seconds: 0, won: false })}
        >
          Quit
        </button>
      </div>
    );
  }

  if (stage === "gameover" && lastResult) {
    return (
      <main
        className={`min-h-[100dvh] flex flex-col items-center justify-center gap-4 p-6 text-center relative ${
          lastResult.won ? "" : "brightness-75"
        }`}
        // The death / round-win clip is long. Any control on this screen cuts
        // it short — capture phase, so it stops before a handler starts the
        // next sound. Covers controls added here later, too.
        onClickCapture={(e) => {
          if ((e.target as HTMLElement).closest("button, a")) stopSound();
        }}
      >
        <Scenery time={timeOfDay} />
        <div className="panel-wood rounded-2xl px-8 py-8 flex flex-col items-center gap-3 max-w-sm w-full">
          <h1 className="font-display text-4xl text-amber-300">
            {lastResult.won ? "You Survived!" : "Game Over"}
          </h1>
          <p className="text-2xl font-bold text-amber-200 font-display">Score: {lastResult.score}</p>
          <p className="text-amber-100/80 text-sm">Best streak: {lastResult.streak}x</p>
          {!nameSaved && (
            <div className="flex gap-2 w-full">
              <input
                className="wood-input flex-1 min-w-0 px-4 py-2 text-sm"
                placeholder="Your name for the board"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
              />
              <button onClick={savePlayerName} className="wood-btn wood-btn-hot px-4 py-2 text-sm">
                Save
              </button>
            </div>
          )}
          <div className="flex gap-3 mt-4 w-full">
            <button
              onClick={() => setStage("select-difficulty")}
              className="wood-btn wood-btn-hot flex-1 px-4 py-3 text-lg font-bold"
            >
              Again
            </button>
            <button onClick={() => setStage("menu")} className="wood-btn flex-1 px-4 py-3">
              Menu
            </button>
          </div>
          <Link href="/leaderboard" className="text-sm underline text-amber-200/80 mt-1">
            View leaderboard
          </Link>
        </div>
        <TimeControls value={timeOfDay} onChange={changeTime} />
      </main>
    );
  }

  if (stage === "select-difficulty" && selectedCharacter) {
    // Difficulty keeps its colour coding, but as a branded chip burnt into the
    // plank rather than the whole button being a flat colour.
    const diffChip: Record<Difficulty, string> = {
      easy: "bg-green-500 border-green-900",
      normal: "bg-blue-500 border-blue-900",
      hard: "bg-orange-500 border-orange-900",
      nightmare: "bg-red-600 border-red-950 animate-pulse",
    };
    return (
      <main className="min-h-[100dvh] flex flex-col items-center justify-center gap-4 p-6 relative">
        <Scenery time={timeOfDay} />
        <div className="panel-wood rounded-2xl px-6 py-6 flex flex-col items-center gap-4 w-72">
          <h2 className="wood-sign font-display text-2xl text-amber-200">Difficulty</h2>
          <div className="flex flex-col gap-3 w-full">
            {(["easy", "normal", "hard"] as Difficulty[]).map((d) => (
              <button
                key={d}
                onClick={() => {
                  setActiveNemeses(DEFAULT_NEMESES);
                  startGame(selectedCharacter, d, false);
                }}
                className="wood-btn px-4 py-3.5 capitalize text-lg font-bold flex items-center gap-3"
              >
                <span className={`w-3.5 h-3.5 rounded-full border-2 ${diffChip[d]}`} />
                {d}
              </button>
            ))}
            {unlocks.goonersUnlocked && (
              <button
                onClick={() => startGame(selectedCharacter, "nightmare", true)}
                className="wood-btn px-4 py-3.5 text-base font-bold flex items-center gap-3 text-red-300"
              >
                <span className={`w-3.5 h-3.5 rounded-full border-2 ${diffChip.nightmare}`} />
                Challenge the Gooners
              </button>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => setStage("select-character")} className="wood-btn px-6 py-2 text-sm">
            Back
          </button>
          <TimeControls value={timeOfDay} onChange={changeTime} />
        </div>
      </main>
    );
  }

  if (stage === "select-character") {
    // Ability colour survives as a thin frame tint on the photo.
    const abilityRing: Record<string, string> = {
      "time-stop": "ring-cyan-300",
      "extra-life": "ring-pink-300",
      "double-bullets": "ring-yellow-300",
      segregation: "ring-fuchsia-300",
    };
    return (
      <main className="min-h-[100dvh] flex flex-col items-center justify-center gap-4 p-6 relative">
        <Scenery time={timeOfDay} />
        <h1 className="wood-sign font-display text-2xl text-amber-200">Pick Your Hunter</h1>
        <div className="panel-wood rounded-2xl p-4 w-full max-w-md">
          <div className="grid grid-cols-2 gap-4">
            {allCharacters.map((c) => {
              const locked = c.secret && !unlocks.krishnaUnlocked;
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    if (locked) {
                      setLockedHint(UNLOCK_POEM);
                      return;
                    }
                    playSound(AUDIO.hitGeneric, 0.5); // stand-in "gunshot" cue on selection
                    setSelectedCharacter(c);
                    setActiveNemeses(DEFAULT_NEMESES);
                    setStage("select-difficulty");
                  }}
                  className="wood-btn relative overflow-hidden aspect-square p-1.5"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={c.sprite}
                    alt={c.name}
                    className={`w-full h-full object-cover rounded-md ring-2 ${
                      abilityRing[c.ability] ?? "ring-amber-200"
                    } ${locked ? "blur-sm brightness-50" : ""}`}
                  />
                  <span className="absolute bottom-1.5 left-1.5 right-1.5 bg-[#2a1a0b]/85 text-xs py-1 font-bold rounded-b-md text-amber-100">
                    {locked ? "LOCKED" : c.name}
                  </span>
                </button>
              );
            })}
            <button
              onClick={() => setShowCustomCreator(true)}
              className="wood-btn aspect-square flex flex-col items-center justify-center text-xs text-amber-200 gap-1"
            >
              Custom Character
            </button>
          </div>
        </div>

        <Link href="/sets" className="wood-btn w-full max-w-md text-center px-4 py-3 text-sm">
          Custom Mode — hunt your own uploaded nemeses
        </Link>

        {lockedHint && (
          <div
            className="fixed inset-0 bg-black/85 flex items-center justify-center p-6 z-50"
            onClick={() => setLockedHint(null)}
          >
            <div className="panel-wood rounded-2xl px-6 py-7 max-w-sm">
              <p className="font-hand whitespace-pre-line text-center text-amber-200 text-2xl leading-relaxed">
                {lockedHint}
              </p>
            </div>
          </div>
        )}

        {showCustomCreator && (
          <CustomCharacterCreator
            onCancel={() => setShowCustomCreator(false)}
            onComplete={(sprite, ability: AbilityType, name) => {
              setCustomCharacter({ id: "custom", name, sprite, ability, custom: true });
              setShowCustomCreator(false);
            }}
          />
        )}

        <button onClick={() => setStage("menu")} className="wood-btn px-6 py-2 text-sm">
          Back
        </button>
      </main>
    );
  }

  return (
    <main className="min-h-[100dvh] flex flex-col items-center justify-center gap-5 p-6 text-center relative">
      <Scenery time={timeOfDay} />

      {/* Title board, with a hat hung off the top corner on a nail */}
      <div className="panel-wood rounded-2xl px-8 py-6 max-w-sm relative mt-8">
        <HangingHat onClick={() => setJumpscare(true)} />
        <p className="font-type text-[12px] tracking-[0.35em] text-amber-200">WANTED — DEAD</p>
        <h1 className="logo-title text-5xl leading-tight mt-1">Nemesis Hunt</h1>
        <div className="h-[3px] my-3 bg-gradient-to-r from-transparent via-amber-500/70 to-transparent" />
        <p className="text-base leading-relaxed">
          Big sky. Tall grass. Familiar faces.
          <br />
          Load up and take aim, partner.
        </p>
      </div>

      <div className="panel-wood rounded-2xl p-4 flex flex-col gap-3 w-full max-w-xs">
        {/* The doorway IS the mode picker: OPEN swings the doors, and the two
            ways to play are what's behind them. */}
        {!doorsOpen ? (
          <button
            onClick={() => {
              setDoorsOpen(true);
              playSound(AUDIO.hitGeneric, 0.4);
            }}
            className="saloon font-display text-3xl"
          >
            <span className="saloon-label">OPEN</span>
            <span className="saloon-door left" aria-hidden />
            <span className="saloon-door right" aria-hidden />
          </button>
        ) : (
          <div className="saloon saloon-open pop-in">
            <span className="saloon-door left" aria-hidden />
            <span className="saloon-door right" aria-hidden />
            <div className="relative z-[1] flex flex-col gap-2 p-3">
              <button
                onClick={() => {
                  setActiveNemeses(DEFAULT_NEMESES);
                  setStage("select-character");
                }}
                className="wood-btn py-3 text-base"
              >
                Vanilla
              </button>
              <Link href="/sets" className="wood-btn py-3 text-base text-center">
                Custom Mode
              </Link>
            </div>
          </div>
        )}
        <Link href="/leaderboard" className="wood-btn py-3 text-base">
          Leaderboard
        </Link>
      </div>

      <TimeControls value={timeOfDay} onChange={changeTime} />

      {jumpscare && <Jumpscare onDone={() => setJumpscare(false)} />}
    </main>
  );
}
