import fs from 'node:fs';
import path from 'node:path';
import { Jimp, rgbaToInt } from 'jimp';

const OUT_UI = path.resolve(process.cwd(), 'public/assets/ui');
const RASEO_DIR = path.resolve(process.cwd(), 'public/assets/sprites/raseo');
const NPC_DIR = path.resolve(process.cwd(), 'public/assets/sprites/npcs');

fs.mkdirSync(OUT_UI, { recursive: true });

function setPx(img, x, y, r, g, b, a = 255) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= img.bitmap.width || iy >= img.bitmap.height) return;
  const p = (iy * img.bitmap.width + ix) * 4;
  if (a >= 255) {
    img.bitmap.data[p] = r;
    img.bitmap.data[p + 1] = g;
    img.bitmap.data[p + 2] = b;
    img.bitmap.data[p + 3] = 255;
  } else if (a > 0) {
    const srcA = a / 255;
    const dstA = img.bitmap.data[p + 3] / 255;
    const outA = srcA + dstA * (1 - srcA);
    if (outA > 0) {
      img.bitmap.data[p] = Math.round((r * srcA + img.bitmap.data[p] * dstA * (1 - srcA)) / outA);
      img.bitmap.data[p + 1] = Math.round((g * srcA + img.bitmap.data[p + 1] * dstA * (1 - srcA)) / outA);
      img.bitmap.data[p + 2] = Math.round((b * srcA + img.bitmap.data[p + 2] * dstA * (1 - srcA)) / outA);
      img.bitmap.data[p + 3] = Math.round(outA * 255);
    }
  }
}

function fillRect(img, x, y, w, h, r, g, b, a = 255) {
  for (let yy = Math.floor(y); yy < Math.floor(y + h); yy++) {
    for (let xx = Math.floor(x); xx < Math.floor(x + w); xx++) {
      setPx(img, xx, yy, r, g, b, a);
    }
  }
}

function fillCircle(img, cx, cy, rad, r, g, b, a = 255) {
  const r2 = rad * rad;
  for (let y = Math.floor(cy - rad); y <= Math.ceil(cy + rad); y++) {
    for (let x = Math.floor(cx - rad); x <= Math.ceil(cx + rad); x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) setPx(img, x, y, r, g, b, a);
    }
  }
}

function radialGlow(img, cx, cy, rad, r, g, b, maxAlpha = 180) {
  for (let y = Math.floor(cy - rad); y <= Math.ceil(cy + rad); y++) {
    for (let x = Math.floor(cx - rad); x <= Math.ceil(cx + rad); x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d < rad) {
        const t = 1 - d / rad;
        const a = Math.round(t * t * maxAlpha);
        setPx(img, x, y, r, g, b, a);
      }
    }
  }
}

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function getOpaqueBounds(img) {
  const w = img.bitmap.width;
  const h = img.bitmap.height;
  const d = img.bitmap.data;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 40) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/**
 * 1. Generate all 10 Skill Icons (64x64) by framing each skill's signature pixel-art impact sprite
 *    inside an ornate beveled bronze-and-gold Sea of Stars RPG icon frame with elemental glow!
 */
async function generateSkillIcons() {
  const raseoSheet = await Jimp.read(path.join(RASEO_DIR, 'raseo_sheet.png'));

  const specs = [
    { id: 'whirlwind_slash', img: raseoSheet, fw: 128, fh: 92, col: 4, row: 3, bg: '#0c2836', glow: '#45e8ff' },
    { id: 'piercing_thrust', file: 'skill_piercing_thrust.png', fw: 192, fh: 128, col: 2, row: 1, bg: '#0f2338', glow: '#62d9ff' },
    { id: 'gale_rush', file: 'skill_gale_rush.png', fw: 192, fh: 128, col: 2, row: 1, bg: '#0d2b22', glow: '#64f2a6' },
    { id: 'arcane_spark', file: 'skill_arcane_spark.png', fw: 192, fh: 128, col: 2, row: 1, bg: '#1e1836', glow: '#ffe078' },
    { id: 'aegis_pulse', file: 'skill_aegis_pulse.png', fw: 192, fh: 128, col: 2, row: 0, bg: '#2e220f', glow: '#ffd761' },
    { id: 'tempest_flurry', file: 'skill_tempest_flurry.png', fw: 192, fh: 128, col: 2, row: 1, bg: '#0c2b2c', glow: '#45f5cb' },
    { id: 'meteor_cleave', file: 'skill_meteor_cleave.png', fw: 192, fh: 128, col: 2, row: 1, bg: '#30140d', glow: '#ff8a36' },
    { id: 'phantom_blitz', file: 'skill_phantom_blitz.png', fw: 192, fh: 128, col: 2, row: 1, bg: '#231236', glow: '#c87dff' },
    { id: 'astral_nova', file: 'skill_astral_nova.png', fw: 192, fh: 128, col: 2, row: 1, bg: '#141938', glow: '#7ca8ff' },
    { id: 'ironclad_vigor', file: 'skill_ironclad_vigor.png', fw: 192, fh: 128, col: 2, row: 1, bg: '#2b2010', glow: '#ffc84d' },
  ];

  for (const sp of specs) {
    const srcImg = sp.img ?? (await Jimp.read(path.join(RASEO_DIR, sp.file)));
    const icon = new Jimp({ width: 64, height: 64, color: 0x00000000 });
    const [br, bg, bb] = hexToRgb(sp.bg);
    const [gr, gg, gb] = hexToRgb(sp.glow);

    // Rich shaded interior tile
    fillRect(icon, 3, 3, 58, 58, br, bg, bb, 255);
    radialGlow(icon, 32, 32, 30, gr, gg, gb, 145);

    // Crop signature skill frame
    const rawCell = srcImg.clone().crop({
      x: sp.col * sp.fw,
      y: sp.row * sp.fh,
      w: sp.fw,
      h: sp.fh,
    });
    const b = getOpaqueBounds(rawCell);
    if (b) {
      const trimmed = rawCell.crop(b);
      const scale = Math.min(54 / trimmed.bitmap.width, 54 / trimmed.bitmap.height);
      const tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
      const th = Math.max(1, Math.round(trimmed.bitmap.height * scale));
      trimmed.resize({ w: tw, h: th });
      icon.composite(trimmed, Math.round((64 - tw) / 2), Math.round((64 - th) / 2));
    }

    // Ornate 16-bit beveled bronze & gold RPG border frame
    // Dark outer outline
    fillRect(icon, 1, 0, 62, 2, 26, 18, 13, 255);
    fillRect(icon, 1, 62, 62, 2, 26, 18, 13, 255);
    fillRect(icon, 0, 1, 2, 62, 26, 18, 13, 255);
    fillRect(icon, 62, 1, 2, 62, 26, 18, 13, 255);
    // Warm gold inner bevel
    fillRect(icon, 2, 2, 60, 2, 214, 168, 92, 255);
    fillRect(icon, 2, 60, 60, 2, 138, 98, 46, 255);
    fillRect(icon, 2, 2, 2, 60, 198, 152, 82, 255);
    fillRect(icon, 60, 2, 2, 60, 128, 90, 42, 255);
    // Corner studs
    for (const [cx, cy] of [[3, 3], [59, 3], [3, 59], [59, 59]]) {
      fillRect(icon, cx, cy, 2, 2, 255, 232, 160, 255);
    }

    await icon.write(path.join(OUT_UI, `skill_${sp.id}.png`));
    console.log(`[ok] skill_${sp.id}.png`);
  }
}

/**
 * 2. Generate AAA 16-bit Pixel-Art ATK & DODGE Action Button Icons (64x64 transparent)
 *    using Raseo's actual hand-drawn Sea of Stars Sword Slash & Low Dash Roll pixel art!
 */
async function generateActionIcons() {
  const raseoSheet = await Jimp.read(path.join(RASEO_DIR, 'raseo_sheet.png'));
  const sparkPath = path.resolve(process.cwd(), 'public/assets/world/vfx_hit_spark.png');
  const spark = fs.existsSync(sparkPath) ? await Jimp.read(sparkPath) : null;

  // === ATK ICON: Heroic Cyan Sword Slash Emblem (Row 2 Col 2) + Hit Spark Glow ===
  {
    const img = new Jimp({ width: 64, height: 64, color: 0x00000000 });
    radialGlow(img, 32, 32, 30, 255, 108, 62, 130);
    radialGlow(img, 38, 30, 22, 92, 240, 255, 150);

    if (spark) {
      const sp = spark.clone().resize({ w: 50, h: 50 });
      img.composite(sp, 11, 7);
    }

    const rawSlash = raseoSheet.clone().crop({ x: 2 * 128, y: 2 * 92, w: 128, h: 92 });
    const b = getOpaqueBounds(rawSlash);
    if (b) {
      const trimmed = rawSlash.crop(b);
      const scale = Math.min(58 / trimmed.bitmap.width, 54 / trimmed.bitmap.height);
      const tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
      const th = Math.max(1, Math.round(trimmed.bitmap.height * scale));
      trimmed.resize({ w: tw, h: th });
      img.composite(trimmed, Math.round((64 - tw) / 2), Math.round((64 - th) / 2));
    }

    await img.write(path.join(OUT_UI, 'icon_atk.png'));
    console.log('[ok] icon_atk.png (Sea of Stars slash emblem)');
  }

  // === DODGE ICON: Agile Wind-Step Dash Roll Emblem (Row 3 Col 1) + Emerald Slipstream ===
  {
    const img = new Jimp({ width: 64, height: 64, color: 0x00000000 });
    radialGlow(img, 32, 32, 30, 56, 238, 178, 155);

    // Sweeping emerald-cyan wind slipstream arcs behind Raseo's roll
    for (const rb of [
      { y: 18, x0: 4, x1: 30 },
      { y: 31, x0: 3, x1: 28 },
      { y: 44, x0: 6, x1: 32 },
    ]) {
      for (let x = rb.x0; x <= rb.x1; x++) {
        const u = (x - rb.x0) / (rb.x1 - rb.x0);
        const a = Math.round(Math.sin(u * Math.PI) * 220);
        fillCircle(img, x, rb.y + Math.sin(u * 3.8) * 2, 1.8, 108, 255, 214, a);
      }
    }

    const rawRoll = raseoSheet.clone().crop({ x: 1 * 128, y: 3 * 92, w: 128, h: 92 });
    const b = getOpaqueBounds(rawRoll);
    if (b) {
      const trimmed = rawRoll.crop(b);
      const scale = Math.min(54 / trimmed.bitmap.width, 52 / trimmed.bitmap.height);
      const tw = Math.max(1, Math.round(trimmed.bitmap.width * scale));
      const th = Math.max(1, Math.round(trimmed.bitmap.height * scale));
      trimmed.resize({ w: tw, h: th });
      img.composite(trimmed, Math.round((64 - tw) / 2) + 3, Math.round((64 - th) / 2));
    }

    await img.write(path.join(OUT_UI, 'icon_dodge.png'));
    console.log('[ok] icon_dodge.png (Sea of Stars wind-roll emblem)');
  }
}

/**
 * 3. Generate Crisp 16-bit Potion Icons (HP, Greater HP, MP) for the 2-Slot Q/R Bar & Satchel!
 */
async function generatePotionIcons() {
  const pots = [
    { name: 'icon_hp_potion', liquid: [232, 58, 76], hi: [255, 168, 178], glow: [255, 82, 102] },
    { name: 'icon_greater_hp_potion', liquid: [255, 92, 54], hi: [255, 224, 138], glow: [255, 168, 72] },
    { name: 'icon_mp_potion', liquid: [48, 172, 248], hi: [182, 244, 255], glow: [74, 218, 255] },
  ];
  for (const pt of pots) {
    const img = new Jimp({ width: 48, height: 48, color: 0x00000000 });
    radialGlow(img, 24, 28, 18, pt.glow[0], pt.glow[1], pt.glow[2], 125);
    // Cork stopper
    fillRect(img, 20, 6, 8, 6, 26, 18, 14, 255);
    fillRect(img, 21, 7, 6, 4, 176, 122, 74, 255);
    // Glass neck
    fillRect(img, 18, 11, 12, 3, 26, 18, 14, 255);
    fillRect(img, 19, 12, 10, 2, 210, 232, 242, 255);
    fillRect(img, 20, 14, 8, 6, 26, 18, 14, 255);
    fillRect(img, 21, 14, 6, 6, 188, 218, 232, 220);
    // Round flask body
    fillCircle(img, 24, 30, 13, 26, 18, 14, 255);
    fillCircle(img, 24, 30, 11.5, 190, 220, 235, 210);
    // Vibrant potion liquid filling bottom 75%
    for (let y = 25; y <= 40; y++) {
      for (let x = 12; x <= 36; x++) {
        const d = Math.hypot(x - 24, y - 30);
        if (d <= 10.2) {
          const isTop = y <= 27;
          setPx(
            img,
            x,
            y,
            isTop ? pt.hi[0] : pt.liquid[0],
            isTop ? pt.hi[1] : pt.liquid[1],
            isTop ? pt.hi[2] : pt.liquid[2],
            255
          );
        }
      }
    }
    // Crisp glass specular shine
    fillCircle(img, 19, 26, 2.2, 255, 255, 255, 235);
    fillCircle(img, 17, 30, 1.2, 255, 255, 255, 200);
    // Gold ribbon collar for Greater HP potion
    if (pt.name === 'icon_greater_hp_potion') {
      fillRect(img, 19, 17, 10, 3, 250, 204, 72, 255);
    }
    await img.write(path.join(OUT_UI, `${pt.name}.png`));
    console.log(`[ok] ${pt.name}.png`);
  }
}

/**
 * 4. Generate Tiffany's Woodland Training Dojo Scenic Header Banner (520x120)
 *    compositing real Mossveil oak/pine foliage, Tiffany's Dojo building, warm lanterns, and Tiffany!
 */
async function generateDojoBanner() {
  const W = 520;
  const H = 120;
  const img = new Jimp({ width: W, height: H, color: rgbaToInt(22, 34, 26, 255) });

  // Warm sunlit golden-emerald twilight gradient sky
  for (let y = 0; y < H; y++) {
    const t = y / H;
    const r = Math.round(28 + t * 28);
    const g = Math.round(54 + t * 22);
    const b = Math.round(46 - t * 14);
    fillRect(img, 0, y, W, 1, r, g, b, 255);
  }
  radialGlow(img, 360, 18, 165, 255, 224, 132, 135);
  radialGlow(img, 110, 40, 120, 96, 232, 168, 95);

  const worldDir = path.resolve(process.cwd(), 'public/assets/world');
  const bldgDir = path.resolve(process.cwd(), 'public/assets/buildings');

  // Layer real extracted Sea of Stars oak & pine trees across the background
  const oakPath = path.join(worldDir, 'village_oak_tree.png');
  const pinePath = path.join(worldDir, 'village_pine_tree.png');
  const lanternPath = path.join(worldDir, 'village_lantern.png');
  const dojoPath = path.join(bldgDir, 'dojo.png');

  if (fs.existsSync(pinePath)) {
    const pine = await Jimp.read(pinePath);
    for (const [px, py] of [[12, 8], [168, 4], [462, 6]]) {
      img.composite(pine.clone(), px, py);
    }
  }
  if (fs.existsSync(oakPath)) {
    const oak = await Jimp.read(oakPath);
    img.composite(oak.clone(), 42, 4);
    img.composite(oak.clone(), 376, 6);
  }
  if (fs.existsSync(dojoPath)) {
    const dojo = await Jimp.read(dojoPath);
    const s = 114 / dojo.bitmap.height;
    dojo.resize({ w: Math.round(dojo.bitmap.width * s), h: 114 });
    img.composite(dojo, 238, 4);
  }
  if (fs.existsSync(lanternPath)) {
    const lant = await Jimp.read(lanternPath);
    img.composite(lant.clone(), 202, 44);
    radialGlow(img, 224, 72, 44, 255, 206, 102, 120);
  }

  // Soft warm dark readability scrim on left & bottom for crisp title typography
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const leftScrim = x < 260 ? (1 - x / 260) * 155 : 0;
      const botScrim = y > H - 36 ? ((y - (H - 36)) / 36) * 135 : 0;
      const a = Math.min(205, Math.round(Math.max(leftScrim, botScrim)));
      if (a > 0) setPx(img, x, y, 20, 14, 10, a);
    }
  }

  // Composite Tiffany heroically on the right-center foreground
  const tiffPath = path.join(NPC_DIR, 'npc_tiffany.png');
  if (fs.existsSync(tiffPath)) {
    const tiff = await Jimp.read(tiffPath);
    const scale = 88 / tiff.bitmap.height;
    tiff.resize({ w: Math.max(1, Math.round(tiff.bitmap.width * scale)), h: 88 });
    img.composite(tiff, 424, H - 6 - tiff.bitmap.height);
  }

  await img.write(path.join(OUT_UI, 'dojo_banner.png'));
  console.log('[ok] dojo_banner.png (scenic Mossveil Dojo banner)');
}

async function run() {
  await generateSkillIcons();
  await generateActionIcons();
  await generatePotionIcons();
  await generateDojoBanner();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
