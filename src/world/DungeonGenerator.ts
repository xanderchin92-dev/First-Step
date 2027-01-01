import { DUNGEON_BY_ID, DUNGEONS } from '../data/dungeons';
import { computeDungeonMonsterLevel } from '../data/monsters';
import { DungeonId } from '../data/types';

export const DUNGEON_TILE = 32;

export interface GeneratedChest {
  id: string;
  x: number;
  y: number;
  zoneIndex: number;
  gold: number;
  itemId: string;
  itemCount: number;
}

export interface GeneratedNode {
  id: string;
  itemId: 'moss_herb' | 'oak_timber' | 'iron_ore' | 'emerald_shard';
  x: number;
  y: number;
  zoneIndex: number;
}

export interface GeneratedSpawn {
  monsterId: string;
  x: number;
  y: number;
  zoneIndex: number;
  level: number;
  isElite: boolean;
  unlocksBarrier?: boolean;
}

export interface GeneratedBarrier {
  zoneIndex: number;
  tileX: number;
  yStart: number;
  yEnd: number;
}

export interface DungeonRoom {
  id: string;
  zoneIndex: number;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  sizeClass: 'small' | 'medium' | 'big';
  role: 'entry' | 'skirmish' | 'treasure' | 'boss' | 'exit';
}

export interface GeneratedDungeon {
  dungeonId: DungeonId;
  cols: number;
  rows: number;
  width: number;
  height: number;
  grid: number[][]; // 0 = floor, 1 = solid wall / chasm
  rooms: DungeonRoom[];
  spawnX: number;
  spawnY: number;
  barriers: GeneratedBarrier[];
  spawns: GeneratedSpawn[];
  chests: GeneratedChest[];
  nodes: GeneratedNode[];
  exitPortal: { x: number; y: number };
}

/**
 * Expanded (+70% larger) Multi-Branch Procedural Dungeon Generator:
 * - Bigger map dimensions (zoneW=50-54, rows=46) with extra flanking paths, big skirmish halls,
 *   and small off-path treasure alcoves.
 * - Every barrier zone has a dedicated Boss Sanctum reached via ONE LONG SINGLE-WAY CORRIDOR
 *   located far from the central main road (randomly North or South edge!).
 * - Chest positions are randomized every dungeon entry, strongly favoring small rooms far from
 *   the entrance, often guarded by nearby monsters.
 */
export function generateDungeon(dungeonId: DungeonId): GeneratedDungeon {
  const def = DUNGEON_BY_ID[dungeonId];
  const dungeonIndex = Math.max(
    0,
    DUNGEONS.findIndex((d) => d.id === dungeonId)
  );
  const zoneCount = def.phases.length;

  // ~65-80% expanded dimensions per zone; Misty Emerald Deepwood is 25-30% larger & more labyrinthine!
  const isDeepwood = dungeonId === 'misty_deepwood';
  const zoneW = isDeepwood ? 66 : 52;
  const rows = isDeepwood ? 54 : 46;
  const cols = zoneCount * zoneW + 4;

  const grid: number[][] = Array.from({ length: rows }, () => Array(cols).fill(1));
  const rooms: DungeonRoom[] = [];
  const barriers: GeneratedBarrier[] = [];
  const spawns: GeneratedSpawn[] = [];
  const chests: GeneratedChest[] = [];
  const nodes: GeneratedNode[] = [];

  const carveRect = (x0: number, y0: number, w: number, h: number) => {
    const rx0 = Math.max(2, Math.floor(x0));
    const ry0 = Math.max(2, Math.floor(y0));
    const rx1 = Math.min(cols - 2, Math.floor(x0 + w));
    const ry1 = Math.min(rows - 2, Math.floor(y0 + h));
    for (let y = ry0; y < ry1; y++) {
      for (let x = rx0; x < rx1; x++) {
        grid[y][x] = 0;
      }
    }
  };

  const carveTunnel = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    width = 3,
    horizFirst = true
  ) => {
    const half = Math.floor(width / 2);
    const carveH = (xa: number, xb: number, y: number) => {
      const lx = Math.min(xa, xb);
      const rx = Math.max(xa, xb);
      carveRect(lx - half, y - half, rx - lx + width, width);
    };
    const carveV = (ya: number, yb: number, x: number) => {
      const ty = Math.min(ya, yb);
      const by = Math.max(ya, yb);
      carveRect(x - half, ty - half, width, by - ty + width);
    };

    if (horizFirst) {
      carveH(x1, x2, y1);
      carveV(y1, y2, x2);
    } else {
      carveV(y1, y2, x1);
      carveH(x1, x2, y2);
    }
  };

  const makeRoom = (
    id: string,
    zoneIndex: number,
    x: number,
    y: number,
    w: number,
    h: number,
    role: DungeonRoom['role'],
    sizeClass: DungeonRoom['sizeClass'] = w * h >= 56 ? 'big' : w * h <= 28 ? 'small' : 'medium'
  ): DungeonRoom => {
    carveRect(x, y, w, h);
    const room: DungeonRoom = {
      id,
      zoneIndex,
      x,
      y,
      w,
      h,
      cx: Math.floor(x + w / 2),
      cy: Math.floor(y + h / 2),
      sizeClass,
      role,
    };
    rooms.push(room);
    return room;
  };

  const chestMaterials =
    dungeonId === 'misty_deepwood'
      ? ['deepwood_amber', 'emerald_shard', 'iron_ore', 'moss_herb']
      : ['emerald_shard', 'iron_ore', 'oak_timber', 'moss_herb'];

  const nodePool: Array<'moss_herb' | 'oak_timber' | 'iron_ore' | 'emerald_shard'> =
    dungeonId === 'misty_deepwood'
      ? ['emerald_shard', 'moss_herb', 'oak_timber', 'iron_ore']
      : ['iron_ore', 'emerald_shard', 'moss_herb', 'oak_timber'];

  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const jitter = (max: number) => Math.floor((Math.random() - 0.5) * 2 * max);

  let spawnX = 5 * DUNGEON_TILE;
  let spawnY = Math.floor(rows / 2) * DUNGEON_TILE;
  let exitPortal = { x: (cols - 6) * DUNGEON_TILE, y: Math.floor(rows / 2) * DUNGEON_TILE };

  for (let z = 0; z < zoneCount; z++) {
    const phase = def.phases[z];
    const ox = 2 + z * zoneW;
    const mainY = Math.floor(rows / 2); // Central main road Y
    const zoneRooms: DungeonRoom[] = [];

    // 1. Entry Vestibule on the West side of the central main road
    const entryRoom = makeRoom(`z${z}_entry`, z, ox + 1, mainY - 3, 6, 6, 'entry', 'medium');
    zoneRooms.push(entryRoom);

    if (z === 0) {
      spawnX = (entryRoom.cx + 0.5) * DUNGEON_TILE;
      spawnY = (entryRoom.cy + 0.5) * DUNGEON_TILE;
    }

    // 2. Central Main Road: Big West Hall + Big Central Crossroads Hall + Big East Gate Hall
    const bigWest = makeRoom(`z${z}_big_w`, z, ox + 11, mainY - 4 + jitter(1), 8, 8, 'skirmish', 'big');
    const bigCenter = makeRoom(`z${z}_big_c`, z, ox + 23, mainY - 4 + jitter(1), 9, 8, 'skirmish', 'big');
    const bigEast = makeRoom(`z${z}_big_e`, z, ox + 36, mainY - 4 + jitter(1), 8, 8, 'skirmish', 'big');
    zoneRooms.push(bigWest, bigCenter, bigEast);

    carveTunnel(entryRoom.cx, entryRoom.cy, bigWest.cx, bigWest.cy, 3, true);
    carveTunnel(bigWest.cx, bigWest.cy, bigCenter.cx, bigCenter.cy, 3, true);
    carveTunnel(bigCenter.cx, bigCenter.cy, bigEast.cx, bigEast.cy, 3, true);
    carveTunnel(bigEast.cx, bigEast.cy, ox + zoneW - 4, mainY, 3, false);

    // 3. Dedicated Boss Room for EVERY barrier via ONE LONG SINGLE-WAY CORRIDOR far from the center main road!
    // Randomly choose far North edge OR far South edge so every entry feels fresh!
    const bossOnNorth = Math.random() < 0.5;
    const bossColOffset = 31 + jitter(3); // Far from the West entrance!
    const bossY = bossOnNorth ? 3 : rows - 11; // Far top (y=3..11) or far bottom (y=35..43)!
    const bossRoom = makeRoom(`z${z}_boss`, z, ox + bossColOffset, bossY, 9, 8, 'boss', 'big');
    zoneRooms.push(bossRoom);

    // Carve ONE single long narrow 2–3 tile stone corridor from a single junction off the opposite side of main road
    // (~14–16 tiles long single-way walkway, NO secondary doors into the boss room!)
    const bossHub = Math.random() < 0.5 ? bigEast : bigCenter;
    const corridorX = bossRoom.cx;
    carveTunnel(bossHub.cx, bossHub.cy, corridorX, bossOnNorth ? mainY - 7 : mainY + 7, 2, true);
    carveTunnel(corridorX, bossOnNorth ? mainY - 7 : mainY + 7, bossRoom.cx, bossRoom.cy, 2, false);

    // 4. Extra Branching Side Paths, Medium Chambers & Far Small Treasure Rooms!
    // Build rich northern & southern wings on the non-boss quadrants (avoiding connecting into bossRoom!)
    const smallRooms: DungeonRoom[] = [];
    const medRooms: DungeonRoom[] = [];

    // Opposite wing (far side from boss): full multi-room wing with extra loop paths & small rooms
    const oppFarY = bossOnNorth ? rows - 10 : 4;
    const oppMidY = bossOnNorth ? mainY + 9 : mainY - 13;

    const oppMedW = makeRoom(`z${z}_opp_mw`, z, ox + 12 + jitter(1), oppMidY, 7, 6, 'skirmish', 'medium');
    const oppMedE = makeRoom(`z${z}_opp_me`, z, ox + 28 + jitter(2), oppMidY, 7, 6, 'skirmish', 'medium');
    const smallFarW = makeRoom(`z${z}_sm_fw`, z, ox + 6 + jitter(1), oppFarY, 5, 5, 'skirmish', 'small');
    const smallFarMid = makeRoom(`z${z}_sm_fm`, z, ox + 21 + jitter(2), oppFarY, 5, 5, 'skirmish', 'small');
    const smallFarE = makeRoom(`z${z}_sm_fe`, z, ox + 39 + jitter(2), oppFarY, 5, 5, 'skirmish', 'small');
    medRooms.push(oppMedW, oppMedE);
    smallRooms.push(smallFarW, smallFarMid, smallFarE);

    // Extra paths & flanking loops on the opposite wing
    carveTunnel(bigWest.cx, bigWest.cy, oppMedW.cx, oppMedW.cy, 2, false);
    carveTunnel(bigCenter.cx, bigCenter.cy, oppMedE.cx, oppMedE.cy, 2, false);
    carveTunnel(oppMedW.cx, oppMedW.cy, oppMedE.cx, oppMedE.cy, 2, true); // Flanking bypass road!
    carveTunnel(oppMedE.cx, oppMedE.cy, bigEast.cx, bigEast.cy, 2, true);
    carveTunnel(oppMedW.cx, oppMedW.cy, smallFarW.cx, smallFarW.cy, 2, false);
    carveTunnel(oppMedW.cx, oppMedW.cy, smallFarMid.cx, smallFarMid.cy, 2, true);
    carveTunnel(oppMedE.cx, oppMedE.cy, smallFarE.cx, smallFarE.cy, 2, true);

    // Same-side West wing (strictly West of boss corridor so it NEVER connects to the single-way boss room!)
    const bossSideFarY = bossOnNorth ? 4 : rows - 10;
    const bossSideMidY = bossOnNorth ? mainY - 12 : mainY + 8;
    const sideMedW = makeRoom(`z${z}_side_mw`, z, ox + 10 + jitter(1), bossSideMidY, 7, 5, 'skirmish', 'medium');
    const smallBossSideNW = makeRoom(`z${z}_sm_bs1`, z, ox + 4 + jitter(1), bossSideFarY, 5, 5, 'skirmish', 'small');
    const smallBossSideMid = makeRoom(`z${z}_sm_bs2`, z, ox + 19 + jitter(1), bossSideFarY, 5, 5, 'skirmish', 'small');
    medRooms.push(sideMedW);
    smallRooms.push(smallBossSideNW, smallBossSideMid);

    carveTunnel(bigWest.cx, bigWest.cy, sideMedW.cx, sideMedW.cy, 2, false);
    carveTunnel(sideMedW.cx, sideMedW.cy, smallBossSideNW.cx, smallBossSideNW.cy, 2, true);
    carveTunnel(sideMedW.cx, sideMedW.cy, smallBossSideMid.cx, smallBossSideMid.cy, 2, false);

    // Far-east bonus small vault tucked past the East Hall (on the non-boss side!)
    const smallEastVault = makeRoom(
      `z${z}_sm_ev`,
      z,
      ox + (isDeepwood ? 52 : 42),
      bossOnNorth ? mainY + 8 : mainY - 13,
      5,
      5,
      'skirmish',
      'small'
    );
    smallRooms.push(smallEastVault);
    carveTunnel(bigEast.cx, bigEast.cy, smallEastVault.cx, smallEastVault.cy, 2, true);

    // Misty Emerald Deepwood: +25-30% extra labyrinth complexity (extra interconnected deepwood glades,
    // zig-zag dead-end false branches, flanking loop tunnels, and a deep outer sanctum wing!)
    if (isDeepwood) {
      const dwMidEast = makeRoom(`z${z}_dw_me`, z, ox + 46, mainY - 3 + jitter(1), 7, 7, 'skirmish', 'big');
      const dwOppDeep = makeRoom(
        `z${z}_dw_od`,
        z,
        ox + 48 + jitter(2),
        bossOnNorth ? rows - 10 : 4,
        6,
        6,
        'skirmish',
        'medium'
      );
      const dwDecoyA = makeRoom(
        `z${z}_dw_da`,
        z,
        ox + 56,
        bossOnNorth ? mainY + 12 : mainY - 17,
        5,
        5,
        'skirmish',
        'small'
      );
      const dwDecoyB = makeRoom(
        `z${z}_dw_db`,
        z,
        ox + 55,
        bossOnNorth ? 5 : rows - 10,
        5,
        5,
        'skirmish',
        'small'
      );
      medRooms.push(dwMidEast, dwOppDeep);
      smallRooms.push(dwDecoyA, dwDecoyB);

      // Re-route east main road through dwMidEast with twisting dogleg tunnels & false turns!
      carveTunnel(bigEast.cx, bigEast.cy, dwMidEast.cx, dwMidEast.cy, 3, true);
      carveTunnel(dwMidEast.cx, dwMidEast.cy, ox + zoneW - 4, mainY, 3, false);
      carveTunnel(oppMedE.cx, oppMedE.cy, dwOppDeep.cx, dwOppDeep.cy, 2, true);
      carveTunnel(dwMidEast.cx, dwMidEast.cy, dwOppDeep.cx, dwOppDeep.cy, 2, false);
      carveTunnel(dwOppDeep.cx, dwOppDeep.cy, dwDecoyA.cx, dwDecoyA.cy, 2, true);
      carveTunnel(dwMidEast.cx, dwMidEast.cy, dwDecoyB.cx, dwDecoyB.cy, 2, false);
      // False dead-end root corridor off oppMedW to heighten maze exploration
      carveTunnel(oppMedW.cx, oppMedW.cy, ox + 17, bossOnNorth ? mainY + 15 : mainY - 16, 2, false);
    }

    zoneRooms.push(...medRooms, ...smallRooms);

    // 5. RANDOMIZED CHEST PLACEMENT:
    // Strongly favor SMALL rooms FAR from the zone entrance, randomized every dungeon entry!
    const distFromEntry = (r: DungeonRoom) => Math.hypot(r.cx - entryRoom.cx, r.cy - entryRoom.cy);
    const sortedSmallFar = [...smallRooms].sort((a, b) => distFromEntry(b) - distFromEntry(a));
    // Shuffle top 4 farthest small rooms and pick 3 for chests + 1 occasional medium room chest!
    const candidatePool = sortedSmallFar.slice(0, 4).sort(() => Math.random() - 0.5);
    const chestRooms = candidatePool.slice(0, 3);
    if (Math.random() < 0.45 && medRooms.length > 0) {
      chestRooms.push(pick(medRooms));
    }
    for (const cr of chestRooms) {
      cr.role = 'treasure';
    }

    // 6. POPULATE ROOMS WITH MONSTERS, DEDICATED BOSS ROOM, CHESTS & GATHER NODES
    let extraBarrier3RangedElitePlaced = false;
    for (const room of zoneRooms) {
      const rx = (room.cx + 0.5) * DUNGEON_TILE;
      const ry = (room.cy + 0.5) * DUNGEON_TILE;

      if (room.role === 'entry') continue;

      if (room.role === 'boss') {
        spawns.push({
          monsterId: phase.eliteId,
          x: rx,
          y: ry,
          zoneIndex: z,
          level: computeDungeonMonsterLevel(dungeonIndex, z, true),
          isElite: true,
          unlocksBarrier: true,
        });
        if (z === 2 && (dungeonId === 'mossveil_ruins' || dungeonId === 'misty_deepwood')) {
          const rangedEliteId = dungeonId === 'misty_deepwood' ? 'deepwood_arcanist' : 'verdant_arcanist';
          spawns.push({
            monsterId: rangedEliteId,
            x: rx + 62,
            y: ry - 26,
            zoneIndex: z,
            level: computeDungeonMonsterLevel(dungeonIndex, z, true) - 1,
            isElite: true,
            unlocksBarrier: true,
          });
          spawns.push({
            monsterId: pick(phase.monsters),
            x: rx - 58,
            y: ry + 26,
            zoneIndex: z,
            level: computeDungeonMonsterLevel(dungeonIndex, z, false),
            isElite: false,
          });
        } else {
          const guards = z >= 1 ? 2 : 1;
          for (let g = 0; g < guards; g++) {
            spawns.push({
              monsterId: pick(phase.monsters),
              x: rx + (g === 0 ? -56 : 56),
              y: ry + (g === 0 ? 30 : -26),
              zoneIndex: z,
              level: computeDungeonMonsterLevel(dungeonIndex, z, false),
              isElite: false,
            });
          }
        }
      } else if (room.role === 'treasure') {
        // Random offset inside the small room so chest position varies on every entry!
        const cxOff = (Math.random() - 0.5) * Math.max(12, (room.w - 2.4) * DUNGEON_TILE);
        const cyOff = (Math.random() - 0.5) * Math.max(10, (room.h - 2.4) * DUNGEON_TILE);
        chests.push({
          id: `chest_${room.id}`,
          x: rx + cxOff,
          y: ry + cyOff,
          zoneIndex: z,
          gold: Math.max(4, Math.round((20 + z * 16 + Math.floor(Math.random() * 18)) * 0.5)),
          itemId: pick(chestMaterials),
          itemCount: 1 + (Math.random() > 0.45 ? 1 : 0),
        });
        if (Math.random() < 0.65) {
          nodes.push({
            id: `node_${room.id}`,
            itemId: pick(nodePool),
            x: rx - cxOff * 0.6,
            y: ry + 20,
            zoneIndex: z,
          });
        }
        // ~70% chance to guard the treasure chest with 1–2 monsters around it!
        if (Math.random() < 0.72) {
          const guardCount = z >= 1 && Math.random() < 0.45 ? 2 : 1;
          for (let g = 0; g < guardCount; g++) {
            spawns.push({
              monsterId: pick(phase.monsters),
              x: rx + (g === 0 ? -24 : 28),
              y: ry + (g === 0 ? 22 : -18),
              zoneIndex: z,
              level: computeDungeonMonsterLevel(dungeonIndex, z, false),
              isElite: false,
            });
          }
        }
      } else {
        if (
          z === 2 &&
          (dungeonId === 'mossveil_ruins' || dungeonId === 'misty_deepwood') &&
          room.sizeClass === 'big' &&
          !extraBarrier3RangedElitePlaced
        ) {
          extraBarrier3RangedElitePlaced = true;
          spawns.push({
            monsterId: dungeonId === 'misty_deepwood' ? 'deepwood_arcanist' : 'verdant_arcanist',
            x: rx,
            y: ry,
            zoneIndex: z,
            level: computeDungeonMonsterLevel(dungeonIndex, z, true) - 1,
            isElite: true,
            unlocksBarrier: false,
          });
        }
        const count =
          room.sizeClass === 'big'
            ? 3 + (Math.random() < 0.4 ? 1 : 0)
            : room.sizeClass === 'medium'
              ? 2
              : Math.random() < 0.7
                ? 1
                : 2;
        for (let m = 0; m < count; m++) {
          const mx = (room.x + 1.5 + Math.random() * Math.max(1, room.w - 3)) * DUNGEON_TILE;
          const my = (room.y + 1.5 + Math.random() * Math.max(1, room.h - 3)) * DUNGEON_TILE;
          spawns.push({
            monsterId: pick(phase.monsters),
            x: mx,
            y: my,
            zoneIndex: z,
            level: computeDungeonMonsterLevel(dungeonIndex, z, false),
            isElite: false,
          });
        }
        if (Math.random() > 0.52) {
          nodes.push({
            id: `node_${room.id}`,
            itemId: pick(nodePool),
            x: (room.x + 1.5) * DUNGEON_TILE,
            y: (room.y + 1.5) * DUNGEON_TILE,
            zoneIndex: z,
          });
        }
      }
    }

    // 7. ARCANE BARRIER BETWEEN ZONES (OR FINAL VICTORY PORTAL)
    if (z < zoneCount - 1) {
      const gateX = ox + zoneW - 2;
      for (let y = 0; y < rows; y++) {
        grid[y][gateX] = 1;
        if (gateX + 1 < cols) grid[y][gateX + 1] = 1;
      }
      carveRect(gateX - 2, mainY - 1, 6, 3);
      barriers.push({
        zoneIndex: z,
        tileX: gateX,
        yStart: mainY - 1,
        yEnd: mainY + 1,
      });
    } else {
      const exitX = ox + zoneW - 3;
      const exitRoom = makeRoom(`z${z}_exit`, z, exitX - 2, mainY - 2, 5, 5, 'exit', 'small');
      carveTunnel(exitX - 5, mainY, exitRoom.cx, exitRoom.cy, 3, true);
      exitPortal = {
        x: (exitRoom.cx + 0.5) * DUNGEON_TILE,
        y: (exitRoom.cy + 0.5) * DUNGEON_TILE,
      };
    }
  }

  return {
    dungeonId,
    cols,
    rows,
    width: cols * DUNGEON_TILE,
    height: rows * DUNGEON_TILE,
    grid,
    rooms,
    spawnX,
    spawnY,
    barriers,
    spawns,
    chests,
    nodes,
    exitPortal,
  };
}
