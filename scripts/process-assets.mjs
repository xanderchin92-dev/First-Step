import fs from 'node:fs';
import path from 'node:path';
import { Jimp } from 'jimp';

/**
 * Post-processes Nano Banana generated 16-bit pixel art:
 * - Flood-fill removes pure magenta (#FF00FF) chroma-key background from edges
 * - Cleans residual magenta fringe pixels while preserving #1a120d dark outlines
 * - Trims transparent padding and resamples cleanly with nearest-neighbor scaling
 *   to crisp 16-bit target widths for Phaser 3.
 */

const ARTIFACT_DIR = 'C:/Users/User/.gemini/antigravity/brain/18c5a0b8-a9a8-48ac-83f7-8428f70710ce';
const OUT_DIR = path.resolve(process.cwd(), 'public/assets');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function isMagenta(r, g, b, strict = false) {
  if (strict) {
    return r > 175 && b > 175 && g < 115 && (r - g) > 70 && (b - g) > 70;
  }
  // Wider tolerance for JPEG compression halo around #FF00FF
  return r > 135 && b > 135 && g < 125 && (r + b) - 2 * g > 110;
}

function removeMagentaFloodFill(image) {
  const w = image.bitmap.width;
  const h = image.bitmap.height;
  const data = image.bitmap.data;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const enqueueIfMagenta = (x, y) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const p = idx * 4;
    if (isMagenta(data[p], data[p + 1], data[p + 2], false)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  // Seed all 4 borders
  for (let x = 0; x < w; x++) {
    enqueueIfMagenta(x, 0);
    enqueueIfMagenta(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    enqueueIfMagenta(0, y);
    enqueueIfMagenta(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const p = idx * 4;
    data[p + 3] = 0; // transparent
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) enqueueIfMagenta(x - 1, y);
    if (x < w - 1) enqueueIfMagenta(x + 1, y);
    if (y > 0) enqueueIfMagenta(x, y - 1);
    if (y < h - 1) enqueueIfMagenta(x, y + 1);
  }

  // Also clear interior enclosed magenta pockets (strict threshold so pink/purple art stays safe)
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    if (data[p + 3] > 0 && isMagenta(data[p], data[p + 1], data[p + 2], true)) {
      data[p + 3] = 0;
    }
  }

  // 2-pass edge de-fringe: pixels adjacent to transparent with magenta tint
  for (let pass = 0; pass < 2; pass++) {
    const toClear = [];
    const toDarken = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const p = idx * 4;
        if (data[p + 3] === 0) continue;
        const hasTransNeighbor =
          data[(idx - 1) * 4 + 3] === 0 ||
          data[(idx + 1) * 4 + 3] === 0 ||
          data[(idx - w) * 4 + 3] === 0 ||
          data[(idx + w) * 4 + 3] === 0;
        if (!hasTransNeighbor) continue;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const magScore = (r + b) / 2 - g;
        if (magScore > 48 && r > 105 && b > 105) {
          toClear.push(p);
        } else if (magScore > 22 && r > 60 && b > 60) {
          toDarken.push(p);
        }
      }
    }
    for (const p of toClear) data[p + 3] = 0;
    for (const p of toDarken) {
      // Snap edge halo cleanly toward warm outline #1a120d
      data[p] = Math.min(data[p], 32);
      data[p + 1] = Math.min(data[p + 1], 22);
      data[p + 2] = Math.min(data[p + 2], 18);
    }
  }
}

function trimTransparent(image, pad = 2) {
  const w = image.bitmap.width;
  const h = image.bitmap.height;
  const data = image.bitmap.data;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return image;
  const cx = Math.max(0, minX - pad);
  const cy = Math.max(0, minY - pad);
  const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
  const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);
  return image.crop({ x: cx, y: cy, w: cw, h: ch });
}

function findLatestArtifact(prefix) {
  if (!fs.existsSync(ARTIFACT_DIR)) return null;
  const files = fs
    .readdirSync(ARTIFACT_DIR)
    .filter((f) => f.startsWith(prefix) && /\.(png|jpe?g|webp)$/i.test(f))
    .map((f) => ({
      full: path.join(ARTIFACT_DIR, f),
      mtime: fs.statSync(path.join(ARTIFACT_DIR, f)).mtimeMs,
    }))
    .sort((a, b) => b.mtime - a.mtime);
  return files[0]?.full ?? null;
}

const ASSET_SPECS = [
  // Village buildings (chroma-key transparent, crisp 16-bit target width)
  { prefix: 'building_dojo', out: 'buildings/dojo.png', chroma: true, targetWidth: 168 },
  { prefix: 'building_tent', out: 'buildings/tent.png', chroma: true, targetWidth: 168 },
  { prefix: 'building_blacksmith', out: 'buildings/blacksmith.png', chroma: true, targetWidth: 152 },
  { prefix: 'building_potion', out: 'buildings/potion_shop.png', chroma: true, targetWidth: 148 },
  { prefix: 'building_townhall', out: 'buildings/town_hall.png', chroma: true, targetWidth: 172 },
  // Illustrations (no chroma-key, crisp widescreen pixel art)
  { prefix: 'intro_1', out: 'illustrations/intro_1.png', chroma: false, targetWidth: 640 },
  { prefix: 'intro_2', out: 'illustrations/intro_2.png', chroma: false, targetWidth: 640 },
  { prefix: 'card_ruins', out: 'illustrations/card_ruins.png', chroma: false, targetWidth: 480 },
  { prefix: 'card_deepwood', out: 'illustrations/card_deepwood.png', chroma: false, targetWidth: 480 },
];

async function run() {
  let processed = 0;
  for (const spec of ASSET_SPECS) {
    const src = findLatestArtifact(spec.prefix);
    if (!src) {
      console.log(`[skip] No artifact found for ${spec.prefix}`);
      continue;
    }
    const img = await Jimp.read(src);
    if (spec.chroma) {
      removeMagentaFloodFill(img);
      trimTransparent(img, 4);
    }
    if (spec.targetWidth && img.bitmap.width > spec.targetWidth) {
      const ratio = spec.targetWidth / img.bitmap.width;
      const targetHeight = Math.max(1, Math.round(img.bitmap.height * ratio));
      img.resize({ w: spec.targetWidth, h: targetHeight });
      if (spec.chroma) {
        // Re-binarize alpha after downscale so pixel edges stay razor-sharp
        const d = img.bitmap.data;
        for (let i = 0; i < d.length; i += 4) {
          d[i + 3] = d[i + 3] >= 140 ? 255 : 0;
        }
      }
    }
    const dest = path.join(OUT_DIR, spec.out);
    ensureDir(path.dirname(dest));
    await img.write(dest);
    console.log(`[ok] ${path.basename(src)} -> public/assets/${spec.out} (${img.bitmap.width}x${img.bitmap.height})`);
    processed++;
  }
  console.log(`Done. Processed ${processed} assets.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
