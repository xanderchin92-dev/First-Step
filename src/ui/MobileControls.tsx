import React, { useRef, useState } from 'react';
import { ITEM_BY_ID } from '../data/items';
import { SKILL_BY_ID } from '../data/skills';
import { inputManager } from '../engine/InputManager';
import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';

function getPotionIconUrl(itemId: string | null): string | null {
  if (!itemId) return null;
  if (itemId === 'hp_potion' || itemId === 'greater_hp_potion' || itemId === 'mp_potion') {
    return `/assets/ui/icon_${itemId}.png`;
  }
  return '/assets/ui/icon_hp_potion.png';
}

/**
 * Full Multi-Touch Mobile & Tablet Controls:
 * - Left: 2 assignable Potion Shortcuts (Q Slot 1 & R Slot 2) positioned directly ABOVE the Virtual Joystick!
 * - Right: 4 pixel-art Skill Buttons + Interact + redesigned pixel-art DODGE & ATK battle medallions.
 */
export const MobileControls: React.FC = () => {
  const { hud, save } = gameStore;
  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const MAX_RADIUS = 40;

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (joyPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    // Anchor gently toward initial thumb touch (within 12px of pad center) for effortless mobile steering
    const offX = Math.max(-12, Math.min(12, e.clientX - cx));
    const offY = Math.max(-12, Math.min(12, e.clientY - cy));
    joyOrigin.current = { x: cx + offX * 0.45, y: cy + offY * 0.45 };
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    e.preventDefault();
    updateJoy(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0 });
    inputManager.setJoystick(0, 0);
  };

  const updateJoy = (clientX: number, clientY: number) => {
    const dx = clientX - joyOrigin.current.x;
    const dy = clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      setKnob({ x: 0, y: 0 });
      inputManager.setJoystick(0, 0);
      return;
    }
    const clamped = Math.min(dist, MAX_RADIUS);
    const ux = dx / dist;
    const uy = dy / dist;
    setKnob({ x: ux * clamped, y: uy * clamped });
    // Send clean normalized direction scaled by crisp tilt magnitude
    const normMag = Math.min(1, dist / (MAX_RADIUS * 0.72));
    inputManager.setJoystick(ux * normMag, uy * normMag);
  };

  const potionSlots = save.equippedPotions ?? ['hp_potion', 'mp_potion'];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex items-end justify-between px-3 pb-1">
      {/* Left: 2 Assignable Potion Shortcuts (Q & R) ABOVE Multi-touch Analog Joystick */}
      <div className="pointer-events-auto flex flex-col items-start gap-2.5 touch-none">
        <div className="flex items-center gap-2 pl-1">
          {([0, 1] as const).map((slotIdx) => {
            const itemId = potionSlots[slotIdx] ?? null;
            const qty = itemId ? save.inventory[itemId] ?? 0 : 0;
            const isMp = itemId === 'mp_potion';
            const iconUrl = getPotionIconUrl(itemId);
            const keyLabel = slotIdx === 0 ? 'Q' : 'R';
            const itemName = itemId ? ITEM_BY_ID[itemId]?.name ?? itemId : 'Empty';

            return (
              <button
                key={slotIdx}
                title={`${keyLabel}: ${itemName}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  eventBus.emit('player:usePotion', slotIdx);
                }}
                className={`relative w-12 h-12 rounded-xl bg-[#1e1510]/88 border-2 flex flex-col items-center justify-center active:scale-95 shadow-md ${
                  !itemId || qty <= 0
                    ? 'border-[#8f7149]/45 opacity-65'
                    : isMp
                      ? 'border-sky-400/85'
                      : 'border-rose-400/85'
                }`}
              >
                <span className="absolute top-0.5 left-1 font-pixel text-[8px] text-sun-300 drop-shadow">
                  {keyLabel}
                </span>
                {iconUrl ? (
                  <img
                    src={iconUrl}
                    alt={itemName}
                    className="w-7 h-7 object-contain pixelated pointer-events-none"
                  />
                ) : (
                  <span className="font-pixel text-[9px] text-parchment-300/40">—</span>
                )}
                <span
                  className={`font-pixel text-[8px] leading-none -mt-0.5 ${
                    isMp ? 'text-sky-200' : 'text-parchment-100'
                  }`}
                >
                  {itemId ? `×${qty}` : 'EMPTY'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Virtual Joystick */}
        <div
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          onLostPointerCapture={handleJoyUp}
          className="relative w-28 h-28 rounded-full bg-[#1a130e]/55 border-2 border-[#c99d56]/60 backdrop-blur-[2px] flex items-center justify-center touch-none select-none"
        >
          <div className="w-10 h-10 rounded-full border border-[#c99d56]/25" />
          <div
            className="absolute w-12 h-12 rounded-full bg-gradient-to-b from-[#d9ae62] to-[#8a642a] border-2 border-[#fff0c2] shadow-lg"
            style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
          />
        </div>
      </div>

      {/* Right: 4 Pixel-Art Skill Slots + Interact + Redesigned DODGE & ATK Battle Medallions */}
      <div className="pointer-events-auto flex flex-col items-end gap-2 touch-none">
        {/* Top Row: 4 Equipped Skill Buttons */}
        <div className="flex items-center gap-1.5">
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
                className={`relative w-12 h-12 rounded-xl overflow-hidden flex flex-col items-center justify-center active:scale-95 ${
                  combo
                    ? 'bg-amber-500/40 border-2 border-sun-300 shadow-[0_0_12px_rgba(255,220,100,0.75)] animate-pulse'
                    : 'bg-[#221711]/88 border-2 border-[#c99d56]/75'
                }`}
              >
                {def ? (
                  <>
                    <img
                      src={`/assets/ui/skill_${def.id}.png`}
                      alt={def.name}
                      className="w-full h-full object-cover pixelated pointer-events-none"
                    />
                    {combo && (
                      <span className="absolute bottom-0 inset-x-0 bg-amber-600/90 font-pixel text-[6px] text-white text-center leading-tight">
                        COMBO
                      </span>
                    )}
                  </>
                ) : (
                  <span className="font-pixel text-[9px] text-parchment-300/35">{slot + 1}</span>
                )}
                {cd > 0 && !combo && (
                  <div className="absolute inset-0 bg-black/72 flex items-center justify-center font-pixel text-[11px] text-white">
                    {cd.toFixed(1)}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Bottom Row: Rectangular Interact + Redesigned DODGE & ATK Pixel-Art Medallions */}
        <div className="flex items-end gap-2">
          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              eventBus.emit('player:interact');
            }}
            className={`h-11 min-w-[96px] max-w-[136px] px-2.5 rounded-xl font-pixel text-[9px] border-2 flex items-center justify-center active:scale-95 transition shadow-md ${
              hud.nearbyInteractable
                ? 'bg-gradient-to-b from-[#d18a28] to-[#8f5614] border-sun-300 text-white shadow-[0_0_14px_rgba(255,208,90,0.55)]'
                : 'bg-[#241a14]/82 border-[#8f7149]/60 text-parchment-300/70'
            }`}
          >
            <span className="truncate">
              {hud.nearbyInteractable
                ? `E · ${hud.nearbyInteractable.label.split(' ')[0]}`
                : 'INTERACT'}
            </span>
          </button>

          {/* Redesigned Wind-Step DODGE Medallion */}
          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              eventBus.emit('player:dodge');
            }}
            aria-label="Dodge"
            className="relative w-14 h-14 rounded-full bg-gradient-to-b from-[#1e5c4a] via-[#144236] to-[#0d2b24] border-2 border-[#7ef2c8] shadow-[0_0_14px_rgba(78,242,200,0.35),inset_0_2px_4px_rgba(200,255,240,0.35)] flex items-center justify-center active:scale-95 overflow-hidden"
          >
            <img
              src="/assets/ui/icon_dodge.png"
              alt="Dodge"
              className="w-11 h-11 object-contain pixelated pointer-events-none"
            />
            <span className="absolute bottom-0.5 inset-x-0 text-center font-pixel text-[7px] text-[#d6fff0] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              DODGE
            </span>
            {hud.dodgeCooldown > 0 && (
              <div className="absolute inset-0 bg-black/76 rounded-full flex items-center justify-center font-pixel text-xs text-white">
                {hud.dodgeCooldown.toFixed(1)}
              </div>
            )}
          </button>

          {/* Redesigned Heroic Sword ATK Medallion */}
          <button
            onPointerDown={(e) => {
              e.stopPropagation();
              eventBus.emit('player:attack');
            }}
            aria-label="Attack"
            className="relative w-16 h-16 rounded-full bg-gradient-to-b from-[#9c3228] via-[#6e1f1b] to-[#3f1111] border-[2.5px] border-[#ffd07a] shadow-[0_0_16px_rgba(255,152,72,0.42),inset_0_2px_5px_rgba(255,232,175,0.4)] flex items-center justify-center active:scale-95 overflow-hidden"
          >
            <img
              src="/assets/ui/icon_atk.png"
              alt="Attack"
              className="w-[52px] h-[52px] object-contain pixelated pointer-events-none"
            />
            <span className="absolute bottom-0.5 inset-x-0 text-center font-pixel text-[7px] text-[#fff0c2] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              ATK
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
