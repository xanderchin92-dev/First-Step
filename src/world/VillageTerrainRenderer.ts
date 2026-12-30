import Phaser from 'phaser';
import {
  BROOK_BRIDGE,
  BROOK_GATE_BRIDGE,
  TERRACE_CLIFF_Y,
  TERRACE_STAIRS,
  VILLAGE_BUILDINGS,
  VILLAGE_HEARTH,
  VILLAGE_HEIGHT,
  VILLAGE_PORTAL,
  VILLAGE_WIDTH,
} from './VillageMapData';
import { CollisionSystem } from '../engine/CollisionSystem';

function hash2d(x: number, y: number, seed = 1337): number {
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

/**
 * Evaluates minimum distance from point (px, py) to a quadratic bezier curve
 * sampled cleanly for organic winding paths and streams.
 */
function distToQuadCurve(
  px: number,
  py: number,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  steps = 28
): number {
  let best = Infinity;
  let prevX = x0;
  let prevY = y0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const qx = inv * inv * x0 + 2 * inv * t * cx + t * t * x1;
    const qy = inv * inv * y0 + 2 * inv * t * cy + t * t * y1;
    // Distance to segment prev -> q
    const vx = qx - prevX;
    const vy = qy - prevY;
    const len2 = vx * vx + vy * vy || 1;
    const proj = Math.max(0, Math.min(1, ((px - prevX) * vx + (py - prevY) * vy) / len2));
    const dx = px - (prevX + vx * proj);
    const dy = py - (prevY + vy * proj);
    const d = Math.hypot(dx, dy);
    if (d < best) best = d;
    prevX = qx;
    prevY = qy;
  }
  return best;
}

export interface BrookCurveSample {
  x: number;
  y: number;
  halfWidth: number;
}

export function getBrookCenterX(worldY: number): number {
  // Gently meandering woodland brook flowing down the east side into the pond
  return 1138 + Math.sin(worldY * 0.0095) * 26 + Math.cos(worldY * 0.004) * 14;
}

export function isInsideOrganicPond(wx: number, wy: number): boolean {
  const dx = (wx - 1218) / 108;
  const dy = (wy - 742) / 96;
  const wobble = Math.sin(Math.atan2(dy, dx) * 3 + 0.7) * 0.12 + Math.cos(Math.atan2(dy, dx) * 5) * 0.05;
  return dx * dx + dy * dy < 1 + wobble;
}

/**
 * Bakes Mossveil Village's entire continuous 16-bit HD-2D terrain at 2px pixel-art texels
 * (704x512 scaled 2x crisp nearest-neighbor -> 1408x1024):
 * - Organic sunlit meadows with layered tonal variation (no blocky grid!)
 * - Winding irregular cobblestone & dirt roads with soft feathered grass edges
 * - Raised Northern Stone Terrace with mossy 3D retaining cliff wall & bottom-left shadow
 * - Winding Eastern Woodland Brook flowing into an organic pebble-rimmed Fishing Pond
 */
export function buildOrganicVillageTerrain(
  scene: Phaser.Scene,
  collision: CollisionSystem
): { waterShimmerGfx: Phaser.GameObjects.Graphics } {
  const key = 'village_hd2d_terrain_v4';
  const tw = VILLAGE_WIDTH / 2; // 704 crisp 16-bit texels
  const th = VILLAGE_HEIGHT / 2; // 512 crisp 16-bit texels

  // Read HD-2D deep water & sunlight shimmer tile pixel buffers from loaded Phaser textures
  const sampleTexturePixels = (texKey: string): { w: number; h: number; data: Uint8ClampedArray } | null => {
    if (!scene.textures.exists(texKey)) return null;
    const src = scene.textures.get(texKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
    if (!src) return null;
    const w = src.width || 64;
    const h = src.height || 64;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const cx = c.getContext('2d');
    if (!cx) return null;
    cx.drawImage(src, 0, 0, w, h);
    return { w, h, data: cx.getImageData(0, 0, w, h).data };
  };

  if (!scene.textures.exists(key)) {
    const deepWaterPx = sampleTexturePixels('river_water_deep');
    const shimmerWaterPx = sampleTexturePixels('river_water_shimmer');
    const canvas = document.createElement('canvas');
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const img = ctx.createImageData(tw, th);
    const data = img.data;

    // Winding village path curves in world coordinates (with scenic spur to Dungeon Gate left of Town Hall!)
    const paths: Array<[number, number, number, number, number, number, number]> = [
      // Hearth plaza -> Central Stairs -> Elder Rowan's Town Hall
      [692, 506, 684, 430, 742, 298, 34],
      // Central Terrace branch -> Dungeon Gate (left of Elder Rowan's Town Hall!)
      [695, 342, 616, 326, VILLAGE_PORTAL.x, VILLAGE_PORTAL.y + 24, 28],
      // Dungeon Gate -> Tiffany's Training Dojo
      [VILLAGE_PORTAL.x, VILLAGE_PORTAL.y + 42, 412, 336, 292, 314, 24],
      // Hearth plaza -> West winding curve -> Dojo Stairs -> Tiffany's Dojo
      [692, 506, 480, 494, 310, 404, 30],
      [310, 404, 302, 352, 292, 314, 26],
      // West lane curving south -> Irin's Familiar Sanctuary
      [480, 498, 406, 592, 336, 704, 28],
      // Hearth plaza -> South winding market curve -> Mirella's Potion Shop
      [692, 506, 728, 622, 758, 774, 30],
      // Market loop connecting Irin's Sanctuary -> Mirella's Market Square
      [376, 712, 560, 764, 758, 774, 22],
      // Hearth plaza -> East curving lane -> Lower Arched Brook Bridge
      [692, 506, 902, 514, BROOK_BRIDGE.x + 28, BROOK_BRIDGE.y, 28],
      // East lane branching north -> Garrick's Stairs -> Blacksmith & Upper Brook Bridge
      [874, 510, 962, 444, 1005, 374, 26],
      [1005, 374, 1004, 340, 1006, 316, 24],
      [1006, 322, 1094, 296, BROOK_GATE_BRIDGE.x + 42, BROOK_GATE_BRIDGE.y, 22],
      // East side of brook curving south -> Old Finn's Pond Pier
      [BROOK_BRIDGE.x + 12, BROOK_BRIDGE.y + 24, 1085, 628, 1122, 722, 24],
    ];

    const setPx = (x: number, y: number, r: number, g: number, b: number) => {
      const idx = (y * tw + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    };

    for (let y = 0; y < th; y++) {
      const wy = y * 2;
      for (let x = 0; x < tw; x++) {
        const wx = x * 2;

        // 1. Deeper, richer Sea of Stars woodland greens so detailed characters pop clearly!
        const n1 = smoothNoise(wx, wy, 96, 101);
        const n2 = smoothNoise(wx, wy, 28, 207);
        const speckle = hash2d(x, y, 311);

        const onUpperTerrace = wy < TERRACE_CLIFF_Y;
        let r = 64;
        let g = 122;
        let b = 68;

        if (n1 > 0.60) {
          // Warm sunlit golden-moss clearing
          r = 86;
          g = 148;
          b = 74;
        } else if (n1 < 0.38) {
          // Deep cool forest-emerald shade
          r = 48;
          g = 98;
          b = 64;
        }
        if (onUpperTerrace) {
          r += 7;
          g += 7;
          b += 2;
        }
        if (n2 > 0.68) {
          r += 7;
          g += 9;
          b += 2;
        } else if (n2 < 0.30) {
          r -= 6;
          g -= 8;
          b -= 3;
        }
        if (speckle > 0.90) {
          r += 10;
          g += 12;
          b += 4;
        } else if (speckle < 0.08) {
          r -= 9;
          g -= 10;
          b -= 4;
        }

        // 2. Winding Cobblestone & Warm Sunlit Dirt Paths with soft feathered grass edges!
        // Central irregular hearth plaza
        const dHearth = Math.hypot((wx - VILLAGE_HEARTH.x) * 0.92, (wy - VILLAGE_HEARTH.y) * 1.05);
        // Market courtyard pocket in front of Mirella's Potion Shop
        const dMarket = Math.hypot((wx - 758) * 0.85, (wy - 768) * 1.15);

        let pathDist = Math.min(dHearth - 78, dMarket - 52);
        for (let i = 0; i < paths.length; i++) {
          const [x0, y0, cx, cy, x1, y1, w] = paths[i];
          const d = distToQuadCurve(wx, wy, x0, y0, cx, cy, x1, y1, 20) - w;
          if (d < pathDist) pathDist = d;
        }

        // Organic feathering perturbation so edges are NEVER blocky or straight
        const feather = (smoothNoise(wx, wy, 18, 555) - 0.5) * 16 + (speckle - 0.5) * 6;
        const adjPath = pathDist + feather;

        if (adjPath < 0) {
          // Softly blended packed woodland dirt & subtle weathered flagstones (NO repetitive dot grid!)
          const cobbleNoise = smoothNoise(wx, wy, 22, 707);
          const fineNoise = smoothNoise(wx, wy, 9, 719);
          const edgeBlend = Math.max(0, Math.min(1, -adjPath / 16));

          // Warm rich packed-earth base
          let pr = 178;
          let pg = 144;
          let pb = 102;

          if (cobbleNoise > 0.58) {
            pr += 14;
            pg += 12;
            pb += 8;
          } else if (cobbleNoise < 0.36) {
            pr -= 14;
            pg -= 13;
            pb -= 10;
          }

          // Organic multi-toned cobblestones embedded along village roads & central hearth plaza
          const isPlaza = dHearth < 86;
          if ((isPlaza || cobbleNoise > 0.42) && edgeBlend > 0.26) {
            const row = Math.floor(wy / (isPlaza ? 16 : 14));
            const slabW = isPlaza ? 22 : 18;
            const stagOff = (row % 2) * Math.floor(slabW * 0.5) + Math.floor(hash2d(0, row, 811) * 5);
            const sx = (wx + stagOff) % slabW;
            const sy = wy % (isPlaza ? 16 : 14);
            const slabSeed = hash2d(Math.floor((wx + stagOff) / slabW), row, 823);
            if (isPlaza || slabSeed > 0.36) {
              if (sx < 2 || sy < 2) {
                pr -= 18;
                pg -= 16;
                pb -= 13;
              } else {
                const t = slabSeed > 0.68 ? 11 : slabSeed < 0.32 ? -9 : 0;
                pr = (isPlaza ? 186 : 176) + t;
                pg = (isPlaza ? 166 : 152) + t;
                pb = (isPlaza ? 134 : 118) + t;
                if (sy === 2 || sx === slabW - 2) {
                  pr += 12;
                  pg += 10;
                  pb += 7;
                }
              }
            }
          } else if (fineNoise > 0.72 && speckle > 0.6) {
            // Subtle worn gravel pebbles along packed dirt borders
            pr += 16;
            pg += 14;
            pb += 10;
          }

          // Soft feathered grass-to-dirt transition
          if (edgeBlend < 0.55) {
            const blend = Math.min(1, edgeBlend / 0.55 + (speckle - 0.5) * 0.25);
            const k = Math.max(0, Math.min(1, blend));
            r = Math.round(r * (1 - k) + pr * k);
            g = Math.round(g * (1 - k) + pg * k);
            b = Math.round(b * (1 - k) + pb * k);
          } else {
            r = pr;
            g = pg;
            b = pb;
          }
        } else if (adjPath < 6 && speckle > 0.72) {
          r = 158;
          g = 140;
          b = 112;
        }

        // 3. Northern Raised Stone Terrace Retaining Cliff Wall (2.5D Elevation!)
        const inStairOpening = TERRACE_STAIRS.some(
          (st) => Math.abs(wx - st.x) < st.width * 0.46
        );
        const cliffOffset = Math.round((smoothNoise(wx, 0, 52, 919) - 0.5) * 6);
        const cliffTop = TERRACE_CLIFF_Y - 12 + cliffOffset;
        const cliffBot = TERRACE_CLIFF_Y + 20 + cliffOffset;

        if (!inStairOpening && wy >= cliffTop && wy <= cliffBot + 14) {
          if (wy > cliffBot) {
            // Soft directional bottom-left shadow cast by cliff wall onto lower meadow
            const sFade = 1 - (wy - cliffBot) / 14;
            r = Math.round(r * (1 - 0.34 * sFade));
            g = Math.round(g * (1 - 0.36 * sFade));
            b = Math.round(b * (1 - 0.24 * sFade));
          } else if (wy < cliffTop + 6) {
            // Overhanging sunlit mossy grass lip at top of terrace
            const lip = smoothNoise(wx, wy, 10, 613);
            r = lip > 0.45 ? 116 : 86;
            g = lip > 0.45 ? 182 : 148;
            b = lip > 0.45 ? 84 : 72;
            if (wy === cliffTop + 5 || wy === cliffTop + 4) {
              r -= 24;
              g -= 30;
              b -= 16;
            }
          } else {
            // Handcrafted weathered terrace retaining stone masonry
            const masonryRow = Math.floor((wy - cliffTop - 6) / 8);
            const blockX = Math.floor((wx + (masonryRow % 2) * 14) / 26);
            const localX = (wx + (masonryRow % 2) * 14) % 26;
            const localY = (wy - cliffTop - 6) % 8;
            const bTone = hash2d(blockX, masonryRow, 977);
            if (localX < 2 || localY < 2) {
              // Soft stone mortar
              r = 72;
              g = 76;
              b = 73;
            } else {
              const shade = bTone > 0.65 ? 12 : bTone < 0.3 ? -10 : 0;
              r = 114 + shade;
              g = 120 + shade;
              b = 112 + shade;
              // Top-right warm sunlit edge on each stone block
              if (localY === 2 || localX > 22) {
                r += 22;
                g += 20;
                b += 14;
              }
              // Creeping emerald moss vines over terrace masonry
              if (smoothNoise(wx, wy, 16, 409) > 0.68 && wy < cliffTop + 18) {
                r = 76;
                g = 148;
                b = 76;
              }
            }
          }
        }

        // 4. Eastern HD-2D Layered Teal Woodland Brook & Organic Mossy-Bank Fishing Pond
        const brookX = getBrookCenterX(wy);
        const brookHalfW = 28 + smoothNoise(0, wy, 48, 303) * 8;
        const dBrook = Math.abs(wx - brookX) - brookHalfW;
        const inPond = isInsideOrganicPond(wx, wy);
        const inBrook = wy > 74 && wy < 765 && dBrook < 0;
        const bankDist = inPond || inBrook
          ? 0
          : Math.min(
              wy > 68 && wy < 775 ? Math.max(0, dBrook) : 999,
              Math.max(0, (Math.hypot((wx - 1218) / 116, (wy - 742) / 104) - 1.0) * 110)
            );

        if (inPond || inBrook) {
          const edgeDist = inPond
            ? Math.max(0, 1 - Math.hypot((wx - 1218) / 108, (wy - 742) / 96))
            : Math.min(1, -dBrook / brookHalfW);
          const waterWave = smoothNoise(wx, wy, 20, 888);

          // Sample rich HD-2D deep layered teal & shimmering sunlight water tiles directly!
          const useShimmer = shimmerWaterPx && (waterWave > 0.56 || (inPond && edgeDist > 0.35 && waterWave > 0.44));
          const srcTile = useShimmer ? shimmerWaterPx : deepWaterPx;
          if (srcTile) {
            const tx = ((x % srcTile.w) + srcTile.w) % srcTile.w;
            const ty = ((y % srcTile.h) + srcTile.h) % srcTile.h;
            const pi = (ty * srcTile.w + tx) * 4;
            r = srcTile.data[pi];
            g = srcTile.data[pi + 1];
            b = srcTile.data[pi + 2];
          } else {
            r = 26;
            g = 94;
            b = 122;
          }

          // Soft organic white-aqua shoreline foam hugging mossy riverbanks & pond curve!
          const foamWobble = (smoothNoise(wx, wy, 14, 419) - 0.5) * 0.08;
          if (edgeDist + foamWobble < 0.14) {
            const foamK = Math.max(0, Math.min(1, 1 - (edgeDist + foamWobble) / 0.14));
            const isBrightCrest = foamK > 0.58 || speckle > 0.72;
            const fr = isBrightCrest ? 216 : 126;
            const fg = isBrightCrest ? 245 : 206;
            const fb = isBrightCrest ? 250 : 220;
            r = Math.round(r * (1 - foamK * 0.85) + fr * (foamK * 0.85));
            g = Math.round(g * (1 - foamK * 0.85) + fg * (foamK * 0.85));
            b = Math.round(b * (1 - foamK * 0.85) + fb * (foamK * 0.85));
          }
        } else if (bankDist < 12) {
          // Organic mossy stone & earthy riverbank lip blending seamlessly into village grass (NO flat tan strip!)
          const bankN = smoothNoise(wx, wy, 14, 641);
          if (bankDist < 4.5) {
            // Damp earthy-stone water edge rim
            r = bankN > 0.52 ? 128 : 96;
            g = bankN > 0.52 ? 96 : 74;
            b = bankN > 0.52 ? 68 : 54;
            if (speckle > 0.76) { r += 20; g += 18; b += 14; }
          } else {
            // Lush mossy grassy overhanging bank transitioning cleanly into meadow green
            const blend = (bankDist - 4.5) / 7.5;
            const mr = bankN > 0.5 ? 74 : 58;
            const mg = bankN > 0.5 ? 132 : 112;
            const mb = bankN > 0.5 ? 60 : 54;
            r = Math.round(mr * (1 - blend) + r * blend);
            g = Math.round(mg * (1 - blend) + g * blend);
            b = Math.round(mb * (1 - blend) + b * blend);
          }
        }

        setPx(x, y, Math.max(0, Math.min(255, r)), Math.max(0, Math.min(255, g)), Math.max(0, Math.min(255, b)));
      }
    }

    ctx.putImageData(img, 0, 0);
    scene.textures.addCanvas(key, canvas);
  }

  const terrainImg = scene.add.image(0, 0, key);
  terrainImg.setOrigin(0, 0);
  terrainImg.setScale(2);
  terrainImg.setDepth(-100);

  // Place crisp 16-bit Terrace Stairways at the 3 cliff openings
  for (const st of TERRACE_STAIRS) {
    const stairs = scene.add.image(st.x, st.y + 4, 'prop_terrace_stairs');
    stairs.setOrigin(0.5, 0.5);
    stairs.setDepth(-50);
  }

  // Add cliff retaining wall colliders + staircase side-railings (prevents clipping across the cliff face!)
  const cliffIntervals: Array<[number, number]> = [
    [0, TERRACE_STAIRS[0].x - TERRACE_STAIRS[0].width * 0.44],
    [
      TERRACE_STAIRS[0].x + TERRACE_STAIRS[0].width * 0.44,
      TERRACE_STAIRS[1].x - TERRACE_STAIRS[1].width * 0.44,
    ],
    [
      TERRACE_STAIRS[1].x + TERRACE_STAIRS[1].width * 0.44,
      TERRACE_STAIRS[2].x - TERRACE_STAIRS[2].width * 0.44,
    ],
    [TERRACE_STAIRS[2].x + TERRACE_STAIRS[2].width * 0.44, 1110],
  ];
  for (const [x0, x1] of cliffIntervals) {
    if (x1 > x0 + 6) {
      collision.addSolid(x0, TERRACE_CLIFF_Y - 12, x1 - x0, 36);
    }
  }

  // Eastern Brook & Organic Pond water colliders (leaving generous clear spans across BOTH Arched Wooden Bridges!)
  for (let wy = 90; wy < 650; wy += 24) {
    if (Math.abs(wy - BROOK_BRIDGE.y) < 38 || Math.abs(wy - BROOK_GATE_BRIDGE.y) < 38) continue;
    const bx = getBrookCenterX(wy);
    collision.addSolid(bx - 20, wy - 10, 40, 20);
  }
  // Organic pond center collider
  collision.addSolid(1152, 668, 170, 152);

  // Place STRAIGHT HORIZONTAL Rope-Railed Wooden Bridges squarely across the vertical brook!
  const hasRopeBridge = scene.textures.exists('world_rope_bridge');
  for (const br of [BROOK_BRIDGE, BROOK_GATE_BRIDGE]) {
    const cx = Math.round(getBrookCenterX(br.y));
    const bShadow = scene.add.image(cx, br.y + 14, 'shadow_angled_soft');
    bShadow.setScale(1.6, 0.85);
    bShadow.setAlpha(0.7);
    bShadow.setDepth(-24);

    const bridge = scene.add.image(cx, br.y, hasRopeBridge ? 'world_rope_bridge' : 'prop_bridge');
    bridge.setOrigin(0.5, 0.56);
    bridge.setScale(hasRopeBridge ? 0.96 : 1);
    bridge.setDepth(-20);
  }

  const hasFinnDock = scene.textures.exists('finn_dock');
  const pier = scene.add.image(1144, 724, hasFinnDock ? 'finn_dock' : 'prop_pier');
  pier.setOrigin(0.5, 0.55);
  if (hasFinnDock) pier.setScale(0.95);
  pier.setDepth(-15);

  // Stepping stones tucked neatly ahead of building doorways
  const hasHdSteps = scene.textures.exists('world_tile_stepping_stones');
  for (const b of VILLAGE_BUILDINGS) {
    const st = scene.add.image(
      b.x,
      b.y + b.steppingStonesOffsetY + (hasHdSteps ? 14 : 0),
      hasHdSteps ? 'world_tile_stepping_stones' : 'prop_stepping_stones'
    );
    if (hasHdSteps) st.setScale(0.75);
    st.setDepth(-40);
  }

  // Animated water shimmer graphics layer (updated smoothly in VillageScene)
  const waterShimmerGfx = scene.add.graphics();
  waterShimmerGfx.setDepth(-30);

  return { waterShimmerGfx };
}

export function updateWaterShimmer(gfx: Phaser.GameObjects.Graphics, timeMs: number): void {
  gfx.clear();
  const phase = timeMs * 0.0024;

  // Subtle curved white foam arcs beneath the straight wooden bridge pilings & Old Finn's pier
  for (const br of [BROOK_BRIDGE, BROOK_GATE_BRIDGE]) {
    const cx = Math.round(getBrookCenterX(br.y));
    const pulse = Math.sin(phase * 1.6) * 1.5;
    gfx.lineStyle(1.4, 0xdcfaff, 0.55);
    gfx.strokeEllipse(cx - 22, br.y + 24 + pulse, 16, 5);
    gfx.strokeEllipse(cx + 22, br.y + 24 - pulse, 16, 5);
  }
  gfx.lineStyle(1.3, 0xdcfaff, 0.52);
  gfx.strokeEllipse(1152, 744 + Math.sin(phase * 1.8) * 1.2, 22, 6);
}
