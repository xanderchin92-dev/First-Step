import { ItemDefinition } from './types';

export const ITEMS: ItemDefinition[] = [
  // Potions
  {
    id: 'hp_potion',
    name: 'Sunberry Draught',
    category: 'potion',
    description: 'Restores 45% Max HP instantly. Press [Q] in battle.',
    buyPrice: 28,
    sellPrice: 12,
    healHp: 45, // percent
    rarity: 'common',
    colorHex: '#f25f5c',
  },
  {
    id: 'mp_potion',
    name: 'Dewlight Elixir',
    category: 'potion',
    description: 'Restores 60% Max MP instantly for sustained skill combos.',
    buyPrice: 32,
    sellPrice: 14,
    restoreMp: 60, // percent
    rarity: 'common',
    colorHex: '#5ca9f2',
  },
  {
    id: 'greater_hp_potion',
    name: 'Golden Moss Tonic',
    category: 'potion',
    description: 'Restores 85% Max HP and 25% Max MP.',
    buyPrice: 75,
    sellPrice: 32,
    healHp: 85,
    restoreMp: 25,
    rarity: 'uncommon',
    colorHex: '#ffbe4f',
  },

  // Gathered & Dropped Materials
  {
    id: 'moss_herb',
    name: 'Mossleaf Herb',
    category: 'material',
    description: 'Fragrant woodland herb gathered in Mossveil outskirts.',
    sellPrice: 6,
    rarity: 'common',
    colorHex: '#76d468',
  },
  {
    id: 'oak_timber',
    name: 'Sunlit Oak Timber',
    category: 'material',
    description: 'Sturdy golden-grained timber used in forging & camp upgrades.',
    sellPrice: 8,
    rarity: 'common',
    colorHex: '#c4864b',
  },
  {
    id: 'iron_ore',
    name: 'Mossveil Iron Ore',
    category: 'material',
    description: 'Dense iron mined from boulders and dungeon side-corridor veins.',
    sellPrice: 11,
    rarity: 'uncommon',
    colorHex: '#9cb0c4',
  },
  {
    id: 'emerald_shard',
    name: 'Emerald Shard',
    category: 'material',
    description: 'Luminous forest crystal prized for high-tier blades and charms.',
    sellPrice: 22,
    rarity: 'rare',
    colorHex: '#43e8a0',
  },
  {
    id: 'ruin_core',
    name: 'Ancient Ruin Core',
    category: 'material',
    description: 'Pulsing stone relic dropped by Mossveil Ruins elites.',
    sellPrice: 34,
    rarity: 'rare',
    colorHex: '#79c2ff',
  },
  {
    id: 'deepwood_amber',
    name: 'Deepwood Amber',
    category: 'material',
    description: 'Luminous resin harvested from the Misty Emerald Deepwood.',
    sellPrice: 46,
    rarity: 'epic',
    colorHex: '#ffb940',
  },

  // 5 Fish Rarities (Old Finn's Pond)
  {
    id: 'fish_carp',
    name: 'Sunlit Carp',
    category: 'fish',
    description: 'Warm golden pond carp. Eat for 25% HP or sell to Mirella.',
    sellPrice: 18,
    healHp: 25,
    rarity: 'common',
    colorHex: '#f5b856',
  },
  {
    id: 'fish_perch',
    name: 'Mossfin Perch',
    category: 'fish',
    description: 'Speckled emerald perch. Eat for 35% HP & 20% MP.',
    sellPrice: 32,
    healHp: 35,
    restoreMp: 20,
    rarity: 'uncommon',
    colorHex: '#63d485',
  },
  {
    id: 'fish_trout',
    name: 'Amberbrook Trout',
    category: 'fish',
    description: 'Sleek river trout prized by villagers. Eat for 50% HP & 30% MP.',
    sellPrice: 54,
    healHp: 50,
    restoreMp: 30,
    rarity: 'rare',
    colorHex: '#ff8d5c',
  },
  {
    id: 'fish_koi',
    name: 'Starveil Koi',
    category: 'fish',
    description: 'Shimmering twilight koi. Eat for 70% HP & 55% MP.',
    sellPrice: 92,
    healHp: 70,
    restoreMp: 55,
    rarity: 'epic',
    colorHex: '#a58cff',
  },
  {
    id: 'fish_eel',
    name: 'Moonscale Eel',
    category: 'fish',
    description: 'Legendary luminous eel of Mossveil Pond. Full HP & MP restore or huge payout.',
    sellPrice: 165,
    healHp: 100,
    restoreMp: 100,
    rarity: 'legendary',
    colorHex: '#66f7ff',
  },
];

export const ITEM_BY_ID: Record<string, ItemDefinition> = Object.fromEntries(
  ITEMS.map((item) => [item.id, item])
);

export const FISH_TABLE: Array<{ itemId: string; weight: number; difficulty: number }> = [
  { itemId: 'fish_carp', weight: 42, difficulty: 1 },
  { itemId: 'fish_perch', weight: 28, difficulty: 2 },
  { itemId: 'fish_trout', weight: 16, difficulty: 3 },
  { itemId: 'fish_koi', weight: 10, difficulty: 4 },
  { itemId: 'fish_eel', weight: 4, difficulty: 5 },
];
