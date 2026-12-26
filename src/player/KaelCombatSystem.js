(function () {
  'use strict';

  /**
   * Kael Martial-Arts Fighting & Combo System (Modular)
   * ---------------------------------------------------
   *  - F / Left Click (Ground): SNAP_JAB -> HEAVY_CROSS -> FRONT_THRUST_KICK -> HIGH_RISING_KICK -> AIR_PUNCH -> FLYING_JUMP_KICK
   *  - Space + F: Low-to-Mid 360° Spinning Dive Strike (rotates 360° then dives low to strike near ground level!)
   *  - Landed melee hits build +4 Energy (+6 EN on Counter-Leap / +5 EN on Guard Parry) toward the G Super Shot!
   *  - Clean subtle white air-whoosh streaks so Kael's strikes remain 100% crisp and readable!
   */

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  const ATTACK_DEFS = {
    PARRY_COUNTER: {
      duration: 0.50, label: 'PARRY COUNTER!', lungeSpeed: 410, hopVy: 0, air: false,
      hitAt: 0.24, hitEnd: 0.68, reachX: 112, hitOffX: 72, hitOffY: -64, unarmedDmg: 22, swordDmg: 42, color: '#ffe26a', arcType: 'counter'
    },
    SNAP_JAB: {
      duration: 0.28, label: 'SNAP JAB', lungeSpeed: 235, hopVy: 0, air: false,
      hitAt: 0.24, hitEnd: 0.62, reachX: 76, hitOffX: 48, hitOffY: -64, unarmedDmg: 14, swordDmg: 28, color: '#ffffff', arcType: 'jab'
    },
    HEAVY_CROSS: {
      duration: 0.36, label: 'HEAVY CROSS', lungeSpeed: 295, hopVy: 0, air: false,
      hitAt: 0.26, hitEnd: 0.64, reachX: 84, hitOffX: 56, hitOffY: -62, unarmedDmg: 16, swordDmg: 34, color: '#ffffff', arcType: 'cross'
    },
    FRONT_THRUST_KICK: {
      duration: 0.40, label: 'FRONT THRUST KICK', lungeSpeed: 235, hopVy: 0, air: false,
      hitAt: 0.26, hitEnd: 0.66, reachX: 86, hitOffX: 54, hitOffY: -46, unarmedDmg: 16, swordDmg: 32, color: '#ffffff', arcType: 'frontKick'
    },
    HIGH_RISING_KICK: {
      duration: 0.48, label: 'HIGH RISING KICK', lungeSpeed: 235, hopVy: -310, air: false,
      hitAt: 0.30, hitEnd: 0.70, reachX: 86, hitOffX: 46, hitOffY: -78, unarmedDmg: 18, swordDmg: 36, color: '#ffffff', arcType: 'highKick'
    },
    AIR_PUNCH: {
      duration: 0.30, label: 'AIR PUNCH', lungeSpeed: 185, hopVy: 0, air: true,
      hitAt: 0.24, hitEnd: 0.68, reachX: 78, hitOffX: 46, hitOffY: -58, unarmedDmg: 15, swordDmg: 30, color: '#ffffff', arcType: 'jab'
    },
    FLYING_JUMP_KICK: {
      duration: 0.40, label: 'FLYING JUMP KICK', lungeSpeed: 270, hopVy: 0, air: true,
      hitAt: 0.22, hitEnd: 0.72, reachX: 88, hitOffX: 54, hitOffY: -42, unarmedDmg: 18, swordDmg: 36, color: '#ffffff', arcType: 'airKick'
    },
    SPINNING_DIVE_STRIKE: {
      duration: 1.18, label: 'DUAL CYCLONE SPIN', lungeSpeed: 215, hopVy: 0, air: false,
      hitAt: 0.14, hitEnd: 0.96, reachX: 90, hitOffX: 48, hitOffY: -62, unarmedDmg: 24, swordDmg: 48, color: '#ffffff', arcType: 'diveKick'
    }
  };

  // Ground tap-F sequence (1 clean strike per F press — includes the classic jump shots too!)
  const FIGHT_SEQUENCE = [
    { type: 'ATTACK', key: 'SNAP_JAB' },
    { type: 'ATTACK', key: 'HEAVY_CROSS' },
    { type: 'ATTACK', key: 'FRONT_THRUST_KICK' },
    { type: 'ATTACK', key: 'HIGH_RISING_KICK' },
    { type: 'JUMP_ATTACK', key: 'AIR_PUNCH' },
    { type: 'JUMP_ATTACK', key: 'FLYING_JUMP_KICK' }
  ];

  class KaelCombatSystem {
    constructor() {
      this.activeAttack = null;
      this.attackElapsed = 0;
      this.hitRegistered = false;
      this.diveStages = [false, false, false, false, false]; // [groundHit1, groundHit2, jumpLaunch, spinL2RHit, spinR2LHit]
      this.queuedJumpAttack = null;
      this.fightStepIndex = 0;
      this.comboHits = 0;
      this.comboTimer = 0;
      this.comboDirty = false;
      this.sparks = [];
      this.footDust = [];
      this.impactFlashes = [];
      this.afterimages = [];
      this.windPetals = [];
      this.afterimageAcc = 0;
      this.slowMoTimer = 0;
      this.slowMoScale = 1;
      this.guardHoldTime = 0;
      this.camKickX = 0;
      this.camKickY = 0;
      this.recoilTimer = 0;
      this.recoilDur = 0.20;
      this.banditSystem = null;
      this.hitEnemyIds = new Set();
      this.hitStopTimer = 0;

      // Active Guard (Hold E), Low Crouch / Stealth Crouch-Walk (Hold S/Down + A/D) & Kung-Fu Flips
      this.guarding = false;
      this.guardBufferTimer = 0;
      this.crouching = false;
      this.crouchWalkPhase = 0;
      this.guardFlash = 0;
      this.guardParryTimer = 0;
      this.guardParryMax = 0.24;
      this.guardZone = 'mid';
      this.guardStrikeAlt = 0;
      this.guardImpactY = 0;
      this.guardRings = [];
      this.dodgeActive = false;
      this.dodgeElapsed = 0;
      this.dodgeDuration = 0.66;
      this.dodgeDir = 1;
      this.dodgeIsBack = false;
      this.dodgeLaunched = false;
      this.dodgeLanded = false;
      this.dodgeCooldown = 0;

      // Projectile Counter-Leap (Press E against thrown shuriken/arrow -> deflect & leap straight to thrower!)
      this.counterLeapActive = false;
      this.counterLeapElapsed = 0;
      this.counterLeapDuration = 0.65;
      this.counterLeapVx = 420;
      this.counterLeapDir = 1;
      this.counterLeapLanded = false;
    }

    attachBanditSystem(bandits) {
      this.banditSystem = bandits;
    }

    isAttacking() {
      return this.activeAttack !== null;
    }

    isGuarding() {
      return this.guarding;
    }

    isCrouching() {
      return this.crouching;
    }

    isDodging() {
      return this.dodgeActive || this.counterLeapActive;
    }

    /**
     * Counter-Parry a thrown weapon (shuriken / arrow) when pressing E:
     * Deflects the projectile with sparks + shockwave and launches Kael into an acrobatic
     * ballistic counter-jump straight toward the enemy who threw it!
     */
    triggerProjectileCounterLeap(player, targetX, hitX, hitY) {
      if (!player) return false;
      const px = player.x + player.w * 0.5;
      const dir = (typeof targetX === 'number' ? targetX : (px + (player.facing || 1) * 260)) >= px ? 1 : -1;

      // Cancel guard/crouch/attack cleanly into the acrobatic counter-leap!
      this.activeAttack = null;
      this.attackElapsed = 0;
      this.hitRegistered = false;
      this.guarding = false;
      this.guardBufferTimer = 0;
      this.crouching = false;
      this.dodgeActive = false;
      player.isGuarding = false;
      player.isCrouching = false;
      player.yawAngle = 0;
      player.facing = dir;
      player.visualFacing = dir;
      player.turnTimer = 0;

      // Crisp steel parry impact + golden-cyan shockwave ring + +12 Energy reward!
      this.guardFlash = 0.30;
      this.hitStopTimer = 0.045;
      const sx = typeof hitX === 'number' ? hitX : (px + dir * 24);
      const sy = typeof hitY === 'number' ? hitY : (player.y + player.h * 0.44);
      const isSword = player.weapon === 'dual-swords';
      this.guardRings.push({ x: sx, y: sy, r: 8, maxR: 54, life: 0, maxLife: 0.28, isSword });
      this.guardRings.push({ x: px, y: player.y + player.h - 2, r: 6, maxR: 42, life: 0, maxLife: 0.24, isSword: false });
      this._spawnImpactSparks(sx, sy);
      if (window.sakuraAudio) {
        window.sakuraAudio.playGuardBlock(isSword);
        window.sakuraAudio.playKungFuFlip(false);
      }
      if (typeof player.energy === 'number' && typeof player.maxEnergy === 'number') {
        player.energy = Math.min(player.maxEnergy, player.energy + 2);
      }

      // Compute exact ballistic jump arc to land right in strike range (~48px) of the thrower!
      const rawDist = typeof targetX === 'number' ? Math.abs(targetX - px) : 260;
      const jumpDist = clamp(rawDist - 48, 125, 450);
      const launchVy = -clamp(440 + jumpDist * 0.36, 465, 610);
      const flightT = clamp((2 * Math.abs(launchVy)) / 1650, 0.52, 0.78);
      const launchVx = dir * clamp(jumpDist / flightT, 340, 680);

      this.counterLeapActive = true;
      this.counterLeapElapsed = 0;
      this.counterLeapDuration = flightT + 0.10;
      this.counterLeapVx = launchVx;
      this.counterLeapDir = dir;
      this.counterLeapLanded = false;

      player.isDodging = true;
      player.spinAngle = 0;
      player.vx = launchVx;
      player.vy = launchVy;
      player.onGround = false;
      player.coyote = 0;
      player.squashX = 0.82;
      player.squashY = 1.20;
      player.angryTimer = Math.max(player.angryTimer || 0, 1.4);
      return true;
    }

    _resolveGuardZone(player, strikeZone, hitY) {
      if (strikeZone === 'high' || strikeZone === 'mid' || strikeZone === 'low' || strikeZone === 'thrust') {
        return strikeZone;
      }
      if (typeof hitY === 'number') {
        const rel = hitY - player.y;
        if (rel < player.h * 0.36) return 'high';
        if (rel > player.h * 0.68) return 'low';
      }
      return 'mid';
    }

    _anticipateGuardTarget(player) {
      const px = player.x + player.w * 0.5;
      const boss = this.banditSystem && this.banditSystem.bossRef;
      if (boss && boss.isBossActive()) {
        const face = boss.x >= px ? 1 : -1;
        player.facing = face;
        player.visualFacing = face;
        if (boss.state === 'lunge_thrust') this.guardZone = 'thrust';
        else if (boss.state === 'normal_combo') {
          const prog = boss.stateDur > 0 ? (boss.stateTimer / boss.stateDur) : 0;
          this.guardZone = (prog < 0.26 || prog > 0.70) ? 'high' : 'low';
        } else {
          this.guardZone = 'mid';
        }
        return;
      }
      const enemies = (this.banditSystem && this.banditSystem.enemies) || [];
      const shinobis = (this.banditSystem && this.banditSystem.shinobiRef && this.banditSystem.shinobiRef.enemies) || [];
      const miniBoss = (this.banditSystem && this.banditSystem.miniBossRef && this.banditSystem.miniBossRef.isActive()) ? [this.banditSystem.miniBossRef] : [];
      const allTargets = (shinobis.length || miniBoss.length) ? enemies.concat(shinobis, miniBoss) : enemies;
      let closest = null;
      let bestDist = 230;
      for (let i = 0; i < allTargets.length; i++) {
        const e = allTargets[i];
        if (!e || e.dead || e.state !== 'attack') continue;
        const d = Math.abs((e.x + (e.w || 40) * 0.5) - px);
        if (d < bestDist) { bestDist = d; closest = e; }
      }
      if (closest) {
        const face = (closest.x + (closest.w || 40) * 0.5) >= px ? 1 : -1;
        player.facing = face;
        player.visualFacing = face;
        const mv = closest.attackMove || '';
        if (mv === 'kanabo_overhead_smash' || mv === 'sword_crescent_cut' || mv === 'risingUppercut' || mv === 'overheadCleave' || mv === 'kenjutsuCombo5' || mv === 'combo4' || mv === 'cloneBlitz' || mv === 'overheadSlam' || mv === 'omniSpinCombo') this.guardZone = 'high';
        else if (mv === 'knife_rising_ripper' || mv === 'sword_cross_fang' || mv === 'twinHorizontal' || mv === 'lowSweep') this.guardZone = 'low';
        else if (mv === 'knife_lunge_stab' || mv === 'piercingThrust' || mv === 'xCrossLunge') this.guardZone = 'thrust';
        else this.guardZone = 'mid';
      }
    }

    triggerGuardImpact(player, knockDir, strikeZone, hitY) {
      // Automatically turn Kael to face the exact direction the blocked shot/attack came from!
      if (knockDir) {
        const threatFace = knockDir > 0 ? -1 : 1;
        player.facing = threatFace;
        player.visualFacing = threatFace;
        player.turnTimer = 0;
      }
      const zone = this._resolveGuardZone(player, strikeZone, hitY);
      this.guardZone = zone;
      this.guardStrikeAlt ^= 1;
      const isPerfectParry = this.guardHoldTime <= 0.24;
      this.guardParryTimer = this.guardParryMax;
      this.guardFlash = isPerfectParry ? 0.38 : 0.28;
      this.hitStopTimer = isPerfectParry ? 0.082 : 0.042;
      if (isPerfectParry) {
        this.slowMoTimer = 0.14;
        this.slowMoScale = 0.34;
        this.camKickX = -(player.facing || 1) * 4.8;
        this.camKickY = -1.8;
      }
      const isSword = player.weapon === 'dual-swords';
      const f = player.facing || 1;
      const zoneY = zone === 'high' ? 0.16 : (zone === 'low' ? 0.76 : 0.44);
      const px = player.x + player.w * 0.5 + f * (zone === 'thrust' ? 34 : 28);
      const py = typeof hitY === 'number'
        ? clamp(hitY, player.y + 6, player.y + player.h - 10)
        : (player.y + player.h * zoneY);
      this.guardImpactY = py;
      this.guardRings.push({ x: px, y: py, r: 8, maxR: isPerfectParry ? 66 : 46, life: 0, maxLife: isPerfectParry ? 0.30 : 0.24, isSword });
      this._spawnImpactSparks(px, py, -f, isPerfectParry, isSword || isPerfectParry);
      if (isPerfectParry) {
        this.impactFlashes.push({ x: px, y: py, r: 28, isSword: true, isParry: true, life: 0, maxLife: 0.15 });
        this._spawnSwordWindPetals(px, py, -f, 8);
      }
      if (player.onGround) {
        this._spawnFootDust(player.x + player.w * 0.5, player.y + player.h, f, isPerfectParry ? 7 : 5);
      }
      if (window.sakuraAudio) window.sakuraAudio.playGuardBlock(isSword);
      player.vx = (knockDir || -f) * (isPerfectParry ? 85 : 125);
      player.squashX = 0.90;
      player.squashY = 1.09;
      if (typeof player.energy === 'number' && typeof player.maxEnergy === 'number') {
        player.energy = Math.min(player.maxEnergy, player.energy + (isPerfectParry ? 4 : 1));
      }
    }

    triggerKungFuFlip(player, dir, preserveFacing) {
      if (this.dodgeActive || this.dodgeCooldown > 0 || !dir) return false;
      // Can cancel guard, crouch, or recovery straight into an acrobatic Kung-Fu flip!
      this.activeAttack = null;
      this.attackElapsed = 0;
      this.hitRegistered = false;
      this.guarding = false;
      this.guardBufferTimer = 0;
      this.crouching = false;
      player.isGuarding = false;
      player.isCrouching = false;
      player.yawAngle = 0;

      // Keep Kael's forward combat facing locked toward the enemy when backflipping backward (zero turn-twitch!)
      if (preserveFacing) {
        player.facing = preserveFacing;
        player.visualFacing = preserveFacing;
      }
      player.turnTimer = 0;

      this.dodgeActive = true;
      this.dodgeDir = dir >= 0 ? 1 : -1;
      this.dodgeIsBack = (this.dodgeDir !== (player.facing || 1));
      this.dodgeCooldown = 0.16;
      this.dodgeLanded = false;
      player.isDodging = true;
      player.spinAngle = 0;

      if (player.onGround) {
        // Phase 1: Crisp 65ms on-ground athletic crouch-coil & arm set before explosive jump launch!
        this.dodgeElapsed = 0;
        this.dodgeLaunched = false;
        player.vx = this.dodgeDir * 95;
        player.squashX = 1.15;
        player.squashY = 0.85;
      } else {
        // Already airborne: launch straight into the mid-air arm-throw & acrobatic flip!
        this.dodgeElapsed = 0.065;
        this.dodgeLaunched = true;
        player.vy = Math.min(player.vy, this.dodgeIsBack ? -390 : -375);
        player.vx = this.dodgeDir * (this.dodgeIsBack ? 345 : 375);
        player.squashX = 0.84;
        player.squashY = 1.17;
        this.guardRings.push({ x: player.x + player.w * 0.5, y: player.y + player.h - 4, r: 6, maxR: 34, life: 0, maxLife: 0.22, isSword: false });
      }
      if (window.sakuraAudio) window.sakuraAudio.playKungFuFlip(this.dodgeIsBack);
      return true;
    }

    getLabel(player) {
      if (this.counterLeapActive) return 'COUNTER LEAP';
      if (this.dodgeActive) return this.dodgeIsBack ? 'BACK FLIP' : 'FRONT FLIP';
      if (this.guarding) return player && player.weapon === 'dual-swords' ? 'BLADE GUARD' : 'GUARD';
      if (this.crouching) return (player && Math.abs(player.vx) > 18) ? 'CROUCH WALK' : 'CROUCH';
      if (!this.activeAttack || !ATTACK_DEFS[this.activeAttack]) return null;
      const swords = player && player.weapon === 'dual-swords';
      if (this.activeAttack === 'SPINNING_DIVE_STRIKE') {
        const t = this.attackElapsed;
        if (t < 0.22) return swords ? 'TWIN SLASH' : 'GROUND PUNCH';
        if (t < 0.42) return swords ? 'BLADE CLEAVE' : 'GROUND KICK';
        if (t < 0.54) return 'LEAP UP';
        if (t < 0.82) return swords ? 'CYCLONE SPIN L→R' : 'TORNADO SPIN L→R';
        return swords ? 'REVERSE CYCLONE R→L!' : 'REVERSE TORNADO R→L!';
      }
      if (swords) {
        const map = {
          PARRY_COUNTER: 'PARRY COUNTER SLASH!',
          SNAP_JAB: 'TWIN SLASH',
          HEAVY_CROSS: 'CROSS CLEAVE',
          FRONT_THRUST_KICK: 'FANG SLASH KICK',
          HIGH_RISING_KICK: 'CRESCENT BLADE',
          AIR_PUNCH: 'AIR TWIN SLASH',
          FLYING_JUMP_KICK: 'FLYING DUAL SLASH'
        };
        if (map[this.activeAttack]) return map[this.activeAttack];
      }
      return ATTACK_DEFS[this.activeAttack].label;
    }

    triggerGroundTap(player) {
      if (this.activeAttack) return;
      const boss = this.banditSystem && this.banditSystem.bossRef;
      if (boss && boss.isBossActive() && boss.guardCounterReady) {
        this._beginAttack(player, 'PARRY_COUNTER');
        return;
      }
      if (!player.onGround) {
        // Mid-air F tap alternates Air Punch & Flying Jump Kick
        const airKey = (this.fightStepIndex++ % 2 === 0) ? 'AIR_PUNCH' : 'FLYING_JUMP_KICK';
        this._beginAttack(player, airKey);
        return;
      }
      const step = FIGHT_SEQUENCE[this.fightStepIndex % FIGHT_SEQUENCE.length];
      this.fightStepIndex = (this.fightStepIndex + 1) % FIGHT_SEQUENCE.length;
      if (step.type === 'JUMP_ATTACK') {
        player.vx = player.facing * 205;
        player.vy = -520;
        player.onGround = false;
        player.coyote = 0;
        player.squashX = 0.86;
        player.squashY = 1.16;
        this.queuedJumpAttack = step.key;
      } else {
        this._beginAttack(player, step.key);
      }
    }

    triggerHoldFSpaceCombo(player) {
      if (this.activeAttack) return false;
      // Hold F + Press Space: Ground Strike 1 -> Ground Strike 2 -> Leap -> 360° Horizontal Spin L→R -> Reverse 360° Spin R→L!
      this.diveStages = [false, false, false, false, false];
      player.spinAngle = 0;
      player.yawAngle = 0;
      this._beginAttack(player, 'SPINNING_DIVE_STRIKE');
      return true;
    }

    _beginAttack(player, key) {
      const def = ATTACK_DEFS[key];
      if (!def) return;
      this.activeAttack = key;
      this.attackElapsed = 0;
      this.hitRegistered = false;
      this.hitEnemyIds.clear();
      if (window.sakuraAudio && key !== 'SPINNING_DIVE_STRIKE') {
        const kind = (key === 'PARRY_COUNTER' || key === 'HEAVY_CROSS') ? 'heavy' : (key === 'HIGH_RISING_KICK' ? 'high' : (key === 'FRONT_THRUST_KICK' || key === 'FLYING_JUMP_KICK' ? 'kick' : 'jab'));
        window.sakuraAudio.playPlayerSwing(player.weapon === 'dual-swords', kind);
      }
      if (key === 'PARRY_COUNTER') {
        this.guardRings.push({
          x: player.x + player.w * 0.5, y: player.y + player.h - 2,
          r: 8, maxR: 52, life: 0, maxLife: 0.28, isSword: player.weapon === 'dual-swords'
        });
      }
      // Crisp athletic combat footwork: planted & grounded with dust scuff on basic strikes, explosive hop on rising kicks!
      if (def.hopVy && player.onGround) {
        player.vy = def.hopVy;
        player.vx = player.facing * (def.lungeSpeed * 0.94);
        player.onGround = false;
        player.coyote = 0;
        player.squashX = 0.89;
        player.squashY = 1.13;
        this._spawnFootDust(player.x + player.w * 0.5, player.y + player.h, -player.facing, 6);
      } else if (player.onGround) {
        // Planted martial-arts coil: brief knee-set & rear-foot scuff puff driving power from the hips!
        player.squashX = 1.07;
        player.squashY = 0.94;
        this._spawnFootDust(player.x + player.w * 0.5 - player.facing * 8, player.y + player.h, -player.facing, key === 'HEAVY_CROSS' || key === 'PARRY_COUNTER' ? 6 : 4);
      }
      if (key === 'HEAVY_CROSS' || key === 'PARRY_COUNTER' || key === 'HIGH_RISING_KICK' || key === 'SPINNING_DIVE_STRIKE') {
        this._spawnSwordWindPetals(player.x + player.w * 0.5 + player.facing * 26, player.y + player.h - 52, player.facing, key === 'SPINNING_DIVE_STRIKE' ? 10 : 6);
      }
    }

    triggerKoSlowMo() {
      this.slowMoTimer = Math.max(this.slowMoTimer, 0.20);
      this.slowMoScale = 0.28;
    }

    getTimeScale() {
      return this.slowMoTimer > 0 ? this.slowMoScale : 1;
    }

    _spawnSwordWindPetals(wx, wy, dir, count) {
      const f = dir || 1;
      const n = count || 6;
      for (let i = 0; i < n; i++) {
        const ang = (f > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.4;
        const spd = 110 + Math.random() * 190;
        this.windPetals.push({
          x: wx + (Math.random() - 0.5) * 24,
          y: wy + (Math.random() - 0.5) * 34,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30 - Math.random() * 45,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 14,
          sz: 2.6 + Math.random() * 2.4,
          col: i % 3 === 0 ? '#ffd8e8' : (i % 3 === 1 ? '#ffadc8' : '#fff0f6'),
          life: 0,
          maxLife: 0.45 + Math.random() * 0.35
        });
      }
      if (this.windPetals.length > 32) this.windPetals.splice(0, this.windPetals.length - 32);
    }

    _spawnAfterimage(player, tint) {
      this.afterimages.push({
        x: player.x + player.w * 0.5,
        y: player.y + player.h,
        facing: player.facing || 1,
        lean: (player.pose && player.pose.torsoLean) || 0,
        tint: tint || 'rgba(130, 198, 255, 0.32)',
        life: 0,
        maxLife: 0.16
      });
      if (this.afterimages.length > 6) this.afterimages.shift();
    }

    _spawnFootDust(wx, wy, dir, count) {
      const n = count || 4;
      for (let i = 0; i < n; i++) {
        this.footDust.push({
          x: wx + (Math.random() - 0.5) * 10,
          y: wy - 2 - Math.random() * 4,
          vx: (dir || -1) * (35 + Math.random() * 75),
          vy: -(16 + Math.random() * 38),
          r: 3.5 + Math.random() * 4.5,
          life: 0,
          maxLife: 0.24 + Math.random() * 0.16
        });
      }
      if (this.footDust.length > 24) this.footDust.splice(0, this.footDust.length - 24);
    }

    triggerHurtRecoil(player, dir) {
      this.recoilTimer = 0.22;
      this.recoilDur = 0.22;
      if (player && player.onGround) {
        this._spawnFootDust(player.x + player.w * 0.5, player.y + player.h, dir || -(player.facing || 1), 5);
      }
    }

    _registerHit(player, wx, wy, unarmedDmg, swordDmg, isHeavy) {
      this._spawnImpactSparks(wx, wy, player ? player.facing : 1, isHeavy, player && player.weapon === 'dual-swords');
    }

    _checkMeleeHits(player, reachX, unarmedDmg, swordDmg, isHeavy, hitType, isSpaceCombo) {
      if (!this.banditSystem) return 0;
      const swords = player.weapon === 'dual-swords';
      const reach = swords ? (reachX + 20) : reachX;
      const shotType = hitType || this.activeAttack || (isHeavy ? 'HEAVY_CROSS' : 'SNAP_JAB');
      const landed = this.banditSystem.applyPlayerMeleeBox(player, reach, unarmedDmg, swordDmg, !!isHeavy, this.hitEnemyIds, shotType, !!isSpaceCombo);
      if (landed > 0) {
        this.comboHits += landed;
        this.comboTimer = 1.8;
        this.comboDirty = true;
        // Grant +1/+2 EN per landed strike (never from swinging at empty air; very slow Energy gain!)
        if (typeof player.energy === 'number' && typeof player.maxEnergy === 'number') {
          player.energy = Math.min(player.maxEnergy, player.energy + (isHeavy ? 2 : 1));
        }
        // Visceral martial-arts impact freeze-frame, directional micro camera punch & contact flash!
        this.hitStopTimer = isHeavy ? 0.062 : 0.036;
        this.camKickX = (player.facing || 1) * (isHeavy ? 5.2 : 2.6);
        this.camKickY = isHeavy ? -2.2 : -1.0;
        player.squashX = isHeavy ? 1.14 : 1.09;
        player.squashY = isHeavy ? 0.88 : 0.92;
        const contactX = player.x + player.w * 0.5 + (player.facing || 1) * (swords ? 58 : 48);
        const contactY = player.y + player.h - 56;
        this._spawnImpactSparks(contactX, contactY, player.facing || 1, isHeavy, swords);
        this.impactFlashes.push({ x: contactX, y: contactY, r: isHeavy ? 22 : 14, isSword: swords, life: 0, maxLife: 0.11 });
        if (player.onGround) this._spawnFootDust(player.x + player.w * 0.5, player.y + player.h, -(player.facing || 1), isHeavy ? 5 : 3);
        // Enemy ground-skid dust & petal scatter burst on heavy strikes!
        if (isHeavy) {
          this._spawnFootDust(contactX + (player.facing || 1) * 14, player.y + player.h, player.facing || 1, 6);
          this._spawnSwordWindPetals(contactX, contactY, player.facing || 1, 6);
        }
      }
      return landed;
    }

    _spawnImpactSparks(wx, wy, dir, isHeavy, isSword) {
      const f = dir || 1;
      const count = isHeavy ? 9 : 6;
      for (let i = 0; i < count; i++) {
        const spread = (Math.random() - 0.5) * 1.45;
        const baseAng = f > 0 ? spread : (Math.PI + spread);
        const spd = (isHeavy ? 200 : 145) + Math.random() * 140;
        this.sparks.push({
          x: wx, y: wy,
          vx: Math.cos(baseAng) * spd,
          vy: Math.sin(baseAng) * spd - 25,
          len: (isSword ? 9 : 6) + (i % 3) * 3,
          col: isSword ? (i % 2 === 0 ? '#ffffff' : '#ffe49e') : '#fff4d2',
          life: 0, maxLife: isHeavy ? 0.22 : 0.16
        });
      }
      if (this.sparks.length > 36) this.sparks.splice(0, this.sparks.length - 36);
    }

    update(dt, player, keys) {
      // Track guard hold duration for Perfect Parry timing window
      if (this.guarding) this.guardHoldTime += dt;
      else this.guardHoldTime = 0;

      // Spawn fast anime motion afterimages (Zanzō) on heavy strikes, Parry Counters, Cyclone Spins & Kung-Fu Flips!
      const highSpeedMove = this.dodgeActive
        || this.activeAttack === 'PARRY_COUNTER'
        || this.activeAttack === 'HEAVY_CROSS'
        || this.activeAttack === 'HIGH_RISING_KICK'
        || this.activeAttack === 'SPINNING_DIVE_STRIKE';
      if (highSpeedMove) {
        this.afterimageAcc += dt;
        if (this.afterimageAcc >= 0.055) {
          this.afterimageAcc = 0;
          const tint = this.activeAttack === 'PARRY_COUNTER'
            ? 'rgba(255, 214, 108, 0.34)'
            : (player.weapon === 'dual-swords' ? 'rgba(138, 212, 255, 0.30)' : 'rgba(220, 82, 104, 0.26)');
          this._spawnAfterimage(player, tint);
        }
      } else {
        this.afterimageAcc = 0;
      }

      const kickDecay = Math.exp(-26 * dt);
      this.camKickX *= kickDecay;
      this.camKickY *= kickDecay;
      if (Math.abs(this.camKickX) < 0.05) this.camKickX = 0;
      if (Math.abs(this.camKickY) < 0.05) this.camKickY = 0;
      if (this.recoilTimer > 0) this.recoilTimer = Math.max(0, this.recoilTimer - dt);

      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        const ai = this.afterimages[i];
        ai.life += dt;
        if (ai.life >= ai.maxLife) this.afterimages.splice(i, 1);
      }
      for (let i = this.windPetals.length - 1; i >= 0; i--) {
        const wp = this.windPetals[i];
        wp.life += dt;
        wp.x += wp.vx * dt;
        wp.y += wp.vy * dt;
        wp.vx *= Math.pow(0.28, dt);
        wp.vy += 120 * dt;
        wp.rot += wp.vrot * dt;
        if (wp.life >= wp.maxLife) this.windPetals.splice(i, 1);
      }

      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= Math.pow(0.14, dt);
        sp.vy *= Math.pow(0.14, dt);
        if (sp.life >= sp.maxLife) this.sparks.splice(i, 1);
      }
      for (let i = this.footDust.length - 1; i >= 0; i--) {
        const d = this.footDust[i];
        d.life += dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vx *= Math.pow(0.20, dt);
        d.r += 10 * dt;
        if (d.life >= d.maxLife) this.footDust.splice(i, 1);
      }
      for (let i = this.impactFlashes.length - 1; i >= 0; i--) {
        const fl = this.impactFlashes[i];
        fl.life += dt;
        if (fl.life >= fl.maxLife) this.impactFlashes.splice(i, 1);
      }

      for (let i = this.guardRings.length - 1; i >= 0; i--) {
        const rg = this.guardRings[i];
        rg.life += dt;
        const u = clamp(rg.life / rg.maxLife, 0, 1);
        rg.r = lerp(6, rg.maxR, 1 - (1 - u) * (1 - u));
        if (rg.life >= rg.maxLife) this.guardRings.splice(i, 1);
      }
      if (this.guardFlash > 0) this.guardFlash = Math.max(0, this.guardFlash - dt);
      if (this.guardParryTimer > 0) this.guardParryTimer = Math.max(0, this.guardParryTimer - dt);
      if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);

      // Expose live Guard, Dodge & Projectile Counter-Leap callbacks directly on player!
      player._onGuardBlock = (knockDir, strikeZone, hitY) => this.triggerGuardImpact(player, knockDir, strikeZone, hitY);
      player._onProjectileCounterLeap = (tx, hx, hy) => this.triggerProjectileCounterLeap(player, tx, hx, hy);

      // 0AA. Active Projectile Counter-Leap (soars straight toward the enemy who threw the shuriken/arrow!)
      if (this.counterLeapActive) {
        this.counterLeapElapsed += dt;
        const t = this.counterLeapElapsed;
        const airDur = Math.max(0.36, this.counterLeapDuration - 0.10);
        player.isDodging = true;
        player.isGuarding = false;
        player.isCrouching = false;
        this.guarding = false;
        this.crouching = false;

        // Allow cancelling straight into an aerial attack if player presses F as Kael closes in!
        if (keys.fightPressed && t > 0.16) {
          this.counterLeapActive = false;
          this.counterLeapLanded = false;
          player.isDodging = false;
          player.spinAngle = 0;
        } else {
          if (!this.counterLeapLanded && t < airDur) {
            const s = clamp(t / airDur, 0, 1);
            const smoother = s * s * s * (s * (s * 6 - 15) + 10);
            player.spinAngle = smoother * 360;
            player.vx = lerp(player.vx, this.counterLeapVx, Math.min(1, dt * 8));

            if (player.onGround && t > 0.16) {
              this.counterLeapLanded = true;
              this.counterLeapElapsed = airDur;
              player.spinAngle = 0;
              player.squashX = 1.18;
              player.squashY = 0.82;
              player.vx *= 0.32;
              this.guardRings.push({ x: player.x + player.w * 0.5, y: player.y + player.h - 2, r: 8, maxR: 40, life: 0, maxLife: 0.22, isSword: player.weapon === 'dual-swords' });
            }
          } else {
            if (!this.counterLeapLanded) {
              this.counterLeapLanded = true;
              player.squashX = 1.16;
              player.squashY = 0.84;
              this.guardRings.push({ x: player.x + player.w * 0.5, y: player.y + player.h - 2, r: 8, maxR: 40, life: 0, maxLife: 0.22, isSword: player.weapon === 'dual-swords' });
            }
            player.spinAngle = 0;
            player.vx *= Math.exp(-dt * 15);
          }

          if (this.counterLeapElapsed >= this.counterLeapDuration) {
            this.counterLeapActive = false;
            this.counterLeapLanded = false;
            player.isDodging = false;
            player.spinAngle = 0;
            player.vx *= 0.45;
          }
          return;
        }
      }

      // 0A. Trigger Kung-Fu Forward/Backward Acrobatic Flip ("Pinum") via Arrow Keys ONLY (blocked under low tunnel roofs)!
      if (keys.dodgeDir) {
        if (!player.isUnderLowCeiling) {
          this.triggerKungFuFlip(player, keys.dodgeDir, keys.dodgeFacing);
        }
        keys.dodgeDir = 0;
        keys.dodgeFacing = 0;
      }

      // 0B. Active Kung-Fu Acrobatic Flip Physics: Coil -> Explosive Jump & Arm-Throw -> Apex Flip -> Cushioned Landing!
      if (this.dodgeActive) {
        this.dodgeElapsed += dt;
        const t = this.dodgeElapsed;
        player.isDodging = true;
        player.isGuarding = false;
        player.isCrouching = false;
        this.guarding = false;
        this.crouching = false;

        // Phase 1 -> Phase 2 Explosive Jump Takeoff at t = 0.065s!
        if (!this.dodgeLaunched && t >= 0.065) {
          this.dodgeLaunched = true;
          player.vy = this.dodgeIsBack ? -470 : -455;
          player.vx = this.dodgeDir * (this.dodgeIsBack ? 345 : 375);
          player.onGround = false;
          player.coyote = 0;
          player.squashX = 0.83;
          player.squashY = 1.19;
          this.guardRings.push({ x: player.x + player.w * 0.5, y: player.y + player.h - 2, r: 7, maxR: 38, life: 0, maxLife: 0.22, isSword: false });
        }

        // Smooth C² Quintic Flip Curve while airborne (slow takeoff arch -> fast tucked apex -> smooth open-out!)
        if (!this.dodgeLaunched) {
          player.spinAngle = 0;
          player.vx = lerp(player.vx, this.dodgeDir * 110, Math.min(1, dt * 16));
        } else if (!this.dodgeLanded && t < 0.56) {
          const s = clamp((t - 0.065) / 0.495, 0, 1);
          const smoother = s * s * s * (s * (s * 6 - 15) + 10);
          // Forward flip rotates +360° (clockwise); Backflip rotates -360° (counter-clockwise) keeping Kael FACING FORWARD!
          player.spinAngle = smoother * (this.dodgeIsBack ? -360 : 360);
          const airSpeed = this.dodgeIsBack ? 335 : 365;
          player.vx = lerp(player.vx, this.dodgeDir * airSpeed, Math.min(1, dt * 10));

          // Early landing detection (e.g., landing on higher slope/platform cleanly enters Phase 5 cushioned landing!)
          if (player.onGround && t > 0.30) {
            this.dodgeLanded = true;
            this.dodgeElapsed = 0.56;
            player.spinAngle = 0;
            player.squashX = 1.18;
            player.squashY = 0.82;
            player.vx *= 0.38;
            this.guardRings.push({ x: player.x + player.w * 0.5, y: player.y + player.h - 2, r: 8, maxR: 36, life: 0, maxLife: 0.20, isSword: false });
          }
        } else {
          // Phase 5 (0.56..0.66s): Cushioned Martial-Arts Stick Landing!
          if (!this.dodgeLanded) {
            this.dodgeLanded = true;
            player.squashX = 1.18;
            player.squashY = 0.82;
            this.guardRings.push({ x: player.x + player.w * 0.5, y: player.y + player.h - 2, r: 8, maxR: 36, life: 0, maxLife: 0.20, isSword: false });
          }
          player.spinAngle = 0;
          player.vx *= Math.exp(-dt * 14);
        }

        if (this.dodgeElapsed >= this.dodgeDuration) {
          this.dodgeActive = false;
          this.dodgeLaunched = false;
          this.dodgeLanded = false;
          player.isDodging = false;
          player.spinAngle = 0;
          player.vx *= 0.5;
        }
        return;
      }
      player.isDodging = false;

      // 0C. Active Guard & Projectile Counter Stance (Tap or Hold E -> 0.22s parry buffer for effortless projectile counter-leaps!)
      if (keys.interact) {
        this.guardBufferTimer = 0.22;
      } else if (this.guardBufferTimer > 0) {
        this.guardBufferTimer = Math.max(0, this.guardBufferTimer - dt);
      }
      if ((keys.interact || this.guardBufferTimer > 0) && !this.activeAttack && !keys.fightPressed) {
        this.guarding = true;
        this.crouching = false;
        player.isGuarding = true;
        player.isCrouching = false;
        player.vx *= Math.exp(-dt * 14);
        player.angryTimer = Math.max(player.angryTimer || 0, 0.7);
        // Track active Boss or closest attacking enemy height before & during each Guard parry!
        if (this.guardParryTimer <= 0.04) this._anticipateGuardTarget(player);
        return;
      }
      this.guarding = false;
      player.isGuarding = false;

      // 0D. Ultra-Low Martial-Arts Crouch / Stealth Crouch-Walk (Hold S + A/D, or auto-held under low cave/root ceilings!)
      if ((keys.down || player.isUnderLowCeiling) && player.onGround && !this.activeAttack && (!keys.fightPressed || player.isUnderLowCeiling)) {
        if (!this.crouching && window.sakuraAudio) window.sakuraAudio.playCrouch();
        this.crouching = true;
        player.isCrouching = true;
        const cDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        if (cDir !== 0) {
          player.vx = lerp(player.vx, cDir * 124, Math.min(1, dt * 14));
          if (cDir !== player.facing) {
            player.facing = cDir;
            player.visualFacing = cDir;
            player.turnTimer = 0.10;
          }
          this.crouchWalkPhase += dt * 7.6;
        } else {
          player.vx *= Math.exp(-dt * 16);
        }
        return;
      }
      this.crouching = false;
      player.isCrouching = false;

      if (this.comboTimer > 0) {
        this.comboTimer = Math.max(0, this.comboTimer - dt);
        if (this.comboTimer === 0 && this.comboHits > 0) {
          this.comboHits = 0;
          this.comboDirty = true;
        }
      }

      // 1. Hold F + fresh Space Press (NEVER loops while Space is held!) -> 4-Beat Punch-Kick-Jump-Spin-Dive!
      if (keys.fightHeld && keys.jumpPressed && !this.activeAttack) {
        if (this.triggerHoldFSpaceCombo(player)) {
          keys.jumpPressed = false; // consume Space so Beat 1 & 2 stay grounded before Beat 3 jumps!
        }
      }
      // 2. Single F Press ONLY (not holding F!) -> 1 crisp ground/air attack!
      else if (keys.fightPressed && !this.activeAttack) {
        this.triggerGroundTap(player);
      }

      // Trigger queued jump-attack near jump peak
      if (this.queuedJumpAttack && !player.onGround && player.vy > -180 && !this.activeAttack) {
        const q = this.queuedJumpAttack;
        this.queuedJumpAttack = null;
        this._beginAttack(player, q);
      }

      // Cancel plain air attack cleanly upon landing
      if (player.onGround && this.activeAttack && ATTACK_DEFS[this.activeAttack].air) {
        this.activeAttack = null;
        this.attackElapsed = 0;
        this.hitRegistered = false;
        player.spinAngle = 0;
      }

      if (player.spinAngle) {
        player.spinAngle = 0;
      }
      if (!(this.activeAttack === 'SPINNING_DIVE_STRIKE' || (player.weapon === 'dual-swords' && (this.activeAttack === 'HEAVY_CROSS' || this.activeAttack === 'HIGH_RISING_KICK' || this.activeAttack === 'FLYING_JUMP_KICK'))) && player.yawAngle) {
        player.yawAngle = 0;
      }

      if (this.activeAttack) {
        // Crisp micro-hitstop freeze-frame right when Kael's strike slams into a bandit!
        if (this.hitStopTimer > 0) {
          this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
          player.vx *= 0.65;
          return;
        }
        const def = ATTACK_DEFS[this.activeAttack];
        const swords = player.weapon === 'dual-swords';
        this.attackElapsed += dt;
        const t = this.attackElapsed;
        const prog = clamp(t / def.duration, 0, 1);
        const px = player.x + player.w * 0.5;
        const py = player.y + player.h;

        if (this.activeAttack === 'SPINNING_DIVE_STRIKE') {
          // NEVER somersault (spinAngle = 0) — uses dual opposing 3D vertical-axis horizontal rotations (L→R then R→L)!
          player.spinAngle = 0;

          // BEAT 1 (0.00..0.22s): Ground Punch OR Low Cross-Draw Sword Slash!
          if (!this.diveStages[0] && t >= 0.08) {
            this.diveStages[0] = true;
            this.hitEnemyIds.clear();
            player.vx = player.facing * (swords ? 195 : 150);
            if (window.sakuraAudio) window.sakuraAudio.playPlayerSwing(swords, 'jab');
            this._registerHit(player, px + player.facing * 50, py - (swords ? 48 : 64), 14, 28, false);
          }
          if (t >= 0.07 && t <= 0.21) this._checkMeleeHits(player, 76, 14, 28, false, 'SNAP_JAB', true);

          // BEAT 2 (0.22..0.42s): Ground Kick OR Rising Twin-Blade Cleave!
          if (!this.diveStages[1] && t >= 0.28) {
            this.diveStages[1] = true;
            this.hitEnemyIds.clear();
            player.vx = player.facing * (swords ? 220 : 175);
            if (window.sakuraAudio) window.sakuraAudio.playPlayerSwing(swords, 'kick');
            this._registerHit(player, px + player.facing * 54, py - (swords ? 62 : 42), 16, 32, false);
          }
          if (t >= 0.26 && t <= 0.41) this._checkMeleeHits(player, 82, 16, 32, false, 'FRONT_THRUST_KICK', true);

          // BEAT 3 (0.42..0.54s): Athletic rising leap setting up the dual horizontal counter-spins!
          if (!this.diveStages[2] && t >= 0.42) {
            this.diveStages[2] = true;
            player.vy = swords ? -470 : -445;
            player.vx = player.facing * (swords ? 235 : 215);
            player.onGround = false;
            player.coyote = 0;
            player.squashX = 0.86;
            player.squashY = 1.15;
            if (window.sakuraAudio) window.sakuraAudio.playJump();
          }

          // BEAT 4A (0.54..0.82s): ROTATION 1 — Full 360° Horizontal Spin LEFT → RIGHT (0 → +2π) for BOTH Unarmed & Swords!
          if (t >= 0.54 && t < 0.82) {
            const u1 = clamp((t - 0.54) / 0.28, 0, 1);
            player.yawAngle = smoothstep(0, 1, u1) * Math.PI * 2;
            if (!player.onGround && player.vy > 110) player.vy = 110; // crisp mid-air hang-time during Rotation 1!
            player.vx = lerp(player.vx, player.facing * (swords ? 250 : 225), Math.min(1, dt * 12));

            if (!this.diveStages[3] && t >= 0.64) {
              this.diveStages[3] = true;
              this.hitEnemyIds.clear();
              player.squashX = 1.08;
              player.squashY = 0.92;
              if (window.sakuraAudio) window.sakuraAudio.playPlayerSwing(swords, 'spin1');
              this._registerHit(player, px + player.facing * 56, py - (swords ? 52 : 48), 19, 38, false);
            }
            if (t >= 0.60 && t <= 0.79) this._checkMeleeHits(player, 88, 19, 38, false, 'CYCLONE_SPIN', true);
          }
          // BEAT 4B (0.82..1.10s): ROTATION 2 — Reverse Full 360° Horizontal Spin RIGHT → LEFT (+2π → 0) for BOTH Unarmed & Swords!
          else if (t >= 0.82 && t < 1.10) {
            const u2 = clamp((t - 0.82) / 0.28, 0, 1);
            player.yawAngle = (1 - smoothstep(0, 1, u2)) * Math.PI * 2;
            if (u2 > 0.32 && !player.onGround) {
              player.vy = Math.max(player.vy, (swords ? 270 : 245) + (u2 - 0.32) * 330);
            }
            player.vx = lerp(player.vx, player.facing * (swords ? 275 : 245), Math.min(1, dt * 12));

            if (!this.diveStages[4] && t >= 0.92) {
              this.diveStages[4] = true;
              this.hitEnemyIds.clear();
              player.squashX = 1.16;
              player.squashY = 0.84;
              if (window.sakuraAudio) window.sakuraAudio.playPlayerSwing(swords, 'spin2');
              this._registerHit(player, px + player.facing * 60, py - (swords ? 34 : 30), 24, 48, true);
            }
            if (t >= 0.88 && t <= 1.09) this._checkMeleeHits(player, 94, 24, 48, true, 'CYCLONE_SLAM', true);
          } else {
            player.yawAngle = 0;
            if (t >= 1.10 && player.onGround) {
              player.vx = lerp(player.vx, 0, Math.min(1, dt * 16));
            }
          }
        } else {
          // Dedicated 3D horizontal vertical-axis samurai whirlwind spin (yawAngle -> scaleX cosine!)
          if (swords) {
            if (this.activeAttack === 'HEAVY_CROSS') {
              const u = clamp((prog - 0.08) / 0.76, 0, 1);
              player.yawAngle = u > 0 && u < 1 ? (smoothstep(0, 1, u) * Math.PI * 2) : 0;
            } else if (this.activeAttack === 'HIGH_RISING_KICK' || this.activeAttack === 'FLYING_JUMP_KICK') {
              const u = clamp((prog - 0.10) / 0.76, 0, 1);
              player.yawAngle = u > 0 && u < 1 ? (smoothstep(0, 1, u) * Math.PI * 2) : 0;
            }
          }

          // Crisp 3-beat martial-arts weight: brief planted coil -> explosive strike lunge -> solid stop!
          if (prog < 0.14 && player.onGround) {
            player.vx *= Math.pow(0.12, dt);
          } else if (prog >= 0.14 && prog < 0.46) {
            const snapBoost = prog < 0.30 ? 1.24 : 0.92;
            player.vx = lerp(player.vx, player.facing * (swords ? def.lungeSpeed * 1.12 : def.lungeSpeed) * snapBoost, Math.min(1, dt * 22));
          } else if (player.onGround) {
            player.vx = lerp(player.vx, 0, Math.min(1, dt * 20));
          }

          if (!this.hitRegistered && prog >= def.hitAt) {
            this.hitRegistered = true;
            this._registerHit(player, px + player.facing * def.hitOffX, py + def.hitOffY, def.unarmedDmg, def.swordDmg, false);
          }
          // Multi-frame active melee hit window — guarantees punches, kicks & slashes ALWAYS connect cleanly!
          if (prog >= (def.hitAt - 0.06) && prog <= (def.hitEnd || 0.68)) {
            this._checkMeleeHits(player, def.reachX || 78, def.unarmedDmg || 14, def.swordDmg || 30, this.activeAttack === 'PARRY_COUNTER' || this.activeAttack === 'HEAVY_CROSS' || this.activeAttack === 'HIGH_RISING_KICK', this.activeAttack);
          }
        }

        if (this.attackElapsed >= def.duration) {
          this.activeAttack = null;
          this.attackElapsed = 0;
          this.hitRegistered = false;
          player.spinAngle = 0;
          player.yawAngle = 0;
        }
      }
    }

    applyPose(player, dt) {
      // 0. Projectile Counter-Leap Acrobatic Forward-Tuck Pose!
      if (this.counterLeapActive) {
        const airDur = Math.max(0.36, this.counterLeapDuration - 0.10);
        const s = clamp(this.counterLeapElapsed / airDur, 0, 1);
        const p = {};
        if (!this.counterLeapLanded && s < 0.85) {
          const tuck = Math.sin(clamp(s / 0.85, 0, 1) * Math.PI);
          p.bobY = -8 * tuck;
          p.torsoLean = 24 + 24 * tuck;
          p.headTilt = 14 * tuck;
          p.fHip = -36 - 58 * tuck; p.fKnee = 42 + 80 * tuck;
          p.bHip = -18 - 54 * tuck; p.bKnee = 36 + 78 * tuck;
          p.fShoulder = -72 * tuck - 24; p.fElbow = -92 * tuck - 20;
          p.bShoulder = -44 * tuck + 22; p.bElbow = -84 * tuck - 22;
          p.secondary = -36 * tuck - 12;
          p.katanaAngle = 14;
        } else {
          const k = 1 - smoothstep(airDur, this.counterLeapDuration, this.counterLeapElapsed);
          p.bobY = 18 * k;
          p.torsoLean = 18 * k;
          p.headTilt = -6 * k;
          p.fHip = -42 * k; p.fKnee = 72 * k;
          p.bHip = 34 * k;  p.bKnee = 54 * k;
          p.fShoulder = -44 * k; p.fElbow = -62 * k;
          p.bShoulder = 36 * k;  p.bElbow = -54 * k;
          p.secondary = -14 * k;
          p.katanaAngle = 8 * k;
        }
        const blend = Math.min(1, dt * 44);
        for (const k in player.pose) player.pose[k] = lerp(player.pose[k], p[k], blend);
        return true;
      }

      // 1. Realistic 5-Phase Kung-Fu Acrobatic Flip Pose (Spring Coil -> Directional Arm-Throw Jump -> Apex Arch/Tuck -> Open-Out -> Stick Landing!)
      if (this.dodgeActive) {
        const t = this.dodgeElapsed;
        const p = {
          bobY: 0, torsoLean: 0, headTilt: 0, secondary: 0, katanaAngle: 0,
          fHip: 0, fKnee: 10, bHip: 0, bKnee: 10,
          fShoulder: 0, fElbow: -16, bShoulder: 0, bElbow: -16
        };

        if (this.dodgeIsBack) {
          // === BACKWARD KUNG-FU FLIP (Pitipassata Pinum — Arms whip UP & BACK behind the head!) ===
          if (t < 0.065) {
            // Phase 1: Explosive Spring Crouch & Arm Backswing Set
            const k = smoothstep(0.0, 0.065, t);
            p.bobY = 22 * k;
            p.torsoLean = 14 * k;
            p.headTilt = -8 * k;
            p.fHip = -44 * k; p.fKnee = 84 * k;
            p.bHip = 34 * k;  p.bKnee = 62 * k;
            p.fShoulder = 64 * k; p.fElbow = -14 * k;  // arms swing back loading momentum!
            p.bShoulder = 76 * k; p.bElbow = -12 * k;
            p.secondary = 22 * k;
            p.katanaAngle = 10 * k;
          } else if (t < 0.21) {
            // Phase 2: Takeoff Extension — Legs drive off straight, BOTH ARMS THROW HIGH UP & BACKWARD behind head!
            const k = smoothstep(0.065, 0.19, t);
            p.bobY = lerp(16, -10, k);
            p.torsoLean = lerp(10, -30, k);
            p.headTilt = lerp(-6, -24, k);             // spots backward over shoulders!
            p.fHip = lerp(-36, 16, k); p.fKnee = lerp(70, 12, k);
            p.bHip = lerp(30, 28, k);  p.bKnee = lerp(54, 14, k);
            p.fShoulder = lerp(68, 150, k); p.fElbow = -10; // UP & BACKWARD!
            p.bShoulder = lerp(80, 164, k); p.bElbow = -8;
            p.secondary = lerp(18, -32, k);
            p.katanaAngle = lerp(8, -18, k);
          } else if (t < 0.34) {
            // Phase 3A: Inverted Back-Handspring Arch — Arms reach back toward earth, graceful leg scissor!
            const k = smoothstep(0.21, 0.34, t);
            p.bobY = -8;
            p.torsoLean = lerp(-30, -20, k);
            p.headTilt = lerp(-24, -14, k);
            p.fHip = lerp(12, -52, k); p.fKnee = lerp(16, 84, k);
            p.bHip = lerp(24, -18, k); p.bKnee = lerp(18, 94, k);
            p.fShoulder = lerp(154, 134, k); p.fElbow = lerp(-10, -24, k);
            p.bShoulder = lerp(168, 124, k); p.bElbow = lerp(-8, -22, k);
            p.secondary = -38;
            p.katanaAngle = -18;
          } else if (t < 0.46) {
            // Phase 3B: Mid-Air Snap-Tuck Whip — Knees whip tight to chest, arms pull fast for landing momentum!
            const k = smoothstep(0.34, 0.45, t);
            p.bobY = -6;
            p.torsoLean = lerp(-18, -4, k);
            p.headTilt = lerp(-12, 8, k);
            p.fHip = lerp(-52, -88, k); p.fKnee = lerp(84, 118, k);
            p.bHip = lerp(-18, -66, k); p.bKnee = lerp(94, 112, k);
            p.fShoulder = lerp(130, 22, k); p.fElbow = lerp(-24, -84, k);
            p.bShoulder = lerp(120, -18, k); p.bElbow = lerp(-22, -82, k);
            p.secondary = -34;
            p.katanaAngle = -12;
          } else if (t < 0.56) {
            // Phase 4: Open-Out & Spot Ground — Legs kick down straight, arms flare forward-out for balance!
            const k = smoothstep(0.46, 0.56, t);
            p.bobY = lerp(-4, 6, k);
            p.torsoLean = lerp(-4, 10, k);
            p.headTilt = lerp(8, -4, k);
            p.fHip = lerp(-84, -22, k); p.fKnee = lerp(114, 24, k);
            p.bHip = lerp(-62, 24, k);  p.bKnee = lerp(108, 18, k);
            p.fShoulder = lerp(20, -58, k); p.fElbow = lerp(-80, -30, k);
            p.bShoulder = lerp(-16, 42, k); p.bElbow = lerp(-78, -28, k);
            p.secondary = lerp(-30, -12, k);
            p.katanaAngle = lerp(-10, 6, k);
          } else {
            // Phase 5: Cushioned Martial-Arts Shock-Absorption Landing Crouch!
            const k = 1 - smoothstep(0.56, 0.66, t);
            p.bobY = 20 * k;
            p.torsoLean = 16 * k;
            p.headTilt = -6 * k;
            p.fHip = -42 * k; p.fKnee = 74 * k;
            p.bHip = 34 * k;  p.bKnee = 56 * k;
            p.fShoulder = -48 * k; p.fElbow = -66 * k;
            p.bShoulder = 34 * k;  p.bElbow = -58 * k;
            p.secondary = -14 * k;
            p.katanaAngle = 8 * k;
          }
        } else {
          // === FORWARD KUNG-FU FLIP (Issrahata Pinum — Arms throw HIGH UP & FORWARD into tight Wushu tuck!) ===
          if (t < 0.065) {
            // Phase 1: Athletic Forward Drive Coil
            const k = smoothstep(0.0, 0.065, t);
            p.bobY = 20 * k;
            p.torsoLean = 22 * k;
            p.headTilt = -6 * k;
            p.fHip = -42 * k; p.fKnee = 82 * k;
            p.bHip = 38 * k;  p.bKnee = 58 * k;
            p.fShoulder = -52 * k; p.fElbow = -22 * k; // arms surge forward!
            p.bShoulder = -36 * k; p.bElbow = -28 * k;
            p.secondary = -18 * k;
            p.katanaAngle = 8 * k;
          } else if (t < 0.21) {
            // Phase 2: Forward Takeoff Drive — Rear leg pushes explosively, BOTH ARMS THROW HIGH UP & FORWARD!
            const k = smoothstep(0.065, 0.19, t);
            p.bobY = lerp(16, -10, k);
            p.torsoLean = lerp(22, 28, k);
            p.headTilt = lerp(-6, 10, k);
            p.fHip = lerp(-40, -56, k); p.fKnee = lerp(78, 74, k);
            p.bHip = lerp(36, 44, k);   p.bKnee = lerp(52, 12, k);
            p.fShoulder = lerp(-54, -148, k); p.fElbow = -10; // UP & FORWARD!
            p.bShoulder = lerp(-38, -134, k); p.bElbow = -14;
            p.secondary = lerp(-18, -32, k);
            p.katanaAngle = lerp(8, 16, k);
          } else if (t < 0.45) {
            // Phase 3: Mid-Air Tight Wushu Front Tuck — Arms plunge forward wrapping knees tightly!
            const k = smoothstep(0.21, 0.32, t);
            p.bobY = -8;
            p.torsoLean = lerp(28, 34, k);
            p.headTilt = lerp(10, 22, k);
            p.fHip = lerp(-58, -94, k); p.fKnee = lerp(76, 124, k);
            p.bHip = lerp(36, -74, k);  p.bKnee = lerp(24, 118, k);
            p.fShoulder = lerp(-144, -68, k); p.fElbow = lerp(-14, -104, k);
            p.bShoulder = lerp(-130, -54, k); p.bElbow = lerp(-18, -98, k);
            p.secondary = -38;
            p.katanaAngle = 18;
          } else if (t < 0.56) {
            // Phase 4: Open-Out & Catch Ground — Legs extend downward, arms flare wide for stability!
            const k = smoothstep(0.45, 0.56, t);
            p.bobY = lerp(-6, 6, k);
            p.torsoLean = lerp(32, 12, k);
            p.headTilt = lerp(20, -4, k);
            p.fHip = lerp(-90, -24, k); p.fKnee = lerp(120, 24, k);
            p.bHip = lerp(-70, 24, k);  p.bKnee = lerp(114, 18, k);
            p.fShoulder = lerp(-64, 46, k); p.fElbow = lerp(-98, -24, k);
            p.bShoulder = lerp(-52, -44, k); p.bElbow = lerp(-92, -28, k);
            p.secondary = lerp(-34, -14, k);
            p.katanaAngle = lerp(16, 8, k);
          } else {
            // Phase 5: Cushioned Martial-Arts Shock-Absorption Landing Crouch!
            const k = 1 - smoothstep(0.56, 0.66, t);
            p.bobY = 20 * k;
            p.torsoLean = 18 * k;
            p.headTilt = -6 * k;
            p.fHip = -44 * k; p.fKnee = 76 * k;
            p.bHip = 36 * k;  p.bKnee = 56 * k;
            p.fShoulder = -44 * k; p.fElbow = -64 * k;
            p.bShoulder = 38 * k;  p.bElbow = -56 * k;
            p.secondary = -14 * k;
            p.katanaAngle = 8 * k;
          }
        }

        const blend = Math.min(1, dt * 44);
        for (const k in player.pose) player.pose[k] = lerp(player.pose[k], p[k], blend);
        return true;
      }

      // 2. Active Directional Guard & Sword Parry Pose (Swings toward each incoming shot's height & path!)
      if (this.guarding) {
        const swords = player.weapon === 'dual-swords';
        const recoil = this.guardFlash > 0 ? (this.guardFlash / 0.28) : 0;
        const snap = this.guardParryTimer > 0 ? clamp(this.guardParryTimer / this.guardParryMax, 0, 1) : 0;
        const parryCurve = snap > 0 ? Math.pow(snap, 0.6) : 0;
        const PARRY_ZONES = {
          high: [
            { bobY: 0, torsoLean: -10, headTilt: 4, fHip: -22, fKnee: 34, bHip: 24, bKnee: 26, fShoulder: -134, fElbow: 52, swordF: 36, bShoulder: -98, bElbow: 24, swordB: 24 },
            { bobY: -2, torsoLean: -14, headTilt: 6, fHip: -26, fKnee: 36, bHip: 26, bKnee: 24, fShoulder: -118, fElbow: 26, swordF: 48, bShoulder: -112, bElbow: 36, swordB: 18 }
          ],
          mid: [
            { bobY: 8, torsoLean: 2, headTilt: 4, fHip: -28, fKnee: 44, bHip: 28, bKnee: 30, fShoulder: -92, fElbow: -18, swordF: 32, bShoulder: -68, bElbow: -28, swordB: 28 },
            { bobY: 10, torsoLean: 6, headTilt: 2, fHip: -26, fKnee: 46, bHip: 30, bKnee: 32, fShoulder: -82, fElbow: 32, swordF: 64, bShoulder: -102, bElbow: 12, swordB: 22 }
          ],
          low: [
            { bobY: 16, torsoLean: 16, headTilt: -4, fHip: -38, fKnee: 56, bHip: 34, bKnee: 36, fShoulder: -38, fElbow: -10, swordF: 68, bShoulder: -22, bElbow: -28, swordB: 60 },
            { bobY: 18, torsoLean: 18, headTilt: -6, fHip: -40, fKnee: 58, bHip: 36, bKnee: 38, fShoulder: -48, fElbow: 24, swordF: 54, bShoulder: -32, bElbow: -18, swordB: 48 }
          ],
          thrust: [
            { bobY: 10, torsoLean: -12, headTilt: 8, fHip: -34, fKnee: 48, bHip: 32, bKnee: 24, fShoulder: -114, fElbow: 66, swordF: 48, bShoulder: -78, bElbow: 22, swordB: 20 },
            { bobY: 12, torsoLean: -6, headTilt: 6, fHip: -30, fKnee: 46, bHip: 30, bKnee: 28, fShoulder: -74, fElbow: 48, swordF: 52, bShoulder: -98, bElbow: 34, swordB: 32 }
          ]
        };
        const zone = PARRY_ZONES[this.guardZone] ? this.guardZone : 'mid';
        const strike = PARRY_ZONES[zone][this.guardStrikeAlt & 1];
        const antF = zone === 'high' ? -18 : (zone === 'low' ? 18 : (zone === 'thrust' ? -10 : 0));
        const idle = {
          bobY: zone === 'low' ? 12 : 8,
          torsoLean: zone === 'low' ? 6 : -8,
          headTilt: 6,
          secondary: -14 - recoil * 14,
          katanaAngle: -6,
          fHip: -24, fKnee: 40,
          bHip: 26,  bKnee: 28,
          fShoulder: (swords ? -74 : -56) + antF,
          fElbow: (swords ? -76 : -102) - antF * 0.4,
          bShoulder: (swords ? -24 : -44) + antF * 0.6,
          bElbow: swords ? -94 : -112
        };
        const p = {
          bobY: lerp(idle.bobY, strike.bobY, parryCurve) + recoil * 3,
          torsoLean: lerp(idle.torsoLean, strike.torsoLean, parryCurve) - recoil * 4,
          headTilt: lerp(idle.headTilt, strike.headTilt, parryCurve),
          secondary: idle.secondary - parryCurve * 16,
          katanaAngle: lerp(idle.katanaAngle, -14, parryCurve),
          fHip: lerp(idle.fHip, strike.fHip, parryCurve),
          fKnee: lerp(idle.fKnee, strike.fKnee, parryCurve),
          bHip: lerp(idle.bHip, strike.bHip, parryCurve),
          bKnee: lerp(idle.bKnee, strike.bKnee, parryCurve),
          fShoulder: lerp(idle.fShoulder, strike.fShoulder, parryCurve),
          fElbow: lerp(idle.fElbow, strike.fElbow, parryCurve),
          bShoulder: lerp(idle.bShoulder, strike.bShoulder, parryCurve),
          bElbow: lerp(idle.bElbow, strike.bElbow, parryCurve)
        };
        const targetSwordF = lerp(zone === 'low' ? 28 : 16, strike.swordF, parryCurve);
        const targetSwordB = lerp(zone === 'low' ? 24 : 12, strike.swordB, parryCurve);
        const blend = Math.min(1, dt * (parryCurve > 0.35 ? 48 : 26));
        for (const k in player.pose) player.pose[k] = lerp(player.pose[k], p[k], blend);
        player.swordAngleF = lerp(player.swordAngleF ?? 12, targetSwordF, blend);
        player.swordAngleB = lerp(player.swordAngleB ?? 14, targetSwordB, blend);
        return true;
      }

      // 3. Ultra-Low Shinobi / Martial-Arts Duck & Stealth Crouch-Walk Pose (Hold S + A/D -> glides under rock caves, roots & flying arrows!)
      if (this.crouching) {
        const breath = Math.sin(player.animTime * 3.0);
        const walkAmp = clamp(Math.abs(player.vx) / 108, 0, 1);
        const ph = this.crouchWalkPhase;
        const step = Math.sin(ph);
        const liftF = Math.max(0, Math.cos(ph));
        const liftB = Math.max(0, -Math.cos(ph));
        const p = {
          bobY: (92 + breath * 1.4) * (1 - walkAmp) + (89 + Math.abs(step) * 5.0) * walkAmp,
          torsoLean: 58 + Math.sin(ph * 2) * 3.8 * walkAmp,
          headTilt: -10 + Math.sin(ph * 2) * 2.2 * walkAmp,
          secondary: -24 + breath * 3 - walkAmp * 12 + Math.sin(ph * 2) * 6 * walkAmp,
          katanaAngle: 34 + step * 4 * walkAmp,
          fHip: lerp(-116, -98 + step * 28, walkAmp),
          fKnee: lerp(120, 108 + liftF * 22 - step * 14, walkAmp),
          bHip: lerp(62, -18 - step * 34, walkAmp),
          bKnee: lerp(32, 88 + liftB * 22 + step * 14, walkAmp),
          fShoulder: -28 - step * 24 * walkAmp,
          fElbow: -96 + liftF * 14 * walkAmp,
          bShoulder: 52 + step * 26 * walkAmp,
          bElbow: -74 - liftB * 14 * walkAmp
        };
        const blend = Math.min(1, dt * 26);
        for (const k in player.pose) player.pose[k] = lerp(player.pose[k], p[k], blend);
        return true;
      }

      if (!this.activeAttack || !ATTACK_DEFS[this.activeAttack]) return false;
      const def = ATTACK_DEFS[this.activeAttack];
      const t = clamp(this.attackElapsed / def.duration, 0, 1);
      const swords = player.weapon === 'dual-swords';

      // DEDICATED DUAL-SWORD SAMURAI CHOREOGRAPHY (wide sweeping slashes & spinning blade dances!)
      if (swords) {
        const p = {
          bobY: 0, torsoLean: 0, headTilt: 0, secondary: -18, katanaAngle: 0,
          fHip: -20, fKnee: 26, bHip: 24, bKnee: 18,
          fShoulder: -20, fElbow: -20, bShoulder: 20, bElbow: -20
        };
        const sweep = smoothstep(0.10, 0.58, t);
        const holdFade = 1 - smoothstep(0.76, 1.0, t);

        if (this.activeAttack === 'PARRY_COUNTER') {
          const thrust = smoothstep(0.14, 0.42, t);
          p.bobY = -6 * thrust;
          p.torsoLean = 30 * thrust;
          p.headTilt = -8 * thrust;
          p.fShoulder = lerp(-148, 32, thrust); p.fElbow = -4;
          p.bShoulder = lerp(-132, 26, thrust); p.bElbow = -8;
          p.fHip = -34 * thrust; p.fKnee = 52 * thrust;
          p.bHip = 30 * thrust; p.bKnee = 36 * thrust;
          p.secondary = -34 * thrust;
        } else if (this.activeAttack === 'SNAP_JAB') {
          // Wide high-to-low samurai twin horizontal slash!
          p.bobY = 6 * sweep;
          p.torsoLean = -14 * (1 - sweep) + 28 * sweep;
          p.headTilt = -6 * sweep;
          p.fShoulder = lerp(-158, 38, sweep);   // full 196° sweeping blade arc!
          p.fElbow = lerp(-36, -6, sweep);
          p.bShoulder = lerp(35, -112, sweep);   // off-hand blade counters forward!
          p.bElbow = -18;
          p.fHip = -30 * sweep; p.fKnee = 36 * sweep;
          p.bHip = 32 * sweep;  p.bKnee = 22 * sweep;
          p.secondary = -28 * holdFade;
        } else if (this.activeAttack === 'HEAVY_CROSS') {
          // Whirlwind 360° X-Cleave — BOTH blades extended wide like twin scythes while spinning!
          p.bobY = -6;
          p.torsoLean = 22;
          p.headTilt = -4;
          p.fShoulder = lerp(-148, 48, sweep);
          p.fElbow = -6;
          p.bShoulder = lerp(55, -152, sweep);
          p.bElbow = -6;
          p.fHip = -38; p.fKnee = 58;
          p.bHip = 34;  p.bKnee = 52;
          p.secondary = -34;
        } else if (this.activeAttack === 'FRONT_THRUST_KICK') {
          // Rising Fang Upper-Slash — low crouch snapping BOTH swords violently upward!
          p.bobY = lerp(16, -12, sweep);
          p.torsoLean = lerp(26, -18, sweep);
          p.headTilt = lerp(10, -12, sweep);
          p.fShoulder = lerp(54, -162, sweep);   // violent upward twin draw!
          p.fElbow = -10;
          p.bShoulder = lerp(42, -148, sweep);
          p.bElbow = -14;
          p.fHip = -26; p.fKnee = 38;
          p.bHip = 28;  p.bKnee = 26;
          p.secondary = -24;
        } else if (this.activeAttack === 'HIGH_RISING_KICK' || this.activeAttack === 'FLYING_JUMP_KICK') {
          // Mid-Air Cyclone Blade Spin — BOTH swords extended wide horizontally like spinning rotors!
          p.bobY = -8;
          p.torsoLean = 14;
          p.headTilt = 6;
          p.fShoulder = -96; p.fElbow = -4;      // front sword straight out!
          p.bShoulder = 88;  p.bElbow = -4;      // back sword straight out opposite!
          p.fHip = -54; p.fKnee = 92;
          p.bHip = 26;  p.bKnee = 88;
          p.secondary = -34;
        } else if (this.activeAttack === 'AIR_PUNCH') {
          // Aerial Guillotine Dual-Blade Cleave (overhead -> straight down!)
          p.torsoLean = lerp(-14, 28, sweep);
          p.fShoulder = lerp(-168, 28, sweep);
          p.fElbow = -6;
          p.bShoulder = lerp(-156, 20, sweep);
          p.bElbow = -8;
          p.fHip = -38; p.fKnee = 70;
          p.bHip = 22;  p.bKnee = 56;
          p.secondary = -26;
        } else if (this.activeAttack === 'SPINNING_DIVE_STRIKE') {
          // Hold F + Space with Dual Swords: Low Cross-Draw -> Rising Twin Cleave -> Leap -> 360° Horizontal Spin L→R -> Reverse 360° Spin R→L!
          const el = this.attackElapsed;
          if (el < 0.22) {
            const s = smoothstep(0.02, 0.16, el);
            p.bobY = 14 * s;
            p.torsoLean = 26 * s;
            p.fShoulder = lerp(-135, 36, s); p.fElbow = -6;
            p.bShoulder = lerp(-115, 24, s); p.bElbow = -10;
            p.fHip = -34 * s; p.fKnee = 48 * s;
          } else if (el < 0.42) {
            const s = smoothstep(0.22, 0.36, el);
            p.bobY = lerp(12, -10, s);
            p.torsoLean = lerp(22, -18, s);
            p.fShoulder = lerp(44, -162, s); p.fElbow = -8;
            p.bShoulder = lerp(34, -150, s); p.bElbow = -10;
          } else if (el < 0.54) {
            // Athletic rising leap preparing horizontal rotor blades
            p.bobY = -6;
            p.torsoLean = -6;
            p.fShoulder = -142; p.fElbow = -12;
            p.bShoulder = 54;   p.bElbow = -16;
            p.fHip = -38; p.fKnee = 72;
            p.bHip = 24;  p.bKnee = 66;
          } else if (el < 0.82) {
            // Rotation 1 (Left → Right): High Horizontal Twin-Blade Cyclone Spin!
            p.bobY = -8;
            p.torsoLean = 14;
            p.headTilt = 4;
            p.fShoulder = -96; p.fElbow = -4;
            p.bShoulder = 88;  p.bElbow = -4;
            p.fHip = -48; p.fKnee = 82;
            p.bHip = 26;  p.bKnee = 76;
            p.secondary = -34;
          } else if (el < 1.10) {
            // Rotation 2 (Right → Left): Reverse Counter-Spin Descending Dual X-Blade Sweep!
            const u2 = clamp((el - 0.82) / 0.28, 0, 1);
            p.bobY = lerp(-4, 14, u2);
            p.torsoLean = 24;
            p.headTilt = -6;
            p.fShoulder = -66; p.fElbow = -4;
            p.bShoulder = 114; p.bElbow = -6;
            p.fHip = -44; p.fKnee = 62;
            p.bHip = 34;  p.bKnee = 54;
            p.secondary = 28;
          } else {
            // Crisp Samurai Grounded Recovery Stance!
            const s = 1 - smoothstep(1.10, 1.18, el);
            p.bobY = 16 * s;
            p.torsoLean = 24 * s;
            p.fShoulder = -32 * s; p.fElbow = -8 * s;
            p.bShoulder = 44 * s;  p.bElbow = -12 * s;
            p.fHip = -38 * s; p.fKnee = 56 * s;
            p.bHip = 34 * s;  p.bKnee = 38 * s;
          }
        }

        const blend = Math.min(1, dt * 36);
        for (const k in player.pose) player.pose[k] = lerp(player.pose[k], p[k], blend);
        return true;
      }

      // Biomechanical 3-phase kinetic curves (Anticipation Coil -> Explosive Snap -> Controlled Follow-Through!)
      const wind = smoothstep(0.0, 0.20, t) * (1 - smoothstep(0.20, 0.30, t));
      const strike = smoothstep(0.18, 0.34, t) * (1 - smoothstep(0.66, 1.0, t));
      const snap = smoothstep(0.20, 0.32, t) * (1 - smoothstep(0.54, 0.88, t));

      const p = {
        bobY: 0, torsoLean: 0, headTilt: 0, secondary: 0, katanaAngle: 0,
        fHip: 0, fKnee: 4, bHip: 0, bKnee: 4,
        fShoulder: -6, fElbow: -18, bShoulder: 6, bElbow: -20
      };

      if (this.activeAttack === 'PARRY_COUNTER') {
        const coil = smoothstep(0.0, 0.26, t) * (1 - smoothstep(0.72, 1.0, t));
        const thrust = smoothstep(0.18, 0.34, t) * (1 - smoothstep(0.60, 0.90, t));
        p.bobY = 8 * coil - 8 * thrust;
        p.torsoLean = -22 * coil + 38 * thrust;
        p.headTilt = 8 * coil - 10 * thrust;
        p.fShoulder = 62 * coil - 116 * thrust; p.fElbow = -94 * coil - 2 * thrust;
        p.bShoulder = -38 * coil + 26 * thrust; p.bElbow = -108 * coil - 84 * thrust;
        p.fHip = -18 * coil - 36 * thrust; p.fKnee = 34 * coil + 48 * thrust;
        p.bHip = 22 * coil + 32 * thrust; p.bKnee = 28 * coil + 24 * thrust;
        p.secondary = 16 * coil - 38 * thrust;
        p.katanaAngle = -18 * thrust;
      } else if (this.activeAttack === 'SNAP_JAB') {
        // Crisp Boxer's Snap Jab: shoulder coil -> explosive straight elbow snap -> tight chin guard & foot plant!
        p.bobY = 6 * wind + 3 * strike;
        p.torsoLean = -8 * wind + 20 * strike;
        p.headTilt = 3 * wind - 6 * strike;
        p.fShoulder = 34 * wind - 94 * snap;
        p.fElbow = -96 * wind - 2 * snap;
        p.bShoulder = -22 * wind + 26 * strike;   // rear arm pulls back dynamically for shoulder torque!
        p.bElbow = -112 * strike - 80 * wind;
        p.fHip = -12 * wind - 24 * strike; p.fKnee = 26 * wind + 28 * strike;
        p.bHip = 14 * wind + 28 * strike;  p.bKnee = 22 * wind + 10 * strike;
        p.secondary = 8 * wind - 22 * snap;
        p.katanaAngle = -6 * wind + 10 * snap;
      } else if (this.activeAttack === 'HEAVY_CROSS') {
        // Weighty Hip-Driven Rear Cross: deep rear-leg coil -> full torso whip & rear-fist drive-through!
        p.bobY = 8 * wind + 5 * strike;
        p.torsoLean = -16 * wind + 28 * strike;
        p.headTilt = 6 * wind - 10 * strike;
        p.bShoulder = 56 * wind - 98 * snap;
        p.bElbow = -102 * wind - 2 * snap;
        p.fShoulder = -36 * wind + 34 * strike;   // lead hand whips back to guard ribs!
        p.fElbow = -92 * wind - 116 * strike;
        p.fHip = -16 * wind - 32 * strike; p.fKnee = 34 * wind + 40 * strike;
        p.bHip = 16 * wind + 36 * strike;  p.bKnee = 30 * wind + 10 * strike;
        p.secondary = 12 * wind - 28 * snap;
        p.katanaAngle = -10 * wind + 18 * snap;
      } else if (this.activeAttack === 'FRONT_THRUST_KICK') {
        // True 3-Stage Martial-Arts Snap Kick: High Knee Chamber -> Razor-Straight Snap -> Smooth Re-chamber!
        const chamber = smoothstep(0.0, 0.24, t) * (1 - smoothstep(0.76, 1.0, t));
        const ext = smoothstep(0.24, 0.38, t) * (1 - smoothstep(0.56, 0.78, t));
        p.bobY = 5 * chamber - 4 * ext;
        p.torsoLean = -12 * chamber - 10 * ext;
        p.headTilt = 6 * chamber + 5 * ext;
        p.fHip = -84 * chamber - 16 * ext;
        p.fKnee = 114 * chamber - 108 * ext; // Snaps tightly bent -> razor straight -> re-chambers!
        p.bHip = 14 * chamber + 6 * ext; p.bKnee = 18 * chamber - 8 * ext;
        p.fShoulder = -28 * chamber + 28 * ext; p.fElbow = -98 * chamber + 20 * ext;
        p.bShoulder = -44 * chamber - 10 * ext; p.bElbow = -96 * chamber;
        p.secondary = -10 * chamber - 16 * ext;
        p.katanaAngle = -12 * ext;
      } else if (this.activeAttack === 'HIGH_RISING_KICK') {
        // Explosive Rising High-Kick: spring coil -> high arching crescent whip with dynamic counter-lean!
        const chamber = smoothstep(0.0, 0.22, t) * (1 - smoothstep(0.78, 1.0, t));
        const ext = smoothstep(0.22, 0.38, t) * (1 - smoothstep(0.60, 0.84, t));
        p.bobY = 8 * wind - 12 * ext;
        p.torsoLean = 10 * wind - 18 * chamber - 14 * ext;
        p.headTilt = 10 * chamber + 6 * ext;
        p.fHip = -88 * chamber - 52 * ext;
        p.fKnee = 108 * chamber - 104 * ext;
        p.bHip = 22 * chamber + 12 * ext; p.bKnee = 36 * chamber;
        p.fShoulder = 38 * ext - 22 * chamber; p.fElbow = -50 * ext - 65 * chamber;
        p.bShoulder = -56 * chamber; p.bElbow = -104 * chamber;
        p.secondary = -26 * ext;
        p.katanaAngle = -16 * ext;
      } else if (this.activeAttack === 'AIR_PUNCH') {
        p.torsoLean = -8 * wind + 22 * snap;
        p.headTilt = -8 * snap;
        p.fShoulder = 28 * wind - 86 * snap; p.fElbow = -88 * wind - 4 * snap;
        p.bShoulder = -32 * wind + 24 * snap; p.bElbow = -104;
        p.fHip = -38; p.fKnee = 74;
        p.bHip = 24; p.bKnee = 58;
        p.secondary = -26;
      } else if (this.activeAttack === 'FLYING_JUMP_KICK') {
        p.torsoLean = -24 * snap;
        p.headTilt = 12 * snap;
        p.fHip = -98 * snap - 32 * (1 - snap); p.fKnee = 6 * snap + 64 * (1 - snap);
        p.bHip = 28 * snap; p.bKnee = 108 * snap;
        p.fShoulder = 34 * snap; p.fElbow = -74 * snap;
        p.bShoulder = -52 * snap; p.bElbow = -98 * snap;
        p.secondary = -30;
      } else if (this.activeAttack === 'SPINNING_DIVE_STRIKE') {
        const elapsed = this.attackElapsed;
        if (elapsed < 0.22) {
          // Beat 1: Crisp Ground Punch!
          const s = smoothstep(0.02, 0.10, elapsed);
          p.torsoLean = 18 * s;
          p.headTilt = -6 * s;
          p.fShoulder = -90 * s; p.fElbow = -4 * s;
          p.bShoulder = -32 * s; p.bElbow = -104 * s;
          p.fHip = -18 * s; p.fKnee = 22 * s;
          p.bHip = 22 * s; p.bKnee = 14 * s;
          p.secondary = -18 * s;
        } else if (elapsed < 0.42) {
          // Beat 2: Snappy Ground Kick!
          const s = smoothstep(0.22, 0.30, elapsed);
          p.torsoLean = -16 * s;
          p.headTilt = 10 * s;
          p.fHip = -88 * s; p.fKnee = 6 * s;
          p.bHip = 12 * s; p.bKnee = 10 * s;
          p.fShoulder = -30 * s; p.fElbow = -94 * s;
          p.bShoulder = -42 * s; p.bElbow = -92 * s;
          p.secondary = -16 * s;
        } else if (elapsed < 0.54) {
          // Beat 3: Athletic Rising Leap coiling for the dual horizontal tornado spins!
          const s = smoothstep(0.42, 0.52, elapsed);
          p.bobY = -4 * s;
          p.torsoLean = -8 * s;
          p.headTilt = 4 * s;
          p.fHip = -46 * s; p.fKnee = 82 * s;
          p.bHip = 22 * s;  p.bKnee = 64 * s;
          p.fShoulder = -44 * s; p.fElbow = -96 * s;
          p.bShoulder = 36 * s;  p.bElbow = -88 * s;
          p.secondary = -20 * s;
        } else if (elapsed < 0.82) {
          // Beat 4A: Rotation 1 (Left → Right) — Upright 360° Kung-Fu Tornado Hook Kick!
          p.bobY = -8;
          p.torsoLean = -12;
          p.headTilt = 8;
          p.fHip = -96; p.fKnee = 6;       // Razor-straight horizontal tornado kick!
          p.bHip = 26;  p.bKnee = 86;      // Chambered counter-balance leg!
          p.fShoulder = -52; p.fElbow = -96;
          p.bShoulder = 48;  p.bElbow = -88;
          p.secondary = -34;
        } else if (elapsed < 1.10) {
          // Beat 4B: Rotation 2 (Right → Left) — Reverse 360° Spinning Back-Fist & Descending Heel Whip!
          const u2 = clamp((elapsed - 0.82) / 0.28, 0, 1);
          p.bobY = lerp(-4, 14, u2);
          p.torsoLean = 18;
          p.headTilt = -6;
          p.fShoulder = -94; p.fElbow = -4; // Whipping reverse spinning back-fist extended wide!
          p.bShoulder = 78;  p.bElbow = -12;
          p.fHip = -68; p.fKnee = 36;
          p.bHip = 34;  p.bKnee = 74;
          p.secondary = 30;
        } else {
          // Beat 5: Grounded Martial-Arts Recovery Stance!
          const s = 1 - smoothstep(1.10, 1.18, elapsed);
          p.bobY = 14 * s;
          p.torsoLean = 12 * s;
          p.headTilt = -4 * s;
          p.fHip = -36 * s; p.fKnee = 54 * s;
          p.bHip = 30 * s;  p.bKnee = 42 * s;
          p.fShoulder = -52 * s; p.fElbow = -74 * s;
          p.bShoulder = 30 * s;  p.bElbow = -66 * s;
          p.secondary = -14 * s;
        }
      }

      const blend = Math.min(1, dt * 30);
      for (const k in player.pose) player.pose[k] = lerp(player.pose[k], p[k], blend);
      return true;
    }

    renderFX(ctx, camX, player) {
      // 1. Sleek Directional Kung-Fu Flip Air-Arc Motion Trail (only while airborne!)
      if (this.dodgeActive && this.dodgeLaunched && !this.dodgeLanded && player) {
        const sx = (player.x + player.w * 0.5) - camX;
        const sy = player.y + player.h * 0.52;
        const s = clamp((this.dodgeElapsed - 0.065) / 0.495, 0, 1);
        const alpha = Math.sin(s * Math.PI) * 0.48;
        const dirSign = (this.dodgeIsBack ? -1 : 1) * (player.facing || 1);
        const headAng = (dirSign >= 0 ? -Math.PI * 0.65 : Math.PI * 0.35) + dirSign * s * Math.PI * 2.1;
        const tailAng = headAng - dirSign * 1.45;
        ctx.save();
        ctx.strokeStyle = `rgba(230, 248, 255, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 3.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(sx, sy, 36, Math.min(headAng, tailAng), Math.max(headAng, tailAng));
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.72).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sx, sy, 30, Math.min(headAng, tailAng) + 0.25, Math.max(headAng, tailAng) - 0.15);
        ctx.stroke();
        ctx.restore();
      }

      // 2B. Golden-Cyan Counter-Leap Air Trail when countering a thrown weapon toward the thrower!
      if (this.counterLeapActive && !this.counterLeapLanded && player) {
        const sx = (player.x + player.w * 0.5) - camX;
        const sy = player.y + player.h * 0.50;
        const airDur = Math.max(0.36, this.counterLeapDuration - 0.10);
        const s = clamp(this.counterLeapElapsed / airDur, 0, 1);
        const alpha = Math.sin(s * Math.PI) * 0.72;
        const f = this.counterLeapDir || 1;
        const headAng = (f >= 0 ? -Math.PI * 0.65 : Math.PI * 0.35) + f * s * Math.PI * 2.2;
        const tailAng = headAng - f * 1.65;
        ctx.save();
        ctx.strokeStyle = player.weapon === 'dual-swords'
          ? `rgba(255, 228, 122, ${alpha.toFixed(2)})`
          : `rgba(128, 242, 255, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(sx, sy, 39, Math.min(headAng, tailAng), Math.max(headAng, tailAng));
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.85).toFixed(2)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(sx, sy, 32, Math.min(headAng, tailAng) + 0.2, Math.max(headAng, tailAng) - 0.15);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Guard Block & Flip Launch Steel Clash Shockwave Rings (clean silver-white steel glint, zero yellow lines!)
      for (let i = 0; i < this.guardRings.length; i++) {
        const rg = this.guardRings[i];
        const a = 1 - rg.life / rg.maxLife;
        ctx.save();
        ctx.strokeStyle = rg.isSword ? `rgba(228, 240, 252, ${(a * 0.62).toFixed(2)})` : `rgba(164, 240, 255, ${(a * 0.72).toFixed(2)})`;
        ctx.lineWidth = (rg.isSword ? 2.2 : 2.8) * a;
        ctx.beginPath();
        ctx.arc(rg.x - camX, rg.y, rg.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (this.activeAttack && ATTACK_DEFS[this.activeAttack]) {
        const def = ATTACK_DEFS[this.activeAttack];
        const el = this.attackElapsed;
        const t = clamp(el / def.duration, 0, 1);
        const swords = player && player.weapon === 'dual-swords';
        const isSpin1 = def.arcType === 'diveKick' && el >= 0.54 && el < 0.82;
        const isSpin2 = def.arcType === 'diveKick' && el >= 0.82 && el < 1.12;
        let alpha;
        if (def.arcType === 'diveKick') {
          if (isSpin1) {
            const u1 = clamp((el - 0.54) / 0.28, 0, 1);
            alpha = Math.sin(u1 * Math.PI) * (swords ? 0.78 : 0.52);
          } else if (isSpin2) {
            const u2 = clamp((el - 0.82) / 0.30, 0, 1);
            alpha = Math.sin(u2 * Math.PI) * (swords ? 0.86 : 0.60);
          } else {
            alpha = 0;
          }
        } else {
          alpha = smoothstep(0.18, 0.32, t) * (1 - smoothstep(0.56, 0.84, t)) * (swords ? 0.68 : 0.38);
        }
        if (alpha > 0.02) {
          const sx = (player.x + player.w * 0.5) - camX;
          const sy = player.y + player.h;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.scale(player.facing, 1);
          ctx.globalAlpha = alpha;
          ctx.lineCap = 'round';

          if (swords) {
            // Anime tapered crescent blade slash ribbons (thick glowing core pinching to razor-sharp tips!)
            const drawBladeArc = (cx, cy, r, a1, a2, wMain) => {
              const steps = 10;
              const isGold = def.arcType === 'counter';
              const drawRibbon = (radOff, halfMax, fillCol) => {
                ctx.fillStyle = fillCol;
                ctx.beginPath();
                for (let s = 0; s <= steps; s++) {
                  const u = s / steps;
                  const a = a1 + (a2 - a1) * u;
                  const hw = Math.sin(u * Math.PI) * halfMax;
                  const px = cx + Math.cos(a) * (r + radOff + hw);
                  const py = cy + Math.sin(a) * (r + radOff + hw);
                  if (s === 0) ctx.moveTo(px, py);
                  else ctx.lineTo(px, py);
                }
                for (let s = steps; s >= 0; s--) {
                  const u = s / steps;
                  const a = a1 + (a2 - a1) * u;
                  const hw = Math.sin(u * Math.PI) * halfMax;
                  const px = cx + Math.cos(a) * (r + radOff - hw);
                  const py = cy + Math.sin(a) * (r + radOff - hw);
                  ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.fill();
              };
              drawRibbon(0, wMain * 1.45, isGold ? 'rgba(255, 214, 96, 0.72)' : 'rgba(148, 224, 255, 0.56)');
              drawRibbon(1.2, wMain * 0.72, '#ffffff');
            };

            if (def.arcType === 'counter') {
              drawBladeArc(30, -62, 58, -1.05, 0.52, 4.2);
              drawBladeArc(38, -58, 42, -1.0, 0.48, 2.8);
            } else if (def.arcType === 'jab') {
              drawBladeArc(22, -56, 46, -1.15, 0.55, 2.6);
            } else if (def.arcType === 'cross' || def.arcType === 'highKick' || def.arcType === 'airKick') {
              // 3D Perspective Horizontal Whirlwind Steel Slash Ring wrapping around Kael's vertical axis!
              const ry = def.arcType === 'cross' ? 14 : 17;
              const rx = def.arcType === 'cross' ? 58 : 64;
              const cy = def.arcType === 'cross' ? -56 : -52;
              ctx.strokeStyle = 'rgba(182, 236, 255, 0.65)';
              ctx.lineWidth = 4.6;
              ctx.beginPath();
              ctx.ellipse(0, cy, rx, ry, -0.06, -0.2, Math.PI + 0.55);
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.ellipse(0, cy, rx + 2, ry - 1, -0.06, 0.0, Math.PI + 0.35);
              ctx.stroke();
            } else if (def.arcType === 'frontKick') {
              // Rising Fang upward twin blade slash!
              drawBladeArc(24, -58, 50, -1.65, 0.35, 2.8);
              drawBladeArc(18, -54, 38, -1.55, 0.25, 2.0);
            } else if (def.arcType === 'diveKick') {
              // Dual Opposing 3D Horizontal Twin-Blade Cyclone Rings: Rotation 1 (L→R) & Reverse Rotation 2 (R→L)!
              const cy = isSpin1 ? -54 : -38;
              const rx = isSpin1 ? 66 : 74;
              const ry = isSpin1 ? 17 : 20;
              const tilt = isSpin1 ? -0.09 : 0.10;
              const aStart = isSpin1 ? -0.25 : (Math.PI - 0.35);
              const aEnd = isSpin1 ? (Math.PI + 0.60) : (Math.PI * 2 + 0.50);
              ctx.strokeStyle = isSpin1 ? 'rgba(182, 236, 255, 0.72)' : 'rgba(255, 230, 152, 0.78)';
              ctx.lineWidth = 5.2;
              ctx.beginPath();
              ctx.ellipse(0, cy, rx, ry, tilt, aStart, aEnd);
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.ellipse(0, cy, rx + 2, ry - 1, tilt, aStart + 0.18, aEnd - 0.15);
              ctx.stroke();
            }
          } else {
            ctx.strokeStyle = def.arcType === 'counter' ? '#ffe26a' : '#ffffff';
            if (def.arcType === 'counter') {
              ctx.lineWidth = 5.2;
              ctx.beginPath();
              ctx.moveTo(20, -72);
              ctx.lineTo(76, -62);
              ctx.moveTo(26, -60);
              ctx.lineTo(66, -52);
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.arc(54, -62, 28, -0.85, 0.6);
              ctx.stroke();
            } else if (def.arcType === 'jab' || def.arcType === 'cross') {
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.moveTo(32, -64);
              ctx.lineTo(def.arcType === 'cross' ? 60 : 52, -64);
              ctx.stroke();
            } else if (def.arcType === 'frontKick' || def.arcType === 'airKick') {
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.arc(22, -46, 34, -0.45, 0.35);
              ctx.stroke();
            } else if (def.arcType === 'highKick') {
              ctx.lineWidth = 2.8;
              ctx.beginPath();
              ctx.arc(16, -56, 40, -1.15, 0.15);
              ctx.stroke();
            } else if (def.arcType === 'diveKick') {
              // Dual Opposing 3D Horizontal Martial-Arts Tornado Wind Rings: Rotation 1 (L→R) & Reverse Rotation 2 (R→L)!
              const cy = isSpin1 ? -50 : -36;
              const rx = isSpin1 ? 56 : 64;
              const ry = isSpin1 ? 14 : 16;
              const tilt = isSpin1 ? -0.08 : 0.09;
              const aStart = isSpin1 ? -0.20 : (Math.PI - 0.30);
              const aEnd = isSpin1 ? (Math.PI + 0.55) : (Math.PI * 2 + 0.45);
              ctx.strokeStyle = 'rgba(218, 244, 255, 0.72)';
              ctx.lineWidth = 4.0;
              ctx.beginPath();
              ctx.ellipse(0, cy, rx, ry, tilt, aStart, aEnd);
              ctx.stroke();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2.0;
              ctx.beginPath();
              ctx.ellipse(0, cy - 5, rx - 8, ry - 3, tilt, aStart + 0.25, aEnd - 0.15);
              ctx.stroke();
            }
          }
          ctx.restore();
        }
      }

      // Fast anime dash / finisher afterimage ghost trails (Zanzō — lightweight canvas silhouettes, 0 FPS cost!)
      if (this.afterimages.length > 0) {
        for (let i = 0; i < this.afterimages.length; i++) {
          const ai = this.afterimages[i];
          const a = (1 - ai.life / ai.maxLife);
          ctx.save();
          ctx.translate(ai.x - camX, ai.y);
          ctx.scale(ai.facing, 1);
          ctx.globalAlpha = a * 0.72;
          ctx.fillStyle = ai.tint;
          // Stylized samurai torso + head + flowing scarf silhouette
          ctx.beginPath();
          ctx.ellipse(0, -52, 13, 30, (ai.lean || 0) * 0.015, 0, Math.PI * 2);
          ctx.arc(2, -84, 10.5, 0, Math.PI * 2);
          ctx.moveTo(-6, -74);
          ctx.quadraticCurveTo(-24, -76, -34, -64);
          ctx.quadraticCurveTo(-20, -64, -6, -68);
          ctx.fill();
          ctx.restore();
        }
      }

      // Sword-wind scattered sakura petals & breeze motes blown outward by heavy slashes!
      if (this.windPetals.length > 0) {
        for (let i = 0; i < this.windPetals.length; i++) {
          const wp = this.windPetals[i];
          const a = (1 - wp.life / wp.maxLife) * 0.90;
          ctx.save();
          ctx.translate(wp.x - camX, wp.y);
          ctx.rotate(wp.rot);
          ctx.globalAlpha = a;
          ctx.fillStyle = wp.col;
          ctx.beginPath();
          ctx.ellipse(0, 0, wp.sz, wp.sz * 0.48, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Ground foot-scuff dust puffs on planted strikes, blocks & landings
      if (this.footDust.length > 0) {
        for (let i = 0; i < this.footDust.length; i++) {
          const d = this.footDust[i];
          const u = d.life / d.maxLife;
          ctx.fillStyle = `rgba(214, 202, 188, ${((1 - u) * 0.44).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(d.x - camX, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Crisp hit-impact contact flash star right on enemy connection!
      if (this.impactFlashes.length > 0) {
        for (let i = 0; i < this.impactFlashes.length; i++) {
          const fl = this.impactFlashes[i];
          const u = fl.life / fl.maxLife;
          const a = (1 - u) * 0.88;
          const fx = fl.x - camX;
          const fy = fl.y;
          const rad = fl.r * (0.75 + u * 0.65);
          ctx.save();
          ctx.globalAlpha = a;
          ctx.fillStyle = fl.isSword ? '#fff6d6' : '#ffffff';
          ctx.beginPath();
          ctx.arc(fx, fy, rad * 0.42, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = fl.isSword ? '#ffe082' : '#ffffff';
          ctx.lineWidth = 2.0 * (1 - u * 0.5);
          ctx.beginPath();
          ctx.moveTo(fx - rad, fy); ctx.lineTo(fx + rad, fy);
          ctx.moveTo(fx, fy - rad * 0.85); ctx.lineTo(fx, fy + rad * 0.85);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (this.sparks.length > 0) {
        ctx.lineCap = 'round';
        ctx.lineWidth = 2.0;
        for (let i = 0; i < this.sparks.length; i++) {
          const sp = this.sparks[i];
          ctx.globalAlpha = (1 - sp.life / sp.maxLife) * 0.85;
          ctx.strokeStyle = sp.col || '#ffffff';
          const sx = sp.x - camX;
          const ang = Math.atan2(sp.vy, sp.vx);
          ctx.beginPath();
          ctx.moveTo(sx, sp.y);
          ctx.lineTo(sx + Math.cos(ang) * sp.len, sp.y + Math.sin(ang) * sp.len);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  window.KaelCombatSystem = KaelCombatSystem;
})();
