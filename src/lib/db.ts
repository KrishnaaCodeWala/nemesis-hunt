import fs from "fs";
import path from "path";
import { ScoreEntry, Set, UnlockState } from "./types";
import { LEADERBOARD_LIMIT } from "./gameConfig";
import { getSupabase } from "./supabase";

/**
 * The data layer, and the only file that knows where anything is stored.
 *
 * Two backends:
 *  - Supabase, when NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set
 *  - a local JSON file otherwise
 *
 * The fallback isn't laziness: it keeps `npm run dev` working on a fresh clone
 * with no Supabase project, and losing the env vars degrades to "local data"
 * rather than a stack trace on every route. The JSON file is still unusable in
 * production — Vercel's filesystem is read-only and ephemeral — so the env vars
 * must be set there.
 *
 * Every function is async regardless of backend, so call sites don't change
 * when the backend does.
 */

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

interface DBShape {
  scores: ScoreEntry[];
  sets: Set[];
  unlocks: Record<string, UnlockState>;
}

function ensureDb(): DBShape {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const initial: DBShape = { scores: [], sets: [], unlocks: {} };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  const raw = fs.readFileSync(DB_FILE, "utf-8");
  try {
    return JSON.parse(raw) as DBShape;
  } catch {
    const initial: DBShape = { scores: [], sets: [], unlocks: {} };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
}

function saveDb(db: DBShape) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

/* ---------------------------------------------------------------- helpers */

/** Unambiguous alphabet: no O/0, I/1, S/5 — these get read aloud and retyped. */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRTUVWXYZ23456789";

export function makeShareCode(): string {
  let out = "";
  for (let i = 0; i < 4; i++) {
    out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return `HUNT-${out}`;
}

type ScoreRow = {
  id: string;
  player_name: string;
  score: number;
  streak: number;
  kills: number;
  difficulty: string;
  character_id: string;
  created_at: string;
};

function rowToScore(r: ScoreRow): ScoreEntry {
  return {
    id: r.id,
    playerName: r.player_name,
    score: r.score,
    streak: r.streak,
    kills: r.kills,
    difficulty: r.difficulty as ScoreEntry["difficulty"],
    characterId: r.character_id,
    createdAt: r.created_at,
  };
}

type SetRow = {
  id: string;
  owner_id: string;
  name: string;
  character_id: string;
  difficulty: string;
  nemeses: Set["customNemeses"];
  share_code: string | null;
  created_at: string;
};

function rowToSet(r: SetRow): Set & { shareCode?: string } {
  return {
    id: r.id,
    ownerId: r.owner_id,
    name: r.name,
    characterId: r.character_id,
    difficulty: r.difficulty as Set["difficulty"],
    customNemeses: r.nemeses ?? [],
    shareCode: r.share_code ?? undefined,
    createdAt: r.created_at,
  };
}

/* ----------------------------------------------------------------- scores */

export async function addScore(entry: ScoreEntry): Promise<ScoreEntry> {
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb.from("scores").insert({
      id: entry.id,
      player_name: entry.playerName,
      score: entry.score,
      streak: entry.streak,
      kills: entry.kills ?? 0,
      difficulty: entry.difficulty,
      character_id: entry.characterId,
    });
    if (error) throw error;
    return entry;
  }
  const db = ensureDb();
  db.scores.push(entry);
  saveDb(db);
  return entry;
}

/**
 * The leaderboard is global — every player sees the same board. Pass "all"
 * (the default view) for the combined board across difficulties, or a specific
 * difficulty to filter it.
 */
export async function getTopScores(
  difficulty: string,
  limit = LEADERBOARD_LIMIT
): Promise<ScoreEntry[]> {
  const capped = Math.min(limit, LEADERBOARD_LIMIT);
  const sb = getSupabase();
  if (sb) {
    let q = sb
      .from("scores")
      .select("*")
      .order("score", { ascending: false })
      .order("created_at", { ascending: true })
      .limit(capped);
    if (difficulty !== "all") q = q.eq("difficulty", difficulty);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map(rowToScore);
  }

  const db = ensureDb();
  const rows = difficulty === "all" ? db.scores : db.scores.filter((s) => s.difficulty === difficulty);
  return rows
    .slice()
    .sort((a, b) => b.score - a.score || a.createdAt.localeCompare(b.createdAt))
    .slice(0, capped);
}

const PHOTO_BUCKET = "nemesis-photos";

/**
 * Turns a public Storage URL back into its object path, or null if the URL
 * points somewhere else (a default asset in /public, or a data URL from the
 * offline fallback) — those must never be touched.
 */
function storagePathFromUrl(url: string): string | null {
  const marker = `/storage/v1/object/public/${PHOTO_BUCKET}/`;
  const i = url.indexOf(marker);
  return i === -1 ? null : url.slice(i + marker.length);
}

/**
 * Makes sure a players row exists before anything references it.
 *
 * `sets.owner_id` has a foreign key to `players`, and the player id is minted
 * client-side as a cookie — so a brand-new visitor who built a Set before ever
 * triggering an unlock write had no row, and saving failed with a foreign key
 * violation. Cheap enough to call on every write path.
 */
export async function ensurePlayer(playerId: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.from("players").upsert({ id: playerId }, { onConflict: "id", ignoreDuplicates: true });
  if (error) throw error;
}

/** Deletes uploaded photos that nothing references any more. */
async function removePhotos(sprites: string[]) {
  const sb = getSupabase();
  if (!sb) return;
  const paths = sprites.map(storagePathFromUrl).filter((p): p is string => Boolean(p));
  if (paths.length === 0) return;
  // Best-effort: a failed cleanup should never block the user's delete
  await sb.storage.from(PHOTO_BUCKET).remove(paths);
}

/* ------------------------------------------------------------------- sets */

export async function saveSet(set: Set): Promise<Set & { shareCode?: string }> {
  const sb = getSupabase();
  if (sb) {
    await ensurePlayer(set.ownerId);
    // Only mint a share code on first save, so a set's code never changes
    const { data: existing } = await sb
      .from("sets")
      .select("share_code, nemeses")
      .eq("id", set.id)
      .maybeSingle();
    const shareCode = existing?.share_code ?? makeShareCode();

    // Photos swapped out during an edit would otherwise sit in the bucket forever
    const kept = new globalThis.Set((set.customNemeses ?? []).map((n) => n.sprite));
    const dropped = (existing?.nemeses ?? [])
      .map((n: { sprite: string }) => n.sprite)
      .filter((sprite: string) => !kept.has(sprite));
    if (dropped.length) await removePhotos(dropped);
    const { data, error } = await sb
      .from("sets")
      .upsert({
        id: set.id,
        owner_id: set.ownerId,
        name: set.name,
        character_id: set.characterId,
        difficulty: set.difficulty,
        nemeses: set.customNemeses ?? [],
        share_code: shareCode,
      })
      .select()
      .single();
    if (error) throw error;
    return rowToSet(data as SetRow);
  }

  const db = ensureDb();
  const idx = db.sets.findIndex((s) => s.id === set.id);
  if (idx >= 0) db.sets[idx] = set;
  else db.sets.push(set);
  saveDb(db);
  return set;
}

export async function getSetsForPlayer(ownerId: string): Promise<Set[]> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from("sets")
      .select("*")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map(rowToSet);
  }
  const db = ensureDb();
  return db.sets.filter((s) => s.ownerId === ownerId);
}

/** Look up a shared set by its code — the read behind /s/<code>. */
export async function getSetByShareCode(code: string): Promise<Set | null> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb
      .from("sets")
      .select("*")
      .eq("share_code", code.toUpperCase())
      .eq("is_public", true)
      .maybeSingle();
    if (error) throw error;
    return data ? rowToSet(data as SetRow) : null;
  }
  return null; // share codes only exist with a real backend
}

export async function deleteSet(id: string, ownerId: string): Promise<void> {
  const sb = getSupabase();
  if (sb) {
    // Read the photos before the row goes, or their paths are lost with it
    const { data: existing } = await sb
      .from("sets")
      .select("nemeses")
      .eq("id", id)
      .eq("owner_id", ownerId)
      .maybeSingle();

    const { error } = await sb.from("sets").delete().eq("id", id).eq("owner_id", ownerId);
    if (error) throw error;

    if (existing?.nemeses?.length) {
      await removePhotos(existing.nemeses.map((n: { sprite: string }) => n.sprite));
    }
    return;
  }
  const db = ensureDb();
  db.sets = db.sets.filter((s) => !(s.id === id && s.ownerId === ownerId));
  saveDb(db);
}

/* ---------------------------------------------------------------- unlocks */

const DEFAULT_UNLOCKS = (playerId: string): UnlockState => ({
  playerId,
  krishnaUnlocked: false,
  goonersUnlocked: false,
  bestNormalStreak: 0,
  startEndStreak: 0,
});

export async function getUnlockState(playerId: string): Promise<UnlockState> {
  const sb = getSupabase();
  if (sb) {
    const { data, error } = await sb.from("players").select("*").eq("id", playerId).maybeSingle();
    if (error) throw error;
    if (!data) return DEFAULT_UNLOCKS(playerId);
    return {
      playerId,
      krishnaUnlocked: data.krishna_unlocked,
      goonersUnlocked: data.gooners_unlocked,
      bestNormalStreak: data.best_normal_streak,
      startEndStreak: data.start_end_streak,
    };
  }
  const db = ensureDb();
  return db.unlocks[playerId] ?? DEFAULT_UNLOCKS(playerId);
}

export async function setUnlockState(playerId: string, state: UnlockState): Promise<UnlockState> {
  const sb = getSupabase();
  if (sb) {
    const { error } = await sb.from("players").upsert({
      id: playerId,
      krishna_unlocked: state.krishnaUnlocked,
      gooners_unlocked: state.goonersUnlocked,
      best_normal_streak: state.bestNormalStreak,
      start_end_streak: state.startEndStreak,
    });
    if (error) throw error;
    return state;
  }
  const db = ensureDb();
  db.unlocks[playerId] = state;
  saveDb(db);
  return state;
}

/** Keeps the players row's name in step with the cookie, for score attribution. */
export async function upsertPlayerName(playerId: string, name: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) return;
  const { error } = await sb.from("players").upsert({ id: playerId, name });
  if (error) throw error;
}
