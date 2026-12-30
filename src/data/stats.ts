import { CampUpgradeId, ComputedStats, GearSlot, StatAllocation, TalentRanks } from './types';
import { GEAR_BY_ID } from './gear';

export const BASE_STATS = {
  hp: 50,
  att: 5,
  mp: 10,
  spd: 5,
} as const;

export const AP_PER_LEVEL = 3;
export const SP_PER_LEVEL = 1;
export const TP_PER_LEVEL = 1;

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
 * equipped gear, permanent Camp Upgrades, and Hero Talent Tree ranks.
 */
export function computePlayerStats(
  ap: StatAllocation,
  equippedGear: Partial<Record<GearSlot, string>>,
  campUpgrades: Record<CampUpgradeId, number>,
  talentRanks: TalentRanks = {}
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

  const swiftfootLv = talentRanks.swiftfoot ?? 0;
  const bladeTempoLv = talentRanks.blade_tempo ?? 0;
  const arcaneSiphonLv = talentRanks.arcane_siphon ?? 0;
  const keenEdgeLv = talentRanks.keen_edge ?? 0;
  const ironResolveLv = talentRanks.iron_resolve ?? 0;

  const rawMaxHp = BASE_STATS.hp + ap.hp * AP_GAINS.hp + gearHp + hearthLv * 12;
  const maxHp = Math.round(rawMaxHp * (1 + ironResolveLv * 0.04));
  const att = BASE_STATS.att + ap.att * AP_GAINS.att + gearAtt + whetstoneLv * 2;
  const maxMp = BASE_STATS.mp + ap.mp * AP_GAINS.mp + gearMp + hearthLv * 3;
  const spd = BASE_STATS.spd + ap.spd * AP_GAINS.spd + gearSpd;
  const def = gearDef + Math.floor(ap.hp * 0.4) + ironResolveLv;
  const critChance = Math.min(0.5, 0.08 + spd * 0.006 + gearCrit + keenEdgeLv * 0.03);

  // Dodge cooldown formula: max(2.0, 5.0 - spd * 0.15)
  const dodgeCooldown = Math.max(2.0, Number((5.0 - spd * 0.15).toFixed(2)));

  // Rebalanced Attack Speed (-30% slower base cadence -> ~1.43x interval), offset by SPD & Blade Tempo (+3%/lv)
  const spdAboveBase = Math.max(0, spd - BASE_STATS.spd);
  const prevInterval = Math.max(0.34, 0.58 - (spdAboveBase * 0.011) / (1 + spdAboveBase * 0.025));
  const slowedInterval = prevInterval / 0.7; // 30% attack speed reduction
  const attackInterval = Number(
    Math.max(0.46, slowedInterval / (1 + bladeTempoLv * 0.03)).toFixed(3)
  );

  // Rebalanced MP Regen (-50% base natural regen), offset by Arcane Siphon (+8%/lv)
  const baseMpRegen = (0.55 + maxMp * 0.008 + hearthLv * 0.12) * 0.5;
  const mpRegenPerSec = Number((baseMpRegen * (1 + arcaneSiphonLv * 0.08)).toFixed(3));

  // Responsive JRPG movement speed + Swiftfoot Stride (+5%/lv)
  const baseMoveSpeed = Math.min(182, 114 + spd * 2.2);
  const moveSpeed = Math.round(baseMoveSpeed * (1 + swiftfootLv * 0.05));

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
    doubleDodgeUnlocked: swiftfootLv >= 3,
    tripleNormalHitUnlocked: bladeTempoLv >= 3,
    spellbladeFocusUnlocked: arcaneSiphonLv >= 3,
    precisionRiposteUnlocked: keenEdgeLv >= 3,
    secondWindUnlocked: ironResolveLv >= 3,
  };
}
