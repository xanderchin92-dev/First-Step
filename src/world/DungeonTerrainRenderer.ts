import Phaser from 'phaser';
import { DUNGEON_TILE, GeneratedDungeon } from './DungeonGenerator';
import { CollisionSystem } from '../engine/CollisionSystem';

function hash2d(x: number, y: number, seed = 4242): number {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x: number, y: number, scale: number, seed: number): number {
  const sx = x / scale;
  const sy = y / scale;
  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  const fx = sx - x0;
  const fy = sy - y0;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2d(x0, y0, seed);
  const b = hash2d(x0 + 1, y0, seed);
  const c = hash2d(x0, y0 + 1, seed);
  const d = hash2d(x0 + 1, y0 + 1, seed);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

export interface DungeonPropAnchor {
  texture: string;
  x: number;
  y: number;
  scale: number;
  originY?: number;
  flipX?: boolean;
  depthOffset?: number;
  /** Keeps flames / glowing mushrooms brighter; all other props get the dark cool-slate dungeon tint */
  bright?: boolean;
  shadowScale?: [number, number];
  collider?: { w: number; h: number; offsetY?: number };
  light?: { tone: 'torch' | 'cyan' | 'emerald'; scale: number; alpha: number; dy?: number };
}

export interface DungeonDecorAnchors {
  torches: Array<{ x: number; y: number }>;
  hangingVines: Array<{ x: number; y: number }>;
  floorAccents: Array<{ texture: string; x: number; y: number; scale: number; alpha?: number }>;
  wallAccents: DungeonPropAnchor[];
  roomProps: DungeonPropAnchor[];
  puddles: Array<{ x: number; y: number }>;
  bioMoss: Array<{ x: number; y: number }>;
  runes: Array<{ x: number; y: number; tone: 'cyan' | 'amber' }>;
}

/**
 * Bakes procedural dungeons into crisp 2.5D HD-2D terrain chunks (strict ctx.save/restore)
 * and discovers STRICT GRID- & ZONE-SNAPPED anchors for all 32 magenta-keyed Ruins & Forest assets:
 * - ZERO randomly spawned floating bridges, ZERO chasm pillars, ZERO scattered floor junk!
 * - Walls, corner walls, pillars & archways snap strictly to room perimeters and doorway thresholds.
 * - Braziers, gargoyles, sarcophagi, altars, fallen pillars, totems, mushroom stumps, wells, cages &
 *   weapon racks place ONLY in verified room walls, corners & landmark alcoves with clear walkways!
 */
export function buildDungeonTerrain(
  scene: Phaser.Scene,
  layout: GeneratedDungeon,
  collision: CollisionSystem
): DungeonDecorAnchors {
  const isDeepwood = layout.dungeonId === 'misty_deepwood';
  const seed = Math.floor(Math.random() * 99999);
  const { cols, rows, grid } = layout;

  const isWall = (tx: number, ty: number) => {
    if (tx < 0 || ty < 0 || tx >= cols || ty >= rows) return true;
    return grid[ty][tx] === 1;
  };

  // Register tight tile colliders for all solid chasm/cliff cells
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      if (grid[ty][tx] === 1) {
        collision.addSolid(tx * DUNGEON_TILE, ty * DUNGEON_TILE, DUNGEON_TILE, DUNGEON_TILE);
      }
    }
  }

  const chunkCols = 32;
  const texelsPerTile = DUNGEON_TILE / 2;
  const totalTexelH = rows * texelsPerTile;

  const bossCenters = layout.spawns.filter((s) => s.isElite).map((s) => ({ x: s.x, y: s.y }));

  // Purge any leftover chunk textures from previous dungeon runs
  for (let oldIdx = 0; oldIdx < 16; oldIdx++) {
    const oldKey = `dterrain_chunk_${oldIdx}`;
    if (scene.textures.exists(oldKey)) {
      scene.textures.remove(oldKey);
    }
  }

  let chunkIdx = 0;
  for (let startCol = 0; startCol < cols; startCol += chunkCols) {
    const endCol = Math.min(cols, startCol + chunkCols);
    const cw = (endCol - startCol) * texelsPerTile;
    const ch = totalTexelH;
    const key = `dterrain_chunk_${chunkIdx++}`;

    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d')!;
    ctx.save();
    ctx.globalAlpha = 1.0;
    ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;
    const img = ctx.createImageData(cw, ch);
    const data = img.data;

    for (let ly = 0; ly < ch; ly++) {
      const wy = ly * 2;
      const ty = Math.floor(wy / DUNGEON_TILE);
      const inTileY = wy - ty * DUNGEON_TILE;

      for (let lx = 0; lx < cw; lx++) {
        const wx = startCol * DUNGEON_TILE + lx * 2;
        const tx = Math.floor(wx / DUNGEON_TILE);
        const inTileX = wx - tx * DUNGEON_TILE;

        const nBig = smoothNoise(wx, wy, 72, seed + 11);
        const nMid = smoothNoise(wx, wy, 24, seed + 37);
        const speck = hash2d(lx + startCol * texelsPerTile, ly, seed + 79);

        let r = 14;
        let g = 24;
        let b = 34;

        if (isWall(tx, ty)) {
          const floorBelow = !isWall(tx, ty + 1);
          const floorAbove = !isWall(tx, ty - 1);
          const floorLeft = !isWall(tx - 1, ty);
          const floorRight = !isWall(tx + 1, ty);
          const adjacentFloor = floorBelow || floorAbove || floorLeft || floorRight;

          if (floorBelow) {
            // 2.5D LAYERED SUBTERRANEAN / ROOT CLIFF FACE facing south into the chamber
            if (inTileY < 8) {
              if (isDeepwood) {
                r = nMid > 0.5 ? 42 : 28;
                g = nMid > 0.5 ? 92 : 66;
                b = nMid > 0.5 ? 58 : 48;
              } else {
                r = nMid > 0.5 ? 58 : 44;
                g = nMid > 0.5 ? 92 : 64;
                b = nMid > 0.5 ? 74 : 62;
              }
              if (inTileY === 6 || inTileY === 7) {
                r -= 16;
                g -= 18;
                b -= 12;
              }
            } else {
              const row = Math.floor((inTileY - 8) / 8);
              const stag = (wx + row * 12) % 24;
              const locY = (inTileY - 8) % 8;
              const rockVar = hash2d(Math.floor((wx + row * 12) / 24), ty * 4 + row, seed + 201);
              if (stag < 2 || locY < 2) {
                r = isDeepwood ? 22 : 24;
                g = isDeepwood ? 32 : 33;
                b = isDeepwood ? 28 : 40;
              } else {
                const v = rockVar > 0.65 ? 10 : rockVar < 0.3 ? -10 : 0;
                if (isDeepwood) {
                  r = 58 + v;
                  g = 48 + v;
                  b = 42 + v;
                } else {
                  r = 58 + v;
                  g = 68 + v;
                  b = 76 + v;
                }
                if (locY === 2) {
                  r += 16;
                  g += 18;
                  b += 16;
                }
                if (nMid > 0.68 && inTileY < 22) {
                  r = isDeepwood ? 46 : 44;
                  g = isDeepwood ? 112 : 102;
                  b = isDeepwood ? 68 : 78;
                }
              }
            }
          } else if (adjacentFloor) {
            const rimDepth = floorAbove
              ? inTileY
              : floorLeft
                ? inTileX
                : floorRight
                  ? DUNGEON_TILE - inTileX
                  : 16;
            if (rimDepth < 10) {
              const fade = 1 - rimDepth / 10;
              r = Math.round(14 + (isDeepwood ? 26 : 32) * fade);
              g = Math.round(24 + (isDeepwood ? 44 : 38) * fade);
              b = Math.round(34 + (isDeepwood ? 34 : 44) * fade);
            } else {
              r = 9 + (nMid > 0.65 ? 5 : 0);
              g = 19 + (nMid > 0.65 ? 8 : 0);
              b = 29 + (nMid > 0.65 ? 10 : 0);
            }
          } else {
            const strata = Math.sin(wy * 0.045 + nBig * 3.5);
            r = isDeepwood ? 9 : 8;
            g = isDeepwood ? 24 : 17;
            b = isDeepwood ? 26 : 28;
            if (strata > 0.72) {
              r += 5;
              g += 9;
              b += 11;
            }
            if (speck > 0.992) {
              r = isDeepwood ? 95 : 70;
              g = isDeepwood ? 225 : 200;
              b = isDeepwood ? 160 : 215;
            }
          }
        } else {
          // === WALKABLE FLOOR ===
          let inBossShrine = false;
          for (const bc of bossCenters) {
            if (Math.hypot(wx - bc.x, wy - bc.y) < 108) {
              inBossShrine = true;
              break;
            }
          }

          if (isDeepwood) {
            r = 36;
            g = 68;
            b = 56;
            if (nBig > 0.58) {
              r = 46;
              g = 88;
              b = 64;
            } else if (nBig < 0.34) {
              r = 48;
              g = 46;
              b = 42;
            }
            const rootWave = Math.abs(
              Math.sin(wx * 0.025 + nBig * 4.2) + Math.cos(wy * 0.028 + nMid * 2.5)
            );
            if (rootWave < 0.14 && !inBossShrine) {
              r = 76;
              g = 56;
              b = 42;
              if (rootWave < 0.05) {
                r += 18;
                g += 14;
                b += 10;
              }
            }
            if (inBossShrine && nMid > 0.38) {
              const cy = Math.floor(wy / 16);
              const sx = (wx + (cy % 2) * 9) % 18;
              const sy = wy % 16;
              if (sx > 1 && sy > 1) {
                r = 64;
                g = 86;
                b = 76;
                if (sy === 2) {
                  r += 16;
                  g += 18;
                  b += 12;
                }
              }
            }
          } else {
            const cellY = Math.floor(wy / 18);
            const stagOff = (cellY % 2) * 11 + Math.floor(hash2d(0, cellY, seed + 5) * 6);
            const cellX = Math.floor((wx + stagOff) / 22);
            const sx = (wx + stagOff) % 22;
            const sy = wy % 18;
            const stoneSeed = hash2d(cellX, cellY, seed + 409);
            const toneSeed = hash2d(cellX, cellY, seed + 811);

            const isDirtPatch = !inBossShrine && nBig < 0.22 && nMid < 0.44;
            const isMossPatch = nBig > 0.6 && nMid > 0.44;

            if (isDirtPatch) {
              r = 68;
              g = 62;
              b = 54;
              if (nMid > 0.4) {
                r += 12;
                g += 11;
                b += 8;
              }
            } else {
              const isMortar = sx < 2 || sy < 2;
              const isCrack =
                stoneSeed > 0.56 &&
                Math.abs(sx - sy - Math.floor((stoneSeed - 0.56) * 20)) < 1.35 &&
                sx > 4 &&
                sx < 18;

              if (isMortar || isCrack) {
                const mossyCrevice = isMossPatch || toneSeed > 0.64;
                r = mossyCrevice ? 42 : 38;
                g = mossyCrevice ? 84 : 44;
                b = mossyCrevice ? 56 : 50;
              } else {
                const warmShift = toneSeed > 0.65 ? 14 : toneSeed < 0.32 ? -8 : 2;
                const coolShift = toneSeed < 0.32 ? 8 : -4;
                const tone = stoneSeed > 0.7 ? 12 : stoneSeed < 0.3 ? -10 : 0;
                r = (inBossShrine ? 96 : 84) + tone + warmShift;
                g = (inBossShrine ? 100 : 90) + tone + Math.round(warmShift * 0.7);
                b = (inBossShrine ? 96 : 86) + tone + coolShift;

                if (sy === 2 || sx === 20) {
                  r += 22;
                  g += 21;
                  b += 16;
                } else if (sy === 16 || sx === 2) {
                  r -= 16;
                  g -= 15;
                  b -= 13;
                }
              }

              if (isMossPatch) {
                r = Math.round(r * 0.42 + 54 * 0.58);
                g = Math.round(g * 0.42 + 116 * 0.58);
                b = Math.round(b * 0.42 + 68 * 0.58);
              }
            }
          }

          if (speck > 0.91) {
            r += 9;
            g += 10;
            b += 9;
          } else if (speck < 0.08) {
            r -= 8;
            g -= 8;
            b -= 7;
          }

          if (isWall(tx, ty - 1) && inTileY < 18) {
            const ao = 1 - inTileY / 18;
            r = Math.round(r * (1 - 0.46 * ao));
            g = Math.round(g * (1 - 0.44 * ao));
            b = Math.round(b * (1 - 0.34 * ao));
          }
          if (isWall(tx - 1, ty) && inTileX < 10) {
            const ao = 1 - inTileX / 10;
            r = Math.round(r * (1 - 0.28 * ao));
            g = Math.round(g * (1 - 0.26 * ao));
            b = Math.round(b * (1 - 0.18 * ao));
          }
          if (isWall(tx + 1, ty) && inTileX > DUNGEON_TILE - 10) {
            const ao = (inTileX - (DUNGEON_TILE - 10)) / 10;
            r = Math.round(r * (1 - 0.28 * ao));
            g = Math.round(g * (1 - 0.26 * ao));
            b = Math.round(b * (1 - 0.18 * ao));
          }
          if (isWall(tx, ty + 1) && inTileY > DUNGEON_TILE - 8) {
            r = Math.round(r * 0.72);
            g = Math.round(g * 0.75);
            b = Math.round(b * 0.8);
          }
        }

        const idx = (ly * cw + lx) * 4;
        data[idx] = Math.max(0, Math.min(255, r));
        data[idx + 1] = Math.max(0, Math.min(255, g));
        data[idx + 2] = Math.max(0, Math.min(255, b));
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
    ctx.restore();
    scene.textures.addCanvas(key, canvas);
    const chunkImg = scene.add.image(startCol * DUNGEON_TILE, 0, key);
    chunkImg.setOrigin(0, 0);
    chunkImg.setScale(2);
    chunkImg.setDepth(-100);
  }

  // === STRICT GRID- & ZONE-SNAPPED ANCHOR PLACEMENT (ZERO RANDOM BRIDGES OR CHASM JUNK!) ===
  const anchors: DungeonDecorAnchors = {
    torches: [],
    hangingVines: [],
    floorAccents: [],
    wallAccents: [],
    roomProps: [],
    puddles: [],
    bioMoss: [],
    runes: [],
  };

  const nearBarrier = (tx: number, ty: number) =>
    layout.barriers.some(
      (b) => Math.abs(tx - b.tileX) <= 2 && ty >= b.yStart - 2 && ty <= b.yEnd + 2
    );

  // Reserved positions (spawn, exit, chests, gather nodes, elite spawns) so NO solid prop ever overlaps them!
  const reserved: Array<{ x: number; y: number; r: number }> = [
    { x: layout.spawnX, y: layout.spawnY, r: 88 },
    { x: layout.spawnX - 36, y: layout.spawnY, r: 84 },
    { x: layout.exitPortal.x, y: layout.exitPortal.y, r: 96 },
    ...layout.chests.map((c) => ({ x: c.x, y: c.y, r: 58 })),
    ...layout.nodes.map((n) => ({ x: n.x, y: n.y, r: 44 })),
    ...layout.spawns.filter((s) => s.isElite).map((s) => ({ x: s.x, y: s.y, r: 74 })),
  ];

  const isSpotClear = (wx: number, wy: number, minDist = 48): boolean => {
    for (const rv of reserved) {
      if (Math.hypot(wx - rv.x, wy - rv.y) < Math.max(rv.r, minDist)) return false;
    }
    return true;
  };

  const reserveSpot = (wx: number, wy: number, r = 52) => {
    reserved.push({ x: wx, y: wy, r });
  };

  // 1. Straight top-down dungeon: NO isometric floor tiles / diagonal walls / corner walls / archways.
  //    Only wall torches & hanging vines on straight interior north walls + a few standalone landmark props.
  const TILE = DUNGEON_TILE;

  for (const r of layout.rooms) {
    const northWallY = r.y - 1;
    if (northWallY >= 1) {
      for (let tx = r.x + 1; tx <= r.x + r.w - 2; tx++) {
        if (
          !isWall(tx, northWallY) ||
          !isWall(tx - 1, northWallY) ||
          !isWall(tx + 1, northWallY) ||
          isWall(tx, r.y) ||
          nearBarrier(tx, northWallY)
        ) {
          continue;
        }
        const wx = (tx + 0.5) * TILE;
        const rel = tx - r.x;
        if (!isDeepwood && rel % 4 === 1) {
          anchors.torches.push({ x: wx, y: (northWallY + 0.78) * TILE });
        } else if (rel % 4 === 3) {
          anchors.hangingVines.push({ x: wx, y: (northWallY + 0.95) * TILE });
        }
      }
    }

    if (r.role === 'boss') {
      anchors.runes.push({
        x: (r.cx + 0.5) * TILE,
        y: (r.cy + 0.5) * TILE,
        tone: isDeepwood ? 'amber' : 'cyan',
      });
    }

    if (r.role === 'entry' || r.role === 'exit') continue;

    // Candidate slots: ONLY flat floor tiles tucked against a straight north wall (top corners / top center)
    const slotY = (r.y + 1.0) * TILE;
    const slotOk = (tx: number): boolean => {
      if (tx < r.x || tx >= r.x + r.w) return false;
      if (isWall(tx, r.y) || isWall(tx, r.y + 1)) return false;
      if (!isWall(tx, r.y - 1)) return false; // must sit directly under a solid wall
      if (isWall(tx - 1, r.y - 1) && isWall(tx + 1, r.y - 1)) {
        /* straight wall run */
      } else if (tx !== r.x && tx !== r.x + r.w - 1) {
        return false; // never beside a doorway opening
      }
      if (nearBarrier(tx, r.y)) return false;
      return isSpotClear((tx + 0.5) * TILE, slotY, 52);
    };

    const leftTx = r.x;
    const rightTx = r.x + r.w - 1;
    const centerTx = r.cx;
    const hRoom = hash2d(r.x, r.y, seed + 911);

    const cornerLight = (tx: number, flip: boolean): DungeonPropAnchor =>
      isDeepwood
        ? {
            texture: 'd2_mushroom_stump',
            x: (tx + 0.5) * TILE,
            y: slotY,
            scale: 0.3,
            flipX: flip,
            bright: true,
            shadowScale: [0.54, 0.32],
            collider: { w: 26, h: 14, offsetY: -6 },
            light: { tone: hRoom > 0.5 ? 'emerald' : 'cyan', scale: 0.95, alpha: 0.4, dy: -20 },
          }
        : {
            texture: 'd1_brazier',
            x: (tx + 0.5) * TILE,
            y: slotY,
            scale: 0.3,
            flipX: flip,
            bright: true,
            shadowScale: [0.44, 0.28],
            collider: { w: 18, h: 14, offsetY: -6 },
            light: { tone: 'torch', scale: 1.0, alpha: 0.44, dy: -26 },
          };

    const centerLandmark = (idx: number): DungeonPropAnchor => {
      const x = (centerTx + 0.5) * TILE;
      if (isDeepwood) {
        const list: DungeonPropAnchor[] = [
          {
            texture: 'd2_well',
            x,
            y: slotY,
            scale: 0.32,
            shadowScale: [0.62, 0.36],
            collider: { w: 32, h: 16, offsetY: -6 },
          },
          {
            texture: 'd2_totem',
            x,
            y: slotY,
            scale: 0.32,
            shadowScale: [0.5, 0.32],
            collider: { w: 22, h: 14, offsetY: -6 },
            light: { tone: 'emerald', scale: 0.8, alpha: 0.3, dy: -24 },
          },
        ];
        return list[idx % list.length];
      }
      const list: DungeonPropAnchor[] = [
        {
          texture: 'd1_sarcophagus',
          x,
          y: slotY,
          scale: 0.32,
          shadowScale: [0.62, 0.36],
          collider: { w: 34, h: 16, offsetY: -6 },
        },
        {
          texture: 'd1_gargoyle',
          x,
          y: slotY,
          scale: 0.32,
          shadowScale: [0.5, 0.32],
          collider: { w: 24, h: 14, offsetY: -6 },
        },
        {
          texture: 'd1_altar',
          x,
          y: slotY,
          scale: 0.32,
          shadowScale: [0.6, 0.34],
          collider: { w: 34, h: 16, offsetY: -6 },
          light: { tone: 'torch', scale: 0.75, alpha: 0.26, dy: -20 },
        },
      ];
      return list[idx % list.length];
    };

    if (r.role === 'boss') {
      // Boss sanctum: 2 flanking guardians (gargoyles / antler totems) + 1 center altar / mushroom stump = 3 landmarks
      const guardian = (tx: number, flip: boolean): DungeonPropAnchor => ({
        texture: isDeepwood ? 'd2_totem' : 'd1_gargoyle',
        x: (tx + 0.5) * TILE,
        y: slotY,
        scale: 0.32,
        flipX: flip,
        shadowScale: [0.5, 0.32],
        collider: { w: 24, h: 14, offsetY: -6 },
        light: isDeepwood ? { tone: 'emerald', scale: 0.8, alpha: 0.3, dy: -24 } : undefined,
      });
      if (slotOk(leftTx)) {
        reserveSpot((leftTx + 0.5) * TILE, slotY, 48);
        anchors.roomProps.push(guardian(leftTx, false));
      }
      if (slotOk(rightTx)) {
        reserveSpot((rightTx + 0.5) * TILE, slotY, 48);
        anchors.roomProps.push(guardian(rightTx, true));
      }
      if (slotOk(centerTx)) {
        reserveSpot((centerTx + 0.5) * TILE, slotY, 52);
        anchors.roomProps.push(
          isDeepwood
            ? {
                texture: 'd2_mushroom_stump',
                x: (centerTx + 0.5) * TILE,
                y: slotY,
                scale: 0.3,
                bright: true,
                shadowScale: [0.6, 0.36],
                collider: { w: 30, h: 14, offsetY: -6 },
                light: { tone: 'cyan', scale: 1.0, alpha: 0.4, dy: -20 },
              }
            : {
                texture: 'd1_altar',
                x: (centerTx + 0.5) * TILE,
                y: slotY,
                scale: 0.32,
                shadowScale: [0.6, 0.34],
                collider: { w: 34, h: 16, offsetY: -6 },
                light: { tone: 'torch', scale: 0.8, alpha: 0.3, dy: -20 },
              }
        );
      }
      continue;
    }

    // Regular rooms: strictly 1-3 landmarks to keep combat space clean
    let placed = 0;
    if (r.sizeClass === 'big' || r.sizeClass === 'medium') {
      if (slotOk(leftTx)) {
        reserveSpot((leftTx + 0.5) * TILE, slotY, 48);
        anchors.roomProps.push(cornerLight(leftTx, false));
        placed++;
      }
      if (r.sizeClass === 'big' && slotOk(rightTx)) {
        reserveSpot((rightTx + 0.5) * TILE, slotY, 48);
        anchors.roomProps.push(cornerLight(rightTx, true));
        placed++;
      }
      if (placed < 3 && slotOk(centerTx)) {
        reserveSpot((centerTx + 0.5) * TILE, slotY, 52);
        anchors.roomProps.push(centerLandmark(Math.floor(hRoom * 7)));
        placed++;
      }
    } else if (slotOk(leftTx)) {
      reserveSpot((leftTx + 0.5) * TILE, slotY, 48);
      anchors.roomProps.push(cornerLight(leftTx, false));
    }

    if (r.sizeClass === 'big' && hRoom > 0.6) {
      anchors.puddles.push({ x: (r.cx + 0.5) * TILE + 28, y: (r.cy + 0.5) * TILE + 20 });
    } else if (isDeepwood && hRoom < 0.35) {
      anchors.bioMoss.push({ x: (r.cx + 0.5) * TILE - 24, y: (r.cy + 0.5) * TILE + 16 });
    }
  }

  return anchors;
}
