import Phaser from 'phaser';
import { ModalType } from '../data/types';
import { CollisionSystem } from '../engine/CollisionSystem';
import { gameStore } from '../state/GameStore';

export interface NpcConfig {
  id: string;
  name: string;
  role: string;
  texturePrefix: string;
  x: number;
  y: number;
  modal: ModalType;
  flavorQuote?: string;
}

/**
 * Interactive Named Village NPC using High-Res Magenta-Keyed Sprite Sheets (~112px tall -> 0.44 scale = ~49px, matching Raseo!):
 * - Old Finn uses ONLY his 4 new standing frames (finn_idle, finn_fish, finn_talk, finn_think):
 *   cycles gently between idle / holding caught fish / thoughtful head-scratch near the water,
 *   and switches immediately to finn_talk when Raseo approaches or talks with him.
 * - Soft borderless ground drop shadow beneath feet, 100% solid NORMAL rendering, and strict Y-sorting.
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
  private baseScale = 0.44;
  private animClock = Math.random() * 5;
  private finnDialogueBg?: Phaser.GameObjects.Graphics;
  private finnDialogueText?: Phaser.GameObjects.Text;
  private finnBubbleTimer = 0;
  private finnBubbleArmed = true;

  constructor(scene: Phaser.Scene, cfg: NpcConfig) {
    this.id = cfg.id;
    this.name = cfg.name;
    this.role = cfg.role;
    this.modal = cfg.modal;
    this.x = cfg.x;
    this.y = cfg.y;

    // Soft borderless semi-transparent dark-slate drop shadow (rgba(15, 22, 38, 0.35))
    this.shadow = scene.add.image(cfg.x - 3, cfg.y + 2, 'shadow_angled_soft');
    this.shadow.setScale(0.52, 0.4);
    this.shadow.setAlpha(0.62);
    this.shadow.setDepth(cfg.y - 10);

    const isFinnStanding = cfg.id === 'npc_finn' && scene.textures.exists('finn_idle');
    const sheetKey = `sheet_${cfg.texturePrefix}`;
    const hasSheet = scene.textures.exists(sheetKey);
    // High-res magenta-keyed NPC sprites (~112px tall) scale cleanly to 0.44 (~49px) to match Raseo!
    this.baseScale = isFinnStanding || hasSheet ? 0.44 : 1.0;

    this.sprite = scene.add.image(
      cfg.x,
      cfg.y,
      isFinnStanding ? 'finn_idle' : hasSheet ? sheetKey : `${cfg.texturePrefix}_0`
    );
    this.sprite.setOrigin(0.5, 0.94);
    this.sprite.setScale(this.baseScale);
    this.sprite.setBlendMode(Phaser.BlendModes.NORMAL);
    this.sprite.setAlpha(1);
    this.sprite.setDepth(cfg.y);

    if (isFinnStanding) {
      this.finnDialogueBg = scene.add.graphics();
      this.finnDialogueBg.setDepth(6800);
      this.finnDialogueBg.setVisible(false);

      // Compact crisp dialogue bubble (~200px max width on screen at 2.05x zoom)
      this.finnDialogueText = scene.add.text(
        cfg.x,
        cfg.y - 62,
        '"The waters of Mossveil have been restless since the Dungeon Gate opened. Care to cast a line?"',
        {
          fontFamily: '"Silkscreen", monospace',
          fontSize: '10px',
          color: '#fef3d1',
          align: 'center',
          lineSpacing: 3,
          wordWrap: { width: 196, useAdvancedWrap: true },
          resolution: 2,
        }
      );
      this.finnDialogueText.setScale(0.48);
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
    // Always enforce 100% solid normal rendering on every NPC sprite
    this.sprite.setBlendMode(Phaser.BlendModes.NORMAL);
    this.sprite.setAlpha(1);

    // Old Finn — 4 High-Res Standing Frames ONLY:
    // Idle cycles gently between Frame 1 (finn_idle), Frame 2 (finn_fish), and Frame 4 (finn_think);
    // Switches immediately to Frame 3 (finn_talk) during dialogue or proximity chat with Raseo!
    if (this.id === 'npc_finn' && this.sprite.scene.textures.exists('finn_idle')) {
      const dist =
        playerX !== undefined && playerY !== undefined
          ? Math.hypot(playerX - this.x, playerY - this.y)
          : 999;
      const inRange = dist <= 78;
      if (inRange && !gameStore.activeModal) {
        if (this.finnBubbleArmed) {
          this.finnBubbleArmed = false;
          this.finnBubbleTimer = 3.8;
        }
      } else {
        this.finnBubbleTimer = 0;
        if (dist > 92) this.finnBubbleArmed = true;
      }
      if (this.finnBubbleTimer > 0) {
        this.finnBubbleTimer = Math.max(0, this.finnBubbleTimer - dtSec);
      }

      const inDialogue = gameStore.activeModal === 'finn' || inRange;

      if (inDialogue) {
        if (this.sprite.texture.key !== 'finn_talk' && this.sprite.scene.textures.exists('finn_talk')) {
          this.sprite.setTexture('finn_talk');
        }
        if (playerX !== undefined) {
          this.sprite.setFlipX(playerX < this.x);
        }
        const talkBob = this.baseScale * (1 + Math.sin(this.animClock * 4.2) * 0.02);
        this.sprite.setScale(this.baseScale, talkBob);

        if (
          this.finnDialogueText &&
          this.finnDialogueBg &&
          gameStore.activeModal !== 'finn' &&
          this.finnBubbleTimer > 0
        ) {
          const fadeAlpha = Math.min(1, this.finnBubbleTimer / 0.55);
          this.finnDialogueText.setPosition(Math.round(this.x), Math.round(this.y - 62));
          const b = this.finnDialogueText.getBounds();
          const padX = 5;
          const padY = 3.5;
          const rx = b.x - padX;
          const ry = b.y - padY;
          const rw = b.width + padX * 2;
          const rh = b.height + padY * 2;
          const tailX = Math.round(this.x);
          const tailY = ry + rh;

          this.finnDialogueBg.clear();
          this.finnDialogueBg.fillStyle(0x101824, 0.9 * fadeAlpha);
          this.finnDialogueBg.lineStyle(1, 0xe3b760, 0.88 * fadeAlpha);
          this.finnDialogueBg.fillRoundedRect(rx, ry, rw, rh, 4);
          this.finnDialogueBg.strokeRoundedRect(rx, ry, rw, rh, 4);
          this.finnDialogueBg.fillTriangle(tailX - 3, tailY - 0.5, tailX + 3, tailY - 0.5, tailX, tailY + 4);
          this.finnDialogueBg.lineStyle(1, 0xe3b760, 0.85 * fadeAlpha);
          this.finnDialogueBg.lineBetween(tailX - 3, tailY, tailX, tailY + 4);
          this.finnDialogueBg.lineBetween(tailX + 3, tailY, tailX, tailY + 4);
          this.finnDialogueBg.setVisible(true);
          this.finnDialogueText.setAlpha(fadeAlpha);
          this.finnDialogueText.setVisible(true);
        } else {
          if (this.finnDialogueBg) this.finnDialogueBg.setVisible(false);
          if (this.finnDialogueText) this.finnDialogueText.setVisible(false);
        }
      } else {
        // Gentle idle cycle between Frame 1 (Idle with rod), Frame 2 (Holding caught fish), Frame 4 (Thoughtful)
        const phase = this.animClock % 11.0;
        const targetKey =
          phase < 4.5 ? 'finn_idle' : phase < 7.8 ? 'finn_fish' : 'finn_think';
        if (this.sprite.texture.key !== targetKey && this.sprite.scene.textures.exists(targetKey)) {
          this.sprite.setTexture(targetKey);
        }
        this.sprite.setFlipX(false); // Facing toward the waterfall pond
        const idleBob = this.baseScale * (1 + Math.sin(this.animClock * 2.4) * 0.016);
        this.sprite.setScale(this.baseScale, idleBob);

        if (this.finnDialogueBg) this.finnDialogueBg.setVisible(false);
        if (this.finnDialogueText) this.finnDialogueText.setVisible(false);
      }

      if (this.badge.visible) {
        this.badge.y = this.y - 66 + Math.sin(timeMs * 0.008) * 2.5;
      }
      return;
    }

    // Gentle HD-2D idle breathing animation
    const breatheY = this.baseScale * (1 + Math.sin(this.animClock * 2.8) * 0.018);
    this.sprite.setScale(this.baseScale, breatheY);
    if (this.badge.visible) {
      this.badge.y = this.y - 66 + Math.sin(timeMs * 0.008) * 2.5;
    }
  }
}

export interface AmbientVillagerConfig {
  prefix: string;
  x: number;
  y: number;
  name?: string;
  flavorQuote?: string;
  patrolTo?: { x: number; y: number };
  stationary?: boolean;
}

/**
 * Ambient Mossveil Villagers + New Flavor NPCs (Village Baker & Village Guard):
 * - Uses High-Res Magenta-Keyed Sheet 2 sprites scaled to 0.44 (~49px, matching Raseo!)
 * - Supports friendly proximity/interact flavor-dialogue bubbles (Baker & Guard) and steady patrol routes (Guard).
 * - Soft borderless drop shadows, strict Y-sorting, and locked 100% solid opacity.
 */
export class AmbientVillager {
  public x: number;
  public y: number;
  public name?: string;
  public flavorQuote?: string;
  private homeX: number;
  private homeY: number;
  private targetX: number;
  private targetY: number;
  private patrolTo?: { x: number; y: number };
  private patrolHeadingOut = true;
  private stationary: boolean;
  private waitTimer = 1 + Math.random() * 2;
  private sprite: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private label?: Phaser.GameObjects.Text;
  private bubbleBg?: Phaser.GameObjects.Graphics;
  private bubbleText?: Phaser.GameObjects.Text;
  private speakTimer = 0;
  private proximityArmed = true;
  private baseScale = 0.44;
  private animTimer = Math.random() * 4;

  constructor(scene: Phaser.Scene, cfg: AmbientVillagerConfig) {
    this.x = cfg.x;
    this.y = cfg.y;
    this.homeX = cfg.x;
    this.homeY = cfg.y;
    this.targetX = cfg.patrolTo ? cfg.patrolTo.x : cfg.x;
    this.targetY = cfg.patrolTo ? cfg.patrolTo.y : cfg.y;
    this.patrolTo = cfg.patrolTo;
    this.stationary = Boolean(cfg.stationary);
    this.name = cfg.name;
    this.flavorQuote = cfg.flavorQuote;

    this.shadow = scene.add.image(cfg.x - 3, cfg.y + 2, 'shadow_angled_soft');
    this.shadow.setScale(0.48, 0.38);
    this.shadow.setAlpha(0.6);
    this.shadow.setDepth(cfg.y - 10);

    const sheetKey = `sheet_${cfg.prefix}`;
    const hasSheet = scene.textures.exists(sheetKey);
    this.baseScale = hasSheet ? 0.44 : 1.0;

    this.sprite = scene.add.image(cfg.x, cfg.y, hasSheet ? sheetKey : `${cfg.prefix}_0`);
    this.sprite.setOrigin(0.5, 0.94);
    this.sprite.setScale(this.baseScale);
    this.sprite.setBlendMode(Phaser.BlendModes.NORMAL);
    this.sprite.setAlpha(1);
    this.sprite.setDepth(cfg.y);

    if (cfg.name) {
      this.label = scene.add.text(cfg.x, cfg.y - 52, cfg.name, {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '8px',
        color: '#fdf6e3',
        stroke: '#1a120d',
        strokeThickness: 3,
      });
      this.label.setOrigin(0.5);
      this.label.setDepth(cfg.y + 30);
    }

    if (cfg.flavorQuote) {
      this.bubbleBg = scene.add.graphics();
      this.bubbleBg.setDepth(6800);
      this.bubbleBg.setVisible(false);

      // Compact pixel-crisp dialogue bubble (max ~200-220px on screen, never blocks nearby characters!)
      const cleanQuote = cfg.flavorQuote.replace(/\n+/g, ' ');
      this.bubbleText = scene.add.text(cfg.x, cfg.y - 60, cleanQuote, {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '10px',
        color: '#fef3d1',
        align: 'center',
        lineSpacing: 3,
        wordWrap: { width: 196, useAdvancedWrap: true },
        resolution: 2,
      });
      this.bubbleText.setScale(0.48);
      this.bubbleText.setOrigin(0.5, 1);
      this.bubbleText.setDepth(6805);
      this.bubbleText.setVisible(false);
    }
  }

  public triggerSpeak(durationSec = 3.6): void {
    this.speakTimer = durationSec;
    this.proximityArmed = false;
  }

  public update(
    dtSec: number,
    collision: CollisionSystem,
    playerX?: number,
    playerY?: number
  ): void {
    this.animTimer += dtSec;
    // Always enforce 100% solid normal rendering on every villager sprite
    this.sprite.setBlendMode(Phaser.BlendModes.NORMAL);
    this.sprite.setAlpha(1);

    const playerDist =
      playerX !== undefined && playerY !== undefined
        ? Math.hypot(playerX - this.x, playerY - this.y)
        : 999;

    // Auto-trigger brief 3.5s bubble on entering range, auto-fade/dismiss after 3.5s OR immediately on leaving range!
    if (this.flavorQuote) {
      if (playerDist <= 64 && !gameStore.activeModal) {
        if (this.proximityArmed) {
          this.proximityArmed = false;
          this.speakTimer = 3.6;
        }
      } else if (playerDist > 74 || gameStore.activeModal) {
        this.speakTimer = 0;
        if (playerDist > 86) this.proximityArmed = true;
      }
    }

    if (this.speakTimer > 0) this.speakTimer = Math.max(0, this.speakTimer - dtSec);

    const showBubble = Boolean(this.flavorQuote && this.speakTimer > 0 && !gameStore.activeModal);

    // Pause movement while talking with Raseo so flavor NPCs face him politely
    const pausedForChat = showBubble && Boolean(this.flavorQuote);

    if (this.stationary || pausedForChat) {
      const breatheY = this.baseScale * (1 + Math.sin(this.animTimer * 2.6) * 0.018);
      this.sprite.setScale(this.baseScale, breatheY);
      if (pausedForChat && playerX !== undefined) {
        this.sprite.setFlipX(playerX < this.x);
      }
      this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
    } else {
      const dx = this.targetX - this.x;
      const dy = this.targetY - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 4) {
        this.waitTimer -= dtSec;
        const breatheY = this.baseScale * (1 + Math.sin(this.animTimer * 2.6) * 0.018);
        this.sprite.setScale(this.baseScale, breatheY);
        this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
        if (this.waitTimer <= 0) {
          if (this.patrolTo) {
            this.waitTimer = 2.6;
            this.patrolHeadingOut = !this.patrolHeadingOut;
            this.targetX = this.patrolHeadingOut ? this.patrolTo.x : this.homeX;
            this.targetY = this.patrolHeadingOut ? this.patrolTo.y : this.homeY;
          } else {
            this.waitTimer = 2.2 + Math.random() * 3.2;
            this.targetX = this.homeX + (Math.random() - 0.5) * 90;
            this.targetY = this.homeY + (Math.random() - 0.5) * 58;
          }
        }
      } else {
        const speed = this.patrolTo ? 38 : 34;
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

        const stepBob = Math.abs(Math.sin(this.animTimer * 9)) * 2.0;
        this.sprite.setFlipX(dx < -1);
        this.sprite.setScale(this.baseScale, this.baseScale);
        this.sprite.setPosition(Math.round(this.x), Math.round(this.y - stepBob));
      }
    }

    this.sprite.setDepth(this.y);
    this.shadow.setPosition(Math.round(this.x - 3), Math.round(this.y + 2));
    this.shadow.setDepth(this.y - 10);

    if (this.label) {
      this.label.setPosition(Math.round(this.x), Math.round(this.y - 52));
      this.label.setDepth(this.y + 30);
    }

    if (this.bubbleBg && this.bubbleText) {
      if (showBubble) {
        const fadeAlpha = Math.min(1, this.speakTimer / 0.55);
        this.bubbleText.setPosition(Math.round(this.x), Math.round(this.y - 62));
        const b = this.bubbleText.getBounds();
        const padX = 5;
        const padY = 3.5;
        const rx = b.x - padX;
        const ry = b.y - padY;
        const rw = b.width + padX * 2;
        const rh = b.height + padY * 2;
        const tailX = Math.round(this.x);
        const tailY = ry + rh;

        this.bubbleBg.clear();
        this.bubbleBg.fillStyle(0x101824, 0.9 * fadeAlpha);
        this.bubbleBg.lineStyle(1, 0xe3b760, 0.88 * fadeAlpha);
        this.bubbleBg.fillRoundedRect(rx, ry, rw, rh, 4);
        this.bubbleBg.strokeRoundedRect(rx, ry, rw, rh, 4);
        // Subtle downward pointer tail above the NPC's head
        this.bubbleBg.fillTriangle(tailX - 3, tailY - 0.5, tailX + 3, tailY - 0.5, tailX, tailY + 4);
        this.bubbleBg.lineStyle(1, 0xe3b760, 0.85 * fadeAlpha);
        this.bubbleBg.lineBetween(tailX - 3, tailY, tailX, tailY + 4);
        this.bubbleBg.lineBetween(tailX + 3, tailY, tailX, tailY + 4);
        this.bubbleBg.setVisible(true);
        this.bubbleText.setAlpha(fadeAlpha);
        this.bubbleText.setVisible(true);
      } else {
        this.bubbleBg.setVisible(false);
        this.bubbleText.setVisible(false);
      }
    }
  }
}
