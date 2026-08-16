import { NextRequest, NextResponse } from "next/server";
import { getUnlockState, setUnlockState } from "@/lib/db";
import { getOrCreatePlayerId } from "@/lib/player";
import { UNLOCK_STREAK_TARGET, START_END_GESTURE_TARGET } from "@/lib/gameConfig";

export async function GET() {
  const { id } = await getOrCreatePlayerId();
  const state = await getUnlockState(id);
  return NextResponse.json({ state });
}

// body: { type: "streak", value: number, difficulty: string } | { type: "gesture" } | { type: "reset-gesture" }
export async function POST(req: NextRequest) {
  const { id } = await getOrCreatePlayerId();
  const body = await req.json();
  const state = await getUnlockState(id);

  if (body.type === "streak" && body.difficulty === "normal") {
    state.bestNormalStreak = Math.max(state.bestNormalStreak, Number(body.value) || 0);
    if (state.bestNormalStreak >= UNLOCK_STREAK_TARGET) {
      state.krishnaUnlocked = true;
      state.goonersUnlocked = true;
    }
  }

  if (body.type === "gesture") {
    state.startEndStreak = (state.startEndStreak || 0) + 1;
    if (state.startEndStreak >= START_END_GESTURE_TARGET) {
      state.krishnaUnlocked = true;
      state.goonersUnlocked = true;
    }
  }

  if (body.type === "reset-gesture") {
    state.startEndStreak = 0;
  }

  await setUnlockState(id, state);
  return NextResponse.json({ state });
}
