import Phaser from 'phaser';
import { getRenderDpr } from './PhaserGame';

/**
 * Responsive HiDPI JRPG Camera Controller:
 * - Renders at full native window.devicePixelRatio for razor-sharp maps & pixel art
 * - Close, readable logical zoom (~1.55x mobile/tablet, ~2.05x desktop) scaled by DPR
 * - Smooth follow on Raseo with strict clamping inside map bounds
 */
export class CameraController {
  private scene: Phaser.Scene;
  private mapWidth: number;
  private mapHeight: number;
  private onResizeBound: () => void;

  constructor(scene: Phaser.Scene, mapWidth: number, mapHeight: number) {
    this.scene = scene;
    this.mapWidth = mapWidth;
    this.mapHeight = mapHeight;
    this.onResizeBound = () => this.applyZoom();
  }

  public attach(target: Phaser.GameObjects.GameObject): void {
    const cam = this.scene.cameras.main;
    cam.setBounds(0, 0, this.mapWidth, this.mapHeight);
    cam.startFollow(target, true, 0.14, 0.14);
    cam.roundPixels = true;
    this.applyZoom();
    this.scene.scale.on('resize', this.onResizeBound);
  }

  public applyZoom(): void {
    const cam = this.scene.cameras.main;
    if (!cam) return;
    const dpr = getRenderDpr();
    const w = this.scene.scale.width;
    const h = this.scene.scale.height;
    const cssW = w / dpr;
    const cssH = h / dpr;
    const minCss = Math.min(cssW, cssH);

    // Prominent Sea of Stars logical zoom (~1.55x mobile/tablet, ~2.05x desktop) scaled by native DPR
    const logicalZoom = cssW <= 900 || minCss <= 540 ? 1.55 : 2.05;
    let zoom = logicalZoom * dpr;

    // Ensure viewport never shows outside map bounds
    const minZoomX = w / this.mapWidth;
    const minZoomY = h / this.mapHeight;
    zoom = Math.max(zoom, minZoomX, minZoomY);

    cam.setZoom(Number(zoom.toFixed(3)));
  }

  public shake(durationMs = 110, intensity = 0.006): void {
    this.scene.cameras.main.shake(durationMs, intensity, true);
  }

  public destroy(): void {
    this.scene.scale.off('resize', this.onResizeBound);
  }
}
