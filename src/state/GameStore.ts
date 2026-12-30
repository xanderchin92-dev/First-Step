import {
  ActiveInteractable,
  CampUpgradeId,
  ComputedStats,
  DungeonId,
  DungeonRunSummary,
  GearSlot,
  HudSnapshot,
  ModalType,
  PetId,
  SaveState,
  SkillId,
  StatKey,
  TalentId,
  ToastMessage,
} from '../data/types';
import {
  AP_GAINS,
  AP_PER_LEVEL,
  computePlayerStats,
  expForNextLevel,
  SP_PER_LEVEL,
  TP_PER_LEVEL,
} from '../data/stats';
import { getTalentUnlockStatus, TALENT_BY_ID } from '../data/talents';
import { meetsSkillApRequirements, SKILL_BY_ID } from '../data/skills';
import { getEffectivePetCost, PET_BY_ID } from '../data/pets';
import { GEAR_BY_ID } from '../data/gear';
import { ITEM_BY_ID } from '../data/items';
import { CAMP_UPGRADE_BY_ID, getCampUpgradeCost } from '../data/campUpgrades';
import { QUESTS } from '../data/quests';
import {
  clearSaveState,
  createInitialSaveState,
  loadSaveState,
  persistSaveState,
} from './SaveManager';
import { eventBus } from './EventBus';

type Subscriber = () => void;

class GameStore {
  public save: SaveState;
  public activeModal: ModalType = null;
  public toasts: ToastMessage[] = [];
  public lastDungeonSummary: DungeonRunSummary | null = null;
  private activeRun: {
    dungeonId: DungeonId;
    startedAtMs: number;
    goldEarned: number;
    expEarned: number;
    monstersSlain: number;
    bossesSlain: number;
    chestsOpened: number;
    itemsCollected: Record<string, number>;
  } | null = null;
  private nextToastId = 1;
  private subscribers = new Set<Subscriber>();

  public hud: HudSnapshot;

  constructor() {
    this.save = loadSaveState();
    const stats = this.getStats();
    this.save.currentHp = Math.min(this.save.currentHp || stats.maxHp, stats.maxHp);
    this.save.currentMp = Math.min(this.save.currentMp || stats.maxMp, stats.maxMp);

    this.hud = {
      scene: 'village',
      dungeonId: null,
      dungeonPhase: 1,
      dungeonTotalPhases: 3,
      bossAlive: false,
      bossName: '',
      bossHp: 0,
      bossMaxHp: 1,
      hp: this.save.currentHp,
      maxHp: stats.maxHp,
      mp: this.save.currentMp,
      maxMp: stats.maxMp,
      level: this.save.level,
      exp: this.save.exp,
      expToNext: expForNextLevel(this.save.level),
      gold: this.save.gold,
      dodgeCooldown: 0,
      dodgeMaxCooldown: stats.dodgeCooldown,
      skillCooldowns: [0, 0, 0, 0],
      skillMaxCooldowns: [1, 1, 1, 1],
      comboReady: [false, false, false, false],
      comboTimers: [0, 0, 0, 0],
      potionCooldown: 0,
      nearbyInteractable: null,
      bannerText: null,
    };

    eventBus.on('modal:open', (m) => this.openModal(m));
    eventBus.on('toast:show', (t) => this.pushToast(t.text, t.tone));
  }

  subscribe(fn: Subscriber): () => void {
    this.subscribers.add(fn);
    return () => this.subscribers.delete(fn);
  }

  private notify(): void {
    this.subscribers.forEach((fn) => fn());
  }

  public commitSave(): void {
    const stats = this.getStats();
    this.save.currentHp = Math.max(0, Math.min(this.hud.hp, stats.maxHp));
    this.save.currentMp = Math.max(0, Math.min(this.hud.mp, stats.maxMp));
    this.hud.maxHp = stats.maxHp;
    this.hud.maxMp = stats.maxMp;
    this.hud.gold = this.save.gold;
    this.hud.level = this.save.level;
    this.hud.exp = this.save.exp;
    this.hud.expToNext = expForNextLevel(this.save.level);
    this.hud.dodgeMaxCooldown = stats.dodgeCooldown;
    persistSaveState(this.save);
    this.notify();
    eventBus.emit('state:changed');
  }

  public getStats(): ComputedStats {
    return computePlayerStats(
      this.save.apAllocated,
      this.save.equippedGear,
      this.save.campUpgrades,
      this.save.talentRanks
    );
  }

  public updateHud(partial: Partial<HudSnapshot>): void {
    Object.assign(this.hud, partial);
    this.notify();
  }

  public setNearbyInteractable(target: ActiveInteractable | null): void {
    const prev = this.hud.nearbyInteractable;
    if (prev?.id === target?.id && prev?.label === target?.label) return;
    this.hud.nearbyInteractable = target;
    this.notify();
  }

  public showBanner(text: string, durationMs = 2600): void {
    this.hud.bannerText = text;
    this.notify();
    window.setTimeout(() => {
      if (this.hud.bannerText === text) {
        this.hud.bannerText = null;
        this.notify();
      }
    }, durationMs);
  }

  public pushToast(text: string, tone: ToastMessage['tone'] = 'emerald'): void {
    const id = this.nextToastId++;
    this.toasts = [...this.toasts.slice(-3), { id, text, tone }];
    this.notify();
    window.setTimeout(() => {
      this.toasts = this.toasts.filter((t) => t.id !== id);
      this.notify();
    }, 3100);
  }

  public openModal(modal: ModalType): void {
    this.activeModal = modal;
    this.notify();
  }

  public markIntroSeen(): void {
    this.save.seenIntro = true;
    this.commitSave();
  }

  public fullRestore(): void {
    const stats = this.getStats();
    this.hud.hp = stats.maxHp;
    this.hud.mp = stats.maxMp;
    this.commitSave();
  }

  public startDungeonRun(dungeonId: DungeonId): void {
    this.activeRun = {
      dungeonId,
      startedAtMs: Date.now(),
      goldEarned: 0,
      expEarned: 0,
      monstersSlain: 0,
      bossesSlain: 0,
      chestsOpened: 0,
      itemsCollected: {},
    };
  }

  public recordRunKill(isElite: boolean): void {
    if (!this.activeRun) return;
    this.activeRun.monstersSlain += 1;
    if (isElite) this.activeRun.bossesSlain += 1;
  }

  public recordRunChest(): void {
    if (!this.activeRun) return;
    this.activeRun.chestsOpened += 1;
  }

  public finishDungeonRun(outcome: DungeonRunSummary['outcome']): void {
    if (!this.activeRun) return;
    const elapsedSec = Math.max(1, Math.round((Date.now() - this.activeRun.startedAtMs) / 1000));
    this.lastDungeonSummary = {
      dungeonId: this.activeRun.dungeonId,
      outcome,
      durationSec: elapsedSec,
      goldEarned: this.activeRun.goldEarned,
      expEarned: this.activeRun.expEarned,
      monstersSlain: this.activeRun.monstersSlain,
      bossesSlain: this.activeRun.bossesSlain,
      chestsOpened: this.activeRun.chestsOpened,
      itemsCollected: { ...this.activeRun.itemsCollected },
    };
    this.activeRun = null;
    this.activeModal = 'dungeon_summary';
    this.notify();
  }

  public addGold(amount: number): void {
    if (amount <= 0) return;
    this.save.gold += amount;
    this.hud.gold = this.save.gold;
    if (this.activeRun && this.hud.scene === 'dungeon') {
      this.activeRun.goldEarned += amount;
    }
    this.commitSave();
  }

  public addItem(itemId: string, count = 1): void {
    if (count <= 0) return;
    this.save.inventory[itemId] = (this.save.inventory[itemId] ?? 0) + count;
    if (this.activeRun && this.hud.scene === 'dungeon') {
      this.activeRun.itemsCollected[itemId] = (this.activeRun.itemsCollected[itemId] ?? 0) + count;
    }
    this.commitSave();
  }

  public removeItem(itemId: string, count = 1): boolean {
    const cur = this.save.inventory[itemId] ?? 0;
    if (cur < count) return false;
    const next = cur - count;
    if (next <= 0) delete this.save.inventory[itemId];
    else this.save.inventory[itemId] = next;
    this.commitSave();
    return true;
  }

  public gainExp(amount: number): boolean {
    if (amount <= 0) return false;
    if (this.activeRun && this.hud.scene === 'dungeon') {
      this.activeRun.expEarned += amount;
    }
    this.save.exp += amount;
    let leveledUp = false;
    while (this.save.exp >= expForNextLevel(this.save.level)) {
      this.save.exp -= expForNextLevel(this.save.level);
      this.save.level += 1;
      this.save.ap += AP_PER_LEVEL;
      this.save.sp += SP_PER_LEVEL;
      this.save.tp = (this.save.tp ?? 0) + TP_PER_LEVEL;
      leveledUp = true;
    }
    if (leveledUp) {
      const stats = this.getStats();
      this.hud.hp = stats.maxHp;
      this.hud.mp = stats.maxMp;
      this.pushToast(
        `Level Up! Lv.${this.save.level} (+${AP_PER_LEVEL} AP, +${SP_PER_LEVEL} SP, +${TP_PER_LEVEL} TP)`,
        'gold'
      );
      eventBus.emit('audio:play', 'levelup');
    }
    this.commitSave();
    return leveledUp;
  }

  public allocateAp(stat: StatKey): boolean {
    if (this.save.ap <= 0) return false;
    this.save.ap -= 1;
    this.save.apAllocated[stat] += 1;
    const stats = this.getStats();
    if (stat === 'hp') this.hud.hp = Math.min(stats.maxHp, this.hud.hp + AP_GAINS.hp);
    if (stat === 'mp') this.hud.mp = Math.min(stats.maxMp, this.hud.mp + AP_GAINS.mp);
    eventBus.emit('audio:play', 'ui_confirm');
    this.commitSave();
    return true;
  }

  public upgradeTalent(talentId: TalentId): { ok: boolean; reason?: string } {
    const def = TALENT_BY_ID[talentId];
    if (!def) return { ok: false, reason: 'Unknown talent.' };
    const currentRank = this.save.talentRanks?.[talentId] ?? 0;
    if (currentRank >= def.maxRank) return { ok: false, reason: `Already Max Rank (${def.maxRank}).` };
    if ((this.save.tp ?? 0) < 1) return { ok: false, reason: 'Need 1 TP.' };

    const unlock = getTalentUnlockStatus(def, this.save.level, this.save.talentRanks ?? {});
    if (!unlock.unlocked) {
      return { ok: false, reason: unlock.reason ?? 'Requirements not met.' };
    }

    const nextRank = currentRank + 1;
    this.save.tp -= 1;
    this.save.talentRanks = { ...(this.save.talentRanks ?? {}), [talentId]: nextRank };

    const stats = this.getStats();
    if (talentId === 'iron_resolve' || talentId === 'aegis_fortitude') {
      this.hud.hp = Math.min(stats.maxHp, this.hud.hp + Math.round(stats.maxHp * 0.05));
    }

    if (def.isKeystone || nextRank >= def.maxRank) {
      this.pushToast(`Soul Node Awakened: ${def.name}!`, 'gold');
    } else {
      this.pushToast(`${def.name} upgraded to ${nextRank}/${def.maxRank}!`, 'emerald');
    }
    eventBus.emit('audio:play', 'levelup');
    this.commitSave();
    return { ok: true };
  }

  public resetTalents(): void {
    const spent = Object.values(this.save.talentRanks ?? {}).reduce(
      (sum, v) => sum + (Number(v) || 0),
      0
    );
    if (spent <= 0) return;
    this.save.tp = (this.save.tp ?? 0) + spent;
    this.save.talentRanks = {};
    this.pushToast(`Soul Tree reset! Refunded ${spent} Talent Point${spent > 1 ? 's' : ''}.`, 'sky');
    eventBus.emit('audio:play', 'ui_confirm');
    this.commitSave();
  }

  public upgradeSkill(skillId: SkillId): { ok: boolean; reason?: string } {
    const def = SKILL_BY_ID[skillId];
    const currentRank = this.save.skillRanks[skillId] ?? 0;
    if (currentRank >= 3) return { ok: false, reason: 'Already Max Rank (3).' };
    if (this.save.sp < 1) return { ok: false, reason: 'Need 1 SP.' };
    const nextRank = currentRank + 1;
    if (!meetsSkillApRequirements(def, nextRank, this.save.apAllocated)) {
      return { ok: false, reason: 'AP stat requirements not met.' };
    }
    this.save.sp -= 1;
    this.save.skillRanks[skillId] = nextRank;
    // Auto-equip into first empty slot when newly learned
    if (currentRank === 0 && !this.save.equippedSkills.includes(skillId)) {
      const emptyIdx = this.save.equippedSkills.findIndex((s) => s === null);
      if (emptyIdx !== -1) {
        this.save.equippedSkills[emptyIdx] = skillId;
      }
    }
    if (nextRank === 3) {
      this.pushToast(`${def.name} Rank 3! Combo unlocked: ${def.comboName}`, 'gold');
    } else {
      this.pushToast(`${def.name} upgraded to Rank ${nextRank}!`, 'emerald');
    }
    eventBus.emit('audio:play', 'levelup');
    this.commitSave();
    return { ok: true };
  }

  public equipSkillToSlot(skillId: SkillId | null, slotIndex: number): void {
    if (slotIndex < 0 || slotIndex > 3) return;
    if (skillId && (this.save.skillRanks[skillId] ?? 0) <= 0) return;
    const next = [...this.save.equippedSkills];
    if (skillId) {
      const existing = next.indexOf(skillId);
      if (existing !== -1 && existing !== slotIndex) {
        next[existing] = next[slotIndex];
      }
    }
    next[slotIndex] = skillId;
    this.save.equippedSkills = next;
    eventBus.emit('audio:play', 'ui_click');
    this.commitSave();
  }

  public equipPotionToSlot(itemId: string | null, slotIndex: 0 | 1): void {
    if (slotIndex !== 0 && slotIndex !== 1) return;
    const next = [
      this.save.equippedPotions?.[0] ?? null,
      this.save.equippedPotions?.[1] ?? null,
    ];
    if (itemId) {
      const otherIdx = slotIndex === 0 ? 1 : 0;
      if (next[otherIdx] === itemId) {
        next[otherIdx] = next[slotIndex];
      }
    }
    next[slotIndex] = itemId;
    this.save.equippedPotions = next;
    eventBus.emit('audio:play', 'ui_click');
    this.commitSave();
  }

  public adoptPet(petId: PetId): { ok: boolean; reason?: string } {
    const def = PET_BY_ID[petId];
    if (this.save.unlockedPets.includes(petId)) return { ok: false, reason: 'Already adopted.' };
    if (petId === 'moss_pup') {
      if (!this.save.reachedRuinsPhase2) {
        return { ok: false, reason: 'Clear Barrier 1 of Mossveil Ruins to unlock Chiu for free!' };
      }
    } else {
      const effectiveCost = getEffectivePetCost(petId, this.save.unlockedPets);
      if (this.save.gold < effectiveCost) {
        return { ok: false, reason: `Need ${effectiveCost}g.` };
      }
      this.save.gold -= effectiveCost;
    }
    this.save.unlockedPets = [...this.save.unlockedPets, petId];
    if (this.save.activePets.length < 2) {
      this.save.activePets = [...this.save.activePets, petId];
    }
    this.pushToast(`${def.name} joined your party!`, 'emerald');
    eventBus.emit('audio:play', 'levelup');
    this.commitSave();
    return { ok: true };
  }

  public toggleActivePet(petId: PetId): void {
    if (!this.save.unlockedPets.includes(petId)) return;
    const idx = this.save.activePets.indexOf(petId);
    if (idx !== -1) {
      this.save.activePets = this.save.activePets.filter((id) => id !== petId);
    } else {
      if (this.save.activePets.length >= 2) {
        this.save.activePets = [this.save.activePets[1], petId];
      } else {
        this.save.activePets = [...this.save.activePets, petId];
      }
    }
    eventBus.emit('audio:play', 'ui_click');
    this.commitSave();
  }

  public forgeGear(gearId: string): { ok: boolean; reason?: string } {
    const gear = GEAR_BY_ID[gearId];
    if (!gear) return { ok: false, reason: 'Unknown blueprint.' };
    if (this.save.ownedGear.includes(gearId)) return { ok: false, reason: 'Already forged.' };
    if (this.save.gold < gear.goldCost) return { ok: false, reason: 'Not enough gold.' };
    for (const [matId, qty] of Object.entries(gear.materials)) {
      if ((this.save.inventory[matId] ?? 0) < qty) {
        const name = ITEM_BY_ID[matId]?.name ?? matId;
        return { ok: false, reason: `Need ${qty}× ${name}.` };
      }
    }
    this.save.gold -= gear.goldCost;
    for (const [matId, qty] of Object.entries(gear.materials)) {
      this.save.inventory[matId] -= qty;
      if (this.save.inventory[matId] <= 0) delete this.save.inventory[matId];
    }
    this.save.ownedGear = [...this.save.ownedGear, gearId];
    this.save.equippedGear = { ...this.save.equippedGear, [gear.slot]: gearId };
    this.incrementQuest('forge_gear', 1);
    this.pushToast(`Forged & equipped ${gear.name}!`, 'gold');
    eventBus.emit('audio:play', 'forge');
    this.commitSave();
    return { ok: true };
  }

  public grantGear(gearId: string): boolean {
    const gear = GEAR_BY_ID[gearId];
    if (!gear) return false;
    if (this.save.ownedGear.includes(gearId)) return false;
    this.save.ownedGear = [...this.save.ownedGear, gearId];
    this.commitSave();
    return true;
  }

  public equipGear(gearId: string): void {
    const gear = GEAR_BY_ID[gearId];
    if (!gear || !this.save.ownedGear.includes(gearId)) return;
    if (this.save.equippedGear[gear.slot] === gearId) {
      const next = { ...this.save.equippedGear };
      delete next[gear.slot];
      this.save.equippedGear = next;
    } else {
      this.save.equippedGear = { ...this.save.equippedGear, [gear.slot]: gearId };
    }
    eventBus.emit('audio:play', 'ui_click');
    this.commitSave();
  }

  public buyItem(itemId: string): boolean {
    const item = ITEM_BY_ID[itemId];
    if (!item?.buyPrice) return false;
    if (this.save.gold < item.buyPrice) return false;
    this.save.gold -= item.buyPrice;
    this.save.inventory[itemId] = (this.save.inventory[itemId] ?? 0) + 1;
    eventBus.emit('audio:play', 'coin');
    this.commitSave();
    return true;
  }

  public sellItem(itemId: string, count = 1): boolean {
    const item = ITEM_BY_ID[itemId];
    if (!item) return false;
    const owned = this.save.inventory[itemId] ?? 0;
    const qty = Math.min(count, owned);
    if (qty <= 0) return false;
    this.save.inventory[itemId] -= qty;
    if (this.save.inventory[itemId] <= 0) delete this.save.inventory[itemId];
    const payout = item.sellPrice * qty;
    this.save.gold += payout;
    this.pushToast(`Sold ${qty}× ${item.name} (+${payout}g)`, 'gold');
    eventBus.emit('audio:play', 'coin');
    this.commitSave();
    return true;
  }

  public consumeItem(itemId: string): boolean {
    const item = ITEM_BY_ID[itemId];
    if (!item || (!item.healHp && !item.restoreMp)) return false;
    if ((this.save.inventory[itemId] ?? 0) <= 0) return false;

    const stats = this.getStats();
    const rackBonus = 1 + (this.save.campUpgrades.drying_rack ?? 0) * 0.08;
    let didRestore = false;

    if (item.healHp && this.hud.hp < stats.maxHp) {
      const amount = Math.round(stats.maxHp * (item.healHp / 100) * rackBonus * stats.potionHealMult);
      this.hud.hp = Math.min(stats.maxHp, this.hud.hp + amount);
      eventBus.emit('combat:healVfx', { amount });
      didRestore = true;
    }
    if (item.restoreMp && this.hud.mp < stats.maxMp) {
      const amount = Math.round(stats.maxMp * (item.restoreMp / 100) * rackBonus);
      this.hud.mp = Math.min(stats.maxMp, this.hud.mp + amount);
      didRestore = true;
    }
    if (!didRestore) {
      if (item.healHp && !item.restoreMp) {
        this.pushToast('HP is already full!', 'sky');
      } else if (item.restoreMp && !item.healHp) {
        this.pushToast('MP is already full!', 'sky');
      } else {
        this.pushToast('HP & MP are already full!', 'sky');
      }
      return false;
    }
    this.save.inventory[itemId] -= 1;
    if (this.save.inventory[itemId] <= 0) delete this.save.inventory[itemId];
    eventBus.emit('audio:play', 'potion');
    this.commitSave();
    return true;
  }

  public upgradeCamp(id: CampUpgradeId): { ok: boolean; reason?: string } {
    const def = CAMP_UPGRADE_BY_ID[id];
    const level = this.save.campUpgrades[id] ?? 0;
    if (level >= def.maxLevel) return { ok: false, reason: 'Already Max Level.' };
    const cost = getCampUpgradeCost(def, level);
    if (this.save.gold < cost.gold) return { ok: false, reason: `Need ${cost.gold}g.` };
    if ((this.save.inventory[def.materialId] ?? 0) < cost.materialCount) {
      const matName = ITEM_BY_ID[def.materialId]?.name ?? def.materialId;
      return { ok: false, reason: `Need ${cost.materialCount}× ${matName}.` };
    }
    this.save.gold -= cost.gold;
    this.save.inventory[def.materialId] -= cost.materialCount;
    if (this.save.inventory[def.materialId] <= 0) delete this.save.inventory[def.materialId];
    this.save.campUpgrades[id] = level + 1;
    this.pushToast(`${def.name} upgraded to Lv.${level + 1}!`, 'gold');
    eventBus.emit('audio:play', 'levelup');
    this.commitSave();
    return { ok: true };
  }

  public incrementQuest(objectiveType: string, amount = 1): void {
    let changed = false;
    for (const q of QUESTS) {
      if (q.objectiveType === objectiveType && !this.save.quests.claimed[q.id]) {
        const cur = this.save.quests.counts[q.id] ?? 0;
        const next = Math.min(q.targetCount, cur + amount);
        if (next !== cur) {
          this.save.quests.counts[q.id] = next;
          changed = true;
          if (next >= q.targetCount) {
            this.pushToast(`Quest Ready: ${q.title} — Visit Elder Rowan!`, 'gold');
          }
        }
      }
    }
    if (changed) this.commitSave();
  }

  public claimQuest(questId: string): boolean {
    const q = QUESTS.find((x) => x.id === questId);
    if (!q || this.save.quests.claimed[questId]) return false;
    const count = this.save.quests.counts[questId] ?? 0;
    if (count < q.targetCount) return false;
    this.save.quests.claimed[questId] = true;
    this.save.gold += q.rewardGold;
    if (q.rewardItems) {
      for (const [id, qty] of Object.entries(q.rewardItems)) {
        this.save.inventory[id] = (this.save.inventory[id] ?? 0) + qty;
      }
    }
    this.gainExp(q.rewardExp);
    this.pushToast(`Quest Complete: ${q.title} (+${q.rewardGold}g, +${q.rewardExp} EXP)`, 'gold');
    eventBus.emit('audio:play', 'levelup');
    this.commitSave();
    return true;
  }

  public markReachedRuinsPhase2(): void {
    if (!this.save.reachedRuinsPhase2) {
      this.save.reachedRuinsPhase2 = true;
      this.incrementQuest('reach_ruins_phase2', 1);
      this.pushToast('Chiu (White Cat) unlocked for FREE at Irin’s Sanctuary!', 'emerald');
      this.commitSave();
    }
  }

  public markDungeonCleared(dungeonId: DungeonId): void {
    if (dungeonId === 'mossveil_ruins') {
      if (!this.save.clearedRuins) {
        this.save.clearedRuins = true;
        this.pushToast('Misty Emerald Deepwood is now unlocked!', 'gold');
      }
      this.incrementQuest('clear_ruins', 1);
    } else if (dungeonId === 'misty_deepwood') {
      this.save.clearedDeepwood = true;
      this.incrementQuest('clear_deepwood', 1);
    }
    this.commitSave();
  }

  public updateSettings(partial: Partial<SaveState['settings']>): void {
    this.save.settings = { ...this.save.settings, ...partial };
    this.commitSave();
  }

  public resetAllProgress(): void {
    clearSaveState();
    this.save = createInitialSaveState();
    const stats = this.getStats();
    this.hud.hp = stats.maxHp;
    this.hud.mp = stats.maxMp;
    this.activeModal = null;
    this.commitSave();
    eventBus.emit('scene:returnVillage');
  }
}

const globalStoreHolder = globalThis as unknown as { __mossveilGameStore?: GameStore };
export const gameStore =
  globalStoreHolder.__mossveilGameStore ?? (globalStoreHolder.__mossveilGameStore = new GameStore());
