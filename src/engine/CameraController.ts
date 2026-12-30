import Phaser from 'phaser';

/**
 * Responsive JRPG Camera Controller:
 * - Close, readable zoom (~1.25x on mobile/tablet, ~1.65x on desktop)
 * - Smooth follow on Raseo with strict clamping inside map bounds
 * - Tactile screen shake helper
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
    const w = this.scene.scale.width;
    const h = this.scene.scale.height;
    const minDim = Math.min(w, h);

    // Prominent Sea of Stars camera zoom (~1.55x mobile/tablet, ~2.05x desktop)
    // so our tall 32x48 characters read crisply and heroically on screen!
    let zoom = w <= 900 || minDim <= 540 ? 1.55 : 2.05;

    // Ensure viewport never shows outside map bounds
    const minZoomX = w / this.mapWidth;
    const minZoomY = h / this.mapHeight;
    zoom = Math.max(zoom, minZoomX, minZoomY);

    cam.setZoom(Number(zoom.toFixed(2)));
  }

  public shake(durationMs = 110, intensity = 0.006): void {
    this.scene.cameras.main.shake(durationMs, intensity, true);
  }

  public destroy(): void {
    this.scene.scale.off('resize', this.onResizeBound);
  }
}
