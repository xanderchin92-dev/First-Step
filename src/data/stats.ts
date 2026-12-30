import { CampUpgradeId, ComputedStats, GearSlot, StatAllocation } from './types';
import { GEAR_BY_ID } from './gear';

export const BASE_STATS = {
  hp: 50,
  att: 5,
  mp: 10,
  spd: 5,
} as const;

export const AP_PER_LEVEL = 3;
export const SP_PER_LEVEL = 2;

export const AP_GAINS = {
  hp: 10,
  att: 2,
  mp: 4,
  spd: 1,
} as const;

export function expForNextLevel(level: number): number {
  return Math.round(45 + (level - 1) * 32 + Math.pow(level - 1, 1.55) * 14);
}

/**
 * Computes Raseo's total effective combat stats from base stats, AP investment,
 * equipped gear, and permanent Camp Upgrades.
 */
export function computePlayerStats(
  ap: StatAllocation,
  equippedGear: Partial<Record<GearSlot, string>>,
  campUpgrades: Record<CampUpgradeId, number>
): ComputedStats {
  let gearHp = 0;
  let gearAtt = 0;
  let gearMp = 0;
  let gearSpd = 0;
  let gearDef = 0;
  let gearCrit = 0;

  for (const gearId of Object.values(equippedGear)) {
    if (!gearId) continue;
    const g = GEAR_BY_ID[gearId];
    if (!g) continue;
    gearHp += g.bonuses.hp ?? 0;
    gearAtt += g.bonuses.att ?? 0;
    gearMp += g.bonuses.mp ?? 0;
    gearSpd += g.bonuses.spd ?? 0;
    gearDef += g.bonuses.def ?? 0;
    gearCrit += g.bonuses.crit ?? 0;
  }

  const hearthLv = campUpgrades.hearthfire ?? 0;
  const whetstoneLv = campUpgrades.whetstone ?? 0;

  const maxHp = BASE_STATS.hp + ap.hp * AP_GAINS.hp + gearHp + hearthLv * 12;
  const att = BASE_STATS.att + ap.att * AP_GAINS.att + gearAtt + whetstoneLv * 2;
  const maxMp = BASE_STATS.mp + ap.mp * AP_GAINS.mp + gearMp + hearthLv * 3;
  const spd = BASE_STATS.spd + ap.spd * AP_GAINS.spd + gearSpd;
  const def = gearDef + Math.floor(ap.hp * 0.4);
  const critChance = Math.min(0.45, 0.08 + spd * 0.006 + gearCrit);

  // Exact brief formula: max(2.0, 5.0 - spd * 0.15)
  const dodgeCooldown = Math.max(2.0, Number((5.0 - spd * 0.15).toFixed(2)));

  // Moderated SPD attack speed scaling (prevents machine-gun basic attacks at high SPD)
  const spdAboveBase = Math.max(0, spd - BASE_STATS.spd);
  const attackInterval = Math.max(0.34, 0.58 - spdAboveBase * 0.011 / (1 + spdAboveBase * 0.025));

  // Slow, deliberate natural MP regen so MP elixirs and skill timing matter
  const mpRegenPerSec = 0.55 + maxMp * 0.008 + hearthLv * 0.12;

  // Responsive JRPG movement speed with gentle SPD scaling
  const moveSpeed = Math.min(182, 114 + spd * 2.2);

  return {
    maxHp,
    att,
    maxMp,
    spd,
    def,
    critChance,
    dodgeCooldown,
    attackInterval,
    mpRegenPerSec,
    moveSpeed,
  };
}
