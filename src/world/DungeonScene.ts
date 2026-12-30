import Phaser from 'phaser';
import { DUNGEON_BY_ID } from '../data/dungeons';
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
import { CombatSystem } from '../combat/CombatSystem';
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
    audioEngine.setMode('dungeon');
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
    this.loot = new LootSystem(this, this.vfx);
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
    for (const br of anchors.bridges) {
      this.add.image(br.x, br.y, 'dprop_rope_bridge_v').setDepth(-38);
    }
    for (const st of anchors.stairs) {
      this.add.image(st.x, st.y, 'dprop_stone_stairs_h').setDepth(-38);
    }

    // Wall torches with flickering flame sprites + warm amber light pools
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

    // Strictly Y-sorted standing dungeon props:
    // Broken stone pillars (Raseo & monsters pass smoothly behind tall pillar shafts & in front of plinths!)
    for (const pil of anchors.pillars) {
      const img = this.add.image(
        pil.x,
        pil.y,
        pil.tall ? 'dprop_pillar_tall' : 'dprop_pillar_short'
      );
      img.setOrigin(0.5, 0.9);
      img.setDepth(pil.y);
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

    // Rubble piles & cracked ancient urns
    for (const rb of anchors.rubble) {
      const img = this.add.image(rb.x, rb.y, 'dprop_rubble');
      img.setOrigin(0.5, 0.85);
      img.setDepth(rb.y);
    }
    for (const u of anchors.urns) {
      const img = this.add.image(u.x, u.y, 'dprop_urn');
      img.setOrigin(0.5, 0.86);
      img.setDepth(u.y);
    }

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
    for (const b of this.layout.barriers) {
      const bx = b.tileX * DUNGEON_TILE;
      const by = b.yStart * DUNGEON_TILE;
      const bh = (b.yEnd - b.yStart + 1) * DUNGEON_TILE;

      const solid = this.collision.addSolid(bx, by, DUNGEON_TILE, bh);
      const gfx = this.add.graphics();
      gfx.setDepth(by + bh);
      gfx.setBlendMode(Phaser.BlendModes.ADD);
      gfx.fillStyle(0x42e8f5, 0.28);
      gfx.fillRect(bx + 4, by, DUNGEON_TILE - 8, bh);
      gfx.lineStyle(3, 0x99fbff, 0.9);
      gfx.strokeRect(bx + 6, by + 2, DUNGEON_TILE - 12, bh - 4);

      const glow = this.lighting.addPointLight(
        bx + DUNGEON_TILE * 0.5,
        by + bh * 0.5,
        'cyan',
        1.55,
        0.48,
        0.1,
        0.006
      );

      this.barriers.push({ zoneIndex: b.zoneIndex, solid, gfx, glow, broken: false });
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
      this.lighting.removePointLight(barrier.glow);
      eventBus.emit('audio:play', 'barrier');
      this.cameraCtrl.shake(180, 0.008);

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
    for (const c of this.layout.chests) {
      const sprite = this.add.image(c.x, c.y, 'prop_chest_closed');
      sprite.setOrigin(0.5, 0.85);
      sprite.setDepth(c.y);
      this.lighting.addPointLight(c.x, c.y - 4, 'torch', 0.55, 0.25, 0.07, 0.005);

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
    c.sprite.setTexture('prop_chest_open');
    gameStore.recordRunChest();
    this.vfx.spawnAdditiveRing(c.x, c.y, 40, 0xffd75e, 0xffffff, 300);
    this.loot.spawnGold(c.x, c.y + 8, c.gold);
    this.loot.spawnMaterial(c.x, c.y + 8, c.itemId, c.itemCount);
    const matName = ITEM_BY_ID[c.itemId]?.name ?? c.itemId;
    gameStore.pushToast(`Chest opened! Found ${c.gold}g & ${c.itemCount}× ${matName}`, 'gold');
    eventBus.emit('audio:play', 'coin');
    return true;
  }

  private buildReturnEntrancePortal(): void {
    const px = this.layout.spawnX - 36;
    const py = this.layout.spawnY;
    // Place reflective puddle right beside the cyan portal so its aqua glow shimmers across the stone!
    this.add.image(px + 26, py + 18, 'dprop_puddle').setDepth(-45);
    const portal = this.add.image(px, py, 'prop_portal');
    portal.setOrigin(0.5, 0.88);
    portal.setScale(0.84);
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
    this.exitPortalSprite = this.add.image(x, y, 'prop_portal');
    this.exitPortalSprite.setOrigin(0.5, 0.88);
    this.exitPortalSprite.setTint(0xffe680);
    this.exitPortalSprite.setDepth(y);
    this.lighting.addPortalLightPool(x, y);
    this.vfx.spawnAdditiveRing(x, y, 76, 0xffd75e, 0xffffff, 480);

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

  private spawnMonstersAndElites(): void {
    this.monsters = [];
    this.bosses = [];
    for (const s of this.layout.spawns) {
      if (s.isElite) {
        const boss = new BossEntity(
          this,
          this.vfx,
          this.telegraphs,
          this.loot,
          s.monsterId,
          s.x,
          s.y,
          s.zoneIndex,
          () => this.unlockBarrierForZone(s.zoneIndex)
        );
        this.bosses.push(boss);
        this.monsters.push(boss);
      } else {
        const mob = new MonsterEntity(
          this,
          this.vfx,
          this.telegraphs,
          this.loot,
          s.monsterId,
          s.x,
          s.y,
          s.zoneIndex
        );
        this.monsters.push(mob);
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
        const res = this.combat.tryBasicAttack(
          this.player.x,
          this.player.y,
          this.player.facingAngle,
          this.monsters,
          true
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
          getTargets: () => this.monsters,
          onWhirlwind: (dur) => this.player.triggerWhirlwind(dur),
        });
      }),
      eventBus.on('player:usePotion', () => {
        if (this.scene.isActive()) this.combat.useQuickPotion(this.player.x, this.player.y);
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
    this.lighting.update(dtSec, time, this.player.x, this.player.y);

    // Smooth auto-attack when closing in on an enemy
    if (!this.dodge.isDodging) {
      const res = this.combat.tryBasicAttack(
        this.player.x,
        this.player.y,
        this.player.facingAngle,
        this.monsters,
        false
      );
      if (res.attacked) this.player.setFacingFromAngle(res.aimAngle);
    }

    // Update all monsters & corner elite bosses
    for (const m of this.monsters) {
      if (!m.alive) continue;
      m.update({
        dtSec,
        playerX: this.player.x,
        playerY: this.player.y,
        collision: this.collision,
        onHitPlayer: (dmg) =>
          this.combat.dealPlayerDamage(dmg, this.player.x, this.player.y, this.dodge.isInvulnerable),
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
