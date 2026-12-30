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
  // Scaled handcrafted Market Stalls framing Mirella's Potion Shop & Irin's Sanctuary
  { texture: 'prop_stall_potion', x: 590, y: 734, collider: { w: 62, h: 20, offsetY: -8 } },
  { texture: 'prop_stall_potion', x: 904, y: 746, collider: { w: 62, h: 20, offsetY: -8 } },
  { texture: 'prop_stall_sanctuary', x: 478, y: 696, collider: { w: 62, h: 20, offsetY: -8 } },

  // Weathered barrels, stacked crates, terracotta clay pots & directional signposts
  { texture: 'prop_barrels', x: 1094, y: 312, collider: { w: 26, h: 12, offsetY: -4 } },
  { texture: 'prop_crates', x: 912, y: 306, collider: { w: 28, h: 12, offsetY: -4 } },
  { texture: 'prop_barrels', x: 846, y: 766, collider: { w: 26, h: 12, offsetY: -4 } },
  { texture: 'prop_crates', x: 528, y: 748, collider: { w: 28, h: 12, offsetY: -4 } },
  { texture: 'prop_crates', x: 642, y: 286, collider: { w: 28, h: 12, offsetY: -4 } },
  { texture: 'prop_barrels', x: 222, y: 694, collider: { w: 26, h: 12, offsetY: -4 } },
  { texture: 'prop_clay_pots', x: 834, y: 294, collider: { w: 22, h: 10, offsetY: -3 } },
  { texture: 'prop_clay_pots', x: 676, y: 774, collider: { w: 22, h: 10, offsetY: -3 } },
  { texture: 'prop_clay_pots', x: 416, y: 702, collider: { w: 22, h: 10, offsetY: -3 } },
  { texture: 'prop_clay_pots', x: 208, y: 314, collider: { w: 22, h: 10, offsetY: -3 } },
  { texture: 'prop_signpost', x: 626, y: 312, collider: { w: 12, h: 8, offsetY: -2 } },
  { texture: 'prop_signpost', x: 758, y: 428, collider: { w: 12, h: 8, offsetY: -2 } },
  { texture: 'prop_signpost', x: 560, y: 524, collider: { w: 12, h: 8, offsetY: -2 } },

  // Fluttering village clotheslines
  { texture: 'prop_clothesline_0', x: 248, y: 458, animatedClothesline: true, collider: { w: 54, h: 10, offsetY: -4 } },
  { texture: 'prop_clothesline_0', x: 560, y: 616, animatedClothesline: true, collider: { w: 54, h: 10, offsetY: -4 } },
  { texture: 'prop_clothesline_0', x: 960, y: 646, animatedClothesline: true, collider: { w: 54, h: 10, offsetY: -4 } },

  // Low mossy stone walls & woodland fences
  { texture: 'prop_stone_wall_h', x: 585, y: 360, collider: { w: 48, h: 10, offsetY: -4 } },
  { texture: 'prop_stone_wall_h', x: 814, y: 360, collider: { w: 48, h: 10, offsetY: -4 } },
  { texture: 'prop_stone_wall_h', x: 212, y: 360, collider: { w: 48, h: 10, offsetY: -4 } },
  { texture: 'prop_wood_fence_h', x: 234, y: 742, collider: { w: 44, h: 10, offsetY: -4 } },
  { texture: 'prop_wood_fence_h', x: 428, y: 748, collider: { w: 44, h: 10, offsetY: -4 } },
  { texture: 'prop_wood_fence_h', x: 552, y: 774, collider: { w: 44, h: 10, offsetY: -4 } },
  { texture: 'prop_wood_fence_h', x: 954, y: 774, collider: { w: 44, h: 10, offsetY: -4 } },

  // Wrought-iron warm amber lampposts (zero neon green — warm sunlit golden-amber pools!)
  { texture: 'prop_hd_lamppost', x: 604, y: 454, collider: { w: 10, h: 8, offsetY: -2 }, pointLight: { dx: -2, dy: -34, scale: 0.95, alpha: 0.44 } },
  { texture: 'prop_hd_lamppost', x: 786, y: 454, collider: { w: 10, h: 8, offsetY: -2 }, pointLight: { dx: -2, dy: -34, scale: 0.95, alpha: 0.44 } },
  { texture: 'prop_hd_lamppost', x: 598, y: 586, collider: { w: 10, h: 8, offsetY: -2 }, pointLight: { dx: -2, dy: -34, scale: 0.92, alpha: 0.42 } },
  { texture: 'prop_hd_lamppost', x: 794, y: 588, collider: { w: 10, h: 8, offsetY: -2 }, pointLight: { dx: -2, dy: -34, scale: 0.92, alpha: 0.42 } },
  { texture: 'prop_hd_lamppost', x: 382, y: 402, collider: { w: 10, h: 8, offsetY: -2 }, pointLight: { dx: -2, dy: -34, scale: 0.85, alpha: 0.40 } },
  { texture: 'prop_hd_lamppost', x: 478, y: 292, collider: { w: 10, h: 8, offsetY: -2 }, pointLight: { dx: -2, dy: -34, scale: 0.85, alpha: 0.42 } },
  { texture: 'prop_hd_lamppost', x: 942, y: 402, collider: { w: 10, h: 8, offsetY: -2 }, pointLight: { dx: -2, dy: -34, scale: 0.85, alpha: 0.40 } },
  { texture: 'prop_hd_lamppost', x: 1064, y: 482, collider: { w: 10, h: 8, offsetY: -2 }, pointLight: { dx: -2, dy: -34, scale: 0.9, alpha: 0.42 } },
  { texture: 'prop_hd_lamppost', x: 422, y: 616, collider: { w: 10, h: 8, offsetY: -2 }, pointLight: { dx: -2, dy: -34, scale: 0.85, alpha: 0.38 } },
  { texture: 'prop_hd_lamppost', x: 866, y: 676, collider: { w: 10, h: 8, offsetY: -2 }, pointLight: { dx: -2, dy: -34, scale: 0.85, alpha: 0.38 } },

  // Shoreline reeds & cattails lining the Eastern Woodland Brook & Fishing Pond!
  { texture: 'prop_reeds', x: 1106, y: 468 },
  { texture: 'prop_reeds', x: 1168, y: 446 },
  { texture: 'prop_reeds', x: 1102, y: 604 },
  { texture: 'prop_reeds', x: 1164, y: 626 },
  { texture: 'prop_reeds', x: 1134, y: 806 },
  { texture: 'prop_reeds', x: 1296, y: 676 },
  { texture: 'prop_reeds', x: 1304, y: 786 },
  { texture: 'prop_reeds', x: 1218, y: 834 },

  // Clustered leafy flowering bushes
  { texture: 'prop_bush_0', x: 454, y: 246 },
  { texture: 'prop_bush_1', x: 856, y: 274 },
  { texture: 'prop_bush_0', x: 194, y: 312 },
  { texture: 'prop_bush_1', x: 454, y: 456 },
  { texture: 'prop_bush_0', x: 526, y: 486 },
  { texture: 'prop_bush_1', x: 856, y: 472 },
  { texture: 'prop_bush_0', x: 988, y: 562 },
  { texture: 'prop_bush_1', x: 492, y: 786 },
  { texture: 'prop_bush_0', x: 642, y: 824 },
  { texture: 'prop_bush_1', x: 882, y: 826 },
  { texture: 'prop_bush_0', x: 1064, y: 662 },
  { texture: 'prop_bush_1', x: 1096, y: 832 },
];
