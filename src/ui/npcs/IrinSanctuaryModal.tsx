import React from 'react';
import { Heart, X } from 'lucide-react';
import { getEffectivePetCost, PETS } from '../../data/pets';
import { gameStore } from '../../state/GameStore';

export const IrinSanctuaryModal: React.FC = () => {
  const { save } = gameStore;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-4">
      <div className="rpg-panel rpg-modal-panel w-full max-w-2xl rounded-xl flex flex-col overflow-hidden">
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 py-3 border-b border-[#c99d56]/40">
          <div>
            <h2 className="font-pixel text-sm sm:text-base text-sun-300 flex items-center gap-2">
              <Heart className="w-4 h-4 text-emerald-300" />
              Irin&apos;s Familiar Sanctuary
            </h2>
            <p className="font-ui text-xs text-parchment-300/80">
              Bring up to <b className="text-emerald-300">2 Active Pets</b> ({save.activePets.length}/2) · Gold: <b className="text-sun-300">{save.gold}g</b>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pb-2">
          {PETS.map((pet) => {
            const unlocked = save.unlockedPets.includes(pet.id);
            const active = save.activePets.includes(pet.id);
            const isMossPup = pet.id === 'moss_pup';
            const effectiveCost = getEffectivePetCost(pet.id, save.unlockedPets);
            const canAdopt = isMossPup ? save.reachedRuinsPhase2 : save.gold >= effectiveCost;

            return (
              <div
                key={pet.id}
                className={`rpg-subpanel rounded-lg p-3 flex flex-col justify-between gap-2.5 ${
                  active ? 'border-emerald-400/80 bg-emerald-950/25' : ''
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-11 h-11 rounded-lg bg-[#14100d]/90 border border-[#c99d56]/45 flex items-center justify-center shrink-0 overflow-hidden"
                        style={{ boxShadow: `inset 0 0 10px ${pet.accentHex}28` }}
                      >
                        <img
                          src={`/assets/sprites/pets/icon_${pet.id}.png`}
                          alt={pet.name}
                          className="w-10 h-10 object-contain pixelated"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="font-ui text-sm font-extrabold text-parchment-100 truncate">
                          {pet.name}
                        </div>
                        <span className="inline-block font-pixel text-[8px] uppercase px-1.5 py-0.5 rounded bg-black/50 text-sky-300">
                          {pet.attackType}
                        </span>
                      </div>
                    </div>
                  </div>

                  <p className="font-ui text-xs text-parchment-200/85 leading-snug">
                    {pet.skillName ? (
                      <>
                        <b className="text-sun-300">{pet.skillName}:</b> {pet.skillDescription}
                      </>
                    ) : (
                      pet.skillDescription
                    )}
                  </p>

                  {isMossPup && !unlocked && (
                    <div className="font-pixel text-[9px] text-emerald-300">
                      {save.reachedRuinsPhase2
                        ? '★ Ruins Phase 2 Reached — Claim FREE!'
                        : `Unlock: ${pet.freeUnlockCondition}`}
                    </div>
                  )}
                </div>

                {unlocked ? (
                  <button
                    onClick={() => gameStore.toggleActivePet(pet.id)}
                    className={`rpg-btn w-full py-1.5 rounded-lg font-pixel text-[10px] ${
                      active ? 'rpg-btn-emerald text-white' : 'text-parchment-100'
                    }`}
                  >
                    {active ? 'Active Companion ✓' : 'Deploy Pet'}
                  </button>
                ) : (
                  <button
                    disabled={!canAdopt}
                    onClick={() => gameStore.adoptPet(pet.id)}
                    className="rpg-btn rpg-btn-amber w-full py-1.5 rounded-lg font-pixel text-[10px] text-white"
                  >
                    {isMossPup ? 'Adopt FREE' : `Adopt (${effectiveCost}g)`}
                  </button>
                )}
              </div>
            );
          })}
          </div>
        </div>
      </div>
    </div>
  );
};
