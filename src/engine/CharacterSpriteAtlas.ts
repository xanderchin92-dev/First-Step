import Phaser from 'phaser';
import { Direction, PetId } from '../data/types';
import { PixelCanvas, registerCanvasTexture } from './PixelArtAtlas';
import { buildMonsterSpriteTextures } from './MonsterSpriteAtlas';

export type Facing8 =
  | 'down'
  | 'up'
  | 'left'
  | 'right'
  | 'down_left'
  | 'down_right'
  | 'up_left'
  | 'up_right';

interface TallHeroPalette {
  hair: string;
  hairHi: string;
  hairMid: string;
  hairShade: string;
  eyeColor: string;
  skin: string;
  skinHi: string;
  skinShade: string;
  shirt: string;
  shirtHi: string;
  shirtShade: string;
  vest: string;
  vestHi: string;
  vestShade: string;
  pants: string;
  pantsShade: string;
  boots: string;
  bootsHi: string;
  trim: string;
  outline: string;
  cape?: string;
  capeShade?: string;
  beard?: string;
  hat?: 'straw' | 'witch' | 'bandana' | 'headband';
  hatColor?: string;
  hatHi?: string;
  accessory?: 'sword_back' | 'staff' | 'hammer' | 'backpack' | 'apron' | 'rod' | 'satchel';
}

/**
 * Draws a tall 32x48 Sea of Stars–proportioned 3/4 top-down character (~4 to 4.5 heads tall):
 * - Visible neck, sculpted shoulders, layered vest/tunic, leather belt, satchel/backpack,
 *   defined thighs/shins/boots, expressive hair strands, facial shading
 * - Soft dark colored outline (not harsh pure black)
 * - Soft elliptical contact shadow + angled bottom-left directional shadow
 * - Smooth idle breathing & cloth sway + 4-frame dynamic walking stride
 */
function drawTallSeaOfStarsSprite(
  pal: TallHeroPalette,
  facing: Facing8,
  frame: number,
  action: 'idle' | 'walk' | 'slash' | 'dash' = 'idle'
): HTMLCanvasElement {
  const p = new PixelCanvas(36, 52);
  const cx = 18;

  const isUp = facing === 'up' || facing === 'up_left' || facing === 'up_right';
  const isLeft = facing === 'left' || facing === 'down_left' || facing === 'up_left';
  const isRight = facing === 'right' || facing === 'down_right' || facing === 'up_right';
  const isSide = facing === 'left' || facing === 'right';
  const isDiag =
    facing === 'down_left' ||
    facing === 'down_right' ||
    facing === 'up_left' ||
    facing === 'up_right';

  const breathe = action === 'idle' && frame === 1 ? -1 : 0;
  const walkBob = action === 'walk' && frame % 2 === 1 ? -1 : 0;
  const bob = breathe + walkBob;

  // Dynamic leg stride offsets
  const strideL = action === 'walk' ? [0, -3, 0, 2][frame % 4] : 0;
  const strideR = action === 'walk' ? [0, 2, 0, -3][frame % 4] : 0;
  const legSpreadL = action === 'walk' && isSide ? [0, -3, 0, 3][frame % 4] : 0;
  const legSpreadR = action === 'walk' && isSide ? [0, 3, 0, -3][frame % 4] : 0;
  const leanX = action === 'dash' ? (isLeft ? -2 : 2) : 0;

  const headY = 6 + bob;
  const neckY = 17 + bob;
  const torsoY = 19 + bob;
  const hipY = 30 + bob;
  const legY = 33 + Math.min(0, walkBob);

  // Back-mounted sword & sheath OR adventurer backpack (behind torso when facing down/diag)
  if (pal.accessory === 'sword_back' && !isUp && action !== 'slash') {
    // Diagonal steel broadsword hilt + leather scabbard behind shoulder
    p.rect(cx + 5 + leanX, torsoY - 5, 3, 6, '#e6b84c');
    p.rect(cx + 4 + leanX, torsoY - 1, 5, 2, '#ffd973');
    p.rect(cx - 8 + leanX, torsoY + 9, 4, 8, '#4a3122');
    p.rect(cx - 7 + leanX, torsoY + 15, 3, 3, '#c99d56');
  }
  if (pal.accessory === 'backpack' && isSide) {
    const bx = isRight ? cx - 9 : cx + 4;
    p.rect(bx + leanX, torsoY + 1, 6, 11, '#784e2d');
    p.rect(bx + 1 + leanX, torsoY + 2, 4, 6, '#a67042');
    p.rect(bx + leanX, torsoY + 10, 6, 3, '#b84239'); // rolled bedroll like Garl in Sea of Stars!
  }

  // Optional flowing cape / shawl behind body
  if (pal.cape && !isUp) {
    const sway = action === 'walk' && frame % 2 === 1 ? 1 : breathe;
    p.rect(cx - 7 + leanX, torsoY + 2, 14, 15 - sway, pal.capeShade ?? pal.cape);
    p.rect(cx - 5 + leanX, torsoY + 2, 11, 13 - sway, pal.cape);
  }

  // === DEFINED LEGS & KNEE-HIGH BOOTS (Tall 4-4.5 head proportions!) ===
  if (isSide) {
    // Back leg
    const blx = cx - 2 + legSpreadR + leanX;
    p.rect(blx, legY, 4, 8 + Math.min(0, strideR), pal.pantsShade);
    p.rect(blx - 1, legY + 7 + Math.min(0, strideR), 6, 6, pal.boots);
    p.rect(blx + 1, legY + 7 + Math.min(0, strideR), 3, 2, pal.bootsHi);
    // Front leg
    const flx = cx - 1 + legSpreadL + leanX;
    p.rect(flx, legY, 4, 8 + Math.min(0, strideL), pal.pants);
    p.rect(flx - 1, legY + 7 + Math.min(0, strideL), 6, 6, pal.boots);
    p.rect(flx + 2, legY + 7 + Math.min(0, strideL), 3, 2, pal.bootsHi);
  } else {
    // Left leg & boot
    const lyL = legY + Math.min(0, strideL);
    p.rect(cx - 5 + leanX, lyL, 4, 8, pal.pantsShade);
    p.rect(cx - 4 + leanX, lyL, 3, 7, pal.pants);
    p.rect(cx - 6 + leanX, lyL + 7, 5, 6, pal.boots);
    p.rect(cx - 4 + leanX, lyL + 7, 3, 2, pal.bootsHi);
    // Right leg & boot (sunlit top-right side)
    const lyR = legY + Math.min(0, strideR);
    p.rect(cx + 1 + leanX, lyR, 4, 8, pal.pants);
    p.rect(cx + 2 + leanX, lyR, 3, 6, pal.shirtHi);
    p.rect(cx + 1 + leanX, lyR + 7, 5, 6, pal.boots);
    p.rect(cx + 3 + leanX, lyR + 7, 3, 2, pal.bootsHi);
  }

  // === TUNIC HEM, BELT & SIDE SATCHEL ===
  p.rect(cx - 6 + leanX, hipY, 12, 5, pal.vestShade);
  p.rect(cx - 5 + leanX, hipY, 10, 4, pal.vest);
  p.rect(cx + 1 + leanX, hipY, 4, 3, pal.vestHi);

  // === SCULPTED SHOULDERS & LAYERED TORSO (shirt + vest/jacket + belt) ===
  const torsoW = isSide ? 9 : 13;
  const torsoX = cx - Math.floor(torsoW / 2) + leanX;
  p.rect(torsoX, torsoY, torsoW, 11, pal.shirtShade);
  p.rect(torsoX + 1, torsoY, torsoW - 2, 10, pal.shirt);
  p.rect(torsoX + Math.floor(torsoW / 2), torsoY, Math.ceil(torsoW / 2) - 1, 6, pal.shirtHi);

  // Layered adventurer vest / tunic jacket over shirt
  p.rect(torsoX, torsoY + 1, torsoW, 9, pal.vestShade);
  p.rect(torsoX + 1, torsoY + 1, torsoW - 2, 8, pal.vest);
  p.rect(torsoX + Math.floor(torsoW / 2), torsoY + 1, Math.ceil(torsoW / 2) - 1, 5, pal.vestHi);
  // Central shirt V-opening & gold/leather lapel trim
  if (!isUp && !isSide) {
    p.rect(cx - 1 + leanX, torsoY + 1, 3, 7, pal.shirt);
    p.px(cx + leanX, torsoY + 2, pal.shirtHi);
    p.rect(cx - 3 + leanX, torsoY + 1, 1, 7, pal.trim);
    p.rect(cx + 3 + leanX, torsoY + 1, 1, 7, pal.trim);
  }

  // Apron for blacksmith/villager
  if (pal.accessory === 'apron' && !isUp) {
    p.rect(cx - 4 + leanX, torsoY + 3, 8, 12, '#69432a');
    p.rect(cx - 2 + leanX, torsoY + 3, 5, 11, '#8c5c3b');
  }

  // Leather waist belt + gold buckle + adventurer satchel
  p.rect(torsoX, torsoY + 9, torsoW, 2, '#472c1c');
  p.rect(cx - 1 + leanX, torsoY + 9, 3, 2, pal.trim);
  if (pal.accessory === 'satchel' || pal.accessory === 'sword_back') {
    p.rect(cx + 3 + leanX, torsoY + 10, 4, 4, '#8a5832');
    p.rect(cx + 4 + leanX, torsoY + 10, 2, 2, '#c4864f');
  }

  // === DEFINED ARMS & HANDS ===
  const armSwing = action === 'walk' ? [0, 1, 0, -1][frame % 4] : 0;
  if (isSide) {
    const ax = (isRight ? cx - 2 : cx - 2) + leanX;
    p.rect(ax, torsoY + 2 + armSwing, 4, 8, pal.shirt);
    p.rect(ax + 1, torsoY + 2 + armSwing, 2, 5, pal.shirtHi);
    p.rect(ax + 1, torsoY + 9 + armSwing, 3, 3, pal.skin);
  } else {
    // Left arm
    p.rect(cx - 8 + leanX, torsoY + 1 - armSwing, 3, 8, pal.shirtShade);
    p.rect(cx - 8 + leanX, torsoY + 1 - armSwing, 2, 5, pal.shirt);
    p.rect(cx - 8 + leanX, torsoY + 9 - armSwing, 3, 3, pal.skinShade);
    // Right arm (sunlit)
    p.rect(cx + 5 + leanX, torsoY + 1 + armSwing, 3, 8, pal.shirt);
    p.rect(cx + 6 + leanX, torsoY + 1 + armSwing, 2, 5, pal.shirtHi);
    p.rect(cx + 5 + leanX, torsoY + 9 + armSwing, 3, 3, pal.skin);
    p.px(cx + 7 + leanX, torsoY + 9 + armSwing, pal.skinHi);
  }

  // Held tools / weapons (Elder's luminous staff, Garrick's hammer, Old Finn's fishing rod, Raseo's slash!)
  if (pal.accessory === 'staff') {
    p.rect(cx - 10, headY + 4, 2, 36, '#6e4526');
    p.rect(cx - 9, headY + 4, 1, 34, '#9c673b');
    p.ellipse(cx - 9, headY + 3, 3, 3.5, '#5ef5ff');
    p.px(cx - 9, headY + 2, '#ffffff');
  } else if (pal.accessory === 'hammer') {
    p.rect(cx + 7, torsoY + 2, 2, 12, '#734a2b');
    p.rect(cx + 5, torsoY, 6, 4, '#6b7785');
    p.rect(cx + 7, torsoY, 4, 2, '#a6b5c4');
  } else if (pal.accessory === 'rod') {
    p.rect(cx + 7, headY + 2, 2, 28, '#9c6c3b');
    p.px(cx + 8, headY + 1, '#e6d8b5');
  }

  if (pal.accessory === 'sword_back' && isUp) {
    // Detailed broadsword & scabbard diagonally across back when facing North!
    for (let i = 0; i < 16; i++) {
      p.rect(cx - 6 + Math.floor(i * 0.7), torsoY + 11 - Math.floor(i * 0.8), 3, 2, '#5c3c27');
    }
    p.rect(cx + 4, torsoY - 5, 3, 6, '#e8b84c');
    p.rect(cx + 2, torsoY - 1, 7, 2, '#ffe078');
  }

  if (action === 'slash' && pal.accessory === 'sword_back') {
    if (isRight) {
      p.rect(cx + 5, torsoY + 4, 13, 3, '#b8d1e6');
      p.rect(cx + 5, torsoY + 4, 13, 1, '#ffffff');
      p.rect(cx + 4, torsoY + 2, 2, 7, '#f0be4d');
    } else if (isLeft) {
      p.rect(cx - 18, torsoY + 4, 13, 3, '#b8d1e6');
      p.rect(cx - 18, torsoY + 4, 13, 1, '#ffffff');
      p.rect(cx - 6, torsoY + 2, 2, 7, '#f0be4d');
    } else if (isUp) {
      p.rect(cx - 2, 1, 4, 12, '#b8d1e6');
      p.rect(cx, 1, 2, 12, '#ffffff');
      p.rect(cx - 4, 12, 8, 2, '#f0be4d');
    } else {
      p.rect(cx - 2, torsoY + 10, 4, 13, '#b8d1e6');
      p.rect(cx, torsoY + 10, 2, 13, '#ffffff');
      p.rect(cx - 4, torsoY + 9, 8, 2, '#f0be4d');
    }
  }

  // === VISIBLE NECK ===
  p.rect(cx - 2 + leanX, neckY, 4, 3, pal.skinShade);
  p.rect(cx - 1 + leanX, neckY, 3, 2, pal.skin);

  // === EXPRESSIVE HEAD & FLOWING HAIR (~11px head height out of 44px = 4 heads tall!) ===
  // Face base with chin shadow & sunlit cheek
  const faceX = cx - 5 + leanX + (isRight ? 1 : isLeft ? -1 : 0);
  p.rect(faceX, headY + 4, 10, 8, pal.skinShade);
  p.rect(faceX + (isLeft ? 0 : 1), headY + 4, 9, 7, pal.skin);
  p.rect(faceX + (isLeft ? 1 : 5), headY + 4, 4, 4, pal.skinHi);

  // Rich flowing hair volume & strands (top-right golden sunlit highlight!)
  p.rect(cx - 7 + leanX, headY + 1, 14, 7, pal.hairShade);
  p.rect(cx - 6 + leanX, headY, 12, 6, pal.hairMid);
  p.rect(cx - 4 + leanX, headY, 10, 4, pal.hair);
  p.rect(cx + leanX, headY, 5, 3, pal.hairHi);
  // Flowing hair strands & crown tuft
  p.rect(cx - 5 + leanX, headY - 1, 4, 2, pal.hair);
  p.rect(cx + 1 + leanX, headY - 2, 4, 3, pal.hairHi);
  // Long framing side locks (especially expressive on Raseo & Valere-like silhouettes!)
  p.rect(cx - 7 + leanX, headY + 6, 3, 7, pal.hairShade);
  p.rect(cx + 4 + leanX, headY + 6, 3, 7, pal.hairMid);
  p.px(cx + 6 + leanX, headY + 7, pal.hairHi);

  if (isUp) {
    // Full flowing back hair with layered strands
    p.rect(cx - 6 + leanX, headY + 2, 12, 11, pal.hairMid);
    p.rect(cx - 4 + leanX, headY + 1, 9, 7, pal.hair);
    p.rect(cx + 1 + leanX, headY + 1, 4, 4, pal.hairHi);
    p.rect(cx - 6 + leanX, headY + 10, 12, 3, pal.hairShade);
    if (pal.cape) {
      p.rect(cx - 6 + leanX, torsoY + 1, 12, 14, pal.cape);
      p.rect(cx + leanX, torsoY + 1, 6, 8, pal.vestHi);
    }
  } else if (isSide) {
    // 3/4 Side profile: expressive eye + swept back hair strands
    const eyeX = isRight ? cx + 2 + leanX : cx - 4 + leanX;
    const hairBackX = isRight ? cx - 7 + leanX : cx + 1 + leanX;
    p.rect(hairBackX, headY + 3, 6, 10, pal.hairMid);
    p.rect(hairBackX + (isRight ? 1 : 0), headY + 2, 4, 6, pal.hair);
    p.rect(eyeX, headY + 7, 2, 3, '#1e1c2e');
    p.px(eyeX, headY + 9, pal.eyeColor);
    p.px(eyeX + (isRight ? 1 : 0), headY + 7, '#ffffff');
    // Subtle hair bangs sweeping over forehead
    p.rect(eyeX - 1, headY + 4, 4, 2, pal.hair);
  } else {
    // Front & diagonal 3/4 face: layered bangs, crisp eyes with iris + catchlight, beard if Elder
    const shift = isDiag ? (isRight ? 1 : -1) : 0;
    p.rect(cx - 5 + shift + leanX, headY + 4, 3, 2, pal.hair);
    p.rect(cx - 1 + shift + leanX, headY + 4, 3, 2, pal.hairMid);
    p.rect(cx + 3 + shift + leanX, headY + 4, 3, 2, pal.hairHi);

    p.rect(cx - 4 + shift + leanX, headY + 7, 2, 3, '#1e1c2e');
    p.px(cx - 4 + shift + leanX, headY + 9, pal.eyeColor);
    p.px(cx - 3 + shift + leanX, headY + 7, '#ffffff');

    p.rect(cx + 2 + shift + leanX, headY + 7, 2, 3, '#1e1c2e');
    p.px(cx + 2 + shift + leanX, headY + 9, pal.eyeColor);
    p.px(cx + 3 + shift + leanX, headY + 7, '#ffffff');

    p.px(cx - 5 + shift + leanX, headY + 10, '#e69b88');
    p.px(cx + 4 + shift + leanX, headY + 10, '#e69b88');

    if (pal.beard) {
      p.rect(cx - 4 + leanX, headY + 10, 8, 5, pal.beard);
      p.rect(cx - 2 + leanX, headY + 14, 4, 3, pal.beard);
      p.rect(cx + leanX, headY + 10, 3, 4, '#ffffff');
    }
  }

  // Distinct Headgear (Straw Hat, Witch Hat, Bandana, Headband)
  if (pal.hat === 'straw') {
    p.rect(cx - 9 + leanX, headY + 1, 18, 3, pal.hatColor ?? '#d9b15f');
    p.rect(cx - 6 + leanX, headY - 2, 12, 4, pal.hatColor ?? '#d9b15f');
    p.rect(cx + leanX, headY - 2, 6, 2, pal.hatHi ?? '#ffe596');
    p.rect(cx - 6 + leanX, headY + 1, 12, 1, '#b84239');
  } else if (pal.hat === 'witch') {
    p.rect(cx - 9 + leanX, headY + 1, 18, 3, pal.hatColor ?? '#5b3982');
    p.rect(cx - 5 + leanX, headY - 3, 10, 5, pal.hatColor ?? '#5b3982');
    p.rect(cx - 2 + leanX, headY - 6, 5, 4, pal.hatHi ?? '#8b5cc4');
    p.rect(cx - 5 + leanX, headY + 1, 10, 1, '#ffd45e');
  } else if (pal.hat === 'bandana') {
    p.rect(cx - 6 + leanX, headY + 1, 12, 3, pal.hatColor ?? '#4a99c4');
    p.rect(cx + leanX, headY + 1, 6, 2, pal.hatHi ?? '#85d4ff');
  } else if (pal.hat === 'headband') {
    p.rect(cx - 6 + leanX, headY + 3, 12, 2, pal.hatColor ?? '#48c78e');
    p.px(cx + 1 + leanX, headY + 3, '#ffe478');
  }

  // Soft dark colored outline (not harsh pure black!) — shadow drawn AFTER outline so no dark border!
  p.outline(pal.outline);
  p.softGroundShadow(cx - 2, 47, 10, 3.6, 0.34);
  return p.canvas;
}

const RASEO_PALETTE: TallHeroPalette = {
  hair: '#e8f0fa',
  hairHi: '#ffffff',
  hairMid: '#c4d6eb',
  hairShade: '#889fb8',
  eyeColor: '#48e8bd',
  skin: '#f7d5b5',
  skinHi: '#ffe9d4',
  skinShade: '#d6a47e',
  shirt: '#f2f5f7',
  shirtHi: '#ffffff',
  shirtShade: '#c4d1db',
  vest: '#23827a',
  vestHi: '#4dbdad',
  vestShade: '#15524e',
  pants: '#3a4254',
  pantsShade: '#262b38',
  boots: '#694127',
  bootsHi: '#9e6842',
  trim: '#f2c357',
  outline: '#261b26',
  cape: '#1f6e68',
  capeShade: '#144745',
  accessory: 'sword_back',
};

const NPC_PALETTES: Record<string, TallHeroPalette> = {
  npc_tiffany: {
    hair: '#c25e2f',
    hairHi: '#f5995d',
    hairMid: '#a14a22',
    hairShade: '#703014',
    eyeColor: '#5ae687',
    skin: '#f7d3b2',
    skinHi: '#ffe8d1',
    skinShade: '#d6a17c',
    shirt: '#f5ebd6',
    shirtHi: '#ffffff',
    shirtShade: '#cfbfa0',
    vest: '#2e8752',
    vestHi: '#5ac478',
    vestShade: '#1c5735',
    pants: '#383d4d',
    pantsShade: '#242733',
    boots: '#593722',
    bootsHi: '#8a5838',
    trim: '#ffd966',
    outline: '#261c19',
    hat: 'headband',
    hatColor: '#ffe066',
    accessory: 'sword_back',
  },
  npc_irin: {
    hair: '#5fb874',
    hairHi: '#a4f2ad',
    hairMid: '#48995e',
    hairShade: '#2f6b44',
    eyeColor: '#ffd966',
    skin: '#f7d6b7',
    skinHi: '#ffecd9',
    skinShade: '#d4a37d',
    shirt: '#faf0d7',
    shirtHi: '#ffffff',
    shirtShade: '#d9caa7',
    vest: '#d4a85c',
    vestHi: '#fae09e',
    vestShade: '#946e34',
    pants: '#4d6b50',
    pantsShade: '#324a36',
    boots: '#6b472b',
    bootsHi: '#996a44',
    trim: '#5ce6a0',
    outline: '#241e18',
    cape: '#3e8a5a',
    capeShade: '#285e3e',
    hat: 'headband',
    hatColor: '#66e095',
    accessory: 'satchel',
  },
  npc_garrick: {
    hair: '#5c4940',
    hairHi: '#8c7265',
    hairMid: '#4a3a33',
    hairShade: '#302420',
    eyeColor: '#ff9d42',
    skin: '#ebb894',
    skinHi: '#fad0b1',
    skinShade: '#bd8562',
    shirt: '#e3d4be',
    shirtHi: '#f7ecd9',
    shirtShade: '#b8a68f',
    vest: '#803d2e',
    vestHi: '#b35c46',
    vestShade: '#4f2218',
    pants: '#3b3330',
    pantsShade: '#26201e',
    boots: '#3d281c',
    bootsHi: '#694633',
    trim: '#ffa84a',
    outline: '#261a16',
    accessory: 'hammer',
  },
  npc_mirella: {
    hair: '#8754b5',
    hairHi: '#be8bf0',
    hairMid: '#6e4296',
    hairShade: '#482966',
    eyeColor: '#7be3ff',
    skin: '#fae0c5',
    skinHi: '#fff2e3',
    skinShade: '#d9ae8c',
    shirt: '#f5e8f7',
    shirtHi: '#ffffff',
    shirtShade: '#d1bcd6',
    vest: '#485da8',
    vestHi: '#7892e3',
    vestShade: '#2b3970',
    pants: '#382c52',
    pantsShade: '#251c38',
    boots: '#47304d',
    bootsHi: '#73507d',
    trim: '#f57aa0',
    outline: '#241a2b',
    cape: '#643f91',
    capeShade: '#422766',
    hat: 'witch',
    hatColor: '#5b3982',
    hatHi: '#8f5ec7',
    accessory: 'satchel',
  },
  npc_rowan: {
    hair: '#dce4ed',
    hairHi: '#ffffff',
    hairMid: '#b5c2d1',
    hairShade: '#8595a6',
    eyeColor: '#5cd68d',
    skin: '#f0c6a3',
    skinHi: '#fce1c7',
    skinShade: '#c79570',
    shirt: '#ebe3cf',
    shirtHi: '#ffffff',
    shirtShade: '#c2b8a3',
    vest: '#6e5c40',
    vestHi: '#9e865e',
    vestShade: '#4a3d29',
    pants: '#3b4d3e',
    pantsShade: '#263329',
    boots: '#4d331d',
    bootsHi: '#7a5432',
    trim: '#6be89c',
    outline: '#241d18',
    cape: '#3b734e',
    capeShade: '#244d34',
    beard: '#dce4ed',
    accessory: 'staff',
  },
  npc_finn: {
    hair: '#b8b1a4',
    hairHi: '#ebe4d8',
    hairMid: '#999286',
    hairShade: '#6e685e',
    eyeColor: '#66c7ff',
    skin: '#e8b992',
    skinHi: '#fad4b4',
    skinShade: '#bd8a64',
    shirt: '#ede5d5',
    shirtHi: '#ffffff',
    shirtShade: '#c7bea9',
    vest: '#3b6e96',
    vestHi: '#62a0cf',
    vestShade: '#244763',
    pants: '#574534',
    pantsShade: '#3b2e22',
    boots: '#523b26',
    bootsHi: '#7d5b3c',
    trim: '#f5c762',
    outline: '#241d17',
    hat: 'straw',
    hatColor: '#d9b15f',
    hatHi: '#ffe596',
    accessory: 'rod',
  },
  villager_0: {
    hair: '#875532',
    hairHi: '#bf7f4e',
    hairMid: '#6e4325',
    hairShade: '#4d2d18',
    eyeColor: '#52995c',
    skin: '#f5cfa8',
    skinHi: '#ffe6cc',
    skinShade: '#cf9c76',
    shirt: '#f7edd9',
    shirtHi: '#ffffff',
    shirtShade: '#d1c4ad',
    vest: '#c77844',
    vestHi: '#f09f65',
    vestShade: '#8a4c26',
    pants: '#4c5769',
    pantsShade: '#323a47',
    boots: '#593b25',
    bootsHi: '#875c3c',
    trim: '#f5de93',
    outline: '#261c17',
    accessory: 'backpack',
  },
  villager_1: {
    hair: '#d9a441',
    hairHi: '#ffeb87',
    hairMid: '#b8862e',
    hairShade: '#8a601b',
    eyeColor: '#5cb8ff',
    skin: '#fae0c5',
    skinHi: '#fff2e3',
    skinShade: '#d4aa83',
    shirt: '#f7f0e1',
    shirtHi: '#ffffff',
    shirtShade: '#d4cbb8',
    vest: '#4e8f59',
    vestHi: '#7ec784',
    vestShade: '#32613b',
    pants: '#465269',
    pantsShade: '#2d3647',
    boots: '#634329',
    bootsHi: '#916541',
    trim: '#fff2b8',
    outline: '#241d18',
    hat: 'straw',
    hatColor: '#e0b865',
    hatHi: '#ffea9e',
    accessory: 'apron',
  },
  villager_2: {
    hair: '#4d3e52',
    hairHi: '#7d6885',
    hairMid: '#3b2f40',
    hairShade: '#261d2b',
    eyeColor: '#f590a8',
    skin: '#edc09a',
    skinHi: '#ffdaba',
    skinShade: '#c28d67',
    shirt: '#f2e6eb',
    shirtHi: '#ffffff',
    shirtShade: '#ccb9c1',
    vest: '#9e4c62',
    vestHi: '#cf7087',
    vestShade: '#692d3d',
    pants: '#3a384f',
    pantsShade: '#252333',
    boots: '#4a2e20',
    bootsHi: '#754b36',
    trim: '#f7cc6f',
    outline: '#261a21',
    hat: 'bandana',
    hatColor: '#4da3cf',
    hatHi: '#8adeff',
    accessory: 'backpack',
  },
};

function drawPetSprite(petId: PetId, frame: number): HTMLCanvasElement {
  const p = new PixelCanvas(28, 28);
  const bob = frame === 1 ? -1 : 0;

  switch (petId) {
    case 'moss_pup':
      // Chiu: Adorable chunky 16-bit white cat with pink inner ears, fluffy cheeks & curled tail!
      p.rect(19, 13 + bob, 3, 6, '#dce3ed');
      p.rect(20, 11 + bob, 3, 4, '#ffffff');
      p.ellipse(13, 18 + bob, 6.5, 4.8, '#d5dee8');
      p.ellipse(14, 17 + bob, 5.2, 4, '#f4f8fc');
      p.ellipse(15, 16 + bob, 3.8, 2.6, '#ffffff');
      p.rect(9, 21, 3, 2, '#f0f5fa');
      p.rect(15, 21, 3, 2, '#ffffff');
      p.ellipse(13, 11 + bob, 6.2, 5.2, '#e2e9f2');
      p.ellipse(14, 10 + bob, 5.2, 4.4, '#ffffff');
      p.rect(8, 5 + bob, 3, 4, '#ffffff');
      p.px(9, 6 + bob, '#f7a6bd');
      p.rect(15, 5 + bob, 3, 4, '#ffffff');
      p.px(16, 6 + bob, '#f7a6bd');
      p.rect(10, 10 + bob, 2, 2, '#1f2336');
      p.px(10, 10 + bob, '#ffffff');
      p.rect(15, 10 + bob, 2, 2, '#1f2336');
      p.px(15, 10 + bob, '#ffffff');
      p.px(13, 12 + bob, '#f58ca8');
      p.rect(10, 15 + bob, 6, 1, '#5cd6a6');
      p.px(13, 15 + bob, '#ffe066');
      break;

    case 'dewdrop_sprite':
      p.ellipse(14, 13 + bob * 2, 6, 7, '#3cb5e8');
      p.ellipse(15, 11 + bob * 2, 4, 4.5, '#8aeaff');
      p.px(16, 9 + bob * 2, '#ffffff');
      p.ellipse(7, 12 + bob, 3.5, 2.2, '#d1f9ff');
      p.ellipse(21, 12 + bob, 3.5, 2.2, '#d1f9ff');
      p.px(12, 13 + bob * 2, '#182436');
      p.px(16, 13 + bob * 2, '#182436');
      break;

    case 'bramble_cub':
      p.ellipse(14, 17 + bob, 7.5, 5.2, '#7a4f30');
      p.ellipse(15, 15 + bob, 5.5, 3.8, '#a67149');
      p.ellipse(14, 11 + bob, 5.8, 4.6, '#8c5c38');
      p.ellipse(9, 8 + bob, 2.2, 2.2, '#694124');
      p.ellipse(19, 8 + bob, 2.2, 2.2, '#694124');
      p.rect(10, 14 + bob, 8, 2, '#4ea34b');
      p.px(12, 11 + bob, '#1a120d');
      p.px(16, 11 + bob, '#1a120d');
      break;

    case 'gust_owl':
      p.ellipse(14, 15 + bob * 2, 6, 6.5, '#75c4a8');
      p.ellipse(14, 16 + bob * 2, 4, 3.8, '#e8f7ec');
      p.rect(5, 13 + bob, 4, 5, '#56a38a');
      p.rect(19, 13 + bob, 4, 5, '#6cc4a6');
      p.px(12, 12 + bob * 2, '#ffe45e');
      p.px(16, 12 + bob * 2, '#ffe45e');
      p.px(14, 13 + bob * 2, '#f09c38');
      break;

    case 'acorn_ferret':
      p.ellipse(14, 17 + bob, 7.5, 4.2, '#d99848');
      p.ellipse(15, 16 + bob, 5.5, 2.8, '#fad07d');
      p.ellipse(12, 12 + bob, 4.8, 4.2, '#e6a853');
      p.rect(9, 8 + bob, 6, 3, '#6e4526');
      p.px(12, 7 + bob, '#9c683d');
      p.ellipse(21, 15 + bob, 3.2, 4.2, '#ba7830');
      p.px(10, 12 + bob, '#1a120d');
      p.px(14, 12 + bob, '#1a120d');
      break;

    case 'spark_beetle':
      p.ellipse(14, 16 + bob, 7, 5.2, '#2b476e');
      p.ellipse(15, 14 + bob, 5, 3.8, '#4d7cb8');
      p.rect(10, 15 + bob, 8, 2, '#ffe45e');
      p.px(15, 14 + bob, '#ffffff');
      p.rect(13, 8 + bob, 2, 4, '#ffd242');
      p.px(14, 8 + bob, '#fff6a6');
      break;
  }

  p.outline('#241a21');
  p.softGroundShadow(12, 24, 8.5, 3, 0.34);
  return p.canvas;
}

export function buildCharacterAndEntityTextures(scene: Phaser.Scene): void {
  const facings: Facing8[] = [
    'down',
    'up',
    'left',
    'right',
    'down_left',
    'down_right',
    'up_left',
    'up_right',
  ];

  // Raseo: 8 directions x (2 idle breathing + 4 walk frames + slash + dash lean)
  for (const f8 of facings) {
    registerCanvasTexture(
      scene,
      `raseo_${f8}_idle_0`,
      drawTallSeaOfStarsSprite(RASEO_PALETTE, f8, 0, 'idle')
    );
    registerCanvasTexture(
      scene,
      `raseo_${f8}_idle_1`,
      drawTallSeaOfStarsSprite(RASEO_PALETTE, f8, 1, 'idle')
    );
    for (let i = 0; i < 4; i++) {
      registerCanvasTexture(
        scene,
        `raseo_${f8}_${i}`,
        drawTallSeaOfStarsSprite(RASEO_PALETTE, f8, i, i === 0 ? 'idle' : 'walk')
      );
    }
    registerCanvasTexture(
      scene,
      `raseo_slash_${f8}`,
      drawTallSeaOfStarsSprite(RASEO_PALETTE, f8, 1, 'slash')
    );
    registerCanvasTexture(
      scene,
      `raseo_dash_${f8}`,
      drawTallSeaOfStarsSprite(RASEO_PALETTE, f8, 1, 'dash')
    );
  }
  registerCanvasTexture(
    scene,
    'raseo_dodge',
    drawTallSeaOfStarsSprite(RASEO_PALETTE, 'right', 1, 'dash')
  );

  // 6 Interactive NPCs + 3 distinct Villagers (tall 32x48 with smooth idle breathing & walk)
  for (const [key, pal] of Object.entries(NPC_PALETTES)) {
    registerCanvasTexture(scene, `${key}_0`, drawTallSeaOfStarsSprite(pal, 'down', 0, 'idle'));
    registerCanvasTexture(scene, `${key}_1`, drawTallSeaOfStarsSprite(pal, 'down', 1, 'idle'));
    registerCanvasTexture(scene, `${key}_w1`, drawTallSeaOfStarsSprite(pal, 'down', 1, 'walk'));
    registerCanvasTexture(scene, `${key}_w3`, drawTallSeaOfStarsSprite(pal, 'down', 3, 'walk'));
    registerCanvasTexture(scene, `${key}_right_0`, drawTallSeaOfStarsSprite(pal, 'right', 0, 'idle'));
    registerCanvasTexture(scene, `${key}_right_w1`, drawTallSeaOfStarsSprite(pal, 'right', 1, 'walk'));
    registerCanvasTexture(scene, `${key}_right_w3`, drawTallSeaOfStarsSprite(pal, 'right', 3, 'walk'));
  }

  // 6 Pet Familiars (including Chiu the cute white cat!)
  const petIds: PetId[] = [
    'moss_pup',
    'dewdrop_sprite',
    'bramble_cub',
    'gust_owl',
    'acorn_ferret',
    'spark_beetle',
  ];
  for (const pid of petIds) {
    registerCanvasTexture(scene, `pet_${pid}_0`, drawPetSprite(pid, 0));
    registerCanvasTexture(scene, `pet_${pid}_1`, drawPetSprite(pid, 1));
  }

  buildMonsterSpriteTextures(scene);
}
