import Phaser from 'phaser';
import { SkillId } from '../data/types';
import { gameStore } from '../state/GameStore';
import { CollisionSystem } from '../engine/CollisionSystem';
import { inputManager } from '../engine/InputManager';
import { DodgeSystem } from '../combat/DodgeSystem';
import { CombatSystem } from '../combat/CombatSystem';

interface ActiveSkillAnim {
  textureKey: string;
  baseFrame: number; // 0 for Row 1 (Base Skill, frames 0..3), 4 for Row 2 (Rank 3 Combo, frames 4..7)
  timer: number;
  duration: number;
  flipLeft: boolean;
}

const INDIVIDUAL_SKILL_TEXTURES: Partial<Record<SkillId, string>> = {
  piercing_thrust: 'raseo_skill_piercing_thrust',
  gale_rush: 'raseo_skill_gale_rush',
  arcane_spark: 'raseo_skill_arcane_spark',
  aegis_pulse: 'raseo_skill_aegis_pulse',
  tempest_flurry: 'raseo_skill_tempest_flurry',
  meteor_cleave: 'raseo_skill_meteor_cleave',
  phantom_blitz: 'raseo_skill_phantom_blitz',
  astral_nova: 'raseo_skill_astral_nova',
  ironclad_vigor: 'raseo_skill_ironclad_vigor',
};

/**
 * Upgraded Raseo Controller powered by the 4x6 Action Sprite Sheet (raseo_actions, 128x92/frame):
 * - Row 1 (0..5): 8-way Idle (0 South, 1 SE/SW, 2 E/W, 3 NE/NW, 4 North) + Combat Ready Stance (5)
 *                 with subtle 6-step idle bobbing and clean horizontal scaleX(-1) flip when facing West/SW/NW.
 * - Row 2 (6..11): 6-frame Run Cycle synchronized to actual ground displacement (~12 FPS at base move speed,
 *                  zero moonwalking/sliding) with foot dust puffs on starts, direction turns, and foot-plants.
 * - Row 3 (12..17): 6-frame Sword Attack Combo synced to CombatSystem (hitboxes strictly on Frames 3=14 & 5=16).
 * - Row 4 (18..23): Dash/Roll (18..20) with invincibility + trailing motion blur & launch dust;
 *                   Whirlwind Spin (21..22 rapid loop + 360° cyan wind vortex, 23 finish recovery).
 * - Bottom-center foot anchor (0.5, 0.945) so sprite never shifts/jumps vertically between frames.
 * - Soft borderless semi-transparent drop shadow rgba(15, 22, 38, 0.45) angled slightly down-left.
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
  private readonly skillFootOriginY = 0.859; // Matches targetFootY = 110 / 128 in skill_<id>.png

  // Active dedicated skill sprite animation (Skill Sheets 1-3)
  private activeSkillAnim: ActiveSkillAnim | null = null;

  // Stride-synchronized run state (prevents moonwalking!)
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

    // Soft borderless semi-transparent drop shadow rgba(15, 22, 38, 0.45) angled down-left
    this.shadow = scene.add.image(x - 4, y + 2, 'shadow_angled_soft');
    this.shadow.setScale(0.56, 0.44);
    this.shadow.setDepth(y - 10);

    const hasSheet = scene.textures.exists('raseo_actions');
    this.sprite = scene.add.sprite(x, y, hasSheet ? 'raseo_actions' : 'raseo_down_idle_0', 0);
    // Exact bottom-center foot anchor so Raseo NEVER jumps vertically between animations!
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
   * Triggers Raseo's dedicated 4-frame skill animation from his individual 2x4 skill sheet:
   * - Row 1 (Frames 0..3): Base Skill (Peak Impact = Frame 3 / index 2)
   * - Row 2 (Frames 4..7): Rank 3 Combo (Peak Impact = Frame 7 / index 6)
   */
  public triggerSkillAnim(
    skillId: SkillId,
    isCombo: boolean,
    aimAngle: number,
    durationSec = 0.5
  ): void {
    this.setFacingFromAngle(aimAngle);
    this.combatReadyTimer = 4.0;
    const textureKey = INDIVIDUAL_SKILL_TEXTURES[skillId];
    if (!textureKey || !this.scene.textures.exists(textureKey)) return;
    this.activeSkillAnim = {
      textureKey,
      baseFrame: isCombo ? 4 : 0,
      timer: durationSec,
      duration: durationSec,
      flipLeft: Math.cos(aimAngle) < -0.15 ? true : Math.cos(aimAngle) > 0.15 ? false : this.facingLeft,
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
    // Normalize angle to [-PI, PI], where 0 = East, +PI/2 = South, -PI/2 = North
    const deg = Phaser.Math.RadToDeg(Phaser.Math.Angle.Wrap(this.facingAngle));
    // South: 67.5 .. 112.5
    if (deg >= 67.5 && deg <= 112.5) return { frame: 0, flipLeft: false };
    // Southeast: 22.5 .. 67.5
    if (deg > 22.5 && deg < 67.5) return { frame: 1, flipLeft: false };
    // Southwest: 112.5 .. 157.5 -> SE flipped horizontally
    if (deg > 112.5 && deg < 157.5) return { frame: 1, flipLeft: true };
    // East: -22.5 .. 22.5
    if (deg >= -22.5 && deg <= 22.5) return { frame: 2, flipLeft: false };
    // West: > 157.5 or < -157.5 -> East flipped horizontally
    if (deg >= 157.5 || deg <= -157.5) return { frame: 2, flipLeft: true };
    // Northeast: -67.5 .. -22.5
    if (deg >= -67.5 && deg < -22.5) return { frame: 3, flipLeft: false };
    // Northwest: -157.5 .. -112.5 -> NE flipped horizontally
    if (deg > -157.5 && deg <= -112.5) return { frame: 3, flipLeft: true };
    // North: -112.5 .. -67.5
    return { frame: 4, flipLeft: false };
  }

  /**
   * Spawns subtle pixel-crisp dust puffs at Raseo's feet when starting to run, turning sharply, or planting feet.
   */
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

    // Row 4 Frames 1-3 (indices 18..20) for Dash / Roll afterimage ghost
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
      this.sprite.texture.key,
      ghostFrame,
      dodgeFacingLeft,
      hasSheet ? this.baseScale : 1
    );

    let dx = 0;
    let dy = 0;
    const moveMag = Math.hypot(move.x, move.y);
    let moving = false;

    if (dodgeVel) {
      dx = dodgeVel.vx * dtSec;
      dy = dodgeVel.vy * dtSec;
      moving = true;
      this.setFacingFromAngle(Math.atan2(dodgeVel.vy, dodgeVel.vx));
    } else if (moveMag > 0.05) {
      // Slight speed softening during sword swing so strikes feel grounded
      const swingFactor = combat.isAttackAnimating ? 0.52 : 1.0;
      dx = move.x * stats.moveSpeed * swingFactor * dtSec;
      dy = move.y * stats.moveSpeed * swingFactor * dtSec;
      moving = true;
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

    // Emit subtle dust puffs on run start or sharp direction change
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

    // Active Skill Sheet animation timer
    if (this.activeSkillAnim) {
      this.activeSkillAnim.timer -= dtSec;
      if (this.activeSkillAnim.timer <= 0) {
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
    let scaleY = this.baseScale;
    let bobOffsetY = 0;

    if (hasSheet) {
      if (this.activeSkillAnim && this.scene.textures.exists(this.activeSkillAnim.textureKey)) {
        // 4-frame individual skill / Rank 3 combo sequence:
        // Frame 0 (0.00-0.22): Wind-up | Frame 1 (0.22-0.44): Launch
        // Frame 2 (0.44-0.76): Peak Impact (Frame 3 Base / Frame 7 Rank 3) | Frame 3 (0.76-1.00): Recovery
        const prog = 1 - this.activeSkillAnim.timer / this.activeSkillAnim.duration;
        const step = prog < 0.22 ? 0 : prog < 0.44 ? 1 : prog < 0.76 ? 2 : 3;
        this.sprite.setOrigin(0.5, this.skillFootOriginY);
        this.sprite.setTexture(this.activeSkillAnim.textureKey, this.activeSkillAnim.baseFrame + step);
        flipLeft = this.activeSkillAnim.flipLeft;
      } else {
        this.sprite.setOrigin(0.5, this.footOriginY);
        if (whirlwindActive) {
          // Row 4 Frames 4-5 (indices 21..22): rapid looping 360° Whirlwind spin
          const elapsed = this.whirlwindDuration - this.whirlwindTimer;
          const frameIdx = 21 + (Math.floor(elapsed * 15) % 2);
          this.sprite.setTexture('raseo_actions', frameIdx);
          flipLeft = this.facingLeft;
        } else if (whirlwindFinishing) {
          // Row 4 Frame 6 (index 23): Whirlwind finish recovery pose
          this.sprite.setTexture('raseo_actions', 23);
          flipLeft = this.facingLeft;
        } else if (dodge.isDodging) {
          // Row 4 Frames 1-3 (indices 18..20): Low Roll / Dash!
          const f = Math.min(2, Math.floor(dodge.progress * 3));
          this.sprite.setTexture('raseo_actions', 18 + f);
          flipLeft = dodgeFacingLeft;
        } else if (combat.isAttackAnimating) {
          // Row 3 (indices 12..17): 6-frame Sword Attack Combo!
          // Frame 1 (12) wind-up, 2-3 (13-14) forward cyan slash, 4-5 (15-16) heavy downward arc, 6 (17) recovery
          const f = Math.min(5, Math.floor(combat.attackAnimProgress * 6));
          this.sprite.setTexture('raseo_actions', 12 + f);
          flipLeft = this.facingLeft;
        } else if (actuallyMoving) {
          // Row 2 (indices 6..11): Stride-synced 6-frame Run Cycle (~12 FPS at base speed ~140px/s -> ~11.6px/frame)
          const stridePerFrame = 11.4;
          const prevFrame = this.runFrame;
          this.strideAccum += movedDist / stridePerFrame;
          if (this.strideAccum >= 1) {
            const steps = Math.floor(this.strideAccum);
            this.strideAccum -= steps;
            this.runFrame = (this.runFrame + steps) % 6;
            // Tiny dust puff on strong foot-plant frames (frames 2 and 5 of run cycle)
            if ((this.runFrame === 1 || this.runFrame === 4) && prevFrame !== this.runFrame && this.dustCooldown <= 0) {
              this.spawnFootDust(this.prevMoveDirX, this.prevMoveDirY, 1);
              this.dustCooldown = 0.24;
            }
          }
          this.sprite.setTexture('raseo_actions', 6 + this.runFrame);
          flipLeft = this.facingLeft;
        } else {
          // Row 1 (indices 0..5): Directional Idle or Combat Ready Stance (Frame 5) + 6-frame subtle idle bobbing
          this.idleClock += dtSec;
          this.runFrame = 0;
          this.strideAccum = 0;

          if (this.combatReadyTimer > 0) {
            this.sprite.setTexture('raseo_actions', 5);
            flipLeft = this.facingLeft;
          } else {
            const pose = this.getDirectionalIdlePose();
            this.sprite.setTexture('raseo_actions', pose.frame);
            flipLeft = pose.flipLeft;
          }

          // Subtle 6-frame idle breathing/bobbing cycle anchored strictly at bottom feet
          const bobStep = Math.floor(this.idleClock * 6) % 6;
          const bobCurve = [0, 0.008, 0.016, 0.02, 0.012, 0.004][bobStep];
          scaleY = this.baseScale * (1 + bobCurve);
          bobOffsetY = 0; // Origin stays glued to bottom center feet!
        }
      }

      // Clean horizontal mirroring via negative scaleX (exact scaleX(-1) equivalent)
      this.sprite.setFlipX(false);
      this.sprite.setScale(flipLeft ? -this.baseScale : this.baseScale, scaleY);
    }

    // Subtle shimmer during dodge i-frames
    this.sprite.setAlpha(dodge.isInvulnerable ? 0.8 + Math.sin(timeMs * 0.05) * 0.18 : 1);

    this.sprite.setPosition(Math.round(this.x), Math.round(this.y + bobOffsetY));
    this.sprite.setDepth(this.y);

    // Shadow subtly compresses when rolling or idle-breathing
    const shScale = dodge.isDodging ? 0.48 : 0.56;
    this.shadow.setScale(shScale, 0.44);
    this.shadow.setPosition(Math.round(this.x - 4), Math.round(this.y + 2));
    this.shadow.setDepth(this.y - 10);

    // Dynamic 360-degree swirling cyan wind vortex layered with Row 4 Whirlwind spin!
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
