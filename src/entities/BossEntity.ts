import Phaser from 'phaser';
import { MonsterEntity, MonsterUpdateContext } from './MonsterEntity';
import { VfxManager } from '../combat/VfxManager';
import { TelegraphRenderer } from '../combat/TelegraphRenderer';
import { LootSystem } from '../combat/LootSystem';

/**
 * Corner Elite Boss Entity (~1.45x - 1.58x visually imposing scale):
 * Features an ambient golden-emerald elite aura ring and alternating multi-pattern telegraphs
 * (radial earth slam -> targeted cone cleave -> triple spore/arcane barrage).
 */
export class BossEntity extends MonsterEntity {
  private auraGfx: Phaser.GameObjects.Graphics;
  private patternIndex = 0;

  constructor(
    scene: Phaser.Scene,
    vfx: VfxManager,
    telegraphs: TelegraphRenderer,
    loot: LootSystem,
    bossId: string,
    x: number,
    y: number,
    zoneIndex: number,
    onDeath?: () => void
  ) {
    super(scene, vfx, telegraphs, loot, bossId, x, y, zoneIndex, onDeath);
    this.auraGfx = scene.add.graphics();
    this.auraGfx.setBlendMode(Phaser.BlendModes.ADD);
    this.auraGfx.setDepth(y - 5);
  }

  public override update(ctx: MonsterUpdateContext): void {
    super.update(ctx);
    if (!this.alive) return;

    const pulse = 26 + Math.sin(this.animClock * 4.5) * 3;
    const tint = Phaser.Display.Color.HexStringToColor(this.def.secondaryHex).color;
    this.auraGfx.clear();
    this.auraGfx.lineStyle(3, tint, 0.28);
    this.auraGfx.strokeCircle(this.x, this.y + 2, pulse);
    this.auraGfx.setDepth(this.y - 5);
  }

  protected override startTelegraphAttack(
    targetX: number,
    targetY: number,
    hittingTaunt: boolean,
    ctx: MonsterUpdateContext
  ): void {
    const pattern = this.patternIndex % 3;
    this.patternIndex++;

    if (pattern === 0) {
      // Heavy Radial Slam around Boss
      super.startTelegraphAttack(targetX, targetY, hittingTaunt, ctx);
      return;
    }

    const angle = Math.atan2(targetY - this.y, targetX - this.x);
    if (pattern === 1) {
      // Sweeping Cone Cleave
      this.attackCooldown = this.def.attackCooldown + 0.9;
      this.activeTelegraph = this.telegraphs.spawn(
        'cone',
        this.x,
        this.y,
        this.def.telegraphRadius * 1.15,
        angle,
        0.92,
        () => {
          this.activeTelegraph = null;
          if (!this.alive) return;
          this.vfx.spawnCrescentSlash(
            this.x,
            this.y,
            angle,
            this.def.telegraphRadius,
            1.4,
            0xff4757,
            0xffc457,
            280,
            16
          );
          if (hittingTaunt) return;
          const live = ctx.getPlayerPos();
          if (!ctx.collision.hasLineOfSight(this.x, this.y, live.x, live.y)) return;
          const dist = Math.hypot(live.x - this.x, live.y - this.y);
          const ang = Math.atan2(live.y - this.y, live.x - this.x);
          const diff = Math.abs(Phaser.Math.Angle.Wrap(ang - angle));
          if (dist <= this.def.telegraphRadius * 1.12 && diff <= 0.65) {
            ctx.onHitPlayer(Math.round(this.def.att * 1.15));
          }
        }
      );
    } else {
      // Targeted Arcane/Bramble Burst at Player's position
      this.attackCooldown = this.def.attackCooldown + 1.05;
      const aimX = targetX;
      const aimY = targetY;
      this.activeTelegraph = this.telegraphs.spawn('circle', aimX, aimY, 48, 0, 0.95, () => {
        this.activeTelegraph = null;
        if (!this.alive) return;
        this.vfx.spawnAdditiveRing(aimX, aimY, 52, 0xff4252, 0xffe466, 280);
        if (hittingTaunt) return;
        const live = ctx.getPlayerPos();
        if (Math.hypot(live.x - aimX, live.y - aimY) <= 46) {
          ctx.onHitPlayer(Math.round(this.def.att * 1.1));
        }
      });
    }
  }

  protected override die(): void {
    this.auraGfx.destroy();
    super.die();
  }

  public override destroy(): void {
    this.auraGfx.destroy();
    super.destroy();
  }
}
