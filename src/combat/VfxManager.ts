import Phaser from 'phaser';

/**
 * Layered Additive VFX Engine (Phaser WebGL BlendModes.ADD):
 * Every combat skill and Phase 2 combo renders 3 layered additive passes:
 *   1) Wide translucent outer glow
 *   2) Saturated colored elemental body
 *   3) Thin pure-white inner core
 * With tapered crescent / ribbon shapes and anticipation -> impact -> fade curves.
 */
export class VfxManager {
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /**
   * Renders a tapered 3-layer additive crescent slash arc.
   */
  public spawnCrescentSlash(
    x: number,
    y: number,
    angle: number,
    radius: number,
    arcSpan: number,
    primaryColor: number,
    secondaryColor: number,
    durationMs = 260,
    thickness = 12
  ): void {
    const gfx = this.scene.add.graphics();
    gfx.setDepth(y + 120);
    gfx.setBlendMode(Phaser.BlendModes.ADD);

    const state = { t: 0 };
    this.scene.tweens.add({
      targets: state,
      t: 1,
      duration: durationMs,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        gfx.clear();
        const t = state.t;
        // Anticipation -> peak impact -> clean fade
        const alphaCurve = t < 0.2 ? t / 0.2 : Math.pow(1 - (t - 0.2) / 0.8, 1.4);
        const sweepStart = angle - arcSpan * 0.5 + t * arcSpan * 0.22;
        const sweepEnd = angle - arcSpan * 0.5 + Math.min(1, t * 1.65) * arcSpan;
        const r = radius * (0.86 + t * 0.2);

        // Pass 1: Wide translucent outer glow
        this.drawTaperedArc(
          gfx,
          x,
          y,
          r,
          sweepStart,
          sweepEnd,
          thickness * 2.1,
          primaryColor,
          0.26 * alphaCurve
        );
        // Pass 2: Saturated colored elemental body
        this.drawTaperedArc(
          gfx,
          x,
          y,
          r,
          sweepStart,
          sweepEnd,
          thickness * 1.05,
          secondaryColor,
          0.74 * alphaCurve
        );
        // Pass 3: Thin pure-white inner core
        this.drawTaperedArc(
          gfx,
          x,
          y,
          r,
          sweepStart + 0.06,
          sweepEnd - 0.04,
          Math.max(2, thickness * 0.36),
          0xffffff,
          0.95 * alphaCurve
        );
      },
      onComplete: () => gfx.destroy(),
    });
  }

  private drawTaperedArc(
    gfx: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    radius: number,
    startAng: number,
    endAng: number,
    maxWidth: number,
    color: number,
    alpha: number
  ): void {
    if (endAng <= startAng + 0.02 || alpha <= 0.01) return;
    const steps = 14;
    const outer: Array<{ x: number; y: number }> = [];
    const inner: Array<{ x: number; y: number }> = [];

    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const ang = startAng + (endAng - startAng) * u;
      // Tapered crescent envelope: razor thin at tips, bold in the sweeping center
      const taper = Math.sin(u * Math.PI);
      const halfW = maxWidth * 0.5 * Math.pow(taper, 0.75);
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      outer.push({ x: cx + cos * (radius + halfW), y: cy + sin * (radius + halfW) });
      inner.push({ x: cx + cos * Math.max(4, radius - halfW), y: cy + sin * Math.max(4, radius - halfW) });
    }

    gfx.fillStyle(color, alpha);
    gfx.beginPath();
    gfx.moveTo(outer[0].x, outer[0].y);
    for (let i = 1; i <= steps; i++) gfx.lineTo(outer[i].x, outer[i].y);
    for (let i = steps; i >= 0; i--) gfx.lineTo(inner[i].x, inner[i].y);
    gfx.closePath();
    gfx.fillPath();
  }

  /**
   * Renders a 3-layer additive piercing lance / dash wind ribbon between two points.
   */
  public spawnWindRibbon(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    primaryColor: number,
    secondaryColor: number,
    width = 16,
    durationMs = 280
  ): void {
    const gfx = this.scene.add.graphics();
    gfx.setDepth(Math.max(y1, y2) + 120);
    gfx.setBlendMode(Phaser.BlendModes.ADD);

    const ang = Math.atan2(y2 - y1, x2 - x1);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);

    const state = { t: 0 };
    this.scene.tweens.add({
      targets: state,
      t: 1,
      duration: durationMs,
      ease: 'Quad.easeOut',
      onUpdate: () => {
        gfx.clear();
        const t = state.t;
        const alpha = t < 0.18 ? t / 0.18 : 1 - (t - 0.18) / 0.82;
        const drawRibbon = (w: number, col: number, a: number) => {
          const hw = w * (1 - t * 0.45);
          const mx = (x1 + x2) * 0.5;
          const my = (y1 + y2) * 0.5;
          gfx.fillStyle(col, a);
          gfx.beginPath();
          gfx.moveTo(x1, y1);
          gfx.lineTo(mx + nx * hw, my + ny * hw);
          gfx.lineTo(x2, y2);
          gfx.lineTo(mx - nx * hw, my - ny * hw);
          gfx.closePath();
          gfx.fillPath();
        };

        drawRibbon(width * 1.9, primaryColor, 0.25 * alpha);
        drawRibbon(width * 0.95, secondaryColor, 0.72 * alpha);
        drawRibbon(Math.max(2, width * 0.32), 0xffffff, 0.95 * alpha);
      },
      onComplete: () => gfx.destroy(),
    });
  }

  /**
   * Renders a 3-layer additive expanding shockwave / nova / barrier ring.
   */
  public spawnAdditiveRing(
    x: number,
    y: number,
    maxRadius: number,
    primaryColor: number,
    secondaryColor: number,
    durationMs = 340,
    implode = false
  ): void {
    const gfx = this.scene.add.graphics();
    gfx.setDepth(y + 115);
    gfx.setBlendMode(Phaser.BlendModes.ADD);

    const state = { t: 0 };
    this.scene.tweens.add({
      targets: state,
      t: 1,
      duration: durationMs,
      ease: implode ? 'Cubic.easeIn' : 'Cubic.easeOut',
      onUpdate: () => {
        gfx.clear();
        const t = state.t;
        const r = implode ? maxRadius * (1 - t * 0.82) : maxRadius * (0.2 + t * 0.85);
        const alpha = t < 0.2 ? t / 0.2 : Math.pow(1 - (t - 0.2) / 0.8, 1.3);

        // Outer glow halo
        gfx.lineStyle(14 * (1 - t * 0.4), primaryColor, 0.24 * alpha);
        gfx.strokeCircle(x, y, r);
        // Subtle inner glow fill
        gfx.fillStyle(primaryColor, 0.1 * alpha);
        gfx.fillCircle(x, y, r * 0.92);
        // Saturated elemental body
        gfx.lineStyle(6 * (1 - t * 0.35), secondaryColor, 0.76 * alpha);
        gfx.strokeCircle(x, y, r);
        // Thin pure-white core
        gfx.lineStyle(2, 0xffffff, 0.95 * alpha);
        gfx.strokeCircle(x, y, r);
      },
      onComplete: () => gfx.destroy(),
    });
  }

  /**
   * Spawns a pixelated hit-impact spark burst (world_vfx_hit_spark) layered with crisp additive sparks.
   */
  public spawnHitSparks(x: number, y: number, color: number, count = 8): void {
    if (this.scene.textures.exists('world_vfx_hit_spark')) {
      const burst = this.scene.add.image(x, y, 'world_vfx_hit_spark');
      burst.setBlendMode(Phaser.BlendModes.ADD);
      burst.setDepth(y + 135);
      burst.setRotation((Math.random() - 0.5) * 1.4);
      const startScale = count >= 9 ? 0.56 : 0.42;
      burst.setScale(startScale * 0.55);
      if (color !== 0x7df5ff && color !== 0xffffff) {
        burst.setTint(color);
      }
      this.scene.tweens.add({
        targets: burst,
        scale: startScale * 1.25,
        alpha: 0,
        rotation: burst.rotation + (Math.random() > 0.5 ? 0.35 : -0.35),
        duration: 195,
        ease: 'Cubic.easeOut',
        onComplete: () => burst.destroy(),
      });
    }

    const subCount = Math.max(4, Math.min(8, count));
    for (let i = 0; i < subCount; i++) {
      const ang = (Math.PI * 2 * i) / subCount + (Math.random() - 0.5) * 0.5;
      const dist = 12 + Math.random() * 18;
      const spark = this.scene.add.rectangle(x, y, 4, 2, i % 2 === 0 ? 0xffffff : color);
      spark.setRotation(ang);
      spark.setDepth(y + 130);
      spark.setBlendMode(Phaser.BlendModes.ADD);
      this.scene.tweens.add({
        targets: spark,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        alpha: 0,
        scaleX: 0.2,
        duration: 180 + Math.random() * 110,
        ease: 'Quad.easeOut',
        onComplete: () => spark.destroy(),
      });
    }
  }

  /**
   * Spawns a pixelated glowing green spore / poison damage cloud burst (world_vfx_spore_burst).
   */
  public spawnSporeBurst(x: number, y: number, scale = 0.85): void {
    if (this.scene.textures.exists('world_vfx_spore_burst')) {
      const spore = this.scene.add.image(x, y, 'world_vfx_spore_burst');
      spore.setBlendMode(Phaser.BlendModes.ADD);
      spore.setDepth(y + 132);
      spore.setScale(scale * 0.45);
      spore.setAlpha(0.95);
      spore.setRotation((Math.random() - 0.5) * 0.7);
      this.scene.tweens.add({
        targets: spore,
        scale: scale * 1.18,
        alpha: 0,
        y: y - 6,
        duration: 340,
        ease: 'Cubic.easeOut',
        onComplete: () => spore.destroy(),
      });
    } else {
      this.spawnAdditiveRing(x, y, 24 * scale, 0x6ef26e, 0xd4ff9c, 260);
    }
  }

  /**
   * Spawns a homing 3-layer additive arcane bolt to target coordinates.
   */
  public spawnHomingBolt(
    startX: number,
    startY: number,
    getTargetPos: () => { x: number; y: number },
    primaryColor: number,
    secondaryColor: number,
    durationMs: number,
    onArrive: (hitX: number, hitY: number) => void
  ): void {
    const gfx = this.scene.add.graphics();
    gfx.setDepth(startY + 130);
    gfx.setBlendMode(Phaser.BlendModes.ADD);

    const curveOffset = (Math.random() - 0.5) * 44;
    const state = { t: 0 };
    const trail: Array<{ x: number; y: number }> = [];

    this.scene.tweens.add({
      targets: state,
      t: 1,
      duration: durationMs,
      ease: 'Sine.easeIn',
      onUpdate: () => {
        const target = getTargetPos();
        const t = state.t;
        const mx = (startX + target.x) * 0.5 + curveOffset;
        const my = (startY + target.y) * 0.5 - Math.abs(curveOffset) * 0.5;
        const inv = 1 - t;
        const bx = inv * inv * startX + 2 * inv * t * mx + t * t * target.x;
        const by = inv * inv * startY + 2 * inv * t * my + t * t * target.y;

        trail.push({ x: bx, y: by });
        if (trail.length > 7) trail.shift();

        gfx.clear();
        gfx.setDepth(by + 130);
        for (let i = 1; i < trail.length; i++) {
          const u = i / trail.length;
          gfx.lineStyle(8 * u, primaryColor, 0.28 * u);
          gfx.lineBetween(trail[i - 1].x, trail[i - 1].y, trail[i].x, trail[i].y);
          gfx.lineStyle(4 * u, secondaryColor, 0.72 * u);
          gfx.lineBetween(trail[i - 1].x, trail[i - 1].y, trail[i].x, trail[i].y);
        }
        gfx.fillStyle(primaryColor, 0.35);
        gfx.fillCircle(bx, by, 9);
        gfx.fillStyle(secondaryColor, 0.85);
        gfx.fillCircle(bx, by, 5);
        gfx.fillStyle(0xffffff, 1);
        gfx.fillCircle(bx, by, 2.5);
      },
      onComplete: () => {
        const target = getTargetPos();
        gfx.destroy();
        this.spawnAdditiveRing(target.x, target.y, 26, primaryColor, secondaryColor, 220);
        this.spawnHitSparks(target.x, target.y, secondaryColor, 7);
        onArrive(target.x, target.y);
      },
    });
  }

  /**
   * Floating pixel-crisp damage / heal / combo callout numbers.
   */
  public spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color = '#ffffff',
    size = 12
  ): void {
    const label = this.scene.add.text(x + (Math.random() - 0.5) * 10, y - 14, text, {
      fontFamily: '"Silkscreen", monospace',
      fontSize: `${size}px`,
      color,
      stroke: '#1a120d',
      strokeThickness: 3,
    });
    label.setOrigin(0.5);
    label.setDepth(y + 400);

    this.scene.tweens.add({
      targets: label,
      y: y - 36,
      alpha: 0,
      duration: 720,
      ease: 'Cubic.easeOut',
      onComplete: () => label.destroy(),
    });
  }
}
