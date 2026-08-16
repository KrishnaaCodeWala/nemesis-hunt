import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { addScore, getTopScores } from "@/lib/db";
import { getOrCreatePlayerId, getPlayerName } from "@/lib/player";
import { LEADERBOARD_LIMIT } from "@/lib/gameConfig";

export async function GET(req: NextRequest) {
  // Global board by default; a difficulty is just a filter on the same data.
  const difficulty = req.nextUrl.searchParams.get("difficulty") ?? "all";
  const limit = Number(req.nextUrl.searchParams.get("limit")) || LEADERBOARD_LIMIT;
  const scores = getTopScores(difficulty, Math.min(Math.max(limit, 1), LEADERBOARD_LIMIT));
  return NextResponse.json({ scores });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { id: playerId } = await getOrCreatePlayerId();
  const storedName = await getPlayerName();
  const entry = {
    id: randomUUID(),
    playerName: storedName ?? body.playerName ?? "Anonymous",
    score: Number(body.score) || 0,
    streak: Number(body.streak) || 0,
    difficulty: body.difficulty ?? "normal",
    characterId: body.characterId ?? "funny",
    kills: Number(body.kills) || 0,
    createdAt: new Date().toISOString(),
  };
  addScore(entry);
  return NextResponse.json({ entry, playerId });
}
