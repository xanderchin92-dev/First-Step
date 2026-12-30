import fs from 'node:fs';
import path from 'node:path';
import { Jimp } from 'jimp';

const RASEO_SRC =
  'C:/Users/Asus/.gemini/antigravity/brain/b606ebad-8c11-4756-b5c7-d7c0a5f2d223/.user_uploaded/media_1798618199136_83fb3af6.jpg';
const WORLD_SRC =
  'C:/Users/Asus/.gemini/antigravity/brain/b606ebad-8c11-4756-b5c7-d7c0a5f2d223/.user_uploaded/media_1798618199120_c799ea9c.jpg';

const OUT_RASEO = path.resolve(process.cwd(), 'public/assets/sprites/raseo');
const OUT_WORLD = path.resolve(process.cwd(), 'public/assets/world');

fs.mkdirSync(OUT_RASEO, { recursive: true });
fs.mkdirSync(OUT_WORLD, { recursive: true });

function colorDist(r1, g1, b1, r2, g2, b2) {
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

/**
 * Flood-fills the uniform dark navy background (#191e2a) starting from all borders.
 * Also applies soft alpha feathering ONLY for glowing halo pixels (cyan portal, lantern, mana orb, sparks, spores)
 * so glowing VFX don't get hard jagged navy boxes around them!
 */
function removeDarkNavyBackground(img, opts = {}) {
  const {
    tolerance = 22,
    preserveGlow = false,
    stripFloorShadow = true,
    clearInterior = true,
  } = opts;

  const w = img.bitmap.width;
  const h = img.bitmap.height;
  const d = img.bitmap.data;

  // Sample average border color (top-left, top-right, bottom-left, bottom-right)
  const corners = [
    0,
    (w - 1) * 4,
    ((h - 1) * w) * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ];
  let bgR = 0, bgG = 0, bgB = 0;
  for (const c of corners) {
    bgR += d[c];
    bgG += d[c + 1];
    bgB += d[c + 2];
  }
  bgR = Math.round(bgR / 4);
  bgG = Math.round(bgG / 4);
  bgB = Math.round(bgB / 4);

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isBgLike = (r, g, b, tol) => {
    const dist = colorDist(r, g, b, bgR, bgG, bgB);
    if (dist <= tol) return true;
    // Also remove baked dark navy floor shadow blobs slightly darker than bg (cool slate-navy, low saturation)
    if (stripFloorShadow) {
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC - minC;
      if (maxC <= bgB + 8 && sat <= 18 && b >= r && dist <= tol + 16) {
        return true;
      }
    }
    return false;
  };

  const trySeed = (x, y) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const p = idx * 4;
    if (isBgLike(d[p], d[p + 1], d[p + 2], tolerance)) {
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

  // Interior enclosed pockets matching exact background navy (e.g., between legs, arms, rope railings, tree branches)
  if (clearInterior) {
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (visited[idx]) continue;
        const p = idx * 4;
        const r = d[p], g = d[p + 1], b = d[p + 2];
        // Strict match to navy bg (NOT dark brown boots/outlines!)
        if (colorDist(r, g, b, bgR, bgG, bgB) <= 13 && b > r + 4) {
          d[p + 3] = 0;
        }
      }
    }
  }

  // Softly fade glowing halo pixels blending into dark navy (for cyan VFX, portal, lantern, mana orb, spore burst)
  if (preserveGlow) {
    for (let i = 0; i < w * h; i++) {
      const p = i * 4;
      if (d[p + 3] === 0) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const dist = colorDist(r, g, b, bgR, bgG, bgB);
      if (dist < 48) {
        // Compute luminance excess over bg for clean premultiplied-style glow alpha
        const lum = Math.max(0, (r - bgR) * 0.35 + (g - bgG) * 0.45 + (b - bgB) * 0.35);
        const alpha = Math.max(0, Math.min(255, Math.round((dist / 48) * 235 + lum * 1.2)));
        d[p + 3] = alpha;
      }
    }
  } else {
    // 1-pass exterior JPEG fringe cleanup while keeping dark outlines crisp
    const toClear = [];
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
        const dist = colorDist(r, g, b, bgR, bgG, bgB);
        if (dist < tolerance + 10 && b >= r) {
          toClear.push(p);
        }
      }
    }
    for (const p of toClear) d[p + 3] = 0;
  }

  return { bgR, bgG, bgB };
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
  return { minX, minY, maxX, maxY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

function findSpans1D(counts, minCount, mergeGap, minSpanWidth, expectedCount) {
  const n = counts.length;
  const raw = [];
  let inSpan = false;
  let start = 0;
  for (let i = 0; i < n; i++) {
    if (counts[i] > minCount && !inSpan) {
      inSpan = true;
      start = i;
    } else if (counts[i] <= minCount && inSpan) {
      inSpan = false;
      raw.push({ s: start, e: i - 1 });
    }
  }
  if (inSpan) raw.push({ s: start, e: n - 1 });

  const merged = [];
  for (const r of raw) {
    if (merged.length > 0 && r.s - merged[merged.length - 1].e <= mergeGap) {
      merged[merged.length - 1].e = r.e;
    } else {
      merged.push({ ...r });
    }
  }

  let spans = merged.filter((sp) => sp.e - sp.s + 1 >= minSpanWidth);
  if (expectedCount && spans.length === expectedCount) return spans;

  // Try iteratively relaxing mergeGap if count doesn't match
  if (expectedCount) {
    for (const gap of [10, 16, 24, 34, 48, 6, 4]) {
      const m2 = [];
      for (const r of raw) {
        if (m2.length > 0 && r.s - m2[m2.length - 1].e <= gap) {
          m2[m2.length - 1].e = r.e;
        } else {
          m2.push({ ...r });
        }
      }
      const f2 = m2.filter((sp) => sp.e - sp.s + 1 >= minSpanWidth);
      if (f2.length === expectedCount) return f2;
    }
  }
  return spans;
}

function findRowSpans(img, expectedRows = 4) {
  const w = img.bitmap.width;
  const h = img.bitmap.height;
  const d = img.bitmap.data;
  const rowCounts = new Int32Array(h);
  for (let y = 0; y < h; y++) {
    let c = 0;
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 35) c++;
    }
    rowCounts[y] = c;
  }
  return findSpans1D(rowCounts, 4, 14, 40, expectedRows);
}

function findColSpans(rowImg, expectedCols) {
  const w = rowImg.bitmap.width;
  const h = rowImg.bitmap.height;
  const d = rowImg.bitmap.data;
  const colCounts = new Int32Array(w);
  for (let x = 0; x < w; x++) {
    let c = 0;
    for (let y = 0; y < h; y++) {
      if (d[(y * w + x) * 4 + 3] > 35) c++;
    }
    colCounts[x] = c;
  }
  const spans = findSpans1D(colCounts, 2, 22, 32, expectedCols);
  if (spans.length === expectedCols) return spans;
  // Safe fallback split
  const step = w / expectedCols;
  return Array.from({ length: expectedCols }, (_, i) => ({
    s: Math.floor(i * step),
    e: Math.min(w - 1, Math.floor((i + 1) * step) - 1),
  }));
}

/**
 * Finds the character's core body/boot anchor (cx, bottomY) ignoring wide cyan slash arcs
 * and trailing sword blades so Raseo stays locked at bottom-center feet across all 24 frames!
 */
function findBodyFootAnchor(cell) {
  const w = cell.bitmap.width;
  const h = cell.bitmap.height;
  const d = cell.bitmap.data;

  // Exclude bright cyan glow pixels (b > 150 && g > 140 && b > r + 25) and tiny dust specks
  let sumX = 0;
  let bodyCount = 0;
  let maxBodyY = 0;

  // First pass: find torso/head/boots core (non-cyan opaque pixels)
  const rowNonCyan = new Int32Array(h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      const a = d[p + 3];
      if (a < 140) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const isCyanVfx = g > 135 && b > 145 && b > r + 24;
      if (isCyanVfx) continue;
      rowNonCyan[y]++;
      sumX += x;
      bodyCount++;
      if (y > maxBodyY) maxBodyY = y;
    }
  }

  // Refine bottomY: lowest row with at least 4 non-cyan pixels (avoids single stray dust pixel)
  let footY = maxBodyY;
  for (let y = h - 1; y >= 0; y--) {
    if (rowNonCyan[y] >= 4) {
      footY = y;
      break;
    }
  }

  // Refine centerX using the middle-to-lower body band (head+torso+legs, excluding far-out sword tips)
  const bandTop = Math.max(0, Math.floor(footY * 0.25));
  const bandBot = footY;
  let bxSum = 0;
  let bxCount = 0;
  for (let y = bandTop; y <= bandBot; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (d[p + 3] < 160) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const isCyanVfx = g > 135 && b > 145 && b > r + 24;
      const isSilverBlade = r > 175 && g > 180 && b > 190 && Math.abs(r - b) < 25;
      // Boots & tunic/hair define the true body center
      if (!isCyanVfx && !isSilverBlade) {
        bxSum += x;
        bxCount++;
      }
    }
  }

  const cx = bxCount > 20 ? bxSum / bxCount : bodyCount > 0 ? sumX / bodyCount : w / 2;
  return { cx, footY };
}

function cleanAlpha(img, keepSoftGlow = false) {
  const d = img.bitmap.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
    const isGlow =
      (g > 130 && b > 140 && b > r + 20) || // cyan glow
      (keepSoftGlow && r > 180 && g > 120 && r > b + 35) || // warm lantern/gold glow
      (keepSoftGlow && g > 130 && g > r + 15 && g > b + 15); // green spore glow
    if (isGlow && a > 18) {
      d[i + 3] = Math.min(255, Math.round(a * 1.12));
    } else if (!keepSoftGlow) {
      d[i + 3] = a >= 110 ? 255 : 0;
    } else {
      d[i + 3] = a >= 120 ? 255 : a < 18 ? 0 : a;
    }
  }
}

async function extractRaseoSheet() {
  const img = await Jimp.read(RASEO_SRC);
  console.log(`[raseo] source ${img.bitmap.width}x${img.bitmap.height}`);
  removeDarkNavyBackground(img, { tolerance: 20, preserveGlow: false, stripFloorShadow: true });

  const rowSpans = findRowSpans(img, 4);
  console.log('[raseo] row spans:', rowSpans);

  const FRAME_W = 128;
  const FRAME_H = 92;
  const sheet = new Jimp({ width: FRAME_W * 6, height: FRAME_H * 4, color: 0x00000000 });

  let refScale = 1;
  const cells = [];

  for (let r = 0; r < 4; r++) {
    const rs = rowSpans[r];
    const padY = 4;
    const sy = Math.max(0, rs.s - padY);
    const ey = Math.min(img.bitmap.height - 1, rs.e + padY);
    const rowImg = img.clone().crop({ x: 0, y: sy, w: img.bitmap.width, h: ey - sy + 1 });
    const colSpans = findColSpans(rowImg, 6);
    console.log(`[raseo] row ${r} col spans:`, colSpans.map((c) => `${c.s}-${c.e}`));

    for (let c = 0; c < 6; c++) {
      const cs = colSpans[c];
      const padX = 2;
      const sx = Math.max(0, cs.s - padX);
      const ex = Math.min(rowImg.bitmap.width - 1, cs.e + padX);
      const cell = rowImg.clone().crop({ x: sx, y: 0, w: ex - sx + 1, h: rowImg.bitmap.height });
      const b = getOpaqueBounds(cell, 24);
      if (!b) continue;
      const trimmed = cell.crop({ x: b.minX, y: b.minY, w: b.w, h: b.h });
      const anchor = findBodyFootAnchor(trimmed);

      // Reference scale from Row 0 Col 0 (standing South idle): target height 62px!
      if (r === 0 && c === 0) {
        refScale = 62 / anchor.footY;
      }
      cells.push({ r, c, trimmed, anchor });
    }
  }

  for (const { r, c, trimmed, anchor } of cells) {
    let scale = refScale;
    let tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
    let th = Math.max(1, Math.round(trimmed.bitmap.height * scale));
    // Clamp only if an extreme vortex frame exceeds cell bounds
    if (tw > FRAME_W - 2) {
      const k = (FRAME_W - 2) / tw;
      scale *= k;
      tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
      th = Math.max(1, Math.round(trimmed.bitmap.height * scale));
    }
    if (th > FRAME_H - 2) {
      const k = (FRAME_H - 2) / th;
      scale *= k;
      tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
      th = Math.max(1, Math.round(trimmed.bitmap.height * scale));
    }

    trimmed.resize({ w: tw, h: th });
    cleanAlpha(trimmed, false);

    // Anchor bottom-center of Raseo's feet at (FRAME_W/2, FRAME_H - 5) inside every cell!
    const scaledAnchorX = Math.round(anchor.cx * scale);
    const scaledFootY = Math.round(anchor.footY * scale);
    const targetFootY = FRAME_H - 5;

    let destX = Math.round(FRAME_W / 2 - scaledAnchorX);
    let destY = targetFootY - scaledFootY;

    // Keep inside cell boundaries safely
    destX = Math.max(1, Math.min(FRAME_W - tw - 1, destX));
    destY = Math.max(1, Math.min(FRAME_H - th - 1, destY));

    sheet.composite(trimmed, c * FRAME_W + destX, r * FRAME_H + destY);
  }

  const outPath = path.join(OUT_RASEO, 'raseo_sheet.png');
  await sheet.write(outPath);
  console.log(`[ok] saved ${outPath} (${sheet.bitmap.width}x${sheet.bitmap.height}, frame ${FRAME_W}x${FRAME_H})`);
}

function findWorldRowBands(img) {
  // Split 2000x1125 sheet cleanly at the 3 horizontal valley minima between the 4 rows!
  const w = img.bitmap.width;
  const h = img.bitmap.height;
  const d = img.bitmap.data;
  const rowCounts = new Int32Array(h);
  for (let y = 0; y < h; y++) {
    let c = 0;
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 35) c++;
    }
    rowCounts[y] = c;
  }

  const findMinY = (y0, y1) => {
    let bestY = Math.floor((y0 + y1) / 2);
    let bestVal = Infinity;
    for (let y = y0; y <= y1; y++) {
      if (rowCounts[y] < bestVal) {
        bestVal = rowCounts[y];
        bestY = y;
      }
    }
    return bestY;
  };

  // Approximate row dividers on 1125px tall sheet: ~320, ~635, ~885
  const cut1 = findMinY(Math.floor(h * 0.25), Math.floor(h * 0.34));
  const cut2 = findMinY(Math.floor(h * 0.52), Math.floor(h * 0.62));
  const cut3 = findMinY(Math.floor(h * 0.76), Math.floor(h * 0.84));
  console.log('[world] row cuts:', cut1, cut2, cut3, 'counts:', rowCounts[cut1], rowCounts[cut2], rowCounts[cut3]);
  return [
    { s: 0, e: cut1 },
    { s: cut1 + 1, e: cut2 },
    { s: cut2 + 1, e: cut3 },
    { s: cut3 + 1, e: h - 1 },
  ];
}

/**
 * Extracts pure glowing VFX (hit spark, spore burst, mana orb) from dark navy bg
 * by subtracting bg color and mapping excess glow intensity cleanly to alpha!
 */
function extractPureGlowVfx(cell, bgR, bgG, bgB) {
  const d = cell.bitmap.data;
  for (let i = 0; i < d.length; i += 4) {
    const dr = Math.max(0, d[i] - bgR);
    const dg = Math.max(0, d[i + 1] - bgG);
    const db = Math.max(0, d[i + 2] - bgB);
    const intensity = Math.max(dr, dg, db);
    if (intensity < 10) {
      d[i] = 0;
      d[i + 1] = 0;
      d[i + 2] = 0;
      d[i + 3] = 0;
    } else {
      const a = Math.min(255, Math.round(intensity * 1.28));
      // Un-premultiply so edges stay vibrant cyan/green/blue, never dark navy!
      const boost = 255 / Math.max(intensity, 1);
      d[i] = Math.min(255, Math.round(dr * boost));
      d[i + 1] = Math.min(255, Math.round(dg * boost));
      d[i + 2] = Math.min(255, Math.round(db * boost));
      d[i + 3] = a;
    }
  }
}

async function extractWorldSheet() {
  const img = await Jimp.read(WORLD_SRC);
  console.log(`[world] source ${img.bitmap.width}x${img.bitmap.height}`);

  // Sample uniform dark navy bg color before mutating
  const bgR = img.bitmap.data[0];
  const bgG = img.bitmap.data[1];
  const bgB = img.bitmap.data[2];

  // Crisp-edge extraction for all solid sprites (buildings, trees, monsters, portal arch, chests, lantern)
  const crispImg = img.clone();
  removeDarkNavyBackground(crispImg, { tolerance: 30, preserveGlow: false, stripFloorShadow: true });

  const rowSpans = findWorldRowBands(crispImg);
  console.log('[world] row bands:', rowSpans);

  const rowSpecs = [
    // Row 0 (5 dungeon architecture items)
    [
      { name: 'dungeon_flagstone', targetH: 72, mode: 'crisp' },
      { name: 'dungeon_pillar', targetH: 88, mode: 'crisp' },
      { name: 'dungeon_stairs', targetH: 84, mode: 'crisp' },
      { name: 'dungeon_cliff_block', targetH: 76, mode: 'crisp' },
      { name: 'dungeon_portal_arch', targetH: 108, mode: 'portal' },
    ],
    // Row 1 (6 village foliage & architecture items)
    [
      { name: 'village_oak_tree', targetH: 112, mode: 'crisp' },
      { name: 'village_pine_tree', targetH: 114, mode: 'crisp' },
      { name: 'village_flower_bush', targetH: 48, mode: 'crisp' },
      { name: 'village_rope_bridge', targetH: 82, mode: 'crisp' },
      { name: 'village_stone_wall', targetH: 72, mode: 'crisp' },
      { name: 'village_lantern', targetH: 76, mode: 'lantern' },
    ],
    // Row 2 (6 monsters & combat VFX)
    [
      { name: 'mob_horned_slime', targetH: 52, mode: 'crisp' },
      { name: 'mob_forest_brute', targetH: 78, mode: 'crisp' },
      { name: 'mob_ruin_beetle', targetH: 56, mode: 'tight' },
      { name: 'mob_bramble_beast', targetH: 68, mode: 'tight' },
      { name: 'vfx_hit_spark', targetH: 64, mode: 'pureGlow' },
      { name: 'vfx_spore_burst', targetH: 64, mode: 'pureGlow' },
    ],
    // Row 3 (6 breakables & interactive objects)
    [
      { name: 'obj_barrel', targetH: 40, mode: 'crisp' },
      { name: 'obj_urn', targetH: 42, mode: 'crisp' },
      { name: 'obj_chest_closed', targetH: 40, mode: 'crisp' },
      { name: 'obj_chest_open', targetH: 46, mode: 'warmGlowTrim' },
      { name: 'obj_mana_orb', targetH: 30, mode: 'pureGlow' },
      { name: 'obj_coin_pile', targetH: 28, mode: 'crisp' },
    ],
  ];

  for (let r = 0; r < 4; r++) {
    const rs = rowSpans[r];
    const padY = 6;
    const sy = Math.max(0, rs.s - padY);
    const ey = Math.min(crispImg.bitmap.height - 1, rs.e + padY);
    const crispRow = crispImg.clone().crop({ x: 0, y: sy, w: crispImg.bitmap.width, h: ey - sy + 1 });
    const rawRow = img.clone().crop({ x: 0, y: sy, w: img.bitmap.width, h: ey - sy + 1 });

    const specs = rowSpecs[r];
    const colSpans = findColSpans(crispRow, specs.length);
    console.log(`[world] row ${r} col spans:`, colSpans.map((c) => `${c.s}-${c.e}`));

    for (let c = 0; c < specs.length; c++) {
      const spec = specs[c];
      const cs = colSpans[c];
      const padX = spec.mode === 'pureGlow' ? 16 : 6;
      const sx = Math.max(0, cs.s - padX);
      const ex = Math.min(crispRow.bitmap.width - 1, cs.e + padX);

      let cell;
      if (spec.mode === 'pureGlow') {
        cell = rawRow.clone().crop({ x: sx, y: 0, w: ex - sx + 1, h: rawRow.bitmap.height });
        extractPureGlowVfx(cell, bgR, bgG, bgB);
      } else {
        cell = rawRow.clone().crop({ x: sx, y: 0, w: ex - sx + 1, h: rawRow.bitmap.height });
        const tol = spec.mode === 'portal' ? 32 : spec.mode === 'tight' ? 12 : 24;
        removeDarkNavyBackground(cell, {
          tolerance: tol,
          preserveGlow: false,
          stripFloorShadow: spec.mode !== 'tight',
          clearInterior: spec.mode !== 'tight',
        });

        // Strip ONLY smooth airbrushed dark-amber glow blobs (low local pixel variance!) outside crisp pixel art
        if (spec.mode === 'lantern' || spec.mode === 'warmGlowTrim') {
          const cw = cell.bitmap.width;
          const ch = cell.bitmap.height;
          const cd = cell.bitmap.data;
          // Precompute 3x3 max channel gradient on the raw cell so crisp outlines are NEVER eaten!
          const smoothMask = new Uint8Array(cw * ch);
          for (let y = 1; y < ch - 1; y++) {
            for (let x = 1; x < cw - 1; x++) {
              const p = (y * cw + x) * 4;
              if (cd[p + 3] === 0) continue;
              const r = cd[p], g = cd[p + 1], b = cd[p + 2];
              const lum = 0.299 * r + 0.587 * g + 0.114 * b;
              if (lum > 92) continue;
              let maxDiff = 0;
              for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                  if (dx === 0 && dy === 0) continue;
                  const np = ((y + dy) * cw + (x + dx)) * 4;
                  if (cd[np + 3] === 0) continue;
                  const diff = Math.abs(r - cd[np]) + Math.abs(g - cd[np + 1]) + Math.abs(b - cd[np + 2]);
                  if (diff > maxDiff) maxDiff = diff;
                }
              }
              if (maxDiff < 24) smoothMask[y * cw + x] = 1;
            }
          }

          const vis = new Uint8Array(cw * ch);
          const q = new Int32Array(cw * ch);
          let qh = 0, qt = 0;
          for (let y = 0; y < ch; y++) {
            for (let x = 0; x < cw; x++) {
              const idx = y * cw + x;
              if (cd[idx * 4 + 3] === 0) {
                vis[idx] = 1;
                q[qt++] = idx;
              }
            }
          }
          const tryEat = (x, y) => {
            const idx = y * cw + x;
            if (vis[idx] || !smoothMask[idx]) return;
            vis[idx] = 1;
            cd[idx * 4 + 3] = 0;
            q[qt++] = idx;
          };
          while (qh < qt) {
            const idx = q[qh++];
            const x = idx % cw;
            const y = (idx - x) / cw;
            if (x > 0) tryEat(x - 1, y);
            if (x < cw - 1) tryEat(x + 1, y);
            if (y > 0) tryEat(x, y - 1);
            if (y < ch - 1) tryEat(x, y + 1);
          }
        }
      }

      const b = getOpaqueBounds(cell, spec.mode === 'pureGlow' ? 14 : 28);
      if (!b) {
        console.warn(`[warn] empty bounds for ${spec.name}`);
        continue;
      }
      const trimmed = cell.crop({ x: b.minX, y: b.minY, w: b.w, h: b.h });
      const targetH = spec.targetH;
      const targetW = Math.max(1, Math.round((trimmed.bitmap.width / trimmed.bitmap.height) * targetH));
      trimmed.resize({ w: targetW, h: targetH });
      if (spec.mode !== 'pureGlow') {
        cleanAlpha(trimmed, false);
      }

      const outPath = path.join(OUT_WORLD, `${spec.name}.png`);
      await trimmed.write(outPath);
      console.log(`[ok] ${spec.name}.png (${targetW}x${targetH})`);
    }
  }
}

async function run() {
  await extractRaseoSheet();
  await extractWorldSheet();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
