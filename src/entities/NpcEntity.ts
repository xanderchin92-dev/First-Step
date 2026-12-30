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
  private finnDialogueBg?: Phaser.GameObjects.Graphics;
  private finnDialogueText?: Phaser.GameObjects.Text;
  private finnRippleGfx?: Phaser.GameObjects.Graphics;
  private finnStanding = false;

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

    const isFinnAnimated = cfg.id === 'npc_finn' && scene.textures.exists('finn_sit_fish');
    const sheetKey = `sheet_${cfg.texturePrefix}`;
    const hasSheet = scene.textures.exists(sheetKey);
    this.baseScale = isFinnAnimated ? 0.88 : hasSheet ? 0.88 : 1.0;

    this.sprite = scene.add.image(
      cfg.x,
      cfg.y,
      isFinnAnimated ? 'finn_sit_fish' : hasSheet ? sheetKey : `${cfg.texturePrefix}_0`
    );
    this.sprite.setOrigin(0.5, 0.94);
    this.sprite.setScale(this.baseScale);
    this.sprite.setDepth(cfg.y);

    if (isFinnAnimated) {
      this.finnRippleGfx = scene.add.graphics();
      this.finnRippleGfx.setDepth(cfg.y - 2);

      this.finnDialogueBg = scene.add.graphics();
      this.finnDialogueBg.setDepth(6800);
      this.finnDialogueBg.setVisible(false);

      this.finnDialogueText = scene.add.text(
        cfg.x - 16,
        cfg.y - 84,
        '"The waters of Mossveil have been restless since\nthe Dungeon Gate opened, young Raseo.\nBe careful down there."',
        {
          fontFamily: '"Nunito", sans-serif',
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#fef3d1',
          align: 'center',
          lineSpacing: 2,
          stroke: '#120d09',
          strokeThickness: 2,
        }
      );
      this.finnDialogueText.setOrigin(0.5, 1);
      this.finnDialogueText.setDepth(6805);
      this.finnDialogueText.setVisible(false);
    }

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

  public update(dtSec: number, timeMs: number, playerX?: number, playerY?: number): void {
    this.animClock += dtSec;

    // Old Finn custom animated dock fishing & stand-up proximity dialogue!
    if (this.id === 'npc_finn' && this.finnRippleGfx && playerX !== undefined && playerY !== undefined) {
      const dist = Math.hypot(playerX - this.x, playerY - this.y);
      const near = dist <= 98;
      this.finnStanding = near;
      this.finnRippleGfx.clear();

      if (near) {
        // Stand up with fishing rod / walking stick and turn to face Raseo!
        const standKey =
          Math.floor(this.animClock * 1.1) % 3 === 0 && this.sprite.scene.textures.exists('finn_greet')
            ? 'finn_greet'
            : 'finn_stand';
        if (this.sprite.texture.key !== standKey && this.sprite.scene.textures.exists(standKey)) {
          this.sprite.setTexture(standKey);
        }
        this.sprite.setFlipX(playerX < this.x);
        const breatheY = this.baseScale * (1 + Math.sin(this.animClock * 2.8) * 0.02);
        this.sprite.setScale(this.baseScale, breatheY);

        if (this.finnDialogueText && this.finnDialogueBg) {
          const b = this.finnDialogueText.getBounds();
          this.finnDialogueBg.clear();
          this.finnDialogueBg.fillStyle(0x101c26, 0.92);
          this.finnDialogueBg.lineStyle(1.5, 0xe3b760, 0.92);
          this.finnDialogueBg.fillRoundedRect(b.x - 8, b.y - 6, b.width + 16, b.height + 12, 6);
          this.finnDialogueBg.strokeRoundedRect(b.x - 8, b.y - 6, b.width + 16, b.height + 12, 6);
          this.finnDialogueBg.setVisible(true);
          this.finnDialogueText.setVisible(true);
        }
      } else {
        // Sitting on dock casting & holding fishing rod into the water with animated ripples & bobber!
        const cycle = this.animClock % 6.2;
        const fishKey =
          cycle > 4.9 && this.sprite.scene.textures.exists('finn_cast_splash')
            ? 'finn_cast_splash'
            : 'finn_sit_fish';
        if (this.sprite.texture.key !== fishKey && this.sprite.scene.textures.exists(fishKey)) {
          this.sprite.setTexture(fishKey);
        }
        this.sprite.setFlipX(false);
        const bobScaleY = this.baseScale * (1 + Math.sin(this.animClock * 2.2) * 0.015);
        this.sprite.setScale(this.baseScale, bobScaleY);

        // Animated water ripples & bobber right where Old Finn's fishing line meets the pond
        const bx = this.x + 25;
        const by = this.y - 6 + Math.sin(timeMs * 0.0045) * 1.4;
        const ripPhase = (timeMs * 0.0014) % 1;
        this.finnRippleGfx.lineStyle(1.4, 0xcdfaff, (1 - ripPhase) * 0.72);
        this.finnRippleGfx.strokeEllipse(bx, by + 2, 10 + ripPhase * 18, 5 + ripPhase * 8);
        const rip2 = (ripPhase + 0.5) % 1;
        this.finnRippleGfx.lineStyle(1.1, 0x9ef0ff, (1 - rip2) * 0.55);
        this.finnRippleGfx.strokeEllipse(bx, by + 2, 8 + rip2 * 16, 4 + rip2 * 7);

        if (this.finnDialogueBg) this.finnDialogueBg.setVisible(false);
        if (this.finnDialogueText) this.finnDialogueText.setVisible(false);
      }
      if (this.badge.visible) {
        this.badge.y = this.y - 66 + Math.sin(timeMs * 0.008) * 2.5;
      }
      return;
    }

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
