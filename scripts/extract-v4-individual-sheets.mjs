import fs from 'node:fs';
import path from 'node:path';
import { Jimp, rgbaToInt } from 'jimp';

const UPLOAD_DIR =
  'C:/Users/Asus/.gemini/antigravity/brain/b606ebad-8c11-4756-b5c7-d7c0a5f2d223/.user_uploaded';

// Newly uploaded 14 individual sheets
const RASEO_BASE_SRC = path.join(UPLOAD_DIR, 'media_1798627153348_3edc8441.jpg');

// 6 Individual Pet Familiar Sheets (2 rows x 5 cols = 10 frames each)
const PET_SOURCES = [
  { id: 'moss_pup', file: 'media_1798627153336_0728062d.jpg', targetH: 42 },
  { id: 'dewdrop_sprite', file: 'media_1798627153301_1d6d003f.jpg', targetH: 42 },
  { id: 'bramble_cub', file: 'media_1798627153288_a0d7d956.jpg', targetH: 44 },
  { id: 'gust_owl', file: 'media_1798627153309_5a763df6.jpg', targetH: 44 },
  { id: 'acorn_ferret', file: 'media_1798627153327_4c52fddb.jpg', targetH: 42 },
  { id: 'spark_beetle', file: 'media_1798627153357_8b571acd.jpg', targetH: 40 },
];

// 7 Individual Raseo Skill Sheets (2 rows x 4 cols = 8 frames each: Row 1 Base, Row 2 Rank 3 Combo)
const SKILL_2X4_SOURCES = [
  { id: 'piercing_thrust', file: 'media_1798627153365_336187b1.jpg' },
  { id: 'gale_rush', file: 'media_1798627153374_88f4f282.jpg' },
  { id: 'arcane_spark', file: 'media_1798627153381_6f4e70cb.jpg' },
  { id: 'aegis_pulse', file: 'media_1798627153392_cc3b43e4.jpg' },
  { id: 'tempest_flurry', file: 'media_1798627153402_113e7592.jpg' },
  { id: 'meteor_cleave', file: 'media_1798627153411_11d87452.jpg' },
  { id: 'phantom_blitz', file: 'media_1798627153420_8dfe3c80.jpg' },
];

// Remaining 2 skills from existing multi-row Skill Sheet 3 (re-processed with identical halo-free de-matting!)
const SKILL_SHEET_3_FALLBACK = path.join(UPLOAD_DIR, 'media_1798621538728_f244510a.jpg');

const OUT_RASEO = path.resolve(process.cwd(), 'public/assets/sprites/raseo');
const OUT_PETS = path.resolve(process.cwd(), 'public/assets/sprites/pets');
const SCRATCH_DIR =
  'C:/Users/Asus/.gemini/antigravity/brain/b606ebad-8c11-4756-b5c7-d7c0a5f2d223/scratch';

fs.mkdirSync(OUT_RASEO, { recursive: true });
fs.mkdirSync(OUT_PETS, { recursive: true });
fs.mkdirSync(SCRATCH_DIR, { recursive: true });

function colorDist(r1, g1, b1, r2, g2, b2) {
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

/**
 * Samples the exact dark-slate background color from the 4 outer corners of an image/cell.
 */
function sampleCornerBg(img) {
  const w = img.bitmap.width;
  const h = img.bitmap.height;
  const d = img.bitmap.data;
  const pts = [
    [1, 1],
    [w - 2, 1],
    [1, h - 2],
    [w - 2, h - 2],
    [Math.floor(w / 2), 1],
    [Math.floor(w / 2), h - 2],
  ];
  let r = 0, g = 0, b = 0, n = 0;
  for (const [x, y] of pts) {
    const cx = Math.max(0, Math.min(w - 1, x));
    const cy = Math.max(0, Math.min(h - 1, y));
    const p = (cy * w + cx) * 4;
    // Only average dark-slate background samples
    if (d[p] < 75 && d[p + 1] < 85 && d[p + 2] < 100) {
      r += d[p];
      g += d[p + 1];
      b += d[p + 2];
      n++;
    }
  }
  if (n === 0) return { bgR: 30, bgG: 36, bgB: 48 };
  return { bgR: Math.round(r / n), bgG: Math.round(g / n), bgB: Math.round(b / n) };
}

/**
 * HALO-FREE TWO-STAGE EDGE-ONLY EXTRACTION + ALPHA DE-MATTING:
 *
 * Stage 1: Strict 4-connected Edge-Only Flood-Fill from outer border removes pure dark-slate
 *          background (`alpha = 0`), leaving all interior pixels (trousers, boots, outlines) 100% solid.
 *
 * Stage 2: Strips baked cool-navy oval floor shadow touching the bottom transparent border.
 *
 * Stage 3: Edge-Inward Glow Alpha De-Matting (Color Decontamination):
 *          Semi-transparent energy/fire/cyan/emerald/gold/violet glow pixels surrounding effects
 *          were originally composited over dark-slate: C_obs = a * C_glow + (1 - a) * C_bg.
 *          Walking inward strictly from transparent pixels (NEVER crossing dark solid character
 *          outlines where pixels are darker than bg!), we recover exact alpha `a` and un-premultiply
 *          RGB (`C_glow = (C_obs - (1 - a) * C_bg) / a`), turning dark muddy borders into pure,
 *          feather-smooth translucent energy with ZERO dark/black halo on bright backgrounds!
 */
function removeBgAndDematGlow(cell, bgTolerance = 16) {
  const w = cell.bitmap.width;
  const h = cell.bitmap.height;
  const d = cell.bitmap.data;
  const { bgR, bgG, bgB } = sampleCornerBg(cell);

  // --- STAGE 1: Edge-only BFS flood fill for pure dark-slate background ---
  const bgMask = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const tryBgSeed = (x, y) => {
    const idx = y * w + x;
    if (bgMask[idx]) return;
    const p = idx * 4;
    if (colorDist(d[p], d[p + 1], d[p + 2], bgR, bgG, bgB) <= bgTolerance) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    tryBgSeed(x, 0);
    tryBgSeed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    tryBgSeed(0, y);
    tryBgSeed(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    d[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) tryBgSeed(x - 1, y);
    if (x < w - 1) tryBgSeed(x + 1, y);
    if (y > 0) tryBgSeed(x, y - 1);
    if (y < h - 1) tryBgSeed(x, y + 1);
  }

  // --- STAGE 1b: Clear enclosed cool dark-slate background pockets trapped inside closed energy rings/rays ---
  // (e.g. Arcane Spark starburst rays, Eye of the Gale hurricane, Aegis golden dome, Spark Beetle lightning!)
  for (let i = 0; i < w * h; i++) {
    const p = i * 4;
    if (d[p + 3] === 0) continue;
    const r = d[p], g = d[p + 1], b = d[p + 2];
    if (
      b >= r + 3 &&
      b >= g &&
      r <= bgR + 18 &&
      g <= bgG + 18 &&
      b <= bgB + 22 &&
      colorDist(r, g, b, bgR, bgG, bgB) <= 24
    ) {
      d[p + 3] = 0;
    }
  }

  // --- STAGE 2: Strip baked cool-navy oval floor shadow touching bottom transparent border ---
  stripCoolNavyFloorShadow(cell, bgR, bgG, bgB);

  // --- STAGE 3: Edge-inward Glow Alpha De-Matting & Un-Premultiplication ---
  // Solid dark pixel-art character outlines are strictly darker than dark-slate bg (lum < bgLum - 7, b < bgB - 3).
  // They form an airtight barrier around Raseo & pets so trousers, boots, tunic, and fur stay 100% SOLID!
  const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
  const isSolidDarkOutline = (r, g, b) => {
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    return lum < bgLum - 7 && b < bgB - 3;
  };

  // Detect semi-transparent energy glow or dark-slate halo blended over dark-slate background
  const isGlowOrHaloOverBg = (r, g, b) => {
    if (isSolidDarkOutline(r, g, b)) return false;
    const dist = colorDist(r, g, b, bgR, bgG, bgB);
    if (dist <= 28) return true;

    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    const chroma = maxC - minC;

    const dr = r - bgR;
    const dg = g - bgG;
    const db = b - bgB;
    const maxExcess = Math.max(dr, dg, db);
    const minExcess = Math.min(dr, dg, db);

    // Bright opaque surface in all channels (white hair, tunic highlights) -> keep 100% solid
    if (minExcess > 48) return false;

    // Warm dark brown leather/wood/fur (boots, bear/ferret fur): blue strictly below bgB - 5
    // (Emissive gold/fire glow blended over cool dark-slate always retains b >= bgB - 5!)
    const isWarmSolidBody = r > g + 8 && g > b + 6 && b < bgB - 5 && maxC < 175;
    if (isWarmSolidBody) return false;

    // Semi-transparent colored/luminous energy glow over dark-slate (cyan, emerald, gold, fire, violet, aqua, sparks)
    if (maxExcess > 6 && minExcess <= 46 && (chroma >= 8 || maxC < 165)) {
      return true;
    }

    // Cool-slate anti-aliased halo fringe
    if (dist <= 44 && b >= r - 4) return true;

    return false;
  };

  const glowVisited = new Uint8Array(w * h);
  let gHead = 0;
  let gTail = 0;

  // Seed glow BFS from every opaque pixel adjacent to transparent background (outer border OR cleared interior pockets!)
  // AND from enclosed cool-blue radial dim glow pockets (such as between Arcane Spark's white starburst rays!)
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (d[p + 3] === 0) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const touchesTrans =
        d[(idx - 1) * 4 + 3] === 0 ||
        d[(idx + 1) * 4 + 3] === 0 ||
        d[(idx - w) * 4 + 3] === 0 ||
        d[(idx + w) * 4 + 3] === 0;
      const isEnclosedDimBlueGlow =
        b >= r + 8 && b >= g + 4 && Math.max(r, g, b) <= 105 && Math.min(r, g, b) <= bgR + 24;
      if ((touchesTrans && isGlowOrHaloOverBg(r, g, b)) || isEnclosedDimBlueGlow) {
        glowVisited[idx] = 1;
        queue[gTail++] = idx;
      }
    }
  }

  // BFS inward through connected outer glow/halo regions (capped to avoid touching deep solid cores)
  const glowPixels = [];
  while (gHead < gTail) {
    const idx = queue[gHead++];
    glowPixels.push(idx);
    const x = idx % w;
    const y = (idx - x) / w;
    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x < w - 1 ? idx + 1 : -1,
      y > 0 ? idx - w : -1,
      y < h - 1 ? idx + w : -1,
    ];
    for (const nIdx of neighbors) {
      if (nIdx < 0 || glowVisited[nIdx]) continue;
      const np = nIdx * 4;
      if (d[np + 3] === 0) continue;
      const nr = d[np], ng = d[np + 1], nb = d[np + 2];
      // Do NOT propagate deep into already bright-core solid pixels (let glow stop cleanly at bright core!)
      const maxEx = Math.max(nr - bgR, ng - bgG, nb - bgB);
      if (maxEx > 175) continue;
      if (isGlowOrHaloOverBg(nr, ng, nb)) {
        glowVisited[nIdx] = 1;
        queue[gTail++] = nIdx;
      }
    }
  }

  // Apply closed-form color decontamination (un-premultiply against dark-slate bg) on all outer glow pixels!
  for (const idx of glowPixels) {
    const p = idx * 4;
    const r = d[p], g = d[p + 1], b = d[p + 2];
    const dist = colorDist(r, g, b, bgR, bgG, bgB);

    // Strip pure dark-slate JPEG noise completely
    if (dist <= 18 && r <= bgR + 14 && g <= bgG + 14 && b <= bgB + 16) {
      d[p + 3] = 0;
      continue;
    }

    // Exact minimum-alpha recovery for C_obs = a * C_fg + (1 - a) * C_bg
    const ar = r > bgR ? (r - bgR) / Math.max(1, 255 - bgR) : (bgR - r) / Math.max(1, bgR);
    const ag = g > bgG ? (g - bgG) / Math.max(1, 255 - bgG) : (bgG - g) / Math.max(1, bgG);
    const ab = b > bgB ? (b - bgB) / Math.max(1, 255 - bgB) : (bgB - b) / Math.max(1, bgB);

    let alpha = Math.max(ar, ag, ab);

    // Smooth feather curve: suppress faint muddy noise (< 0.08) and keep crisp bright energy vibrant!
    if (alpha < 0.085) {
      d[p + 3] = 0;
      continue;
    }

    // Gently boost mid-high glow alpha so inner glowing rings stay punchy while outer edge feathers to 0
    alpha = Math.min(1, Math.pow(alpha, 0.88) * 1.06);

    // Un-premultiply RGB to strip 100% of the dark-slate background contamination!
    const invA = 1 / Math.max(0.08, alpha);
    const fgR = Math.max(0, Math.min(255, Math.round((r - (1 - alpha) * bgR) * invA)));
    const fgG = Math.max(0, Math.min(255, Math.round((g - (1 - alpha) * bgG) * invA)));
    const fgB = Math.max(0, Math.min(255, Math.round((b - (1 - alpha) * bgB) * invA)));

    d[p] = fgR;
    d[p + 1] = fgG;
    d[p + 2] = fgB;
    d[p + 3] = Math.max(0, Math.min(255, Math.round(alpha * 255)));
  }

  // Final 1px cleanup pass: kill any orphaned dark-slate anti-aliased corner speck still touching alpha===0
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (d[p + 3] === 0 || d[p + 3] < 200) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const touchesTrans =
        d[(idx - 1) * 4 + 3] === 0 ||
        d[(idx + 1) * 4 + 3] === 0 ||
        d[(idx - w) * 4 + 3] === 0 ||
        d[(idx + w) * 4 + 3] === 0;
      if (touchesTrans && colorDist(r, g, b, bgR, bgG, bgB) <= 22 && b >= r) {
        d[p + 3] = 0;
      }
    }
  }

  return { bgR, bgG, bgB };
}

/**
 * Strips ONLY flat cool-navy baked oval floor shadow pixels touching the bottom transparent border.
 */
function stripCoolNavyFloorShadow(cell, bgR, bgG, bgB) {
  const w = cell.bitmap.width;
  const h = cell.bitmap.height;
  const d = cell.bitmap.data;
  const yStart = Math.floor(h * 0.68);

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isShadowColor = (r, g, b) => {
    return (
      b >= r + 2 &&
      Math.max(r, g, b) <= bgB + 6 &&
      colorDist(r, g, b, bgR * 0.68, bgG * 0.68, bgB * 0.72) <= 22
    );
  };

  for (let y = yStart; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (d[idx * 4 + 3] === 0) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    }
  }

  const tryEat = (x, y) => {
    if (y < yStart) return;
    const idx = y * w + x;
    if (visited[idx]) return;
    const p = idx * 4;
    if (isShadowColor(d[p], d[p + 1], d[p + 2])) {
      visited[idx] = 1;
      d[p + 3] = 0;
      queue[tail++] = idx;
    }
  };

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) tryEat(x - 1, y);
    if (x < w - 1) tryEat(x + 1, y);
    if (y > yStart) tryEat(x, y - 1);
    if (y < h - 1) tryEat(x, y + 1);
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
  return { minX, minY, maxX, maxY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/**
 * Finds Raseo's foot-baseline center (cx, footY) by isolating his warm brown boots & tunic/hair,
 * ignoring wide glowing elemental VFX so Raseo NEVER jumps or shifts horizontally/vertically!
 */
function findRaseoBodyAnchor(cell) {
  const w = cell.bitmap.width;
  const h = cell.bitmap.height;
  const d = cell.bitmap.data;

  let bootSumX = 0, bootCount = 0, maxBootY = -1;
  let bodySumX = 0, bodyCount = 0, maxBodyY = 0;
  let minHeadY = h;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (d[p + 3] < 200) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];

      const isCyan = g > 130 && b > 140 && b > r + 24;
      const isGreenVfx = g > 135 && g > r + 22 && g > b + 12;
      const isVioletVfx = r > 115 && b > 140 && b > g + 20;
      const isBrightFire = r > 205 && g > 110 && b < 95;
      if (isCyan || isGreenVfx || isVioletVfx || isBrightFire) continue;

      bodySumX += x;
      bodyCount++;
      if (y > maxBodyY) maxBodyY = y;

      // Silver-white hair / skin top-of-head marker (neutral bright grey/white)
      if (r > 175 && g > 175 && b > 175 && Math.max(r, g, b) - Math.min(r, g, b) < 28) {
        if (y < minHeadY) minHeadY = y;
      }

      // Warm brown leather boot / trouser color
      if (r >= 62 && r <= 165 && g >= 34 && g <= 115 && b >= 18 && b <= 82 && r > g + 10 && g > b + 4) {
        if (y > h * 0.42) {
          bootSumX += x;
          bootCount++;
          if (y > maxBootY) maxBootY = y;
        }
      }
    }
  }

  const cx = bootCount > 20 ? bootSumX / bootCount : bodyCount > 0 ? bodySumX / bodyCount : w / 2;
  const footY = maxBootY > h * 0.48 ? maxBootY : maxBodyY || h - 1;
  const headY = minHeadY < footY - 30 ? minHeadY : 0;
  return { cx, footY, bodyH: Math.max(40, footY - headY) };
}

/**
 * Splits a uniform grid sheet cleanly along lowest-density valleys around expected boundaries.
 */
function findGridCuts(img, count, axis) {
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
    const searchRad = Math.round(len / (count * 3.6));
    const s = Math.max(cuts[k - 1] + 20, expected - searchRad);
    const e = Math.min(len - 20, expected + searchRad);
    let bestPos = expected;
    let bestScore = Infinity;
    for (let pos = s; pos <= e; pos++) {
      const score = density[pos] * 1000 + Math.abs(pos - expected);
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
 * Cleans up alpha after resize WITHOUT re-introducing hard muddy halos!
 * Keeps smooth semi-transparent glow alpha intact while keeping solid body crisp.
 */
function cleanResizedAlpha(img) {
  const d = img.bitmap.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 14) {
      d[i + 3] = 0;
    } else if (a > 230) {
      d[i + 3] = 255;
    }
  }
}

/**
 * 1. Re-extract Raseo 4x6 Base Action Sheet with halo-free de-matting!
 */
async function extractRaseoBase() {
  const rawImg = await Jimp.read(RASEO_BASE_SRC);
  const probe = rawImg.clone();
  removeBgAndDematGlow(probe, 16);

  const yCuts = findGridCuts(probe, 4, 'y');
  const FRAME_W = 128;
  const FRAME_H = 92;
  const sheet = new Jimp({ width: FRAME_W * 6, height: FRAME_H * 4, color: 0x00000000 });

  let refScale = 1;
  const cells = [];

  for (let r = 0; r < 4; r++) {
    const rowProbe = probe.clone().crop({
      x: 0,
      y: yCuts[r],
      w: probe.bitmap.width,
      h: yCuts[r + 1] - yCuts[r],
    });
    const xCuts = findGridCuts(rowProbe, 6, 'x');
    for (let c = 0; c < 6; c++) {
      const cell = rawImg.clone().crop({
        x: xCuts[c],
        y: yCuts[r],
        w: xCuts[c + 1] - xCuts[c],
        h: yCuts[r + 1] - yCuts[r],
      });
      removeBgAndDematGlow(cell, 16);
      const b = getOpaqueBounds(cell, 18);
      if (!b) continue;
      const trimmed = cell.crop({ x: b.minX, y: b.minY, w: b.w, h: b.h });
      const anchor = findRaseoBodyAnchor(trimmed);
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
    cleanResizedAlpha(trimmed);

    const targetFootY = FRAME_H - 5;
    let destX = Math.round(FRAME_W / 2 - anchor.cx * scale);
    let destY = Math.round(targetFootY - anchor.footY * scale);
    destX = Math.max(1, Math.min(FRAME_W - tw - 1, destX));
    destY = Math.max(1, Math.min(FRAME_H - th - 1, destY));

    sheet.composite(trimmed, c * FRAME_W + destX, r * FRAME_H + destY);
  }

  await sheet.write(path.join(OUT_RASEO, 'raseo_sheet.png'));
  console.log(`[ok] raseo_sheet.png (${sheet.bitmap.width}x${sheet.bitmap.height}, refScale=${refScale.toFixed(4)})`);
  return refScale;
}

/**
 * 2. Extract an Individual 2x4 Raseo Skill Sheet (8 frames: Row 1 = Base, Row 2 = Rank 3 Combo)
 *    Output: 4 cols x 2 rows, 192x128 per frame, bottom-center foot anchored at targetFootY = 110!
 */
async function extractIndividualSkill2x4(skillId, srcPath) {
  const rawImg = await Jimp.read(srcPath);
  const probe = rawImg.clone();
  removeBgAndDematGlow(probe, 18);

  const yCuts = findGridCuts(probe, 2, 'y');
  const FRAME_W = 192;
  const FRAME_H = 128;
  const targetFootY = 110;
  const sheet = new Jimp({ width: FRAME_W * 4, height: FRAME_H * 2, color: 0x00000000 });

  // Measure consistent character scale from Frame 0 (Row 0, Col 0) so Raseo stays ~60px tall!
  let skillRefScale = 0.28;
  const extracted = [];

  for (let r = 0; r < 2; r++) {
    const rowProbe = probe.clone().crop({
      x: 0,
      y: yCuts[r],
      w: probe.bitmap.width,
      h: yCuts[r + 1] - yCuts[r],
    });
    const xCuts = findGridCuts(rowProbe, 4, 'x');
    for (let c = 0; c < 4; c++) {
      const cell = rawImg.clone().crop({
        x: xCuts[c],
        y: yCuts[r],
        w: xCuts[c + 1] - xCuts[c],
        h: yCuts[r + 1] - yCuts[r],
      });
      removeBgAndDematGlow(cell, 18);
      const b = getOpaqueBounds(cell, 16);
      if (!b) continue;
      const trimmed = cell.crop({ x: b.minX, y: b.minY, w: b.w, h: b.h });
      const anchor = findRaseoBodyAnchor(trimmed);

      // Use uniform artist-resolution scale (0.285 on 1376x768 2x4 sheets -> ~58px Raseo height,
      // matching raseo_sheet.png consistently across all 7 individual skill sheets!)
      skillRefScale = 0.285 * (1376 / Math.max(600, rawImg.bitmap.width));
      extracted.push({ r, c, trimmed, anchor });
    }
  }

  for (const { r, c, trimmed, anchor } of extracted) {
    let scale = skillRefScale;
    let tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
    let th = Math.max(1, Math.round(trimmed.bitmap.height * scale));
    if (tw > FRAME_W - 4) {
      const k = (FRAME_W - 4) / tw;
      scale *= k;
      tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
      th = Math.max(1, Math.round(trimmed.bitmap.height * scale));
    }
    if (th > FRAME_H - 4) {
      const k = (FRAME_H - 4) / th;
      scale *= k;
      tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
      th = Math.max(1, Math.round(trimmed.bitmap.height * scale));
    }

    trimmed.resize({ w: tw, h: th });
    cleanResizedAlpha(trimmed);

    let destX = Math.round(FRAME_W / 2 - anchor.cx * scale);
    let destY = Math.round(targetFootY - anchor.footY * scale);
    destX = Math.max(1, Math.min(FRAME_W - tw - 1, destX));
    destY = Math.max(1, Math.min(FRAME_H - th - 1, destY));

    sheet.composite(trimmed, c * FRAME_W + destX, r * FRAME_H + destY);
  }

  const outPath = path.join(OUT_RASEO, `skill_${skillId}.png`);
  await sheet.write(outPath);
  console.log(`[ok] skill_${skillId}.png (2x4, ${sheet.bitmap.width}x${sheet.bitmap.height})`);
}

/**
 * 2b. Extract Astral Nova (Row 1) & Ironclad Vigor (Row 2) from existing 3x4 Skill Sheet 3
 *     into the exact same 2x4 (8-frame, 192x128) format with halo-free alpha de-matting!
 */
async function extractFallbackSkillsFromSheet3(refScale) {
  const rawImg = await Jimp.read(SKILL_SHEET_3_FALLBACK);
  const probe = rawImg.clone();
  removeBgAndDematGlow(probe, 20);
  const yCuts = findGridCuts(probe, 3, 'y');

  const rowsToExtract = [
    { id: 'astral_nova', row: 1 },
    { id: 'ironclad_vigor', row: 2 },
  ];
  const FRAME_W = 192;
  const FRAME_H = 128;
  const targetFootY = 110;

  for (const { id, row } of rowsToExtract) {
    const rowProbe = probe.clone().crop({
      x: 0,
      y: yCuts[row],
      w: probe.bitmap.width,
      h: yCuts[row + 1] - yCuts[row],
    });
    const xCuts = findGridCuts(rowProbe, 4, 'x');
    const sheet = new Jimp({ width: FRAME_W * 4, height: FRAME_H * 2, color: 0x00000000 });

    const renderedFrames = [];
    for (let c = 0; c < 4; c++) {
      const cell = rawImg.clone().crop({
        x: xCuts[c],
        y: yCuts[row],
        w: xCuts[c + 1] - xCuts[c],
        h: yCuts[row + 1] - yCuts[row],
      });
      removeBgAndDematGlow(cell, 20);
      const b = getOpaqueBounds(cell, 16);
      if (!b) {
        renderedFrames.push(null);
        continue;
      }
      const trimmed = cell.crop({ x: b.minX, y: b.minY, w: b.w, h: b.h });
      const anchor = findRaseoBodyAnchor(trimmed);

      let scale = refScale * 0.86;
      let tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
      let th = Math.max(1, Math.round(trimmed.bitmap.height * scale));
      if (tw > FRAME_W - 4) {
        const k = (FRAME_W - 4) / tw;
        scale *= k;
        tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
        th = Math.max(1, Math.round(trimmed.bitmap.height * scale));
      }
      if (th > FRAME_H - 4) {
        const k = (FRAME_H - 4) / th;
        scale *= k;
        tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
        th = Math.max(1, Math.round(trimmed.bitmap.height * scale));
      }
      trimmed.resize({ w: tw, h: th });
      cleanResizedAlpha(trimmed);

      let destX = Math.round(FRAME_W / 2 - anchor.cx * scale);
      let destY = Math.round(targetFootY - anchor.footY * scale);
      destX = Math.max(1, Math.min(FRAME_W - tw - 1, destX));
      destY = Math.max(1, Math.min(FRAME_H - th - 1, destY));
      renderedFrames.push({ img: trimmed, destX, destY });
    }

    // Map 4 source frames into 2x4 layout: Row 0 Base = [f0, f0, f1, f1], Row 1 Combo = [f2, f2, f3, f3]
    const mapIdx = [
      [0, 0, 1, 1],
      [2, 2, 3, 3],
    ];
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        const item = renderedFrames[mapIdx[r][c]];
        if (!item) continue;
        sheet.composite(item.img, c * FRAME_W + item.destX, r * FRAME_H + item.destY);
      }
    }

    await sheet.write(path.join(OUT_RASEO, `skill_${id}.png`));
    console.log(`[ok] skill_${id}.png (fallback 2x4 halo-free, ${sheet.bitmap.width}x${sheet.bitmap.height})`);
  }
}

/**
 * 3. Extract an Individual 2x5 Pet Familiar Sheet (10 frames: 5 cols x 2 rows, 96x88/frame)
 *    + Frame 1 crisp 64x64 UI Portrait icon for Irin's Familiar Sanctuary!
 */
async function extractIndividualPet2x5(petSpec) {
  const srcPath = path.join(UPLOAD_DIR, petSpec.file);
  const rawImg = await Jimp.read(srcPath);
  const probe = rawImg.clone();
  removeBgAndDematGlow(probe, 18);

  const yCuts = findGridCuts(probe, 2, 'y');
  const FRAME_W = 96;
  const FRAME_H = 88;
  const sheet = new Jimp({ width: FRAME_W * 5, height: FRAME_H * 2, color: 0x00000000 });

  let petRefScale = 0.25;

  for (let r = 0; r < 2; r++) {
    const rowProbe = probe.clone().crop({
      x: 0,
      y: yCuts[r],
      w: probe.bitmap.width,
      h: yCuts[r + 1] - yCuts[r],
    });
    const xCuts = findGridCuts(rowProbe, 5, 'x');

    for (let c = 0; c < 5; c++) {
      const cell = rawImg.clone().crop({
        x: xCuts[c],
        y: yCuts[r],
        w: xCuts[c + 1] - xCuts[c],
        h: yCuts[r + 1] - yCuts[r],
      });
      removeBgAndDematGlow(cell, 18);
      const b = getOpaqueBounds(cell, 16);
      if (!b) continue;
      const trimmed = cell.crop({ x: b.minX, y: b.minY, w: b.w, h: b.h });

      if (r === 0 && c === 0) {
        petRefScale = petSpec.targetH / Math.max(20, trimmed.bitmap.height);

        // Export crisp 64x64 UI portrait icon from Frame 1 (Idle)
        const iconCanvas = new Jimp({ width: 64, height: 64, color: 0x00000000 });
        const iconCopy = trimmed.clone();
        const k = Math.min(54 / iconCopy.bitmap.width, 54 / iconCopy.bitmap.height);
        const iw = Math.max(1, Math.round(iconCopy.bitmap.width * k));
        const ih = Math.max(1, Math.round(iconCopy.bitmap.height * k));
        iconCopy.resize({ w: iw, h: ih });
        cleanResizedAlpha(iconCopy);
        iconCanvas.composite(iconCopy, Math.round((64 - iw) / 2), Math.round((64 - ih) / 2));
        await iconCanvas.write(path.join(OUT_PETS, `icon_${petSpec.id}.png`));
      }

      let scale = petRefScale;
      let tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
      let th = Math.max(1, Math.round(trimmed.bitmap.height * scale));
      if (tw > FRAME_W - 4) {
        const k = (FRAME_W - 4) / tw;
        scale *= k;
        tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
        th = Math.max(1, Math.round(trimmed.bitmap.height * scale));
      }
      if (th > FRAME_H - 4) {
        const k = (FRAME_H - 4) / th;
        scale *= k;
        tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
        th = Math.max(1, Math.round(trimmed.bitmap.height * scale));
      }

      trimmed.resize({ w: tw, h: th });
      cleanResizedAlpha(trimmed);

      const destX = Math.round((FRAME_W - tw) / 2);
      const destY = Math.max(1, FRAME_H - 8 - th);
      sheet.composite(trimmed, c * FRAME_W + destX, r * FRAME_H + destY);
    }
  }

  const outPath = path.join(OUT_PETS, `pet_${petSpec.id}.png`);
  await sheet.write(outPath);
  console.log(`[ok] pet_${petSpec.id}.png (2x5, ${sheet.bitmap.width}x${sheet.bitmap.height}) + icon_${petSpec.id}.png`);
}

/**
 * 4. Generate a bright-grass visual verification sheet in scratch/halo_check.png
 *    so we can inspect glowing skill & pet VFX over bright daylight grass for ZERO dark halo!
 */
async function buildHaloVerificationPreview() {
  const W = 780;
  const H = 400;
  // Bright sunlit grass green background (#6fa852) to brutally expose any dark/black halo!
  const preview = new Jimp({ width: W, height: H, color: rgbaToInt(111, 168, 82, 255) });

  const samples = [
    { file: path.join(OUT_RASEO, 'skill_piercing_thrust.png'), fw: 192, fh: 128, col: 2, row: 1, x: 4, y: 4 },
    { file: path.join(OUT_RASEO, 'skill_meteor_cleave.png'), fw: 192, fh: 128, col: 2, row: 1, x: 198, y: 4 },
    { file: path.join(OUT_RASEO, 'skill_aegis_pulse.png'), fw: 192, fh: 128, col: 2, row: 0, x: 392, y: 4 },
    { file: path.join(OUT_RASEO, 'skill_phantom_blitz.png'), fw: 192, fh: 128, col: 2, row: 1, x: 586, y: 4 },
    { file: path.join(OUT_RASEO, 'skill_arcane_spark.png'), fw: 192, fh: 128, col: 2, row: 1, x: 4, y: 140 },
    { file: path.join(OUT_RASEO, 'skill_gale_rush.png'), fw: 192, fh: 128, col: 2, row: 1, x: 198, y: 140 },
    { file: path.join(OUT_RASEO, 'skill_tempest_flurry.png'), fw: 192, fh: 128, col: 2, row: 1, x: 392, y: 140 },
    { file: path.join(OUT_RASEO, 'raseo_sheet.png'), fw: 128, fh: 92, col: 2, row: 2, x: 610, y: 160 },
    { file: path.join(OUT_PETS, 'pet_dewdrop_sprite.png'), fw: 96, fh: 88, col: 4, row: 1, x: 16, y: 290 },
    { file: path.join(OUT_PETS, 'pet_spark_beetle.png'), fw: 96, fh: 88, col: 4, row: 1, x: 132, y: 290 },
    { file: path.join(OUT_PETS, 'pet_gust_owl.png'), fw: 96, fh: 88, col: 4, row: 1, x: 248, y: 290 },
    { file: path.join(OUT_PETS, 'pet_bramble_cub.png'), fw: 96, fh: 88, col: 4, row: 1, x: 364, y: 290 },
    { file: path.join(OUT_PETS, 'pet_acorn_ferret.png'), fw: 96, fh: 88, col: 4, row: 1, x: 480, y: 290 },
    { file: path.join(OUT_PETS, 'pet_moss_pup.png'), fw: 96, fh: 88, col: 4, row: 1, x: 596, y: 290 },
  ];

  for (const s of samples) {
    const img = await Jimp.read(s.file);
    const frame = img.crop({ x: s.col * s.fw, y: s.row * s.fh, w: s.fw, h: s.fh });
    preview.composite(frame, s.x, s.y);
  }

  const outPath = path.join(SCRATCH_DIR, 'halo_check.png');
  await preview.write(outPath);
  console.log(`[ok] halo verification preview -> ${outPath}`);
}

async function run() {
  const refScale = await extractRaseoBase();
  for (const sk of SKILL_2X4_SOURCES) {
    await extractIndividualSkill2x4(sk.id, path.join(UPLOAD_DIR, sk.file));
  }
  await extractFallbackSkillsFromSheet3(refScale);
  for (const pet of PET_SOURCES) {
    await extractIndividualPet2x5(pet);
  }
  await buildHaloVerificationPreview();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
