import Phaser from 'phaser';
import { DUNGEON_BY_ID } from '../data/dungeons';
import { GEAR } from '../data/gear';
import { ITEM_BY_ID } from '../data/items';
import { DungeonId } from '../data/types';
import { buildEnvironmentTextures } from '../engine/PixelArtAtlas';
import { buildCharacterAndEntityTextures } from '../engine/CharacterSpriteAtlas';
import { buildDungeonDetailProps } from '../engine/DungeonPropsAtlas';
import { preloadCharacterAndBuildingAssets, ensureRaseoAnimations } from '../engine/AssetLoader';
import { buildDungeonTerrain, DungeonDecorAnchors } from './DungeonTerrainRenderer';
import { DungeonLighting } from './DungeonLighting';
import { CameraController } from '../engine/CameraController';
import { CollisionSystem, SolidRect } from '../engine/CollisionSystem';
import { inputManager } from '../engine/InputManager';
import { audioEngine } from '../engine/AudioEngine';
import { VfxManager } from '../combat/VfxManager';
import { TelegraphRenderer } from '../combat/TelegraphRenderer';
import { DodgeSystem } from '../combat/DodgeSystem';
import { CombatSystem, CombatTarget } from '../combat/CombatSystem';
import { SkillExecutor } from '../combat/SkillExecutor';
import { LootSystem } from '../combat/LootSystem';
import { Player } from '../entities/Player';
import { PetEntity } from '../entities/PetEntity';
import { MonsterEntity } from '../entities/MonsterEntity';
import { BossEntity } from '../entities/BossEntity';
import { InteractableManager } from './InteractableManager';
import { GatheringSystem } from './GatheringSystem';
import { DUNGEON_TILE, generateDungeon, GeneratedDungeon } from './DungeonGenerator';
import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';

interface RuntimeBarrier {
  zoneIndex: number;
  solid: SolidRect;
  gfx: Phaser.GameObjects.Graphics;
  pylons: Phaser.GameObjects.Image[];
  glow: Phaser.GameObjects.Image;
  broken: boolean;
}

interface RuntimeChest {
  id: string;
  x: number;
  y: number;
  gold: number;
  itemId: string;
  itemCount: number;
  opened: boolean;
  sprite: Phaser.GameObjects.Image;
}

interface PendingMonsterRespawn {
  monsterId: string;
  x: number;
  y: number;
  zoneIndex: number;
  timer: number;
}

interface RuntimeBreakable extends CombatTarget {
  kind: 'barrel' | 'urn';
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
}

export class DungeonScene extends Phaser.Scene {
  private dungeonId: DungeonId = 'mossveil_ruins';
  private layout!: GeneratedDungeon;

  private collision!: CollisionSystem;
  private cameraCtrl!: CameraController;
  private vfx!: VfxManager;
  private telegraphs!: TelegraphRenderer;
  private dodge!: DodgeSystem;
  private combat!: CombatSystem;
  private skills!: SkillExecutor;
  private loot!: LootSystem;
  private interactables!: InteractableManager;
  private gathering!: GatheringSystem;
  private lighting!: DungeonLighting;

  private player!: Player;
  private pets: PetEntity[] = [];
  private activePetSig = '';
  private pendingPetRebuild = false;
  private monsters: MonsterEntity[] = [];
  private bosses: BossEntity[] = [];
  private pendingRespawns: PendingMonsterRespawn[] = [];
  private zoneGateElitesRemaining: Record<number, number> = {};
  private activeBossMusic = false;
  private breakables: RuntimeBreakable[] = [];
  private barriers: RuntimeBarrier[] = [];
  private chests: RuntimeChest[] = [];
  private exitPortalSprite: Phaser.GameObjects.Image | null = null;
  private exitUnlocked = false;
  private currentPhase = 0;

  private hudSyncTimer = 0;
  private unsubs: Array<() => void> = [];

  constructor() {
    super('DungeonScene');
  }

  public init(data: { dungeonId?: DungeonId }): void {
    this.dungeonId = data?.dungeonId ?? 'mossveil_ruins';
  }

  public preload(): void {
    preloadCharacterAndBuildingAssets(this);
  }

  public create(): void {
    buildEnvironmentTextures(this);
    buildDungeonDetailProps(this);
    buildCharacterAndEntityTextures(this);
    ensureRaseoAnimations(this);
    this.activeBossMusic = false;
    audioEngine.setMode(
      this.dungeonId === 'misty_deepwood' ? 'dungeon_deepwood' : 'dungeon_ruins'
    );
    gameStore.startDungeonRun(this.dungeonId);

    this.layout = generateDungeon(this.dungeonId);
    this.exitUnlocked = false;
    this.currentPhase = 0;

    this.collision = new CollisionSystem(this.layout.width, this.layout.height);
    this.cameraCtrl = new CameraController(this, this.layout.width, this.layout.height);
    this.vfx = new VfxManager(this);
    this.telegraphs = new TelegraphRenderer(this);
    this.dodge = new DodgeSystem();
    this.combat = new CombatSystem(this, this.vfx, this.cameraCtrl);
    this.skills = new SkillExecutor();
    this.loot = new LootSystem(this, this.vfx, this.collision);
    this.interactables = new InteractableManager(this);
    this.gathering = new GatheringSystem(this, this.vfx, this.interactables);

    // 1. Organic 2.5D HD-2D subterranean / deepwood terrain (chasm cliffs, cracked flagstones, moss, roots)
    const anchors = buildDungeonTerrain(this, this.layout, this.collision);

    // 2. Moody cool teal/indigo ambient lighting, rim light, torches, spores & foreground vignette
    this.lighting = new DungeonLighting(this, this.dungeonId, this.layout.width, this.layout.height);

    // 3. Strictly Y-sorted dungeon dressing (pillars, arches, vines, urns, rubble, mushrooms, puddles, bridges, stairs)
    this.populateDungeonProps(anchors);
    this.buildBarriers();
    this.buildChestsAndNodes();
    this.buildReturnEntrancePortal();
    this.spawnMonstersAndElites();

    this.player = new Player(this, this.layout.spawnX, this.layout.spawnY);
    this.cameraCtrl.attach(this.player.sprite);
    this.rebuildPets(true);

    this.wireEvents();

    const def = DUNGEON_BY_ID[this.dungeonId];
    gameStore.updateHud({
      scene: 'dungeon',
      dungeonId: this.dungeonId,
      dungeonPhase: 1,
      dungeonTotalPhases: def.phases.length,
      bossAlive: false,
    });
    gameStore.showBanner(`${def.name} — ${def.phases[0].label}`, 2600);
  }

  private populateDungeonProps(anchors: DungeonDecorAnchors): void {
    const isDeepwood = this.dungeonId === 'misty_deepwood';
    this.breakables = [];

    // Ground decals (below entities): reflective puddles, carved glowing runes, bioluminescent moss, bridges & stairs
    for (const p of anchors.puddles) {
      this.add.image(p.x, p.y, 'dprop_puddle').setDepth(-45);
    }
    for (const bm of anchors.bioMoss) {
      this.add.image(bm.x, bm.y, 'dprop_bio_moss').setDepth(-44);
      this.lighting.addPointLight(bm.x, bm.y, 'emerald', 0.62, 0.28, 0.08, 0.004);
    }
    for (const r of anchors.runes) {
      this.add.image(r.x, r.y, `dprop_rune_${r.tone}`).setDepth(-42);
      this.lighting.addPointLight(
        r.x,
        r.y,
        r.tone === 'amber' ? 'torch' : 'cyan',
        0.72,
        0.3,
        0.09,
        0.004
      );
    }
    const hasRopeBridge = this.textures.exists('world_rope_bridge');
    for (const br of anchors.bridges) {
      const bImg = this.add.image(br.x, br.y, hasRopeBridge ? 'world_rope_bridge' : 'dprop_rope_bridge_v');
      if (hasRopeBridge) bImg.setScale(0.68);
      bImg.setDepth(-38);
    }
    const hasStairs = this.textures.exists('world_dungeon_stairs');
    for (const st of anchors.stairs) {
      const stImg = this.add.image(st.x, st.y, hasStairs ? 'world_dungeon_stairs' : 'dprop_stone_stairs_h');
      if (hasStairs) stImg.setScale(0.68);
      stImg.setDepth(-38);
    }

    // 3D grassy/mossy elevation cliff outcrops framing abyssal cavern rims
    if (this.textures.exists('world_dungeon_cliff_block')) {
      for (const cb of anchors.cliffBlocks) {
        const img = this.add.image(cb.x, cb.y, 'world_dungeon_cliff_block');
        img.setOrigin(0.5, 0.78);
        img.setScale(0.65);
        img.setDepth(cb.y - 8);
      }
    }

    // Wall torches with flickering flame sprites + warm amber radial torchlight pools
    for (const t of anchors.torches) {
      this.lighting.addWallTorch(t.x, t.y);
    }

    // Hanging cave vines / gnarled deepwood roots draping down cliff walls
    for (const v of anchors.hangingVines) {
      const vine = this.add.image(
        v.x,
        v.y,
        isDeepwood ? 'dprop_hanging_roots' : 'dprop_hanging_vines'
      );
      vine.setOrigin(0.5, 0.12);
      vine.setDepth(v.y - 6);
    }

    // Strictly Y-sorted crumbling carved mossy stone pillars (with soft borderless drop shadows!)
    const hasPillar = this.textures.exists('world_dungeon_pillar');
    for (const pil of anchors.pillars) {
      if (hasPillar) {
        const sh = this.add.image(pil.x - 5, pil.y + 2, 'shadow_angled_soft');
        sh.setScale(0.88, 0.56);
        sh.setDepth(pil.y - 12);
        const img = this.add.image(pil.x, pil.y, 'world_dungeon_pillar');
        img.setOrigin(0.5, 0.92);
        img.setScale(pil.tall ? 0.88 : 0.68);
        img.setDepth(pil.y);
      } else {
        const img = this.add.image(
          pil.x,
          pil.y,
          pil.tall ? 'dprop_pillar_tall' : 'dprop_pillar_short'
        );
        img.setOrigin(0.5, 0.9);
        img.setDepth(pil.y);
      }
    }

    // Ancient stone / gnarled root archways framing barrier passages
    for (const arch of anchors.arches) {
      const img = this.add.image(
        arch.x,
        arch.y,
        isDeepwood ? 'dprop_arch_deepwood' : 'dprop_arch_ruins'
      );
      img.setOrigin(0.5, 0.88);
      img.setDepth(arch.y + 42); // Overhead lintel spans cleanly over entities walking through the arch!
    }

    // Rubble piles
    for (const rb of anchors.rubble) {
      const img = this.add.image(rb.x, rb.y, 'dprop_rubble');
      img.setOrigin(0.5, 0.85);
      img.setDepth(rb.y);
    }

    // Breakable weathered wooden barrels & mossy clay urns (slash/skill to smash for coins or mana orbs!)
    const spawnBreakable = (kind: 'barrel' | 'urn', x: number, y: number, idx: number) => {
      const texKey =
        kind === 'barrel'
          ? this.textures.exists('world_obj_barrel')
            ? 'world_obj_barrel'
            : 'dprop_urn'
          : this.textures.exists('world_obj_urn')
            ? 'world_obj_urn'
            : 'dprop_urn';

      const shadow = this.add.image(x - 3, y + 2, 'shadow_angled_soft');
      shadow.setScale(0.46, 0.32);
      shadow.setDepth(y - 10);

      const sprite = this.add.image(x, y, texKey);
      sprite.setOrigin(0.5, 0.9);
      sprite.setScale(kind === 'barrel' ? 0.84 : 0.82);
      sprite.setDepth(y);

      const br: RuntimeBreakable = {
        id: `brk_${kind}_${idx}`,
        kind,
        x,
        y,
        radius: 13,
        hp: 1,
        maxHp: 1,
        alive: true,
        isDummy: true, // excluded from monster target-lock reticle while still smashable!
        sprite,
        shadow,
        takeDamage: () => {
          if (!br.alive) return;
          br.alive = false;
          this.vfx.spawnHitSparks(br.x, br.y - 10, kind === 'barrel' ? 0xd9a05b : 0x8ef5c8, 7);
          // Wood/clay shatter pieces
          for (let i = 0; i < 6; i++) {
            const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.5;
            const chip = this.add.rectangle(
              br.x,
              br.y - 8,
              4,
              3,
              kind === 'barrel' ? 0x8c5933 : 0xb57c58
            );
            chip.setDepth(br.y + 40);
            this.tweens.add({
              targets: chip,
              x: br.x + Math.cos(ang) * (14 + Math.random() * 14),
              y: br.y + Math.sin(ang) * (10 + Math.random() * 10),
              angle: (Math.random() - 0.5) * 180,
              alpha: 0,
              duration: 280,
              ease: 'Quad.easeOut',
              onComplete: () => chip.destroy(),
            });
          }
          eventBus.emit('audio:play', 'hit');
          // Small chance for breakable barrels/urns to hold coins (50% reduced gold drops, no free mana orbs)
          if (Math.random() < 0.22) {
            this.loot.spawnGold(br.x, br.y, Math.max(1, Math.round((3 + Math.floor(Math.random() * 5)) * 0.5)));
          }
          br.sprite.destroy();
          br.shadow.destroy();
        },
      };
      this.breakables.push(br);
    };

    anchors.barrels.forEach((b, i) => spawnBreakable('barrel', b.x, b.y, i));
    anchors.urns.forEach((u, i) => spawnBreakable('urn', u.x, u.y, i));

    // (No free scattered floor gold or MP orbs — gold comes from chests/monsters & MP orbs drop rarely from monsters!)

    // Glowing blue/emerald mushroom clusters with localized glow pools
    for (const m of anchors.mushrooms) {
      const img = this.add.image(m.x, m.y, `dprop_mushrooms_${m.tone}`);
      img.setOrigin(0.5, 0.86);
      img.setDepth(m.y);
      this.lighting.addPointLight(
        m.x,
        m.y - 4,
        m.tone === 'cyan' ? 'cyan' : 'emerald',
        0.65,
        0.34,
        0.07,
        0.005
      );
    }
  }

  private buildBarriers(): void {
    this.barriers = [];
    const hasPillar = this.textures.exists('world_dungeon_pillar');
    for (const b of this.layout.barriers) {
      const bx = b.tileX * DUNGEON_TILE;
      const by = b.yStart * DUNGEON_TILE;
      const bh = (b.yEnd - b.yStart + 1) * DUNGEON_TILE;
      const cx = bx + DUNGEON_TILE * 0.5;

      const solid = this.collision.addSolid(bx, by, DUNGEON_TILE, bh);

      // Complete wall-to-wall glowing arcane force-field anchored cleanly between carved north & south stone pylons!
      const pylons: Phaser.GameObjects.Image[] = [];
      if (hasPillar) {
        const topPylon = this.add.image(cx, by + 6, 'world_dungeon_pillar');
        topPylon.setOrigin(0.5, 0.9);
        topPylon.setScale(0.62);
        topPylon.setDepth(by + 8);
        const botPylon = this.add.image(cx, by + bh + 6, 'world_dungeon_pillar');
        botPylon.setOrigin(0.5, 0.9);
        botPylon.setScale(0.62);
        botPylon.setDepth(by + bh + 12);
        pylons.push(topPylon, botPylon);
      }

      const gfx = this.add.graphics();
      gfx.setDepth(by + bh + 4);
      gfx.setBlendMode(Phaser.BlendModes.ADD);
      // Outer soft cyan veil spanning 100% of corridor height
      gfx.fillStyle(0x28d7f5, 0.22);
      gfx.fillRect(bx + 2, by - 4, DUNGEON_TILE - 4, bh + 8);
      // Inner radiant core pillar
      gfx.fillStyle(0x6bf4ff, 0.34);
      gfx.fillRect(bx + 9, by - 2, DUNGEON_TILE - 18, bh + 4);
      // Crisp glowing vertical edge beams & arcane rune chevrons
      gfx.lineStyle(2.5, 0xb8ffff, 0.92);
      gfx.strokeRect(bx + 7, by - 2, DUNGEON_TILE - 14, bh + 4);
      gfx.lineStyle(1.5, 0xffffff, 0.85);
      gfx.lineBetween(cx, by, cx, by + bh);
      for (let ry = by + 14; ry < by + bh - 8; ry += 20) {
        gfx.lineStyle(1.8, 0xc7ffff, 0.82);
        gfx.lineBetween(bx + 8, ry, bx + DUNGEON_TILE - 8, ry);
      }

      const glow = this.lighting.addPointLight(
        cx,
        by + bh * 0.5,
        'cyan',
        1.65,
        0.52,
        0.1,
        0.006
      );

      this.barriers.push({ zoneIndex: b.zoneIndex, solid, gfx, pylons, glow, broken: false });
    }
  }

  private unlockBarrierForZone(zoneIndex: number): void {
    const def = DUNGEON_BY_ID[this.dungeonId];
    const barrier = this.barriers.find((b) => b.zoneIndex === zoneIndex && !b.broken);

    if (barrier) {
      barrier.broken = true;
      this.collision.removeSolid(barrier.solid);
      const cx = barrier.solid.x + barrier.solid.w / 2;
      const cy = barrier.solid.y + barrier.solid.h / 2;
      this.vfx.spawnAdditiveRing(cx, cy, 86, 0x5df2ff, 0xffffff, 500);
      barrier.gfx.destroy();
      for (const p of barrier.pylons) p.destroy();
      this.lighting.removePointLight(barrier.glow);
      eventBus.emit('audio:play', 'barrier');
      this.cameraCtrl.shake(130, 0.0036);

      const nextPhase = def.phases[zoneIndex + 1];
      if (nextPhase) {
        this.currentPhase = zoneIndex + 1;
        gameStore.updateHud({ dungeonPhase: this.currentPhase + 1 });
        gameStore.showBanner(`Barrier Shattered! Proceed to ${nextPhase.label}`, 3000);
        if (this.dungeonId === 'mossveil_ruins' && zoneIndex === 0) {
          gameStore.markReachedRuinsPhase2();
        }
      }
    } else if (zoneIndex === def.phases.length - 1) {
      this.spawnVictoryPortal();
      gameStore.markDungeonCleared(this.dungeonId);
      gameStore.showBanner(`${def.name} Cleared! Enter the Victory Portal to return.`, 3600);
      eventBus.emit('audio:play', 'levelup');
    }
  }

  private buildChestsAndNodes(): void {
    this.chests = [];
    const hasClosedChest = this.textures.exists('world_obj_chest_closed');
    for (const c of this.layout.chests) {
      const sh = this.add.image(c.x - 3, c.y + 2, 'shadow_angled_soft');
      sh.setScale(0.68, 0.44);
      sh.setDepth(c.y - 10);

      const sprite = this.add.image(c.x, c.y, hasClosedChest ? 'world_obj_chest_closed' : 'prop_chest_closed');
      sprite.setOrigin(0.5, 0.88);
      sprite.setScale(hasClosedChest ? 0.92 : 1);
      sprite.setDepth(c.y);
      this.lighting.addPointLight(c.x, c.y - 4, 'torch', 0.58, 0.28, 0.07, 0.005);

      const rc: RuntimeChest = {
        id: c.id,
        x: c.x,
        y: c.y,
        gold: c.gold,
        itemId: c.itemId,
        itemCount: c.itemCount,
        opened: false,
        sprite,
      };
      this.chests.push(rc);

      this.interactables.register({
        id: c.id,
        label: 'Open Treasure Chest',
        type: 'chest',
        worldX: c.x,
        worldY: c.y,
        radius: 42,
        enabled: () => !rc.opened,
        onInteract: () => this.openChest(rc),
      });
    }

    for (const n of this.layout.nodes) {
      this.gathering.addNode(n.id, n.itemId, n.x, n.y, 999);
      if (n.itemId === 'emerald_shard') {
        this.lighting.addPointLight(n.x, n.y - 6, 'emerald', 0.65, 0.34, 0.07, 0.005);
      }
    }
  }

  private openChest(c: RuntimeChest): boolean {
    if (c.opened) return false;
    c.opened = true;
    c.sprite.setTexture(
      this.textures.exists('world_obj_chest_open') ? 'world_obj_chest_open' : 'prop_chest_open'
    );
    this.lighting.addPointLight(c.x, c.y - 8, 'torch', 0.85, 0.42, 0.1, 0.007);
    gameStore.recordRunChest();
    this.vfx.spawnAdditiveRing(c.x, c.y, 40, 0xffd75e, 0xffffff, 300);
    this.loot.spawnGold(c.x, c.y + 8, c.gold);
    this.loot.spawnMaterial(c.x, c.y + 8, c.itemId, c.itemCount);
    const matName = ITEM_BY_ID[c.itemId]?.name ?? c.itemId;

    // 8% chance (5-10% range) for dungeon chests to drop a Tier-1 basic gear item!
    let gearDropName: string | null = null;
    if (Math.random() < 0.08) {
      const basicGear = GEAR.filter((g) => g.tier === 1 && !gameStore.save.ownedGear.includes(g.id));
      if (basicGear.length > 0) {
        const chosen = basicGear[Math.floor(Math.random() * basicGear.length)];
        if (gameStore.grantGear(chosen.id)) {
          gearDropName = chosen.name;
          this.vfx.spawnFloatingText(c.x, c.y - 22, `GEAR: ${chosen.name}!`, '#ffe466', 11);
          eventBus.emit('audio:play', 'levelup');
        }
      }
    }

    gameStore.pushToast(
      gearDropName
        ? `Chest! Found ${c.gold}g, ${c.itemCount}× ${matName} & Basic Gear: ${gearDropName}!`
        : `Chest opened! Found ${c.gold}g & ${c.itemCount}× ${matName}`,
      'gold'
    );
    eventBus.emit('audio:play', 'coin');
    return true;
  }

  private buildReturnEntrancePortal(): void {
    const px = this.layout.spawnX - 36;
    const py = this.layout.spawnY;
    // Place reflective puddle right beside the glowing cyan runic archway so its aqua light shimmers across the stone!
    this.add.image(px + 26, py + 18, 'dprop_puddle').setDepth(-45);
    const sh = this.add.image(px - 6, py + 3, 'shadow_angled_soft');
    sh.setScale(1.45, 0.96);
    sh.setDepth(py - 12);

    const hasRunicPortal = this.textures.exists('world_dungeon_portal_arch');
    const portal = this.add.image(px, py, hasRunicPortal ? 'world_dungeon_portal_arch' : 'prop_portal');
    portal.setOrigin(0.5, 0.88);
    portal.setScale(hasRunicPortal ? 0.82 : 0.84);
    portal.setDepth(py);
    this.lighting.addPortalLightPool(px, py);

    this.interactables.register({
      id: 'dungeon_exit_start',
      label: 'Return to Mossveil Village',
      type: 'portal',
      worldX: px,
      worldY: py,
      radius: 46,
      enabled: () => true,
      onInteract: () => {
        gameStore.finishDungeonRun(this.exitUnlocked ? 'cleared' : 'escaped');
        eventBus.emit('scene:returnVillage');
      },
    });
  }

  private spawnVictoryPortal(): void {
    if (this.exitUnlocked) return;
    this.exitUnlocked = true;
    const { x, y } = this.layout.exitPortal;
    const sh = this.add.image(x - 6, y + 3, 'shadow_angled_soft');
    sh.setScale(1.45, 0.96);
    sh.setDepth(y - 12);

    const hasRunicPortal = this.textures.exists('world_dungeon_portal_arch');
    this.exitPortalSprite = this.add.image(x, y, hasRunicPortal ? 'world_dungeon_portal_arch' : 'prop_portal');
    this.exitPortalSprite.setOrigin(0.5, 0.88);
    this.exitPortalSprite.setScale(hasRunicPortal ? 0.88 : 1);
    this.exitPortalSprite.setDepth(y);
    this.lighting.addPortalLightPool(x, y);
    this.vfx.spawnAdditiveRing(x, y, 76, 0x52f2ff, 0xffffff, 480);

    this.interactables.register({
      id: 'victory_portal',
      label: 'Victory Portal — Return to Village',
      type: 'portal',
      worldX: x,
      worldY: y,
      radius: 56,
      enabled: () => true,
      onInteract: () => {
        gameStore.finishDungeonRun('cleared');
        eventBus.emit('scene:returnVillage');
      },
    });
  }

  private spawnRegularMonster(monsterId: string, x: number, y: number, zoneIndex: number): void {
    const mob = new MonsterEntity(
      this,
      this.vfx,
      this.telegraphs,
      this.loot,
      monsterId,
      x,
      y,
      zoneIndex,
      () => {
        // Non-boss monsters respawn after 32–42 seconds (bosses NEVER respawn mid-run!)
        this.pendingRespawns.push({
          monsterId,
          x,
          y,
          zoneIndex,
          timer: 32 + Math.random() * 10,
        });
      }
    );
    this.monsters.push(mob);
  }

  private spawnMonstersAndElites(): void {
    this.monsters = [];
    this.bosses = [];
    this.pendingRespawns = [];
    this.zoneGateElitesRemaining = {};
    for (const s of this.layout.spawns) {
      if (s.isElite) {
        const gatesBarrier = s.unlocksBarrier ?? true;
        if (gatesBarrier) {
          this.zoneGateElitesRemaining[s.zoneIndex] =
            (this.zoneGateElitesRemaining[s.zoneIndex] ?? 0) + 1;
        }
        const boss = new BossEntity(
          this,
          this.vfx,
          this.telegraphs,
          this.loot,
          s.monsterId,
          s.x,
          s.y,
          s.zoneIndex,
          gatesBarrier
            ? () => {
                this.zoneGateElitesRemaining[s.zoneIndex] = Math.max(
                  0,
                  (this.zoneGateElitesRemaining[s.zoneIndex] ?? 1) - 1
                );
                if (this.zoneGateElitesRemaining[s.zoneIndex] <= 0) {
                  this.unlockBarrierForZone(s.zoneIndex);
                } else {
                  gameStore.pushToast('Defeat the remaining Boss Chamber Elite!', 'gold');
                }
              }
            : undefined
        );
        this.bosses.push(boss);
        this.monsters.push(boss);
      } else {
        this.spawnRegularMonster(s.monsterId, s.x, s.y, s.zoneIndex);
      }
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
          this.player.x + (idx === 0 ? -24 : 24),
          this.player.y + 14
        )
      );
    });
  }

  private getAllCombatTargets(): CombatTarget[] {
    return [...this.monsters, ...this.breakables];
  }

  private wireEvents(): void {
    this.unsubs.push(
      eventBus.on('player:interact', () => {
        if (this.scene.isActive()) this.interactables.triggerActive();
      }),
      eventBus.on('player:dodge', () => {
        if (!this.scene.isActive()) return;
        const mv = inputManager.getMoveVector();
        const hasNearbyEnemy = this.monsters.some(
          (m) => m.alive && Math.hypot(m.x - this.player.x, m.y - this.player.y) <= 78
        );
        this.dodge.trigger(mv.x, mv.y, this.player.facingAngle, hasNearbyEnemy, () => {
          this.combat.triggerPrecisionRiposte(this.player.x, this.player.y);
        });
      }),
      eventBus.on('player:attack', () => {
        if (!this.scene.isActive()) return;
        this.player.markCombatAction();
        const res = this.combat.tryBasicAttack(
          this.player.x,
          this.player.y,
          this.player.facingAngle,
          this.getAllCombatTargets(),
          true,
          () => ({ x: this.player.x, y: this.player.y })
        );
        if (res.attacked) this.player.setFacingFromAngle(res.aimAngle);
      }),
      eventBus.on('player:skill', (slot) => {
        if (!this.scene.isActive()) return;
        this.player.markCombatAction();
        this.skills.castSlot(slot, {
          scene: this,
          vfx: this.vfx,
          combat: this.combat,
          collision: this.collision,
          camera: this.cameraCtrl,
          getPlayerPos: () => ({ x: this.player.x, y: this.player.y }),
          setPlayerPos: (x, y) => this.player.setPosition(x, y),
          getFacingAngle: () => this.player.facingAngle,
          getTargets: () => this.getAllCombatTargets(),
          onWhirlwind: (dur) => this.player.triggerWhirlwind(dur),
          onSkillAnim: (id, combo, ang, dur) => this.player.triggerSkillAnim(id, combo, ang, dur),
        });
      }),
      eventBus.on('player:usePotion', (slot) => {
        if (this.scene.isActive()) this.combat.useQuickPotion(this.player.x, this.player.y, slot);
      }),
      eventBus.on('state:changed', () => {
        // Defer pet rebuild to next frame start so we NEVER destroy a pet mid-update!
        if (this.scene.isActive()) this.pendingPetRebuild = true;
      }),
      eventBus.on('scene:returnVillage', () => {
        if (this.scene.isActive()) {
          gameStore.finishDungeonRun(this.exitUnlocked ? 'cleared' : 'escaped');
          this.scene.start('VillageScene');
        }
      }),
      eventBus.on('scene:enterDungeon', ({ dungeonId }) => {
        if (this.scene.isActive()) {
          this.scene.restart({ dungeonId });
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
      this.telegraphs.clearAll();
      this.loot.clearAll();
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
    if (this.combat.update(dtSec)) return;

    this.skills.update(dtSec);
    this.telegraphs.update(dtSec, time);
    this.player.update(dtSec, time, this.collision, this.dodge, this.combat);
    this.combat.updateTargetLock(dtSec, this.player.x, this.player.y, this.monsters);
    this.lighting.update(dtSec, time, this.player.x, this.player.y);

    // Optional Auto-Attack (OFF by default; toggleable in Settings)
    if (gameStore.save.settings.autoAttack && !this.dodge.isDodging) {
      const res = this.combat.tryBasicAttack(
        this.player.x,
        this.player.y,
        this.player.facingAngle,
        this.monsters,
        false,
        () => ({ x: this.player.x, y: this.player.y })
      );
      if (res.attacked) {
        this.player.markCombatAction();
        this.player.setFacingFromAngle(res.aimAngle);
      }
    }

    // Timed respawn for regular (non-boss) dungeon monsters when Raseo is safely away
    for (let i = this.pendingRespawns.length - 1; i >= 0; i--) {
      const r = this.pendingRespawns[i];
      r.timer -= dtSec;
      if (r.timer <= 0 && Math.hypot(this.player.x - r.x, this.player.y - r.y) > 140) {
        this.pendingRespawns.splice(i, 1);
        this.spawnRegularMonster(r.monsterId, r.x, r.y, r.zoneIndex);
        this.vfx.spawnAdditiveRing(r.x, r.y, 26, 0x5df28f, 0xd4ffad, 300);
      }
    }

    // Dynamically switch between Dungeon Exploration music and intense Boss Fight music!
    const engagedBoss = this.bosses.some(
      (b) => b.alive && Math.hypot(b.x - this.player.x, b.y - this.player.y) <= 275
    );
    if (engagedBoss !== this.activeBossMusic) {
      this.activeBossMusic = engagedBoss;
      audioEngine.setMode(
        engagedBoss
          ? 'boss'
          : this.dungeonId === 'misty_deepwood'
            ? 'dungeon_deepwood'
            : 'dungeon_ruins'
      );
    }

    // Update all monsters & corner elite bosses
    for (const m of this.monsters) {
      if (!m.alive) continue;
      m.update({
        dtSec,
        playerX: this.player.x,
        playerY: this.player.y,
        getPlayerPos: () => ({ x: this.player.x, y: this.player.y }),
        collision: this.collision,
        onHitPlayer: (dmg) =>
          this.combat.dealPlayerDamage(dmg, this.player.x, this.player.y, this.dodge.isInvulnerable),
        onBodyTouch: (att, isElite, zoneIndex) =>
          this.combat.dealContactDamage(
            att,
            this.player.x,
            this.player.y,
            this.dodge.isInvulnerable,
            isElite,
            zoneIndex
          ),
      });
    }

    // Update Pets (including Acorn Ferret scooping drops, opening chests, and mining ore)
    for (const pet of this.pets) {
      pet.update(dtSec, this.player.x, this.player.y, {
        getEnemies: () => this.monsters,
        loot: this.loot,
        collectNearbyChestOrNode: (px, py, radius) => {
          for (const c of this.chests) {
            if (!c.opened && Math.hypot(c.x - px, c.y - py) <= radius) {
              this.openChest(c);
              return { x: c.x, y: c.y };
            }
          }
          return this.gathering.harvestNearestReady(px, py, radius);
        },
      });
    }

    this.loot.update(dtSec, this.player.x, this.player.y);
    this.gathering.update(dtSec);
    this.interactables.update(this.player.x, this.player.y, time);

    // Detect closest active boss for HUD boss health bar
    let nearBoss: BossEntity | null = null;
    for (const b of this.bosses) {
      if (b.alive && Math.hypot(b.x - this.player.x, b.y - this.player.y) <= 300) {
        nearBoss = b;
        break;
      }
    }

    this.hudSyncTimer += dtSec;
    if (this.hudSyncTimer >= 0.06) {
      this.hudSyncTimer = 0;
      gameStore.updateHud({
        bossAlive: Boolean(nearBoss),
        bossName: nearBoss?.def.name ?? '',
        bossHp: nearBoss?.hp ?? 0,
        bossMaxHp: nearBoss?.maxHp ?? 1,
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
