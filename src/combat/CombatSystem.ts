import Phaser from 'phaser';
import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';
import { VfxManager } from './VfxManager';
import { CameraController } from '../engine/CameraController';

export interface CombatTarget {
  id: string;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  isDummy?: boolean;
  takeDamage: (amount: number, isCrit: boolean, knockX: number, knockY: number) => void;
  applySlow?: (factor: number, durationSec: number) => void;
  applyStun?: (durationSec: number) => void;
}

interface PendingBasicHit {
  aimAngle: number;
  reach: number;
  playerX: number;
  playerY: number;
  getTargets: () => CombatTarget[];
  triggered: boolean;
}

/**
 * Core Tactile Combat Loop:
 * - Moderated SPD auto-attack scaling & Left-Click manual Basic Sword Attack
 * - Syncs enemy hit-detection, knockback, hit-flash & sparks strictly to Frame 3 (wide cyan slash arc!)
 *   of Raseo's Row 3 attack animation (~52% through the 0.28s swing!)
 * - Slow, deliberate natural MP regeneration, hitstop, camera shake & Aegis barrier
 */
export class CombatSystem {
  private scene: Phaser.Scene;
  private vfx: VfxManager;
  private camera: CameraController;

  public attackTimer = 0;
  public slashAnimTimer = 0;
  public readonly attackAnimDuration = 0.28;
  public hitstopTimer = 0;
  public aegisTimer = 0;
  public potionCooldown = 0;
  private mpRegenAccum = 0;
  private pendingHit: PendingBasicHit | null = null;

  constructor(scene: Phaser.Scene, vfx: VfxManager, camera: CameraController) {
    this.scene = scene;
    this.vfx = vfx;
    this.camera = camera;
  }

  public get isAttackAnimating(): boolean {
    return this.slashAnimTimer > 0;
  }

  public get attackAnimProgress(): number {
    if (this.slashAnimTimer <= 0) return 0;
    return Math.max(0, Math.min(1, 1 - this.slashAnimTimer / this.attackAnimDuration));
  }

  public update(dtSec: number): boolean {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dtSec);
      return true;
    }

    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dtSec);
    if (this.slashAnimTimer > 0) {
      this.slashAnimTimer = Math.max(0, this.slashAnimTimer - dtSec);
      // Sync hit-detection & knockback to Frame 3 (wide cyan slash arc, progress >= 0.50!)
      if (this.pendingHit && !this.pendingHit.triggered && this.attackAnimProgress >= 0.5) {
        this.pendingHit.triggered = true;
        this.resolveBasicHit(this.pendingHit);
        this.pendingHit = null;
      }
    } else if (this.pendingHit) {
      this.pendingHit = null;
    }

    if (this.aegisTimer > 0) this.aegisTimer = Math.max(0, this.aegisTimer - dtSec);
    if (this.potionCooldown > 0) this.potionCooldown = Math.max(0, this.potionCooldown - dtSec);

    // Deliberate natural MP regeneration
    const stats = gameStore.getStats();
    if (gameStore.hud.mp < stats.maxMp) {
      this.mpRegenAccum += stats.mpRegenPerSec * dtSec;
      if (this.mpRegenAccum >= 0.25) {
        const nextMp = Math.min(stats.maxMp, gameStore.hud.mp + this.mpRegenAccum);
        this.mpRegenAccum = 0;
        gameStore.hud.mp = nextMp;
      }
    }
    return false;
  }

  public triggerHitstop(durationSec = 0.045): void {
    this.hitstopTimer = Math.max(this.hitstopTimer, durationSec);
  }

  public tryBasicAttack(
    playerX: number,
    playerY: number,
    facingAngle: number,
    targets: CombatTarget[],
    manual = false
  ): { attacked: boolean; aimAngle: number } {
    if (this.attackTimer > 0) return { attacked: false, aimAngle: facingAngle };

    const reach = 56;
    let nearest: CombatTarget | null = null;
    let nearestDist = Infinity;

    for (const t of targets) {
      if (!t.alive) continue;
      const d = Math.hypot(t.x - playerX, t.y - playerY) - t.radius;
      if (d <= reach && d < nearestDist) {
        nearestDist = d;
        nearest = t;
      }
    }

    if (!nearest && !manual) return { attacked: false, aimAngle: facingAngle };

    const aimAngle = nearest
      ? Math.atan2(nearest.y - playerY, nearest.x - playerX)
      : facingAngle;

    const stats = gameStore.getStats();
    this.attackTimer = stats.attackInterval;
    this.slashAnimTimer = this.attackAnimDuration;

    eventBus.emit('audio:play', 'swing');

    // Queue hit-detection to fire right on Frame 3 (wide cyan slash arc)!
    this.pendingHit = {
      aimAngle,
      reach,
      playerX,
      playerY,
      getTargets: () => targets,
      triggered: false,
    };

    return { attacked: true, aimAngle };
  }

  private resolveBasicHit(hit: PendingBasicHit): void {
    const stats = gameStore.getStats();
    const { playerX, playerY, aimAngle, reach } = hit;

    // Subtle additive cyan arc accent layered with Raseo's Frame 3 sword slash
    this.vfx.spawnCrescentSlash(
      playerX + Math.cos(aimAngle) * 14,
      playerY - 12 + Math.sin(aimAngle) * 10,
      aimAngle,
      36,
      1.65,
      0x4de8ff,
      0xa6ffff,
      165,
      7
    );

    let hitAny = false;
    let hadCrit = false;

    for (const t of hit.getTargets()) {
      if (!t.alive) continue;
      const dx = t.x - playerX;
      const dy = t.y - playerY;
      const dist = Math.hypot(dx, dy) - t.radius;
      if (dist > reach + 10) continue;

      const angToTarget = Math.atan2(dy, dx);
      const diff = Math.abs(Phaser.Math.Angle.Wrap(angToTarget - aimAngle));
      if (diff <= 1.25 || dist < 22) {
        const isCrit = Math.random() < stats.critChance;
        const dmg = Math.max(
          1,
          Math.round(stats.att * (0.92 + Math.random() * 0.16) * (isCrit ? 1.65 : 1))
        );
        const nx = dist > 0.1 ? dx / Math.hypot(dx, dy) : Math.cos(aimAngle);
        const ny = dist > 0.1 ? dy / Math.hypot(dx, dy) : Math.sin(aimAngle);
        t.takeDamage(dmg, isCrit, nx * 20, ny * 20);
        this.vfx.spawnHitSparks(t.x, t.y - 12, isCrit ? 0xffe466 : 0x7df5ff, isCrit ? 9 : 6);
        hitAny = true;
        if (isCrit) hadCrit = true;
      }
    }

    if (hitAny) {
      eventBus.emit('audio:play', hadCrit ? 'crit' : 'hit');
      this.triggerHitstop(hadCrit ? 0.055 : 0.032);
      this.camera.shake(hadCrit ? 110 : 65, hadCrit ? 0.0055 : 0.0028);
    }
  }

  public dealPlayerDamage(
    rawDamage: number,
    playerX: number,
    playerY: number,
    isInvulnerable: boolean
  ): boolean {
    if (isInvulnerable) {
      this.vfx.spawnFloatingText(playerX, playerY - 14, 'DODGE!', '#8fffe0', 11);
      return false;
    }

    const stats = gameStore.getStats();
    let dmg = Math.max(1, Math.round(rawDamage - stats.def * 0.55));
    if (this.aegisTimer > 0) {
      dmg = Math.max(1, Math.round(dmg * 0.65));
    }

    gameStore.hud.hp = Math.max(0, gameStore.hud.hp - dmg);
    this.vfx.spawnFloatingText(playerX, playerY - 14, `-${dmg}`, '#ff6b6b', 12);
    this.camera.shake(125, 0.007);
    eventBus.emit('audio:play', 'hurt');

    if (gameStore.hud.hp <= 0) {
      gameStore.finishDungeonRun('defeated');
      gameStore.fullRestore();
      eventBus.emit('scene:returnVillage');
      return true;
    }
    return false;
  }

  public useQuickPotion(playerX: number, playerY: number): boolean {
    if (this.potionCooldown > 0) return false;
    const inv = gameStore.save.inventory;
    const itemId =
      (inv.hp_potion ?? 0) > 0
        ? 'hp_potion'
        : (inv.greater_hp_potion ?? 0) > 0
          ? 'greater_hp_potion'
          : (inv.mp_potion ?? 0) > 0
            ? 'mp_potion'
            : null;

    if (!itemId) {
      gameStore.pushToast('No potions in Satchel! Visit Mirella.', 'crimson');
      return false;
    }
    if (gameStore.consumeItem(itemId)) {
      this.potionCooldown = 1.2;
      this.vfx.spawnAdditiveRing(playerX, playerY, 34, 0x5df28f, 0xd4ffad, 300);
      return true;
    }
    return false;
  }
}
