import Phaser from 'phaser';
import { gameStore } from '../state/GameStore';
import { CollisionSystem } from '../engine/CollisionSystem';
import { inputManager } from '../engine/InputManager';
import { DodgeSystem } from '../combat/DodgeSystem';
import { CombatSystem } from '../combat/CombatSystem';

/**
 * Raseo Controller powered by the 4x4 Action Sprite Sheet (raseo_actions):
 * - Row 1 (0..3): Smooth 4-frame Walk Cycle (flipX when moving left, pause on Frame 0 idle breathing)
 * - Row 2 (4..7): Sequential 4-frame Dash / Roll animation synced to DodgeSystem.progress
 * - Row 3 (8..11): Sequential 4-frame Basic Sword Attack (hit synced to Frame 3 = index 10!)
 * - Row 4 (12..15): Rapid looping 4-frame Whirlwind Skill spin
 * - Soft, borderless angled dark-slate drop shadow rgba(15, 22, 38, 0.35) directly beneath boots
 */
export class Player {
  public scene: Phaser.Scene;
  public x: number;
  public y: number;
  public radius = 10;
  public facingAngle = 0;
  public facingLeft = false;

  public sprite: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Image;
  private aegisGfx: Phaser.GameObjects.Graphics;

  private walkClock = 0;
  private walkFrame = 0;
  private idleClock = 0;
  private whirlwindTimer = 0;
  private whirlwindDuration = 0.42;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.scene = scene;
    this.x = x;
    this.y = y;

    // Soft borderless semi-transparent dark-slate drop shadow angled slightly bottom-left
    this.shadow = scene.add.image(x - 4, y + 2, 'shadow_angled_soft');
    this.shadow.setScale(0.54, 0.44);
    this.shadow.setDepth(y - 10);

    const hasSheet = scene.textures.exists('raseo_actions');
    this.sprite = scene.add.sprite(x, y, hasSheet ? 'raseo_actions' : 'raseo_down_idle_0', 0);
    // Boots rest cleanly at bottom baseline of the 104x74 frame
    this.sprite.setOrigin(0.5, 0.96);
    this.sprite.setScale(hasSheet ? 0.88 : 1);
    this.sprite.setDepth(y);

    this.aegisGfx = scene.add.graphics();
    this.aegisGfx.setBlendMode(Phaser.BlendModes.ADD);
    this.aegisGfx.setDepth(y + 4);
  }

  public triggerWhirlwind(durationSec = 0.46): void {
    this.whirlwindDuration = durationSec;
    this.whirlwindTimer = Math.max(this.whirlwindTimer, durationSec);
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
    if (cos < -0.15) this.facingLeft = true;
    else if (cos > 0.15) this.facingLeft = false;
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
    const ghostFrame = hasSheet
      ? 4 + Math.min(3, Math.floor(dodge.progress * 4))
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
      hasSheet ? 0.88 : 1
    );

    let dx = 0;
    let dy = 0;
    let moving = false;

    if (dodgeVel) {
      dx = dodgeVel.vx * dtSec;
      dy = dodgeVel.vy * dtSec;
      moving = true;
      this.setFacingFromAngle(Math.atan2(dodgeVel.vy, dodgeVel.vx));
    } else if (Math.hypot(move.x, move.y) > 0.05) {
      dx = move.x * stats.moveSpeed * dtSec;
      dy = move.y * stats.moveSpeed * dtSec;
      moving = true;
      this.setFacingFromAngle(Math.atan2(move.y, move.x));
    }

    if (dx !== 0 || dy !== 0) {
      const next = collision.moveCircle(this.x, this.y, dx, dy, this.radius);
      this.x = next.x;
      this.y = next.y;
    }

    if (this.whirlwindTimer > 0) {
      this.whirlwindTimer = Math.max(0, this.whirlwindTimer - dtSec);
    }

    if (hasSheet) {
      const baseScale = 0.88;
      this.sprite.setFlipX(this.facingLeft);

      if (this.whirlwindTimer > 0) {
        // Row 4 (frames 12..15): rapid looping 360° Whirlwind spin!
        const elapsed = this.whirlwindDuration - this.whirlwindTimer;
        const frameIdx = 12 + (Math.floor(elapsed * 16) % 4);
        this.sprite.setTexture('raseo_actions', frameIdx);
        this.sprite.setScale(baseScale, baseScale);
      } else if (dodge.isDodging) {
        // Row 2 (frames 4..7): sequential 4-frame Dash / Roll!
        const f = Math.min(3, Math.floor(dodge.progress * 4));
        this.sprite.setTexture('raseo_actions', 4 + f);
        this.sprite.setScale(baseScale, baseScale);
      } else if (combat.isAttackAnimating) {
        // Row 3 (frames 8..11): sequential 4-frame Basic Sword Attack (wide cyan arc on frame 10!)
        const f = Math.min(3, Math.floor(combat.attackAnimProgress * 4));
        this.sprite.setTexture('raseo_actions', 8 + f);
        this.sprite.setScale(baseScale, baseScale);
      } else if (moving) {
        // Row 1 (frames 0..3): smooth 4-frame Walk Cycle!
        this.walkClock += dtSec;
        if (this.walkClock >= 0.115) {
          this.walkClock = 0;
          this.walkFrame = (this.walkFrame + 1) % 4;
        }
        this.sprite.setTexture('raseo_actions', this.walkFrame);
        this.sprite.setScale(baseScale, baseScale);
      } else {
        // Stationary: pause cleanly on standing Frame 0 with subtle idle breathing!
        this.idleClock += dtSec;
        this.walkFrame = 0;
        this.sprite.setTexture('raseo_actions', 0);
        const breatheY = baseScale * (1 + Math.sin(this.idleClock * 3.1) * 0.018);
        this.sprite.setScale(baseScale, breatheY);
      }
    }

    // Subtle shimmer during dodge i-frames
    this.sprite.setAlpha(dodge.isInvulnerable ? 0.82 + Math.sin(timeMs * 0.045) * 0.16 : 1);

    this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
    this.sprite.setDepth(this.y);
    this.shadow.setPosition(Math.round(this.x - 4), Math.round(this.y + 2));
    this.shadow.setDepth(this.y - 10);

    // Aegis Pulse golden barrier aura
    this.aegisGfx.clear();
    if (combat.aegisTimer > 0) {
      const pulse = 20 + Math.sin(timeMs * 0.012) * 2;
      this.aegisGfx.lineStyle(4, 0xffd761, 0.28);
      this.aegisGfx.strokeCircle(this.x, this.y - 16, pulse);
      this.aegisGfx.lineStyle(1.5, 0xfff6c7, 0.75);
      this.aegisGfx.strokeCircle(this.x, this.y - 16, pulse);
      this.aegisGfx.setDepth(this.y + 4);
    }
  }

  public destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
    this.aegisGfx.destroy();
  }
}
