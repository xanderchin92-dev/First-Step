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

/**
 * Pet Familiar Companion AI:
 * - Up to 2 active pets accompany Raseo at once.
 * - Slow auto-attack (melee or ranged) + at most ONE unique skill per pet:
 *   1) Moss Pup: slow melee bite, NO special skill.
 *   2) Dewdrop Sprite: heals Raseo 18% Max HP periodically.
 *   3) Bramble Cub: taunts nearby enemies to target cub for 4.5s.
 *   4) Gust Owl: wind burst pushing nearby enemies away.
 *   5) Acorn Ferret: dashes to collect floor drops, open chests, and mine/gather ore near Raseo.
 *   6) Spark Beetle: stuns closest enemy for 2.0s, interrupting telegraphs.
 */
export class PetEntity {
  public petId: PetId;
  public x: number;
  public y: number;
  private slotIndex: number;
  private sprite: Phaser.GameObjects.Image;
  private vfx: VfxManager;
  private scene: Phaser.Scene;

  private attackTimer = 0.8;
  private skillTimer = 2.5;
  private animClock = 0;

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

    this.sprite = scene.add.image(startX, startY, `pet_${petId}_0`);
    this.sprite.setOrigin(0.5, 0.78);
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
    this.animClock += dtSec;
    this.attackTimer = Math.max(0, this.attackTimer - dtSec);
    this.skillTimer = Math.max(0, this.skillTimer - dtSec);

    const enemies = hooks.getEnemies().filter((e) => e.alive);
    const nearestEnemy = this.findNearest(enemies, playerX, playerY, 170);

    // Default follow position around Raseo
    const sideAngle = this.slotIndex === 0 ? 2.4 : 0.75;
    let targetX = playerX + Math.cos(sideAngle) * 28;
    let targetY = playerY + Math.sin(sideAngle) * 24;
    let moveSpeed = 128;

    // Acorn Ferret: prioritize dashing to floor drops, chests, and gathering veins near Raseo
    if (this.petId === 'acorn_ferret') {
      const drop = this.findNearestDrop(hooks.loot, playerX, playerY, 185);
      if (drop) {
        targetX = drop.x;
        targetY = drop.y;
        moveSpeed = 205;
        if (Math.hypot(this.x - drop.x, this.y - drop.y) <= 18) {
          hooks.loot?.collectDrop(drop);
          this.vfx.spawnHitSparks(this.x, this.y - 4, 0xffe066, 5);
        }
      } else if (this.skillTimer <= 0 && hooks.collectNearbyChestOrNode) {
        const collectedPos = hooks.collectNearbyChestOrNode(playerX, playerY, 155);
        if (collectedPos) {
          this.vfx.spawnWindRibbon(this.x, this.y, collectedPos.x, collectedPos.y, 0xf5b85b, 0xfff0b3, 10, 220);
          this.x = collectedPos.x;
          this.y = collectedPos.y;
          this.skillTimer = def.skillCooldown ?? 1.6;
        }
      }
    } else if (nearestEnemy && def.attackType === 'melee') {
      // Melee pets step up to bite/strike nearby enemies
      const dToEnemy = Math.hypot(nearestEnemy.x - this.x, nearestEnemy.y - this.y);
      if (dToEnemy > 24) {
        targetX = nearestEnemy.x;
        targetY = nearestEnemy.y;
        moveSpeed = 136;
      }
    }

    // Smooth movement toward target
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 3) {
      const step = Math.min(dist, moveSpeed * dtSec);
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      if (Math.abs(dx) > 1.5) this.sprite.setFlipX(dx < 0);
    }

    // Snap back if player dashed far away
    if (Math.hypot(playerX - this.x, playerY - this.y) > 250) {
      this.x = playerX + (this.slotIndex === 0 ? -24 : 24);
      this.y = playerY + 12;
    }

    // Slow auto-attack
    if (nearestEnemy && this.attackTimer <= 0) {
      const distToMob = Math.hypot(nearestEnemy.x - this.x, nearestEnemy.y - this.y);
      const maxRange = def.attackType === 'ranged' ? 145 : 38;
      if (distToMob <= maxRange) {
        const stats = gameStore.getStats();
        const dmg = Math.max(1, Math.round(stats.att * def.attackDamageRatio));
        this.attackTimer = def.attackCooldown;

        if (def.attackType === 'ranged') {
          const color = Phaser.Display.Color.HexStringToColor(def.accentHex).color;
          this.vfx.spawnHomingBolt(
            this.x,
            this.y - 6,
            () => ({ x: nearestEnemy.x, y: nearestEnemy.y }),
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
          this.vfx.spawnHitSparks(nearestEnemy.x, nearestEnemy.y - 4, 0xfff0b3, 4);
        }
      }
    }

    // Unique Pet Skill (Moss Pup has NO special skill)
    if (def.skillCooldown && this.skillTimer <= 0) {
      this.tryUniqueSkill(playerX, playerY, enemies);
    }

    if (!this.sprite || !this.sprite.active || !this.sprite.scene) return;
    const frame = Math.floor(this.animClock * 4.5) % 2;
    this.sprite.setTexture(`pet_${this.petId}_${frame}`);
    this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
    this.sprite.setDepth(this.y);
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
        this.vfx.spawnAdditiveRing(playerX, playerY, 38, 0x5ee3ff, 0x9effc8, 340);
        this.vfx.spawnFloatingText(playerX, playerY - 18, `+${heal} HP`, '#7effd4', 11);
        eventBus.emit('audio:play', 'potion');
        this.skillTimer = def.skillCooldown!;
      }
    } else if (this.petId === 'bramble_cub') {
      const nearby = enemies.filter((e) => Math.hypot(e.x - this.x, e.y - this.y) <= 120);
      if (nearby.length > 0) {
        this.vfx.spawnAdditiveRing(this.x, this.y, 76, 0xe89b4a, 0xffe485, 340);
        this.vfx.spawnFloatingText(this.x, this.y - 16, 'TAUNT!', '#ffd573', 10);
        for (const e of nearby) {
          e.tauntTarget = { x: this.x, y: this.y, timer: 4.5 };
        }
        this.skillTimer = def.skillCooldown!;
      }
    } else if (this.petId === 'gust_owl') {
      const nearby = enemies.filter((e) => Math.hypot(e.x - playerX, e.y - playerY) <= 95);
      if (nearby.length > 0) {
        this.vfx.spawnAdditiveRing(playerX, playerY, 88, 0x7effd4, 0xffffff, 300);
        this.vfx.spawnFloatingText(this.x, this.y - 16, 'GUST!', '#b5ffea', 10);
        for (const e of nearby) {
          const dx = e.x - playerX;
          const dy = e.y - playerY;
          const d = Math.max(1, Math.hypot(dx, dy));
          e.takeDamage(2, false, (dx / d) * 62, (dy / d) * 62);
        }
        this.skillTimer = def.skillCooldown!;
      }
    } else if (this.petId === 'spark_beetle') {
      const target = this.findNearest(enemies, playerX, playerY, 130);
      if (target && target.applyStun) {
        this.vfx.spawnWindRibbon(this.x, this.y, target.x, target.y, 0xffe159, 0xffffff, 12, 240);
        this.vfx.spawnAdditiveRing(target.x, target.y, 32, 0xffe159, 0xffffff, 260);
        this.vfx.spawnFloatingText(target.x, target.y - 18, 'STUN!', '#ffe866', 11);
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
  }
}
