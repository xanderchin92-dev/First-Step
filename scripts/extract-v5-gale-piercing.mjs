import fs from 'node:fs';
import path from 'node:path';
import { Jimp, rgbaToInt } from 'jimp';

const UPLOAD_DIR =
  'C:/Users/Asus/.gemini/antigravity/brain/b606ebad-8c11-4756-b5c7-d7c0a5f2d223/.user_uploaded';

const GALE_SRC = path.join(UPLOAD_DIR, 'media_1798679667397_caa09844.jpg');
const PIERCING_SRC = path.join(UPLOAD_DIR, 'media_1798679667409_59c61b3e.jpg');

const OUT_RASEO = path.resolve(process.cwd(), 'public/assets/sprites/raseo');
const BASE_RASEO_SHEET = path.join(OUT_RASEO, 'raseo_sheet.png');
const SCRATCH_DIR =
  'C:/Users/Asus/.gemini/antigravity/brain/b606ebad-8c11-4756-b5c7-d7c0a5f2d223/scratch';

fs.mkdirSync(OUT_RASEO, { recursive: true });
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
    const cx = Math.max(0, Math.min(w - 1, x));
    const cy = Math.max(0, Math.min(h - 1, y));
    const p = (cy * w + cx) * 4;
    if (d[p] < 80 && d[p + 1] < 90 && d[p + 2] < 105) {
      r += d[p];
      g += d[p + 1];
      b += d[p + 2];
      n++;
    }
  }
  if (n === 0) return { bgR: 32, bgG: 39, bgB: 52 };
  return { bgR: Math.round(r / n), bgG: Math.round(g / n), bgB: Math.round(b / n) };
}

function stripCoolNavyFloorShadow(cell, bgR, bgG, bgB) {
  const w = cell.bitmap.width;
  const h = cell.bitmap.height;
  const d = cell.bitmap.data;
  const yStart = Math.floor(h * 0.68);

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isShadowColor = (r, g, b) =>
    b >= r + 2 &&
    Math.max(r, g, b) <= bgB + 6 &&
    colorDist(r, g, b, bgR * 0.68, bgG * 0.68, bgB * 0.72) <= 22;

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

/**
 * Halo-free 3-stage extraction:
 * 1) Strict edge-only BFS removes pure dark-slate background (interior character pixels stay 100% solid).
 * 1b) Clears enclosed cool dark-slate pockets trapped inside closed energy rings/crescents.
 * 2) Strips cool-navy baked oval shadows under boots.
 * 3) Edge-inward glow alpha de-matting (closed-form RGB un-premultiplication) eliminates muddy dark halos!
 */
function removeBgAndDematGlow(cell, bgTolerance = 18) {
  const w = cell.bitmap.width;
  const h = cell.bitmap.height;
  const d = cell.bitmap.data;
  const { bgR, bgG, bgB } = sampleCornerBg(cell);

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

  // Enclosed cool-slate pocket cleanup inside closed wind/vortex/dragon rings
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

  stripCoolNavyFloorShadow(cell, bgR, bgG, bgB);

  const bgLum = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
  const isSolidDarkOutline = (r, g, b) => {
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    return lum < bgLum - 7 && b < bgB - 3;
  };

  const isGlowOrHaloOverBg = (r, g, b) => {
    if (isSolidDarkOutline(r, g, b)) return false;
    const dist = colorDist(r, g, b, bgR, bgG, bgB);
    if (dist <= 28) return true;

    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    const chroma = maxC - minC;
    const maxExcess = Math.max(r - bgR, g - bgG, b - bgB);
    const minExcess = Math.min(r - bgR, g - bgG, b - bgB);

    if (minExcess > 48) return false;
    // Protect warm brown boots/leather/trousers (b strictly below bgB - 5)
    if (r > g + 8 && g > b + 6 && b < bgB - 5 && maxC < 175) return false;

    if (maxExcess > 6 && minExcess <= 46 && (chroma >= 8 || maxC < 165)) return true;
    if (dist <= 44 && b >= r - 4) return true;
    return false;
  };

  const glowVisited = new Uint8Array(w * h);
  let gHead = 0;
  let gTail = 0;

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
      if (Math.max(nr - bgR, ng - bgG, nb - bgB) > 175) continue;
      if (isGlowOrHaloOverBg(nr, ng, nb)) {
        glowVisited[nIdx] = 1;
        queue[gTail++] = nIdx;
      }
    }
  }

  for (const idx of glowPixels) {
    const p = idx * 4;
    const r = d[p], g = d[p + 1], b = d[p + 2];
    const dist = colorDist(r, g, b, bgR, bgG, bgB);
    if (dist <= 18 && r <= bgR + 14 && g <= bgG + 14 && b <= bgB + 16) {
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

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (d[p + 3] === 0 || d[p + 3] < 200) continue;
      const touchesTrans =
        d[(idx - 1) * 4 + 3] === 0 ||
        d[(idx + 1) * 4 + 3] === 0 ||
        d[(idx - w) * 4 + 3] === 0 ||
        d[(idx + w) * 4 + 3] === 0;
      if (touchesTrans && colorDist(d[p], d[p + 1], d[p + 2], bgR, bgG, bgB) <= 22 && d[p + 2] >= d[p]) {
        d[p + 3] = 0;
      }
    }
  }
}

function getOpaqueBounds(img, alphaMin = 16) {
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
 * Measures Raseo's EXACT body (head-top to boot-bottom) & foot-center anchor,
 * strictly ignoring glowing emerald wind, azure energy, golden dragon, and sword tips!
 */
function measureRaseoBody(cell) {
  const w = cell.bitmap.width;
  const h = cell.bitmap.height;
  const d = cell.bitmap.data;

  // Step 1: Locate Raseo's face/skin pixels (warm peach skin: r>185, g 125..195, b 90..165, r>g+15, g>b+10)
  // This gives an unmistakable lock on his head X center even when huge dragon/wind VFX fill the cell!
  let skinSumX = 0, skinSumY = 0, skinCount = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (d[p + 3] < 200) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      if (r >= 185 && g >= 120 && g <= 200 && b >= 85 && b <= 165 && r - g >= 16 && g - b >= 10) {
        skinSumX += x;
        skinSumY += y;
        skinCount++;
      }
    }
  }
  const headCenterX = skinCount > 10 ? skinSumX / skinCount : w / 2;
  const faceY = skinCount > 10 ? skinSumY / skinCount : h * 0.35;

  // Step 2: Find top of Raseo's silver-white hair strictly above & around his face (within +/- 26% width)
  const hairWindowX = Math.max(18, Math.round(w * 0.22));
  let minHeadY = h;
  for (let y = 0; y < Math.min(h, Math.round(faceY + 12)); y++) {
    for (let x = Math.max(0, Math.round(headCenterX - hairWindowX)); x < Math.min(w, Math.round(headCenterX + hairWindowX)); x++) {
      const p = (y * w + x) * 4;
      if (d[p + 3] < 210) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      // Silver-white short hair (neutral high brightness, NOT glowing cyan/emerald/gold VFX)
      if (r >= 170 && g >= 170 && b >= 170 && chroma <= 32) {
        if (y < minHeadY) minHeadY = y;
      }
    }
  }

  // Step 3: Find Raseo's warm brown leather boots below his face (within +/- 35% width of his head)
  const bootWindowX = Math.max(26, Math.round(w * 0.36));
  let bootSumX = 0, bootCount = 0, maxBootY = -1;
  for (let y = Math.max(0, Math.round(faceY + 10)); y < h; y++) {
    for (let x = Math.max(0, Math.round(headCenterX - bootWindowX)); x < Math.min(w, Math.round(headCenterX + bootWindowX)); x++) {
      const p = (y * w + x) * 4;
      if (d[p + 3] < 210) continue;
      const r = d[p], g = d[p + 1], b = d[p + 2];
      // Warm brown leather boots / pants (r > g > b, dark-mid warm brown, NOT glowing fire/gold!)
      if (r >= 58 && r <= 155 && g >= 32 && g <= 112 && b >= 16 && b <= 82 && r > g + 10 && g > b + 4) {
        bootSumX += x;
        bootCount++;
        if (y > maxBootY) maxBootY = y;
      }
    }
  }

  const cx = bootCount > 15 ? (bootSumX / bootCount) * 0.65 + headCenterX * 0.35 : headCenterX;
  const footY = maxBootY > faceY + 10 ? maxBootY : h - 1;
  const headY = minHeadY < faceY ? minHeadY : Math.max(0, Math.round(faceY - 16));
  return { cx, headY, footY, bodyH: Math.max(20, footY - headY + 1) };
}

/**
 * 2D Connected-Component Sprite Extractor for a 5-sprite row!
 * Solves diagonal sword / wind crescent X-overlaps cleanly without ever slicing a single blade:
 * 1) Finds the 5 Raseo body centers (peakX) in the row.
 * 2) Runs 8-connected component labeling on all non-transparent pixels in the row.
 * 3) Assigns the 5 largest body components (containing each peakX) as the 5 sprite anchors (0..4).
 * 4) Assigns every detached floating sparkle/leaf/ember component to the sprite anchor with the
 *    nearest 2D pixel distance (or nearest body peakX), then extracts 5 completely clean cell canvases!
 */
function extractRowSpritesByConnectedComponents(rawRow, probeRow, count = 5) {
  const w = probeRow.bitmap.width;
  const h = probeRow.bitmap.height;
  const pd = probeRow.bitmap.data;

  // Step 1: Locate the 5 Raseo body X peaks using skin/boots/hair pixels
  const bodyCol = new Int32Array(w);
  for (let x = 0; x < w; x++) {
    let bc = 0;
    for (let y = 0; y < h; y++) {
      const p = (y * w + x) * 4;
      if (pd[p + 3] < 200) continue;
      const r = pd[p], g = pd[p + 1], b = pd[p + 2];
      const isSkin = r >= 180 && g >= 115 && g <= 205 && b >= 80 && b <= 170 && r - g >= 14 && g - b >= 8;
      const isBoot = r >= 58 && r <= 155 && g >= 32 && g <= 112 && b >= 16 && b <= 82 && r > g + 10 && g > b + 4;
      const isHair = r >= 175 && g >= 175 && b >= 175 && Math.max(r, g, b) - Math.min(r, g, b) <= 28;
      if (isSkin) bc += 5;
      else if (isBoot) bc += 2;
      else if (isHair) bc += 1;
    }
    bodyCol[x] = bc;
  }

  const smooth = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    let s = 0;
    const x0 = Math.max(0, x - 24);
    const x1 = Math.min(w - 1, x + 24);
    for (let k = x0; k <= x1; k++) s += bodyCol[k];
    smooth[x] = s / (x1 - x0 + 1);
  }

  const minSep = Math.round(w / (count * 1.45));
  const peaks = [];
  for (let i = 0; i < count; i++) {
    let bestX = -1, bestVal = -1;
    for (let x = 20; x < w - 20; x++) {
      if (peaks.some((px) => Math.abs(px - x) < minSep)) continue;
      if (smooth[x] > bestVal) {
        bestVal = smooth[x];
        bestX = x;
      }
    }
    if (bestX !== -1) peaks.push(bestX);
  }
  peaks.sort((a, b) => a - b);

  // Step 2: 8-connected component labeling over all visible pixels (alpha > 16)
  // Using a 2px morphological bridge on alpha > 16 isn't even needed — exact 8-connected keeps separate blades separate!
  const labels = new Int32Array(w * h); // 0 = empty
  const queue = new Int32Array(w * h);
  const compInfo = []; // index = label - 1
  let nextLabel = 1;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (labels[idx] !== 0 || pd[idx * 4 + 3] <= 16) continue;
      const lbl = nextLabel++;
      let head = 0, tail = 0;
      labels[idx] = lbl;
      queue[tail++] = idx;
      let sumX = 0, sumY = 0, pxCount = 0;
      let minX = x, maxX = x, minY = y, maxY = y;
      // Track overlap with each of the 5 body peaks
      const peakHits = new Int32Array(count);

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % w;
        const cy = (cur - cx) / w;
        sumX += cx;
        sumY += cy;
        pxCount++;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;
        for (let k = 0; k < count; k++) {
          if (Math.abs(cx - peaks[k]) <= 22) peakHits[k]++;
        }

        for (let dy = -1; dy <= 1; dy++) {
          const ny = cy + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = cx + dx;
            if (nx < 0 || nx >= w) continue;
            const nIdx = ny * w + nx;
            if (labels[nIdx] === 0 && pd[nIdx * 4 + 3] > 16) {
              labels[nIdx] = lbl;
              queue[tail++] = nIdx;
            }
          }
        }
      }

      compInfo.push({
        lbl,
        cx: sumX / pxCount,
        cy: sumY / pxCount,
        pxCount,
        minX,
        maxX,
        minY,
        maxY,
        peakHits,
      });
    }
  }

  // Step 3: Assign each component to one of the 5 sprites (0..4)
  // Any component overlapping a peak's core body column belongs strictly to that peak!
  // Detached sparkles/leaves/debris go to the sprite whose main component bounding box is closest (or nearest peak)!
  const mainCompForPeak = new Array(count).fill(null);
  for (let k = 0; k < count; k++) {
    let best = null;
    let bestScore = -1;
    for (const c of compInfo) {
      if (c.peakHits[k] > bestScore) {
        bestScore = c.peakHits[k];
        best = c;
      }
    }
    mainCompForPeak[k] = best;
  }

  const labelToSprite = new Int32Array(nextLabel); // 1-indexed -> 0..count-1
  for (const c of compInfo) {
    // Check if this IS one of the 5 main character components
    let bestPeak = -1;
    let bestHits = 0;
    for (let k = 0; k < count; k++) {
      if (c.peakHits[k] > bestHits) {
        bestHits = c.peakHits[k];
        bestPeak = k;
      }
    }
    if (bestPeak !== -1 && bestHits > 80) {
      labelToSprite[c.lbl] = bestPeak;
    } else {
      // Assign detached VFX/leaves/sparks to nearest main sprite bounding box
      let nearK = 0;
      let nearDist = Infinity;
      for (let k = 0; k < count; k++) {
        const mc = mainCompForPeak[k];
        if (!mc) continue;
        // Distance from component center to main sprite's bounding box
        const dx = Math.max(mc.minX - c.cx, 0, c.cx - mc.maxX);
        const dy = Math.max(mc.minY - c.cy, 0, c.cy - mc.maxY);
        const dist = Math.hypot(dx, dy) + Math.abs(c.cx - peaks[k]) * 0.15;
        if (dist < nearDist) {
          nearDist = dist;
          nearK = k;
        }
      }
      labelToSprite[c.lbl] = nearK;
    }
  }

  // Step 4: Build 5 cleanly isolated cell images (running tight local de-matting on each cropped bounding box!)
  const spriteBounds = Array.from({ length: count }, () => ({
    minX: w,
    minY: h,
    maxX: -1,
    maxY: -1,
  }));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const lbl = labels[y * w + x];
      if (lbl === 0) continue;
      const k = labelToSprite[lbl];
      const b = spriteBounds[k];
      if (x < b.minX) b.minX = x;
      if (x > b.maxX) b.maxX = x;
      if (y < b.minY) b.minY = y;
      if (y > b.maxY) b.maxY = y;
    }
  }

  const results = [];
  for (let k = 0; k < count; k++) {
    const b = spriteBounds[k];
    if (b.maxX < b.minX) {
      results.push(null);
      continue;
    }
    const pad = 6;
    const x0 = Math.max(0, b.minX - pad);
    const y0 = Math.max(0, b.minY - pad);
    const cw = Math.min(w - x0, b.maxX - b.minX + 1 + pad * 2);
    const ch = Math.min(h - y0, b.maxY - b.minY + 1 + pad * 2);

    // Copy pixels belonging strictly to sprite k from probeRow (already halo-free de-matted!)
    const cell = new Jimp({ width: cw, height: ch, color: 0x00000000 });
    const cd = cell.bitmap.data;
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const sx = x0 + x;
        const sy = y0 + y;
        const lbl = labels[sy * w + sx];
        if (lbl === 0 || labelToSprite[lbl] !== k) continue;
        const sp = (sy * w + sx) * 4;
        const dp = (y * cw + x) * 4;
        cd[dp] = pd[sp];
        cd[dp + 1] = pd[sp + 1];
        cd[dp + 2] = pd[sp + 2];
        cd[dp + 3] = pd[sp + 3];
      }
    }
    results.push(cell);
  }
  return results;
}

function cleanResizedAlpha(img) {
  const d = img.bitmap.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 14) d[i + 3] = 0;
    else if (a > 230) d[i + 3] = 255;
  }
}

/**
 * Measure exact head-to-boot pixel height of Base Raseo inside public/assets/sprites/raseo/raseo_sheet.png!
 */
async function measureBaseRaseoHeight() {
  const baseSheet = await Jimp.read(BASE_RASEO_SHEET);
  // Frame 0 (Idle South) & Frame 5 (Combat Ready Stance) — 128x92 per frame
  const f0 = baseSheet.clone().crop({ x: 0, y: 0, w: 128, h: 92 });
  const f5 = baseSheet.clone().crop({ x: 5 * 128, y: 0, w: 128, h: 92 });
  const m0 = measureRaseoBody(f0);
  const m5 = measureRaseoBody(f5);
  const b0 = getOpaqueBounds(f0, 200);
  const b5 = getOpaqueBounds(f5, 200);
  console.log(
    `[base] raseo_sheet.png Frame 0 bodyH=${m0.bodyH} (opaqueH=${b0?.h}), Frame 5 combat-stance bodyH=${m5.bodyH} (opaqueH=${b5?.h})`
  );
  // Combat-ready stance (slightly crouched like skill stances) is m5.bodyH, standing upright is m0.bodyH!
  return { standingH: m0.bodyH, combatStanceH: m5.bodyH, f0, f5 };
}

/**
 * Extract a 2x5 (10-frame) skill sheet with STRICT 1:1 head-to-boot body height lock to Base Raseo!
 * Uses generous 240x160 frame canvas so large dragon heads / wind crescents NEVER shrink Raseo's body!
 */
async function extractSkill2x5Locked(skillId, srcPath, baseMetrics, calibrationFrame) {
  const rawImg = await Jimp.read(srcPath);
  const probe = rawImg.clone();
  // Slightly wider tolerance on full-sheet probe clears subtle radial vignette so inter-sprite gaps are pure 0!
  removeBgAndDematGlow(probe, 28);

  // Find exact empty horizontal gap between Row 1 and Row 2
  const midYSearchStart = Math.round(probe.bitmap.height * 0.35);
  const midYSearchEnd = Math.round(probe.bitmap.height * 0.65);
  let bestMidY = Math.round(probe.bitmap.height / 2);
  let bestRowDensity = Infinity;
  for (let y = midYSearchStart; y <= midYSearchEnd; y++) {
    let c = 0;
    for (let x = 0; x < probe.bitmap.width; x++) {
      if (probe.bitmap.data[(y * probe.bitmap.width + x) * 4 + 3] > 20) c++;
    }
    if (c < bestRowDensity) {
      bestRowDensity = c;
      bestMidY = y;
    }
  }
  const yCuts = [0, bestMidY, probe.bitmap.height];
  const FRAME_W = 240;
  const FRAME_H = 160;
  const targetFootY = 136; // footOriginY = 136 / 160 = 0.85

  const cells = [];
  for (let r = 0; r < 2; r++) {
    const rawRow = rawImg.clone().crop({
      x: 0,
      y: yCuts[r],
      w: rawImg.bitmap.width,
      h: yCuts[r + 1] - yCuts[r],
    });
    const probeRow = rawRow.clone();
    removeBgAndDematGlow(probeRow, 18);
    const spriteCells = extractRowSpritesByConnectedComponents(rawRow, probeRow, 5);
    for (let c = 0; c < 5; c++) {
      const cell = spriteCells[c];
      if (!cell) continue;
      const b = getOpaqueBounds(cell, 14);
      if (!b) continue;
      const trimmed = cell.crop({ x: b.minX, y: b.minY, w: b.w, h: b.h });
      const body = measureRaseoBody(trimmed);
      cells.push({ r, c, trimmed, body });
    }
  }

  // Calibrate locked scale strictly from upright/combat-stance reference frame(s) so Raseo's head-to-boot
  // height matches Base Raseo's exact pixel height 1:1 (when both are rendered at Player's baseScale = 0.84)!
  const calCell = cells.find((x) => x.r === calibrationFrame.r && x.c === calibrationFrame.c);
  const targetH = calibrationFrame.useStanding ? baseMetrics.standingH : baseMetrics.combatStanceH;
  const lockedScale = targetH / calCell.body.bodyH;

  console.log(
    `[${skillId}] cal frame (r=${calibrationFrame.r},c=${calibrationFrame.c}) srcBodyH=${calCell.body.bodyH} -> targetH=${targetH} => LOCKED scale=${lockedScale.toFixed(4)}`
  );

  const sheet = new Jimp({ width: FRAME_W * 5, height: FRAME_H * 2, color: 0x00000000 });

  for (const { r, c, trimmed, body } of cells) {
    // STRICTLY use lockedScale — NEVER shrink for big VFX!
    const scale = lockedScale;
    const tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
    const th = Math.max(1, Math.round(trimmed.bitmap.height * scale));

    const scaled = trimmed.clone().resize({ w: tw, h: th });
    cleanResizedAlpha(scaled);

    // Anchor Raseo's boots strictly to (FRAME_W/2, targetFootY), shifting horizontally ONLY if massive VFX
    // exceeds canvas edge (without ever shrinking!)
    let destX = Math.round(FRAME_W / 2 - body.cx * scale);
    let destY = Math.round(targetFootY - body.footY * scale);

    // Crop safely only if an extreme spark exceeds 240x160 (should fit comfortably inside 240x160!)
    let srcX = 0, srcY = 0, copyW = tw, copyH = th;
    if (destX < 0) {
      srcX = -destX;
      copyW -= srcX;
      destX = 0;
    }
    if (destY < 0) {
      srcY = -destY;
      copyH -= srcY;
      destY = 0;
    }
    if (destX + copyW > FRAME_W) copyW = FRAME_W - destX;
    if (destY + copyH > FRAME_H) copyH = FRAME_H - destY;

    if (copyW > 0 && copyH > 0) {
      const clipped =
        srcX === 0 && srcY === 0 && copyW === tw && copyH === th
          ? scaled
          : scaled.crop({ x: srcX, y: srcY, w: copyW, h: copyH });
      sheet.composite(clipped, c * FRAME_W + destX, r * FRAME_H + destY);
    }
  }

  const outPath = path.join(OUT_RASEO, `skill_${skillId}.png`);
  await sheet.write(outPath);
  console.log(`[ok] ${outPath} (${sheet.bitmap.width}x${sheet.bitmap.height}, frame ${FRAME_W}x${FRAME_H})`);
  return sheet;
}

/**
 * Side-by-side visual verification over bright sunlit grass with horizontal red guide lines
 * at Base Raseo's exact head-top and boot-bottom to PROVE 1:1 identical body size & ZERO dark halo!
 */
async function buildSizeLockPreview(baseMetrics, galeSheet, piercingSheet) {
  const FRAME_W = 240;
  const FRAME_H = 160;
  const W = FRAME_W * 5 + 140;
  const H = FRAME_H * 4 + 20;
  const preview = new Jimp({ width: W, height: H, color: rgbaToInt(111, 168, 82, 255) });

  const baseFootY = 87; // 92 - 5 (base sheet targetFootY)
  const skillFootY = 136; // skill sheet targetFootY

  const rows = [
    { sheet: galeSheet, srcRow: 0 },
    { sheet: galeSheet, srcRow: 1 },
    { sheet: piercingSheet, srcRow: 0 },
    { sheet: piercingSheet, srcRow: 1 },
  ];

  for (let rowIdx = 0; rowIdx < 4; rowIdx++) {
    const yOff = 10 + rowIdx * FRAME_H;
    const footLineY = yOff + skillFootY;
    const headLineY = footLineY - baseMetrics.combatStanceH;

    // Place Base Raseo Combat Stance (Frame 5) on the far left column aligned to the EXACT same footLineY!
    preview.composite(baseMetrics.f5, 6, footLineY - baseFootY);

    // Place all 5 skill frames of this row right next to Base Raseo
    const { sheet, srcRow } = rows[rowIdx];
    for (let c = 0; c < 5; c++) {
      const f = sheet.clone().crop({ x: c * FRAME_W, y: srcRow * FRAME_H, w: FRAME_W, h: FRAME_H });
      preview.composite(f, 136 + c * FRAME_W, yOff);
    }

    // Draw subtle 1px magenta/yellow alignment guide lines across the whole row at headLineY & footLineY
    for (let x = 0; x < W; x++) {
      preview.setPixelColor(rgbaToInt(255, 240, 80, 180), x, Math.max(0, Math.min(H - 1, headLineY)));
      preview.setPixelColor(rgbaToInt(255, 80, 120, 180), x, Math.max(0, Math.min(H - 1, footLineY)));
    }
  }

  const outPath = path.join(SCRATCH_DIR, 'size_lock_check.png');
  await preview.write(outPath);
  console.log(`[ok] size lock & halo verification -> ${outPath}`);
}

async function run() {
  const baseMetrics = await measureBaseRaseoHeight();
  // Gale Rush: Row 1 Frame 4 (index c=4, upright standing recovery pose) matches upright Base Raseo!
  // Wait: Row 0 Col 0 is combat crouch stance, Row 1 Col 4 is upright combat stance! Let's calibrate using Row 1 Col 4 (standingH) for Gale Rush, and Row 0 Col 0 (combatStanceH) for Piercing Thrust!
  const galeSheet = await extractSkill2x5Locked('gale_rush', GALE_SRC, baseMetrics, {
    r: 1,
    c: 4,
    useStanding: true,
  });
  const piercingSheet = await extractSkill2x5Locked('piercing_thrust', PIERCING_SRC, baseMetrics, {
    r: 0,
    c: 0,
    useStanding: false,
  });
  await buildSizeLockPreview(baseMetrics, galeSheet, piercingSheet);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
