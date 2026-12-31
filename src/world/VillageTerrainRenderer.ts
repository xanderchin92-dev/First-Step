import Phaser from 'phaser';
import { CollisionSystem } from '../engine/CollisionSystem';
import { ANTIGRAVITY_WALKABLE_POLYGONS, VILLAGE_HEIGHT, VILLAGE_WIDTH } from './VillageMapData';

/**
 * Antigravity Village Floating-Island Terrain Helper:
 * Displays the Picture 3 floating-island world backdrop and locks walkable terrain
 * strictly onto the island plateaus, stairs, wooden bridges, and floating stepping stones.
 */
export function buildAntigravityVillageTerrain(
  scene: Phaser.Scene,
  collision: CollisionSystem
): Phaser.GameObjects.Image {
  collision.setWalkablePolygons(ANTIGRAVITY_WALKABLE_POLYGONS);
  const baseImg = scene.add.image(0, 0, 'ag_village_base_map');
  baseImg.setOrigin(0, 0);
  baseImg.setDisplaySize(VILLAGE_WIDTH, VILLAGE_HEIGHT);
  baseImg.setDepth(-100);
  return baseImg;
}
