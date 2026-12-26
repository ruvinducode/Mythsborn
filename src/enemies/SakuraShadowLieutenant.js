(function () {
  'use strict';

  /**
   * Shadow Blade Lieutenant — Crimson Bridge Mini-Boss Fight & Post-Shinobi Dialogue System
   * ----------------------------------------------------------------------------------------
   * Commander of the Yellow Masked Shinobi (Raijin).
   *   - Enters right after all 5 Masked Shinobi on Crimson Bridge are defeated.
   *   - Plays a short 4-line anime dialogue ("podi debasak") before the duel begins.
   *   - Realistic 2-phase Mini-Boss duel (540 HP, Shadow Dash, Rapid 4-Hit Combo, Whirlwind Spin,
   *     X-Cross Lunge, Twin Parry counter, and Phase-2 Shadow Clone Blitz Super!).
   *   - Challenging & cinematic, while staying fairer than the Rooftop Final Boss.
   */

  const GRAVITY = 1650;
  const ARENA_MIN_X = 22900;
  const ARENA_MAX_X = 25250;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  const INTRO_DIALOGUE = [
    {
      speaker: 'SHADOW BLADE LIEUTENANT',
      color: '#facc15',
      text: 'Hmph... You actually cut down all five of my Raijin and Akakage shinobi on Crimson Bridge.'
    },
    {
      speaker: 'KAEL',
      color: '#7ff2ff',
      text: "Stand aside! Your leader stole the Chaos Key — I won't let anyone block my path!"
    },
    {
      speaker: 'SHADOW BLADE LIEUTENANT',
      color: '#facc15',
      text: 'I am the Shadow Blade Lieutenant, Commander of the Yellow Shinobi. Show me if your steel deserves to face the Pagoda!'
    },
    {
      speaker: 'KAEL',
      color: '#7ff2ff',
      text: "Then draw your twin blades — I'll cut straight through your shadows right here!"
    }
  ];

  // Mini Boss Moveset: ONLY 360° Rotating Shots (`omniSpinCombo`, `zDepthSpin`, `kenjutsuCombo5`) + Small Ninjas' Kenjutsu Shots!
  const BOSS_SCRIPTS = {
    omniSpinCombo: {
      dur: 1.55,
      hits: [
        { at: 0.12, reach: 124, dmg: 3, zone: 'low',  label: 'Spinning Ankle Cut!' },
        { at: 0.30, reach: 128, dmg: 3, zone: 'high', label: 'Spinning Rising Cut!' },
        { at: 0.50, reach: 132, dmg: 3, zone: 'high', label: 'Spinning Overhead Cleave!' },
        { at: 0.70, reach: 136, dmg: 4, zone: 'mid',  label: '360° Cross Spin!' },
        { at: 0.86, reach: 140, dmg: 5, zone: 'mid',  label: 'Twin Steel Finisher!' }
      ]
    },
    zDepthSpin: {
      dur: 1.15,
      hits: [
        { at: 0.34, reach: 132, dmg: 4, zone: 'mid',  label: '3D Spin Cut!' },
        { at: 0.62, reach: 136, dmg: 5, zone: 'high', label: 'Cyclone Finisher!' }
      ]
    },
    kenjutsuCombo5: {
      dur: 2.15,
      hits: [
        { at: 0.10, reach: 120, dmg: 2, zone: 'high', label: 'Kenjutsu Cut I!' },
        { at: 0.28, reach: 124, dmg: 3, zone: 'low',  label: 'Kenjutsu Cut II!' },
        { at: 0.46, reach: 128, dmg: 4, zone: 'high', label: 'Kenjutsu Cut III!' },
        { at: 0.66, reach: 138, dmg: 6, zone: 'mid',  label: '360° Spin Finisher!' }
      ]
    },
    twinHorizontal: {
      dur: 0.85,
      hits: [
        { at: 0.34, reach: 120, dmg: 3, zone: 'mid',  label: 'Twin Slash!' },
        { at: 0.58, reach: 124, dmg: 4, zone: 'low',  label: 'Cross Cut!' }
      ]
    },
    risingUppercut: {
      dur: 0.95,
      hits: [
        { at: 0.38, reach: 122, dmg: 5, zone: 'high', label: 'Rising Fang!' }
      ]
    },
    overheadCleave: {
      dur: 1.08,
      hits: [
        { at: 0.56, reach: 126, dmg: 6, zone: 'high', label: 'Leaping Cleave!' }
      ]
    },
    piercingThrust: {
      dur: 0.90,
      hits: [
        { at: 0.36, reach: 140, dmg: 5, zone: 'thrust', label: 'Piercing Thrust!' }
      ]
    }
  };

  const BATTLE_SHOUTS = [
    'TOO SLOW!',
    'SHADOW BLADE STYLE!',
    'TWIN STEEL!',
    'TRY TO PARRY THIS!',
    'YOU CANNOT ESCAPE THE SHADOWS!'
  ];

  class SakuraShadowLieutenant {
    constructor(ground, bastion, shinobiRef) {
      this.ground = ground;
      this.bastion = bastion;
      this.shinobiRef = shinobiRef;

      const rigLib = window.SakuraShadowLieutenantRig;
      this.vfx = new rigLib.CombatVFX();
      this.fighter = new rigLib.ShadowBladeLieutenant(this.vfx);
      this.fighter.scale = 0.74;

      this.phase = 'waiting'; // 'waiting' | 'intro_delay' | 'ready_to_talk' | 'cutscene' | 'dialogue' | 'fight' | 'defeated'
      this.introTimer = 0;
      this.dialogueIdx = 0;
      this.dialogueTimer = 0;
      this._nextPressed = false;
      this._interactPressed = false;
      this.canTalkPrompt = false;
      this.pendingCutscene = false;

      // Direct keyboard listener for facing-only [E] Talk trigger + dialogue advance!
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('keydown', (ev) => {
          if (this.phase === 'ready_to_talk' && this.canTalkPrompt && ev.code === 'KeyE') {
            this._interactPressed = true;
            return;
          }
          if (this.phase !== 'dialogue') return;
          if (ev.code === 'KeyE' || ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'KeyF') {
            this._nextPressed = true;
          }
        });
      }

      this.id = 'mini-boss-shadow-lieutenant';
      this.name = 'Shadow Blade Lieutenant';
      this.x = 24240;
      this.y = -820;
      this.w = 36;
      this.h = 100;
      this.vx = 0;
      this.vy = 0;
      this.facing = -1;
      this.onGround = true;

      this.maxHp = 720;
      this.hp = this.maxHp;
      this.displayHp = this.maxHp;
      this.phase2 = false;
      this.speed = 425;
      this.attackSpeed = 1.44;

      this.state = 'idle'; // 'idle' | 'chase' | 'retreat' | 'guard' | 'attack' | 'hurt' | 'dead'
      this.attackType = null;
      this.attackMove = '';
      this.attackElapsed = 0;
      this.attackDuration = 1.0;
      this.attackHitMask = 0;
      this.attackIndex = 0;
      this.attackCooldown = 0.55;
      this.retreatTimer = 0;
      this.guardTimer = 0;
      this.leapCooldown = 5.5;
      this.leapDir = -1;
      this.leapTimer = 0;
      this.hurtTimer = 0;
      this.deadTimer = 0;
      this.dead = false;
      this.hitFlash = 0;

      this.shoutText = '';
      this.shoutTimer = 0;
      this.shoutCooldown = 0;
      this.playerHitCooldown = 0;
      this.damageFlashTimer = 0;
      this.toastText = '';
      this.toastTimer = 0;

      this.smokePuffs = [];
      this.bloodParticles = [];
      this.floatNums = [];
      this.projectiles = [];
      this.shurikenCooldown = 1.6;
    }

    resetAll() {
      this.phase = 'waiting';
      this.introTimer = 0;
      this.dialogueIdx = 0;
      this.dialogueTimer = 0;
      this._nextPressed = false;
      this._interactPressed = false;
      this.canTalkPrompt = false;
      this.pendingCutscene = false;
      this.hp = this.maxHp;
      this.displayHp = this.maxHp;
      this.phase2 = false;
      this.state = 'idle';
      this.dead = false;
      this.deadTimer = 0;
      this.attackType = null;
      this.attackMove = '';
      this.attackElapsed = 0;
      this.attackHitMask = 0;
      this.attackIndex = 0;
      this.attackCooldown = 0.55;
      this.retreatTimer = 0;
      this.guardTimer = 0;
      this.leapCooldown = 5.5;
      this.leapDir = -1;
      this.leapTimer = 0;
      this.hurtTimer = 0;
      this.hitFlash = 0;
      this.shoutTimer = 0;
      this.playerHitCooldown = 0;
      this.damageFlashTimer = 0;
      this.toastText = '';
      this.toastTimer = 0;
      this.smokePuffs.length = 0;
      this.bloodParticles.length = 0;
      this.floatNums.length = 0;
      this.projectiles.length = 0;
      this.shurikenCooldown = 1.6;
      this.vfx.dusts.length = 0;
      this.vfx.sparks.length = 0;
      this.vfx.slashArcs.length = 0;
      this.fighter.setAction('idle');
      this.fighter.phase2 = false;
      this.fighter.hitFlash = 0;
      this.fighter.pose.opacity = 1;
      this.fighter.physicsReady = false;
    }

    _getGroundY(x, feetY) {
      if (this.bastion) {
        const sy = this.bastion.getSupportY(x, feetY);
        if (sy !== null && Number.isFinite(sy)) return sy;
        return this.bastion.getUpperPlateauY(x);
      }
      return -756;
    }

    isActive() {
      return this.phase === 'fight' && !this.dead && this.hp > 0;
    }

    isDialogueActive() {
      return this.phase === 'dialogue' || this.phase === 'cutscene';
    }

    isVisible() {
      return (
        this.phase === 'ready_to_talk' ||
        this.phase === 'cutscene' ||
        this.phase === 'dialogue' ||
        this.phase === 'fight' ||
        (this.phase === 'defeated' && this.deadTimer < 3.4)
      );
    }

    beginFightAfterCutscene(player) {
      this.pendingCutscene = false;
      this._interactPressed = false;
      this._nextPressed = false;
      this.canTalkPrompt = false;
      if (this.phase !== 'cutscene' && this.phase !== 'ready_to_talk') return;
      this.phase = 'fight';
      if (player) player.hp = player.maxHp || 200;
      this.attackCooldown = 0.35;
      this._speak('DRAW YOUR BLADES!', 1.5);
      this.toastText = 'MINI BOSS — SHADOW BLADE LIEUTENANT!';
      this.toastTimer = 2.6;
    }

    canInteract(player) {
      if (this.phase !== 'ready_to_talk' || !player || !player.onGround) return false;
      const px = player.x + player.w * 0.5;
      const bx = this.x + this.w * 0.5;
      const nearX = Math.abs(px - bx) <= 440;
      const nearY = Math.abs((player.y + player.h) - (this.y + this.h)) <= 90;
      if (!nearX || !nearY) return false;
      // Player MUST be facing the Mini Boss to interact!
      return ((bx - px) * (player.facing || 1)) > 0;
    }

    _spawnSmoke(wx, wy, count) {
      for (let i = 0; i < (count || 16); i++) {
        const ang = (i / (count || 16)) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 50 + Math.random() * 115;
        this.smokePuffs.push({
          x: wx + (Math.random() - 0.5) * 24,
          y: wy + (Math.random() - 0.5) * 36,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          r: 14 + Math.random() * 18,
          color: i % 3 === 0 ? '#eab308' : '#1b1d28',
          life: 0,
          maxLife: 0.50 + Math.random() * 0.20
        });
      }
    }

    _spawnBlood(wx, wy, dir, isHeavy, isKill) {
      const count = isKill ? 24 : (isHeavy ? 14 : 8);
      for (let i = 0; i < count; i++) {
        const sp = (Math.random() - 0.5) * 1.25;
        const spd = (isKill ? 260 : 185) + Math.random() * 130;
        this.bloodParticles.push({
          x: wx, y: wy,
          vx: dir * Math.cos(sp) * spd + (Math.random() - 0.5) * 55,
          vy: Math.sin(sp) * spd - (isKill ? 150 : 80),
          r: (isKill ? 3.4 : 2.3) + Math.random() * 2.0,
          color: i % 3 === 0 ? '#7f1d1d' : '#dc2626',
          life: 0, maxLife: 0.45 + Math.random() * 0.25
        });
      }
    }

    _speak(text, dur) {
      this.shoutText = text;
      this.shoutTimer = dur || 1.5;
      this.shoutCooldown = 2.6;
    }

    // =========================================================================
    // KAEL -> MINI-BOSS COMBAT HIT INTERFACES
    // =========================================================================
    applyPlayerMeleeBox(player, reachX, unarmedDmg, swordDmg, isHeavy, hitSet, hitType, isSpaceCombo) {
      if (!this.isActive()) return 0;
      if (hitSet && hitSet.has(this.id)) return 0;
      const px = player.x + player.w * 0.5;
      const pTop = player.y - 20;
      const pBot = player.y + player.h + 26;
      const f = player.facing || 1;
      const ex = this.x + this.w * 0.5;
      const forwardDx = (ex - px) * f;
      const overlapY = (this.y + this.h >= pTop) && (this.y <= pBot);
      if (forwardDx >= -28 && forwardDx <= reachX + this.w * 0.6 && overlapY) {
        if (hitSet) hitSet.add(this.id);
        const hasSwords = player && player.weapon === 'dual-swords';
        const baseDmg = Math.round(hasSwords ? swordDmg : unarmedDmg);
        this._receivePlayerHit(player, baseDmg, f, hasSwords, !!isHeavy, !!isSpaceCombo);
        return 1;
      }
      return 0;
    }

    applyPlayerHit(hitX, hitY, radius, unarmedDmg, swordDmg, player, knockDir, isHeavy) {
      if (!this.isActive()) return 0;
      const ex = this.x + this.w * 0.5;
      const ey = this.y + this.h * 0.5;
      const dx = ex - hitX;
      const dy = ey - hitY;
      const hitR = radius + this.w * 0.65;
      if (dx * dx + dy * dy <= hitR * hitR) {
        const hasSwords = player && player.weapon === 'dual-swords';
        const baseDmg = Math.round(hasSwords ? swordDmg : unarmedDmg);
        const dir = knockDir || (ex >= (player.x + player.w * 0.5) ? 1 : -1);
        this._receivePlayerHit(player, baseDmg, dir, hasSwords, !!isHeavy, true);
        return 1;
      }
      return 0;
    }

    _receivePlayerHit(player, baseDmg, dir, hasSwords, isHeavy, isHeavyOrAerial) {
      const ex = this.x + this.w * 0.5;
      const ey = this.y + this.h * 0.46;

      // Twin Parry blocks light frontal hits and immediately counters with X-Cross Lunge!
      // Balanced Mini-Boss durability (~72% incoming damage, 32% on Twin Parry!)
      const parried = this.state === 'guard' && !isHeavy && !isHeavyOrAerial;
      const dmg = parried
        ? Math.max(5, Math.round(baseDmg * 0.32))
        : Math.max(9, Math.round(baseDmg * 0.72));

      this.hp = Math.max(0, this.hp - dmg);
      this.hitFlash = 0.20;
      this.vfx.spawnSparks(ex - dir * 10, ey, parried ? 10 : 6, parried ? '#ffffff' : '#e2e8f0', 1.0, parried);

      this.floatNums.push({
        x: ex + (Math.random() - 0.5) * 14,
        y: this.y - 14,
        vy: -76,
        text: parried ? `TWIN PARRY -${dmg}` : (hasSwords ? `-${dmg}!` : `-${dmg}`),
        color: parried ? '#facc15' : (hasSwords ? '#ffe26a' : '#dce6f0'),
        big: true,
        life: 0, maxLife: 0.76
      });

      if (this.hp <= 0) {
        this._onBossDefeated(player, dir, isHeavy);
        return;
      }

      // Phase 2 Trigger at 50% HP -> Unleashes his Signature 360° Rotating Sword Dance!
      if (!this.phase2 && this.hp <= this.maxHp * 0.5) {
        this.phase2 = true;
        this.fighter.phase2 = true;
        this.attackSpeed = 1.54;
        this.speed = 445;
        this._spawnSmoke(ex, ey, 12);
        this.vfx.spawnSparks(ex, ey, 14, '#facc15', 1.25, true);
        this._speak('ENOUGH GAMES! WITNESS MY 360° CYCLONE!', 2.2);
        this.toastText = 'PHASE 2 — SHADOW BLADE 360° CYCLONE!';
        this.toastTimer = 2.6;
        this._startAttack('omniSpinCombo');
        return;
      }

      if (parried) {
        this.guardTimer = 0;
        this.attackCooldown = 0;
        this._speak('TWIN PARRY! COUNTER!', 1.2);
        this._startAttack('piercingThrust');
      } else {
        this._spawnBlood(ex, ey, dir, isHeavy, false);
        if (window.sakuraAudio && typeof window.sakuraAudio.playBanditHurt === 'function') {
          window.sakuraAudio.playBanditHurt(hasSwords, isHeavy);
        }
        // Strong boss poise: only staggers on heavy/aerial strikes when not mid-super!
        if ((isHeavy || isHeavyOrAerial) && this.attackType !== 'cloneBlitz') {
          this.state = 'hurt';
          this.attackType = null;
          this.attackMove = '';
          this.hurtTimer = 0.20;
          this.vx = dir * 185;
          this.facing = -dir;
          this.fighter.setAction('hurt');
          this.fighter.offsetX = 0;
          this.fighter.offsetY = 0;
        }
      }
    }

    _onBossDefeated(player, dir, isHeavy) {
      this.hp = 0;
      this.dead = true;
      this.phase = 'defeated';
      this.state = 'dead';
      this.deadTimer = 0;
      this.attackType = null;
      this.attackMove = '';
      this.vx = dir * 190;
      this.vy = -180;
      this.onGround = false;
      this.fighter.setAction('dead');
      this.fighter.phase2 = false;
      this.fighter.offsetX = 0;
      this.fighter.offsetY = 0;
      this._spawnBlood(this.x + this.w * 0.5, this.y + this.h * 0.45, dir, isHeavy, true);
      this._spawnSmoke(this.x + this.w * 0.5, this.y + this.h * 0.55, 24);
      this.vfx.spawnSparks(this.x + this.w * 0.5, this.y + this.h * 0.45, 26, '#facc15', 1.4, true);
      this._speak('Ngh... Your blade is truly sharp, Kael... The Pagoda awaits...', 3.0);
      this.toastText = 'SHADOW BLADE LIEUTENANT DEFEATED! Full HP & Energy Restored!';
      this.toastTimer = 4.0;
      if (player) {
        player.hp = player.maxHp || 200;
        if (typeof player.maxEnergy === 'number') player.energy = player.maxEnergy;
      }
      if (window.sakuraAudio && typeof window.sakuraAudio.playBanditDeath === 'function') {
        window.sakuraAudio.playBanditDeath(true);
      }
    }

    _damagePlayer(player, dmg, knockDir, msg, strikeZone, strikeY) {
      if (player.isDodging) {
        if (this.playerHitCooldown <= 0) {
          this.playerHitCooldown = 0.22;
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
          this.vfx.spawnSparks(player.x + player.w * 0.5 + (player.facing || 1) * 18, strikeY || (player.y + 42), 18, '#facc15', 1.25, true);
          const isSword = player.weapon === 'dual-swords';
          this.floatNums.push({
            x: player.x + player.w * 0.5, y: player.y - 16, vy: -68,
            text: isSword ? 'STEEL PARRY!' : 'BLOCKED!', color: isSword ? '#fef08a' : '#8ceeff', big: true, life: 0, maxLife: 0.68
          });
          this.toastText = isSword ? 'Parried Lieutenant Blade! (+1 EN)' : 'Blocked Lieutenant Strike! (+1 EN)';
          this.toastTimer = 1.2;
        }
        return;
      }

      if (this.playerHitCooldown > 0) return;
      this.playerHitCooldown = 0.48;
      this.damageFlashTimer = 0.44;
      player.hp = Math.max(0, (player.hp || 200) - dmg);
      // Grounded crisp hit flinch — no icy backward sliding!
      player.vx = (knockDir || -1) * (dmg >= 22 ? 125 : 70);
      if (dmg >= 24 && player.onGround) {
        player.vy = -150;
        player.onGround = false;
      }
      player.angryTimer = 3.0;
      if (window.sakuraAudio && typeof window.sakuraAudio.playPlayerHurt === 'function') {
        window.sakuraAudio.playPlayerHurt(dmg >= 18);
      }

      this.floatNums.push({
        x: player.x + player.w * 0.5, y: player.y - 12, vy: -68,
        text: `-${dmg}`, color: '#ff6370', big: dmg >= 18, life: 0, maxLife: 0.78
      });

      if (player.isDead) return;
      if (player.hp <= 0) {
        this.playerHitCooldown = 2.5;
        this.vx = 0; this.vy = 0;
        this.state = 'idle';
        this.attackType = null;
        this.attackCooldown = 1.2;
        this.fighter.setAction('idle');
        this.toastText = 'Kael has fallen!';
        this.toastTimer = 1.8;
        const doRespawn = () => {
          // Respawn Kael at West Grove with full HP WITHOUT resetting Mini-Boss HP progress!
          player.x = 23540;
          player.y = this._getGroundY(23540, -760) - player.h;
          player.vx = 0; player.vy = 0; player.onGround = true; player.facing = 1;
          player.hp = player.maxHp || 200;
          player.spinAngle = 0; player.yawAngle = 0;
          this.playerHitCooldown = 2.2;
          this.toastText = 'Respawned at West Grove (Full HP — Mini-Boss HP preserved!)';
          this.toastTimer = 2.8;
        };
        if (typeof player.triggerDeath === 'function') {
          player.triggerDeath(doRespawn, { knockDir: knockDir || -1, duration: 1.75 });
        } else {
          doRespawn();
        }
      } else if (msg) {
        this.toastText = `${msg} (-${dmg} HP)`;
        this.toastTimer = 1.4;
      }
    }

    // =========================================================================
    // MAIN UPDATE LOOP (Post-Shinobi Trigger -> Dialogue -> 2-Phase Mini-Boss)
    // =========================================================================
    update(dt, player, keys, time) {
      if (this.playerHitCooldown > 0) this.playerHitCooldown = Math.max(0, this.playerHitCooldown - dt);
      if (this.damageFlashTimer > 0) this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
      if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.shoutTimer > 0) this.shoutTimer = Math.max(0, this.shoutTimer - dt);
      if (this.shoutCooldown > 0) this.shoutCooldown = Math.max(0, this.shoutCooldown - dt);
      if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
      if (this.shurikenCooldown > 0) this.shurikenCooldown = Math.max(0, this.shurikenCooldown - dt);
      if (this.leapCooldown > 0) this.leapCooldown = Math.max(0, this.leapCooldown - dt);
      this.displayHp = lerp(this.displayHp, this.hp, clamp(dt * 6, 0, 1));

      this.vfx.update(dt);
      this._updateFX(dt, player);

      const px = player.x + player.w * 0.5;
      const py = player.y + player.h * 0.5;

      // 1. Wait until all 5 Crimson Bridge Masked Shinobi are defeated!
      if (this.phase === 'waiting') {
        if (this.shinobiRef && this.shinobiRef.ambushTriggered && this.shinobiRef.getAliveCount() === 0) {
          this.phase = 'intro_delay';
          this.introTimer = 0.9;
        }
        return;
      }

      // 2. Dramatic 0.9s pause -> Shadow Blade Lieutenant lands on Crimson Bridge!
      if (this.phase === 'intro_delay') {
        this.introTimer -= dt;
        if (this.introTimer <= 0) {
          const spawnX = clamp(px + (px < 24200 ? 240 : -240), 23760, 24680);
          const surfY = this._getGroundY(spawnX, -760);
          this.x = spawnX;
          this.y = surfY - this.h;
          this.vx = 0; this.vy = 0;
          this.facing = px < this.x ? -1 : 1;
          this.phase = 'ready_to_talk';
          this.dialogueIdx = 0;
          this.dialogueTimer = 0;
          this._interactPressed = false;
          this._nextPressed = false;
          // Auto-refill Kael's HP to full before the Mini-Boss fight begins!
          if (player) player.hp = player.maxHp || 200;
          this.fighter.setAction('idle');
          this.fighter.facing = this.facing;
          this.fighter.homeX = this.x + this.w * 0.5;
          this.fighter.groundY = surfY;
          this.fighter.physicsReady = false;
          this._spawnSmoke(this.x + this.w * 0.5, this.y + this.h * 0.5, 24);
          this.vfx.spawnSparks(this.x + this.w * 0.5, this.y + this.h * 0.5, 20, '#facc15', 1.3, true);
        }
        return;
      }

      // 2B. Facing-Only [E] Interact before starting Mini-Boss Dialogue!
      if (this.phase === 'ready_to_talk') {
        this.facing = px < (this.x + this.w * 0.5) ? -1 : 1;
        const surfY = this._getGroundY(this.x + this.w * 0.5, this.y + this.h);
        this.y = surfY - this.h;
        this.fighter.facing = this.facing;
        this.fighter.update(dt, time, this.x + this.w * 0.5, this.y + this.h);
        this.canTalkPrompt = this.canInteract(player);
        if (this.canTalkPrompt && (this._interactPressed || (keys && keys.interact))) {
          this._interactPressed = false;
          this._nextPressed = false;
          this.canTalkPrompt = false;
          this.phase = 'cutscene';
          this.pendingCutscene = true;
        }
        if (!this.canTalkPrompt) this._interactPressed = false;
        return;
      }
      this.canTalkPrompt = false;

      // 2C. Fullscreen MP4 Confrontation Cutscene active — GameEngine starts the fight when clip finishes/skips
      if (this.phase === 'cutscene') {
        return;
      }

      // 3. Short Interactive Anime Dialogue ("Podi Debasak" — 4 lines, E / Space / Enter / F or auto 4.2s!)
      if (this.phase === 'dialogue') {
        this.dialogueTimer += dt;
        this.facing = px < (this.x + this.w * 0.5) ? -1 : 1;
        const surfY = this._getGroundY(this.x + this.w * 0.5, this.y + this.h);
        this.y = surfY - this.h;
        this.fighter.facing = this.facing;
        this.fighter.update(dt, time, this.x + this.w * 0.5, this.y + this.h);

        const pressedNew = this._nextPressed;
        this._nextPressed = false;

        if ((pressedNew && this.dialogueTimer > 0.12) || this.dialogueTimer >= 4.2) {
          this.dialogueIdx++;
          this.dialogueTimer = 0;
          if (this.dialogueIdx >= INTRO_DIALOGUE.length) {
            this.phase = 'fight';
            if (player) player.hp = player.maxHp || 200;
            this.attackCooldown = 0.32;
            this._speak('DRAW YOUR BLADES!', 1.5);
            this.toastText = 'MINI BOSS — SHADOW BLADE LIEUTENANT!';
            this.toastTimer = 2.6;
          }
        }
        return;
      }

      // 4. Defeated Outro Animation
      if (this.phase === 'defeated') {
        this.deadTimer += dt;
        this.vx *= Math.pow(0.06, dt);
        this.vy += GRAVITY * dt;
        this.x = clamp(this.x + this.vx * dt, ARENA_MIN_X, ARENA_MAX_X);
        this.y += this.vy * dt;
        const surfY = this._getGroundY(this.x + this.w * 0.5, this.y + this.h);
        if (this.y + this.h >= surfY) { this.y = surfY - this.h; this.vy = 0; this.onGround = true; }
        this.fighter.facing = this.facing;
        this.fighter.hitFlash = this.hitFlash;
        this.fighter.update(dt, time, this.x + this.w * 0.5, this.y + this.h);
        return;
      }

      // 5. Active 2-Phase Mini-Boss Duel!
      const prevX = this.x;
      if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
      const ex = this.x + this.w * 0.5;
      const dx = px - ex;
      const absDx = Math.abs(dx);
      const dirToPlayer = dx >= 0 ? 1 : -1;

      if (this.state === 'hurt') {
        this.hurtTimer -= dt;
        this.vx *= Math.pow(0.04, dt);
        if (this.hurtTimer <= 0) {
          this.state = 'chase';
        }
      } else if (this.state === 'retreat') {
        this.retreatTimer -= dt;
        this.facing = dirToPlayer;
        const rDir = -dirToPlayer;
        const hitEdge = (rDir < 0 && this.x <= ARENA_MIN_X + 12) || (rDir > 0 && this.x >= ARENA_MAX_X - 12);
        if (hitEdge || this.retreatTimer <= 0) {
          this.vx = 0;
          this.state = 'chase';
        } else {
          this.vx = lerp(this.vx, rDir * this.speed * 0.9, clamp(dt * 12, 0, 1));
        }
      } else if (this.state === 'leap') {
        // Snappy, fast 360° Cross-Over Flip-Leap over Kael to the opposite side!
        this.leapTimer += dt;
        this.vx = lerp(this.vx, this.leapDir * 320, clamp(dt * 6, 0, 1));
        this.facing = this.leapDir;
        if (this.fighter.state !== 'vaultLeap') this.fighter.setAction('vaultLeap');
        if (this.leapTimer > 1.05) {
          this.state = 'chase';
          this.facing = dirToPlayer;
          this.fighter.setAction('ninjaSprint');
        }
      } else if (this.state === 'guard') {
        this.guardTimer -= dt;
        this.facing = dirToPlayer;
        this.vx *= Math.pow(0.05, dt);
        if (this.guardTimer <= 0) {
          this.state = 'chase';
          this.fighter.setAction('idle');
        }
      } else if (this.state === 'attack') {
        this._stepBossAttack(dt, player, px, py);
      } else {
        this.facing = dirToPlayer;
        // RARE 360° Cross-Over Flip-Leap: Left -> Right or Right -> Left over Kael, then INSTANT surprise attack!
        const cornered = (this.x < ARENA_MIN_X + 120 && dirToPlayer > 0) || (this.x > ARENA_MAX_X - 120 && dirToPlayer < 0);
        const shouldCrossLeap = this.onGround && this.leapCooldown <= 0 && absDx < 165 &&
          (cornered || Math.random() < (this.phase2 ? 0.0045 : 0.0030));
        if (shouldCrossLeap) {
          this.state = 'leap';
          this.leapDir = dirToPlayer;
          this.leapTimer = 0;
          this.facing = dirToPlayer;
          this.vy = -540;
          this.vx = dirToPlayer * 320;
          this.y -= 4; // Cleanly lift off sloped Crimson Bridge surface on frame 0!
          this.onGround = false;
          this.leapCooldown = (this.phase2 ? 6.5 : 8.5) + Math.random() * 3.0;
          this.fighter.setAction('vaultLeap');
          this._spawnSmoke(ex, this.y + this.h * 0.65, 10);
          this.vfx.spawnDust(ex, this.y + this.h, 5, 0.9);
        } else if (absDx < 155 && this.attackCooldown > 0.08 && Math.random() < (this.phase2 ? 0.042 : 0.028)) {
          this.state = 'guard';
          this.guardTimer = 0.52;
          this.fighter.setAction('twinParry');
        } else if (this.attackCooldown <= 0 && absDx <= (this.phase2 ? 142 : 132)) {
          // ONLY 360° Rotating Shots (`omniSpinCombo`, `zDepthSpin`, `kenjutsuCombo5`) + Small Ninjas' Kenjutsu Shots!
          const pool = this.phase2
            ? ['omniSpinCombo', 'twinHorizontal', 'zDepthSpin', 'risingUppercut', 'kenjutsuCombo5', 'piercingThrust', 'omniSpinCombo', 'overheadCleave']
            : ['twinHorizontal', 'omniSpinCombo', 'risingUppercut', 'zDepthSpin', 'piercingThrust', 'kenjutsuCombo5', 'overheadCleave'];
          const move = pool[this.attackIndex++ % pool.length];
          this._startAttack(move);
        } else if (absDx > 240 && absDx < 520 && this.shurikenCooldown <= 0) {
          // Small-Ninja Golden Shuriken Volley when Kael is at mid-range!
          this._launchShurikenVolley(ex);
          this.shurikenCooldown = this.phase2 ? 2.4 : 3.0;
        } else if (absDx > 86) {
          this.state = 'chase';
          this.vx = lerp(this.vx, dirToPlayer * (this.speed * 1.12), clamp(dt * 18, 0, 1));
        } else {
          this.vx *= Math.pow(0.06, dt);
        }
      }

      // Physics + smooth Crimson Bridge & slope tracking
      this.vy += GRAVITY * dt;
      this.x = clamp(this.x + this.vx * dt, ARENA_MIN_X, ARENA_MAX_X);
      this.y += this.vy * dt;
      const surfY = this._getGroundY(this.x + this.w * 0.5, this.y + this.h);
      if (this.y + this.h >= surfY) {
        this.y = surfY - this.h;
        const wasFalling = this.vy >= 0;
        this.vy = 0;
        this.onGround = true;
        if (this.state === 'leap' && (wasFalling || this.leapTimer > 0.14)) {
          // Landed on the opposite side of Kael -> ZERO-DELAY turn & instant slash right out of the flip!
          const toKael = (px >= this.x + this.w * 0.5) ? 1 : -1;
          this.facing = toKael;
          this.fighter.offsetX = 0;
          this.fighter.offsetY = 0;
          this.vfx.spawnDust(this.x + this.w * 0.5, this.y + this.h, 5, 0.85);
          const landDist = Math.abs(px - (this.x + this.w * 0.5));
          if (landDist <= 132) {
            this.vx = toKael * 210;
            const leapPool = this.phase2
              ? ['twinHorizontal', 'piercingThrust', 'omniSpinCombo', 'zDepthSpin']
              : ['twinHorizontal', 'piercingThrust', 'risingUppercut', 'omniSpinCombo'];
            const move = leapPool[this.attackIndex++ % leapPool.length];
            this._startAttack(move);
            // Skip initial backward wind-up coil so the slash erupts INSTANTLY on landing!
            if (move === 'twinHorizontal' || move === 'piercingThrust' || move === 'risingUppercut') {
              this.attackElapsed = this.attackDuration * 0.22;
              this.fighter.stateTime = 0.20;
            }
          } else {
            // Blazing shadow-dash straight back into sword range (no slow creep from far away!)
            this.state = 'chase';
            this.vx = toKael * 540;
            this.attackCooldown = 0;
            this.shurikenCooldown = Math.max(this.shurikenCooldown, 1.4);
            this.fighter.setAction('ninjaSprint');
          }
        }
      } else {
        this.onGround = false;
      }

      // True-movement sprint sync (ZERO running in place, ZERO 1-frame idle flicker!)
      const actualMoved = Math.abs(this.x - prevX);
      if (this.state === 'chase' || this.state === 'retreat') {
        if (actualMoved > 0.75 || Math.abs(this.vx) > 85) {
          if (this.fighter.state !== 'ninjaSprint') this.fighter.setAction('ninjaSprint');
        } else if (this.fighter.state !== 'idle') {
          this.fighter.setAction('idle');
        }
      }

      const animDt = this.state === 'attack' ? dt * this.attackSpeed : dt;
      this.fighter.facing = this.facing;
      this.fighter.hitFlash = this.hitFlash;
      this.fighter.update(animDt, time, this.x + this.w * 0.5, this.y + this.h);

      // HARD VISUAL BARRIER: Prevent fighter.offsetX lunge from EVER passing through Kael's body!
      if (!player.isDodging && this.state !== 'leap') {
        const pFeet = player.y + player.h;
        const bFeet = this.y + this.h;
        if (Math.abs(pFeet - bFeet) <= 56) {
          const baseSide = (this.x + this.w * 0.5) >= px ? 1 : -1;
          const liveX = this.fighter.homeX + this.fighter.offsetX;
          const minVisualDist = 66;
          if (baseSide > 0 && liveX < px + minVisualDist) {
            this.fighter.offsetX = (px + minVisualDist) - this.fighter.homeX;
          } else if (baseSide < 0 && liveX > px - minVisualDist) {
            this.fighter.offsetX = (px - minVisualDist) - this.fighter.homeX;
          }
        }
      }
    }

    _launchShurikenVolley(ex) {
      const ey = this.y + this.h * 0.44;
      for (let k = 0; k < 2; k++) {
        const ang = (this.facing > 0 ? 0 : Math.PI) + (k === 0 ? -0.04 : 0.05);
        const spd = 520 + k * 45;
        this.projectiles.push({
          x: ex + this.facing * 20,
          y: ey - 5 + k * 9,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          dir: this.facing,
          rot: 0,
          dmg: 4,
          ownerX: ex,
          life: 0,
          maxLife: 1.4
        });
      }
      this.fighter.setAction('twinHorizontal');
      this.vfx.spawnSparks(ex + this.facing * 18, ey, 6, '#facc15', 0.9, false);
    }

    _startAttack(moveName) {
      const script = BOSS_SCRIPTS[moveName] || BOSS_SCRIPTS.twinHorizontal;
      this.state = 'attack';
      this.attackType = moveName;
      this.attackMove = moveName;
      this.attackElapsed = 0;
      this.attackDuration = script.dur / this.attackSpeed;
      this.attackHitMask = 0;
      this.fighter.setAction(moveName);
      if (this.shoutCooldown <= 0 && Math.random() < 0.55) {
        this._speak(BATTLE_SHOUTS[Math.floor(Math.random() * BATTLE_SHOUTS.length)], 1.3);
      }
    }

    _stepBossAttack(dt, player, px, py) {
      this.attackElapsed += dt;
      const script = BOSS_SCRIPTS[this.attackType] || BOSS_SCRIPTS.twinHorizontal;
      const p = clamp(this.attackElapsed / this.attackDuration, 0, 1);

      // Grounded sword-duel footwork — never zips fast across to the other side of Kael!
      if (this.attackType === 'piercingThrust') {
        this.vx = (p > 0.22 && p < 0.56) ? this.facing * 155 : this.vx * Math.pow(0.05, dt);
      } else if (this.attackType === 'omniSpinCombo' || this.attackType === 'zDepthSpin' || this.attackType === 'kenjutsuCombo5') {
        this.vx = (p > 0.12 && p < 0.80) ? this.facing * 125 : this.vx * Math.pow(0.05, dt);
      } else {
        this.vx = (p > 0.14 && p < 0.72) ? this.facing * 95 : this.vx * Math.pow(0.06, dt);
      }

      const liveX = this.fighter.homeX + this.fighter.offsetX;
      const liveY = (this.fighter.groundY + this.fighter.offsetY) - this.h * 0.52;
      for (let h = 0; h < script.hits.length; h++) {
        const bit = 1 << h;
        if (this.attackHitMask & bit) continue;
        const hw = script.hits[h];
        if (p >= hw.at) {
          this.attackHitMask |= bit;
          const distX = Math.abs(px - liveX);
          const inFront = this.attackType === 'whirlwind' || this.attackType === 'cloneBlitz' || ((px - liveX) * this.facing >= -32);
          const inY = Math.abs(py - liveY) < 78;
          if (inFront && distX <= hw.reach && inY) {
            this._damagePlayer(player, hw.dmg, this.facing, `Lieutenant ${hw.label}`, hw.zone, liveY);
          }
        }
      }

      if (this.attackElapsed >= this.attackDuration) {
        this.x = clamp(this.x + this.fighter.offsetX * 0.35, ARENA_MIN_X, ARENA_MAX_X);
        this.fighter.offsetX = 0;
        this.fighter.offsetY = 0;
        this.state = 'retreat';
        this.retreatTimer = this.phase2 ? 0.10 : 0.14;
        this.attackType = null;
        this.attackMove = '';
        this.attackCooldown = (this.phase2 ? 0.14 : 0.22) + Math.random() * 0.14;
      }
    }

    resolvePlayerBodyCollision(player) {
      if (!this.isActive() || !player || player.isDodging || this.state === 'leap') return;
      // Allow clean jump-overs whenever Kael leaps high above the Lieutenant (same as Roof Boss!)
      const pFeet = player.y + player.h;
      const bFeet = this.y + this.h;
      if (Math.abs(pFeet - bFeet) > 56) return;

      // Exact same 74px sword-dueling gap as Roof Boss (sakura_boss_fight.js)!
      const px = player.x + player.w * 0.5;
      const bx = this.x + this.w * 0.5;
      const dx = bx - px;
      const minDist = 74;
      if (Math.abs(dx) >= minDist) return;

      const sign = Math.abs(dx) > 0.5 ? (dx > 0 ? 1 : -1) : (player.facing || 1);
      const overlap = minDist - Math.abs(dx);

      // Keep Kael firmly planted (zero backward sliding) while maintaining the exact 74px dueling gap!
      this.x = clamp(this.x + sign * overlap, ARENA_MIN_X, ARENA_MAX_X);

      // Cancel inward velocity so neither fighter slides through the other on lunges/combos!
      if (player.vx * sign > 0) player.vx = 0;
      if (this.vx * sign < 0) this.vx = 0;
    }

    _updateFX(dt, player) {
      for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
        const s = this.smokePuffs[i];
        s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += dt * 26;
        if (s.life >= s.maxLife) this.smokePuffs.splice(i, 1);
      }
      for (let i = this.bloodParticles.length - 1; i >= 0; i--) {
        const b = this.bloodParticles[i];
        b.life += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 760 * dt;
        if (b.life >= b.maxLife) this.bloodParticles.splice(i, 1);
      }
      for (let i = this.floatNums.length - 1; i >= 0; i--) {
        const f = this.floatNums[i];
        f.life += dt; f.y += f.vy * dt; f.vy *= Math.pow(0.18, dt);
        if (f.life >= f.maxLife) this.floatNums.splice(i, 1);
      }
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.life += dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        pr.rot += dt * 24 * pr.dir;
        if (pr.life >= pr.maxLife) { this.projectiles.splice(i, 1); continue; }
        if (player && Math.abs(pr.x - (player.x + player.w * 0.5)) < 26 && pr.y > player.y + 4 && pr.y < player.y + player.h - 4) {
          if (player.isDodging) continue;
          if (player.isGuarding && typeof player._onProjectileCounterLeap === 'function') {
            player._onProjectileCounterLeap(pr.ownerX, pr.x, pr.y);
            this.vfx.spawnSparks(pr.x, pr.y, 10, '#facc15', 1.1, true);
            this.projectiles.splice(i, 1);
            continue;
          }
          this._damagePlayer(player, pr.dmg, pr.dir, 'Lieutenant Shuriken!', pr.y < player.y + 42 ? 'high' : 'mid', pr.y);
          this.projectiles.splice(i, 1);
        }
      }
    }

    // =========================================================================
    // CANVAS 2D RENDERING + MINI-BOSS HP BAR + ANIME DIALOGUE BOX
    // =========================================================================
    renderShadows(ctx, camX) {
      if (!this.isVisible()) return;
      ctx.save();
      ctx.translate(-camX, 0);
      this.fighter.draw(ctx, true);
      ctx.restore();
    }

    renderWorldFX(fgCtx, camX, logicalW) {
      if (!this.isVisible() && this.smokePuffs.length === 0 && this.floatNums.length === 0) return;
      fgCtx.save();

      fgCtx.save();
      fgCtx.translate(-camX, 0);
      this.vfx.draw(fgCtx);
      fgCtx.restore();

      for (let i = 0; i < this.smokePuffs.length; i++) {
        const sm = this.smokePuffs[i];
        const sx = sm.x - camX;
        if (sx < -80 || sx > logicalW + 80) continue;
        fgCtx.globalAlpha = clamp(1 - sm.life / sm.maxLife, 0, 1) * 0.56;
        fgCtx.fillStyle = sm.color;
        fgCtx.beginPath(); fgCtx.arc(sx, sm.y, sm.r, 0, Math.PI * 2); fgCtx.fill();
      }
      for (let i = 0; i < this.bloodParticles.length; i++) {
        const bp = this.bloodParticles[i];
        const sx = bp.x - camX;
        fgCtx.globalAlpha = clamp(1 - bp.life / bp.maxLife, 0, 1);
        fgCtx.fillStyle = bp.color;
        fgCtx.beginPath(); fgCtx.arc(sx, bp.y, bp.r, 0, Math.PI * 2); fgCtx.fill();
      }
      fgCtx.globalAlpha = 1;

      // Golden-Steel Shurikens
      for (let i = 0; i < this.projectiles.length; i++) {
        const pr = this.projectiles[i];
        const sx = pr.x - camX;
        if (sx < -50 || sx > logicalW + 50) continue;
        fgCtx.save();
        fgCtx.translate(sx, pr.y);
        fgCtx.strokeStyle = 'rgba(250, 204, 21, 0.55)'; fgCtx.lineWidth = 2.8;
        fgCtx.beginPath(); fgCtx.moveTo(-pr.dir * 24, 0); fgCtx.lineTo(0, 0); fgCtx.stroke();
        fgCtx.rotate(pr.rot);
        fgCtx.fillStyle = '#e2e8f0'; fgCtx.strokeStyle = '#1e293b'; fgCtx.lineWidth = 1.2;
        fgCtx.beginPath();
        for (let b = 0; b < 4; b++) {
          const ang = (b * Math.PI) / 2;
          fgCtx.lineTo(Math.cos(ang) * 11, Math.sin(ang) * 11);
          fgCtx.lineTo(Math.cos(ang + Math.PI / 4) * 3.8, Math.sin(ang + Math.PI / 4) * 3.8);
        }
        fgCtx.closePath(); fgCtx.fill(); fgCtx.stroke();
        fgCtx.fillStyle = '#facc15';
        fgCtx.beginPath(); fgCtx.arc(0, 0, 2.5, 0, Math.PI * 2); fgCtx.fill();
        fgCtx.restore();
      }

      // Facing-only [E] Talk Prompt above Shadow Blade Lieutenant
      if (this.canTalkPrompt && this.phase === 'ready_to_talk') {
        const sx = (this.x + this.w * 0.5) - camX;
        const sy = this.y - 34 + Math.sin(performance.now() * 0.0042) * 3.5;
        if (sx > -180 && sx < logicalW + 180) {
          fgCtx.font = '900 12px system-ui, sans-serif';
          const lbl = '[E] TALK TO SHADOW LIEUTENANT';
          const tw = fgCtx.measureText(lbl).width;
          fgCtx.fillStyle = 'rgba(14, 12, 24, 0.90)';
          fgCtx.strokeStyle = '#facc15';
          fgCtx.lineWidth = 1.8;
          fgCtx.beginPath(); fgCtx.roundRect(sx - tw * 0.5 - 14, sy - 14, tw + 28, 26, 9); fgCtx.fill(); fgCtx.stroke();
          fgCtx.fillStyle = '#fef9c3';
          fgCtx.textAlign = 'center';
          fgCtx.fillText(lbl, sx, sy + 3);
        }
      }

      // Overhead Shout Bubble
      if (this.isVisible() && this.shoutTimer > 0 && this.shoutText) {
        const sx = (this.fighter.homeX + this.fighter.offsetX) - camX;
        const sy = (this.fighter.groundY + this.fighter.offsetY) - this.h - 28;
        if (sx > -120 && sx < logicalW + 120) {
          fgCtx.globalAlpha = clamp(this.shoutTimer / 0.28, 0, 1);
          fgCtx.font = '800 12px system-ui, sans-serif';
          const tw = fgCtx.measureText(this.shoutText).width;
          fgCtx.fillStyle = 'rgba(12, 12, 20, 0.88)';
          fgCtx.beginPath(); fgCtx.roundRect(sx - tw * 0.5 - 10, sy - 16, tw + 20, 22, 8); fgCtx.fill();
          fgCtx.strokeStyle = '#facc15';
          fgCtx.lineWidth = 1.4;
          fgCtx.stroke();
          fgCtx.fillStyle = '#fef9c3';
          fgCtx.textAlign = 'center';
          fgCtx.fillText(this.shoutText, sx, sy - 1);
          fgCtx.globalAlpha = 1;
        }
      }

      // Floating Damage / Parry Numbers
      for (let i = 0; i < this.floatNums.length; i++) {
        const fn = this.floatNums[i];
        const sx = fn.x - camX;
        fgCtx.globalAlpha = clamp(1 - fn.life / fn.maxLife, 0, 1);
        fgCtx.font = fn.big ? '900 17px system-ui, sans-serif' : '800 13px system-ui, sans-serif';
        fgCtx.textAlign = 'center';
        fgCtx.strokeStyle = '#0b0d12';
        fgCtx.lineWidth = 3.4;
        fgCtx.strokeText(fn.text, sx, fn.y);
        fgCtx.fillStyle = fn.color;
        fgCtx.fillText(fn.text, sx, fn.y);
      }
      fgCtx.restore();
    }

    renderScreenHUD(fgCtx, logicalW, logicalH) {
      // 1. Short Anime Intro Dialogue Box ("Podi Debasak" — positioned cleanly ABOVE the bottom Fast Travel bar!)
      if (this.phase === 'dialogue') {
        const line = INTRO_DIALOGUE[this.dialogueIdx];
        if (!line) return;
        fgCtx.save();
        const boxW = Math.min(760, logicalW - 80);
        const boxH = 104;
        const bx = (logicalW - boxW) * 0.5;
        const by = (logicalH || 720) - boxH - 122;

        fgCtx.fillStyle = 'rgba(14, 12, 24, 0.92)';
        fgCtx.strokeStyle = line.color;
        fgCtx.lineWidth = 2.0;
        fgCtx.beginPath(); fgCtx.roundRect(bx, by, boxW, boxH, 14); fgCtx.fill(); fgCtx.stroke();

        // Speaker pill
        fgCtx.fillStyle = 'rgba(24, 20, 38, 0.98)';
        fgCtx.beginPath(); fgCtx.roundRect(bx + 16, by - 14, 250, 26, 8); fgCtx.fill();
        fgCtx.strokeStyle = line.color;
        fgCtx.lineWidth = 1.4;
        fgCtx.stroke();

        fgCtx.font = '900 12px system-ui, sans-serif';
        fgCtx.fillStyle = line.color;
        fgCtx.textAlign = 'left';
        fgCtx.fillText(line.speaker, bx + 28, by + 3);

        // Dialogue text
        fgCtx.font = '600 15px system-ui, sans-serif';
        fgCtx.fillStyle = '#f8fafc';
        fgCtx.fillText(line.text, bx + 24, by + 48);

        // Prompt
        fgCtx.font = '700 11px system-ui, sans-serif';
        fgCtx.fillStyle = 'rgba(250, 204, 21, 0.92)';
        fgCtx.textAlign = 'right';
        fgCtx.fillText(`[E / SPACE / ENTER] Next (${this.dialogueIdx + 1}/${INTRO_DIALOGUE.length}) ▸`, bx + boxW - 20, by + boxH - 14);
        fgCtx.restore();
        return;
      }

      // 2. Refined Satin-Glass 3D Mini-Boss Centered Health Bar (Dead center, cleanly below top HUD!)
      if (!this.isActive()) return;
      fgCtx.save();
      const barW = 440;
      const panelW = barW + 36;
      const panelH = 56;
      const px = (logicalW - panelW) * 0.5 + 32;
      const py = 128;
      const bx = px + 18;
      const barY = py + 31;
      const barH = 14;

      // Soft translucent satin-glass panel with subtle gold hairline rim
      const panelGrad = fgCtx.createLinearGradient(px, py, px, py + panelH);
      panelGrad.addColorStop(0, 'rgba(22, 26, 44, 0.56)');
      panelGrad.addColorStop(1, 'rgba(12, 16, 30, 0.46)');
      fgCtx.fillStyle = panelGrad;
      fgCtx.strokeStyle = this.phase2 ? 'rgba(255, 214, 102, 0.62)' : 'rgba(246, 214, 148, 0.34)';
      fgCtx.lineWidth = 1.2;
      fgCtx.beginPath(); fgCtx.roundRect(px, py, panelW, panelH, 16); fgCtx.fill(); fgCtx.stroke();

      // Artistic serif title + crisp tabular HP readout
      fgCtx.font = '700 12.5px "Cinzel", Georgia, serif';
      fgCtx.textAlign = 'left';
      fgCtx.textBaseline = 'alphabetic';
      fgCtx.fillStyle = '#fff5e0';
      fgCtx.fillText('SHADOW BLADE LIEUTENANT', bx, py + 22);

      fgCtx.font = '700 12px "Outfit", system-ui, sans-serif';
      fgCtx.textAlign = 'right';
      fgCtx.fillStyle = this.phase2 ? '#ffe078' : 'rgba(240, 246, 255, 0.92)';
      fgCtx.fillText(this.phase2 ? `OVERDRIVE  •  ${this.hp} / ${this.maxHp}` : `${this.hp} / ${this.maxHp}`, bx + barW, py + 22);

      // Recessed 3D pill trough with floating drop shadow
      fgCtx.save();
      fgCtx.shadowColor = 'rgba(8, 12, 24, 0.52)';
      fgCtx.shadowBlur = 10;
      fgCtx.shadowOffsetY = 4;
      fgCtx.fillStyle = 'rgba(6, 10, 20, 0.72)';
      fgCtx.beginPath(); fgCtx.roundRect(bx, barY, barW, barH, 99); fgCtx.fill();
      fgCtx.restore();

      fgCtx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      fgCtx.lineWidth = 1;
      fgCtx.beginPath(); fgCtx.roundRect(bx, barY, barW, barH, 99); fgCtx.stroke();

      // Delayed damage trail
      const delayPct = clamp(this.displayHp / this.maxHp, 0, 1);
      if (delayPct > 0.005) {
        fgCtx.fillStyle = 'rgba(255, 232, 164, 0.58)';
        fgCtx.beginPath(); fgCtx.roundRect(bx + 1, barY + 1, Math.max(8, (barW - 2) * delayPct), barH - 2, 99); fgCtx.fill();
      }

      // Glossy 3D sculpted storm-gold / crimson-gold HP fill
      const pct = clamp(this.hp / this.maxHp, 0, 1);
      if (pct > 0.005) {
        const fillW = Math.max(10, (barW - 2) * pct);
        const hpGrad = fgCtx.createLinearGradient(0, barY, 0, barY + barH);
        if (this.phase2) {
          hpGrad.addColorStop(0, '#ffba8a');
          hpGrad.addColorStop(0.45, '#f0522e');
          hpGrad.addColorStop(0.88, '#a61c14');
          hpGrad.addColorStop(1, '#700c0a');
        } else {
          hpGrad.addColorStop(0, '#fff3a8');
          hpGrad.addColorStop(0.45, '#eab31a');
          hpGrad.addColorStop(0.88, '#a86b08');
          hpGrad.addColorStop(1, '#734504');
        }
        fgCtx.fillStyle = hpGrad;
        fgCtx.beginPath(); fgCtx.roundRect(bx + 1, barY + 1, fillW, barH - 2, 99); fgCtx.fill();

        // Crisp 3D top glass gloss stripe
        fgCtx.fillStyle = 'rgba(255, 255, 255, 0.36)';
        fgCtx.beginPath(); fgCtx.roundRect(bx + 5, barY + 2.2, Math.max(4, fillW - 8), 3.4, 99); fgCtx.fill();
      }
      fgCtx.restore();
    }
  }

  window.SakuraShadowLieutenant = SakuraShadowLieutenant;
})();
