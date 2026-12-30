import Phaser from 'phaser';

export interface ActiveTelegraph {
  id: number;
  shape: 'circle' | 'cone' | 'line';
  x: number;
  y: number;
  radius: number;
  angle: number;
  elapsed: number;
  duration: number;
  cancelled: boolean;
  onImpact: () => void;
  gfx: Phaser.GameObjects.Graphics;
}

/**
 * Enemy Telegraph Renderer:
 * Replaces flat circles with a pulsing dark-red border and an expanding
 * translucent crimson fill synced strictly to impact timing (0 -> 1).
 */
export class TelegraphRenderer {
  private scene: Phaser.Scene;
  private telegraphs: ActiveTelegraph[] = [];
  private nextId = 1;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  public spawn(
    shape: 'circle' | 'cone' | 'line',
    x: number,
    y: number,
    radius: number,
    angle: number,
    durationSec: number,
    onImpact: () => void
  ): ActiveTelegraph {
    const gfx = this.scene.add.graphics();
    gfx.setDepth(5);
    const t: ActiveTelegraph = {
      id: this.nextId++,
      shape,
      x,
      y,
      radius,
      angle,
      elapsed: 0,
      duration: Math.max(0.25, durationSec),
      cancelled: false,
      onImpact,
      gfx,
    };
    this.telegraphs.push(t);
    return t;
  }

  public cancel(telegraph: ActiveTelegraph | null | undefined): void {
    if (!telegraph) return;
    telegraph.cancelled = true;
    telegraph.gfx.destroy();
  }

  public update(dtSec: number, timeMs: number): void {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      if (t.cancelled) {
        this.telegraphs.splice(i, 1);
        continue;
      }

      t.elapsed += dtSec;
      const progress = Math.min(1, t.elapsed / t.duration);
      const pulse = 0.5 + 0.5 * Math.sin(timeMs * 0.022);
      const borderColor = progress > 0.82 ? 0xff4d5a : pulse > 0.5 ? 0xb81d2b : 0x73101a;
      const borderAlpha = 0.72 + pulse * 0.25;

      t.gfx.clear();

      if (t.shape === 'circle') {
        // Outer subtle warning wash
        t.gfx.fillStyle(0x6e0e19, 0.14);
        t.gfx.fillCircle(t.x, t.y, t.radius);

        // Expanding translucent impact fill synced to exact windup progress
        t.gfx.fillStyle(0xd92638, 0.26 + progress * 0.22);
        t.gfx.fillCircle(t.x, t.y, t.radius * progress);

        // Crisp pulsing dark-red border
        t.gfx.lineStyle(2.5, borderColor, borderAlpha);
        t.gfx.strokeCircle(t.x, t.y, t.radius);

        // Inner leading edge ring
        t.gfx.lineStyle(1.2, 0xff7580, 0.65);
        t.gfx.strokeCircle(t.x, t.y, Math.max(2, t.radius * progress));
      } else if (t.shape === 'cone') {
        const halfSpread = 0.62;
        const startA = t.angle - halfSpread;
        const endA = t.angle + halfSpread;

        // Outer silhouette
        t.gfx.fillStyle(0x6e0e19, 0.14);
        t.gfx.slice(t.x, t.y, t.radius, startA, endA, false);
        t.gfx.fillPath();

        // Expanding fill
        t.gfx.fillStyle(0xd92638, 0.28 + progress * 0.22);
        t.gfx.slice(t.x, t.y, t.radius * progress, startA, endA, false);
        t.gfx.fillPath();

        // Pulsing dark-red border
        t.gfx.lineStyle(2.5, borderColor, borderAlpha);
        t.gfx.slice(t.x, t.y, t.radius, startA, endA, false);
        t.gfx.closePath();
        t.gfx.strokePath();
      } else {
        // Line / charge telegraph
        const halfW = 14;
        const cos = Math.cos(t.angle);
        const sin = Math.sin(t.angle);
        const nx = -sin * halfW;
        const ny = cos * halfW;
        const fullLen = t.radius * 1.45;
        const curLen = fullLen * progress;

        const drawBox = (len: number, fill: number, alpha: number, stroke = false) => {
          const ex = t.x + cos * len;
          const ey = t.y + sin * len;
          t.gfx.beginPath();
          t.gfx.moveTo(t.x + nx, t.y + ny);
          t.gfx.lineTo(ex + nx, ey + ny);
          t.gfx.lineTo(ex - nx, ey - ny);
          t.gfx.lineTo(t.x - nx, t.y - ny);
          t.gfx.closePath();
          if (stroke) {
            t.gfx.lineStyle(2.5, fill, alpha);
            t.gfx.strokePath();
          } else {
            t.gfx.fillStyle(fill, alpha);
            t.gfx.fillPath();
          }
        };

        drawBox(fullLen, 0x6e0e19, 0.14);
        drawBox(curLen, 0xd92638, 0.28 + progress * 0.22);
        drawBox(fullLen, borderColor, borderAlpha, true);
      }

      if (t.elapsed >= t.duration) {
        t.gfx.destroy();
        this.telegraphs.splice(i, 1);
        t.onImpact();
      }
    }
  }

  public clearAll(): void {
    for (const t of this.telegraphs) {
      t.gfx.destroy();
    }
    this.telegraphs = [];
  }
}
