import Phaser from 'phaser';
import { PixelCanvas, registerCanvasTexture } from './PixelArtAtlas';

/**
 * Rich 2.5D HD-2D Subterranean Ruins & Deepwood Storytelling Props Atlas:
 * - Broken Stone Pillars (tall & short), Ancient Archways, Rubble Piles, Cracked Urns
 * - Hanging Cave Vines, Twisted Dead Roots, Carved Glowing Runes, Reflective Puddles
 * - Flickering Wall Torches (3 frames), Glowing Blue Mushrooms, Bioluminescent Moss Patches
 * - Narrow Rope/Stone Bridge, Carved Stone Stairways, and Deepwood Bioluminescent Flora
 */
export function buildDungeonDetailProps(scene: Phaser.Scene): void {
  // 1. BROKEN STONE PILLAR (Tall & Short mossy ruins columns with soft borderless drop shadow)
  for (const tall of [true, false]) {
    const h = tall ? 66 : 44;
    const p = new PixelCanvas(38, h);
    // Stone plinth base
    p.rect(8, h - 14, 22, 9, '#3d474a');
    p.rect(10, h - 14, 18, 7, '#586669');
    p.rect(18, h - 14, 10, 3, '#7b8c8f');
    // Fluted weathered shaft
    const shaftH = tall ? 40 : 19;
    const sy = h - 14 - shaftH;
    p.rect(11, sy, 16, shaftH, '#445054');
    p.rect(13, sy, 12, shaftH, '#5e6d70');
    p.rect(20, sy, 5, shaftH, '#839496'); // dramatic rim highlight
    // Vertical fluting & cracks
    p.rect(15, sy + 4, 1, shaftH - 6, '#364042');
    p.rect(22, sy + 3, 1, shaftH - 6, '#485457');
    p.px(18, sy + 9, '#23292b');
    p.px(19, sy + 10, '#23292b');
    // Jagged broken top cap
    p.rect(11, sy - 3, 9, 4, '#6e7e80');
    p.rect(20, sy - 1, 7, 3, '#8fa3a6');
    // Creeping bioluminescent moss draping down pillar
    p.rect(11, sy + 2, 6, 7, '#286e56');
    p.rect(12, sy + 1, 4, 4, '#48b885');
    p.px(13, sy + 3, '#78ffd4');
    p.outline('#14100e');
    p.softGroundShadow(16, h - 5, 15, 5.2, 0.42);
    registerCanvasTexture(scene, tall ? 'dprop_pillar_tall' : 'dprop_pillar_short', p.canvas);
  }

  // 2. ANCIENT MOSS-DRAPED STONE ARCHWAY & DEEPWOOD ROOT ARCHWAY (spans passages / boss entrances)
  for (const kind of ['ruins', 'deepwood'] as const) {
    const p = new PixelCanvas(96, 74);
    const isWood = kind === 'deepwood';
    // Left & right thick archway pillars
    p.rect(8, 22, 16, 46, isWood ? '#3d281c' : '#3d474a');
    p.rect(12, 22, 10, 45, isWood ? '#593b28' : '#5e6d70');
    p.rect(72, 22, 16, 46, isWood ? '#3d281c' : '#3d474a');
    p.rect(76, 22, 10, 45, isWood ? '#6e4931' : '#738587');
    // Overhead carved stone/gnarled root lintel arch
    p.rect(6, 8, 84, 16, isWood ? '#472f20' : '#4a5659');
    p.rect(10, 9, 76, 8, isWood ? '#6b4730' : '#6c7c80');
    p.rect(40, 8, 46, 4, isWood ? '#8c6042' : '#8da1a3');
    // Glowing ancient keystone rune in arch center
    p.rect(44, 12, 8, 8, '#172e36');
    p.rect(46, 14, 4, 4, isWood ? '#ffe066' : '#5cf5ff');
    // Hanging mossy vines from underside of arch
    for (const [vx, vh] of [
      [26, 12],
      [34, 8],
      [62, 11],
      [68, 15],
    ]) {
      p.rect(vx, 23, 3, vh, '#266b4c');
      p.rect(vx + 1, 23, 1, vh - 2, '#5ad694');
    }
    p.outline('#120e0c');
    p.softGroundShadow(15, 68, 13, 4.5, 0.44);
    p.softGroundShadow(79, 68, 13, 4.5, 0.44);
    registerCanvasTexture(scene, `dprop_arch_${kind}`, p.canvas);
  }

  // 3. RUBBLE PILES & CRACKED ANCIENT URNS
  {
    const p = new PixelCanvas(34, 24);
    p.ellipse(12, 15, 8, 6, '#485457');
    p.ellipse(14, 13, 6, 4, '#6d7c80');
    p.ellipse(23, 16, 7, 5, '#3e494d');
    p.ellipse(24, 14, 5, 3.5, '#627175');
    p.rect(15, 10, 6, 5, '#7c8e91');
    p.rect(8, 14, 4, 3, '#3c8559');
    p.outline('#14100e');
    p.softGroundShadow(15, 19, 13, 4.5, 0.42);
    registerCanvasTexture(scene, 'dprop_rubble', p.canvas);
  }
  {
    const p = new PixelCanvas(28, 30);
    // Main cracked clay amphora urn
    p.ellipse(12, 18, 6.5, 7.5, '#7a4f38');
    p.ellipse(14, 16, 4.5, 5.5, '#a87050');
    p.ellipse(15, 14, 2.5, 3, '#cf936d');
    p.rect(9, 8, 6, 4, '#8f5e42');
    p.rect(8, 7, 8, 2, '#ba815d');
    // Dark jagged crack across belly
    p.px(11, 16, '#1f130d');
    p.px(12, 17, '#1f130d');
    p.px(12, 18, '#1f130d');
    p.px(13, 19, '#1f130d');
    // Fallen broken shard beside it
    p.rect(19, 21, 5, 4, '#8c5c40');
    p.px(21, 21, '#ba815d');
    p.outline('#140f0c');
    p.softGroundShadow(12, 25, 10, 3.5, 0.42);
    registerCanvasTexture(scene, 'dprop_urn', p.canvas);
  }

  // 4. HANGING CAVE VINES & TWISTED ROOTS (for north walls & pillars)
  for (const kind of ['vines', 'roots'] as const) {
    const p = new PixelCanvas(32, 42);
    const colA = kind === 'vines' ? '#1f5940' : '#4a3122';
    const colB = kind === 'vines' ? '#3d9964' : '#734d35';
    const hi = kind === 'vines' ? '#7df2ad' : '#9c6b49';
    for (const [vx, vh] of [
      [5, 30],
      [13, 38],
      [21, 26],
      [26, 34],
    ]) {
      for (let y = 0; y < vh; y++) {
        const sway = Math.round(Math.sin(y * 0.25 + vx) * 1.4);
        p.rect(vx + sway, y, 3, 1, colA);
        p.px(vx + sway + 1, y, y % 5 === 0 ? hi : colB);
      }
    }
    registerCanvasTexture(scene, `dprop_hanging_${kind}`, p.canvas);
  }

  // 5. FLICKERING WALL TORCH (3 warm animated frames)
  for (let f = 0; f < 3; f++) {
    const p = new PixelCanvas(20, 32);
    // Iron wall sconce
    p.rect(7, 16, 6, 4, '#363b42');
    p.rect(8, 19, 4, 9, '#5e3c24');
    p.rect(9, 19, 2, 8, '#875736');
    const wob = f === 1 ? -1 : f === 2 ? 1 : 0;
    // Layered warm dancing flame
    p.ellipse(10 + wob, 12, 4.5, 6.5, '#e8521e');
    p.ellipse(10, 13, 3.2, 5, '#ff9f2e');
    p.ellipse(10 - wob * 0.5, 14, 1.8, 3, '#fff6a6');
    p.px(8 + f, 4, '#ffda66');
    p.outline('#140d0a');
    registerCanvasTexture(scene, `dprop_torch_${f}`, p.canvas);
  }

  // 6. GLOWING BLUE MUSHROOMS & BIOLUMINESCENT MOSS PATCHES
  for (const tone of ['cyan', 'emerald'] as const) {
    const p = new PixelCanvas(28, 26);
    const capDark = tone === 'cyan' ? '#1c6b9c' : '#1d7a58';
    const capMid = tone === 'cyan' ? '#38b6f2' : '#43d997';
    const capHi = tone === 'cyan' ? '#b3f6ff' : '#bdffe0';
    // Three clustered glowing mushrooms
    const shrooms = [
      { x: 9, y: 15, rx: 4.5, ry: 3.5, sh: 6 },
      { x: 18, y: 16, rx: 4, ry: 3, sh: 5 },
      { x: 14, y: 11, rx: 6, ry: 4.5, sh: 9 },
    ];
    for (const s of shrooms) {
      p.rect(s.x - 1, s.y + 1, 3, s.sh, '#b8d4db');
      p.ellipse(s.x, s.y, s.rx, s.ry, capDark);
      p.ellipse(s.x + 1, s.y - 1, s.rx * 0.72, s.ry * 0.65, capMid);
      p.px(s.x + 1, s.y - 2, capHi);
      p.px(s.x - 1, s.y - 1, capHi);
    }
    p.outline('#10151c');
    p.softGroundShadow(13, 21, 10, 3.5, 0.42);
    registerCanvasTexture(scene, `dprop_mushrooms_${tone}`, p.canvas);
  }

  {
    // Bioluminescent moss floor cluster
    const p = new PixelCanvas(32, 20);
    p.ellipse(16, 11, 12, 6, 'rgba(24, 96, 84, 0.65)');
    p.ellipse(14, 10, 8, 4.5, 'rgba(56, 196, 148, 0.75)');
    p.ellipse(19, 12, 6, 3.5, 'rgba(72, 232, 186, 0.75)');
    for (const [gx, gy] of [
      [11, 9],
      [16, 8],
      [21, 11],
      [14, 13],
      [18, 10],
    ]) {
      p.rect(gx, gy, 2, 2, '#99ffe6');
    }
    registerCanvasTexture(scene, 'dprop_bio_moss', p.canvas);
  }

  // 7. CARVED GLOWING ANCIENT FLOOR RUNES & SMALL REFLECTIVE PUDDLES
  for (const tone of ['cyan', 'amber'] as const) {
    const p = new PixelCanvas(36, 36);
    const main = tone === 'cyan' ? '#4ef2ff' : '#ffd257';
    const soft = tone === 'cyan' ? 'rgba(64, 224, 255, 0.35)' : 'rgba(255, 204, 82, 0.35)';
    p.ellipse(18, 18, 14, 12, soft);
    // Concentric carved rune ring + diamond glyph
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      p.px(18 + Math.cos(ang) * 11, 18 + Math.sin(ang) * 9, main);
    }
    p.rect(17, 11, 2, 14, main);
    p.rect(12, 17, 12, 2, main);
    p.px(18, 18, '#ffffff');
    registerCanvasTexture(scene, `dprop_rune_${tone}`, p.canvas);
  }

  {
    // Reflective dungeon rainwater puddle
    const p = new PixelCanvas(44, 24);
    p.ellipse(22, 12, 18, 9, 'rgba(18, 42, 62, 0.68)');
    p.ellipse(22, 12, 15, 7, 'rgba(34, 88, 116, 0.72)');
    p.ellipse(25, 10, 8, 3.5, 'rgba(115, 228, 245, 0.42)');
    p.rect(17, 9, 7, 1, 'rgba(215, 252, 255, 0.72)');
    p.rect(24, 14, 5, 1, 'rgba(175, 242, 255, 0.55)');
    registerCanvasTexture(scene, 'dprop_puddle', p.canvas);
  }

  // 8. NARROW ROPE / STONE BRIDGE & CARVED STONE STAIRWAY (elevation connectors)
  {
    const p = new PixelCanvas(48, 68);
    // Vertical narrow wooden rope bridge for side corridors
    p.rect(8, 2, 32, 64, 'rgba(6, 10, 20, 0.5)');
    for (let y = 4; y < 64; y += 6) {
      p.rect(10, y, 28, 4, '#7d5232');
      p.rect(12, y, 24, 2, '#ad774c');
    }
    // Side suspension ropes & posts
    p.rect(8, 2, 3, 64, '#c7a471');
    p.rect(37, 2, 3, 64, '#c7a471');
    for (const py of [3, 31, 58]) {
      p.rect(6, py, 6, 7, '#593822');
      p.rect(36, py, 6, 7, '#754b2d');
    }
    p.outline('#140f0c');
    registerCanvasTexture(scene, 'dprop_rope_bridge_v', p.canvas);
  }
  {
    // Horizontal carved stone stair platform edge
    const p = new PixelCanvas(42, 64);
    for (let s = 0; s < 5; s++) {
      const sx = 3 + s * 7;
      p.rect(sx, 6, 6, 52, '#5c696c');
      p.rect(sx + 2, 6, 3, 52, '#829496');
      p.rect(sx, 54, 6, 4, '#364042');
    }
    p.outline('#14100e');
    registerCanvasTexture(scene, 'dprop_stone_stairs_h', p.canvas);
  }

  // 9. RADIAL LIGHT GLOW TEXTURES (Cyan Portal Light, Warm Torch Light, Emerald Deepwood Light)
  const makeGlow = (key: string, stops: Array<[number, string]>) => {
    const p = new PixelCanvas(160, 160);
    const grad = p.ctx.createRadialGradient(80, 80, 4, 80, 80, 78);
    for (const [offset, col] of stops) grad.addColorStop(offset, col);
    p.ctx.fillStyle = grad;
    p.ctx.fillRect(0, 0, 160, 160);
    registerCanvasTexture(scene, key, p.canvas);
  };

  makeGlow('dglow_cyan', [
    [0, 'rgba(180, 255, 255, 0.96)'],
    [0.25, 'rgba(72, 232, 245, 0.58)'],
    [0.6, 'rgba(34, 168, 196, 0.22)'],
    [1, 'rgba(20, 120, 160, 0)'],
  ]);
  makeGlow('dglow_torch', [
    [0, 'rgba(255, 242, 185, 0.95)'],
    [0.25, 'rgba(255, 178, 72, 0.56)'],
    [0.6, 'rgba(235, 108, 38, 0.20)'],
    [1, 'rgba(180, 70, 20, 0)'],
  ]);
  makeGlow('dglow_emerald', [
    [0, 'rgba(204, 255, 224, 0.95)'],
    [0.25, 'rgba(84, 235, 162, 0.54)'],
    [0.6, 'rgba(38, 168, 118, 0.18)'],
    [1, 'rgba(20, 110, 78, 0)'],
  ]);
}
