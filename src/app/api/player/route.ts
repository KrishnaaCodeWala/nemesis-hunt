import { NextRequest, NextResponse } from "next/server";
import { getOrCreatePlayerId, getPlayerName, setPlayerName } from "@/lib/player";

export async function GET() {
  const { id } = await getOrCreatePlayerId();
  const name = await getPlayerName();
  return NextResponse.json({ id, name });
}

export async function POST(req: NextRequest) {
  const { id } = await getOrCreatePlayerId();
  const { name } = await req.json();
  if (typeof name === "string" && name.trim().length > 0) {
    await setPlayerName(name.trim().slice(0, 24));
  }
  const savedName = await getPlayerName();
  return NextResponse.json({ id, name: savedName });
}
