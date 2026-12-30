import React, { useState } from 'react';
import { FlaskConical, X } from 'lucide-react';
import { ITEM_BY_ID, ITEMS } from '../../data/items';
import { gameStore } from '../../state/GameStore';

export const MirellaShopModal: React.FC = () => {
  const [tab, setTab] = useState<'buy' | 'sell'>('buy');
  const { save } = gameStore;

  const potions = ITEMS.filter((i) => i.category === 'potion' && i.buyPrice);
  const sellables = Object.entries(save.inventory)
    .filter(([id, qty]) => {
      const def = ITEM_BY_ID[id];
      return qty > 0 && def && (def.category === 'fish' || def.category === 'material');
    })
    .map(([id, qty]) => ({ def: ITEM_BY_ID[id], qty }));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-4">
      <div className="rpg-panel w-full max-w-xl max-h-[88vh] rounded-xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#c99d56]/40">
          <div>
            <h2 className="font-pixel text-sm sm:text-base text-sun-300 flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-purple-300" />
              Mirella&apos;s Potion Shop
            </h2>
            <p className="font-ui text-xs text-parchment-300/80">
              Stock up on HP/MP elixirs or sell caught fish & spare materials · Gold:{' '}
              <b className="text-sun-300">{save.gold}g</b>
            </p>
          </div>
          <button
            onClick={() => gameStore.openModal(null)}
            className="rpg-btn p-1.5 rounded-lg text-parchment-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 px-3 py-2 bg-black/30 border-b border-[#c99d56]/25">
          <button
            onClick={() => setTab('buy')}
            className={`py-1.5 rounded-lg font-pixel text-[10px] sm:text-xs ${
              tab === 'buy'
                ? 'bg-emerald-500/25 border border-emerald-300 text-emerald-200'
                : 'rpg-subpanel text-parchment-200/75'
            }`}
          >
            Buy Potions
          </button>
          <button
            onClick={() => setTab('sell')}
            className={`py-1.5 rounded-lg font-pixel text-[10px] sm:text-xs ${
              tab === 'sell'
                ? 'bg-sun-500/30 border border-sun-300 text-sun-300'
                : 'rpg-subpanel text-parchment-200/75'
            }`}
          >
            Sell Fish & Loot ({sellables.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto rpg-scroll p-3 sm:p-4 space-y-2.5">
          {tab === 'buy' ? (
            potions.map((p) => {
              const owned = save.inventory[p.id] ?? 0;
              return (
                <div
                  key={p.id}
                  className="rpg-subpanel rounded-lg p-3 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-ui text-sm font-extrabold text-parchment-100 flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: p.colorHex }}
                      />
                      {p.name}
                      <span className="font-pixel text-[9px] text-parchment-300/75">
                        (Own: {owned})
                      </span>
                    </div>
                    <div className="font-ui text-xs text-parchment-300/80">{p.description}</div>
                  </div>
                  <button
                    disabled={save.gold < (p.buyPrice ?? 999)}
                    onClick={() => gameStore.buyItem(p.id)}
                    className="rpg-btn rpg-btn-emerald px-3 py-1.5 rounded-lg font-pixel text-[10px] text-white shrink-0"
                  >
                    Buy {p.buyPrice}g
                  </button>
                </div>
              );
            })
          ) : sellables.length === 0 ? (
            <div className="rpg-subpanel rounded-lg p-5 text-center font-ui text-xs text-parchment-300/75">
              No fish or materials to sell. Fish at Old Finn&apos;s pond or gather in the outskirts!
            </div>
          ) : (
            sellables.map(({ def, qty }) => (
              <div
                key={def.id}
                className="rpg-subpanel rounded-lg p-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <div className="font-ui text-sm font-extrabold text-parchment-100 flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: def.colorHex }}
                    />
                    {def.name}{' '}
                    <span className="font-pixel text-[10px] text-sun-300">×{qty}</span>
                  </div>
                  <div className="font-ui text-xs text-parchment-300/80">
                    Value: <b className="text-sun-300">{def.sellPrice}g</b> each
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => gameStore.sellItem(def.id, 1)}
                    className="rpg-btn px-2.5 py-1.5 rounded-lg font-pixel text-[10px] text-parchment-100"
                  >
                    Sell 1
                  </button>
                  {qty > 1 && (
                    <button
                      onClick={() => gameStore.sellItem(def.id, qty)}
                      className="rpg-btn rpg-btn-amber px-2.5 py-1.5 rounded-lg font-pixel text-[10px] text-white"
                    >
                      All (+{def.sellPrice * qty}g)
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
