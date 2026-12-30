import Phaser from 'phaser';
import { ITEM_BY_ID } from '../data/items';
import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';
import { VfxManager } from './VfxManager';

export interface FloorDrop {
  id: number;
  kind: 'gold' | 'item';
  amount: number;
  itemId?: string;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Image;
  age: number;
  collected: boolean;
}

/**
 * Physical Ground Loot System:
 * Defeated enemies drop coins and material items directly onto the dungeon floor.
 * They remain on the floor until Raseo walks over them (auto-pickup on contact)
 * or the Acorn Ferret pet collects them.
 */
export class LootSystem {
  private scene: Phaser.Scene;
  private vfx: VfxManager;
  public drops: FloorDrop[] = [];
  private nextId = 1;

  constructor(scene: Phaser.Scene, vfx: VfxManager) {
    this.scene = scene;
    this.vfx = vfx;
  }

  public spawnGold(x: number, y: number, amount: number): void {
    if (amount <= 0) return;
    const ox = (Math.random() - 0.5) * 28;
    const oy = (Math.random() - 0.5) * 22;
    const tx = x + ox;
    const ty = y + oy;

    const sprite = this.scene.add.image(x, y - 6, 'drop_coin');
    sprite.setDepth(ty);

    const drop: FloorDrop = {
      id: this.nextId++,
      kind: 'gold',
      amount,
      x: tx,
      y: ty,
      sprite,
      age: 0,
      collected: false,
    };
    this.drops.push(drop);

    this.scene.tweens.add({
      targets: sprite,
      x: tx,
      y: ty,
      duration: 280,
      ease: 'Bounce.easeOut',
    });
  }

  public spawnMaterial(x: number, y: number, itemId: string, count = 1): void {
    const item = ITEM_BY_ID[itemId];
    const ox = (Math.random() - 0.5) * 34;
    const oy = (Math.random() - 0.5) * 26;
    const tx = x + ox;
    const ty = y + oy;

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
      age: 0,
      collected: false,
    };
    this.drops.push(drop);

    this.scene.tweens.add({
      targets: sprite,
      x: tx,
      y: ty,
      duration: 320,
      ease: 'Bounce.easeOut',
    });
  }

  public collectDrop(drop: FloorDrop): void {
    if (drop.collected) return;
    drop.collected = true;
    drop.sprite.destroy();

    if (drop.kind === 'gold') {
      gameStore.addGold(drop.amount);
      this.vfx.spawnFloatingText(drop.x, drop.y, `+${drop.amount}g`, '#ffe066', 11);
      eventBus.emit('audio:play', 'coin');
    } else if (drop.itemId) {
      gameStore.addItem(drop.itemId, drop.amount);
      const name = ITEM_BY_ID[drop.itemId]?.name ?? drop.itemId;
      this.vfx.spawnFloatingText(drop.x, drop.y, `+${drop.amount} ${name}`, '#94ffbe', 10);
      eventBus.emit('audio:play', 'gather');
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
      // Gentle idle shimmer bob
      if (d.age > 0.34) {
        d.sprite.y = d.y + Math.sin(d.age * 5 + d.id) * 1.8;
      }
      // Contact auto-pickup when Raseo walks over the drop (after short bounce settle)
      if (d.age > 0.25) {
        const dist = Math.hypot(playerX - d.x, playerY - d.y);
        if (dist <= 22) {
          this.collectDrop(d);
          this.drops.splice(i, 1);
        }
      }
    }
  }

  public clearAll(): void {
    for (const d of this.drops) {
      d.sprite.destroy();
    }
    this.drops = [];
  }
}
