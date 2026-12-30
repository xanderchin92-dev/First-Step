import fs from 'node:fs';
import path from 'node:path';
import { Jimp } from 'jimp';

const UPLOAD_DIR =
  'C:/Users/Asus/.gemini/antigravity/brain/b606ebad-8c11-4756-b5c7-d7c0a5f2d223/.user_uploaded';

const RASEO_SRC = path.join(UPLOAD_DIR, 'media_1798618199136_83fb3af6.jpg');
const SKILL_1_SRC = path.join(UPLOAD_DIR, 'media_1798621538741_251bb31b.jpg'); // Piercing Thrust, Gale Rush, Arcane Spark
const SKILL_2_SRC = path.join(UPLOAD_DIR, 'media_1798621538704_7d0067a5.jpg'); // Aegis Pulse, Tempest Flurry, Meteor Cleave
const SKILL_3_SRC = path.join(UPLOAD_DIR, 'media_1798621538728_f244510a.jpg'); // Phantom Blitz, Astral Nova, Ironclad Vigor
const PET_1_SRC = path.join(UPLOAD_DIR, 'media_1798621538653_69649ce5.jpg');   // Chiu, Dewdrop Sprite, Bramble Cub
const PET_2_SRC = path.join(UPLOAD_DIR, 'media_1798621538692_4d1e708b.jpg');   // Gust Owl, Acorn Ferret, Spark Beetle

const OUT_RASEO = path.resolve(process.cwd(), 'public/assets/sprites/raseo');
const OUT_PETS = path.resolve(process.cwd(), 'public/assets/sprites/pets');

fs.mkdirSync(OUT_RASEO, { recursive: true });
fs.mkdirSync(OUT_PETS, { recursive: true });

function colorDist(r1, g1, b1, r2, g2, b2) {
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

/**
 * STRICT EDGE-ONLY FLOOD-FILL background removal!
 * - Seeds ONLY from the outer border of each frame (4-connected BFS).
 * - NEVER deletes interior character pixels (dark trousers, boots, outlines, eyes stay 100% solid!).
 * - Tight color tolerance against the sampled border navy background.
 */
function edgeOnlyFloodFill(img, tolerance = 16) {
  const w = img.bitmap.width;
  const h = img.bitmap.height;
  const d = img.bitmap.data;

  // Sample 4 outer corners to get exact dark navy background color
  const corners = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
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

  // Softly fade 1-2px outer glow fringe touching transparent border (strictly preserving dark solid outlines/trousers!)
  const toFade = [];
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
      // Only trim cool-navy JPEG halo pixels strictly close to bg color
      if (dist < tolerance + 6 && b > r + 2) {
        toFade.push(p);
      }
    }
  }
  for (const p of toFade) d[p + 3] = 0;

  return { bgR, bgG, bgB };
}

/**
 * Gently strips ONLY flat dark-navy baked oval floor shadow pixels touching the bottom transparent border
 * (never touches brown boots or trousers, since baked floor shadows are cool dark-navy b > r + 3 and low-variance!).
 */
function stripCoolNavyFloorShadow(cell, bgR, bgG, bgB) {
  const w = cell.bitmap.width;
  const h = cell.bitmap.height;
  const d = cell.bitmap.data;
  const yStart = Math.floor(h * 0.72);

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isShadowColor = (r, g, b) => {
    // Strictly darker cool-navy floor shadow (#10141f .. #1b212e): blue >= red+2, very dark, low saturation
    return b >= r + 2 && Math.max(r, g, b) <= bgB + 4 && colorDist(r, g, b, bgR * 0.72, bgG * 0.72, bgB * 0.76) <= 18;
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

/**
 * Finds Raseo's core body/boot center (cx, footY) by focusing on white tunic/hair & warm brown boots,
 * ignoring wide glowing elemental skill VFX so Raseo stays firmly anchored at his feet!
 */
function findRaseoBodyAnchor(cell) {
  const w = cell.bitmap.width;
  const h = cell.bitmap.height;
  const d = cell.bitmap.data;

  // Detect Raseo's brown leather boots / tunic pixels for exact foot-baseline anchor
  let bootSumX = 0, bootCount = 0, maxBootY = -1;
  let bodySumX = 0, bodyCount = 0, maxBodyY = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (d[p + 3] < 160) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];

      // Exclude bright elemental VFX (cyan, emerald, violet, bright fire/gold sparks)
      const isCyan = g > 130 && b > 140 && b > r + 24;
      const isGreenVfx = g > 135 && g > r + 22 && g > b + 12;
      const isVioletVfx = r > 120 && b > 145 && b > g + 22;
      const isBrightFire = r > 210 && g > 120 && b < 90;
      if (isCyan || isGreenVfx || isVioletVfx || isBrightFire) continue;

      bodySumX += x;
      bodyCount++;
      if (y > maxBodyY) maxBodyY = y;

      // Warm brown leather boot / leg color (r > g > b, mid-dark warm brown)
      if (r >= 65 && r <= 155 && g >= 35 && g <= 105 && b >= 20 && b <= 75 && r > g + 12 && g > b + 5) {
        if (y > h * 0.45) {
          bootSumX += x;
          bootCount++;
          if (y > maxBootY) maxBootY = y;
        }
      }
    }
  }

  const cx = bootCount > 25 ? bootSumX / bootCount : bodyCount > 0 ? bodySumX / bodyCount : w / 2;
  const footY = maxBootY > h * 0.5 ? maxBootY : maxBodyY || h - 1;
  return { cx, footY };
}

function finalizeAlpha(img, preserveGlow = false) {
  const d = img.bitmap.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
    if (a === 0) continue;
    const isElementalGlow =
      (g > 130 && b > 140 && b > r + 20) ||
      (g > 135 && g > r + 20) ||
      (r > 135 && b > 145 && b > g + 20) ||
      (r > 180 && g > 120 && r > b + 35);
    if (preserveGlow && isElementalGlow && a > 20) {
      d[i + 3] = Math.min(255, Math.round(a * 1.1));
    } else {
      d[i + 3] = a >= 105 ? 255 : 0;
    }
  }
}

/**
 * Splits a uniform grid sheet (rows x cols) cleanly by cutting at the lowest-density valleys
 * around expected cell boundaries so wide skill effects never bleed into neighbors!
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
      if (d[idx * 4 + 3] > 30) c++;
    }
    density[i] = c;
  }

  const cuts = [0];
  for (let k = 1; k < count; k++) {
    const expected = Math.round((len * k) / count);
    const searchRad = Math.round(len / (count * 3.8));
    const s = Math.max(cuts[k - 1] + 20, expected - searchRad);
    const e = Math.min(len - 20, expected + searchRad);
    let bestPos = expected;
    let bestScore = Infinity;
    for (let pos = s; pos <= e; pos++) {
      // Tie-break slightly toward expected center when multiple empty columns exist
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
 * 1. Re-extract Raseo 4x6 Action Sheet with STRICT edge-only flood-fill (fixes transparent leg gap!)
 */
async function extractRaseoFixed() {
  const img = await Jimp.read(RASEO_SRC);
  const { bgR, bgG, bgB } = edgeOnlyFloodFill(img, 16);

  const yCuts = findGridCuts(img, 4, 'y');
  const FRAME_W = 128;
  const FRAME_H = 92;
  const sheet = new Jimp({ width: FRAME_W * 6, height: FRAME_H * 4, color: 0x00000000 });

  let refScale = 1;
  const cells = [];

  for (let r = 0; r < 4; r++) {
    const rowImg = img.clone().crop({
      x: 0,
      y: yCuts[r],
      w: img.bitmap.width,
      h: yCuts[r + 1] - yCuts[r],
    });
    const xCuts = findGridCuts(rowImg, 6, 'x');
    for (let c = 0; c < 6; c++) {
      const cell = rowImg.clone().crop({
        x: xCuts[c],
        y: 0,
        w: xCuts[c + 1] - xCuts[c],
        h: rowImg.bitmap.height,
      });
      // Strip ONLY cool-navy floor shadow under boots (never touches dark trousers!)
      stripCoolNavyFloorShadow(cell, bgR, bgG, bgB);
      const b = getOpaqueBounds(cell, 24);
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
    finalizeAlpha(trimmed, true);

    const targetFootY = FRAME_H - 5;
    let destX = Math.round(FRAME_W / 2 - anchor.cx * scale);
    let destY = Math.round(targetFootY - anchor.footY * scale);
    destX = Math.max(1, Math.min(FRAME_W - tw - 1, destX));
    destY = Math.max(1, Math.min(FRAME_H - th - 1, destY));

    sheet.composite(trimmed, c * FRAME_W + destX, r * FRAME_H + destY);
  }

  const outPath = path.join(OUT_RASEO, 'raseo_sheet.png');
  await sheet.write(outPath);
  console.log(`[ok] raseo_sheet.png fixed (${sheet.bitmap.width}x${sheet.bitmap.height}, refScale=${refScale.toFixed(4)})`);
  return refScale;
}

/**
 * 2. Extract Raseo Skill Sheet (3 rows x 4 cols, 192x120/frame, anchored at Raseo's feet!)
 */
async function extractSkillSheet(srcPath, outName, refScale) {
  const rawImg = await Jimp.read(srcPath);
  const img = rawImg.clone();
  edgeOnlyFloodFill(img, 24);

  const yCuts = findGridCuts(img, 3, 'y');
  const FRAME_W = 192;
  const FRAME_H = 124;
  const sheet = new Jimp({ width: FRAME_W * 4, height: FRAME_H * 3, color: 0x00000000 });

  for (let r = 0; r < 3; r++) {
    const rowImg = img.clone().crop({
      x: 0,
      y: yCuts[r],
      w: img.bitmap.width,
      h: yCuts[r + 1] - yCuts[r],
    });
    const xCuts = findGridCuts(rowImg, 4, 'x');

    for (let c = 0; c < 4; c++) {
      // Crop from rawImg and run strict edge-only flood-fill per cell so slight vertical gradient/divider bars vanish cleanly!
      const cell = rawImg.clone().crop({
        x: xCuts[c],
        y: yCuts[r],
        w: xCuts[c + 1] - xCuts[c],
        h: yCuts[r + 1] - yCuts[r],
      });
      const { bgR, bgG, bgB } = edgeOnlyFloodFill(cell, 22);
      // Also clear any top/bottom 6px border divider artifacts matching cool-navy (b > r)
      const cw = cell.bitmap.width;
      const ch = cell.bitmap.height;
      const cd = cell.bitmap.data;
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          const p = (y * cw + x) * 4;
          if (cd[p + 3] === 0) continue;
          const pr = cd[p], pg = cd[p + 1], pb = cd[p + 2];
          if (y < 28 && pb >= pr && Math.max(pr, pg, pb) < 62 && colorDist(pr, pg, pb, bgR, bgG, bgB) < 30) {
            cd[p + 3] = 0;
          }
        }
      }
      stripCoolNavyFloorShadow(cell, bgR, bgG, bgB);
      const b = getOpaqueBounds(cell, 24);
      if (!b) continue;
      const trimmed = cell.crop({ x: b.minX, y: b.minY, w: b.w, h: b.h });
      const anchor = findRaseoBodyAnchor(trimmed);

      // Skill sheet character height is ~1.18x of 4x6 sheet; match exact hero proportion (~62px standing height)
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
      finalizeAlpha(trimmed, true);

      // Target foot anchor at (FRAME_W/2, FRAME_H - 18) so ground craters/rings below boots have room!
      const targetFootY = FRAME_H - 18;
      let destX = Math.round(FRAME_W / 2 - anchor.cx * scale);
      let destY = Math.round(targetFootY - anchor.footY * scale);
      destX = Math.max(1, Math.min(FRAME_W - tw - 1, destX));
      destY = Math.max(1, Math.min(FRAME_H - th - 1, destY));

      sheet.composite(trimmed, c * FRAME_W + destX, r * FRAME_H + destY);
    }
  }

  const outPath = path.join(OUT_RASEO, outName);
  await sheet.write(outPath);
  console.log(`[ok] ${outName} (${sheet.bitmap.width}x${sheet.bitmap.height}, frame ${FRAME_W}x${FRAME_H})`);
}

/**
 * 3. Extract Pet Familiar Sheet (3 rows x 4 cols, 96x84/frame) + clean individual UI portrait icons!
 */
async function extractPetSheet(srcPath, outSheetName, petIds) {
  const img = await Jimp.read(srcPath);
  const { bgR, bgG, bgB } = edgeOnlyFloodFill(img, 18);

  const yCuts = findGridCuts(img, 3, 'y');
  const FRAME_W = 96;
  const FRAME_H = 84;
  const sheet = new Jimp({ width: FRAME_W * 4, height: FRAME_H * 3, color: 0x00000000 });

  for (let r = 0; r < 3; r++) {
    const rowImg = img.clone().crop({
      x: 0,
      y: yCuts[r],
      w: img.bitmap.width,
      h: yCuts[r + 1] - yCuts[r],
    });
    const xCuts = findGridCuts(rowImg, 4, 'x');
    let petRefScale = 1;

    for (let c = 0; c < 4; c++) {
      const cell = rowImg.clone().crop({
        x: xCuts[c],
        y: 0,
        w: xCuts[c + 1] - xCuts[c],
        h: rowImg.bitmap.height,
      });
      stripCoolNavyFloorShadow(cell, bgR, bgG, bgB);
      const b = getOpaqueBounds(cell, 24);
      if (!b) continue;
      const trimmed = cell.crop({ x: b.minX, y: b.minY, w: b.w, h: b.h });

      // Scale pet idle frame cleanly to ~42px tall (~0.68x of Raseo!)
      if (c === 0) {
        petRefScale = 44 / trimmed.bitmap.height;
      }

      // Save crisp 64x64 UI portrait icon from Frame 0 (Idle) for Irin's Sanctuary & Satchel!
      if (c === 0) {
        const iconCanvas = new Jimp({ width: 64, height: 64, color: 0x00000000 });
        const iconCopy = trimmed.clone();
        const k = Math.min(54 / iconCopy.bitmap.width, 54 / iconCopy.bitmap.height);
        const iw = Math.max(1, Math.round(iconCopy.bitmap.width * k));
        const ih = Math.max(1, Math.round(iconCopy.bitmap.height * k));
        iconCopy.resize({ w: iw, h: ih });
        finalizeAlpha(iconCopy, true);
        iconCanvas.composite(iconCopy, Math.round((64 - iw) / 2), Math.round((64 - ih) / 2));
        await iconCanvas.write(path.join(OUT_PETS, `icon_${petIds[r]}.png`));
        console.log(`[ok] icon_${petIds[r]}.png (64x64)`);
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
      finalizeAlpha(trimmed, true);

      const destX = Math.round((FRAME_W - tw) / 2);
      const destY = FRAME_H - 8 - th;
      sheet.composite(trimmed, c * FRAME_W + destX, r * FRAME_H + Math.max(1, destY));
    }
  }

  const outPath = path.join(OUT_PETS, outSheetName);
  await sheet.write(outPath);
  console.log(`[ok] ${outSheetName} (${sheet.bitmap.width}x${sheet.bitmap.height}, frame ${FRAME_W}x${FRAME_H})`);
}

async function run() {
  const refScale = await extractRaseoFixed();
  await extractSkillSheet(SKILL_1_SRC, 'skills_sheet_1.png', refScale);
  await extractSkillSheet(SKILL_2_SRC, 'skills_sheet_2.png', refScale);
  await extractSkillSheet(SKILL_3_SRC, 'skills_sheet_3.png', refScale);
  await extractPetSheet(PET_1_SRC, 'pets_sheet_1.png', ['moss_pup', 'dewdrop_sprite', 'bramble_cub']);
  await extractPetSheet(PET_2_SRC, 'pets_sheet_2.png', ['gust_owl', 'acorn_ferret', 'spark_beetle']);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
