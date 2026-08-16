import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { deleteSet, getSetsForPlayer, saveSet } from "@/lib/db";
import { getOrCreatePlayerId } from "@/lib/player";

export async function GET() {
  const { id } = await getOrCreatePlayerId();
  const sets = await getSetsForPlayer(id);
  return NextResponse.json({ sets });
}

export async function POST(req: NextRequest) {
  const { id } = await getOrCreatePlayerId();
  const body = await req.json();
  const set = {
    id: body.id ?? randomUUID(),
    ownerId: id,
    name: (body.name ?? "Untitled Set").slice(0, 40),
    characterId: body.characterId,
    difficulty: body.difficulty,
    customNemeses: body.customNemeses ?? [],
    createdAt: new Date().toISOString(),
  };
  const saved = await saveSet(set);
  return NextResponse.json({ set: saved });
}

export async function DELETE(req: NextRequest) {
  const { id } = await getOrCreatePlayerId();
  const setId = req.nextUrl.searchParams.get("id");
  if (!setId) return NextResponse.json({ error: "missing id" }, { status: 400 });
  await deleteSet(setId, id);
  return NextResponse.json({ ok: true });
}
