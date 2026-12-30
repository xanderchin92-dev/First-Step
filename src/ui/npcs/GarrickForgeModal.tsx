import React, { useState } from 'react';
import { Hammer, X } from 'lucide-react';
import { GEAR } from '../../data/gear';
import { ITEM_BY_ID } from '../../data/items';
import { GearSlot } from '../../data/types';
import { gameStore } from '../../state/GameStore';

export const GarrickForgeModal: React.FC = () => {
  const [filter, setFilter] = useState<'all' | GearSlot>('all');
  const { save } = gameStore;

  const list = filter === 'all' ? GEAR : GEAR.filter((g) => g.slot === filter);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-4">
      <div className="rpg-panel w-full max-w-2xl max-h-[88vh] rounded-xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#c99d56]/40">
          <div>
            <h2 className="font-pixel text-sm sm:text-base text-sun-300 flex items-center gap-2">
              <Hammer className="w-4 h-4 text-amber-300" />
              Garrick&apos;s Blacksmith Forge
            </h2>
            <p className="font-ui text-xs text-parchment-300/80">
              Forge weapons, helmets, armor & charms · Gold: <b className="text-sun-300">{save.gold}g</b>
            </p>
          </div>
          <button
            onClick={() => gameStore.openModal(null)}
            className="rpg-btn p-1.5 rounded-lg text-parchment-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 px-3 py-2 bg-black/30 border-b border-[#c99d56]/25">
          {(['all', 'weapon', 'helmet', 'armor', 'accessory'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-2.5 py-1 rounded font-pixel text-[9px] sm:text-[10px] uppercase ${
                filter === f
                  ? 'bg-sun-500/30 border border-sun-300 text-sun-300'
                  : 'rpg-subpanel text-parchment-200/75'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto rpg-scroll p-3 sm:p-4 space-y-2.5">
          {list.map((g) => {
            const owned = save.ownedGear.includes(g.id);
            const equipped = save.equippedGear[g.slot] === g.id;
            const hasGold = save.gold >= g.goldCost;
            const hasMats = Object.entries(g.materials).every(
              ([id, qty]) => (save.inventory[id] ?? 0) >= qty
            );

            return (
              <div
                key={g.id}
                className="rpg-subpanel rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: g.accentHex }}
                    />
                    <span className="font-ui text-sm font-extrabold text-parchment-100">
                      {g.name}
                    </span>
                    <span className="font-pixel text-[9px] uppercase text-sun-300">
                      T{g.tier} {g.slot}
                    </span>
                  </div>
                  <div className="font-ui text-xs text-emerald-300 font-bold">
                    {Object.entries(g.bonuses)
                      .map(
                        ([k, v]) =>
                          `+${k === 'crit' ? Math.round((v ?? 0) * 100) + '%' : v} ${k.toUpperCase()}`
                      )
                      .join(' · ')}
                  </div>
                  <div className="font-ui text-[11px] text-parchment-300/80">{g.description}</div>

                  {!owned && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span
                        className={`px-2 py-0.5 rounded font-pixel text-[9px] border ${
                          hasGold
                            ? 'bg-amber-500/20 border-sun-300/60 text-sun-300'
                            : 'bg-red-500/15 border-red-400/50 text-red-200'
                        }`}
                      >
                        {g.goldCost}g
                      </span>
                      {Object.entries(g.materials).map(([matId, qty]) => {
                        const have = save.inventory[matId] ?? 0;
                        const ok = have >= qty;
                        return (
                          <span
                            key={matId}
                            className={`px-2 py-0.5 rounded font-pixel text-[9px] border ${
                              ok
                                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                                : 'bg-red-500/15 border-red-400/50 text-red-200'
                            }`}
                          >
                            {ITEM_BY_ID[matId]?.name ?? matId} {have}/{qty}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                {owned ? (
                  <button
                    onClick={() => gameStore.equipGear(g.id)}
                    className={`rpg-btn px-3.5 py-2 rounded-lg font-pixel text-[10px] shrink-0 ${
                      equipped ? 'rpg-btn-amber text-white' : 'rpg-btn-emerald text-white'
                    }`}
                  >
                    {equipped ? 'Equipped ✓' : 'Equip'}
                  </button>
                ) : (
                  <button
                    disabled={!hasGold || !hasMats}
                    onClick={() => gameStore.forgeGear(g.id)}
                    className="rpg-btn rpg-btn-emerald px-3.5 py-2 rounded-lg font-pixel text-[10px] text-white shrink-0"
                  >
                    Forge
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
