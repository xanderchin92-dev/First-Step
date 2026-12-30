import { ModalType } from '../data/types';

export const VILLAGE_TILE = 32;
export const VILLAGE_COLS = 44; // 1408 px wide
export const VILLAGE_ROWS = 32; // 1024 px tall
export const VILLAGE_WIDTH = VILLAGE_COLS * VILLAGE_TILE;
export const VILLAGE_HEIGHT = VILLAGE_ROWS * VILLAGE_TILE;

export interface VillageBuildingDef {
  id: string;
  textureKey: string;
  label: string;
  x: number;
  y: number;
  scale: number;
  collider: { w: number; h: number; offsetY: number };
  steppingStonesOffsetY: number;
  lanternOffsets?: Array<{ dx: number; dy: number }>;
}

export interface VillageNpcPlacement {
  id: string;
  name: string;
  role: string;
  texturePrefix: string;
  x: number;
  y: number;
  modal: ModalType;
}

export interface VillageNodePlacement {
  id: string;
  itemId: 'moss_herb' | 'oak_timber' | 'iron_ore' | 'emerald_shard';
  x: number;
  y: number;
}

export interface VillagePropPlacement {
  texture: string;
  x: number;
  y: number;
  collider?: { w: number; h: number; offsetY?: number };
  animatedClothesline?: boolean;
  pointLight?: { dx: number; dy: number; scale: number; alpha: number };
}

export const VILLAGE_SPAWN = { x: 690, y: 568 };

// Northern Raised Stone Terrace cliff line Y & 3 wide stair openings
export const TERRACE_CLIFF_Y = 374;
export const TERRACE_STAIRS: Array<{ x: number; y: number; width: number }> = [
  { x: 310, y: TERRACE_CLIFF_Y, width: 92 },
  { x: 695, y: TERRACE_CLIFF_Y, width: 94 },
  { x: 1005, y: TERRACE_CLIFF_Y, width: 92 },
];

// Eastern Brook Bridge crossings (Lower Pond Bridge + Upper Woodland Bridge)
export const BROOK_BRIDGE = { x: 1126, y: 536 };
export const BROOK_GATE_BRIDGE = { x: 1152, y: 278 };

// Buildings scaled up (~1.22x-1.25x) so doors, stairs & awnings feel natural beside tall 32x48 characters!
export const VILLAGE_BUILDINGS: VillageBuildingDef[] = [
  {
    id: 'b_townhall',
    textureKey: 'building_town_hall',
    label: "Elder Rowan's Town Hall",
    x: 742,
    y: 266,
    scale: 1.22,
    collider: { w: 164, h: 60, offsetY: -30 },
    steppingStonesOffsetY: 18,
    lanternOffsets: [
      { dx: -28, dy: -24 },
      { dx: 28, dy: -24 },
    ],
  },
  {
    id: 'b_dojo',
    textureKey: 'building_dojo',
    label: "Tiffany's Training Dojo",
    x: 292,
    y: 288,
    scale: 1.22,
    collider: { w: 166, h: 56, offsetY: -28 },
    steppingStonesOffsetY: 18,
    lanternOffsets: [
      { dx: -26, dy: -28 },
      { dx: 26, dy: -28 },
    ],
  },
  {
    id: 'b_blacksmith',
    textureKey: 'building_blacksmith',
    label: "Garrick's Blacksmith",
    x: 1006,
    y: 292,
    scale: 1.22,
    collider: { w: 146, h: 56, offsetY: -28 },
    steppingStonesOffsetY: 18,
    lanternOffsets: [{ dx: 32, dy: -26 }],
  },
  {
    id: 'b_tent',
    textureKey: 'building_tent',
    label: "Irin's Familiar Sanctuary",
    x: 332,
    y: 682,
    scale: 1.24,
    collider: { w: 168, h: 56, offsetY: -28 },
    steppingStonesOffsetY: 18,
    lanternOffsets: [
      { dx: -30, dy: -28 },
      { dx: 22, dy: -28 },
    ],
  },
  {
    id: 'b_potion',
    textureKey: 'building_potion_shop',
    label: "Mirella's Potion Shop",
    x: 758,
    y: 754,
    scale: 1.24,
    collider: { w: 142, h: 56, offsetY: -28 },
    steppingStonesOffsetY: 18,
    lanternOffsets: [{ dx: -28, dy: -30 }],
  },
];

export const VILLAGE_NPCS: VillageNpcPlacement[] = [
  {
    id: 'npc_rowan',
    name: 'Elder Rowan',
    role: 'Quests & Camp Upgrades',
    texturePrefix: 'npc_rowan',
    x: 742,
    y: 300,
    modal: 'rowan',
  },
  {
    id: 'npc_tiffany',
    name: 'Tiffany',
    role: 'Dojo Stats & Skills',
    texturePrefix: 'npc_tiffany',
    x: 292,
    y: 322,
    modal: 'tiffany',
  },
  {
    id: 'npc_garrick',
    name: 'Garrick',
    role: 'Blacksmith Forge',
    texturePrefix: 'npc_garrick',
    x: 1006,
    y: 326,
    modal: 'garrick',
  },
  {
    id: 'npc_irin',
    name: 'Irin',
    role: 'Pet Familiar Sanctuary',
    texturePrefix: 'npc_irin',
    x: 332,
    y: 714,
    modal: 'irin',
  },
  {
    id: 'npc_mirella',
    name: 'Mirella',
    role: 'Potions & Trade',
    texturePrefix: 'npc_mirella',
    x: 758,
    y: 786,
    modal: 'mirella',
  },
  {
    id: 'npc_finn',
    name: 'Old Finn',
    role: 'Eastern Fishing Pond',
    texturePrefix: 'npc_finn',
    x: 1126,
    y: 722,
    modal: 'finn',
  },
];

export const VILLAGE_HEARTH = { x: 692, y: 506 };
// Dungeon Gate moved cleanly to the LEFT of Elder Rowan's Town Hall!
export const VILLAGE_PORTAL = { x: 540, y: 266 };
export const VILLAGE_DUMMY = { x: 424, y: 318 };

export const VILLAGE_GATHER_NODES: VillageNodePlacement[] = [
  { id: 'n_herb_1', itemId: 'moss_herb', x: 152, y: 270 },
  { id: 'n_herb_2', itemId: 'moss_herb', x: 192, y: 510 },
  { id: 'n_herb_3', itemId: 'moss_herb', x: 545, y: 856 },
  { id: 'n_timber_1', itemId: 'oak_timber', x: 164, y: 790 },
  { id: 'n_timber_2', itemId: 'oak_timber', x: 446, y: 204 },
  { id: 'n_timber_3', itemId: 'oak_timber', x: 968, y: 868 },
  { id: 'n_iron_1', itemId: 'iron_ore', x: 882, y: 198 },
  { id: 'n_iron_2', itemId: 'iron_ore', x: 1268, y: 448 },
  { id: 'n_emerald_1', itemId: 'emerald_shard', x: 1268, y: 280 },
  { id: 'n_emerald_2', itemId: 'emerald_shard', x: 238, y: 892 },
];

export const VILLAGE_PROPS: VillagePropPlacement[] = [
  // Market Stalls tucked cleanly onto grassy lawns beside Mirella's & Irin's (leaving all roads & doorways wide open!)
  { texture: 'prop_stall_potion', x: 598, y: 836, collider: { w: 56, h: 18, offsetY: -6 } },
  { texture: 'prop_stall_potion', x: 924, y: 786, collider: { w: 56, h: 18, offsetY: -6 } },
  { texture: 'prop_stall_sanctuary', x: 204, y: 734, collider: { w: 56, h: 18, offsetY: -6 } },

  // Weathered barrels, stacked crates, terracotta clay pots & signposts tucked neatly against building corners (off roads!)
  { texture: 'prop_barrels', x: 1094, y: 274, collider: { w: 22, h: 10, offsetY: -4 } },
  { texture: 'prop_crates', x: 912, y: 266, collider: { w: 24, h: 10, offsetY: -4 } },
  { texture: 'prop_barrels', x: 848, y: 734, collider: { w: 22, h: 10, offsetY: -4 } },
  { texture: 'prop_crates', x: 658, y: 734, collider: { w: 24, h: 10, offsetY: -4 } },
  { texture: 'prop_crates', x: 636, y: 244, collider: { w: 24, h: 10, offsetY: -4 } },
  { texture: 'prop_barrels', x: 228, y: 668, collider: { w: 22, h: 10, offsetY: -4 } },
  { texture: 'prop_clay_pots', x: 844, y: 256 },
  { texture: 'prop_clay_pots', x: 836, y: 762 },
  { texture: 'prop_clay_pots', x: 432, y: 664 },
  { texture: 'prop_clay_pots', x: 194, y: 288 },
  { texture: 'prop_signpost', x: 626, y: 416 },
  { texture: 'prop_signpost', x: 774, y: 418 },
  { texture: 'prop_signpost', x: 546, y: 564 },

  // Fluttering village clotheslines placed in grassy side yards (never blocking walking lanes!)
  { texture: 'prop_clothesline_0', x: 214, y: 458, animatedClothesline: true, collider: { w: 48, h: 8, offsetY: -4 } },
  { texture: 'prop_clothesline_0', x: 534, y: 644, animatedClothesline: true, collider: { w: 48, h: 8, offsetY: -4 } },
  { texture: 'prop_clothesline_0', x: 938, y: 664, animatedClothesline: true, collider: { w: 48, h: 8, offsetY: -4 } },

  // Low mossy stone walls tucked strictly along the terrace cliff edge (away from all 3 stairways!)
  { texture: 'prop_stone_wall_h', x: 585, y: 360, collider: { w: 44, h: 8, offsetY: -4 } },
  { texture: 'prop_stone_wall_h', x: 814, y: 360, collider: { w: 44, h: 8, offsetY: -4 } },
  { texture: 'prop_stone_wall_h', x: 212, y: 360, collider: { w: 44, h: 8, offsetY: -4 } },

  // Woodland fences framing the southern meadow edge cleanly (never crossing the Market Loop!)
  { texture: 'prop_wood_fence_h', x: 266, y: 812, collider: { w: 40, h: 8, offsetY: -4 } },
  { texture: 'prop_wood_fence_h', x: 432, y: 818, collider: { w: 40, h: 8, offsetY: -4 } },
  { texture: 'prop_wood_fence_h', x: 964, y: 834, collider: { w: 40, h: 8, offsetY: -4 } },

  // Warm wooden street lanterns set neatly along grassy road shoulders (never in road centers, zero collision snag!)
  { texture: 'prop_hd_lamppost', x: 598, y: 444, pointLight: { dx: -2, dy: -34, scale: 0.95, alpha: 0.44 } },
  { texture: 'prop_hd_lamppost', x: 794, y: 444, pointLight: { dx: -2, dy: -34, scale: 0.95, alpha: 0.44 } },
  { texture: 'prop_hd_lamppost', x: 594, y: 598, pointLight: { dx: -2, dy: -34, scale: 0.92, alpha: 0.42 } },
  { texture: 'prop_hd_lamppost', x: 804, y: 598, pointLight: { dx: -2, dy: -34, scale: 0.92, alpha: 0.42 } },
  { texture: 'prop_hd_lamppost', x: 392, y: 424, pointLight: { dx: -2, dy: -34, scale: 0.85, alpha: 0.40 } },
  { texture: 'prop_hd_lamppost', x: 468, y: 262, pointLight: { dx: -2, dy: -34, scale: 0.85, alpha: 0.42 } },
  { texture: 'prop_hd_lamppost', x: 926, y: 426, pointLight: { dx: -2, dy: -34, scale: 0.85, alpha: 0.40 } },
  { texture: 'prop_hd_lamppost', x: 1054, y: 454, pointLight: { dx: -2, dy: -34, scale: 0.9, alpha: 0.42 } },
  { texture: 'prop_hd_lamppost', x: 452, y: 598, pointLight: { dx: -2, dy: -34, scale: 0.85, alpha: 0.38 } },
  { texture: 'prop_hd_lamppost', x: 866, y: 694, pointLight: { dx: -2, dy: -34, scale: 0.85, alpha: 0.38 } },

  // Shoreline reeds & cattails lining the Eastern Woodland Brook & Fishing Pond!
  { texture: 'prop_reeds', x: 1106, y: 468 },
  { texture: 'prop_reeds', x: 1168, y: 446 },
  { texture: 'prop_reeds', x: 1102, y: 604 },
  { texture: 'prop_reeds', x: 1164, y: 626 },
  { texture: 'prop_reeds', x: 1134, y: 806 },
  { texture: 'prop_reeds', x: 1296, y: 676 },
  { texture: 'prop_reeds', x: 1304, y: 786 },
  { texture: 'prop_reeds', x: 1218, y: 834 },

  // Clustered leafy flowering bushes tucked on open grassy borders
  { texture: 'prop_bush_0', x: 454, y: 218 },
  { texture: 'prop_bush_1', x: 866, y: 238 },
  { texture: 'prop_bush_0', x: 184, y: 318 },
  { texture: 'prop_bush_1', x: 454, y: 452 },
  { texture: 'prop_bush_0', x: 526, y: 464 },
  { texture: 'prop_bush_1', x: 856, y: 458 },
  { texture: 'prop_bush_0', x: 978, y: 566 },
  { texture: 'prop_bush_1', x: 492, y: 806 },
  { texture: 'prop_bush_0', x: 642, y: 848 },
  { texture: 'prop_bush_1', x: 882, y: 836 },
  { texture: 'prop_bush_0', x: 1052, y: 668 },
  { texture: 'prop_bush_1', x: 1096, y: 836 },
];
