import Phaser from 'phaser';
import { getSkillRankMultiplier, SKILL_BY_ID } from '../data/skills';
import { SkillId } from '../data/types';
import { gameStore } from '../state/GameStore';
import { eventBus } from '../state/EventBus';
import { CollisionSystem } from '../engine/CollisionSystem';
import { CameraController } from '../engine/CameraController';
import { CombatSystem, CombatTarget } from './CombatSystem';
import { VfxManager } from './VfxManager';

export interface SkillContext {
  scene: Phaser.Scene;
  vfx: VfxManager;
  combat: CombatSystem;
  collision: CollisionSystem;
  camera: CameraController;
  getPlayerPos: () => { x: number; y: number };
  setPlayerPos: (x: number, y: number) => void;
  getFacingAngle: () => number;
  getTargets: () => CombatTarget[];
  onWhirlwind?: (durationSec: number) => void;
  onSkillAnim?: (skillId: SkillId, isCombo: boolean, aimAngle: number, durationSec: number) => void;
}

/**
 * Executes all 10 Active Skills and their Rank-3 Phase-2 Combos with
 * layered WebGL additive VFX, hitstop, knockback, slow, stun, heal, and dash movement.
 */
export class SkillExecutor {
  public cooldowns = [0, 0, 0, 0];
  public maxCooldowns = [1, 1, 1, 1];
  public comboTimers = [0, 0, 0, 0];
  public comboSkillIds: Array<SkillId | null> = [null, null, null, null];

  public update(dtSec: number): void {
    for (let i = 0; i < 4; i++) {
      if (this.cooldowns[i] > 0) this.cooldowns[i] = Math.max(0, this.cooldowns[i] - dtSec);
      if (this.comboTimers[i] > 0) {
        this.comboTimers[i] = Math.max(0, this.comboTimers[i] - dtSec);
        if (this.comboTimers[i] === 0) {
          this.comboSkillIds[i] = null;
        }
      }
    }
  }

  public isComboReady(slot: number): boolean {
    return this.comboTimers[slot] > 0 && this.comboSkillIds[slot] !== null;
  }

  public castSlot(slot: number, ctx: SkillContext): boolean {
    const skillId = gameStore.save.equippedSkills[slot];
    if (!skillId) return false;

    const def = SKILL_BY_ID[skillId];
    const rank = gameStore.save.skillRanks[skillId] ?? 0;
    if (rank <= 0) return false;

    const isCombo = this.isComboReady(slot) && this.comboSkillIds[slot] === skillId;

    if (!isCombo && this.cooldowns[slot] > 0) return false;

    const mpCost = isCombo ? Math.max(1, Math.floor(def.mpCost * 0.5)) : def.mpCost;
    if (gameStore.hud.mp < mpCost) {
      const pos = ctx.getPlayerPos();
      ctx.vfx.spawnFloatingText(pos.x, pos.y - 14, 'LOW MP', '#6eb8ff', 10);
      return false;
    }

    gameStore.hud.mp = Math.max(0, gameStore.hud.mp - mpCost);

    const stats = gameStore.getStats();
    const rankMult = getSkillRankMultiplier(rank);
    const riposteMult = ctx.combat.consumeRiposteMultiplier();
    const spellbladeMult = ctx.combat.consumeSpellbladeEmpowerMultiplier();
    const dmgScale =
      stats.att *
      rankMult *
      riposteMult *
      spellbladeMult *
      stats.skillDamageMult *
      (isCombo ? def.comboMultiplier : def.baseMultiplier);

    const effectiveCd = Number((def.cooldown * stats.skillCooldownMult).toFixed(2));
    if (isCombo) {
      this.comboTimers[slot] = 0;
      this.comboSkillIds[slot] = null;
      this.cooldowns[slot] = Math.max(this.cooldowns[slot], Number((effectiveCd * 0.45).toFixed(2)));
      this.maxCooldowns[slot] = effectiveCd;
      eventBus.emit('audio:play', 'combo');
      const pos = ctx.getPlayerPos();
      ctx.vfx.spawnFloatingText(pos.x, pos.y - 24, def.comboName.toUpperCase() + '!', '#ffe46b', 11);
    } else {
      this.cooldowns[slot] = effectiveCd;
      this.maxCooldowns[slot] = effectiveCd;
      eventBus.emit('audio:play', 'skill');
      if (rank >= 3) {
        this.comboTimers[slot] = 3.2;
        this.comboSkillIds[slot] = skillId;
      }
    }

    this.executeEffect(skillId, isCombo, dmgScale, ctx);
    return true;
  }

  private damageInCircle(
    cx: number,
    cy: number,
    radius: number,
    baseDmg: number,
    ctx: SkillContext,
    opts?: { knockback?: number; pull?: boolean; slow?: number; stun?: number; critBonus?: number; sparkColor?: number }
  ): number {
    const stats = gameStore.getStats();
    let hits = 0;
    for (const t of ctx.getTargets()) {
      if (!t.alive) continue;
      const dx = t.x - cx;
      const dy = t.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= radius + t.radius) {
        const isCrit = Math.random() < stats.critChance + (opts?.critBonus ?? 0);
        const execMult =
          !t.isDummy && stats.executionerBonus > 0 && t.hp / Math.max(1, t.maxHp) <= 0.35
            ? 1 + stats.executionerBonus
            : 1;
        const dmg = Math.max(
          1,
          Math.round(baseDmg * execMult * (0.94 + Math.random() * 0.14) * (isCrit ? stats.critDamageMult : 1))
        );
        const nx = dist > 0.1 ? dx / dist : 0;
        const ny = dist > 0.1 ? dy / dist : 0;
        const kb = opts?.knockback ?? 14;
        const dirSign = opts?.pull ? -1 : 1;
        t.takeDamage(dmg, isCrit, nx * kb * dirSign, ny * kb * dirSign);
        if (opts?.slow && t.applySlow) t.applySlow(opts.slow, 3.5);
        if (opts?.stun && t.applyStun) t.applyStun(opts.stun);
        ctx.vfx.spawnHitSparks(t.x, t.y - 6, opts?.sparkColor ?? 0xffffff, 8);
        hits++;
      }
    }
    if (hits > 0) {
      ctx.combat.triggerHitstop(0.038);
      // Reduced camera shake by 60% for smoother combat feel
      ctx.camera.shake(95, 0.0024);
    }
    return hits;
  }

  private findNearestTarget(x: number, y: number, maxRange: number, targets: CombatTarget[]): CombatTarget | null {
    let best: CombatTarget | null = null;
    let bestDist = maxRange;
    for (const t of targets) {
      if (!t.alive) continue;
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best;
  }

  private dashPlayer(ctx: SkillContext, angle: number, distance: number): { sx: number; sy: number; ex: number; ey: number } {
    const start = ctx.getPlayerPos();
    let cx = start.x;
    let cy = start.y;
    const steps = 10;
    const stepX = (Math.cos(angle) * distance) / steps;
    const stepY = (Math.sin(angle) * distance) / steps;
    for (let i = 0; i < steps; i++) {
      const next = ctx.collision.moveCircle(cx, cy, stepX, stepY, 10);
      cx = next.x;
      cy = next.y;
    }
    ctx.setPlayerPos(cx, cy);
    return { sx: start.x, sy: start.y, ex: cx, ey: cy };
  }

  private executeEffect(
    skillId: SkillId,
    isCombo: boolean,
    dmg: number,
    ctx: SkillContext
  ): void {
    const def = SKILL_BY_ID[skillId];
    const pos = ctx.getPlayerPos();
    const nearest = this.findNearestTarget(pos.x, pos.y, def.range + 40, ctx.getTargets());
    const angle = nearest
      ? Math.atan2(nearest.y - pos.y, nearest.x - pos.x)
      : ctx.getFacingAngle();

    switch (skillId) {
      case 'whirlwind_slash': {
        // Trigger Row 4 rapid 360° Whirlwind spin animation on Raseo + swirling cyan energy particles!
        ctx.onWhirlwind?.(isCombo ? 0.62 : 0.44);
        ctx.vfx.spawnCrescentSlash(pos.x, pos.y - 12, angle, def.radius * 0.85, Math.PI * 1.9, 0x45e8ff, 0xa8ffff, 320, 12);
        ctx.vfx.spawnHitSparks(pos.x, pos.y - 14, 0x70f5ff, isCombo ? 14 : 10);
        if (isCombo) {
          ctx.vfx.spawnCrescentSlash(pos.x, pos.y - 12, angle + Math.PI, def.radius * 1.05, Math.PI * 2.0, 0x7ef2ff, 0xffffff, 360, 14);
          ctx.vfx.spawnAdditiveRing(pos.x, pos.y - 10, def.radius * 1.15, 0x45e8ff, 0xc7ffff, 340, true);
          this.damageInCircle(pos.x, pos.y, def.radius * 1.18, dmg, ctx, { pull: true, knockback: 26, sparkColor: 0x70f5ff });
        } else {
          this.damageInCircle(pos.x, pos.y, def.radius, dmg, ctx, { knockback: 18, sparkColor: 0x70f5ff });
        }
        break;
      }

      case 'piercing_thrust': {
        // Individual 2x4 Sheet: Row 1 Piercing Thrust (Frame 3 impact), Row 2 Dragon Fang Skewer (Frame 7 impact)
        const dur = isCombo ? 0.56 : 0.48;
        ctx.onSkillAnim?.('piercing_thrust', isCombo, angle, dur);
        const runImpact = () => {
          if (!ctx.scene.sys || !ctx.scene.scene.isActive()) return;
          const p = ctx.getPlayerPos();
          const reach = isCombo ? def.range * 1.25 : def.range;
          const ex = p.x + Math.cos(angle) * reach;
          const ey = p.y + Math.sin(angle) * reach;
          ctx.vfx.spawnWindRibbon(
            p.x,
            p.y - 10,
            ex,
            ey - 10,
            isCombo ? 0xffc845 : def.colorPrimary,
            isCombo ? 0x62f2ff : def.colorSecondary,
            isCombo ? 24 : 14,
            280
          );
          if (isCombo) {
            ctx.vfx.spawnAdditiveRing(ex, ey - 8, 48, 0xffc845, 0x7df5ff, 300);
          }
          const stats = gameStore.getStats();
          let hitCount = 0;
          for (const t of ctx.getTargets()) {
            if (!t.alive) continue;
            const vx = t.x - p.x;
            const vy = t.y - p.y;
            const proj = vx * Math.cos(angle) + vy * Math.sin(angle);
            if (proj < -6 || proj > reach + t.radius) continue;
            const perp = Math.abs(-vx * Math.sin(angle) + vy * Math.cos(angle));
            if (perp <= (isCombo ? 32 : 22) + t.radius) {
              const isCrit = Math.random() < stats.critChance + (isCombo ? 0.3 : 0.12);
              const finalDmg = Math.max(1, Math.round(dmg * (isCrit ? 1.7 : 1)));
              t.takeDamage(finalDmg, isCrit, Math.cos(angle) * (isCombo ? 30 : 22), Math.sin(angle) * (isCombo ? 30 : 22));
              ctx.vfx.spawnHitSparks(t.x, t.y - 12, isCombo ? 0xffd75e : def.colorPrimary, 10);
              hitCount++;
              if (!isCombo && hitCount >= 1) break;
            }
          }
          if (hitCount > 0) {
            ctx.combat.triggerHitstop(0.045);
            ctx.camera.shake(100, 0.0026);
          }
        };
        ctx.scene.time.delayedCall(Math.round(dur * 450), runImpact);
        break;
      }

      case 'gale_rush': {
        // Individual 2x4 Sheet: Row 1 Gale Rush (Frame 3 impact), Row 2 Zephyr Rebound (Frame 7 impact)
        const dashAng = isCombo ? angle + Math.PI * 0.1 : angle;
        const dur = isCombo ? 0.54 : 0.48;
        ctx.onSkillAnim?.('gale_rush', isCombo, dashAng, dur);
        const { sx, sy, ex, ey } = this.dashPlayer(ctx, dashAng, isCombo ? 96 : 112);
        ctx.vfx.spawnWindRibbon(sx, sy - 10, ex, ey - 10, def.colorPrimary, def.colorSecondary, 20, 300);
        ctx.scene.time.delayedCall(Math.round(dur * 450), () => {
          if (!ctx.scene.sys || !ctx.scene.scene.isActive()) return;
          ctx.vfx.spawnCrescentSlash(ex, ey - 10, dashAng, 50, 2.3, def.colorPrimary, def.colorSecondary, 260, 12);
          const mx = (sx + ex) * 0.5;
          const my = (sy + ey) * 0.5;
          this.damageInCircle(mx, my, 52, dmg * 0.55, ctx, { knockback: 18, sparkColor: def.colorPrimary });
          this.damageInCircle(ex, ey, isCombo ? 66 : 46, dmg * 0.65, ctx, {
            knockback: isCombo ? 40 : 20,
            sparkColor: def.colorSecondary,
          });
          if (isCombo) {
            ctx.vfx.spawnAdditiveRing(ex, ey - 8, 66, def.colorPrimary, def.colorSecondary, 280);
          }
        });
        break;
      }

      case 'arcane_spark': {
        // Individual 2x4 Sheet: Row 1 Arcane Spark (Frame 3 launch), Row 2 Starburst Tri-Volley (Frame 7 detonation)
        const dur = isCombo ? 0.54 : 0.48;
        ctx.onSkillAnim?.('arcane_spark', isCombo, angle, dur);
        ctx.scene.time.delayedCall(Math.round(dur * 450), () => {
          if (!ctx.scene.sys || !ctx.scene.scene.isActive()) return;
          const p = ctx.getPlayerPos();
          const bolts = isCombo ? 3 : 1;
          const targets = ctx.getTargets().filter((t) => t.alive);
          for (let b = 0; b < bolts; b++) {
            const target = targets[b % Math.max(1, targets.length)] ?? null;
            const fallbackX = p.x + Math.cos(angle + (b - 1) * 0.25) * 125;
            const fallbackY = p.y + Math.sin(angle + (b - 1) * 0.25) * 125;
            ctx.vfx.spawnHomingBolt(
              p.x,
              p.y - 12,
              () => (target && target.alive ? { x: target.x, y: target.y } : { x: fallbackX, y: fallbackY }),
              isCombo ? 0xffd25e : def.colorPrimary,
              isCombo ? 0xfff5b8 : def.colorSecondary,
              220 + b * 65,
              (hx, hy) => {
                this.damageInCircle(hx, hy, isCombo ? 40 : 28, dmg / (isCombo ? 1.85 : 1), ctx, {
                  knockback: 12,
                  sparkColor: isCombo ? 0xffe46b : def.colorSecondary,
                });
              }
            );
          }
        });
        break;
      }

      case 'aegis_pulse': {
        // Individual 2x4 Sheet: Row 1 Aegis Pulse (Frame 3 peak dome), Row 2 Sanctuary Retribution (Frame 7 shockwave)
        const dur = isCombo ? 0.58 : 0.5;
        ctx.onSkillAnim?.('aegis_pulse', isCombo, angle, dur);
        ctx.combat.aegisTimer = isCombo ? 5.5 : 4.0;
        ctx.scene.time.delayedCall(Math.round(dur * 450), () => {
          if (!ctx.scene.sys || !ctx.scene.scene.isActive()) return;
          const p = ctx.getPlayerPos();
          ctx.vfx.spawnAdditiveRing(p.x, p.y - 8, isCombo ? def.radius * 1.25 : def.radius, def.colorPrimary, def.colorSecondary, 360);
          this.damageInCircle(p.x, p.y, isCombo ? def.radius * 1.25 : def.radius, dmg, ctx, {
            knockback: isCombo ? 56 : 42,
            stun: isCombo ? 1.8 : 0,
            sparkColor: def.colorPrimary,
          });
        });
        break;
      }

      case 'tempest_flurry': {
        // Individual 2x4 Sheet: Row 1 Tempest Flurry (Frame 3 sweep), Row 2 Eye of the Gale (Frame 7 hurricane)
        const dur = isCombo ? 0.6 : 0.52;
        ctx.onSkillAnim?.('tempest_flurry', isCombo, angle, dur);
        const waves = isCombo ? 3 : 2;
        for (let w = 0; w < waves; w++) {
          ctx.scene.time.delayedCall(Math.round(dur * 380) + w * 110, () => {
            if (!ctx.scene.sys || !ctx.scene.scene.isActive()) return;
            const p = ctx.getPlayerPos();
            ctx.vfx.spawnCrescentSlash(
              p.x,
              p.y - 10,
              angle + w * 2.1,
              def.radius * (0.8 + w * 0.14),
              Math.PI * 1.85,
              def.colorPrimary,
              def.colorSecondary,
              250,
              14
            );
            this.damageInCircle(p.x, p.y, def.radius * (isCombo ? 1.18 : 1), dmg / waves, ctx, {
              knockback: 12,
              sparkColor: def.colorPrimary,
            });
          });
        }
        if (isCombo) {
          ctx.vfx.spawnAdditiveRing(pos.x, pos.y - 8, def.radius * 1.2, def.colorPrimary, def.colorSecondary, 440);
        }
        break;
      }

      case 'meteor_cleave': {
        // Individual 2x4 Sheet: Row 1 Meteor Cleave (Frame 3 molten slam), Row 2 Magma Aftershock (Frame 7 eruption)
        const dur = isCombo ? 0.62 : 0.54;
        ctx.onSkillAnim?.('meteor_cleave', isCombo, angle, dur);
        ctx.scene.time.delayedCall(Math.round(dur * 450), () => {
          if (!ctx.scene.sys || !ctx.scene.scene.isActive()) return;
          const p = ctx.getPlayerPos();
          const impactX = p.x + Math.cos(angle) * 44;
          const impactY = p.y + Math.sin(angle) * 44;
          ctx.vfx.spawnCrescentSlash(impactX, impactY - 8, angle, def.radius * 0.9, 2.3, def.colorPrimary, def.colorSecondary, 320, 18);
          ctx.vfx.spawnAdditiveRing(impactX, impactY - 4, def.radius, def.colorPrimary, def.colorSecondary, 360);
          ctx.camera.shake(125, 0.0036);
          this.damageInCircle(impactX, impactY, def.radius, dmg, ctx, { knockback: 32, sparkColor: def.colorSecondary });
          if (isCombo) {
            ctx.scene.time.delayedCall(260, () => {
              if (!ctx.scene.sys || !ctx.scene.scene.isActive()) return;
              ctx.vfx.spawnAdditiveRing(impactX, impactY - 4, def.radius * 1.25, 0xff451f, 0xffe46b, 380);
              ctx.camera.shake(140, 0.0044);
              this.damageInCircle(impactX, impactY, def.radius * 1.25, dmg * 0.72, ctx, {
                knockback: 40,
                sparkColor: 0xff9436,
              });
            });
          }
        });
        break;
      }

      case 'phantom_blitz': {
        // Individual 2x4 Sheet: Row 1 Phantom Blitz (Frame 3 blink slashes), Row 2 Moonshadow Judgement (Frame 7 X-slash)
        const dur = isCombo ? 0.6 : 0.52;
        ctx.onSkillAnim?.('phantom_blitz', isCombo, angle, dur);
        const candidates = ctx
          .getTargets()
          .filter((t) => t.alive && Math.hypot(t.x - pos.x, t.y - pos.y) <= def.range + 30)
          .slice(0, isCombo ? 4 : 3);
        let prevX = pos.x;
        let prevY = pos.y;
        if (candidates.length === 0) {
          const { sx, sy, ex, ey } = this.dashPlayer(ctx, angle, 98);
          ctx.vfx.spawnWindRibbon(sx, sy - 10, ex, ey - 10, def.colorPrimary, def.colorSecondary, 18, 280);
          ctx.scene.time.delayedCall(Math.round(dur * 450), () => {
            if (!ctx.scene.sys || !ctx.scene.scene.isActive()) return;
            ctx.vfx.spawnCrescentSlash(ex, ey - 10, angle, 54, 2.4, def.colorPrimary, def.colorSecondary, 280, 14);
            this.damageInCircle(ex, ey, 56, dmg, ctx, { critBonus: 0.25, sparkColor: def.colorPrimary });
          });
        } else {
          candidates.forEach((t, idx) => {
            ctx.scene.time.delayedCall(Math.round(dur * 280) + idx * 85, () => {
              if (!ctx.scene.sys || !ctx.scene.scene.isActive()) return;
              const tx = t.x + (Math.random() - 0.5) * 16;
              const ty = t.y + (Math.random() - 0.5) * 16;
              ctx.vfx.spawnWindRibbon(prevX, prevY - 10, tx, ty - 10, def.colorPrimary, def.colorSecondary, 16, 260);
              ctx.vfx.spawnCrescentSlash(t.x, t.y - 10, Math.atan2(ty - prevY, tx - prevX), 42, 2.2, def.colorPrimary, def.colorSecondary, 240, 12);
              const clamped = ctx.collision.moveCircle(tx, ty, 0, 0, 10);
              ctx.setPlayerPos(clamped.x, clamped.y);
              prevX = clamped.x;
              prevY = clamped.y;
              this.damageInCircle(t.x, t.y, 44, dmg / Math.max(1, candidates.length * 0.65), ctx, {
                critBonus: isCombo ? 0.35 : 0.15,
                sparkColor: def.colorSecondary,
              });
            });
          });
          if (isCombo) {
            ctx.scene.time.delayedCall(Math.round(dur * 450) + candidates.length * 70, () => {
              if (!ctx.scene.sys || !ctx.scene.scene.isActive()) return;
              const p = ctx.getPlayerPos();
              ctx.vfx.spawnCrescentSlash(p.x, p.y - 10, 0.7, 70, 2.6, def.colorPrimary, 0xffffff, 300, 16);
              ctx.vfx.spawnCrescentSlash(p.x, p.y - 10, -0.7, 70, 2.6, def.colorSecondary, 0xffffff, 300, 16);
              this.damageInCircle(p.x, p.y, 76, dmg * 0.75, ctx, { critBonus: 0.45, sparkColor: 0xffffff });
            });
          }
        }
        break;
      }

      case 'astral_nova': {
        // Individual 2x4 Sheet: Row 1 Astral Nova (Frame 3 pulse), Row 2 Celestial Collapse (Frame 7 implosion)
        const dur = isCombo ? 0.58 : 0.5;
        ctx.onSkillAnim?.('astral_nova', isCombo, angle, dur);
        ctx.scene.time.delayedCall(Math.round(dur * 450), () => {
          if (!ctx.scene.sys || !ctx.scene.scene.isActive()) return;
          const p = ctx.getPlayerPos();
          ctx.vfx.spawnAdditiveRing(p.x, p.y - 8, def.radius, def.colorPrimary, def.colorSecondary, 400, isCombo);
          if (isCombo) {
            ctx.vfx.spawnAdditiveRing(p.x, p.y - 8, def.radius * 1.15, def.colorSecondary, 0xffffff, 320, false);
          }
          this.damageInCircle(p.x, p.y, isCombo ? def.radius * 1.15 : def.radius, dmg, ctx, {
            slow: 0.55, // 45% slow for 3.5s
            pull: isCombo,
            knockback: isCombo ? 24 : 10,
            sparkColor: def.colorSecondary,
          });
        });
        break;
      }

      case 'ironclad_vigor': {
        // Individual 2x4 Sheet: Row 1 Ironclad Vigor (Frame 3 smash), Row 2 Titan Hearthslam (Frame 7 earth-ring)
        const dur = isCombo ? 0.6 : 0.52;
        ctx.onSkillAnim?.('ironclad_vigor', isCombo, angle, dur);
        const stats = gameStore.getStats();
        const healPct = isCombo ? 0.12 : 0.26;
        const healAmt = Math.round(stats.maxHp * healPct);
        gameStore.hud.hp = Math.min(stats.maxHp, gameStore.hud.hp + healAmt);
        ctx.vfx.spawnFloatingText(pos.x, pos.y - 18, `+${healAmt} HP`, '#7eff9b', 12);
        ctx.scene.time.delayedCall(Math.round(dur * 450), () => {
          if (!ctx.scene.sys || !ctx.scene.scene.isActive()) return;
          const p = ctx.getPlayerPos();
          ctx.vfx.spawnAdditiveRing(p.x, p.y - 4, isCombo ? def.radius * 1.25 : def.radius, def.colorPrimary, def.colorSecondary, 360);
          ctx.camera.shake(115, 0.0034);
          this.damageInCircle(p.x, p.y, isCombo ? def.radius * 1.25 : def.radius, dmg, ctx, {
            knockback: isCombo ? 44 : 28,
            stun: isCombo ? 1.4 : 0,
            sparkColor: def.colorPrimary,
          });
        });
        break;
      }
    }
  }
}
