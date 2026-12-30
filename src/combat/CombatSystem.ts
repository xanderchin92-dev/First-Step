import Phaser from 'phaser';
import { ITEM_BY_ID } from '../data/items';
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

interface PendingBasicCombo {
  aimAngle: number;
  reach: number;
  maxHits: 1 | 2 | 3;
  getPlayerPos: () => { x: number; y: number };
  getTargets: () => CombatTarget[];
  hitFrame3Fired: boolean;
  hitFrame5Fired: boolean;
  hitBonus3rdFired: boolean;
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
  public attackAnimDuration = 0.44;
  public activeComboHits: 1 | 2 | 3 = 1;
  public hitstopTimer = 0;
  public aegisTimer = 0;
  public potionCooldown = 0;
  public contactDamageCooldown = 0;
  public lockedTarget: CombatTarget | null = null;

  // Soul Tree Talent Mastery runtime state:
  private basicHitCounter = 0; // Spellblade Focus: +1 MP & +12% next skill DMG every 3rd landed basic hit
  public spellbladeEmpowerReady = false;
  public riposteTimer = 0; // Precision Riposte: +25% bonus next hit/skill
  private riposteCd = 0;
  public secondWindTimer = 0; // Second Wind: 20% damage reduction for 2.5s below 30% HP
  private secondWindCd = 0;

  private mpRegenAccum = 0;
  private pendingCombo: PendingBasicCombo | null = null;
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

      if (this.pendingCombo) {
        const hits = this.pendingCombo.maxHits;
        const hit1At = hits === 1 ? 0.36 : hits === 2 ? 0.28 : 0.24;
        const hit2At = hits === 2 ? 0.68 : 0.58;
        const hit3At = 0.86;

        // Hitbox #1 (Base 1-Hit Forward Slash)
        if (!this.pendingCombo.hitFrame3Fired && prog >= hit1At) {
          this.pendingCombo.hitFrame3Fired = true;
          this.resolveComboStrike(this.pendingCombo, 'forward');
          if (hits === 1) {
            this.pendingCombo = null;
          }
        }

        // Hitbox #2 (Unlocked via Lv.3 Twin Blade Strike talent)
        if (this.pendingCombo && hits >= 2 && !this.pendingCombo.hitFrame5Fired && prog >= hit2At) {
          this.pendingCombo.hitFrame5Fired = true;
          this.resolveComboStrike(this.pendingCombo, 'heavy');
          if (hits < 3) {
            this.pendingCombo = null;
          }
        }

        // Hitbox #3 (Unlocked via Lv.10 Triple-Strike Finisher capstone talent)
        if (
          this.pendingCombo &&
          hits >= 3 &&
          this.pendingCombo.hitFrame5Fired &&
          !this.pendingCombo.hitBonus3rdFired &&
          prog >= hit3At
        ) {
          this.pendingCombo.hitBonus3rdFired = true;
          this.resolveComboStrike(this.pendingCombo, 'triple');
          this.pendingCombo = null;
        }
      }
    } else if (this.pendingCombo) {
      this.pendingCombo = null;
    }

    if (this.aegisTimer > 0) this.aegisTimer = Math.max(0, this.aegisTimer - dtSec);
    if (this.potionCooldown > 0) this.potionCooldown = Math.max(0, this.potionCooldown - dtSec);
    if (this.contactDamageCooldown > 0) {
      this.contactDamageCooldown = Math.max(0, this.contactDamageCooldown - dtSec);
    }
    if (this.riposteTimer > 0) this.riposteTimer = Math.max(0, this.riposteTimer - dtSec);
    if (this.riposteCd > 0) this.riposteCd = Math.max(0, this.riposteCd - dtSec);
    if (this.secondWindTimer > 0) this.secondWindTimer = Math.max(0, this.secondWindTimer - dtSec);
    if (this.secondWindCd > 0) this.secondWindCd = Math.max(0, this.secondWindCd - dtSec);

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

  public triggerPrecisionRiposte(playerX: number, playerY: number): void {
    if (this.riposteCd > 0) return;
    this.riposteTimer = 3.0;
    this.riposteCd = 5.0;
    this.vfx.spawnFloatingText(playerX, playerY - 24, 'RIPOSTE +25%!', '#d9a6ff', 10);
    this.vfx.spawnAdditiveRing(playerX, playerY - 8, 28, 0xc87dff, 0xffffff, 220);
  }

  public consumeRiposteMultiplier(): number {
    if (this.riposteTimer > 0) {
      this.riposteTimer = 0;
      return 1.25;
    }
    return 1.0;
  }

  public consumeSpellbladeEmpowerMultiplier(): number {
    if (this.spellbladeEmpowerReady) {
      this.spellbladeEmpowerReady = false;
      return 1.12;
    }
    return 1.0;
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
    const maxHits = stats.normalHitCount;
    this.activeComboHits = maxHits;

    // 1-Hit base swing is crisp and snappy; 2-Hit & 3-Hit combos scale naturally once unlocked in the Soul Tree
    if (maxHits === 1) {
      this.attackAnimDuration = Math.max(0.32, Math.min(0.46, stats.attackInterval * 0.64));
      this.attackTimer = Math.max(this.attackAnimDuration + 0.05, stats.attackInterval * 0.78);
    } else if (maxHits === 2) {
      this.attackAnimDuration = Math.max(0.46, Math.min(0.74, stats.attackInterval * 0.88));
      this.attackTimer = Math.max(this.attackAnimDuration + 0.04, stats.attackInterval);
    } else {
      this.attackAnimDuration = Math.max(0.56, Math.min(0.86, stats.attackInterval * 0.96));
      this.attackTimer = Math.max(this.attackAnimDuration + 0.04, stats.attackInterval * 1.05);
    }
    this.slashAnimTimer = this.attackAnimDuration;

    eventBus.emit('audio:play', 'swing');

    this.pendingCombo = {
      aimAngle,
      reach,
      maxHits,
      getPlayerPos: getPlayerPos ?? (() => ({ x: playerX, y: playerY })),
      getTargets: () => targets,
      hitFrame3Fired: false,
      hitFrame5Fired: false,
      hitBonus3rdFired: false,
    };

    return { attacked: true, aimAngle };
  }

  private resolveComboStrike(combo: PendingBasicCombo, phase: 'forward' | 'heavy' | 'triple'): void {
    const stats = gameStore.getStats();
    const { x: playerX, y: playerY } = combo.getPlayerPos();
    const { aimAngle, reach, maxHits } = combo;
    const isHeavy = phase === 'heavy';
    const isTriple = phase === 'triple';

    if (isHeavy || isTriple) {
      eventBus.emit('audio:play', 'swing');
    }

    // Layered glowing cyan crescent arc matching Row 3 strikes + golden-cyan 3rd finisher
    this.vfx.spawnCrescentSlash(
      playerX + Math.cos(aimAngle) * (isTriple ? 22 : isHeavy ? 18 : 14),
      playerY - (isHeavy ? 10 : 14) + Math.sin(aimAngle) * 10,
      aimAngle + (isTriple ? -0.35 : isHeavy ? 0.25 : 0),
      isTriple ? 44 : isHeavy ? 42 : 36,
      isTriple ? 2.15 : isHeavy ? 2.0 : 1.65,
      isTriple ? 0xffd25e : isHeavy ? 0x3ae2ff : 0x4de8ff,
      isTriple ? 0xffffff : isHeavy ? 0xd9ffff : 0xa6ffff,
      isTriple ? 210 : isHeavy ? 190 : 155,
      isTriple ? 10 : isHeavy ? 9 : 7
    );

    let hitAny = false;
    let hadCrit = false;
    let riposteMult = 1.0;
    let siphonHealTotal = 0;

    for (const t of combo.getTargets()) {
      if (!t.alive) continue;
      const dx = t.x - playerX;
      const dy = t.y - playerY;
      const dist = Math.hypot(dx, dy) - t.radius;
      if (dist > reach + (isTriple ? 16 : isHeavy ? 14 : 10)) continue;

      const angToTarget = Math.atan2(dy, dx);
      const diff = Math.abs(Phaser.Math.Angle.Wrap(angToTarget - aimAngle));
      if (diff <= 1.32 || dist < 24) {
        if (!hitAny) {
          riposteMult = this.consumeRiposteMultiplier();
        }
        const isCrit = Math.random() < stats.critChance + (isHeavy ? 0.06 : isTriple ? 0.15 : 0);
        // Base 1-hit strike deals a strong 0.92x ATT; 2-hit & 3-hit combos add escalating multi-hit DPS!
        const mult =
          maxHits === 1
            ? 0.92
            : isTriple
              ? 0.65
              : isHeavy
                ? 0.72
                : 0.62;
        const execMult =
          !t.isDummy && stats.executionerBonus > 0 && t.hp / Math.max(1, t.maxHp) <= 0.35
            ? 1 + stats.executionerBonus
            : 1;
        const dmg = Math.max(
          1,
          Math.round(
            stats.att *
              mult *
              riposteMult *
              execMult *
              (0.94 + Math.random() * 0.14) *
              (isCrit ? stats.critDamageMult : 1)
          )
        );
        const nx = dist > 0.1 ? dx / Math.hypot(dx, dy) : Math.cos(aimAngle);
        const ny = dist > 0.1 ? dy / Math.hypot(dx, dy) : Math.sin(aimAngle);
        const kb = isTriple ? 22 : isHeavy ? 26 : 16;
        t.takeDamage(dmg, isCrit, nx * kb, ny * kb);
        this.vfx.spawnHitSparks(
          t.x,
          t.y - 14,
          isCrit || isTriple ? 0xffe466 : 0x7df5ff,
          isCrit ? 10 : 7
        );
        if (stats.siphonSlashUnlocked && !t.isDummy && (isCrit || isTriple)) {
          siphonHealTotal += Math.max(2, Math.round(dmg * 0.06));
        }
        hitAny = true;
        if (isCrit) hadCrit = true;
      }
    }

    if (hitAny) {
      if (siphonHealTotal > 0 && gameStore.hud.hp < stats.maxHp) {
        gameStore.hud.hp = Math.min(stats.maxHp, gameStore.hud.hp + siphonHealTotal);
        this.vfx.spawnFloatingText(playerX, playerY - 24, `+${siphonHealTotal}`, '#7eff9b', 10);
      }
      // Spellblade Focus: every 3rd landed basic hit restores +1 MP & empowers next skill +12%!
      if (stats.spellbladeFocusUnlocked) {
        this.basicHitCounter++;
        if (this.basicHitCounter >= 3) {
          this.basicHitCounter = 0;
          this.spellbladeEmpowerReady = true;
          if (gameStore.hud.mp < stats.maxMp) {
            gameStore.hud.mp = Math.min(stats.maxMp, gameStore.hud.mp + 1);
            this.vfx.spawnFloatingText(playerX, playerY - 22, '+1 MP', '#62d9ff', 9);
          }
        }
      }
      eventBus.emit('audio:play', hadCrit ? 'crit' : 'hit');
      this.triggerHitstop(hadCrit ? 0.036 : isHeavy ? 0.026 : 0.018);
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
    if (this.secondWindTimer > 0) {
      dmg = Math.max(1, Math.round(dmg * 0.8));
    }

    gameStore.hud.hp = Math.max(0, gameStore.hud.hp - dmg);
    // Second Wind: grants 2.5s of 20% damage mitigation if dropped below 30% HP (20s CD)
    if (
      stats.secondWindUnlocked &&
      this.secondWindCd <= 0 &&
      gameStore.hud.hp > 0 &&
      gameStore.hud.hp <= stats.maxHp * 0.3
    ) {
      this.secondWindTimer = 2.5;
      this.secondWindCd = 20.0;
      this.vfx.spawnAdditiveRing(playerX, playerY - 8, 36, 0xff7373, 0xffe0a3, 300);
      this.vfx.spawnFloatingText(playerX, playerY - 26, 'SECOND WIND!', '#ffb3b3', 10);
    }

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

  /**
   * Escalating body-touch contact damage (+30% increased lethality; bosses significantly higher than normal mobs):
   * - Barrier 1 (zoneIndex 0): 47% ATT normal, 62% ATT boss/elite
   * - Barrier 2 (zoneIndex 1): 73% ATT normal, 108% ATT boss/elite
   * - Barrier 3+ (zoneIndex >= 2): 88% ATT normal, 130% ATT boss/elite
   */
  public dealContactDamage(
    monsterAtt: number,
    playerX: number,
    playerY: number,
    isInvulnerable: boolean,
    isElite = false,
    zoneIndex = 0
  ): boolean {
    if (isInvulnerable || this.contactDamageCooldown > 0) return false;
    this.contactDamageCooldown = 0.85;
    let ratio = 0.47;
    if (zoneIndex >= 2) {
      ratio = isElite ? 1.3 : 0.88;
    } else if (zoneIndex === 1) {
      ratio = isElite ? 1.08 : 0.73;
    } else {
      ratio = isElite ? 0.62 : 0.47;
    }
    const rawContact = Math.max(3, Math.round(monsterAtt * ratio));
    this.dealPlayerDamage(rawContact, playerX, playerY, false);
    return true;
  }

  public useQuickPotion(playerX: number, playerY: number, slotIndex = 0): boolean {
    if (this.potionCooldown > 0) return false;
    const inv = gameStore.save.inventory;
    const slots = gameStore.save.equippedPotions ?? ['hp_potion', 'mp_potion'];
    const keyLabel = slotIndex === 1 ? 'R' : 'Q';
    const assignedId = slots[slotIndex] ?? null;

    if (!assignedId) {
      gameStore.pushToast(`Potion slot ${keyLabel} is empty! Assign one in Satchel.`, 'sky');
      return false;
    }

    if ((inv[assignedId] ?? 0) <= 0) {
      const name = ITEM_BY_ID[assignedId]?.name ?? assignedId;
      gameStore.pushToast(`No ${name} left! Assign another in Satchel or visit Mirella.`, 'crimson');
      return false;
    }

    if (gameStore.consumeItem(assignedId)) {
      this.potionCooldown = 1.1;
      const isMp = assignedId === 'mp_potion';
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
