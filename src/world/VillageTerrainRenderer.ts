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
  const key = 'village_hd2d_terrain_v3';
  const tw = VILLAGE_WIDTH / 2; // 704 crisp 16-bit texels
  const th = VILLAGE_HEIGHT / 2; // 512 crisp 16-bit texels

  if (!scene.textures.exists(key)) {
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

        // 4. Eastern Sparkling Woodland Brook & Organic Fishing Pond
        const brookX = getBrookCenterX(wy);
        const brookHalfW = 24 + smoothNoise(0, wy, 48, 303) * 10;
        const dBrook = Math.abs(wx - brookX) - brookHalfW;
        const inPond = isInsideOrganicPond(wx, wy);
        const inBrook = wy > 80 && wy < 760 && dBrook < 0;
        const nearShore =
          (!inPond && !inBrook) &&
          ((wy > 74 && wy < 770 && dBrook < 9) ||
            (Math.hypot((wx - 1218) / 118, (wy - 742) / 106) < 1.04));

        if (inPond || inBrook) {
          // Crystal sunlit turquoise woodland water with deeper center
          const edgeDist = inPond
            ? 1 - Math.hypot((wx - 1218) / 108, (wy - 742) / 96)
            : Math.min(1, -dBrook / brookHalfW);
          const waterWave = smoothNoise(wx, wy, 18, 888);
          if (edgeDist < 0.16) {
            // Shallow sunlit foam/pebble edge
            r = 104;
            g = 196;
            b = 204;
          } else if (edgeDist < 0.45) {
            r = 52;
            g = 152;
            b = 178;
          } else {
            r = 36;
            g = 122;
            b = 156;
          }
          if (waterWave > 0.72) {
            r += 24;
            g += 28;
            b += 24;
          }
        } else if (nearShore) {
          // Soft pebbled sandy woodland riverbank
          r = 172 + (speckle > 0.6 ? 18 : 0);
          g = 154 + (speckle > 0.6 ? 16 : 0);
          b = 120 + (speckle > 0.6 ? 10 : 0);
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

  // Add cliff retaining wall colliders (leaving wide smooth stair openings!)
  const cliffIntervals: Array<[number, number]> = [
    [0, TERRACE_STAIRS[0].x - TERRACE_STAIRS[0].width * 0.48],
    [
      TERRACE_STAIRS[0].x + TERRACE_STAIRS[0].width * 0.48,
      TERRACE_STAIRS[1].x - TERRACE_STAIRS[1].width * 0.48,
    ],
    [
      TERRACE_STAIRS[1].x + TERRACE_STAIRS[1].width * 0.48,
      TERRACE_STAIRS[2].x - TERRACE_STAIRS[2].width * 0.48,
    ],
    [TERRACE_STAIRS[2].x + TERRACE_STAIRS[2].width * 0.48, 1110],
  ];
  for (const [x0, x1] of cliffIntervals) {
    if (x1 > x0 + 6) {
      collision.addSolid(x0, TERRACE_CLIFF_Y - 10, x1 - x0, 26);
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

  // Place Wooden Bridges with Rope Railings (upgraded world_rope_bridge asset!) & Old Finn's Pier
  const hasRopeBridge = scene.textures.exists('world_rope_bridge');
  for (const br of [BROOK_BRIDGE, BROOK_GATE_BRIDGE]) {
    const bShadow = scene.add.image(br.x - 6, br.y + 12, 'shadow_angled_soft');
    bShadow.setScale(1.65, 0.95);
    bShadow.setDepth(-24);

    const bridge = scene.add.image(br.x, br.y, hasRopeBridge ? 'world_rope_bridge' : 'prop_bridge');
    bridge.setOrigin(0.5, 0.55);
    bridge.setScale(hasRopeBridge ? 0.92 : 1);
    bridge.setDepth(-20);
  }

  const pier = scene.add.image(1152, 720, 'prop_pier');
  pier.setOrigin(0.5, 0.5);
  pier.setDepth(-15);

  // Stepping stones in front of every building doorway
  for (const b of VILLAGE_BUILDINGS) {
    scene.add
      .image(b.x, b.y + b.steppingStonesOffsetY, 'prop_stepping_stones')
      .setDepth(-40);
  }

  // Animated water shimmer graphics layer (updated smoothly in VillageScene)
  const waterShimmerGfx = scene.add.graphics();
  waterShimmerGfx.setDepth(-30);

  return { waterShimmerGfx };
}

export function updateWaterShimmer(gfx: Phaser.GameObjects.Graphics, timeMs: number): void {
  gfx.clear();
  const phase = timeMs * 0.0026;

  // Animated white foam ripples around wooden bridge supports & pilings!
  for (const br of [BROOK_BRIDGE, BROOK_GATE_BRIDGE]) {
    const foamPulse = Math.sin(phase * 1.8) * 2;
    gfx.fillStyle(0xe8fdff, 0.72);
    gfx.fillRect(Math.round(br.x - 24), Math.round(br.y + 24 + foamPulse), 16, 2);
    gfx.fillRect(Math.round(br.x + 8), Math.round(br.y + 26 - foamPulse), 14, 2);
    gfx.fillStyle(0xb8f4ff, 0.5);
    gfx.fillRect(Math.round(br.x - 18), Math.round(br.y + 30 + foamPulse), 24, 2);
  }

  // Sparkling sunlit stream ripples & bank foam along the woodland brook
  for (let i = 0; i < 16; i++) {
    const wy = 108 + ((i * 42 + timeMs * 0.03) % 536);
    if (Math.abs(wy - BROOK_BRIDGE.y) < 28 || Math.abs(wy - BROOK_GATE_BRIDGE.y) < 28) continue;
    const center = getBrookCenterX(wy);
    const bx = center + Math.sin(phase + i * 1.3) * 8;
    gfx.fillStyle(0xd9fcff, 0.68);
    gfx.fillRect(Math.round(bx - 5), Math.round(wy), 10, 2);
    // Shoreline foam edge ticks
    if (i % 2 === 0) {
      gfx.fillStyle(0xffffff, 0.42);
      gfx.fillRect(Math.round(center - 22), Math.round(wy + 4), 4, 1);
      gfx.fillRect(Math.round(center + 18), Math.round(wy + 2), 4, 1);
    }
  }

  // Shimmering highlights on the Eastern Pond + pier foam
  gfx.fillStyle(0xe8fdff, 0.62);
  gfx.fillRect(1148, Math.round(736 + Math.sin(phase * 2) * 1.5), 26, 2);
  for (let i = 0; i < 11; i++) {
    const px = 1164 + ((i * 29) % 112) + Math.sin(phase + i) * 5;
    const py = 678 + ((i * 21) % 120);
    if (isInsideOrganicPond(px, py)) {
      gfx.fillStyle(0xd9fcff, 0.56 + Math.sin(phase * 2 + i) * 0.22);
      gfx.fillRect(Math.round(px), Math.round(py), 9, 2);
    }
  }

  // Floating blooming pixel-art lily pads
  const lilies: Array<[number, number]> = [
    [1194, 702],
    [1246, 728],
    [1212, 782],
    [1262, 770],
    [1228, 692],
  ];
  for (const [lx, ly] of lilies) {
    const bob = Math.sin(phase + lx) * 0.8;
    gfx.fillStyle(0x1f663c, 0.92);
    gfx.fillCircle(lx, ly + bob, 6.5);
    gfx.fillStyle(0x52b85e, 0.92);
    gfx.fillCircle(lx + 1, ly - 1 + bob, 4.5);
    gfx.fillStyle(0xffcce3, 0.95);
    gfx.fillRect(lx, Math.round(ly - 2 + bob), 3, 2);
  }
}
