import React, { useMemo, useState } from 'react';
import {
  Crosshair,
  Crown,
  Flame,
  Heart,
  Lock,
  RotateCcw,
  Shield,
  ShieldPlus,
  Skull,
  Sparkles,
  Swords,
  Wind,
  Zap,
} from 'lucide-react';
import { getTalentUnlockStatus, TALENT_BY_ID, TALENTS } from '../data/talents';
import { TalentDefinition, TalentId } from '../data/types';
import { gameStore } from '../state/GameStore';

const TREE_W = 360;
const TREE_H = 560;
const COL_X = [56, 138, 222, 304]; // 4 columns
// Row 6 = top capstone, Row 0 = bottom foundation
const rowToY = (row: number): number => 502 - row * 72;

function renderTalentIcon(iconKey: string, className = 'w-6 h-6'): React.ReactNode {
  switch (iconKey) {
    case 'swords':
      return <Swords className={className} />;
    case 'twin_slash':
      return (
        <div className="relative flex items-center justify-center">
          <Swords className={className} />
          <span className="absolute -bottom-1 -right-1 font-pixel text-[7px] text-amber-200 bg-black/80 px-0.5 rounded">
            ×2
          </span>
        </div>
      );
    case 'capstone':
      return (
        <div className="relative flex items-center justify-center">
          <Crown className={className} />
          <span className="absolute -bottom-1 -right-1 font-pixel text-[7px] text-yellow-200 bg-black/80 px-0.5 rounded">
            ×3
          </span>
        </div>
      );
    case 'shield':
      return <Shield className={className} />;
    case 'shield_plus':
      return <ShieldPlus className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'wind':
      return <Wind className={className} />;
    case 'double_wind':
      return (
        <div className="relative flex items-center justify-center">
          <Wind className={className} />
          <span className="absolute -bottom-1 -right-1 font-pixel text-[7px] text-emerald-200 bg-black/80 px-0.5 rounded">
            ×2
          </span>
        </div>
      );
    case 'flame':
      return <Flame className={className} />;
    case 'zap':
    case 'tempo':
      return <Zap className={className} />;
    case 'heart':
      return <Heart className={className} />;
    case 'crosshair':
    case 'riposte':
      return <Crosshair className={className} />;
    case 'second_wind':
      return <Heart className={className} />;
    case 'skull':
      return <Skull className={className} />;
    case 'crown':
      return <Crown className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

export const SoulTreePanel: React.FC = () => {
  const { save } = gameStore;
  const stats = gameStore.getStats();
  const ranks = save.talentRanks ?? {};
  const availableTp = save.tp ?? 0;

  const [selectedId, setSelectedId] = useState<TalentId>('twin_blade');
  const selectedDef: TalentDefinition = TALENT_BY_ID[selectedId] ?? TALENTS[0];

  const totalSpent = useMemo(
    () => Object.values(ranks).reduce((acc, v) => acc + (Number(v) || 0), 0),
    [ranks]
  );

  const selectedRank = ranks[selectedDef.id] ?? 0;
  const selectedMaxed = selectedRank >= selectedDef.maxRank;
  const selectedStatus = getTalentUnlockStatus(selectedDef, save.level, ranks);
  const canUpgradeSelected = !selectedMaxed && selectedStatus.unlocked && availableTp >= 1;

  const handleNodeClick = (t: TalentDefinition) => {
    if (selectedId === t.id) {
      const rank = ranks[t.id] ?? 0;
      const status = getTalentUnlockStatus(t, save.level, ranks);
      if (rank < t.maxRank && status.unlocked && availableTp >= 1) {
        gameStore.upgradeTalent(t.id);
      }
    } else {
      setSelectedId(t.id);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-3.5 pb-2">
      {/* === LEFT: VERTICAL BOTTOM-TO-TOP SOUL TREE CANVAS === */}
      <div className="relative rounded-xl border-2 border-[#c99d56]/65 bg-[#090807] overflow-hidden shadow-[0_8px_28px_rgba(0,0,0,0.85)] shrink-0 mx-auto w-full max-w-[392px]">
        {/* Atmospheric Generated Soul Tree Backdrop */}
        <img
          src="/assets/ui/soul_tree_bg.png"
          alt=""
          className="absolute inset-0 w-full h-full object-cover opacity-80 pointer-events-none select-none"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse at 50% 48%, rgba(165, 86, 36, 0.20) 0%, rgba(14, 18, 20, 0.55) 62%, rgba(5, 5, 6, 0.92) 100%)',
          }}
        />

        {/* Classic Ornate Metallic-Parchment "SOUL TREE" Top Header Banner */}
        <div className="relative z-10 px-4 py-2 text-center border-b-2 border-[#d4b06a]/80 bg-gradient-to-r from-[#1b1812] via-[#d7d0be] to-[#1b1812] shadow-md">
          <span className="font-pixel text-xs sm:text-sm tracking-[0.22em] text-[#17120c] drop-shadow-[0_1px_0_rgba(255,255,255,0.65)]">
            SOUL TREE
          </span>
        </div>

        {/* Interactive 4×7 Node Grid + Directional SVG Arrows */}
        <div className="relative z-10 flex justify-center py-2">
          <div className="relative" style={{ width: TREE_W, height: TREE_H }}>
            {/* SVG Layer: Central Golden Ascending Spine Arrow + Prerequisite Connectors */}
            <svg
              width={TREE_W}
              height={TREE_H}
              viewBox={`0 0 ${TREE_W} ${TREE_H}`}
              className="absolute inset-0 pointer-events-none"
            >
              <defs>
                <linearGradient id="centralSpineGrad" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#ffaa44" stopOpacity="0.9" />
                  <stop offset="65%" stopColor="#ffe7a8" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0.95" />
                </linearGradient>
                <filter id="spineGlow" x="-40%" y="-10%" width="180%" height="120%">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Central Vertical Glowing Ascending Arrow (Bottom -> Mid-Tree, matching reference!) */}
              <g filter="url(#spineGlow)">
                <line
                  x1={180}
                  y1={542}
                  x2={180}
                  y2={278}
                  stroke="url(#centralSpineGrad)"
                  strokeWidth={3.2}
                  strokeLinecap="round"
                />
                <polygon points="180,266 173,281 187,281" fill="#fff3c4" />
              </g>

              {/* Directional Prerequisite Arrows between Nodes */}
              {TALENTS.map((node) => {
                if (!node.prereq) return null;
                const parent = TALENT_BY_ID[node.prereq.id];
                if (!parent) return null;
                const x1 = COL_X[parent.col];
                const y1 = rowToY(parent.row) - 24;
                const x2 = COL_X[node.col];
                const y2 = rowToY(node.row) + 27;
                const parentRank = ranks[parent.id] ?? 0;
                const nodeRank = ranks[node.id] ?? 0;
                const prereqMet = parentRank >= node.prereq.minRank;

                const strokeCol =
                  nodeRank > 0
                    ? node.frameStyle === 'gold'
                      ? '#ffe078'
                      : '#5ff5e8'
                    : prereqMet
                      ? '#b89458'
                      : '#3d332c';

                const isSameCol = x1 === x2;
                const pathD = isSameCol
                  ? `M ${x1} ${y1} L ${x2} ${y2}`
                  : `M ${x1} ${y1} C ${x1} ${(y1 + y2) * 0.5}, ${x2} ${(y1 + y2) * 0.5}, ${x2} ${y2}`;

                return (
                  <g key={`${parent.id}->${node.id}`}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke={strokeCol}
                      strokeWidth={nodeRank > 0 ? 3 : 2.2}
                      strokeOpacity={nodeRank > 0 ? 0.95 : prereqMet ? 0.72 : 0.45}
                    />
                    {/* Small upward arrowhead at destination node bottom */}
                    <polygon
                      points={`${x2},${y2 - 5} ${x2 - 4.5},${y2 + 3} ${x2 + 4.5},${y2 + 3}`}
                      fill={strokeCol}
                      fillOpacity={nodeRank > 0 ? 0.95 : prereqMet ? 0.75 : 0.5}
                    />
                  </g>
                );
              })}
            </svg>

            {/* Talent Nodes Layer */}
            {TALENTS.map((node) => {
              const cx = COL_X[node.col];
              const cy = rowToY(node.row);
              const rank = ranks[node.id] ?? 0;
              const maxed = rank >= node.maxRank;
              const status = getTalentUnlockStatus(node, save.level, ranks);
              const canUpgrade = !maxed && status.unlocked && availableTp >= 1;
              const isSelected = selectedId === node.id;

              const isGoldFrame = node.frameStyle === 'gold';
              const frameBorder =
                rank > 0
                  ? isGoldFrame
                    ? 'border-[#fff2b8] shadow-[0_0_14px_rgba(255,224,120,0.85),inset_0_0_8px_rgba(255,235,160,0.35)]'
                    : 'border-[#5ef7ec] shadow-[0_0_14px_rgba(82,245,232,0.85),inset_0_0_8px_rgba(94,247,236,0.3)]'
                  : canUpgrade
                    ? 'border-[#d6ab5a] shadow-[0_0_10px_rgba(230,185,95,0.45)]'
                    : 'border-[#3e3730]';

              const bgFill =
                rank > 0
                  ? isGoldFrame
                    ? 'bg-gradient-to-b from-[#3d2d16] via-[#241a0d] to-[#120d07]'
                    : 'bg-gradient-to-b from-[#133338] via-[#0d2024] to-[#081214]'
                  : status.unlocked
                    ? 'bg-gradient-to-b from-[#1d1915] to-[#100d0b]'
                    : 'bg-[#0c0a09]/92';

              return (
                <button
                  key={node.id}
                  onClick={() => handleNodeClick(node)}
                  title={`${node.name} (${rank}/${node.maxRank}) — ${node.perRankSummary}`}
                  style={{ left: cx - 26, top: cy - 26, width: 52, height: 52 }}
                  className={`absolute group rounded-xl border-2 transition-all duration-150 flex items-center justify-center ${frameBorder} ${bgFill} ${
                    isSelected
                      ? 'ring-2 ring-white/90 ring-offset-2 ring-offset-[#0a0908] scale-105 z-20'
                      : 'hover:scale-105 z-10'
                  }`}
                >
                  {/* Subtle scalloped corner ornament dots for invested/keystone nodes */}
                  {(rank > 0 || node.isKeystone) && (
                    <>
                      <span
                        className={`absolute -top-1 -left-1 w-2 h-2 rounded-full ${
                          rank > 0
                            ? isGoldFrame
                              ? 'bg-[#fff2b8]'
                              : 'bg-[#6bfaf0]'
                            : 'bg-[#8a6d3b]'
                        }`}
                      />
                      <span
                        className={`absolute -top-1 -right-1 w-2 h-2 rounded-full ${
                          rank > 0
                            ? isGoldFrame
                              ? 'bg-[#fff2b8]'
                              : 'bg-[#6bfaf0]'
                            : 'bg-[#8a6d3b]'
                        }`}
                      />
                      <span
                        className={`absolute -bottom-1 -left-1 w-2 h-2 rounded-full ${
                          rank > 0
                            ? isGoldFrame
                              ? 'bg-[#fff2b8]'
                              : 'bg-[#6bfaf0]'
                            : 'bg-[#8a6d3b]'
                        }`}
                      />
                      <span
                        className={`absolute -bottom-1 -right-1 w-2 h-2 rounded-full ${
                          rank > 0
                            ? isGoldFrame
                              ? 'bg-[#fff2b8]'
                              : 'bg-[#6bfaf0]'
                            : 'bg-[#8a6d3b]'
                        }`}
                      />
                    </>
                  )}

                  {/* Icon */}
                  <div
                    style={{ color: rank > 0 ? node.accentHex : status.unlocked ? '#d6c6a8' : '#574e45' }}
                    className={`transition ${rank > 0 ? 'drop-shadow-[0_0_6px_rgba(255,255,255,0.45)]' : ''}`}
                  >
                    {renderTalentIcon(node.iconKey, 'w-6 h-6')}
                  </div>

                  {/* Level-gate pill on top-right when locked by player level */}
                  {!status.unlocked && save.level < node.requiredLevel && (
                    <span className="absolute -top-2 -right-2 px-1 py-0.5 rounded bg-[#18120e] border border-[#6e5638] font-pixel text-[6px] text-amber-200/90 leading-none">
                      Lv{node.requiredLevel}
                    </span>
                  )}

                  {/* Rank Counter Pill beneath each Node (matches reference `5/5`, `1/1`, `0/3`) */}
                  <span
                    className={`absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded font-pixel text-[7px] leading-none border whitespace-nowrap ${
                      maxed
                        ? isGoldFrame
                          ? 'bg-[#2a1f0b] border-[#ffe38a] text-[#fff3b8]'
                          : 'bg-[#0b272a] border-[#63f7ed] text-[#a5fff8]'
                        : rank > 0
                          ? 'bg-[#241b0e] border-[#f2c166] text-[#ffe099]'
                          : canUpgrade
                            ? 'bg-[#1a150f] border-[#b88f4c] text-parchment-100'
                            : 'bg-[#0f0d0b] border-[#3d352e] text-parchment-300/55'
                    }`}
                  >
                    {rank}/{node.maxRank}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* === RIGHT: NODE INSPECTOR & BUILD MILESTONES === */}
      <div className="flex-1 flex flex-col gap-3 min-w-0">
        {/* Top TP & Milestones Summary Bar */}
        <div className="rounded-xl bg-[#14100d]/95 border border-[#c99d56]/45 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-md bg-purple-500/20 border border-purple-400/60 font-pixel text-[10px] text-purple-200">
                TP: {availableTp}
              </span>
              <span className="font-pixel text-[9px] text-parchment-300/80">
                Invested: {totalSpent} · Lv.{save.level}
              </span>
            </div>
            <button
              disabled={totalSpent <= 0}
              onClick={() => gameStore.resetTalents()}
              className="px-2.5 py-1 rounded-lg bg-black/45 border border-[#c99d56]/40 hover:border-sun-300 disabled:opacity-40 font-pixel text-[8px] text-parchment-200 flex items-center gap-1 transition"
              title="Refund all spent Talent Points"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Tree
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-lg bg-black/45 border border-[#c99d56]/25 px-2 py-1.5">
              <div className="font-pixel text-[7px] text-parchment-300/70">NORMAL COMBO</div>
              <div className="font-pixel text-[10px] text-amber-300 mt-0.5">
                {stats.normalHitCount}-HIT
              </div>
            </div>
            <div className="rounded-lg bg-black/45 border border-[#c99d56]/25 px-2 py-1.5">
              <div className="font-pixel text-[7px] text-parchment-300/70">WIND-STEP</div>
              <div className="font-pixel text-[10px] text-emerald-300 mt-0.5">
                {stats.doubleDodgeUnlocked ? 'DOUBLE' : 'SINGLE'}
              </div>
            </div>
            <div className="rounded-lg bg-black/45 border border-[#c99d56]/25 px-2 py-1.5">
              <div className="font-pixel text-[7px] text-parchment-300/70">PER LEVEL UP</div>
              <div className="font-pixel text-[8px] text-sky-200 mt-0.5">2AP · 1TP · 1SP</div>
            </div>
          </div>
        </div>

        {/* Selected Node Detailed Inspector Card */}
        <div className="flex-1 rounded-xl bg-gradient-to-b from-[#1a1410] to-[#110d0a] border-2 border-[#c99d56]/55 p-4 flex flex-col justify-between gap-3 shadow-lg">
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div
                className={`w-14 h-14 rounded-xl border-2 flex items-center justify-center shrink-0 ${
                  selectedRank > 0
                    ? selectedDef.frameStyle === 'gold'
                      ? 'bg-[#2c200e] border-[#ffe38a] shadow-[0_0_12px_rgba(255,224,120,0.45)]'
                      : 'bg-[#102c30] border-[#5ef7ec] shadow-[0_0_12px_rgba(94,247,236,0.45)]'
                    : 'bg-black/55 border-[#c99d56]/45'
                }`}
                style={{ color: selectedDef.accentHex }}
              >
                {renderTalentIcon(selectedDef.iconKey, 'w-7 h-7')}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h3
                    className="font-ui text-base font-extrabold truncate"
                    style={{ color: selectedDef.accentHex }}
                  >
                    {selectedDef.name}
                  </h3>
                  <span className="px-2 py-0.5 rounded bg-black/55 border border-[#c99d56]/45 font-pixel text-[9px] text-parchment-100 shrink-0">
                    {selectedRank}/{selectedDef.maxRank}
                  </span>
                </div>
                <div className="font-pixel text-[8px] uppercase text-parchment-300/75 mt-0.5">
                  {selectedDef.subtitle}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  <span
                    className={`px-2 py-0.5 rounded font-pixel text-[8px] border ${
                      save.level >= selectedDef.requiredLevel
                        ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                        : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                    }`}
                  >
                    Req Lv.{selectedDef.requiredLevel}
                  </span>
                  {selectedDef.isKeystone && (
                    <span className="px-2 py-0.5 rounded font-pixel text-[8px] bg-amber-500/20 border border-amber-400/60 text-amber-200">
                      ★ KEYSTONE
                    </span>
                  )}
                </div>
              </div>
            </div>

            <p className="font-ui text-xs sm:text-sm text-parchment-100/95 leading-relaxed">
              {selectedDef.description}
            </p>

            <div className="rounded-lg bg-black/45 border border-[#c99d56]/30 px-3 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-[8px] uppercase text-sun-300">Effect Summary</span>
                <span className="font-pixel text-[7px] text-parchment-300/75">
                  {selectedRank > 0 ? `Active: Lv. ${selectedRank}` : 'Not Learned'}
                </span>
              </div>
              <div className="space-y-1">
                {selectedDef.rankEffects.map((line, idx) => {
                  const rankNum = idx + 1;
                  const isCurrent = selectedRank === rankNum;
                  const isNext = !selectedMaxed && selectedRank + 1 === rankNum;
                  const isUnlockedPast = selectedRank > rankNum;
                  return (
                    <div
                      key={rankNum}
                      className={`flex items-center justify-between gap-2 px-2 py-1 rounded-md border text-[11px] font-ui transition ${
                        isCurrent
                          ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200 font-bold shadow-[0_0_8px_rgba(52,211,153,0.22)]'
                          : isNext
                            ? 'bg-amber-500/15 border-amber-400/60 text-amber-100 font-semibold'
                            : isUnlockedPast
                              ? 'bg-emerald-950/30 border-emerald-500/25 text-emerald-300/70'
                              : 'bg-black/30 border-white/10 text-parchment-300/65'
                      }`}
                    >
                      <span>
                        <b className="font-pixel text-[8px] mr-1.5">Lv. {rankNum}:</b>
                        {line}
                      </span>
                      {isCurrent && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/30 border border-emerald-300/60 font-pixel text-[6px] text-emerald-100 shrink-0">
                          CURRENT
                        </span>
                      )}
                      {isNext && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-300/60 font-pixel text-[6px] text-amber-100 shrink-0">
                          NEXT
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {selectedDef.prereq && (
              <div
                className={`rounded-lg px-3 py-2 border text-xs font-ui flex items-center gap-2 ${
                  (ranks[selectedDef.prereq.id] ?? 0) >= selectedDef.prereq.minRank
                    ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
                    : 'bg-rose-950/35 border-rose-500/40 text-rose-200'
                }`}
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Prerequisite:{' '}
                  <b>{TALENT_BY_ID[selectedDef.prereq.id]?.name}</b> (
                  {ranks[selectedDef.prereq.id] ?? 0}/{selectedDef.prereq.minRank})
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-[#c99d56]/25">
            <button
              disabled={!canUpgradeSelected}
              onClick={() => gameStore.upgradeTalent(selectedDef.id)}
              className={`rpg-btn w-full py-2.5 rounded-xl font-pixel text-[10px] sm:text-xs ${
                selectedMaxed
                  ? 'text-sun-300'
                  : canUpgradeSelected
                    ? 'rpg-btn-emerald text-white'
                    : 'text-parchment-300/65'
              }`}
            >
              {selectedMaxed
                ? '★ NODE MAXED'
                : !selectedStatus.unlocked
                  ? selectedStatus.reason?.toUpperCase()
                  : availableTp < 1
                    ? 'NEED 1 TALENT POINT (LEVEL UP)'
                    : `AWAKEN ${selectedDef.name.toUpperCase()} (1 TP)`}
            </button>
            <p className="font-ui text-[11px] text-center text-parchment-300/65">
              Click any node to inspect · Click an unlocked selected node again to invest 1 TP
            </p>
          </div>
        </div>

        {/* Key Progression Roadmap Guide */}
        <div className="rounded-xl bg-[#13100d]/90 border border-[#c99d56]/30 px-3 py-2.5 font-ui text-[11px] text-parchment-200/85 space-y-1">
          <div className="font-pixel text-[8px] text-sun-300 uppercase">Key Soul Milestones</div>
          <div>
            • <b className="text-amber-300">Lv.3 — Twin Blade Strike:</b> Expands basic attack from 1-Hit to 2-Hit combo
          </div>
          <div>
            • <b className="text-emerald-300">Lv.6 — Double Dodge:</b> Chain 2 consecutive Wind-Step dodges
          </div>
          <div>
            • <b className="text-yellow-200">Lv.10 — Triple-Strike Finisher:</b> Unlocks 3rd golden rising slash
          </div>
        </div>
      </div>
    </div>
  );
};
