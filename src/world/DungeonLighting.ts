import Phaser from 'phaser';
import { DungeonId } from '../data/types';

interface DungeonLight {
  img: Phaser.GameObjects.Image;
  baseScale: number;
  baseAlpha: number;
  flickerSpeed: number;
  flickerAmp: number;
  phase: number;
}

interface FloatingSpore {
  circle: Phaser.GameObjects.Arc;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
}

/**
 * Moody 2.5D HD-2D Atmospheric Lighting & Vignette Controller for ALL Dungeons:
 * - Deep cool teal/indigo ambient darkness overlay (with smooth personal rim light around Raseo)
 * - Bright aqua-cyan light pool radiating from portals across nearby cracked stone & puddles
 * - Flickering wall torches (animated 3-frame flames + warm amber point lights + rising embers)
 * - Glowing blue mushrooms, bioluminescent moss & carved floor rune light pools
 * - Floating subterranean dust motes / glowing forest spores
 * - Foreground vignette framing (hanging cave vines & twisted dead roots pinned subtly to corners)
 */
export class DungeonLighting {
  private scene: Phaser.Scene;
  private dungeonId: DungeonId;
  private worldW: number;
  private worldH: number;

  private lights: DungeonLight[] = [];
  private torchSprites: Phaser.GameObjects.Image[] = [];
  private spores: FloatingSpore[] = [];
  private embers: Array<{
    rect: Phaser.GameObjects.Rectangle;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
  }> = [];

  private playerRimLight: Phaser.GameObjects.Image;
  private moodOverlay: Phaser.GameObjects.Image;
  private vignetteFrame: Phaser.GameObjects.Image;
  private torchPositions: Array<{ x: number; y: number }> = [];
  private animClock = 0;
  private emberTimer = 0;
  private onResizeBound: () => void;

  constructor(scene: Phaser.Scene, dungeonId: DungeonId, worldW: number, worldH: number) {
    this.scene = scene;
    this.dungeonId = dungeonId;
    this.worldW = worldW;
    this.worldH = worldH;

    // 1. Moody cool teal/indigo subterranean shadow vignette pinned to camera viewport
    this.moodOverlay = this.createAmbientMoodOverlay();
    this.vignetteFrame = this.createForegroundRootVineVignette();

    // 2. Subtle warm-cyan player rim light so Raseo & combat stay crisp in dark caves
    this.playerRimLight = scene.add.image(0, 0, dungeonId === 'misty_deepwood' ? 'dglow_emerald' : 'dglow_cyan');
    this.playerRimLight.setBlendMode(Phaser.BlendModes.ADD);
    this.playerRimLight.setScale(1.75);
    this.playerRimLight.setAlpha(0.24);
    this.playerRimLight.setDepth(6100);

    this.buildOverheadLightShafts();
    this.buildFloatingSpores();

    this.onResizeBound = () => this.syncViewportOverlays();
    this.scene.scale.on('resize', this.onResizeBound);
    this.syncViewportOverlays();
  }

  private createAmbientMoodOverlay(): Phaser.GameObjects.Image {
    const key = `dmood_overlay_${this.dungeonId}`;
    if (!this.scene.textures.exists(key)) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 192;
      const ctx = c.getContext('2d')!;
      const isDeepwood = this.dungeonId === 'misty_deepwood';

      // Cool indigo/teal deep subterranean shadow around outer walls & corners,
      // gently clearer at center around Raseo!
      const grad = ctx.createRadialGradient(128, 96, 36, 128, 96, 152);
      grad.addColorStop(0, isDeepwood ? 'rgba(8, 28, 26, 0.08)' : 'rgba(10, 22, 36, 0.14)');
      grad.addColorStop(0.55, isDeepwood ? 'rgba(8, 26, 28, 0.34)' : 'rgba(10, 22, 38, 0.42)');
      grad.addColorStop(1, isDeepwood ? 'rgba(5, 16, 22, 0.72)' : 'rgba(7, 14, 28, 0.78)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 192);
      this.scene.textures.addCanvas(key, c);
    }

    const img = this.scene.add.image(0, 0, key);
    img.setOrigin(0, 0);
    img.setScrollFactor(0);
    img.setDepth(6900);
    return img;
  }

  /**
   * Subtle pixel-art foreground vignette of twisted dead roots & hanging cave vines
   * framing the outer screen corners (Sea of Stars subterranean cavern depth!).
   */
  private createForegroundRootVineVignette(): Phaser.GameObjects.Image {
    const key = `dvignette_roots_${this.dungeonId}`;
    if (!this.scene.textures.exists(key)) {
      const w = 320;
      const h = 180;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      const isDeepwood = this.dungeonId === 'misty_deepwood';

      const rootDark = isDeepwood ? '#0c1c16' : '#0f161f';
      const rootMid = isDeepwood ? '#1b3629' : '#1d2b36';
      const vineCol = isDeepwood ? '#2a6b48' : '#245c4b';
      const vineTip = isDeepwood ? '#69e8a6' : '#58d9c4';

      // Top hanging cave vines & gnarled ceiling roots along top edge corners
      for (let x = 0; x < w; x += 6) {
        const edgeBias = Math.abs(x - w / 2) / (w / 2);
        if (edgeBias < 0.45 && x % 18 !== 0) continue;
        const len = Math.round(6 + edgeBias * 24 + ((x * 17) % 10));
        ctx.fillStyle = rootDark;
        ctx.fillRect(x, 0, 4, len);
        ctx.fillStyle = x % 12 === 0 ? vineCol : rootMid;
        ctx.fillRect(x + 1, 0, 2, Math.max(3, len - 3));
        if (x % 24 === 0) {
          ctx.fillStyle = vineTip;
          ctx.fillRect(x + 1, len - 2, 2, 2);
        }
      }

      // Twisted dark roots curling inward from bottom-left & bottom-right corners
      const drawCornerRoot = (startX: number, dir: number) => {
        for (let i = 0; i < 42; i++) {
          const rx = startX + dir * i;
          const ry = h - 1 - Math.round(Math.max(0, (42 - i) * 0.55 + Math.sin(i * 0.35) * 4));
          const thickness = Math.max(2, Math.round((42 - i) * 0.28));
          ctx.fillStyle = rootDark;
          ctx.fillRect(rx, ry, 2, thickness + 6);
          ctx.fillStyle = rootMid;
          ctx.fillRect(rx, ry, 2, Math.max(1, Math.floor(thickness * 0.45)));
        }
      };
      drawCornerRoot(0, 1);
      drawCornerRoot(w - 2, -1);

      this.scene.textures.addCanvas(key, c);
    }

    const img = this.scene.add.image(0, 0, key);
    img.setOrigin(0, 0);
    img.setScrollFactor(0);
    img.setAlpha(0.75);
    img.setDepth(6950);
    return img;
  }

  private syncViewportOverlays(): void {
    const cam = this.scene.cameras.main;
    if (!cam) return;
    // Account for camera zoom so scrollFactor(0) overlays always cover the full screen seamlessly
    const z = cam.zoom || 1;
    const vw = this.scene.scale.width / z;
    const vh = this.scene.scale.height / z;
    const ox = (this.scene.scale.width - vw) / 2;
    const oy = (this.scene.scale.height - vh) / 2;

    this.moodOverlay.setPosition(ox, oy);
    this.moodOverlay.setDisplaySize(vw + 4, vh + 4);
    this.vignetteFrame.setPosition(ox, oy);
    this.vignetteFrame.setDisplaySize(vw + 4, vh + 4);
  }

  private buildOverheadLightShafts(): void {
    const isDeepwood = this.dungeonId === 'misty_deepwood';
    const texKey = isDeepwood ? 'dshaft_emerald' : 'dshaft_cyan';
    if (!this.scene.textures.exists(texKey)) {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 256;
      const ctx = c.getContext('2d')!;
      ctx.save();
      ctx.globalAlpha = 1.0;
      ctx.globalCompositeOperation = 'source-over';
      const col = isDeepwood ? '126, 255, 200' : '123, 238, 255';
      const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
      hGrad.addColorStop(0, `rgba(${col}, 0)`);
      hGrad.addColorStop(0.5, `rgba(${col}, 0.65)`);
      hGrad.addColorStop(1, `rgba(${col}, 0)`);
      ctx.fillStyle = hGrad;
      ctx.fillRect(0, 0, 128, 256);

      ctx.globalCompositeOperation = 'destination-in';
      const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
      vGrad.addColorStop(0, 'rgba(255,255,255,0)');
      vGrad.addColorStop(0.25, 'rgba(255,255,255,0.85)');
      vGrad.addColorStop(0.7, 'rgba(255,255,255,0.55)');
      vGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, 128, 256);
      ctx.restore();
      this.scene.textures.addCanvas(texKey, c);
    }

    for (let x = 260; x < this.worldW - 180; x += 380) {
      const img = this.scene.add.image(x, this.worldH * 0.42, texKey);
      img.setDisplaySize(160, 440);
      img.setAngle(24);
      img.setBlendMode(Phaser.BlendModes.ADD);
      img.setAlpha(0.065);
      img.setDepth(6250);
    }
  }

  private buildFloatingSpores(): void {
    const isDeepwood = this.dungeonId === 'misty_deepwood';
    const count = Math.min(75, Math.round(this.worldW / 32));
    for (let i = 0; i < count; i++) {
      const sx = 64 + Math.random() * (this.worldW - 128);
      const sy = 64 + Math.random() * (this.worldH - 128);
      const color = isDeepwood
        ? i % 3 === 0
          ? 0xffe478
          : 0x7affc8
        : i % 3 === 0
          ? 0x7df5ff
          : 0xd9e8ff;
      const c = this.scene.add.circle(sx, sy, i % 4 === 0 ? 1.8 : 1.2, color, 0.55);
      c.setBlendMode(Phaser.BlendModes.ADD);
      c.setDepth(6400);
      this.spores.push({
        circle: c,
        x: sx,
        y: sy,
        vx: (Math.random() - 0.5) * 9,
        vy: -4 - Math.random() * 6,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  public addPointLight(
    x: number,
    y: number,
    type: 'cyan' | 'torch' | 'emerald',
    scale = 1.0,
    alpha = 0.5,
    flickerAmp = 0.08,
    flickerSpeed = 0.008
  ): Phaser.GameObjects.Image {
    const key = type === 'cyan' ? 'dglow_cyan' : type === 'emerald' ? 'dglow_emerald' : 'dglow_torch';
    const img = this.scene.add.image(x, y, key);
    img.setBlendMode(Phaser.BlendModes.ADD);
    img.setScale(scale);
    img.setAlpha(alpha);
    img.setDepth(6200);
    this.lights.push({
      img,
      baseScale: scale,
      baseAlpha: alpha,
      flickerSpeed,
      flickerAmp,
      phase: Math.random() * Math.PI * 2,
    });
    return img;
  }

  /**
   * Bright aqua-cyan light pool radiating from the glowing runic dungeon portal across flagstones & puddles.
   */
  public addPortalLightPool(x: number, y: number): void {
    this.addPointLight(x, y - 16, 'cyan', 2.45, 0.66, 0.08, 0.0045);
    this.addPointLight(x, y + 12, 'cyan', 1.55, 0.48, 0.09, 0.007);
  }

  public addWallTorch(x: number, y: number): void {
    const sprite = this.scene.add.image(x, y, 'dprop_torch_0');
    sprite.setOrigin(0.5, 0.85);
    sprite.setDepth(y + 10);
    this.torchSprites.push(sprite);
    this.torchPositions.push({ x, y: y - 14 });
    this.addPointLight(x, y - 10, 'torch', 1.6, 0.56, 0.12, 0.013);
  }

  public removePointLight(img: Phaser.GameObjects.Image | null | undefined): void {
    if (!img) return;
    this.lights = this.lights.filter((l) => l.img !== img);
    if (img.scene) img.destroy();
  }

  public update(dtSec: number, timeMs: number, playerX: number, playerY: number): void {
    this.animClock += dtSec;

    // Keep personal rim light centered cleanly on Raseo
    if (this.playerRimLight.active) {
      this.playerRimLight.setPosition(playerX, playerY - 8);
    }

    // Animate 3-frame wall torch flames
    const tf = Math.floor(this.animClock * 7.5) % 3;
    const tKey = `dprop_torch_${tf}`;
    for (const ts of this.torchSprites) {
      if (ts.active && ts.texture.key !== tKey) ts.setTexture(tKey);
    }

    // Flicker / breathe all localized dungeon lights (prune any destroyed lights safely)
    for (let i = this.lights.length - 1; i >= 0; i--) {
      const l = this.lights[i];
      if (!l.img || !l.img.active || !l.img.scene) {
        this.lights.splice(i, 1);
        continue;
      }
      const f =
        Math.sin(timeMs * l.flickerSpeed + l.phase) * 0.65 +
        Math.sin(timeMs * l.flickerSpeed * 2.1 + l.phase) * 0.35;
      l.img.setScale(l.baseScale * (1 + f * l.flickerAmp));
      l.img.setAlpha(Math.max(0.12, l.baseAlpha * (1 + f * l.flickerAmp)));
    }

    // Float dust motes & bioluminescent spores
    for (const s of this.spores) {
      s.x += s.vx * dtSec;
      s.y += s.vy * dtSec;
      if (s.y < 30) s.y = this.worldH - 30;
      if (s.x < 30) s.x = this.worldW - 30;
      if (s.x > this.worldW - 30) s.x = 30;
      s.circle.setPosition(s.x + Math.sin(timeMs * 0.002 + s.phase) * 5, s.y);
      s.circle.setAlpha(0.25 + 0.45 * (0.5 + 0.5 * Math.sin(timeMs * 0.003 + s.phase)));
    }

    // Occasional rising torch embers near player
    this.emberTimer -= dtSec;
    if (this.emberTimer <= 0 && this.torchPositions.length > 0) {
      this.emberTimer = 0.16;
      const near = this.torchPositions.filter(
        (tp) => Math.hypot(tp.x - playerX, tp.y - playerY) < 420
      );
      if (near.length > 0) {
        const pick = near[Math.floor(Math.random() * near.length)];
        const rect = this.scene.add.rectangle(
          pick.x + (Math.random() - 0.5) * 6,
          pick.y,
          2,
          2,
          Math.random() > 0.4 ? 0xffe478 : 0xff8c38
        );
        rect.setBlendMode(Phaser.BlendModes.ADD);
        rect.setDepth(6300);
        this.embers.push({
          rect,
          vx: (Math.random() - 0.5) * 10,
          vy: -16 - Math.random() * 14,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.4,
        });
      }
    }

    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.life += dtSec;
      if (e.life >= e.maxLife) {
        e.rect.destroy();
        this.embers.splice(i, 1);
        continue;
      }
      e.rect.x += e.vx * dtSec;
      e.rect.y += e.vy * dtSec;
      e.rect.setAlpha(1 - e.life / e.maxLife);
    }
  }

  public destroy(): void {
    this.scene.scale.off('resize', this.onResizeBound);
  }
}
