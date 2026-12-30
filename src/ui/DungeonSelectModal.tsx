import React, { useState } from 'react';
import { Lock, Swords, X } from 'lucide-react';
import { DUNGEONS } from '../data/dungeons';
import { MONSTER_BY_ID } from '../data/monsters';
import { DungeonId } from '../data/types';
import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';

export const DungeonSelectModal: React.FC = () => {
  const { save } = gameStore;
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

  const enter = (dungeonId: DungeonId) => {
    gameStore.openModal(null);
    eventBus.emit('audio:play', 'barrier');
    eventBus.emit('scene:enterDungeon', { dungeonId });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-4">
      <div className="rpg-panel rpg-modal-panel w-full max-w-3xl rounded-xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-3 border-b border-[#c99d56]/40">
          <div>
            <h2 className="font-pixel text-sm sm:text-base text-sun-300">
              Mossveil Dungeon Gate
            </h2>
            <p className="font-ui text-xs text-parchment-300/80">
              Layouts, monster packs, corner elites, and hidden side-corridor chests randomize every entry!
            </p>
          </div>
          <button
            onClick={() => gameStore.openModal(null)}
            className="rpg-btn p-1.5 rounded-lg text-parchment-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto rpg-scroll p-3 sm:p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pb-2">
          {DUNGEONS.map((d) => {
            const locked = Boolean(d.requiresRuinsClear && !save.clearedRuins);
            const isDeepwood = d.id === 'misty_deepwood';
            return (
              <div
                key={d.id}
                className={`rounded-xl border-2 overflow-hidden flex flex-col ${
                  locked
                    ? 'border-parchment-300/20 bg-[#14100d]/90 opacity-80'
                    : 'border-[#c99d56] bg-[#1c1510]/95'
                }`}
              >
                {/* Atmospheric Card Artwork */}
                <div
                  className={`relative shrink-0 h-28 sm:h-40 overflow-hidden border-b border-[#c99d56]/40 ${
                    isDeepwood
                      ? 'bg-gradient-to-br from-[#133829] via-[#225c42] to-[#0e261c]'
                      : 'bg-gradient-to-br from-[#2d3b34] via-[#3f5949] to-[#1a2621]'
                  }`}
                >
                  {!imgFailed[d.id] ? (
                    <img
                      src={d.cardImage}
                      alt={d.name}
                      onError={() => setImgFailed((prev) => ({ ...prev, [d.id]: true }))}
                      className="w-full h-full object-cover pixelated"
                    />
                  ) : (
                    <div className="w-full h-full relative flex items-center justify-center p-4">
                      {/* Layered atmospheric 16-bit fallback backdrop */}
                      <div
                        className="absolute inset-0 opacity-30"
                        style={{
                          background: isDeepwood
                            ? 'radial-gradient(circle at 30% 35%, #7effbe, transparent 60%), radial-gradient(circle at 75% 65%, #ffd966, transparent 55%)'
                            : 'radial-gradient(circle at 50% 30%, #6ef2c2, transparent 58%), radial-gradient(circle at 25% 70%, #d4b875, transparent 50%)',
                        }}
                      />
                      {!locked && (
                        <div className="relative text-center">
                          <div className="font-pixel text-xs text-sun-300 drop-shadow">
                            {isDeepwood ? 'Ancient Mist & Gnarled Roots' : 'Weathered Flagstones & Seals'}
                          </div>
                          <div className="font-pixel text-[10px] text-emerald-200 mt-1">
                            {d.subtitle}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 border border-[#c99d56]/60 font-pixel text-[9px] text-sun-300">
                    Rec. Lv.{d.recommendedLevel}+
                  </div>
                  {locked && (
                    <div className="absolute inset-0 bg-black/55 flex items-center justify-center gap-2 font-pixel text-xs text-parchment-200">
                      <Lock className="w-4 h-4 text-sun-400" />
                      Clear Mossveil Ruins First
                    </div>
                  )}
                </div>

                {/* Card Details */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div>
                      <h3 className="font-pixel text-sm text-sun-300">{d.name}</h3>
                      <div className="font-pixel text-[9px] text-emerald-300">{d.subtitle}</div>
                    </div>
                    <p className="font-ui text-xs text-parchment-200/85 leading-relaxed">
                      {d.description}
                    </p>
                    <div className="space-y-1 pt-1">
                      {d.phases.map((p) => (
                        <div
                          key={p.phaseIndex}
                          className="rpg-subpanel rounded px-2 py-1 text-[11px] font-ui flex justify-between gap-2"
                        >
                          <span className="text-parchment-200 truncate">{p.label}</span>
                          <span className="text-sun-300 font-bold shrink-0">
                            ★ {MONSTER_BY_ID[p.eliteId]?.name}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    disabled={locked}
                    onClick={() => enter(d.id)}
                    className="rpg-btn rpg-btn-emerald w-full py-2.5 rounded-lg font-pixel text-xs text-white flex items-center justify-center gap-2 shrink-0"
                  >
                    <Swords className="w-4 h-4" />
                    {locked ? 'Locked' : `Enter ${d.name}`}
                  </button>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </div>
    </div>
  );
};
