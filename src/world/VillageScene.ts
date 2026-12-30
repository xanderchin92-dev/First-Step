import Phaser from 'phaser';
import {
  BROOK_BRIDGE,
  BROOK_GATE_BRIDGE,
  TERRACE_CLIFF_Y,
  VILLAGE_BUILDINGS,
  VILLAGE_DUMMY,
  VILLAGE_GATHER_NODES,
  VILLAGE_HEARTH,
  VILLAGE_HEIGHT,
  VILLAGE_NPCS,
  VILLAGE_PORTAL,
  VILLAGE_PROPS,
  VILLAGE_SPAWN,
  VILLAGE_WIDTH,
} from './VillageMapData';
import { buildEnvironmentTextures } from '../engine/PixelArtAtlas';
import { buildCharacterAndEntityTextures } from '../engine/CharacterSpriteAtlas';
import { buildVillageDetailProps } from '../engine/VillagePropsAtlas';
import { preloadCharacterAndBuildingAssets, ensureRaseoAnimations } from '../engine/AssetLoader';
import { buildOrganicVillageTerrain, updateWaterShimmer } from './VillageTerrainRenderer';
import { VillageLighting } from './VillageLighting';
import { CameraController } from '../engine/CameraController';
import { CollisionSystem } from '../engine/CollisionSystem';
import { inputManager } from '../engine/InputManager';
import { audioEngine } from '../engine/AudioEngine';
import { VfxManager } from '../combat/VfxManager';
import { DodgeSystem } from '../combat/DodgeSystem';
import { CombatSystem, CombatTarget } from '../combat/CombatSystem';
import { SkillExecutor } from '../combat/SkillExecutor';
import { Player } from '../entities/Player';
import { AmbientVillager, NpcEntity } from '../entities/NpcEntity';
import { PetEntity } from '../entities/PetEntity';
import { InteractableManager } from './InteractableManager';
import { GatheringSystem } from './GatheringSystem';
import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';
import { QUESTS } from '../data/quests';

export class VillageScene extends Phaser.Scene {
  private collision!: CollisionSystem;
  private cameraCtrl!: CameraController;
  private vfx!: VfxManager;
  private dodge!: DodgeSystem;
  private combat!: CombatSystem;
  private skills!: SkillExecutor;
  private interactables!: InteractableManager;
  private gathering!: GatheringSystem;
  private lighting!: VillageLighting;

  private player!: Player;
  private npcs: NpcEntity[] = [];
  private villagers: AmbientVillager[] = [];
  private pets: PetEntity[] = [];
  private activePetSig = '';
  private pendingPetRebuild = false;
  private clotheslines: Phaser.GameObjects.Image[] = [];
  private waterShimmerGfx!: Phaser.GameObjects.Graphics;
  private hearthSprite!: Phaser.GameObjects.Image;
  private portalGlow!: Phaser.GameObjects.Image;
  private dummySprite!: Phaser.GameObjects.Image;
  private dummyTarget!: CombatTarget;

  private animClock = 0;
  private hudSyncTimer = 0;
  private unsubs: Array<() => void> = [];

  constructor() {
    super('VillageScene');
  }

  public preload(): void {
    this.load.image('building_dojo', '/assets/buildings/dojo.png');
    this.load.image('building_tent', '/assets/buildings/tent.png');
    this.load.image('building_blacksmith', '/assets/buildings/blacksmith.png');
    this.load.image('building_potion_shop', '/assets/buildings/potion_shop.png');
    this.load.image('building_town_hall', '/assets/buildings/town_hall.png');
    preloadCharacterAndBuildingAssets(this);
  }

  public create(): void {
    buildEnvironmentTextures(this);
    buildVillageDetailProps(this);
    buildCharacterAndEntityTextures(this);
    ensureRaseoAnimations(this);

    audioEngine.setMode('village');
    gameStore.fullRestore();

    this.collision = new CollisionSystem(VILLAGE_WIDTH, VILLAGE_HEIGHT);
    this.cameraCtrl = new CameraController(this, VILLAGE_WIDTH, VILLAGE_HEIGHT);
    this.vfx = new VfxManager(this);
    this.dodge = new DodgeSystem();
    this.combat = new CombatSystem(this, this.vfx, this.cameraCtrl);
    this.skills = new SkillExecutor();
    this.interactables = new InteractableManager(this);
    this.gathering = new GatheringSystem(this, this.vfx, this.interactables);

    // 1. Continuous organic HD-2D terrain (winding cobble paths, raised stone terrace, brook & bridge)
    const { waterShimmerGfx } = buildOrganicVillageTerrain(this, this.collision);
    this.waterShimmerGfx = waterShimmerGfx;

    // 2. Atmospheric lighting, diagonal top-right god rays, warm point lights & sun motes
    this.lighting = new VillageLighting(this);

    // 3. Strictly Y-sorted village buildings, storytelling props, wildflowers, lush oak & pine trees
    this.buildBuildingsAndLandmarks();
    this.buildStorytellingPropsAndFlowers();
    this.buildLushWoodlandTrees();
    this.buildNpcsAndVillagers();
    this.buildGatheringNodes();

    // 4. Raseo & active familiar companions
    this.player = new Player(this, VILLAGE_SPAWN.x, VILLAGE_SPAWN.y);
    this.cameraCtrl.attach(this.player.sprite);
    this.rebuildPets(true);

    this.wireEvents();

    gameStore.updateHud({
      scene: 'village',
      dungeonId: null,
      bossAlive: false,
    });
    gameStore.showBanner('Mossveil Village — Sunlit Woodland Hub', 2200);
  }

  private buildBuildingsAndLandmarks(): void {
    for (const b of VILLAGE_BUILDINGS) {
      // Soft directional drop shadow angled bottom-left under every building (sun is top-right!)
      const bShadow = this.add.image(b.x - 16, b.y - 4, 'shadow_soft_oval');
      bShadow.setScale(1.12 * b.scale, 1.05 * b.scale);
      bShadow.setAlpha(0.9);
      bShadow.setDepth(-32);

      // Anchor sprite cleanly at its ground-contact baseline Y for strict Y-sorting
      // Upgrade Town Hall, Blacksmith, and Potion Shop to Sea of Stars HD sprites when available
      const hdBuildingMap: Record<string, { key: string; scaleMult: number }> = {
        building_town_hall: { key: 'building_town_hall_hd', scaleMult: 0.94 },
        building_blacksmith: { key: 'building_blacksmith_hd', scaleMult: 0.92 },
        building_potion_shop: { key: 'building_cottage_hd', scaleMult: 0.92 },
      };
      const hd = hdBuildingMap[b.textureKey];
      const useKey = hd && this.textures.exists(hd.key) ? hd.key : b.textureKey;
      const useScale = hd && this.textures.exists(hd.key) ? b.scale * hd.scaleMult : b.scale;
      if (this.textures.exists(useKey)) {
        const img = this.add.image(b.x, b.y, useKey);
        img.setOrigin(0.5, 0.94);
        img.setScale(useScale);
        img.setDepth(b.y);
      }

      // Tight lower-wall collider so characters can stroll behind roofs & chimneys
      this.collision.addSolid(
        b.x - b.collider.w / 2,
        b.y + b.collider.offsetY - b.collider.h / 2,
        b.collider.w,
        b.collider.h
      );

      // Subtle warm doorway lantern point lights
      if (b.lanternOffsets) {
        for (const lo of b.lanternOffsets) {
          this.lighting.addWarmPointLight(b.x + lo.dx, b.y + lo.dy, 0.62, 0.42, 0.08, 0.009);
        }
      }

      // Crisp warm landmark signboard caption hovering above roof
      this.add
        .text(b.x, b.y - 142 * b.scale, b.label, {
          fontFamily: '"Silkscreen", monospace',
          fontSize: '8px',
          color: '#ffe8a3',
          stroke: '#1a120d',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(b.y + 80);
    }

    // Subtle golden sword-crest shimmer above Tiffany's Dojo
    this.lighting.addWarmPointLight(292, 212, 0.55, 0.34, 0.1, 0.006);

    // Cozy Hearthfire in the central cobblestone plaza (warm flickering campfire + rising embers!)
    const hearthShadow = this.add.image(VILLAGE_HEARTH.x - 5, VILLAGE_HEARTH.y + 2, 'shadow_soft_oval');
    hearthShadow.setScale(0.28, 0.3);
    hearthShadow.setDepth(-30);

    this.hearthSprite = this.add.image(VILLAGE_HEARTH.x, VILLAGE_HEARTH.y, 'prop_hearth_0');
    this.hearthSprite.setOrigin(0.5, 0.78);
    this.hearthSprite.setDepth(VILLAGE_HEARTH.y);
    this.collision.addSolid(VILLAGE_HEARTH.x - 14, VILLAGE_HEARTH.y - 12, 28, 18);
    this.lighting.registerCampfire(VILLAGE_HEARTH.x, VILLAGE_HEARTH.y);

    this.interactables.register({
      id: 'hearthfire',
      label: 'Rest at Cozy Hearthfire',
      type: 'portal',
      worldX: VILLAGE_HEARTH.x,
      worldY: VILLAGE_HEARTH.y,
      radius: 48,
      enabled: () => true,
      onInteract: () => {
        gameStore.fullRestore();
        this.vfx.spawnAdditiveRing(this.player.x, this.player.y, 44, 0xffb84d, 0xfff3b0, 360);
        this.vfx.spawnFloatingText(this.player.x, this.player.y - 18, 'FULL RESTORE!', '#ffe478', 11);
        eventBus.emit('audio:play', 'potion');
      },
    });

    // Upgraded Glowing Cyan Ancient Runic Portal Archway positioned cleanly LEFT of Elder Rowan's Town Hall!
    const portalShadow = this.add.image(VILLAGE_PORTAL.x - 8, VILLAGE_PORTAL.y + 4, 'shadow_angled_soft');
    portalShadow.setScale(1.65, 1.15);
    portalShadow.setDepth(-30);

    const hasRunicPortal = this.textures.exists('world_dungeon_portal_arch');
    const portalImg = this.add.image(
      VILLAGE_PORTAL.x,
      VILLAGE_PORTAL.y,
      hasRunicPortal ? 'world_dungeon_portal_arch' : 'prop_portal'
    );
    portalImg.setOrigin(0.5, 0.88);
    portalImg.setScale(hasRunicPortal ? 0.96 : 1.22);
    portalImg.setDepth(VILLAGE_PORTAL.y);

    // Dynamic aqua-cyan light spilling from the runic archway onto the surrounding stone & grass
    const portalGroundGlow = this.add.image(VILLAGE_PORTAL.x, VILLAGE_PORTAL.y + 2, 'glow_warm_point');
    portalGroundGlow.setTint(0x36ebff);
    portalGroundGlow.setBlendMode(Phaser.BlendModes.ADD);
    portalGroundGlow.setAlpha(0.36);
    portalGroundGlow.setScale(1.35, 0.72);
    portalGroundGlow.setDepth(VILLAGE_PORTAL.y - 4);

    this.portalGlow = this.add.image(VILLAGE_PORTAL.x, VILLAGE_PORTAL.y - 34, 'glow_warm_point');
    this.portalGlow.setTint(0x4cf4ff);
    this.portalGlow.setBlendMode(Phaser.BlendModes.ADD);
    this.portalGlow.setAlpha(0.58);
    this.portalGlow.setScale(1.25);
    this.portalGlow.setDepth(6300);

    this.add
      .text(VILLAGE_PORTAL.x, VILLAGE_PORTAL.y - 90, 'DUNGEON GATE', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '9px',
        color: '#8affdf',
        stroke: '#1a120d',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(VILLAGE_PORTAL.y + 30);

    this.interactables.register({
      id: 'dungeon_gate',
      label: 'Enter Dungeons',
      type: 'portal',
      worldX: VILLAGE_PORTAL.x,
      worldY: VILLAGE_PORTAL.y + 8,
      radius: 56,
      enabled: () => true,
      onInteract: () => gameStore.openModal('dungeon_select'),
    });

    // Sparring Dummy on the Upper Dojo Terrace (upgraded HD pixel art + clean soft borderless drop shadow!)
    const dummyShadow = this.add.image(VILLAGE_DUMMY.x - 3, VILLAGE_DUMMY.y + 2, 'shadow_angled_soft');
    dummyShadow.setScale(0.46, 0.34);
    dummyShadow.setAlpha(0.75);
    dummyShadow.setDepth(VILLAGE_DUMMY.y - 10);

    const dummyTex = this.textures.exists('world_dummy') ? 'world_dummy' : 'prop_dummy';
    this.dummySprite = this.add.image(VILLAGE_DUMMY.x, VILLAGE_DUMMY.y, dummyTex);
    this.dummySprite.setOrigin(0.5, 0.88);
    if (dummyTex === 'world_dummy') this.dummySprite.setScale(0.95);
    this.dummySprite.setDepth(VILLAGE_DUMMY.y);
    this.collision.addSolid(VILLAGE_DUMMY.x - 9, VILLAGE_DUMMY.y - 8, 18, 10);
    this.dummyTarget = {
      id: 'training_dummy',
      x: VILLAGE_DUMMY.x,
      y: VILLAGE_DUMMY.y,
      radius: 14,
      hp: 9999,
      maxHp: 9999,
      alive: true,
      isDummy: true,
      takeDamage: (amount, isCrit) => {
        this.vfx.spawnFloatingText(
          VILLAGE_DUMMY.x,
          VILLAGE_DUMMY.y - 24,
          isCrit ? `${amount}!` : `${amount}`,
          isCrit ? '#ffe45e' : '#ffffff',
          isCrit ? 14 : 11
        );
        // Reset angle cleanly before starting wobble so rapid multi-hits never leave the dummy stuck tilted!
        this.tweens.killTweensOf(this.dummySprite);
        this.dummySprite.setAngle(0);
        this.tweens.add({
          targets: this.dummySprite,
          angle: 14,
          duration: 60,
          yoyo: true,
          ease: 'Sine.easeInOut',
          onComplete: () => this.dummySprite.setAngle(0),
        });
      },
    };
  }

  private buildStorytellingPropsAndFlowers(): void {
    this.clotheslines = [];

    // Ground wildflowers & meadow tufts filling empty grass organically
    const flowerSpots: Array<[number, number, number]> = [
      [215, 326, 0],
      [482, 238, 1],
      [575, 224, 2],
      [842, 246, 0],
      [1082, 226, 1],
      [254, 494, 2],
      [496, 444, 0],
      [554, 542, 1],
      [846, 456, 2],
      [924, 566, 0],
      [1028, 616, 1],
      [226, 622, 0],
      [488, 626, 2],
      [578, 822, 1],
      [664, 868, 0],
      [866, 856, 2],
      [1024, 818, 1],
      [1066, 742, 0],
      [1246, 566, 2],
      [1276, 618, 0],
      [318, 836, 1],
      [432, 868, 0],
    ];
    for (const [fx, fy, v] of flowerSpots) {
      this.add.image(fx, fy, `prop_flowers_${v}`).setDepth(-38);
    }

    for (let i = 0; i < 42; i++) {
      const gx = 96 + ((i * 211) % (VILLAGE_WIDTH - 220));
      const gy = 110 + ((i * 163) % (VILLAGE_HEIGHT - 190));
      if (Math.abs(gy - TERRACE_CLIFF_Y) < 26) continue;
      if (gx > 1105 && gy > 460) continue;
      if (Math.hypot(gx - VILLAGE_HEARTH.x, gy - VILLAGE_HEARTH.y) < 95) continue;
      this.add.image(gx, gy, 'prop_grass_tuft').setDepth(-39);
    }

    // Layered storytelling props mapped to upgraded Sea of Stars assets
    const upgradePropTexture = (
      tex: string
    ): { key: string; scale: number; shadowScale?: [number, number]; originY: number } => {
      if (tex === 'prop_bush_0' && this.textures.exists('world_flower_bush')) {
        return { key: 'world_flower_bush', scale: 0.82, shadowScale: [0.68, 0.48], originY: 0.88 };
      }
      if (tex === 'prop_bush_1' && this.textures.exists('world_flower_bush_2')) {
        return { key: 'world_flower_bush_2', scale: 0.82, shadowScale: [0.68, 0.48], originY: 0.88 };
      }
      if (tex === 'prop_reeds' && this.textures.exists('world_reeds')) {
        return { key: 'world_reeds', scale: 0.72, originY: 0.9 };
      }
      if (tex === 'prop_signpost' && this.textures.exists('world_signpost')) {
        return { key: 'world_signpost', scale: 0.92, shadowScale: [0.42, 0.28], originY: 0.92 };
      }
      if (tex === 'prop_stone_wall_h' && this.textures.exists('world_stone_wall')) {
        return { key: 'world_stone_wall', scale: 0.74, shadowScale: [1.05, 0.55], originY: 0.86 };
      }
      if (tex === 'prop_hd_lamppost' && this.textures.exists('world_lantern')) {
        return { key: 'world_lantern', scale: 0.76, shadowScale: [0.46, 0.34], originY: 0.92 };
      }
      if (tex === 'prop_barrels' && this.textures.exists('world_obj_barrel')) {
        return { key: 'world_obj_barrel', scale: 0.88, shadowScale: [0.48, 0.34], originY: 0.9 };
      }
      if (tex === 'prop_crates' && this.textures.exists('world_obj_crates')) {
        return { key: 'world_obj_crates', scale: 0.9, shadowScale: [0.68, 0.42], originY: 0.9 };
      }
      if (tex === 'prop_clay_pots' && this.textures.exists('world_obj_urn')) {
        return { key: 'world_obj_urn', scale: 0.86, shadowScale: [0.42, 0.32], originY: 0.9 };
      }
      if (tex === 'prop_clothesline_0' || tex === 'prop_clothesline_1') {
        if (this.textures.exists('world_clothesline')) {
          return { key: 'world_clothesline', scale: 1, shadowScale: [0.85, 0.32], originY: 0.9 };
        }
        return { key: tex, scale: 1, originY: 0.886 };
      }
      return { key: tex, scale: 1, originY: 0.9 };
    };

    for (const prop of VILLAGE_PROPS) {
      const upgraded = upgradePropTexture(prop.texture);
      if (upgraded.shadowScale) {
        const sh = this.add.image(prop.x - 4, prop.y + 2, 'shadow_angled_soft');
        sh.setScale(upgraded.shadowScale[0], upgraded.shadowScale[1]);
        sh.setDepth(prop.y - 12);
      }

      const img = this.add.image(prop.x, prop.y, upgraded.key);
      img.setOrigin(0.5, upgraded.originY);
      img.setScale(upgraded.scale);
      img.setDepth(prop.y); // Strict Y-sorting!

      if (prop.animatedClothesline) {
        this.clotheslines.push(img);
      }

      if (prop.collider) {
        const oy = prop.collider.offsetY ?? 0;
        this.collision.addSolid(
          prop.x - prop.collider.w / 2,
          prop.y + oy - prop.collider.h / 2,
          prop.collider.w,
          prop.collider.h
        );
      }

      if (prop.pointLight) {
        this.lighting.addWarmPointLight(
          prop.x + prop.pointLight.dx + (upgraded.key === 'world_lantern' ? 8 : 0),
          prop.y + prop.pointLight.dy,
          prop.pointLight.scale * 1.15,
          prop.pointLight.alpha * 1.12,
          0.07,
          0.006
        );
      }
    }

    // Blacksmith anvil placed cleanly on dry ground right beside Garrick's Blacksmith Forge (never in the river!)
    if (this.textures.exists('world_anvil')) {
      const anvilSh = this.add.image(968, 316, 'shadow_angled_soft');
      anvilSh.setScale(0.45, 0.3);
      anvilSh.setDepth(306);
      const anvil = this.add.image(970, 314, 'world_anvil');
      anvil.setOrigin(0.5, 0.9);
      anvil.setScale(0.84);
      anvil.setDepth(314);
      this.collision.addSolid(958, 304, 24, 14);
    }

    // Old Finn's Eastern Pond Dock Props: neatly arranged on dry ground beside dock without overlapping campfire or water
    if (this.textures.exists('finn_tacklebox')) {
      const tb = this.add.image(1086, 718, 'finn_tacklebox');
      tb.setOrigin(0.5, 0.9);
      tb.setScale(0.82);
      tb.setDepth(718);
    }
    if (this.textures.exists('finn_bucket')) {
      const bk = this.add.image(1096, 742, 'finn_bucket');
      bk.setOrigin(0.5, 0.9);
      bk.setScale(0.84);
      bk.setDepth(742);
    }
    if (this.textures.exists('finn_net')) {
      const nt = this.add.image(1078, 698, 'finn_net');
      nt.setOrigin(0.5, 0.9);
      nt.setScale(0.82);
      nt.setDepth(698);
    }
    // Campfire & fish drying rack cleanly on dry grassy ground to the left/south of Old Finn's dock
    if (this.textures.exists('world_campfire_rack')) {
      const rackSh = this.add.image(1038, 780, 'shadow_angled_soft');
      rackSh.setScale(0.68, 0.42);
      rackSh.setDepth(768);
      const rack = this.add.image(1042, 778, 'world_campfire_rack');
      rack.setOrigin(0.5, 0.9);
      rack.setScale(0.92);
      rack.setDepth(778);
      this.collision.addSolid(1022, 764, 40, 18);
      this.lighting.addWarmPointLight(1042, 760, 0.85, 0.45, 0.12, 0.01);
    }

    // HD-2D Aquatic Details inside the Pond & Brook ONLY: lotus lily pads, mossy water rocks & animated water sparkles
    const lilySpots: Array<[string, number, number, number]> = [
      ['river_lily_1', 1204, 700, 0.85],
      ['river_lily_2', 1258, 738, 0.82],
      ['river_lily_3', 1218, 786, 0.84],
      ['river_lily_1', 1272, 772, 0.72],
    ];
    for (const [key, lx, ly, sc] of lilySpots) {
      if (this.textures.exists(key)) {
        const pad = this.add.image(lx, ly, key);
        pad.setScale(sc);
        pad.setDepth(-26);
      }
    }
    const rockSpots: Array<[string, number, number, number]> = [
      ['river_rock_1', 1144, 382, 0.78],
      ['river_rock_2', 1268, 692, 0.8],
      ['river_rock_1', 1178, 788, 0.74],
    ];
    for (const [key, rx, ry, sc] of rockSpots) {
      if (this.textures.exists(key)) {
        const rk = this.add.image(rx, ry, key);
        rk.setScale(sc);
        rk.setDepth(-25);
      }
    }
    // Subtle animated white water ripples & sunlight sparkles from the HD-2D River Sheet
    if (this.textures.exists('river_ripple_ring')) {
      for (const [rx, ry, delay] of [
        [1146, 488, 0],
        [1234, 730, 600],
        [1198, 756, 1200],
      ]) {
        const rip = this.add.image(rx, ry, 'river_ripple_ring');
        rip.setScale(0.58);
        rip.setAlpha(0.55);
        rip.setDepth(-27);
        this.tweens.add({
          targets: rip,
          scale: 0.92,
          alpha: 0.08,
          duration: 2400,
          delay,
          repeat: -1,
          ease: 'Sine.easeOut',
        });
      }
    }
    if (this.textures.exists('river_sparkle')) {
      for (const [sx, sy, delay] of [
        [1142, 344, 200],
        [1138, 594, 700],
        [1236, 712, 1100],
        [1246, 764, 400],
      ]) {
        const sp = this.add.image(sx, sy, 'river_sparkle');
        sp.setScale(0.65);
        sp.setAlpha(0.3);
        sp.setBlendMode(Phaser.BlendModes.ADD);
        sp.setDepth(-24);
        this.tweens.add({
          targets: sp,
          alpha: 0.85,
          duration: 1400,
          delay,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }
  }

  private buildLushWoodlandTrees(): void {
    const trees: Array<[number, number, 'oak' | 'pine' | 'cypress']> = [];

    // Outer lush forest perimeter framing Mossveil Village (clustered oak, cypress & pine)
    for (let x = 58; x < VILLAGE_WIDTH - 40; x += 82) {
      const k1 = x % 246 < 82 ? 'oak' : x % 246 < 164 ? 'cypress' : 'pine';
      const k2 = x % 246 < 82 ? 'pine' : x % 246 < 164 ? 'oak' : 'cypress';
      trees.push([x, 78, k1]);
      trees.push([x + 24, VILLAGE_HEIGHT - 44, k2]);
    }
    for (let y = 148; y < VILLAGE_HEIGHT - 84; y += 86) {
      trees.push([62, y, y % 172 < 86 ? 'cypress' : 'oak']);
      if (y < 640 || y > 840) {
        trees.push([VILLAGE_WIDTH - 58, y, y % 172 < 86 ? 'oak' : 'cypress']);
      }
    }

    // Interior layered groves tucked into grassy pockets well away from all village roads & NPC doorways!
    const groves: Array<[number, number, 'oak' | 'pine' | 'cypress']> = [
      // Upper terrace outer groves (keeping Dojo, Dungeon Gate, Elder Rowan & Blacksmith wide open)
      [148, 178, 'cypress'],
      [164, 242, 'oak'],
      [426, 166, 'oak'],
      [626, 164, 'cypress'],
      [882, 166, 'cypress'],
      [1106, 168, 'oak'],
      [1278, 196, 'cypress'],
      [1264, 348, 'oak'],
      // Mid-west & mid-east grassy meadows (cleared well back from all winding roads!)
      [154, 444, 'oak'],
      [168, 578, 'cypress'],
      [146, 658, 'oak'],
      [464, 408, 'cypress'],
      [554, 412, 'oak'],
      [842, 410, 'oak'],
      [902, 414, 'cypress'],
      // Brookside & Southern village outer groves (leaving Old Finn, Mirella & Irin approaches wide open!)
      [1246, 422, 'cypress'],
      [1288, 514, 'oak'],
      [1276, 616, 'pine'],
      [182, 874, 'oak'],
      [346, 886, 'cypress'],
      [482, 874, 'oak'],
      [618, 902, 'cypress'],
      [892, 888, 'oak'],
      [1032, 888, 'cypress'],
      [996, 616, 'oak'],
    ];
    trees.push(...groves);

    const hasOak = this.textures.exists('world_oak_tree');
    const hasWillow = this.textures.exists('world_willow_tree');
    const hasPine = this.textures.exists('world_pine_tree');
    const hasCypress = this.textures.exists('world_cypress_tree');
    for (const [tx, ty, kind] of trees) {
      // Keep both wooden bridge crossings & brook clear
      if (
        Math.hypot(tx - BROOK_BRIDGE.x, ty - BROOK_BRIDGE.y) < 76 ||
        Math.hypot(tx - BROOK_GATE_BRIDGE.x, ty - BROOK_GATE_BRIDGE.y) < 76
      ) {
        continue;
      }
      // Showcase lush Weeping Willows near the Eastern Brook & Pond + select groves!
      const isWillowSpot = kind === 'oak' && hasWillow && (tx > 940 || (tx < 200 && ty > 500));
      const useOak = kind === 'oak';
      const tex = isWillowSpot
        ? 'world_willow_tree'
        : useOak
          ? hasOak
            ? 'world_oak_tree'
            : 'prop_hd_oak'
          : kind === 'cypress' && hasCypress
            ? 'world_cypress_tree'
            : hasPine
              ? 'world_pine_tree'
              : kind === 'cypress'
                ? 'prop_hd_cypress'
                : 'prop_hd_pine';

      const tShadow = this.add.image(tx - 8, ty + 2, 'shadow_angled_soft');
      tShadow.setScale(useOak ? 1.52 : 0.86, useOak ? 1.05 : 0.68);
      tShadow.setDepth(ty - 14);

      const tree = this.add.image(tx, ty, tex);
      tree.setOrigin(0.5, 0.91);
      tree.setScale(isWillowSpot ? 0.96 : useOak ? 0.98 : 0.94);
      tree.setDepth(ty);
      this.collision.addSolid(tx - 12, ty - 14, 24, 14);
    }
  }

  private buildNpcsAndVillagers(): void {
    this.npcs = [];
    for (const cfg of VILLAGE_NPCS) {
      const npc = new NpcEntity(this, cfg);
      this.npcs.push(npc);
      this.interactables.register({
        id: cfg.id,
        label: `${cfg.name} (${cfg.role})`,
        type: 'npc',
        worldX: cfg.x,
        worldY: cfg.y,
        radius: 48,
        enabled: () => true,
        onInteract: () => {
          eventBus.emit('audio:play', 'ui_click');
          gameStore.openModal(cfg.modal);
        },
      });
    }

    // All 5 extracted Sheet 2 village NPCs (farmer, elder woman, merchant, baker, apprentice boy!)
    this.villagers = [
      new AmbientVillager(this, 'villager_0', 612, 558),
      new AmbientVillager(this, 'villager_1', 790, 536),
      new AmbientVillager(this, 'villager_2', 524, 696),
      new AmbientVillager(this, 'villager_3', 896, 624),
      new AmbientVillager(this, 'villager_4', 654, 434),
    ];
  }

  private buildGatheringNodes(): void {
    for (const node of VILLAGE_GATHER_NODES) {
      this.gathering.addNode(node.id, node.itemId, node.x, node.y, 24);
    }
  }

  private rebuildPets(force = false): void {
    const nextSig = gameStore.save.activePets.slice(0, 2).join(',');
    if (!force && nextSig === this.activePetSig) return;
    this.activePetSig = nextSig;
    for (const p of this.pets) p.destroy();
    this.pets = [];
    gameStore.save.activePets.slice(0, 2).forEach((petId, idx) => {
      this.pets.push(
        new PetEntity(
          this,
          this.vfx,
          petId,
          idx,
          this.player.x + (idx === 0 ? -26 : 26),
          this.player.y + 16
        )
      );
    });
  }

  private wireEvents(): void {
    this.unsubs.push(
      eventBus.on('player:interact', () => {
        if (this.scene.isActive()) this.interactables.triggerActive();
      }),
      eventBus.on('player:dodge', () => {
        if (!this.scene.isActive()) return;
        const mv = inputManager.getMoveVector();
        this.dodge.trigger(mv.x, mv.y, this.player.facingAngle);
      }),
      eventBus.on('player:attack', () => {
        if (!this.scene.isActive()) return;
        this.player.markCombatAction();
        const res = this.combat.tryBasicAttack(
          this.player.x,
          this.player.y,
          this.player.facingAngle,
          [this.dummyTarget],
          true,
          () => ({ x: this.player.x, y: this.player.y })
        );
        if (res.attacked) this.player.setFacingFromAngle(res.aimAngle);
      }),
      eventBus.on('player:skill', (slot) => {
        if (!this.scene.isActive()) return;
        this.skills.castSlot(slot, {
          scene: this,
          vfx: this.vfx,
          combat: this.combat,
          collision: this.collision,
          camera: this.cameraCtrl,
          getPlayerPos: () => ({ x: this.player.x, y: this.player.y }),
          setPlayerPos: (x, y) => this.player.setPosition(x, y),
          getFacingAngle: () => this.player.facingAngle,
          getTargets: () => [this.dummyTarget],
          onWhirlwind: (dur) => this.player.triggerWhirlwind(dur),
          onSkillAnim: (id, combo, ang, dur) => this.player.triggerSkillAnim(id, combo, ang, dur),
        });
      }),
      eventBus.on('player:usePotion', (slot) => {
        if (this.scene.isActive()) this.combat.useQuickPotion(this.player.x, this.player.y, slot);
      }),
      eventBus.on('state:changed', () => {
        if (this.scene.isActive()) this.pendingPetRebuild = true;
      }),
      eventBus.on('scene:enterDungeon', ({ dungeonId }) => {
        if (this.scene.isActive()) {
          this.scene.start('DungeonScene', { dungeonId });
        }
      }),
      eventBus.on('combat:healVfx', ({ amount }) => {
        if (this.scene.isActive()) {
          this.vfx.spawnFloatingText(this.player.x, this.player.y - 16, `+${amount}`, '#7eff9b', 11);
        }
      })
    );

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const fn of this.unsubs) fn();
      this.unsubs = [];
      this.combat.destroy();
      this.lighting.destroy();
      this.cameraCtrl.destroy();
      this.interactables.clearAll();
    });
  }

  public update(time: number, delta: number): void {
    const dtSec = Math.min(0.05, delta / 1000);
    if (this.pendingPetRebuild) {
      this.pendingPetRebuild = false;
      this.rebuildPets();
    }
    this.animClock += dtSec;

    if (this.combat.update(dtSec)) return;
    this.skills.update(dtSec);
    this.player.update(dtSec, time, this.collision, this.dodge, this.combat);

    // Optional Auto-Attack on training dummy (OFF by default; toggleable in Settings)
    if (
      gameStore.save.settings.autoAttack &&
      Math.hypot(this.player.x - VILLAGE_DUMMY.x, this.player.y - VILLAGE_DUMMY.y) <= 44
    ) {
      this.combat.tryBasicAttack(
        this.player.x,
        this.player.y,
        this.player.facingAngle,
        [this.dummyTarget],
        false,
        () => ({ x: this.player.x, y: this.player.y })
      );
    }

    // Update NPCs & alert badges
    const hasClaimableQuest = QUESTS.some(
      (q) =>
        !gameStore.save.quests.claimed[q.id] &&
        (gameStore.save.quests.counts[q.id] ?? 0) >= q.targetCount
    );
    const hasFreeMossPup =
      gameStore.save.reachedRuinsPhase2 && !gameStore.save.unlockedPets.includes('moss_pup');

    for (const npc of this.npcs) {
      npc.update(dtSec, time, this.player.x, this.player.y);
      if (npc.id === 'npc_rowan') npc.setAlert(hasClaimableQuest);
      else if (npc.id === 'npc_irin') npc.setAlert(hasFreeMossPup);
      else if (npc.id === 'npc_tiffany') npc.setAlert(gameStore.save.ap > 0 || gameStore.save.sp > 0);
    }

    for (const v of this.villagers) v.update(dtSec, this.collision);
    this.gathering.update(dtSec);

    // Update active pets
    for (const pet of this.pets) {
      pet.update(dtSec, this.player.x, this.player.y, {
        getEnemies: () => [],
        collectNearbyChestOrNode: (px, py, r) => this.gathering.harvestNearestReady(px, py, r),
      });
    }

    // Animate brook & pond sparkles, gentle fluttering clotheslines, crackling hearthfire, and HD-2D lighting
    updateWaterShimmer(this.waterShimmerGfx, time);
    const hasHdClothesline = this.textures.exists('world_clothesline');
    if (hasHdClothesline) {
      const sway = Math.sin(this.animClock * 2.4) * 0.018;
      for (const cl of this.clotheslines) {
        cl.setScale(1 + sway, 1 - sway * 0.5);
      }
    } else {
      const clFrame = Math.floor(this.animClock * 1.9) % 2;
      const clKey = `prop_clothesline_${clFrame}`;
      for (const cl of this.clotheslines) {
        if (cl.texture.key !== clKey) cl.setTexture(clKey);
      }
    }
    const fireFrame = Math.floor(this.animClock * 6.5) % 3;
    this.hearthSprite.setTexture(`prop_hearth_${fireFrame}`);
    this.portalGlow.setScale(0.92 + Math.sin(time * 0.005) * 0.12);
    this.lighting.update(dtSec, time);

    this.interactables.update(this.player.x, this.player.y, time);

    // Throttled HUD sync (~16 Hz)
    this.hudSyncTimer += dtSec;
    if (this.hudSyncTimer >= 0.06) {
      this.hudSyncTimer = 0;
      gameStore.updateHud({
        dodgeCooldown: this.dodge.cooldown,
        dodgeMaxCooldown: gameStore.getStats().dodgeCooldown,
        skillCooldowns: [...this.skills.cooldowns],
        skillMaxCooldowns: [...this.skills.maxCooldowns],
        comboReady: [0, 1, 2, 3].map((i) => this.skills.isComboReady(i)),
        comboTimers: [...this.skills.comboTimers],
        potionCooldown: this.combat.potionCooldown,
      });
    }
  }
}
