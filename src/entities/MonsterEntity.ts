import Phaser from 'phaser';
import { MONSTER_BY_ID } from '../data/monsters';
import { MonsterDefinition } from '../data/types';
import { CollisionSystem } from '../engine/CollisionSystem';
import { VfxManager } from '../combat/VfxManager';
import { ActiveTelegraph, TelegraphRenderer } from '../combat/TelegraphRenderer';
import { LootSystem } from '../combat/LootSystem';
import { CombatTarget } from '../combat/CombatSystem';
import { gameStore } from '../state/GameStore';

export interface MonsterUpdateContext {
  dtSec: number;
  playerX: number;
  playerY: number;
  getPlayerPos: () => { x: number; y: number };
  collision: CollisionSystem;
  onHitPlayer: (dmg: number) => void;
  onBodyTouch?: (monsterAtt: number, isElite: boolean, zoneIndex: number) => void;
}

/**
 * Dungeon Monster Entity (~1.2x human scale for normal monsters)
 * Supports aggro, Bramble Cub taunt redirect, Spark Beetle telegraph-interrupting stun,
 * Astral Nova slow, pulsing dark-red border telegraphs, and physical ground loot drops.
 */
export class MonsterEntity implements CombatTarget {
  public id: string;
  public def: MonsterDefinition;
  public x: number;
  public y: number;
  public radius: number;
  public hp: number;
  public maxHp: number;
  public alive = true;
  public zoneIndex: number;

  public tauntTarget?: { x: number; y: number; timer: number };

  protected scene: Phaser.Scene;
  protected vfx: VfxManager;
  protected telegraphs: TelegraphRenderer;
  protected loot: LootSystem;
  protected collision?: CollisionSystem;

  protected sprite: Phaser.GameObjects.Image;
  protected shadow: Phaser.GameObjects.Image | null = null;
  protected upgradedTextureKey: string | null = null;
  protected baseScale = 1;
  protected facingLeft = false;
  protected hpBarBg: Phaser.GameObjects.Rectangle;
  protected hpBarFill: Phaser.GameObjects.Rectangle;

  protected attackCooldown = 0.8 + Math.random() * 0.7;
  protected activeTelegraph: ActiveTelegraph | null = null;
  protected slowTimer = 0;
  protected slowFactor = 1;
  protected stunTimer = 0;
  protected flashTimer = 0;
  protected animClock = Math.random() * 5;
  protected onDeathCallback?: () => void;

  constructor(
    scene: Phaser.Scene,
    vfx: VfxManager,
    telegraphs: TelegraphRenderer,
    loot: LootSystem,
    monsterId: string,
    x: number,
    y: number,
    zoneIndex: number,
    onDeath?: () => void
  ) {
    this.id = `${monsterId}_${Math.random().toString(36).slice(2, 8)}`;
    this.def = MONSTER_BY_ID[monsterId];
    this.scene = scene;
    this.vfx = vfx;
    this.telegraphs = telegraphs;
    this.loot = loot;
    this.x = x;
    this.y = y;
    this.zoneIndex = zoneIndex;
    this.maxHp = this.def.maxHp;
    this.hp = this.def.maxHp;
    this.radius = this.def.isElite ? 22 : 14;
    this.onDeathCallback = onDeath;

    // Map monsters to the upgraded Sea of Stars extracted sprites when available:
    // - moss_slime -> Horned Moss Slime (world_mob_horned_slime)
    // - barkbound_sentinel / overgrown_warden -> Forest Brute (world_mob_forest_brute)
    // - ruins_beetle / spore_wisp -> Darkbound Spore / Ruin Beetle (world_mob_ruin_beetle)
    // - bramble_imp / root_stalker / canopy_hopper -> Darkbound Bramble Beast (world_mob_bramble_beast)
    const upgradedMap: Record<string, { key: string; scale: number; shadowW: number; shadowH: number }> = {
      moss_slime: { key: 'world_mob_horned_slime', scale: 0.78, shadowW: 0.72, shadowH: 0.46 },
      barkbound_sentinel: { key: 'world_mob_forest_brute', scale: 0.96, shadowW: 1.08, shadowH: 0.65 },
      overgrown_warden: { key: 'world_mob_forest_brute', scale: 1.06, shadowW: 1.18, shadowH: 0.7 },
      ruins_beetle: { key: 'world_mob_ruin_beetle', scale: 0.78, shadowW: 0.78, shadowH: 0.48 },
      spore_wisp: { key: 'world_mob_ruin_beetle', scale: 0.7, shadowW: 0.68, shadowH: 0.42 },
      verdant_arcanist: { key: 'world_mob_ruin_beetle', scale: 0.96, shadowW: 0.98, shadowH: 0.58 },
      bramble_imp: { key: 'world_mob_bramble_beast', scale: 0.72, shadowW: 0.82, shadowH: 0.48 },
      root_stalker: { key: 'world_mob_bramble_beast', scale: 0.84, shadowW: 0.94, shadowH: 0.54 },
      canopy_hopper: { key: 'world_mob_bramble_beast', scale: 0.76, shadowW: 0.86, shadowH: 0.5 },
    };

    const up = upgradedMap[monsterId];
    if (up && scene.textures.exists(up.key)) {
      this.upgradedTextureKey = up.key;
      this.baseScale = up.scale;
      // Soft borderless semi-transparent drop shadow rgba(15, 22, 38, 0.45) angled down-left
      this.shadow = scene.add.image(x - 4, y + 2, 'shadow_angled_soft');
      this.shadow.setScale(up.shadowW, up.shadowH);
      this.shadow.setDepth(y - 10);

      this.sprite = scene.add.image(x, y, up.key);
      this.sprite.setOrigin(0.5, 0.92);
      this.sprite.setScale(up.scale);
      this.sprite.setDepth(y);
    } else {
      const renderScale = this.def.isElite ? 1.06 : 0.96;
      this.baseScale = renderScale;
      this.sprite = scene.add.image(x, y, `mob_${monsterId}_0`);
      this.sprite.setOrigin(0.5, 0.88);
      this.sprite.setScale(renderScale);
      this.sprite.setDepth(y);
    }

    const barW = this.def.isElite ? 52 : 34;
    const barOffY = this.def.isElite ? 58 : 44;
    this.hpBarBg = scene.add.rectangle(x, y - barOffY, barW, 4, 0x140d0a, 0.88);
    this.hpBarBg.setDepth(y + 45);
    this.hpBarFill = scene.add.rectangle(
      x - barW / 2 + 1,
      y - barOffY,
      barW - 2,
      2,
      this.def.isElite ? 0xffb84d : 0xef4444
    );
    this.hpBarFill.setOrigin(0, 0.5);
    this.hpBarFill.setDepth(y + 46);
  }

  public applySlow(factor: number, durationSec: number): void {
    this.slowFactor = Math.min(this.slowFactor, factor);
    this.slowTimer = Math.max(this.slowTimer, durationSec);
  }

  public applyStun(durationSec: number): void {
    this.stunTimer = Math.max(this.stunTimer, durationSec);
    // Interrupt active telegraph!
    if (this.activeTelegraph) {
      this.telegraphs.cancel(this.activeTelegraph);
      this.activeTelegraph = null;
      this.vfx.spawnFloatingText(this.x, this.y - 26, 'INTERRUPTED!', '#ffe466', 10);
    }
  }

  public takeDamage(amount: number, isCrit: boolean, knockX: number, knockY: number): void {
    if (!this.alive || !this.sprite || !this.sprite.active || !this.sprite.scene) return;
    this.hp = Math.max(0, this.hp - amount);
    this.flashTimer = 0.12;
    this.sprite.setTintFill(0xffffff);

    const kbResist = this.def.isElite ? 0.3 : 1.0;
    const kx = knockX * kbResist * 0.45;
    const ky = knockY * kbResist * 0.45;
    // CRITICAL FIX: Resolve knockback through CollisionSystem so monsters NEVER get pushed into walls/out of map!
    if (this.collision) {
      const moved = this.collision.moveCircle(this.x, this.y, kx, ky, this.radius);
      this.x = moved.x;
      this.y = moved.y;
    } else {
      this.x += kx;
      this.y += ky;
    }

    // Pixelated impact sparks + green spore feedback on damage (and warm amber/gold crit callouts)
    this.vfx.spawnHitSparks(this.x, this.y - 16, isCrit ? 0xffe466 : 0x6ef2ff, isCrit ? 9 : 6);
    if (isCrit || this.hp <= this.maxHp * 0.35) {
      this.vfx.spawnSporeBurst(this.x, this.y - 14, isCrit ? 0.78 : 0.56);
    }
    if (isCrit) {
      this.vfx.spawnFloatingText(
        this.x,
        this.y - 24,
        `${amount}!`,
        '#ffe45e',
        13
      );
    }

    if (this.hp <= 0) {
      this.die();
    }
  }

  protected die(): void {
    if (!this.alive) return;
    this.alive = false;
    if (this.activeTelegraph) {
      this.telegraphs.cancel(this.activeTelegraph);
      this.activeTelegraph = null;
    }

    this.vfx.spawnSporeBurst(this.x, this.y - 14, this.def.isElite ? 1.35 : 0.88);
    this.vfx.spawnAdditiveRing(
      this.x,
      this.y,
      this.def.isElite ? 64 : 34,
      Phaser.Display.Color.HexStringToColor(this.def.primaryHex).color,
      Phaser.Display.Color.HexStringToColor(this.def.secondaryHex).color,
      300
    );

    // Physical ground drops (coins, mana orbs & materials)
    const gold =
      this.def.goldMin + Math.floor(Math.random() * (this.def.goldMax - this.def.goldMin + 1));
    this.loot.spawnGold(this.x, this.y, gold);
    if (this.def.isElite || Math.random() < 0.28) {
      this.loot.spawnManaOrb(this.x, this.y, this.def.isElite ? 6 : 3);
    }
    if (this.def.isElite) {
      this.loot.spawnGold(this.x + 10, this.y + 4, Math.round(gold * 0.5));
    }
    for (const drop of this.def.drops) {
      if (Math.random() <= drop.chance) {
        const qty = drop.min + Math.floor(Math.random() * (drop.max - drop.min + 1));
        this.loot.spawnMaterial(this.x, this.y, drop.itemId, qty);
      }
    }

    gameStore.gainExp(this.def.exp);
    gameStore.recordRunKill(this.def.isElite);
    gameStore.incrementQuest('kill_monsters', 1);

    this.sprite.destroy();
    this.shadow?.destroy();
    this.hpBarBg.destroy();
    this.hpBarFill.destroy();

    if (this.onDeathCallback) this.onDeathCallback();
  }

  public update(ctx: MonsterUpdateContext): void {
    if (!this.alive || !this.sprite || !this.sprite.active || !this.sprite.scene) return;
    this.collision = ctx.collision;

    this.animClock += ctx.dtSec;
    this.attackCooldown = Math.max(0, this.attackCooldown - ctx.dtSec);

    if (this.flashTimer > 0) {
      this.flashTimer -= ctx.dtSec;
      if (this.flashTimer <= 0) this.sprite.clearTint();
    }
    if (this.slowTimer > 0) {
      this.slowTimer -= ctx.dtSec;
      if (this.slowTimer <= 0) this.slowFactor = 1;
      else if (this.flashTimer <= 0) this.sprite.setTint(0x88b4ff);
    }
    if (this.stunTimer > 0) {
      this.stunTimer -= ctx.dtSec;
      if (this.flashTimer <= 0) this.sprite.setTint(0xffe97d);
      this.syncVisuals();
      return;
    }

    // Target either Bramble Cub taunt or Raseo
    let targetX = ctx.playerX;
    let targetY = ctx.playerY;
    let hittingTaunt = false;
    if (this.tauntTarget && this.tauntTarget.timer > 0) {
      this.tauntTarget.timer -= ctx.dtSec;
      targetX = this.tauntTarget.x;
      targetY = this.tauntTarget.y;
      hittingTaunt = true;
    }

    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.hypot(dx, dy);

    // Body-touch contact damage when Raseo collides with an alive monster's body
    // (scales sharply from Barrier 2 onward, especially from Elites/Bosses!)
    const distToPlayer = Math.hypot(ctx.playerX - this.x, ctx.playerY - this.y);
    if (distToPlayer <= this.radius + 9 && ctx.onBodyTouch) {
      ctx.onBodyTouch(this.def.att, this.def.isElite, this.zoneIndex);
    }

    // Don't move while winding up a telegraph
    if (!this.activeTelegraph) {
      const aggroRange = this.def.isElite ? 285 : 210;
      const effectiveAttackRange =
        this.def.isElite && this.zoneIndex >= 1
          ? Math.max(this.def.attackRange, 185)
          : this.def.attackRange;
      if (dist <= aggroRange) {
        if (dist > effectiveAttackRange * 0.86) {
          const spd = this.def.spd * this.slowFactor;
          const next = ctx.collision.moveCircle(
            this.x,
            this.y,
            (dx / Math.max(1, dist)) * spd * ctx.dtSec,
            (dy / Math.max(1, dist)) * spd * ctx.dtSec,
            this.radius
          );
          this.x = next.x;
          this.y = next.y;
          if (Math.abs(dx) > 2) this.facingLeft = dx < 0;
        } else if (
          this.attackCooldown <= 0 &&
          ctx.collision.hasLineOfSight(this.x, this.y, targetX, targetY)
        ) {
          this.startTelegraphAttack(targetX, targetY, hittingTaunt, ctx);
        }
      }
    }

    this.syncVisuals();
  }

  protected startTelegraphAttack(
    targetX: number,
    targetY: number,
    hittingTaunt: boolean,
    ctx: MonsterUpdateContext
  ): void {
    const angle = Math.atan2(targetY - this.y, targetX - this.x);
    const tx = this.def.behavior === 'ranged' ? targetX : this.x;
    const ty = this.def.behavior === 'ranged' ? targetY : this.y;

    this.attackCooldown = this.def.attackCooldown + this.def.telegraphTime;
    this.activeTelegraph = this.telegraphs.spawn(
      this.def.telegraphShape,
      tx,
      ty,
      this.def.telegraphRadius,
      angle,
      this.def.telegraphTime,
      () => {
        this.activeTelegraph = null;
        if (!this.alive) return;
        this.vfx.spawnSporeBurst(tx, ty - 10, this.def.isElite ? 1.2 : 0.85);
        this.vfx.spawnAdditiveRing(tx, ty, this.def.telegraphRadius * 0.85, 0xff4252, 0xffad66, 220);

        if (hittingTaunt) return;
        // CRITICAL FIX: Always read Raseo's LIVE current position at the moment of impact
        // (never the stale position from 0.8s ago when the telegraph started!) and require LOS.
        const live = ctx.getPlayerPos();
        if (!ctx.collision.hasLineOfSight(tx, ty, live.x, live.y)) return;

        const hitDist = Math.hypot(live.x - tx, live.y - ty);
        if (this.def.telegraphShape === 'circle') {
          if (hitDist <= this.def.telegraphRadius - 2) {
            ctx.onHitPlayer(this.def.att);
          }
        } else if (this.def.telegraphShape === 'cone') {
          const ang = Math.atan2(live.y - ty, live.x - tx);
          const diff = Math.abs(Phaser.Math.Angle.Wrap(ang - angle));
          if (hitDist <= this.def.telegraphRadius - 2 && diff <= 0.62) {
            ctx.onHitPlayer(this.def.att);
          }
        } else {
          // Line charge — strict visual corridor match
          const vx = live.x - tx;
          const vy = live.y - ty;
          const proj = vx * Math.cos(angle) + vy * Math.sin(angle);
          const perp = Math.abs(-vx * Math.sin(angle) + vy * Math.cos(angle));
          if (proj >= 0 && proj <= this.def.telegraphRadius * 1.4 && perp <= 16) {
            ctx.onHitPlayer(this.def.att);
          }
        }
      }
    );
  }

  protected syncVisuals(): void {
    if (this.upgradedTextureKey) {
      // Lively squash-and-stretch bouncy motion for Horned Moss Slime, heavy breathing for Brute/Beast/Beetle
      const isSlime = this.def.id === 'moss_slime';
      const freq = isSlime ? 5.6 : 3.8;
      const wave = Math.sin(this.animClock * freq);
      const sqX = this.baseScale * (1 - wave * (isSlime ? 0.065 : 0.024));
      const sqY = this.baseScale * (1 + wave * (isSlime ? 0.075 : 0.032));
      const hopY = isSlime ? Math.max(0, wave) * 4.5 : Math.abs(wave) * 1.4;
      this.sprite.setScale(this.facingLeft ? -sqX : sqX, sqY);
      this.sprite.setPosition(Math.round(this.x), Math.round(this.y - hopY));
      this.sprite.setDepth(this.y);
      if (this.shadow) {
        this.shadow.setPosition(Math.round(this.x - 4), Math.round(this.y + 2));
        this.shadow.setDepth(this.y - 10);
      }
    } else {
      const frame = Math.floor(this.animClock * 4.2) % 4;
      const key = `mob_${this.def.id}_${frame}`;
      this.sprite.setTexture(this.scene.textures.exists(key) ? key : `mob_${this.def.id}_0`);
      this.sprite.setFlipX(this.facingLeft);
      this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
      this.sprite.setDepth(this.y);
    }

    const barW = this.def.isElite ? 52 : 34;
    const barY = this.y - (this.def.isElite ? 62 : 44);
    this.hpBarBg.setPosition(this.x, barY);
    this.hpBarBg.setDepth(this.y + 45);
    this.hpBarFill.setPosition(this.x - barW / 2 + 1, barY);
    this.hpBarFill.width = Math.max(0, (barW - 2) * (this.hp / this.maxHp));
    this.hpBarFill.setDepth(this.y + 46);
  }

  public destroy(): void {
    this.alive = false;
    if (this.activeTelegraph) this.telegraphs.cancel(this.activeTelegraph);
    this.sprite.destroy();
    this.shadow?.destroy();
    this.hpBarBg.destroy();
    this.hpBarFill.destroy();
  }
}
