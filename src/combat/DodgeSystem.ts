import Phaser from 'phaser';
import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';

/**
 * Redesigned Silky-Smooth Wind-Step Dodge Roll:
 * - Cooldown = max(2.0, 5.0 - spd * 0.15)
 * - Smooth ease-out velocity curve (explosive launch -> graceful glide deceleration)
 * - Layered additive cyan/emerald wind-ribbon slipstream, launch dust ring,
 *   translucent silhouette afterimages, and crisp landing flourish
 * - Brief invulnerability frames (0.38s)
 */
export class DodgeSystem {
  public cooldown = 0;
  public activeTimer = 0;
  public readonly duration = 0.28;
  public invulnTimer = 0;
  public dirX = 0;
  public dirY = 1;

  // Swiftfoot Stride Lv.3 — Double Dodge chain state (2 consecutive dodges before full CD!)
  public chainWindow = 0;
  private chainReady = false;

  private ghostTimer = 0;
  private trailPrevX = 0;
  private trailPrevY = 0;
  private hasTrailAnchor = false;
  private didSpawnLaunch = false;

  public get isDodging(): boolean {
    return this.activeTimer > 0;
  }

  public get isInvulnerable(): boolean {
    return this.invulnTimer > 0;
  }

  public get progress(): number {
    if (this.activeTimer <= 0) return 0;
    return Math.max(0, Math.min(1, 1 - this.activeTimer / this.duration));
  }

  public trigger(
    moveX: number,
    moveY: number,
    facingAngle: number,
    hasNearbyEnemy = false,
    onCloseDodge?: () => void
  ): boolean {
    if (this.activeTimer > 0) return false;
    const stats = gameStore.getStats();

    // Allow 2nd consecutive dodge while Double Dodge chain window is active!
    const usingChainDodge = this.chainReady && this.chainWindow > 0;
    if (!usingChainDodge && this.cooldown > 0) return false;

    if (Math.hypot(moveX, moveY) > 0.1) {
      const len = Math.hypot(moveX, moveY);
      this.dirX = moveX / len;
      this.dirY = moveY / len;
    } else {
      this.dirX = Math.cos(facingAngle);
      this.dirY = Math.sin(facingAngle);
    }

    this.activeTimer = this.duration;
    this.invulnTimer = 0.38;

    if (stats.doubleDodgeUnlocked && !usingChainDodge) {
      // First dodge of Double Dodge: open 1.45s chain window for a 2nd instant dodge!
      this.chainReady = true;
      this.chainWindow = 1.45;
      this.cooldown = 0;
    } else {
      // Single dodge OR 2nd dodge of Double Dodge: enter full dodge cooldown!
      this.chainReady = false;
      this.chainWindow = 0;
      this.cooldown = stats.dodgeCooldown;
    }

    this.ghostTimer = 0;
    this.hasTrailAnchor = false;
    this.didSpawnLaunch = false;
    eventBus.emit('audio:play', 'dodge');

    if (hasNearbyEnemy && stats.precisionRiposteUnlocked && onCloseDodge) {
      onCloseDodge();
    }
    return true;
  }

  private spawnLaunchBurst(scene: Phaser.Scene, x: number, y: number): void {
    // Crisp additive launch wind ring
    const ring = scene.add.graphics();
    ring.setBlendMode(Phaser.BlendModes.ADD);
    ring.setDepth(y + 10);
    const st = { t: 0 };
    scene.tweens.add({
      targets: st,
      t: 1,
      duration: 210,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        ring.clear();
        const r = 6 + st.t * 22;
        const a = (1 - st.t) * 0.72;
        ring.lineStyle(5 * (1 - st.t * 0.5), 0x4ef2c8, a * 0.45);
        ring.strokeEllipse(x, y - 4, r * 2, r * 0.85);
        ring.lineStyle(1.6, 0xe8ffff, a);
        ring.strokeEllipse(x, y - 4, r * 1.9, r * 0.8);
      },
      onComplete: () => ring.destroy(),
    });

    // Soft dust puffs kicked back behind boots
    for (let i = 0; i < 5; i++) {
      const spread = (Math.random() - 0.5) * 1.1;
      const ang = Math.atan2(-this.dirY, -this.dirX) + spread;
      const dust = scene.add.circle(x, y - 2, 3 + Math.random() * 2, 0xe8dec8, 0.65);
      dust.setDepth(y - 1);
      scene.tweens.add({
        targets: dust,
        x: x + Math.cos(ang) * (12 + Math.random() * 14),
        y: y + Math.sin(ang) * (10 + Math.random() * 10) - 4,
        scale: 0.2,
        alpha: 0,
        duration: 240 + Math.random() * 90,
        ease: 'Quad.easeOut',
        onComplete: () => dust.destroy(),
      });
    }
  }

  private spawnWindRibbonSegment(
    scene: Phaser.Scene,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): void {
    const gfx = scene.add.graphics();
    gfx.setBlendMode(Phaser.BlendModes.ADD);
    gfx.setDepth(Math.max(y1, y2) + 6);

    const draw = (alpha: number) => {
      gfx.clear();
      // Wide outer emerald-cyan slipstream glow
      gfx.lineStyle(11, 0x4ef2c8, alpha * 0.24);
      gfx.lineBetween(x1, y1 - 12, x2, y2 - 12);
      // Mid bright cyan ribbon
      gfx.lineStyle(5, 0x8affea, alpha * 0.65);
      gfx.lineBetween(x1, y1 - 12, x2, y2 - 12);
      // Razor white wind core
      gfx.lineStyle(1.8, 0xffffff, alpha * 0.92);
      gfx.lineBetween(x1, y1 - 12, x2, y2 - 12);
    };

    const st = { a: 1 };
    draw(1);
    scene.tweens.add({
      targets: st,
      a: 0,
      duration: 200,
      ease: 'Quad.easeOut',
      onUpdate: () => draw(st.a),
      onComplete: () => gfx.destroy(),
    });
  }

  public update(
    dtSec: number,
    scene: Phaser.Scene,
    playerX: number,
    playerY: number,
    textureKey: string,
    frame?: string | number,
    flipX = false,
    scale = 1
  ): { vx: number; vy: number } | null {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dtSec);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dtSec);
    if (this.chainReady && this.chainWindow > 0) {
      this.chainWindow = Math.max(0, this.chainWindow - dtSec);
      if (this.chainWindow <= 0 && this.activeTimer <= 0) {
        // Double Dodge chain window expired unused -> enter remaining dodge cooldown cleanly
        this.chainReady = false;
        const stats = gameStore.getStats();
        this.cooldown = Math.max(0.6, Number((stats.dodgeCooldown - 1.15).toFixed(2)));
      }
    }

    if (this.activeTimer > 0) {
      if (!this.didSpawnLaunch) {
        this.didSpawnLaunch = true;
        this.spawnLaunchBurst(scene, playerX, playerY);
        this.trailPrevX = playerX;
        this.trailPrevY = playerY;
        this.hasTrailAnchor = true;
      }

      const t = this.progress;
      this.activeTimer = Math.max(0, this.activeTimer - dtSec);
      this.ghostTimer -= dtSec;

      if (this.ghostTimer <= 0) {
        this.ghostTimer = 0.042;
        if (this.hasTrailAnchor && Math.hypot(playerX - this.trailPrevX, playerY - this.trailPrevY) > 4) {
          this.spawnWindRibbonSegment(scene, this.trailPrevX, this.trailPrevY, playerX, playerY);
          this.trailPrevX = playerX;
          this.trailPrevY = playerY;
        }
        const ghost =
          frame !== undefined
            ? scene.add.image(playerX, playerY, textureKey, frame)
            : scene.add.image(playerX, playerY, textureKey);
        ghost.setOrigin(0.5, 0.945);
        ghost.setScale(flipX ? -scale : scale, scale);
        ghost.setTint(t < 0.5 ? 0x7effdf : 0xb8f7ff);
        ghost.setAlpha(0.52 * (1 - t * 0.45));
        ghost.setDepth(playerY - 2);
        ghost.setBlendMode(Phaser.BlendModes.ADD);
        scene.tweens.add({
          targets: ghost,
          alpha: 0,
          scaleX: (flipX ? -scale : scale) * 0.93,
          scaleY: scale * 0.96,
          duration: 200,
          ease: 'Quad.easeOut',
          onComplete: () => ghost.destroy(),
        });
      }

      // Smooth ease-out velocity curve (fast snappy launch -> graceful controlled glide)
      const easeSpeed = 355 * (1.24 - 0.78 * t);
      return { vx: this.dirX * easeSpeed, vy: this.dirY * easeSpeed };
    }
    return null;
  }
}
