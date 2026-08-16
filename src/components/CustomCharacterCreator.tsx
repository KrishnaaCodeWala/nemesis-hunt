"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ABILITY_LABELS, CUSTOM_CHARACTER_ABILITIES } from "@/lib/gameConfig";
import { AbilityType } from "@/lib/types";

interface Props {
  onComplete: (sprite: string, ability: AbilityType, name: string) => void;
  onCancel: () => void;
}

export default function CustomCharacterCreator({ onComplete, onCancel }: Props) {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [crop, setCrop] = useState({ x: 0.5, y: 0.4, r: 0.28 }); // fractions of image size
  const [ability, setAbility] = useState<AbilityType>("time-stop");
  const [name, setName] = useState("My Nemesis");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);

  const handleFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = reader.result as string;
      setImgSrc(src);
      const img = new Image();
      img.onload = () => {
        setImgEl(img);
        // auto-suggest crop centered slightly above vertical middle (typical face position)
        setCrop({ x: 0.5, y: 0.38, r: 0.26 });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  }, []);

  const onPointerMove = useCallback((clientX: number, clientY: number) => {
    if (!dragging.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    setCrop((c) => ({ ...c, x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) }));
  }, []);

  useEffect(() => {
    function up() {
      dragging.current = false;
    }
    window.addEventListener("mouseup", up);
    window.addEventListener("touchend", up);
    return () => {
      window.removeEventListener("mouseup", up);
      window.removeEventListener("touchend", up);
    };
  }, []);

  const confirmCrop = useCallback(() => {
    if (!imgEl) return;
    const canvas = document.createElement("canvas");
    const size = 320;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const srcSize = Math.min(imgEl.naturalWidth, imgEl.naturalHeight) * (crop.r * 2);
    const srcX = crop.x * imgEl.naturalWidth - srcSize / 2;
    const srcY = crop.y * imgEl.naturalHeight - srcSize / 2;

    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(imgEl, srcX, srcY, srcSize, srcSize, 0, 0, size, size);
    ctx.restore();

    const dataUrl = canvas.toDataURL("image/png");
    onComplete(dataUrl, ability, name.trim() || "My Nemesis");
  }, [imgEl, crop, ability, name, onComplete]);

  return (
    <div className="fixed inset-0 bg-[#1b1006]/95 z-50 flex flex-col items-center justify-center p-4 gap-4 overflow-y-auto">
      <h2 className="wood-sign font-display text-2xl">Create Custom Character</h2>

      {!imgSrc && (
        <label className="wood-btn px-8 py-10 cursor-pointer text-center">
          <span className="text-lg">Tap to upload a photo</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
        </label>
      )}

      {imgSrc && (
        <>
          <p className="text-sm text-amber-50 max-w-xs text-center">
            We auto-placed the crop circle over your photo. Drag it to line up on the face, then confirm.
          </p>
          {/* The wood frame is a separate wrapper on purpose: the crop maths
              measures containerRef, so padding on that element would offset the
              circle from the photo it's supposed to line up with. */}
          <div className="panel-wood rounded-xl p-2">
          <div
            ref={containerRef}
            className="relative w-72 h-72 max-w-full touch-none"
            onMouseDown={() => (dragging.current = true)}
            onMouseMove={(e) => onPointerMove(e.clientX, e.clientY)}
            onTouchStart={() => (dragging.current = true)}
            onTouchMove={(e) => {
              const t = e.touches[0];
              if (t) onPointerMove(t.clientX, t.clientY);
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imgSrc} alt="uploaded" className="w-full h-full object-cover rounded" />
            <div
              className="absolute border-4 border-yellow-400 rounded-full cursor-move"
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.r * 2 * 100}%`,
                height: `${crop.r * 2 * 100}%`,
                transform: "translate(-50%, -50%)",
              }}
            />
          </div>
          </div>
          <input
            type="range"
            min={0.12}
            max={0.45}
            step={0.01}
            value={crop.r}
            onChange={(e) => setCrop((c) => ({ ...c, r: Number(e.target.value) }))}
            className="w-72 max-w-full"
          />
          <span className="text-sm text-amber-50/90">Adjust circle size</span>

          <input
            className="wood-input w-72 max-w-full px-3 py-2 text-sm"
            placeholder="Name this nemesis"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <div className="panel-wood rounded-xl p-3 w-72 max-w-full space-y-2">
            <p className="text-base font-bold text-amber-200">Choose an ability</p>
            {CUSTOM_CHARACTER_ABILITIES.map((a) => (
              <button
                key={a}
                onClick={() => setAbility(a)}
                className={`wood-row w-full text-left text-sm px-3 py-2.5 ${
                  ability === a ? "ring-2 ring-amber-400" : "text-amber-50/85"
                }`}
              >
                {ABILITY_LABELS[a]}
              </button>
            ))}
          </div>

          <div className="flex gap-3">
            <button onClick={confirmCrop} className="wood-btn wood-btn-hot px-6 py-2.5 text-lg font-bold">
              Confirm
            </button>
            <button onClick={() => setImgSrc(null)} className="wood-btn px-6 py-2.5">
              Retake
            </button>
          </div>
        </>
      )}

      <button onClick={onCancel} className="wood-btn px-5 py-1.5 text-xs mt-2">
        Cancel
      </button>
    </div>
  );
}
