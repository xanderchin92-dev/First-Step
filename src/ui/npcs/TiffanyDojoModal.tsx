import React, { useState } from 'react';
import { Award, Flame, Heart, Shield, Sparkles, Star, Swords, Wind, X, Zap } from 'lucide-react';
import { AP_GAINS } from '../../data/stats';
import { TALENTS } from '../../data/talents';
import {
  getSkillApRequirements,
  meetsSkillApRequirements,
  SKILLS,
} from '../../data/skills';
import { StatKey } from '../../data/types';
import { gameStore } from '../../state/GameStore';

/**
 * Reworked Tiffany's Training Dojo UI:
 * - Scenic pixel-art Dojo header banner featuring Tiffany & Mossveil Dojo artwork
 * - Clean segmented navigation (Techniques [SP], Talents [TP], Attributes [AP]) + Tier filter pills
 * - Visual 2-column skill card grid with framed pixel-art skill icons, golden Rank stars,
 *   clear Rank 3 Combo callouts, and instant AP requirement checks
 * - Hero Talent Tree tab (1 TP/level, 5 balanced talents with Lv.3 Mastery Unlocks!)
 * - Smooth mobile-safe scrolling (.rpg-modal-panel + .rpg-scroll)
 */
export const TiffanyDojoModal: React.FC = () => {
  const [tab, setTab] = useState<'skills' | 'talents' | 'stats'>('skills');
  const [tierFilter, setTierFilter] = useState<'all' | 1 | 2>('all');
  const { save } = gameStore;
  const stats = gameStore.getStats();

  const statRows: Array<{
    key: StatKey;
    label: string;
    subtitle: string;
    gain: string;
    current: number;
    accent: string;
    barColor: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'hp',
      label: 'Vitality',
      subtitle: 'Max Health & Fortitude',
      gain: `+${AP_GAINS.hp} Max HP`,
      current: stats.maxHp,
      accent: 'text-rose-300',
      barColor: 'from-rose-600 to-rose-400',
      icon: <Heart className="w-4 h-4 text-rose-400" />,
    },
    {
      key: 'att',
      label: 'Swordsmanship',
      subtitle: 'Blade & Skill Power',
      gain: `+${AP_GAINS.att} ATT`,
      current: stats.att,
      accent: 'text-amber-300',
      barColor: 'from-amber-600 to-yellow-400',
      icon: <Swords className="w-4 h-4 text-amber-300" />,
    },
    {
      key: 'mp',
      label: 'Spirit',
      subtitle: 'Mana Pool & Arcane Fuel',
      gain: `+${AP_GAINS.mp} Max MP`,
      current: stats.maxMp,
      accent: 'text-sky-300',
      barColor: 'from-sky-600 to-cyan-300',
      icon: <Sparkles className="w-4 h-4 text-sky-300" />,
    },
    {
      key: 'spd',
      label: 'Agility',
      subtitle: 'Dodge CD, Crit & Tempo',
      gain: `+${AP_GAINS.spd} SPD`,
      current: stats.spd,
      accent: 'text-emerald-300',
      barColor: 'from-emerald-600 to-teal-300',
      icon: <Wind className="w-4 h-4 text-emerald-300" />,
    },
  ];

  const visibleSkills = SKILLS.filter((s) => tierFilter === 'all' || s.tier === tierFilter);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-2 sm:p-4">
      <div className="rpg-panel rpg-modal-panel w-full max-w-4xl rounded-2xl flex flex-col overflow-hidden">
        {/* Scenic Pixel-Art Dojo Header Banner */}
        <div className="relative shrink-0 h-24 sm:h-28 overflow-hidden border-b-2 border-[#c99d56]/60 bg-[#18120e]">
          <img
            src="/assets/ui/dojo_banner.png"
            alt="Tiffany's Woodland Training Dojo"
            className="w-full h-full object-cover pixelated opacity-95"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#140e0a]/92 via-[#140e0a]/55 to-transparent" />
          <div className="absolute inset-0 px-4 py-3 flex items-center justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#241911]/85 border border-[#c99d56]/60 font-pixel text-[8px] uppercase text-emerald-300 tracking-wider">
                <Flame className="w-3 h-3 text-sun-300" />
                Mossveil Martial Sanctum
              </div>
              <h2 className="font-pixel text-sm sm:text-lg text-sun-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] truncate">
                Tiffany&apos;s Training Dojo
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/60 font-pixel text-[9px] text-amber-200 shadow-sm">
                  AP: {save.ap}
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/60 font-pixel text-[9px] text-emerald-200 shadow-sm">
                  SP: {save.sp}
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-purple-500/20 border border-purple-400/60 font-pixel text-[9px] text-purple-200 shadow-sm">
                  TP: {save.tp ?? 0}
                </span>
                <span className="hidden md:inline font-ui text-[11px] text-parchment-200/85">
                  Master Techniques &amp; Hero Talents to Lv.3!
                </span>
              </div>
            </div>

            <button
              onClick={() => gameStore.openModal(null)}
              className="rpg-btn p-2 rounded-xl text-parchment-100 self-start shrink-0"
              aria-label="Close Dojo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Bar + Skill Tier Filter */}
        <div className="shrink-0 px-3 sm:px-4 py-2.5 bg-[#16100c]/95 border-b border-[#c99d56]/30 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setTab('skills')}
              className={`px-3 py-1.5 rounded-lg font-pixel text-[10px] sm:text-xs flex items-center gap-1.5 transition ${
                tab === 'skills'
                  ? 'bg-emerald-600/35 border-2 border-emerald-300 text-emerald-100 shadow-[0_0_10px_rgba(82,242,178,0.25)]'
                  : 'rpg-subpanel text-parchment-200/75 hover:text-white'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              Techniques ({save.sp} SP)
            </button>
            <button
              onClick={() => setTab('talents')}
              className={`px-3 py-1.5 rounded-lg font-pixel text-[10px] sm:text-xs flex items-center gap-1.5 transition ${
                tab === 'talents'
                  ? 'bg-purple-600/35 border-2 border-purple-300 text-purple-100 shadow-[0_0_10px_rgba(200,125,255,0.25)]'
                  : 'rpg-subpanel text-parchment-200/75 hover:text-white'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              Talents ({save.tp ?? 0} TP)
            </button>
            <button
              onClick={() => setTab('stats')}
              className={`px-3 py-1.5 rounded-lg font-pixel text-[10px] sm:text-xs flex items-center gap-1.5 transition ${
                tab === 'stats'
                  ? 'bg-amber-500/30 border-2 border-sun-300 text-sun-200 shadow-[0_0_10px_rgba(255,216,96,0.25)]'
                  : 'rpg-subpanel text-parchment-200/75 hover:text-white'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Attributes ({save.ap} AP)
            </button>
          </div>

          {tab === 'skills' && (
            <div className="flex items-center gap-1">
              {([
                ['all', 'All (10)'],
                [1, 'Tier 1'],
                [2, 'Tier 2'],
              ] as const).map(([val, lbl]) => (
                <button
                  key={String(val)}
                  onClick={() => setTierFilter(val)}
                  className={`px-2.5 py-1 rounded-md font-pixel text-[9px] border transition ${
                    tierFilter === val
                      ? 'bg-sun-500/25 border-sun-300 text-sun-200'
                      : 'bg-black/35 border-[#c99d56]/30 text-parchment-300/80 hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 min-h-0 overflow-y-auto rpg-scroll p-3 sm:p-4">
          {tab === 'talents' ? (
            <div className="space-y-3 pb-2">
              <div className="rounded-xl bg-[#16110d]/92 border border-purple-400/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="font-ui text-xs text-parchment-200/90">
                  Earn <b className="text-purple-300">+1 Talent Point (TP)</b> every Level Up. Reach{' '}
                  <b className="text-sun-300">Lv.3</b> in any Talent branch to unlock its signature{' '}
                  <b className="text-emerald-300">Mastery Passive</b>!
                </div>
                <span className="px-2.5 py-1 rounded-md bg-purple-500/20 border border-purple-400/60 font-pixel text-[9px] text-purple-200">
                  Available TP: {save.tp ?? 0}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {TALENTS.map((talent) => {
                  const rank = save.talentRanks?.[talent.id] ?? 0;
                  const maxed = rank >= talent.maxRank;
                  const canUpgrade = !maxed && (save.tp ?? 0) >= 1;
                  return (
                    <div
                      key={talent.id}
                      className={`rounded-xl border-2 p-3.5 flex flex-col justify-between gap-2.5 transition ${
                        maxed
                          ? 'bg-[#201912]/95 border-sun-400/80 shadow-[0_0_16px_rgba(255,212,96,0.16)]'
                          : rank > 0
                            ? 'bg-[#1b1510]/95 border-purple-400/55'
                            : 'bg-[#15110e]/92 border-[#c99d56]/35'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div
                              className="font-ui text-sm font-extrabold"
                              style={{ color: talent.accentHex }}
                            >
                              {talent.name}
                            </div>
                            <div className="font-pixel text-[8px] uppercase text-parchment-300/70">
                              {talent.subtitle}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-black/50 border border-[#c99d56]/40 font-pixel text-[9px] text-parchment-100">
                            Lv.{rank}/{talent.maxRank}
                          </span>
                        </div>

                        {/* 3-Node Visual Talent Tree Progression Track */}
                        <div className="flex items-center gap-1.5">
                          {[1, 2, 3].map((node) => {
                            const unlocked = rank >= node;
                            const isMastery = node === 3;
                            return (
                              <React.Fragment key={node}>
                                <div
                                  className={`flex-1 py-1 rounded-md text-center font-pixel text-[8px] border transition ${
                                    unlocked
                                      ? isMastery
                                        ? 'bg-amber-500/30 border-sun-300 text-sun-200'
                                        : 'bg-emerald-600/30 border-emerald-300 text-emerald-100'
                                      : 'bg-black/45 border-[#c99d56]/25 text-parchment-300/45'
                                  }`}
                                >
                                  {isMastery ? '★ Lv.3' : `Lv.${node}`}
                                </div>
                                {node < 3 && (
                                  <div
                                    className={`w-3 h-0.5 ${
                                      rank > node ? 'bg-emerald-400' : 'bg-[#c99d56]/25'
                                    }`}
                                  />
                                )}
                              </React.Fragment>
                            );
                          })}
                        </div>

                        <p className="font-ui text-xs text-parchment-200/90 leading-snug">
                          {talent.perLevelBonus}
                        </p>

                        {/* Lv.3 Mastery Unlock Box */}
                        <div
                          className={`rounded-lg px-2.5 py-2 border text-[11px] font-ui flex items-start gap-1.5 ${
                            maxed
                              ? 'bg-amber-500/18 border-sun-400/75 text-amber-100'
                              : 'bg-black/38 border-[#c99d56]/25 text-amber-200/80'
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5 text-sun-300 shrink-0 mt-0.5" />
                          <span>
                            <b className="text-sun-300">Lv.3 {talent.masteryName}:</b>{' '}
                            {talent.masteryDescription}
                          </span>
                        </div>
                      </div>

                      <button
                        disabled={!canUpgrade}
                        onClick={() => gameStore.upgradeTalent(talent.id)}
                        className={`rpg-btn w-full py-2 rounded-lg font-pixel text-[10px] ${
                          maxed
                            ? 'text-sun-300'
                            : canUpgrade
                              ? 'rpg-btn-emerald text-white'
                              : 'text-parchment-300'
                        }`}
                      >
                        {maxed
                          ? `MASTERED ★ (${talent.masteryName.toUpperCase()})`
                          : rank === 2
                            ? `Unlock Lv.3 ${talent.masteryName} (1 TP)`
                            : `Upgrade to Lv.${rank + 1} (1 TP)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : tab === 'stats' ? (
            <div className="space-y-4 pb-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {statRows.map((row) => {
                  const invested = save.apAllocated[row.key];
                  const fillPct = Math.min(100, (invested / 15) * 100);
                  return (
                    <div
                      key={row.key}
                      className="rounded-xl bg-[#1a130e]/92 border border-[#c99d56]/45 p-3.5 flex flex-col gap-2.5 shadow-md"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg bg-black/50 border border-[#c99d56]/40 flex items-center justify-center shrink-0">
                            {row.icon}
                          </div>
                          <div>
                            <div className={`font-pixel text-xs ${row.accent}`}>{row.label}</div>
                            <div className="font-ui text-[11px] text-parchment-300/75">
                              {row.subtitle}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-pixel text-sm text-parchment-100">{row.current}</div>
                          <div className="font-ui text-[10px] text-emerald-300">{row.gain}/AP</div>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-ui text-parchment-300/80">
                          <span>AP Invested: {invested}</span>
                          <span>Tier-2 Unlock Scale</span>
                        </div>
                        <div className="h-2 rounded-full bg-black/60 border border-[#c99d56]/25 overflow-hidden">
                          <div
                            className={`h-full bg-gradient-to-r ${row.barColor} transition-all duration-200`}
                            style={{ width: `${Math.max(6, fillPct)}%` }}
                          />
                        </div>
                      </div>

                      <button
                        disabled={save.ap <= 0}
                        onClick={() => gameStore.allocateAp(row.key)}
                        className="rpg-btn rpg-btn-amber w-full py-2 rounded-lg font-pixel text-[10px] text-white"
                      >
                        Train {row.label} (+1 AP)
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Derived Combat Summary Card */}
              <div className="rounded-xl bg-[#16110d]/95 border border-[#c99d56]/40 p-3.5">
                <div className="font-pixel text-[10px] text-sun-300 uppercase mb-2 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-emerald-300" />
                  Raseo&apos;s Combat Mastery Profile
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="rpg-subpanel rounded-lg p-2">
                    <div className="font-pixel text-[8px] text-parchment-300/70">DODGE CD</div>
                    <div className="font-pixel text-xs text-emerald-300 mt-0.5">
                      {stats.dodgeCooldown.toFixed(2)}s
                    </div>
                  </div>
                  <div className="rpg-subpanel rounded-lg p-2">
                    <div className="font-pixel text-[8px] text-parchment-300/70">ATK TEMPO</div>
                    <div className="font-pixel text-xs text-amber-300 mt-0.5">
                      {stats.attackInterval.toFixed(2)}s
                    </div>
                  </div>
                  <div className="rpg-subpanel rounded-lg p-2">
                    <div className="font-pixel text-[8px] text-parchment-300/70">MP REGEN</div>
                    <div className="font-pixel text-xs text-sky-300 mt-0.5">
                      {stats.mpRegenPerSec.toFixed(2)}/s
                    </div>
                  </div>
                  <div className="rpg-subpanel rounded-lg p-2">
                    <div className="font-pixel text-[8px] text-parchment-300/70">CRIT CHANCE</div>
                    <div className="font-pixel text-xs text-sun-300 mt-0.5">
                      {Math.round(stats.critChance * 100)}%
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-2">
              {visibleSkills.map((skill) => {
                const rank = save.skillRanks[skill.id] ?? 0;
                const nextRank = rank + 1;
                const maxed = rank >= 3;
                const reqs = maxed ? {} : getSkillApRequirements(skill, nextRank);
                const reqEntries = Object.entries(reqs) as Array<[StatKey, number]>;
                const reqsMet = maxed || meetsSkillApRequirements(skill, nextRank, save.apAllocated);
                const canUpgrade = !maxed && save.sp >= 1 && reqsMet;
                const equippedSlot = save.equippedSkills.indexOf(skill.id);

                return (
                  <div
                    key={skill.id}
                    className={`rounded-xl border-2 p-3 flex flex-col justify-between gap-2.5 transition ${
                      maxed
                        ? 'bg-[#1f1911]/95 border-sun-400/75 shadow-[0_0_14px_rgba(255,212,96,0.14)]'
                        : rank > 0
                          ? 'bg-[#1b1510]/95 border-[#c99d56]/65'
                          : 'bg-[#15110e]/92 border-[#c99d56]/30'
                    }`}
                  >
                    <div className="space-y-2">
                      {/* Card Top Row: Framed Pixel-Art Skill Icon + Title + Rank Stars */}
                      <div className="flex items-start gap-3">
                        <div className="relative shrink-0">
                          <img
                            src={`/assets/ui/skill_${skill.id}.png`}
                            alt={skill.name}
                            className="w-14 h-14 rounded-lg object-cover pixelated shadow-md"
                          />
                          <span
                            className={`absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded font-pixel text-[7px] border ${
                              skill.tier === 2
                                ? 'bg-purple-950/95 border-purple-400/70 text-purple-200'
                                : 'bg-emerald-950/95 border-emerald-400/70 text-emerald-200'
                            }`}
                          >
                            T{skill.tier}
                          </span>
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <h3 className="font-ui text-sm font-extrabold text-parchment-100 truncate">
                              {skill.name}
                            </h3>
                            {equippedSlot !== -1 && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 font-pixel text-[8px] text-emerald-300 shrink-0">
                                SLOT {equippedSlot + 1}
                              </span>
                            )}
                          </div>

                          {/* 3 Golden Rank Stars + Cost / Cooldown Pills */}
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            <div className="flex items-center gap-0.5">
                              {[1, 2, 3].map((pip) => (
                                <Star
                                  key={pip}
                                  className={`w-3.5 h-3.5 ${
                                    rank >= pip
                                      ? 'text-sun-300 fill-sun-300'
                                      : 'text-parchment-300/25'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/35 font-pixel text-[8px] text-sky-200">
                              {skill.mpCost} MP
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-black/45 border border-[#c99d56]/30 font-pixel text-[8px] text-parchment-200">
                              {skill.cooldown}s CD
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Skill Description */}
                      <p className="font-ui text-xs text-parchment-200/90 leading-snug">
                        {skill.description}
                      </p>

                      {/* Highlighted Rank 3 Combo Awakening Box */}
                      <div
                        className={`rounded-lg px-2.5 py-1.5 border text-[11px] font-ui flex items-start gap-1.5 ${
                          maxed
                            ? 'bg-amber-500/15 border-sun-400/60 text-amber-100'
                            : 'bg-black/35 border-[#c99d56]/25 text-amber-200/80'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5 text-sun-300 shrink-0 mt-0.5" />
                        <span>
                          <b className="text-sun-300">R3 {skill.comboName}:</b>{' '}
                          {skill.comboDescription}
                        </span>
                      </div>

                      {/* AP Stat Requirements (Tier 2) */}
                      {!maxed && reqEntries.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {reqEntries.map(([k, needed]) => {
                            const have = save.apAllocated[k];
                            const ok = have >= needed;
                            return (
                              <span
                                key={k}
                                className={`px-2 py-0.5 rounded font-pixel text-[8px] border ${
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

                    {/* Action Button */}
                    <button
                      disabled={!canUpgrade}
                      onClick={() => gameStore.upgradeSkill(skill.id)}
                      className={`rpg-btn w-full py-2 rounded-lg font-pixel text-[10px] ${
                        maxed
                          ? 'text-sun-300'
                          : canUpgrade
                            ? 'rpg-btn-emerald text-white'
                            : 'text-parchment-300'
                      }`}
                    >
                      {maxed
                        ? 'MASTERED ★ (RANK 3 COMBO READY)'
                        : rank === 0
                          ? 'Learn Technique (1 SP)'
                          : `Upgrade to Rank ${nextRank} (1 SP)`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
