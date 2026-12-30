import Phaser from 'phaser';
import { ActiveInteractable } from '../data/types';
import { gameStore } from '../state/GameStore';

export interface WorldInteractable extends ActiveInteractable {
  radius: number;
  enabled: () => boolean;
  onInteract: () => void;
}

/**
 * Tracks nearby NPCs, gathering nodes, chests, portals, and props.
 * Displays a crisp floating `[E]` target badge directly on the closest object in world space,
 * and syncs `nearbyInteractable` to GameStore for the Mobile/Tablet Interact button.
 */
export class InteractableManager {
  private scene: Phaser.Scene;
  private items: WorldInteractable[] = [];
  private active: WorldInteractable | null = null;

  private badgeContainer: Phaser.GameObjects.Container;
  private badgeBg: Phaser.GameObjects.Graphics;
  private badgeKeyText: Phaser.GameObjects.Text;
  private badgeNameText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    this.badgeBg = scene.add.graphics();
    this.badgeKeyText = scene.add
      .text(-2, 0, '[E]', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '9px',
        color: '#ffe275',
        stroke: '#1a120d',
        strokeThickness: 3,
      })
      .setOrigin(1, 0.5);

    this.badgeNameText = scene.add
      .text(2, 0, '', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '8px',
        color: '#fdf6e3',
        stroke: '#1a120d',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5);

    this.badgeContainer = scene.add.container(0, 0, [
      this.badgeBg,
      this.badgeKeyText,
      this.badgeNameText,
    ]);
    this.badgeContainer.setDepth(9500);
    this.badgeContainer.setVisible(false);
  }

  public register(item: WorldInteractable): void {
    this.items.push(item);
  }

  public unregister(id: string): void {
    this.items = this.items.filter((i) => i.id !== id);
    if (this.active?.id === id) {
      this.active = null;
      this.badgeContainer.setVisible(false);
      gameStore.setNearbyInteractable(null);
    }
  }

  public update(playerX: number, playerY: number, timeMs: number): void {
    let best: WorldInteractable | null = null;
    let bestDist = Infinity;

    for (const item of this.items) {
      if (!item.enabled()) continue;
      const d = Math.hypot(item.worldX - playerX, item.worldY - playerY);
      if (d <= item.radius && d < bestDist) {
        bestDist = d;
        best = item;
      }
    }

    this.active = best;

    if (!best) {
      this.badgeContainer.setVisible(false);
      gameStore.setNearbyInteractable(null);
      return;
    }

    gameStore.setNearbyInteractable({
      id: best.id,
      label: best.label,
      type: best.type,
      worldX: best.worldX,
      worldY: best.worldY,
    });

    this.badgeNameText.setText(best.label);
    const totalW = this.badgeKeyText.width + this.badgeNameText.width + 14;
    const keyOffsetX = -totalW / 2 + this.badgeKeyText.width + 6;
    this.badgeKeyText.setX(keyOffsetX);
    this.badgeNameText.setX(keyOffsetX + 4);

    this.badgeBg.clear();
    this.badgeBg.fillStyle(0x1f1611, 0.9);
    this.badgeBg.fillRoundedRect(-totalW / 2, -10, totalW, 20, 4);
    this.badgeBg.lineStyle(1.5, 0xe8b959, 0.95);
    this.badgeBg.strokeRoundedRect(-totalW / 2, -10, totalW, 20, 4);

    const bob = Math.sin(timeMs * 0.008) * 2.2;
    this.badgeContainer.setPosition(Math.round(best.worldX), Math.round(best.worldY - 36 + bob));
    this.badgeContainer.setVisible(true);
  }

  public triggerActive(): boolean {
    if (!this.active || !this.active.enabled()) return false;
    this.active.onInteract();
    return true;
  }

  public clearAll(): void {
    this.items = [];
    this.active = null;
    this.badgeContainer.setVisible(false);
    gameStore.setNearbyInteractable(null);
  }
}
