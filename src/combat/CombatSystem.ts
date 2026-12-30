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

interface PendingTwoStepCombo {
  aimAngle: number;
  reach: number;
  getPlayerPos: () => { x: number; y: number };
  getTargets: () => CombatTarget[];
  hitFrame3Fired: boolean;
  hitFrame5Fired: boolean;
}

/**
 * Upgraded Core Tactile Combat Loop:
 * - 6-frame Sword Attack Combo synced strictly to Raseo's Row 3 animation:
 *   - Frame 1 (0/6): Wind-up
 *   - Frame 2-3 (1/6..2/6): Forward slash with glowing cyan crescent trail -> HITBOX #1 strictly on Frame 3!
 *   - Frame 4-5 (3/6..4/6): Downward heavy strike with secondary arc -> HITBOX #2 strictly on Frame 5!
 *   - Frame 6 (5/6): Recovery
 * - Active target lock-on with crisp red pixelated target reticle
 * - Pixelated cyan hit-impact sparks (world_vfx_hit_spark) & green spore burst VFX
 */
export class CombatSystem {
  private scene: Phaser.Scene;
  private vfx: VfxManager;
  private camera: CameraController;

  public attackTimer = 0;
  public slashAnimTimer = 0;
  public readonly attackAnimDuration = 0.42; // 6 frames @ ~14.3 FPS
  public hitstopTimer = 0;
  public aegisTimer = 0;
  public potionCooldown = 0;
  public lockedTarget: CombatTarget | null = null;

  private mpRegenAccum = 0;
  private pendingCombo: PendingTwoStepCombo | null = null;
  private reticleGfx: Phaser.GameObjects.Graphics;
  private reticleClock = 0;

  constructor(scene: Phaser.Scene, vfx: VfxManager, camera: CameraController) {
    this.scene = scene;
    this.vfx = vfx;
    this.camera = camera;

    this.reticleGfx = scene.add.graphics();
    this.reticleGfx.setDepth(5800);
  }

  public get isAttackAnimating(): boolean {
    return this.slashAnimTimer > 0;
  }

  public get attackAnimProgress(): number {
    if (this.slashAnimTimer <= 0) return 0;
    return Math.max(0, Math.min(1, 1 - this.slashAnimTimer / this.attackAnimDuration));
  }

  /**
   * Updates the red target lock-on reticle around the closest alive hostile enemy within range.
   */
  public updateTargetLock(
    dtSec: number,
    playerX: number,
    playerY: number,
    targets: CombatTarget[]
  ): void {
    this.reticleClock += dtSec;
    let nearest: CombatTarget | null = null;
    let bestDist = 175;
    for (const t of targets) {
      if (!t.alive || t.isDummy) continue;
      const d = Math.hypot(t.x - playerX, t.y - playerY);
      if (d < bestDist) {
        bestDist = d;
        nearest = t;
      }
    }
    this.lockedTarget = nearest;

    this.reticleGfx.clear();
    if (!nearest || !nearest.alive) return;

    const r = Math.max(16, nearest.radius + 7) + Math.sin(this.reticleClock * 7.5) * 1.8;
    const cx = nearest.x;
    const cy = nearest.y - 12;
    const bracket = 6;

    // Crisp red target lock-on corner brackets + subtle pulsing ring
    this.reticleGfx.lineStyle(1.5, 0xff3b47, 0.36);
    this.reticleGfx.strokeCircle(cx, cy, r);

    this.reticleGfx.lineStyle(2.2, 0xff404d, 0.92);
    // Top-left bracket
    this.reticleGfx.lineBetween(cx - r, cy - r + bracket, cx - r, cy - r);
    this.reticleGfx.lineBetween(cx - r, cy - r, cx - r + bracket, cy - r);
    // Top-right bracket
    this.reticleGfx.lineBetween(cx + r - bracket, cy - r, cx + r, cy - r);
    this.reticleGfx.lineBetween(cx + r, cy - r, cx + r, cy - r + bracket);
    // Bottom-left bracket
    this.reticleGfx.lineBetween(cx - r, cy + r - bracket, cx - r, cy + r);
    this.reticleGfx.lineBetween(cx - r, cy + r, cx - r + bracket, cy + r);
    // Bottom-right bracket
    this.reticleGfx.lineBetween(cx + r - bracket, cy + r, cx + r, cy + r);
    this.reticleGfx.lineBetween(cx + r, cy + r, cx + r, cy + r - bracket);

    // Center red crosshair pips
    this.reticleGfx.fillStyle(0xff6b75, 0.9);
    this.reticleGfx.fillRect(cx - r - 3, cy - 1, 4, 2);
    this.reticleGfx.fillRect(cx + r - 1, cy - 1, 4, 2);
    this.reticleGfx.setDepth(nearest.y + 42);
  }

  public update(dtSec: number): boolean {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dtSec);
      return true;
    }

    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dtSec);
    if (this.slashAnimTimer > 0) {
      this.slashAnimTimer = Math.max(0, this.slashAnimTimer - dtSec);
      const prog = this.attackAnimProgress;

      // Strict hitbox #1 on Frame 3 (progress >= 2/6 = 0.333): Forward Cyan Crescent Slash!
      if (this.pendingCombo && !this.pendingCombo.hitFrame3Fired && prog >= 2 / 6) {
        this.pendingCombo.hitFrame3Fired = true;
        this.resolveComboStrike(this.pendingCombo, 'forward');
      }

      // Strict hitbox #2 on Frame 5 (progress >= 4/6 = 0.667): Downward Heavy Strike!
      if (this.pendingCombo && !this.pendingCombo.hitFrame5Fired && prog >= 4 / 6) {
        this.pendingCombo.hitFrame5Fired = true;
        this.resolveComboStrike(this.pendingCombo, 'heavy');
        this.pendingCombo = null;
      }
    } else if (this.pendingCombo) {
      this.pendingCombo = null;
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

  public triggerHitstop(durationSec = 0.04): void {
    this.hitstopTimer = Math.max(this.hitstopTimer, durationSec);
  }

  public tryBasicAttack(
    playerX: number,
    playerY: number,
    facingAngle: number,
    targets: CombatTarget[],
    manual = false,
    getPlayerPos?: () => { x: number; y: number }
  ): { attacked: boolean; aimAngle: number } {
    if (this.attackTimer > 0 || this.slashAnimTimer > 0) {
      return { attacked: false, aimAngle: facingAngle };
    }

    const reach = 58;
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
    this.attackTimer = Math.max(this.attackAnimDuration + 0.04, stats.attackInterval);
    this.slashAnimTimer = this.attackAnimDuration;

    eventBus.emit('audio:play', 'swing');

    // Queue dual hitboxes strictly for Frame 3 (forward slash) & Frame 5 (heavy downward strike)
    this.pendingCombo = {
      aimAngle,
      reach,
      getPlayerPos: getPlayerPos ?? (() => ({ x: playerX, y: playerY })),
      getTargets: () => targets,
      hitFrame3Fired: false,
      hitFrame5Fired: false,
    };

    return { attacked: true, aimAngle };
  }

  private resolveComboStrike(combo: PendingTwoStepCombo, phase: 'forward' | 'heavy'): void {
    const stats = gameStore.getStats();
    const { x: playerX, y: playerY } = combo.getPlayerPos();
    const { aimAngle, reach } = combo;
    const isHeavy = phase === 'heavy';

    if (isHeavy) {
      eventBus.emit('audio:play', 'swing');
    }

    // Layered glowing cyan crescent arc matching Row 3 Frame 3 (horizontal) & Frame 5 (heavy downward)
    this.vfx.spawnCrescentSlash(
      playerX + Math.cos(aimAngle) * (isHeavy ? 18 : 14),
      playerY - (isHeavy ? 10 : 14) + Math.sin(aimAngle) * 10,
      aimAngle + (isHeavy ? 0.25 : 0),
      isHeavy ? 42 : 36,
      isHeavy ? 2.0 : 1.65,
      isHeavy ? 0x3ae2ff : 0x4de8ff,
      isHeavy ? 0xd9ffff : 0xa6ffff,
      isHeavy ? 190 : 155,
      isHeavy ? 9 : 7
    );

    let hitAny = false;
    let hadCrit = false;

    for (const t of combo.getTargets()) {
      if (!t.alive) continue;
      const dx = t.x - playerX;
      const dy = t.y - playerY;
      const dist = Math.hypot(dx, dy) - t.radius;
      if (dist > reach + (isHeavy ? 14 : 10)) continue;

      const angToTarget = Math.atan2(dy, dx);
      const diff = Math.abs(Phaser.Math.Angle.Wrap(angToTarget - aimAngle));
      if (diff <= 1.32 || dist < 24) {
        const isCrit = Math.random() < stats.critChance + (isHeavy ? 0.08 : 0);
        const mult = isHeavy ? 0.68 : 0.56;
        const dmg = Math.max(
          1,
          Math.round(stats.att * mult * (0.94 + Math.random() * 0.14) * (isCrit ? 1.65 : 1))
        );
        const nx = dist > 0.1 ? dx / Math.hypot(dx, dy) : Math.cos(aimAngle);
        const ny = dist > 0.1 ? dy / Math.hypot(dx, dy) : Math.sin(aimAngle);
        const kb = isHeavy ? 26 : 14;
        t.takeDamage(dmg, isCrit, nx * kb, ny * kb);
        this.vfx.spawnHitSparks(t.x, t.y - 14, isCrit ? 0xffe466 : 0x7df5ff, isCrit ? 10 : 7);
        hitAny = true;
        if (isCrit) hadCrit = true;
      }
    }

    if (hitAny) {
      eventBus.emit('audio:play', hadCrit ? 'crit' : 'hit');
      this.triggerHitstop(hadCrit ? 0.036 : isHeavy ? 0.026 : 0.018);
      // Reduced attack screen shake by 60% for crisp, comfortable feedback
      this.camera.shake(
        hadCrit ? 85 : isHeavy ? 65 : 45,
        hadCrit ? 0.0022 : isHeavy ? 0.0015 : 0.0009
      );
    }
  }

  public dealPlayerDamage(
    rawDamage: number,
    playerX: number,
    playerY: number,
    isInvulnerable: boolean
  ): boolean {
    if (isInvulnerable) {
      this.vfx.spawnHitSparks(playerX, playerY - 14, 0x8fffe0, 5);
      return false;
    }

    const stats = gameStore.getStats();
    let dmg = Math.max(1, Math.round(rawDamage - stats.def * 0.55));
    if (this.aegisTimer > 0) {
      dmg = Math.max(1, Math.round(dmg * 0.65));
    }

    gameStore.hud.hp = Math.max(0, gameStore.hud.hp - dmg);
    this.vfx.spawnSporeBurst(playerX, playerY - 14, 0.72);
    this.vfx.spawnFloatingText(playerX, playerY - 16, `-${dmg}`, '#ff6b6b', 12);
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
    const stats = gameStore.getStats();
    const needsHp = gameStore.hud.hp < stats.maxHp;
    const needsMp = gameStore.hud.mp < stats.maxMp;

    const hpItemId =
      (inv.hp_potion ?? 0) > 0
        ? 'hp_potion'
        : (inv.greater_hp_potion ?? 0) > 0
          ? 'greater_hp_potion'
          : null;
    const mpItemId = (inv.mp_potion ?? 0) > 0 ? 'mp_potion' : null;

    if (!hpItemId && !mpItemId) {
      gameStore.pushToast('No potions in Satchel! Visit Mirella.', 'crimson');
      return false;
    }

    // Prioritize HP potion when HP is missing, then MP potion when MP is missing.
    let itemId: string | null = null;
    if (needsHp && hpItemId) {
      itemId = hpItemId;
    } else if (needsMp && mpItemId) {
      itemId = mpItemId;
    } else if (needsHp && !hpItemId && mpItemId) {
      gameStore.pushToast('No HP potions left! (Only MP potion remaining)', 'crimson');
      return false;
    } else if (needsMp && !mpItemId && hpItemId) {
      gameStore.pushToast('No MP potions left! (HP is already full)', 'sky');
      return false;
    } else {
      gameStore.pushToast('HP & MP are already full!', 'sky');
      return false;
    }

    if (gameStore.consumeItem(itemId)) {
      this.potionCooldown = 1.2;
      const isMp = itemId === 'mp_potion';
      this.vfx.spawnAdditiveRing(
        playerX,
        playerY,
        34,
        isMp ? 0x45d9ff : 0x5df28f,
        isMp ? 0xc7f7ff : 0xd4ffad,
        300
      );
      return true;
    }
    return false;
  }

  public destroy(): void {
    this.reticleGfx.destroy();
  }
}
