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

export interface DungeonDecorAnchors {
  torches: Array<{ x: number; y: number }>;
  hangingVines: Array<{ x: number; y: number }>;
  pillars: Array<{ x: number; y: number; tall: boolean }>;
  rubble: Array<{ x: number; y: number }>;
  urns: Array<{ x: number; y: number }>;
  barrels: Array<{ x: number; y: number }>;
  manaOrbs: Array<{ x: number; y: number }>;
  coinPiles: Array<{ x: number; y: number }>;
  cliffBlocks: Array<{ x: number; y: number }>;
  mushrooms: Array<{ x: number; y: number; tone: 'cyan' | 'emerald' }>;
  bioMoss: Array<{ x: number; y: number }>;
  puddles: Array<{ x: number; y: number }>;
  runes: Array<{ x: number; y: number; tone: 'cyan' | 'amber' }>;
  arches: Array<{ x: number; y: number }>;
  bridges: Array<{ x: number; y: number }>;
  stairs: Array<{ x: number; y: number }>;
}

/**
 * Bakes an entire procedural dungeon into continuous 16-bit HD-2D terrain chunks
 * (2px crisp pixel-art texels scaled 2x nearest-neighbor) themed per dungeon:
 * - Mossveil Ruins: irregular cracked stone flagstones blended with damp dirt, creeping moss,
 *   dark abyssal chasm edges, layered 3D rocky subterranean cliff walls, and carved boss shrines.
 * - Misty Emerald Deepwood: twilight mossy woodland floor woven with gnarled ancient roots,
 *   bioluminescent spore beds, shadowy forest ravines, and towering root-laced cliff ledges.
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
        collision.addSolid(
          tx * DUNGEON_TILE,
          ty * DUNGEON_TILE,
          DUNGEON_TILE,
          DUNGEON_TILE
        );
      }
    }
  }

  // Bake horizontal chunks (max 512 texels = 1024px wide per chunk) with reusable keys so GPU textures never leak!
  const chunkCols = 32; // 32 * 16 = 512 texels wide
  const texelsPerTile = DUNGEON_TILE / 2; // 16 crisp texels per 32px tile
  const totalTexelH = rows * texelsPerTile;

  // Identify hidden boss sanctum positions for raised carved shrine masonry
  const bossCenters = layout.spawns
    .filter((s) => s.isElite)
    .map((s) => ({ x: s.x, y: s.y }));

  // Purge any leftover chunk textures from previous dungeon runs
  for (let oldIdx = 0; oldIdx < 12; oldIdx++) {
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
            // 2.5D LAYERED ROCKY SUBTERRANEAN CLIFF FACE facing south into the chamber!
            if (inTileY < 8) {
              // Overhanging mossy / root cliff lip at top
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
              // Stratified 3D rocky cliff masonry + vertical rock cracks
              const row = Math.floor((inTileY - 8) / 8);
              const stag = (wx + row * 12) % 24;
              const locY = (inTileY - 8) % 8;
              const rockVar = hash2d(Math.floor((wx + row * 12) / 24), ty * 4 + row, seed + 201);
              if (stag < 2 || locY < 2) {
                // Dark crevice mortar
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
                // Subtle cool teal/gold rim bevel along upper edge of rock ledges
                if (locY === 2) {
                  r += 16;
                  g += 18;
                  b += 16;
                }
                // Creeping hanging moss patches along rock wall
                if (nMid > 0.68 && inTileY < 22) {
                  r = isDeepwood ? 46 : 44;
                  g = isDeepwood ? 112 : 102;
                  b = isDeepwood ? 68 : 78;
                }
              }
            }
          } else if (adjacentFloor) {
            // Sunken chasm cliff rim / gnarled root border along East/West/South edge
            const rimDepth = floorAbove
              ? inTileY
              : floorLeft
                ? inTileX
                : floorRight
                  ? DUNGEON_TILE - inTileX
                  : 16;
            if (rimDepth < 10) {
              // Dark carved cliff rim dropping into the chasm
              const fade = 1 - rimDepth / 10;
              r = Math.round(14 + (isDeepwood ? 26 : 32) * fade);
              g = Math.round(24 + (isDeepwood ? 44 : 38) * fade);
              b = Math.round(34 + (isDeepwood ? 34 : 44) * fade);
            } else {
              // Deep abyssal teal-indigo subterranean chasm
              r = 9 + (nMid > 0.65 ? 5 : 0);
              g = 19 + (nMid > 0.65 ? 8 : 0);
              b = 29 + (nMid > 0.65 ? 10 : 0);
            }
          } else {
            // Deep Abyssal Subterranean Chasm / Twilight Canopy Void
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
              // Tiny distant glowing cavern mineral / forest firefly depth glint
              r = isDeepwood ? 95 : 70;
              g = isDeepwood ? 225 : 200;
              b = isDeepwood ? 160 : 215;
            }
          }
        } else {
          // === WALKABLE FLOOR ===
          // Check proximity to Boss Shrine raised stone arena
          let inBossShrine = false;
          for (const bc of bossCenters) {
            if (Math.hypot(wx - bc.x, wy - bc.y) < 108) {
              inBossShrine = true;
              break;
            }
          }

          if (isDeepwood) {
            // MISTY EMERALD DEEPWOOD: twilight mossy loam, gnarled surface roots & glowing spores
            r = 36;
            g = 68;
            b = 56;
            if (nBig > 0.58) {
              // Rich emerald moss carpet
              r = 46;
              g = 88;
              b = 64;
            } else if (nBig < 0.34) {
              // Dark damp woodland loam soil
              r = 48;
              g = 46;
              b = 42;
            }
            // Gnarled winding ancient roots embedded in the forest floor
            const rootWave = Math.abs(Math.sin(wx * 0.025 + nBig * 4.2) + Math.cos(wy * 0.028 + nMid * 2.5));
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
            // Raised ancient mossy stones inside Elder Bramble Stag's sanctum
            if (inBossShrine && nMid > 0.38) {
              const cx = Math.floor(wx / 18);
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
            // MOSSVEIL RUINS: multi-toned, cracked mossy stone flagstones with 3D depth, vine overgrowth & rubble!
            const cellY = Math.floor(wy / 18);
            const stagOff = (cellY % 2) * 11 + Math.floor(hash2d(0, cellY, seed + 5) * 6);
            const cellX = Math.floor((wx + stagOff) / 22);
            const sx = (wx + stagOff) % 22;
            const sy = wy % 18;
            const stoneSeed = hash2d(cellX, cellY, seed + 409);
            const toneSeed = hash2d(cellX, cellY, seed + 811);

            // Organic dirt & moss seams breaking up stone uniformity
            const isDirtPatch = !inBossShrine && nBig < 0.22 && nMid < 0.44;
            const isMossPatch = nBig > 0.60 && nMid > 0.44;

            if (isDirtPatch) {
              // Damp subterranean soil & gravel rubble
              r = 68;
              g = 62;
              b = 54;
              if (nMid > 0.4) {
                r += 12;
                g += 11;
                b += 8;
              }
            } else {
              // Cracked irregular multi-toned stone flagstones
              const isMortar = sx < 2 || sy < 2;
              const isCrack =
                stoneSeed > 0.56 &&
                Math.abs(sx - sy - Math.floor((stoneSeed - 0.56) * 20)) < 1.35 &&
                sx > 4 &&
                sx < 18;

              if (isMortar || isCrack) {
                // Deep mossy mortar crevices & creeping vine cracks
                const mossyCrevice = isMossPatch || toneSeed > 0.64;
                r = mossyCrevice ? 42 : 38;
                g = mossyCrevice ? 84 : 44;
                b = mossyCrevice ? 56 : 50;
              } else {
                // Multi-toned warm sandstone, weathered olive-slate & cool ruin limestone
                const warmShift = toneSeed > 0.65 ? 14 : toneSeed < 0.32 ? -8 : 2;
                const coolShift = toneSeed < 0.32 ? 8 : -4;
                const tone = stoneSeed > 0.7 ? 12 : stoneSeed < 0.3 ? -10 : 0;
                r = (inBossShrine ? 96 : 84) + tone + warmShift;
                g = (inBossShrine ? 100 : 90) + tone + Math.round(warmShift * 0.7);
                b = (inBossShrine ? 96 : 86) + tone + coolShift;

                // Crisp top-right sunlit/torched bevel + bottom-left stone depth shadow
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
                // Rich layered moss & vine overgrowth creeping over flagstones
                r = Math.round(r * 0.42 + 54 * 0.58);
                g = Math.round(g * 0.42 + 116 * 0.58);
                b = Math.round(b * 0.42 + 68 * 0.58);
              }
            }
          }

          // Subtle micro-speckle weathering
          if (speck > 0.91) {
            r += 9;
            g += 10;
            b += 9;
          } else if (speck < 0.08) {
            r -= 8;
            g -= 8;
            b -= 7;
          }

          // 2.5D AMBIENT OCCLUSION SHADOWS cast onto floor from adjacent north cliff walls & chasm edges!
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
          // Chasm drop lip along southern edge above abyss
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
    scene.textures.addCanvas(key, canvas);
    const chunkImg = scene.add.image(startCol * DUNGEON_TILE, 0, key);
    chunkImg.setOrigin(0, 0);
    chunkImg.setScale(2);
    chunkImg.setDepth(-100);
  }

  // === DISCOVER STRICT GRID-ALIGNED STORYTELLING PROP ANCHORS (Clean, 50% less clutter!) ===
  const anchors: DungeonDecorAnchors = {
    torches: [],
    hangingVines: [],
    pillars: [],
    rubble: [],
    urns: [],
    barrels: [],
    manaOrbs: [],
    coinPiles: [],
    cliffBlocks: [],
    mushrooms: [],
    bioMoss: [],
    puddles: [],
    runes: [],
    arches: [],
    bridges: [],
    stairs: [],
  };

  // Precompute barrier column ranges so NO torches, pillars, or props ever overlap barrier gates!
  const nearBarrier = (tx: number, ty: number) =>
    layout.barriers.some(
      (b) => Math.abs(tx - b.tileX) <= 2 && ty >= b.yStart - 2 && ty <= b.yEnd + 2
    );

  // 1. Wall torches & hanging vines ONLY on straight interior north walls (solid left & right, floor directly below!)
  for (let ty = 1; ty < rows - 2; ty++) {
    for (let tx = 2; tx < cols - 2; tx++) {
      if (
        isWall(tx, ty) &&
        !isWall(tx, ty + 1) &&
        isWall(tx - 1, ty) &&
        isWall(tx + 1, ty) &&
        !nearBarrier(tx, ty)
      ) {
        const wx = (tx + 0.5) * DUNGEON_TILE;
        const wy = (ty + 0.8) * DUNGEON_TILE;
        const h = hash2d(tx, ty, seed + 501);
        if (tx % 6 === 2 && h > 0.25) {
          anchors.torches.push({ x: wx, y: wy });
        } else if (h > 0.72) {
          anchors.hangingVines.push({ x: wx, y: wy + 8 });
        }
      }
    }
  }

  // 2. Strictly place pillars ONLY on valid solid interior 2x2 stone outcrops,
  //    and place breakables/decor ONLY on designated safe border/corner floor tiles (50% less clutter!)
  for (let ty = 2; ty < rows - 2; ty++) {
    for (let tx = 2; tx < cols - 2; tx++) {
      const wx = (tx + 0.5) * DUNGEON_TILE;
      const wy = (ty + 0.5) * DUNGEON_TILE;
      const h = hash2d(tx, ty, seed + 733);
      if (nearBarrier(tx, ty)) continue;

      // Interior isolated 2x2 solid rock outcrops -> crown cleanly with crumbling carved stone pillar!
      if (
        isWall(tx, ty) &&
        isWall(tx + 1, ty) &&
        isWall(tx, ty + 1) &&
        isWall(tx + 1, ty + 1) &&
        !isWall(tx - 1, ty) &&
        !isWall(tx, ty - 1) &&
        !isWall(tx + 2, ty) &&
        !isWall(tx, ty + 2)
      ) {
        anchors.pillars.push({
          x: (tx + 1) * DUNGEON_TILE,
          y: (ty + 1.45) * DUNGEON_TILE,
          tall: h > 0.45,
        });
      }

      if (!isWall(tx, ty)) {
        // Ensure tile is NOT a narrow 1-tile bridge/chokepoint (needs at least 2 adjacent walkable neighbors)
        const openNeighbors =
          (!isWall(tx - 1, ty) ? 1 : 0) +
          (!isWall(tx + 1, ty) ? 1 : 0) +
          (!isWall(tx, ty - 1) ? 1 : 0) +
          (!isWall(tx, ty + 1) ? 1 : 0);
        if (openNeighbors < 2) continue;

        const nearWall = isWall(tx, ty - 1) || isWall(tx - 1, ty) || isWall(tx + 1, ty);
        const isSafeCorner =
          openNeighbors >= 2 &&
          ((isWall(tx, ty - 1) && (isWall(tx - 1, ty) || isWall(tx + 1, ty))) ||
            (isWall(tx, ty + 1) && (isWall(tx - 1, ty) || isWall(tx + 1, ty))));
        const allOpenAround = openNeighbors === 4;
        const nearSpawn = Math.hypot(wx - layout.spawnX, wy - layout.spawnY) < 88;
        if (nearSpawn) continue;

        // Inset corner pickup coords slightly toward room center so coins/orbs NEVER clip into walls!
        const insetX = wx + (isWall(tx - 1, ty) ? 8 : isWall(tx + 1, ty) ? -8 : 0);
        const insetY = wy + (isWall(tx, ty - 1) ? 8 : isWall(tx, ty + 1) ? -8 : 0);

        if (isSafeCorner && h > 0.80) {
          anchors.barrels.push({ x: insetX, y: insetY });
        } else if (isSafeCorner && h < 0.11) {
          anchors.coinPiles.push({ x: insetX, y: insetY });
        } else if (isSafeCorner && h >= 0.11 && h < 0.19) {
          anchors.manaOrbs.push({ x: insetX, y: insetY });
        } else if (nearWall && !isWall(tx, ty + 1) && h > 0.88) {
          anchors.urns.push({ x: insetX, y: insetY });
        } else if (nearWall && !isWall(tx, ty + 1) && h > 0.80 && h <= 0.86) {
          anchors.mushrooms.push({
            x: insetX,
            y: insetY,
            tone: isDeepwood ? (h > 0.83 ? 'emerald' : 'cyan') : 'cyan',
          });
        } else if (nearWall && !isWall(tx, ty + 1) && h < 0.06) {
          anchors.rubble.push({ x: insetX, y: insetY });
        } else if (allOpenAround && h > 0.968) {
          anchors.puddles.push({ x: wx, y: wy });
        } else if (allOpenAround && h < 0.018) {
          anchors.bioMoss.push({ x: wx, y: wy });
        } else if (allOpenAround && h > 0.494 && h < 0.502) {
          anchors.runes.push({ x: wx, y: wy, tone: isDeepwood ? 'amber' : 'cyan' });
        }
      }
    }
  }

  // 3. Boss room framing: glowing center rune + flanking wall torches (NO sideways arches or floating chasm stairs!)
  for (const bc of bossCenters) {
    anchors.runes.push({ x: bc.x, y: bc.y, tone: isDeepwood ? 'amber' : 'cyan' });
  }

  for (const r of layout.rooms) {
    if (r.role === 'treasure') {
      const bridgeTy = r.cy < rows * 0.5 ? r.y + r.h + 1 : r.y - 1;
      if (bridgeTy > 1 && bridgeTy < rows - 2 && !isWall(r.cx, bridgeTy)) {
        anchors.bridges.push({ x: (r.cx + 0.5) * DUNGEON_TILE, y: (bridgeTy + 0.5) * DUNGEON_TILE });
      }
    } else if (r.role === 'boss') {
      // Place clean flanking torches on the north wall of hidden boss rooms
      const northWallY = Math.max(1, r.y - 1);
      if (isWall(r.x + 1, northWallY)) {
        anchors.torches.push({
          x: (r.x + 1.5) * DUNGEON_TILE,
          y: (northWallY + 0.8) * DUNGEON_TILE,
        });
      }
      if (isWall(r.x + r.w - 2, northWallY)) {
        anchors.torches.push({
          x: (r.x + r.w - 1.5) * DUNGEON_TILE,
          y: (northWallY + 0.8) * DUNGEON_TILE,
        });
      }
    }
  }

  return anchors;
}
