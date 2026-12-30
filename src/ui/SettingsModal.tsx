import React, { useState } from 'react';
import { RotateCcw, Save, Swords, Volume2, X } from 'lucide-react';
import { gameStore } from '../state/GameStore';

export const SettingsModal: React.FC = () => {
  const { settings } = gameStore.save;
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3">
      <div className="rpg-panel w-full max-w-md rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#c99d56]/40">
          <h2 className="font-pixel text-sm text-sun-300">Settings & Save Data</h2>
          <button
            onClick={() => gameStore.openModal(null)}
            className="rpg-btn p-1.5 rounded-lg text-parchment-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="rpg-subpanel rounded-lg p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-ui text-xs font-bold flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-sun-300" />
                Master Volume ({Math.round(settings.masterVolume * 100)}%)
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) =>
                  gameStore.updateSettings({ masterVolume: Number(e.target.value) })
                }
                className="w-32 accent-amber-400"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="font-ui text-xs font-bold">Combat & UI SFX</span>
              <button
                onClick={() => gameStore.updateSettings({ sfxEnabled: !settings.sfxEnabled })}
                className={`rpg-btn px-3 py-1 rounded font-pixel text-[10px] ${
                  settings.sfxEnabled ? 'rpg-btn-emerald text-white' : 'text-parchment-300'
                }`}
              >
                {settings.sfxEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-ui text-xs font-bold">Ambient 16-Bit Music</span>
              <button
                onClick={() =>
                  gameStore.updateSettings({ musicEnabled: !settings.musicEnabled })
                }
                className={`rpg-btn px-3 py-1 rounded font-pixel text-[10px] ${
                  settings.musicEnabled ? 'rpg-btn-emerald text-white' : 'text-parchment-300'
                }`}
              >
                {settings.musicEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="border-t border-[#c99d56]/25 pt-3 flex items-center justify-between gap-2">
              <div>
                <span className="font-ui text-xs font-bold flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5 text-sun-300" />
                  Auto-Attack
                </span>
                <p className="font-ui text-[10px] text-parchment-300/75">
                  Automatically swing sword when near enemies
                </p>
              </div>
              <button
                onClick={() =>
                  gameStore.updateSettings({ autoAttack: !settings.autoAttack })
                }
                className={`rpg-btn px-3 py-1 rounded font-pixel text-[10px] shrink-0 ${
                  settings.autoAttack ? 'rpg-btn-emerald text-white' : 'text-parchment-300'
                }`}
              >
                {settings.autoAttack ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <button
              onClick={() => {
                gameStore.commitSave();
                gameStore.pushToast('Progress saved to localStorage!', 'emerald');
              }}
              className="rpg-btn rpg-btn-emerald w-full py-2 rounded-lg font-pixel text-xs text-white flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" />
              Save Progress Now
            </button>

            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="rpg-btn w-full py-2 rounded-lg font-pixel text-xs text-red-300 border-red-400/60 flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Reset All Save Data
              </button>
            ) : (
              <div className="rpg-subpanel rounded-lg p-3 border-red-500/60 space-y-2">
                <p className="font-ui text-xs text-red-200 text-center">
                  Permanently wipe level, skills, pets, gear, and quests?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="rpg-btn py-1.5 rounded font-pixel text-[10px]"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      gameStore.resetAllProgress();
                      setConfirmReset(false);
                    }}
                    className="bg-red-700 hover:bg-red-600 border-2 border-red-300 py-1.5 rounded font-pixel text-[10px] text-white"
                  >
                    Confirm Wipe
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
