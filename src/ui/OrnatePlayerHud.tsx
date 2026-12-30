import React from 'react';
import { gameStore } from '../state/GameStore';

/**
 * Ornate Antique-Brass Circular Medallion Player Status HUD:
 * - Spiky ornate antique-gold filigree medallion with curved crest horns & dark glossy glass backing
 * - Crisp Raseo pixel portrait (silver-white hair, emerald eyes, teal-and-gold tunic) centered inside circle
 * - Left mini-orb showing Level (LV X); Right mini-orb showing Gold / AP-SP indicator
 * - Hanging diamond-shaped gold pendant ornament below medallion center
 * - Dual sleek horizontal antique-gold bordered bars ending in sharp pointed spear/diamond tips:
 *   Top: glossy crimson-red HP bar with specular sheen
 *   Bottom: glossy royal-blue MP bar with specular sheen
 */
export const OrnatePlayerHud: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { hud, save } = gameStore;
  const stats = gameStore.getStats();

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (hud.mp / Math.max(1, hud.maxMp)) * 100));
  const lowHp = hpPct > 0 && hpPct < 15;
  const hasPoints = save.ap > 0 || save.sp > 0 || (save.tp ?? 0) > 0;

  return (
    <div
      className={`pointer-events-auto relative flex items-center select-none ${
        compact ? 'scale-[0.82] origin-top-left' : ''
      }`}
    >
      {/* === DUAL TAPERED SPEAR-TIPPED HP & MP BARS (anchored cleanly behind/right of medallion) === */}
      <div className="relative z-20 -mr-4 flex items-center justify-center shrink-0">
        {/* Ornate Antique-Gold Filigree Medallion Frame SVG */}
        <svg
          width="78"
          height="84"
          viewBox="0 0 78 84"
          className="drop-shadow-[0_4px_10px_rgba(0,0,0,0.75)] overflow-visible"
        >
          <defs>
            <linearGradient id="brassGold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fff0b3" />
              <stop offset="35%" stopColor="#d9a648" />
              <stop offset="70%" stopColor="#9e6d24" />
              <stop offset="100%" stopColor="#f5cc6c" />
            </linearGradient>
            <radialGradient id="glassBack" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#263847" />
              <stop offset="60%" stopColor="#131d26" />
              <stop offset="100%" stopColor="#090e14" />
            </radialGradient>
          </defs>

          {/* Spiky Ornate Filigree Rays around Medallion */}
          <g fill="url(#brassGold)" stroke="#2b1b0e" strokeWidth="1.2">
            {/* Top curved crest horns */}
            <path d="M39 2 L43 11 L39 9 L35 11 Z" />
            <path d="M23 12 C27 4, 34 3, 36 10 C32 9, 28 11, 26 15 Z" />
            <path d="M55 12 C51 4, 44 3, 42 10 C46 9, 50 11, 52 15 Z" />
            {/* Side filigree spikes */}
            <polygon points="3,39 12,35 12,43" />
            <polygon points="75,39 66,35 66,43" />
            <polygon points="10,20 18,22 14,28" />
            <polygon points="68,20 60,22 64,28" />
            <polygon points="10,58 18,56 14,50" />
            <polygon points="68,58 60,56 64,50" />
          </g>

          {/* Main Circular Antique-Brass Ring */}
          <circle
            cx="39"
            cy="39"
            r="28.5"
            fill="url(#brassGold)"
            stroke="#291a0d"
            strokeWidth="2"
          />
          {/* Recessed Dark Glossy Glass Interior */}
          <circle
            cx="39"
            cy="39"
            r="23.5"
            fill="url(#glassBack)"
            stroke="#4d3418"
            strokeWidth="1.4"
          />

          {/* Hanging Diamond-Shaped Gold Pendant Ornament Below Center */}
          <g stroke="#291a0d" strokeWidth="1.2">
            <polygon points="39,65 45,73 39,82 33,73" fill="url(#brassGold)" />
            <polygon points="39,68.5 42,73 39,77.5 36,73" fill="#5cf2c8" stroke="none" />
          </g>
        </svg>

        {/* Centered Clipped Raseo Pixel Portrait inside the Medallion Glass */}
        <div
          className="absolute top-[15px] left-[15px] w-[48px] h-[48px] rounded-full overflow-hidden flex items-center justify-center bg-[#12202b] shadow-[inset_0_3px_8px_rgba(0,0,0,0.85)]"
          style={{ pointerEvents: 'none' }}
        >
          <img
            src="/assets/sprites/npcs/raseo.png"
            alt="Raseo"
            className="w-[46px] h-auto pixelated object-top translate-y-[16px] scale-[1.45]"
          />
          {/* Glossy curved glass specular highlight */}
          <div className="absolute inset-0 rounded-full bg-gradient-to-b from-white/25 via-transparent to-black/35 pointer-events-none" />
        </div>

        {/* Left Mini-Orb: Player Level (LV X) */}
        <div
          className="absolute -left-2 bottom-2.5 w-8 h-8 rounded-full flex flex-col items-center justify-center border-2 border-[#f2c86b] bg-gradient-to-b from-[#2b2016] to-[#120c08] shadow-[0_2px_6px_rgba(0,0,0,0.8)]"
          title={`Level ${hud.level} · ATT ${stats.att} · SPD ${stats.spd}`}
        >
          <span className="font-pixel text-[6px] text-sun-300 leading-none">LV</span>
          <span className="font-pixel text-[10px] text-white leading-none">{hud.level}</span>
        </div>

        {/* Right Mini-Orb: Gold / AP-SP Status Indicator */}
        <div
          className={`absolute -right-1 bottom-2.5 min-w-[30px] h-7 px-1 rounded-full flex items-center justify-center border-2 ${
            hasPoints
              ? 'border-emerald-300 bg-gradient-to-b from-[#1e5236] to-[#0f291c] animate-pulse'
              : 'border-[#e0b254] bg-gradient-to-b from-[#2e2214] to-[#140e08]'
          } shadow-[0_2px_6px_rgba(0,0,0,0.8)]`}
          title={
            hasPoints
              ? `Unspent: ${save.ap} AP, ${save.sp} SP, ${save.tp ?? 0} TP · ${hud.gold}g`
              : `Gold: ${hud.gold}g`
          }
        >
          <span className="font-pixel text-[8px] text-sun-300 leading-none">
            {hasPoints ? `+${save.ap + save.sp + (save.tp ?? 0)}` : `${hud.gold}g`}
          </span>
        </div>
      </div>

      {/* === DUAL TAPERED SPEAR-TIPPED HP & MP BARS === */}
      <div className="relative z-10 flex flex-col gap-1.5 pl-3 pr-1 py-1">
        {/* Top Bar: Glossy Crimson-Red HP Bar with Spear-Pointed Tip */}
        <div className="relative w-[178px] sm:w-[196px] h-[22px] drop-shadow-[0_3px_6px_rgba(0,0,0,0.75)]">
          {/* Antique-gold spear-tip outer border */}
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#b58230] via-[#ffe699] to-[#c99238]"
            style={{
              clipPath: 'polygon(0 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 0 100%)',
            }}
          />
          {/* Inner dark channel */}
          <div
            className="absolute inset-[2px] bg-[#160b0d] overflow-hidden"
            style={{
              clipPath: 'polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%)',
            }}
          >
            {/* Animated Deep Glossy Crimson Fill */}
            <div
              className={`h-full relative transition-all duration-200 ease-out ${
                lowHp
                  ? 'bg-gradient-to-b from-[#ff5c6c] via-[#d91a2d] to-[#7a0a16] animate-pulse'
                  : 'bg-gradient-to-b from-[#f04f59] via-[#b81d2b] to-[#6e0d17]'
              }`}
              style={{ width: `${hpPct}%` }}
            >
              {/* Horizontal glossy specular sheen */}
              <div className="absolute inset-x-0 top-0 h-[42%] bg-gradient-to-b from-white/40 to-transparent" />
            </div>
          </div>
          {/* Crisp Numeric Readout */}
          <div className="absolute inset-0 flex items-center justify-between pl-4 pr-5 pointer-events-none">
            <span className="font-pixel text-[8px] text-[#ffe8cc] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              HP
            </span>
            <span className="font-pixel text-[9px] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              {Math.ceil(hud.hp)}/{hud.maxHp}
            </span>
          </div>
        </div>

        {/* Bottom Bar: Glossy Royal-Blue MP Bar with Spear-Pointed Tip */}
        <div className="relative w-[156px] sm:w-[172px] h-[19px] drop-shadow-[0_3px_6px_rgba(0,0,0,0.75)]">
          {/* Antique-gold spear-tip outer border */}
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#a67629] via-[#f7dc88] to-[#b88430]"
            style={{
              clipPath: 'polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%)',
            }}
          />
          {/* Inner dark channel */}
          <div
            className="absolute inset-[2px] bg-[#0a101d] overflow-hidden"
            style={{
              clipPath: 'polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%)',
            }}
          >
            {/* Animated Deep Glossy Royal-Blue Fill */}
            <div
              className="h-full relative bg-gradient-to-b from-[#5ca8ff] via-[#2262c7] to-[#103075] transition-all duration-200 ease-out"
              style={{ width: `${mpPct}%` }}
            >
              {/* Horizontal glossy specular sheen */}
              <div className="absolute inset-x-0 top-0 h-[42%] bg-gradient-to-b from-white/40 to-transparent" />
            </div>
          </div>
          {/* Crisp Numeric Readout */}
          <div className="absolute inset-0 flex items-center justify-between pl-4 pr-4 pointer-events-none">
            <span className="font-pixel text-[8px] text-[#d6ecff] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              MP
            </span>
            <span className="font-pixel text-[9px] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              {Math.floor(hud.mp)}/{hud.maxMp}
            </span>
          </div>
        </div>

        {/* Subtle compact Gold & Stats pill tucked beneath MP bar */}
        <div className="flex items-center gap-2 pl-4 font-pixel text-[8px] text-parchment-200/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
          <span className="text-sun-300">{hud.gold}g</span>
          <span>·</span>
          <span>ATT {stats.att}</span>
          <span>·</span>
          <span>SPD {stats.spd}</span>
        </div>
      </div>
    </div>
  );
};
