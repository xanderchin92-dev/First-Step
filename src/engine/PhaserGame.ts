import Phaser from 'phaser';
import { VillageScene } from '../world/VillageScene';
import { DungeonScene } from '../world/DungeonScene';

export function getRenderDpr(): number {
  if (typeof window === 'undefined') return 1;
  return Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
}

export function createPhaserGame(parent: HTMLElement): Phaser.Game {
  const dpr = getRenderDpr();
  const initW = Math.max(1, Math.round(window.innerWidth * dpr));
  const initH = Math.max(1, Math.round(window.innerHeight * dpr));

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#121c16',
    pixelArt: true,
    antialias: false,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.NONE,
      width: initW,
      height: initH,
    },
    render: {
      pixelArt: true,
      antialias: false,
      roundPixels: true,
      powerPreference: 'high-performance',
    },
    scene: [VillageScene, DungeonScene],
  };

  const game = new Phaser.Game(config);

  const syncCanvasCss = () => {
    const canvas = game.canvas;
    if (canvas) {
      canvas.style.width = '100%';
      canvas.style.height = '100%';
    }
  };
  syncCanvasCss();

  const onResize = () => {
    const nextDpr = getRenderDpr();
    const w = Math.max(1, Math.round(window.innerWidth * nextDpr));
    const h = Math.max(1, Math.round(window.innerHeight * nextDpr));
    game.scale.resize(w, h);
    syncCanvasCss();
  };
  window.addEventListener('resize', onResize);
  game.events.once(Phaser.Core.Events.DESTROY, () => {
    window.removeEventListener('resize', onResize);
  });

  return game;
}
