import { PetDefinition, PetId } from './types';

export const PETS: PetDefinition[] = [
  {
    id: 'moss_pup',
    name: 'Chiu',
    attackType: 'melee',
    cost: 0,
    freeUnlockCondition: 'Clear Barrier 1 (Reach Phase 2 of Mossveil Ruins)',
    attackDamageRatio: 0.24,
    attackCooldown: 3.1,
    skillDescription: 'Cute white starter cat with a nimble melee paw swipe. No special skill.',
    accentHex: '#f5f8ff',
  },
  {
    id: 'dewdrop_sprite',
    name: 'Dewdrop Sprite',
    attackType: 'ranged',
    cost: 300,
    attackDamageRatio: 0.2,
    attackCooldown: 3.5,
    skillName: 'Dewdrop Mending',
    skillDescription: 'Periodically heals Raseo for 18% Max HP.',
    skillCooldown: 14.0,
    accentHex: '#5ee3ff',
  },
  {
    id: 'bramble_cub',
    name: 'Bramble Cub',
    attackType: 'melee',
    cost: 300,
    attackDamageRatio: 0.28,
    attackCooldown: 3.3,
    skillName: 'Thorn Challenge',
    skillDescription: 'Taunts nearby enemies to target the cub for 4.5s.',
    skillCooldown: 11.5,
    accentHex: '#c9884f',
  },
  {
    id: 'gust_owl',
    name: 'Gust Owl',
    attackType: 'ranged',
    cost: 300,
    attackDamageRatio: 0.22,
    attackCooldown: 3.4,
    skillName: 'Gale Wingburst',
    skillDescription: 'Releases a wind burst pushing nearby enemies back.',
    skillCooldown: 9.0,
    accentHex: '#a5f5d8',
  },
  {
    id: 'acorn_ferret',
    name: 'Acorn Ferret',
    attackType: 'melee',
    cost: 300,
    attackDamageRatio: 0.22,
    attackCooldown: 3.2,
    skillName: 'Nimble Forager',
    skillDescription: 'Dashes to collect floor drops, open chests, and mine/gather ore near Raseo.',
    skillCooldown: 1.6,
    accentHex: '#f5b85b',
  },
  {
    id: 'spark_beetle',
    name: 'Spark Beetle',
    attackType: 'melee',
    cost: 300,
    attackDamageRatio: 0.26,
    attackCooldown: 3.4,
    skillName: 'Voltaic Shell',
    skillDescription: 'Stuns the closest enemy for 2.0s, interrupting telegraphs.',
    skillCooldown: 10.5,
    accentHex: '#ffe159',
  },
];

export const PET_BY_ID: Record<PetId, PetDefinition> = Object.fromEntries(
  PETS.map((p) => [p.id, p])
) as Record<PetId, PetDefinition>;

/**
 * Escalating paid pet pricing: each paid pet already bought (excluding free starter Chiu / moss_pup)
 * increases the gold cost of all remaining unbought paid pets by +150g!
 */
export function getEffectivePetCost(petId: PetId, unlockedPets: PetId[]): number {
  const def = PET_BY_ID[petId];
  if (!def || petId === 'moss_pup' || def.cost <= 0) return 0;
  const paidOwned = unlockedPets.filter((id) => id !== 'moss_pup').length;
  return def.cost + paidOwned * 150;
}
