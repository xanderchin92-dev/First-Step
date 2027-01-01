export type Direction = 'down' | 'up' | 'left' | 'right';

export type StatKey = 'hp' | 'att' | 'mp' | 'spd';

export interface StatAllocation {
  hp: number;
  att: number;
  mp: number;
  spd: number;
}

export interface ComputedStats {
  maxHp: number;
  att: number;
  maxMp: number;
  spd: number;
  def: number;
  critChance: number;
  critDamageMult: number;
  dodgeCooldown: number;
  attackInterval: number;
  mpRegenPerSec: number;
  moveSpeed: number;
  normalHitCount: 1 | 2 | 3;
  doubleNormalHitUnlocked: boolean;
  tripleNormalHitUnlocked: boolean;
  doubleDodgeUnlocked: boolean;
  spellbladeFocusUnlocked: boolean;
  precisionRiposteUnlocked: boolean;
  secondWindUnlocked: boolean;
  siphonSlashUnlocked: boolean;
  executionerBonus: number;
  skillDamageMult: number;
  skillCooldownMult: number;
  potionHealMult: number;
}

export type TalentId =
  | 'blade_tempo'
  | 'iron_resolve'
  | 'twin_blade'
  | 'arcane_siphon'
  | 'swiftfoot'
  | 'honed_edge'
  | 'spellblade_focus'
  | 'siphon_slash'
  | 'keen_edge'
  | 'aegis_fortitude'
  | 'double_dodge'
  | 'precision_riposte'
  | 'second_wind'
  | 'executioner'
  | 'relentless_flow'
  | 'arcane_mastery'
  | 'triple_finisher';

export type TalentRanks = Partial<Record<TalentId, number>>;

export interface TalentDefinition {
  id: TalentId;
  name: string;
  subtitle: string;
  branch: 'blade' | 'spirit' | 'agility';
  col: 0 | 1 | 2 | 3;
  row: 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = bottom foundation, 6 = top capstone
  maxRank: number;
  requiredLevel: number;
  prereq?: { id: TalentId; minRank: number };
  isKeystone?: boolean;
  frameStyle: 'cyan' | 'gold' | 'emerald';
  iconKey: string;
  description: string;
  perRankSummary: string;
  rankEffects: string[];
  accentHex: string;
}

export type SkillId =
  | 'whirlwind_slash'
  | 'piercing_thrust'
  | 'gale_rush'
  | 'arcane_spark'
  | 'aegis_pulse'
  | 'tempest_flurry'
  | 'meteor_cleave'
  | 'phantom_blitz'
  | 'astral_nova'
  | 'ironclad_vigor';

export type SkillCategory = 'aoe' | 'single' | 'dash' | 'homing' | 'defense' | 'heal';

export interface SkillDefinition {
  id: SkillId;
  name: string;
  tier: 1 | 2;
  category: SkillCategory;
  description: string;
  comboName: string;
  comboDescription: string;
  mpCost: number;
  cooldown: number;
  baseMultiplier: number;
  comboMultiplier: number;
  radius: number;
  range: number;
  /** AP invested requirements at Rank 1; Rank 2 adds +3, Rank 3 adds +6 */
  apReqBase?: Partial<StatAllocation>;
  colorPrimary: number;
  colorSecondary: number;
  hexPrimary: string;
  iconEmoji: string;
}

export type PetId =
  | 'moss_pup'
  | 'dewdrop_sprite'
  | 'bramble_cub'
  | 'gust_owl'
  | 'acorn_ferret'
  | 'spark_beetle';

export interface PetDefinition {
  id: PetId;
  name: string;
  attackType: 'melee' | 'ranged';
  cost: number;
  freeUnlockCondition?: string;
  attackDamageRatio: number;
  attackCooldown: number;
  skillName?: string;
  skillDescription: string;
  skillCooldown?: number;
  accentHex: string;
}

export type GearSlot = 'weapon' | 'helmet' | 'armor' | 'accessory';

export interface GearDefinition {
  id: string;
  name: string;
  slot: GearSlot;
  tier: 1 | 2 | 3;
  description: string;
  goldCost: number;
  materials: Record<string, number>;
  bonuses: {
    hp?: number;
    att?: number;
    mp?: number;
    spd?: number;
    def?: number;
    crit?: number;
  };
  accentHex: string;
}

export type ItemCategory = 'potion' | 'material' | 'fish';

export interface ItemDefinition {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  buyPrice?: number;
  sellPrice: number;
  healHp?: number;
  restoreMp?: number;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  colorHex: string;
}

export type CampUpgradeId = 'hearthfire' | 'whetstone' | 'drying_rack' | 'angler_pier';

export interface CampUpgradeDefinition {
  id: CampUpgradeId;
  name: string;
  maxLevel: number;
  description: string;
  bonusPerLevel: string;
  baseGold: number;
  materialId: string;
  baseMaterialCount: number;
}

export interface QuestDefinition {
  id: string;
  title: string;
  description: string;
  objectiveType:
    | 'gather_any'
    | 'kill_monsters'
    | 'reach_ruins_phase2'
    | 'catch_fish'
    | 'forge_gear'
    | 'clear_ruins'
    | 'clear_deepwood';
  targetCount: number;
  rewardGold: number;
  rewardExp: number;
  rewardItems?: Record<string, number>;
}

export type DungeonId = 'mossveil_ruins' | 'misty_deepwood';

export interface MonsterDefinition {
  id: string;
  name: string;
  isElite: boolean;
  scale: number; // ~1.2 for normal, ~1.4-1.55 for elite
  maxHp: number;
  att: number;
  spd: number;
  exp: number;
  goldMin: number;
  goldMax: number;
  drops: Array<{ itemId: string; chance: number; min: number; max: number }>;
  attackRange: number;
  telegraphTime: number; // seconds
  telegraphRadius: number;
  telegraphShape: 'circle' | 'cone' | 'line';
  attackCooldown: number;
  behavior: 'melee' | 'ranged' | 'charger' | 'boss';
  primaryHex: string;
  secondaryHex: string;
}

export interface DungeonPhaseDef {
  phaseIndex: number;
  label: string;
  monsters: string[];
  eliteId: string;
}

export interface DungeonDefinition {
  id: DungeonId;
  name: string;
  subtitle: string;
  recommendedLevel: number;
  description: string;
  phases: DungeonPhaseDef[];
  requiresRuinsClear?: boolean;
  cardImage: string;
  themeTint: string;
}

export type ModalType =
  | null
  | 'satchel'
  | 'tiffany'
  | 'irin'
  | 'garrick'
  | 'mirella'
  | 'rowan'
  | 'finn'
  | 'dungeon_select'
  | 'dungeon_summary'
  | 'settings';

export interface DungeonRunSummary {
  dungeonId: DungeonId;
  outcome: 'cleared' | 'escaped' | 'defeated';
  durationSec: number;
  goldEarned: number;
  expEarned: number;
  monstersSlain: number;
  bossesSlain: number;
  chestsOpened: number;
  itemsCollected: Record<string, number>;
}

export interface QuestProgress {
  counts: Record<string, number>;
  claimed: Record<string, boolean>;
}

export interface SaveState {
  version: number;
  seenIntro: boolean;
  level: number;
  exp: number;
  ap: number;
  sp: number;
  tp: number;
  apAllocated: StatAllocation;
  talentRanks: TalentRanks;
  gold: number;
  currentHp: number;
  currentMp: number;
  skillRanks: Partial<Record<SkillId, number>>;
  equippedSkills: Array<SkillId | null>; // length 4
  equippedPotions: Array<string | null>; // length 2 (Slot 0 = Q, Slot 1 = R)
  unlockedPets: PetId[];
  activePets: PetId[]; // max 2
  ownedGear: string[];
  equippedGear: Partial<Record<GearSlot, string>>;
  inventory: Record<string, number>; // itemId -> count
  campUpgrades: Record<CampUpgradeId, number>;
  quests: QuestProgress;
  reachedRuinsPhase2: boolean;
  clearedRuins: boolean;
  clearedDeepwood: boolean;
  settings: {
    masterVolume: number;
    sfxEnabled: boolean;
    musicEnabled: boolean;
    autoAttack: boolean;
  };
}

export interface ActiveInteractable {
  id: string;
  label: string;
  type: 'npc' | 'node' | 'chest' | 'portal' | 'barrier' | 'dummy';
  worldX: number;
  worldY: number;
}

export interface HudSnapshot {
  scene: 'village' | 'dungeon';
  dungeonId: DungeonId | null;
  dungeonPhase: number;
  dungeonTotalPhases: number;
  bossAlive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  level: number;
  exp: number;
  expToNext: number;
  gold: number;
  dodgeCooldown: number;
  dodgeMaxCooldown: number;
  skillCooldowns: number[]; // length 4
  skillMaxCooldowns: number[]; // length 4
  comboReady: boolean[]; // length 4 (Rank 3 Phase 2 combo ready!)
  comboTimers: number[]; // length 4 remaining window
  potionCooldown: number;
  nearbyInteractable: ActiveInteractable | null;
  bannerText: string | null;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'gold' | 'emerald' | 'crimson' | 'sky';
}
