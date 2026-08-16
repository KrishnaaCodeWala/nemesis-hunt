import fs from "fs";
import path from "path";
import { ScoreEntry, Set, UnlockState } from "./types";
import { LEADERBOARD_LIMIT } from "./gameConfig";

/**
 * NOTE FOR PRODUCTION ON VERCEL:
 * Vercel's serverless functions have a read-only filesystem (except /tmp,
 * which is wiped between invocations), so this JSON-file store only works
 * for local development. Before deploying, swap the functions below for
 * real queries against Vercel Postgres (https://vercel.com/docs/storage/vercel-postgres)
 * or Vercel KV. The function signatures are intentionally kept simple so
 * that swap is a drop-in replacement — nothing else in the app needs to change.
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

// ---------- Scores ----------
export function addScore(entry: ScoreEntry) {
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
export function getTopScores(difficulty: string, limit = LEADERBOARD_LIMIT) {
  const db = ensureDb();
  const rows = difficulty === "all" ? db.scores : db.scores.filter((s) => s.difficulty === difficulty);
  return rows
    .slice()
    .sort((a, b) => b.score - a.score || a.createdAt.localeCompare(b.createdAt))
    .slice(0, Math.min(limit, LEADERBOARD_LIMIT));
}

// ---------- Sets ----------
export function saveSet(set: Set) {
  const db = ensureDb();
  const idx = db.sets.findIndex((s) => s.id === set.id);
  if (idx >= 0) db.sets[idx] = set;
  else db.sets.push(set);
  saveDb(db);
  return set;
}

export function getSetsForPlayer(ownerId: string) {
  const db = ensureDb();
  return db.sets.filter((s) => s.ownerId === ownerId);
}

export function deleteSet(id: string, ownerId: string) {
  const db = ensureDb();
  db.sets = db.sets.filter((s) => !(s.id === id && s.ownerId === ownerId));
  saveDb(db);
}

// ---------- Unlocks ----------
export function getUnlockState(playerId: string): UnlockState {
  const db = ensureDb();
  return (
    db.unlocks[playerId] ?? {
      playerId,
      krishnaUnlocked: false,
      goonersUnlocked: false,
      bestNormalStreak: 0,
      startEndStreak: 0,
    }
  );
}

export function setUnlockState(playerId: string, state: UnlockState) {
  const db = ensureDb();
  db.unlocks[playerId] = state;
  saveDb(db);
  return state;
}
