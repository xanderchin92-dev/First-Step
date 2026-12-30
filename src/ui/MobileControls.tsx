import React, { useRef, useState } from 'react';
import { SKILL_BY_ID } from '../data/skills';
import { inputManager } from '../engine/InputManager';
import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';

/**
 * Full Multi-Touch Mobile & Tablet Controls:
 * - Independent pointer-ID tracking on the virtual joystick so players can
 *   move + dodge or move + cast skills simultaneously.
 * - Rectangular Interact button placed immediately to the LEFT of the Dodge button.
 * - Never overlaps compact HP/MP HUD or the frameless bottom EXP bar.
 */
export const MobileControls: React.FC = () => {
  const { hud, save } = gameStore;
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const MAX_RADIUS = 38;

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0 });
    inputManager.setJoystick(0, 0);
  };

  const updateJoy = (clientX: number, clientY: number) => {
    const dx = clientX - joyOrigin.current.x;
    const dy = clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, MAX_RADIUS);
    const nx = dist > 1 ? (dx / dist) * clamped : 0;
    const ny = dist > 1 ? (dy / dist) * clamped : 0;
    setKnob({ x: nx, y: ny });
    inputManager.setJoystick(nx / MAX_RADIUS, ny / MAX_RADIUS);
  };

  const hpPots =
    (save.inventory.hp_potion ?? 0) + (save.inventory.greater_hp_potion ?? 0);
  const mpPots = save.inventory.mp_potion ?? 0;
  const showingMpOnly = hpPots === 0 && mpPots > 0;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex items-end justify-between px-3 pb-1">
      {/* Left: Multi-touch Analog Joystick */}
      <div
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        className="pointer-events-auto relative w-28 h-28 rounded-full bg-[#1a130e]/55 border-2 border-[#c99d56]/60 backdrop-blur-[2px] flex items-center justify-center touch-none"
      >
        <div className="w-10 h-10 rounded-full border border-[#c99d56]/25" />
        <div
          className="absolute w-12 h-12 rounded-full bg-gradient-to-b from-[#d9ae62] to-[#8a642a] border-2 border-[#fff0c2] shadow-lg"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right: Skills + Rectangular Interact immediately LEFT of Dodge */}
      <div className="pointer-events-auto flex flex-col items-end gap-2 touch-none">
        {/* Top Row: 4 Skill Buttons + Quick Potion */}
        <div className="flex items-center gap-1.5">
          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              eventBus.emit('player:usePotion');
            }}
            className={`w-11 h-11 rounded-lg bg-[#291b14]/85 border flex flex-col items-center justify-center active:scale-95 ${
              showingMpOnly ? 'border-sky-400/80' : 'border-red-400/70'
            }`}
          >
            <span className="text-sm leading-none">{showingMpOnly ? '💧' : '🧪'}</span>
            <span
              className={`font-pixel text-[8px] ${
                showingMpOnly ? 'text-sky-300' : 'text-parchment-100'
              }`}
            >
              {showingMpOnly ? `MP${mpPots}` : `×${hpPots}`}
            </span>
          </button>

          {[0, 1, 2, 3].map((slot) => {
            const skillId = save.equippedSkills[slot];
            const def = skillId ? SKILL_BY_ID[skillId] : null;
            const cd = hud.skillCooldowns[slot] ?? 0;
            const combo = hud.comboReady[slot];
            return (
              <button
                key={slot}
                disabled={!def}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  eventBus.emit('player:skill', slot);
                }}
                className={`relative w-12 h-12 rounded-xl flex flex-col items-center justify-center active:scale-95 ${
                  combo
                    ? 'bg-amber-500/40 border-2 border-sun-300 shadow-[0_0_12px_rgba(255,220,100,0.7)] animate-pulse'
                    : 'bg-[#221711]/85 border-2 border-[#c99d56]/75'
                }`}
              >
                {def ? (
                  <>
                    <span className="text-base leading-none">{def.iconEmoji}</span>
                    <span className="font-pixel text-[7px] text-parchment-100 truncate w-11 text-center">
                      {combo ? 'COMBO' : def.name.split(' ')[0]}
                    </span>
                  </>
                ) : (
                  <span className="font-pixel text-[9px] text-parchment-300/35">{slot + 1}</span>
                )}
                {cd > 0 && !combo && (
                  <div className="absolute inset-0 bg-black/72 rounded-xl flex items-center justify-center font-pixel text-[11px] text-white">
                    {cd.toFixed(1)}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Bottom Row: Rectangular Interact Button IMMEDIATELY TO THE LEFT of Dodge + Attack */}
        <div className="flex items-center gap-2">
          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              eventBus.emit('player:interact');
            }}
            className={`h-12 min-w-[104px] max-w-[144px] px-3 rounded-lg font-pixel text-[10px] border-2 flex items-center justify-center active:scale-95 transition ${
              hud.nearbyInteractable
                ? 'bg-gradient-to-b from-[#d18a28] to-[#8f5614] border-sun-300 text-white shadow-[0_0_14px_rgba(255,208,90,0.5)]'
                : 'bg-[#241a14]/80 border-[#8f7149]/60 text-parchment-300/70'
            }`}
          >
            <span className="truncate">
              {hud.nearbyInteractable ? `E · ${hud.nearbyInteractable.label.split(' ')[0]}` : 'INTERACT'}
            </span>
          </button>

          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              eventBus.emit('player:dodge');
            }}
            className="relative w-14 h-12 rounded-xl bg-gradient-to-b from-[#2c7a56] to-[#1b4f38] border-2 border-emerald-300 font-pixel text-[10px] text-white flex items-center justify-center active:scale-95 shadow-lg"
          >
            DODGE
            {hud.dodgeCooldown > 0 && (
              <div className="absolute inset-0 bg-black/72 rounded-xl flex items-center justify-center font-pixel text-xs text-white">
                {hud.dodgeCooldown.toFixed(1)}
              </div>
            )}
          </button>

          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              eventBus.emit('player:attack');
            }}
            className="w-14 h-14 rounded-full bg-gradient-to-b from-[#b84a39] to-[#7a2920] border-2 border-[#ffb38a] font-pixel text-[10px] text-white flex items-center justify-center active:scale-95 shadow-lg"
          >
            ATK
          </button>
        </div>
      </div>
    </div>
  );
};
