import Phaser from 'phaser';

/**
 * Preloads all extracted 16-bit character sheets, Raseo's 4x4 action spritesheet,
 * and village landmark buildings cleanly across scenes.
 */
export function preloadCharacterAndBuildingAssets(scene: Phaser.Scene): void {
  // Raseo 4x4 Action Sprite Sheet (Row 1 Walk, Row 2 Dash, Row 3 Basic Attack, Row 4 Whirlwind)
  if (!scene.textures.exists('raseo_actions')) {
    scene.load.spritesheet('raseo_actions', '/assets/sprites/raseo/raseo_sheet.png', {
      frameWidth: 104,
      frameHeight: 74,
    });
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

  for (const [key, url] of [...sheet1, ...sheet2]) {
    if (!scene.textures.exists(key)) {
      scene.load.image(key, url);
    }
  }
}

/**
 * Registers Phaser sprite animations for Raseo's 4x4 action sheet.
 */
export function ensureRaseoAnimations(scene: Phaser.Scene): void {
  if (!scene.textures.exists('raseo_actions')) return;
  if (!scene.anims.exists('raseo_walk')) {
    scene.anims.create({
      key: 'raseo_walk',
      frames: scene.anims.generateFrameNumbers('raseo_actions', { start: 0, end: 3 }),
      frameRate: 9,
      repeat: -1,
    });
  }
}
