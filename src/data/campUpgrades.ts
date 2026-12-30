import { CampUpgradeDefinition, CampUpgradeId } from './types';

export const CAMP_UPGRADES: CampUpgradeDefinition[] = [
  {
    id: 'hearthfire',
    name: 'Cozy Hearthfire',
    maxLevel: 5,
    description: 'Stoke the central village fire to invigorate Raseo before every delve.',
    bonusPerLevel: '+12 Max HP, +3 Max MP, +0.12 MP/s regen',
    baseGold: 55,
    materialId: 'oak_timber',
    baseMaterialCount: 3,
  },
  {
    id: 'whetstone',
    name: 'Camp Whetstone',
    maxLevel: 5,
    description: 'Fine whetstones beside the plaza keep Raseo’s broadsword razor sharp.',
    bonusPerLevel: '+2 ATT permanently',
    baseGold: 65,
    materialId: 'iron_ore',
    baseMaterialCount: 3,
  },
  {
    id: 'drying_rack',
    name: 'Herb Drying Rack',
    maxLevel: 5,
    description: 'Enhances potion potency and increases material gathering yields.',
    bonusPerLevel: '+8% potion healing & +15% bonus gather yield',
    baseGold: 60,
    materialId: 'moss_herb',
    baseMaterialCount: 4,
  },
  {
    id: 'angler_pier',
    name: 'Sunlit Angler Pier',
    maxLevel: 5,
    description: 'Reinforce Old Finn’s pier to attract rarer pond fish and widen the catch zone.',
    bonusPerLevel: '+10% rare fish luck & wider fishing sweet spot',
    baseGold: 50,
    materialId: 'oak_timber',
    baseMaterialCount: 4,
  },
];

export const CAMP_UPGRADE_BY_ID: Record<CampUpgradeId, CampUpgradeDefinition> = Object.fromEntries(
  CAMP_UPGRADES.map((u) => [u.id, u])
) as Record<CampUpgradeId, CampUpgradeDefinition>;

export function getCampUpgradeCost(def: CampUpgradeDefinition, currentLevel: number) {
  return {
    gold: Math.round(def.baseGold * (1 + currentLevel * 0.75)),
    materialCount: def.baseMaterialCount + currentLevel * 2,
  };
}
