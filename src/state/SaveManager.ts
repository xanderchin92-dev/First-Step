import { SaveState } from '../data/types';

const STORAGE_KEY = 'mossveil_raseos_awakening_save_v1';

export function createInitialSaveState(): SaveState {
  return {
    version: 2,
    seenIntro: false,
    level: 1,
    exp: 0,
    ap: 0,
    sp: 1, // 1 SP at start & +1 SP per level up
    tp: 1, // 1 Talent Point at start & +1 TP per level up
    apAllocated: { hp: 0, att: 0, mp: 0, spd: 0 },
    talentRanks: {},
    gold: 45,
    currentHp: 50,
    currentMp: 10,
    skillRanks: {
      whirlwind_slash: 1,
    },
    equippedSkills: ['whirlwind_slash', null, null, null],
    equippedPotions: ['hp_potion', 'mp_potion'],
    unlockedPets: [],
    activePets: [],
    ownedGear: [],
    equippedGear: {},
    inventory: {
      hp_potion: 3,
      mp_potion: 2,
    },
    campUpgrades: {
      hearthfire: 0,
      whetstone: 0,
      drying_rack: 0,
      angler_pier: 0,
    },
    quests: {
      counts: {},
      claimed: {},
    },
    reachedRuinsPhase2: false,
    clearedRuins: false,
    clearedDeepwood: false,
    settings: {
      masterVolume: 0.7,
      sfxEnabled: true,
      musicEnabled: true,
      autoAttack: false,
    },
  };
}

export function loadSaveState(): SaveState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSaveState();
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const base = createInitialSaveState();
    const level = Math.max(1, parsed.level ?? 1);
    const isLegacyTalentVersion = (parsed.version ?? 1) < 2;
    let talentRanks = { ...(parsed.talentRanks ?? {}) };
    let migratedTp = typeof parsed.tp === 'number' ? parsed.tp : level;

    // Cleanly migrate v1 5-node saves into the v2 Soul Tree by refunding old spent ranks into TP
    if (isLegacyTalentVersion) {
      const oldSpent = Object.values(talentRanks).reduce((sum, v) => sum + (Number(v) || 0), 0);
      migratedTp = Math.max(level, migratedTp + oldSpent);
      talentRanks = {};
    }

    return {
      ...base,
      ...parsed,
      version: 2,
      tp: migratedTp,
      apAllocated: { ...base.apAllocated, ...(parsed.apAllocated ?? {}) },
      talentRanks,
      campUpgrades: { ...base.campUpgrades, ...(parsed.campUpgrades ?? {}) },
      quests: {
        counts: { ...(parsed.quests?.counts ?? {}) },
        claimed: { ...(parsed.quests?.claimed ?? {}) },
      },
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
      equippedSkills:
        Array.isArray(parsed.equippedSkills) && parsed.equippedSkills.length === 4
          ? parsed.equippedSkills
          : base.equippedSkills,
      equippedPotions:
        Array.isArray(parsed.equippedPotions) && parsed.equippedPotions.length === 2
          ? parsed.equippedPotions
          : base.equippedPotions,
    };
  } catch {
    return createInitialSaveState();
  }
}

export function persistSaveState(state: SaveState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearSaveState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
