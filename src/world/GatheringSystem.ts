import Phaser from 'phaser';
import { ITEM_BY_ID } from '../data/items';
import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';
import { VfxManager } from '../combat/VfxManager';
import { InteractableManager } from './InteractableManager';

export interface GatheringNode {
  id: string;
  itemId: 'moss_herb' | 'oak_timber' | 'iron_ore' | 'emerald_shard';
  x: number;
  y: number;
  respawnSec: number;
  cooldown: number;
  sprite: Phaser.GameObjects.Image;
}

/**
 * Manages respawning woodland herbs, oak timber, iron ore, and emerald shard nodes.
 * Can be harvested by Raseo ([E] / Interact) OR automatically by Acorn Ferret!
 */
export class GatheringSystem {
  private scene: Phaser.Scene;
  private vfx: VfxManager;
  private interactables: InteractableManager;
  public nodes: GatheringNode[] = [];

  constructor(scene: Phaser.Scene, vfx: VfxManager, interactables: InteractableManager) {
    this.scene = scene;
    this.vfx = vfx;
    this.interactables = interactables;
  }

  public addNode(
    id: string,
    itemId: GatheringNode['itemId'],
    x: number,
    y: number,
    respawnSec = 26
  ): void {
    const sprite = this.scene.add.image(x, y, `node_${itemId}`);
    sprite.setOrigin(0.5, 0.78);
    sprite.setDepth(y);

    const node: GatheringNode = {
      id,
      itemId,
      x,
      y,
      respawnSec,
      cooldown: 0,
      sprite,
    };
    this.nodes.push(node);

    const itemName = ITEM_BY_ID[itemId]?.name ?? itemId;
    this.interactables.register({
      id,
      label: `Gather ${itemName}`,
      type: 'node',
      worldX: x,
      worldY: y,
      radius: 40,
      enabled: () => node.cooldown <= 0,
      onInteract: () => this.harvestNode(node),
    });
  }

  public harvestNode(node: GatheringNode): boolean {
    if (node.cooldown > 0) return false;
    node.cooldown = node.respawnSec;
    node.sprite.setAlpha(0.24);
    node.sprite.setScale(0.82);

    const rackLv = gameStore.save.campUpgrades.drying_rack ?? 0;
    const bonusChance = rackLv * 0.15;
    const qty = 1 + (Math.random() < bonusChance ? 1 : 0);

    gameStore.addItem(node.itemId, qty);
    gameStore.incrementQuest('gather_any', 1);

    const def = ITEM_BY_ID[node.itemId];
    const color = def ? Phaser.Display.Color.HexStringToColor(def.colorHex).color : 0x7eff9b;
    this.vfx.spawnHitSparks(node.x, node.y - 6, color, 8);
    this.vfx.spawnFloatingText(node.x, node.y - 12, `+${qty} ${def?.name ?? node.itemId}`, def?.colorHex ?? '#94ffbe', 10);
    eventBus.emit('audio:play', 'gather');
    return true;
  }

  public harvestNearestReady(x: number, y: number, radius: number): { x: number; y: number } | null {
    for (const n of this.nodes) {
      if (n.cooldown > 0) continue;
      if (Math.hypot(n.x - x, n.y - y) <= radius) {
        this.harvestNode(n);
        return { x: n.x, y: n.y };
      }
    }
    return null;
  }

  public update(dtSec: number): void {
    for (const n of this.nodes) {
      if (n.cooldown > 0) {
        n.cooldown = Math.max(0, n.cooldown - dtSec);
        if (n.cooldown === 0) {
          n.sprite.setAlpha(1);
          n.sprite.setScale(1);
          this.vfx.spawnAdditiveRing(n.x, n.y, 20, 0x7eff9b, 0xffffff, 240);
        }
      }
    }
  }
}
