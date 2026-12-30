import { SkillDefinition, SkillId, StatAllocation, StatKey } from './types';

export const SKILLS: SkillDefinition[] = [
  // === TIER 1 (SP only) ===
  {
    id: 'whirlwind_slash',
    name: 'Whirlwind Slash',
    tier: 1,
    category: 'aoe',
    description: 'Spin in a sunlit steel crescent, carving every foe around Raseo.',
    comboName: 'Cyclone Rend',
    comboDescription: 'Follow-up double emerald vortex pulling foes in for heavy tearing damage.',
    mpCost: 4,
    cooldown: 4.5,
    baseMultiplier: 1.45,
    comboMultiplier: 1.75,
    radius: 62,
    range: 62,
    colorPrimary: 0x5df2b5,
    colorSecondary: 0xffe478,
    hexPrimary: '#5df2b5',
    iconEmoji: '🌀',
  },
  {
    id: 'piercing_thrust',
    name: 'Piercing Thrust',
    tier: 1,
    category: 'single',
    description: 'Focus spirit along the blade and drive a razor lance forward.',
    comboName: 'Dragon Fang Skewer',
    comboDescription: 'Second golden-azure impale that shatters armor and deals massive single-target burst.',
    mpCost: 3,
    cooldown: 3.5,
    baseMultiplier: 1.8,
    comboMultiplier: 2.15,
    radius: 26,
    range: 84,
    colorPrimary: 0x62d9ff,
    colorSecondary: 0xffe066,
    hexPrimary: '#62d9ff',
    iconEmoji: '🗡️',
  },
  {
    id: 'gale_rush',
    name: 'Gale Rush',
    tier: 1,
    category: 'dash',
    description: 'Surge forward wrapped in emerald wind ribbons, slicing through enemies.',
    comboName: 'Zephyr Rebound',
    comboDescription: 'Snap back in a slicing gust crescent, knocking enemies off balance.',
    mpCost: 4,
    cooldown: 5.0,
    baseMultiplier: 1.35,
    comboMultiplier: 1.65,
    radius: 36,
    range: 112,
    colorPrimary: 0x7eff9b,
    colorSecondary: 0x4de6d9,
    hexPrimary: '#7eff9b',
    iconEmoji: '💨',
  },
  {
    id: 'arcane_spark',
    name: 'Arcane Spark',
    tier: 1,
    category: 'homing',
    description: 'Release a luminous starlight bolt that seeks the nearest foe.',
    comboName: 'Starburst Tri-Volley',
    comboDescription: 'Unleash three converging radiant bolts that detonate on impact.',
    mpCost: 4,
    cooldown: 4.0,
    baseMultiplier: 1.55,
    comboMultiplier: 1.85,
    radius: 22,
    range: 170,
    colorPrimary: 0x9b8cff,
    colorSecondary: 0x5eeeff,
    hexPrimary: '#9b8cff',
    iconEmoji: '✨',
  },
  {
    id: 'aegis_pulse',
    name: 'Aegis Pulse',
    tier: 1,
    category: 'defense',
    description: 'Raise a sunlit barrier (+35% damage mitigation for 4s) and push nearby foes away.',
    comboName: 'Sanctuary Retribution',
    comboDescription: 'Detonate the ward outward in a golden shockwave, stunning nearby enemies briefly.',
    mpCost: 5,
    cooldown: 7.0,
    baseMultiplier: 1.1,
    comboMultiplier: 1.45,
    radius: 68,
    range: 68,
    colorPrimary: 0xffd761,
    colorSecondary: 0xfff3b8,
    hexPrimary: '#ffd761',
    iconEmoji: '🛡️',
  },

  // === TIER 2 (SP + Escalating AP Stat Requirements: Rank 1 base, Rank 2 +3, Rank 3 +6) ===
  {
    id: 'tempest_flurry',
    name: 'Tempest Flurry',
    tier: 2,
    category: 'aoe',
    description: 'Unleash rapid overlapping gale crescents across a wide sweeping radius.',
    comboName: 'Eye of the Gale',
    comboDescription: 'Summon a sustained hurricane ring that shreds all enemies in range.',
    mpCost: 6,
    cooldown: 6.5,
    baseMultiplier: 1.8,
    comboMultiplier: 2.15,
    radius: 78,
    range: 78,
    apReqBase: { spd: 5 },
    colorPrimary: 0x3ef5c5,
    colorSecondary: 0xa6ffec,
    hexPrimary: '#3ef5c5',
    iconEmoji: '🌪️',
  },
  {
    id: 'meteor_cleave',
    name: 'Meteor Cleave',
    tier: 2,
    category: 'aoe',
    description: 'Leap and slam a molten broadsword arc that scorches the earth ahead.',
    comboName: 'Magma Aftershock',
    comboDescription: 'Trigger a delayed volcanic fissure eruption for devastating AoE damage.',
    mpCost: 7,
    cooldown: 7.5,
    baseMultiplier: 2.05,
    comboMultiplier: 2.45,
    radius: 76,
    range: 72,
    apReqBase: { att: 6 },
    colorPrimary: 0xff7b36,
    colorSecondary: 0xffd452,
    hexPrimary: '#ff7b36',
    iconEmoji: '☄️',
  },
  {
    id: 'phantom_blitz',
    name: 'Phantom Blitz',
    tier: 2,
    category: 'dash',
    description: 'Blink rapidly between nearby enemies with violet afterimage slashes.',
    comboName: 'Moonshadow Judgement',
    comboDescription: 'Converge all afterimages into a cross-crescent finisher with high crit.',
    mpCost: 7,
    cooldown: 7.0,
    baseMultiplier: 1.95,
    comboMultiplier: 2.35,
    radius: 56,
    range: 132,
    apReqBase: { spd: 6, att: 6 },
    colorPrimary: 0xc278ff,
    colorSecondary: 0x62e5ff,
    hexPrimary: '#c278ff',
    iconEmoji: '⚡',
  },
  {
    id: 'astral_nova',
    name: 'Astral Nova',
    tier: 2,
    category: 'aoe',
    description: 'Expand a celestial starfield pulse that damages and slows foes by 45% for 3.5s.',
    comboName: 'Celestial Collapse',
    comboDescription: 'Implode the starfield into a luminous burst dealing intense arcane damage.',
    mpCost: 8,
    cooldown: 8.0,
    baseMultiplier: 1.85,
    comboMultiplier: 2.25,
    radius: 92,
    range: 92,
    apReqBase: { mp: 6, att: 4 },
    colorPrimary: 0x689bff,
    colorSecondary: 0xf49bff,
    hexPrimary: '#689bff',
    iconEmoji: '🌌',
  },
  {
    id: 'ironclad_vigor',
    name: 'Ironclad Vigor',
    tier: 2,
    category: 'heal',
    description: 'Restore 26% Max HP in golden vitality and smash the ground in a seismic wave.',
    comboName: 'Titan Hearthslam',
    comboDescription: 'Unleash a monumental earth-ring slam that heals another 12% and crushes foes.',
    mpCost: 7,
    cooldown: 9.0,
    baseMultiplier: 1.6,
    comboMultiplier: 1.95,
    radius: 74,
    range: 74,
    apReqBase: { hp: 6, att: 4 },
    colorPrimary: 0xffba42,
    colorSecondary: 0x7eff9b,
    hexPrimary: '#ffba42',
    iconEmoji: '🔥',
  },
];

export const SKILL_BY_ID: Record<SkillId, SkillDefinition> = Object.fromEntries(
  SKILLS.map((s) => [s.id, s])
) as Record<SkillId, SkillDefinition>;

/**
 * Computes required allocated AP for a given skill at targetRank (1, 2, or 3).
 * Rank 1 uses base requirements; Rank 2 adds +3; Rank 3 adds +6.
 */
export function getSkillApRequirements(
  skill: SkillDefinition,
  targetRank: number
): Partial<StatAllocation> {
  if (!skill.apReqBase) return {};
  const add = Math.max(0, (targetRank - 1) * 3);
  const req: Partial<StatAllocation> = {};
  for (const key of Object.keys(skill.apReqBase) as StatKey[]) {
    const baseVal = skill.apReqBase[key];
    if (baseVal !== undefined) {
      req[key] = baseVal + add;
    }
  }
  return req;
}

export function meetsSkillApRequirements(
  skill: SkillDefinition,
  targetRank: number,
  apAllocated: StatAllocation
): boolean {
  const reqs = getSkillApRequirements(skill, targetRank);
  for (const key of Object.keys(reqs) as StatKey[]) {
    if ((apAllocated[key] ?? 0) < (reqs[key] ?? 0)) {
      return false;
    }
  }
  return true;
}

/** Rebalanced Rank scaling: Rank 1 = 1.0x (base unchanged), Rank 2 = 1.12x, Rank 3 = 1.22x (+ Combo!) */
export function getSkillRankMultiplier(rank: number): number {
  if (rank >= 3) return 1.22;
  if (rank === 2) return 1.12;
  return 1.0;
}
