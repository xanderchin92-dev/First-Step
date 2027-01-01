import { ModalType } from '../data/types';
import { WalkablePolygon } from '../engine/CollisionSystem';

/**
 * Antigravity Village Floating-Island World Dimensions:
 * Full native 2000x1125 HD base map rendered cleanly at 1728x972 (exact 16:9 ratio)
 * with HiDPI devicePixelRatio backing resolution so grass, stone, and paths stay razor-sharp.
 */
export const VILLAGE_TILE = 32;
export const VILLAGE_WIDTH = 1728;
export const VILLAGE_HEIGHT = 972;

export interface VillageBuildingDef {
  id: string;
  textureKey: string;
  label: string;
  x: number;
  y: number;
  scale: number;
  originY?: number;
  collider: { w: number; h: number; offsetY: number };
  lanternOffsets?: Array<{ dx: number; dy: number }>;
  labelOffsetY?: number;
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
  scale?: number;
  originY?: number;
  flipX?: boolean;
  collider?: { w: number; h: number; offsetY?: number };
  pointLight?: { dx: number; dy: number; scale: number; alpha: number };
  shadowScale?: [number, number];
  isTree?: boolean;
}

// Spawn in the central Stone Well plaza by default, or on the bottom-right terrace outside the Dungeon Gate when returning!
export const VILLAGE_SPAWN = { x: 912, y: 506 };
export const VILLAGE_RETURN_SPAWN = { x: 1244, y: 768 };

export const VILLAGE_WELL = { x: 933, y: 462 };
export const VILLAGE_PORTAL = { x: 1316, y: 768 };
export const VILLAGE_SKILL_FLAG = { x: 1212, y: 842 };
export const VILLAGE_DUMMY = { x: 1172, y: 764 };

/**
 * Strict Floating-Island Walkable Polygons (1728x972 world coordinates):
 * Union covers the top-left monolith island & wooden bridge, upper-left terrace + stairs,
 * center-top Elder's Hall plateau + stairs, main central island plateau, upper-right Watchtower
 * plateau + stairs, southeast wooden arch bridge, and bottom-right stone/grass terrace.
 * Strictly blocks all cliff edges, upper & lower waterfalls, waterfall pond water, and sky voids!
 */
export const ANTIGRAVITY_WALKABLE_POLYGONS: WalkablePolygon[] = [
  // 1. Top-Left Monolith Island
  [
    [66, 200],
    [126, 178],
    [222, 198],
    [228, 232],
    [172, 252],
    [82, 236],
  ],
  // 2. Top-Left Wooden Bridge (seamless overlap with monolith island & upper-left grass terrace)
  [
    [170, 230],
    [206, 210],
    [398, 344],
    [354, 376],
  ],
  // 3. Upper-Left Grass Terrace + Stone Stairs (strictly west of the upper waterfall!)
  [
    [266, 398],
    [376, 342],
    [492, 344],
    [544, 386],
    [554, 458],
    [510, 496],
    [426, 466],
    [284, 450],
  ],
  // 4. Center-Top Raised Plateau (Elder's Hall) + Stone Stairs descending to Plaza
  [
    [612, 326],
    [736, 288],
    [856, 304],
    [868, 368],
    [838, 412],
    [758, 416],
    [658, 372],
  ],
  // 5. Main Central Island Plateau (carved cleanly around upper waterfall AND bottom-left pond water!)
  [
    [146, 574],
    [226, 514],
    [338, 480],
    [486, 486],
    [588, 466],
    [676, 424],
    [786, 372],
    [886, 338],
    [996, 358],
    [1048, 418],
    [1128, 468],
    [1108, 536],
    [986, 576],
    [846, 650],
    [774, 672],
    [674, 636],
    [618, 608],
    [536, 606],
    [436, 626],
    [430, 670],
    [330, 684],
    [214, 650],
  ],
  // 6. Upper-Right Stone Stairs + Watchtower Cliff Plateau
  [
    [1042, 426],
    [1112, 390],
    [1152, 422],
    [1084, 458],
  ],
  [
    [1068, 356],
    [1228, 316],
    [1360, 360],
    [1332, 412],
    [1212, 420],
    [1100, 412],
  ],
  // 7. Southeast Wooden Arch Bridge
  [
    [944, 548],
    [1016, 526],
    [1182, 656],
    [1098, 688],
  ],
  // 8. Bottom-Right Stone & Grass Terrace (Dungeon Gate + Tiffany + Training Outpost)
  [
    [1056, 704],
    [1186, 654],
    [1324, 722],
    [1426, 796],
    [1416, 896],
    [1346, 950],
    [1190, 950],
    [1166, 894],
    [1184, 816],
    [1066, 756],
  ],
];

// High-resolution magenta-keyed buildings placed cleanly to match the new Antigravity Village base map!
export const VILLAGE_BUILDINGS: VillageBuildingDef[] = [
  {
    id: 'b_townhall',
    textureKey: 'ag_house_upgraded_townhouse',
    label: "Elder Rowan's Hall",
    x: 752,
    y: 356,
    scale: 0.68,
    originY: 0.88,
    collider: { w: 132, h: 48, offsetY: -24 },
    lanternOffsets: [{ dx: -20, dy: -22 }, { dx: 22, dy: -18 }],
    labelOffsetY: -188,
  },
  {
    id: 'b_blacksmith',
    textureKey: 'ag_house_blacksmith',
    label: "Garrick's Forge",
    x: 934,
    y: 376,
    scale: 0.56,
    originY: 0.88,
    collider: { w: 118, h: 44, offsetY: -22 },
    lanternOffsets: [{ dx: -14, dy: -16 }, { dx: 16, dy: -16 }],
    labelOffsetY: -146,
  },
  {
    id: 'b_potion',
    textureKey: 'ag_house_stone_house',
    label: "Mirella's Potion Shop",
    x: 710,
    y: 502,
    scale: 0.63,
    originY: 0.88,
    collider: { w: 126, h: 46, offsetY: -23 },
    lanternOffsets: [{ dx: 16, dy: -16 }],
    labelOffsetY: -150,
  },
  {
    id: 'b_sanctuary',
    textureKey: 'ag_house_thatched_cottage',
    label: "Irin's Familiar Sanctuary",
    x: 348,
    y: 572,
    scale: 0.6,
    originY: 0.88,
    collider: { w: 138, h: 46, offsetY: -23 },
    lanternOffsets: [{ dx: 14, dy: -18 }],
    labelOffsetY: -146,
  },
  {
    id: 'b_watchtower',
    textureKey: 'ag_house_watchtower',
    label: 'Sky Watchtower',
    x: 1226,
    y: 382,
    scale: 0.58,
    originY: 0.9,
    collider: { w: 68, h: 36, offsetY: -18 },
    lanternOffsets: [{ dx: 0, dy: -112 }],
    labelOffsetY: -180,
  },
  {
    id: 'b_outpost',
    textureKey: 'ag_house_storage_shed',
    label: 'Training Outpost',
    x: 1314,
    y: 918,
    scale: 0.52,
    originY: 0.88,
    collider: { w: 112, h: 44, offsetY: -22 },
    lanternOffsets: [{ dx: -20, dy: -20 }],
    labelOffsetY: -122,
  },
];

// All 6 Named NPCs positioned right outside their corresponding buildings / landmarks!
export const VILLAGE_NPCS: VillageNpcPlacement[] = [
  {
    id: 'npc_rowan',
    name: 'Elder Rowan',
    role: 'Quests & Camp Upgrades',
    texturePrefix: 'npc_rowan',
    x: 810,
    y: 404,
    modal: 'rowan',
  },
  {
    id: 'npc_garrick',
    name: 'Garrick',
    role: 'Blacksmith Forge',
    texturePrefix: 'npc_garrick',
    x: 966,
    y: 416,
    modal: 'garrick',
  },
  {
    id: 'npc_mirella',
    name: 'Mirella',
    role: 'Potions & Trade',
    texturePrefix: 'npc_mirella',
    x: 688,
    y: 548,
    modal: 'mirella',
  },
  {
    id: 'npc_irin',
    name: 'Irin',
    role: 'Pet Familiar Sanctuary',
    texturePrefix: 'npc_irin',
    x: 382,
    y: 612,
    modal: 'irin',
  },
  {
    id: 'npc_tiffany',
    name: 'Tiffany',
    role: 'Skill Trainer & Mastery',
    texturePrefix: 'npc_tiffany',
    x: 1248,
    y: 848,
    modal: 'tiffany',
  },
  {
    id: 'npc_finn',
    name: 'Old Finn',
    role: 'Waterfall Pond Fisherman',
    texturePrefix: 'npc_finn',
    x: 414,
    y: 656,
    modal: 'finn',
  },
];

// 5 Generic Village NPCs + 2 New Village NPCs (Village Baker in plaza & Village Guard patrolling Watchtower/Bridge!)
export interface VillageAmbientNpcDef {
  prefix: string;
  x: number;
  y: number;
  name?: string;
  flavorQuote?: string;
  patrolTo?: { x: number; y: number };
  stationary?: boolean;
}

export const VILLAGE_AMBIENT_NPCS: VillageAmbientNpcDef[] = [
  { prefix: 'villager_0', x: 994, y: 486 },
  { prefix: 'villager_1', x: 874, y: 454 },
  { prefix: 'villager_2', x: 876, y: 520 },
  { prefix: 'villager_3', x: 612, y: 560 },
  { prefix: 'villager_4', x: 1038, y: 522 },
  // New NPC 1: Village Baker (near the central Stone Well plaza with friendly flavor dialogue!)
  {
    prefix: 'villager_baker',
    x: 836,
    y: 492,
    name: 'Village Baker',
    flavorQuote: '"Fresh hearth loaves straight from the oven!\nTake a warm crust before heading into the Ruins, Raseo!"',
    stationary: true,
  },
  // New NPC 2: Village Guard (patrolling watch between Watchtower stairs & Dungeon Gate bridge!)
  {
    prefix: 'villager_guard',
    x: 1044,
    y: 496,
    name: 'Village Guard',
    flavorQuote: '"Skybridge watch is clear, Raseo.\nKeep your blade ready—monsters stir beyond the Dungeon Gate!"',
    patrolTo: { x: 1112, y: 468 },
  },
];

// Gathering nodes tucked neatly along grassy plateau fringes & top-left monolith island!
export const VILLAGE_GATHER_NODES: VillageNodePlacement[] = [
  { id: 'n_herb_1', itemId: 'moss_herb', x: 332, y: 416 },
  { id: 'n_herb_2', itemId: 'moss_herb', x: 468, y: 418 },
  { id: 'n_herb_3', itemId: 'moss_herb', x: 1206, y: 904 },
  { id: 'n_timber_1', itemId: 'oak_timber', x: 218, y: 610 },
  { id: 'n_timber_2', itemId: 'oak_timber', x: 1368, y: 842 },
  { id: 'n_iron_1', itemId: 'iron_ore', x: 1138, y: 368 },
  { id: 'n_iron_2', itemId: 'iron_ore', x: 1118, y: 726 },
  { id: 'n_emerald_1', itemId: 'emerald_shard', x: 1300, y: 374 },
  { id: 'n_emerald_2', itemId: 'emerald_shard', x: 148, y: 216 },
];

// High-resolution magenta-keyed props + lush trees, bushes, lanterns, benches, crates & fences!
export const VILLAGE_PROPS: VillagePropPlacement[] = [
  // 3 New Shop Flags (strictly Y-sorted with soft ground shadows, planted beside their shops/NPCs!)
  // Potion Store Flag (purple potion bottle) right beside Mirella / Mirella's Potion Shop
  {
    texture: 'ag_flag_potion_store',
    x: 646,
    y: 536,
    scale: 0.44,
    originY: 0.94,
    collider: { w: 16, h: 10, offsetY: -4 },
    pointLight: { dx: 0, dy: -46, scale: 0.52, alpha: 0.2 },
    shadowScale: [0.54, 0.32],
  },
  // Pet Store Flag (green paw print) right beside Irin / Irin's Familiar Sanctuary
  {
    texture: 'ag_flag_pet_store',
    x: 334,
    y: 604,
    scale: 0.44,
    originY: 0.94,
    collider: { w: 16, h: 10, offsetY: -4 },
    pointLight: { dx: 0, dy: -46, scale: 0.52, alpha: 0.2 },
    shadowScale: [0.54, 0.32],
  },
  // Forge Flag (red anvil & hammers) right beside Garrick / Blacksmith Forge
  {
    texture: 'ag_flag_forge',
    x: 904,
    y: 410,
    scale: 0.44,
    originY: 0.94,
    collider: { w: 16, h: 10, offsetY: -4 },
    pointLight: { dx: 0, dy: -46, scale: 0.54, alpha: 0.22 },
    shadowScale: [0.54, 0.32],
  },

  // Blacksmith Anvil & Toolrack placed on dry ground right beside Garrick's Forge
  {
    texture: 'ag_prop_anvil_toolrack',
    x: 992,
    y: 398,
    scale: 0.36,
    collider: { w: 42, h: 16, offsetY: -6 },
    shadowScale: [0.62, 0.34],
  },

  // Wooden Park Benches (beside Mirella's Stone House & central Stone Well plaza)
  {
    texture: 'ag_prop_wooden_bench',
    x: 766,
    y: 526,
    scale: 0.38,
    collider: { w: 36, h: 14, offsetY: -6 },
    shadowScale: [0.58, 0.3],
  },
  {
    texture: 'ag_prop_wooden_bench',
    x: 852,
    y: 446,
    scale: 0.36,
    collider: { w: 34, h: 14, offsetY: -6 },
    shadowScale: [0.55, 0.28],
  },

  // Crates & Barrels tucked against Training Outpost, Irin's Cottage & Blacksmith
  {
    texture: 'ag_prop_crates_barrels',
    x: 1384,
    y: 882,
    scale: 0.36,
    collider: { w: 38, h: 16, offsetY: -7 },
    shadowScale: [0.62, 0.34],
  },
  {
    texture: 'ag_prop_crates_barrels',
    x: 266,
    y: 586,
    scale: 0.34,
    collider: { w: 34, h: 15, offsetY: -6 },
    shadowScale: [0.56, 0.32],
  },
  {
    texture: 'ag_prop_crates_barrels',
    x: 866,
    y: 374,
    scale: 0.32,
    collider: { w: 32, h: 14, offsetY: -6 },
    shadowScale: [0.52, 0.28],
  },

  // Warm Street Lanterns along the plaza, Watchtower & bottom-right Dungeon Gate terrace
  {
    texture: 'ag_prop_street_lantern',
    x: 856,
    y: 542,
    scale: 0.42,
    pointLight: { dx: 6, dy: -46, scale: 0.92, alpha: 0.26 },
    shadowScale: [0.42, 0.26],
  },
  {
    texture: 'ag_prop_street_lantern',
    x: 1034,
    y: 472,
    scale: 0.42,
    pointLight: { dx: 6, dy: -44, scale: 0.88, alpha: 0.25 },
    shadowScale: [0.42, 0.26],
  },
  {
    texture: 'ag_prop_street_lantern',
    x: 616,
    y: 508,
    scale: 0.4,
    pointLight: { dx: 6, dy: -42, scale: 0.84, alpha: 0.24 },
    shadowScale: [0.4, 0.25],
  },
  {
    texture: 'ag_prop_street_lantern',
    x: 1296,
    y: 370,
    scale: 0.4,
    pointLight: { dx: 6, dy: -42, scale: 0.84, alpha: 0.24 },
    shadowScale: [0.4, 0.25],
  },
  {
    texture: 'ag_prop_street_lantern',
    x: 1222,
    y: 716,
    scale: 0.42,
    pointLight: { dx: 6, dy: -44, scale: 0.9, alpha: 0.25 },
    shadowScale: [0.42, 0.26],
  },

  // Rustic Wooden Fences framing cliffside lawns cleanly (never blocking roads!)
  {
    texture: 'ag_prop_wooden_fence',
    x: 254,
    y: 632,
    scale: 0.42,
    collider: { w: 50, h: 12, offsetY: -6 },
  },
  {
    texture: 'ag_prop_wooden_fence',
    x: 1284,
    y: 408,
    scale: 0.36,
    collider: { w: 42, h: 10, offsetY: -5 },
  },
  {
    texture: 'ag_prop_wooden_fence',
    x: 1368,
    y: 808,
    scale: 0.36,
    collider: { w: 42, h: 10, offsetY: -5 },
  },

  // Flowering Bushes & Potted Plants around plaza, cottages & outpost
  { texture: 'ag_prop_flowering_bush', x: 836, y: 582, scale: 0.76, shadowScale: [0.56, 0.32] },
  { texture: 'ag_prop_flowering_bush', x: 678, y: 630, scale: 0.72, shadowScale: [0.52, 0.3] },
  { texture: 'ag_prop_flowering_bush', x: 562, y: 472, scale: 0.68, shadowScale: [0.5, 0.28] },
  { texture: 'ag_prop_flowering_bush', x: 1390, y: 828, scale: 0.7, shadowScale: [0.52, 0.3] },
  { texture: 'ag_prop_flowering_bush', x: 1126, y: 392, scale: 0.66, shadowScale: [0.48, 0.28] },
  { texture: 'ag_prop_potted_plants', x: 616, y: 488, scale: 0.6 },
  { texture: 'ag_prop_potted_plants', x: 842, y: 392, scale: 0.6 },
  { texture: 'ag_prop_moss_clump', x: 486, y: 428, scale: 0.64 },
  { texture: 'ag_prop_moss_clump', x: 1120, y: 742, scale: 0.64 },

  // Lush Pine Trees, Deciduous Shade Trees & Willow Trees framing the floating islands!
  {
    texture: 'ag_tree_pine_large',
    x: 186,
    y: 572,
    scale: 1.24,
    collider: { w: 22, h: 14, offsetY: -6 },
    shadowScale: [0.85, 0.52],
    isTree: true,
  },
  {
    texture: 'ag_tree_shade',
    x: 292,
    y: 418,
    scale: 1.14,
    collider: { w: 22, h: 14, offsetY: -6 },
    shadowScale: [1.08, 0.64],
    isTree: true,
  },
  {
    texture: 'ag_tree_pine_large',
    x: 724,
    y: 644,
    scale: 1.12,
    collider: { w: 20, h: 14, offsetY: -6 },
    shadowScale: [0.78, 0.48],
    isTree: true,
  },
  {
    texture: 'ag_tree_pine_small',
    x: 504,
    y: 368,
    scale: 1.06,
    collider: { w: 18, h: 12, offsetY: -6 },
    shadowScale: [0.64, 0.4],
    isTree: true,
  },
  {
    texture: 'ag_tree_pine_large',
    x: 866,
    y: 318,
    scale: 1.12,
    collider: { w: 20, h: 14, offsetY: -6 },
    shadowScale: [0.78, 0.48],
    isTree: true,
  },
  {
    texture: 'ag_tree_pine_large',
    x: 1120,
    y: 364,
    scale: 1.04,
    collider: { w: 18, h: 12, offsetY: -6 },
    shadowScale: [0.74, 0.44],
    isTree: true,
  },
  {
    texture: 'ag_tree_pine_small',
    x: 1158,
    y: 354,
    scale: 0.98,
    collider: { w: 16, h: 12, offsetY: -6 },
    shadowScale: [0.64, 0.38],
    isTree: true,
  },
  {
    texture: 'ag_tree_pine_small',
    x: 184,
    y: 202,
    scale: 0.96,
    collider: { w: 16, h: 12, offsetY: -6 },
    shadowScale: [0.62, 0.38],
    isTree: true,
  },
];
