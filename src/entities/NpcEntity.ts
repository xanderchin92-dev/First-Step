import Phaser from 'phaser';
import { ModalType } from '../data/types';
import { CollisionSystem } from '../engine/CollisionSystem';

export interface NpcConfig {
  id: string;
  name: string;
  role: string;
  texturePrefix: string;
  x: number;
  y: number;
  modal: ModalType;
}

/**
 * Interactive Named Village NPC using extracted Sheet 1 sprites
 * with soft borderless angled drop shadow & smooth idle breathing animation.
 */
export class NpcEntity {
  public id: string;
  public name: string;
  public role: string;
  public modal: ModalType;
  public x: number;
  public y: number;
  public sprite: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private label: Phaser.GameObjects.Text;
  private badge: Phaser.GameObjects.Text;
  private baseScale = 0.88;
  private animClock = Math.random() * 5;

  constructor(scene: Phaser.Scene, cfg: NpcConfig) {
    this.id = cfg.id;
    this.name = cfg.name;
    this.role = cfg.role;
    this.modal = cfg.modal;
    this.x = cfg.x;
    this.y = cfg.y;

    // Soft borderless semi-transparent dark-slate angled drop shadow (no outline!)
    this.shadow = scene.add.image(cfg.x - 4, cfg.y + 2, 'shadow_angled_soft');
    this.shadow.setScale(0.54, 0.44);
    this.shadow.setDepth(cfg.y - 10);

    const sheetKey = `sheet_${cfg.texturePrefix}`;
    const hasSheet = scene.textures.exists(sheetKey);
    this.baseScale = hasSheet ? 0.88 : 1.0;

    this.sprite = scene.add.image(cfg.x, cfg.y, hasSheet ? sheetKey : `${cfg.texturePrefix}_0`);
    this.sprite.setOrigin(0.5, 0.94);
    this.sprite.setScale(this.baseScale);
    this.sprite.setDepth(cfg.y);

    this.label = scene.add.text(cfg.x, cfg.y - 54, cfg.name, {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '8px',
      color: '#fdf6e3',
      stroke: '#1a120d',
      strokeThickness: 3,
    });
    this.label.setOrigin(0.5);
    this.label.setDepth(cfg.y + 30);

    this.badge = scene.add.text(cfg.x, cfg.y - 66, '!', {
      fontFamily: '"Silkscreen", monospace',
      fontSize: '12px',
      color: '#ffe066',
      stroke: '#1a120d',
      strokeThickness: 3,
    });
    this.badge.setOrigin(0.5);
    this.badge.setDepth(cfg.y + 35);
    this.badge.setVisible(false);
  }

  public setAlert(active: boolean): void {
    this.badge.setVisible(active);
  }

  public update(dtSec: number, timeMs: number): void {
    this.animClock += dtSec;
    // Gentle Sea of Stars idle breathing animation
    const breatheY = this.baseScale * (1 + Math.sin(this.animClock * 2.8) * 0.022);
    this.sprite.setScale(this.baseScale, breatheY);
    if (this.badge.visible) {
      this.badge.y = this.y - 66 + Math.sin(timeMs * 0.008) * 2.5;
    }
  }
}

/**
 * Ambient Wandering Mossveil Villager using extracted Sheet 2 sprites
 * (straw-hat farmer, elderly woman with basket, traveling merchant, braided baker, apprentice boy)
 * with soft borderless drop shadows, bouncy walk bob, and strict Y-sorting.
 */
export class AmbientVillager {
  public x: number;
  public y: number;
  private homeX: number;
  private homeY: number;
  private targetX: number;
  private targetY: number;
  private waitTimer = 1 + Math.random() * 2;
  private sprite: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private baseScale = 0.86;
  private animTimer = Math.random() * 4;

  constructor(scene: Phaser.Scene, texturePrefix: string, x: number, y: number) {
    this.x = x;
    this.y = y;
    this.homeX = x;
    this.homeY = y;
    this.targetX = x;
    this.targetY = y;

    this.shadow = scene.add.image(x - 4, y + 2, 'shadow_angled_soft');
    this.shadow.setScale(0.48, 0.4);
    this.shadow.setDepth(y - 10);

    const sheetKey = `sheet_${texturePrefix}`;
    const hasSheet = scene.textures.exists(sheetKey);
    this.baseScale = hasSheet ? 0.86 : 1.0;

    this.sprite = scene.add.image(x, y, hasSheet ? sheetKey : `${texturePrefix}_0`);
    this.sprite.setOrigin(0.5, 0.94);
    this.sprite.setScale(this.baseScale);
    this.sprite.setDepth(y);
  }

  public update(dtSec: number, collision: CollisionSystem): void {
    this.animTimer += dtSec;
    const dx = this.targetX - this.x;
    const dy = this.targetY - this.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 4) {
      this.waitTimer -= dtSec;
      const breatheY = this.baseScale * (1 + Math.sin(this.animTimer * 2.6) * 0.02);
      this.sprite.setScale(this.baseScale, breatheY);
      this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
      if (this.waitTimer <= 0) {
        this.waitTimer = 2.2 + Math.random() * 3.2;
        this.targetX = this.homeX + (Math.random() - 0.5) * 95;
        this.targetY = this.homeY + (Math.random() - 0.5) * 62;
      }
      return;
    }

    const speed = 34;
    const nx = (dx / dist) * speed * dtSec;
    const ny = (dy / dist) * speed * dtSec;
    const next = collision.moveCircle(this.x, this.y, nx, ny, 9);
    if (Math.hypot(next.x - this.x, next.y - this.y) < 0.2) {
      this.targetX = this.x;
      this.targetY = this.y;
    } else {
      this.x = next.x;
      this.y = next.y;
    }

    const stepBob = Math.abs(Math.sin(this.animTimer * 9)) * 2.2;
    this.sprite.setFlipX(dx < -1);
    this.sprite.setScale(this.baseScale, this.baseScale);
    this.sprite.setPosition(Math.round(this.x), Math.round(this.y - stepBob));
    this.sprite.setDepth(this.y);
    this.shadow.setPosition(Math.round(this.x - 4), Math.round(this.y + 2));
    this.shadow.setDepth(this.y - 10);
  }
}
