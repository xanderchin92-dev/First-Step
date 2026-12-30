import { TalentDefinition, TalentId } from './types';

/**
 * Raseo's 5-Node Hero Talent Tree (1 Talent Point per Level Up, Max Rank 3 per Talent).
 * Each talent offers steady per-level scaling plus a distinct, balanced Lv.3 Mastery Unlock
 * that rewards active ARPG gameplay without overpowering encounters.
 */
export const TALENTS: TalentDefinition[] = [
  {
    id: 'swiftfoot',
    name: 'Swiftfoot Stride',
    subtitle: 'Mobility & Evasion',
    perLevelBonus: '+5% Movement Speed per level (up to +15%)',
    masteryName: 'Double Dodge',
    masteryDescription:
      'Chain 2 consecutive Wind-Step dodges in a row before triggering full dodge cooldown.',
    accentHex: '#4ef2c8',
    maxRank: 3,
  },
  {
    id: 'blade_tempo',
    name: 'Blade Tempo',
    subtitle: 'Swordsmanship Cadence',
    perLevelBonus: '+3% Attack Speed per level (up to +9%)',
    masteryName: 'Triple-Strike Finisher',
    masteryDescription:
      'Unlocks an additional 3rd rising cyan slash (0.45× ATT) at the end of your normal sword combo.',
    accentHex: '#ffb84d',
    maxRank: 3,
  },
  {
    id: 'arcane_siphon',
    name: 'Arcane Siphon',
    subtitle: 'Spirit & Mana Flow',
    perLevelBonus: '+8% MP Regeneration per level (up to +24%)',
    masteryName: 'Spellblade Focus',
    masteryDescription:
      'Every 3rd basic sword hit that lands restores +1 MP, rewarding woven melee and skill combat.',
    accentHex: '#62d9ff',
    maxRank: 3,
  },
  {
    id: 'keen_edge',
    name: 'Keen Edge',
    subtitle: 'Precision & Counterplay',
    perLevelBonus: '+3% Critical Chance per level (up to +9%)',
    masteryName: 'Precision Riposte',
    masteryDescription:
      'Dodging near an enemy empowers your next sword strike or skill for +25% bonus damage (5s CD).',
    accentHex: '#c87dff',
    maxRank: 3,
  },
  {
    id: 'iron_resolve',
    name: 'Iron Resolve',
    subtitle: 'Endurance & Grit',
    perLevelBonus: '+4% Max HP & +1 DEF per level (up to +12% HP, +3 DEF)',
    masteryName: 'Second Wind',
    masteryDescription:
      '+15% Potion Healing efficiency, and taking damage below 30% HP grants 20% mitigation for 2s (20s CD).',
    accentHex: '#ff7373',
    maxRank: 3,
  },
];

export const TALENT_BY_ID: Record<TalentId, TalentDefinition> = Object.fromEntries(
  TALENTS.map((t) => [t.id, t])
) as Record<TalentId, TalentDefinition>;
