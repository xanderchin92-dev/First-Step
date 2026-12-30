import React, { useState } from 'react';
import { Flame, ScrollText, X } from 'lucide-react';
import { CAMP_UPGRADES, getCampUpgradeCost } from '../../data/campUpgrades';
import { ITEM_BY_ID } from '../../data/items';
import { QUESTS } from '../../data/quests';
import { gameStore } from '../../state/GameStore';

export const RowanHallModal: React.FC = () => {
  const [tab, setTab] = useState<'quests' | 'camp'>('quests');
  const { save } = gameStore;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-4">
      <div className="rpg-panel w-full max-w-2xl max-h-[88vh] rounded-xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#c99d56]/40">
          <div>
            <h2 className="font-pixel text-sm sm:text-base text-sun-300 flex items-center gap-2">
              <ScrollText className="w-4 h-4 text-emerald-300" />
              Elder Rowan&apos;s Town Hall
            </h2>
            <p className="font-ui text-xs text-parchment-300/80">
              7 Progression Quests & 4 Permanent Camp Upgrades · Gold:{' '}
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
            onClick={() => setTab('quests')}
            className={`py-1.5 rounded-lg font-pixel text-[10px] sm:text-xs ${
              tab === 'quests'
                ? 'bg-emerald-500/25 border border-emerald-300 text-emerald-200'
                : 'rpg-subpanel text-parchment-200/75'
            }`}
          >
            Quests ({Object.values(save.quests.claimed).filter(Boolean).length}/{QUESTS.length})
          </button>
          <button
            onClick={() => setTab('camp')}
            className={`py-1.5 rounded-lg font-pixel text-[10px] sm:text-xs ${
              tab === 'camp'
                ? 'bg-sun-500/30 border border-sun-300 text-sun-300'
                : 'rpg-subpanel text-parchment-200/75'
            }`}
          >
            Camp Upgrades (4)
          </button>
        </div>

        <div className="flex-1 overflow-y-auto rpg-scroll p-3 sm:p-4 space-y-2.5">
          {tab === 'quests'
            ? QUESTS.map((q) => {
                const count = save.quests.counts[q.id] ?? 0;
                const claimed = Boolean(save.quests.claimed[q.id]);
                const ready = !claimed && count >= q.targetCount;
                const pct = Math.min(100, (count / q.targetCount) * 100);

                return (
                  <div
                    key={q.id}
                    className={`rpg-subpanel rounded-lg p-3 space-y-2 ${
                      ready ? 'border-sun-300/80 bg-amber-950/20' : claimed ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-ui text-sm font-extrabold text-parchment-100">
                          {q.title}
                        </div>
                        <p className="font-ui text-xs text-parchment-300/85">{q.description}</p>
                      </div>
                      {claimed ? (
                        <span className="font-pixel text-[9px] text-emerald-300 shrink-0">
                          CLAIMED ✓
                        </span>
                      ) : ready ? (
                        <button
                          onClick={() => gameStore.claimQuest(q.id)}
                          className="rpg-btn rpg-btn-amber px-3 py-1.5 rounded-lg font-pixel text-[10px] text-white shrink-0"
                        >
                          Claim
                        </button>
                      ) : (
                        <span className="font-pixel text-[10px] text-parchment-300 shrink-0">
                          {count}/{q.targetCount}
                        </span>
                      )}
                    </div>

                    <div className="h-1.5 rounded bg-black/50 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-sun-300"
                        style={{ width: `${claimed ? 100 : pct}%` }}
                      />
                    </div>

                    <div className="font-ui text-[11px] text-sun-300">
                      Rewards: <b>{q.rewardGold}g</b> · <b>{q.rewardExp} EXP</b>
                      {q.rewardItems &&
                        ' · ' +
                          Object.entries(q.rewardItems)
                            .map(([id, qty]) => `${qty}× ${ITEM_BY_ID[id]?.name ?? id}`)
                            .join(', ')}
                    </div>
                  </div>
                );
              })
            : CAMP_UPGRADES.map((u) => {
                const lv = save.campUpgrades[u.id] ?? 0;
                const maxed = lv >= u.maxLevel;
                const cost = getCampUpgradeCost(u, lv);
                const haveMat = save.inventory[u.materialId] ?? 0;
                const canUpgrade = !maxed && save.gold >= cost.gold && haveMat >= cost.materialCount;

                return (
                  <div
                    key={u.id}
                    className="rpg-subpanel rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Flame className="w-4 h-4 text-amber-300" />
                        <span className="font-ui text-sm font-extrabold text-parchment-100">
                          {u.name}
                        </span>
                        <span className="font-pixel text-[9px] px-1.5 py-0.5 rounded bg-black/50 text-sun-300">
                          Lv.{lv}/{u.maxLevel}
                        </span>
                      </div>
                      <p className="font-ui text-xs text-parchment-300/85">{u.description}</p>
                      <div className="font-ui text-xs text-emerald-300 font-bold">
                        Per Level: {u.bonusPerLevel}
                      </div>
                      {!maxed && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          <span
                            className={`px-2 py-0.5 rounded font-pixel text-[9px] border ${
                              save.gold >= cost.gold
                                ? 'bg-amber-500/20 border-sun-300/60 text-sun-300'
                                : 'bg-red-500/15 border-red-400/50 text-red-200'
                            }`}
                          >
                            {cost.gold}g
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded font-pixel text-[9px] border ${
                              haveMat >= cost.materialCount
                                ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                                : 'bg-red-500/15 border-red-400/50 text-red-200'
                            }`}
                          >
                            {ITEM_BY_ID[u.materialId]?.name ?? u.materialId} {haveMat}/
                            {cost.materialCount}
                          </span>
                        </div>
                      )}
                    </div>

                    <button
                      disabled={!canUpgrade}
                      onClick={() => gameStore.upgradeCamp(u.id)}
                      className={`rpg-btn px-3.5 py-2 rounded-lg font-pixel text-[10px] shrink-0 ${
                        maxed
                          ? 'text-sun-300'
                          : canUpgrade
                            ? 'rpg-btn-emerald text-white'
                            : 'text-parchment-300'
                      }`}
                    >
                      {maxed ? 'MAXED ★' : 'Upgrade'}
                    </button>
                  </div>
                );
              })}
        </div>
      </div>
    </div>
  );
};
