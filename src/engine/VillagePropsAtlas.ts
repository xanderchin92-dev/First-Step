import Phaser from 'phaser';
import { PixelCanvas, registerCanvasTexture } from './PixelArtAtlas';

function hash2d(x: number, y: number, seed = 4242): number {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

/**
 * Stamps textured clustered pixel-art leaf fronds over a solid cohesive inner canopy mass
 * so canopies look lush, crisp, and 100% connected (zero vertical separation gaps!).
 */
function stampLeafCluster(
  p: PixelCanvas,
  cx: number,
  cy: number,
  r: number,
  dark: string,
  mid: string,
  hi: string,
  tip: string,
  seed: number,
  sunlitBias = 0
): void {
  const count = Math.round(r * r * 0.55);
  for (let i = 0; i < count; i++) {
    const a = hash2d(i, 1, seed) * Math.PI * 2;
    const rad = Math.sqrt(hash2d(i, 2, seed)) * r;
    const lx = Math.round(cx + Math.cos(a) * rad);
    const ly = Math.round(cy + Math.sin(a) * rad * 0.85);

    const lightScore = (lx - cx) / Math.max(1, r) - (ly - cy) / Math.max(1, r) + sunlitBias;
    const col =
      lightScore > 0.68
        ? tip
        : lightScore > 0.12
          ? hi
          : lightScore > -0.45
            ? mid
            : dark;

    if (i % 2 === 0) {
      p.rect(lx - 1, ly, 3, 2, col);
      p.px(lx + 1, ly - 1, col);
    } else {
      p.rect(lx, ly - 1, 2, 3, col);
      p.px(lx - 1, ly, col);
    }
  }
}

/**
 * High-Detail Sea of Stars Village Props & Foliage Atlas:
 * - ZERO dark outlines around ground shadows! Every shadow is painted AFTER p.outline()
 *   using softGroundShadow() (borderless rgba(15, 22, 38, 0.35) angled bottom-left!).
 * - Cohesive, connected Oak, Pine, and Cypress tree canopies (zero vertical separation gaps!).
 */
export function buildVillageDetailProps(scene: Phaser.Scene): void {
  // 1. COHESIVE CLUSTERED-LEAF OAK TREE (96x108)
  {
    const p = new PixelCanvas(96, 108);
    // Furrowed oak trunk & flared mossy roots
    p.rect(39, 56, 18, 38, '#4d2f1c');
    p.rect(43, 56, 11, 37, '#6e462b');
    p.rect(50, 56, 5, 34, '#96633d');
    p.rect(42, 64, 2, 22, '#3a2214');
    p.rect(48, 68, 2, 18, '#543520');
    p.rect(32, 86, 10, 8, '#4a2e1b');
    p.rect(54, 86, 10, 8, '#694228');
    p.rect(57, 86, 5, 3, '#8f5e39');
    p.rect(39, 76, 7, 6, '#336e3b');
    p.rect(41, 75, 4, 3, '#67b854');

    // Solid cohesive inner canopy mass (guarantees zero empty holes!)
    p.ellipse(48, 42, 33, 24, '#183b29');
    p.ellipse(34, 48, 21, 16, '#183b29');
    p.ellipse(62, 46, 21, 16, '#1d4730');
    p.ellipse(48, 35, 26, 19, '#2b6639');

    const dark = '#1a402b';
    const mid = '#2f6e3c';
    const hi = '#55a349';
    const tip = '#99de64';

    stampLeafCluster(p, 34, 51, 19, '#143022', dark, mid, mid, 101, -0.5);
    stampLeafCluster(p, 62, 49, 19, '#143022', dark, mid, hi, 102, -0.2);
    stampLeafCluster(p, 48, 44, 25, '#143022', dark, mid, hi, 103, -0.1);
    stampLeafCluster(p, 30, 39, 17, dark, mid, hi, tip, 104, 0.0);
    stampLeafCluster(p, 65, 38, 18, dark, mid, hi, tip, 105, 0.35);
    stampLeafCluster(p, 48, 33, 22, dark, mid, hi, tip, 106, 0.25);
    stampLeafCluster(p, 56, 24, 16, mid, hi, tip, '#d4f58c', 107, 0.55);
    stampLeafCluster(p, 39, 25, 14, dark, mid, hi, tip, 108, 0.2);

    // Hanging mossy vines
    for (const [vx, vy, vh] of [
      [25, 58, 11],
      [68, 57, 13],
      [35, 62, 8],
    ]) {
      p.rect(vx, vy, 2, vh, '#265e39');
      p.px(vx + 1, vy + 2, '#67bf58');
      p.px(vx + 1, vy + vh - 2, '#87db69');
    }

    p.outline('#23191e');
    // Borderless soft angled drop shadow painted BEHIND the outlined tree!
    p.softGroundShadow(42, 96, 36, 11, 0.36);
    registerCanvasTexture(scene, 'prop_hd_oak', p.canvas);
  }

  // 2. COHESIVE CONNECTED WOODLAND PINE TREE (76x112 — zero gaps between boughs!)
  {
    const p = new PixelCanvas(76, 112);
    p.rect(33, 78, 10, 22, '#4d2f1c');
    p.rect(38, 78, 5, 21, '#784e30');

    // Continuous tapered conifer core silhouette bridging every single tier cleanly!
    for (let y = 14; y <= 84; y++) {
      const t = (y - 14) / 70;
      const halfW = Math.max(3, Math.round(4 + t * 23));
      p.rect(38 - halfW, y, halfW * 2, 1, t > 0.65 ? '#153327' : '#1d4736');
    }

    const tiers = [
      { y: 76, r: 23, bias: -0.25 },
      { y: 61, r: 19, bias: -0.05 },
      { y: 47, r: 16, bias: 0.12 },
      { y: 34, r: 12, bias: 0.3 },
      { y: 22, r: 8, bias: 0.5 },
    ];
    tiers.forEach((t, idx) => {
      stampLeafCluster(p, 38, t.y + 2, t.r, '#132e24', '#1d4a36', '#2e6e48', '#4c9958', 200 + idx, t.bias - 0.25);
      stampLeafCluster(p, 41, t.y - 1, t.r * 0.78, '#1d4a36', '#2e6e48', '#52a357', '#8ad96c', 220 + idx, t.bias + 0.25);
    });

    p.outline('#201920');
    p.softGroundShadow(33, 101, 27, 9, 0.36);
    registerCanvasTexture(scene, 'prop_hd_pine', p.canvas);
  }

  // 3. COHESIVE CONNECTED SLENDER CYPRESS TREE (54x112 — ONE continuous connected foliage plume!)
  {
    const p = new PixelCanvas(54, 112);
    p.rect(24, 82, 7, 19, '#4d2f1c');
    p.rect(27, 82, 4, 18, '#7a5032');

    // Continuous cohesive flame-shaped cypress core silhouette (zero vertical gaps!)
    for (let y = 11; y <= 87; y++) {
      const t = (y - 11) / 76;
      // Classic tapered cypress contour: pointed spire -> full mid-body -> rounded base
      const profile = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.94);
      const halfW = Math.max(2, Math.round(2 + profile * 13));
      p.rect(27 - halfW, y, halfW * 2, 1, '#1a422d');
      p.rect(27 - Math.floor(halfW * 0.4), y, Math.ceil(halfW * 1.15), 1, '#2a633d');
    }

    // Tightly overlapping clustered cypress foliage puffs along the unified silhouette
    const segs = [
      { y: 76, r: 13, bias: -0.2 },
      { y: 64, r: 13, bias: -0.05 },
      { y: 52, r: 12, bias: 0.1 },
      { y: 40, r: 11, bias: 0.22 },
      { y: 29, r: 9, bias: 0.35 },
      { y: 19, r: 6.5, bias: 0.5 },
    ];
    segs.forEach((s, idx) => {
      stampLeafCluster(p, 27, s.y, s.r, '#153626', '#255c39', '#45944c', '#8ee069', 300 + idx, s.bias);
    });

    p.outline('#201920');
    p.softGroundShadow(23, 101, 19, 7, 0.36);
    registerCanvasTexture(scene, 'prop_hd_cypress', p.canvas);
  }

  // 4. COHESIVE LEAFY FLOWERING BUSHES (borderless soft shadow!)
  for (const variant of [0, 1]) {
    const p = new PixelCanvas(38, 30);
    p.ellipse(19, 17, 12, 8, '#1a4229');
    stampLeafCluster(p, 19, 16, 12, '#1a4229', '#2f753d', '#58ad4e', '#94e065', 400 + variant * 11, 0.2);
    const flowerA = variant === 0 ? '#ffe470' : '#f7a1c4';
    const flowerB = variant === 0 ? '#fff9cc' : '#fff0f7';
    for (const [fx, fy] of [
      [11, 16],
      [18, 12],
      [25, 16],
      [15, 10],
      [22, 19],
    ]) {
      p.rect(fx, fy, 2, 2, flowerA);
      p.px(fx + 1, fy, flowerB);
    }
    p.outline('#23191e');
    p.softGroundShadow(17, 24, 15, 5, 0.34);
    registerCanvasTexture(scene, `prop_bush_${variant}`, p.canvas);
  }

  // 5. SHORELINE REEDS & CATTAILS
  {
    const p = new PixelCanvas(28, 34);
    const stalks = [
      { x: 7, h: 19, lean: -1, cattail: false },
      { x: 11, h: 24, lean: 0, cattail: true },
      { x: 15, h: 21, lean: 1, cattail: false },
      { x: 19, h: 25, lean: 1, cattail: true },
      { x: 22, h: 17, lean: 2, cattail: false },
    ];
    for (const s of stalks) {
      for (let y = 0; y < s.h; y++) {
        const sx = s.x + Math.round((y / s.h) * s.lean);
        p.px(sx, 29 - y, y > s.h * 0.6 ? '#6bbf59' : '#35783d');
      }
      if (s.cattail) {
        p.rect(s.x + s.lean - 1, 29 - s.h, 3, 6, '#6e4226');
        p.px(s.x + s.lean + 1, 29 - s.h + 1, '#9c623d');
      }
    }
    p.outline('#1c1a16');
    p.softGroundShadow(13, 30, 10, 3.5, 0.32);
    registerCanvasTexture(scene, 'prop_reeds', p.canvas);
  }

  // Wildflower & Clover clusters
  for (const v of [0, 1, 2]) {
    const p = new PixelCanvas(32, 24);
    const col = v === 0 ? '#ffe26a' : v === 1 ? '#b89eff' : '#fff5e6';
    const center = v === 0 ? '#ff9b3d' : v === 1 ? '#fff0a6' : '#ffd24d';
    const spots = [
      [6, 13],
      [14, 7],
      [23, 15],
      [11, 18],
      [20, 10],
      [26, 9],
    ];
    for (const [sx, sy] of spots) {
      p.px(sx, sy + 2, '#2f6e36');
      p.px(sx - 1, sy + 1, '#58a84a');
      p.px(sx + 1, sy + 2, '#448c42');
      p.rect(sx - 1, sy - 1, 3, 2, col);
      p.px(sx, sy, center);
    }
    registerCanvasTexture(scene, `prop_flowers_${v}`, p.canvas);
  }

  // 6. HANDCRAFTED WEATHERED BARRELS & STACKED CRATES (borderless soft shadow!)
  {
    const p = new PixelCanvas(40, 36);
    p.rect(7, 8, 14, 20, '#694023');
    p.rect(11, 8, 9, 19, '#946037');
    p.rect(15, 9, 4, 17, '#ba804c');
    p.rect(9, 10, 1, 15, '#4f2e18');
    p.rect(14, 10, 1, 15, '#5e381e');
    p.rect(7, 12, 14, 2, '#474f57');
    p.rect(7, 22, 14, 2, '#474f57');
    p.ellipse(14, 8, 7, 3, '#c48a54');

    p.rect(20, 13, 14, 18, '#613a20');
    p.rect(24, 13, 9, 17, '#8f5b34');
    p.rect(28, 14, 4, 15, '#bf844f');
    p.rect(20, 17, 14, 2, '#474f57');
    p.rect(20, 25, 14, 2, '#474f57');
    p.ellipse(27, 13, 7, 3, '#cf945d');

    p.outline('#241a17');
    p.softGroundShadow(18, 30, 17, 5.5, 0.35);
    registerCanvasTexture(scene, 'prop_barrels', p.canvas);
  }
  {
    const p = new PixelCanvas(44, 38);
    p.rect(6, 15, 19, 17, '#6e4526');
    p.rect(8, 16, 15, 15, '#a36e3d');
    p.rect(14, 16, 9, 8, '#c78c52');
    p.rect(7, 15, 17, 2, '#dba367');
    for (let i = 0; i < 12; i++) p.px(9 + i, 18 + i, '#613a1e');
    p.rect(23, 19, 14, 13, '#694023');
    p.rect(25, 20, 11, 11, '#9c6738');
    p.rect(25, 19, 12, 2, '#d1995e');
    p.ellipse(15, 11, 6, 4.5, '#d9c498');
    p.ellipse(17, 10, 3.5, 2.5, '#f5e8c8');
    p.rect(26, 16, 8, 3, '#f2e6c9');
    p.rect(29, 16, 2, 3, '#c74646');

    p.outline('#241a17');
    p.softGroundShadow(19, 32, 18, 5.5, 0.35);
    registerCanvasTexture(scene, 'prop_crates', p.canvas);
  }

  // 7. SCALED HANDCRAFTED MARKET STALLS (borderless soft shadow!)
  for (const kind of ['potion', 'sanctuary'] as const) {
    const p = new PixelCanvas(90, 76);
    const stripeA = kind === 'potion' ? '#7b49a8' : '#2e8759';
    const stripeB = kind === 'potion' ? '#48a89d' : '#f5e4c8';
    const stitchCol = kind === 'potion' ? '#cfa8f2' : '#fff7e6';

    p.rect(14, 42, 62, 22, '#5e391f');
    p.rect(18, 43, 56, 20, '#8c5933');
    for (let x = 22; x < 72; x += 8) p.rect(x, 44, 1, 18, '#663e22');
    p.rect(13, 40, 64, 5, '#c78d54');
    p.rect(40, 40, 36, 2, '#e3b57d');

    if (kind === 'potion') {
      p.rect(20, 33, 5, 7, '#e84a5f');
      p.px(23, 34, '#ffd6dc');
      p.rect(27, 34, 5, 6, '#4aa3f0');
      p.px(30, 35, '#d1ecff');
      p.rect(34, 33, 5, 7, '#4be69d');
      p.rect(42, 36, 9, 4, '#f2e6c9');
      p.rect(46, 36, 2, 4, '#c74646');
      p.ellipse(58, 37, 8, 5, '#59b553');
      p.ellipse(69, 37, 6, 4, '#ffd257');
    } else {
      p.ellipse(26, 36, 8, 5, '#e69f5c');
      p.ellipse(44, 36, 7, 5, '#69c475');
      p.rect(55, 34, 7, 6, '#f2e6c9');
      p.ellipse(68, 36, 6, 4, '#8ac7ff');
    }

    p.rect(15, 16, 5, 48, '#54331b');
    p.rect(70, 16, 5, 48, '#7a4d2c');
    p.rect(73, 16, 2, 47, '#a36b40');

    for (let sx = 0; sx < 70; sx += 8) {
      const col = (sx / 8) % 2 === 0 ? stripeA : stripeB;
      p.rect(10 + sx, 11, 8, 19, col);
      p.ellipse(14 + sx, 30, 4, 3, col);
      p.px(12 + sx, 28, stitchCol);
    }
    p.rect(42, 11, 38, 3, 'rgba(255, 246, 198, 0.35)');

    p.outline('#23181a');
    p.softGroundShadow(42, 66, 38, 10, 0.36);
    registerCanvasTexture(scene, `prop_stall_${kind}`, p.canvas);
  }

  // 8. FLUTTERING WOODLAND CLOTHESLINE (borderless soft shadow!)
  for (let f = 0; f < 2; f++) {
    const p = new PixelCanvas(74, 44);
    p.rect(4, 9, 5, 30, '#633e22');
    p.rect(7, 9, 2, 29, '#94623b');
    p.rect(65, 9, 5, 30, '#633e22');
    p.rect(68, 9, 2, 29, '#94623b');
    for (let x = 9; x < 65; x++) {
      const sag = Math.round(Math.sin(((x - 9) / 56) * Math.PI) * 4);
      p.px(x, 12 + sag, '#d9c096');
    }
    const sway = f === 1 ? 1 : 0;
    p.rect(15 + sway, 15, 12, 14, '#f2e6cf');
    p.rect(21 + sway, 15, 6, 10, '#ffffff');
    p.rect(31, 16, 11, 15 + sway, '#3ea696');
    p.rect(37, 16, 5, 11, '#75d9c6');
    p.rect(47 - sway, 15, 12, 13, '#d97652');
    p.rect(53 - sway, 15, 6, 9, '#f7a581');

    p.outline('#23191a');
    p.softGroundShadow(34, 39, 30, 5, 0.30);
    registerCanvasTexture(scene, `prop_clothesline_${f}`, p.canvas);
  }

  // 9. TALL WROUGHT-IRON WARM LAMPPOST (borderless soft shadow!)
  {
    const p = new PixelCanvas(28, 56);
    p.rect(11, 45, 8, 6, '#6b706a');
    p.rect(14, 45, 4, 5, '#999e96');
    p.rect(14, 14, 3, 32, '#343038');
    p.rect(16, 14, 1, 31, '#665e6e');
    p.rect(8, 11, 11, 3, '#343038');
    p.rect(7, 14, 8, 10, '#ffae38');
    p.rect(8, 15, 6, 8, '#ffe78a');
    p.rect(10, 16, 3, 5, '#fffde3');
    p.rect(6, 13, 10, 2, '#29242c');

    p.outline('#1f181c');
    p.softGroundShadow(12, 51, 11, 4, 0.35);
    registerCanvasTexture(scene, 'prop_hd_lamppost', p.canvas);
  }

  // 10. LOW MOSSY STONE WALLS & WOOD FENCES (borderless soft shadow!)
  {
    const p = new PixelCanvas(56, 26);
    p.rect(4, 7, 48, 14, '#697068');
    p.rect(5, 6, 46, 5, '#9aa197');
    p.rect(24, 6, 26, 2, '#bdc4b9');
    for (let x = 14; x < 50; x += 11) p.rect(x, 11, 1, 10, '#4c524c');
    p.rect(10, 6, 8, 4, '#4c9646');
    p.rect(12, 6, 4, 2, '#8ae06c');
    p.rect(36, 7, 6, 3, '#468a42');

    p.outline('#221c19');
    p.softGroundShadow(25, 22, 24, 4.5, 0.34);
    registerCanvasTexture(scene, 'prop_stone_wall_h', p.canvas);
  }
  {
    const p = new PixelCanvas(52, 22);
    for (const x of [6, 23, 40]) {
      p.rect(x, 3, 5, 15, '#694326');
      p.rect(x + 3, 3, 2, 14, '#9c6a3e');
    }
    p.rect(5, 7, 42, 3, '#8f5d34');
    p.rect(20, 7, 26, 1, '#c48a54');
    p.rect(5, 13, 42, 3, '#784c29');

    p.outline('#231917');
    p.softGroundShadow(24, 18, 22, 4, 0.32);
    registerCanvasTexture(scene, 'prop_wood_fence_h', p.canvas);
  }

  // 11. SCALED ARCHED WOODEN BROOK BRIDGE
  {
    const p = new PixelCanvas(96, 64);
    for (let i = 0; i < 13; i++) {
      const px = 8 + i * 6;
      const arch = Math.round(Math.sin((i / 12) * Math.PI) * 6);
      p.rect(px, 18 - arch, 5, 30, '#8a5931');
      p.rect(px + 1, 18 - arch, 4, 26, '#b57b4a');
      p.rect(px + 2, 18 - arch, 2, 23, '#d99e66');
    }
    for (const ry of [13, 45]) {
      for (let i = 0; i < 13; i++) {
        const px = 8 + i * 6;
        const arch = Math.round(Math.sin((i / 12) * Math.PI) * 6);
        p.rect(px, ry - arch, 6, 4, '#6e4424');
        p.rect(px, ry - arch, 6, 1, '#cc945a');
      }
    }
    for (const px of [7, 45, 83]) {
      p.rect(px, 9, 6, 12, '#633c20');
      p.rect(px + 3, 9, 3, 11, '#a66d3e');
      p.rect(px, 40, 6, 14, '#633c20');
      p.rect(px + 3, 40, 3, 13, '#a66d3e');
    }
    p.outline('#211815');
    p.softGroundShadow(46, 52, 40, 9, 0.36);
    registerCanvasTexture(scene, 'prop_bridge', p.canvas);
  }

  // 12. WIDE STONE & WOODEN TERRACE STAIRS
  {
    const p = new PixelCanvas(92, 50);
    p.rect(2, 2, 9, 46, '#626861');
    p.rect(7, 2, 4, 45, '#969c92');
    p.rect(81, 2, 9, 46, '#626861');
    p.rect(86, 2, 4, 45, '#a1a89d');
    for (let s = 0; s < 5; s++) {
      const sy = 5 + s * 8;
      p.rect(11, sy, 70, 6, '#c4a982');
      p.rect(11, sy, 70, 2, '#e8d2ab');
      p.rect(11, sy + 6, 70, 2, '#786145');
    }
    p.outline('#241c17');
    registerCanvasTexture(scene, 'prop_terrace_stairs', p.canvas);
  }

  // 13. TERRACOTTA CLAY POTS & VILLAGE SIGNPOST (borderless soft shadow!)
  {
    const p = new PixelCanvas(38, 30);
    p.ellipse(13, 17, 6.5, 7, '#994c30');
    p.ellipse(15, 15, 4.5, 5.2, '#c96d47');
    p.ellipse(16, 13, 2.5, 3, '#eb996e');
    p.rect(9, 8, 8, 3, '#b85e3c');
    p.rect(8, 7, 10, 2, '#de8054');
    p.ellipse(25, 20, 5.5, 5.5, '#8c452c');
    p.ellipse(26, 18, 3.8, 3.8, '#bd6440');
    p.rect(21, 14, 8, 2, '#de8054');
    p.ellipse(25, 11, 5, 3.5, '#4aa34c');
    p.px(26, 10, '#96ed74');

    p.outline('#231917');
    p.softGroundShadow(17, 25, 14, 4.5, 0.35);
    registerCanvasTexture(scene, 'prop_clay_pots', p.canvas);
  }
  {
    const p = new PixelCanvas(38, 46);
    p.rect(17, 10, 5, 30, '#633c22');
    p.rect(19, 10, 3, 29, '#96623a');
    p.rect(14, 13, 18, 7, '#8f5d34');
    p.rect(15, 13, 16, 2, '#cf955b');
    p.rect(31, 14, 4, 5, '#ba8048');
    p.rect(6, 23, 18, 7, '#7d4f2b');
    p.rect(7, 23, 16, 2, '#bd854d');
    p.rect(3, 24, 4, 5, '#9e693b');

    p.outline('#231917');
    p.softGroundShadow(17, 41, 12, 4, 0.35);
    registerCanvasTexture(scene, 'prop_signpost', p.canvas);
  }

  // 14. SOFT BORDERLESS DIRECTIONAL BUILDING DROP SHADOW & WARM AMBER POINT LIGHT
  {
    const p = new PixelCanvas(180, 72);
    p.ctx.save();
    p.ctx.translate(90, 36);
    p.ctx.transform(1, 0, -0.28, 1, 0, 0);
    p.ctx.scale(76, 30);
    const grad = p.ctx.createRadialGradient(0, 0, 0.08, 0, 0, 1.0);
    grad.addColorStop(0, 'rgba(15, 22, 38, 0.45)');
    grad.addColorStop(0.55, 'rgba(15, 22, 38, 0.22)');
    grad.addColorStop(1, 'rgba(15, 22, 38, 0)');
    p.ctx.fillStyle = grad;
    p.ctx.beginPath();
    p.ctx.arc(0, 0, 1.0, 0, Math.PI * 2);
    p.ctx.fill();
    p.ctx.restore();
    registerCanvasTexture(scene, 'shadow_soft_oval', p.canvas);
  }
  {
    const p = new PixelCanvas(160, 160);
    const grad = p.ctx.createRadialGradient(80, 80, 4, 80, 80, 78);
    grad.addColorStop(0, 'rgba(255, 244, 196, 0.96)');
    grad.addColorStop(0.24, 'rgba(255, 194, 92, 0.56)');
    grad.addColorStop(0.58, 'rgba(255, 138, 42, 0.20)');
    grad.addColorStop(1, 'rgba(255, 112, 24, 0)');
    p.ctx.fillStyle = grad;
    p.ctx.fillRect(0, 0, 160, 160);
    registerCanvasTexture(scene, 'glow_warm_point', p.canvas);
  }
}
