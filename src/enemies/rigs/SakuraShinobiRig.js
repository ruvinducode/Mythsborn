(function () {
  'use strict';

  /**
   * Authentic Masked Shinobi Duo Pure-Steel Kenjutsu Rig (Akakage Red & Raijin Yellow)
   * Ported directly from mini boss1/masked_shinobi_duo_pure_steel_kenjutsu_3d_z_depth_yaw_spin.html
   * Includes real Verlet cloth physics, PureSteelVFX, and 3D Z-Depth Yaw-Spin!
   */
  /**
   * ============================================================================
   * 1. MATH HELPERS, THEMES & VERLET CLOTH PHYSICS
   * ============================================================================
   */
  const MathU = {
    lerp: (a, b, t) => a + (b - a) * t,
    clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
    easeOutCubic: (t) => 1 - Math.pow(1 - t, 3),
    easeInOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    rand: (min, max) => min + Math.random() * (max - min)
  };

  // Kael & Elara Matched Painterly Anime Palette (Matte Obsidian Slate + Refined Crimson / Antique Gold)
  const THEMES = {
    akakage: {
      ink: '#0e131a',
      blackDark: '#10161c',
      blackMid: '#1b222b',
      blackHi: '#29323e',
      hairBase: '#12171f',
      hairHi: '#242d39',
      skin: '#f0bc92',
      plateBase: '#5b6d7f',
      plateSheen: '#f0f6fc',
      accent: '#a82c36',      // Refined samurai crimson matching Kael's scarf
      accentBright: '#cf424c',
      accentDark: '#691820',
      irisTop: '#7d2428',
      irisBot: '#cf424c'
    },
    raijin: {
      ink: '#0e131a',
      blackDark: '#10161c',
      blackMid: '#1a2029',
      blackHi: '#27303c',
      hairBase: '#12171f',
      hairHi: '#242d39',
      skin: '#f0bc92',
      plateBase: '#4c5b6b',
      plateSheen: '#e2ebf3',
      accent: '#c99b32',      // Refined antique gold matching Kael's brass tsuba
      accentBright: '#e8c15a',
      accentDark: '#7a5a18',
      irisTop: '#8a6216',
      irisBot: '#e8c15a'
    }
  };

  class VerletChain {
    constructor(count, segLen, gravity = 240, damping = 0.89) {
      this.count = count;
      this.segLen = segLen;
      this.gravity = gravity;
      this.damping = damping;
      this.nodes = [];
      for (let i = 0; i < count; i++) {
        this.nodes.push({ x: 0, y: 0, ox: 0, oy: 0 });
      }
    }

    reset(x, y, dir = 1) {
      const fx = Number.isFinite(x) ? x : 0;
      const fy = Number.isFinite(y) ? y : 0;
      for (let i = 0; i < this.count; i++) {
        const nx = fx - i * this.segLen * 0.72 * dir;
        const ny = fy + i * 2;
        this.nodes[i].x = nx;
        this.nodes[i].y = ny;
        this.nodes[i].ox = nx;
        this.nodes[i].oy = ny;
      }
    }

    update(dt, ax, ay, windX = 0, windY = 0, floorY = 99999) {
      if (!Number.isFinite(ax) || !Number.isFinite(ay)) return;
      const safeDt = Math.min(Math.max(dt, 0.0001), 0.05);
      const dt2 = safeDt * safeDt;

      this.nodes[0].x = ax;
      this.nodes[0].y = ay;

      for (let i = 1; i < this.count; i++) {
        const n = this.nodes[i];
        const vx = (n.x - n.ox) * this.damping;
        const vy = (n.y - n.oy) * this.damping;
        n.ox = n.x;
        n.oy = n.y;
        n.x += vx + windX * dt2;
        n.y += vy + (this.gravity + windY) * dt2;

        if (!Number.isFinite(n.x) || !Number.isFinite(n.y)) {
          n.x = ax;
          n.y = ay + i * this.segLen;
          n.ox = n.x;
          n.oy = n.y;
        }
      }

      for (let iter = 0; iter < 5; iter++) {
        this.nodes[0].x = ax;
        this.nodes[0].y = ay;
        for (let i = 1; i < this.count; i++) {
          const a = this.nodes[i - 1];
          const b = this.nodes[i];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.0001) {
            const diff = (dist - this.segLen) / dist;
            if (i === 1) {
              b.x -= dx * diff;
              b.y -= dy * diff;
            } else {
              a.x += dx * diff * 0.25;
              a.y += dy * diff * 0.25;
              b.x -= dx * diff * 0.75;
              b.y -= dy * diff * 0.75;
            }
          }
          if (b.y > floorY) b.y = floorY;
        }
      }
    }
  }

  /**
   * ============================================================================
   * 2. PURE STEEL KENJUTSU VFX (Strictly Neutral Silver-White Steel + Foot Dust)
   * ============================================================================
   */
  class PureSteelVFX {
    constructor() {
      this.dusts = [];
      this.sparks = [];
      this.steelArcs = [];
      this.thrustStreaks = [];
      this.hitStopTimer = 0;
      this.shakeTimer = 0;
      this.shakeIntensity = 0;
    }

    triggerHitStop(dur = 0.04) {
      this.hitStopTimer = Math.max(this.hitStopTimer, dur);
    }

    triggerShake(dur = 0.11, intensity = 5) {
      this.shakeTimer = Math.max(this.shakeTimer, dur);
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    }

    spawnDust(x, y, count = 5, scale = 1) {
      for (let i = 0; i < count; i++) {
        this.dusts.push({
          x: x + MathU.rand(-18, 18),
          y: y + MathU.rand(-5, 3),
          vx: MathU.rand(-54, 54) * scale,
          vy: MathU.rand(-34, -8) * scale,
          r: MathU.rand(4.5, 10) * scale,
          life: MathU.rand(0.22, 0.42),
          maxLife: 0.42
        });
      }
    }

    spawnSteelSparks(x, y, count = 12, speedScale = 1) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = MathU.rand(105, 285) * speedScale;
        this.sparks.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: MathU.rand(0.14, 0.28),
          maxLife: 0.28,
          size: MathU.rand(1.5, 3.0),
          isStar: i < 2
        });
      }
    }

    addSteelArc(x, y, radius, startAng, endAng, width = 20) {
      this.steelArcs.push({
        x, y, radius: radius * 0.62, startAng, endAng, width: width * 0.65,
        life: 0.18, maxLife: 0.18
      });
    }

    addThrustStreak(x1, y1, x2, y2, width = 6) {
      this.thrustStreaks.push({
        x1, y1, x2, y2, width,
        life: 0.16, maxLife: 0.16
      });
    }

    update(dt) {
      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

      for (let i = this.dusts.length - 1; i >= 0; i--) {
        const d = this.dusts[i];
        d.x += d.vx * dt; d.y += d.vy * dt;
        d.vx *= 0.91; d.vy *= 0.91;
        d.r += 14 * dt; d.life -= dt;
        if (d.life <= 0) this.dusts.splice(i, 1);
      }

      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.vx *= 0.92; s.vy *= 0.92;
        s.life -= dt;
        if (s.life <= 0) this.sparks.splice(i, 1);
      }

      for (let i = this.steelArcs.length - 1; i >= 0; i--) {
        this.steelArcs[i].life -= dt;
        if (this.steelArcs[i].life <= 0) this.steelArcs.splice(i, 1);
      }

      for (let i = this.thrustStreaks.length - 1; i >= 0; i--) {
        this.thrustStreaks[i].life -= dt;
        if (this.thrustStreaks[i].life <= 0) this.thrustStreaks.splice(i, 1);
      }
    }

    draw(ctx) {
      // 1. Subtle Pale-Grey Footwork, Landing & Spin Dust
      for (let d of this.dusts) {
        const a = Math.max(0, d.life / d.maxLife);
        ctx.save();
        ctx.globalAlpha = a * 0.42;
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 2. Translucent Metallic Silver-White Motion-Blur Sword Arcs
      for (let arc of this.steelArcs) {
        const a = Math.max(0, arc.life / arc.maxLife);
        ctx.save();
        ctx.translate(arc.x, arc.y);
        ctx.lineCap = 'round';

        ctx.strokeStyle = `rgba(235, 242, 252, ${a * 0.56})`;
        ctx.lineWidth = arc.width * a;
        ctx.beginPath();
        ctx.arc(0, 0, arc.radius, arc.startAng, arc.endAng);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${a * 0.94})`;
        ctx.lineWidth = Math.max(1.5, arc.width * a * 0.24);
        ctx.beginPath();
        ctx.arc(0, 0, arc.radius + arc.width * a * 0.28, arc.startAng + 0.05, arc.endAng - 0.05);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Neutral Silver-White Piercing Thrust Speed Streaks
      for (let st of this.thrustStreaks) {
        const a = Math.max(0, st.life / st.maxLife);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(235, 242, 252, ${a * 0.65})`;
        ctx.lineWidth = st.width * a;
        ctx.beginPath();
        ctx.moveTo(st.x1, st.y1);
        ctx.lineTo(st.x2, st.y2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${a * 0.95})`;
        ctx.lineWidth = Math.max(1.2, st.width * a * 0.35);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Neutral White-Silver Clash Sparks (Steel Parry)
      for (let s of this.sparks) {
        const a = Math.max(0, s.life / s.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = '#f8fafc';
        if (s.isStar) {
          ctx.translate(s.x, s.y);
          const r = s.size * 3.2 * a;
          ctx.beginPath();
          ctx.moveTo(0, -r); ctx.lineTo(r * 0.22, -r * 0.22);
          ctx.lineTo(r, 0); ctx.lineTo(r * 0.22, r * 0.22);
          ctx.lineTo(0, r); ctx.lineTo(-r * 0.22, r * 0.22);
          ctx.lineTo(-r, 0); ctx.lineTo(-r * 0.22, -r * 0.22);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  /**
   * ============================================================================
   * 3. MODULAR CHARACTER RIG: `ShinobiFighter` (WITH TRUE 3D Z-DEPTH YAW-SPIN)
   * ============================================================================
   */
  class ShinobiFighter {
    constructor(variant, vfx) {
      this.variant = variant; // 'akakage' | 'raijin'
      this.theme = THEMES[variant] || THEMES.akakage;
      this.vfx = vfx;

      this.homeX = 400;
      this.groundY = 400;
      this.offsetX = 0;
      this.offsetY = 0;
      this.facing = 1;
      this.scale = 1.45;

      this.state = 'idle';
      this.stateTime = 0;
      this.hitFlags = {};
      this.sheathed = false;

      // 3D Z-Depth Yaw-Spin State
      // yaw = 0 (3/4 right), π/2 (facing camera +Z), π (3/4 left), 3π/2 (back turned -Z)
      this.yaw = 0;
      this.isYawSpinning = false;
      this.spinIntensity = 0; // 0..1 controls 3D elliptical steel slash ribbon opacity

      // Periodic Blinking
      this.blinkTimer = variant === 'akakage' ? 2.4 : 3.5;
      this.blinkPhase = 0;

      // Verlet Physics Chains (World Coordinates — scaled smoothly to match fighter scale!)
      this.ribbonTop = new VerletChain(7, 7, 210, 0.89);
      this.ribbonBot = new VerletChain(7, 6.5, 240, 0.89);
      this.scarfTail = new VerletChain(6, 7.5, 260, 0.88);
      this.physicsReady = false;

      this.anchors = {
        headBack: { x: 400, y: 260 },
        neckBack: { x: 400, y: 300 }
      };

      this.pose = this.getIdlePose();
      this.targetPose = { ...this.pose };
    }

    getIdlePose() {
      if (this.variant === 'akakage') {
        return {
          hipY: 0,
          torsoLean: 0.1,
          headTilt: -0.04,
          squashX: 1,
          squashY: 1,
          lThigh: -0.44,
          lShin: 0.46,
          rThigh: 0.46,
          rShin: 0.42,
          lShoulder: 0.65,
          lElbow: -0.42,
          lWrist: 0.15,
          lReverse: true,
          rShoulder: -0.35,
          rElbow: -1.15,
          rWrist: -0.15,
          rReverse: false,
          opacity: 1
        };
      } else {
        return {
          hipY: 0,
          torsoLean: 0.06,
          headTilt: -0.02,
          squashX: 1,
          squashY: 1,
          lThigh: -0.38,
          lShin: 0.42,
          rThigh: 0.44,
          rShin: 0.38,
          lShoulder: -1.68,
          lElbow: -0.64,
          lWrist: 0.35,
          lReverse: false,
          rShoulder: 0.45,
          rElbow: -0.52,
          rWrist: 0.25,
          rReverse: true,
          opacity: 1
        };
      }
    }

    setAction(name) {
      this.state = name;
      this.stateTime = 0;
      this.hitFlags = {};
      if (name !== 'zDepthSpin' && name !== 'kenjutsuCombo5') {
        this.yaw = 0;
        this.isYawSpinning = false;
        this.spinIntensity = 0;
      }
    }

    fireOnce(key, fn) {
      if (!this.hitFlags[key]) {
        this.hitFlags[key] = true;
        fn();
      }
    }

    update(dt, time, homeX, groundY) {
      this.homeX = homeX;
      this.groundY = groundY;
      this.stateTime += dt;
      const t = this.stateTime;
      const p = this.targetPose;
      const base = this.getIdlePose();

      // Smooth Automatic Periodic Blinking
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkPhase += dt * 18;
        if (this.blinkPhase >= Math.PI) {
          this.blinkPhase = 0;
          this.blinkTimer = MathU.rand(2.4, 4.6);
        }
      }

      // Baseline Resets
      p.squashX = 1;
      p.squashY = 1;
      p.opacity = 1;
      p.lReverse = base.lReverse;
      p.rReverse = base.rReverse;
      this.isYawSpinning = false;
      this.spinIntensity = MathU.lerp(this.spinIntensity, 0, dt * 14);

      const wx = this.homeX + this.offsetX;
      const wy = groundY - 72;
      p.spinAngle = 0;

      switch (this.state) {
        case 'vaultLeap': {
          this.yaw = 0;
          this.isYawSpinning = false;
          this.spinIntensity = 0;
          this.offsetX = MathU.lerp(this.offsetX, 0, dt * 14);
          this.offsetY = MathU.lerp(this.offsetY, 0, dt * 14);
          // Smooth full 360° forward somersault completing cleanly right before landing!
          p.spinAngle = Math.min(Math.PI * 2, (t / 0.54) * Math.PI * 2);
          p.hipY = -6;
          p.squashX = 0.94; p.squashY = 1.06;
          p.torsoLean = 0.45;
          p.headTilt = -0.22;
          p.lThigh = -0.95; p.lShin = 1.52;
          p.rThigh = -0.45; p.rShin = 1.42;
          p.lShoulder = 1.18; p.lElbow = -0.25; p.lReverse = true;
          p.rShoulder = 1.08; p.rElbow = -0.25; p.rReverse = true;
          break;
        }
        case 'hurt': {
          this.yaw = 0;
          this.isYawSpinning = false;
          this.spinIntensity = 0;
          p.torsoLean = -0.34;
          p.headTilt = -0.28;
          p.hipY = 8;
          p.lShoulder = -0.95;
          p.rShoulder = 0.88;
          p.lElbow = -0.6;
          p.rElbow = -0.5;
          break;
        }

        case 'dead': {
          // Exact Bandit-grade backward -90° collapse flat onto the ground + 15s corpse persistence!
          this.yaw = 0;
          this.isYawSpinning = false;
          this.spinIntensity = 0;
          const rawDp = Math.min(1, t / 0.45);
          const dp = rawDp * rawDp * (3 - 2 * rawDp); // smoothstep
          p.spinAngle = -Math.PI * 0.5 * dp;
          p.torsoLean = 0.22 * dp;
          p.headTilt = -0.30 * dp;
          p.hipY = 10 * dp;
          p.lThigh = -0.34 * dp;
          p.lShin = 0.72 * dp;
          p.rThigh = 0.14 * dp;
          p.rShin = 0.36 * dp;
          p.lShoulder = 0.68 * dp;
          p.lElbow = -0.26 * dp;
          p.rShoulder = -0.45 * dp;
          p.rElbow = -0.22 * dp;
          p.opacity = t > 13.8 ? Math.max(0, 1 - (t - 13.8) / 1.2) : 1;
          break;
        }

        case 'waterFall': {
          // Exact Bandit-grade dynamic tumbling mid-air flailing ragdoll launch into water!
          this.yaw = 0;
          this.isYawSpinning = false;
          this.spinIntensity = 0;
          const flail = Math.sin(t * 22);
          const flail2 = Math.cos(t * 18);
          p.spinAngle = typeof this.customFallRot === 'number' ? this.customFallRot : (t * 8.5);
          p.hipY = 0;
          p.torsoLean = -0.36 + flail * 0.14;
          p.headTilt = -0.46 + flail2 * 0.16;
          p.lShoulder = -1.95 + flail * 0.55;
          p.lElbow = -0.32 + flail2 * 0.24;
          p.rShoulder = 1.42 - flail * 0.52;
          p.rElbow = -0.36 - flail2 * 0.24;
          p.lThigh = -0.82 + flail2 * 0.44;
          p.lShin = 1.08 - flail * 0.32;
          p.rThigh = 0.64 - flail2 * 0.44;
          p.rShin = 0.94 + flail * 0.32;
          p.opacity = 1;
          break;
        }

        case 'waterSink': {
          // Exact Bandit-grade weightless underwater limp drift & settling beneath the moonlit waves!
          this.yaw = 0;
          this.isYawSpinning = false;
          this.spinIntensity = 0;
          const drift = Math.sin(t * 2.8);
          p.spinAngle = typeof this.customFallRot === 'number' ? this.customFallRot : -Math.PI * 0.45;
          p.hipY = 0;
          p.torsoLean = -0.14 + drift * 0.08;
          p.headTilt = -0.22 - drift * 0.09;
          p.lShoulder = -1.28 + drift * 0.20;
          p.lElbow = -0.22;
          p.rShoulder = 0.90 - drift * 0.18;
          p.rElbow = -0.24;
          p.lThigh = -0.34 + drift * 0.14;
          p.lShin = 0.58;
          p.rThigh = 0.30 - drift * 0.14;
          p.rShin = 0.48;
          const waterAlpha = MathU.lerp(0.95, 0.68, Math.min(1, t / 0.85));
          const fadeOut = t > 4.2 ? Math.max(0, 1 - (t - 4.2) / 1.2) : 1;
          p.opacity = waterAlpha * fadeOut;
          break;
        }

        case 'sheathedHold': {
          // Cool anime shinobi stance holding the katana inside its lacquered scabbard (saya / kadu kopuwa)
          this.yaw = MathU.lerp(this.yaw, 0, dt * 12);
          const ph = this.variant === 'akakage' ? 0 : 1.3;
          const br = Math.sin(time * 2.6 + ph);
          const br2 = Math.cos(time * 2.6 + ph);

          this.offsetX = MathU.lerp(this.offsetX, 0, dt * 9);
          this.offsetY = MathU.lerp(this.offsetY, 0, dt * 10);

          p.hipY = 1.5 + br * 2.2;
          p.squashX = 1 + br * 0.014;
          p.squashY = 1 - br * 0.014;
          p.torsoLean = 0.06 + br2 * 0.016;
          p.headTilt = -0.04 - br2 * 0.014;

          p.lThigh = -0.22 - br * 0.02;
          p.lShin = 0.24 + br * 0.03;
          p.rThigh = 0.24 + br * 0.02;
          p.rShin = 0.22 + br * 0.03;

          // Back hand rests calmly near hip / hilt
          p.lShoulder = 0.34 + br * 0.03;
          p.lElbow = -0.82 - br2 * 0.02;
          p.lWrist = 0.20;

          // Front hand grips the sheathed scabbard angled cleanly forward-downward across the waist
          p.rShoulder = 0.42 - br * 0.025;
          p.rElbow = -0.96 + br2 * 0.025;
          p.rWrist = 0.58 - br * 0.02;
          p.rReverse = false;
          p.lReverse = false;
          break;
        }

        case 'idle': {
          this.yaw = MathU.lerp(this.yaw, 0, dt * 12);
          const ph = this.variant === 'akakage' ? 0 : 1.3;
          const br = Math.sin(time * 3.2 + ph);
          const br2 = Math.cos(time * 3.2 + ph);

          this.offsetX = MathU.lerp(this.offsetX, 0, dt * 9);
          this.offsetY = MathU.lerp(this.offsetY, 0, dt * 10);

          p.hipY = br * 2.8;
          p.squashX = 1 + br * 0.018;
          p.squashY = 1 - br * 0.018;
          p.torsoLean = base.torsoLean + br2 * 0.02;
          p.headTilt = base.headTilt - br2 * 0.018;

          p.lThigh = base.lThigh - br * 0.03;
          p.lShin = base.lShin + br * 0.04;
          p.rThigh = base.rThigh + br * 0.03;
          p.rShin = base.rShin + br * 0.04;

          p.lShoulder = base.lShoulder + br * 0.04;
          p.lElbow = base.lElbow - br2 * 0.03;
          p.lWrist = base.lWrist + br * 0.03;

          p.rShoulder = base.rShoulder - br * 0.04;
          p.rElbow = base.rElbow + br2 * 0.04;
          p.rWrist = base.rWrist - br * 0.03;
          break;
        }

        case 'sprint': {
          this.yaw = 0;
          const cyc = time * 16.5 + (this.variant === 'akakage' ? 0 : 1.2);
          const st = Math.sin(cyc);
          const lf = Math.cos(cyc);

          this.offsetX = MathU.lerp(this.offsetX, 20 * this.facing, dt * 6);
          p.hipY = 10 + Math.abs(st) * -7;
          p.squashX = 1.05; p.squashY = 0.95;
          p.torsoLean = 0.58;
          p.headTilt = -0.34;

          p.lThigh = st * 0.88;
          p.lShin = Math.max(0.15, 0.72 - lf * 0.55);
          p.rThigh = -st * 0.88;
          p.rShin = Math.max(0.15, 0.72 + lf * 0.55);

          p.lShoulder = 1.25; p.lElbow = -0.22; p.lReverse = true;
          p.rShoulder = 1.15; p.rElbow = -0.25; p.rReverse = true;

          if (Math.random() > 0.78) {
            this.vfx.spawnDust(wx - this.facing * 14, groundY - 2, 1, 0.65);
          }
          break;
        }

        case 'steelParry': {
          this.yaw = 0;
          this.offsetX = MathU.lerp(this.offsetX, -14 * this.facing, dt * 10);
          p.hipY = 8;
          p.squashX = 1.08; p.squashY = 0.93;
          p.torsoLean = -0.06;
          p.lThigh = -0.52; p.lShin = 0.68;
          p.rThigh = 0.55; p.rShin = 0.65;

          p.lShoulder = -0.95; p.lElbow = -1.1; p.lWrist = 0.3; p.lReverse = false;
          p.rShoulder = -0.75; p.rElbow = -1.35; p.rWrist = -0.38; p.rReverse = false;

          this.fireOnce('parrySteel', () => {
            this.vfx.spawnSteelSparks(wx + this.facing * 40, wy - 6, 14, 1.15);
            this.vfx.triggerShake(0.1, 4.5);
            this.vfx.triggerHitStop(0.045);
          });
          if (t > 1.25) this.setAction('idle');
          break;
        }

        case 'twinHorizontal': {
          this.yaw = 0;
          const dur = 0.85;
          const prog = Math.min(1, t / dur);

          if (prog < 0.25) {
            const k = prog / 0.25;
            this.offsetX = -18 * this.facing * k;
            p.hipY = 10 * k;
            p.torsoLean = 0.25 * k;
            p.rShoulder = -1.45; p.rElbow = -0.35; p.rReverse = false;
            p.lShoulder = 1.15; p.lElbow = -0.35; p.lReverse = false;
          } else if (prog < 0.62) {
            const k = (prog - 0.25) / 0.37;
            this.offsetX = MathU.lerp(-18 * this.facing, 78 * this.facing, MathU.easeOutCubic(k));
            p.hipY = 6;
            p.torsoLean = 0.45;
            p.rShoulder = MathU.lerp(-1.45, 0.85, MathU.easeOutCubic(k));
            p.rElbow = -0.18; p.rReverse = false;
            p.lShoulder = MathU.lerp(1.15, -1.05, MathU.easeOutCubic(k));
            p.lElbow = -0.18; p.lReverse = false;

            this.fireOnce('horizCut', () => {
              this.vfx.spawnDust(this.homeX, groundY - 2, 5, 0.85);
              this.vfx.addSteelArc(wx + this.facing * 44, wy + 2, 82, -0.55, 0.45, 22);
              this.vfx.addSteelArc(wx + this.facing * 44, wy - 8, 74, 0.45, -0.5, 16);
              this.vfx.triggerShake(0.08, 4.5);
              this.vfx.triggerHitStop(0.035);
            });
          } else {
            const k = (prog - 0.62) / 0.38;
            this.offsetX = MathU.lerp(78 * this.facing, 0, MathU.easeInOutCubic(k));
            p.hipY = 0; p.torsoLean = base.torsoLean;
          }
          if (prog >= 1) this.setAction('idle');
          break;
        }

        case 'risingUppercut': {
          this.yaw = 0;
          const dur = 0.95;
          const prog = Math.min(1, t / dur);

          if (prog < 0.26) {
            const k = prog / 0.26;
            p.hipY = 20 * k;
            p.squashX = 1 + 0.14 * k; p.squashY = 1 - 0.14 * k;
            p.torsoLean = 0.48 * k;
            p.lThigh = -0.68; p.lShin = 1.02;
            p.rThigh = 0.72; p.rShin = 0.96;
            p.rShoulder = 0.95; p.rElbow = -0.35; p.rReverse = false;
            p.lShoulder = 0.85; p.lElbow = -0.35; p.lReverse = true;
          } else if (prog < 0.68) {
            const k = (prog - 0.26) / 0.42;
            const hop = Math.sin(k * Math.PI);
            this.offsetY = -hop * 56;
            this.offsetX = MathU.lerp(0, 62 * this.facing, MathU.easeOutCubic(k));
            p.hipY = -6;
            p.squashX = 0.92; p.squashY = 1.1;
            p.torsoLean = -0.18;
            p.rShoulder = MathU.lerp(0.95, -2.25, MathU.easeOutCubic(k));
            p.rElbow = -0.15; p.rReverse = false;
            p.lShoulder = MathU.lerp(0.85, -2.05, MathU.easeOutCubic(k));
            p.lElbow = -0.2; p.lReverse = false;

            this.fireOnce('upperCut', () => {
              this.vfx.spawnDust(wx, groundY - 2, 6, 0.9);
              this.vfx.addSteelArc(wx + this.facing * 42, wy - 20, 86, 0.95, -1.35, 24);
              this.vfx.triggerShake(0.09, 5);
              this.vfx.triggerHitStop(0.04);
            });
          } else {
            const k = (prog - 0.68) / 0.32;
            this.offsetY = 0;
            this.offsetX = MathU.lerp(62 * this.facing, 0, MathU.easeInOutCubic(k));
            p.hipY = k < 0.35 ? 10 : MathU.lerp(10, 0, (k - 0.35) / 0.65);
            this.fireOnce('upperLand', () => this.vfx.spawnDust(wx, groundY - 2, 4, 0.75));
          }
          if (prog >= 1) {
            this.offsetY = 0;
            this.setAction('idle');
          }
          break;
        }

        case 'overheadCleave': {
          this.yaw = 0;
          const dur = 1.1;
          const prog = Math.min(1, t / dur);

          if (prog < 0.42) {
            const k = prog / 0.42;
            this.offsetY = -Math.sin(k * Math.PI * 0.65) * 78;
            this.offsetX = MathU.lerp(0, 58 * this.facing, k);
            p.torsoLean = -0.22;
            p.lThigh = -0.6; p.lShin = 1.05;
            p.rThigh = 0.55; p.rShin = 0.95;
            p.rShoulder = -2.45; p.rElbow = -0.3; p.rReverse = false;
            p.lShoulder = -2.35; p.lElbow = -0.35; p.lReverse = false;
          } else if (prog < 0.72) {
            const k = (prog - 0.42) / 0.3;
            this.offsetY = MathU.lerp(-70, 0, Math.min(1, k * 1.6));
            this.offsetX = (58 + 24 * k) * this.facing;
            p.hipY = 18 * k;
            p.squashX = 1.12; p.squashY = 0.88;
            p.torsoLean = 0.56;
            p.rShoulder = MathU.lerp(-2.45, 0.78, MathU.easeOutCubic(k));
            p.rElbow = -0.12; p.rReverse = false;
            p.lShoulder = MathU.lerp(-2.35, 0.72, MathU.easeOutCubic(k));
            p.lElbow = -0.15; p.lReverse = false;

            if (k > 0.35) {
              this.fireOnce('cleaveSlam', () => {
                this.vfx.addSteelArc(wx + this.facing * 42, wy - 6, 94, -1.45, 0.95, 28);
                this.vfx.spawnDust(wx + this.facing * 52, groundY - 2, 9, 1.15);
                this.vfx.triggerShake(0.15, 7);
                this.vfx.triggerHitStop(0.055);
              });
            }
          } else {
            const k = (prog - 0.72) / 0.28;
            this.offsetY = 0;
            this.offsetX = MathU.lerp(82 * this.facing, 0, MathU.easeInOutCubic(k));
            p.hipY = 0; p.torsoLean = base.torsoLean;
          }
          if (prog >= 1) {
            this.offsetY = 0;
            this.setAction('idle');
          }
          break;
        }

        case 'piercingThrust': {
          this.yaw = 0;
          const dur = 0.95;
          const prog = Math.min(1, t / dur);

          if (prog < 0.25) {
            const k = prog / 0.25;
            this.offsetX = -28 * this.facing * k;
            p.hipY = 14 * k;
            p.torsoLean = 0.32 * k;
            p.rShoulder = 0.55; p.rElbow = -1.45; p.rReverse = false;
            p.lShoulder = 0.75; p.lElbow = -0.65; p.lReverse = false;
          } else if (prog < 0.62) {
            const k = (prog - 0.25) / 0.37;
            this.offsetX = MathU.lerp(-28 * this.facing, 118 * this.facing, MathU.easeOutCubic(k));
            p.hipY = 8;
            p.squashX = 1.12; p.squashY = 0.9;
            p.torsoLean = 0.62;
            p.lThigh = -0.78; p.lShin = 0.35;
            p.rThigh = 0.82; p.rShin = 0.65;
            p.rShoulder = -1.42; p.rElbow = -0.05; p.rWrist = 0.1; p.rReverse = false;
            p.lShoulder = -1.35; p.lElbow = -0.08; p.lWrist = 0.1; p.lReverse = false;

            this.fireOnce('thrustHit', () => {
              this.vfx.spawnDust(this.homeX, groundY - 2, 6, 0.95);
              this.vfx.addThrustStreak(wx - this.facing * 20, wy - 6, wx + this.facing * 135, wy - 6, 7);
              this.vfx.addThrustStreak(wx - this.facing * 10, wy + 10, wx + this.facing * 120, wy + 10, 5);
              this.vfx.triggerShake(0.11, 5.5);
              this.vfx.triggerHitStop(0.045);
            });
          } else {
            const k = (prog - 0.62) / 0.38;
            this.offsetX = MathU.lerp(118 * this.facing, 0, MathU.easeInOutCubic(k));
            p.hipY = 0; p.torsoLean = base.torsoLean;
          }
          if (prog >= 1) this.setAction('idle');
          break;
        }

        /* ====================================================================
           MOVE 8: 3D Z-DEPTH SPIN CUT (TRUE 2.5D/3D YAW-SPIN THROUGH Z-PLANE)
           ==================================================================== */
        case 'zDepthSpin': {
          const dur = 1.15;
          const prog = Math.min(1, t / dur);
          this.isYawSpinning = true;

          if (prog < 0.16) {
            // Phase 1: Wind-up Coil (drop center of gravity, twist yaw to -0.45 rad)
            const k = prog / 0.16;
            this.yaw = MathU.lerp(0, -0.45, MathU.easeOutCubic(k));
            this.spinIntensity = 0;
            this.offsetX = -16 * this.facing * k;
            this.offsetY = 0;
            p.hipY = 16 * k;
            p.squashX = 1 + 0.1 * k;
            p.squashY = 1 - 0.1 * k;
            p.torsoLean = 0.25 * k;
            p.lThigh = -0.6; p.lShin = 0.85;
            p.rThigh = 0.62; p.rShin = 0.82;

            this.fireOnce('zCoilDust', () => {
              this.vfx.spawnDust(this.homeX, groundY - 2, 5, 0.85);
            });
          } else if (prog < 0.80) {
            // Phase 2: Explosive 3D Z-Depth Double Yaw-Spin (+4*PI = 720 degrees!)
            const k = (prog - 0.16) / 0.64;
            const eased = MathU.easeInOutCubic(k);
            this.yaw = -0.45 + eased * (Math.PI * 4 + 0.45);
            this.spinIntensity = Math.sin(k * Math.PI); // Peaks mid-spin

            // Forward lunge glide + athletic micro-hop
            this.offsetX = MathU.lerp(-16 * this.facing, 76 * this.facing, MathU.easeOutCubic(k));
            this.offsetY = -Math.sin(k * Math.PI) * 28;
            p.hipY = 6;
            p.torsoLean = 0.14;
            p.lThigh = -0.48; p.lShin = 0.62;
            p.rThigh = 0.52; p.rShin = 0.58;

            if (Math.random() > 0.72) {
              this.vfx.spawnDust(wx, groundY - 2, 1, 0.75);
            }
            this.fireOnce('zSpinShake1', () => {
              this.vfx.triggerShake(0.16, 5.5);
            });
          } else {
            // Phase 3: Braking Recovery (snap back to yaw = 0, low kenjutsu brake stance)
            const k = (prog - 0.80) / 0.20;
            this.yaw = 0;
            this.spinIntensity = 0;
            this.isYawSpinning = false;
            this.offsetY = 0;
            this.offsetX = MathU.lerp(76 * this.facing, 0, MathU.easeInOutCubic(k));
            p.hipY = MathU.lerp(16, 0, k);
            p.squashX = 1 + (1 - k) * 0.1;
            p.squashY = 1 - (1 - k) * 0.1;
            p.torsoLean = MathU.lerp(0.32, base.torsoLean, k);

            this.fireOnce('zBrakeDust', () => {
              this.vfx.spawnDust(wx + this.facing * 12, groundY - 2, 7, 1.0);
              this.vfx.triggerShake(0.08, 4);
            });
          }

          if (prog >= 1) {
            this.yaw = 0;
            this.isYawSpinning = false;
            this.spinIntensity = 0;
            this.offsetY = 0;
            this.setAction('idle');
          }
          break;
        }

        /* ====================================================================
           MOVE 9: 5-HIT KENJUTSU COMBO (ENDING WITH 360° Z-DEPTH SPIN FINISHER)
           ==================================================================== */
        case 'kenjutsuCombo5': {
          const dur = 2.25;
          const prog = Math.min(1, t / dur);

          if (prog < 0.18) {
            this.yaw = 0;
            const k = prog / 0.18;
            this.offsetX = 24 * this.facing * MathU.easeOutCubic(k);
            p.torsoLean = 0.34;
            p.rShoulder = MathU.lerp(-1.55, 0.72, k);
            p.rElbow = -0.2; p.rReverse = false;
            this.fireOnce('k1', () => {
              this.vfx.addSteelArc(wx + this.facing * 38, wy, 76, -1.15, 0.85, 20);
              this.vfx.triggerShake(0.07, 4);
              this.vfx.triggerHitStop(0.03);
            });
          } else if (prog < 0.36) {
            this.yaw = 0;
            const k = (prog - 0.18) / 0.18;
            this.offsetX = (24 + 26 * k) * this.facing;
            p.torsoLean = 0.2;
            p.lShoulder = MathU.lerp(0.95, -1.35, k);
            p.lElbow = -0.22; p.lReverse = true;
            this.fireOnce('k2', () => {
              this.vfx.addSteelArc(wx + this.facing * 42, wy - 4, 78, 0.85, -1.1, 20);
              this.vfx.triggerShake(0.07, 4.5);
              this.vfx.triggerHitStop(0.03);
            });
          } else if (prog < 0.54) {
            this.yaw = 0;
            const k = (prog - 0.36) / 0.18;
            this.offsetX = (50 + 24 * k) * this.facing;
            this.offsetY = -Math.sin(k * Math.PI) * 34;
            p.hipY = -4;
            p.torsoLean = -0.14;
            p.rShoulder = MathU.lerp(0.9, -2.15, k);
            p.rElbow = -0.18; p.rReverse = false;
            this.fireOnce('k3', () => {
              this.vfx.addSteelArc(wx + this.facing * 44, wy - 18, 84, 0.9, -1.35, 22);
              this.vfx.triggerShake(0.08, 5);
              this.vfx.triggerHitStop(0.035);
            });
          } else if (prog < 0.78) {
            // Hit 4 & 5: Snappy 360° 3D Z-Depth Yaw-Spin Finisher!
            const k = (prog - 0.54) / 0.24;
            this.isYawSpinning = true;
            this.yaw = MathU.easeInOutCubic(k) * Math.PI * 2;
            this.spinIntensity = Math.sin(k * Math.PI);
            this.offsetX = (74 + 34 * k) * this.facing;
            this.offsetY = -Math.sin(k * Math.PI) * 26;
            p.hipY = 6;
            p.torsoLean = 0.14;

            this.fireOnce('k4spin', () => {
              this.vfx.spawnDust(wx, groundY - 2, 6, 0.95);
              this.vfx.triggerShake(0.14, 6.5);
            });
          } else {
            // Brake & Return to Idle
            const k = (prog - 0.78) / 0.22;
            this.yaw = 0;
            this.isYawSpinning = false;
            this.spinIntensity = 0;
            this.offsetY = 0;
            this.offsetX = MathU.lerp(108 * this.facing, 0, MathU.easeInOutCubic(k));
            p.hipY = MathU.lerp(12, 0, k);
            p.torsoLean = base.torsoLean;

            this.fireOnce('k5brake', () => {
              this.vfx.spawnDust(wx + this.facing * 12, groundY - 2, 7, 1.0);
            });
          }

          if (prog >= 1) {
            this.yaw = 0;
            this.isYawSpinning = false;
            this.spinIntensity = 0;
            this.offsetY = 0;
            this.setAction('idle');
          }
          break;
        }
      }

      // Smooth Pose Interpolation
      const blend = Math.min(1, dt * 18);
      for (let k in this.pose) {
        if (typeof this.pose[k] === 'number') {
          this.pose[k] = MathU.lerp(this.pose[k], this.targetPose[k], blend);
        } else {
          this.pose[k] = this.targetPose[k];
        }
      }
      // Direct spinAngle assignment so 360° somersault flips render crisply with zero lag!
      this.pose.spinAngle = this.targetPose.spinAngle || 0;

      // Update Verlet Cloth Anchors (orbiting in 3D during yaw-spin!)
      this.computeWorldAnchors();
      if (!this.physicsReady) {
        this.ribbonTop.reset(this.anchors.headBack.x, this.anchors.headBack.y, this.facing);
        this.ribbonBot.reset(this.anchors.headBack.x, this.anchors.headBack.y + 7, this.facing);
        this.scarfTail.reset(this.anchors.neckBack.x, this.anchors.neckBack.y, this.facing);
        this.physicsReady = true;
      }

      const fast = ['sprint', 'piercingThrust', 'zDepthSpin', 'kenjutsuCombo5'].includes(this.state);
      const spinWhip = this.isYawSpinning ? -Math.cos(this.yaw) * 340 : 0;
      const windX = (fast ? -300 : -145) * this.facing + spinWhip + Math.sin(time * 3.6 + (this.variant === 'raijin' ? 1.1 : 0)) * 45;

      this.ribbonTop.update(dt, this.anchors.headBack.x, this.anchors.headBack.y, windX * 1.15, -45, groundY);
      this.ribbonBot.update(dt, this.anchors.headBack.x, this.anchors.headBack.y + 7, windX * 0.92, -15, groundY);
      this.scarfTail.update(dt, this.anchors.neckBack.x, this.anchors.neckBack.y, windX * 1.0, 12, groundY);
    }

    computeWorldAnchors() {
      const wx = this.homeX + this.offsetX;
      const wy = this.groundY + this.offsetY;
      const s = this.scale;
      const f = this.facing;
      const p = this.pose;

      const hipY = -56 + p.hipY;
      const torsoH = 38;
      const tx = Math.sin(p.torsoLean) * torsoH;
      const ty = hipY - Math.cos(p.torsoLean) * torsoH;

      // Orbit back-of-head knot anchor around vertical axis during 3D yaw-spin
      const backOffset = this.isYawSpinning ? -Math.cos(this.yaw) * 20 : -22;
      const neckOffset = this.isYawSpinning ? -Math.cos(this.yaw) * 12 : -12;

      this.anchors.headBack.x = wx + (tx + backOffset) * f * s;
      this.anchors.headBack.y = wy + (ty - 28) * s;

      this.anchors.neckBack.x = wx + (tx + neckOffset) * f * s;
      this.anchors.neckBack.y = wy + (ty + 2) * s;
    }

    /* ========================================================================
       3D ELLIPTICAL SILVER-WHITE STEEL SLASH RIBBONS (BACK & FRONT PASSES)
       ======================================================================== */
    draw3DSlashRibbonPass(ctx, isFrontPass) {
      if (this.spinIntensity <= 0.04) return;

      const a = this.spinIntensity;
      const rx = 104;
      const ry = 26;
      const cy = -74 + this.pose.hipY;

      ctx.save();
      ctx.translate(0, cy);
      ctx.rotate(-0.11); // Dynamic diagonal slash plane
      ctx.lineCap = 'round';

      if (!isFrontPass) {
        // BACK half of 3D orbit (z < 0, top arc of ellipse behind torso — cooler/dimmer steel)
        ctx.strokeStyle = `rgba(185, 200, 224, ${a * 0.42})`;
        ctx.lineWidth = 15 * a;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(226, 232, 240, ${a * 0.65})`;
        ctx.lineWidth = 3.2 * a;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx + 5, ry + 2, 0, Math.PI + 0.15, Math.PI * 2 - 0.15);
        ctx.stroke();
      } else {
        // FRONT half of 3D orbit (z >= 0, bottom arc sweeping across torso — bright silver + razor-white edge!)
        ctx.strokeStyle = `rgba(235, 242, 252, ${a * 0.72})`;
        ctx.lineWidth = 22 * a;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${a * 0.98})`;
        ctx.lineWidth = 4.8 * a;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx + 7, ry + 3, 0, 0.12, Math.PI - 0.12);
        ctx.stroke();
      }

      ctx.restore();
    }

    /* ========================================================================
       3D ORBITING SPINNING ARM + KATANA (WITH PERSPECTIVE FORESHORTENING)
       ======================================================================== */
    draw3DSpinArm(ctx, theta, isShort) {
      const th = this.theme;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta); // z depth: -1 (back) to +1 (front)
      const depthScale = 1 + sinT * 0.24; // Perspective foreshortening!

      const shoulderY = -88 + this.pose.hipY;
      const handX = cosT * 42;
      const handY = shoulderY + sinT * 10 - cosT * 5;

      ctx.save();
      // Subtle alpha dimming when behind body (ZERO ctx.filter -> 60+ FPS!)
      if (sinT < 0) {
        ctx.globalAlpha *= MathU.clamp(1 + sinT * 0.18, 0.78, 1);
      }

      // Outstretched Arm connecting shoulder to orbiting hand
      ctx.strokeStyle = th.ink;
      ctx.lineWidth = 14 * depthScale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cosT * 12, shoulderY);
      ctx.lineTo(handX, handY);
      ctx.stroke();

      ctx.strokeStyle = sinT < 0 ? th.blackDark : th.blackMid;
      ctx.lineWidth = 9.5 * depthScale;
      ctx.stroke();

      // Hand + Outstretched Spinning Katana
      ctx.translate(handX, handY);
      ctx.scale(depthScale, depthScale);

      // Foreshorten blade length smoothly as it points into/out of Z-plane
      const bladeReachScale = Math.max(0.42, Math.abs(cosT) * 0.85 + 0.25);
      const bladeDir = cosT >= 0 ? 1 : -1;
      const slashTilt = -0.11 * bladeDir + sinT * 0.08;

      ctx.save();
      ctx.rotate(slashTilt);
      ctx.scale(bladeDir * bladeReachScale, 1);
      this.drawSword(ctx, false, isShort);
      ctx.restore();

      // Gloved Fist
      ctx.fillStyle = th.blackDark;
      ctx.strokeStyle = th.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    /* ========================================================================
       COMPACT SLEEK ANIME EYES (SUPPORTS 3D HORIZONTAL FACE SHIFT)
       ======================================================================== */
    drawCompactEyes(ctx, isFierce, shiftX = 0) {
      const th = this.theme;
      const blinkY = Math.max(0.06, 1 - Math.sin(this.blinkPhase));
      const narrow = isFierce ? 0.76 : 1.0;

      // Smoothly adjust left/right eye widths based on 3D yaw shift
      const leftW = MathU.lerp(3.7, 4.2, MathU.clamp(shiftX / 6, -1, 1) * 0.5 + 0.5);
      const rightW = MathU.lerp(4.2, 3.2, MathU.clamp(shiftX / 6, -1, 1) * 0.5 + 0.5);

      const drawOneEye = (ex, ey, w, h, isFar) => {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.scale(1, blinkY * narrow);

        const scGrad = ctx.createLinearGradient(0, -h, 0, h);
        scGrad.addColorStop(0, '#cfd6e3');
        scGrad.addColorStop(0.42, '#ffffff');
        scGrad.addColorStop(1, '#ffffff');

        ctx.fillStyle = scGrad;
        ctx.beginPath();
        ctx.moveTo(-w, -h * 0.2);
        ctx.quadraticCurveTo(0, -h * 1.05, w, -h * 0.12);
        ctx.quadraticCurveTo(w * 0.72, h * 0.92, 0, h * 0.88);
        ctx.quadraticCurveTo(-w * 0.78, h * 0.84, -w, -h * 0.2);
        ctx.closePath();
        ctx.fill();

        ctx.save();
        ctx.clip();

        const ix = isFar ? 0.35 : 0.85;
        const irx = w * 0.54;
        const iry = h * 0.86;
        const iGrad = ctx.createLinearGradient(ix, -iry, ix, iry);
        iGrad.addColorStop(0, th.irisTop);
        iGrad.addColorStop(1, th.irisBot);

        ctx.fillStyle = iGrad;
        ctx.beginPath();
        ctx.ellipse(ix, 0.3, irx, iry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#090a0f';
        ctx.beginPath();
        ctx.ellipse(ix, 0.35, irx * 0.44, iry * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(ix - irx * 0.34, -iry * 0.34, irx * 0.3, iry * 0.26, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ix + irx * 0.36, iry * 0.36, 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = th.ink;
        ctx.beginPath();
        ctx.moveTo(-w - (isFar ? 0.7 : 1.7), -h * 0.14);
        ctx.quadraticCurveTo(0, -h * 1.24, w + (isFar ? 1.7 : 1.0), -h * 0.22);
        ctx.quadraticCurveTo(0, -h * 0.72, -w + 0.35, -h * 0.04);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#181a24';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-w * 0.52, h * 0.84);
        ctx.quadraticCurveTo(0, h * 0.94, w * 0.58, h * 0.78);
        ctx.stroke();

        ctx.restore();
      };

      const centerOffset = shiftX - 6.2; // At shiftX=6.2 (default 3/4 right), eyes sit at -1.4 and +13.8
      drawOneEye(centerOffset - 7.6 + 6.2, -19.2, leftW, 2.8, false);
      drawOneEye(centerOffset + 7.6 + 6.2, -19.2, rightW, 2.6, true);

      // Angled intense eyebrows
      const tilt = isFierce ? 1.7 : 0;
      ctx.fillStyle = th.ink;
      ctx.beginPath();
      ctx.moveTo(centerOffset - 13.8 + 6.2, -24.8 - tilt * 0.4);
      ctx.lineTo(centerOffset - 2.2 + 6.2, -22.5 + tilt * 0.7);
      ctx.lineTo(centerOffset - 3.0 + 6.2, -21.0 + tilt * 0.7);
      ctx.lineTo(centerOffset - 13.3 + 6.2, -23.3 - tilt * 0.4);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(centerOffset + 3.2 + 6.2, -22.5 + tilt * 0.7);
      ctx.lineTo(centerOffset + 13.0 + 6.2, -24.8 - tilt * 0.4);
      ctx.lineTo(centerOffset + 12.5 + 6.2, -23.3 - tilt * 0.4);
      ctx.lineTo(centerOffset + 3.9 + 6.2, -21.0 + tilt * 0.7);
      ctx.closePath();
      ctx.fill();
    }

    drawVerletCloth(ctx) {
      const th = this.theme;
      const sc = MathU.clamp(this.scale / 1.45, 0.32, 1.2);

      // 1. Matte-Black Headband Ribbons with Minimal Accent Tips
      for (let r = 0; r < 2; r++) {
        const nodes = r === 0 ? this.ribbonTop.nodes : this.ribbonBot.nodes;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = th.ink;
        ctx.lineWidth = 9.5 * sc;
        ctx.beginPath();
        ctx.moveTo(nodes[0].x, nodes[0].y);
        for (let i = 1; i < nodes.length; i++) ctx.lineTo(nodes[i].x, nodes[i].y);
        ctx.stroke();

        ctx.strokeStyle = r === 0 ? th.blackMid : th.blackDark;
        ctx.lineWidth = 6.2 * sc;
        ctx.stroke();

        const nLen = nodes.length;
        ctx.strokeStyle = th.accent;
        ctx.lineWidth = 5.4 * sc;
        ctx.beginPath();
        ctx.moveTo(nodes[nLen - 2].x, nodes[nLen - 2].y);
        ctx.lineTo(nodes[nLen - 1].x, nodes[nLen - 1].y);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Matte-Black Scarf Tail with Thin Accent Edge Stripe (world-X safe tip!)
      const sn = this.scarfTail.nodes;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sn[0].x, sn[0].y - 5.5 * sc);
      for (let i = 1; i < sn.length; i++) ctx.lineTo(sn[i].x, sn[i].y - (5.5 + i * 1.1) * sc);
      const last = sn[sn.length - 1];
      const prev = sn[sn.length - 2];
      ctx.lineTo(last.x + (last.x - prev.x) * 0.35, last.y);
      for (let i = sn.length - 1; i >= 0; i--) ctx.lineTo(sn[i].x, sn[i].y + (6.5 + i * 1.2) * sc);
      ctx.closePath();

      ctx.fillStyle = th.blackDark;
      ctx.fill();
      ctx.strokeStyle = th.ink;
      ctx.lineWidth = 2.0 * sc;
      ctx.stroke();

      ctx.strokeStyle = th.accent;
      ctx.lineWidth = 1.8 * sc;
      ctx.beginPath();
      ctx.moveTo(sn[1].x, sn[1].y + 2 * sc);
      for (let i = 2; i < sn.length; i++) ctx.lineTo(sn[i].x, sn[i].y + (2 + i * 0.6) * sc);
      ctx.stroke();
      ctx.restore();
    }

    drawSheathedSword(ctx, reverse = false, isShort = false) {
      const th = this.theme;
      ctx.save();
      if (reverse) ctx.rotate(Math.PI);

      // Katana fully sheathed inside a curved lacquered scabbard (saya / kadu kopuwa)
      const scabbardLen = isShort ? 72 : 86;
      const hiltLen = isShort ? 18 : 22;

      // 1. Katana Hilt (Tsuka) with diamond cord wrap
      ctx.fillStyle = '#181e26';
      ctx.strokeStyle = '#090c10';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-hiltLen, -3.4, hiltLen + 1, 6.8, 2);
      ctx.fill(); ctx.stroke();

      ctx.strokeStyle = th.accent;
      ctx.lineWidth = 1.6;
      for (let hx = -hiltLen + 3; hx <= -3; hx += 4.5) {
        ctx.beginPath(); ctx.moveTo(hx, -2.7); ctx.lineTo(hx + 2.8, 2.7); ctx.stroke();
      }

      // 2. Curved Lacquered Scabbard Body (Saya)
      ctx.fillStyle = '#141922';
      ctx.strokeStyle = '#070a0f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(4.5, -4.4);
      ctx.quadraticCurveTo(scabbardLen * 0.54, -5.8, scabbardLen + 4, -2.6);
      ctx.quadraticCurveTo(scabbardLen + 7, 0.2, scabbardLen + 3.5, 3.2);
      ctx.quadraticCurveTo(scabbardLen * 0.52, 2.4, 4.5, 4.2);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Subtle glossy lacquer sheen along upper ridge of scabbard
      ctx.strokeStyle = 'rgba(220, 232, 248, 0.22)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(8, -2.9);
      ctx.quadraticCurveTo(scabbardLen * 0.54, -4.2, scabbardLen, -1.6);
      ctx.stroke();

      // 3. Gold Koiguchi (scabbard mouth collar) + Tsuba guard
      ctx.fillStyle = '#c4a052';
      ctx.strokeStyle = '#2a2010';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(4, -4.5, 5.5, 9.0, 1.2);
      ctx.fill(); ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(2.5, 0, 2.6, 7.8, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      // 4. Sageo Cord Wrap (crimson for Akakage, gold for Raijin) + hanging knot
      const wrapX = Math.round(scabbardLen * 0.26);
      ctx.fillStyle = th.accent;
      ctx.strokeStyle = th.ink;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.roundRect(wrapX, -4.7, 13, 9.2, 2);
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = th.accentDark;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(wrapX + 4, -4.4); ctx.lineTo(wrapX + 4, 4.2);
      ctx.moveTo(wrapX + 9, -4.4); ctx.lineTo(wrapX + 9, 4.2);
      ctx.stroke();
      // Hanging sageo cord loop
      ctx.strokeStyle = th.accent;
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(wrapX + 6, 4.2);
      ctx.quadraticCurveTo(wrapX + 2, 12, wrapX - 4, 15);
      ctx.moveTo(wrapX + 8, 4.2);
      ctx.quadraticCurveTo(wrapX + 10, 11, wrapX + 6, 16);
      ctx.stroke();

      // 5. Kojiri Metallic End-Cap at scabbard tip
      ctx.fillStyle = '#c4a052';
      ctx.strokeStyle = '#2a2010';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(scabbardLen - 4, -3.5);
      ctx.lineTo(scabbardLen + 4, -2.5);
      ctx.quadraticCurveTo(scabbardLen + 7, 0.2, scabbardLen + 3.5, 3.2);
      ctx.lineTo(scabbardLen - 4, 2.8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.restore();
    }

    drawSword(ctx, reverse = false, isShort = false) {
      if (this.sheathed || this.state === 'sheathedHold') {
        this.drawSheathedSword(ctx, reverse, isShort);
        return;
      }
      const th = this.theme;
      ctx.save();
      if (reverse) ctx.rotate(Math.PI);

      // Kael-matched slender curved anime katana (#cfdbe6 blade, #f7fbff sheen, #5b6d7f bevel, #c4a052 tsuba!)
      const bladeLen = isShort ? 66 : 80;
      const hiltLen = isShort ? 17 : 21;

      ctx.fillStyle = '#181e26';
      ctx.strokeStyle = '#090c10';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(-hiltLen, -3.2, hiltLen + 1, 6.4, 2);
      ctx.fill(); ctx.stroke();

      ctx.strokeStyle = th.accent;
      ctx.lineWidth = 1.6;
      for (let hx = -hiltLen + 3; hx <= -3; hx += 4.5) {
        ctx.beginPath(); ctx.moveTo(hx, -2.6); ctx.lineTo(hx + 2.8, 2.6); ctx.stroke();
      }

      ctx.fillStyle = '#c4a052';
      ctx.strokeStyle = '#2a2010';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(2.5, 0, 2.6, 7.6, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#cfdbe6';
      ctx.strokeStyle = '#22303c';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(5, -3.2);
      ctx.quadraticCurveTo(bladeLen * 0.58, -4.6, bladeLen + 5, -1.0);
      ctx.lineTo(bladeLen - 3, 3.2);
      ctx.quadraticCurveTo(bladeLen * 0.52, 2.0, 5, 2.8);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#f7fbff';
      ctx.beginPath();
      ctx.moveTo(5, -3.1);
      ctx.quadraticCurveTo(bladeLen * 0.58, -4.5, bladeLen + 3, -1.0);
      ctx.quadraticCurveTo(bladeLen * 0.56, -2.0, 5, -0.8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#5b6d7f';
      ctx.beginPath();
      ctx.moveTo(5, 0.8);
      ctx.quadraticCurveTo(bladeLen * 0.52, 0.8, bladeLen - 3, 2.5);
      ctx.lineTo(bladeLen - 3, 3.1);
      ctx.quadraticCurveTo(bladeLen * 0.52, 2.0, 5, 2.8);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    drawLeg(ctx, hx, hy, tAng, sAng, isBack = false) {
      const th = this.theme;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(tAng);

      const tLen = 28;
      const sLen = 26;

      ctx.fillStyle = isBack ? th.blackDark : th.blackMid;
      ctx.strokeStyle = th.ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-11, -3);
      ctx.lineTo(12, -3);
      ctx.lineTo(13.5, tLen * 0.6);
      ctx.lineTo(8.5, tLen + 3);
      ctx.lineTo(-8.5, tLen + 3);
      ctx.lineTo(-13.5, tLen * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.translate(0, tLen);
      ctx.rotate(sAng);

      ctx.fillStyle = isBack ? th.blackDark : th.blackHi;
      ctx.beginPath();
      ctx.roundRect(-7.2, 0, 14.4, sLen - 1, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = th.blackDark;
      ctx.fillRect(-7.2, 5, 14.4, 3.8);
      ctx.fillRect(-7.2, 15, 14.4, 3.8);
      ctx.fillStyle = isBack ? th.accentDark : th.accent;
      ctx.fillRect(-7.2, 11, 14.4, 2.2);

      ctx.translate(0, sLen - 2);
      ctx.fillStyle = th.blackDark;
      ctx.beginPath();
      ctx.moveTo(-7, -2);
      ctx.lineTo(15, 2);
      ctx.quadraticCurveTo(18.5, 6, 15, 9);
      ctx.lineTo(-8, 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    drawArm(ctx, sx, sy, sAng, eAng, wAng, reverse, isBack = false) {
      const th = this.theme;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sAng);

      const uLen = 22;
      const fLen = 20;

      ctx.fillStyle = isBack ? th.blackDark : th.blackMid;
      ctx.strokeStyle = th.ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-8, -3, 16, uLen + 4, 7);
      ctx.fill();
      ctx.stroke();

      if (this.variant === 'akakage' && !isBack) {
        ctx.fillStyle = th.blackHi;
        ctx.beginPath();
        ctx.roundRect(-11, -5, 22, 9, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = th.blackDark;
        ctx.beginPath();
        ctx.roundRect(-10, 2, 20, 7, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = th.accent;
        ctx.fillRect(-9, 6.2, 18, 2);
      }

      ctx.translate(0, uLen);
      ctx.rotate(eAng);

      ctx.fillStyle = th.blackDark;
      ctx.beginPath();
      ctx.roundRect(-6.5, -2, 13, fLen, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = th.blackHi;
      ctx.fillRect(-6.5, 4, 13, 3.2);
      ctx.fillStyle = isBack ? th.accentDark : th.accent;
      ctx.fillRect(-6.5, 11, 13, 2.2);

      ctx.translate(0, fLen);
      ctx.rotate(wAng);
      if (!(this.state === 'sheathedHold' && isBack)) {
        this.drawSword(ctx, reverse, this.variant === 'raijin');
      }

      ctx.fillStyle = th.blackDark;
      ctx.beginPath();
      ctx.arc(0, 0, 5.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    drawDiagonalBackScabbard(ctx) {
      const th = this.theme;
      ctx.save();
      ctx.translate(-10, -30);
      ctx.rotate(0.68);
      ctx.fillStyle = th.blackDark;
      ctx.strokeStyle = th.ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-22, -4, 68, 8, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = this.variant === 'raijin' ? th.accentDark : th.plateBase;
      ctx.fillRect(-20, -4, 6, 8);
      ctx.fillStyle = th.accent;
      ctx.fillRect(10, -4, 4, 8);
      ctx.restore();
    }

    drawTorso(ctx, isBackView = false) {
      const th = this.theme;

      // When front-facing, scabbard sits behind torso (hidden when holding the sheathed sword in hand!)
      if (!isBackView && !this.sheathed && this.state !== 'sheathedHold') {
        this.drawDiagonalBackScabbard(ctx);
      }

      // Matte-Black Layered Shinobi Tunic (cylindrical volume maintained!)
      ctx.fillStyle = isBackView ? th.blackDark : th.blackMid;
      ctx.strokeStyle = th.ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-18, -38); ctx.lineTo(18, -38);
      ctx.lineTo(15, 7); ctx.lineTo(-15, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!isBackView) {
        if (this.variant === 'akakage') {
          ctx.fillStyle = th.blackDark;
          ctx.beginPath();
          ctx.moveTo(-14, -34); ctx.lineTo(14, -34);
          ctx.lineTo(11, -14); ctx.lineTo(-11, -14);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = th.accent;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-11, -15.5); ctx.lineTo(11, -15.5);
          ctx.stroke();
        } else {
          ctx.fillStyle = th.blackDark;
          ctx.beginPath();
          ctx.moveTo(-14, -35); ctx.lineTo(-2, -35); ctx.lineTo(-2, -16); ctx.lineTo(-12, -20);
          ctx.closePath();
          ctx.moveTo(2, -35); ctx.lineTo(14, -35); ctx.lineTo(12, -20); ctx.lineTo(2, -16);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = th.accent;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-12, -21); ctx.lineTo(-2.5, -17.5);
          ctx.moveTo(2.5, -17.5); ctx.lineTo(12, -21);
          ctx.stroke();
        }
      } else {
        // Back Armor Shading + Prominent Diagonal Back Scabbard!
        ctx.fillStyle = th.blackHi;
        ctx.beginPath();
        ctx.roundRect(-13, -34, 26, 20, 4);
        ctx.fill();
        ctx.stroke();
      }

      // Black Waist Obi + Thin Accent Cord
      ctx.fillStyle = th.blackDark;
      ctx.strokeStyle = th.ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-16.5, -9, 33, 9.8, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = th.accent;
      ctx.fillRect(-16, -5.5, 32, 2.8);

      if (!isBackView) {
        ctx.strokeStyle = th.accent;
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(2, -3); ctx.lineTo(-2, 7);
        ctx.moveTo(4, -3); ctx.lineTo(8, 7);
        ctx.stroke();
      }

      // Prominent Diagonal Back Scabbard rendered ON TOP of back armor when turned away!
      if (isBackView) {
        this.drawDiagonalBackScabbard(ctx);
      }

      // Matte-Black Folded Neck Scarf
      ctx.fillStyle = th.blackDark;
      ctx.strokeStyle = th.ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-19, -45, 38, 13, 6);
      ctx.fill();
      ctx.stroke();
    }

    drawHead(ctx, isFierce, isBackView = false, faceShiftX = 6.2) {
      const th = this.theme;
      ctx.save();
      // Kael & Elara matched sleek non-chibi anime head proportions!
      if (this.variant === 'akakage') {
        ctx.scale(0.68, 0.72);
      } else {
        ctx.scale(0.80, 0.84);
      }

      if (isBackView) {
        // ====================================================================
        // 3D BACK-OF-HEAD VIEW (When Yaw Turns Back Toward Camera)
        // ====================================================================
        if (this.variant === 'akakage') {
          // Full Back of Spiky Matte-Black Anime Hair
          ctx.fillStyle = th.hairBase;
          ctx.strokeStyle = th.ink;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-22, -10);
          ctx.lineTo(-27, -26);
          ctx.lineTo(-36, -34); ctx.lineTo(-26, -41);
          ctx.lineTo(-38, -52); ctx.lineTo(-20, -51);
          ctx.lineTo(-22, -64); ctx.lineTo(-6, -54);
          ctx.lineTo(3, -66); ctx.lineTo(13, -54);
          ctx.lineTo(25, -59); ctx.lineTo(22, -47);
          ctx.lineTo(32, -41); ctx.lineTo(24, -33);
          ctx.lineTo(25, -18); ctx.lineTo(18, -6);
          ctx.quadraticCurveTo(0, -1, -22, -10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Subtle back-hair highlight spikes
          ctx.fillStyle = th.hairHi;
          ctx.beginPath();
          ctx.moveTo(-14, -52); ctx.lineTo(-5, -47); ctx.lineTo(-11, -44); ctx.closePath();
          ctx.moveTo(4, -58); ctx.lineTo(11, -49); ctx.lineTo(3, -47); ctx.closePath();
          ctx.fill();
        } else {
          // Full Smooth Back of Raijin's Matte-Black Shinobi Hood (Zukin)
          ctx.fillStyle = th.hairBase;
          ctx.strokeStyle = th.ink;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-22, -12);
          ctx.quadraticCurveTo(-25, -46, 0, -48);
          ctx.quadraticCurveTo(25, -46, 22, -12);
          ctx.quadraticCurveTo(16, 0, 0, 1);
          ctx.quadraticCurveTo(-16, 0, -22, -12);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = th.hairHi;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-12, -38);
          ctx.quadraticCurveTo(0, -43, 12, -38);
          ctx.stroke();
        }

        // Headband Strap & Knot at Back of Head
        ctx.fillStyle = th.blackDark;
        ctx.strokeStyle = th.ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-23, -38.5, 46, 9.5, 4);
        ctx.fill();
        ctx.stroke();

        // Tied Headband Knot centered at back
        ctx.fillStyle = th.blackMid;
        ctx.beginPath();
        ctx.arc(0, -33.8, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        return;
      }

      // ======================================================================
      // FRONT-FACING HEMISPHERE VIEW (Smoothly Tracks 3D Yaw Horizontal Shift)
      // ======================================================================
      const sx = faceShiftX; // +6.2 (3/4 right), 0 (center camera), -6.2 (3/4 left)

      if (this.variant === 'akakage') {
        // Ears (visible depending on 3D yaw angle)
        ctx.fillStyle = th.skin;
        ctx.strokeStyle = th.ink;
        ctx.lineWidth = 2.2;
        if (sx > -3) {
          ctx.beginPath();
          ctx.ellipse(-22, -18, 4.2, 5.8, -0.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        if (sx < 3) {
          ctx.beginPath();
          ctx.ellipse(22, -18, 4.2, 5.8, 0.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Face Base
        ctx.fillStyle = th.skin;
        ctx.beginPath();
        ctx.moveTo(-21, -36); ctx.lineTo(21, -36);
        ctx.quadraticCurveTo(23, -24, 21, -13);
        ctx.quadraticCurveTo(16, -3, sx * 0.4, 0.5);
        ctx.quadraticCurveTo(-16, -3, -21, -13);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Matte-Black Menpo Mask Covering Lower Face
        ctx.fillStyle = th.blackDark;
        ctx.beginPath();
        ctx.moveTo(-21, -15);
        ctx.quadraticCurveTo(sx * 0.5, -17.5, 21, -14.5);
        ctx.quadraticCurveTo(16, -3, sx * 0.4, 0.8);
        ctx.quadraticCurveTo(-16, -3, -21, -15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Tiny Crimson Fang Emblem tracking 3D shift
        ctx.strokeStyle = th.accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx - 3, -9.5); ctx.lineTo(sx + 0.5, -12);
        ctx.lineTo(sx + 4, -9); ctx.lineTo(sx + 7.5, -11.5);
        ctx.stroke();

        this.drawCompactEyes(ctx, isFierce, sx);

        // Matte-Black Headband + Brushed Silver Plate tracking 3D shift
        ctx.fillStyle = th.blackDark;
        ctx.strokeStyle = th.ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-23, -39, 46, 10, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = th.plateBase;
        ctx.beginPath();
        ctx.roundRect(sx - 12.5, -38, 25, 8, 2.5);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = th.plateSheen;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, -37); ctx.lineTo(sx + 5, -31);
        ctx.stroke();

        // Spiky Matte-Black Anime Hair
        ctx.fillStyle = th.hairBase;
        ctx.strokeStyle = th.ink;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-22, -26);
        ctx.lineTo(-37, -34); ctx.lineTo(-27, -41);
        ctx.lineTo(-39, -52); ctx.lineTo(-21, -51);
        ctx.lineTo(-23, -64); ctx.lineTo(-6, -54);
        ctx.lineTo(3, -66); ctx.lineTo(12, -54);
        ctx.lineTo(25, -59); ctx.lineTo(21, -47);
        ctx.lineTo(30, -42); ctx.lineTo(22, -35);
        ctx.lineTo(22, -22); ctx.lineTo(17, -33);
        ctx.lineTo(11, -30); ctx.lineTo(6, -37);
        ctx.lineTo(-1, -30); ctx.lineTo(-8, -37);
        ctx.lineTo(-17, -28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = th.hairHi;
        ctx.beginPath();
        ctx.moveTo(-16, -54); ctx.lineTo(-7, -49); ctx.lineTo(-13, -46); ctx.closePath();
        ctx.moveTo(2, -60); ctx.lineTo(9, -51); ctx.lineTo(1, -49); ctx.closePath();
        ctx.fill();
      } else {
        // Raijin Full Matte-Black Shinobi Hood (Zukin)
        ctx.fillStyle = th.hairBase;
        ctx.strokeStyle = th.ink;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-22, -14);
        ctx.quadraticCurveTo(-25, -46, 0, -48);
        ctx.quadraticCurveTo(25, -46, 22, -14);
        ctx.quadraticCurveTo(17, -2, 0, 1);
        ctx.quadraticCurveTo(-17, -2, -22, -14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = th.hairHi;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-14, -40);
        ctx.quadraticCurveTo(0, -45, 14, -39);
        ctx.stroke();

        // Narrow Horizontal Eye Opening tracking 3D shift
        ctx.fillStyle = th.skin;
        ctx.strokeStyle = th.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(sx - 15.5, -25.5, 31, 12.5, 5);
        ctx.fill();
        ctx.stroke();

        this.drawCompactEyes(ctx, isFierce, sx);

        // Matte-Black Headband + Blackened-Steel Forehead Guard
        ctx.fillStyle = th.blackDark;
        ctx.strokeStyle = th.ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(-23, -38.5, 46, 10, 4);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = th.plateBase;
        ctx.beginPath();
        ctx.roundRect(sx - 13.5, -37.5, 27, 8, 2.5);
        ctx.fill();
        ctx.stroke();

        // Single Sharp Golden Lightning Chevron Mark tracking 3D shift
        ctx.strokeStyle = th.accent;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(sx - 2, -35.8);
        ctx.lineTo(sx + 3, -33.5);
        ctx.lineTo(sx - 0.5, -33.5);
        ctx.lineTo(sx + 4.5, -31.2);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawRigLayers(ctx) {
      const p = this.pose;
      if (p.spinAngle) {
        // Ground collapse pivots at ankles (-14) so the fallen ninja lies 100% flush on the ground;
        // airborne flips & water ragdoll tumble pivot around center of mass (-64)!
        const pivotY = this.state === 'dead' ? -14 : -64;
        ctx.translate(0, pivotY);
        ctx.rotate(p.spinAngle);
        ctx.translate(0, -pivotY);
      }
      const isFierce = this.state !== 'idle';
      const tx = Math.sin(p.torsoLean) * 32;
      const ty = -56 + p.hipY - Math.cos(p.torsoLean) * 32;

      if (this.isYawSpinning) {
        // ====================================================================
        // TRUE PAINTER'S ALGORITHM 3D Z-DEPTH LAYERING DURING YAW-SPIN
        // ====================================================================
        const cosY = Math.cos(this.yaw);
        const sinY = Math.sin(this.yaw);
        const isBackView = sinY < -0.18;
        const faceShiftX = cosY * 6.2;

        // Two outstretched arms on opposite sides of the 3D cylindrical orbit
        const theta1 = this.yaw;
        const theta2 = this.yaw + Math.PI;
        const z1 = Math.sin(theta1);
        const z2 = Math.sin(theta2);
        const isShort = this.variant === 'raijin';

        // (a) BACK 3D elliptical silver-white steel slash ribbon (z < 0)
        this.draw3DSlashRibbonPass(ctx, false);

        // (b) BACK arm & katana (whichever has z < 0)
        if (z1 < 0) this.draw3DSpinArm(ctx, theta1, isShort);
        if (z2 < 0) this.draw3DSpinArm(ctx, theta2, isShort);

        // (c) Legs, Torso, and Head (with Front/Back switching!)
        const legSwap = cosY >= 0 ? 1 : -1;
        this.drawLeg(ctx, -9 * legSwap, -56 + p.hipY, p.lThigh * legSwap, p.lShin, true);
        this.drawLeg(ctx, 10 * legSwap, -56 + p.hipY, p.rThigh * legSwap, p.rShin, false);

        ctx.save();
        ctx.translate(0, -56 + p.hipY);
        ctx.rotate(p.torsoLean * cosY);
        this.drawTorso(ctx, isBackView);
        ctx.save();
        ctx.translate(cosY * 2, -46);
        ctx.rotate(p.headTilt);
        this.drawHead(ctx, true, isBackView, faceShiftX);
        ctx.restore();
        ctx.restore();

        // (d) FRONT arm & katana (whichever has z >= 0, perspective-scaled larger)
        if (z1 >= 0) this.draw3DSpinArm(ctx, theta1, isShort);
        if (z2 >= 0) this.draw3DSpinArm(ctx, theta2, isShort);

        // (e) FRONT 3D elliptical silver-white steel slash ribbon (z >= 0)
        this.draw3DSlashRibbonPass(ctx, true);
        return;
      }

      // Standard 2D Kenjutsu Layering
      this.drawArm(ctx, tx + 13, ty + 5, p.lShoulder + p.torsoLean * 0.45, p.lElbow, p.lWrist, p.lReverse, true);
      this.drawLeg(ctx, -9, -56 + p.hipY, p.lThigh, p.lShin, true);
      this.drawLeg(ctx, 10, -56 + p.hipY, p.rThigh, p.rShin, false);

      ctx.save();
      ctx.translate(0, -56 + p.hipY);
      ctx.rotate(p.torsoLean);
      this.drawTorso(ctx, false);
      ctx.save();
      ctx.translate(2, -46);
      ctx.rotate(p.headTilt);
      this.drawHead(ctx, isFierce, false, 6.2);
      ctx.restore();
      ctx.restore();

      this.drawArm(ctx, tx - 12, ty + 5, p.rShoulder + p.torsoLean * 0.45, p.rElbow, p.rWrist, p.rReverse, false);
    }

    draw(ctx, showShadow = true) {
      const wx = this.homeX + this.offsetX;
      const wy = this.groundY + this.offsetY + 5;

      if (showShadow && this.state !== 'waterFall' && this.state !== 'waterSink' && this.pose.opacity > 0.05) {
        const jumpH = Math.max(0, -this.offsetY);
        const shScale = Math.max(0.32, 1 - jumpH / 220);
        const deadProg = this.state === 'dead' ? Math.min(1, this.stateTime / 0.45) : 0;
        const shX = wx - this.facing * 36 * deadProg * (this.scale / 1.0);
        const shRx = MathU.lerp(46, 76, deadProg) * shScale * (this.scale / 1.3);
        ctx.save();
        ctx.globalAlpha = this.pose.opacity;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.ellipse(shX, this.groundY + 7, shRx, 8.5 * shScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (this.pose.opacity > 0.05) {
        // Draw Verlet cloth behind body (or in front when back is turned to camera)
        const clothInFront = this.isYawSpinning && Math.sin(this.yaw) < -0.18;

        if (!clothInFront) {
          ctx.save();
          ctx.globalAlpha = this.pose.opacity;
          this.drawVerletCloth(ctx);
          ctx.restore();
        }

        ctx.save();
        ctx.translate(wx, wy);
        // Exact Kael height (~90px) & torso width (~22px) match!
        ctx.scale(this.facing * this.scale * 0.96 * this.pose.squashX, this.scale * 1.02 * this.pose.squashY);
        ctx.globalAlpha = this.pose.opacity;
        this.drawRigLayers(ctx);
        if (this.hitFlash > 0) {
          ctx.globalAlpha = Math.min(0.65, this.hitFlash * 3.0);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(0, -64, 22, 48, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (clothInFront) {
          ctx.save();
          ctx.globalAlpha = this.pose.opacity;
          this.drawVerletCloth(ctx);
          ctx.restore();
        }
      }
    }
  }

  window.SakuraShinobiRig = { MathU, THEMES, VerletChain, PureSteelVFX, ShinobiFighter };
})();
