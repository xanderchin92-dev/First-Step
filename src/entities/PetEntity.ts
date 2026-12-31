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
  collision?: import('../engine/CollisionSystem').CollisionSystem;
  collectNearbyChestOrNode?: (x: number, y: number, radius: number) => { x: number; y: number } | null;
}

const PET_SHEET_MAP: Record<PetId, { sheet: string; scale: number; floats?: boolean }> = {
  // 6 Individual 10-Frame (2x5) Pet Familiar Sheets — compact supportive companion proportions
  moss_pup: { sheet: 'pet_sheet_moss_pup', scale: 0.58 },
  dewdrop_sprite: { sheet: 'pet_sheet_dewdrop_sprite', scale: 0.58, floats: true },
  bramble_cub: { sheet: 'pet_sheet_bramble_cub', scale: 0.62 },
  gust_owl: { sheet: 'pet_sheet_gust_owl', scale: 0.6, floats: true },
  acorn_ferret: { sheet: 'pet_sheet_acorn_ferret', scale: 0.58 },
  spark_beetle: { sheet: 'pet_sheet_spark_beetle', scale: 0.58 },
};

/**
 * Upgraded Pet Familiar Companion AI powered by 6 individual 10-frame (2x5) Pet Sheets:
 * - Frames 1-2 (indices 0..1): Idle animation
 * - Frames 3-6 (indices 2..5): 4-frame Run / Fly cycle
 * - Frames 7-8 (indices 6..7): 2-frame Basic Attack / Action
 * - Frames 9-10 (indices 8..9): 2-frame Signature Skill + VFX
 * - Supports up to 2 active pets following Raseo with strict Y-sorting & soft borderless drop shadows.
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
  private attackAnimDuration = 0.4;
  private skillAnimTimer = 0;
  private skillAnimDuration = 0.7;
  private facingLeft = false;

  // Lively small-area combat strafing / flanking state (pets roam & dart in rather than sticking on monster's face!)
  private skirmishAngle = Math.random() * Math.PI * 2;
  private skirmishDir = Math.random() < 0.5 ? 1 : -1;
  private skirmishShiftTimer = 0.6 + Math.random() * 1.0;
  private skirmishRadiusJitter = 0;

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

    // Soft borderless semi-transparent drop shadow scaled to compact pet size
    this.shadow = scene.add.image(startX - 2, startY + 2, 'shadow_angled_soft');
    this.shadow.setScale(0.32, 0.24);
    this.shadow.setDepth(startY - 10);

    const cfg = PET_SHEET_MAP[petId];
    const hasSheet = scene.textures.exists(cfg.sheet);
    this.sprite = scene.add.sprite(
      startX,
      startY,
      hasSheet ? cfg.sheet : `pet_${petId}_0`,
      0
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

    // Update lively small-area combat roam/strafe angle
    this.skirmishShiftTimer -= dtSec;
    if (this.skirmishShiftTimer <= 0) {
      this.skirmishShiftTimer = 1.0 + Math.random() * 0.9;
      if (Math.random() < 0.45) this.skirmishDir *= -1;
      this.skirmishAngle += this.skirmishDir * (0.65 + Math.random() * 0.85);
      this.skirmishRadiusJitter = (Math.random() - 0.5) * 14;
    } else if (nearestEnemy) {
      this.skirmishAngle += this.skirmishDir * dtSec * 0.95;
    }

    // Default follow position around Raseo (gentle organic idle sway)
    const sideAngle = this.slotIndex === 0 ? 2.4 : 0.75;
    let targetX = playerX + Math.cos(sideAngle + Math.sin(this.animClock * 0.7) * 0.25) * 32;
    let targetY = playerY + Math.sin(sideAngle + Math.sin(this.animClock * 0.7) * 0.25) * 24;
    let moveSpeed = 132;

    // Acorn Ferret: Nimble Forager — dashes to collect floor drops, open chests, and mine/gather ore
    let isFetchingLoot = false;
    if (this.petId === 'acorn_ferret') {
      // Also pull nearby floor drops smoothly toward Acorn Ferret!
      hooks.loot?.pullToward(this.x, this.y, dtSec, 80);

      const drop = this.findNearestDrop(hooks.loot, playerX, playerY, 210);
      if (drop) {
        isFetchingLoot = true;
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
          isFetchingLoot = true;
          this.vfx.spawnWindRibbon(this.x, this.y - 6, collectedPos.x, collectedPos.y - 6, 0xf5b85b, 0xfff0b3, 10, 220);
          this.x = collectedPos.x;
          this.y = collectedPos.y;
          this.skillAnimTimer = 0.55;
          this.skillTimer = def.skillCooldown ?? 1.6;
        }
      }
    }

    // Lively Combat Engagement AI: roam/strafe around a small area and dart in for hits (never stick motionless on monster's face!)
    if (!isFetchingLoot && nearestEnemy) {
      const slotOffset = this.slotIndex === 0 ? 0 : Math.PI * 0.85;
      const orbitAng = this.skirmishAngle + slotOffset;

      if (def.attackType === 'melee') {
        const readyToDartIn = this.attackTimer <= 0.48 || this.attackAnimTimer > 0;
        // Dart to a clean flanking spot (enemy.radius + 14px) when striking, then circle back to 52px skirmish ring!
        const desiredRadius = readyToDartIn
          ? Math.max(28, nearestEnemy.radius + 14)
          : Math.max(46, nearestEnemy.radius + 36) + this.skirmishRadiusJitter;
        targetX = nearestEnemy.x + Math.cos(orbitAng) * desiredRadius;
        targetY = nearestEnemy.y + Math.sin(orbitAng) * (desiredRadius * 0.78);
        moveSpeed = readyToDartIn ? 168 : 112;
      } else {
        // Ranged pets weave & strafe in a graceful mid-range skirmish arc around the engaged target
        const desiredRadius = 76 + this.skirmishRadiusJitter;
        const midX = nearestEnemy.x * 0.65 + playerX * 0.35;
        const midY = nearestEnemy.y * 0.65 + playerY * 0.35;
        targetX = midX + Math.cos(orbitAng) * desiredRadius;
        targetY = midY + Math.sin(orbitAng) * (desiredRadius * 0.76);
        moveSpeed = 108;
      }
    }

    // Smooth movement toward target (respecting floating-island walkable boundaries when collision is provided!)
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.hypot(dx, dy);
    const isMoving = dist > 4;
    if (isMoving) {
      const step = Math.min(dist, moveSpeed * dtSec);
      const sx = (dx / dist) * step;
      const sy = (dy / dist) * step;
      if (hooks.collision) {
        const next = hooks.collision.moveCircle(this.x, this.y, sx, sy, 8);
        this.x = next.x;
        this.y = next.y;
      } else {
        this.x += sx;
        this.y += sy;
      }
      if (Math.abs(dx) > 1.5) this.facingLeft = dx < 0;
    }

    // Snap back onto walkable terrain near Raseo if player dashed far away
    if (Math.hypot(playerX - this.x, playerY - this.y) > 220) {
      const snapX = playerX + (this.slotIndex === 0 ? -18 : 18);
      const snapY = playerY + 10;
      if (hooks.collision) {
        const safe = hooks.collision.findNearestWalkable(snapX, snapY, 8);
        this.x = safe.x;
        this.y = safe.y;
      } else {
        this.x = snapX;
        this.y = snapY;
      }
    }

    // Basic auto-attack (melee or ranged)
    if (nearestEnemy && this.attackTimer <= 0) {
      const distToMob = Math.hypot(nearestEnemy.x - this.x, nearestEnemy.y - this.y);
      const maxRange = def.attackType === 'ranged' ? 160 : Math.max(44, nearestEnemy.radius + 28);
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
      let frameIdx = 0;
      if (this.skillAnimTimer > 0) {
        // Frames 9-10 (indices 8..9): 2-frame Signature Skill + glowing VFX!
        const prog = 1 - this.skillAnimTimer / Math.max(0.01, this.skillAnimDuration);
        frameIdx = prog < 0.42 ? 8 : 9;
      } else if (this.attackAnimTimer > 0) {
        // Frames 7-8 (indices 6..7): 2-frame Basic Attack / Action!
        // Chiu (white cat) also showcases its nimble cyan paw-slash flourish on Frames 9-10 for crit-like flair!
        const prog = 1 - this.attackAnimTimer / Math.max(0.01, this.attackAnimDuration);
        if (this.petId === 'moss_pup') {
          frameIdx = prog < 0.35 ? 6 : prog < 0.7 ? 7 : 9;
        } else {
          frameIdx = prog < 0.45 ? 6 : 7;
        }
      } else if (isMoving) {
        // Frames 3-6 (indices 2..5): Smooth 4-frame Run / Fly cycle (~9 FPS)
        frameIdx = 2 + (Math.floor(this.animClock * 9) % 4);
      } else {
        // Frames 1-2 (indices 0..1): Gentle 2-frame Idle animation (~2.5 FPS)
        frameIdx = Math.floor(this.animClock * 2.5) % 2;
      }

      const breatheY = cfg.scale * (1 + Math.sin(this.animClock * 3.4) * 0.02);
      this.sprite.setTexture(cfg.sheet, frameIdx);
      this.sprite.setFlipX(false);
      this.sprite.setScale(this.facingLeft ? -cfg.scale : cfg.scale, breatheY);
    } else {
      const frame = Math.floor(this.animClock * 4.5) % 2;
      this.sprite.setTexture(`pet_${this.petId}_${frame}`);
      this.sprite.setFlipX(this.facingLeft);
    }

    // Lock 100% solid normal rendering on active pets every frame (never leak alpha or additive blend!)
    this.sprite.setBlendMode(Phaser.BlendModes.NORMAL);
    this.sprite.setAlpha(1);
    this.sprite.setPosition(Math.round(this.x), Math.round(this.y - hoverOffset));
    this.sprite.setDepth(this.y);
    this.shadow.setBlendMode(Phaser.BlendModes.NORMAL);
    this.shadow.setAlpha(1);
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
