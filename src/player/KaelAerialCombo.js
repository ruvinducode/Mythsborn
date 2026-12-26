(function () {
  'use strict';

  /**
   * Kael Aerial Jump Punch-and-Kick Flurry System (Dedicated Module)
   * ----------------------------------------------------------------
   * Separate combat expansion linked to Kael in sakura_world.html.
   *
   * Signature Action — JUMP PUNCH + KICK FLURRY (Press G or Right-Click):
   *   Leaps dynamically into the air (or triggers immediately mid-air!) and
   *   unleashes a seamless 3-stage anime aerial combo in one fluid move:
   *     1. Double Air Punch (Rapid Left-Right Mid-Air Strikes)
   *     2. Flying Crescent Jump Kick (Mid-air hang-time + blazing kick arc)
   *     3. Meteor Heel-Drop Finisher (Descending aerial kick into landing shockwave)
   *
   * Also supports:
   *   - Rapid re-triggering on jump chains (Space -> G / Right-Click)
   *   - Zero-DOM Canvas 2D anime shockwave rings, punch speed-lines, crescent kick arcs & afterimages!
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

  const TOTAL_DURATION = 0.92; // Powerful, crystal-clear SUPER SHOT (requires full 100 Energy!)
  const SUPER_ENERGY_COST = 100;

  class KaelAerialCombo {
    constructor() {
      this.active = false;
      this.elapsed = 0;
      this.hitsTriggered = [false, false, false];
      this.sparks = [];
      this.rings = [];
      this.powerWaves = []; // Compact energy wave fired forward from Kael's G Super Shot!
      this.noEnergyTimer = 0;
      this.energyCost = SUPER_ENERGY_COST;
      this.banditSystem = null;
    }

    attachBanditSystem(bandits) {
      this.banditSystem = bandits;
    }

    isActive() {
      return this.active;
    }

    getLabel(player) {
      if (!this.active) return null;
      const swords = player && player.weapon === 'dual-swords';
      if (this.elapsed < 0.26) return swords ? 'SUPER: TWIN SLASH' : 'SUPER: JUMP PUNCH';
      if (this.elapsed < 0.56) return swords ? 'SUPER: X-BLADE CLEAVE' : 'SUPER: DRAGON CROSS';
      return swords ? 'SUPER: DUAL SAKURA SLASH!' : 'SUPER: METEOR KICK!';
    }

    /**
     * Triggers the SUPER SHOT (G / Right-Click) ONLY at full Energy (100 EN -> 0 EN, max 1 shot per full bar)!
     */
    trigger(player) {
      if (this.active && this.elapsed < 0.65) return false;
      const curEn = typeof player.energy === 'number' ? player.energy : 0;
      const reqEn = typeof player.maxEnergy === 'number' ? player.maxEnergy : SUPER_ENERGY_COST;
      this.energyCost = reqEn;
      if (curEn < reqEn) {
        this.noEnergyTimer = 1.6;
        if (window.sakuraAudio) window.sakuraAudio.playNoEnergy();
        return false;
      }

      // Consume the FULL Energy bar so only 1 Super Shot can be unleashed per charge!
      player.energy = 0;
      this.active = true;
      this.elapsed = 0;
      this.hitsTriggered = [false, false, false];

      // Explosive athletic Super Shot launch!
      player.vy = player.onGround ? -635 : Math.min(player.vy - 200, -420);
      player.vx = player.facing * 275;
      player.onGround = false;
      player.coyote = 0;
      player.jumpBuf = 0;
      player.squashX = 0.84;
      player.squashY = 1.18;

      // Subtle crisp ground launch ring (strictly at feet — never covers Kael!)
      this.rings.push({ x: player.x + player.w * 0.5, y: player.y + player.h - 2, r: 8, maxR: 48, life: 0, maxLife: 0.24 });
      if (window.sakuraAudio) window.sakuraAudio.playSuperShotLaunch(player.weapon === 'dual-swords');
      return true;
    }

    _spawnSparks(wx, wy, count) {
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + 0.3;
        const spd = 135 + (i % 2) * 55;
        this.sparks.push({
          x: wx, y: wy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          len: 6 + (i % 2) * 3,
          life: 0, maxLife: 0.16
        });
      }
    }

    _registerHit(combat, wx, wy, player, unarmedDmg, swordDmg, isHeavy, hitType) {
      this._spawnSparks(wx, wy, 4);
      if (combat) {
        combat.comboHits += 1;
        combat.comboTimer = 1.9;
        combat.comboDirty = true;
      }
      if (this.banditSystem && player) {
        this.banditSystem.applyPlayerHit(wx, wy, 70, unarmedDmg || 26, swordDmg || 52, player, player.facing, !!isHeavy, hitType || (isHeavy ? 'SUPER_CROSS' : 'AIR_PUNCH'));
      }
    }

    /**
     * Steps the crisp 3-beat Jump Punch -> Air Cross -> Flying Jump Kick physics & hit registration.
     */
    update(dt, player, keys, combat) {
      if (this.noEnergyTimer > 0) this.noEnergyTimer = Math.max(0, this.noEnergyTimer - dt);

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const rg = this.rings[i];
        rg.life += dt;
        const u = clamp(rg.life / rg.maxLife, 0, 1);
        rg.r = lerp(8, rg.maxR, 1 - (1 - u) * (1 - u));
        if (rg.life >= rg.maxLife) this.rings.splice(i, 1);
      }

      for (let i = this.powerWaves.length - 1; i >= 0; i--) {
        const pw = this.powerWaves[i];
        pw.life += dt;
        pw.x += pw.vx * dt;
        pw.y += pw.vy * dt;
        if (this.banditSystem && !pw.hitDone) {
          if (this.banditSystem.applyPlayerHit(pw.x, pw.y, 52, 24, 48, player, pw.dir, true, 'SUPER_WAVE') > 0) {
            pw.hitDone = true;
          }
        }
        if (pw.life >= pw.maxLife) this.powerWaves.splice(i, 1);
      }

      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const sp = this.sparks[i];
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= Math.pow(0.18, dt);
        sp.vy *= Math.pow(0.18, dt);
        if (sp.life >= sp.maxLife) this.sparks.splice(i, 1);
      }

      if (keys.aerialPressed) {
        this.trigger(player);
      }

      if (!this.active) return false;

      this.elapsed += dt;
      const t = this.elapsed;
      const f = player.facing;
      const px = player.x + player.w * 0.5;
      const py = player.y + player.h;

      // Beat 1: Jump Jab Punch / Twin Slash (0.10s)
      if (!this.hitsTriggered[0] && t >= 0.10) {
        this.hitsTriggered[0] = true;
        player.vx = f * 225;
        this._registerHit(combat, px + f * 48, py - 66, player, 20, 40, false, 'SUPER_CROSS');
      }
      // Beat 2: Heavy Air Cross OR 3D Horizontal Whirlwind Blade Spin (when Twin Swords equipped!)
      const swords = player.weapon === 'dual-swords';
      if (swords) {
        if (t >= 0.26 && t < 0.56) {
          const u = clamp((t - 0.26) / 0.30, 0, 1);
          player.yawAngle = smoothstep(0, 1, u) * Math.PI * 2;
        } else {
          player.yawAngle = 0;
        }
      }

      if (!this.hitsTriggered[1] && t >= 0.34) {
        this.hitsTriggered[1] = true;
        player.vy = Math.min(player.vy, -245);
        player.vx = f * (swords ? 280 : 255);
        if (window.sakuraAudio) window.sakuraAudio.playPlayerSwing(swords, 'spin1');
        this._registerHit(combat, px + f * 56, py - 66, player, 24, 46, true, 'SUPER_CROSS');
      }
      // Beat 3: Descending Meteor Kick OR Twin-Blade Ground-Rending X-Wave!
      if (!this.hitsTriggered[2] && t >= 0.56) {
        this.hitsTriggered[2] = true;
        player.vy = Math.max(player.vy, 340);
        player.vx = f * (swords ? 315 : 290);
        if (window.sakuraAudio) window.sakuraAudio.playSuperWaveRelease(swords);
        this._registerHit(combat, px + f * 58, py - 24, player, 30, 58, true, 'SUPER_METEOR');
        this.powerWaves.push({
          x: px + f * 52, y: py - 34, vx: f * 560, vy: 140, dir: f, isSword: swords, life: 0, maxLife: 0.54
        });
        if (swords) {
          // Second parallel twin-katana energy slash wave!
          this.powerWaves.push({
            x: px + f * 30, y: py - 52, vx: f * 600, vy: 155, dir: f, isSword: true, life: 0, maxLife: 0.52
          });
        }
        this.rings.push({ x: px + f * 54, y: py - 6, r: 10, maxR: 58, life: 0, maxLife: 0.28 });
      }

      if ((player.onGround && t > 0.22) || t >= TOTAL_DURATION) {
        if (player.onGround && t >= 0.52) {
          this.rings.push({ x: px + f * 24, y: py - 2, r: 12, maxR: 62, life: 0, maxLife: 0.28 });
          this.powerWaves.push({
            x: px + f * 44, y: py - 20, vx: f * 540, vy: 0, dir: f, isSword: swords, life: 0, maxLife: 0.48
          });
        }
        player.spinAngle = 0;
        player.yawAngle = 0;
        this.active = false;
        this.elapsed = 0;
      }

      return this.active;
    }

    /**
     * Bold, crystal-clear martial-arts poses with strong peak-extension hold so every shot reads cleanly!
     */
    applyPose(player, dt) {
      if (!this.active) return false;
      const t = this.elapsed;
      const p = {
        bobY: 0, torsoLean: 0, headTilt: 0, secondary: -20, katanaAngle: 8,
        fHip: -34, fKnee: 64, bHip: 20, bKnee: 56,
        fShoulder: -20, fElbow: -70, bShoulder: 20, bElbow: -70
      };

      if (player.weapon === 'dual-swords') {
        // DEDICATED DUAL-SWORD SUPER SHOT: Overhead Twin Sky Split -> 360° Blade Rotor -> Twin-Blade X-Slam!
        if (t < 0.26) {
          const s = smoothstep(0.02, 0.20, t);
          p.torsoLean = lerp(-18, 30, s);
          p.headTilt = -8 * s;
          p.fShoulder = lerp(-172, 42, s); p.fElbow = -6;
          p.bShoulder = lerp(-160, 32, s); p.bElbow = -8;
          p.fHip = -36; p.fKnee = 68;
          p.bHip = 24;  p.bKnee = 58;
          p.secondary = -28;
        } else if (t < 0.56) {
          // 360° Mid-Air Whirlwind Blade Spin (both swords extended straight out!)
          p.bobY = -6;
          p.torsoLean = 16;
          p.fShoulder = -96; p.fElbow = -4;
          p.bShoulder = 88;  p.bElbow = -4;
          p.fHip = -56; p.fKnee = 96;
          p.bHip = 26;  p.bKnee = 90;
          p.secondary = -34;
        } else {
          // Twin-Blade Diving Cross-Slam releasing Double Katana Waves!
          const s = smoothstep(0.56, 0.72, t);
          p.torsoLean = 32 * s;
          p.headTilt = 10 * s;
          p.fShoulder = lerp(-152, 34, s); p.fElbow = -6;
          p.bShoulder = lerp(48, -124, s); p.bElbow = -8;
          p.fHip = -42 * s; p.fKnee = 58 * s;
          p.bHip = 34 * s;  p.bKnee = 46 * s;
          p.secondary = -30;
        }
        const blend = Math.min(1, dt * 36);
        for (const k in player.pose) player.pose[k] = lerp(player.pose[k], p[k], blend);
        return true;
      }

      if (t < 0.26) {
        // Beat 1: Sharp Front Air Punch (quick snap out -> clear hold!)
        const s = smoothstep(0.02, 0.10, t) * (1 - smoothstep(0.20, 0.26, t) * 0.25);
        p.torsoLean = 20 * s;
        p.headTilt = -6 * s;
        p.fShoulder = -94 * s;     // front arm extended straight forward!
        p.fElbow = -2 * s;
        p.bShoulder = 24 * s;      // back arm chambered tightly at ribs
        p.bElbow = -112 * s;
        p.fHip = -38; p.fKnee = 76;
        p.bHip = 22; p.bKnee = 58;
        p.secondary = -22;
      } else if (t < 0.54) {
        // Beat 2: Heavy Twisting Air Cross Punch (other arm snaps straight out!)
        const s = smoothstep(0.26, 0.34, t) * (1 - smoothstep(0.48, 0.54, t) * 0.25);
        p.torsoLean = 28 * s;
        p.headTilt = -10 * s;
        p.bShoulder = -102 * s;    // back arm punches straight forward!
        p.bElbow = -2 * s;
        p.fShoulder = 30 * s;      // front arm pulled back for power
        p.fElbow = -114 * s;
        p.fHip = -44; p.fKnee = 80;
        p.bHip = 28; p.bKnee = 64;
        p.katanaAngle = 16 * s;
        p.secondary = -28;
      } else {
        // Beat 3: Classic Full-Extension Flying Jump Kick (front leg straight out, back knee tucked!)
        const s = smoothstep(0.54, 0.62, t);
        p.torsoLean = -26 * s;
        p.headTilt = 14 * s;
        p.fHip = -102 * s;         // front leg thrust straight out forward!
        p.fKnee = 4 * s + 42 * (1 - s);
        p.bHip = 32 * s;           // back leg tucked tightly underneath
        p.bKnee = 112 * s;
        p.fShoulder = 36 * s;
        p.fElbow = -62 * s;
        p.bShoulder = -52 * s;
        p.bElbow = -96 * s;
        p.katanaAngle = -14 * s;
        p.secondary = -30;
      }

      const blend = Math.min(1, dt * 36);
      for (const k in player.pose) player.pose[k] = lerp(player.pose[k], p[k], blend);
      return true;
    }

    /**
     * Ultra-clean, subtle translucent air-whoosh streaks (strictly at fist/foot tip — NEVER hides Kael!)
     */
    renderFX(ctx, camX, player) {
      if (this.active) {
        const t = this.elapsed;
        const sx = (player.x + player.w * 0.5) - camX;
        const sy = player.y + player.h;

        // Subtle brief white wind-whoosh ONLY during peak strike moment
        let alpha = 0;
        if (t >= 0.08 && t < 0.20) alpha = (1 - (t - 0.08) / 0.12) * 0.34;
        else if (t >= 0.32 && t < 0.46) alpha = (1 - (t - 0.32) / 0.14) * 0.38;
        else if (t >= 0.58 && t < 0.78) alpha = (1 - (t - 0.58) / 0.20) * 0.42;

        if (alpha > 0.02) {
          const swords = player && player.weapon === 'dual-swords';
          ctx.save();
          ctx.translate(sx, sy);
          ctx.scale(player.facing, 1);
          ctx.globalAlpha = swords ? Math.min(0.72, alpha * 1.65) : alpha;
          ctx.strokeStyle = '#ffffff';
          ctx.lineCap = 'round';

          if (swords) {
            // Crisp gleaming katana slash arcs during Super Shot when Twin Short Swords are equipped!
            ctx.strokeStyle = 'rgba(182, 236, 255, 0.65)';
            ctx.lineWidth = 4.6;
            ctx.beginPath();
            if (t < 0.54) ctx.arc(24, -62, 48, -1.05, 0.55);
            else ctx.arc(22, -46, 52, -0.95, 0.65);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.4;
            ctx.stroke();
          } else if (t < 0.54) {
            // Subtle crisp white wind slipstream ahead of punching fist
            const yOff = t < 0.26 ? -65 : -68;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(34, yOff);
            ctx.lineTo(62, yOff - 2);
            ctx.moveTo(38, yOff + 6);
            ctx.lineTo(56, yOff + 5);
            ctx.stroke();
          } else {
            // Subtle crisp white crescent air-cut ahead of kicking foot
            ctx.lineWidth = 3.0;
            ctx.beginPath();
            ctx.arc(24, -46, 38, -0.55, 0.42);
            ctx.stroke();
          }
          ctx.restore();
          ctx.globalAlpha = 1;
        }
      }

      // Subtle white-gold ground launch ring strictly at takeoff feet
      for (let i = 0; i < this.rings.length; i++) {
        const rg = this.rings[i];
        ctx.strokeStyle = '#ffe9a8';
        ctx.globalAlpha = (1 - rg.life / rg.maxLife) * 0.55;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(rg.x - camX, rg.y, rg.r, rg.r * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Compact glowing cyan-white crescent energy wave fired forward by Kael's G Super Shot!
      for (let i = 0; i < this.powerWaves.length; i++) {
        const pw = this.powerWaves[i];
        const u = pw.life / pw.maxLife;
        const a = (1 - u * u) * 0.90;
        const sx = pw.x - camX;
        const scale = 0.85 + u * 0.42;

        ctx.save();
        ctx.translate(sx, pw.y);
        ctx.scale(pw.dir * scale, scale);
        ctx.globalAlpha = a;

        // Soft outer cyan aura crescent
        ctx.fillStyle = 'rgba(72, 229, 245, 0.36)';
        ctx.beginPath();
        ctx.moveTo(-10, -28);
        ctx.quadraticCurveTo(28, 0, -10, 28);
        ctx.quadraticCurveTo(10, 0, -10, -28);
        ctx.closePath();
        ctx.fill();

        // Crisp bright white-cyan energy blade core
        ctx.fillStyle = '#e8fbff';
        ctx.beginPath();
        ctx.moveTo(-4, -22);
        ctx.quadraticCurveTo(22, 0, -4, 22);
        ctx.quadraticCurveTo(10, 0, -4, -22);
        ctx.closePath();
        ctx.fill();

        // Short trailing energy wisps behind the wave
        ctx.strokeStyle = 'rgba(130, 240, 255, 0.65)';
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-8, -10); ctx.lineTo(-28, -12);
        ctx.moveTo(-6, 0);   ctx.lineTo(-34, 0);
        ctx.moveTo(-8, 10);  ctx.lineTo(-26, 12);
        ctx.stroke();

        ctx.restore();
      }

      // Tiny crisp white impact glint sparks at point of contact
      if (this.sparks.length > 0) {
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = '#ffffff';
        for (let i = 0; i < this.sparks.length; i++) {
          const sp = this.sparks[i];
          ctx.globalAlpha = (1 - sp.life / sp.maxLife) * 0.75;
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

  window.KaelAerialCombo = KaelAerialCombo;
})();
