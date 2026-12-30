import React, { useEffect, useRef, useState } from 'react';
import { Fish, X } from 'lucide-react';
import { FISH_TABLE, ITEM_BY_ID } from '../data/items';
import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';

/**
 * Old Finn's Eastern Pond — Timing-Based Fishing Minigame (5 fish rarities from Sunlit Carp to Moonscale Eel).
 * Sunlit Angler Pier camp upgrade widens the golden catch zone and boosts rare fish luck!
 */
export const FishingModal: React.FC = () => {
  const pierLevel = gameStore.save.campUpgrades.angler_pier ?? 0;
  const [phase, setPhase] = useState<'idle' | 'casting' | 'reeling' | 'result'>('idle');
  const [hookedFishId, setHookedFishId] = useState<string>('fish_carp');
  const [cursorPos, setCursorPos] = useState(50);
  const [zoneCenter, setZoneCenter] = useState(50);
  const [zoneWidth, setZoneWidth] = useState(24);
  const [resultText, setResultText] = useState<string>('');
  const [caughtSuccess, setCaughtSuccess] = useState(false);

  const posRef = useRef(50);
  const dirRef = useRef(1);
  const speedRef = useRef(85);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (phase !== 'reeling') return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      posRef.current += dirRef.current * speedRef.current * dt;
      if (posRef.current >= 96) {
        posRef.current = 96;
        dirRef.current = -1;
      } else if (posRef.current <= 4) {
        posRef.current = 4;
        dirRef.current = 1;
      }
      setCursorPos(posRef.current);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase]);

  const rollFish = () => {
    const luckBoost = 1 + pierLevel * 0.14;
    const weighted = FISH_TABLE.map((entry, idx) => ({
      ...entry,
      adjWeight: idx === 0 ? entry.weight : entry.weight * luckBoost,
    }));
    const total = weighted.reduce((acc, e) => acc + e.adjWeight, 0);
    let r = Math.random() * total;
    for (const e of weighted) {
      r -= e.adjWeight;
      if (r <= 0) return e;
    }
    return weighted[0];
  };

  const startCast = () => {
    eventBus.emit('audio:play', 'splash');
    setPhase('casting');
    setResultText('');
    const chosen = rollFish();
    setHookedFishId(chosen.itemId);

    window.setTimeout(() => {
      const baseWidth = Math.max(14, 30 - chosen.difficulty * 3.2 + pierLevel * 2.2);
      setZoneWidth(baseWidth);
      setZoneCenter(25 + Math.random() * 50);
      speedRef.current = 68 + chosen.difficulty * 22;
      posRef.current = 10;
      dirRef.current = 1;
      setPhase('reeling');
      eventBus.emit('audio:play', 'ui_confirm');
    }, 650);
  };

  const attemptCatch = () => {
    if (phase !== 'reeling') return;
    const half = zoneWidth / 2;
    const hit = Math.abs(posRef.current - zoneCenter) <= half;
    const fish = ITEM_BY_ID[hookedFishId];
    if (hit && fish) {
      gameStore.addItem(fish.id, 1);
      gameStore.incrementQuest('catch_fish', 1);
      setCaughtSuccess(true);
      setResultText(`Caught a ${fish.name} (${fish.rarity.toUpperCase()})!`);
      eventBus.emit('audio:play', 'levelup');
    } else {
      setCaughtSuccess(false);
      setResultText('The line snapped! Try timing the golden zone.');
      eventBus.emit('audio:play', 'hurt');
    }
    setPhase('result');
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3">
      <div className="rpg-panel w-full max-w-md rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#c99d56]/40">
          <div className="flex items-center gap-2">
            <Fish className="w-4 h-4 text-sky-300" />
            <div>
              <h2 className="font-pixel text-sm text-sun-300">Old Finn&apos;s Fishing Pond</h2>
              <p className="font-ui text-[11px] text-parchment-300/80">
                Pier Lv.{pierLevel} · Catch 5 rarities from Sunlit Carp to Moonscale Eel
              </p>
            </div>
          </div>
          <button
            onClick={() => gameStore.openModal(null)}
            className="rpg-btn p-1.5 rounded-lg text-parchment-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {/* Old Finn's Dockside Dialogue */}
          <div className="rounded-lg bg-[#16110d]/90 border border-[#c99d56]/45 px-3 py-2 flex items-center gap-2.5">
            <img
              src="/assets/sprites/finn/finn_stand.png"
              alt="Old Finn"
              className="w-9 h-12 object-contain pixelated shrink-0"
            />
            <p className="font-ui text-xs text-parchment-100/95 italic leading-snug">
              &ldquo;The waters of Mossveil have been restless since the Dungeon Gate opened, young Raseo. Be careful down there.&rdquo;
            </p>
          </div>

          {/* Pond water preview */}
          <div className="h-24 rounded-lg bg-gradient-to-b from-[#1f6a85] to-[#13465c] border-2 border-[#7ad4eb]/40 flex flex-col items-center justify-center relative overflow-hidden">
            <div className="font-pixel text-xs text-sky-100">
              {phase === 'idle' && 'Cast your line into the sunlit ripples!'}
              {phase === 'casting' && 'Bobber floating... wait for a bite!'}
              {phase === 'reeling' && 'BITE! Press REEL inside the golden zone!'}
              {phase === 'result' && resultText}
            </div>
          </div>

          {/* Timing Bar */}
          <div className="space-y-1.5">
            <div className="relative h-8 rounded-lg bg-[#140e0b] border-2 border-[#c99d56]/60 overflow-hidden">
              {/* Target sweet spot */}
              <div
                className="absolute top-0 bottom-0 bg-gradient-to-r from-amber-500/45 via-sun-300/75 to-amber-500/45 border-x-2 border-sun-300"
                style={{
                  left: `${zoneCenter - zoneWidth / 2}%`,
                  width: `${zoneWidth}%`,
                }}
              />
              {/* Moving marker */}
              {phase === 'reeling' && (
                <div
                  className="absolute top-0 bottom-0 w-2 bg-white shadow-[0_0_10px_#ffffff] -ml-1"
                  style={{ left: `${cursorPos}%` }}
                />
              )}
            </div>
          </div>

          <div className="flex gap-2">
            {phase === 'reeling' ? (
              <button
                onClick={attemptCatch}
                className="rpg-btn rpg-btn-amber w-full py-2.5 rounded-lg font-pixel text-xs text-white"
              >
                REEL IN NOW!
              </button>
            ) : (
              <button
                disabled={phase === 'casting'}
                onClick={startCast}
                className="rpg-btn rpg-btn-emerald w-full py-2.5 rounded-lg font-pixel text-xs text-white"
              >
                {phase === 'casting'
                  ? 'Waiting...'
                  : phase === 'result'
                    ? caughtSuccess
                      ? 'Cast Again'
                      : 'Try Again'
                    : 'Cast Fishing Line'}
              </button>
            )}
          </div>

          {/* Fish rarity legend */}
          <div className="grid grid-cols-5 gap-1 pt-1">
            {FISH_TABLE.map((f) => {
              const item = ITEM_BY_ID[f.itemId];
              const owned = gameStore.save.inventory[f.itemId] ?? 0;
              return (
                <div key={f.itemId} className="rpg-subpanel rounded p-1.5 text-center">
                  <div
                    className="w-2.5 h-2.5 rounded-full mx-auto mb-1"
                    style={{ backgroundColor: item.colorHex }}
                  />
                  <div className="font-ui text-[9px] text-parchment-200 leading-tight truncate">
                    {item.name.split(' ')[1]}
                  </div>
                  <div className="font-pixel text-[8px] text-sun-300">×{owned}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
