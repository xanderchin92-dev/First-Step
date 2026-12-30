import Phaser from 'phaser';
import { PET_BY_ID } from '../data/pets';
import { PetId } from '../data/types';
import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';
import { VfxManager } from '../combat/VfxManager';
import { LootSystem } from '../combat/LootSystem';
import { CombatTarget } from '../combat/CombatSystem';

export interface PetWorldHooks {
  getEnemies: () => Array<CombatTarget & { tauntTarget?: { x: number; y: number; timer: number } }>;
  loot?: LootSystem;
  collectNearbyChestOrNode?: (x: number, y: number, radius: number) => { x: number; y: number } | null;
}

const PET_SHEET_MAP: Record<PetId, { sheet: string; row: number; scale: number; floats?: boolean }> = {
  // Pet Sheet 1
  moss_pup: { sheet: 'pets_sheet_1', row: 0, scale: 0.84 },
  dewdrop_sprite: { sheet: 'pets_sheet_1', row: 1, scale: 0.86, floats: true },
  bramble_cub: { sheet: 'pets_sheet_1', row: 2, scale: 0.88 },
  // Pet Sheet 2
  gust_owl: { sheet: 'pets_sheet_2', row: 0, scale: 0.86, floats: true },
  acorn_ferret: { sheet: 'pets_sheet_2', row: 1, scale: 0.84 },
  spark_beetle: { sheet: 'pets_sheet_2', row: 2, scale: 0.84 },
};

/**
 * Upgraded Pet Familiar Companion AI powered by Pet Sheets 1 & 2 (4 frames per pet):
 * - Frame 0: Idle
 * - Frame 1: Move / Fly
 * - Frame 2: Basic Attack / Action
 * - Frame 3: Signature Skill VFX
 * - Supports up to 2 active pets following Raseo with strict Y-sorting & soft borderless drop shadows:
 *   1) Chiu (moss_pup): Nimble white cat with quick melee paw swipes.
 *   2) Dewdrop Sprite: Floating aqua spirit; casts Dewdrop Mending (heals Raseo 18% Max HP).
 *   3) Bramble Cub: Mossy bear cub; casts Thorn Challenge (taunts nearby enemies for 4.5s).
 *   4) Gust Owl: Mint owl; casts Gale Wingburst (wind shockwave pushing nearby enemies back).
 *   5) Acorn Ferret: Ferret with acorn cap; uses Nimble Forager (dashes to collect drops, open chests, gather ore).
 *   6) Spark Beetle: Golden electric beetle; casts Voltaic Shell (stuns closest enemy 2.0s & interrupts telegraphs).
 */
export class PetEntity {
  public petId: PetId;
  public x: number;
  public y: number;
  private slotIndex: number;
  private sprite: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Image;
  private vfx: VfxManager;
  private scene: Phaser.Scene;

  private attackTimer = 0.8;
  private skillTimer = 2.5;
  private animClock = Math.random() * 4;
  private attackAnimTimer = 0;
  private skillAnimTimer = 0;
  private facingLeft = false;

  constructor(
    scene: Phaser.Scene,
    vfx: VfxManager,
    petId: PetId,
    slotIndex: number,
    startX: number,
    startY: number
  ) {
    this.scene = scene;
    this.vfx = vfx;
    this.petId = petId;
    this.slotIndex = slotIndex;
    this.x = startX;
    this.y = startY;

    // Soft borderless semi-transparent drop shadow rgba(15, 22, 38, 0.45) angled down-left
    this.shadow = scene.add.image(startX - 3, startY + 2, 'shadow_angled_soft');
    this.shadow.setScale(0.46, 0.34);
    this.shadow.setDepth(startY - 10);

    const cfg = PET_SHEET_MAP[petId];
    const hasSheet = scene.textures.exists(cfg.sheet);
    this.sprite = scene.add.sprite(
      startX,
      startY,
      hasSheet ? cfg.sheet : `pet_${petId}_0`,
      hasSheet ? cfg.row * 4 : 0
    );
    this.sprite.setOrigin(0.5, 0.9);
    this.sprite.setScale(hasSheet ? cfg.scale : 1);
    this.sprite.setDepth(startY);
  }

  public update(
    dtSec: number,
    playerX: number,
    playerY: number,
    hooks: PetWorldHooks
  ): void {
    if (!this.sprite || !this.sprite.active || !this.sprite.scene) return;
    const def = PET_BY_ID[this.petId];
    const cfg = PET_SHEET_MAP[this.petId];

    this.animClock += dtSec;
    this.attackTimer = Math.max(0, this.attackTimer - dtSec);
    this.skillTimer = Math.max(0, this.skillTimer - dtSec);
    this.attackAnimTimer = Math.max(0, this.attackAnimTimer - dtSec);
    this.skillAnimTimer = Math.max(0, this.skillAnimTimer - dtSec);

    const enemies = hooks.getEnemies().filter((e) => e.alive && !e.isDummy);
    const nearestEnemy = this.findNearest(enemies, playerX, playerY, 175);

    // Default follow position around Raseo
    const sideAngle = this.slotIndex === 0 ? 2.4 : 0.75;
    let targetX = playerX + Math.cos(sideAngle) * 30;
    let targetY = playerY + Math.sin(sideAngle) * 24;
    let moveSpeed = 132;

    // Acorn Ferret: Nimble Forager — dashes to collect floor drops, open chests, and mine/gather ore
    if (this.petId === 'acorn_ferret') {
      // Also pull nearby floor drops smoothly toward Acorn Ferret!
      hooks.loot?.pullToward(this.x, this.y, dtSec, 80);

      const drop = this.findNearestDrop(hooks.loot, playerX, playerY, 210);
      if (drop) {
        targetX = drop.x;
        targetY = drop.y;
        moveSpeed = 215;
        if (Math.hypot(this.x - drop.x, this.y - drop.y) <= 22) {
          hooks.loot?.collectDrop(drop);
          this.skillAnimTimer = 0.45;
          this.vfx.spawnHitSparks(this.x, this.y - 6, 0xffe066, 5);
        }
      } else if (this.skillTimer <= 0 && hooks.collectNearbyChestOrNode) {
        const collectedPos = hooks.collectNearbyChestOrNode(playerX, playerY, 165);
        if (collectedPos) {
          this.vfx.spawnWindRibbon(this.x, this.y - 6, collectedPos.x, collectedPos.y - 6, 0xf5b85b, 0xfff0b3, 10, 220);
          this.x = collectedPos.x;
          this.y = collectedPos.y;
          this.skillAnimTimer = 0.55;
          this.skillTimer = def.skillCooldown ?? 1.6;
        }
      }
    } else if (nearestEnemy && def.attackType === 'melee') {
      const dToEnemy = Math.hypot(nearestEnemy.x - this.x, nearestEnemy.y - this.y);
      if (dToEnemy > 26) {
        targetX = nearestEnemy.x;
        targetY = nearestEnemy.y;
        moveSpeed = 140;
      }
    }

    // Smooth movement toward target
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.hypot(dx, dy);
    const isMoving = dist > 4;
    if (isMoving) {
      const step = Math.min(dist, moveSpeed * dtSec);
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      if (Math.abs(dx) > 1.5) this.facingLeft = dx < 0;
    }

    // Snap back if player dashed far away
    if (Math.hypot(playerX - this.x, playerY - this.y) > 250) {
      this.x = playerX + (this.slotIndex === 0 ? -24 : 24);
      this.y = playerY + 12;
    }

    // Basic auto-attack (melee or ranged)
    if (nearestEnemy && this.attackTimer <= 0) {
      const distToMob = Math.hypot(nearestEnemy.x - this.x, nearestEnemy.y - this.y);
      const maxRange = def.attackType === 'ranged' ? 150 : 40;
      if (distToMob <= maxRange) {
        const stats = gameStore.getStats();
        const dmg = Math.max(1, Math.round(stats.att * def.attackDamageRatio));
        this.attackTimer = def.attackCooldown;
        this.attackAnimTimer = 0.36;
        if (Math.abs(nearestEnemy.x - this.x) > 2) {
          this.facingLeft = nearestEnemy.x < this.x;
        }

        if (def.attackType === 'ranged') {
          const color = Phaser.Display.Color.HexStringToColor(def.accentHex).color;
          this.vfx.spawnHomingBolt(
            this.x,
            this.y - 10,
            () => ({ x: nearestEnemy.x, y: nearestEnemy.y - 8 }),
            color,
            0xffffff,
            230,
            () => {
              if (nearestEnemy.alive) {
                nearestEnemy.takeDamage(dmg, false, 0, 0);
              }
            }
          );
        } else {
          nearestEnemy.takeDamage(dmg, false, 0, 0);
          this.vfx.spawnHitSparks(nearestEnemy.x, nearestEnemy.y - 8, 0xfff0b3, 5);
        }
      }
    }

    // Signature Pet Skill (Chiu uses paw swipe Frame 3 during attack, others have unique signature skills!)
    if (def.skillCooldown && this.skillTimer <= 0) {
      this.tryUniqueSkill(playerX, playerY, enemies);
    }

    if (!this.sprite || !this.sprite.active || !this.sprite.scene) return;

    const hasSheet = this.scene.textures.exists(cfg.sheet);
    const hoverOffset = cfg.floats ? Math.sin(this.animClock * 4.2) * 3.5 + 4 : isMoving ? Math.abs(Math.sin(this.animClock * 10)) * 2 : 0;

    if (hasSheet) {
      const rowBase = cfg.row * 4;
      let frameOffset = 0;
      if (this.skillAnimTimer > 0) {
        frameOffset = 3; // Frame 4: Signature Skill VFX!
      } else if (this.attackAnimTimer > 0) {
        // Chiu (white cat) transitions Frame 3 -> Frame 4 paw-swipe slash cleanly!
        frameOffset = this.petId === 'moss_pup' && this.attackAnimTimer < 0.2 ? 3 : 2;
      } else if (isMoving) {
        frameOffset = Math.floor(this.animClock * 7) % 2; // Alternating Idle/Move stride or wing flap
      } else {
        frameOffset = 0; // Frame 1: Idle
      }

      const breatheY = cfg.scale * (1 + Math.sin(this.animClock * 3.4) * 0.02);
      this.sprite.setTexture(cfg.sheet, rowBase + frameOffset);
      this.sprite.setFlipX(false);
      this.sprite.setScale(this.facingLeft ? -cfg.scale : cfg.scale, breatheY);
    } else {
      const frame = Math.floor(this.animClock * 4.5) % 2;
      this.sprite.setTexture(`pet_${this.petId}_${frame}`);
      this.sprite.setFlipX(this.facingLeft);
    }

    this.sprite.setPosition(Math.round(this.x), Math.round(this.y - hoverOffset));
    this.sprite.setDepth(this.y);
    this.shadow.setPosition(Math.round(this.x - 3), Math.round(this.y + 2));
    this.shadow.setDepth(this.y - 10);
  }

  private tryUniqueSkill(
    playerX: number,
    playerY: number,
    enemies: Array<CombatTarget & { tauntTarget?: { x: number; y: number; timer: number } }>
  ): void {
    const def = PET_BY_ID[this.petId];

    if (this.petId === 'dewdrop_sprite') {
      const stats = gameStore.getStats();
      if (gameStore.hud.hp < stats.maxHp * 0.92) {
        const heal = Math.round(stats.maxHp * 0.18);
        gameStore.hud.hp = Math.min(stats.maxHp, gameStore.hud.hp + heal);
        this.skillAnimTimer = 0.7;
        this.vfx.spawnAdditiveRing(playerX, playerY - 6, 38, 0x5ee3ff, 0x9effc8, 360);
        this.vfx.spawnFloatingText(playerX, playerY - 20, `+${heal} HP`, '#7effd4', 11);
        eventBus.emit('audio:play', 'potion');
        this.skillTimer = def.skillCooldown!;
      }
    } else if (this.petId === 'bramble_cub') {
      const nearby = enemies.filter((e) => Math.hypot(e.x - this.x, e.y - this.y) <= 130);
      if (nearby.length > 0) {
        this.skillAnimTimer = 0.75;
        this.vfx.spawnAdditiveRing(this.x, this.y - 4, 78, 0xe89b4a, 0xffe485, 360);
        this.vfx.spawnFloatingText(this.x, this.y - 18, 'THORN TAUNT!', '#ffd573', 10);
        for (const e of nearby) {
          e.tauntTarget = { x: this.x, y: this.y, timer: 4.5 };
        }
        this.skillTimer = def.skillCooldown!;
      }
    } else if (this.petId === 'gust_owl') {
      const nearby = enemies.filter((e) => Math.hypot(e.x - playerX, e.y - playerY) <= 105);
      if (nearby.length > 0) {
        this.skillAnimTimer = 0.65;
        this.vfx.spawnAdditiveRing(playerX, playerY - 6, 92, 0x7effd4, 0xffffff, 320);
        this.vfx.spawnFloatingText(this.x, this.y - 18, 'GALE WINGBURST!', '#b5ffea', 10);
        for (const e of nearby) {
          const dx = e.x - playerX;
          const dy = e.y - playerY;
          const d = Math.max(1, Math.hypot(dx, dy));
          e.takeDamage(2, false, (dx / d) * 66, (dy / d) * 66);
        }
        this.skillTimer = def.skillCooldown!;
      }
    } else if (this.petId === 'spark_beetle') {
      const target = this.findNearest(enemies, playerX, playerY, 138);
      if (target && target.applyStun) {
        this.skillAnimTimer = 0.7;
        this.vfx.spawnWindRibbon(this.x, this.y - 6, target.x, target.y - 8, 0xffe159, 0xffffff, 12, 240);
        this.vfx.spawnAdditiveRing(target.x, target.y - 6, 36, 0xffe159, 0xffffff, 280);
        this.vfx.spawnFloatingText(target.x, target.y - 20, 'VOLTAIC STUN!', '#ffe866', 11);
        target.applyStun(2.0);
        this.skillTimer = def.skillCooldown!;
      }
    }
  }

  private findNearest<T extends { x: number; y: number }>(
    list: T[],
    ox: number,
    oy: number,
    maxDist: number
  ): T | null {
    let best: T | null = null;
    let bestDist = maxDist;
    for (const item of list) {
      const d = Math.hypot(item.x - ox, item.y - oy);
      if (d < bestDist) {
        bestDist = d;
        best = item;
      }
    }
    return best;
  }

  private findNearestDrop(loot: LootSystem | undefined, ox: number, oy: number, maxDist: number) {
    if (!loot) return null;
    let best = null;
    let bestDist = maxDist;
    for (const d of loot.drops) {
      if (d.collected || d.age < 0.25) continue;
      const dist = Math.hypot(d.x - ox, d.y - oy);
      if (dist < bestDist) {
        bestDist = dist;
        best = d;
      }
    }
    return best;
  }

  public destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
  }
}
