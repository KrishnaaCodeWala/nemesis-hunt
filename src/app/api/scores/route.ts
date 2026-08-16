import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { addScore, getTopScores, upsertPlayerName } from "@/lib/db";
import { getOrCreatePlayerId, getPlayerName } from "@/lib/player";
import { LEADERBOARD_LIMIT, WIN_CONDITIONS } from "@/lib/gameConfig";
import { Difficulty } from "@/lib/types";

export async function GET(req: NextRequest) {
  // Global board by default; a difficulty is just a filter on the same data.
  const difficulty = req.nextUrl.searchParams.get("difficulty") ?? "all";
  const limit = Number(req.nextUrl.searchParams.get("limit")) || LEADERBOARD_LIMIT;
  const scores = await getTopScores(difficulty, Math.min(Math.max(limit, 1), LEADERBOARD_LIMIT));
  return NextResponse.json({ scores });
}

/**
 * Sanity checks, not anti-cheat. These reject numbers the game cannot produce;
 * anyone willing to open devtools and craft a request can still get past them,
 * and pretending otherwise would be worse than saying so.
 *
 * The ceiling comes from the game's own fire rate: shots are throttled to one
 * per 90ms, and the highest-value nemesis is worth 40.
 */
const MAX_SHOTS_PER_SECOND = 1000 / 90;
const MAX_POINTS_PER_KILL = 40;

function implausible(score: number, kills: number, difficulty: Difficulty, seconds: number) {
  if (score > kills * MAX_POINTS_PER_KILL) return "score exceeds what those kills can be worth";
  if (seconds > 0 && kills > seconds * MAX_SHOTS_PER_SECOND) return "more kills than shots were possible";
  if (score > 0 && kills === 0) return "score without kills";
  const win = WIN_CONDITIONS[difficulty];
  if (win && kills > win.kills * 20) return "kill count far beyond the round length";
  return null;
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { id: playerId } = await getOrCreatePlayerId();
  const storedName = await getPlayerName();

  const score = Math.max(0, Math.floor(Number(body.score) || 0));
  const kills = Math.max(0, Math.floor(Number(body.kills) || 0));
  const difficulty: Difficulty = ["easy", "normal", "hard", "nightmare"].includes(body.difficulty)
    ? body.difficulty
    : "normal";
  const seconds = Math.max(0, Number(body.seconds) || 0);

  const reason = implausible(score, kills, difficulty, seconds);
  if (reason) {
    return NextResponse.json({ error: "score rejected", reason }, { status: 422 });
  }

  const playerName = storedName ?? body.playerName ?? "Anonymous";
  const entry = {
    id: randomUUID(),
    playerName,
    score,
    streak: Math.max(0, Math.floor(Number(body.streak) || 0)),
    kills,
    difficulty,
    characterId: body.characterId ?? "funny",
    createdAt: new Date().toISOString(),
  };

  await upsertPlayerName(playerId, playerName);
  await addScore(entry);
  return NextResponse.json({ entry, playerId });
}
