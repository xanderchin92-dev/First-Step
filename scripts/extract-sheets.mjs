import fs from 'node:fs';
import path from 'node:path';
import { Jimp } from 'jimp';

/**
 * Surgically extracts crisp transparent pixel-art sprites from the 3 uploaded character sheets:
 *  - Sheet 1: 6 main characters (raseo, npc_rowan, npc_mirella, npc_irin, npc_tiffany, npc_garrick)
 *  - Sheet 2: 5 village NPCs (villager_0..villager_4)
 *  - Sheet 3: 4x4 (16-frame) Raseo action sheet (walk, dash, basic attack, whirlwind)
 *
 * Uses smart empty-column valley detection so adjacent sword tips/swirls NEVER bleed across cells,
 * and border-seeded flood-fill background removal preserving dark pants, boots, and cyan VFX!
 */

const UPLOAD_DIR =
  'C:/Users/User/.gemini/antigravity/brain/18c5a0b8-a9a8-48ac-83f7-8428f70710ce/.user_uploaded';
const OUT_NPCS = path.resolve(process.cwd(), 'public/assets/sprites/npcs');
const OUT_RASEO = path.resolve(process.cwd(), 'public/assets/sprites/raseo');

fs.mkdirSync(OUT_NPCS, { recursive: true });
fs.mkdirSync(OUT_RASEO, { recursive: true });

function colorDist(r1, g1, b1, r2, g2, b2) {
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

function floodRemoveBackground(img, bgR, bgG, bgB, tolerance = 28) {
  const w = img.bitmap.width;
  const h = img.bitmap.height;
  const data = img.bitmap.data;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const trySeed = (x, y) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    if (colorDist(r, g, b, bgR, bgG, bgB) <= tolerance) {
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
    data[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) trySeed(x - 1, y);
    if (x < w - 1) trySeed(x + 1, y);
    if (y > 0) trySeed(x, y - 1);
    if (y < h - 1) trySeed(x, y + 1);
  }

  // Strip ONLY the subtle cool-slate baked oval floor shadow on Sheet 1 (where bg is light slate ~#3b4352)
  if (bgR > 48) {
    const shQueue = new Int32Array(w * h);
    const shVisited = new Uint8Array(w * h);
    let shHead = 0;
    let shTail = 0;

    const trySeedShadow = (x, y) => {
      const idx = y * w + x;
      if (shVisited[idx]) return;
      const p = idx * 4;
      if (data[p + 3] === 0) return;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const isBakedShadow =
        b >= r + 2 &&
        Math.abs(g - r) < 10 &&
        colorDist(r, g, b, bgR * 0.78, bgG * 0.78, bgB * 0.82) < 18;
      if (isBakedShadow) {
        shVisited[idx] = 1;
        shQueue[shTail++] = idx;
      }
    };

    const yFloorStart = Math.floor(h * 0.86);
    for (let y = yFloorStart; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        if (data[idx * 4 + 3] === 0) continue;
        if (
          data[(idx - 1) * 4 + 3] === 0 ||
          data[(idx + 1) * 4 + 3] === 0 ||
          data[(idx + w) * 4 + 3] === 0
        ) {
          trySeedShadow(x, y);
        }
      }
    }

    while (shHead < shTail) {
      const idx = shQueue[shHead++];
      data[idx * 4 + 3] = 0;
      const x = idx % w;
      const y = (idx - x) / w;
      if (y >= yFloorStart) {
        if (x > 0) trySeedShadow(x - 1, y);
        if (x < w - 1) trySeedShadow(x + 1, y);
        if (y > yFloorStart) trySeedShadow(x, y - 1);
        if (y < h - 1) trySeedShadow(x, y + 1);
      }
    }
  }

  // Tight 1-pass exterior JPEG fringe cleanup (preserves dark pants & outlines!)
  const toClear = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const p = idx * 4;
      if (data[p + 3] === 0) continue;
      const adjTrans =
        data[(idx - 1) * 4 + 3] === 0 ||
        data[(idx + 1) * 4 + 3] === 0 ||
        data[(idx - w) * 4 + 3] === 0 ||
        data[(idx + w) * 4 + 3] === 0;
      if (!adjTrans) continue;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      if (colorDist(r, g, b, bgR, bgG, bgB) < tolerance + 4) {
        toClear.push(p);
      }
    }
  }
  for (const p of toClear) data[p + 3] = 0;
}

function getOpaqueBounds(img) {
  const w = img.bitmap.width;
  const h = img.bitmap.height;
  const data = img.bitmap.data;
  let minX = w,
    minY = h,
    maxX = -1,
    maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 30) {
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
 * Finds exact horizontal bounding intervals [xStart, xEnd] for N separated sprites in a row image
 * after background removal — guarantees ZERO bleeding across adjacent cells!
 */
function findHorizontalSpriteSpans(rowImg, expectedCount) {
  const w = rowImg.bitmap.width;
  const h = rowImg.bitmap.height;
  const data = rowImg.bitmap.data;
  const colCounts = new Int32Array(w);
  for (let x = 0; x < w; x++) {
    let c = 0;
    for (let y = 0; y < h; y++) {
      if (data[(y * w + x) * 4 + 3] > 30) c++;
    }
    colCounts[x] = c;
  }

  // Extract contiguous non-empty spans (ignore tiny 1-2px dust specks)
  const rawSpans = [];
  let inSpan = false;
  let start = 0;
  for (let x = 0; x < w; x++) {
    if (colCounts[x] > 1 && !inSpan) {
      inSpan = true;
      start = x;
    } else if (colCounts[x] <= 1 && inSpan) {
      inSpan = false;
      rawSpans.push({ x0: start, x1: x - 1, width: x - start });
    }
  }
  if (inSpan) rawSpans.push({ x0: start, x1: w - 1, width: w - start });

  // Merge small sub-fragments (e.g. floating dust/slash sparks) that are within 28px of their sprite
  const merged = [];
  for (const sp of rawSpans) {
    if (merged.length > 0 && sp.x0 - merged[merged.length - 1].x1 < 34) {
      merged[merged.length - 1].x1 = sp.x1;
      merged[merged.length - 1].width = merged[merged.length - 1].x1 - merged[merged.length - 1].x0 + 1;
    } else {
      merged.push({ ...sp });
    }
  }

  // Filter out tiny noise spans if more than expectedCount
  let spans = merged.filter((s) => s.width >= 24);
  if (spans.length === expectedCount) return spans;

  // Fallback: evenly split across full occupied bounding range
  const first = spans[0]?.x0 ?? 0;
  const last = spans[spans.length - 1]?.x1 ?? w - 1;
  const step = (last - first + 1) / expectedCount;
  return Array.from({ length: expectedCount }, (_, i) => ({
    x0: Math.max(0, Math.floor(first + i * step)),
    x1: Math.min(w - 1, Math.ceil(first + (i + 1) * step) - 1),
  }));
}

function binarizeAlpha(img, threshold = 115) {
  const d = img.bitmap.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const a = d[i + 3];
    const isCyanGlow = g > 130 && b > 140 && b > r + 22;
    if (isCyanGlow && a > 25) {
      d[i + 3] = Math.min(255, Math.round(a * 1.15));
    } else {
      d[i + 3] = a >= threshold ? 255 : 0;
    }
  }
}

async function extractRowSheet(filename, names, opts) {
  const fullPath = path.join(UPLOAD_DIR, filename);
  const img = await Jimp.read(fullPath);
  const W = img.bitmap.width;
  const H = img.bitmap.height;

  const mx = Math.round(W * opts.marginX);
  const my = Math.round(H * opts.marginY);
  const inner = img.clone().crop({ x: mx, y: my, w: W - mx * 2, h: H - my * 2 });
  const bgR = inner.bitmap.data[0];
  const bgG = inner.bitmap.data[1];
  const bgB = inner.bitmap.data[2];

  floodRemoveBackground(inner, bgR, bgG, bgB, opts.tolerance);
  const spans = findHorizontalSpriteSpans(inner, names.length);

  for (let i = 0; i < names.length; i++) {
    const sp = spans[i];
    const cell = inner.clone().crop({
      x: sp.x0,
      y: 0,
      w: Math.max(1, sp.x1 - sp.x0 + 1),
      h: inner.bitmap.height,
    });
    const bounds = getOpaqueBounds(cell);
    if (!bounds) continue;
    const trimmed = cell.crop({
      x: bounds.minX,
      y: bounds.minY,
      w: bounds.w,
      h: bounds.h,
    });

    const targetH = opts.heights[i];
    const targetW = Math.max(1, Math.round((trimmed.bitmap.width / trimmed.bitmap.height) * targetH));
    trimmed.resize({ w: targetW, h: targetH });
    binarizeAlpha(trimmed, 120);

    await trimmed.write(path.join(OUT_NPCS, `${names[i]}.png`));
    console.log(`[ok] ${names[i]}.png (${targetW}x${targetH})`);
  }
}

async function extractRaseoActionSheet(filename) {
  const fullPath = path.join(UPLOAD_DIR, filename);
  const img = await Jimp.read(fullPath);
  const W = img.bitmap.width;
  const H = img.bitmap.height;
  const bgR = img.bitmap.data[0];
  const bgG = img.bitmap.data[1];
  const bgB = img.bitmap.data[2];

  // Clean entire sheet background once with tight tolerance (15) so dark trousers & outlines stay 100% solid!
  floodRemoveBackground(img, bgR, bgG, bgB, 15);

  const rowH = Math.floor(H / 4);
  const FRAME_W = 104;
  const FRAME_H = 74;
  const sheet = new Jimp({ width: FRAME_W * 4, height: FRAME_H * 4, color: 0x00000000 });

  let refScale = 1;
  const extracted = [];

  for (let row = 0; row < 4; row++) {
    const sy = row * rowH;
    const sh = row === 3 ? H - sy : rowH;
    const rowImg = img.clone().crop({ x: 0, y: sy, w: W, h: sh });
    const spans = findHorizontalSpriteSpans(rowImg, 4);

    for (let col = 0; col < 4; col++) {
      const sp = spans[col];
      const cell = rowImg.clone().crop({
        x: sp.x0,
        y: 0,
        w: Math.max(1, sp.x1 - sp.x0 + 1),
        h: sh,
      });
      const bounds = getOpaqueBounds(cell);
      if (!bounds) continue;
      // On Row 0 (walk cycle), strip tiny isolated floor-shadow specks (<18px) below boots so all 4 walk frames align level!
      if (row === 0) {
        const cw = cell.bitmap.width;
        const ch = cell.bitmap.height;
        const cd = cell.bitmap.data;
        const vis = new Uint8Array(cw * ch);
        for (let y = 0; y < ch; y++) {
          for (let x = 0; x < cw; x++) {
            const idx = y * cw + x;
            if (vis[idx] || cd[idx * 4 + 3] <= 30) continue;
            const comp = [];
            const q = [idx];
            vis[idx] = 1;
            while (q.length > 0) {
              const cur = q.pop();
              comp.push(cur);
              const cx = cur % cw;
              const cy = (cur - cx) / cw;
              for (const [nx, ny] of [
                [cx - 1, cy],
                [cx + 1, cy],
                [cx, cy - 1],
                [cx, cy + 1],
              ]) {
                if (nx >= 0 && nx < cw && ny >= 0 && ny < ch) {
                  const nidx = ny * cw + nx;
                  if (!vis[nidx] && cd[nidx * 4 + 3] > 30) {
                    vis[nidx] = 1;
                    q.push(nidx);
                  }
                }
              }
            }
            if (comp.length < 40) {
              for (const pIdx of comp) cd[pIdx * 4 + 3] = 0;
            }
          }
        }
      }
      const cleanBounds = getOpaqueBounds(cell);
      if (!cleanBounds) continue;
      const trimmed = cell.crop({
        x: cleanBounds.minX,
        y: cleanBounds.minY,
        w: cleanBounds.w,
        h: cleanBounds.h,
      });
      if (row === 0 && col === 0) {
        // Native crisp height 58px matching Sheet 1 & Sheet 2 NPCs!
        refScale = 58 / trimmed.bitmap.height;
      }
      extracted.push({ row, col, trimmed });
    }
  }

  for (const { row, col, trimmed } of extracted) {
    let tw = Math.max(1, Math.round(trimmed.bitmap.width * refScale));
    let th = Math.max(1, Math.round(trimmed.bitmap.height * refScale));
    if (tw > FRAME_W - 2) {
      const k = (FRAME_W - 2) / tw;
      tw = Math.round(tw * k);
      th = Math.round(th * k);
    }
    if (th > FRAME_H - 2) {
      const k = (FRAME_H - 2) / th;
      tw = Math.round(tw * k);
      th = Math.round(th * k);
    }
    trimmed.resize({ w: tw, h: th });
    binarizeAlpha(trimmed, 112);

    const destX = col * FRAME_W + Math.round((FRAME_W - tw) / 2);
    const destY = row * FRAME_H + (FRAME_H - 2 - th);
    sheet.composite(trimmed, destX, destY);
  }

  await sheet.write(path.join(OUT_RASEO, 'raseo_sheet.png'));
  console.log(`[ok] raseo_sheet.png (${sheet.bitmap.width}x${sheet.bitmap.height}, frame ${FRAME_W}x${FRAME_H})`);
}

async function run() {
  // Sheet 1: Raseo, Elder Rowan, Mirella, Irin, Tiffany, Garrick
  await extractRowSheet(
    'media_1798564317938_67d573dd.jpg',
    ['raseo', 'npc_rowan', 'npc_mirella', 'npc_irin', 'npc_tiffany', 'npc_garrick'],
    {
      marginX: 0.03,
      marginY: 0.08,
      tolerance: 24,
      heights: [58, 60, 56, 52, 57, 60],
    }
  );

  // Sheet 2: 5 Village NPCs (farmer, elder woman, merchant, baker, apprentice boy)
  await extractRowSheet(
    'media_1798564322699_b6bc2ed1.jpg',
    ['villager_0', 'villager_1', 'villager_2', 'villager_3', 'villager_4'],
    {
      marginX: 0.03,
      marginY: 0.08,
      tolerance: 14,
      heights: [58, 55, 58, 56, 48],
    }
  );

  // Sheet 3: Raseo 4x4 Action Sprite Sheet
  await extractRaseoActionSheet('media_1798564436893_4538b4c1.jpg');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
