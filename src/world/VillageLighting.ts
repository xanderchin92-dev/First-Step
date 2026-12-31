import Phaser from 'phaser';
import { VILLAGE_HEIGHT, VILLAGE_WIDTH } from './VillageMapData';

interface DynamicPointLight {
  img: Phaser.GameObjects.Image;
  baseScale: number;
  baseAlpha: number;
  flickerSpeed: number;
  flickerAmp: number;
  phase: number;
}

interface SunMote {
  sprite: Phaser.GameObjects.Arc;
  baseX: number;
  baseY: number;
  speedX: number;
  speedY: number;
  phase: number;
}

/**
 * 2.5D HD-2D / Sea of Stars Atmospheric Lighting Controller for Mossveil Village:
 * - Warm angled sunlight coming from the TOP-RIGHT
 * - Subtle diagonal golden God Rays slicing across the scene (top-right -> bottom-left)
 * - Warm ambient shadow/lighting overlay framing the forest edges
 * - Warm amber-gold radial point lights on lampposts & doorways + flickering campfire glow
 * - Drifting sunlit pollen motes & rising campfire ember sparks
 */
export class VillageLighting {
  private scene: Phaser.Scene;
  private pointLights: DynamicPointLight[] = [];
  private godRays: Array<{ img: Phaser.GameObjects.Image; baseAlpha: number; phase: number }> = [];
  private motes: SunMote[] = [];
  private embers: Array<{
    rect: Phaser.GameObjects.Rectangle;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
  }> = [];
  private campfirePos: { x: number; y: number } | null = null;
  private emberSpawnTimer = 0;
  private canopyVignette: Phaser.GameObjects.Image;
  private onResizeBound: () => void;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.buildAmbientShadowOverlay();
    this.buildDiagonalGodRays();
    this.buildSunMotes();
    this.canopyVignette = this.buildOverhangingBranchVignette();
    this.canopyVignette.setVisible(false); // Keep floating-island sky horizon completely clean & unobstructed!
    this.onResizeBound = () => this.syncCanopyVignette();
    this.scene.scale.on('resize', this.onResizeBound);
    this.syncCanopyVignette();
  }

  /**
   * Subtle sunlit woodland overhanging tree branches framing the outer screen corners for 2.5D depth.
   */
  private buildOverhangingBranchVignette(): Phaser.GameObjects.Image {
    const key = 'village_canopy_vignette';
    if (!this.scene.textures.exists(key)) {
      const w = 320;
      const h = 180;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;

      const drawLeafCluster = (cx: number, cy: number, rx: number, ry: number, sunlit: boolean) => {
        ctx.fillStyle = '#152e1e';
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = sunlit ? '#34733d' : '#1f472d';
        ctx.beginPath();
        ctx.ellipse(cx + 2, cy - 1, rx * 0.72, ry * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        if (sunlit) {
          ctx.fillStyle = '#6db856';
          ctx.beginPath();
          ctx.ellipse(cx + 4, cy - 2, rx * 0.35, ry * 0.35, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      // Subtle corner overhanging oak branches (staying strictly at outer corners!)
      drawLeafCluster(8, 8, 28, 18, false);
      drawLeafCluster(34, 4, 22, 12, false);
      drawLeafCluster(w - 8, 8, 30, 18, true);
      drawLeafCluster(w - 36, 4, 22, 13, true);
      drawLeafCluster(10, h - 6, 26, 15, false);
      drawLeafCluster(w - 10, h - 6, 26, 15, false);

      this.scene.textures.addCanvas(key, c);
    }

    const img = this.scene.add.image(0, 0, key);
    img.setOrigin(0, 0);
    img.setScrollFactor(0);
    img.setAlpha(0.55);
    img.setDepth(6800);
    return img;
  }

  private syncCanopyVignette(): void {
    const cam = this.scene.cameras.main;
    if (!cam) return;
    const z = cam.zoom || 1;
    const vw = this.scene.scale.width / z;
    const vh = this.scene.scale.height / z;
    const ox = (this.scene.scale.width - vw) / 2;
    const oy = (this.scene.scale.height - vh) / 2;
    this.canopyVignette.setPosition(ox, oy);
    this.canopyVignette.setDisplaySize(vw + 4, vh + 4);
  }

  public destroy(): void {
    this.scene.scale.off('resize', this.onResizeBound);
  }

  /**
   * Subtle warm-lit top-right / cool-shaded bottom-left atmospheric wash
   * so warm point lights and god rays glow richly without darkening readability.
   */
  private buildAmbientShadowOverlay(): void {
    const key = 'village_ambient_grade';
    if (!this.scene.textures.exists(key)) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 192;
      const ctx = c.getContext('2d')!;
      ctx.save();
      ctx.globalAlpha = 1.0;
      ctx.globalCompositeOperation = 'source-over';

      // Ultra-light sunlit top-right atmosphere without washing out sprites
      const vig = ctx.createRadialGradient(148, 86, 52, 128, 96, 175);
      vig.addColorStop(0, 'rgba(20, 18, 36, 0.0)');
      vig.addColorStop(0.76, 'rgba(22, 18, 44, 0.06)');
      vig.addColorStop(1, 'rgba(18, 14, 38, 0.16)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, 256, 192);

      const sun = ctx.createRadialGradient(236, 12, 8, 224, 24, 150);
      sun.addColorStop(0, 'rgba(255, 228, 148, 0.16)');
      sun.addColorStop(0.55, 'rgba(255, 206, 110, 0.05)');
      sun.addColorStop(1, 'rgba(255, 200, 100, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(0, 0, 256, 192);
      ctx.restore();

      this.scene.textures.addCanvas(key, c);
    }

    const overlay = this.scene.add.image(VILLAGE_WIDTH / 2, VILLAGE_HEIGHT / 2, key);
    overlay.setDisplaySize(VILLAGE_WIDTH, VILLAGE_HEIGHT);
    overlay.setDepth(6200);
  }

  /**
   * Soft smoothly-feathered diagonal golden sunlight god rays (TOP-RIGHT -> BOTTOM-LEFT)
   * fading smoothly to alpha 0 at all four edges (ZERO hard horizontal cutoff lines!).
   */
  private buildDiagonalGodRays(): void {
    const texKey = 'village_soft_godray';
    if (!this.scene.textures.exists(texKey)) {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 256;
      const ctx = c.getContext('2d')!;
      ctx.save();
      ctx.globalAlpha = 1.0;
      ctx.globalCompositeOperation = 'source-over';
      // Horizontal soft Gaussian-like beam profile
      const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
      hGrad.addColorStop(0, 'rgba(255, 232, 156, 0)');
      hGrad.addColorStop(0.28, 'rgba(255, 232, 156, 0.35)');
      hGrad.addColorStop(0.5, 'rgba(255, 246, 204, 0.72)');
      hGrad.addColorStop(0.72, 'rgba(255, 232, 156, 0.35)');
      hGrad.addColorStop(1, 'rgba(255, 232, 156, 0)');
      ctx.fillStyle = hGrad;
      ctx.fillRect(0, 0, 128, 256);

      // Multiply by smooth vertical fade so top and bottom dissolve seamlessly into zero!
      ctx.globalCompositeOperation = 'destination-in';
      const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
      vGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      vGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.9)');
      vGrad.addColorStop(0.6, 'rgba(255, 255, 255, 0.7)');
      vGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, 128, 256);
      ctx.restore();
      this.scene.textures.addCanvas(texKey, c);
    }

    const rayConfigs = [
      { x: 340, y: 260, w: 170, h: 660, alpha: 0.08, phase: 0 },
      { x: 650, y: 340, w: 220, h: 780, alpha: 0.09, phase: 1.4 },
      { x: 960, y: 320, w: 200, h: 740, alpha: 0.085, phase: 2.7 },
      { x: 1240, y: 380, w: 230, h: 820, alpha: 0.09, phase: 4.1 },
    ];

    for (const cfg of rayConfigs) {
      const img = this.scene.add.image(cfg.x, cfg.y, texKey);
      img.setDisplaySize(cfg.w, cfg.h);
      img.setAngle(28); // Diagonal top-right -> bottom-left
      img.setBlendMode(Phaser.BlendModes.ADD);
      img.setAlpha(cfg.alpha);
      img.setDepth(6400);
      this.godRays.push({ img, baseAlpha: cfg.alpha, phase: cfg.phase });
    }
  }

  private buildSunMotes(): void {
    for (let i = 0; i < 34; i++) {
      const mx = 80 + ((i * 193) % (VILLAGE_WIDTH - 160));
      const my = 70 + ((i * 137) % (VILLAGE_HEIGHT - 140));
      const r = i % 3 === 0 ? 2 : 1.4;
      const sprite = this.scene.add.circle(mx, my, r, i % 4 === 0 ? 0xfff8c7 : 0xffe082, 0.55);
      sprite.setBlendMode(Phaser.BlendModes.ADD);
      sprite.setDepth(6500);
      this.motes.push({
        sprite,
        baseX: mx,
        baseY: my,
        speedX: -6 - (i % 5) * 2.2, // Gently drifting along top-right -> bottom-left breeze
        speedY: 4 + (i % 4) * 1.6,
        phase: i * 0.9,
      });
    }
  }

  /**
   * Registers a warm amber-gold radial point light (lamppost, doorway lantern, or campfire).
   */
  public addWarmPointLight(
    x: number,
    y: number,
    scale = 0.9,
    alpha = 0.28,
    flickerAmp = 0.06,
    flickerSpeed = 0.005
  ): void {
    // Keep soft lantern light pools gentle and grounded BELOW character sprites so Raseo & pets stay 100% crisp & solid!
    const img = this.scene.add.image(x, y, 'glow_warm_point');
    img.setBlendMode(Phaser.BlendModes.ADD);
    img.setScale(scale);
    img.setAlpha(Math.min(0.28, alpha));
    img.setDepth(-26);

    this.pointLights.push({
      img,
      baseScale: scale,
      baseAlpha: Math.min(0.28, alpha),
      flickerSpeed,
      flickerAmp,
      phase: Math.random() * Math.PI * 2,
    });
  }

  public registerCampfire(x: number, y: number): void {
    this.campfirePos = { x, y };
    // Soft warm flickering firelight wash (balanced so flames & logs stay crisp!)
    this.addWarmPointLight(x, y - 6, 1.45, 0.30, 0.10, 0.011);
    this.addWarmPointLight(x, y - 8, 0.65, 0.18, 0.14, 0.019);
  }

  public update(dtSec: number, timeMs: number): void {
    // Gently breathing diagonal god rays
    for (const ray of this.godRays) {
      const wave = 0.8 + 0.24 * Math.sin(timeMs * 0.0007 + ray.phase);
      ray.img.setAlpha(ray.baseAlpha * wave);
    }

    // Flickering warm amber point lights (lampposts & campfire)
    for (const pl of this.pointLights) {
      const f =
        Math.sin(timeMs * pl.flickerSpeed + pl.phase) * 0.65 +
        Math.sin(timeMs * pl.flickerSpeed * 2.3 + pl.phase * 1.7) * 0.35;
      pl.img.setScale(pl.baseScale * (1 + f * pl.flickerAmp));
      pl.img.setAlpha(Math.max(0.15, pl.baseAlpha * (1 + f * pl.flickerAmp * 1.25)));
    }

    // Sunlit drifting pollen motes
    for (const m of this.motes) {
      m.baseX += m.speedX * dtSec;
      m.baseY += m.speedY * dtSec;
      if (m.baseX < 40) m.baseX = VILLAGE_WIDTH - 40;
      if (m.baseY > VILLAGE_HEIGHT - 40) m.baseY = 40;
      const sway = Math.sin(timeMs * 0.002 + m.phase) * 6;
      m.sprite.setPosition(m.baseX + sway, m.baseY);
      m.sprite.setAlpha(0.28 + 0.38 * (0.5 + 0.5 * Math.sin(timeMs * 0.003 + m.phase)));
    }

    // Rising campfire embers
    if (this.campfirePos) {
      this.emberSpawnTimer -= dtSec;
      if (this.emberSpawnTimer <= 0) {
        this.emberSpawnTimer = 0.22 + Math.random() * 0.18;
        const rect = this.scene.add.rectangle(
          this.campfirePos.x + (Math.random() - 0.5) * 14,
          this.campfirePos.y - 8,
          2,
          2,
          Math.random() > 0.4 ? 0xffe070 : 0xff9238
        );
        rect.setBlendMode(Phaser.BlendModes.ADD);
        rect.setDepth(this.campfirePos.y + 40);
        this.embers.push({
          rect,
          vx: -8 + (Math.random() - 0.5) * 14,
          vy: -18 - Math.random() * 14,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.5,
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
}
