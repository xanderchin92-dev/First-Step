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

  // 9 Individual Raseo Skill Sheets (halo-free & foot-anchored):
  // - gale_rush & piercing_thrust: 5 cols x 2 rows = 10 frames (240x160/frame, 1:1 locked to Base Raseo body height!)
  // - Other 7 skills: 4 cols x 2 rows = 8 frames (192x128/frame)
  const individualSkills: Array<{ id: string; fw: number; fh: number }> = [
    { id: 'piercing_thrust', fw: 240, fh: 160 },
    { id: 'gale_rush', fw: 240, fh: 160 },
    { id: 'arcane_spark', fw: 192, fh: 128 },
    { id: 'aegis_pulse', fw: 192, fh: 128 },
    { id: 'tempest_flurry', fw: 192, fh: 128 },
    { id: 'meteor_cleave', fw: 192, fh: 128 },
    { id: 'phantom_blitz', fw: 192, fh: 128 },
    { id: 'astral_nova', fw: 192, fh: 128 },
    { id: 'ironclad_vigor', fw: 192, fh: 128 },
  ];
  for (const sk of individualSkills) {
    const key = `raseo_skill_${sk.id}`;
    if (!scene.textures.exists(key)) {
      scene.load.spritesheet(key, `/assets/sprites/raseo/skill_${sk.id}.png`, {
        frameWidth: sk.fw,
        frameHeight: sk.fh,
      });
    }
  }

  // 4 Elite Boss 6-Frame Sprite Sheets (6 cols x 1 row = 6 frames, 160x144 per frame, magenta-keyed, foot-anchored):
  // Frame 0: Stand | 1: Walk 1 | 2: Walk 2 | 3: Attack | 4: Skill 1 | 5: Skill 2
  const bossSheets = [
    'boss_ruin_golem',
    'boss_ruin_warden',
    'boss_gargoyle_emperor',
    'boss_root_behemoth',
  ];
  for (const key of bossSheets) {
    if (!scene.textures.exists(key)) {
      scene.load.spritesheet(key, `/assets/sprites/bosses/${key}.png`, {
        frameWidth: 160,
        frameHeight: 144,
      });
    }
  }

  // 6 Normal Monster 4-Frame Sprite Sheets (4 cols x 1 row = 4 frames, 120x104 per frame, magenta-keyed, foot-anchored):
  // Frame 0: Stand | 1: Walk 1 | 2: Walk 2 | 3: Attack
  const mobSheets = [
    'mob_stone_gargoyle',
    'mob_crypt_wraith',
    'mob_ruin_spider',
    'mob_thorn_beetle',
    'mob_spore_shroom',
    'mob_bramble_hound',
  ];
  for (const key of mobSheets) {
    if (!scene.textures.exists(key)) {
      scene.load.spritesheet(key, `/assets/sprites/monsters/${key}.png`, {
        frameWidth: 120,
        frameHeight: 104,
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

  // Sheet 2: 5 Village NPCs + 2 New NPCs (Village Baker & Village Guard)
  const sheet2: Array<[string, string]> = [
    ['sheet_villager_0', '/assets/sprites/npcs/villager_0.png'],
    ['sheet_villager_1', '/assets/sprites/npcs/villager_1.png'],
    ['sheet_villager_2', '/assets/sprites/npcs/villager_2.png'],
    ['sheet_villager_3', '/assets/sprites/npcs/villager_3.png'],
    ['sheet_villager_4', '/assets/sprites/npcs/villager_4.png'],
    ['sheet_villager_baker', '/assets/sprites/npcs/villager_baker.png'],
    ['sheet_villager_guard', '/assets/sprites/npcs/villager_guard.png'],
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
    // Old Finn — 4 High-Res Standing Frames ONLY (idle, fish, talk, think)
    ['finn_idle', '/assets/sprites/finn/finn_idle.png'],
    ['finn_fish', '/assets/sprites/finn/finn_fish.png'],
    ['finn_talk', '/assets/sprites/finn/finn_talk.png'],
    ['finn_think', '/assets/sprites/finn/finn_think.png'],
    // Dungeon 1 — Mossveil Ruins High-Res Magenta-Keyed Tileset & Props (16 assets)
    ['d1_wall', '/assets/dungeons/ruins/ruins_wall.png'],
    ['d1_wall_corner', '/assets/dungeons/ruins/ruins_wall_corner.png'],
    ['d1_archway', '/assets/dungeons/ruins/ruins_archway.png'],
    ['d1_low_wall', '/assets/dungeons/ruins/ruins_low_wall.png'],
    ['d1_floor_flagstone', '/assets/dungeons/ruins/ruins_floor_flagstone.png'],
    ['d1_floor_rubble', '/assets/dungeons/ruins/ruins_floor_rubble.png'],
    ['d1_stairs', '/assets/dungeons/ruins/ruins_stairs.png'],
    ['d1_pillar', '/assets/dungeons/ruins/ruins_pillar.png'],
    ['d1_entrance_arch', '/assets/dungeons/ruins/ruins_entrance_arch.png'],
    ['d1_sarcophagus', '/assets/dungeons/ruins/ruins_sarcophagus.png'],
    ['d1_gargoyle', '/assets/dungeons/ruins/ruins_gargoyle.png'],
    ['d1_fallen_pillars', '/assets/dungeons/ruins/ruins_fallen_pillars.png'],
    ['d1_altar', '/assets/dungeons/ruins/ruins_altar.png'],
    ['d1_iron_gate', '/assets/dungeons/ruins/ruins_iron_gate.png'],
    ['d1_chest', '/assets/dungeons/ruins/ruins_chest.png'],
    ['d1_brazier', '/assets/dungeons/ruins/ruins_brazier.png'],
    // Dungeon 2 — Overgrown Forest / Misty Emerald Deepwood High-Res Magenta-Keyed Tileset & Props (16 assets)
    ['d2_wall', '/assets/dungeons/forest/forest_wall.png'],
    ['d2_wall_corner', '/assets/dungeons/forest/forest_wall_corner.png'],
    ['d2_archway', '/assets/dungeons/forest/forest_archway.png'],
    ['d2_low_wall', '/assets/dungeons/forest/forest_low_wall.png'],
    ['d2_floor_dirt', '/assets/dungeons/forest/forest_floor_dirt.png'],
    ['d2_floor_stone', '/assets/dungeons/forest/forest_floor_stone.png'],
    ['d2_stairs', '/assets/dungeons/forest/forest_stairs.png'],
    ['d2_pillar', '/assets/dungeons/forest/forest_pillar.png'],
    ['d2_cave_entrance', '/assets/dungeons/forest/forest_cave_entrance.png'],
    ['d2_chest', '/assets/dungeons/forest/forest_chest.png'],
    ['d2_totem', '/assets/dungeons/forest/forest_totem.png'],
    ['d2_barricade', '/assets/dungeons/forest/forest_barricade.png'],
    ['d2_mushroom_stump', '/assets/dungeons/forest/forest_mushroom_stump.png'],
    ['d2_well', '/assets/dungeons/forest/forest_well.png'],
    ['d2_cage', '/assets/dungeons/forest/forest_cage.png'],
    ['d2_weapon_rack', '/assets/dungeons/forest/forest_weapon_rack.png'],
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
    // Antigravity Floating-Island Village Map, Buildings, Foliage & Props
    ['ag_village_base_map', '/assets/antigravity/village_base_map.jpg'],
    ['ag_house_thatched_cottage', '/assets/antigravity/house_thatched_cottage.png'],
    ['ag_house_stone_house', '/assets/antigravity/house_stone_house.png'],
    ['ag_house_upgraded_townhouse', '/assets/antigravity/house_upgraded_townhouse.png'],
    ['ag_house_blacksmith', '/assets/antigravity/house_blacksmith.png'],
    ['ag_house_watchtower', '/assets/antigravity/house_watchtower.png'],
    ['ag_house_elders_hall', '/assets/antigravity/house_elders_hall.png'],
    ['ag_house_storage_shed', '/assets/antigravity/house_storage_shed.png'],
    ['ag_tree_pine_large', '/assets/antigravity/tree_pine_large.png'],
    ['ag_tree_pine_small', '/assets/antigravity/tree_pine_small.png'],
    ['ag_tree_shade', '/assets/antigravity/tree_shade.png'],
    ['ag_tree_willow', '/assets/antigravity/tree_willow.png'],
    ['ag_prop_flowering_bush', '/assets/antigravity/prop_flowering_bush.png'],
    ['ag_prop_moss_clump', '/assets/antigravity/prop_moss_clump.png'],
    ['ag_prop_potted_plants', '/assets/antigravity/prop_potted_plants.png'],
    ['ag_obj_dungeon_gate', '/assets/antigravity/obj_dungeon_gate.png'],
    ['ag_obj_mini_crystal', '/assets/antigravity/obj_mini_crystal.png'],
    ['ag_obj_rune_ring', '/assets/antigravity/obj_rune_ring.png'],
    ['ag_prop_crates_barrels', '/assets/antigravity/prop_crates_barrels.png'],
    ['ag_prop_street_lantern', '/assets/antigravity/prop_street_lantern.png'],
    ['ag_prop_stone_well', '/assets/antigravity/prop_stone_well.png'],
    ['ag_prop_wooden_bench', '/assets/antigravity/prop_wooden_bench.png'],
    ['ag_prop_wooden_fence', '/assets/antigravity/prop_wooden_fence.png'],
    ['ag_prop_anvil_toolrack', '/assets/antigravity/prop_anvil_toolrack.png'],
    ['ag_prop_skill_flag', '/assets/antigravity/prop_skill_flag.png'],
    // 3 New Magenta-Keyed Shop Flags (Potion Store, Pet Store, Forge)
    ['ag_flag_potion_store', '/assets/antigravity/flag_potion_store.png'],
    ['ag_flag_pet_store', '/assets/antigravity/flag_pet_store.png'],
    ['ag_flag_forge', '/assets/antigravity/flag_forge.png'],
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
