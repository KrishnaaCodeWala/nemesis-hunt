"use client";

/**
 * The browser's side of the API — the only file that knows a route's URL, its
 * method, or the shape of the envelope it answers with.
 *
 * `src/lib/db.ts` is the same idea on the server: one file owning where data
 * lives. This is its counterpart, and the two meet at `src/app/api/*`. Before
 * it, sixteen hand-written `fetch` calls were spread across three pages, each
 * repeating the URL, the JSON headers and the `d.state` / `d.sets` unwrapping,
 * with the response typed as `any` all the way to the call site.
 *
 * Two rules the callers depend on:
 *
 *  - **Envelopes are unwrapped here.** Routes answer `{ scores }`, `{ sets },`
 *    `{ state }`; callers get the value, not the wrapper.
 *  - **A non-2xx throws `ApiError`,** carrying the status and the response body
 *    so a caller can tell "the server said no" (and why) from "the request
 *    never arrived". Everything else throws whatever fetch threw.
 *
 * Most callers here are fire-and-forget — a failed unlock sync or score
 * submission must never break the game — so they catch and ignore. That's the
 * call site's decision to make, not this file's: nothing is swallowed here.
 */

import type { ScoreEntry, Set as GameSet, UnlockState } from "./types";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
    url: string
  ) {
    super(`${url} responded ${status}`);
    this.name = "ApiError";
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) throw new ApiError(res.status, await res.text().catch(() => ""), url);
  return (await res.json()) as T;
}

function postJson<T>(url: string, body: unknown): Promise<T> {
  return request<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export interface ScoreSubmission {
  score: number;
  streak: number;
  kills: number;
  seconds: number;
  difficulty: string;
  characterId: string;
  playerName: string;
}

export interface SetDraft {
  id?: string;
  name: string;
  characterId: string;
  difficulty: string;
  customNemeses: GameSet["customNemeses"];
}

/** One unlock-progress event. The server owns the thresholds. */
export type UnlockEvent =
  | { type: "streak"; value: number; difficulty: string }
  | { type: "gesture" }
  | { type: "reset-gesture" };

export const api = {
  player: {
    async get() {
      return request<{ id: string; name: string | null }>("/api/player");
    },
    /** Trimmed and capped server-side; the saved name comes back. */
    async setName(name: string) {
      return postJson<{ id: string; name: string | null }>("/api/player", { name });
    },
  },

  scores: {
    async list(difficulty: string, limit: number) {
      const params = new URLSearchParams({ difficulty, limit: String(limit) });
      const { scores } = await request<{ scores: ScoreEntry[] }>(`/api/scores?${params}`);
      return scores;
    },
    /** Throws ApiError(422) when the server's plausibility checks reject it. */
    async submit(entry: ScoreSubmission) {
      return postJson<{ entry: ScoreEntry; playerId: string }>("/api/scores", entry);
    },
  },

  sets: {
    async list() {
      const { sets } = await request<{ sets: GameSet[] }>("/api/sets");
      return sets;
    },
    async save(draft: SetDraft) {
      const { set } = await postJson<{ set: GameSet }>("/api/sets", draft);
      return set;
    },
    async remove(id: string) {
      await request<{ ok: true }>(`/api/sets?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    },
  },

  unlocks: {
    async get() {
      const { state } = await request<{ state: UnlockState }>("/api/unlocks");
      return state;
    },
    /** Returns the recomputed state, so a caller can react to a fresh unlock. */
    async record(event: UnlockEvent) {
      const { state } = await postJson<{ state: UnlockState }>("/api/unlocks", event);
      return state;
    },
  },

  uploads: {
    /**
     * Multipart, so it skips postJson. The timeout matters: without it a
     * stalled upload on a bad mobile connection leaves the Set builder's Save
     * button disabled forever rather than falling back to a local copy.
     */
    async photo(file: File, timeoutMs = 30000) {
      const form = new FormData();
      form.append("file", file);
      const { url } = await request<{ url: string }>("/api/upload", {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(timeoutMs),
      });
      return url;
    },
  },
};
