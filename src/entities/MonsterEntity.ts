import Phaser from 'phaser';
import { computeScaledMonsterStats, MONSTER_BY_ID } from '../data/monsters';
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
  onKnockbackPlayer?: (dx: number, dy: number) => void;
  onBodyTouch?: (monsterAtt: number, isElite: boolean, zoneIndex: number) => boolean;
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
  public level: number;
  public scaledAtt: number;
  public scaledExp: number;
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
  protected sheetKey: string | null = null;
  protected isSixFrameBoss = false;
  protected isMoving = false;
  protected actionFrame: number | null = null;
  protected actionFrameTimer = 0;
  protected baseScale = 1;
  protected facingLeft = false;
  protected hpBarBg: Phaser.GameObjects.Rectangle;
  protected hpBarFill: Phaser.GameObjects.Rectangle;
  protected nameplateBg: Phaser.GameObjects.Graphics;
  protected nameplateLvText: Phaser.GameObjects.Text;
  protected nameplateNameText: Phaser.GameObjects.Text;
  protected nameplateLvW = 0;
  protected nameplateNameW = 0;
  protected nameplateH = 0;

  protected attackCooldown = 0.8 + Math.random() * 0.7;
  protected activeTelegraph: ActiveTelegraph | null = null;
  protected slowTimer = 0;
  protected slowFactor = 1;
  protected stunTimer = 0;
  protected flashTimer = 0;
  protected animClock = Math.random() * 5;
  protected attackPoseTimer = 0;
  protected attackPoseKey: string | null = null;
  protected bodyRushTimer = 0;
  protected bodyRushCooldown = 4.5 + Math.random() * 4.5;
  protected bodyRushDirX = 0;
  protected bodyRushDirY = 0;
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
    level = 1,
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
    this.level = Math.max(1, Math.round(level));

    const scaled = computeScaledMonsterStats(this.def, this.level);
    this.maxHp = scaled.maxHp;
    this.hp = scaled.maxHp;
    this.scaledAtt = scaled.att;
    this.scaledExp = scaled.exp;
    this.radius = this.def.isElite ? 22 : 14;
    this.onDeathCallback = onDeath;

    // 1. New 6-Frame Elite Boss Sheets & 4-Frame Normal Monster Sheets (strict magenta-keyed, foot-anchored!)
    const animatedSheetMap: Record<
      string,
      { key: string; scale: number; shadowW: number; shadowH: number; isSixFrame: boolean; originY: number }
    > = {
      ruin_golem: { key: 'boss_ruin_golem', scale: 0.88, shadowW: 1.18, shadowH: 0.68, isSixFrame: true, originY: 0.96 },
      ruin_warden: { key: 'boss_ruin_warden', scale: 0.9, shadowW: 1.2, shadowH: 0.7, isSixFrame: true, originY: 0.96 },
      gargoyle_emperor: { key: 'boss_gargoyle_emperor', scale: 0.94, shadowW: 1.28, shadowH: 0.72, isSixFrame: true, originY: 0.96 },
      root_behemoth: { key: 'boss_root_behemoth', scale: 0.92, shadowW: 1.24, shadowH: 0.7, isSixFrame: true, originY: 0.96 },
      stone_gargoyle: { key: 'mob_stone_gargoyle', scale: 0.72, shadowW: 0.82, shadowH: 0.48, isSixFrame: false, originY: 0.94 },
      crypt_wraith: { key: 'mob_crypt_wraith', scale: 0.72, shadowW: 0.74, shadowH: 0.44, isSixFrame: false, originY: 0.94 },
      ruin_spider: { key: 'mob_ruin_spider', scale: 0.72, shadowW: 0.88, shadowH: 0.5, isSixFrame: false, originY: 0.94 },
      thorn_beetle: { key: 'mob_thorn_beetle', scale: 0.72, shadowW: 0.86, shadowH: 0.48, isSixFrame: false, originY: 0.94 },
      spore_shroom: { key: 'mob_spore_shroom', scale: 0.7, shadowW: 0.72, shadowH: 0.44, isSixFrame: false, originY: 0.94 },
      bramble_hound: { key: 'mob_bramble_hound', scale: 0.74, shadowW: 0.92, shadowH: 0.5, isSixFrame: false, originY: 0.94 },
    };

    // 2. Fallback Sea of Stars extracted single/multi-image textures for remaining monsters/bosses
    const upgradedMap: Record<string, { key: string; scale: number; shadowW: number; shadowH: number }> = {
      moss_slime: { key: 'world_mob_horned_slime', scale: 0.78, shadowW: 0.72, shadowH: 0.46 },
      barkbound_sentinel: { key: 'world_mob_forest_brute', scale: 0.96, shadowW: 1.08, shadowH: 0.65 },
      overgrown_warden: { key: 'world_mob_forest_brute', scale: 1.06, shadowW: 1.18, shadowH: 0.7 },
      thornweaver_matriarch: { key: 'boss_thornweaver_idle_0', scale: 0.96, shadowW: 1.18, shadowH: 0.68 },
      hollow_moss_knight: { key: 'mob_ruin_golem_idle', scale: 0.86, shadowW: 0.92, shadowH: 0.54 },
      ruins_beetle: { key: 'world_mob_ruin_beetle', scale: 0.78, shadowW: 0.78, shadowH: 0.48 },
      spore_wisp: { key: 'world_mob_ruin_beetle', scale: 0.7, shadowW: 0.68, shadowH: 0.42 },
      verdant_arcanist: { key: 'world_mob_ruin_beetle', scale: 0.96, shadowW: 0.98, shadowH: 0.58 },
      bramble_imp: { key: 'world_mob_bramble_beast', scale: 0.72, shadowW: 0.82, shadowH: 0.48 },
      root_stalker: { key: 'world_mob_bramble_beast', scale: 0.84, shadowW: 0.94, shadowH: 0.54 },
      canopy_hopper: { key: 'world_mob_horned_slime', scale: 0.84, shadowW: 0.78, shadowH: 0.48 },
      mire_toadstool: { key: 'world_mob_ruin_beetle', scale: 0.82, shadowW: 0.8, shadowH: 0.48 },
      thornback_behemoth: { key: 'world_mob_forest_brute', scale: 1.08, shadowW: 1.22, shadowH: 0.72 },
      gloomroot_prowler: { key: 'world_mob_bramble_beast', scale: 0.88, shadowW: 0.98, shadowH: 0.56 },
      amber_spore_weaver: { key: 'world_mob_ruin_beetle', scale: 0.84, shadowW: 0.82, shadowH: 0.5 },
      sylvan_matriarch: { key: 'boss_thornweaver_idle_0', scale: 1.04, shadowW: 1.24, shadowH: 0.72 },
      ancient_bark_golem: { key: 'mob_ruin_golem_idle', scale: 0.94, shadowW: 1.02, shadowH: 0.58 },
      twilight_wraith: { key: 'world_mob_ruin_beetle', scale: 0.82, shadowW: 0.8, shadowH: 0.48 },
      deepwood_arcanist: { key: 'world_mob_ruin_beetle', scale: 1.0, shadowW: 1.02, shadowH: 0.6 },
    };

    const animCfg = animatedSheetMap[monsterId];
    const up = upgradedMap[monsterId];
    if (animCfg && scene.textures.exists(animCfg.key)) {
      this.sheetKey = animCfg.key;
      this.isSixFrameBoss = animCfg.isSixFrame;
      this.baseScale = animCfg.scale;
      this.shadow = scene.add.image(x - 4, y + 2, 'shadow_angled_soft');
      this.shadow.setScale(animCfg.shadowW, animCfg.shadowH);
      this.shadow.setAlpha(0.58);
      this.shadow.setDepth(y - 10);

      this.sprite = scene.add.image(x, y, animCfg.key, 0);
      this.sprite.setOrigin(0.5, animCfg.originY);
      this.sprite.setScale(animCfg.scale);
      this.sprite.setBlendMode(Phaser.BlendModes.NORMAL);
      this.sprite.setAlpha(1);
      this.sprite.setDepth(y);
    } else if (up && scene.textures.exists(up.key)) {
      this.upgradedTextureKey = up.key;
      this.baseScale = up.scale;
      this.shadow = scene.add.image(x - 4, y + 2, 'shadow_angled_soft');
      this.shadow.setScale(up.shadowW, up.shadowH);
      this.shadow.setAlpha(0.58);
      this.shadow.setDepth(y - 10);

      this.sprite = scene.add.image(x, y, up.key);
      this.sprite.setOrigin(0.5, 0.92);
      this.sprite.setScale(up.scale);
      this.sprite.setBlendMode(Phaser.BlendModes.NORMAL);
      this.sprite.setAlpha(1);
      this.sprite.setDepth(y);
    } else {
      const renderScale = this.def.isElite ? 1.06 : 0.96;
      this.baseScale = renderScale;
      this.sprite = scene.add.image(x, y, `mob_${monsterId}_0`);
      this.sprite.setOrigin(0.5, 0.88);
      this.sprite.setScale(renderScale);
      this.sprite.setBlendMode(Phaser.BlendModes.NORMAL);
      this.sprite.setAlpha(1);
      this.sprite.setDepth(y);
    }

    const barW = this.def.isElite ? 54 : 36;
    const barOffY = this.def.isElite ? 82 : 52;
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

    // MapleStory-style compact nameplate beneath the monster's feet: [Lv. X] Monster Name
    this.nameplateBg = scene.add.graphics();
    this.nameplateBg.setDepth(y + 47);

    const lvLabel = this.def.isElite ? `★ Lv.${this.level}` : `Lv.${this.level}`;
    this.nameplateLvText = scene.add.text(x, y + 11, lvLabel, {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '10px',
      color: this.def.isElite ? '#ffe066' : '#fcd34d',
      resolution: 2,
    });
    this.nameplateLvText.setScale(0.44);
    this.nameplateLvText.setOrigin(0, 0.5);
    this.nameplateLvText.setDepth(y + 49);

    this.nameplateNameText = scene.add.text(x, y + 11, this.def.name, {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '10px',
      color: this.def.isElite ? '#ffda66' : '#ffffff',
      resolution: 2,
    });
    this.nameplateNameText.setScale(0.44);
    this.nameplateNameText.setOrigin(0, 0.5);
    this.nameplateNameText.setDepth(y + 49);

    this.nameplateLvW = this.nameplateLvText.displayWidth;
    this.nameplateNameW = this.nameplateNameText.displayWidth;
    this.nameplateH = Math.max(this.nameplateLvText.displayHeight, this.nameplateNameText.displayHeight);
    this.updateNameplatePosition();
  }

  protected updateNameplatePosition(): void {
    const ny = Math.round(this.y + 11);
    const nx = Math.round(this.x);
    const lvPadX = 3;
    const gap = 3.5;
    const padX = 4;
    const padY = 2;
    const lvBoxW = this.nameplateLvW + lvPadX * 2;
    const totalW = padX + lvBoxW + gap + this.nameplateNameW + padX;
    const totalH = this.nameplateH + padY * 2;
    const left = nx - totalW / 2;
    const top = ny - totalH / 2;

    this.nameplateBg.clear();
    // Outer translucent dark pill
    this.nameplateBg.fillStyle(this.def.isElite ? 0x1a120a : 0x0b101a, 0.84);
    this.nameplateBg.lineStyle(0.9, this.def.isElite ? 0xf5b841 : 0x64748b, this.def.isElite ? 0.92 : 0.72);
    this.nameplateBg.fillRoundedRect(left, top, totalW, totalH, 3);
    this.nameplateBg.strokeRoundedRect(left, top, totalW, totalH, 3);

    // Inner compact [Lv. X] badge pill
    this.nameplateBg.fillStyle(this.def.isElite ? 0x452708 : 0x1e293b, 0.95);
    this.nameplateBg.fillRoundedRect(left + 2, top + 1.2, lvBoxW, totalH - 2.4, 2);
    this.nameplateBg.setDepth(this.y + 47);

    this.nameplateLvText.setPosition(left + 2 + lvPadX, ny);
    this.nameplateLvText.setDepth(this.y + 49);

    this.nameplateNameText.setPosition(left + 2 + lvBoxW + gap, ny);
    this.nameplateNameText.setDepth(this.y + 49);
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

    // Always display floating damage numbers on every hit (white for normal hits, bold gold for crits!)
    this.vfx.spawnHitSparks(this.x, this.y - 16, isCrit ? 0xffe466 : 0x6ef2ff, isCrit ? 9 : 6);
    if (isCrit || this.hp <= this.maxHp * 0.35) {
      this.vfx.spawnSporeBurst(this.x, this.y - 14, isCrit ? 0.78 : 0.56);
    }
    this.vfx.spawnFloatingText(
      this.x,
      this.y - 24,
      isCrit ? `${amount}!` : `${amount}`,
      isCrit ? '#ffe45e' : '#ffffff',
      isCrit ? 14 : 11
    );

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

    // Monster Loot Drops (gold reduced by 50%):
    // - Gold is NOT guaranteed on every monster (55% normal, 90% elite/boss)
    // - MP Regen Orb drops rarely from monsters (7% normal, 10% elite/boss — 5-10% range!)
    const goldChance = this.def.isElite ? 0.9 : 0.55;
    if (Math.random() < goldChance) {
      const rawGold =
        this.def.goldMin + Math.floor(Math.random() * (this.def.goldMax - this.def.goldMin + 1));
      const gold = Math.max(1, Math.round(rawGold * 0.5));
      this.loot.spawnGold(this.x, this.y, gold);
      if (this.def.isElite && Math.random() < 0.5) {
        this.loot.spawnGold(this.x + 10, this.y + 4, Math.max(1, Math.round(gold * 0.4)));
      }
    }
    const manaChance = this.def.isElite ? 0.1 : 0.07;
    if (Math.random() < manaChance) {
      this.loot.spawnManaOrb(this.x, this.y, this.def.isElite ? 6 : 4);
    }
    for (const drop of this.def.drops) {
      if (Math.random() <= drop.chance) {
        const qty = drop.min + Math.floor(Math.random() * (drop.max - drop.min + 1));
        this.loot.spawnMaterial(this.x, this.y, drop.itemId, qty);
      }
    }

    // Over-leveled penalty: when player.level > monster.level, reduce EXP by 75% (award 25%)
    const expAward =
      gameStore.save.level > this.level
        ? Math.max(1, Math.round(this.scaledExp * 0.25))
        : this.scaledExp;
    gameStore.gainExp(expAward);
    gameStore.recordRunKill(this.def.isElite);
    gameStore.incrementQuest('kill_monsters', 1);

    this.sprite.destroy();
    this.shadow?.destroy();
    this.hpBarBg.destroy();
    this.hpBarFill.destroy();
    this.nameplateBg.destroy();
    this.nameplateLvText.destroy();
    this.nameplateNameText.destroy();

    if (this.onDeathCallback) this.onDeathCallback();
  }

  public update(ctx: MonsterUpdateContext): void {
    if (!this.alive || !this.sprite || !this.sprite.active || !this.sprite.scene) return;
    this.collision = ctx.collision;

    this.animClock += ctx.dtSec;
    this.isMoving = false;
    this.attackCooldown = Math.max(0, this.attackCooldown - ctx.dtSec);
    if (this.actionFrameTimer > 0) {
      this.actionFrameTimer = Math.max(0, this.actionFrameTimer - ctx.dtSec);
      if (this.actionFrameTimer <= 0) this.actionFrame = null;
    }
    if (this.attackPoseTimer > 0) {
      this.attackPoseTimer = Math.max(0, this.attackPoseTimer - ctx.dtSec);
      if (this.attackPoseTimer <= 0) this.attackPoseKey = null;
    }
    if (this.bodyRushCooldown > 0) this.bodyRushCooldown = Math.max(0, this.bodyRushCooldown - ctx.dtSec);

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
    const distToPlayer = Math.hypot(ctx.playerX - this.x, ctx.playerY - this.y);
    if (distToPlayer <= this.radius + 11 && ctx.onBodyTouch) {
      const landed = ctx.onBodyTouch(this.scaledAtt, this.def.isElite, this.zoneIndex);
      if (landed && this.bodyRushTimer > 0) {
        // Body-touch pursuit succeeded -> stop the walk-over action immediately!
        this.bodyRushTimer = 0;
      }
    }

    // Don't move while winding up a telegraph
    if (!this.activeTelegraph) {
      // More aggressive detection & pursuit range
      const aggroRange = this.def.isElite ? 350 : 275;
      const effectiveAttackRange =
        this.def.isElite && this.zoneIndex >= 1
          ? Math.max(this.def.attackRange, 185)
          : this.def.attackRange;

      // Melee / Charger / Boss body-touch walk-over action:
      // Persists up to 5.0 seconds OR stops immediately upon successful body-touch hit!
      if (this.bodyRushTimer > 0) {
        this.bodyRushTimer = Math.max(0, this.bodyRushTimer - ctx.dtSec);
        const pdx = ctx.playerX - this.x;
        const pdy = ctx.playerY - this.y;
        const pdist = Math.max(1, Math.hypot(pdx, pdy));
        const rushSpd = this.def.spd * 1.38 * this.slowFactor;
        const next = ctx.collision.moveCircle(
          this.x,
          this.y,
          (pdx / pdist) * rushSpd * ctx.dtSec,
          (pdy / pdist) * rushSpd * ctx.dtSec,
          this.radius
        );
        if (Math.hypot(next.x - this.x, next.y - this.y) > 0.15) this.isMoving = true;
        this.x = next.x;
        this.y = next.y;
        if (Math.abs(pdx) > 1.5) this.facingLeft = pdx < 0;
      } else if (dist <= aggroRange) {
        // Seldom trigger the 5-second body-touch walk-over pursuit on melee/charger/boss monsters
        const isMeleeKind = this.def.behavior !== 'ranged';
        if (
          isMeleeKind &&
          !hittingTaunt &&
          this.bodyRushCooldown <= 0 &&
          dist > this.radius + 14 &&
          dist <= 210 &&
          ctx.collision.hasLineOfSight(this.x, this.y, ctx.playerX, ctx.playerY)
        ) {
          this.bodyRushCooldown = this.def.isElite ? 8.5 + Math.random() * 4.5 : 9.5 + Math.random() * 5.0;
          if (Math.random() < (this.def.isElite ? 0.32 : 0.28)) {
            this.bodyRushTimer = 5.0;
            this.vfx.spawnHitSparks(this.x, this.y - 12, 0xff4d4d, 5);
            this.syncVisuals();
            return;
          }
        }

        if (dist > effectiveAttackRange * 0.84) {
          const spd = this.def.spd * 1.12 * this.slowFactor;
          const next = ctx.collision.moveCircle(
            this.x,
            this.y,
            (dx / Math.max(1, dist)) * spd * ctx.dtSec,
            (dy / Math.max(1, dist)) * spd * ctx.dtSec,
            this.radius
          );
          if (Math.hypot(next.x - this.x, next.y - this.y) > 0.15) this.isMoving = true;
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
    if (Math.abs(targetX - this.x) > 1.5) {
      this.facingLeft = targetX < this.x;
    }

    // Barrier 3 Ruin Golem Guard custom cyan rune slam & energy beam animation!
    const isRuinGolem = this.def.id === 'hollow_moss_knight' && this.scene.textures.exists('mob_ruin_golem_beam');
    if (isRuinGolem) {
      this.attackPoseKey = 'mob_ruin_golem_shield';
      this.attackPoseTimer = this.def.telegraphTime + 0.1;
    }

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
        if (this.sheetKey) {
          this.actionFrame = 3; // Attack frame!
          this.actionFrameTimer = 0.42;
        }
        if (isRuinGolem) {
          this.attackPoseKey = Math.random() < 0.55 ? 'mob_ruin_golem_beam' : 'mob_ruin_golem_slam';
          this.attackPoseTimer = 0.42;
          this.vfx.spawnWindRibbon(
            this.x,
            this.y - 16,
            this.x + Math.cos(angle) * (this.def.telegraphRadius * 1.4),
            this.y - 16 + Math.sin(angle) * (this.def.telegraphRadius * 1.4),
            0x36e8ff,
            0xcfffff,
            18,
            260
          );
          this.vfx.spawnAdditiveRing(this.x, this.y - 8, 36, 0x36e8ff, 0xffffff, 220);
        } else {
          this.vfx.spawnSporeBurst(tx, ty - 10, this.def.isElite ? 1.2 : 0.85);
          this.vfx.spawnAdditiveRing(tx, ty, this.def.telegraphRadius * 0.85, 0xff4252, 0xffad66, 220);
        }

        if (hittingTaunt) return;
        const live = ctx.getPlayerPos();
        if (!ctx.collision.hasLineOfSight(tx, ty, live.x, live.y)) return;

        const hitDist = Math.hypot(live.x - tx, live.y - ty);
        if (this.def.telegraphShape === 'circle') {
          if (hitDist <= this.def.telegraphRadius - 2) {
            ctx.onHitPlayer(this.scaledAtt);
          }
        } else if (this.def.telegraphShape === 'cone') {
          const ang = Math.atan2(live.y - ty, live.x - tx);
          const diff = Math.abs(Phaser.Math.Angle.Wrap(ang - angle));
          if (hitDist <= this.def.telegraphRadius - 2 && diff <= 0.62) {
            ctx.onHitPlayer(this.scaledAtt);
          }
        } else {
          const vx = live.x - tx;
          const vy = live.y - ty;
          const proj = vx * Math.cos(angle) + vy * Math.sin(angle);
          const perp = Math.abs(-vx * Math.sin(angle) + vy * Math.cos(angle));
          if (proj >= 0 && proj <= this.def.telegraphRadius * 1.4 && perp <= 16) {
            ctx.onHitPlayer(this.scaledAtt);
          }
        }
      }
    );
  }

  protected syncVisuals(): void {
    if (this.sheetKey) {
      // Uniform 4-frame normal monster or 6-frame Elite Boss spritesheet playback:
      // 0 = Stand | 1 = Walk 1 | 2 = Walk 2 | 3 = Attack | 4 = Skill 1 | 5 = Skill 2
      let targetFrame = 0;
      if (this.actionFrame !== null && this.actionFrameTimer > 0) {
        targetFrame = this.actionFrame;
      } else if (this.isMoving) {
        targetFrame = 1 + (Math.floor(this.animClock * 5.8) % 2);
      }
      if (this.sprite.frame.name !== String(targetFrame)) {
        this.sprite.setFrame(targetFrame);
      }

      const idleBreath = targetFrame === 0 ? Math.sin(this.animClock * 3.4) * 0.02 : 0;
      const sx = this.baseScale;
      const sy = this.baseScale * (1 + idleBreath);
      const bobY = this.isMoving && targetFrame !== 0 ? Math.abs(Math.sin(this.animClock * 11)) * 1.5 : 0;

      // Always enforce 100% solid NORMAL rendering and horizontal scaleX(-1) flip
      this.sprite.setBlendMode(Phaser.BlendModes.NORMAL);
      this.sprite.setAlpha(1);
      this.sprite.setScale(this.facingLeft ? -sx : sx, sy);
      this.sprite.setPosition(Math.round(this.x), Math.round(this.y - bobY));
      this.sprite.setDepth(this.y);
      if (this.shadow) {
        this.shadow.setPosition(Math.round(this.x - 4), Math.round(this.y + 2));
        this.shadow.setDepth(this.y - 10);
      }
    } else if (this.upgradedTextureKey) {
      // Multi-frame animations for Barrier 2 Thornweaver/Sylvan Queen & Barrier 3 Ruin/Ancient Bark Golem!
      if (
        (this.def.id === 'thornweaver_matriarch' || this.def.id === 'sylvan_matriarch') &&
        this.scene.textures.exists('boss_thornweaver_idle_1')
      ) {
        const key = this.attackPoseKey
          ? this.attackPoseKey
          : Math.floor(this.animClock * 2.4) % 2 === 0
            ? 'boss_thornweaver_idle_0'
            : 'boss_thornweaver_idle_1';
        if (this.sprite.texture.key !== key && this.scene.textures.exists(key)) {
          this.sprite.setTexture(key);
        }
      } else if (
        (this.def.id === 'hollow_moss_knight' || this.def.id === 'ancient_bark_golem') &&
        this.scene.textures.exists('mob_ruin_golem_walk')
      ) {
        const key = this.attackPoseKey
          ? this.attackPoseKey
          : Math.floor(this.animClock * 3.0) % 2 === 0
            ? 'mob_ruin_golem_idle'
            : 'mob_ruin_golem_walk';
        if (this.sprite.texture.key !== key && this.scene.textures.exists(key)) {
          this.sprite.setTexture(key);
        }
      }

      // Lively squash-and-stretch bouncy motion for Horned Moss Slime / Canopy Hopper, heavy breathing for others
      const isSlime = this.def.id === 'moss_slime' || this.def.id === 'canopy_hopper';
      const freq = isSlime ? 5.6 : 3.8;
      const wave = Math.sin(this.animClock * freq);
      const sqX = this.baseScale * (1 - wave * (isSlime ? 0.065 : 0.024));
      const sqY = this.baseScale * (1 + wave * (isSlime ? 0.075 : 0.032));
      const hopY = isSlime ? Math.max(0, wave) * 4.5 : Math.abs(wave) * 1.4;
      // Lock 100% solid normal rendering on every monster & boss sprite
      this.sprite.setBlendMode(Phaser.BlendModes.NORMAL);
      this.sprite.setAlpha(1);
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
      this.sprite.setBlendMode(Phaser.BlendModes.NORMAL);
      this.sprite.setAlpha(1);
      this.sprite.setFlipX(this.facingLeft);
      this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
      this.sprite.setDepth(this.y);
    }

    const barW = this.def.isElite ? 54 : 36;
    const barY = this.y - (this.def.isElite ? (this.isSixFrameBoss ? 86 : 64) : 54);
    this.hpBarBg.setPosition(this.x, barY);
    this.hpBarBg.setDepth(this.y + 45);
    this.hpBarFill.setPosition(this.x - barW / 2 + 1, barY);
    this.hpBarFill.width = Math.max(0, (barW - 2) * (this.hp / this.maxHp));
    this.hpBarFill.setDepth(this.y + 46);
    this.updateNameplatePosition();
  }

  public destroy(): void {
    this.alive = false;
    if (this.activeTelegraph) this.telegraphs.cancel(this.activeTelegraph);
    this.sprite.destroy();
    this.shadow?.destroy();
    this.hpBarBg.destroy();
    this.hpBarFill.destroy();
    this.nameplateBg.destroy();
    this.nameplateLvText.destroy();
    this.nameplateNameText.destroy();
  }
}
