import React, { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import { createPhaserGame } from './engine/PhaserGame';
import { inputManager } from './engine/InputManager';
import { gameStore } from './state/GameStore';
import { IntroSlides } from './ui/IntroSlides';
import { HudOverlay } from './ui/HudOverlay';
import { MobileControls } from './ui/MobileControls';
import { SatchelModal } from './ui/SatchelModal';
import { DungeonSelectModal } from './ui/DungeonSelectModal';
import { DungeonSummaryModal } from './ui/DungeonSummaryModal';
import { FishingModal } from './ui/FishingModal';
import { SettingsModal } from './ui/SettingsModal';
import { TiffanyDojoModal } from './ui/npcs/TiffanyDojoModal';
import { IrinSanctuaryModal } from './ui/npcs/IrinSanctuaryModal';
import { GarrickForgeModal } from './ui/npcs/GarrickForgeModal';
import { MirellaShopModal } from './ui/npcs/MirellaShopModal';
import { RowanHallModal } from './ui/npcs/RowanHallModal';

export const App: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const [, setTick] = useState(0);
  const [isCompactViewport, setIsCompactViewport] = useState(
    () => window.innerWidth <= 960 || 'ontouchstart' in window || navigator.maxTouchPoints > 0
  );

  useEffect(() => {
    inputManager.init();
    const unsub = gameStore.subscribe(() => setTick((n) => (n + 1) % 100000));

    const handleResize = () => {
      setIsCompactViewport(
        window.innerWidth <= 960 || 'ontouchstart' in window || navigator.maxTouchPoints > 0
      );
    };
    window.addEventListener('resize', handleResize);

    if (containerRef.current && !gameRef.current) {
      gameRef.current = createPhaserGame(containerRef.current);
    }

    return () => {
      unsub();
      window.removeEventListener('resize', handleResize);
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
  }, []);

  const showIntro = !gameStore.save.seenIntro;
  const modal = gameStore.activeModal;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#121c16]">
      {/* Phaser 3 60-FPS Pixel Art Viewport */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Opening Illustrated Intro Slides */}
      {showIntro && <IntroSlides onFinish={() => setTick((n) => n + 1)} />}

      {/* Responsive HUD + Multi-Touch Controls */}
      {!showIntro && (
        <>
          <HudOverlay isCompactViewport={isCompactViewport} />
          {isCompactViewport && !modal && <MobileControls />}
        </>
      )}

      {/* Modals */}
      {modal === 'satchel' && <SatchelModal />}
      {modal === 'tiffany' && <TiffanyDojoModal />}
      {modal === 'irin' && <IrinSanctuaryModal />}
      {modal === 'garrick' && <GarrickForgeModal />}
      {modal === 'mirella' && <MirellaShopModal />}
      {modal === 'rowan' && <RowanHallModal />}
      {modal === 'finn' && <FishingModal />}
      {modal === 'dungeon_select' && <DungeonSelectModal />}
      {modal === 'dungeon_summary' && <DungeonSummaryModal />}
      {modal === 'settings' && <SettingsModal />}
    </div>
  );
};

export default App;
