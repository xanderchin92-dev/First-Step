import React, { useState } from 'react';
import {
  Backpack,
  ChevronRight,
  Coins,
  Heart,
  PawPrint,
  Shield,
  Sparkles,
  Star,
  Swords,
  Wind,
  X,
} from 'lucide-react';
import { GEAR_BY_ID } from '../data/gear';
import { ITEM_BY_ID } from '../data/items';
import { PET_BY_ID } from '../data/pets';
import { SKILL_BY_ID, SKILLS } from '../data/skills';
import { expForNextLevel } from '../data/stats';
import { GearSlot, SkillId } from '../data/types';
import { gameStore } from '../state/GameStore';

type Tab = 'gear' | 'skills' | 'pets' | 'bag';

const SLOT_META: Record<GearSlot, { label: string; badge: string }> = {
  weapon: { label: 'Blade', badge: 'WPN' },
  helmet: { label: 'Helm', badge: 'HLM' },
  armor: { label: 'Tunic', badge: 'ARM' },
  accessory: { label: 'Relic', badge: 'ACC' },
};

const RARITY_STYLES: Record<string, string> = {
  common: 'border-[#5a7985]/50 text-[#d8e6ea]',
  uncommon: 'border-[#4de09d]/65 text-[#9effce]',
  rare: 'border-[#56b8ff]/70 text-[#a8dcff]',
  epic: 'border-[#c882ff]/75 text-[#e4c2ff]',
  legendary: 'border-[#ffd966]/85 text-[#fff0a8]',
};

/**
 * Sea of Stars–Inspired Raseo's Satchel Menu:
 * - Twilight-teal & antique-brass filigree layered panels with diamond corner rivets
 * - Panoramic generated pixel-art Satchel header banner
 * - Left hero status showcase (portrait medallion, HP/MP/EXP bars, live combat stats & combo tier)
 *   paired with crisp golden-cursor vertical menu rail
 * - Right detailed Equipment, Techniques, Familiars, and Satchel Bag workspaces
 */
export const SatchelModal: React.FC = () => {
  const [tab, setTab] = useState<Tab>('gear');
  const { save, hud } = gameStore;
  const stats = gameStore.getStats();

  const learnedSkills = SKILLS.filter((s) => (save.skillRanks[s.id] ?? 0) > 0);
  const ownedItems = Object.entries(save.inventory).filter(([, qty]) => qty > 0);
  const expNeeded = expForNextLevel(save.level);
  const expPct = Math.max(0, Math.min(100, (save.exp / Math.max(1, expNeeded)) * 100));
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, stats.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (hud.mp / Math.max(1, stats.maxMp)) * 100));

  const navItems: Array<{ id: Tab; label: string; count: string; icon: React.ReactNode }> = [
    { id: 'gear', label: 'Equipment', count: `${save.ownedGear.length}`, icon: <Shield className="w-4 h-4" /> },
    { id: 'skills', label: 'Techniques', count: `${learnedSkills.length}`, icon: <Swords className="w-4 h-4" /> },
    { id: 'pets', label: 'Familiars', count: `${save.activePets.length}/2`, icon: <PawPrint className="w-4 h-4" /> },
    { id: 'bag', label: 'Satchel', count: `${ownedItems.length}`, icon: <Backpack className="w-4 h-4" /> },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#04090f]/82 backdrop-blur-[2px] p-2 sm:p-4">
      <div className="relative w-full max-w-4xl max-h-[90vh] rounded-2xl border-2 border-[#e3b760] bg-gradient-to-b from-[#0d1d29] via-[#0b1822] to-[#081118] shadow-[0_18px_50px_rgba(0,0,0,0.88),inset_0_0_0_2px_rgba(40,82,99,0.55)] flex flex-col overflow-hidden">
        {/* Ornate Sea of Stars Corner Diamond Rivets */}
        <span className="pointer-events-none absolute top-1.5 left-1.5 w-2.5 h-2.5 rotate-45 bg-[#f5d07a] border border-[#3a250d] z-30" />
        <span className="pointer-events-none absolute top-1.5 right-1.5 w-2.5 h-2.5 rotate-45 bg-[#f5d07a] border border-[#3a250d] z-30" />
        <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-2.5 h-2.5 rotate-45 bg-[#f5d07a] border border-[#3a250d] z-30" />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-2.5 h-2.5 rotate-45 bg-[#f5d07a] border border-[#3a250d] z-30" />

        {/* === PANORAMIC SEA OF STARS–INSPIRED SATCHEL HEADER BANNER === */}
        <div className="relative shrink-0 h-24 sm:h-28 overflow-hidden border-b-2 border-[#d4a650]/70 bg-[#08131c]">
          <img
            src="/assets/ui/satchel_banner.png"
            alt="Raseo's Satchel"
            className="w-full h-full object-cover object-center opacity-92"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#07111a]/95 via-[#091823]/72 to-[#07111a]/30" />
          <div className="absolute inset-0 px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0d2431]/90 border border-[#5ad9c0]/55 font-pixel text-[8px] uppercase tracking-widest text-[#8ef7e0]">
                <Sparkles className="w-3 h-3 text-[#ffe184]" />
                Adventurer&apos;s Camp Menu
              </div>
              <h2 className="font-pixel text-base sm:text-xl text-[#ffe7a3] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] truncate">
                RASEO&apos;S SATCHEL
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-pixel">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#142a38]/90 border border-[#e3b760]/60 text-[#ffe38a]">
                  <Coins className="w-3 h-3" />
                  {save.gold}g
                </span>
                <span className="px-2 py-0.5 rounded bg-[#122634]/90 border border-[#5bc7e8]/45 text-[#bfeaff]">
                  LV.{save.level}
                </span>
                <span className="hidden sm:inline px-2 py-0.5 rounded bg-[#122634]/90 border border-[#5ae0b5]/45 text-[#9effde]">
                  {stats.normalHitCount}-HIT COMBO
                </span>
              </div>
            </div>

            <button
              onClick={() => gameStore.openModal(null)}
              className="self-start p-2 rounded-xl bg-[#0e202d]/90 border-2 border-[#d4a650]/75 text-[#ffe8b0] hover:bg-[#193549] hover:border-[#fff0b3] transition shadow-lg"
              aria-label="Close Satchel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* === MAIN SPLIT-PANE SEA OF STARS MENU BODY === */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* LEFT RAIL: HERO STATUS CARD + GOLDEN-CURSOR NAVIGATION */}
          <aside className="shrink-0 md:w-[248px] bg-gradient-to-b from-[#0f2230] to-[#09151f] border-b md:border-b-0 md:border-r-2 border-[#c89c4e]/45 p-3 flex flex-col gap-3">
            {/* Hero Medallion & Bars Card */}
            <div className="rounded-xl border border-[#d6ab5a]/55 bg-[#0a1721]/90 p-2.5 shadow-inner space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="relative w-12 h-12 rounded-full border-2 border-[#f2c86b] bg-gradient-to-b from-[#1a3345] to-[#0b1620] overflow-hidden shrink-0 shadow-[0_0_12px_rgba(242,200,107,0.28)]">
                  <img
                    src="/assets/sprites/npcs/raseo.png"
                    alt="Raseo"
                    className="w-11 h-auto pixelated object-top translate-y-[15px] scale-[1.42] mx-auto"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-pixel text-xs text-[#ffe8a6]">RASEO</span>
                    <span className="font-pixel text-[8px] text-[#7ef2d4]">LV.{save.level}</span>
                  </div>
                  {/* HP Mini Bar */}
                  <div className="mt-1 space-y-1">
                    <div className="h-2 rounded-full bg-[#1a0d12] border border-[#e3b760]/45 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#b81d2b] to-[#ff6675]"
                        style={{ width: `${hpPct}%` }}
                      />
                    </div>
                    <div className="flex justify-between font-pixel text-[7px] text-[#ffc4ca]">
                      <span>HP</span>
                      <span>
                        {Math.ceil(hud.hp)}/{stats.maxHp}
                      </span>
                    </div>
                    {/* MP Mini Bar */}
                    <div className="h-2 rounded-full bg-[#0a1426] border border-[#5cb8ff]/45 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#1e5bc6] to-[#63c8ff]"
                        style={{ width: `${mpPct}%` }}
                      />
                    </div>
                    <div className="flex justify-between font-pixel text-[7px] text-[#b8e4ff]">
                      <span>MP</span>
                      <span>
                        {Math.floor(hud.mp)}/{stats.maxMp}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Compact EXP Progress Track */}
              <div className="space-y-0.5">
                <div className="flex justify-between font-pixel text-[7px] text-[#98bcc9]">
                  <span>EXP</span>
                  <span>
                    {save.exp}/{expNeeded}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[#071017] border border-[#3a6878]/50 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#38b878] to-[#ffe478]"
                    style={{ width: `${expPct}%` }}
                  />
                </div>
              </div>

              {/* Live Stat Readout Grid */}
              <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#c89c4e]/25 font-pixel text-[8px]">
                <div className="flex items-center justify-between px-1.5 py-1 rounded bg-[#0e202c]/85 text-[#ffd894]">
                  <span className="text-[#8cb2bf]">ATT</span>
                  <span>{stats.att}</span>
                </div>
                <div className="flex items-center justify-between px-1.5 py-1 rounded bg-[#0e202c]/85 text-[#9ee8ff]">
                  <span className="text-[#8cb2bf]">DEF</span>
                  <span>{stats.def}</span>
                </div>
                <div className="flex items-center justify-between px-1.5 py-1 rounded bg-[#0e202c]/85 text-[#8affda]">
                  <span className="text-[#8cb2bf]">SPD</span>
                  <span>{stats.spd}</span>
                </div>
                <div className="flex items-center justify-between px-1.5 py-1 rounded bg-[#0e202c]/85 text-[#e6baff]">
                  <span className="text-[#8cb2bf]">CRIT</span>
                  <span>{Math.round(stats.critChance * 100)}%</span>
                </div>
              </div>
            </div>

            {/* Sea of Stars Ribbon Navigation Tabs */}
            <nav className="grid grid-cols-2 md:grid-cols-1 gap-1.5">
              {navItems.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id)}
                    className={`relative px-3 py-2 rounded-xl border-2 flex items-center justify-between gap-2 transition-all ${
                      active
                        ? 'bg-gradient-to-r from-[#1d4557] via-[#173645] to-[#122a38] border-[#f5cc6c] text-[#fff1bc] shadow-[0_0_14px_rgba(245,204,108,0.28)]'
                        : 'bg-[#0b1822]/75 border-[#2d4e5e]/55 text-[#9ec0cc] hover:border-[#7daab8] hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-pixel text-[9px] sm:text-[10px]">
                      <span className={active ? 'text-[#ffe082]' : 'text-[#6ba2b3]'}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span
                        className={`px-1.5 py-0.5 rounded font-pixel text-[8px] ${
                          active
                            ? 'bg-[#f5cc6c]/20 text-[#ffe699]'
                            : 'bg-black/35 text-[#88aab8]'
                        }`}
                      >
                        {item.count}
                      </span>
                      {active && <ChevronRight className="w-3.5 h-3.5 text-[#ffe082] hidden md:block" />}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Quick Unspent Points Hint */}
            <div className="hidden md:flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#09141d]/90 border border-[#325766]/50 font-pixel text-[7px] text-[#98bcc9] mt-auto">
              <span>AP {save.ap}</span>
              <span>·</span>
              <span>SP {save.sp}</span>
              <span>·</span>
              <span className="text-[#d4a6ff]">TP {save.tp ?? 0}</span>
            </div>
          </aside>

          {/* === RIGHT WORKSPACE: ACTIVE SECTION CONTENT === */}
          <main className="flex-1 min-h-0 overflow-y-auto rpg-scroll p-3 sm:p-4 space-y-3.5 bg-[#09141d]/65">
            {tab === 'gear' && (
              <>
                {/* 4 Ornate Equipped Slots */}
                <div>
                  <div className="font-pixel text-[9px] uppercase tracking-wider text-[#8cebd4] mb-2 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[#ffe082]" />
                    Equipped Gear
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['weapon', 'helmet', 'armor', 'accessory'] as GearSlot[]).map((slot) => {
                      const id = save.equippedGear[slot];
                      const g = id ? GEAR_BY_ID[id] : null;
                      return (
                        <div
                          key={slot}
                          className={`rounded-xl border-2 p-2.5 flex flex-col justify-between min-h-[76px] transition ${
                            g
                              ? 'bg-gradient-to-b from-[#152d3d] to-[#0d1e2b] border-[#e3b760]/80 shadow-[0_0_12px_rgba(227,183,96,0.16)]'
                              : 'bg-[#0b1822]/85 border-[#2c4b5c]/60'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-pixel text-[7px] uppercase text-[#88b3c2]">
                              {SLOT_META[slot].label}
                            </span>
                            <span className="px-1 py-0.5 rounded bg-black/40 font-pixel text-[6px] text-[#ffe184]">
                              {SLOT_META[slot].badge}
                            </span>
                          </div>
                          <div className="font-ui text-xs font-extrabold text-[#fff0bf] truncate mt-1">
                            {g ? g.name : '— Empty —'}
                          </div>
                          <div className="font-ui text-[10px] text-[#7df2c8] truncate">
                            {g
                              ? Object.entries(g.bonuses)
                                  .slice(0, 2)
                                  .map(
                                    ([k, v]) =>
                                      `+${k === 'crit' ? Math.round((v ?? 0) * 100) + '%' : v} ${k.toUpperCase()}`
                                  )
                                  .join(' · ')
                              : 'Forge at Garrick'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Armory Inventory */}
                <div className="space-y-2">
                  <div className="font-pixel text-[9px] uppercase tracking-wider text-[#9ec4d1]">
                    Forged Armory ({save.ownedGear.length})
                  </div>
                  {save.ownedGear.length === 0 ? (
                    <div className="rounded-xl border border-[#2d4e5e]/60 bg-[#0d1d29]/80 p-5 text-center font-ui text-xs text-[#9ec4d1]">
                      No forged equipment yet. Gather timber &amp; ore and visit{' '}
                      <b className="text-[#ffe28a]">Garrick&apos;s Blacksmith</b>!
                    </div>
                  ) : (
                    save.ownedGear.map((gid) => {
                      const g = GEAR_BY_ID[gid];
                      if (!g) return null;
                      const equipped = save.equippedGear[g.slot] === gid;
                      return (
                        <div
                          key={gid}
                          className={`rounded-xl border-2 p-3 flex items-center justify-between gap-3 transition ${
                            equipped
                              ? 'bg-[#132c3b]/95 border-[#f2c86b]'
                              : 'bg-[#0c1b26]/90 border-[#2e5263]/65 hover:border-[#6da0b3]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-ui text-xs sm:text-sm font-extrabold text-[#f5f7f8] flex flex-wrap items-center gap-1.5">
                              <span>{g.name}</span>
                              <span className="px-1.5 py-0.5 rounded bg-[#08131c] border border-[#d6ab5a]/45 font-pixel text-[7px] text-[#ffe184] uppercase">
                                {g.slot} · T{g.tier}
                              </span>
                            </div>
                            <div className="font-ui text-[11px] text-[#78f0c8] mt-0.5">
                              {Object.entries(g.bonuses)
                                .map(
                                  ([k, v]) =>
                                    `+${k === 'crit' ? Math.round((v ?? 0) * 100) + '%' : v} ${k.toUpperCase()}`
                                )
                                .join(' · ')}
                            </div>
                          </div>
                          <button
                            onClick={() => gameStore.equipGear(gid)}
                            className={`px-3.5 py-1.5 rounded-lg font-pixel text-[9px] border-2 transition shrink-0 ${
                              equipped
                                ? 'bg-amber-600/80 border-[#ffe184] text-white'
                                : 'bg-[#153142] border-[#6bb2c7] text-[#dff7ff] hover:bg-[#1d455c]'
                            }`}
                          >
                            {equipped ? 'Equipped' : 'Equip'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}

            {tab === 'skills' && (
              <div className="space-y-3">
                <div className="font-ui text-xs text-[#b5d4de]">
                  Assign up to <b className="text-[#ffe184]">4 learned techniques</b> into your combat bar (keys 1–4).
                </div>

                {/* Active 4 Technique Slots */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[0, 1, 2, 3].map((slot) => {
                    const sid = save.equippedSkills[slot];
                    const def = sid ? SKILL_BY_ID[sid] : null;
                    return (
                      <div
                        key={slot}
                        className={`rounded-xl border-2 p-2 flex flex-col items-center text-center ${
                          def
                            ? 'bg-[#132b3a] border-[#e3b760]/75'
                            : 'bg-[#0b1822]/80 border-[#2b4b5c]/55'
                        }`}
                      >
                        <div className="font-pixel text-[8px] text-[#ffe184] mb-1">SLOT {slot + 1}</div>
                        {def ? (
                          <img
                            src={`/assets/ui/skill_${def.id}.png`}
                            alt={def.name}
                            className="w-11 h-11 rounded-lg object-cover pixelated border border-[#f5d07a]/55 mb-1"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-lg bg-[#071119] border border-[#2d4f5e]/50 flex items-center justify-center text-xs text-[#5d8291] mb-1">
                            —
                          </div>
                        )}
                        <div className="font-ui text-[11px] font-bold text-[#f0f6f8] truncate w-full">
                          {def ? def.name : 'Empty'}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Learned Techniques List */}
                <div className="space-y-2">
                  {learnedSkills.map((s) => {
                    const rank = save.skillRanks[s.id] ?? 0;
                    const equippedIdx = save.equippedSkills.indexOf(s.id);
                    return (
                      <div
                        key={s.id}
                        className="rounded-xl border border-[#345c6e]/70 bg-[#0d1f2c]/90 p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={`/assets/ui/skill_${s.id}.png`}
                            alt={s.name}
                            className="w-11 h-11 rounded-lg object-cover pixelated border border-[#d6ab5a]/50 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-ui text-xs sm:text-sm font-extrabold text-[#f5f8fa] flex flex-wrap items-center gap-1.5">
                              <span>{s.name}</span>
                              <span className="inline-flex items-center gap-0.5">
                                {[1, 2, 3].map((p) => (
                                  <Star
                                    key={p}
                                    className={`w-3 h-3 ${
                                      rank >= p ? 'text-[#ffe184] fill-[#ffe184]' : 'text-[#395b6b]'
                                    }`}
                                  />
                                ))}
                              </span>
                            </div>
                            <div className="font-ui text-[11px] text-[#9ec4d1]">
                              <span className="text-[#78d2ff]">{s.mpCost} MP</span> · {s.cooldown}s CD
                              {rank >= 3 && (
                                <span className="text-[#ffe184]"> · ★ {s.comboName}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {[0, 1, 2, 3].map((slot) => (
                            <button
                              key={slot}
                              onClick={() =>
                                gameStore.equipSkillToSlot(
                                  equippedIdx === slot ? null : (s.id as SkillId),
                                  slot
                                )
                              }
                              className={`w-8 h-8 rounded-lg font-pixel text-[10px] border-2 transition ${
                                equippedIdx === slot
                                  ? 'bg-[#1f7a5c] border-[#7ef2c8] text-white shadow-[0_0_8px_rgba(126,242,200,0.45)]'
                                  : 'bg-[#09151e] border-[#335869] text-[#a5c7d4] hover:border-[#f2c86b] hover:text-white'
                              }`}
                            >
                              {slot + 1}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'pets' && (
              <div className="space-y-2.5">
                <div className="font-ui text-xs text-[#b5d4de]">
                  Active Familiar Companions: <b className="text-[#8ef7e0]">{save.activePets.length}/2</b> — Swap anytime or adopt more at{' '}
                  <b className="text-[#ffe184]">Irin&apos;s Sanctuary</b>.
                </div>
                {save.unlockedPets.length === 0 ? (
                  <div className="rounded-xl border border-[#2d4e5e]/60 bg-[#0d1d29]/80 p-5 text-center font-ui text-xs text-[#9ec4d1]">
                    No familiars adopted yet. Clear Barrier 1 of Mossveil Ruins or visit Irin&apos;s Sanctuary!
                  </div>
                ) : (
                  save.unlockedPets.map((pid) => {
                    const pet = PET_BY_ID[pid];
                    const active = save.activePets.includes(pid);
                    return (
                      <div
                        key={pid}
                        className={`rounded-xl border-2 p-2.5 flex items-center justify-between gap-3 transition ${
                          active
                            ? 'bg-[#122e36] border-[#66f0c8]'
                            : 'bg-[#0c1b26]/90 border-[#2e5263]/65'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-xl bg-[#08131c] border border-[#d6ab5a]/50 flex items-center justify-center shrink-0">
                            <img
                              src={`/assets/sprites/pets/icon_${pet.id}.png`}
                              alt={pet.name}
                              className="w-9 h-9 object-contain pixelated"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="font-ui text-xs sm:text-sm font-extrabold text-[#f2f7f8]">
                              {pet.name}{' '}
                              <span className="font-pixel text-[8px] uppercase text-[#7ed6ff]">
                                [{pet.attackType}]
                              </span>
                            </div>
                            <div className="font-ui text-[11px] text-[#9ec4d1]">
                              {pet.skillName ? <b className="text-[#ffe184]">{pet.skillName}: </b> : ''}
                              {pet.skillDescription}
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => gameStore.toggleActivePet(pid)}
                          className={`px-3.5 py-1.5 rounded-lg font-pixel text-[9px] border-2 transition shrink-0 ${
                            active
                              ? 'bg-[#1f7a5c] border-[#7ef2c8] text-white'
                              : 'bg-[#142c3b] border-[#67a9bf] text-[#dcf4ff] hover:border-[#ffe184]'
                          }`}
                        >
                          {active ? 'Active' : 'Deploy'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {tab === 'bag' && (
              <div className="space-y-3">
                {/* 2-Slot Quick Potion Shortcut Belt (Q & R) */}
                <div className="rounded-xl border border-[#d6ab5a]/55 bg-[#0e202d]/90 p-3 space-y-2">
                  <div className="font-pixel text-[8px] uppercase text-[#ffe184] flex items-center gap-1.5">
                    <Heart className="w-3 h-3 text-rose-400" />
                    Quick-Belt Potion Shortcuts (Keys Q &amp; R)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {([0, 1] as const).map((slotIdx) => {
                      const assignedId = (save.equippedPotions ?? ['hp_potion', 'mp_potion'])[slotIdx];
                      const def = assignedId ? ITEM_BY_ID[assignedId] : null;
                      const qty = assignedId ? save.inventory[assignedId] ?? 0 : 0;
                      const label = slotIdx === 0 ? 'KEY Q' : 'KEY R';
                      return (
                        <div
                          key={slotIdx}
                          className="rounded-lg bg-[#08131c] border border-[#3a6375]/65 p-2 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {def ? (
                              <img
                                src={`/assets/ui/icon_${def.id}.png`}
                                alt={def.name}
                                className="w-7 h-7 object-contain pixelated shrink-0"
                              />
                            ) : (
                              <div className="w-7 h-7 rounded bg-[#0c1c27] border border-[#2c4c5c] flex items-center justify-center text-[10px] text-[#5f8291] shrink-0">
                                —
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-pixel text-[7px] text-[#ffe184]">{label}</div>
                              <div className="font-ui text-xs font-bold text-[#f0f6f8] truncate">
                                {def ? `${def.name} (×${qty})` : 'Empty Slot'}
                              </div>
                            </div>
                          </div>
                          {def && (
                            <button
                              onClick={() => gameStore.equipPotionToSlot(null, slotIdx)}
                              className="px-2 py-0.5 rounded bg-[#142836] border border-[#4a7485] font-pixel text-[7px] text-[#b4d4e0] hover:text-white shrink-0"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Bag Items List */}
                {ownedItems.length === 0 ? (
                  <div className="rounded-xl border border-[#2d4e5e]/60 bg-[#0d1d29]/80 p-5 text-center font-ui text-xs text-[#9ec4d1]">
                    Your satchel is empty. Gather woodland materials or clear dungeon rooms!
                  </div>
                ) : (
                  <div className="space-y-2">
                    {ownedItems.map(([id, qty]) => {
                      const def = ITEM_BY_ID[id];
                      if (!def) return null;
                      const consumable = Boolean(def.healHp || def.restoreMp);
                      const slots = save.equippedPotions ?? ['hp_potion', 'mp_potion'];
                      const inQ = slots[0] === id;
                      const inR = slots[1] === id;
                      const rarityClass = RARITY_STYLES[def.rarity] ?? RARITY_STYLES.common;

                      return (
                        <div
                          key={id}
                          className={`rounded-xl border bg-[#0d1e2b]/92 p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${rarityClass}`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-lg bg-[#08131c] border border-[#3a6375]/60 flex items-center justify-center shrink-0">
                              {consumable ? (
                                <img
                                  src={`/assets/ui/icon_${def.id}.png`}
                                  alt={def.name}
                                  className="w-7 h-7 object-contain pixelated"
                                />
                              ) : (
                                <span
                                  className="inline-block w-3.5 h-3.5 rounded-full shadow"
                                  style={{ backgroundColor: def.colorHex }}
                                />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="font-ui text-xs sm:text-sm font-extrabold flex items-center gap-2">
                                <span className="truncate">{def.name}</span>
                                <span className="px-1.5 py-0.5 rounded bg-[#08131c] font-pixel text-[9px] text-[#ffe184] shrink-0">
                                  ×{qty}
                                </span>
                              </div>
                              <div className="font-ui text-[11px] text-[#9ac0cd]">
                                {def.description}
                              </div>
                            </div>
                          </div>

                          {consumable && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={() => gameStore.equipPotionToSlot(inQ ? null : id, 0)}
                                className={`px-2.5 py-1.5 rounded-lg font-pixel text-[8px] border transition ${
                                  inQ
                                    ? 'bg-amber-600/85 border-[#ffe184] text-white'
                                    : 'bg-[#09151e] border-[#3d6375] text-[#b8d8e3] hover:border-[#ffe184]'
                                }`}
                              >
                                {inQ ? 'Q ✓' : 'Set Q'}
                              </button>
                              <button
                                onClick={() => gameStore.equipPotionToSlot(inR ? null : id, 1)}
                                className={`px-2.5 py-1.5 rounded-lg font-pixel text-[8px] border transition ${
                                  inR
                                    ? 'bg-sky-600/85 border-sky-300 text-white'
                                    : 'bg-[#09151e] border-[#3d6375] text-[#b8d8e3] hover:border-sky-300'
                                }`}
                              >
                                {inR ? 'R ✓' : 'Set R'}
                              </button>
                              <button
                                onClick={() => gameStore.consumeItem(id)}
                                className="px-3 py-1.5 rounded-lg bg-[#1d7a5c] border border-[#7ef2c8] font-pixel text-[9px] text-white hover:brightness-110 transition"
                              >
                                Use
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </main>
        </div>

        {/* Subtle Sea of Stars Footer Hint Strip */}
        <div className="shrink-0 px-4 py-1.5 bg-[#071018] border-t border-[#c89c4e]/35 flex items-center justify-between font-pixel text-[7px] text-[#7ca4b3]">
          <span className="flex items-center gap-1.5">
            <Wind className="w-3 h-3 text-[#66f0c8]" />
            Dodge CD {stats.dodgeCooldown.toFixed(1)}s · MP Regen {stats.mpRegenPerSec.toFixed(2)}/s
          </span>
          <span>ESC / I TO CLOSE</span>
        </div>
      </div>
    </div>
  );
};
