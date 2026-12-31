import Phaser from 'phaser';
import { MonsterEntity, MonsterUpdateContext } from './MonsterEntity';
import { VfxManager } from '../combat/VfxManager';
import { ActiveTelegraph, TelegraphRenderer } from '../combat/TelegraphRenderer';
import { LootSystem } from '../combat/LootSystem';

/**
 * Corner Elite Boss Entity:
 * - Barrier 1 (zoneIndex === 0): Radial slam, sweeping cone cleave, targeted burst.
 * - Barrier 2+ (zoneIndex >= 1 & Misty Deepwood): Expanded 4-pattern boss arsenal:
 *   1) Jump from Far: high aerial leap toward Raseo's position with red landing telegraph + AoE slam
 *   2) Rush One Line: telegraphed crimson charge line surging forward safely across walkable floor
 *   3) Ranged Attack: 3-bolt fanned arcane/spore barrage with warning flash
 *   4) Wide AoE Slam: heavy radial ground detonation around boss + secondary shockwave ring
 */
export class BossEntity extends MonsterEntity {
  private auraGfx: Phaser.GameObjects.Graphics;
  private patternIndex = 0;
  private jumpHeight = 0;
  private secondaryTelegraph: ActiveTelegraph | null = null;
  private spawnedWebs: Phaser.GameObjects.Image[] = [];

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

    if (this.jumpHeight > 0.5 && this.sprite && this.sprite.active) {
      this.sprite.y -= this.jumpHeight;
    }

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
    const isThornweaver =
      this.def.id === 'thornweaver_matriarch' || this.def.id === 'sylvan_matriarch';
    const isAdvancedTier =
      this.zoneIndex >= 1 ||
      this.def.id === 'elder_bramble_stag' ||
      this.def.id === 'thornback_behemoth' ||
      this.def.id === 'sylvan_matriarch';
    const distToTarget = Math.hypot(targetX - this.x, targetY - this.y);
    const angle = Math.atan2(targetY - this.y, targetX - this.x);

    // === DOUBLE-AoE SIGNATURE PATTERN (Boss casts TWO simultaneous AoE zones at once!) ===
    if (this.patternIndex % 4 === 3) {
      this.patternIndex++;
      this.attackCooldown = this.def.attackCooldown + 1.25;
      if (isThornweaver) {
        this.attackPoseKey = 'boss_thornweaver_burst';
        this.attackPoseTimer = 1.25;
      }
      this.vfx.spawnFloatingText(
        this.x,
        this.y - 52,
        isThornweaver ? 'VENOM TWIN WEB!' : 'TWIN QUAKE!',
        isThornweaver ? '#f58cff' : '#ffb84d',
        10
      );

      // AoE #1 centered directly on player's position; AoE #2 flanking ahead/beside to force smart dodging!
      const p1 = ctx.collision.findNearestWalkable(targetX, targetY, 18);
      const flankAng = angle + (Math.random() > 0.5 ? 0.95 : -0.95);
      const p2 = ctx.collision.findNearestWalkable(
        targetX + Math.cos(flankAng) * 76,
        targetY + Math.sin(flankAng) * 76,
        18
      );
      const rAoe = isThornweaver ? 54 : 52;
      const c1 = isThornweaver ? 0xc84bff : 0xff4252;
      const c2 = isThornweaver ? 0xffb8ff : 0xffe466;

      this.activeTelegraph = this.telegraphs.spawn('circle', p1.x, p1.y, rAoe, 0, 0.95, () => {
        this.activeTelegraph = null;
        if (!this.alive) return;
        this.vfx.spawnAdditiveRing(p1.x, p1.y, rAoe, c1, c2, 320);
        if (isThornweaver && this.scene.textures.exists('boss_thornweaver_web')) {
          const web = this.scene.add.image(p1.x, p1.y, 'boss_thornweaver_web');
          web.setScale(0.75);
          web.setAlpha(0.78);
          web.setDepth(-32);
          this.spawnedWebs.push(web);
          this.scene.tweens.add({
            targets: web,
            alpha: 0,
            delay: 4200,
            duration: 800,
            onComplete: () => {
              this.spawnedWebs = this.spawnedWebs.filter((w) => w !== web);
              web.destroy();
            },
          });
        }
        if (hittingTaunt) return;
        const live = ctx.getPlayerPos();
        if (Math.hypot(live.x - p1.x, live.y - p1.y) <= rAoe - 2) {
          ctx.onHitPlayer(Math.round(this.def.att * 1.1));
        }
      });

      this.secondaryTelegraph = this.telegraphs.spawn('circle', p2.x, p2.y, rAoe, 0, 1.05, () => {
        this.secondaryTelegraph = null;
        if (!this.alive) return;
        this.vfx.spawnAdditiveRing(p2.x, p2.y, rAoe, c1, c2, 320);
        if (hittingTaunt) return;
        const live = ctx.getPlayerPos();
        if (Math.hypot(live.x - p2.x, live.y - p2.y) <= rAoe - 2) {
          ctx.onHitPlayer(Math.round(this.def.att * 1.1));
        }
      });
      return;
    }

    if (isThornweaver) {
      this.attackPoseKey = this.patternIndex % 2 === 0 ? 'boss_thornweaver_venom' : 'boss_thornweaver_strike';
      this.attackPoseTimer = 1.05;
    }

    // === DEDICATED RANGED ELITE ARSENAL (Verdant Spore Archon in Barrier 3 & Boss Room!) ===
    if (this.def.behavior === 'ranged') {
      const rPattern = this.patternIndex % 3;
      this.patternIndex++;

      if (rPattern === 0) {
        // 3-Bolt Fanned Arcane Volley
        this.attackCooldown = this.def.attackCooldown + 0.85;
        const ox = this.x;
        const oy = this.y - 16;
        const spread = [-0.26, 0, 0.26];
        this.activeTelegraph = this.telegraphs.spawn('cone', this.x, this.y, 76, angle, 0.72, () => {
          this.activeTelegraph = null;
          if (!this.alive) return;
          for (const off of spread) {
            const bAng = angle + off;
            const ex = ox + Math.cos(bAng) * 210;
            const ey = oy + Math.sin(bAng) * 210;
            this.vfx.spawnHomingBolt(
              ox,
              oy,
              () => ({ x: ex, y: ey }),
              0x35e8b2,
              0xd9b3ff,
              340,
              (hx, hy) => {
                if (hittingTaunt) return;
                const live = ctx.getPlayerPos();
                if (Math.hypot(live.x - hx, live.y - hy) <= 26) {
                  ctx.onHitPlayer(Math.round(this.def.att * 0.92));
                }
              }
            );
          }
        });
        return;
      }

      if (rPattern === 1) {
        // Targeted Long-Range Spore Nova at Raseo's ground tile
        this.attackCooldown = this.def.attackCooldown + 0.95;
        const aimX = targetX;
        const aimY = targetY;
        this.activeTelegraph = this.telegraphs.spawn('circle', aimX, aimY, 52, 0, 0.88, () => {
          this.activeTelegraph = null;
          if (!this.alive) return;
          this.vfx.spawnSporeBurst(aimX, aimY - 8, 1.15);
          this.vfx.spawnAdditiveRing(aimX, aimY, 54, 0x35e8b2, 0xc48aff, 280);
          if (hittingTaunt) return;
          const live = ctx.getPlayerPos();
          if (Math.hypot(live.x - aimX, live.y - aimY) <= 50) {
            ctx.onHitPlayer(Math.round(this.def.att * 1.08));
          }
        });
        return;
      }

      // 5-Bolt Starburst Ring + Backstep Kite
      this.attackCooldown = this.def.attackCooldown + 1.05;
      const ox = this.x;
      const oy = this.y - 16;
      this.activeTelegraph = this.telegraphs.spawn('circle', this.x, this.y, 64, 0, 0.78, () => {
        this.activeTelegraph = null;
        if (!this.alive) return;
        this.vfx.spawnAdditiveRing(ox, oy, 64, 0xc48aff, 0x35e8b2, 260);
        for (let i = 0; i < 5; i++) {
          const bAng = angle + ((i - 2) * Math.PI) / 5;
          const ex = ox + Math.cos(bAng) * 195;
          const ey = oy + Math.sin(bAng) * 195;
          this.vfx.spawnHomingBolt(
            ox,
            oy,
            () => ({ x: ex, y: ey }),
            0xc48aff,
            0x9effe0,
            355,
            (hx, hy) => {
              if (hittingTaunt) return;
              const live = ctx.getPlayerPos();
              if (Math.hypot(live.x - hx, live.y - hy) <= 26) {
                ctx.onHitPlayer(Math.round(this.def.att * 0.88));
              }
            }
          );
        }
      });
      return;
    }

    if (isAdvancedTier) {
      // Barrier 2+ & Deepwood Bosses: 4 distinct patterns (Jump from Far, Rush One Line, Ranged Volley, Wide AoE!)
      const pattern =
        distToTarget > 125 && this.patternIndex % 2 === 0
          ? 0 // Prioritize Jump from Far when player is far!
          : this.patternIndex % 4;
      this.patternIndex++;

      if (pattern === 0) {
        // === PATTERN 1: JUMP FROM FAR (aerial leap + landing circle AoE slam!) ===
        const rawLandX = this.x + Math.cos(angle) * Math.min(175, distToTarget);
        const rawLandY = this.y + Math.sin(angle) * Math.min(175, distToTarget);
        const land = ctx.collision.findNearestWalkable(rawLandX, rawLandY, this.radius + 4);
        const startX = this.x;
        const startY = this.y;

        this.attackCooldown = this.def.attackCooldown + 1.15;
        this.vfx.spawnFloatingText(this.x, this.y - 52, 'LEAP!', '#ffb84d', 10);

        const leapTween = { t: 0 };
        this.scene.tweens.add({
          targets: leapTween,
          t: 1,
          duration: 880,
          ease: 'Sine.easeInOut',
          onUpdate: () => {
            if (!this.alive) return;
            const u = leapTween.t;
            this.x = startX + (land.x - startX) * u;
            this.y = startY + (land.y - startY) * u;
            this.jumpHeight = Math.sin(u * Math.PI) * 52;
          },
          onComplete: () => {
            this.jumpHeight = 0;
          },
        });

        this.activeTelegraph = this.telegraphs.spawn('circle', land.x, land.y, 60, 0, 0.9, () => {
          this.activeTelegraph = null;
          this.jumpHeight = 0;
          if (!this.alive) return;
          this.x = land.x;
          this.y = land.y;
          this.vfx.spawnSporeBurst(land.x, land.y - 8, 1.3);
          this.vfx.spawnAdditiveRing(land.x, land.y, 64, 0xff5a36, 0xffe46b, 320);
          if (hittingTaunt) return;
          const live = ctx.getPlayerPos();
          if (Math.hypot(live.x - land.x, live.y - land.y) <= 58) {
            ctx.onHitPlayer(Math.round(this.def.att * 1.2));
          }
        });
        return;
      }

      if (pattern === 1) {
        // === PATTERN 2: RUSH ONE LINE (telegraphed straight charge surging forward!) ===
        const chargeLen = 155;
        this.attackCooldown = this.def.attackCooldown + 1.05;
        const startX = this.x;
        const startY = this.y;

        this.activeTelegraph = this.telegraphs.spawn(
          'line',
          startX,
          startY,
          chargeLen / 1.4,
          angle,
          0.82,
          () => {
            this.activeTelegraph = null;
            if (!this.alive) return;

            // Surge forward safely along walkable tiles so boss NEVER exits the map!
            const steps = 14;
            const stepX = (Math.cos(angle) * chargeLen) / steps;
            const stepY = (Math.sin(angle) * chargeLen) / steps;
            let hitAlready = false;
            const prevX = this.x;
            const prevY = this.y;

            for (let i = 0; i < steps; i++) {
              const next = ctx.collision.moveCircle(this.x, this.y, stepX, stepY, this.radius);
              this.x = next.x;
              this.y = next.y;
              if (!hittingTaunt && !hitAlready) {
                const live = ctx.getPlayerPos();
                if (Math.hypot(live.x - this.x, live.y - this.y) <= this.radius + 14) {
                  hitAlready = true;
                  ctx.onHitPlayer(Math.round(this.def.att * 1.15));
                }
              }
            }
            this.vfx.spawnWindRibbon(prevX, prevY - 10, this.x, this.y - 10, 0xff5a36, 0xffe066, 22, 260);
          }
        );
        return;
      }

      if (pattern === 2) {
        // === PATTERN 3: RANGED BARRAGE (3 fanned glowing projectiles with telegraph warning!) ===
        this.attackCooldown = this.def.attackCooldown + 1.05;
        const ox = this.x;
        const oy = this.y - 16;
        const spread = [-0.28, 0, 0.28];
        const boltRange = 195;

        this.activeTelegraph = this.telegraphs.spawn('cone', this.x, this.y, 72, angle, 0.72, () => {
          this.activeTelegraph = null;
          if (!this.alive) return;
          for (const off of spread) {
            const bAng = angle + off;
            const ex = ox + Math.cos(bAng) * boltRange;
            const ey = oy + Math.sin(bAng) * boltRange;
            this.vfx.spawnHomingBolt(
              ox,
              oy,
              () => ({ x: ex, y: ey }),
              0xff5263,
              0xffe066,
              360,
              (hx, hy) => {
                if (hittingTaunt) return;
                const live = ctx.getPlayerPos();
                if (Math.hypot(live.x - hx, live.y - hy) <= 28) {
                  ctx.onHitPlayer(Math.round(this.def.att * 0.9));
                }
              }
            );
          }
        });
        return;
      }

      // === PATTERN 4: WIDE AoE SHOCKWAVE SLAM ===
      this.attackCooldown = this.def.attackCooldown + 1.1;
      const aoeRadius = this.def.telegraphRadius + 14;
      this.activeTelegraph = this.telegraphs.spawn('circle', this.x, this.y, aoeRadius, 0, 0.95, () => {
        this.activeTelegraph = null;
        if (!this.alive) return;
        this.vfx.spawnSporeBurst(this.x, this.y - 12, 1.4);
        this.vfx.spawnAdditiveRing(this.x, this.y, aoeRadius, 0xff4252, 0xffe466, 320);
        if (hittingTaunt) return;
        const live = ctx.getPlayerPos();
        if (
          ctx.collision.hasLineOfSight(this.x, this.y, live.x, live.y) &&
          Math.hypot(live.x - this.x, live.y - this.y) <= aoeRadius - 2
        ) {
          ctx.onHitPlayer(Math.round(this.def.att * 1.18));
        }
      });
      return;
    }

    // === BARRIER 1 BOSS PATTERNS (Classic readable 3-move rotation) ===
    const pattern = this.patternIndex % 3;
    this.patternIndex++;

    if (pattern === 0) {
      super.startTelegraphAttack(targetX, targetY, hittingTaunt, ctx);
      return;
    }

    if (pattern === 1) {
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
    if (this.secondaryTelegraph) {
      this.telegraphs.cancel(this.secondaryTelegraph);
      this.secondaryTelegraph = null;
    }
    for (const w of this.spawnedWebs) w.destroy();
    this.spawnedWebs = [];
    this.auraGfx.destroy();
    super.die();
  }

  public override destroy(): void {
    if (this.secondaryTelegraph) {
      this.telegraphs.cancel(this.secondaryTelegraph);
      this.secondaryTelegraph = null;
    }
    for (const w of this.spawnedWebs) w.destroy();
    this.spawnedWebs = [];
    this.auraGfx.destroy();
    super.destroy();
  }
}
