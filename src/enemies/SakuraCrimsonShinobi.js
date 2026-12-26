(function () {
  'use strict';

  /**
   * Crimson Slope Bridge Masked Shinobi Ambush System (5 Elite Ninjas: 3 Yellow Raijin + 2 Red Akakage)
   * ---------------------------------------------------------------------------------------------------
   * Powered by the authentic Canvas2D `ShinobiFighter` + `VerletChain` + `PureSteelVFX` rig from
   * `mini boss1/masked_shinobi_duo_pure_steel_kenjutsu_3d_z_depth_yaw_spin.html` (via `sakura_shinobi_rig.js`).
   *
   * Encounter:
   *   - Spawns directly on the Crimson Slope Arched Bridge (x = 24020 .. 24470) framed by the Pink/Orange grove.
   *   - Triggers when Kael approaches the bridge (x > 23540), rushing from the bridge to surround and attack!
   *   - Uses real Pure-Steel Kenjutsu choreography: Twin Horizontal Cut, Rising Uppercut, Leaping Overhead Cleave,
   *     Piercing Shadow Thrust, 720° 3D Z-Depth Yaw-Spin Cut, 5-Hit Kenjutsu Combo, Steel Guard Parry, & Shurikens.
   *   - Noticeably sharper & tougher than regular Bandit Bridge enemies, with full Kael combat/guard/dodge/aerial parity.
   */

  const GRAVITY = 1650;

  // Crimson Slope Bridge & Wide Crimson Slope Combat Arena (plenty of room west & east of bridge!)
  const ARENA_MIN_X = 22800;
  const ARENA_MAX_X = 25300;
  const TRIGGER_X = 23540;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // 5 Independent Masked Shinobi Roles emerging from the Crimson Slope Bridge (3 Yellow Raijin + 2 Red Akakage)
  const BRIDGE_SHINOBI_SPAWNS = [
    {
      variant: 'raijin', x: 24020, slotSide: -1, slotDist: 118, holdDist: 185,
      role: 'vanguard',
      moves: ['piercingThrust', 'twinHorizontal', 'risingUppercut', 'overheadCleave']
    },
    {
      variant: 'akakage', x: 24135, slotSide: 1, slotDist: 114, holdDist: 195,
      role: 'duelist',
      moves: ['twinHorizontal', 'overheadCleave', 'risingUppercut', 'piercingThrust']
    },
    {
      variant: 'raijin', x: 24245, slotSide: 1, slotDist: 150, holdDist: 245,
      role: 'skirmisher',
      moves: ['risingUppercut', 'overheadCleave', 'piercingThrust']
    },
    {
      variant: 'akakage', x: 24355, slotSide: -1, slotDist: 124, holdDist: 215,
      role: 'flanker',
      moves: ['overheadCleave', 'twinHorizontal', 'piercingThrust', 'risingUppercut']
    },
    {
      variant: 'raijin', x: 24470, slotSide: 1, slotDist: 165, holdDist: 280,
      role: 'stalker',
      moves: ['piercingThrust', 'twinHorizontal', 'risingUppercut']
    }
  ];

  const VARIANT_STATS = {
    raijin: {
      name: 'Yellow Shinobi (Raijin)',
      shortName: 'Raijin Shinobi',
      scale: 0.63,
      w: 36,
      h: 90,
      maxHp: 185,
      speed: 175,
      attackSpeed: 0.95,
      accent: '#eab308',
      accentBright: '#facc15'
    },
    akakage: {
      name: 'Red Shinobi (Akakage)',
      shortName: 'Akakage Shinobi',
      scale: 0.63,
      w: 36,
      h: 90,
      maxHp: 225,
      speed: 190,
      attackSpeed: 1.02,
      accent: '#dc2626',
      accentBright: '#ef4444'
    }
  };

  // Authentic Kenjutsu attack windows synchronized to ShinobiFighter's real animation durations!
  const ATTACK_SCRIPTS = {
    twinHorizontal: {
      dur: 0.92,
      hits: [
        { at: 0.34, reach: 108, dmgR: 13, dmgA: 16, zone: 'mid', label: 'Twin Slash!' },
        { at: 0.64, reach: 112, dmgR: 15, dmgA: 18, zone: 'low', label: 'Cross Cut!' }
      ]
    },
    risingUppercut: {
      dur: 0.96,
      hits: [
        { at: 0.38, reach: 110, dmgR: 17, dmgA: 20, zone: 'high', label: 'Rising Fang!' }
      ]
    },
    overheadCleave: {
      dur: 1.04,
      hits: [
        { at: 0.56, reach: 116, dmgR: 18, dmgA: 22, zone: 'high', label: 'Overhead Cleave!' }
      ]
    },
    piercingThrust: {
      dur: 0.86,
      hits: [
        { at: 0.36, reach: 132, dmgR: 17, dmgA: 21, zone: 'thrust', label: 'Piercing Thrust!' }
      ]
    },
    zDepthSpin: {
      dur: 1.15,
      hits: [
        { at: 0.34, reach: 122, dmgR: 14, dmgA: 17, zone: 'mid', label: '3D Spin Cut!' },
        { at: 0.62, reach: 126, dmgR: 16, dmgA: 20, zone: 'high', label: 'Cyclone Finisher!' }
      ]
    },
    kenjutsuCombo5: {
      dur: 2.25,
      hits: [
        { at: 0.10, reach: 110, dmgR: 11, dmgA: 14, zone: 'high', label: 'Kenjutsu Cut I!' },
        { at: 0.28, reach: 114, dmgR: 11, dmgA: 14, zone: 'low', label: 'Kenjutsu Cut II!' },
        { at: 0.46, reach: 118, dmgR: 14, dmgA: 17, zone: 'high', label: 'Kenjutsu Cut III!' },
        { at: 0.66, reach: 128, dmgR: 18, dmgA: 22, zone: 'mid', label: '360° Spin Finisher!' }
      ]
    }
  };

  const SHOUT_LINES = {
    raijin: {
      battle: ['LIGHTNING KENJUTSU!', 'TOO SLOW!', 'RAIJIN CYCLONE!', 'HOLD THE BRIDGE!'],
      parry: ['CLANG! DEFLECTED!', 'STEEL GUARD!'],
      hurt: ['Tch—!', 'Fast...!', 'Gah!'],
      dead: ['Impossible...!', 'Ggh—!']
    },
    akakage: {
      battle: ['CRIMSON FANG!', 'NONE SHALL CROSS!', '3D SHADOW SPIN!', 'PURE STEEL!'],
      parry: ['PARRIED!', 'WEAK STRIKE!'],
      hurt: ['Urgh—!', 'Sharp blade!', 'Ngh!'],
      dead: ['The bridge... falls...', 'Argh—!']
    }
  };

  class SakuraCrimsonShinobi {
    constructor(ground, bastion) {
      this.ground = ground;
      this.bastion = bastion;
      const rigLib = window.SakuraShinobiRig;
      this.vfx = new rigLib.PureSteelVFX();
      this.ShinobiFighter = rigLib.ShinobiFighter;

      this.ambushTriggered = false;
      this.clearedOnce = false;
      this.enemies = [];
      this.projectiles = [];
      this.bloodParticles = [];
      this.smokePuffs = [];
      this.floatNums = [];
      this.playerHitCooldown = 0;
      this.globalShoutCooldown = 0;
      this.ambushToast = '';
      this.ambushToastTimer = 0;
      this.damageFlashTimer = 0;

      this._initShinobi();
    }

    _initShinobi() {
      for (let i = 0; i < BRIDGE_SHINOBI_SPAWNS.length; i++) {
        const sp = BRIDGE_SHINOBI_SPAWNS[i];
        const st = VARIANT_STATS[sp.variant];
        const surfY = this._getGroundY(sp.x, -740);
        const fighter = new this.ShinobiFighter(sp.variant, this.vfx);
        fighter.scale = st.scale;
        fighter.facing = -1;
        fighter.homeX = sp.x + st.w * 0.5;
        fighter.groundY = surfY;
        fighter.hitFlash = 0;

        this.enemies.push({
          id: `crimson-shinobi-${sp.variant}-${i}`,
          type: sp.variant,
          variant: sp.variant,
          name: st.name,
          shortName: st.shortName,
          accent: st.accent,
          accentBright: st.accentBright,
          fighter,
          x: sp.x,
          y: surfY - st.h,
          w: st.w,
          h: st.h,
          vx: 0,
          vy: 0,
          facing: -1,
          onGround: true,
          hp: st.maxHp,
          maxHp: st.maxHp,
          speed: st.speed,
          attackSpeed: st.attackSpeed,
          role: sp.role,
          moves: sp.moves,
          slotSide: sp.slotSide,
          slotDist: sp.slotDist,
          holdDist: sp.holdDist,
          state: 'idle', // 'idle' | 'chase' | 'circle' | 'retreat' | 'guard' | 'attack' | 'hurt' | 'dead'
          attackType: null,
          attackMove: '',
          attackElapsed: 0,
          attackDuration: 0.65,
          attackHitMask: 0,
          attackIndex: i % sp.moves.length,
          attackCooldown: 0.12 + i * 0.20, // Crisp staggered engagement so sword action starts right away!
          retreatTimer: 0,
          guardTimer: 0,
          leapCooldown: 2.0 + i * 1.2,
          leapDir: -1,
          shurikenCooldown: 1.4 + i * 0.6,
          hurtStreak: 0,
          hurtTimer: 0,
          deadTimer: 0,
          dead: false,
          shoutText: '',
          shoutTimer: 0,
          shoutCooldown: 0.6 + (i % 4) * 0.7,
          animTime: i * 1.19,
          hitFlash: 0
        });
      }
    }

    resetAll() {
      this.ambushTriggered = false;
      this.clearedOnce = false;
      this.ambushToast = '';
      this.ambushToastTimer = 0;
      this.damageFlashTimer = 0;
      this.playerHitCooldown = 0;
      this.projectiles.length = 0;
      this.bloodParticles.length = 0;
      this.smokePuffs.length = 0;
      this.floatNums.length = 0;
      this.vfx.dusts.length = 0;
      this.vfx.sparks.length = 0;
      this.vfx.steelArcs.length = 0;
      this.vfx.thrustStreaks.length = 0;

      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        const sp = BRIDGE_SHINOBI_SPAWNS[i];
        const st = VARIANT_STATS[sp.variant];
        const surfY = this._getGroundY(sp.x, -740);
        e.x = sp.x;
        e.y = surfY - st.h;
        e.vx = 0; e.vy = 0;
        e.facing = -1;
        e.onGround = true;
        e.hp = st.maxHp;
        e.state = 'idle';
        e.dead = false;
        e.attackType = null;
        e.attackMove = '';
        e.attackElapsed = 0;
        e.attackHitMask = 0;
        e.attackCooldown = 0.12 + i * 0.20;
        e.retreatTimer = 0;
        e.guardTimer = 0;
        e.leapCooldown = 1.0 + i * 0.45;
        e.leapDir = -1;
        e.shurikenCooldown = 1.4 + i * 0.6;
        e.hurtStreak = 0;
        e.hurtTimer = 0;
        e.deadTimer = 0;
        e.hitFlash = 0;
        e.shoutTimer = 0;

        e.fighter.setAction('idle');
        e.fighter.facing = -1;
        e.fighter.homeX = e.x + e.w * 0.5;
        e.fighter.groundY = surfY;
        e.fighter.offsetX = 0;
        e.fighter.offsetY = 0;
        e.fighter.pose.opacity = 1;
        e.fighter.physicsReady = false;
        e.fighter.hitFlash = 0;
      }
    }

    _getGroundY(x, feetY) {
      if (this.bastion) {
        const sy = this.bastion.getSupportY(x, feetY);
        if (sy !== null && Number.isFinite(sy)) return sy;
        return this.bastion.getUpperPlateauY(x);
      }
      return -756;
    }

    getAliveCount() {
      let c = 0;
      for (let i = 0; i < this.enemies.length; i++) {
        if (this.enemies[i].hp > 0 && this.enemies[i].state !== 'dead') c++;
      }
      return c;
    }

    isActive() {
      return !!(this.ambushTriggered && this.getAliveCount() > 0);
    }

    _triggerShout(e, category, force) {
      if (!force && (this.globalShoutCooldown > 0 || e.shoutCooldown > 0)) return;
      const bank = SHOUT_LINES[e.variant][category] || SHOUT_LINES[e.variant].battle;
      e.shoutText = bank[Math.floor(Math.random() * bank.length)];
      e.shoutTimer = category === 'dead' ? 1.15 : 1.0;
      e.shoutCooldown = 2.6 + Math.random() * 1.8;
      this.globalShoutCooldown = force ? 0.30 : 1.05;
    }

    _spawnSmokePoof(wx, wy, accent) {
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 45 + Math.random() * 95;
        this.smokePuffs.push({
          x: wx + (Math.random() - 0.5) * 20,
          y: wy + (Math.random() - 0.5) * 30,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30,
          r: 12 + Math.random() * 15,
          color: i % 3 === 0 ? accent : '#252233',
          life: 0,
          maxLife: 0.44 + Math.random() * 0.18
        });
      }
    }

    _spawnBloodBurst(wx, wy, dir, hasSwords, isHeavy, isKill) {
      const count = isKill ? 20 : (hasSwords ? (isHeavy ? 14 : 9) : (isHeavy ? 7 : 4));
      for (let i = 0; i < count; i++) {
        const spread = (Math.random() - 0.5) * 1.25;
        const spd = (isKill ? 250 : (hasSwords ? 195 : 125)) + Math.random() * 135;
        this.bloodParticles.push({
          x: wx + (Math.random() - 0.5) * 10,
          y: wy + (Math.random() - 0.5) * 14,
          vx: dir * Math.cos(spread) * spd + (Math.random() - 0.5) * 60,
          vy: Math.sin(spread) * spd - (isKill ? 145 : 75),
          r: (isKill ? 3.2 : 2.3) + Math.random() * 2.2,
          color: i % 3 === 0 ? '#7f1d1d' : '#dc2626',
          life: 0,
          maxLife: 0.42 + Math.random() * 0.25
        });
      }
    }

    _killShinobi(e, knockDir, hasSwords, isHeavy) {
      e.hp = 0;
      e.state = 'dead';
      e.dead = true;
      e.deadTimer = 0;
      e.attackType = null;
      e.attackMove = '';
      e.vx = (knockDir || 1) * (isHeavy ? 320 : 220);
      e.vy = isHeavy ? -310 : -210;
      e.onGround = false;
      e.fighter.setAction('dead');
      e.fighter.offsetX = 0;
      e.fighter.offsetY = 0;
      this._triggerShout(e, 'dead', true);
      this._spawnBloodBurst(e.x + e.w * 0.5, e.y + e.h * 0.45, knockDir || 1, hasSwords, isHeavy, true);
      this._spawnSmokePoof(e.x + e.w * 0.5, e.y + e.h * 0.55, e.accent);
      this.vfx.spawnSteelSparks(e.x + e.w * 0.5, e.y + e.h * 0.45, 16, 1.2);
      if (window.sakuraAudio && typeof window.sakuraAudio.playBanditDeath === 'function') {
        window.sakuraAudio.playBanditDeath(hasSwords);
      }

      const rem = this.getAliveCount();
      if (rem === 0 && !this.clearedOnce) {
        this.clearedOnce = true;
        this.ambushToast = 'CRIMSON BRIDGE SHINOBI SQUAD DEFEATED!';
        this.ambushToastTimer = 3.2;
      } else if (rem > 0) {
        this.ambushToast = `${e.shortName} Defeated! (${rem} Masked Shinobi Remaining)`;
        this.ambushToastTimer = 1.6;
      }
    }

    _applyShinobiHurt(e, knockDir, hasSwords, isHeavy) {
      e.hurtStreak = (e.hurtStreak || 0) + 1;
      e.state = 'hurt';
      e.attackType = null;
      e.attackMove = '';
      e.hurtTimer = isHeavy ? 0.30 : 0.21;
      e.attackCooldown = Math.max(e.attackCooldown, 0.22);
      e.vx = (knockDir || 1) * (isHeavy ? 255 : 155);
      if (isHeavy) {
        e.vy = -215;
        e.onGround = false;
      }
      e.facing = -(knockDir || 1);
      e.fighter.setAction('hurt');
      e.fighter.offsetX = 0;
      e.fighter.offsetY = 0;
      this._spawnBloodBurst(e.x + e.w * 0.5, e.y + e.h * 0.45, knockDir || 1, hasSwords, isHeavy, false);
      if (e.hurtStreak % 2 === 1) this._triggerShout(e, 'hurt', false);
      if (window.sakuraAudio && typeof window.sakuraAudio.playBanditHurt === 'function') {
        window.sakuraAudio.playBanditHurt(hasSwords, isHeavy);
      }
    }

    // =========================================================================
    // KAEL -> SHINOBI COMBAT HIT INTERFACES (Full Parity with Bandit System!)
    // =========================================================================
    applyPlayerMeleeBox(player, reachX, unarmedDmg, swordDmg, isHeavy, hitSet, hitType, isSpaceCombo) {
      if (!this.ambushTriggered) return 0;
      const hasSwords = player && player.weapon === 'dual-swords';
      const baseDmg = Math.round(hasSwords ? swordDmg : unarmedDmg);
      const px = player.x + player.w * 0.5;
      const pTop = player.y - 18;
      const pBot = player.y + player.h + 26;
      const f = player.facing || 1;
      let hits = 0;

      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.hp <= 0 || e.state === 'dead') continue;
        if (hitSet && hitSet.has(e.id)) continue;

        const ex = e.x + e.w * 0.5;
        const forwardDx = (ex - px) * f;
        const overlapY = (e.y + e.h >= pTop) && (e.y <= pBot);
        if (forwardDx >= -26 && forwardDx <= reachX + e.w * 0.5 && overlapY) {
          if (hitSet) hitSet.add(e.id);
          hits++;

          // Authentic Pure-Steel Guard Parry when Shinobi is in `guard` stance against light hits!
          const blockedBySteel = e.state === 'guard' && !isHeavy && !isSpaceCombo;
          const dmg = blockedBySteel ? Math.max(5, Math.round(baseDmg * 0.35)) : baseDmg;

          e.hp = Math.max(0, e.hp - dmg);
          e.hitFlash = 0.22;
          this.vfx.spawnSteelSparks(ex - f * 10, e.y + e.h * 0.44, blockedBySteel ? 18 : (hasSwords ? 12 : 7), blockedBySteel ? 1.25 : 1.0);

          this.floatNums.push({
            x: ex + (Math.random() - 0.5) * 14,
            y: e.y - 12,
            vy: -74,
            text: blockedBySteel ? `STEEL GUARD -${dmg}` : (hasSwords ? `-${dmg}!` : `-${dmg}`),
            color: blockedBySteel ? '#e2e8f0' : (hasSwords ? '#ffe26a' : '#dce6f0'),
            big: hasSwords || !!isHeavy || blockedBySteel,
            life: 0,
            maxLife: 0.74
          });

          if (e.hp <= 0) {
            this._killShinobi(e, f, hasSwords, isHeavy);
          } else if (blockedBySteel) {
            e.vx = f * 85;
            e.guardTimer = 0;
            e.attackCooldown = 0;
            this._triggerShout(e, 'parry', false);
            // Immediate counter-slash after parrying Kael's light hit!
            this._startKenjutsuAttack(e, e.variant === 'akakage' ? 'zDepthSpin' : 'piercingThrust');
          } else {
            this._applyShinobiHurt(e, f, hasSwords, isHeavy);
          }
        }
      }
      return hits;
    }

    applyPlayerHit(hitX, hitY, radius, unarmedDmg, swordDmg, player, knockDir, isHeavy, hitType) {
      if (!this.ambushTriggered) return 0;
      const hasSwords = player && player.weapon === 'dual-swords';
      const dmg = Math.round(hasSwords ? swordDmg : unarmedDmg);
      let hits = 0;

      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.hp <= 0 || e.state === 'dead') continue;
        const ex = e.x + e.w * 0.5;
        const ey = e.y + e.h * 0.52;
        const dx = ex - hitX;
        const dy = ey - hitY;
        const hitR = radius + e.w * 0.56;
        if (dx * dx + dy * dy <= hitR * hitR) {
          hits++;
          e.hp = Math.max(0, e.hp - dmg);
          e.hitFlash = 0.22;
          this.vfx.spawnSteelSparks(ex, ey - 8, hasSwords ? 12 : 7, 1.0);

          this.floatNums.push({
            x: ex + (Math.random() - 0.5) * 14,
            y: e.y - 12,
            vy: -70,
            text: hasSwords ? `-${dmg}!` : `-${dmg}`,
            color: hasSwords ? '#ffe26a' : '#dce6f0',
            big: hasSwords || !!isHeavy,
            life: 0,
            maxLife: 0.72
          });

          const dir = knockDir || (ex >= (player.x + player.w * 0.5) ? 1 : -1);
          if (e.hp <= 0) {
            this._killShinobi(e, dir, hasSwords, isHeavy);
          } else {
            this._applyShinobiHurt(e, dir, hasSwords, isHeavy);
          }
        }
      }
      return hits;
    }

    _damagePlayer(player, dmg, knockDir, msg, strikeZone, strikeY) {
      if (player.isDodging) {
        if (this.playerHitCooldown <= 0) {
          this.playerHitCooldown = 0.24;
          this.floatNums.push({
            x: player.x + player.w * 0.5, y: player.y - 14, vy: -70,
            text: 'DODGE!', color: '#7ff2ff', big: true, life: 0, maxLife: 0.65
          });
        }
        return;
      }

      if (player.isGuarding) {
        if (this.playerHitCooldown <= 0) {
          this.playerHitCooldown = 0.14;
          if (typeof player._onGuardBlock === 'function') player._onGuardBlock(knockDir, strikeZone, strikeY);
          this.vfx.spawnSteelSparks(player.x + player.w * 0.5 + (player.facing || 1) * 18, strikeY || (player.y + 42), 16, 1.2);
          const isSword = player.weapon === 'dual-swords';
          this.floatNums.push({
            x: player.x + player.w * 0.5, y: player.y - 16, vy: -68,
            text: isSword ? 'STEEL PARRY!' : 'BLOCKED!', color: isSword ? '#dfefff' : '#8ceeff', big: true, life: 0, maxLife: 0.68
          });
          this.ambushToast = isSword ? 'Pure Steel Clash! Parried Shinobi Cut (+1 EN)' : 'Guarded Shinobi Strike! (+1 EN)';
          this.ambushToastTimer = 1.25;
        }
        return;
      }

      if (this.playerHitCooldown > 0) return;
      this.playerHitCooldown = 0.42;
      this.damageFlashTimer = 0.42;
      if (typeof player.maxHp !== 'number') player.maxHp = 200;
      if (typeof player.hp !== 'number') player.hp = player.maxHp;
      player.hp = Math.max(0, player.hp - dmg);
      // Grounded crisp hit flinch — no icy backward sliding!
      player.vx = (knockDir || -1) * (dmg >= 18 ? 115 : 65);
      if (dmg >= 19 && player.onGround) {
        player.vy = -140;
        player.onGround = false;
      }
      player.angryTimer = 3.0;
      if (window.sakuraAudio && typeof window.sakuraAudio.playPlayerHurt === 'function') {
        window.sakuraAudio.playPlayerHurt(dmg >= 14);
      }

      this.floatNums.push({
        x: player.x + player.w * 0.5,
        y: player.y - 12,
        vy: -66,
        text: `-${dmg}`,
        color: '#ff6370',
        big: dmg >= 14,
        life: 0,
        maxLife: 0.78
      });

      if (player.isDead) return;
      if (player.hp <= 0) {
        this.playerHitCooldown = 2.5;
        this.projectiles.length = 0;
        this.ambushToast = 'Kael has fallen on Crimson Bridge!';
        this.ambushToastTimer = 1.8;
        const doRespawn = () => {
          // Clean respawn just west of the Crimson Bridge grove with full HP + 2.2s invulnerability
          player.x = 23540;
          player.y = this._getGroundY(23540, -760) - player.h;
          player.vx = 0; player.vy = 0;
          player.onGround = true;
          player.facing = 1;
          player.hp = player.maxHp;
          player.spinAngle = 0;
          player.yawAngle = 0;
          this.playerHitCooldown = 2.2;
          this.projectiles.length = 0;
          this.ambushToast = 'Defeated on Crimson Bridge! Respawned at West Grove (Full HP).';
          this.ambushToastTimer = 2.8;
        };
        if (typeof player.triggerDeath === 'function') {
          player.triggerDeath(doRespawn, { knockDir: knockDir || -1, duration: 1.75 });
        } else {
          doRespawn();
        }
      } else if (msg) {
        this.ambushToast = `${msg} (-${dmg} HP)`;
        this.ambushToastTimer = 1.5;
      }
    }

    // =========================================================================
    // MAIN UPDATE LOOP — BRIDGE AMBUSH + REALISTIC KENJUTSU CHOREOGRAPHY
    // =========================================================================
    update(dt, player, time) {
      if (this.playerHitCooldown > 0) this.playerHitCooldown = Math.max(0, this.playerHitCooldown - dt);
      if (this.globalShoutCooldown > 0) this.globalShoutCooldown = Math.max(0, this.globalShoutCooldown - dt);
      if (this.ambushToastTimer > 0) this.ambushToastTimer = Math.max(0, this.ambushToastTimer - dt);
      if (this.damageFlashTimer > 0) this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);

      const px = player.x + player.w * 0.5;
      const py = player.y + player.h * 0.5;

      // Early exit when Kael is far from Crimson Bridge (saves 5 Verlet cloth physics solvers in Areas 1-9!)
      if (!this.ambushTriggered && (px < 22400 || player.y > -460)) return;
      if (this.ambushTriggered && this.getAliveCount() === 0 && px > 25800 &&
          this.projectiles.length === 0 && this.bloodParticles.length === 0 &&
          this.smokePuffs.length === 0 && this.floatNums.length === 0) {
        return;
      }

      // Trigger Masked Shinobi ambush from the Crimson Slope Bridge when Kael approaches!
      if (!this.ambushTriggered && px > TRIGGER_X && player.y < -520) {
        this.ambushTriggered = true;
        this.ambushToast = 'CRIMSON BRIDGE AMBUSH! 5 Masked Shinobi (3 Raijin • 2 Akakage)';
        this.ambushToastTimer = 3.4;
        for (let i = 0; i < this.enemies.length; i++) {
          const e = this.enemies[i];
          this._spawnSmokePoof(e.x + e.w * 0.5, e.y + e.h * 0.55, e.accent);
          this.vfx.spawnDust(e.x + e.w * 0.5, e.y + e.h, 5, 0.9);
        }
        if (this.enemies[0]) this._triggerShout(this.enemies[0], 'battle', true);
      }

      // Count active melee attackers on each side of Kael (max 2 total, max 1 per side -> ZERO dogpiling!)
      let leftAttackers = 0;
      let rightAttackers = 0;
      for (let i = 0; i < this.enemies.length; i++) {
        const en = this.enemies[i];
        if (en.state === 'attack') {
          if ((en.x + en.w * 0.5) < px) leftAttackers++;
          else rightAttackers++;
        }
      }

      const prevXs = new Array(this.enemies.length);
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        prevXs[i] = e.x;
        e.animTime += dt;
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
        if (e.shoutTimer > 0) e.shoutTimer = Math.max(0, e.shoutTimer - dt);
        if (e.shoutCooldown > 0) e.shoutCooldown = Math.max(0, e.shoutCooldown - dt);
        if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
        if (e.shurikenCooldown > 0) e.shurikenCooldown = Math.max(0, e.shurikenCooldown - dt);
        if (e.leapCooldown > 0) e.leapCooldown = Math.max(0, e.leapCooldown - dt);

        if (e.state === 'dead') {
          if (e.deadTimer > 15.0) continue;
          e.deadTimer += dt;
          e.vx *= Math.pow(0.06, dt);
          e.vy += GRAVITY * dt;
          e.x = clamp(e.x + e.vx * dt, ARENA_MIN_X, ARENA_MAX_X);
          e.y += e.vy * dt;
          const surfY = this._getGroundY(e.x + e.w * 0.5, e.y + e.h);
          if (e.y + e.h >= surfY) {
            e.y = surfY - e.h;
            e.vy = 0;
            e.onGround = true;
          }
          e.fighter.facing = e.facing;
          e.fighter.hitFlash = e.hitFlash;
          e.fighter.update(dt, time, e.x + e.w * 0.5, e.y + e.h);
          continue;
        }

        const ex = e.x + e.w * 0.5;
        const dx = px - ex;
        const absDx = Math.abs(dx);
        const dirToPlayer = dx >= 0 ? 1 : -1;
        const onLeftOfPlayer = ex < px;

        if (!this.ambushTriggered) {
          e.state = 'idle';
          e.vx = 0;
          e.facing = -1;
          if (e.fighter.state !== 'idle') e.fighter.setAction('idle');
        } else if (e.state === 'hurt') {
          e.hurtTimer -= dt;
          e.vx *= Math.pow(0.04, dt);
          if (e.hurtTimer <= 0) {
            // Quick crisp back-hop then straight back into sword exchanges
            e.state = 'retreat';
            e.retreatTimer = 0.15;
          }
        } else if (e.state === 'retreat') {
          e.retreatTimer -= dt;
          e.facing = dirToPlayer;
          const retreatDir = -dirToPlayer;
          const hitEdge = (retreatDir < 0 && e.x <= ARENA_MIN_X + 12) || (retreatDir > 0 && e.x >= ARENA_MAX_X - 12);
          if (hitEdge || e.retreatTimer <= 0) {
            e.vx = 0;
            e.state = 'circle';
            e.fighter.setAction('idle');
          } else {
            e.vx = lerp(e.vx, retreatDir * e.speed * 0.78, clamp(dt * 10, 0, 1));
          }
        } else if (e.state === 'leap') {
          // Acrobatic 360° Shinobi Vault-Leap cleanly over Kael to the opposite side!
          e.leapTimer = (e.leapTimer || 0) + dt;
          e.vx = lerp(e.vx, e.leapDir * 315, clamp(dt * 5, 0, 1));
          e.facing = e.leapDir;
          if (e.fighter.state !== 'vaultLeap') e.fighter.setAction('vaultLeap');
          if (e.leapTimer > 1.15) {
            e.state = 'chase';
            e.facing = dirToPlayer;
            e.fighter.setAction('idle');
          }
        } else if (e.state === 'guard') {
          e.guardTimer -= dt;
          e.facing = dirToPlayer;
          e.vx *= Math.pow(0.05, dt);
          if (e.guardTimer <= 0) {
            e.state = 'chase';
            e.fighter.setAction('idle');
          }
        } else if (e.state === 'attack') {
          this._stepKenjutsuAttack(e, dt, player, ex, px, py);
        } else {
          const totalActive = leftAttackers + rightAttackers;
          const sideCount = onLeftOfPlayer ? leftAttackers : rightAttackers;
          const canEngageMelee = totalActive < 2 && sideCount < 1;
          this._stepShinobiAI(e, dt, ex, px, absDx, dirToPlayer, i, canEngageMelee, player);
          if (e.state === 'attack') {
            if (onLeftOfPlayer) leftAttackers++;
            else rightAttackers++;
          }
        }

        // Physics + smooth arched Crimson Bridge & slope ground tracking
        e.vy += GRAVITY * dt;
        e.x = clamp(e.x + e.vx * dt, ARENA_MIN_X, ARENA_MAX_X);
        e.y += e.vy * dt;
        const surfY = this._getGroundY(e.x + e.w * 0.5, e.y + e.h);
        if (e.y + e.h >= surfY) {
          e.y = surfY - e.h;
          const wasFalling = e.vy >= 0;
          e.vy = 0;
          e.onGround = true;
          if (e.state === 'leap' && (wasFalling || (e.leapTimer || 0) > 0.14)) {
            // Landed cleanly on the other side of Kael -> smooth, instant turn & surprise sword attack!
            const toKael = (px >= e.x + e.w * 0.5) ? 1 : -1;
            e.facing = toKael;
            e.fighter.offsetX = 0;
            e.fighter.offsetY = 0;
            this.vfx.spawnDust(e.x + e.w * 0.5, e.y + e.h, 4, 0.8);
            const landDist = Math.abs(px - (e.x + e.w * 0.5));
            if (landDist <= 175) {
              e.vx = toKael * 145;
              const quickMoves = ['twinHorizontal', 'risingUppercut', 'piercingThrust'];
              this._startKenjutsuAttack(e, quickMoves[e.attackIndex++ % quickMoves.length]);
            } else {
              e.state = 'chase';
              e.vx = toKael * e.speed;
              e.attackCooldown = 0;
              e.fighter.setAction('sprint');
            }
          }
        } else {
          e.onGround = false;
        }
      }

      // Smart anti-clump separation: waiting ninjas yield cleanly; leaping ninjas in mid-air are NEVER bumped!
      for (let i = 0; i < this.enemies.length; i++) {
        const a = this.enemies[i];
        if (a.state === 'dead' || a.state === 'leap') continue;
        for (let j = i + 1; j < this.enemies.length; j++) {
          const b = this.enemies[j];
          if (b.state === 'dead' || b.state === 'leap') continue;
          const sep = (b.x + b.w * 0.5) - (a.x + a.w * 0.5);
          const minSep = (a.state === 'attack' || b.state === 'attack') ? 54 : 78;
          if (Math.abs(sep) < minSep) {
            const diff = minSep - Math.abs(sep);
            const sgn = sep >= 0 ? 1 : -1;
            const aBusy = (a.state === 'attack' || a.state === 'chase');
            const bBusy = (b.state === 'attack' || b.state === 'chase');
            const wA = (aBusy && !bBusy) ? 0.15 : ((!aBusy && bBusy) ? 0.85 : 0.5);
            const wB = 1 - wA;
            a.x = clamp(a.x - sgn * diff * wA, ARENA_MIN_X, ARENA_MAX_X);
            b.x = clamp(b.x + sgn * diff * wB, ARENA_MIN_X, ARENA_MAX_X);
          }
        }
      }

      // Final rig sync AFTER separation/clamping -> guarantees ZERO running-in-place!
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.state === 'dead') continue;
        const actualMoved = Math.abs(e.x - prevXs[i]);
        if (e.state === 'chase' || e.state === 'circle' || e.state === 'retreat') {
          if (actualMoved > 0.75) {
            if (e.fighter.state !== 'sprint') e.fighter.setAction('sprint');
          } else {
            if (e.fighter.state !== 'idle') e.fighter.setAction('idle');
          }
        }
        const surfY = this._getGroundY(e.x + e.w * 0.5, e.y + e.h);
        if (e.onGround) e.y = surfY - e.h;
        const animDt = e.state === 'attack' ? dt * e.attackSpeed : dt;
        e.fighter.facing = e.facing;
        e.fighter.hitFlash = e.hitFlash;
        e.fighter.update(animDt, time, e.x + e.w * 0.5, e.y + e.h);

        // HARD VISUAL BARRIER: Keep a clean dueling gap so shinobi attack lunges NEVER overlap Kael's Z-plane!
        if (!player.isDodging && e.state !== 'leap' && Math.abs((player.y + player.h) - (e.y + e.h)) <= 56) {
          const baseSide = (e.x + e.w * 0.5) >= px ? 1 : -1;
          const liveX = e.fighter.homeX + e.fighter.offsetX;
          const minVisualDist = 66;
          if (baseSide > 0 && liveX < px + minVisualDist) {
            e.fighter.offsetX = (px + minVisualDist) - e.fighter.homeX;
          } else if (baseSide < 0 && liveX > px - minVisualDist) {
            e.fighter.offsetX = (px - minVisualDist) - e.fighter.homeX;
          }
        }
      }

      this.vfx.update(dt);
      this._updateProjectilesAndFX(dt, player);
    }

    _stepShinobiAI(e, dt, ex, px, absDx, dirToPlayer, idx, canEngageMelee, player) {
      e.facing = dirToPlayer;
      const isRed = e.variant === 'akakage';

      // Flanker dynamically chooses the opposite side of Kael's facing!
      const preferredSide = e.role === 'flanker' ? -(player.facing || 1) : e.slotSide;
      const currentSide = ex >= px ? 1 : -1;

      // 0. RARE Acrobatic 360° Cross-Over Spin-Leap OVER Kael (Left -> Right or Right -> Left) -> Instant Attack on Landing!
      const cornered = (e.x < ARENA_MIN_X + 110 && dirToPlayer > 0 && absDx < 175) ||
                       (e.x > ARENA_MAX_X - 110 && dirToPlayer < 0 && absDx < 175);
      if (e.onGround && e.leapCooldown <= 0 && cornered) {
        e.state = 'leap';
        e.leapDir = dirToPlayer;
        e.leapTimer = 0;
        e.facing = dirToPlayer;
        e.vy = -595;
        e.vx = dirToPlayer * 315;
        e.y -= 4;
        e.onGround = false;
        e.leapCooldown = 6.0 + Math.random() * 3.5;
        e.fighter.setAction('vaultLeap');
        this.vfx.spawnDust(ex, e.y + e.h, 5, 0.9);
        this._spawnSmokePoof(ex, e.y + e.h * 0.65, e.accent);
        return;
      }

      // 1. If this shinobi is READY and has an open melee slot -> rush in fast and strike (with a rare ~20% 360° flip-over ambush!)
      if (canEngageMelee && e.attackCooldown <= 0) {
        const strikeRange = isRed ? 158 : 144;
        if (absDx <= strikeRange) {
          if (e.onGround && e.leapCooldown <= 0 && Math.random() < (isRed ? 0.26 : 0.20)) {
            e.state = 'leap';
            e.leapDir = dirToPlayer;
            e.leapTimer = 0;
            e.facing = dirToPlayer;
            e.vy = -595;
            e.vx = dirToPlayer * 315;
            e.y -= 4;
            e.onGround = false;
            e.leapCooldown = 6.0 + Math.random() * 3.5;
            e.fighter.setAction('vaultLeap');
            this.vfx.spawnDust(ex, e.y + e.h, 5, 0.9);
            this._spawnSmokePoof(ex, e.y + e.h * 0.65, e.accent);
            return;
          }
          const move = e.moves[e.attackIndex++ % e.moves.length];
          this._startKenjutsuAttack(e, move);
          return;
        }
        // Crisp focused dash-in to engage Kael directly
        const targetX = clamp(px + preferredSide * e.slotDist * 0.72, ARENA_MIN_X + 30, ARENA_MAX_X - 30);
        const toTarget = targetX - ex;
        e.state = 'chase';
        e.vx = lerp(e.vx, Math.sign(toTarget) * e.speed * 1.0, clamp(dt * 10, 0, 1));
        if (e.fighter.state !== 'sprint') e.fighter.setAction('sprint');
        return;
      }

      // 2. Otherwise: HOLD DISCIPLINED PERIMETER! Never mob Kael while another shinobi is dueling!
      // Both Red & Yellow shinobi occasionally take a sharp Pure-Steel Guard stance (parries light hits & counters!)
      if (absDx < 185 && absDx > 85 && Math.random() < (isRed ? 0.022 : 0.012)) {
        e.state = 'guard';
        e.guardTimer = 0.55;
        e.fighter.setAction('steelParry');
        return;
      }

      // Skirmisher / Stalker throws crisp fast shurikens from the outer perimeter to keep pressure up!
      if (absDx > 195 && absDx < 520 && e.shurikenCooldown <= 0 && (e.role === 'skirmisher' || e.role === 'stalker' || Math.random() < 0.012)) {
        this._launchShurikenVolley(e, px, ex);
        e.shurikenCooldown = 2.6 + Math.random() * 1.4;
        return;
      }

      // Hold clean outer tactical ring (`holdDist`: 185..280px) with smooth shinobi pacing
      const ringX = clamp(px + preferredSide * e.holdDist, ARENA_MIN_X + 35, ARENA_MAX_X - 35);
      const toRing = ringX - ex;
      if (absDx < 110) {
        // Back off cleanly if Kael runs toward a waiting shinobi
        e.state = 'retreat';
        e.retreatTimer = 0.34;
        return;
      }
      if (Math.abs(toRing) > 28) {
        e.state = 'chase';
        e.vx = lerp(e.vx, Math.sign(toRing) * e.speed * 0.86, clamp(dt * 9, 0, 1));
        if (e.fighter.state !== 'sprint') e.fighter.setAction('sprint');
      } else {
        e.state = 'circle';
        const pace = Math.sin(e.animTime * 2.5 + idx * 2.1) * 52;
        e.vx = lerp(e.vx, pace, clamp(dt * 7, 0, 1));
        if (Math.abs(e.vx) > 36) {
          if (e.fighter.state !== 'sprint') e.fighter.setAction('sprint');
        } else if (e.fighter.state !== 'idle') {
          e.fighter.setAction('idle');
        }
      }
    }

    _launchShurikenVolley(e, px, ex) {
      const ey = e.y + e.h * 0.44;
      const isRed = e.variant === 'akakage';
      for (let k = 0; k < 2; k++) {
        const ang = (e.facing > 0 ? 0 : Math.PI) + (k === 0 ? -0.04 : 0.05);
        const spd = 520 + k * 40;
        this.projectiles.push({
          x: ex + e.facing * 20,
          y: ey - 5 + k * 9,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          dir: e.facing,
          rot: 0,
          dmg: isRed ? 10 : 8,
          accent: e.accentBright,
          ownerName: e.shortName,
          life: 0,
          maxLife: 1.4
        });
      }
      e.fighter.setAction('twinHorizontal');
      this.vfx.spawnSteelSparks(ex + e.facing * 18, ey, 6, 0.8);
    }

    _startKenjutsuAttack(e, moveName) {
      const script = ATTACK_SCRIPTS[moveName] || ATTACK_SCRIPTS.twinHorizontal;
      e.state = 'attack';
      e.attackType = moveName;
      e.attackMove = moveName;
      e.attackElapsed = 0;
      // Faster, snappier attack duration scaled by e.attackSpeed!
      e.attackDuration = script.dur / e.attackSpeed;
      e.attackHitMask = 0;
      e.fighter.setAction(moveName);
      if (Math.random() < 0.48) this._triggerShout(e, 'battle', false);
    }

    _stepKenjutsuAttack(e, dt, player, ex, px, py) {
      e.attackElapsed += dt;
      const script = ATTACK_SCRIPTS[e.attackType] || ATTACK_SCRIPTS.twinHorizontal;
      const p = clamp(e.attackElapsed / e.attackDuration, 0, 1);
      const isRed = e.variant === 'akakage';

      // Grounded controlled kenjutsu lunge speed — stops cleanly before stepping into Kael's personal space!
      const tooClose = Math.abs(px - ex) <= 78 && ((px - ex) * e.facing > 0);
      if (tooClose) {
        e.vx *= Math.pow(0.02, dt);
      } else if (e.attackType === 'piercingThrust') {
        e.vx = (p > 0.18 && p < 0.56) ? e.facing * 175 : e.vx * Math.pow(0.05, dt);
      } else {
        e.vx = (p > 0.16 && p < 0.65) ? e.facing * 90 : e.vx * Math.pow(0.06, dt);
      }

      // Check each realistic multi-hit window synchronized with ShinobiFighter's steel arcs!
      const liveX = e.fighter.homeX + e.fighter.offsetX;
      const liveY = (e.fighter.groundY + e.fighter.offsetY) - e.h * 0.52;
      for (let h = 0; h < script.hits.length; h++) {
        const bit = 1 << h;
        if (e.attackHitMask & bit) continue;
        const hw = script.hits[h];
        if (p >= hw.at) {
          e.attackHitMask |= bit;
          const distX = Math.abs(px - liveX);
          const inFront = e.attackType === 'zDepthSpin' || ((px - liveX) * e.facing >= -28);
          const inY = Math.abs(py - liveY) < 72;
          if (inFront && distX <= hw.reach && inY) {
            const dmg = isRed ? hw.dmgA : hw.dmgR;
            this._damagePlayer(player, dmg, e.facing, `${e.shortName} ${hw.label}`, hw.zone, liveY);
          }
        }
      }

      if (e.attackElapsed >= e.attackDuration) {
        e.x = clamp(e.x + e.fighter.offsetX * 0.35, ARENA_MIN_X, ARENA_MAX_X);
        e.fighter.offsetX = 0;
        e.fighter.offsetY = 0;
        // Quick "hit & fade" shinobi back-hop then rapid re-engagement for frequent sword duels!
        e.state = 'retreat';
        e.retreatTimer = e.role === 'skirmisher' ? 0.22 : 0.16;
        e.attackType = null;
        e.attackMove = '';
        e.attackCooldown = (isRed ? 0.26 : 0.34) + Math.random() * 0.18;
      }
    }

    resolvePlayerBodyCollisions(player) {
      if (!this.ambushTriggered || player.isDodging) return;
      const px = player.x + player.w * 0.5;
      const pFeet = player.y + player.h;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.hp <= 0 || e.state === 'dead' || e.state === 'leap') continue;
        // Allow clean jump-overs when Kael leaps high above a shinobi
        if (Math.abs(pFeet - (e.y + e.h)) > 56) continue;
        const ex = e.x + e.w * 0.5;
        const dx = ex - px;
        // Clean sword-dueling gap (74px) so ninjas never overlap Kael's body/Z-plane!
        const minDist = 74;
        if (Math.abs(dx) < minDist) {
          const sgn = Math.abs(dx) > 0.5 ? (dx > 0 ? 1 : -1) : (player.facing || 1);
          const push = minDist - Math.abs(dx);
          // Push ONLY the shinobi out — Kael stays firmly planted (zero backward sliding!)
          e.x = clamp(e.x + sgn * push, ARENA_MIN_X, ARENA_MAX_X);
          if (e.vx * sgn < 0) e.vx = 0;
        }
      }
    }

    _updateProjectilesAndFX(dt, player) {
      const px = player.x + player.w * 0.5;
      const py = player.y + player.h * 0.5;

      // Early exit when Kael is far from Crimson Bridge (saves 5 Verlet cloth physics solvers in Areas 1-9!)
      if (!this.ambushTriggered && (px < 22400 || player.y > -460)) return;
      if (this.ambushTriggered && this.getAliveCount() === 0 && px > 25800 &&
          this.projectiles.length === 0 && this.bloodParticles.length === 0 &&
          this.smokePuffs.length === 0 && this.floatNums.length === 0) {
        return;
      }

      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.life += dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        pr.rot += dt * 24 * (pr.dir || 1);
        if (Math.abs(pr.x - px) < 26 && Math.abs(pr.y - py) < 42) {
          this._damagePlayer(player, pr.dmg, pr.dir, `${pr.ownerName} Shuriken!`, 'mid', pr.y);
          this.projectiles.splice(i, 1);
          continue;
        }
        if (pr.life >= pr.maxLife) this.projectiles.splice(i, 1);
      }

      for (let i = this.bloodParticles.length - 1; i >= 0; i--) {
        const bp = this.bloodParticles[i];
        bp.life += dt; bp.x += bp.vx * dt; bp.y += bp.vy * dt; bp.vy += 760 * dt;
        if (bp.life >= bp.maxLife) this.bloodParticles.splice(i, 1);
      }
      for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
        const sm = this.smokePuffs[i];
        sm.life += dt; sm.x += sm.vx * dt; sm.y += sm.vy * dt; sm.r += dt * 24;
        if (sm.life >= sm.maxLife) this.smokePuffs.splice(i, 1);
      }
      for (let i = this.floatNums.length - 1; i >= 0; i--) {
        const fn = this.floatNums[i];
        fn.life += dt; fn.y += fn.vy * dt; fn.vy *= Math.pow(0.18, dt);
        if (fn.life >= fn.maxLife) this.floatNums.splice(i, 1);
      }
    }

    // =========================================================================
    // CANVAS 2D RENDERING (Real ShinobiFighter Rigs + PureSteelVFX + HUD)
    // =========================================================================
    syncSVGs() {
      // Rendered directly in ultra-crisp Canvas2D with live Verlet cloth & 3D Z-depth yaw-spin!
    }

    renderShadows(ctx, camX) {
      // ctx is already translated by (0, -camY) in sakura_world.html Layer 7!
      ctx.save();
      ctx.translate(-camX, 0);
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.state === 'dead' && e.deadTimer > 15.0) continue;
        const sx = e.fighter.homeX - camX;
        if (sx < -220 || sx > 1520) continue;
        e.fighter.draw(ctx, true);
      }
      ctx.restore();
    }

    renderWorldFX(fgCtx, camX, logicalW) {
      fgCtx.save();

      // 1. Authentic Pure-Steel Kenjutsu VFX (Silver-White Sword Arcs, Thrust Streaks, 4-Point Parry Sparks, Dust)
      fgCtx.save();
      fgCtx.translate(-camX, 0);
      this.vfx.draw(fgCtx);
      fgCtx.restore();

      // 2. Smoke entrance/defeat puffs
      for (let i = 0; i < this.smokePuffs.length; i++) {
        const sm = this.smokePuffs[i];
        const sx = sm.x - camX;
        if (sx < -60 || sx > logicalW + 60) continue;
        fgCtx.globalAlpha = clamp(1 - sm.life / sm.maxLife, 0, 1) * 0.52;
        fgCtx.fillStyle = sm.color;
        fgCtx.beginPath(); fgCtx.arc(sx, sm.y, sm.r, 0, Math.PI * 2); fgCtx.fill();
      }
      fgCtx.globalAlpha = 1;

      // 3. Spinning pure-steel shurikens
      for (let i = 0; i < this.projectiles.length; i++) {
        const pr = this.projectiles[i];
        const sx = pr.x - camX;
        if (sx < -40 || sx > logicalW + 40) continue;
        fgCtx.save();
        fgCtx.translate(sx, pr.y);
        fgCtx.rotate(pr.rot);
        fgCtx.fillStyle = '#e2e8f0';
        fgCtx.strokeStyle = '#0f172a';
        fgCtx.lineWidth = 1.4;
        fgCtx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = k * (Math.PI * 0.5);
          fgCtx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
          fgCtx.lineTo(Math.cos(a + 0.35) * 3.5, Math.sin(a + 0.35) * 3.5);
        }
        fgCtx.closePath(); fgCtx.fill(); fgCtx.stroke();
        fgCtx.fillStyle = pr.accent;
        fgCtx.beginPath(); fgCtx.arc(0, 0, 2.6, 0, Math.PI * 2); fgCtx.fill();
        fgCtx.restore();
      }

      // 4. Blood bursts
      for (let i = 0; i < this.bloodParticles.length; i++) {
        const bp = this.bloodParticles[i];
        const sx = bp.x - camX;
        fgCtx.globalAlpha = clamp(1 - bp.life / bp.maxLife, 0, 1);
        fgCtx.fillStyle = bp.color;
        fgCtx.beginPath(); fgCtx.arc(sx, bp.y, bp.r, 0, Math.PI * 2); fgCtx.fill();
      }
      fgCtx.globalAlpha = 1;

      // 5. Overhead HP Bars & Battle Shouts (Faction-Colored Gold / Crimson)
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.hp <= 0 || e.state === 'dead') continue;
        const sx = (e.fighter.homeX + e.fighter.offsetX) - camX;
        if (sx < -70 || sx > logicalW + 70) continue;
        const barW = 50;
        const barX = sx - barW * 0.5;
        const barY = (e.fighter.groundY + e.fighter.offsetY) - e.h - 16;
        const pct = clamp(e.hp / e.maxHp, 0, 1);

        fgCtx.fillStyle = 'rgba(12, 10, 18, 0.80)';
        fgCtx.fillRect(barX - 1.5, barY - 1.5, barW + 3, 8);
        fgCtx.fillStyle = e.accentBright;
        fgCtx.fillRect(barX, barY, barW * pct, 5);
        fgCtx.strokeStyle = 'rgba(255,255,255,0.28)';
        fgCtx.lineWidth = 1;
        fgCtx.strokeRect(barX - 1.5, barY - 1.5, barW + 3, 8);

        if (e.shoutTimer > 0 && e.shoutText) {
          const sa = clamp(e.shoutTimer / 0.25, 0, 1);
          fgCtx.globalAlpha = sa;
          fgCtx.font = '800 11px system-ui, sans-serif';
          const tw = fgCtx.measureText(e.shoutText).width;
          fgCtx.fillStyle = 'rgba(14, 12, 22, 0.86)';
          fgCtx.beginPath(); fgCtx.roundRect(sx - tw * 0.5 - 8, barY - 24, tw + 16, 18, 6); fgCtx.fill();
          fgCtx.strokeStyle = e.accentBright;
          fgCtx.lineWidth = 1.2;
          fgCtx.stroke();
          fgCtx.fillStyle = '#ffffff';
          fgCtx.textAlign = 'center';
          fgCtx.fillText(e.shoutText, sx, barY - 11.5);
          fgCtx.globalAlpha = 1;
        }
      }

      // 6. Floating Damage / Steel Parry / Dodge Numbers
      for (let i = 0; i < this.floatNums.length; i++) {
        const fn = this.floatNums[i];
        const sx = fn.x - camX;
        if (sx < -60 || sx > logicalW + 60) continue;
        fgCtx.globalAlpha = clamp(1 - fn.life / fn.maxLife, 0, 1);
        fgCtx.font = fn.big ? '900 16px system-ui, sans-serif' : '800 13px system-ui, sans-serif';
        fgCtx.textAlign = 'center';
        fgCtx.strokeStyle = '#0b0d12';
        fgCtx.lineWidth = 3.2;
        fgCtx.strokeText(fn.text, sx, fn.y);
        fgCtx.fillStyle = fn.color;
        fgCtx.fillText(fn.text, sx, fn.y);
      }
      fgCtx.restore();
    }

    renderScreenHUD(fgCtx, logicalW) {
      if (!this.ambushTriggered) return;
      const alive = this.getAliveCount();
      if (alive <= 0) return;

      let yellowAlive = 0, redAlive = 0;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.hp > 0 && e.state !== 'dead') {
          if (e.variant === 'raijin') yellowAlive++;
          else redAlive++;
        }
      }

      fgCtx.save();
      const panelW = 348;
      const panelH = 44;
      const px = (logicalW - panelW) * 0.5 + 24;
      const py = 126;
      const bx = px + 16;
      const barW = panelW - 32;
      const barY = py + 27;
      const barH = 8;
      const pct = alive / 5;

      const panelGrad = fgCtx.createLinearGradient(px, py, px, py + panelH);
      panelGrad.addColorStop(0, 'rgba(22, 24, 42, 0.56)');
      panelGrad.addColorStop(1, 'rgba(14, 16, 30, 0.46)');
      fgCtx.fillStyle = panelGrad;
      fgCtx.strokeStyle = 'rgba(246, 214, 148, 0.36)';
      fgCtx.lineWidth = 1.2;
      fgCtx.beginPath(); fgCtx.roundRect(px, py, panelW, panelH, 14); fgCtx.fill(); fgCtx.stroke();

      fgCtx.font = '700 11px "Cinzel", Georgia, serif';
      fgCtx.textAlign = 'left';
      fgCtx.textBaseline = 'alphabetic';
      fgCtx.fillStyle = '#fff5e4';
      fgCtx.fillText('CRIMSON SHINOBI SQUAD', bx, py + 19);

      fgCtx.font = '700 11px "Outfit", system-ui, sans-serif';
      fgCtx.textAlign = 'right';
      fgCtx.fillStyle = '#ffe5b8';
      fgCtx.fillText(`${alive}/5  (RAIJIN ${yellowAlive} • AKAKAGE ${redAlive})`, bx + barW, py + 19);

      // Sleek 3D pill progress bar
      fgCtx.fillStyle = 'rgba(6, 10, 20, 0.68)';
      fgCtx.beginPath(); fgCtx.roundRect(bx, barY, barW, barH, 99); fgCtx.fill();
      const barGrad = fgCtx.createLinearGradient(0, barY, 0, barY + barH);
      barGrad.addColorStop(0, '#ffe48f');
      barGrad.addColorStop(0.5, '#e89524');
      barGrad.addColorStop(1, '#a64312');
      fgCtx.fillStyle = barGrad;
      fgCtx.beginPath(); fgCtx.roundRect(bx + 1, barY + 1, Math.max(8, (barW - 2) * pct), barH - 2, 99); fgCtx.fill();
      fgCtx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      fgCtx.beginPath(); fgCtx.roundRect(bx + 4, barY + 1.8, Math.max(4, (barW - 8) * pct), 2.2, 99); fgCtx.fill();
      fgCtx.restore();
    }
  }

  window.SakuraCrimsonShinobi = SakuraCrimsonShinobi;
})();
