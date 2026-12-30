import Phaser from 'phaser';
import { ITEM_BY_ID } from '../data/items';
import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';
import { CollisionSystem } from '../engine/CollisionSystem';
import { VfxManager } from './VfxManager';

export interface FloorDrop {
  id: number;
  kind: 'gold' | 'item' | 'mana';
  amount: number;
  itemId?: string;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Image;
  shadow?: Phaser.GameObjects.Image;
  age: number;
  collected: boolean;
}

/**
 * Physical Ground Loot System with Walkable Floor Clamping & Smooth 2.5-Tile Loot Magnet:
 * - Clamps every gold, mana orb, and material drop strictly onto valid walkable floor tiles
 *   (at least ~1 tile away from walls, chasms, and solid pillars) so loot is NEVER unreachable.
 * - Smoothly pulls drops within 2.5 tiles (80px) toward Raseo or Acorn Ferret.
 */
export class LootSystem {
  private scene: Phaser.Scene;
  private vfx: VfxManager;
  private collision?: CollisionSystem;
  public drops: FloorDrop[] = [];
  private nextId = 1;

  constructor(scene: Phaser.Scene, vfx: VfxManager, collision?: CollisionSystem) {
    this.scene = scene;
    this.vfx = vfx;
    this.collision = collision;
  }

  private clampDropPos(x: number, y: number): { x: number; y: number } {
    if (!this.collision) return { x, y };
    // Keep drops at least 26px (~1 tile clearance from tile edge) away from walls/chasms/pillars
    return this.collision.findNearestWalkable(x, y, 26);
  }

  public spawnGold(x: number, y: number, amount: number, instant = false): void {
    if (amount <= 0) return;
    const ox = instant ? 0 : (Math.random() - 0.5) * 26;
    const oy = instant ? 0 : (Math.random() - 0.5) * 20;
    const safe = this.clampDropPos(x + ox, y + oy);
    const tx = safe.x;
    const ty = safe.y;

    const hasPile = this.scene.textures.exists('world_obj_coin_pile');
    const shadow = this.scene.add.image(tx - 2, ty + 2, 'shadow_angled_soft');
    shadow.setScale(0.36, 0.24);
    shadow.setDepth(ty - 6);

    const sprite = this.scene.add.image(
      instant ? tx : x,
      instant ? ty : y - 6,
      hasPile ? 'world_obj_coin_pile' : 'drop_coin'
    );
    sprite.setScale(hasPile ? 0.68 : 1);
    sprite.setDepth(ty);

    const drop: FloorDrop = {
      id: this.nextId++,
      kind: 'gold',
      amount,
      x: tx,
      y: ty,
      sprite,
      shadow,
      age: instant ? 0.4 : 0,
      collected: false,
    };
    this.drops.push(drop);

    if (!instant) {
      this.scene.tweens.add({
        targets: sprite,
        x: tx,
        y: ty,
        duration: 260,
        ease: 'Bounce.easeOut',
      });
    }
  }

  public spawnManaOrb(x: number, y: number, amount = 4, instant = false): void {
    const ox = instant ? 0 : (Math.random() - 0.5) * 24;
    const oy = instant ? 0 : (Math.random() - 0.5) * 18;
    const safe = this.clampDropPos(x + ox, y + oy);
    const tx = safe.x;
    const ty = safe.y;

    const hasOrb = this.scene.textures.exists('world_obj_mana_orb');
    const shadow = this.scene.add.image(tx - 2, ty + 3, 'shadow_angled_soft');
    shadow.setScale(0.32, 0.22);
    shadow.setDepth(ty - 6);

    const sprite = this.scene.add.image(
      instant ? tx : x,
      instant ? ty : y - 8,
      hasOrb ? 'world_obj_mana_orb' : 'drop_material'
    );
    if (hasOrb) {
      sprite.setScale(0.76);
      sprite.setBlendMode(Phaser.BlendModes.ADD);
    } else {
      sprite.setTint(0x4be6ff);
    }
    sprite.setDepth(ty + 2);

    const drop: FloorDrop = {
      id: this.nextId++,
      kind: 'mana',
      amount,
      x: tx,
      y: ty,
      sprite,
      shadow,
      age: instant ? 0.4 : 0,
      collected: false,
    };
    this.drops.push(drop);

    if (!instant) {
      this.scene.tweens.add({
        targets: sprite,
        x: tx,
        y: ty,
        duration: 280,
        ease: 'Bounce.easeOut',
      });
    }
  }

  public spawnMaterial(x: number, y: number, itemId: string, count = 1): void {
    const item = ITEM_BY_ID[itemId];
    const ox = (Math.random() - 0.5) * 30;
    const oy = (Math.random() - 0.5) * 24;
    const safe = this.clampDropPos(x + ox, y + oy);
    const tx = safe.x;
    const ty = safe.y;

    const shadow = this.scene.add.image(tx - 2, ty + 2, 'shadow_angled_soft');
    shadow.setScale(0.3, 0.2);
    shadow.setDepth(ty - 6);

    const sprite = this.scene.add.image(x, y - 8, 'drop_material');
    if (item) {
      sprite.setTint(Phaser.Display.Color.HexStringToColor(item.colorHex).color);
    }
    sprite.setDepth(ty);

    const drop: FloorDrop = {
      id: this.nextId++,
      kind: 'item',
      amount: count,
      itemId,
      x: tx,
      y: ty,
      sprite,
      shadow,
      age: 0,
      collected: false,
    };
    this.drops.push(drop);

    this.scene.tweens.add({
      targets: sprite,
      x: tx,
      y: ty,
      duration: 300,
      ease: 'Bounce.easeOut',
    });
  }

  public collectDrop(drop: FloorDrop): void {
    if (drop.collected) return;
    drop.collected = true;
    drop.sprite.destroy();
    drop.shadow?.destroy();

    if (drop.kind === 'gold') {
      gameStore.addGold(drop.amount);
      this.vfx.spawnHitSparks(drop.x, drop.y - 6, 0xffe066, 4);
      this.vfx.spawnFloatingText(drop.x, drop.y, `+${drop.amount}g`, '#ffe066', 11);
      eventBus.emit('audio:play', 'coin');
    } else if (drop.kind === 'mana') {
      const stats = gameStore.getStats();
      gameStore.hud.mp = Math.min(stats.maxMp, gameStore.hud.mp + drop.amount);
      this.vfx.spawnAdditiveRing(drop.x, drop.y, 24, 0x45e2ff, 0xc7ffff, 220);
      this.vfx.spawnFloatingText(drop.x, drop.y, `+${drop.amount} MP`, '#7ef5ff', 10);
      eventBus.emit('audio:play', 'potion');
    } else if (drop.itemId) {
      gameStore.addItem(drop.itemId, drop.amount);
      const name = ITEM_BY_ID[drop.itemId]?.name ?? drop.itemId;
      this.vfx.spawnFloatingText(drop.x, drop.y, `+${drop.amount} ${name}`, '#94ffbe', 10);
      eventBus.emit('audio:play', 'gather');
    }
  }

  /**
   * Smooth Loot Magnet: pulls drops within `magnetRadius` (2.5 tiles = 80px) smoothly toward collector.
   */
  public pullToward(
    collectorX: number,
    collectorY: number,
    dtSec: number,
    magnetRadius = 80
  ): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (d.collected || d.age < 0.25) continue;
      const dx = collectorX - d.x;
      const dy = collectorY - d.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= magnetRadius && dist > 1) {
        // Smooth accelerating magnetic pull so loot glides cleanly into Raseo / Acorn Ferret
        const pullSpeed = 165 + (1 - dist / magnetRadius) * 260;
        const step = Math.min(dist, pullSpeed * dtSec);
        d.x += (dx / dist) * step;
        d.y += (dy / dist) * step;
        d.sprite.setPosition(d.x, d.y);
        d.sprite.setDepth(d.y);
        if (d.shadow) {
          d.shadow.setPosition(d.x - 2, d.y + 2);
          d.shadow.setDepth(d.y - 6);
        }
      }
      if (Math.hypot(collectorX - d.x, collectorY - d.y) <= 22) {
        this.collectDrop(d);
        this.drops.splice(i, 1);
      }
    }
  }

  public update(dtSec: number, playerX: number, playerY: number): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (d.collected) {
        this.drops.splice(i, 1);
        continue;
      }
      d.age += dtSec;
      // Gentle idle shimmer bob before magnet pull
      if (d.age > 0.34) {
        d.sprite.y = d.y + Math.sin(d.age * 5 + d.id) * 1.6;
      }
    }

    // 2.5-tile (80px) smooth Loot Magnet toward Raseo!
    this.pullToward(playerX, playerY, dtSec, 80);
  }

  public clearAll(): void {
    for (const d of this.drops) {
      d.sprite.destroy();
      d.shadow?.destroy();
    }
    this.drops = [];
  }
}
