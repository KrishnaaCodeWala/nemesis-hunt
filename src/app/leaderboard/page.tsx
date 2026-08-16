"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Scenery from "@/components/Scenery";
import { LEADERBOARD_LIMIT } from "@/lib/gameConfig";
import { ScoreEntry } from "@/lib/types";

/** "all" is the global board; the rest are filters on the same data. */
const TABS = ["all", "easy", "normal", "hard", "nightmare"] as const;
type Tab = (typeof TABS)[number];

const TAB_COLORS: Record<Tab, string> = {
  all: "bg-amber-300",
  easy: "bg-green-500",
  normal: "bg-blue-500",
  hard: "bg-orange-500",
  nightmare: "bg-red-700",
};

export default function Leaderboard() {
  const [tab, setTab] = useState<Tab>("all");
  const [scores, setScores] = useState<ScoreEntry[]>([]);
  const [me, setMe] = useState<string | null>(null);
  // Derived rather than a setState in the effect body: "loading" is just
  // "what's on screen isn't the tab you asked for yet".
  const [loadedTab, setLoadedTab] = useState<Tab | null>(null);
  const loading = loadedTab !== tab;

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/scores?difficulty=${tab}&limit=${LEADERBOARD_LIMIT}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return; // a later tab click already won
        setScores(d.scores);
        setLoadedTab(tab);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tab]);

  // Used only to highlight your own rows in the global board
  useEffect(() => {
    fetch("/api/player")
      .then((r) => r.json())
      .then((d) => setMe(d.name ?? null))
      .catch(() => {});
  }, []);

  const medals = ["1st", "2nd", "3rd"];

  return (
    <main className="min-h-[100dvh] p-6 flex flex-col items-center gap-4 relative">
      <Scenery />
      <h1 className="wood-sign font-display text-2xl">Leaderboard</h1>
      <p className="text-sm text-amber-50/90 -mt-1">
        Top {LEADERBOARD_LIMIT} runs, everyone, every difficulty.
      </p>

      <div className="flex gap-2 flex-wrap justify-center">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`wood-btn px-4 py-1.5 text-sm capitalize flex items-center gap-2 ${
              tab === t ? "brightness-125" : "brightness-90"
            }`}
          >
            <span className={`w-2.5 h-2.5 rounded-full ${TAB_COLORS[t]}`} />
            {t}
          </button>
        ))}
      </div>

      <div className="w-full max-w-md panel-wood rounded-2xl p-4">
        {loading && <p className="text-center my-6">Loading…</p>}
        {!loading && scores.length === 0 && (
          <p className="text-center my-6">No scores yet. Be the first!</p>
        )}
        <ol className="space-y-2">
          {scores.map((s, i) => {
            const mine = me && s.playerName === me;
            return (
              <li
                key={s.id}
                className={`wood-row flex justify-between items-center px-3 py-2.5 text-sm gap-2 ${
                  mine ? "ring-2 ring-amber-300" : ""
                }`}
              >
                <span className="w-9 shrink-0 text-amber-200 font-bold text-xs">
                  {medals[i] ?? `${i + 1}.`}
                </span>
                <span className="flex-1 min-w-0 truncate font-semibold">
                  {s.playerName}
                  {mine && <span className="text-amber-300 text-xs"> (you)</span>}
                </span>
                {/* On the global board the difficulty is what gives a score meaning */}
                <span
                  className={`shrink-0 w-2.5 h-2.5 rounded-full ${
                    TAB_COLORS[(s.difficulty as Tab) ?? "normal"]
                  }`}
                  title={s.difficulty}
                />
                <span className="shrink-0 text-amber-300 font-bold tabular-nums">
                  {s.score}
                  <span className="text-amber-50/70 font-normal"> · {s.streak}x</span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <Link href="/" className="wood-btn px-6 py-2 text-sm mt-2">
        Back to menu
      </Link>
    </main>
  );
}
