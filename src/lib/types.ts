export type Difficulty = "easy" | "normal" | "hard" | "nightmare";

export type NemesisType =
  | "cardboard-cutout" // passive
  | "zoomer" // fast
  | "boomer" // slow
  | "beef-enjoyer" // aggressive
  | "big-mood" // giant
  | "buzzkill"; // saboteur

export type AbilityType =
  | "time-stop"
  | "extra-life"
  | "double-bullets"
  | "segregation";

export interface CharacterDef {
  id: string;
  name: string;
  sprite: string; // path under /public
  ability: AbilityType;
  secret?: boolean;
  custom?: boolean;
}

export interface NemesisDef {
  type: NemesisType;
  label: string;
  sprite: string; // face image
  speechBubble?: string; // used in gooners mode
  description: string;
}

export interface Set {
  id: string;
  ownerId: string;
  name: string;
  characterId: string;
  difficulty: Difficulty;
  customNemeses?: CustomNemesis[];
  createdAt: string;
  special?: "gooners";
  /** Minted on first save and never changed after. */
  shareCode?: string;
}

export interface CustomNemesis {
  behaviorType: NemesisType; // which of the 6 fixed slots this fills
  label: string; // player-given name, generic type name shown alongside it in UI
  sprite: string; // data URL or hosted URL of uploaded photo
}

export interface ScoreEntry {
  id: string;
  playerName: string;
  score: number;
  streak: number;
  /** Kills in the round. Recorded now so the server-side sanity checks
   *  planned for the Supabase move have something to check against. */
  kills?: number;
  difficulty: Difficulty;
  characterId: string;
  createdAt: string;
}

export interface UnlockState {
  playerId: string;
  krishnaUnlocked: boolean;
  goonersUnlocked: boolean;
  bestNormalStreak: number;
  startEndStreak: number; // consecutive start+immediate-end count
}
