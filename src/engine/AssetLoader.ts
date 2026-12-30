import Phaser from 'phaser';

/**
 * Preloads Raseo's upgraded 4x6 Action Sprite Sheet (24 frames, 128x92 each),
 * all NPC sprites, and all 23 extracted Sea of Stars world/monster/VFX/breakable assets.
 */
export function preloadCharacterAndBuildingAssets(scene: Phaser.Scene): void {
  // Raseo 4x6 Action Sprite Sheet (6 cols x 4 rows = 24 frames, bottom-center foot anchored):
  // Row 1 (0..5): Idle South, SE, East, NE, North, Combat Ready Stance
  // Row 2 (6..11): 6-frame Run Cycle (~12 FPS)
  // Row 3 (12..17): 6-frame Sword Attack Combo (hits strictly on Frame 3=14 & Frame 5=16)
  // Row 4 (18..23): Dash/Roll (18..20) & Whirlwind Spin (21..22 loop, 23 finish)
  if (!scene.textures.exists('raseo_actions')) {
    scene.load.spritesheet('raseo_actions', '/assets/sprites/raseo/raseo_sheet.png', {
      frameWidth: 128,
      frameHeight: 92,
    });
  }

  // 9 Individual Raseo Skill Sheets (each 4 cols x 2 rows = 8 frames, 192x128 per frame, halo-free & foot-anchored):
  // Row 1 (0..3) = Base Skill (peak impact Frame 3 = index 2)
  // Row 2 (4..7) = Rank 3 Combo (peak impact Frame 7 = index 6)
  const individualSkills = [
    'piercing_thrust',
    'gale_rush',
    'arcane_spark',
    'aegis_pulse',
    'tempest_flurry',
    'meteor_cleave',
    'phantom_blitz',
    'astral_nova',
    'ironclad_vigor',
  ];
  for (const skillId of individualSkills) {
    const key = `raseo_skill_${skillId}`;
    if (!scene.textures.exists(key)) {
      scene.load.spritesheet(key, `/assets/sprites/raseo/skill_${skillId}.png`, {
        frameWidth: 192,
        frameHeight: 128,
      });
    }
  }

  // 6 Individual Pet Familiar Sprite Sheets (each 5 cols x 2 rows = 10 frames, 96x88 per frame, halo-free):
  // Frames 0-1: Idle | Frames 2-5: Run/Fly cycle | Frames 6-7: Basic Attack | Frames 8-9: Signature Skill + VFX
  const individualPets = [
    'moss_pup',
    'dewdrop_sprite',
    'bramble_cub',
    'gust_owl',
    'acorn_ferret',
    'spark_beetle',
  ];
  for (const petId of individualPets) {
    const key = `pet_sheet_${petId}`;
    if (!scene.textures.exists(key)) {
      scene.load.spritesheet(key, `/assets/sprites/pets/pet_${petId}.png`, {
        frameWidth: 96,
        frameHeight: 88,
      });
    }
  }

  // Sheet 1: Main Characters (Raseo, Elder Rowan, Mirella, Irin, Tiffany, Garrick)
  const sheet1: Array<[string, string]> = [
    ['sheet_raseo', '/assets/sprites/npcs/raseo.png'],
    ['sheet_npc_rowan', '/assets/sprites/npcs/npc_rowan.png'],
    ['sheet_npc_mirella', '/assets/sprites/npcs/npc_mirella.png'],
    ['sheet_npc_irin', '/assets/sprites/npcs/npc_irin.png'],
    ['sheet_npc_tiffany', '/assets/sprites/npcs/npc_tiffany.png'],
    ['sheet_npc_garrick', '/assets/sprites/npcs/npc_garrick.png'],
  ];

  // Sheet 2: 5 Village NPCs (farmer, elder woman, merchant, baker, apprentice boy)
  const sheet2: Array<[string, string]> = [
    ['sheet_villager_0', '/assets/sprites/npcs/villager_0.png'],
    ['sheet_villager_1', '/assets/sprites/npcs/villager_1.png'],
    ['sheet_villager_2', '/assets/sprites/npcs/villager_2.png'],
    ['sheet_villager_3', '/assets/sprites/npcs/villager_3.png'],
    ['sheet_villager_4', '/assets/sprites/npcs/villager_4.png'],
  ];

  // Upgraded Sea of Stars World / Architecture / Foliage / Monsters / VFX / Breakables
  const worldAssets: Array<[string, string]> = [
    // Row 1: Dungeon Architecture
    ['world_dungeon_flagstone', '/assets/world/dungeon_flagstone.png'],
    ['world_dungeon_pillar', '/assets/world/dungeon_pillar.png'],
    ['world_dungeon_stairs', '/assets/world/dungeon_stairs.png'],
    ['world_dungeon_cliff_block', '/assets/world/dungeon_cliff_block.png'],
    ['world_dungeon_portal_arch', '/assets/world/dungeon_portal_arch.png'],
    // Row 2: Village & Foliage
    ['world_oak_tree', '/assets/world/village_oak_tree.png'],
    ['world_willow_tree', '/assets/world/village_willow_tree.png'],
    ['world_pine_tree', '/assets/world/village_pine_tree.png'],
    ['world_cypress_tree', '/assets/world/village_cypress_tree.png'],
    ['world_flower_bush', '/assets/world/village_flower_bush.png'],
    ['world_flower_bush_2', '/assets/world/village_flower_bush_2.png'],
    ['world_reeds', '/assets/world/village_reeds.png'],
    ['world_reeds_small', '/assets/world/village_reeds_small.png'],
    ['world_lily_pads', '/assets/world/village_lily_pads.png'],
    ['river_water_deep', '/assets/world/river_water_deep.png'],
    ['river_water_shimmer', '/assets/world/river_water_shimmer.png'],
    ['river_bank_left', '/assets/world/river_bank_left.png'],
    ['river_bank_right', '/assets/world/river_bank_right.png'],
    ['river_bank_top', '/assets/world/river_bank_top.png'],
    ['river_bank_bot', '/assets/world/river_bank_bot.png'],
    ['pond_corner_nw', '/assets/world/pond_corner_nw.png'],
    ['pond_corner_ne', '/assets/world/pond_corner_ne.png'],
    ['pond_corner_sw', '/assets/world/pond_corner_sw.png'],
    ['pond_corner_se', '/assets/world/pond_corner_se.png'],
    ['river_lily_1', '/assets/world/river_lily_1.png'],
    ['river_lily_2', '/assets/world/river_lily_2.png'],
    ['river_lily_3', '/assets/world/river_lily_3.png'],
    ['river_rock_1', '/assets/world/river_rock_1.png'],
    ['river_rock_2', '/assets/world/river_rock_2.png'],
    ['river_ripple_ring', '/assets/world/river_ripple_ring.png'],
    ['river_foam_wave', '/assets/world/river_foam_wave.png'],
    ['river_sparkle', '/assets/world/river_sparkle.png'],
    ['world_rope_bridge', '/assets/world/village_rope_bridge.png'],
    ['world_stone_wall', '/assets/world/village_stone_wall.png'],
    ['world_lantern', '/assets/world/village_lantern.png'],
    ['world_campfire_rack', '/assets/world/village_campfire_rack.png'],
    ['world_signpost', '/assets/world/village_signpost.png'],
    ['world_anvil', '/assets/world/village_anvil.png'],
    ['world_dummy', '/assets/world/village_dummy.png'],
    ['world_clothesline', '/assets/world/village_clothesline.png'],
    ['world_tile_stepping_stones', '/assets/world/tile_stepping_stones.png'],
    // Upgraded HD Buildings
    ['building_cottage_hd', '/assets/buildings/cottage_hd.png'],
    ['building_town_hall_hd', '/assets/buildings/town_hall_hd.png'],
    ['building_blacksmith_hd', '/assets/buildings/blacksmith_hd.png'],
    // Old Finn Animated Sprites & Dock Props
    ['finn_stand', '/assets/sprites/finn/finn_stand.png'],
    ['finn_walk', '/assets/sprites/finn/finn_walk.png'],
    ['finn_sit_fish', '/assets/sprites/finn/finn_sit_fish.png'],
    ['finn_cast_splash', '/assets/sprites/finn/finn_cast_splash.png'],
    ['finn_hold_fish', '/assets/sprites/finn/finn_hold_fish.png'],
    ['finn_greet', '/assets/sprites/finn/finn_greet.png'],
    ['finn_sit_rest', '/assets/sprites/finn/finn_sit_rest.png'],
    ['finn_wave', '/assets/sprites/finn/finn_wave.png'],
    ['finn_dock', '/assets/sprites/finn/finn_dock.png'],
    ['finn_tacklebox', '/assets/sprites/finn/finn_tacklebox.png'],
    ['finn_bucket', '/assets/sprites/finn/finn_bucket.png'],
    ['finn_net', '/assets/sprites/finn/finn_net.png'],
    // Row 3: Upgraded Monsters, Bosses & Combat VFX
    ['world_mob_horned_slime', '/assets/world/mob_horned_slime.png'],
    ['world_mob_forest_brute', '/assets/world/mob_forest_brute.png'],
    ['world_mob_ruin_beetle', '/assets/world/mob_ruin_beetle.png'],
    ['world_mob_bramble_beast', '/assets/world/mob_bramble_beast.png'],
    ['boss_thornweaver_idle_0', '/assets/world/boss_thornweaver_idle_0.png'],
    ['boss_thornweaver_idle_1', '/assets/world/boss_thornweaver_idle_1.png'],
    ['boss_thornweaver_strike', '/assets/world/boss_thornweaver_strike.png'],
    ['boss_thornweaver_web', '/assets/world/boss_thornweaver_web.png'],
    ['boss_thornweaver_venom', '/assets/world/boss_thornweaver_venom.png'],
    ['boss_thornweaver_burst', '/assets/world/boss_thornweaver_burst.png'],
    ['mob_ruin_golem_idle', '/assets/world/mob_ruin_golem_idle.png'],
    ['mob_ruin_golem_walk', '/assets/world/mob_ruin_golem_walk.png'],
    ['mob_ruin_golem_slam', '/assets/world/mob_ruin_golem_slam.png'],
    ['mob_ruin_golem_shield', '/assets/world/mob_ruin_golem_shield.png'],
    ['mob_ruin_golem_beam', '/assets/world/mob_ruin_golem_beam.png'],
    ['world_vfx_hit_spark', '/assets/world/vfx_hit_spark.png'],
    ['world_vfx_spore_burst', '/assets/world/vfx_spore_burst.png'],
    // Row 4: Breakables & Interactive Objects
    ['world_obj_barrel', '/assets/world/obj_barrel.png'],
    ['world_obj_crates', '/assets/world/obj_crates.png'],
    ['world_obj_urn', '/assets/world/obj_urn.png'],
    ['world_obj_chest_closed', '/assets/world/obj_chest_closed.png'],
    ['world_obj_chest_open', '/assets/world/obj_chest_open.png'],
    ['world_obj_mana_orb', '/assets/world/obj_mana_orb.png'],
    ['world_obj_coin_pile', '/assets/world/obj_coin_pile.png'],
  ];

  for (const [key, url] of [...sheet1, ...sheet2, ...worldAssets]) {
    if (!scene.textures.exists(key)) {
      scene.load.image(key, url);
    }
  }
}

/**
 * Registers Phaser sprite animations for Raseo's 4x6 action sheet.
 */
export function ensureRaseoAnimations(scene: Phaser.Scene): void {
  if (!scene.textures.exists('raseo_actions')) return;
  if (!scene.anims.exists('raseo_run')) {
    scene.anims.create({
      key: 'raseo_run',
      frames: scene.anims.generateFrameNumbers('raseo_actions', { start: 6, end: 11 }),
      frameRate: 12,
      repeat: -1,
    });
  }
}
