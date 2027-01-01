import Phaser from 'phaser';
import {
  ANTIGRAVITY_WALKABLE_POLYGONS,
  VILLAGE_AMBIENT_NPCS,
  VILLAGE_BUILDINGS,
  VILLAGE_DUMMY,
  VILLAGE_GATHER_NODES,
  VILLAGE_HEIGHT,
  VILLAGE_NPCS,
  VILLAGE_PORTAL,
  VILLAGE_PROPS,
  VILLAGE_RETURN_SPAWN,
  VILLAGE_SKILL_FLAG,
  VILLAGE_SPAWN,
  VILLAGE_WELL,
  VILLAGE_WIDTH,
} from './VillageMapData';
import { buildEnvironmentTextures } from '../engine/PixelArtAtlas';
import { buildCharacterAndEntityTextures } from '../engine/CharacterSpriteAtlas';
import { buildVillageDetailProps } from '../engine/VillagePropsAtlas';
import { preloadCharacterAndBuildingAssets, ensureRaseoAnimations } from '../engine/AssetLoader';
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

/**
 * Antigravity Village — Floating-Island Hub Scene:
 * - Renders the zoomed-out floating island sky map (Picture 3) scaled to 1728x972
 *   so Raseo's character height matches Picture 2's cozy HD-2D island proportions.
 * - Strict polygon-based walkable collision across grass plateaus, cobblestone/dirt paths,
 *   stone stairs, wooden bridges, and floating stepping stones to the hovering Dungeon Gate platform.
 * - Strict Y-sorting across all Picture 1 buildings, trees, Skill Icon Flag, props, NPCs, pets & Raseo.
 */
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

  private portalGlow!: Phaser.GameObjects.Image;
  private portalRuneRing?: Phaser.GameObjects.Image;
  private skillFlagSprite?: Phaser.GameObjects.Image;
  private shopFlagSprites: Phaser.GameObjects.Image[] = [];
  private dummySprite!: Phaser.GameObjects.Image;
  private dummyTarget!: CombatTarget;
  private occluders: Array<{
    sprite: Phaser.GameObjects.Image;
    x: number;
    y: number;
    halfW: number;
    topH: number;
  }> = [];

  private spawnFromDungeon = false;
  private portalWalkCooldown = 1.6;
  private insidePortalZone = false;
  private animClock = 0;
  private hudSyncTimer = 0;
  private unsubs: Array<() => void> = [];

  constructor() {
    super('VillageScene');
  }

  public init(data?: { fromDungeon?: boolean }): void {
    this.spawnFromDungeon = Boolean(data?.fromDungeon);
  }

  public preload(): void {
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
    // Lock movement strictly onto the floating islands, bridges, stairs & floating stepping stones!
    this.collision.setWalkablePolygons(ANTIGRAVITY_WALKABLE_POLYGONS);

    this.cameraCtrl = new CameraController(this, VILLAGE_WIDTH, VILLAGE_HEIGHT);
    this.vfx = new VfxManager(this);
    this.dodge = new DodgeSystem();
    this.combat = new CombatSystem(this, this.vfx, this.cameraCtrl);
    this.skills = new SkillExecutor();
    this.interactables = new InteractableManager(this);
    this.gathering = new GatheringSystem(this, this.vfx, this.interactables);

    // 1. Floating-Island Antigravity Village Base Map (Picture 3 scaled 1344x756 -> 1728x972)
    this.buildFloatingIslandBackdrop();

    // 2. Warm sunlit atmospheric lighting, top-right god rays, amber lanterns & drifting motes
    this.lighting = new VillageLighting(this);

    // 3. Strictly Y-sorted Picture 1 buildings, central Stone Well, Dungeon Gate, Skill Icon Flag & props
    this.buildBuildingsAndLandmarks();
    this.buildVillagePropsAndFoliage();
    this.buildNpcsAndVillagers();
    this.buildGatheringNodes();

    // 4. Raseo (central Stone Well plaza by default, or outside Dungeon Gate when returning from dungeon)
    const spawn = this.spawnFromDungeon ? VILLAGE_RETURN_SPAWN : VILLAGE_SPAWN;
    this.portalWalkCooldown = 1.8;
    this.player = new Player(this, spawn.x, spawn.y);
    this.cameraCtrl.attach(this.player.sprite);
    this.rebuildPets(true);

    this.wireEvents();

    gameStore.updateHud({
      scene: 'village',
      dungeonId: null,
      bossAlive: false,
    });
    gameStore.showBanner('Antigravity Village — Floating Sky Sanctuary', 2400);
  }

  private buildFloatingIslandBackdrop(): void {
    // Use crisp HiDPI LINEAR filtering ONLY on the native 2000x1125 painted island map
    // while every pixel-art character, building, prop & pet stays sharp NEAREST!
    if (this.textures.exists('ag_village_base_map')) {
      this.textures.get('ag_village_base_map').setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    const baseImg = this.add.image(0, 0, 'ag_village_base_map');
    baseImg.setOrigin(0, 0);
    baseImg.setDisplaySize(VILLAGE_WIDTH, VILLAGE_HEIGHT);
    baseImg.setDepth(-100);
  }

  private buildBuildingsAndLandmarks(): void {
    this.occluders = [];
    for (const b of VILLAGE_BUILDINGS) {
      // Soft borderless semi-transparent drop shadow angled down-left
      const bShadow = this.add.image(b.x - 10, b.y - 2, 'shadow_angled_soft');
      bShadow.setScale(3.6 * b.scale, 2.3 * b.scale);
      bShadow.setAlpha(0.55);
      bShadow.setDepth(-32);

      if (this.textures.exists(b.textureKey)) {
        const img = this.add.image(b.x, b.y, b.textureKey);
        img.setOrigin(0.5, b.originY ?? 0.88);
        img.setScale(b.scale);
        img.setDepth(b.y); // Strict Y-sorting so Raseo walks behind roofs & eaves!
        this.occluders.push({
          sprite: img,
          x: b.x,
          y: b.y,
          halfW: Math.round((img.displayWidth || 160) * 0.44),
          topH: Math.round((img.displayHeight || 160) * 0.82),
        });
      }

      // Tight lower-wall collider so characters can walk cleanly behind rooftops
      this.collision.addSolid(
        b.x - b.collider.w / 2,
        b.y + b.collider.offsetY - b.collider.h / 2,
        b.collider.w,
        b.collider.h
      );

      if (b.lanternOffsets) {
        for (const lo of b.lanternOffsets) {
          this.lighting.addWarmPointLight(b.x + lo.dx, b.y + lo.dy, 0.58, 0.24, 0.06, 0.009);
        }
      }

      this.add
        .text(b.x, b.y + (b.labelOffsetY ?? -155), b.label, {
          fontFamily: '"Silkscreen", monospace',
          fontSize: '8px',
          color: '#ffe8a3',
          stroke: '#1a120d',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(b.y + 80);
    }

    // Central Stone Well (interactive Full Restore landmark in the heart of the plaza!)
    const wellShadow = this.add.image(VILLAGE_WELL.x - 4, VILLAGE_WELL.y + 2, 'shadow_angled_soft');
    wellShadow.setScale(0.95, 0.62);
    wellShadow.setAlpha(0.58);
    wellShadow.setDepth(VILLAGE_WELL.y - 12);

    const wellImg = this.add.image(VILLAGE_WELL.x, VILLAGE_WELL.y, 'ag_prop_stone_well');
    wellImg.setOrigin(0.5, 0.86);
    wellImg.setScale(0.44);
    wellImg.setDepth(VILLAGE_WELL.y);
    this.collision.addSolid(VILLAGE_WELL.x - 20, VILLAGE_WELL.y - 18, 40, 22);

    this.interactables.register({
      id: 'stone_well',
      label: 'Rest at Skywell Fountain',
      type: 'portal',
      worldX: VILLAGE_WELL.x,
      worldY: VILLAGE_WELL.y + 6,
      radius: 52,
      enabled: () => true,
      onInteract: () => {
        gameStore.fullRestore();
        this.vfx.spawnAdditiveRing(this.player.x, this.player.y, 44, 0x52f2ff, 0xfff3b0, 360);
        this.vfx.spawnFloatingText(this.player.x, this.player.y - 18, 'FULL RESTORE!', '#8affdf', 11);
        eventBus.emit('audio:play', 'potion');
      },
    });

    // Bottom-Right Stone & Grass Terrace — Glowing Cyan Dungeon Gate Portal!
    if (this.textures.exists('ag_obj_rune_ring')) {
      this.portalRuneRing = this.add.image(VILLAGE_PORTAL.x, VILLAGE_PORTAL.y + 2, 'ag_obj_rune_ring');
      this.portalRuneRing.setScale(0.95, 0.74);
      this.portalRuneRing.setAlpha(0.52);
      this.portalRuneRing.setBlendMode(Phaser.BlendModes.ADD);
      this.portalRuneRing.setDepth(VILLAGE_PORTAL.y - 10);
    }

    const portalShadow = this.add.image(VILLAGE_PORTAL.x - 6, VILLAGE_PORTAL.y + 4, 'shadow_angled_soft');
    portalShadow.setScale(1.48, 0.88);
    portalShadow.setAlpha(0.55);
    portalShadow.setDepth(VILLAGE_PORTAL.y - 14);

    const portalImg = this.add.image(
      VILLAGE_PORTAL.x,
      VILLAGE_PORTAL.y,
      this.textures.exists('ag_obj_dungeon_gate') ? 'ag_obj_dungeon_gate' : 'world_dungeon_portal_arch'
    );
    portalImg.setOrigin(0.5, 0.88);
    portalImg.setScale(0.62);
    portalImg.setDepth(VILLAGE_PORTAL.y);

    const portalGroundGlow = this.add.image(VILLAGE_PORTAL.x, VILLAGE_PORTAL.y + 2, 'glow_warm_point');
    portalGroundGlow.setTint(0x36ebff);
    portalGroundGlow.setBlendMode(Phaser.BlendModes.ADD);
    portalGroundGlow.setAlpha(0.28);
    portalGroundGlow.setScale(1.24, 0.64);
    portalGroundGlow.setDepth(VILLAGE_PORTAL.y - 6);

    // Keep portal aura cleanly behind characters (depth < portal.y) so Raseo & pets stay 100% solid!
    this.portalGlow = this.add.image(VILLAGE_PORTAL.x, VILLAGE_PORTAL.y - 38, 'glow_warm_point');
    this.portalGlow.setTint(0x4cf4ff);
    this.portalGlow.setBlendMode(Phaser.BlendModes.ADD);
    this.portalGlow.setAlpha(0.32);
    this.portalGlow.setScale(1.1);
    this.portalGlow.setDepth(VILLAGE_PORTAL.y - 2);

    this.add
      .text(VILLAGE_PORTAL.x, VILLAGE_PORTAL.y - 134, 'DUNGEON GATE', {
        fontFamily: '"Silkscreen", monospace',
        fontSize: '9px',
        color: '#8affdf',
        stroke: '#1a120d',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(VILLAGE_PORTAL.y + 40);

    this.interactables.register({
      id: 'dungeon_gate',
      label: 'Enter Dungeons',
      type: 'portal',
      worldX: VILLAGE_PORTAL.x,
      worldY: VILLAGE_PORTAL.y + 6,
      radius: 62,
      enabled: () => true,
      onInteract: () => gameStore.openModal('dungeon_select'),
    });

    // Crisp Magenta-Keyed 2.5D HD-2D Skill Banner Flag planted right next to Tiffany!
    if (this.textures.exists('ag_prop_skill_flag')) {
      const flagSh = this.add.image(
        VILLAGE_SKILL_FLAG.x - 4,
        VILLAGE_SKILL_FLAG.y + 2,
        'shadow_angled_soft'
      );
      flagSh.setScale(0.54, 0.32);
      flagSh.setAlpha(0.55);
      flagSh.setDepth(VILLAGE_SKILL_FLAG.y - 10);

      this.skillFlagSprite = this.add.image(
        VILLAGE_SKILL_FLAG.x,
        VILLAGE_SKILL_FLAG.y,
        'ag_prop_skill_flag'
      );
      this.skillFlagSprite.setOrigin(0.5, 0.94);
      this.skillFlagSprite.setScale(0.44);
      this.skillFlagSprite.setDepth(VILLAGE_SKILL_FLAG.y);
      this.collision.addSolid(VILLAGE_SKILL_FLAG.x - 8, VILLAGE_SKILL_FLAG.y - 8, 16, 10);
      this.lighting.addWarmPointLight(VILLAGE_SKILL_FLAG.x, VILLAGE_SKILL_FLAG.y - 46, 0.56, 0.22, 0.06, 0.007);
    }

    // Sparring Dummy right beside Tiffany's Bottom-Right Training Outpost
    const dummyShadow = this.add.image(VILLAGE_DUMMY.x - 3, VILLAGE_DUMMY.y + 2, 'shadow_angled_soft');
    dummyShadow.setScale(0.46, 0.34);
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

  private buildVillagePropsAndFoliage(): void {
    this.shopFlagSprites = [];
    for (const prop of VILLAGE_PROPS) {
      if (!this.textures.exists(prop.texture)) continue;

      if (prop.shadowScale) {
        const sh = this.add.image(prop.x - 5, prop.y + 2, 'shadow_angled_soft');
        sh.setScale(prop.shadowScale[0], prop.shadowScale[1]);
        sh.setAlpha(0.58);
        sh.setDepth(prop.y - 12);
      }

      const img = this.add.image(prop.x, prop.y, prop.texture);
      img.setOrigin(0.5, prop.originY ?? 0.9);
      img.setScale(prop.scale ?? 1);
      if (prop.flipX) img.setFlipX(true);
      img.setDepth(prop.y); // Strict Y-sorting!
      if (prop.texture.startsWith('ag_flag_')) {
        this.shopFlagSprites.push(img);
      }

      if (prop.isTree) {
        this.occluders.push({
          sprite: img,
          x: prop.x,
          y: prop.y,
          halfW: Math.round((img.displayWidth || 72) * 0.42),
          topH: Math.round((img.displayHeight || 96) * 0.85),
        });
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
          prop.x + prop.pointLight.dx,
          prop.y + prop.pointLight.dy,
          prop.pointLight.scale,
          prop.pointLight.alpha,
          0.07,
          0.006
        );
      }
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
        radius: 52,
        enabled: () => true,
        onInteract: () => {
          eventBus.emit('audio:play', 'ui_click');
          gameStore.openModal(cfg.modal);
        },
      });
    }

    // 5 Generic Village NPCs + Village Baker & Village Guard
    this.villagers = VILLAGE_AMBIENT_NPCS.map((v) => {
      const villager = new AmbientVillager(this, v);
      if (v.name && v.flavorQuote) {
        this.interactables.register({
          id: `flavor_${v.prefix}`,
          label: `Chat with ${v.name}`,
          type: 'npc',
          worldX: v.x,
          worldY: v.y,
          radius: 52,
          enabled: () => true,
          onInteract: () => {
            eventBus.emit('audio:play', 'ui_click');
            villager.triggerSpeak(5.0);
          },
        });
      }
      return villager;
    });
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
      const rawX = this.player.x + (idx === 0 ? -22 : 22);
      const rawY = this.player.y + 12;
      const safe = this.collision.findNearestWalkable(rawX, rawY, 8);
      this.pets.push(new PetEntity(this, this.vfx, petId, idx, safe.x, safe.y));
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

    // Walking straight into the glowing Dungeon Gate on the hovering platform opens Dungeon Select (rising-edge trigger so closing modal never loops!)
    const inPortalNow =
      Math.hypot(this.player.x - VILLAGE_PORTAL.x, this.player.y - (VILLAGE_PORTAL.y + 4)) <= 32;
    if (this.portalWalkCooldown > 0) {
      this.portalWalkCooldown = Math.max(0, this.portalWalkCooldown - dtSec);
    } else if (!gameStore.activeModal && inPortalNow && !this.insidePortalZone) {
      this.portalWalkCooldown = 1.2;
      eventBus.emit('audio:play', 'ui_click');
      gameStore.openModal('dungeon_select');
    }
    this.insidePortalZone = inPortalNow;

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
      else if (npc.id === 'npc_tiffany') {
        npc.setAlert(gameStore.save.ap > 0 || gameStore.save.sp > 0 || (gameStore.save.tp ?? 0) > 0);
      }
    }

    for (const v of this.villagers) {
      v.update(dtSec, this.collision, this.player.x, this.player.y);
    }

    // Update Pets (clamped cleanly to walkable floating-island terrain so they never step off cliffs!)
    for (const pet of this.pets) {
      pet.update(dtSec, this.player.x, this.player.y, {
        getEnemies: () => [],
        collision: this.collision,
      });
    }

    this.gathering.update(dtSec);
    this.interactables.update(this.player.x, this.player.y, time);
    this.lighting.update(dtSec, time);

    // Foreground building/tree occlusion fade: ONLY fade foreground roof/canopy when Raseo walks behind it — NEVER lower Raseo's or pets' alpha!
    const px = this.player.x;
    const py = this.player.y;
    for (const occ of this.occluders) {
      const behind =
        py < occ.y - 4 &&
        py > occ.y - occ.topH &&
        Math.abs(px - occ.x) < occ.halfW;
      const targetAlpha = behind ? 0.62 : 1.0;
      const nextAlpha = occ.sprite.alpha + (targetAlpha - occ.sprite.alpha) * Math.min(1, dtSec * 12);
      occ.sprite.setAlpha(Math.abs(nextAlpha - targetAlpha) < 0.01 ? targetAlpha : nextAlpha);
    }

    // Pulsing cyan portal glow & subtle floating rune shimmer (kept gently behind characters)
    const portalWave = 0.28 + Math.sin(time * 0.004) * 0.08;
    this.portalGlow.setAlpha(portalWave);
    this.portalGlow.setScale(1.08 + Math.sin(time * 0.0032) * 0.06);
    if (this.portalRuneRing) {
      this.portalRuneRing.setAlpha(0.45 + Math.sin(time * 0.0045) * 0.14);
      this.portalRuneRing.setScale(
        0.94 + Math.sin(time * 0.003) * 0.04,
        0.72 + Math.sin(time * 0.003) * 0.03
      );
    }

    // Gentle sunlit breeze flutter on Tiffany's Skill Flag & the 3 Shop Flags
    if (this.skillFlagSprite) {
      this.skillFlagSprite.setAngle(Math.sin(time * 0.0032) * 2.2);
    }
    this.shopFlagSprites.forEach((flag, idx) => {
      flag.setAngle(Math.sin(time * 0.003 + idx * 1.4) * 2.0);
    });

    this.hudSyncTimer += dtSec;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      const stats = gameStore.getStats();
      gameStore.updateHud({
        dodgeCooldown: this.dodge.cooldown,
        dodgeMaxCooldown: stats.dodgeCooldown,
        skillCooldowns: [...this.skills.cooldowns],
        skillMaxCooldowns: [...this.skills.maxCooldowns],
        comboReady: [0, 1, 2, 3].map((i) => this.skills.isComboReady(i)),
        comboTimers: [...this.skills.comboTimers],
        potionCooldown: this.combat.potionCooldown,
      });
    }
  }
}
