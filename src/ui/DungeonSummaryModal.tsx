import React from 'react';
import { Clock, Coins, Package, Skull, Sparkles, Trophy, X } from 'lucide-react';
import { DUNGEON_BY_ID } from '../data/dungeons';
import { ITEM_BY_ID } from '../data/items';
import { gameStore } from '../state/GameStore';

function formatDuration(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const DungeonSummaryModal: React.FC = () => {
  const summary = gameStore.lastDungeonSummary;
  if (!summary) return null;

  const dungeon = DUNGEON_BY_ID[summary.dungeonId];
  const itemEntries = Object.entries(summary.itemsCollected).filter(([, qty]) => qty > 0);

  const headerTone =
    summary.outcome === 'cleared'
      ? {
          title: 'Expedition Cleared!',
          badge: 'VICTORY',
          accent: 'text-emerald-300',
          border: 'border-emerald-400/70',
          icon: <Trophy className="w-5 h-5 text-sun-300" />,
        }
      : summary.outcome === 'defeated'
        ? {
            title: 'Raseo Fell in Battle',
            badge: 'RETREATED TO VILLAGE',
            accent: 'text-red-300',
            border: 'border-red-400/70',
            icon: <Skull className="w-5 h-5 text-red-400" />,
          }
        : {
            title: 'Returned from Expedition',
            badge: 'ESCAPED SAFELY',
            accent: 'text-sun-300',
            border: 'border-sun-400/70',
            icon: <Sparkles className="w-5 h-5 text-sun-300" />,
          };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3">
      <div className={`rpg-panel w-full max-w-lg rounded-xl overflow-hidden border-2 ${headerTone.border}`}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#c99d56]/40 bg-black/30">
          <div className="flex items-center gap-2.5">
            {headerTone.icon}
            <div>
              <div className={`font-pixel text-sm sm:text-base ${headerTone.accent}`}>
                {headerTone.title}
              </div>
              <div className="font-pixel text-[9px] text-parchment-300/80">
                {dungeon?.name ?? summary.dungeonId} · {headerTone.badge}
              </div>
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
          {/* Core Run Stats Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div className="rpg-subpanel rounded-lg p-2.5 text-center">
              <div className="font-pixel text-[9px] text-parchment-300/70 flex items-center justify-center gap-1">
                <Clock className="w-3 h-3 text-sky-300" /> TIME
              </div>
              <div className="font-pixel text-sm text-parchment-100 mt-1">
                {formatDuration(summary.durationSec)}
              </div>
            </div>

            <div className="rpg-subpanel rounded-lg p-2.5 text-center">
              <div className="font-pixel text-[9px] text-parchment-300/70 flex items-center justify-center gap-1">
                <Coins className="w-3 h-3 text-sun-400" /> GOLD EARNED
              </div>
              <div className="font-pixel text-sm text-sun-300 mt-1">
                +{summary.goldEarned}g
              </div>
            </div>

            <div className="rpg-subpanel rounded-lg p-2.5 text-center">
              <div className="font-pixel text-[9px] text-parchment-300/70">EXP GAINED</div>
              <div className="font-pixel text-sm text-emerald-300 mt-1">
                +{summary.expEarned}
              </div>
            </div>

            <div className="rpg-subpanel rounded-lg p-2.5 text-center">
              <div className="font-pixel text-[9px] text-parchment-300/70">MONSTERS</div>
              <div className="font-pixel text-sm text-parchment-100 mt-1">
                {summary.monstersSlain}
              </div>
            </div>

            <div className="rpg-subpanel rounded-lg p-2.5 text-center">
              <div className="font-pixel text-[9px] text-parchment-300/70">ELITE BOSSES</div>
              <div className="font-pixel text-sm text-amber-300 mt-1">
                {summary.bossesSlain}
              </div>
            </div>

            <div className="rpg-subpanel rounded-lg p-2.5 text-center">
              <div className="font-pixel text-[9px] text-parchment-300/70">CHESTS</div>
              <div className="font-pixel text-sm text-sun-300 mt-1">
                {summary.chestsOpened}
              </div>
            </div>
          </div>

          {/* Itemized Loot Breakdown */}
          <div className="space-y-2">
            <div className="font-pixel text-[10px] text-sun-300 flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5" />
              ITEMS COLLECTED ({itemEntries.reduce((a, [, q]) => a + q, 0)})
            </div>

            {itemEntries.length === 0 ? (
              <div className="rpg-subpanel rounded-lg p-3 text-center font-ui text-xs text-parchment-300/75">
                No materials collected during this expedition.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto rpg-scroll">
                {itemEntries.map(([id, qty]) => {
                  const def = ITEM_BY_ID[id];
                  return (
                    <div
                      key={id}
                      className="rpg-subpanel rounded-lg px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: def?.colorHex ?? '#7ef2a6' }}
                        />
                        <span className="font-ui text-xs font-bold text-parchment-100 truncate">
                          {def?.name ?? id}
                        </span>
                      </div>
                      <span className="font-pixel text-[10px] text-sun-300 shrink-0">
                        ×{qty}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <button
            onClick={() => gameStore.openModal(null)}
            className="rpg-btn rpg-btn-emerald w-full py-2.5 rounded-lg font-pixel text-xs text-white"
          >
            Continue in Mossveil Village
          </button>
        </div>
      </div>
    </div>
  );
};
