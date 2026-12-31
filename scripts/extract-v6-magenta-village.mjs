import fs from 'node:fs';
import path from 'node:path';
import { Jimp, rgbaToInt } from 'jimp';

const UPLOAD_DIR =
  'C:/Users/Asus/.gemini/antigravity/brain/b606ebad-8c11-4756-b5c7-d7c0a5f2d223/.user_uploaded';

const PROPS_SRC = path.join(UPLOAD_DIR, 'media_1798690853086_d63e87a1.jpg'); // 2000x1125, 2x4 on magenta
const NEW_MAP_SRC = path.join(UPLOAD_DIR, 'media_1798690853104_fe17f168.jpg'); // 2000x1125, new base map
const BUILDINGS_SRC = path.join(UPLOAD_DIR, 'media_1798690853126_603d4c60.jpg'); // 2000x1125, 2x3 on magenta

const OUT_DIR = path.resolve(process.cwd(), 'public/assets/antigravity');
const SCRATCH_DIR =
  'C:/Users/Asus/.gemini/antigravity/brain/b606ebad-8c11-4756-b5c7-d7c0a5f2d223/scratch';

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(SCRATCH_DIR, { recursive: true });

/**
 * CLEAN MAGENTA CHROMA-KEYING + 1px MAGENTA DE-FRINGE:
 * - Removes ONLY bright magenta background pixels (R > 200, G < 80, B > 200, plus JPEG-edge magenta where
 *   R & B strongly dominate G with R > 155, B > 155, G < min(R,B) - 65).
 * - NEVER touches dark grey, black, brown, gold, green, or cyan pixels -> 100% solid stone/wood/portal textures
 *   and ZERO black frames!
 * - Applies a 1px magenta de-fringe pass along transparent borders to eliminate any subtle pink JPEG halo.
 */
function chromaKeyMagenta(cell) {
  const w = cell.bitmap.width;
  const h = cell.bitmap.height;
  const d = cell.bitmap.data;

  // Pass 1: Remove pure & JPEG-compressed bright magenta pixels (including interior gaps like fence rails & well arches!)
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    const r = d[p], g = d[p + 1], b = d[p + 2];
    const minRB = Math.min(r, b);
    const isStrictMagenta = r > 200 && g < 80 && b > 200;
    const isEdgeMagenta = minRB > 145 && g < minRB - 65 && Math.abs(r - b) < 70;
    if (isStrictMagenta || isEdgeMagenta) {
      d[p + 3] = 0;
    }
  }

  // Pass 2: 1px magenta de-fringe on border pixels touching alpha === 0
  const toClear = [];
  const toDespill = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (d[p + 3] === 0) continue;
      const adjTrans =
        d[(idx - 1) * 4 + 3] === 0 ||
        d[(idx + 1) * 4 + 3] === 0 ||
        d[(idx - w) * 4 + 3] === 0 ||
        d[(idx + w) * 4 + 3] === 0;
      if (!adjTrans) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const minRB = Math.min(r, b);
      // Heavy pink/purple JPEG fringe touching transparent magenta -> remove cleanly
      if (minRB > g + 42 && Math.abs(r - b) < 80 && r > 110 && b > 110) {
        toClear.push(p);
      } else if (minRB > g + 18 && b > 95 && r > 95) {
        // Subtle pink spill on edge pixel -> neutralize magenta spill (cap R/B bleed relative to G/outline)
        toDespill.push(p);
      }
    }
  }
  for (const p of toClear) d[p + 3] = 0;
  for (const p of toDespill) {
    const r = d[p], g = d[p + 1], b = d[p + 2];
    const spill = Math.min(r, b) - g;
    if (spill > 16) {
      const factor = 0.65;
      d[p] = Math.max(0, Math.round(r - spill * factor * 0.55));
      d[p + 2] = Math.max(0, Math.round(b - spill * factor * 0.65));
    }
  }

  // Pass 3: Remove isolated 1px orphan magenta specks remaining after Pass 2
  const toClear2 = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (d[p + 3] === 0) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      let transCount = 0;
      if (d[(idx - 1) * 4 + 3] === 0) transCount++;
      if (d[(idx + 1) * 4 + 3] === 0) transCount++;
      if (d[(idx - w) * 4 + 3] === 0) transCount++;
      if (d[(idx + w) * 4 + 3] === 0) transCount++;
      if (transCount >= 3 && Math.min(r, b) > g + 25) {
        toClear2.push(p);
      }
    }
  }
  for (const p of toClear2) d[p + 3] = 0;
}

function getOpaqueBounds(img, alphaMin = 24) {
  const w = img.bitmap.width;
  const h = img.bitmap.height;
  const d = img.bitmap.data;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > alphaMin) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

function findEmptyCuts(img, count, axis) {
  const w = img.bitmap.width;
  const h = img.bitmap.height;
  const d = img.bitmap.data;
  const len = axis === 'x' ? w : h;
  const other = axis === 'x' ? h : w;

  const density = new Int32Array(len);
  for (let i = 0; i < len; i++) {
    let c = 0;
    for (let j = 0; j < other; j++) {
      const idx = axis === 'x' ? j * w + i : i * w + j;
      if (d[idx * 4 + 3] > 24) c++;
    }
    density[i] = c;
  }

  const cuts = [0];
  for (let k = 1; k < count; k++) {
    const expected = Math.round((len * k) / count);
    const searchRad = Math.round(len / (count * 3.0));
    const s = Math.max(cuts[k - 1] + 40, expected - searchRad);
    const e = Math.min(len - 40, expected + searchRad);
    let bestPos = expected;
    let bestScore = Infinity;
    for (let pos = s; pos <= e; pos++) {
      const score = density[pos] * 10000 + Math.abs(pos - expected);
      if (score < bestScore) {
        bestScore = score;
        bestPos = pos;
      }
    }
    cuts.push(bestPos);
  }
  cuts.push(len);
  return cuts;
}

async function extractGrid(srcPath, rows, cols, specs, preview, previewState) {
  const img = await Jimp.read(srcPath);
  chromaKeyMagenta(img);

  // Cut vertical columns first, then find the exact 0-density Y gap INSIDE each column
  // so tall Row-2 sprites (Watchtower roof peak, Skill Flag spearhead finial) NEVER bleed into Row 1!
  const xCuts = findEmptyCuts(img, cols, 'x');

  for (let c = 0; c < cols; c++) {
    const colImg = img.clone().crop({
      x: xCuts[c],
      y: 0,
      w: xCuts[c + 1] - xCuts[c],
      h: img.bitmap.height,
    });
    const yCuts = findEmptyCuts(colImg, rows, 'y');

    for (let r = 0; r < rows; r++) {
      const spec = specs[r * cols + c];
      if (!spec) continue;
      const cell = colImg.clone().crop({
        x: 0,
        y: yCuts[r],
        w: colImg.bitmap.width,
        h: yCuts[r + 1] - yCuts[r],
      });
      const b = getOpaqueBounds(cell, 24);
      if (!b) {
        console.warn(`[warn] empty crop for ${spec.id}`);
        continue;
      }
      const trimmed = cell.crop(b);
      if (spec.targetH && trimmed.bitmap.height > spec.targetH) {
        const k = spec.targetH / trimmed.bitmap.height;
        trimmed.resize({
          w: Math.max(1, Math.round(trimmed.bitmap.width * k)),
          h: spec.targetH,
        });
      }
      const outPath = path.join(OUT_DIR, `${spec.id}.png`);
      await trimmed.write(outPath);
      console.log(`[ok] ${spec.id}.png (${trimmed.bitmap.width}x${trimmed.bitmap.height})`);

      const thumb = trimmed.clone();
      const tk = Math.min(180 / thumb.bitmap.width, 160 / thumb.bitmap.height, 1);
      if (tk < 1) {
        thumb.resize({
          w: Math.max(1, Math.round(thumb.bitmap.width * tk)),
          h: Math.max(1, Math.round(thumb.bitmap.height * tk)),
        });
      }
      if (previewState.x + thumb.bitmap.width + 10 > preview.bitmap.width) {
        previewState.x = 10;
        previewState.y += previewState.rowH + 10;
        previewState.rowH = 0;
      }
      if (previewState.y + thumb.bitmap.height < preview.bitmap.height) {
        preview.composite(thumb, previewState.x, previewState.y);
        previewState.x += thumb.bitmap.width + 10;
        if (thumb.bitmap.height > previewState.rowH) previewState.rowH = thumb.bitmap.height;
      }
    }
  }
}

async function run() {
  // 1. Copy FULL NATIVE 2000x1125 new base map untouched (ZERO downscaling or recompression!)
  fs.copyFileSync(NEW_MAP_SRC, path.join(OUT_DIR, 'village_base_map.jpg'));
  console.log('[ok] village_base_map.jpg replaced at FULL NATIVE 2000x1125 resolution!');

  const preview = new Jimp({ width: 1200, height: 560, color: rgbaToInt(111, 168, 82, 255) });
  const previewState = { x: 10, y: 10, rowH: 0 };

  // 2. Extract High-Res Buildings Sheet (2 Rows x 3 Columns)
  await extractGrid(
    BUILDINGS_SRC,
    2,
    3,
    [
      { id: 'house_thatched_cottage', targetH: 260 },
      { id: 'house_stone_house', targetH: 260 },
      { id: 'house_upgraded_townhouse', targetH: 320 },
      { id: 'house_blacksmith', targetH: 280 },
      { id: 'house_watchtower', targetH: 320 },
      { id: 'house_storage_shed', targetH: 240 },
    ],
    preview,
    previewState
  );

  // 3. Extract High-Res Props Sheet (2 Rows x 4 Columns)
  await extractGrid(
    PROPS_SRC,
    2,
    4,
    [
      { id: 'obj_dungeon_gate', targetH: 240 },
      { id: 'prop_wooden_fence', targetH: 150 },
      { id: 'prop_stone_well', targetH: 180 },
      { id: 'prop_street_lantern', targetH: 180 },
      { id: 'prop_anvil_toolrack', targetH: 140 },
      { id: 'prop_crates_barrels', targetH: 170 },
      { id: 'prop_wooden_bench', targetH: 140 },
      { id: 'prop_skill_flag', targetH: 180 },
    ],
    preview,
    previewState
  );

  const previewPath = path.join(SCRATCH_DIR, 'magenta_extract_check.png');
  await preview.write(previewPath);
  console.log(`[ok] visual verification -> ${previewPath}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
