import { TalentDefinition, TalentId, TalentRanks } from './types';

/**
 * Raseo's Redesigned Vertical Bottom-to-Top Soul Tree (4 columns × 7 tiers):
 * - Gain +1 Talent Point (TP) every Level Up (plus 1 starting TP at Lv.1)
 * - Row 0 (bottom) -> Row 6 (top capstone) with directional prerequisite arrows
 * - Stat nodes rebalanced (-50% per rank) with full cumulative rank breakdowns
 * - Key milestones:
 *   • Lv.3 -> Twin Blade Strike (unlocks 2nd Normal Attack Hit & 2-hit animation!)
 *   • Lv.6 -> Double Dodge (chain 2 consecutive Wind-Step dodges!)
 *   • Lv.10 -> Triple-Strike Finisher (unlocks 3rd Normal Attack Hit & 3-hit animation!)
 */
export const TALENTS: TalentDefinition[] = [
  // === ROW 0 (BOTTOM FOUNDATION — LV.1+) ===
  {
    id: 'blade_tempo',
    name: 'Blade Tempo',
    subtitle: 'Swordsmanship Foundation',
    branch: 'blade',
    col: 1,
    row: 0,
    maxRank: 3,
    requiredLevel: 1,
    frameStyle: 'gold',
    iconKey: 'swords',
    description: 'Sharpens your opening sword cadence and raw striking power.',
    perRankSummary: '+2% Attack Speed & +0.5 ATT per rank',
    rankEffects: [
      '+2% Attack Speed, +0.5 ATT',
      '+4% Attack Speed, +1.0 ATT',
      '+6% Attack Speed, +1.5 ATT',
    ],
    accentHex: '#ffb84d',
  },
  {
    id: 'iron_resolve',
    name: 'Iron Resolve',
    subtitle: 'Vitality Foundation',
    branch: 'spirit',
    col: 2,
    row: 0,
    maxRank: 3,
    requiredLevel: 1,
    frameStyle: 'cyan',
    iconKey: 'shield',
    description: 'Tempers Raseo’s endurance for deeper ruins encounters.',
    perRankSummary: '+2.5% Max HP & +0.5 DEF per rank',
    rankEffects: [
      '+2.5% Max HP, +0.5 DEF',
      '+5.0% Max HP, +1.0 DEF',
      '+7.5% Max HP, +1.5 DEF',
    ],
    accentHex: '#5eead4',
  },

  // === ROW 1 (TIER 2 — LV.2–3+) ===
  {
    id: 'twin_blade',
    name: 'Twin Blade Strike',
    subtitle: '2nd Normal Attack Unlock',
    branch: 'blade',
    col: 1,
    row: 1,
    maxRank: 1,
    requiredLevel: 3,
    prereq: { id: 'blade_tempo', minRank: 2 },
    isKeystone: true,
    frameStyle: 'gold',
    iconKey: 'twin_slash',
    description:
      'Unlocks your 2nd normal sword hit: a heavy downward cleave (0.72× ATT) and full 2-hit combo animation.',
    perRankSummary: 'Unlocks 2-Hit Normal Attack Combo (Req Lv.3)',
    rankEffects: ['Unlocks 2nd Normal Attack Hit (0.72× ATT cleave)'],
    accentHex: '#ffe066',
  },
  {
    id: 'arcane_siphon',
    name: 'Arcane Siphon',
    subtitle: 'Spirit & Mana Flow',
    branch: 'spirit',
    col: 2,
    row: 1,
    maxRank: 3,
    requiredLevel: 2,
    prereq: { id: 'iron_resolve', minRank: 1 },
    frameStyle: 'gold',
    iconKey: 'sparkles',
    description: 'Expands your spirit reservoir and accelerates natural MP recovery.',
    perRankSummary: '+5% MP Regen & +1 Max MP per rank',
    rankEffects: [
      '+5% MP Regen, +1 Max MP',
      '+10% MP Regen, +2 Max MP',
      '+15% MP Regen, +3 Max MP',
    ],
    accentHex: '#62d9ff',
  },
  {
    id: 'swiftfoot',
    name: 'Swiftfoot Stride',
    subtitle: 'Mobility & Evasion',
    branch: 'agility',
    col: 3,
    row: 1,
    maxRank: 3,
    requiredLevel: 2,
    frameStyle: 'cyan',
    iconKey: 'wind',
    description: 'Lightens your footwork and trims Wind-Step dodge cooldown.',
    perRankSummary: '+2.5% Move Speed & -0.08s Dodge CD per rank',
    rankEffects: [
      '+2.5% Move Speed, -0.08s Dodge CD',
      '+5.0% Move Speed, -0.16s Dodge CD',
      '+7.5% Move Speed, -0.24s Dodge CD',
    ],
    accentHex: '#4ef2c8',
  },

  // === ROW 2 (TIER 3 — LV.3–4+) ===
  {
    id: 'honed_edge',
    name: 'Honed Edge',
    subtitle: 'Lethal Precision',
    branch: 'blade',
    col: 0,
    row: 2,
    maxRank: 3,
    requiredLevel: 3,
    prereq: { id: 'twin_blade', minRank: 1 },
    frameStyle: 'gold',
    iconKey: 'flame',
    description: 'Polishes your broadsword edge for stronger hits and sharper crits.',
    perRankSummary: '+1.0 ATT & +1.5% Crit Chance per rank',
    rankEffects: [
      '+1.0 ATT, +1.5% Crit Chance',
      '+2.0 ATT, +3.0% Crit Chance',
      '+3.0 ATT, +4.5% Crit Chance',
    ],
    accentHex: '#ff9248',
  },
  {
    id: 'spellblade_focus',
    name: 'Spellblade Focus',
    subtitle: 'Spirit Keystone',
    branch: 'spirit',
    col: 2,
    row: 2,
    maxRank: 1,
    requiredLevel: 4,
    prereq: { id: 'arcane_siphon', minRank: 2 },
    isKeystone: true,
    frameStyle: 'cyan',
    iconKey: 'zap',
    description:
      'Every 3rd landed normal sword hit restores +1 MP and boosts your next skill damage by +12%.',
    perRankSummary: '3rd Hit: +1 MP & +12% Next Skill DMG',
    rankEffects: ['3rd Normal Hit restores +1 MP & +12% Next Skill DMG'],
    accentHex: '#38bdf8',
  },

  // === ROW 3 (TIER 4 — LV.5–6+, 4-WIDE CENTRAL TIER) ===
  {
    id: 'siphon_slash',
    name: 'Siphon Slash',
    subtitle: 'Crimson Sustainment',
    branch: 'blade',
    col: 0,
    row: 3,
    maxRank: 1,
    requiredLevel: 5,
    prereq: { id: 'honed_edge', minRank: 2 },
    isKeystone: true,
    frameStyle: 'gold',
    iconKey: 'heart',
    description: 'Critical strikes and combo finishers siphon 6% of damage dealt back as HP (min +2 HP).',
    perRankSummary: 'Crits & Finishers heal 6% DMG dealt',
    rankEffects: ['Crits & Combo Finishers heal 6% of DMG dealt (min +2 HP)'],
    accentHex: '#fb7185',
  },
  {
    id: 'keen_edge',
    name: 'Keen Edge',
    subtitle: 'Critical Mastery',
    branch: 'blade',
    col: 1,
    row: 3,
    maxRank: 3,
    requiredLevel: 5,
    prereq: { id: 'twin_blade', minRank: 1 },
    frameStyle: 'cyan',
    iconKey: 'crosshair',
    description: 'Raises both critical strike rate and critical hit multiplier.',
    perRankSummary: '+2% Crit Chance & +4% Crit Damage per rank',
    rankEffects: [
      '+2% Crit Chance, +4% Crit Damage',
      '+4% Crit Chance, +8% Crit Damage',
      '+6% Crit Chance, +12% Crit Damage',
    ],
    accentHex: '#c084fc',
  },
  {
    id: 'aegis_fortitude',
    name: 'Aegis Fortitude',
    subtitle: 'Guardian Resilience',
    branch: 'spirit',
    col: 2,
    row: 3,
    maxRank: 3,
    requiredLevel: 5,
    prereq: { id: 'spellblade_focus', minRank: 1 },
    frameStyle: 'cyan',
    iconKey: 'shield_plus',
    description: 'Reinforces armor plating and amplifies restorative potions.',
    perRankSummary: '+3% Max HP, +1 DEF & +4% Potion Healing per rank',
    rankEffects: [
      '+3% Max HP, +1 DEF, +4% Potion Healing',
      '+6% Max HP, +2 DEF, +8% Potion Healing',
      '+9% Max HP, +3 DEF, +12% Potion Healing',
    ],
    accentHex: '#60a5fa',
  },
  {
    id: 'double_dodge',
    name: 'Double Dodge',
    subtitle: 'Agility Keystone (Lv.6)',
    branch: 'agility',
    col: 3,
    row: 3,
    maxRank: 1,
    requiredLevel: 6,
    prereq: { id: 'swiftfoot', minRank: 2 },
    isKeystone: true,
    frameStyle: 'gold',
    iconKey: 'double_wind',
    description:
      'Chain 2 consecutive Wind-Step dodges in rapid succession before triggering full dodge cooldown.',
    perRankSummary: 'Unlocks 2-Charge Chain Dodge (Req Lv.6)',
    rankEffects: ['Unlocks 2-Charge Chain Wind-Step Dodge'],
    accentHex: '#34d399',
  },

  // === ROW 4 (TIER 5 — LV.7+) ===
  {
    id: 'precision_riposte',
    name: 'Precision Riposte',
    subtitle: 'Counterplay Keystone',
    branch: 'blade',
    col: 1,
    row: 4,
    maxRank: 1,
    requiredLevel: 7,
    prereq: { id: 'keen_edge', minRank: 2 },
    isKeystone: true,
    frameStyle: 'cyan',
    iconKey: 'riposte',
    description:
      'Dodging near an enemy empowers your next sword strike or active skill by +25% bonus damage (5s CD).',
    perRankSummary: 'Close Dodge -> +25% Next Hit/Skill DMG',
    rankEffects: ['Close Dodge empowers next Hit/Skill by +25% DMG (5s CD)'],
    accentHex: '#d8b4fe',
  },
  {
    id: 'second_wind',
    name: 'Second Wind',
    subtitle: 'Survival Keystone',
    branch: 'spirit',
    col: 2,
    row: 4,
    maxRank: 1,
    requiredLevel: 7,
    prereq: { id: 'aegis_fortitude', minRank: 2 },
    isKeystone: true,
    frameStyle: 'cyan',
    iconKey: 'second_wind',
    description:
      '+15% Potion Healing, and taking damage below 30% HP grants 20% damage mitigation for 2.5s (20s CD).',
    perRankSummary: '+15% Potion Heal & Low-HP 20% Mitigation',
    rankEffects: ['+15% Potion Heal & 20% DMG Mitigation for 2.5s when <30% HP'],
    accentHex: '#f87171',
  },

  // === ROW 5 (TIER 6 — LV.8–9+) ===
  {
    id: 'executioner',
    name: "Executioner's Edge",
    subtitle: 'Finisher Instinct',
    branch: 'blade',
    col: 0,
    row: 5,
    maxRank: 2,
    requiredLevel: 8,
    prereq: { id: 'precision_riposte', minRank: 1 },
    frameStyle: 'cyan',
    iconKey: 'skull',
    description: 'Presses the advantage to swiftly fell wounded monsters and bosses.',
    perRankSummary: '+7.5% DMG vs enemies below 35% HP per rank',
    rankEffects: [
      '+7.5% DMG vs enemies below 35% HP',
      '+15.0% DMG vs enemies below 35% HP',
    ],
    accentHex: '#fb923c',
  },
  {
    id: 'relentless_flow',
    name: 'Relentless Flow',
    subtitle: 'Master Sword Tempo',
    branch: 'blade',
    col: 1,
    row: 5,
    maxRank: 3,
    requiredLevel: 8,
    prereq: { id: 'precision_riposte', minRank: 1 },
    frameStyle: 'cyan',
    iconKey: 'tempo',
    description: 'Channels fluid martial momentum for blistering attack cadence and blade power.',
    perRankSummary: '+2.5% Attack Speed & +1.5 ATT per rank',
    rankEffects: [
      '+2.5% Attack Speed, +1.5 ATT',
      '+5.0% Attack Speed, +3.0 ATT',
      '+7.5% Attack Speed, +4.5 ATT',
    ],
    accentHex: '#fde047',
  },
  {
    id: 'arcane_mastery',
    name: 'Arcane Mastery',
    subtitle: 'Technique Amplifier',
    branch: 'spirit',
    col: 2,
    row: 5,
    maxRank: 2,
    requiredLevel: 8,
    prereq: { id: 'second_wind', minRank: 1 },
    frameStyle: 'cyan',
    iconKey: 'crown',
    description: 'Shortens active skill cooldowns and amplifies all technique damage.',
    perRankSummary: '-5% Skill CD & +5% Skill Damage per rank',
    rankEffects: [
      '-5% Skill CD, +5% Skill Damage',
      '-10% Skill CD, +10% Skill Damage',
    ],
    accentHex: '#7dd3fc',
  },

  // === ROW 6 (TOP CAPSTONE — LV.10) ===
  {
    id: 'triple_finisher',
    name: 'Triple-Strike Finisher',
    subtitle: '3rd Normal Attack Capstone (Lv.10)',
    branch: 'blade',
    col: 1,
    row: 6,
    maxRank: 1,
    requiredLevel: 10,
    prereq: { id: 'relentless_flow', minRank: 2 },
    isKeystone: true,
    frameStyle: 'gold',
    iconKey: 'capstone',
    description:
      'Unlocks your 3rd normal sword hit: a radiant golden-cyan rising crescent finisher (0.65× ATT, +15% Crit Chance, full 3-hit animation!).',
    perRankSummary: 'Unlocks 3-Hit Normal Attack Combo (Req Lv.10)',
    rankEffects: ['Unlocks 3rd Normal Attack Hit (0.65× ATT, +15% Crit)'],
    accentHex: '#fff08a',
  },
];

export const TALENT_BY_ID: Record<TalentId, TalentDefinition> = Object.fromEntries(
  TALENTS.map((t) => [t.id, t])
) as Record<TalentId, TalentDefinition>;

export function getTalentUnlockStatus(
  talent: TalentDefinition,
  playerLevel: number,
  talentRanks: TalentRanks
): { unlocked: boolean; reason?: string } {
  if (playerLevel < talent.requiredLevel) {
    return { unlocked: false, reason: `Requires Lv.${talent.requiredLevel}` };
  }
  if (talent.prereq) {
    const have = talentRanks[talent.prereq.id] ?? 0;
    if (have < talent.prereq.minRank) {
      const pre = TALENT_BY_ID[talent.prereq.id];
      return {
        unlocked: false,
        reason: `Requires ${pre?.name ?? talent.prereq.id} (${have}/${talent.prereq.minRank})`,
      };
    }
  }
  return { unlocked: true };
}
