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
  private tertiaryTelegraph: ActiveTelegraph | null = null;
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
    level = 5,
    onDeath?: () => void
  ) {
    super(scene, vfx, telegraphs, loot, bossId, x, y, zoneIndex, level, onDeath);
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
    const angle = Math.atan2(targetY - this.y, targetX - this.x);
    if (Math.abs(targetX - this.x) > 1.5) {
      this.facingLeft = targetX < this.x;
    }

    // === DEDICATED 6-FRAME ELITE BOSS SKILLS (Stand, Walk 1, Walk 2, Attack, Skill 1, Skill 2) ===
    if (this.isSixFrameBoss) {
      this.triggerSixFrameBossPattern(targetX, targetY, angle, hittingTaunt, ctx);
      return;
    }

    const isThornweaver =
      this.def.id === 'thornweaver_matriarch' || this.def.id === 'sylvan_matriarch';
    const isAdvancedTier =
      this.zoneIndex >= 1 ||
      this.def.id === 'elder_bramble_stag' ||
      this.def.id === 'thornback_behemoth' ||
      this.def.id === 'sylvan_matriarch';
    const distToTarget = Math.hypot(targetX - this.x, targetY - this.y);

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
          ctx.onHitPlayer(Math.round(this.scaledAtt * 1.1));
        }
      });

      this.secondaryTelegraph = this.telegraphs.spawn('circle', p2.x, p2.y, rAoe, 0, 1.05, () => {
        this.secondaryTelegraph = null;
        if (!this.alive) return;
        this.vfx.spawnAdditiveRing(p2.x, p2.y, rAoe, c1, c2, 320);
        if (hittingTaunt) return;
        const live = ctx.getPlayerPos();
        if (Math.hypot(live.x - p2.x, live.y - p2.y) <= rAoe - 2) {
          ctx.onHitPlayer(Math.round(this.scaledAtt * 1.1));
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
                  ctx.onHitPlayer(Math.round(this.scaledAtt * 0.92));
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
            ctx.onHitPlayer(Math.round(this.scaledAtt * 1.08));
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
                ctx.onHitPlayer(Math.round(this.scaledAtt * 0.88));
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
            ctx.onHitPlayer(Math.round(this.scaledAtt * 1.2));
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
                  ctx.onHitPlayer(Math.round(this.scaledAtt * 1.15));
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
                  ctx.onHitPlayer(Math.round(this.scaledAtt * 0.9));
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
          ctx.onHitPlayer(Math.round(this.scaledAtt * 1.18));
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
            ctx.onHitPlayer(Math.round(this.scaledAtt * 1.15));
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
          ctx.onHitPlayer(Math.round(this.scaledAtt * 1.1));
        }
      });
    }
  }

  /**
   * Dedicated 6-Frame Elite Boss Skill Rotations (Attack = Frame 3, Skill 1 = Frame 4, Skill 2 = Frame 5):
   * - Ruin Golem: Skill 1 Earthquake Stomp (AoE slam), Skill 2 Rune Blast (fiery beam)
   * - Ruin Warden: Skill 1 Ruin Crush (dual-blade shatter), Skill 2 Ancient Beam (cyan runic laser)
   * - Gargoyle Emperor: Skill 1 Wing Tempest (dark wind knockback), Skill 2 Dark Meteor (falling shadow boulders)
   * - Root Behemoth: Skill 1 Root Spikes (erupting ground roots), Skill 2 Nature Roar (green shockwave burst)
   */
  private triggerSixFrameBossPattern(
    targetX: number,
    targetY: number,
    angle: number,
    hittingTaunt: boolean,
    ctx: MonsterUpdateContext
  ): void {
    const step = this.patternIndex % 3;
    this.patternIndex++;
    const dmgBase = this.scaledAtt;

    // Step 0: Basic Heavy Melee Attack (Frame 3)
    if (step === 0) {
      this.attackCooldown = this.def.attackCooldown + 0.9;
      const radius = Math.max(58, this.def.telegraphRadius * 0.95);
      this.activeTelegraph = this.telegraphs.spawn('cone', this.x, this.y, radius, angle, 0.8, () => {
        this.activeTelegraph = null;
        if (!this.alive) return;
        this.actionFrame = 3; // Attack frame
        this.actionFrameTimer = 0.52;
        const primary = Phaser.Display.Color.HexStringToColor(this.def.secondaryHex).color;
        this.vfx.spawnCrescentSlash(this.x, this.y - 8, angle, radius, 1.35, primary, 0xffffff, 260, 16);
        if (hittingTaunt) return;
        const live = ctx.getPlayerPos();
        if (!ctx.collision.hasLineOfSight(this.x, this.y, live.x, live.y)) return;
        const dist = Math.hypot(live.x - this.x, live.y - this.y);
        const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(live.y - this.y, live.x - this.x) - angle));
        if (dist <= radius && diff <= 0.68) {
          ctx.onHitPlayer(Math.round(dmgBase * 1.05));
        }
      });
      return;
    }

    // Step 1: Signature SKILL 1 (Frame 4)
    if (step === 1) {
      if (this.def.id === 'ruin_golem') {
        // EARTHQUAKE STOMP: Wide radial AoE ground slam around boss
        const r = 72;
        this.attackCooldown = this.def.attackCooldown + 1.1;
        this.vfx.spawnFloatingText(this.x, this.y - 76, 'EARTHQUAKE STOMP!', '#ffb84d', 10);
        this.activeTelegraph = this.telegraphs.spawn('circle', this.x, this.y, r, 0, 0.95, () => {
          this.activeTelegraph = null;
          if (!this.alive) return;
          this.actionFrame = 4;
          this.actionFrameTimer = 0.65;
          this.vfx.spawnAdditiveRing(this.x, this.y, r, 0xff9436, 0xffe082, 340);
          this.vfx.spawnSporeBurst(this.x, this.y - 6, 1.25);
          this.scene.cameras.main.shake(120, 0.004);
          if (hittingTaunt) return;
          const live = ctx.getPlayerPos();
          if (Math.hypot(live.x - this.x, live.y - this.y) <= r - 2) {
            ctx.onHitPlayer(Math.round(dmgBase * 1.2));
          }
        });
        return;
      }

      if (this.def.id === 'ruin_warden') {
        // RUIN CRUSH: Dual-blade ground shatter AoE + secondary flanking crystal zone
        const r = 64;
        this.attackCooldown = this.def.attackCooldown + 1.15;
        this.vfx.spawnFloatingText(this.x, this.y - 78, 'RUIN CRUSH!', '#6bf4ff', 10);
        const p2 = ctx.collision.findNearestWalkable(
          targetX + Math.cos(angle) * 26,
          targetY + Math.sin(angle) * 26,
          18
        );
        this.activeTelegraph = this.telegraphs.spawn('circle', this.x, this.y, r, 0, 0.92, () => {
          this.activeTelegraph = null;
          if (!this.alive) return;
          this.actionFrame = 4;
          this.actionFrameTimer = 0.68;
          this.vfx.spawnAdditiveRing(this.x, this.y, r, 0x38e8ff, 0xe0ffff, 320);
          this.scene.cameras.main.shake(110, 0.0038);
          if (hittingTaunt) return;
          const live = ctx.getPlayerPos();
          if (Math.hypot(live.x - this.x, live.y - this.y) <= r - 2) {
            ctx.onHitPlayer(Math.round(dmgBase * 1.22));
          }
        });
        this.secondaryTelegraph = this.telegraphs.spawn('circle', p2.x, p2.y, 48, 0, 1.02, () => {
          this.secondaryTelegraph = null;
          if (!this.alive) return;
          this.vfx.spawnAdditiveRing(p2.x, p2.y, 48, 0x38e8ff, 0xffffff, 280);
          if (hittingTaunt) return;
          const live = ctx.getPlayerPos();
          if (Math.hypot(live.x - p2.x, live.y - p2.y) <= 46) {
            ctx.onHitPlayer(Math.round(dmgBase * 1.12));
          }
        });
        return;
      }

      if (this.def.id === 'gargoyle_emperor') {
        // WING TEMPEST: Dark wind AoE blast + strong outward knockback!
        const r = 82;
        this.attackCooldown = this.def.attackCooldown + 1.12;
        this.vfx.spawnFloatingText(this.x, this.y - 84, 'WING TEMPEST!', '#d58cff', 10);
        this.activeTelegraph = this.telegraphs.spawn('circle', this.x, this.y, r, 0, 0.9, () => {
          this.activeTelegraph = null;
          if (!this.alive) return;
          this.actionFrame = 4;
          this.actionFrameTimer = 0.68;
          this.vfx.spawnAdditiveRing(this.x, this.y, r, 0xb048ff, 0xf2d4ff, 340);
          this.vfx.spawnSporeBurst(this.x, this.y - 12, 1.35);
          this.scene.cameras.main.shake(125, 0.0042);
          if (hittingTaunt) return;
          const live = ctx.getPlayerPos();
          const dx = live.x - this.x;
          const dy = live.y - this.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= r - 2) {
            ctx.onHitPlayer(Math.round(dmgBase * 1.18));
            if (ctx.onKnockbackPlayer) {
              const push = 56;
              const nx = dist > 1 ? dx / dist : Math.cos(angle);
              const ny = dist > 1 ? dy / dist : Math.sin(angle);
              ctx.onKnockbackPlayer(nx * push, ny * push);
            }
          }
        });
        return;
      }

      // ROOT BEHEMOTH — SKILL 1: ROOT SPIKES (Twin erupting ground root AoE clusters!)
      this.attackCooldown = this.def.attackCooldown + 1.15;
      this.vfx.spawnFloatingText(this.x, this.y - 80, 'ROOT SPIKES!', '#7eff9e', 10);
      const p1 = ctx.collision.findNearestWalkable(targetX, targetY, 18);
      const flank = angle + (Math.random() > 0.5 ? 0.9 : -0.9);
      const p2 = ctx.collision.findNearestWalkable(
        targetX + Math.cos(flank) * 68,
        targetY + Math.sin(flank) * 68,
        18
      );
      this.activeTelegraph = this.telegraphs.spawn('circle', p1.x, p1.y, 54, 0, 0.92, () => {
        this.activeTelegraph = null;
        if (!this.alive) return;
        this.actionFrame = 4;
        this.actionFrameTimer = 0.68;
        this.vfx.spawnSporeBurst(p1.x, p1.y - 8, 1.3);
        this.vfx.spawnAdditiveRing(p1.x, p1.y, 54, 0x3de877, 0xd4ff9e, 320);
        if (hittingTaunt) return;
        const live = ctx.getPlayerPos();
        if (Math.hypot(live.x - p1.x, live.y - p1.y) <= 52) {
          ctx.onHitPlayer(Math.round(dmgBase * 1.2));
        }
      });
      this.secondaryTelegraph = this.telegraphs.spawn('circle', p2.x, p2.y, 52, 0, 1.02, () => {
        this.secondaryTelegraph = null;
        if (!this.alive) return;
        this.vfx.spawnSporeBurst(p2.x, p2.y - 8, 1.2);
        this.vfx.spawnAdditiveRing(p2.x, p2.y, 52, 0x3de877, 0xd4ff9e, 300);
        if (hittingTaunt) return;
        const live = ctx.getPlayerPos();
        if (Math.hypot(live.x - p2.x, live.y - p2.y) <= 50) {
          ctx.onHitPlayer(Math.round(dmgBase * 1.15));
        }
      });
      return;
    }

    // Step 2: Signature SKILL 2 (Frame 5)
    if (this.def.id === 'ruin_golem' || this.def.id === 'ruin_warden') {
      // RUNE BLAST (fiery orange beam) or ANCIENT BEAM (cyan runic laser)
      const isAncient = this.def.id === 'ruin_warden';
      const beamLen = isAncient ? 196 : 172;
      const beamCol = isAncient ? 0x36efff : 0xff7b29;
      const beamCore = isAncient ? 0xd9ffff : 0xfff08a;
      this.attackCooldown = this.def.attackCooldown + 1.18;
      this.vfx.spawnFloatingText(
        this.x,
        this.y - 78,
        isAncient ? 'ANCIENT BEAM!' : 'RUNE BLAST!',
        isAncient ? '#6bf4ff' : '#ffae42',
        10
      );
      const ox = this.x;
      const oy = this.y;
      this.activeTelegraph = this.telegraphs.spawn('line', ox, oy, beamLen / 1.4, angle, 0.9, () => {
        this.activeTelegraph = null;
        if (!this.alive) return;
        this.actionFrame = 5;
        this.actionFrameTimer = 0.72;
        const ex = ox + Math.cos(angle) * beamLen;
        const ey = oy + Math.sin(angle) * beamLen;
        this.vfx.spawnWindRibbon(ox, oy - 24, ex, ey - 24, beamCol, beamCore, 24, 340);
        this.vfx.spawnAdditiveRing(ox + Math.cos(angle) * 28, oy - 20, 32, beamCol, beamCore, 260);
        this.scene.cameras.main.shake(105, 0.0035);
        if (hittingTaunt) return;
        const live = ctx.getPlayerPos();
        if (!ctx.collision.hasLineOfSight(ox, oy, live.x, live.y)) return;
        const vx = live.x - ox;
        const vy = live.y - oy;
        const proj = vx * Math.cos(angle) + vy * Math.sin(angle);
        const perp = Math.abs(-vx * Math.sin(angle) + vy * Math.cos(angle));
        if (proj >= 0 && proj <= beamLen && perp <= 20) {
          ctx.onHitPlayer(Math.round(dmgBase * (isAncient ? 1.24 : 1.18)));
        }
      });
      return;
    }

    if (this.def.id === 'gargoyle_emperor') {
      // DARK METEOR: 3 falling shadow boulders targeting Raseo + flanking zones!
      this.attackCooldown = this.def.attackCooldown + 1.28;
      this.vfx.spawnFloatingText(this.x, this.y - 84, 'DARK METEOR!', '#e194ff', 10);
      this.actionFrame = 5;
      this.actionFrameTimer = 1.25;

      const m1 = ctx.collision.findNearestWalkable(targetX, targetY, 18);
      const m2 = ctx.collision.findNearestWalkable(
        targetX + Math.cos(angle + 1.05) * 74,
        targetY + Math.sin(angle + 1.05) * 74,
        18
      );
      const m3 = ctx.collision.findNearestWalkable(
        targetX + Math.cos(angle - 1.05) * 74,
        targetY + Math.sin(angle - 1.05) * 74,
        18
      );
      const impact = (pt: { x: number; y: number }) => {
        if (!this.alive) return;
        this.vfx.spawnAdditiveRing(pt.x, pt.y, 52, 0xa838ff, 0xffa8ff, 340);
        this.vfx.spawnSporeBurst(pt.x, pt.y - 10, 1.15);
        this.scene.cameras.main.shake(95, 0.0034);
        if (hittingTaunt) return;
        const live = ctx.getPlayerPos();
        if (Math.hypot(live.x - pt.x, live.y - pt.y) <= 48) {
          ctx.onHitPlayer(Math.round(dmgBase * 1.18));
        }
      };

      this.activeTelegraph = this.telegraphs.spawn('circle', m1.x, m1.y, 50, 0, 0.92, () => {
        this.activeTelegraph = null;
        impact(m1);
      });
      this.secondaryTelegraph = this.telegraphs.spawn('circle', m2.x, m2.y, 48, 0, 1.04, () => {
        this.secondaryTelegraph = null;
        impact(m2);
      });
      this.tertiaryTelegraph = this.telegraphs.spawn('circle', m3.x, m3.y, 48, 0, 1.14, () => {
        this.tertiaryTelegraph = null;
        impact(m3);
      });
      return;
    }

    // ROOT BEHEMOTH — SKILL 2: NATURE ROAR (Wide glowing green shockwave burst!)
    const roarR = 88;
    this.attackCooldown = this.def.attackCooldown + 1.2;
    this.vfx.spawnFloatingText(this.x, this.y - 82, 'NATURE ROAR!', '#6eff9e', 10);
    this.activeTelegraph = this.telegraphs.spawn('circle', this.x, this.y, roarR, 0, 0.95, () => {
      this.activeTelegraph = null;
      if (!this.alive) return;
      this.actionFrame = 5;
      this.actionFrameTimer = 0.72;
      this.vfx.spawnAdditiveRing(this.x, this.y, roarR, 0x35f279, 0xd8ffba, 380);
      this.vfx.spawnSporeBurst(this.x, this.y - 16, 1.5);
      this.scene.cameras.main.shake(130, 0.0044);
      if (hittingTaunt) return;
      const live = ctx.getPlayerPos();
      if (Math.hypot(live.x - this.x, live.y - this.y) <= roarR - 2) {
        ctx.onHitPlayer(Math.round(dmgBase * 1.24));
      }
    });
  }

  protected override die(): void {
    if (this.secondaryTelegraph) {
      this.telegraphs.cancel(this.secondaryTelegraph);
      this.secondaryTelegraph = null;
    }
    if (this.tertiaryTelegraph) {
      this.telegraphs.cancel(this.tertiaryTelegraph);
      this.tertiaryTelegraph = null;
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
    if (this.tertiaryTelegraph) {
      this.telegraphs.cancel(this.tertiaryTelegraph);
      this.tertiaryTelegraph = null;
    }
    for (const w of this.spawnedWebs) w.destroy();
    this.spawnedWebs = [];
    this.auraGfx.destroy();
    super.destroy();
  }
}
