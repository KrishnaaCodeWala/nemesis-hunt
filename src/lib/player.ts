import { cookies } from "next/headers";
import { randomUUID } from "crypto";

const ID_COOKIE = "nh_player_id";
const NAME_COOKIE = "nh_player_name";

export async function getOrCreatePlayerId(): Promise<{ id: string; isNew: boolean }> {
  const store = await cookies();
  const existing = store.get(ID_COOKIE)?.value;
  if (existing) return { id: existing, isNew: false };
  const id = randomUUID();
  store.set(ID_COOKIE, id, { maxAge: 60 * 60 * 24 * 365, path: "/" });
  return { id, isNew: true };
}

export async function getPlayerName(): Promise<string | null> {
  const store = await cookies();
  return store.get(NAME_COOKIE)?.value ?? null;
}

export async function setPlayerName(name: string) {
  const store = await cookies();
  store.set(NAME_COOKIE, name, { maxAge: 60 * 60 * 24 * 365, path: "/" });
}
