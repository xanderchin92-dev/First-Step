import React, { useState } from 'react';
import { X } from 'lucide-react';
import { GEAR_BY_ID } from '../data/gear';
import { ITEM_BY_ID } from '../data/items';
import { PET_BY_ID } from '../data/pets';
import { SKILL_BY_ID, SKILLS } from '../data/skills';
import { GearSlot, SkillId } from '../data/types';
import { gameStore } from '../state/GameStore';

type Tab = 'gear' | 'skills' | 'pets' | 'bag';

export const SatchelModal: React.FC = () => {
  const [tab, setTab] = useState<Tab>('gear');
  const { save } = gameStore;
  const stats = gameStore.getStats();

  const learnedSkills = SKILLS.filter((s) => (save.skillRanks[s.id] ?? 0) > 0);
  const ownedItems = Object.entries(save.inventory).filter(([, qty]) => qty > 0);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-2 sm:p-4">
      <div className="rpg-panel w-full max-w-2xl max-h-[88vh] rounded-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#c99d56]/40">
          <div>
            <h2 className="font-pixel text-sm sm:text-base text-sun-300">Raseo&apos;s Satchel</h2>
            <p className="font-ui text-xs text-parchment-300/80">
              Lv.{save.level} · HP {stats.maxHp} · ATT {stats.att} · MP {stats.maxMp} · SPD {stats.spd} · Dodge CD {stats.dodgeCooldown.toFixed(1)}s
            </p>
          </div>
          <button
            onClick={() => gameStore.openModal(null)}
            className="rpg-btn p-1.5 rounded-lg text-parchment-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-4 gap-1.5 px-3 py-2 bg-black/30 border-b border-[#c99d56]/25">
          {(['gear', 'skills', 'pets', 'bag'] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`py-1.5 rounded-lg font-pixel text-[10px] sm:text-xs uppercase ${
                tab === t
                  ? 'bg-sun-500/30 border border-sun-300 text-sun-300'
                  : 'rpg-subpanel text-parchment-200/75 hover:text-white'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto rpg-scroll p-3 sm:p-4 space-y-3">
          {tab === 'gear' && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['weapon', 'helmet', 'armor', 'accessory'] as GearSlot[]).map((slot) => {
                  const id = save.equippedGear[slot];
                  const g = id ? GEAR_BY_ID[id] : null;
                  return (
                    <div key={slot} className="rpg-subpanel rounded-lg p-2.5 text-center">
                      <div className="font-pixel text-[9px] uppercase text-parchment-300/65 mb-1">
                        {slot}
                      </div>
                      <div className="font-ui text-xs font-extrabold text-sun-300 truncate">
                        {g ? g.name : 'Empty'}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2">
                <div className="font-pixel text-[10px] text-parchment-300/80 uppercase">
                  Owned Gear ({save.ownedGear.length})
                </div>
                {save.ownedGear.length === 0 ? (
                  <div className="rpg-subpanel rounded-lg p-4 text-center font-ui text-xs text-parchment-300/75">
                    No forged gear yet. Visit Garrick&apos;s Blacksmith to craft weapons and armor!
                  </div>
                ) : (
                  save.ownedGear.map((gid) => {
                    const g = GEAR_BY_ID[gid];
                    if (!g) return null;
                    const equipped = save.equippedGear[g.slot] === gid;
                    return (
                      <div
                        key={gid}
                        className="rpg-subpanel rounded-lg p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-ui text-xs sm:text-sm font-extrabold text-parchment-100">
                            {g.name}{' '}
                            <span className="font-pixel text-[9px] text-sun-300 uppercase">
                              [{g.slot}]
                            </span>
                          </div>
                          <div className="font-ui text-[11px] text-emerald-300">
                            {Object.entries(g.bonuses)
                              .map(([k, v]) => `+${k === 'crit' ? Math.round((v ?? 0) * 100) + '%' : v} ${k.toUpperCase()}`)
                              .join(' · ')}
                          </div>
                        </div>
                        <button
                          onClick={() => gameStore.equipGear(gid)}
                          className={`rpg-btn px-3 py-1.5 rounded-lg font-pixel text-[10px] ${
                            equipped ? 'rpg-btn-amber text-white' : 'text-parchment-100'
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
              <div className="font-ui text-xs text-parchment-200/85">
                Assign up to <b>4 active skills</b> learned from Tiffany into your combat slots (1–4).
              </div>

              {/* Active 4 slots */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[0, 1, 2, 3].map((slot) => {
                  const sid = save.equippedSkills[slot];
                  const def = sid ? SKILL_BY_ID[sid] : null;
                  return (
                    <div key={slot} className="rpg-subpanel rounded-lg p-2 text-center">
                      <div className="font-pixel text-[9px] text-sun-300">SLOT {slot + 1}</div>
                      <div className="text-lg my-0.5">{def ? def.iconEmoji : '—'}</div>
                      <div className="font-ui text-xs font-bold text-parchment-100 truncate">
                        {def ? def.name : 'Empty'}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Learned skills list with slot picker */}
              <div className="space-y-2">
                {learnedSkills.map((s) => {
                  const rank = save.skillRanks[s.id] ?? 0;
                  const equippedIdx = save.equippedSkills.indexOf(s.id);
                  return (
                    <div
                      key={s.id}
                      className="rpg-subpanel rounded-lg p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-ui text-xs sm:text-sm font-extrabold text-parchment-100 flex items-center gap-1.5">
                          <span>{s.iconEmoji}</span>
                          <span>{s.name}</span>
                          <span className="font-pixel text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                            Rank {rank}/3
                          </span>
                        </div>
                        <div className="font-ui text-[11px] text-parchment-300/80">
                          {s.mpCost} MP · {s.cooldown}s CD
                          {rank >= 3 && (
                            <span className="text-sun-300"> · Combo: {s.comboName}</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {[0, 1, 2, 3].map((slot) => (
                          <button
                            key={slot}
                            onClick={() =>
                              gameStore.equipSkillToSlot(
                                equippedIdx === slot ? null : (s.id as SkillId),
                                slot
                              )
                            }
                            className={`w-8 h-8 rounded font-pixel text-[10px] border ${
                              equippedIdx === slot
                                ? 'bg-emerald-600 border-emerald-300 text-white'
                                : 'bg-black/40 border-[#c99d56]/40 text-parchment-200 hover:border-sun-300'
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
              <div className="font-ui text-xs text-parchment-200/85">
                Active Familiars: <b>{save.activePets.length}/2</b> — Swap anytime! Adopt more at Irin&apos;s Sanctuary.
              </div>
              {save.unlockedPets.length === 0 ? (
                <div className="rpg-subpanel rounded-lg p-4 text-center font-ui text-xs text-parchment-300/75">
                  No familiars adopted yet. Visit Irin&apos;s Grand Woodland Canopy Tent!
                </div>
              ) : (
                save.unlockedPets.map((pid) => {
                  const pet = PET_BY_ID[pid];
                  const active = save.activePets.includes(pid);
                  return (
                    <div
                      key={pid}
                      className="rpg-subpanel rounded-lg p-2.5 flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-[#14100d]/90 border border-[#c99d56]/40 flex items-center justify-center shrink-0">
                          <img
                            src={`/assets/sprites/pets/icon_${pet.id}.png`}
                            alt={pet.name}
                            className="w-9 h-9 object-contain pixelated"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-ui text-xs sm:text-sm font-extrabold text-parchment-100">
                            {pet.name}{' '}
                            <span className="font-pixel text-[9px] uppercase text-sky-300">
                              [{pet.attackType}]
                            </span>
                          </div>
                          <div className="font-ui text-[11px] text-parchment-300/80">
                            {pet.skillName ? `${pet.skillName}: ` : ''}
                            {pet.skillDescription}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => gameStore.toggleActivePet(pid)}
                        className={`rpg-btn px-3 py-1.5 rounded-lg font-pixel text-[10px] ${
                          active ? 'rpg-btn-emerald text-white' : 'text-parchment-100'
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
            <div className="space-y-2">
              {ownedItems.length === 0 ? (
                <div className="rpg-subpanel rounded-lg p-4 text-center font-ui text-xs text-parchment-300/75">
                  Your bag is empty. Gather woodland materials or defeat monsters in the ruins!
                </div>
              ) : (
                ownedItems.map(([id, qty]) => {
                  const def = ITEM_BY_ID[id];
                  if (!def) return null;
                  const consumable = Boolean(def.healHp || def.restoreMp);
                  return (
                    <div
                      key={id}
                      className="rpg-subpanel rounded-lg p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-ui text-xs sm:text-sm font-extrabold text-parchment-100 flex items-center gap-2">
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: def.colorHex }}
                          />
                          <span>{def.name}</span>
                          <span className="font-pixel text-[10px] text-sun-300">×{qty}</span>
                        </div>
                        <div className="font-ui text-[11px] text-parchment-300/80">
                          {def.description}
                        </div>
                      </div>
                      {consumable && (
                        <button
                          onClick={() => gameStore.consumeItem(id)}
                          className="rpg-btn rpg-btn-emerald px-3 py-1.5 rounded-lg font-pixel text-[10px] text-white shrink-0"
                        >
                          Use
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
