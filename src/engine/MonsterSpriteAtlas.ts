import Phaser from 'phaser';
import { PixelCanvas, registerCanvasTexture } from './PixelArtAtlas';

/**
 * High-Detail 48x48 (Standard) & 64x64 (Elite Boss) HD-2D Dungeon Monster Atlas:
 * - Intimidating silhouettes, thick crisp dark outlines (#140d0a)
 * - Fantasy ruins & deepwood themes: glowing-eyed moss golems, horned forest wraiths,
 *   shadowy root-beasts with glowing cyan/amber cores, armored hollow knights
 * - Layered 4-tone shading, heavy grounded contact shadows + angled drop shadows
 * - Smooth 4-frame idle breathing / eerie floating animations
 */
function drawDetailedMonster(monsterId: string, frame: number): HTMLCanvasElement {
  const isBoss =
    monsterId === 'barkbound_sentinel' ||
    monsterId === 'thornweaver_matriarch' ||
    monsterId === 'overgrown_warden' ||
    monsterId === 'elder_bramble_stag';

  const size = isBoss ? 64 : 48;
  const p = new PixelCanvas(size, size);
  const cx = size / 2;
  // Smooth 4-frame breathing / floating sine curve: 0, -1, -2, -1
  const wave = [0, -1, -2, -1][frame % 4];
  const floatY = [0, -2, -3, -1][frame % 4];
  const corePulse = frame === 2;

  const shY = size - 7;

  switch (monsterId) {
    // === MOSSVEIL RUINS — PHASE 1 ===
    case 'moss_slime': {
      // Oozing Moss-Core Ruin Slime with embedded stone & glowing cyan crystal heart
      const sq = frame === 2 ? 1 : 0;
      p.ellipse(cx, 31 + wave * 0.5, 15 + sq, 11 - sq, '#1e5c3a');
      p.ellipse(cx, 29 + wave * 0.5, 14 + sq, 10 - sq, '#2f824e');
      p.ellipse(cx + 2, 26 + wave * 0.5, 11, 7, '#4db061');
      p.ellipse(cx + 4, 23 + wave * 0.5, 6, 4, '#88e37f');
      // Glowing cyan rune core floating inside translucent body
      p.ellipse(cx, 29 + wave, 5, 5, corePulse ? '#7dffff' : '#3ad9e8');
      p.ellipse(cx, 29 + wave, 2.5, 3, '#e8ffff');
      // Embedded mossy ruin stone shard on shoulder
      p.rect(cx - 11, 20 + wave, 6, 6, '#5c6662');
      p.rect(cx - 10, 20 + wave, 4, 2, '#8b9992');
      // Menacing glowing amber eyes
      p.rect(cx - 6, 26 + wave, 3, 3, '#140d0a');
      p.rect(cx + 3, 26 + wave, 3, 3, '#140d0a');
      p.px(cx - 5, 27 + wave, '#ffe159');
      p.px(cx + 4, 27 + wave, '#ffe159');
      // Creeping moss sprouts on crown
      p.rect(cx - 2, 16 + wave, 5, 3, '#3c8c48');
      p.rect(cx + 1, 14 + wave, 4, 3, '#7ae36b');
      break;
    }

    case 'bramble_imp': {
      // Wicked Horned Shadow-Root Imp with glowing amber core & jagged claws
      // Legs
      p.rect(cx - 8, 34, 4, 7, '#3b241c');
      p.rect(cx + 4, 34, 4, 7, '#3b241c');
      // Hunched shadowy bramble torso
      p.ellipse(cx, 27 + wave, 11, 9, '#4a2b20');
      p.ellipse(cx + 1, 25 + wave, 9, 7, '#6b3e2c');
      p.ellipse(cx + 3, 23 + wave, 5, 4, '#8c533a');
      // Glowing amber core in chest
      p.ellipse(cx, 28 + wave, 3, 3.5, corePulse ? '#fff08a' : '#ff9f38');
      p.px(cx, 28 + wave, '#ffffff');
      // Head & curved dark thorny horns
      p.ellipse(cx, 17 + wave, 8, 6.5, '#593325');
      p.ellipse(cx + 2, 15 + wave, 5, 4, '#7d4935');
      p.rect(cx - 11, 8 + wave, 4, 7, '#2e1c17');
      p.rect(cx - 13, 6 + wave, 4, 3, '#54352a');
      p.rect(cx + 7, 8 + wave, 4, 7, '#2e1c17');
      p.rect(cx + 9, 6 + wave, 4, 3, '#704738');
      // Fierce glowing amber eyes & fangs
      p.rect(cx - 5, 16 + wave, 3, 2, '#ffe45e');
      p.rect(cx + 2, 16 + wave, 3, 2, '#ffe45e');
      p.px(cx - 3, 20 + wave, '#f5e8d0');
      p.px(cx + 2, 20 + wave, '#f5e8d0');
      // Long clawed bramble arms
      p.rect(cx - 15, 22 + wave, 5, 11, '#4a2b20');
      p.rect(cx - 16, 32 + wave, 6, 3, '#cfa378');
      p.rect(cx + 10, 22 + wave, 5, 11, '#613828');
      p.rect(cx + 10, 32 + wave, 6, 3, '#e3ba8f');
      break;
    }

    case 'barkbound_sentinel': {
      // 64x64 ELITE: Towering Ancient Moss Golem with cracked stone shoulders & glowing cyan core
      // Massive pillar legs
      p.rect(18, 44, 10, 13, '#3b332d');
      p.rect(36, 44, 10, 13, '#4a4038');
      p.rect(42, 44, 4, 12, '#695c50');
      // Colossal ancient bark-and-stone torso
      p.rect(15, 18 + wave, 34, 28, '#3f342c');
      p.rect(18, 19 + wave, 28, 25, '#59483b');
      p.rect(28, 19 + wave, 17, 16, '#755e4d');
      // Huge mossy boulder pauldrons
      p.ellipse(15, 23 + wave, 10, 9, '#2b613b');
      p.ellipse(49, 23 + wave, 10, 9, '#397d47');
      p.ellipse(51, 20 + wave, 6, 5, '#69bd5e');
      p.ellipse(16, 20 + wave, 5, 4, '#54a353');
      // Deep ancient rune-carved stone head recessed between shoulders
      p.rect(23, 11 + wave, 18, 13, '#4f5957');
      p.rect(28, 11 + wave, 12, 7, '#758580');
      // Glowing cyan eye-slit & rune forehead
      p.rect(26, 17 + wave, 12, 3, '#10181c');
      p.rect(27, 17 + wave, 4, 2, '#5ef5ff');
      p.rect(33, 17 + wave, 4, 2, '#5ef5ff');
      p.px(32, 13 + wave, '#7dffea');
      // Radiant Cyan/Amber Energy Core set into cracked chest cavity
      p.ellipse(32, 32 + wave, 7, 8, '#173842');
      p.ellipse(32, 32 + wave, 5, 6, corePulse ? '#8affff' : '#32d9eb');
      p.ellipse(32, 32 + wave, 2.5, 3.5, '#ffffff');
      // Enormous rune-etched stone fists hanging low
      p.rect(6, 28 + wave, 11, 22, '#4a524f');
      p.rect(8, 29 + wave, 6, 18, '#697570');
      p.rect(9, 43 + wave, 4, 3, '#5ef5ff');
      p.rect(47, 28 + wave, 11, 22, '#57615e');
      p.rect(51, 29 + wave, 6, 19, '#7d8c86');
      p.rect(51, 43 + wave, 4, 3, '#5ef5ff');
      break;
    }

    // === MOSSVEIL RUINS — PHASE 2 ===
    case 'spore_wisp': {
      // Haunting Floating Bioluminescent Spore Wraith with orbiting blue-cyan wisps
      // Tattered floating shroud tails
      p.rect(cx - 10, 26 + floatY, 20, 11, '#1a384a');
      p.rect(cx - 12, 34 + floatY, 4, 5, '#255269');
      p.rect(cx - 3, 35 + floatY, 6, 6, '#2b617a');
      p.rect(cx + 8, 34 + floatY, 4, 5, '#255269');
      // Glowing lantern-wisp upper body
      p.ellipse(cx, 22 + floatY, 12, 11, '#266d80');
      p.ellipse(cx + 2, 20 + floatY, 9, 8, '#46b5c7');
      p.ellipse(cx + 3, 18 + floatY, 5, 5, '#99f7ff');
      // Hooded dark shadow face & eerie glowing eyes
      p.ellipse(cx, 21 + floatY, 6, 5, '#121c29');
      p.rect(cx - 4, 20 + floatY, 3, 2, corePulse ? '#ffffff' : '#6ef5ff');
      p.rect(cx + 2, 20 + floatY, 3, 2, corePulse ? '#ffffff' : '#6ef5ff');
      // Orbiting bioluminescent spore motes
      const ox = Math.round(Math.cos(frame * 1.57) * 14);
      const oy = Math.round(Math.sin(frame * 1.57) * 5);
      p.ellipse(cx + ox, 18 + oy + floatY, 3, 3, '#59e8ff');
      p.px(cx + ox, 18 + oy + floatY, '#ffffff');
      p.ellipse(cx - ox, 24 - oy + floatY, 2.5, 2.5, '#a88cff');
      break;
    }

    case 'ruins_beetle': {
      // Heavily Armored Slate-Indigo Horned Crystal Scarab
      // Heavy armored legs
      for (const lx of [cx - 16, cx - 12, cx + 10, cx + 14]) {
        p.rect(lx, 30, 3, 8, '#263140');
      }
      // Massive glossy indigo-slate shell
      p.ellipse(cx, 27 + wave, 15, 11, '#2a3a4d');
      p.ellipse(cx + 2, 24 + wave, 13, 8.5, '#3e5670');
      p.ellipse(cx + 5, 21 + wave, 8, 5, '#5d7d9e');
      // Jagged glowing cyan ruin crystals bursting from shell
      p.rect(cx - 5, 10 + wave, 4, 12, '#2bc4d9');
      p.rect(cx - 4, 11 + wave, 2, 9, '#99faff');
      p.rect(cx + 1, 7 + wave, 5, 14, '#38e8c8');
      p.rect(cx + 3, 8 + wave, 2, 11, '#e0fff9');
      p.rect(cx + 7, 13 + wave, 4, 9, '#2bc4d9');
      // Armored head, mandibles & glowing amber eyes
      p.ellipse(cx, 35 + wave, 9, 5, '#1f2b3a');
      p.rect(cx - 7, 37 + wave, 3, 5, '#a8bcc9');
      p.rect(cx + 4, 37 + wave, 3, 5, '#a8bcc9');
      p.rect(cx - 5, 34 + wave, 2, 2, '#ffcf54');
      p.rect(cx + 3, 34 + wave, 2, 2, '#ffcf54');
      break;
    }

    case 'thornweaver_matriarch': {
      // 64x64 ELITE: Barbed Obsidian & Crimson-Violet Arachnid Queen with glowing emerald core
      // 6 articulated thorny spider legs
      for (const [lx, ly, w, h] of [
        [6, 28, 7, 22],
        [11, 34, 6, 20],
        [17, 38, 6, 17],
        [51, 28, 7, 22],
        [47, 34, 6, 20],
        [41, 38, 6, 17],
      ]) {
        p.rect(lx, ly + wave, w, h, '#263d2d');
        p.rect(lx + 2, ly + 1 + wave, 3, h - 3, '#467a4e');
      }
      // Huge bulbous abdomen with glowing rune markings
      p.ellipse(32, 31 + wave, 18, 14, '#451c3d');
      p.ellipse(34, 28 + wave, 15, 11, '#6b2a5c');
      p.ellipse(37, 24 + wave, 9, 6, '#943e7d');
      // Glowing emerald-cyan venom heart core
      p.ellipse(32, 33 + wave, 6, 5, corePulse ? '#a8ffcf' : '#43e89d');
      p.ellipse(32, 33 + wave, 3, 2.5, '#ffffff');
      // Crowned thorax & 6 glowing venomous eyes
      p.ellipse(32, 18 + wave, 11, 8, '#361630');
      p.ellipse(34, 16 + wave, 8, 5, '#59244f');
      // Thorny crown horns
      p.rect(22, 8 + wave, 4, 8, '#3d7044');
      p.rect(38, 8 + wave, 4, 8, '#4e8f55');
      p.rect(30, 6 + wave, 4, 7, '#67b56b');
      // Six eyes
      for (const [ex, ey] of [
        [25, 19],
        [29, 17],
        [33, 17],
        [37, 19],
        [27, 21],
        [35, 21],
      ]) {
        p.rect(ex, ey + wave, 2, 2, '#99ff7a');
      }
      break;
    }

    // === MOSSVEIL RUINS — PHASE 3 ===
    case 'hollow_moss_knight': {
      // Spectral Ruined Moss-Armored Knight with horned helm, glowing visor, shield & rune blade
      // Armored greaves
      p.rect(cx - 8, 34, 6, 8, '#334042');
      p.rect(cx + 2, 34, 6, 8, '#465759');
      // Broad cracked plate cuirass + tattered teal cape
      p.rect(cx - 11, 18 + wave, 22, 18, '#3a4a4d');
      p.rect(cx - 8, 19 + wave, 18, 15, '#546b6e');
      p.rect(cx, 19 + wave, 10, 9, '#749194');
      // Creeping moss draped over shoulder
      p.ellipse(cx - 9, 20 + wave, 5, 4, '#3d824b');
      p.ellipse(cx - 8, 19 + wave, 3, 2, '#74cf6b');
      // Horned Greathelm with blazing cyan eye-slit
      p.rect(cx - 7, 8 + wave, 14, 12, '#465759');
      p.rect(cx - 2, 8 + wave, 9, 7, '#6d8587');
      p.rect(cx - 11, 5 + wave, 4, 6, '#879c99');
      p.rect(cx + 7, 5 + wave, 4, 6, '#a8bfbc');
      p.rect(cx - 5, 13 + wave, 10, 3, '#0e1417');
      p.rect(cx - 4, 14 + wave, 3, 2, '#62f5ff');
      p.rect(cx + 1, 14 + wave, 3, 2, '#62f5ff');
      // Mossy Tower Shield (left) & Glowing Rune Broadsword (right)
      p.rect(cx - 17, 19 + wave, 7, 17, '#2d5c48');
      p.rect(cx - 16, 20 + wave, 5, 15, '#478769');
      p.rect(cx - 14, 24 + wave, 2, 6, '#7effcf');
      p.rect(cx + 12, 8 + wave, 4, 24, '#8eb8c4');
      p.rect(cx + 14, 8 + wave, 2, 23, '#e3fcff');
      p.rect(cx + 10, 26 + wave, 8, 3, '#e0b24c');
      break;
    }

    case 'emerald_wraith': {
      // Tall Floating Horned Forest Wraith with tattered shrouds & spectral scythe claws
      // Floating ragged robe
      p.ellipse(cx, 25 + floatY, 12, 13, '#143d3b');
      p.ellipse(cx + 2, 23 + floatY, 9, 10, '#1e5e56');
      p.rect(cx - 11, 31 + floatY, 5, 8, '#143d3b');
      p.rect(cx - 3, 33 + floatY, 6, 9, '#1f6158');
      p.rect(cx + 6, 31 + floatY, 5, 8, '#143d3b');
      // Spectral glowing ribcage core
      p.ellipse(cx, 25 + floatY, 4, 6, corePulse ? '#b8fff0' : '#43e8b5');
      p.rect(cx - 2, 24 + floatY, 4, 2, '#143d3b');
      // Hooded skull & sweeping curved forest-wraith horns
      p.ellipse(cx, 14 + floatY, 8, 7, '#0f2629');
      p.rect(cx - 14, 5 + floatY, 5, 8, '#4f736d');
      p.rect(cx + 9, 5 + floatY, 5, 8, '#73a39b');
      p.rect(cx - 4, 14 + floatY, 3, 2, '#78fff2');
      p.rect(cx + 2, 14 + floatY, 3, 2, '#78fff2');
      // Glowing spectral scythe-claws
      p.rect(cx - 17, 19 + floatY, 5, 13, '#39c79b');
      p.rect(cx + 12, 19 + floatY, 5, 13, '#6ef5c9');
      break;
    }

    case 'overgrown_warden': {
      // 64x64 ELITE: Colossal Ancient Temple Guardian with crowned monolith armor & giant rune halberd
      p.rect(18, 45, 10, 13, '#263834');
      p.rect(36, 45, 10, 13, '#364f49');
      // Massive layered temple-stone body
      p.ellipse(32, 33 + wave, 18, 17, '#29423c');
      p.ellipse(35, 30 + wave, 15, 14, '#3c6157');
      p.ellipse(38, 26 + wave, 9, 9, '#568576');
      // Floating mossy monolith shoulder guards
      p.rect(8, 18 + floatY, 10, 14, '#44635a');
      p.rect(9, 17 + floatY, 8, 4, '#5ec263');
      p.rect(46, 18 + floatY, 10, 14, '#53786d');
      p.rect(47, 17 + floatY, 8, 4, '#7de075');
      // Crowned Temple Helm & Radiant Visor
      p.rect(22, 9 + wave, 20, 14, '#48665e');
      p.rect(27, 9 + wave, 14, 7, '#6d9489');
      p.ellipse(32, 8 + wave, 12, 4, '#5ec263');
      p.rect(25, 16 + wave, 14, 3, '#0b1412');
      p.rect(26, 16 + wave, 5, 2, '#7dffe2');
      p.rect(33, 16 + wave, 5, 2, '#7dffe2');
      // Blazing Emerald-Cyan Chest Reactor
      p.ellipse(32, 32 + wave, 6, 7, corePulse ? '#d9fff5' : '#43f2ba');
      p.ellipse(32, 32 + wave, 3, 4, '#ffffff');
      // Giant Glowing Rune Halberd held towering on right
      p.rect(52, 6 + wave, 4, 48, '#7a948d');
      p.rect(46, 9 + wave, 14, 12, '#3bd9a8');
      p.rect(49, 10 + wave, 10, 8, '#a6ffe4');
      break;
    }

    // === MISTY EMERALD DEEPWOOD ===
    case 'root_stalker': {
      // Shadowy Root-Beast with gnarled twisted bark body, spine thorns & glowing amber core
      p.rect(cx - 14, 32, 5, 10, '#332016');
      p.rect(cx - 6, 33, 5, 9, '#3d271b');
      p.rect(cx + 3, 33, 5, 9, '#4a2f20');
      p.rect(cx + 10, 32, 5, 10, '#593927');
      // Muscular gnarled root torso
      p.ellipse(cx, 26 + wave, 15, 10, '#3d261a');
      p.ellipse(cx + 2, 24 + wave, 13, 8, '#593826');
      p.ellipse(cx + 5, 21 + wave, 8, 5, '#7a4f36');
      // Glowing amber-orange forest core pulsing inside ribcage roots
      p.ellipse(cx, 26 + wave, 5, 4.5, corePulse ? '#fff28c' : '#ff992b');
      p.ellipse(cx, 26 + wave, 2.5, 2.5, '#ffffff');
      // Jagged dorsal thorns & glowing eyes
      for (const tx of [cx - 9, cx - 2, cx + 5]) {
        p.rect(tx, 13 + wave, 4, 6, '#387544');
        p.px(tx + 2, 13 + wave, '#7ae87d');
      }
      p.ellipse(cx - 8, 22 + wave, 7, 6, '#4a2f20');
      p.rect(cx - 12, 21 + wave, 3, 2, '#ffe052');
      p.rect(cx - 7, 21 + wave, 3, 2, '#ffe052');
      break;
    }

    case 'canopy_hopper': {
      // Horned Deepwood Mantis-Lynx Hunter with golden eyes & glowing emerald blade-claws
      p.rect(cx - 12, 31, 5, 10, '#1e5432');
      p.rect(cx + 7, 31, 5, 10, '#2a7041');
      p.ellipse(cx, 25 + floatY, 12, 9, '#266b3f');
      p.ellipse(cx + 2, 23 + floatY, 10, 7, '#439c57');
      p.ellipse(cx + 4, 20 + floatY, 6, 4, '#73cc6e');
      // Head & twin swept crests
      p.ellipse(cx, 15 + floatY, 8, 6, '#2f7d49');
      p.rect(cx - 11, 8 + floatY, 4, 7, '#5ec263');
      p.rect(cx + 7, 8 + floatY, 4, 7, '#87e87a');
      p.rect(cx - 5, 14 + floatY, 3, 3, '#ffe459');
      p.rect(cx + 2, 14 + floatY, 3, 3, '#ffe459');
      // Razor leaf-scythe forelimbs
      p.rect(cx - 17, 20 + floatY, 6, 10, '#62e088');
      p.rect(cx + 11, 20 + floatY, 6, 10, '#99ffad');
      break;
    }

    case 'mire_toadstool': {
      // Hulking Bioluminescent Gloomcap Myconid Brute
      // Thick stalk torso & heavy mossy arms
      p.rect(cx - 9, 24 + wave, 18, 16, '#bdb095');
      p.rect(cx - 4, 24 + wave, 12, 15, '#dfd3ba');
      p.rect(cx - 16, 25 + wave, 7, 13, '#9c8f78');
      p.rect(cx + 9, 25 + wave, 7, 13, '#cfc2a7');
      // Huge bioluminescent crimson-plum mushroom cap with glowing cyan gills & spots
      p.ellipse(cx, 23 + wave, 15, 5, '#48e6c4'); // glowing cyan underside gills!
      p.ellipse(cx, 17 + wave, 17, 10, '#6e2445');
      p.ellipse(cx + 2, 15 + wave, 14, 8, '#993660');
      p.ellipse(cx + 5, 12 + wave, 8, 4.5, '#bf4d79');
      // Glowing bioluminescent cap spots
      p.ellipse(cx - 8, 15 + wave, 3, 2.5, corePulse ? '#d9fff5' : '#6ef5cf');
      p.ellipse(cx + 5, 14 + wave, 3.5, 2.5, corePulse ? '#d9fff5' : '#6ef5cf');
      p.ellipse(cx - 1, 10 + wave, 2.5, 2, '#99ffe6');
      // Fierce shadowed eyes beneath cap
      p.rect(cx - 5, 27 + wave, 3, 3, '#140d0a');
      p.rect(cx + 2, 27 + wave, 3, 3, '#140d0a');
      p.px(cx - 4, 28 + wave, '#7dffea');
      p.px(cx + 3, 28 + wave, '#7dffea');
      break;
    }

    case 'elder_bramble_stag': {
      // 64x64 ELITE: Majestic Primordial Elder Bramble Stag with crystalline glowing antlers & amber heart
      // Four tall powerful dark-bark legs
      p.rect(16, 43, 6, 15, '#332218');
      p.rect(24, 44, 5, 14, '#3d281c');
      p.rect(36, 44, 5, 14, '#4d3323');
      p.rect(42, 43, 6, 15, '#5e3f2b');
      // Grand gnarled woodland stag body
      p.ellipse(32, 37 + wave, 19, 11, '#422c1f');
      p.ellipse(34, 34 + wave, 16, 9, '#61422e');
      p.ellipse(38, 31 + wave, 10, 6, '#825a40');
      // Mossy mane & radiant golden-amber spirit heart
      p.ellipse(32, 29 + wave, 11, 7, '#2d6e43');
      p.ellipse(34, 28 + wave, 8, 5, '#4eb060');
      p.ellipse(32, 36 + wave, 6, 5.5, corePulse ? '#fff5a6' : '#ffbf3b');
      p.ellipse(32, 36 + wave, 3, 3, '#ffffff');
      // Noble horned stag head & glowing golden eyes
      p.ellipse(32, 21 + wave, 9, 8, '#6e4b34');
      p.ellipse(34, 19 + wave, 6, 5, '#8f6548');
      p.rect(27, 20 + wave, 3, 2, '#ffe866');
      p.rect(34, 20 + wave, 3, 2, '#ffe866');
      // Colossal branching luminous golden-and-cyan Spirit Antlers!
      // Left antler crown
      p.rect(17, 6 + wave, 4, 14, '#d9a443');
      p.rect(10, 9 + wave, 8, 3, '#ffe073');
      p.rect(12, 4 + wave, 4, 7, '#70f5d8');
      p.rect(20, 12 + wave, 6, 3, '#5ae3a0');
      // Right antler crown
      p.rect(43, 6 + wave, 4, 14, '#f0ba54');
      p.rect(46, 9 + wave, 8, 3, '#fff099');
      p.rect(48, 4 + wave, 4, 7, '#8affea');
      p.rect(38, 12 + wave, 6, 3, '#6ef5b0');
      break;
    }

    default:
      p.ellipse(cx, cx, 14, 14, '#4db061');
      break;
  }

  // Thick, crisp dark outline (#140d0a) for dramatic HD-2D silhouette contrast
  p.outline('#140d0a');
  p.softGroundShadow(cx - 2, shY, isBoss ? 22 : 15, isBoss ? 6.5 : 4.6, 0.44);
  return p.canvas;
}

export function buildMonsterSpriteTextures(scene: Phaser.Scene): void {
  const monsterIds = [
    'moss_slime',
    'bramble_imp',
    'barkbound_sentinel',
    'spore_wisp',
    'ruins_beetle',
    'thornweaver_matriarch',
    'hollow_moss_knight',
    'emerald_wraith',
    'overgrown_warden',
    'root_stalker',
    'canopy_hopper',
    'mire_toadstool',
    'elder_bramble_stag',
  ];

  for (const mid of monsterIds) {
    for (let f = 0; f < 4; f++) {
      registerCanvasTexture(scene, `mob_${mid}_${f}`, drawDetailedMonster(mid, f));
    }
  }
}
