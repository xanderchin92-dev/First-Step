import React, { useState } from 'react';
import { Sparkles, Swords, X } from 'lucide-react';
import { AP_GAINS } from '../../data/stats';
import {
  getSkillApRequirements,
  meetsSkillApRequirements,
  SKILLS,
} from '../../data/skills';
import { StatKey } from '../../data/types';
import { gameStore } from '../../state/GameStore';

export const TiffanyDojoModal: React.FC = () => {
  const [tab, setTab] = useState<'stats' | 'skills'>('skills');
  const { save } = gameStore;
  const stats = gameStore.getStats();

  const statRows: Array<{ key: StatKey; label: string; gain: string; current: number; color: string }> = [
    { key: 'hp', label: 'Vitality (HP)', gain: `+${AP_GAINS.hp} Max HP`, current: stats.maxHp, color: 'text-red-300' },
    { key: 'att', label: 'Swordsmanship (ATT)', gain: `+${AP_GAINS.att} ATT`, current: stats.att, color: 'text-amber-300' },
    { key: 'mp', label: 'Spirit (MP)', gain: `+${AP_GAINS.mp} Max MP`, current: stats.maxMp, color: 'text-sky-300' },
    { key: 'spd', label: 'Agility (SPD)', gain: `+${AP_GAINS.spd} SPD`, current: stats.spd, color: 'text-emerald-300' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-4">
      <div className="rpg-panel w-full max-w-2xl max-h-[88vh] rounded-xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#c99d56]/40">
          <div>
            <h2 className="font-pixel text-sm sm:text-base text-sun-300 flex items-center gap-2">
              <Swords className="w-4 h-4 text-emerald-300" />
              Tiffany&apos;s Training Dojo
            </h2>
            <p className="font-ui text-xs text-parchment-300/80">
              Available: <b className="text-sun-300">{save.ap} AP</b> ·{' '}
              <b className="text-emerald-300">{save.sp} SP</b> · Rank 3 unlocks Phase-2 Combos!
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
            onClick={() => setTab('stats')}
            className={`py-1.5 rounded-lg font-pixel text-[10px] sm:text-xs ${
              tab === 'stats'
                ? 'bg-sun-500/30 border border-sun-300 text-sun-300'
                : 'rpg-subpanel text-parchment-200/75'
            }`}
          >
            Attributes ({save.ap} AP)
          </button>
          <button
            onClick={() => setTab('skills')}
            className={`py-1.5 rounded-lg font-pixel text-[10px] sm:text-xs ${
              tab === 'skills'
                ? 'bg-emerald-500/25 border border-emerald-300 text-emerald-200'
                : 'rpg-subpanel text-parchment-200/75'
            }`}
          >
            10 Skills ({save.sp} SP)
          </button>
        </div>

        <div className="flex-1 overflow-y-auto rpg-scroll p-3 sm:p-4 space-y-3">
          {tab === 'stats' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {statRows.map((row) => (
                  <div
                    key={row.key}
                    className="rpg-subpanel rounded-lg p-3 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className={`font-pixel text-[11px] ${row.color}`}>{row.label}</div>
                      <div className="font-ui text-xs text-parchment-200">
                        Total: <b>{row.current}</b> · AP Invested: <b>{save.apAllocated[row.key]}</b>
                      </div>
                      <div className="font-ui text-[11px] text-parchment-300/70">
                        Per AP: {row.gain}
                      </div>
                    </div>
                    <button
                      disabled={save.ap <= 0}
                      onClick={() => gameStore.allocateAp(row.key)}
                      className="rpg-btn rpg-btn-amber px-3 py-1.5 rounded-lg font-pixel text-[10px] text-white shrink-0"
                    >
                      +1 AP
                    </button>
                  </div>
                ))}
              </div>
              <div className="rpg-subpanel rounded-lg p-3 font-ui text-xs text-parchment-200/90 space-y-1">
                <div>
                  <b>Dodge Cooldown:</b>{' '}
                  <span className="text-emerald-300">{stats.dodgeCooldown.toFixed(2)}s</span>{' '}
                  <span className="text-parchment-300/70">(Base 5.0s − 0.15s/SPD, min 2.0s)</span>
                </div>
                <div>
                  <b>Attack Interval:</b> {stats.attackInterval.toFixed(2)}s ·{' '}
                  <b>Natural MP Regen:</b> {stats.mpRegenPerSec.toFixed(2)}/s ·{' '}
                  <b>Crit Chance:</b> {Math.round(stats.critChance * 100)}%
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              {[1, 2].map((tier) => (
                <div key={tier} className="space-y-2">
                  <div className="font-pixel text-[10px] uppercase text-sun-300 tracking-wide">
                    {tier === 1
                      ? 'Tier 1 Techniques (SP Only)'
                      : 'Tier 2 Mastery Techniques (SP + Escalating AP Stat Reqs: +3 at R2, +6 at R3)'}
                  </div>

                  {SKILLS.filter((s) => s.tier === tier).map((skill) => {
                    const rank = save.skillRanks[skill.id] ?? 0;
                    const nextRank = rank + 1;
                    const maxed = rank >= 3;
                    const reqs = maxed ? {} : getSkillApRequirements(skill, nextRank);
                    const reqEntries = Object.entries(reqs) as Array<[StatKey, number]>;
                    const reqsMet = maxed || meetsSkillApRequirements(skill, nextRank, save.apAllocated);
                    const canUpgrade = !maxed && save.sp >= 1 && reqsMet;

                    return (
                      <div
                        key={skill.id}
                        className="rpg-subpanel rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-base">{skill.iconEmoji}</span>
                            <span className="font-ui text-sm font-extrabold text-parchment-100">
                              {skill.name}
                            </span>
                            <span className="font-pixel text-[9px] px-1.5 py-0.5 rounded bg-black/50 border border-[#c99d56]/40 text-sun-300">
                              Rank {rank}/3
                            </span>
                            <span className="font-ui text-[11px] text-sky-300">
                              {skill.mpCost} MP · {skill.cooldown}s CD
                            </span>
                          </div>
                          <p className="font-ui text-xs text-parchment-200/85">
                            {skill.description}
                          </p>
                          <div className="font-ui text-[11px] text-amber-200/90 flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-sun-300 shrink-0" />
                            <span>
                              <b>Rank 3 Combo — {skill.comboName}:</b> {skill.comboDescription}
                            </span>
                          </div>
                          {!maxed && reqEntries.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {reqEntries.map(([k, needed]) => {
                                const have = save.apAllocated[k];
                                const ok = have >= needed;
                                return (
                                  <span
                                    key={k}
                                    className={`px-2 py-0.5 rounded font-pixel text-[9px] border ${
                                      ok
                                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                                        : 'bg-red-500/15 border-red-400/50 text-red-200'
                                    }`}
                                  >
                                    {k.toUpperCase()} AP {have}/{needed}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <button
                          disabled={!canUpgrade}
                          onClick={() => gameStore.upgradeSkill(skill.id)}
                          className={`rpg-btn px-3 py-2 rounded-lg font-pixel text-[10px] shrink-0 ${
                            maxed
                              ? 'text-sun-300'
                              : canUpgrade
                                ? 'rpg-btn-emerald text-white'
                                : 'text-parchment-300'
                          }`}
                        >
                          {maxed ? 'MAXED ★' : rank === 0 ? 'Learn (1 SP)' : `Rank ${nextRank} (1 SP)`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
