import React from 'react';
import { Backpack, Compass, Home, Settings, Sparkles } from 'lucide-react';
import { SKILL_BY_ID } from '../data/skills';
import { DUNGEON_BY_ID } from '../data/dungeons';
import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';
import { OrnatePlayerHud } from './OrnatePlayerHud';

export const HudOverlay: React.FC<{ isCompactViewport: boolean }> = ({ isCompactViewport }) => {
  const { hud, save, toasts } = gameStore;
  const stats = gameStore.getStats();

  const hpPct = (hud.hp / Math.max(1, hud.maxHp)) * 100;
  const isLowHp = hud.hp > 0 && hpPct < 15;
  const expPct = Math.max(0, Math.min(100, (hud.exp / Math.max(1, hud.expToNext)) * 100));

  const hpPots =
    (save.inventory.hp_potion ?? 0) + (save.inventory.greater_hp_potion ?? 0);
  const mpPots = save.inventory.mp_potion ?? 0;
  const showingMpOnly = hpPots === 0 && mpPots > 0;

  const handleReturnVillage = () => {
    gameStore.finishDungeonRun('escaped');
    eventBus.emit('scene:returnVillage');
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Low-HP (< 15%) Pulsing Red Screen Edge Vignette */}
      {isLowHp && (
        <div
          className="pointer-events-none fixed inset-0 z-10 animate-pulse"
          style={{
            boxShadow: 'inset 0 0 90px 28px rgba(215, 24, 38, 0.55)',
            background:
              'radial-gradient(circle at center, transparent 58%, rgba(190, 16, 28, 0.32) 100%)',
          }}
        />
      )}

      {/* Top Bar */}
      <div className="relative z-20 flex items-start justify-between p-2 sm:p-3 gap-2">
        {/* On Mobile/Compact viewports, show compact Ornate Player HUD top-left so joystick stays clear */}
        {isCompactViewport ? (
          <OrnatePlayerHud compact />
        ) : (
          <div className="w-[140px]" />
        )}

        {/* Top-Center: Zone / Boss Health Bar */}
        <div className="flex-1 flex flex-col items-center gap-1.5 max-w-md mx-auto">
          {hud.scene === 'dungeon' && hud.dungeonId && (
            <div className="px-3 py-1 rounded-full bg-[#17120e]/85 border border-[#c99d56]/60 font-pixel text-[10px] text-emerald-300 shadow">
              {DUNGEON_BY_ID[hud.dungeonId].name} · Phase {hud.dungeonPhase}/{hud.dungeonTotalPhases}
            </div>
          )}

          {hud.bossAlive && (
            <div className="w-full max-w-[280px] sm:max-w-[340px] rpg-panel rounded-lg px-3 py-1.5">
              <div className="flex justify-between items-center mb-1">
                <span className="font-pixel text-[10px] text-sun-300 truncate">
                  ★ {hud.bossName}
                </span>
                <span className="font-pixel text-[9px] text-parchment-200">
                  {Math.ceil(hud.bossHp)}/{hud.bossMaxHp}
                </span>
              </div>
              <div className="h-2.5 rounded bg-[#140d0a] border border-sun-400/50 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#b82538] via-[#e85d35] to-[#ffb84d] transition-all duration-100"
                  style={{
                    width: `${Math.max(0, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}

          {hud.bannerText && (
            <div className="px-4 py-1.5 rounded-lg bg-[#19120d]/90 border border-sun-400/75 font-pixel text-[10px] sm:text-xs text-sun-300 text-center shadow-lg">
              {hud.bannerText}
            </div>
          )}
        </div>

        {/* Top-Right: Quick Action Buttons */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {hud.scene === 'village' ? (
            <button
              onClick={() => gameStore.openModal('dungeon_select')}
              className="rpg-btn rpg-btn-emerald px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-pixel text-[10px] sm:text-xs text-white"
              title="Open Dungeon Select"
            >
              <Compass className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Dungeons</span>
            </button>
          ) : (
            <button
              onClick={handleReturnVillage}
              className="rpg-btn px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-pixel text-[10px] sm:text-xs text-parchment-100"
              title="Return to Mossveil Village"
            >
              <Home className="w-3.5 h-3.5 text-sun-300" />
              <span className="hidden sm:inline">Village</span>
            </button>
          )}

          <button
            onClick={() => gameStore.openModal('satchel')}
            className="rpg-btn px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-pixel text-[10px] sm:text-xs text-parchment-100"
            title="Satchel [I]"
          >
            <Backpack className="w-3.5 h-3.5 text-sun-300" />
            <span className="hidden sm:inline">Satchel</span>
          </button>

          <button
            onClick={() => gameStore.openModal('settings')}
            className="rpg-btn p-1.5 rounded-lg text-parchment-200"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Toast Stack */}
      <div className="fixed right-3 top-20 z-30 flex flex-col gap-1.5 max-w-[260px]">
        {toasts.map((t) => {
          const border =
            t.tone === 'gold'
              ? 'border-sun-400 text-sun-300'
              : t.tone === 'crimson'
                ? 'border-red-400 text-red-200'
                : t.tone === 'sky'
                  ? 'border-sky-400 text-sky-200'
                  : 'border-emerald-400 text-emerald-200';
          return (
            <div
              key={t.id}
              className={`px-3 py-1.5 rounded-lg bg-[#1a130e]/92 border ${border} font-ui text-xs font-bold shadow-lg`}
            >
              {t.text}
            </div>
          );
        })}
      </div>

      {/* Desktop Bottom Bar: Ornate Circular Medallion + Dual Tapered HP/MP Bars positioned directly LEFT of Skill Bar! */}
      {!isCompactViewport && (
        <div className="relative z-20 flex flex-col items-center pb-3 gap-1">
          <div className="flex items-center justify-center gap-3 px-3">
            {/* Ornate Portrait + Tapered HP & MP Bars directly LEFT of Skill Bar */}
            <OrnatePlayerHud />

            {/* Combat Skill Hotbar */}
            <div className="pointer-events-auto rpg-panel rounded-xl px-3 py-2 flex items-center gap-2">
              {/* Dodge [Space] */}
              <button
                onClick={() => eventBus.emit('player:dodge')}
                className="relative w-12 h-12 rounded-lg rpg-subpanel flex flex-col items-center justify-center hover:border-emerald-300 transition"
                title={`Wind-Step Dodge [Space] (CD: ${stats.dodgeCooldown.toFixed(1)}s)`}
              >
                <span className="font-pixel text-[9px] text-emerald-300">DASH</span>
                <span className="font-pixel text-[8px] text-parchment-300/80">SPC</span>
                {hud.dodgeCooldown > 0 && (
                  <div className="absolute inset-0 bg-black/70 rounded-lg flex items-center justify-center font-pixel text-[11px] text-white">
                    {hud.dodgeCooldown.toFixed(1)}
                  </div>
                )}
              </button>

              <div className="w-px h-8 bg-[#c99d56]/30" />

              {/* 4 Equipped Skill Slots [1-4] */}
              {[0, 1, 2, 3].map((slot) => {
                const skillId = save.equippedSkills[slot];
                const def = skillId ? SKILL_BY_ID[skillId] : null;
                const cd = hud.skillCooldowns[slot] ?? 0;
                const combo = hud.comboReady[slot];
                return (
                  <button
                    key={slot}
                    onClick={() => eventBus.emit('player:skill', slot)}
                    disabled={!def}
                    className={`relative w-14 h-12 rounded-lg flex flex-col items-center justify-center px-1 transition ${
                      combo
                        ? 'bg-amber-500/30 border-2 border-sun-300 shadow-[0_0_12px_rgba(255,220,100,0.65)] animate-pulse'
                        : 'rpg-subpanel hover:border-sun-300'
                    }`}
                    title={def ? `${def.name} (${def.mpCost} MP)` : `Empty Skill Slot ${slot + 1}`}
                  >
                    <span className="absolute top-0.5 left-1 font-pixel text-[8px] text-parchment-300/80">
                      {slot + 1}
                    </span>
                    {def ? (
                      <>
                        <span className="text-base leading-none">{def.iconEmoji}</span>
                        <span className="font-pixel text-[7px] text-parchment-100 truncate w-full text-center mt-0.5">
                          {combo ? 'COMBO!' : def.name.split(' ')[0]}
                        </span>
                      </>
                    ) : (
                      <span className="font-pixel text-[8px] text-parchment-300/35">—</span>
                    )}
                    {cd > 0 && !combo && (
                      <div className="absolute inset-0 bg-black/72 rounded-lg flex items-center justify-center font-pixel text-xs text-white">
                        {cd.toFixed(1)}
                      </div>
                    )}
                    {combo && (
                      <Sparkles className="w-3 h-3 text-sun-300 absolute top-0.5 right-0.5" />
                    )}
                  </button>
                );
              })}

              <div className="w-px h-8 bg-[#c99d56]/30" />

              {/* Quick Potion [Q] */}
              <button
                onClick={() => eventBus.emit('player:usePotion')}
                className={`relative w-12 h-12 rounded-lg rpg-subpanel flex flex-col items-center justify-center transition ${
                  showingMpOnly ? 'hover:border-sky-400 border-sky-400/60' : 'hover:border-red-400'
                }`}
                title={
                  showingMpOnly
                    ? `Use MP Potion [Q] (${mpPots} MP left, 0 HP)`
                    : `Use HP Potion [Q] (${hpPots} HP, ${mpPots} MP)`
                }
              >
                <span className="absolute top-0.5 left-1 font-pixel text-[8px] text-parchment-300/80">
                  Q
                </span>
                <span className="text-base leading-none">{showingMpOnly ? '💧' : '🧪'}</span>
                <span
                  className={`font-pixel text-[8px] ${
                    showingMpOnly ? 'text-sky-300' : 'text-parchment-100'
                  }`}
                >
                  {showingMpOnly ? `MP${mpPots}` : `×${hpPots}`}
                </span>
              </button>
            </div>
          </div>

          <div className="font-pixel text-[9px] text-parchment-200/75 drop-shadow">
            WASD Move · Space Dash · 1–4 Skills · E Interact · Q Potion · I Satchel
          </div>
        </div>
      )}

      {/* Frameless EXP Bar pinned cleanly along the very bottom edge of the screen */}
      <div className="fixed bottom-0 left-0 right-0 h-[5px] bg-[#0c120e]/85 z-30">
        <div
          className="h-full bg-gradient-to-r from-[#38b878] via-[#7ef2a6] to-[#ffe478] transition-all duration-200"
          style={{ width: `${expPct}%` }}
        />
      </div>
    </div>
  );
};
