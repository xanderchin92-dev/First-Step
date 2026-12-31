import Phaser from 'phaser';
import { SkillId } from '../data/types';
import { gameStore } from '../state/GameStore';
import { CollisionSystem } from '../engine/CollisionSystem';
import { inputManager } from '../engine/InputManager';
import { DodgeSystem } from '../combat/DodgeSystem';
import { CombatSystem } from '../combat/CombatSystem';

interface SkillSheetConfig {
  textureKey: string;
  scale: number;
  footOriginY: number;
  framesPerRow: 4 | 5;
  /** Normalized cumulative frame progress thresholds for Row 1 (base) & Row 2 (Rank 3 combo) */
  baseThresholds?: number[];
  comboThresholds?: number[];
}

interface ActiveSkillAnim {
  config: SkillSheetConfig;
  isCombo: boolean;
  baseFrame: number; // 0 for Row 1 (Base Skill), framesPerRow for Row 2 (Rank 3 Combo)
  timer: number;
  duration: number;
  flipLeft: boolean;
}

/**
 * Custom individual pixel-art skill sheets:
 * - Gale Rush & Piercing Thrust: 5 cols x 2 rows (10 frames, 240x160) calibrated 1:1 to raseo_actions
 *   head-to-boot height so they draw at exact baseScale (0.84) with ZERO body shrinking!
 * - Other 7 skills: 4 cols x 2 rows (8 frames, 192x128) drawn at ~1.16-1.24 scale.
 */
const INDIVIDUAL_SKILL_CONFIGS: Partial<Record<SkillId, SkillSheetConfig>> = {
  piercing_thrust: {
    textureKey: 'raseo_skill_piercing_thrust',
    scale: 0.84, // Locked 1:1 to Base Raseo head-to-boot height!
    footOriginY: 0.85,
    framesPerRow: 5,
    // Base: 1-3 channel (0..0.48), 4 lunge (0.48..0.68), 5 peak razor thrust (0.68..1.00)
    baseThresholds: [0.16, 0.32, 0.48, 0.68, 1.0],
    // Rank 3 Dragon Fang Skewer: 6 immediate dragon burst (0..0.34), 7 shockwave (0.34..0.54), 8 crackling (0.54..0.72), 9-10 recovery
    comboThresholds: [0.34, 0.54, 0.72, 0.86, 1.0],
  },
  gale_rush: {
    textureKey: 'raseo_skill_gale_rush',
    scale: 0.84, // Locked 1:1 to Base Raseo head-to-boot height!
    footOriginY: 0.85,
    framesPerRow: 5,
    // Base: 1-2 wind-up/raise (0..0.32), 3-4 forward wind-ribbon dash (0.32..0.74), 5 crescent slash finish (0.74..1.00)
    baseThresholds: [0.16, 0.32, 0.54, 0.74, 1.0],
    // Rank 3 Zephyr Rebound: 6 charge (0..0.20), 7 leaping snap-back crescent (0.20..0.52), 8-10 spin/crouch/recovery
    comboThresholds: [0.2, 0.52, 0.68, 0.84, 1.0],
  },
  arcane_spark: { textureKey: 'raseo_skill_arcane_spark', scale: 1.2, footOriginY: 0.855, framesPerRow: 4 },
  aegis_pulse: { textureKey: 'raseo_skill_aegis_pulse', scale: 1.2, footOriginY: 0.855, framesPerRow: 4 },
  tempest_flurry: { textureKey: 'raseo_skill_tempest_flurry', scale: 1.16, footOriginY: 0.855, framesPerRow: 4 },
  meteor_cleave: { textureKey: 'raseo_skill_meteor_cleave', scale: 1.18, footOriginY: 0.84, framesPerRow: 4 },
  phantom_blitz: { textureKey: 'raseo_skill_phantom_blitz', scale: 1.24, footOriginY: 0.855, framesPerRow: 4 },
  astral_nova: { textureKey: 'raseo_skill_astral_nova', scale: 1.18, footOriginY: 0.83, framesPerRow: 4 },
  ironclad_vigor: { textureKey: 'raseo_skill_ironclad_vigor', scale: 1.18, footOriginY: 0.84, framesPerRow: 4 },
};

/**
 * Raseo Controller powered by the 4x6 Action Sprite Sheet (raseo_actions, 128x92/frame)
 * and the 9 custom 2x4 Pixel-Art Skill Sprite Sheets (192x128/frame):
 * - 100% solid opacity (Normal blend mode, alpha = 1.0) on Raseo's body across all states.
 * - Normal attack strictly matches Soul Tree unlock tier (1-Hit base, 2-Hit Lv.3, 3-Hit Lv.10).
 * - Preserves horizontal facingLeft/facingRight cleanly across skill cast -> combat-ready -> idle.
 */
export class Player {
  public scene: Phaser.Scene;
  public x: number;
  public y: number;
  public radius = 10;
  public facingAngle = Math.PI * 0.5; // Start facing South
  public facingLeft = false;

  public sprite: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Image;
  private aegisGfx: Phaser.GameObjects.Graphics;
  private whirlwindGfx: Phaser.GameObjects.Graphics;

  private readonly baseScale = 0.84;
  private readonly footOriginY = 0.945;

  // Active custom 8-frame pixel-art skill animation
  private activeSkillAnim: ActiveSkillAnim | null = null;

  // Stride-synchronized run state
  private strideAccum = 0;
  private runFrame = 0;
  private wasMoving = false;
  private prevMoveDirX = 0;
  private prevMoveDirY = 0;
  private dustCooldown = 0;

  // Idle & combat-ready state
  private idleClock = 0;
  private combatReadyTimer = 0;

  // Whirlwind state (active spin loops frames 21..22, then recovery plays frame 23)
  private whirlwindTimer = 0;
  private whirlwindDuration = 0.46;
  private whirlwindFinishTimer = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.scene = scene;
    this.x = x;
    this.y = y;

    // Soft borderless semi-transparent drop shadow angled down-left
    this.shadow = scene.add.image(x - 4, y + 2, 'shadow_angled_soft');
    this.shadow.setScale(0.56, 0.44);
    this.shadow.setDepth(y - 10);

    const hasSheet = scene.textures.exists('raseo_actions');
    this.sprite = scene.add.sprite(x, y, hasSheet ? 'raseo_actions' : 'raseo_down_idle_0', 0);
    this.sprite.setBlendMode(Phaser.BlendModes.NORMAL);
    this.sprite.setAlpha(1);
    this.sprite.setOrigin(0.5, this.footOriginY);
    this.sprite.setScale(hasSheet ? this.baseScale : 1);
    this.sprite.setDepth(y);

    this.whirlwindGfx = scene.add.graphics();
    this.whirlwindGfx.setBlendMode(Phaser.BlendModes.ADD);
    this.whirlwindGfx.setDepth(y + 6);

    this.aegisGfx = scene.add.graphics();
    this.aegisGfx.setBlendMode(Phaser.BlendModes.ADD);
    this.aegisGfx.setDepth(y + 8);
  }

  public triggerWhirlwind(durationSec = 0.48): void {
    this.activeSkillAnim = null;
    this.whirlwindDuration = durationSec;
    this.whirlwindTimer = Math.max(this.whirlwindTimer, durationSec);
    this.whirlwindFinishTimer = 0.14;
    this.combatReadyTimer = 4.0;
  }

  /**
   * Triggers Raseo's custom 8-frame pixel-art skill sheet animation:
   * - Row 1 (Frames 0..3): Base Skill (Peak Impact = Frame 3 / index 2)
   * - Row 2 (Frames 4..7): Rank 3 Combo (Peak Impact = Frame 7 / index 6)
   * Locks facingLeft & horizontal facingAngle so Raseo keeps facing the exact same direction after casting!
   */
  public triggerSkillAnim(
    skillId: SkillId,
    isCombo: boolean,
    aimAngle: number,
    durationSec = 0.5
  ): void {
    const cos = Math.cos(aimAngle);
    const flipLeft = cos < -0.15 ? true : cos > 0.15 ? false : this.facingLeft;
    this.facingLeft = flipLeft;
    this.facingAngle = flipLeft ? Math.PI : 0;
    this.combatReadyTimer = 4.0;

    const config = INDIVIDUAL_SKILL_CONFIGS[skillId];
    if (!config || !this.scene.textures.exists(config.textureKey)) return;
    this.activeSkillAnim = {
      config,
      isCombo,
      baseFrame: isCombo ? config.framesPerRow : 0,
      timer: durationSec,
      duration: durationSec,
      flipLeft,
    };
  }

  public markCombatAction(): void {
    this.combatReadyTimer = 3.8;
  }

  public setPosition(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.sprite.setPosition(Math.round(x), Math.round(y));
    this.sprite.setDepth(y);
    this.shadow.setPosition(Math.round(x - 4), Math.round(y + 2));
    this.shadow.setDepth(y - 10);
  }

  public setFacingFromAngle(angle: number): void {
    this.facingAngle = angle;
    const cos = Math.cos(angle);
    if (cos < -0.22) this.facingLeft = true;
    else if (cos > 0.22) this.facingLeft = false;
  }

  /**
   * Maps facingAngle to Row 1 directional idle frame (0..4) + horizontal flip for West/SW/NW.
   */
  private getDirectionalIdlePose(): { frame: number; flipLeft: boolean } {
    const deg = Phaser.Math.RadToDeg(Phaser.Math.Angle.Wrap(this.facingAngle));
    if (deg >= 67.5 && deg <= 112.5) return { frame: 0, flipLeft: false };
    if (deg > 22.5 && deg < 67.5) return { frame: 1, flipLeft: false };
    if (deg > 112.5 && deg < 157.5) return { frame: 1, flipLeft: true };
    if (deg >= -22.5 && deg <= 22.5) return { frame: 2, flipLeft: false };
    if (deg >= 157.5 || deg <= -157.5) return { frame: 2, flipLeft: true };
    if (deg >= -67.5 && deg < -22.5) return { frame: 3, flipLeft: false };
    if (deg > -157.5 && deg <= -112.5) return { frame: 3, flipLeft: true };
    return { frame: 4, flipLeft: false };
  }

  private spawnFootDust(dirX: number, dirY: number, count = 2): void {
    const baseAng = Math.atan2(-dirY, -dirX);
    for (let i = 0; i < count; i++) {
      const ang = baseAng + (Math.random() - 0.5) * 1.1;
      const dist = 7 + Math.random() * 9;
      const size = 2.2 + Math.random() * 1.8;
      const dust = this.scene.add.circle(
        this.x + (Math.random() - 0.5) * 6,
        this.y - 2,
        size,
        0xdcd2bc,
        0.55
      );
      dust.setDepth(this.y - 2);
      this.scene.tweens.add({
        targets: dust,
        x: dust.x + Math.cos(ang) * dist,
        y: dust.y + Math.sin(ang) * (dist * 0.6) - 3,
        scale: 0.25,
        alpha: 0,
        duration: 210 + Math.random() * 90,
        ease: 'Quad.easeOut',
        onComplete: () => dust.destroy(),
      });
    }
  }

  public update(
    dtSec: number,
    timeMs: number,
    collision: CollisionSystem,
    dodge: DodgeSystem,
    combat: CombatSystem
  ): void {
    const move = inputManager.getMoveVector();
    const stats = gameStore.getStats();
    const hasSheet = this.scene.textures.exists('raseo_actions');

    if (this.dustCooldown > 0) this.dustCooldown = Math.max(0, this.dustCooldown - dtSec);
    if (this.combatReadyTimer > 0) this.combatReadyTimer = Math.max(0, this.combatReadyTimer - dtSec);
    if (combat.isAttackAnimating) this.combatReadyTimer = 3.8;

    const ghostFrame = hasSheet
      ? 18 + Math.min(2, Math.floor(dodge.progress * 3))
      : undefined;
    const dodgeFacingLeft = dodge.isDodging
      ? dodge.dirX < -0.15
        ? true
        : dodge.dirX > 0.15
          ? false
          : this.facingLeft
      : this.facingLeft;

    const dodgeVel = dodge.update(
      dtSec,
      this.scene,
      this.x,
      this.y,
      'raseo_actions',
      ghostFrame,
      dodgeFacingLeft,
      hasSheet ? this.baseScale : 1
    );

    let dx = 0;
    let dy = 0;
    const moveMag = Math.hypot(move.x, move.y);

    if (dodgeVel) {
      dx = dodgeVel.vx * dtSec;
      dy = dodgeVel.vy * dtSec;
      this.setFacingFromAngle(Math.atan2(dodgeVel.vy, dodgeVel.vx));
    } else if (moveMag > 0.05) {
      // Smooth responsive movement even while swinging (0.80 instead of 0.52 so mobile kiting feels effortless!)
      const swingFactor = combat.isAttackAnimating ? 0.8 : 1.0;
      dx = move.x * stats.moveSpeed * swingFactor * dtSec;
      dy = move.y * stats.moveSpeed * swingFactor * dtSec;
      this.setFacingFromAngle(Math.atan2(move.y, move.x));
    }

    const oldX = this.x;
    const oldY = this.y;
    if (dx !== 0 || dy !== 0) {
      const next = collision.moveCircle(this.x, this.y, dx, dy, this.radius);
      this.x = next.x;
      this.y = next.y;
    }
    const movedDist = Math.hypot(this.x - oldX, this.y - oldY);
    const actuallyMoving = movedDist > 0.15;

    if (actuallyMoving && !dodge.isDodging) {
      const dirX = (this.x - oldX) / movedDist;
      const dirY = (this.y - oldY) / movedDist;
      const dot = dirX * this.prevMoveDirX + dirY * this.prevMoveDirY;
      if ((!this.wasMoving || dot < 0.25) && this.dustCooldown <= 0) {
        this.spawnFootDust(dirX, dirY, !this.wasMoving ? 3 : 2);
        this.dustCooldown = 0.18;
      }
      this.prevMoveDirX = dirX;
      this.prevMoveDirY = dirY;
    }
    this.wasMoving = actuallyMoving;

    // Active custom skill sheet animation timer (preserves facingLeft on completion!)
    if (this.activeSkillAnim) {
      this.activeSkillAnim.timer -= dtSec;
      if (this.activeSkillAnim.timer <= 0) {
        this.facingLeft = this.activeSkillAnim.flipLeft;
        this.facingAngle = this.facingLeft ? Math.PI : 0;
        this.activeSkillAnim = null;
      }
    }

    // Whirlwind timers
    let whirlwindActive = false;
    let whirlwindFinishing = false;
    if (this.whirlwindTimer > 0) {
      this.whirlwindTimer = Math.max(0, this.whirlwindTimer - dtSec);
      whirlwindActive = true;
    } else if (this.whirlwindFinishTimer > 0) {
      this.whirlwindFinishTimer = Math.max(0, this.whirlwindFinishTimer - dtSec);
      whirlwindFinishing = true;
    }

    let flipLeft = this.facingLeft;
    let drawScaleX = this.baseScale;
    let drawScaleY = this.baseScale;

    if (hasSheet) {
      if (
        this.activeSkillAnim &&
        this.scene.textures.exists(this.activeSkillAnim.config.textureKey)
      ) {
        // Custom 8-frame or 10-frame pixel-art skill sheet anchored strictly on Raseo's boots!
        const { config, isCombo, baseFrame } = this.activeSkillAnim;
        const prog = Math.max(0, Math.min(0.999, 1 - this.activeSkillAnim.timer / this.activeSkillAnim.duration));
        let step = 0;
        const thresholds = isCombo ? config.comboThresholds : config.baseThresholds;
        if (thresholds && thresholds.length === config.framesPerRow) {
          step = thresholds.length - 1;
          for (let i = 0; i < thresholds.length; i++) {
            if (prog < thresholds[i]) {
              step = i;
              break;
            }
          }
        } else {
          step = prog < 0.22 ? 0 : prog < 0.44 ? 1 : prog < 0.78 ? 2 : 3;
        }
        this.sprite.setOrigin(0.5, config.footOriginY);
        this.sprite.setTexture(config.textureKey, baseFrame + step);
        flipLeft = this.activeSkillAnim.flipLeft;
        drawScaleX = config.scale;
        drawScaleY = config.scale;
      } else {
        this.sprite.setOrigin(0.5, this.footOriginY);

        if (whirlwindActive) {
          const elapsed = this.whirlwindDuration - this.whirlwindTimer;
          const frameIdx = 21 + (Math.floor(elapsed * 15) % 2);
          this.sprite.setTexture('raseo_actions', frameIdx);
          flipLeft = this.facingLeft;
        } else if (whirlwindFinishing) {
          this.sprite.setTexture('raseo_actions', 23);
          flipLeft = this.facingLeft;
        } else if (dodge.isDodging) {
          const f = Math.min(2, Math.floor(dodge.progress * 3));
          this.sprite.setTexture('raseo_actions', 18 + f);
          flipLeft = dodgeFacingLeft;
        } else if (combat.isAttackAnimating) {
          // Match normal attack animation strictly to unlocked Soul Tree hit tier (1-Hit base, 2-Hit Lv.3, 3-Hit Lv.10)
          const hits = combat.activeComboHits;
          const seq =
            hits === 1
              ? [12, 13, 14, 17]
              : hits === 2
                ? [12, 13, 14, 15, 16, 17]
                : [12, 13, 14, 15, 16, 21, 14, 17];
          const idx = Math.min(seq.length - 1, Math.floor(combat.attackAnimProgress * seq.length));
          this.sprite.setTexture('raseo_actions', seq[idx]);
          flipLeft = this.facingLeft;
        } else if (actuallyMoving) {
          const stridePerFrame = 11.4;
          const prevFrame = this.runFrame;
          this.strideAccum += movedDist / stridePerFrame;
          if (this.strideAccum >= 1) {
            const steps = Math.floor(this.strideAccum);
            this.strideAccum -= steps;
            this.runFrame = (this.runFrame + steps) % 6;
            if ((this.runFrame === 1 || this.runFrame === 4) && prevFrame !== this.runFrame && this.dustCooldown <= 0) {
              this.spawnFootDust(this.prevMoveDirX, this.prevMoveDirY, 1);
              this.dustCooldown = 0.24;
            }
          }
          this.sprite.setTexture('raseo_actions', 6 + this.runFrame);
          flipLeft = this.facingLeft;
        } else {
          this.idleClock += dtSec;
          this.runFrame = 0;
          this.strideAccum = 0;

          if (this.combatReadyTimer > 0) {
            // Preserve exact last horizontal facing direction (never flip backward after casting!)
            this.sprite.setTexture('raseo_actions', 5);
            flipLeft = this.facingLeft;
          } else {
            const pose = this.getDirectionalIdlePose();
            this.sprite.setTexture('raseo_actions', pose.frame);
            flipLeft = pose.flipLeft;
          }

          const bobStep = Math.floor(this.idleClock * 6) % 6;
          const bobCurve = [0, 0.008, 0.016, 0.02, 0.012, 0.004][bobStep];
          drawScaleY = this.baseScale * (1 + bobCurve);
        }
      }

      // Lock 100% solid normal rendering on Raseo's body across all animations
      this.sprite.setBlendMode(Phaser.BlendModes.NORMAL);
      this.sprite.setAlpha(1);
      this.sprite.setFlipX(false);
      this.sprite.setScale(flipLeft ? -drawScaleX : drawScaleX, drawScaleY);
    }

    this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
    this.sprite.setDepth(this.y);

    const shScale = dodge.isDodging ? 0.48 : 0.56;
    this.shadow.setScale(shScale, 0.44);
    this.shadow.setPosition(Math.round(this.x - 4), Math.round(this.y + 2));
    this.shadow.setDepth(this.y - 10);

    // 360-degree swirling cyan wind vortex layered with Row 4 Whirlwind spin
    this.whirlwindGfx.clear();
    if (whirlwindActive || whirlwindFinishing) {
      const fade = whirlwindActive ? 1 : this.whirlwindFinishTimer / 0.14;
      const spin = timeMs * 0.024;
      this.whirlwindGfx.setDepth(this.y + 6);
      for (let i = 0; i < 3; i++) {
        const a0 = spin + (i * Math.PI * 2) / 3;
        const r = 24 + i * 7;
        this.whirlwindGfx.lineStyle(4, 0x3ce8ff, 0.34 * fade);
        this.whirlwindGfx.beginPath();
        this.whirlwindGfx.arc(this.x, this.y - 16, r, a0, a0 + 1.85);
        this.whirlwindGfx.strokePath();
        this.whirlwindGfx.lineStyle(1.6, 0xd4ffff, 0.82 * fade);
        this.whirlwindGfx.beginPath();
        this.whirlwindGfx.arc(this.x, this.y - 16, r - 2, a0 + 0.15, a0 + 1.65);
        this.whirlwindGfx.strokePath();
      }
    }

    // Aegis Pulse golden barrier aura
    this.aegisGfx.clear();
    if (combat.aegisTimer > 0) {
      const pulse = 20 + Math.sin(timeMs * 0.012) * 2;
      this.aegisGfx.lineStyle(4, 0xffd761, 0.28);
      this.aegisGfx.strokeCircle(this.x, this.y - 16, pulse);
      this.aegisGfx.lineStyle(1.5, 0xfff6c7, 0.75);
      this.aegisGfx.strokeCircle(this.x, this.y - 16, pulse);
      this.aegisGfx.setDepth(this.y + 8);
    }
  }

  public destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
    this.whirlwindGfx.destroy();
    this.aegisGfx.destroy();
  }
}
