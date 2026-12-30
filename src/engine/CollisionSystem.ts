export interface SolidRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Lightweight, deterministic circle-vs-AABB and map-bounds collision resolver.
 * Supports smooth wall sliding along both axes at 60 FPS with zero physics jitter.
 */
export class CollisionSystem {
  public mapWidth: number;
  public mapHeight: number;
  public solids: SolidRect[] = [];

  constructor(mapWidth: number, mapHeight: number) {
    this.mapWidth = mapWidth;
    this.mapHeight = mapHeight;
  }

  public addSolid(x: number, y: number, w: number, h: number): SolidRect {
    const rect: SolidRect = { x, y, w, h };
    this.solids.push(rect);
    return rect;
  }

  public removeSolid(rect: SolidRect): void {
    const idx = this.solids.indexOf(rect);
    if (idx !== -1) this.solids.splice(idx, 1);
  }

  public isPointBlocked(x: number, y: number, radius = 8): boolean {
    if (
      x < radius ||
      y < radius ||
      x > this.mapWidth - radius ||
      y > this.mapHeight - radius
    ) {
      return true;
    }
    for (let i = 0; i < this.solids.length; i++) {
      const r = this.solids[i];
      const closestX = Math.max(r.x, Math.min(x, r.x + r.w));
      const closestY = Math.max(r.y, Math.min(y, r.y + r.h));
      const dx = x - closestX;
      const dy = y - closestY;
      if (dx * dx + dy * dy < radius * radius) {
        return true;
      }
    }
    return false;
  }

  public moveCircle(
    x: number,
    y: number,
    dx: number,
    dy: number,
    radius: number
  ): { x: number; y: number } {
    let nx = x + dx;
    let ny = y;
    nx = Math.max(radius + 6, Math.min(this.mapWidth - radius - 6, nx));
    if (this.collidesAny(nx, ny, radius)) {
      nx = x;
    }

    ny = y + dy;
    ny = Math.max(radius + 6, Math.min(this.mapHeight - radius - 6, ny));
    if (this.collidesAny(nx, ny, radius)) {
      ny = y;
    }

    return { x: nx, y: ny };
  }

  private collidesAny(cx: number, cy: number, radius: number): boolean {
    const r2 = radius * radius;
    for (let i = 0; i < this.solids.length; i++) {
      const s = this.solids[i];
      const closestX = Math.max(s.x, Math.min(cx, s.x + s.w));
      const closestY = Math.max(s.y, Math.min(cy, s.y + s.h));
      const dx = cx - closestX;
      const dy = cy - closestY;
      if (dx * dx + dy * dy < r2) {
        return true;
      }
    }
    return false;
  }
}
