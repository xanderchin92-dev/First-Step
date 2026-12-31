import fs from 'node:fs';
import path from 'node:path';
import { Jimp, rgbaToInt } from 'jimp';

const UPLOAD_DIR =
  'C:/Users/Asus/.gemini/antigravity/brain/b606ebad-8c11-4756-b5c7-d7c0a5f2d223/.user_uploaded';

const SHEET_SRC = path.join(UPLOAD_DIR, 'media_1798684065257_a2f8b024.jpg'); // Picture 1: Asset Source Sheet (1344x756)
const BASE_MAP_SRC = path.join(UPLOAD_DIR, 'media_1798684065268_a0974617.jpg'); // Picture 3: Clean Floating Island Map (1344x756)
const SKILL_FLAG_SRC =
  'C:/Users/Asus/.gemini/antigravity/brain/b606ebad-8c11-4756-b5c7-d7c0a5f2d223/skill_trainer_banner_flag_1798684187173.jpg';

const OUT_DIR = path.resolve(process.cwd(), 'public/assets/antigravity');
const SCRATCH_DIR =
  'C:/Users/Asus/.gemini/antigravity/brain/b606ebad-8c11-4756-b5c7-d7c0a5f2d223/scratch';

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(SCRATCH_DIR, { recursive: true });

function colorDist(r1, g1, b1, r2, g2, b2) {
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

function sampleCornerBg(img) {
  const w = img.bitmap.width;
  const h = img.bitmap.height;
  const d = img.bitmap.data;
  const pts = [
    [2, 2],
    [w - 3, 2],
    [2, h - 3],
    [w - 3, h - 3],
    [Math.floor(w / 2), 2],
    [Math.floor(w / 2), h - 3],
  ];
  let r = 0, g = 0, b = 0, n = 0;
  for (const [x, y] of pts) {
    const p = (y * w + x) * 4;
    if (d[p] < 70 && d[p + 1] < 80 && d[p + 2] < 95) {
      r += d[p];
      g += d[p + 1];
      b += d[p + 2];
      n++;
    }
  }
  if (n === 0) return { bgR: 28, bgG: 34, bgB: 44 };
  return { bgR: Math.round(r / n), bgG: Math.round(g / n), bgB: Math.round(b / n) };
}

/**
 * Clean edge-only flood-fill transparency + glow alpha de-matting for dark-slate asset sheets.
 * Preserves 100% of interior dark pixels (doorways, windows, wood shadows, iron anvils) while
 * cleanly removing the dark-slate exterior and de-matting glowing cyan/amber halos!
 */
function cleanEdgeTransparency(cell, tolerance = 20, dematGlow = false) {
  const w = cell.bitmap.width;
  const h = cell.bitmap.height;
  const d = cell.bitmap.data;
  const { bgR, bgG, bgB } = sampleCornerBg(cell);

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const trySeed = (x, y) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const p = idx * 4;
    if (colorDist(d[p], d[p + 1], d[p + 2], bgR, bgG, bgB) <= tolerance) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x, 0);
    trySeed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    trySeed(0, y);
    trySeed(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    d[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) trySeed(x - 1, y);
    if (x < w - 1) trySeed(x + 1, y);
    if (y > 0) trySeed(x, y - 1);
    if (y < h - 1) trySeed(x, y + 1);
  }

  // Strip cool-slate floor shadow fringe at bottom edge (never touching warm brown wood/stone!)
  const yFloor = Math.floor(h * 0.72);
  const shVisited = new Uint8Array(w * h);
  let shHead = 0, shTail = 0;
  for (let y = yFloor; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (d[idx * 4 + 3] === 0) {
        shVisited[idx] = 1;
        queue[shTail++] = idx;
      }
    }
  }
  while (shHead < shTail) {
    const idx = queue[shHead++];
    const x = idx % w;
    const y = (idx - x) / w;
    const nbs = [
      x > 0 ? idx - 1 : -1,
      x < w - 1 ? idx + 1 : -1,
      y > yFloor ? idx - w : -1,
      y < h - 1 ? idx + w : -1,
    ];
    for (const ni of nbs) {
      if (ni < 0 || shVisited[ni]) continue;
      const np = ni * 4;
      const r = d[np], g = d[np + 1], b = d[np + 2];
      if (b >= r + 3 && Math.max(r, g, b) <= bgB + 6 && colorDist(r, g, b, bgR * 0.72, bgG * 0.72, bgB * 0.78) <= 20) {
        shVisited[ni] = 1;
        d[np + 3] = 0;
        queue[shTail++] = ni;
      }
    }
  }

  if (dematGlow) {
    // Also clear enclosed cool-slate pockets (e.g., inside rune ring / portal / lantern brackets)
    for (let i = 0; i < w * h; i++) {
      const p = i * 4;
      if (d[p + 3] === 0) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      if (b >= r + 3 && b >= g && r <= bgR + 18 && g <= bgG + 18 && b <= bgB + 22 && colorDist(r, g, b, bgR, bgG, bgB) <= 24) {
        d[p + 3] = 0;
      }
    }

    const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
    const isSolidDarkOutline = (r, g, b) => (0.299 * r + 0.587 * g + 0.114 * b) < bgLum - 6 && b < bgB - 3;
    const isGlow = (r, g, b) => {
      if (isSolidDarkOutline(r, g, b)) return false;
      const dist = colorDist(r, g, b, bgR, bgG, bgB);
      if (dist <= 26) return true;
      const minEx = Math.min(r - bgR, g - bgG, b - bgB);
      const maxEx = Math.max(r - bgR, g - bgG, b - bgB);
      if (minEx > 45) return false;
      if (r > g + 8 && g > b + 6 && b < bgB - 5 && Math.max(r, g, b) < 175) return false;
      return (maxEx > 6 && minEx <= 44) || (dist <= 42 && b >= r - 4);
    };

    const gVis = new Uint8Array(w * h);
    let gh = 0, gt = 0;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (d[idx * 4 + 3] === 0) continue;
        const adj = d[(idx - 1) * 4 + 3] === 0 || d[(idx + 1) * 4 + 3] === 0 || d[(idx - w) * 4 + 3] === 0 || d[(idx + w) * 4 + 3] === 0;
        if (!adj) continue;
        const p = idx * 4;
        if (isGlow(d[p], d[p + 1], d[p + 2])) {
          gVis[idx] = 1;
          queue[gt++] = idx;
        }
      }
    }
    const gList = [];
    while (gh < gt) {
      const idx = queue[gh++];
      gList.push(idx);
      const x = idx % w;
      const y = (idx - x) / w;
      for (const ni of [x > 0 ? idx - 1 : -1, x < w - 1 ? idx + 1 : -1, y > 0 ? idx - w : -1, y < h - 1 ? idx + w : -1]) {
        if (ni < 0 || gVis[ni] || d[ni * 4 + 3] === 0) continue;
        const np = ni * 4;
        if (Math.max(d[np] - bgR, d[np + 1] - bgG, d[np + 2] - bgB) > 175) continue;
        if (isGlow(d[np], d[np + 1], d[np + 2])) {
          gVis[ni] = 1;
          queue[gt++] = ni;
        }
      }
    }
    for (const idx of gList) {
      const p = idx * 4;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      if (colorDist(r, g, b, bgR, bgG, bgB) <= 18 && r <= bgR + 14 && g <= bgG + 14 && b <= bgB + 16) {
        d[p + 3] = 0;
        continue;
      }
      const ar = r > bgR ? (r - bgR) / Math.max(1, 255 - bgR) : (bgR - r) / Math.max(1, bgR);
      const ag = g > bgG ? (g - bgG) / Math.max(1, 255 - bgG) : (bgG - g) / Math.max(1, bgG);
      const ab = b > bgB ? (b - bgB) / Math.max(1, 255 - bgB) : (bgB - b) / Math.max(1, bgB);
      let alpha = Math.max(ar, ag, ab);
      if (alpha < 0.085) {
        d[p + 3] = 0;
        continue;
      }
      alpha = Math.min(1, Math.pow(alpha, 0.88) * 1.06);
      const invA = 1 / Math.max(0.08, alpha);
      d[p] = Math.max(0, Math.min(255, Math.round((r - (1 - alpha) * bgR) * invA)));
      d[p + 1] = Math.max(0, Math.min(255, Math.round((g - (1 - alpha) * bgG) * invA)));
      d[p + 2] = Math.max(0, Math.min(255, Math.round((b - (1 - alpha) * bgB) * invA)));
      d[p + 3] = Math.max(0, Math.min(255, Math.round(alpha * 255)));
    }
  } else {
    // Clean 1px cool-slate JPEG fringe touching alpha === 0 on solid buildings/trees/props
    const toZero = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const p = idx * 4;
        if (d[p + 3] === 0) continue;
        const adj = d[(idx - 1) * 4 + 3] === 0 || d[(idx + 1) * 4 + 3] === 0 || d[(idx - w) * 4 + 3] === 0 || d[(idx + w) * 4 + 3] === 0;
        if (adj && colorDist(d[p], d[p + 1], d[p + 2], bgR, bgG, bgB) <= tolerance + 12 && d[p + 2] >= d[p]) {
          toZero.push(p);
        }
      }
    }
    for (const p of toZero) d[p + 3] = 0;
  }
}

function getOpaqueBounds(img, alphaMin = 18) {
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

/**
 * Exact crop boxes on the 1344x756 Antigravity Village Asset Source Sheet (strictly below text labels!).
 */
const SHEET_ITEMS = [
  // ROW 1: HOUSES & BUILDINGS (labels end around y=92, buildings occupy y=94..264)
  { id: 'house_thatched_cottage', x: 10, y: 94, w: 175, h: 168, glow: false },
  { id: 'house_stone_house', x: 185, y: 94, w: 155, h: 168, glow: false },
  { id: 'house_upgraded_townhouse', x: 342, y: 92, w: 164, h: 172, glow: false },
  { id: 'house_blacksmith', x: 506, y: 94, w: 164, h: 168, glow: false },
  { id: 'house_tavern', x: 670, y: 92, w: 192, h: 172, glow: false },
  { id: 'house_watchtower', x: 866, y: 92, w: 118, h: 172, glow: false },
  { id: 'house_elders_hall', x: 984, y: 92, w: 204, h: 172, glow: false },
  { id: 'house_storage_shed', x: 1188, y: 96, w: 146, h: 166, glow: false },

  // ROW 2: TREES & FLORA (labels end around y=308, trees occupy y=309..438)
  { id: 'tree_pine_large', x: 24, y: 308, w: 150, h: 132, glow: false },
  { id: 'tree_pine_small', x: 185, y: 312, w: 150, h: 126, glow: false },
  { id: 'tree_shade', x: 346, y: 308, w: 156, h: 132, glow: false },
  { id: 'tree_willow', x: 506, y: 308, w: 160, h: 132, glow: false },
  { id: 'prop_flowering_bush', x: 675, y: 314, w: 145, h: 122, glow: false },
  { id: 'prop_moss_clump', x: 830, y: 316, w: 160, h: 120, glow: false },
  { id: 'prop_hanging_vines', x: 998, y: 312, w: 166, h: 124, glow: false },
  { id: 'prop_potted_plants', x: 1170, y: 314, w: 156, h: 122, glow: false },

  // ROW 3: PORTALS & ANTIGRAVITY OBJECTS (labels end around y=476, objects occupy y=478..598)
  { id: 'obj_dungeon_gate', x: 56, y: 478, w: 162, h: 120, glow: true },
  { id: 'obj_levitation_crystal', x: 266, y: 478, w: 162, h: 120, glow: true },
  { id: 'obj_mini_crystal', x: 492, y: 478, w: 144, h: 120, glow: true },
  { id: 'obj_rune_ring', x: 690, y: 482, w: 178, h: 114, glow: true },
  { id: 'obj_stepping_stone', x: 912, y: 480, w: 164, h: 118, glow: true },
  { id: 'obj_hovering_platform', x: 1110, y: 480, w: 190, h: 118, glow: true },

  // ROW 4: BUILDING MATERIALS & PROPS (labels end around y=644, props occupy y=646..752)
  { id: 'prop_wooden_dock', x: 14, y: 646, w: 160, h: 106, glow: false },
  { id: 'prop_wooden_bridge', x: 176, y: 646, w: 160, h: 106, glow: true },
  { id: 'prop_stone_steps', x: 338, y: 646, w: 134, h: 106, glow: false },
  { id: 'prop_crates_barrels', x: 476, y: 646, w: 124, h: 106, glow: false },
  { id: 'prop_street_lantern', x: 616, y: 646, w: 100, h: 106, glow: true },
  { id: 'prop_stone_well', x: 726, y: 646, w: 106, h: 106, glow: true },
  { id: 'prop_wooden_bench', x: 836, y: 646, w: 104, h: 106, glow: false },
  { id: 'prop_airboat', x: 944, y: 646, w: 136, h: 106, glow: true },
  { id: 'prop_wooden_fence', x: 1084, y: 646, w: 112, h: 106, glow: true },
  { id: 'prop_anvil_toolrack', x: 1200, y: 646, w: 132, h: 106, glow: true },
];

async function run() {
  // 1. Copy clean base floating island map (Picture 3) to public/assets/antigravity/village_base_map.jpg
  fs.copyFileSync(BASE_MAP_SRC, path.join(OUT_DIR, 'village_base_map.jpg'));
  console.log('[ok] village_base_map.jpg copied (1344x756)');

  // 2. Slice & edge-clean every building, tree, portal, and prop from Picture 1
  const sheet = await Jimp.read(SHEET_SRC);
  const preview = new Jimp({ width: 1100, height: 640, color: rgbaToInt(111, 168, 82, 255) });
  let px = 8, py = 8, rowMaxH = 0;

  for (const item of SHEET_ITEMS) {
    const cell = sheet.clone().crop({ x: item.x, y: item.y, w: item.w, h: item.h });
    cleanEdgeTransparency(cell, 20, item.glow);
    const b = getOpaqueBounds(cell, 16);
    if (!b) {
      console.warn(`[warn] empty crop for ${item.id}`);
      continue;
    }
    const trimmed = cell.crop(b);
    const outPath = path.join(OUT_DIR, `${item.id}.png`);
    await trimmed.write(outPath);
    console.log(`[ok] ${item.id}.png (${trimmed.bitmap.width}x${trimmed.bitmap.height})`);

    // Add to visual inspection sheet over bright green grass
    if (px + trimmed.bitmap.width + 8 > preview.bitmap.width) {
      px = 8;
      py += rowMaxH + 8;
      rowMaxH = 0;
    }
    if (py + trimmed.bitmap.height < preview.bitmap.height) {
      preview.composite(trimmed, px, py);
      px += trimmed.bitmap.width + 8;
      if (trimmed.bitmap.height > rowMaxH) rowMaxH = trimmed.bitmap.height;
    }
  }

  // 3. Extract & resize custom pixel-art Skill Trainer Banner Flag (prop_skill_flag.png)
  if (fs.existsSync(SKILL_FLAG_SRC)) {
    const flagImg = await Jimp.read(SKILL_FLAG_SRC);
    cleanEdgeTransparency(flagImg, 22, true);
    const fb = getOpaqueBounds(flagImg, 24);
    if (fb) {
      const trimmedFlag = flagImg.crop(fb);
      const targetH = 92;
      const targetW = Math.max(1, Math.round((trimmedFlag.bitmap.width * targetH) / trimmedFlag.bitmap.height));
      trimmedFlag.resize({ w: targetW, h: targetH });
      await trimmedFlag.write(path.join(OUT_DIR, 'prop_skill_flag.png'));
      console.log(`[ok] prop_skill_flag.png (${targetW}x${targetH})`);
    }
  }

  const previewPath = path.join(SCRATCH_DIR, 'antigravity_assets_check.png');
  await preview.write(previewPath);
  console.log(`[ok] visual preview -> ${previewPath}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
