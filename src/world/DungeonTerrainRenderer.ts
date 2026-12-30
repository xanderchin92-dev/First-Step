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
  for (let oldIdx = 0; oldIdx < 8; oldIdx++) {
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
            // MOSSVEIL RUINS: irregular cracked weathered flagstones blended with damp dirt & moss!
            const cellY = Math.floor(wy / 18);
            const stagOff = (cellY % 2) * 11 + Math.floor(hash2d(0, cellY, seed + 5) * 6);
            const cellX = Math.floor((wx + stagOff) / 22);
            const sx = (wx + stagOff) % 22;
            const sy = wy % 18;
            const stoneSeed = hash2d(cellX, cellY, seed + 409);

            // Organic dirt & moss seams breaking up stone uniformity (cracked flagstones lead ~75%)
            const isDirtPatch = !inBossShrine && nBig < 0.23 && nMid < 0.44;
            const isMossPatch = nBig > 0.64 && nMid > 0.46;

            if (isDirtPatch) {
              // Damp subterranean soil & gravel
              r = 66;
              g = 62;
              b = 58;
              if (nMid > 0.4) {
                r += 10;
                g += 9;
                b += 7;
              }
            } else {
              // Cracked irregular weathered stone flagstones
              const isMortar = sx < 2 || sy < 2;
              const isCrack =
                stoneSeed > 0.62 &&
                Math.abs(sx - sy - Math.floor((stoneSeed - 0.62) * 20)) < 1.2 &&
                sx > 5 &&
                sx < 16;

              if (isMortar || isCrack) {
                // Dark mossy mortar & stone fissure
                r = isMossPatch ? 40 : 46;
                g = isMossPatch ? 74 : 54;
                b = isMossPatch ? 60 : 60;
              } else {
                const tone = stoneSeed > 0.7 ? 10 : stoneSeed < 0.3 ? -9 : 0;
                // Cool ancient slate-stone with warm weathered undertone
                r = (inBossShrine ? 88 : 78) + tone;
                g = (inBossShrine ? 96 : 86) + tone;
                b = (inBossShrine ? 102 : 90) + tone;

                // Subtle top-right rim bevel on each stone slab
                if (sy === 2 || sx === 20) {
                  r += 16;
                  g += 17;
                  b += 15;
                } else if (sy === 16 || sx === 2) {
                  r -= 12;
                  g -= 12;
                  b -= 10;
                }
              }

              if (isMossPatch) {
                // Soft emerald & bioluminescent moss creeping across flagstones
                r = Math.round(r * 0.45 + 48 * 0.55);
                g = Math.round(g * 0.45 + 104 * 0.55);
                b = Math.round(b * 0.45 + 78 * 0.55);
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

  // === DISCOVER PROCEDURAL STORYTELLING PROP ANCHORS ===
  const anchors: DungeonDecorAnchors = {
    torches: [],
    hangingVines: [],
    pillars: [],
    rubble: [],
    urns: [],
    mushrooms: [],
    bioMoss: [],
    puddles: [],
    runes: [],
    arches: [],
    bridges: [],
    stairs: [],
  };

  // 1. Scan north cliff walls for flickering wall torches & hanging cave vines
  for (let ty = 1; ty < rows - 2; ty++) {
    for (let tx = 2; tx < cols - 2; tx++) {
      if (isWall(tx, ty) && !isWall(tx, ty + 1)) {
        const wx = (tx + 0.5) * DUNGEON_TILE;
        const wy = (ty + 0.8) * DUNGEON_TILE;
        const h = hash2d(tx, ty, seed + 501);
        if (tx % 4 === 2 && h > 0.18) {
          anchors.torches.push({ x: wx, y: wy });
        } else if (h > 0.56) {
          anchors.hangingVines.push({ x: wx, y: wy + 8 });
        }
      }
    }
  }

  // 2. Place broken stone pillars on interior 2x2 obstacle outcrops & rubble/urns beside walls
  for (let ty = 2; ty < rows - 2; ty++) {
    for (let tx = 2; tx < cols - 2; tx++) {
      const wx = (tx + 0.5) * DUNGEON_TILE;
      const wy = (ty + 0.5) * DUNGEON_TILE;
      const h = hash2d(tx, ty, seed + 733);

      // Interior isolated pillar rock blocks -> crown with mossy broken stone pillars!
      if (
        isWall(tx, ty) &&
        !isWall(tx - 1, ty) &&
        !isWall(tx, ty - 1) &&
        isWall(tx + 1, ty) &&
        isWall(tx, ty + 1)
      ) {
        anchors.pillars.push({
          x: (tx + 1) * DUNGEON_TILE,
          y: (ty + 1.4) * DUNGEON_TILE,
          tall: h > 0.4,
        });
      }

      if (!isWall(tx, ty)) {
        const nearWall = isWall(tx, ty - 1) || isWall(tx - 1, ty) || isWall(tx + 1, ty);
        const nearSpawn = Math.hypot(wx - layout.spawnX, wy - layout.spawnY) < 75;
        if (nearSpawn) continue;

        if (nearWall && h > 0.78) {
          anchors.urns.push({ x: wx, y: wy });
        } else if (nearWall && h > 0.60 && h <= 0.74) {
          anchors.mushrooms.push({
            x: wx,
            y: wy,
            tone: isDeepwood ? (h > 0.67 ? 'emerald' : 'cyan') : 'cyan',
          });
        } else if (nearWall && h < 0.13) {
          anchors.rubble.push({ x: wx, y: wy });
        } else if (!nearWall && h > 0.93) {
          anchors.puddles.push({ x: wx, y: wy });
        } else if (!nearWall && h < 0.04) {
          anchors.bioMoss.push({ x: wx, y: wy });
        } else if (!nearWall && h > 0.48 && h < 0.502) {
          anchors.runes.push({ x: wx, y: wy, tone: isDeepwood ? 'amber' : 'cyan' });
        }
      }
    }
  }

  // 3. Place Ancient Archways & Carved Stone Stairs at every barrier passage + Corner Boss shrine
  for (const b of layout.barriers) {
    const bx = (b.tileX + 0.5) * DUNGEON_TILE;
    const by = ((b.yStart + b.yEnd) * 0.5 + 0.5) * DUNGEON_TILE;
    anchors.stairs.push({ x: bx - 36, y: by });
    anchors.arches.push({ x: bx, y: by - 12 });
  }
  for (const bc of bossCenters) {
    anchors.runes.push({ x: bc.x, y: bc.y, tone: isDeepwood ? 'amber' : 'cyan' });
    anchors.torches.push({ x: bc.x - 68, y: bc.y - 54 });
    anchors.torches.push({ x: bc.x + 68, y: bc.y - 54 });
  }

  // 4. Place narrow rope bridges across narrow vertical tunnels leading to treasure rooms!
  for (const r of layout.rooms) {
    if (r.role === 'treasure') {
      const bridgeY = r.cy < rows * 0.5 ? (r.y + r.h + 1) * DUNGEON_TILE : (r.y - 1) * DUNGEON_TILE;
      anchors.bridges.push({ x: (r.cx + 0.5) * DUNGEON_TILE, y: bridgeY });
    } else if (r.role === 'boss') {
      // Frame hidden boss rooms with glowing runes & dramatic flanking torches!
      const bx = (r.cx + 0.5) * DUNGEON_TILE;
      const by = (r.cy + 0.5) * DUNGEON_TILE;
      anchors.arches.push({ x: bx, y: r.y * DUNGEON_TILE + 6 });
      anchors.torches.push({ x: (r.x + 1.2) * DUNGEON_TILE, y: (r.y + 0.4) * DUNGEON_TILE });
      anchors.torches.push({ x: (r.x + r.w - 1.2) * DUNGEON_TILE, y: (r.y + 0.4) * DUNGEON_TILE });
    }
  }

  return anchors;
}
