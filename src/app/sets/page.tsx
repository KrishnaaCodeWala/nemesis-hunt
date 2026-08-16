"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Scenery from "@/components/Scenery";
import { CustomNemesis, Set } from "@/lib/types";
import { CHARACTERS, NEMESIS_SLOT_ORDER, NEMESIS_GENERIC_INFO } from "@/lib/gameConfig";
import { uploadPhoto } from "@/lib/uploadPhoto";

export default function SetsPage() {
  const [sets, setSets] = useState<Set[]>([]);
  const [name, setName] = useState("");
  const [characterId, setCharacterId] = useState(CHARACTERS[0].id);
  const [difficulty, setDifficulty] = useState("normal");
  const [slots, setSlots] = useState<Record<string, CustomNemesis | undefined>>({});
  const [uploading, setUploading] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const uploadingNow = Object.values(uploading).some(Boolean);
  const busy = uploadingNow || saving;

  const load = () => {
    fetch("/api/sets")
      .then((r) => r.json())
      .then((d) => setSets(d.sets))
      .catch(() => {});
  };

  useEffect(load, []);

  /**
   * Photos are squared, downscaled and uploaded to storage; the Set row keeps
   * only the URL. If storage is unavailable the helper hands back a data URL so
   * the builder still works — the Set just isn't shareable until re-saved.
   */
  const handleSlotUpload = async (type: string, file: File) => {
    setUploading((u) => ({ ...u, [type]: true }));
    try {
      const { sprite, stored } = await uploadPhoto(file);
      setSlots((s) => ({
        ...s,
        [type]: {
          behaviorType: type as CustomNemesis["behaviorType"],
          label: NEMESIS_GENERIC_INFO[type as keyof typeof NEMESIS_GENERIC_INFO].label,
          sprite,
        },
      }));
      if (!stored) setNotice("Photo kept on this device — uploads are unavailable right now.");
    } catch {
      setNotice("That image could not be read. Try another photo.");
    } finally {
      setUploading((u) => ({ ...u, [type]: false }));
    }
  };

  /**
   * Saving used to `return` silently when the name was empty and ignored the
   * response entirely — so a player who hadn't typed a name (or who hit a
   * server error) saw the button do absolutely nothing. Every outcome now says
   * something.
   */
  const createSet = async () => {
    if (!name.trim()) {
      setNotice("Give your Set a name first.");
      return;
    }
    const customNemeses = Object.values(slots).filter(Boolean) as CustomNemesis[];
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/sets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, characterId, difficulty, customNemeses }),
      });
      if (!res.ok) {
        const body = await res.text();
        setNotice(`Could not save: ${res.status}. ${body.slice(0, 120)}`);
        return;
      }
      const { set } = await res.json();
      setNotice(set?.shareCode ? `Saved. Share code: ${set.shareCode}` : "Saved.");
      setName("");
      setSlots({});
      load();
    } catch {
      setNotice("Could not reach the server. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const removeSet = async (id: string) => {
    const res = await fetch(`/api/sets?id=${id}`, { method: "DELETE" });
    if (!res.ok) setNotice("Could not delete that Set.");
    load();
  };

  return (
    <main className="min-h-[100dvh] p-6 flex flex-col items-center gap-4 relative">
      <Scenery />
      <h1 className="wood-sign font-display text-2xl text-amber-200">Custom Mode</h1>
      <p className="panel-wood rounded-xl px-4 py-3 text-base text-center max-w-sm leading-relaxed">
        Build a Set: pick a character, a difficulty, and optionally upload your own faces for each of the 6
        nemesis types. Then hit Play to hunt them down.
      </p>

      <div className="w-full max-w-sm panel-wood rounded-2xl p-4 space-y-3">
        <input
          className="wood-input w-full px-4 py-2 text-sm"
          placeholder="Set name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <select
          className="wood-input w-full px-4 py-2 text-sm"
          value={characterId}
          onChange={(e) => setCharacterId(e.target.value)}
        >
          {CHARACTERS.map((c) => (
            <option key={c.id} value={c.id} className="text-black">
              {c.name}
            </option>
          ))}
        </select>
        <select
          className="wood-input w-full px-4 py-2 text-sm"
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
        >
          <option value="easy" className="text-black">Easy</option>
          <option value="normal" className="text-black">Normal</option>
          <option value="hard" className="text-black">Hard</option>
        </select>

        <div className="space-y-2">
          <p className="text-base font-bold text-amber-200">Upload your own nemeses</p>
          <p className="text-sm text-amber-50/90 leading-relaxed">
            Each slot below is one of the 6 fixed nemesis behaviors — the generic name tells you how that
            slot will act in-game. Leave any slot empty to use the default pigeon for that type.
          </p>
          {NEMESIS_SLOT_ORDER.map((type) => {
            const info = NEMESIS_GENERIC_INFO[type];
            const filled = slots[type];
            return (
              <label
                key={type}
                className="wood-row flex items-center gap-3 px-3 py-2 cursor-pointer transition-colors"
              >
                <div className="w-11 h-11 rounded-full overflow-hidden bg-black/30 flex-shrink-0 border-2 border-amber-300/60">
                  {filled && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={filled.sprite} alt={info.label} className="w-full h-full object-cover" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate">{info.label}</p>
                  <p className="text-xs text-amber-50/80 truncate">{info.hint}</p>
                </div>
                <span className="text-xs text-amber-200 font-bold">
                  {uploading[type] ? "Uploading…" : filled ? "Change" : "Upload"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleSlotUpload(type, f);
                  }}
                />
              </label>
            );
          })}
        </div>

        {notice && (
          <p className="wood-row px-3 py-2 text-sm text-amber-100">{notice}</p>
        )}
        <button
          onClick={createSet}
          disabled={busy}
          className="wood-btn wood-btn-hot w-full py-3 text-lg font-bold"
        >
          {uploadingNow ? "Uploading photos…" : saving ? "Saving…" : "Save Set"}
        </button>
      </div>

      <div className="w-full max-w-sm panel-wood rounded-2xl p-3 space-y-2">
        {sets.length === 0 && <p className="text-center py-2">No sets saved yet.</p>}
        {sets.map((s) => (
          <div key={s.id} className="wood-row flex justify-between items-center px-4 py-2.5 text-sm">
            <span>
              <span className="font-bold text-amber-50">{s.name}</span>{" "}
              <span className="text-amber-50/80 text-xs">
                — {s.characterId} / {s.difficulty}
                {s.customNemeses && s.customNemeses.length > 0 ? ` · ${s.customNemeses.length} custom` : ""}
              </span>
            </span>
            <div className="flex gap-3">
              <Link href={`/?setId=${s.id}`} className="text-amber-300 text-xs font-bold">
                Play
              </Link>
              <button onClick={() => removeSet(s.id)} className="text-red-400 text-xs font-bold">
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      <Link href="/" className="wood-btn px-6 py-2 text-sm mt-2">
        Back to menu
      </Link>
    </main>
  );
}
