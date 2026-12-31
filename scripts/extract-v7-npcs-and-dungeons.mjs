import fs from 'node:fs';
import path from 'node:path';
import { Jimp, rgbaToInt } from 'jimp';

const UPLOAD_DIR =
  'C:/Users/Asus/.gemini/antigravity/brain/b606ebad-8c11-4756-b5c7-d7c0a5f2d223/.user_uploaded';
const SCRATCH_DIR =
  'C:/Users/Asus/.gemini/antigravity/brain/b606ebad-8c11-4756-b5c7-d7c0a5f2d223/scratch';

const SRC = {
  villagers: path.join(UPLOAD_DIR, 'media_1798696323342_b04da7d8.jpg'),
  mainNpcs: path.join(UPLOAD_DIR, 'media_1798696323355_42688002.jpg'),
  ruinsTiles: path.join(UPLOAD_DIR, 'media_1798696816133_c9771464.jpg'),
  ruinsProps: path.join(UPLOAD_DIR, 'media_1798696816144_8508aa7e.jpg'),
  forestTiles: path.join(UPLOAD_DIR, 'media_1798696821144_cc19e3f9.jpg'),
  forestProps: path.join(UPLOAD_DIR, 'media_1798696821159_6783db31.jpg'),
};

const OUT_NPCS = path.resolve(process.cwd(), 'public/assets/sprites/npcs');
const OUT_FINN = path.resolve(process.cwd(), 'public/assets/sprites/finn');
const OUT_RUINS = path.resolve(process.cwd(), 'public/assets/dungeons/ruins');
const OUT_FOREST = path.resolve(process.cwd(), 'public/assets/dungeons/forest');

for (const dir of [OUT_NPCS, OUT_FINN, OUT_RUINS, OUT_FOREST, SCRATCH_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

/**
 * Clean Magenta Chroma-Keying + 1px Magenta De-Fringe Pass:
 * - Removes ONLY bright magenta background pixels (R > 200, G < 80, B > 200 + JPEG magenta edge spill).
 * - Preserves 100% of dark brown, grey, black, green, gold, red, and glowing cyan pixels!
 */
function chromaKeyMagenta(img) {
  const w = img.bitmap.width;
  const h = img.bitmap.height;
  const d = img.bitmap.data;

  // Pass 1: Remove bright magenta & compressed magenta borders
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    const r = d[p];
    const g = d[p + 1];
    const b = d[p + 2];
    const minRB = Math.min(r, b);
    const isStrictMagenta = r > 200 && g < 80 && b > 200;
    const isEdgeMagenta = minRB > 145 && g < minRB - 65 && Math.abs(r - b) < 70;
    if (isStrictMagenta || isEdgeMagenta) {
      d[p + 3] = 0;
    }
  }

  // Pass 2: 1px magenta de-fringe on pixels bordering transparent pixels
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
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      const minRB = Math.min(r, b);
      if (minRB > g + 42 && Math.abs(r - b) < 80 && r > 110 && b > 110) {
        toClear.push(p);
      } else if (minRB > g + 18 && b > 95 && r > 95) {
        toDespill.push(p);
      }
    }
  }
  for (const p of toClear) d[p + 3] = 0;
  for (const p of toDespill) {
    const r = d[p];
    const g = d[p + 1];
    const b = d[p + 2];
    const spill = Math.min(r, b) - g;
    if (spill > 16) {
      d[p] = Math.max(0, Math.round(r - spill * 0.36));
      d[p + 2] = Math.max(0, Math.round(b - spill * 0.42));
    }
  }

  // Pass 3: Clear isolated 1px magenta specks
  const toClear2 = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (d[p + 3] === 0) continue;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      let trans = 0;
      if (d[(idx - 1) * 4 + 3] === 0) trans++;
      if (d[(idx + 1) * 4 + 3] === 0) trans++;
      if (d[(idx - w) * 4 + 3] === 0) trans++;
      if (d[(idx + w) * 4 + 3] === 0) trans++;
      if (trans >= 3 && Math.min(r, b) > g + 25) {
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
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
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
    const searchRad = Math.round(len / (count * 2.8));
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

/**
 * Finds horizontal non-empty object spans inside a single row band (ideal for ragged rows like 4-on-top / 3-on-bottom!).
 */
function findRowObjectSpans(rowImg, minGap = 24, minWidth = 40) {
  const w = rowImg.bitmap.width;
  const h = rowImg.bitmap.height;
  const d = rowImg.bitmap.data;
  const colHas = new Uint8Array(w);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      if (d[(y * w + x) * 4 + 3] > 24) {
        colHas[x] = 1;
        break;
      }
    }
  }
  const rawSpans = [];
  let x = 0;
  while (x < w) {
    if (!colHas[x]) {
      x++;
      continue;
    }
    const start = x;
    while (x < w && colHas[x]) x++;
    rawSpans.push([start, x - 1]);
  }
  // Merge spans separated by tiny gaps (< minGap)
  const merged = [];
  for (const sp of rawSpans) {
    if (merged.length > 0 && sp[0] - merged[merged.length - 1][1] < minGap) {
      merged[merged.length - 1][1] = sp[1];
    } else {
      merged.push([...sp]);
    }
  }
  return merged.filter(([a, b]) => b - a + 1 >= minWidth);
}

function addThumb(preview, state, img, maxW = 150, maxH = 140) {
  const thumb = img.clone();
  const k = Math.min(maxW / thumb.bitmap.width, maxH / thumb.bitmap.height, 1);
  if (k < 1) {
    thumb.resize({
      w: Math.max(1, Math.round(thumb.bitmap.width * k)),
      h: Math.max(1, Math.round(thumb.bitmap.height * k)),
    });
  }
  if (state.x + thumb.bitmap.width + 10 > preview.bitmap.width) {
    state.x = 10;
    state.y += state.rowH + 10;
    state.rowH = 0;
  }
  if (state.y + thumb.bitmap.height < preview.bitmap.height) {
    preview.composite(thumb, state.x, state.y);
    state.x += thumb.bitmap.width + 10;
    if (thumb.bitmap.height > state.rowH) state.rowH = thumb.bitmap.height;
  }
}

async function extractNpcSheets() {
  const preview = new Jimp({ width: 1200, height: 500, color: rgbaToInt(108, 166, 84, 255) });
  const state = { x: 10, y: 10, rowH: 0 };

  // === SHEET 1: Old Finn (Row 1, 4 standing frames) + Main Village NPCs (Row 2, 5 NPCs) ===
  const s1 = await Jimp.read(SRC.mainNpcs);
  chromaKeyMagenta(s1);
  const s1Y = findEmptyCuts(s1, 2, 'y');

  // Row 1: 4 standing Old Finn frames — scale ALL 4 uniformly using Frame 3 (no rod!) -> 112px tall
  const finnRow = s1.clone().crop({ x: 0, y: s1Y[0], w: s1.bitmap.width, h: s1Y[1] - s1Y[0] });
  const finnSpans = findRowObjectSpans(finnRow, 30, 60);
  if (finnSpans.length !== 4) {
    throw new Error(`Expected 4 Old Finn frames in Sheet 1 Row 1, got ${finnSpans.length}`);
  }
  const finnIds = ['finn_idle', 'finn_fish', 'finn_talk', 'finn_think'];
  const finnCrops = finnSpans.map(([x0, x1]) => {
    const raw = finnRow.clone().crop({ x: x0, y: 0, w: x1 - x0 + 1, h: finnRow.bitmap.height });
    const b = getOpaqueBounds(raw, 24);
    return raw.crop(b);
  });
  // Frame 3 (index 2, talking without rod) defines the exact head-to-boot reference height -> 112px!
  const finnUniformScale = 112 / finnCrops[2].bitmap.height;
  for (let i = 0; i < 4; i++) {
    const c = finnCrops[i];
    c.resize({
      w: Math.max(1, Math.round(c.bitmap.width * finnUniformScale)),
      h: Math.max(1, Math.round(c.bitmap.height * finnUniformScale)),
    });
    await c.write(path.join(OUT_FINN, `${finnIds[i]}.png`));
    console.log(`[ok] finn/${finnIds[i]}.png (${c.bitmap.width}x${c.bitmap.height})`);
    addThumb(preview, state, c, 125, 130);
  }

  // Row 2: 5 Main Village NPCs (Rowan, Mirella, Irin, Tiffany, Garrick) — uniform row scale based on Tiffany (index 3 -> 114px)!
  const mainRow = s1.clone().crop({ x: 0, y: s1Y[1], w: s1.bitmap.width, h: s1Y[2] - s1Y[1] });
  const mainSpans = findRowObjectSpans(mainRow, 30, 60);
  if (mainSpans.length !== 5) {
    throw new Error(`Expected 5 Main NPCs in Sheet 1 Row 2, got ${mainSpans.length}`);
  }
  const mainIds = ['npc_rowan', 'npc_mirella', 'npc_irin', 'npc_tiffany', 'npc_garrick'];
  const mainCrops = mainSpans.map(([x0, x1]) => {
    const raw = mainRow.clone().crop({ x: x0, y: 0, w: x1 - x0 + 1, h: mainRow.bitmap.height });
    const b = getOpaqueBounds(raw, 24);
    return raw.crop(b);
  });
  const mainUniformScale = 114 / mainCrops[3].bitmap.height;
  for (let i = 0; i < 5; i++) {
    const c = mainCrops[i];
    c.resize({
      w: Math.max(1, Math.round(c.bitmap.width * mainUniformScale)),
      h: Math.max(1, Math.round(c.bitmap.height * mainUniformScale)),
    });
    await c.write(path.join(OUT_NPCS, `${mainIds[i]}.png`));
    console.log(`[ok] npcs/${mainIds[i]}.png (${c.bitmap.width}x${c.bitmap.height})`);
    addThumb(preview, state, c, 125, 130);
  }

  // === SHEET 2: 5 Villagers + 2 New NPCs (Village Baker & Village Guard) ===
  const s2 = await Jimp.read(SRC.villagers);
  chromaKeyMagenta(s2);
  const s2Y = findEmptyCuts(s2, 2, 'y');

  const vRow1 = s2.clone().crop({ x: 0, y: s2Y[0], w: s2.bitmap.width, h: s2Y[1] - s2Y[0] });
  const vRow2 = s2.clone().crop({ x: 0, y: s2Y[1], w: s2.bitmap.width, h: s2Y[2] - s2Y[1] });
  const v1Spans = findRowObjectSpans(vRow1, 30, 60);
  const v2Spans = findRowObjectSpans(vRow2, 30, 60);
  if (v1Spans.length !== 4 || v2Spans.length !== 3) {
    throw new Error(`Expected 4+3 villagers in Sheet 2, got ${v1Spans.length}+${v2Spans.length}`);
  }
  const v1Ids = ['villager_0', 'villager_1', 'villager_2', 'villager_3'];
  const v2Ids = ['villager_4', 'villager_baker', 'villager_guard'];
  const v1Crops = v1Spans.map(([x0, x1]) => {
    const raw = vRow1.clone().crop({ x: x0, y: 0, w: x1 - x0 + 1, h: vRow1.bitmap.height });
    return raw.crop(getOpaqueBounds(raw, 24));
  });
  const v2Crops = v2Spans.map(([x0, x1]) => {
    const raw = vRow2.clone().crop({ x: x0, y: 0, w: x1 - x0 + 1, h: vRow2.bitmap.height });
    return raw.crop(getOpaqueBounds(raw, 24));
  });
  // Scale ALL 7 Sheet-2 characters uniformly using Braided Woman (v1Crops[3]) -> 112px tall
  // so Apprentice Boy stays naturally shorter and Guard's spear naturally rises above his helmet!
  const vUniformScale = 112 / v1Crops[3].bitmap.height;
  for (let i = 0; i < 4; i++) {
    const c = v1Crops[i];
    c.resize({
      w: Math.max(1, Math.round(c.bitmap.width * vUniformScale)),
      h: Math.max(1, Math.round(c.bitmap.height * vUniformScale)),
    });
    await c.write(path.join(OUT_NPCS, `${v1Ids[i]}.png`));
    console.log(`[ok] npcs/${v1Ids[i]}.png (${c.bitmap.width}x${c.bitmap.height})`);
    addThumb(preview, state, c, 125, 130);
  }
  for (let i = 0; i < 3; i++) {
    const c = v2Crops[i];
    c.resize({
      w: Math.max(1, Math.round(c.bitmap.width * vUniformScale)),
      h: Math.max(1, Math.round(c.bitmap.height * vUniformScale)),
    });
    await c.write(path.join(OUT_NPCS, `${v2Ids[i]}.png`));
    console.log(`[ok] npcs/${v2Ids[i]}.png (${c.bitmap.width}x${c.bitmap.height})`);
    addThumb(preview, state, c, 125, 130);
  }

  const outPreview = path.join(SCRATCH_DIR, 'v7_npcs_check.png');
  await preview.write(outPreview);
  console.log(`[ok] NPC visual verification -> ${outPreview}`);
}

async function extractDungeonGrid(srcPath, outDir, specs, preview, state) {
  const img = await Jimp.read(srcPath);
  chromaKeyMagenta(img);

  // Slice Row 1 and Row 2 first, then detect exact object spans inside each row
  // so staggered columns between Row 1 and Row 2 NEVER leak even 1px into a neighbor!
  const yCuts = findEmptyCuts(img, 2, 'y');
  for (let r = 0; r < 2; r++) {
    const rowImg = img.clone().crop({
      x: 0,
      y: yCuts[r],
      w: img.bitmap.width,
      h: yCuts[r + 1] - yCuts[r],
    });
    const xSpans = findRowObjectSpans(rowImg, 18, 80);
    if (xSpans.length !== 4) {
      throw new Error(`Expected 4 objects in ${path.basename(srcPath)} row ${r + 1}, got ${xSpans.length}`);
    }
    for (let c = 0; c < 4; c++) {
      const spec = specs[r * 4 + c];
      const [x0, x1] = xSpans[c];
      const cell = rowImg.clone().crop({
        x: x0,
        y: 0,
        w: x1 - x0 + 1,
        h: rowImg.bitmap.height,
      });
      const b = getOpaqueBounds(cell, 24);
      if (!b) throw new Error(`Empty crop for ${spec.id}`);
      const trimmed = cell.crop(b);
      if (spec.targetH && trimmed.bitmap.height > spec.targetH) {
        const k = spec.targetH / trimmed.bitmap.height;
        trimmed.resize({
          w: Math.max(1, Math.round(trimmed.bitmap.width * k)),
          h: spec.targetH,
        });
      }
      await trimmed.write(path.join(outDir, `${spec.id}.png`));
      console.log(`[ok] ${path.basename(outDir)}/${spec.id}.png (${trimmed.bitmap.width}x${trimmed.bitmap.height})`);
      addThumb(preview, state, trimmed, 135, 125);
    }
  }
}

async function extractDungeonSheets() {
  const preview = new Jimp({ width: 1220, height: 680, color: rgbaToInt(36, 52, 62, 255) });
  const state = { x: 10, y: 10, rowH: 0 };

  // Dungeon 1 — Ruins Tileset (2x4)
  await extractDungeonGrid(
    SRC.ruinsTiles,
    OUT_RUINS,
    [
      { id: 'ruins_wall', targetH: 180 },
      { id: 'ruins_wall_corner', targetH: 180 },
      { id: 'ruins_archway', targetH: 200 },
      { id: 'ruins_low_wall', targetH: 140 },
      { id: 'ruins_floor_flagstone', targetH: 140 },
      { id: 'ruins_floor_rubble', targetH: 140 },
      { id: 'ruins_stairs', targetH: 160 },
      { id: 'ruins_pillar', targetH: 200 },
    ],
    preview,
    state
  );

  // Dungeon 1 — Ruins Props (2x4)
  await extractDungeonGrid(
    SRC.ruinsProps,
    OUT_RUINS,
    [
      { id: 'ruins_entrance_arch', targetH: 220 },
      { id: 'ruins_sarcophagus', targetH: 160 },
      { id: 'ruins_gargoyle', targetH: 200 },
      { id: 'ruins_fallen_pillars', targetH: 140 },
      { id: 'ruins_altar', targetH: 170 },
      { id: 'ruins_iron_gate', targetH: 200 },
      { id: 'ruins_chest', targetH: 140 },
      { id: 'ruins_brazier', targetH: 170 },
    ],
    preview,
    state
  );

  // Dungeon 2 — Forest Tileset (2x4)
  await extractDungeonGrid(
    SRC.forestTiles,
    OUT_FOREST,
    [
      { id: 'forest_wall', targetH: 180 },
      { id: 'forest_wall_corner', targetH: 180 },
      { id: 'forest_archway', targetH: 200 },
      { id: 'forest_low_wall', targetH: 140 },
      { id: 'forest_floor_dirt', targetH: 140 },
      { id: 'forest_floor_stone', targetH: 140 },
      { id: 'forest_stairs', targetH: 160 },
      { id: 'forest_pillar', targetH: 200 },
    ],
    preview,
    state
  );

  // Dungeon 2 — Forest Props (2x4)
  await extractDungeonGrid(
    SRC.forestProps,
    OUT_FOREST,
    [
      { id: 'forest_cave_entrance', targetH: 240 },
      { id: 'forest_chest', targetH: 150 },
      { id: 'forest_totem', targetH: 200 },
      { id: 'forest_barricade', targetH: 170 },
      { id: 'forest_mushroom_stump', targetH: 170 },
      { id: 'forest_well', targetH: 180 },
      { id: 'forest_cage', targetH: 200 },
      { id: 'forest_weapon_rack', targetH: 170 },
    ],
    preview,
    state
  );

  const outPreview = path.join(SCRATCH_DIR, 'v7_dungeons_check.png');
  await preview.write(outPreview);
  console.log(`[ok] Dungeon visual verification -> ${outPreview}`);
}

async function run() {
  await extractNpcSheets();
  await extractDungeonSheets();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
