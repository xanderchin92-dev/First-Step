import { CampUpgradeId, ComputedStats, GearSlot, StatAllocation, TalentRanks } from './types';
import { GEAR_BY_ID } from './gear';

export const BASE_STATS = {
  hp: 50,
  att: 5,
  mp: 10,
  spd: 5,
} as const;

export const AP_PER_LEVEL = 2;
export const SP_PER_LEVEL = 1;
export const TP_PER_LEVEL = 1;

export const AP_GAINS = {
  hp: 5,
  att: 0.5,
  mp: 5,
  spd: 0.5,
} as const;

export function expForNextLevel(level: number): number {
  const baseExpRequired = Math.round(45 + (level - 1) * 32 + Math.pow(level - 1, 1.55) * 14);
  // Keep Lv. 1 -> Lv. 5 curve unchanged; starting from Lv. 5 -> Lv. 6 onward, increase by +25%
  if (level >= 5) {
    return Math.round(baseExpRequired * 1.25);
  }
  return baseExpRequired;
}

/**
 * Computes Raseo's total effective combat stats from base stats, AP investment,
 * equipped gear, permanent Camp Upgrades, and Soul Tree Talent ranks.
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

  // Soul Tree Talent Ranks
  const bladeTempoLv = talentRanks.blade_tempo ?? 0;
  const ironResolveLv = talentRanks.iron_resolve ?? 0;
  const twinBladeLv = talentRanks.twin_blade ?? 0;
  const arcaneSiphonLv = talentRanks.arcane_siphon ?? 0;
  const swiftfootLv = talentRanks.swiftfoot ?? 0;
  const honedEdgeLv = talentRanks.honed_edge ?? 0;
  const spellbladeFocusLv = talentRanks.spellblade_focus ?? 0;
  const siphonSlashLv = talentRanks.siphon_slash ?? 0;
  const keenEdgeLv = talentRanks.keen_edge ?? 0;
  const aegisFortitudeLv = talentRanks.aegis_fortitude ?? 0;
  const doubleDodgeLv = talentRanks.double_dodge ?? 0;
  const precisionRiposteLv = talentRanks.precision_riposte ?? 0;
  const secondWindLv = talentRanks.second_wind ?? 0;
  const executionerLv = talentRanks.executioner ?? 0;
  const relentlessFlowLv = talentRanks.relentless_flow ?? 0;
  const arcaneMasteryLv = talentRanks.arcane_mastery ?? 0;
  const tripleFinisherLv = talentRanks.triple_finisher ?? 0;

  const rawMaxHp = BASE_STATS.hp + ap.hp * AP_GAINS.hp + gearHp + hearthLv * 12;
  const maxHp = Math.round(rawMaxHp * (1 + ironResolveLv * 0.025 + aegisFortitudeLv * 0.03));
  const att = Number(
    (
      BASE_STATS.att +
      ap.att * AP_GAINS.att +
      gearAtt +
      whetstoneLv * 2 +
      bladeTempoLv * 0.5 +
      honedEdgeLv * 1 +
      relentlessFlowLv * 1.5
    ).toFixed(1)
  );
  const maxMp = Math.round(BASE_STATS.mp + ap.mp * AP_GAINS.mp + gearMp + hearthLv * 3 + arcaneSiphonLv * 1);
  const spd = Number((BASE_STATS.spd + ap.spd * AP_GAINS.spd + gearSpd).toFixed(1));
  const def = Number((gearDef + Math.floor(ap.hp * 0.4) + ironResolveLv * 0.5 + aegisFortitudeLv * 1).toFixed(1));

  const critChance = Math.min(
    0.65,
    0.08 + spd * 0.006 + gearCrit + honedEdgeLv * 0.015 + keenEdgeLv * 0.02
  );
  const critDamageMult = Number((1.65 + keenEdgeLv * 0.04).toFixed(2));

  // Dodge cooldown formula: max(1.8, 5.0 - spd * 0.15 - swiftfoot * 0.08)
  const dodgeCooldown = Math.max(
    1.8,
    Number((5.0 - spd * 0.15 - swiftfootLv * 0.08).toFixed(2))
  );

  // Attack speed cadence scaled by SPD + Blade Tempo (+2%/rank) + Relentless Flow (+2.5%/rank)
  const spdAboveBase = Math.max(0, spd - BASE_STATS.spd);
  const prevInterval = Math.max(0.34, 0.58 - (spdAboveBase * 0.011) / (1 + spdAboveBase * 0.025));
  const slowedInterval = prevInterval / 0.7;
  const atkSpeedBonus = 1 + bladeTempoLv * 0.02 + relentlessFlowLv * 0.025;
  const attackInterval = Number(Math.max(0.42, slowedInterval / atkSpeedBonus).toFixed(3));

  // Natural MP Regen + Arcane Siphon (+5%/rank)
  const baseMpRegen = (0.55 + maxMp * 0.008 + hearthLv * 0.12) * 0.5;
  const mpRegenPerSec = Number((baseMpRegen * (1 + arcaneSiphonLv * 0.05)).toFixed(3));

  // Movement Speed + Swiftfoot Stride (+2.5%/rank)
  const baseMoveSpeed = Math.min(182, 114 + spd * 2.2);
  const moveSpeed = Math.round(baseMoveSpeed * (1 + swiftfootLv * 0.025));

  const doubleNormalHitUnlocked = twinBladeLv >= 1;
  const tripleNormalHitUnlocked = doubleNormalHitUnlocked && tripleFinisherLv >= 1;
  const normalHitCount: 1 | 2 | 3 = tripleNormalHitUnlocked ? 3 : doubleNormalHitUnlocked ? 2 : 1;

  return {
    maxHp,
    att,
    maxMp,
    spd,
    def,
    critChance,
    critDamageMult,
    dodgeCooldown,
    attackInterval,
    mpRegenPerSec,
    moveSpeed,
    normalHitCount,
    doubleNormalHitUnlocked,
    tripleNormalHitUnlocked,
    doubleDodgeUnlocked: doubleDodgeLv >= 1,
    spellbladeFocusUnlocked: spellbladeFocusLv >= 1,
    precisionRiposteUnlocked: precisionRiposteLv >= 1,
    secondWindUnlocked: secondWindLv >= 1,
    siphonSlashUnlocked: siphonSlashLv >= 1,
    executionerBonus: executionerLv * 0.075,
    skillDamageMult: Number((1 + arcaneMasteryLv * 0.05).toFixed(2)),
    skillCooldownMult: Number(Math.max(0.7, 1 - arcaneMasteryLv * 0.05).toFixed(2)),
    potionHealMult: Number((1 + aegisFortitudeLv * 0.04 + (secondWindLv >= 1 ? 0.15 : 0)).toFixed(2)),
  };
}
