import Phaser from 'phaser';

/**
 * Pixel-buffer helper for authentic 16-bit pixel art:
 * supports exact integer pixel plotting, shading ramps, and automatic 1px #1a120d dark outlines.
 */
export class PixelCanvas {
  public canvas: HTMLCanvasElement;
  public ctx: CanvasRenderingContext2D;
  public w: number;
  public h: number;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    const ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Could not create 2D context');
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;
  }

  px(x: number, y: number, color: string): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(ix, iy, 1, 1);
  }

  rect(x: number, y: number, w: number, h: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, color: string): void {
    this.ctx.fillStyle = color;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1.0) {
          this.ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  /**
   * Adds a crisp 1px dark outline (#1a120d) around all opaque pixels.
   */
  outline(color = '#1a120d'): void {
    const img = this.ctx.getImageData(0, 0, this.w, this.h);
    const d = img.data;
    const out: Array<[number, number]> = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const a = d[(y * this.w + x) * 4 + 3];
        if (a > 0) continue;
        const hasSolid =
          (x > 0 && d[(y * this.w + (x - 1)) * 4 + 3] > 20) ||
          (x < this.w - 1 && d[(y * this.w + (x + 1)) * 4 + 3] > 20) ||
          (y > 0 && d[((y - 1) * this.w + x) * 4 + 3] > 20) ||
          (y < this.h - 1 && d[((y + 1) * this.w + x) * 4 + 3] > 20);
        if (hasSolid) out.push([x, y]);
      }
    }
    this.ctx.fillStyle = color;
    for (const [x, y] of out) {
      this.ctx.fillRect(x, y, 1, 1);
    }
  }

  /**
   * Paints a true smooth elliptical, borderless, semi-transparent dark-slate drop shadow
   * BEHIND an already-outlined sprite (scaled unit-circle gradient fades cleanly to 0 on ALL edges!).
   */
  softGroundShadow(cx: number, cy: number, rx: number, ry: number, alpha = 0.42): void {
    const safeRy = Math.max(1.5, Math.min(ry, this.h - cy - 0.5, cy - 0.5));
    const safeRx = Math.max(2, Math.min(rx, cx - 1, this.w - cx - 1));
    this.ctx.save();
    this.ctx.globalCompositeOperation = 'destination-over';
    this.ctx.translate(cx, cy);
    // Subtle diagonal skew toward bottom-left (sun is upper-right)
    this.ctx.transform(1, 0, -0.28, 1, 0, 0);
    this.ctx.scale(safeRx, safeRy);
    const grad = this.ctx.createRadialGradient(0, 0, 0.08, 0, 0, 1.0);
    grad.addColorStop(0, `rgba(15, 22, 38, ${alpha})`);
    grad.addColorStop(0.55, `rgba(15, 22, 38, ${(alpha * 0.55).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(15, 22, 38, 0)');
    this.ctx.fillStyle = grad;
    this.ctx.beginPath();
    this.ctx.arc(0, 0, 1.0, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();
  }
}

export function registerCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  canvas: HTMLCanvasElement
): void {
  if (scene.textures.exists(key)) return;
  scene.textures.addCanvas(key, canvas);
}

function hash2d(x: number, y: number, seed = 1337): number {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

/**
 * Generates crisp 16-bit Sea of Stars–inspired environment tiles, village props,
 * dungeon flagstones, deepwood roots, chests, gathering nodes, and ground drops.
 */
export function buildEnvironmentTextures(scene: Phaser.Scene): void {
  // 1. VILLAGE SUNLIT GRASS TILES (4 organic variants, 32x32 seamless)
  for (let v = 0; v < 4; v++) {
    const p = new PixelCanvas(32, 32);
    p.rect(0, 0, 32, 32, '#5e9e4c');
    // Organic dithered sunlit grass patches
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const h = hash2d(x, y, 10 + v * 31);
        if (h > 0.86) p.px(x, y, '#73b859');
        else if (h > 0.78) p.px(x, y, '#68ab51');
        else if (h < 0.14) p.px(x, y, '#4f8c42');
        else if (h < 0.05) p.px(x, y, '#447a3a');
      }
    }
    // Delicate grass tufts & tiny sunlit blades
    for (let t = 0; t < 4; t++) {
      const tx = 4 + Math.floor(hash2d(t, v, 51) * 24);
      const ty = 5 + Math.floor(hash2d(v, t, 89) * 22);
      p.px(tx, ty, '#3f7337');
      p.px(tx - 1, ty - 1, '#84cc62');
      p.px(tx, ty - 2, '#99de6d');
      p.px(tx + 1, ty - 1, '#75bd57');
    }
    // Occasional tiny warm woodland wildflower on variant 3
    if (v === 3) {
      p.px(11, 14, '#fff29c');
      p.px(12, 14, '#ffda59');
      p.px(23, 22, '#ffeef5');
      p.px(23, 23, '#f29eb6');
    }
    registerCanvasTexture(scene, `tile_grass_${v}`, p.canvas);
  }

  // 2. WARM WOODLAND PATH / COBBLESTONE TILE (organic rounded sun-warmed dirt & pebbles)
  for (let v = 0; v < 2; v++) {
    const p = new PixelCanvas(32, 32);
    p.rect(0, 0, 32, 32, '#c8a574');
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const h = hash2d(x, y, 200 + v * 17);
        if (h > 0.84) p.px(x, y, '#dab987');
        else if (h < 0.16) p.px(x, y, '#b38e5e');
        else if (h < 0.04) p.px(x, y, '#9c784b');
      }
    }
    // Soft sun-baked stepping pebbles
    const pebbles = v === 0 ? [[7, 8, 5, 4], [20, 17, 6, 4], [10, 24, 5, 3]] : [[14, 7, 6, 4], [6, 19, 5, 4], [22, 23, 5, 3]];
    for (const [px, py, pw, ph] of pebbles) {
      p.rect(px, py + 1, pw, ph, '#9e7c50');
      p.rect(px, py, pw, ph - 1, '#d8bc93');
      p.rect(px + 1, py, pw - 2, 1, '#edd5ad');
    }
    registerCanvasTexture(scene, `tile_path_${v}`, p.canvas);
  }

  // 3. DOORWAY STEPPING STONES (warm flagstones placed in front of village buildings)
  {
    const p = new PixelCanvas(44, 22);
    const stones = [
      [5, 4, 13, 8],
      [21, 3, 15, 9],
      [11, 12, 14, 7],
      [28, 12, 11, 6],
    ];
    for (const [sx, sy, sw, sh] of stones) {
      p.rect(sx, sy + 1, sw, sh, '#6d5d4b');
      p.rect(sx + 1, sy, sw - 2, sh - 1, '#cbbba1');
      p.rect(sx + 1, sy, sw - 3, 2, '#e3d5bc');
      p.px(sx + sw - 2, sy + sh - 2, '#9c8c76');
    }
    p.outline('#352a20');
    registerCanvasTexture(scene, 'prop_stepping_stones', p.canvas);
  }

  // 4. ORGANIC GRASS TUFT & BORDER PEBBLES PROP
  {
    const p = new PixelCanvas(20, 14);
    p.rect(4, 9, 12, 3, 'rgba(15, 22, 38, 0.22)');
    p.px(6, 9, '#3a6e34');
    p.px(7, 8, '#5ea849');
    p.px(7, 7, '#8ad463');
    p.px(8, 6, '#b0eb78');
    p.px(10, 8, '#4e9140');
    p.px(11, 7, '#7cc458');
    p.px(12, 6, '#a5e374');
    p.px(13, 8, '#65ad4c');
    p.rect(3, 10, 3, 2, '#b8a890');
    p.px(3, 10, '#dfd2bc');
    p.rect(14, 10, 2, 2, '#a3937c');
    registerCanvasTexture(scene, 'prop_grass_tuft', p.canvas);
  }

  // 5. ANIMATED VILLAGE POND WATER (3 shimmer frames, 32x32)
  for (let f = 0; f < 3; f++) {
    const p = new PixelCanvas(32, 32);
    p.rect(0, 0, 32, 32, '#2d8aa6');
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const h = hash2d(x, y, 400);
        if (h > 0.85) p.px(x, y, '#389eb8');
        else if (h < 0.14) p.px(x, y, '#257691');
      }
    }
    const shift = f * 5;
    p.rect((6 + shift) % 24, 7, 7, 1, '#9beeff');
    p.rect((18 + shift) % 24, 15, 6, 1, '#b8f7ff');
    p.rect((10 + shift) % 24, 24, 8, 1, '#7de0f5');
    registerCanvasTexture(scene, `tile_water_${f}`, p.canvas);
  }

  // 6. WOODEN ANGLER PIER (for Old Finn's Eastern Pond)
  {
    const p = new PixelCanvas(56, 30);
    // Support pilings
    for (const px of [5, 25, 45]) {
      p.rect(px, 6, 5, 20, '#593b25');
      p.rect(px + 1, 6, 2, 18, '#7a5233');
    }
    // Planks
    for (let x = 2; x < 52; x += 6) {
      p.rect(x, 8, 5, 14, '#a67446');
      p.rect(x, 8, 4, 2, '#cf9961');
      p.rect(x, 20, 5, 2, '#734d2c');
      p.px(x + 2, 10, '#4a311d');
      p.px(x + 2, 18, '#4a311d');
    }
    p.outline('#1a120d');
    p.softGroundShadow(26, 24, 24, 5, 0.36);
    registerCanvasTexture(scene, 'prop_pier', p.canvas);
  }

  // 7. SUNLIT MOSSY OAK TREE (rich layered Sea of Stars canopy + borderless angled shadow)
  {
    const p = new PixelCanvas(58, 68);
    // Gnarled trunk & roots
    p.rect(23, 38, 12, 20, '#6e472b');
    p.rect(24, 38, 5, 19, '#8c5c38');
    p.rect(25, 40, 2, 14, '#ab764b');
    p.rect(19, 53, 5, 5, '#593822');
    p.rect(34, 54, 5, 4, '#593822');
    // Moss on trunk
    p.rect(24, 49, 4, 3, '#5da84d');
    p.rect(25, 49, 2, 1, '#8be067');
    // Canopy silhouette (dark base -> mid -> sunlit top-left clusters)
    p.ellipse(29, 27, 23, 18, '#285732');
    p.ellipse(19, 31, 13, 11, '#285732');
    p.ellipse(39, 31, 13, 11, '#285732');

    p.ellipse(28, 25, 21, 16, '#3e7d3d');
    p.ellipse(18, 28, 11, 9, '#3e7d3d');
    p.ellipse(38, 28, 11, 9, '#3e7d3d');

    // Sunlit mid-leaf puffs
    p.ellipse(24, 21, 15, 11, '#5ea84c');
    p.ellipse(16, 24, 9, 7, '#5ea84c');
    p.ellipse(34, 22, 10, 8, '#539945');

    // Top-left golden sunlit highlight puffs
    p.ellipse(20, 16, 10, 7, '#82cc58');
    p.ellipse(14, 20, 6, 4, '#82cc58');
    p.ellipse(27, 14, 7, 4, '#a6e36b');
    p.ellipse(18, 14, 5, 3, '#c4f285');
    // Leaf cluster texture dots
    for (let i = 0; i < 24; i++) {
      const lx = 12 + Math.floor(hash2d(i, 1, 777) * 34);
      const ly = 12 + Math.floor(hash2d(i, 2, 777) * 24);
      p.px(lx, ly, lx < 28 && ly < 22 ? '#b8ed7b' : '#2f6336');
    }
    p.outline('#1a120d');
    p.softGroundShadow(24, 59, 20, 7.5, 0.35);
    registerCanvasTexture(scene, 'prop_tree', p.canvas);
  }

  // 8. COZY HEARTHFIRE (3 animated ember frames, 38x38)
  for (let f = 0; f < 3; f++) {
    const p = new PixelCanvas(38, 38);
    // Stone ring
    for (let a = 0; a < 10; a++) {
      const ang = (a / 10) * Math.PI * 2;
      const sx = 19 + Math.cos(ang) * 11;
      const sy = 25 + Math.sin(ang) * 6;
      p.ellipse(sx, sy, 4, 3, '#736c66');
      p.ellipse(sx - 0.5, sy - 0.5, 2.5, 1.8, '#a69e94');
    }
    // Charred logs
    p.rect(12, 22, 14, 3, '#523420');
    p.rect(15, 20, 8, 5, '#6e452a');
    // Layered warm campfire flame
    const wobble = f === 1 ? -1 : f === 2 ? 1 : 0;
    p.ellipse(19 + wobble, 18, 6, 8, '#e85824');
    p.ellipse(19, 19, 4.5, 6, '#ff9c2b');
    p.ellipse(19 - wobble * 0.5, 20, 2.5, 4, '#fff29c');
    // Rising sparks
    p.px(15 + f * 2, 9 - f, '#ffe275');
    p.px(23 - f, 7 + f, '#ff9b42');
    p.outline('#1a120d');
    p.softGroundShadow(17, 29, 15, 6.5, 0.34);
    registerCanvasTexture(scene, `prop_hearth_${f}`, p.canvas);
  }

  // 9. MOSSVEIL RUINS FLAGSTONES (Soft weathered staggered courses, low-contrast mortar, mossy cracks, pebbles — NO harsh dark grid!)
  for (let v = 0; v < 4; v++) {
    const p = new PixelCanvas(32, 32);
    // Warm soft weathered stone mortar base (extra low contrast for clean readability)
    p.rect(0, 0, 32, 32, '#6b736c');
    const courses = [
      { y: 0, h: 10, offset: (v % 2) * 8 },
      { y: 11, h: 10, offset: ((v + 1) % 2) * 10 + 4 },
      { y: 22, h: 9, offset: (v % 2) * 5 + 2 },
    ];
    for (const c of courses) {
      let x = -c.offset;
      let idx = 0;
      while (x < 32) {
        const bw = 13 + ((idx + v) % 3) * 3;
        const shade = (idx + v + c.y) % 3;
        const fill = shade === 0 ? '#798179' : shade === 1 ? '#747c74' : '#7f877e';
        const hi = shade === 0 ? '#878f86' : '#828a81';
        p.rect(x + 1, c.y + 1, bw - 2, c.h - 1, fill);
        // Subtle top-left sunlit bevel
        p.rect(x + 1, c.y + 1, bw - 3, 1, hi);
        x += bw;
        idx++;
      }
    }
    // Subtle weathering speckles
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const h = hash2d(x, y, 900 + v * 29);
        if (h > 0.93) p.px(x, y, '#91998e');
        else if (h < 0.06) p.px(x, y, '#59615b');
      }
    }
    // Mossy cracks & small pebbles on variants 1..3
    if (v >= 1) {
      const mx = 6 + v * 6;
      const my = 10 + (v % 2) * 11;
      p.rect(mx, my, 5, 2, '#4e8a4a');
      p.rect(mx + 1, my, 3, 1, '#75bd60');
      p.px(mx + 4, my + 1, '#3e703d');
    }
    if (v === 2 || v === 3) {
      p.rect(22, 6, 3, 2, '#999e94');
      p.px(22, 6, '#b4b8ae');
      p.rect(7, 26, 2, 2, '#8b9187');
    }
    registerCanvasTexture(scene, `tile_ruins_${v}`, p.canvas);
  }

  // 10. MOSSVEIL RUINS WALL & PILLAR OBSTACLES
  {
    const p = new PixelCanvas(32, 32);
    p.rect(0, 0, 32, 32, '#3d4542');
    // Top cap
    p.rect(0, 0, 32, 16, '#57615c');
    p.rect(1, 1, 30, 2, '#737f78');
    // Stone bricks on front face
    p.rect(1, 17, 14, 6, '#48524e');
    p.rect(16, 17, 15, 6, '#4f5954');
    p.rect(1, 24, 9, 7, '#424b47');
    p.rect(11, 24, 19, 7, '#4a5450');
    // Hanging emerald moss vines
    p.rect(5, 13, 6, 5, '#468247');
    p.rect(6, 12, 4, 3, '#6eb85a');
    p.rect(21, 14, 5, 4, '#468247');
    p.rect(22, 13, 3, 2, '#7bc963');
    registerCanvasTexture(scene, 'tile_ruins_wall', p.canvas);
  }

  // 11. MISTY EMERALD DEEPWOOD GROUND (lush misty forest floor, gnarled roots, glowing spores)
  for (let v = 0; v < 4; v++) {
    const p = new PixelCanvas(32, 32);
    p.rect(0, 0, 32, 32, '#2d5742');
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const h = hash2d(x, y, 1200 + v * 41);
        if (h > 0.85) p.px(x, y, '#3b6e50');
        else if (h > 0.76) p.px(x, y, '#336148');
        else if (h < 0.14) p.px(x, y, '#234736');
      }
    }
    // Gnarled ancient roots threading the floor
    if (v === 1 || v === 3) {
      p.rect(2, 13, 14, 3, '#523b2a');
      p.rect(3, 13, 12, 1, '#73533b');
      p.rect(14, 15, 12, 3, '#4a3526');
      p.rect(15, 15, 10, 1, '#694c36');
    }
    // Glowing bioluminescent spores
    if (v === 2 || v === 3) {
      const sx = v === 2 ? 9 : 22;
      const sy = v === 2 ? 21 : 9;
      p.ellipse(sx, sy, 3, 3, 'rgba(90, 245, 185, 0.25)');
      p.px(sx, sy, '#9dffdb');
      p.px(sx + 1, sy, '#54e8ae');
    }
    registerCanvasTexture(scene, `tile_deepwood_${v}`, p.canvas);
  }

  {
    const p = new PixelCanvas(32, 32);
    p.rect(0, 0, 32, 32, '#1b382b');
    p.ellipse(16, 14, 15, 12, '#244d38');
    p.ellipse(13, 11, 10, 7, '#346e4b');
    p.ellipse(11, 9, 6, 4, '#509c60');
    // Thick gnarled trunk wall base
    p.rect(4, 21, 24, 10, '#473021');
    p.rect(6, 22, 8, 8, '#664630');
    // Glowing spore buds
    p.px(22, 16, '#8affd4');
    p.px(9, 25, '#ffd86e');
    registerCanvasTexture(scene, 'tile_deepwood_wall', p.canvas);
  }

  // 12. TREASURE CHESTS (closed & open)
  for (const open of [false, true]) {
    const p = new PixelCanvas(28, 26);
    p.rect(4, 10, 20, 12, '#7d4d27');
    p.rect(5, 11, 18, 10, '#9c6434');
    // Gold bands
    p.rect(4, 10, 3, 12, '#e0a938');
    p.rect(21, 10, 3, 12, '#e0a938');
    p.rect(4, 14, 20, 2, '#b88225');
    if (open) {
      p.rect(5, 4, 18, 7, '#5c361a');
      p.rect(6, 5, 16, 5, '#3b2110');
      p.rect(8, 11, 12, 3, '#ffe478');
    } else {
      p.rect(4, 6, 20, 6, '#b8793e');
      p.rect(5, 6, 18, 2, '#d99a59');
      p.rect(12, 11, 4, 5, '#ffd95e');
      p.px(13, 13, '#523418');
    }
    p.outline('#1a120d');
    p.softGroundShadow(12, 22, 11, 4, 0.35);
    registerCanvasTexture(scene, open ? 'prop_chest_open' : 'prop_chest_closed', p.canvas);
  }

  // 13. GATHERING NODES (herb, oak_timber, iron_ore, emerald_shard)
  {
    // Mossleaf Herb
    const p = new PixelCanvas(26, 26);
    p.ellipse(9, 15, 5, 5, '#3a803f');
    p.ellipse(17, 15, 5, 5, '#3a803f');
    p.ellipse(13, 12, 6, 6, '#5dc45a');
    p.ellipse(11, 10, 4, 3, '#8fe876');
    p.px(10, 12, '#ffe97a');
    p.px(16, 13, '#ffe97a');
    p.outline('#1a120d');
    p.softGroundShadow(11, 21, 9, 3.8, 0.32);
    registerCanvasTexture(scene, 'node_moss_herb', p.canvas);
  }
  {
    // Oak Timber Stump/Logs
    const p = new PixelCanvas(28, 26);
    p.rect(5, 11, 18, 10, '#784c29');
    p.rect(6, 12, 16, 4, '#9e6739');
    p.ellipse(14, 11, 9, 4, '#d9a76a');
    p.ellipse(14, 11, 5, 2, '#b88246');
    p.rect(18, 16, 5, 3, '#61b553');
    p.outline('#1a120d');
    p.softGroundShadow(12, 21, 10, 4, 0.34);
    registerCanvasTexture(scene, 'node_oak_timber', p.canvas);
  }
  {
    // Iron Ore Vein
    const p = new PixelCanvas(28, 26);
    p.ellipse(14, 15, 10, 8, '#69727a');
    p.ellipse(12, 13, 7, 5, '#86929c');
    p.rect(9, 10, 5, 4, '#c7d9e8');
    p.rect(16, 14, 4, 3, '#b5cadb');
    p.px(10, 10, '#ffffff');
    p.outline('#1a120d');
    p.softGroundShadow(12, 22, 11, 4, 0.35);
    registerCanvasTexture(scene, 'node_iron_ore', p.canvas);
  }
  {
    // Emerald Shard Crystal Cluster
    const p = new PixelCanvas(28, 28);
    p.rect(11, 5, 6, 17, '#22a872');
    p.rect(12, 6, 3, 15, '#59f2ae');
    p.rect(12, 6, 1, 8, '#c7ffe6');
    p.rect(6, 12, 5, 10, '#1c8c60');
    p.rect(7, 13, 2, 8, '#4be09d');
    p.rect(17, 11, 5, 11, '#1c8c60');
    p.rect(18, 12, 2, 9, '#59f2ae');
    p.outline('#1a120d');
    p.softGroundShadow(12, 23, 10, 4, 0.34);
    registerCanvasTexture(scene, 'node_emerald_shard', p.canvas);
  }

  // 14. DUNGEON PORTAL ARCHWAY & TRAINING DUMMY
  {
    const p = new PixelCanvas(64, 72);
    // Stone arch pillars
    p.rect(8, 18, 12, 46, '#656e6a');
    p.rect(10, 19, 4, 44, '#838f88');
    p.rect(44, 18, 12, 46, '#656e6a');
    p.rect(46, 19, 4, 44, '#838f88');
    // Archway top
    p.ellipse(32, 20, 24, 14, '#656e6a');
    p.ellipse(32, 18, 21, 11, '#7c8780');
    // Glowing emerald vortex inside arch
    p.ellipse(32, 40, 14, 20, '#1c6e59');
    p.ellipse(32, 40, 11, 16, '#39c793');
    p.ellipse(32, 39, 7, 11, '#85ffd0');
    p.ellipse(32, 38, 3, 6, '#ebfff8');
    // Moss on top of arch
    p.ellipse(22, 10, 8, 4, '#59ad4e');
    p.ellipse(42, 11, 7, 4, '#4e9946');
    p.outline('#1a120d');
    p.softGroundShadow(28, 65, 26, 7, 0.38);
    registerCanvasTexture(scene, 'prop_portal', p.canvas);
  }
  {
    // Sparring Dummy (near Tiffany's Dojo for testing skills & combos right in the village!)
    const p = new PixelCanvas(28, 36);
    p.rect(12, 20, 4, 12, '#754b28');
    p.rect(5, 13, 18, 4, '#8f5e35');
    p.rect(9, 12, 10, 12, '#cfa76b');
    p.rect(10, 13, 4, 10, '#e6c48a');
    p.ellipse(14, 8, 5, 5, '#d9b377');
    p.px(12, 8, '#3b2414');
    p.px(16, 8, '#3b2414');
    p.rect(10, 18, 8, 2, '#b84239');
    p.outline('#1a120d');
    p.softGroundShadow(12, 32, 9, 3.8, 0.34);
    registerCanvasTexture(scene, 'prop_dummy', p.canvas);
  }

  // 15. PHYSICAL FLOOR LOOT DROPS (coin + material gems)
  {
    const p = new PixelCanvas(16, 16);
    p.ellipse(8, 7, 5, 5, '#e8a220');
    p.ellipse(7.5, 6.5, 3.5, 3.5, '#ffd954');
    p.px(6, 5, '#fff9cc');
    p.outline('#1a120d');
    p.softGroundShadow(7, 13, 5, 2.2, 0.35);
    registerCanvasTexture(scene, 'drop_coin', p.canvas);
  }
  {
    const p = new PixelCanvas(18, 18);
    p.rect(5, 5, 8, 8, '#4be69d');
    p.rect(6, 6, 4, 4, '#b8ffe0');
    p.px(7, 6, '#ffffff');
    p.outline('#1a120d');
    p.softGroundShadow(8, 15, 6, 2.4, 0.35);
    registerCanvasTexture(scene, 'drop_material', p.canvas);
  }

  // 16. FALLBACK SIGNPOST / LANTERN + SOFT RADIAL LIGHT GLOW
  {
    const p = new PixelCanvas(18, 30);
    p.rect(7, 10, 4, 17, '#6b4528');
    p.rect(8, 10, 2, 16, '#8f6039');
    p.rect(5, 4, 8, 7, '#ffd666');
    p.rect(6, 5, 6, 5, '#fff5b8');
    p.rect(4, 3, 10, 2, '#3d3028');
    p.outline('#1a120d');
    p.softGroundShadow(7, 27, 6, 2.5, 0.34);
    registerCanvasTexture(scene, 'prop_lantern', p.canvas);
  }
  {
    const p = new PixelCanvas(128, 128);
    const grad = p.ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 242, 185, 0.95)');
    grad.addColorStop(0.35, 'rgba(255, 198, 96, 0.45)');
    grad.addColorStop(0.7, 'rgba(255, 152, 58, 0.14)');
    grad.addColorStop(1, 'rgba(255, 140, 40, 0)');
    p.ctx.fillStyle = grad;
    p.ctx.fillRect(0, 0, 128, 128);
    registerCanvasTexture(scene, 'glow_radial', p.canvas);
  }

  // Soft borderless angled dark-slate drop shadow rgba(15, 22, 38, 0.45) skewed slightly down-left (ZERO clipped edges!)
  {
    const p = new PixelCanvas(64, 32);
    p.ctx.save();
    p.ctx.translate(32, 16);
    p.ctx.transform(1, 0, -0.32, 1, 0, 0);
    p.ctx.scale(22, 10);
    const grad = p.ctx.createRadialGradient(0, 0, 0.08, 0, 0, 1.0);
    grad.addColorStop(0, 'rgba(15, 22, 38, 0.45)');
    grad.addColorStop(0.55, 'rgba(15, 22, 38, 0.24)');
    grad.addColorStop(1, 'rgba(15, 22, 38, 0)');
    p.ctx.fillStyle = grad;
    p.ctx.beginPath();
    p.ctx.arc(0, 0, 1.0, 0, Math.PI * 2);
    p.ctx.fill();
    p.ctx.restore();
    registerCanvasTexture(scene, 'shadow_angled_soft', p.canvas);
  }
}
