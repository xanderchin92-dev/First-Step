import { DUNGEON_BY_ID } from '../data/dungeons';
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
  x: number; // tile left
  y: number; // tile top
  w: number; // tile width
  h: number; // tile height
  cx: number; // center tile x
  cy: number; // center tile y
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
 * 3-Level Tunnel-and-Room Procedural Dungeon Generator:
 * - Inspired by classic tabletop room-and-corridor dungeon architecture:
 *   distinct stone chambers linked by winding narrow 2–3 tile tunnels, L-bends,
 *   T-junctions, flanking loops, and hidden dead-end treasure alcoves.
 * - Escalating complexity across Mossveil Ruins' 3 barrier tiers:
 *   * Barrier 1 (Slightly Easy): 5 interconnected rooms, readable branching tunnels, boss tucked in a far side room.
 *   * Barrier 2 (Medium): 7 rooms, winding L-bends & loop corridors, 2 treasure alcoves, boss hidden in a deep room.
 *   * Barrier 3 (Complicated Labyrinth): 9 rooms across a 3x3 branching tunnel network with false turns,
 *     crossroads, treasure vaults, and the Overgrown Warden hidden in one of the deep labyrinth rooms!
 * - Misty Emerald Deepwood: 7 interconnected twilight glade rooms linked by gnarled root tunnels.
 */
export function generateDungeon(dungeonId: DungeonId): GeneratedDungeon {
  const def = DUNGEON_BY_ID[dungeonId];
  const zoneCount = def.phases.length;

  const zoneW = dungeonId === 'misty_deepwood' ? 38 : 34;
  const rows = 30;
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

  /**
   * Carves an organic right-angle dogleg tunnel (width 2 or 3 tiles) between two tile points.
   */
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
    role: DungeonRoom['role']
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
  let spawnY = 15 * DUNGEON_TILE;
  let exitPortal = { x: (cols - 6) * DUNGEON_TILE, y: 15 * DUNGEON_TILE };

  for (let z = 0; z < zoneCount; z++) {
    const phase = def.phases[z];
    const ox = 2 + z * zoneW;
    const complexity: 1 | 2 | 3 =
      dungeonId === 'misty_deepwood' ? 2 : z === 0 ? 1 : z === 1 ? 2 : 3;

    const zoneRooms: DungeonRoom[] = [];
    const gateY = 14; // Central barrier corridor Y

    // Every zone begins with an Entry Vestibule room on the West side
    const entryRoom = makeRoom(`z${z}_entry`, z, ox + 1, gateY - 3, 6, 6, 'entry');
    zoneRooms.push(entryRoom);

    if (z === 0) {
      spawnX = (entryRoom.cx + 0.5) * DUNGEON_TILE;
      spawnY = (entryRoom.cy + 0.5) * DUNGEON_TILE;
    }

    if (complexity === 1) {
      // === BARRIER 1 (SLIGHTLY EASY): 5 Clean Rooms + Winding Branching Tunnels ===
      const midRoom = makeRoom(`z${z}_mid`, z, ox + 11, 12 + jitter(1), 7, 6, 'skirmish');
      const northRoom = makeRoom(`z${z}_n`, z, ox + 11 + jitter(2), 3, 6, 5, 'skirmish');
      const southRoom = makeRoom(`z${z}_s`, z, ox + 13 + jitter(2), 22, 6, 5, 'skirmish');
      const eastRoom = makeRoom(`z${z}_e`, z, ox + 22, 11 + jitter(2), 7, 7, 'skirmish');
      zoneRooms.push(midRoom, northRoom, southRoom, eastRoom);

      // Connect with crisp 3-tile main tunnels and 2-tile side branches
      carveTunnel(entryRoom.cx, entryRoom.cy, midRoom.cx, midRoom.cy, 3, true);
      carveTunnel(midRoom.cx, midRoom.cy, northRoom.cx, northRoom.cy, 3, false);
      carveTunnel(midRoom.cx, midRoom.cy, southRoom.cx, southRoom.cy, 3, false);
      carveTunnel(midRoom.cx, midRoom.cy, eastRoom.cx, eastRoom.cy, 3, true);
      // Optional scenic shortcut tunnel from north or south to east room
      if (Math.random() > 0.5) {
        carveTunnel(northRoom.cx, northRoom.cy, eastRoom.cx, eastRoom.cy, 2, true);
      } else {
        carveTunnel(southRoom.cx, southRoom.cy, eastRoom.cx, eastRoom.cy, 2, true);
      }

      // Hide the Elite Boss inside one of the far rooms (northRoom, southRoom, or eastRoom — randomly!)
      const bossCandidates = [northRoom, southRoom, eastRoom];
      const bossRoom = pick(bossCandidates);
      bossRoom.role = 'boss';
      const treasureRoom = bossCandidates.find((r) => r !== bossRoom)!;
      treasureRoom.role = 'treasure';

      // Connect East Room to Zone Barrier Exit (bend vertically INSIDE eastRoom, stopping 2 tiles before barrier wall!)
      carveTunnel(eastRoom.cx, eastRoom.cy, ox + zoneW - 4, gateY, 3, false);
    } else if (complexity === 2) {
      // === BARRIER 2 (MEDIUM): 7 Interconnected Rooms, Dogleg Tunnels & Hidden Vaults ===
      const nwRoom = makeRoom(`z${z}_nw`, z, ox + 4 + jitter(1), 3, 6, 5, 'skirmish');
      const swRoom = makeRoom(`z${z}_sw`, z, ox + 5 + jitter(1), 22, 6, 5, 'skirmish');
      const centerRoom = makeRoom(`z${z}_c`, z, ox + 13, 12 + jitter(1), 7, 6, 'skirmish');
      const ncRoom = makeRoom(`z${z}_nc`, z, ox + 14 + jitter(2), 3, 6, 5, 'skirmish');
      const scRoom = makeRoom(`z${z}_sc`, z, ox + 15 + jitter(2), 22, 6, 5, 'skirmish');
      const neRoom = makeRoom(`z${z}_ne`, z, ox + 24, 4 + jitter(1), 7, 6, 'skirmish');
      const seRoom = makeRoom(`z${z}_se`, z, ox + 24, 20 + jitter(1), 7, 6, 'skirmish');
      zoneRooms.push(nwRoom, swRoom, centerRoom, ncRoom, scRoom, neRoom, seRoom);

      // Winding L-bend & T-junction tunnel network (inspired by Picture 2 & 3!)
      carveTunnel(entryRoom.cx, entryRoom.cy, nwRoom.cx, nwRoom.cy, 2, false);
      carveTunnel(entryRoom.cx, entryRoom.cy, centerRoom.cx, centerRoom.cy, 3, true);
      carveTunnel(entryRoom.cx, entryRoom.cy, swRoom.cx, swRoom.cy, 2, false);

      carveTunnel(nwRoom.cx, nwRoom.cy, ncRoom.cx, ncRoom.cy, 2, true);
      carveTunnel(centerRoom.cx, centerRoom.cy, ncRoom.cx, ncRoom.cy, 3, false);
      carveTunnel(centerRoom.cx, centerRoom.cy, scRoom.cx, scRoom.cy, 3, false);
      carveTunnel(swRoom.cx, swRoom.cy, scRoom.cx, scRoom.cy, 2, true);

      carveTunnel(ncRoom.cx, ncRoom.cy, neRoom.cx, neRoom.cy, 3, true);
      carveTunnel(scRoom.cx, scRoom.cy, seRoom.cx, seRoom.cy, 3, true);
      carveTunnel(neRoom.cx, neRoom.cy, seRoom.cx, seRoom.cy, 3, false); // East vertical spine

      // Hide Boss inside one of the deep eastern/far rooms!
      const bossCandidates = [neRoom, seRoom, ncRoom, scRoom];
      const bossRoom = pick(bossCandidates);
      bossRoom.role = 'boss';

      // Designate 2 hidden treasure vault rooms among remaining off-branch rooms
      const treasCandidates = [nwRoom, swRoom, ncRoom, scRoom, neRoom, seRoom].filter(
        (r) => r !== bossRoom
      );
      treasCandidates[0].role = 'treasure';
      treasCandidates[1].role = 'treasure';

      // Connect Eastern Spine to Barrier / Exit (stopping 2 tiles west of barrier bulkhead)
      carveTunnel(neRoom.cx, gateY, ox + zoneW - 4, gateY, 3, false);
    } else {
      // === BARRIER 3 (COMPLICATED LABYRINTH): 9 Rooms, Winding Maze Tunnels, False Turns & Hidden Sanctum ===
      const rNW = makeRoom(`z${z}_nw`, z, ox + 3, 3, 6, 5, 'skirmish');
      const rSW = makeRoom(`z${z}_sw`, z, ox + 3, 22, 6, 5, 'skirmish');
      const rN1 = makeRoom(`z${z}_n1`, z, ox + 12, 3, 6, 5, 'skirmish');
      const rC1 = makeRoom(`z${z}_c1`, z, ox + 11, 12, 6, 6, 'skirmish');
      const rS1 = makeRoom(`z${z}_s1`, z, ox + 12, 22, 6, 5, 'skirmish');
      const rNE = makeRoom(`z${z}_ne`, z, ox + 22, 3, 7, 6, 'skirmish');
      const rCE = makeRoom(`z${z}_ce`, z, ox + 21, 12, 7, 6, 'skirmish');
      const rSE = makeRoom(`z${z}_se`, z, ox + 22, 21, 7, 6, 'skirmish');
      zoneRooms.push(rNW, rSW, rN1, rC1, rS1, rNE, rCE, rSE);

      // Complex multi-branch labyrinth tunnels with randomized dead-ends & flanking paths (Pictures 3 & 4!)
      carveTunnel(entryRoom.cx, entryRoom.cy, rNW.cx, rNW.cy, 2, false);
      carveTunnel(entryRoom.cx, entryRoom.cy, rSW.cx, rSW.cy, 2, false);
      carveTunnel(entryRoom.cx, entryRoom.cy, rC1.cx, rC1.cy, 3, true);

      // Mid-labyrinth zig-zags
      carveTunnel(rNW.cx, rNW.cy, rN1.cx, rN1.cy, 2, true);
      carveTunnel(rC1.cx, rC1.cy, rN1.cx, rN1.cy, 2, false);
      carveTunnel(rC1.cx, rC1.cy, rS1.cx, rS1.cy, 2, false);
      carveTunnel(rSW.cx, rSW.cy, rS1.cx, rS1.cy, 2, true);

      // East labyrinth branches (intentionally asymmetrical so player explores multiple tunnels!)
      if (Math.random() > 0.5) {
        carveTunnel(rN1.cx, rN1.cy, rNE.cx, rNE.cy, 2, true);
        carveTunnel(rNE.cx, rNE.cy, rCE.cx, rCE.cy, 3, false);
        carveTunnel(rC1.cx, rC1.cy, rCE.cx, rCE.cy, 2, true);
        carveTunnel(rS1.cx, rS1.cy, rSE.cx, rSE.cy, 2, true);
        carveTunnel(rCE.cx, rCE.cy, rSE.cx, rSE.cy, 3, false);
      } else {
        carveTunnel(rN1.cx, rN1.cy, rNE.cx, rNE.cy, 2, true);
        carveTunnel(rS1.cx, rS1.cy, rSE.cx, rSE.cy, 2, true);
        carveTunnel(rSE.cx, rSE.cy, rCE.cx, rCE.cy, 3, false);
        carveTunnel(rNE.cx, rNE.cy, rCE.cx, rCE.cy, 2, false);
      }

      // Add 2 narrow side treasure dead-end alcoves off the tunnels
      const alcoveX = ox + 17;
      carveTunnel(rC1.cx, rC1.cy, alcoveX, 8, 2, true);
      carveRect(alcoveX - 1, 7, 3, 3);

      // Hide Overgrown Warden in ONE of the deep eastern/far rooms of the labyrinth!
      const bossPool = [rNE, rSE, rCE, rN1, rS1];
      const bossRoom = pick(bossPool);
      bossRoom.role = 'boss';

      // Place 2–3 hidden treasure rooms across the labyrinth
      const treasPool = [rNW, rSW, rNE, rSE, rN1, rS1].filter((r) => r !== bossRoom);
      treasPool[0].role = 'treasure';
      treasPool[1].role = 'treasure';

      // Connect Eastern Central Chamber to Final Victory Portal room
      carveTunnel(rCE.cx, rCE.cy, ox + zoneW - 4, gateY, 3, false);
    }

    // === POPULATE ROOMS WITH MONSTERS, HIDDEN ELITE BOSS, CHESTS & VEINS ===
    let extraBarrier3RangedElitePlaced = false;
    for (const room of zoneRooms) {
      const rx = (room.cx + 0.5) * DUNGEON_TILE;
      const ry = (room.cy + 0.5) * DUNGEON_TILE;

      if (room.role === 'entry') continue;

      if (room.role === 'boss') {
        // Hidden Elite Boss guarding its chamber!
        spawns.push({
          monsterId: phase.eliteId,
          x: rx,
          y: ry,
          zoneIndex: z,
          isElite: true,
          unlocksBarrier: true,
        });
        // Barrier 3 Boss Room: also station a Ranged Elite (Verdant Spore Archon) alongside the final boss!
        if (dungeonId === 'mossveil_ruins' && z === 2) {
          spawns.push({
            monsterId: 'verdant_arcanist',
            x: rx + 54,
            y: ry - 26,
            zoneIndex: z,
            isElite: true,
            unlocksBarrier: true,
          });
          spawns.push({
            monsterId: pick(phase.monsters),
            x: rx - 50,
            y: ry + 26,
            zoneIndex: z,
            isElite: false,
          });
        } else {
          // 1–2 honor-guard regular monsters flanking the boss room
          const guards = complexity >= 2 ? 2 : 1;
          for (let g = 0; g < guards; g++) {
            spawns.push({
              monsterId: pick(phase.monsters),
              x: rx + (g === 0 ? -48 : 48),
              y: ry + (g === 0 ? 28 : -24),
              zoneIndex: z,
              isElite: false,
            });
          }
        }
      } else if (room.role === 'treasure') {
        chests.push({
          id: `chest_${room.id}`,
          x: rx,
          y: ry - 12,
          zoneIndex: z,
          gold: 18 + z * 14 + Math.floor(Math.random() * 14),
          itemId: pick(chestMaterials),
          itemCount: 1 + (Math.random() > 0.5 ? 1 : 0),
        });
        nodes.push({
          id: `node_${room.id}`,
          itemId: pick(nodePool),
          x: rx + 36,
          y: ry + 20,
          zoneIndex: z,
        });
        // Guard the treasure vault with 1–2 monsters
        const guardCount = complexity === 3 ? 2 : 1;
        for (let g = 0; g < guardCount; g++) {
          spawns.push({
            monsterId: pick(phase.monsters),
            x: rx - 30 + g * 52,
            y: ry + 22,
            zoneIndex: z,
            isElite: false,
          });
        }
      } else {
        // Barrier 3: Add an extra roaming Ranged Elite (Verdant Spore Archon) in one labyrinth skirmish chamber!
        if (dungeonId === 'mossveil_ruins' && z === 2 && !extraBarrier3RangedElitePlaced) {
          extraBarrier3RangedElitePlaced = true;
          spawns.push({
            monsterId: 'verdant_arcanist',
            x: rx,
            y: ry,
            zoneIndex: z,
            isElite: true,
            unlocksBarrier: false,
          });
        }
        // Skirmish room: 2–3 randomized monsters + occasional resource vein
        const count = complexity === 1 ? 2 : Math.random() > 0.45 ? 3 : 2;
        for (let m = 0; m < count; m++) {
          const mx = (room.x + 1.5 + Math.random() * Math.max(1, room.w - 3)) * DUNGEON_TILE;
          const my = (room.y + 1.5 + Math.random() * Math.max(1, room.h - 3)) * DUNGEON_TILE;
          spawns.push({
            monsterId: pick(phase.monsters),
            x: mx,
            y: my,
            zoneIndex: z,
            isElite: false,
          });
        }
        if (Math.random() > 0.55) {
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

    // === ARCANE BARRIER PASSAGE BETWEEN ZONES (OR VICTORY PORTAL IN FINAL ZONE) ===
    if (z < zoneCount - 1) {
      const gateX = ox + zoneW - 2;
      // CRITICAL FIX: Seal the entire vertical divider bulkhead across ALL rows at gateX & gateX+1
      // so NO tunnel or room jitter can ever create a bypass hole above or below the barrier!
      for (let y = 0; y < rows; y++) {
        grid[y][gateX] = 1;
        if (gateX + 1 < cols) grid[y][gateX + 1] = 1;
      }
      // Open ONLY the exact 3-tile central doorway (y = gateY-1 .. gateY+1) sealed 100% by the barrier!
      carveRect(gateX - 2, gateY - 1, 6, 3);
      barriers.push({
        zoneIndex: z,
        tileX: gateX,
        yStart: gateY - 1,
        yEnd: gateY + 1,
      });
    } else {
      const exitX = ox + zoneW - 3;
      const exitRoom = makeRoom(`z${z}_exit`, z, exitX - 2, gateY - 2, 5, 5, 'exit');
      carveTunnel(exitX - 5, gateY, exitRoom.cx, exitRoom.cy, 3, true);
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
