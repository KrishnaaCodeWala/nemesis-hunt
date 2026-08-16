/**
 * One-off asset downscaler.
 *
 * Every photo in the game is centre-cropped to a square and drawn into a small
 * circle (~60px for nemeses, a bit more for the hunter's head). The source
 * files were phone-camera sized — one was 1.7MB at 1340x1080 for a 60px circle
 * — so first load carried about 8MB of detail that never reaches the screen.
 *
 * Characters keep more resolution than the rest: the same image is used as a
 * full-screen flashbang by the Extra Life ability.
 *
 * Originals are copied to .asset-originals/ before anything is touched.
 * Run: node scripts/resize-assets.mjs
 */

import sharp from "sharp";
import fs from "fs";
import path from "path";

const RULES = [
  { dir: "public/assets/faces", size: 512 },
  { dir: "public/assets/gooners", size: 512 },
  { dir: "public/assets/dog", size: 512 },
  { dir: "public/assets/characters", size: 1024 },
  { dir: "public/assets", size: 1280, filesOnly: true }, // jumpscares
];

const IMAGE = /\.(jpe?g|png|webp)$/i;

let before = 0;
let after = 0;

for (const { dir, size, filesOnly } of RULES) {
  for (const file of fs.readdirSync(dir)) {
    const full = path.join(dir, file);
    if (!fs.statSync(full).isFile()) continue;
    if (filesOnly && path.dirname(full) !== dir) continue;
    if (!IMAGE.test(file)) continue;

    const meta = await sharp(full).metadata();
    const start = fs.statSync(full).size;
    const isPng = /\.png$/i.test(file);
    const tmp = `${full}.tmp`;

    // Upscaling a small source would only add weight, never detail
    const pipeline = sharp(full).resize(size, size, {
      fit: "cover",
      position: "centre",
      withoutEnlargement: true,
    });

    // PNG only earns its size when there's transparency to preserve
    await (meta.hasAlpha && isPng
      ? pipeline.png({ compressionLevel: 9, palette: true })
      : pipeline.jpeg({ quality: 86, mozjpeg: true })
    ).toFile(tmp);

    const end = fs.statSync(tmp).size;
    before += start;

    if (end < start) {
      fs.rmSync(full);
      fs.renameSync(tmp, full);
      after += end;
      console.log(
        `${file.padEnd(26)} ${meta.width}x${meta.height} -> ${size}px   ` +
          `${(start / 1024).toFixed(0)}KB -> ${(end / 1024).toFixed(0)}KB`
      );
    } else {
      fs.rmSync(tmp);
      after += start;
      console.log(`${file.padEnd(26)} left alone (already efficient)`);
    }
  }
}

console.log(
  `\ntotal: ${(before / 1024 / 1024).toFixed(2)}MB -> ${(after / 1024 / 1024).toFixed(2)}MB`
);
