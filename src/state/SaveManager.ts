import { SaveState } from '../data/types';

const STORAGE_KEY = 'mossveil_raseos_awakening_save_v1';

export function createInitialSaveState(): SaveState {
  return {
    version: 1,
    seenIntro: false,
    level: 1,
    exp: 0,
    ap: 0,
    sp: 2, // Start with 2 SP so Raseo can immediately learn/rank skills with Tiffany!
    apAllocated: { hp: 0, att: 0, mp: 0, spd: 0 },
    gold: 45,
    currentHp: 50,
    currentMp: 10,
    skillRanks: {
      whirlwind_slash: 1,
    },
    equippedSkills: ['whirlwind_slash', null, null, null],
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
    return {
      ...base,
      ...parsed,
      apAllocated: { ...base.apAllocated, ...(parsed.apAllocated ?? {}) },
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
