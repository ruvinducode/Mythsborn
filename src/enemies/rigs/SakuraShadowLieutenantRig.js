(function () {
  'use strict';

  /**
   * Redesigned Realistic Shadow Blade Lieutenant Rig (Commander of the Yellow Masked Shinobi)
   * Ported & upgraded from mini boss1/shadow_blade_lieutenant_all_black_chibi_shinobi.html
   */
  const MathU = {
    lerp: (a, b, t) => a + (b - a) * t,
    clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
    easeOutCubic: (t) => 1 - Math.pow(1 - t, 3),
    easeInOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    rand: (min, max) => min + Math.random() * (max - min)
  };

  // Strict All-Black Stealth + Gold/Silver/Beige Palette (ZERO RED ANYWHERE)
  const PAL = {
    ink: '#0e131a',
    // Hair (Kael & Elara matched obsidian slate)
    hairBase: '#131820',
    hairHi: '#27303c',
    hairBack: '#0c1016',
    // Warm Kael & Elara Anime Skin Palette
    skin: '#f0bc92',
    skinShadow: '#d69260',
    noseLine: '#8f5838',
    noseShadow: '#d69260',
    mouthLine: '#7a452b',
    blush: 'rgba(218, 134, 102, 0.24)',
    irisTop: '#7a5a18',
    irisBottom: '#e8c15a',
    // Midnight Indigo Samurai Robes & Hakama
    tunicBase: '#192136',
    tunicHi: '#283452',
    tunicDark: '#101524',
    pantsBase: '#161e30',
    scarfBase: '#8f1d2c',
    scarfHi: '#b92b3d',
    scarfDark: '#580f19',
    shinGrey: '#4b5b70',
    leatherBrown: '#63432d',
    // Deep Crimson-Vermilion Samurai Lacquer Armor (Aka-Zonai!)
    crimsonMain: '#961e2e',
    crimsonHi: '#c42f42',
    crimsonDark: '#5c0f1a',
    // Dark Lacquered Bamboo Ronin Kasa Hat
    kasaBase: '#2d211d',
    kasaHi: '#4d3830',
    kasaDark: '#181110',
    ivory: '#f4ecdc',
    // Burnished Imperial Gold Trim & Crest
    goldMain: '#eab308',
    goldHi: '#facc15',
    goldShade: '#a16207',
    scrollBeige: '#ebe3cf',
    scrollWood: '#3d2c1e',
    // Kael-Matched Steel Blade Palette
    steelLight: '#f7fbff',
    steelMid: '#cfdbe6',
    steelDark: '#5b6d7f'
  };

  /**
   * ============================================================================
   * 1. VERLET CLOTH PHYSICS CHAIN (NaN-Guarded & Smooth)
   * ============================================================================
   */
  class VerletChain {
    constructor(count, segLen, gravity = 280, damping = 0.89) {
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
        const nx = fx - i * this.segLen * 0.75 * dir;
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
          const dist = Math.hypot(dx, dy) || 0.0001;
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
          if (b.y > floorY) b.y = floorY;
        }
      }
    }
  }

  /**
   * ============================================================================
   * 2. COMBAT VFX ENGINE (Pure Action FX — Zero Background Scenery)
   * ============================================================================
   */
  class CombatVFX {
    constructor() {
      this.smokes = [];
      this.sparks = [];
      this.slashArcs = [];
      this.xSlashes = [];
      this.slashLines = [];
      this.afterImages = [];
      this.clones = [];
      this.hitStopTimer = 0;
      this.shakeTimer = 0;
      this.shakeIntensity = 0;
    }

    triggerHitStop(dur = 0.045) {
      this.hitStopTimer = Math.max(this.hitStopTimer, dur);
    }

    triggerShake(dur = 0.14, intensity = 7) {
      this.shakeTimer = Math.max(this.shakeTimer, dur);
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    }

    spawnSmoke(x, y, count = 8, scale = 1) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = MathU.rand(25, 95) * scale;
        this.smokes.push({
          x: x + MathU.rand(-16, 16),
          y: y + MathU.rand(-18, 12),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 18,
          r: MathU.rand(12, 22) * scale,
          life: MathU.rand(0.28, 0.5),
          maxLife: 0.5
        });
      }
    }

    spawnSparks(x, y, count = 14, color = '#f5d26b', speedScale = 1, starBurst = false) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = MathU.rand(95, 310) * speedScale;
        this.sparks.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: MathU.rand(0.18, 0.38),
          maxLife: 0.38,
          size: MathU.rand(2.5, 4.8),
          color,
          isStar: starBurst && i < 3
        });
      }
    }

    addSlashArc(x, y, radius, startAng, endAng, color = '#f8fafc', width = 24) {
      this.slashArcs.push({
        x, y, radius: radius * 0.65, startAng, endAng, color, width: width * 0.65,
        life: 0.22, maxLife: 0.22
      });
    }

    addXSlash(x, y, size = 125) {
      this.xSlashes.push({ x, y, size, life: 0.34, maxLife: 0.34 });
    }

    addSlashLine(x1, y1, x2, y2, color = '#f8fafc') {
      this.slashLines.push({ x1, y1, x2, y2, color, life: 0.36, maxLife: 0.36 });
    }

    update(dt) {
      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

      for (let i = this.smokes.length - 1; i >= 0; i--) {
        const sm = this.smokes[i];
        sm.x += sm.vx * dt; sm.y += sm.vy * dt;
        sm.vx *= 0.92; sm.vy *= 0.92;
        sm.r += 20 * dt; sm.life -= dt;
        if (sm.life <= 0) this.smokes.splice(i, 1);
      }

      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.x += s.vx * dt; s.y += s.vy * dt;
        s.vx *= 0.93; s.vy *= 0.93;
        s.life -= dt;
        if (s.life <= 0) this.sparks.splice(i, 1);
      }

      for (let i = this.slashArcs.length - 1; i >= 0; i--) {
        this.slashArcs[i].life -= dt;
        if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
      }

      for (let i = this.xSlashes.length - 1; i >= 0; i--) {
        this.xSlashes[i].life -= dt;
        if (this.xSlashes[i].life <= 0) this.xSlashes.splice(i, 1);
      }

      for (let i = this.slashLines.length - 1; i >= 0; i--) {
        this.slashLines[i].life -= dt;
        if (this.slashLines[i].life <= 0) this.slashLines.splice(i, 1);
      }

      for (let i = this.afterImages.length - 1; i >= 0; i--) {
        this.afterImages[i].alpha -= dt * 3.6;
        if (this.afterImages[i].alpha <= 0) this.afterImages.splice(i, 1);
      }

      for (let i = this.clones.length - 1; i >= 0; i--) {
        this.clones[i].life -= dt;
        if (this.clones[i].life <= 0) this.clones.splice(i, 1);
      }
    }

    draw(ctx) {
      // 1. Lightweight Smoke Poofs (zero shadowBlur!)
      for (let i = 0; i < this.smokes.length; i++) {
        const sm = this.smokes[i];
        const a = Math.max(0, sm.life / sm.maxLife);
        ctx.globalAlpha = a * 0.55;
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 2. Realistic Tapered Razor-Sharp Anime Katana Crescent Ribbons (ZERO shadowBlur -> 60+ FPS!)
      for (let i = 0; i < this.slashArcs.length; i++) {
        const arc = this.slashArcs[i];
        const a = Math.max(0, arc.life / arc.maxLife);
        const steps = 10;
        const span = arc.endAng - arc.startAng;
        const halfW = arc.width * a * 0.24;
        ctx.save();
        ctx.translate(arc.x, arc.y);
        ctx.beginPath();
        for (let k = 0; k <= steps; k++) {
          const u = k / steps;
          const ang = arc.startAng + span * u;
          const taper = Math.sin(u * Math.PI);
          const rOut = arc.radius + halfW * taper;
          const px = Math.cos(ang) * rOut;
          const py = Math.sin(ang) * rOut;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        for (let k = steps; k >= 0; k--) {
          const u = k / steps;
          const ang = arc.startAng + span * u;
          const taper = Math.sin(u * Math.PI);
          const rIn = Math.max(4, arc.radius - halfW * 0.55 * taper);
          ctx.lineTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn);
        }
        ctx.closePath();
        ctx.fillStyle = arc.color;
        ctx.globalAlpha = a * 0.34;
        ctx.fill();

        ctx.strokeStyle = '#ffffff';
        ctx.globalAlpha = a * 0.62;
        ctx.lineWidth = Math.max(0.8, arc.width * a * 0.08);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, arc.radius + halfW * 0.45, arc.startAng + span * 0.10, arc.endAng - span * 0.10);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Thrust / Slash Lines (Slim, restrained steel flash)
      for (let i = 0; i < this.slashLines.length; i++) {
        const l = this.slashLines[i];
        const a = Math.max(0, l.life / l.maxLife);
        ctx.globalAlpha = a * 0.38;
        ctx.strokeStyle = l.color;
        ctx.lineWidth = 3.6 * a;
        ctx.beginPath();
        ctx.moveTo(l.x1, l.y1);
        ctx.lineTo(l.x2, l.y2);
        ctx.stroke();

        ctx.globalAlpha = a * 0.65;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2 * a;
        ctx.stroke();
      }

      // 4. Super Move Finisher X-Slash Burst (ONLY used by Super: cloneBlitz — zero shadowBlur!)
      for (let i = 0; i < this.xSlashes.length; i++) {
        const xs = this.xSlashes[i];
        const a = Math.max(0, xs.life / xs.maxLife);
        const sz = xs.size * 0.68 * (0.82 + (1 - a) * 0.35);
        ctx.save();
        ctx.translate(xs.x, xs.y);
        for (let ang of [-Math.PI / 4, Math.PI / 4]) {
          ctx.save();
          ctx.rotate(ang);
          ctx.globalAlpha = a * 0.42;
          ctx.fillStyle = '#f5d26b';
          ctx.beginPath();
          ctx.moveTo(-sz * 1.08, 0);
          ctx.quadraticCurveTo(0, -18 * a, sz * 1.08, 0);
          ctx.quadraticCurveTo(0, 18 * a, -sz * 1.08, 0);
          ctx.closePath();
          ctx.fill();

          ctx.globalAlpha = a * 0.95;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(-sz * 0.85, 0);
          ctx.quadraticCurveTo(0, -5.5 * a, sz * 0.85, 0);
          ctx.quadraticCurveTo(0, 5.5 * a, -sz * 0.85, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 5. Crisp Lightweight Sparks (zero shadowBlur!)
      for (let i = 0; i < this.sparks.length; i++) {
        const s = this.sparks[i];
        const a = Math.max(0, s.life / s.maxLife);
        ctx.globalAlpha = a;
        ctx.fillStyle = s.color;
        if (s.isStar) {
          const r = s.size * 3.0 * a;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y - r); ctx.lineTo(s.x + r * 0.24, s.y - r * 0.24);
          ctx.lineTo(s.x + r, s.y); ctx.lineTo(s.x + r * 0.24, s.y + r * 0.24);
          ctx.lineTo(s.x, s.y + r); ctx.lineTo(s.x - r * 0.24, s.y + r * 0.24);
          ctx.lineTo(s.x - r, s.y); ctx.lineTo(s.x - r * 0.24, s.y - r * 0.24);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * a, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  /**
   * ============================================================================
   * 3. STANDALONE CHARACTER RIG: `ShadowBladeLieutenant`
   * ============================================================================
   * Local coordinate height: ~170px from feet (y=0) to top of hair crown (y=-168).
   */
  class ShadowBladeLieutenant {
    constructor(vfx) {
      this.vfx = vfx;

      // World Transform
      this.homeX = 0;
      this.groundY = 0;
      this.offsetX = 0;
      this.offsetY = 0;
      this.facing = 1; // 1 = right, -1 = left
      this.scale = 1.6;

      // State Machine
      this.state = 'idle';
      this.stateTime = 0;
      this.hitFlags = {};
      this.onStateChange = null;
      this.cutsceneTalk = false;
      this.talkTime = 0;

      // Smooth Periodic Eye Blinking
      this.blinkTimer = MathU.rand(2.8, 4.6);
      this.blinkPhase = 0;

      // Verlet Cloth Chains (World Coordinates — scaled cleanly for game world proportions!)
      this.ribbonTop = new VerletChain(7, 7.5, 210, 0.89);
      this.ribbonBot = new VerletChain(7, 7.0, 240, 0.89);
      this.scarfChain = new VerletChain(7, 8.5, 260, 0.88);
      this.physicsReady = false;
      this.hitFlash = 0;
      this.phase2 = false;
      // 3D Z-Depth Yaw-Spin state for 360° Z-direction multiple sword shot!
      this.yaw = 0;
      this.isYawSpinning = false;
      this.spinIntensity = 0;
      this.spinTilt = -0.10;
      this.spinHeight = 0;

      this.anchors = {
        headBack: { x: 0, y: 0 },
        neckBack: { x: 0, y: 0 }
      };

      // Articulated Skeletal Pose (Agile Dual-Blade Combat Stance)
      this.pose = {
        hipY: 0,
        torsoLean: 0.08,
        headTilt: -0.04,
        squashX: 1,
        squashY: 1,
        lThigh: -0.45,
        lShin: 0.47,
        rThigh: 0.48,
        rShin: 0.43,
        // Back Left Arm (shorter wakizashi angled outward/downward)
        lShoulder: -0.78,
        lElbow: -0.28,
        lWrist: 0.48,
        // Front Right Arm (longer curved katana angled upward diagonally across body)
        rShoulder: 0.52,
        rElbow: -1.62,
        rWrist: 0.52,
        spinAngle: 0,
        opacity: 1
      };
      this.targetPose = { ...this.pose };
    }

    setAction(name) {
      this.state = name;
      this.stateTime = 0;
      this.hitFlags = {};
      if (name !== 'zDepthSpin' && name !== 'kenjutsuCombo5' && name !== 'omniSpinCombo' && name !== 'zSpinFlurry') {
        this.yaw = 0;
        this.isYawSpinning = false;
        this.spinIntensity = 0;
        this.spinTilt = -0.10;
        this.spinHeight = 0;
      }
      if (this.onStateChange) this.onStateChange(name);
    }

    fireOnce(key, fn) {
      if (!this.hitFlags[key]) {
        this.hitFlags[key] = true;
        fn();
      }
    }

    recordAfterImage(alpha = 0.48) {
      this.vfx.afterImages.push({
        x: this.homeX + this.offsetX,
        y: this.groundY + this.offsetY,
        facing: this.facing,
        scale: this.scale,
        pose: { ...this.pose },
        alpha
      });
    }

    spawnClone(x, y, facing, poseOverride, life = 0.4) {
      this.vfx.clones.push({
        x, y, facing,
        scale: this.scale,
        pose: { ...this.pose, ...poseOverride },
        life, maxLife: life
      });
    }

    update(dt, time, homeX, groundY) {
      this.homeX = homeX;
      this.groundY = groundY;
      this.stateTime += dt;
      this.talkTime += dt;
      const t = this.stateTime;
      const p = this.targetPose;

      // Periodic Blinking
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkPhase += dt * 18;
        if (this.blinkPhase >= Math.PI) {
          this.blinkPhase = 0;
          this.blinkTimer = MathU.rand(2.8, 4.8);
        }
      }

      // Defaults
      p.squashX = 1;
      p.squashY = 1;
      p.spinAngle = 0;
      p.opacity = 1;

      switch (this.state) {
        case 'hurt': {
          p.torsoLean = -0.32;
          p.headTilt = -0.26;
          p.hipY = 7;
          p.lShoulder = -0.92;
          p.rShoulder = 0.85;
          p.lElbow = -0.55;
          p.rElbow = -0.45;
          break;
        }

        case 'dead': {
          const dp = Math.min(1, t / 0.45);
          p.torsoLean = 0.52 * dp;
          p.headTilt = 0.35 * dp;
          p.hipY = 34 * dp;
          p.lThigh = -0.85 * dp; p.lShin = 1.45 * dp;
          p.rThigh = 0.72 * dp; p.rShin = 1.35 * dp;
          p.lShoulder = 0.45 * dp; p.rShoulder = 0.55 * dp;
          p.opacity = t > 2.2 ? Math.max(0, 1 - (t - 2.2) / 1.0) : 1;
          break;
        }

        case 'vaultLeap': {
          this.yaw = 0;
          this.isYawSpinning = false;
          this.spinIntensity = 0;
          this.offsetX = MathU.lerp(this.offsetX, 0, dt * 14);
          this.offsetY = MathU.lerp(this.offsetY, 0, dt * 14);
          // Complete full 360° forward somersault smoothly before feet touch ground (zero landing pop!)
          p.spinAngle = Math.min(Math.PI * 2, (t / 0.54) * Math.PI * 2);
          p.hipY = -6;
          p.squashX = 0.94; p.squashY = 1.06;
          p.torsoLean = 0.45;
          p.headTilt = -0.20;
          p.lThigh = -0.95; p.lShin = 1.52;
          p.rThigh = -0.45; p.rShin = 1.42;
          p.lShoulder = 1.15; p.lElbow = -0.25; p.lWrist = 0.2;
          p.rShoulder = 1.05; p.rElbow = -0.25; p.rWrist = 0.2;
          if (t > 0.08 && t < 0.48 && Math.random() > 0.72) this.recordAfterImage(0.28);
          break;
        }

        case 'idle': {
          const br = Math.sin(time * 3.1);
          const br2 = Math.cos(time * 3.1);

          this.offsetX = MathU.lerp(this.offsetX, 0, dt * 9);
          this.offsetY = MathU.lerp(this.offsetY, 0, dt * 10);

          p.hipY = br * 2.8;
          p.squashX = 1 + br * 0.018;
          p.squashY = 1 - br * 0.018;
          p.torsoLean = 0.08 + br2 * 0.02;
          p.headTilt = -0.04 - br2 * 0.018;

          p.lThigh = -0.45 - br * 0.03;
          p.lShin = 0.47 + br * 0.04;
          p.rThigh = 0.48 + br * 0.03;
          p.rShin = 0.43 + br * 0.04;

          p.lShoulder = -0.78 + br * 0.04;
          p.lElbow = -0.28 - br2 * 0.03;
          p.lWrist = 0.48 + br * 0.03;

          p.rShoulder = 0.52 - br * 0.03;
          p.rElbow = -1.62 + br2 * 0.04;
          p.rWrist = 0.52 - br * 0.03;
          break;
        }

        case 'shadowDash': {
          const dur = 0.95;
          const prog = Math.min(1, t / dur);
          const wx = this.homeX + this.offsetX;

          if (prog < 0.24) {
            const k = prog / 0.24;
            p.hipY = 16 * k;
            p.squashX = 1 + 0.14 * k;
            p.squashY = 1 - 0.14 * k;
            p.torsoLean = 0.38 * k;
            p.lThigh = -0.68; p.lShin = 0.95;
            p.rThigh = 0.72; p.rShin = 0.92;
          } else if (prog < 0.58) {
            const k = (prog - 0.24) / 0.34;
            this.fireOnce('dashSmoke', () => {
              this.vfx.spawnSmoke(this.homeX, groundY - 60 * this.scale * 0.7, 9, 1.0);
            });
            this.offsetX = MathU.lerp(0, 155 * this.facing, MathU.easeOutCubic(k));
            p.hipY = 2;
            p.squashX = 1.12; p.squashY = 0.9;
            p.torsoLean = 0.54;
            p.rShoulder = -1.15; p.rElbow = -0.2; p.rWrist = 0.2;
            p.lShoulder = 0.85; p.lElbow = -0.35;
            p.opacity = 0.38 + k * 0.62;
            if (Math.random() > 0.28) this.recordAfterImage(0.5);

            if (k > 0.55) {
              this.fireOnce('dashSlash', () => {
                this.vfx.addSlashArc(wx + this.facing * 24, groundY - 46, 72, -1.0, 0.9, '#e2e8f0', 18);
                this.vfx.spawnSparks(wx + this.facing * 48, groundY - 46, 5, '#ffffff', 0.9, false);
              });
            }
          } else {
            const k = (prog - 0.58) / 0.42;
            this.offsetX = MathU.lerp(155 * this.facing, 0, MathU.easeInOutCubic(k));
            p.hipY = 0; p.torsoLean = 0.08;
          }
          if (prog >= 1) this.setAction('idle');
          break;
        }

        case 'ninjaSprint': {
          const cyc = time * 16.5;
          const st = Math.sin(cyc);
          const lf = Math.cos(cyc);

          this.offsetX = MathU.lerp(this.offsetX, 24 * this.facing, dt * 6);
          p.hipY = 10 + Math.abs(st) * -7;
          p.squashX = 1.05; p.squashY = 0.95;
          p.torsoLean = 0.6;
          p.headTilt = -0.35;

          p.lThigh = st * 0.88;
          p.lShin = Math.max(0.15, 0.72 - lf * 0.55);
          p.rThigh = -st * 0.88;
          p.rShin = Math.max(0.15, 0.72 + lf * 0.55);

          p.lShoulder = 1.25; p.lElbow = -0.22; p.lWrist = 0.15;
          p.rShoulder = 1.15; p.rElbow = -0.25; p.rWrist = 0.15;
          break;
        }

        case 'twinParry': {
          this.offsetX = MathU.lerp(this.offsetX, -14 * this.facing, dt * 10);
          p.hipY = 8;
          p.squashX = 1.08; p.squashY = 0.93;
          p.torsoLean = -0.06;
          p.lThigh = -0.55; p.lShin = 0.7;
          p.rThigh = 0.58; p.rShin = 0.66;

          p.lShoulder = -0.95; p.lElbow = -1.1; p.lWrist = 0.35;
          p.rShoulder = -0.75; p.rElbow = -1.35; p.rWrist = -0.4;

          this.fireOnce('parryBurst', () => {
            const px = this.homeX + this.offsetX + this.facing * 44;
            const py = groundY - 82;
            this.vfx.spawnSparks(px, py, 20, '#f5d26b', 1.25, true);
            this.vfx.triggerShake(0.12, 6);
            this.vfx.triggerHitStop(0.05);
          });

          if (t > 1.3) this.setAction('idle');
          break;
        }

        case 'combo4': {
          const dur = 1.55;
          const prog = Math.min(1, t / dur);
          const wx = this.homeX + this.offsetX;
          const wy = groundY - 76;

          if (prog < 0.24) {
            const k = prog / 0.24;
            this.offsetX = 32 * this.facing * MathU.easeOutCubic(k);
            p.torsoLean = 0.36;
            p.rShoulder = MathU.lerp(-1.55, 0.78, k);
            p.rElbow = -0.22; p.rWrist = 0.2;
            this.fireOnce('c1', () => {
              this.vfx.addSlashArc(wx + this.facing * 28, wy, 72, -1.1, 0.85, '#e2e8f0', 18);
              this.vfx.spawnSparks(wx + this.facing * 52, wy + 4, 4, '#ffffff', 0.85, false);
            });
          } else if (prog < 0.48) {
            const k = (prog - 0.24) / 0.24;
            this.offsetX = (32 + 34 * k) * this.facing;
            p.torsoLean = 0.16;
            p.lShoulder = MathU.lerp(0.9, -1.35, k);
            p.lElbow = -0.25; p.lWrist = 0.1;
            this.fireOnce('c2', () => {
              this.vfx.addSlashArc(wx + this.facing * 32, wy - 4, 76, 0.85, -1.2, '#cbd5e1', 18);
              this.vfx.spawnSparks(wx + this.facing * 54, wy - 10, 4, '#ffffff', 0.9, false);
            });
          } else if (prog < 0.72) {
            const k = (prog - 0.48) / 0.24;
            this.offsetX = (66 + 34 * k) * this.facing;
            p.torsoLean = 0.46;
            p.rShoulder = MathU.lerp(0.85, -1.15, k);
            p.lShoulder = MathU.lerp(-1.2, 0.55, k);
            this.fireOnce('c3', () => {
              this.vfx.addSlashArc(wx + this.facing * 36, wy, 82, -0.45, 0.55, '#e2e8f0', 20);
              this.vfx.spawnSparks(wx + this.facing * 60, wy, 5, '#ffffff', 0.95, false);
            });
          } else {
            const k = (prog - 0.72) / 0.28;
            if (k < 0.45) {
              const s = k / 0.45;
              this.offsetX = (100 + 24 * s) * this.facing;
              p.torsoLean = 0.52;
              p.squashX = 1.12; p.squashY = 0.89;
              p.rShoulder = 0.42; p.rElbow = -0.25;
              p.lShoulder = 0.35; p.lElbow = -0.25;
              this.fireOnce('c4', () => {
                this.vfx.addSlashArc(wx + this.facing * 38, wy - 4, 88, -1.25, 1.15, '#f8fafc', 22);
                this.vfx.spawnSparks(wx + this.facing * 64, wy, 7, '#ffffff', 1.05, true);
              });
            } else {
              const rec = (k - 0.45) / 0.55;
              this.offsetX = MathU.lerp(124 * this.facing, 0, MathU.easeInOutCubic(rec));
              p.torsoLean = 0.08;
            }
          }
          if (prog >= 1) this.setAction('idle');
          break;
        }

        case 'omniSpinCombo': {
          // Upgraded 5-Angle 360° Z-Depth Rotating Sword Dance (Tilted 3D Slash Planes + Dynamic Footwork!)
          const dur = 1.55;
          const prog = Math.min(1, t / dur);
          const wx = this.homeX + this.offsetX;
          const wy = groundY - 54;
          p.spinAngle = 0;

          if (prog < 0.20) {
            // Angle 1: Low Crouched 3D Vortex -> Sweeping Ankle/Shin Cut
            const k = prog / 0.20;
            this.isYawSpinning = true;
            this.yaw = MathU.easeOutCubic(k) * Math.PI;
            this.spinIntensity = 0.65 * Math.sin(k * Math.PI);
            this.spinTilt = 0.24;
            this.spinHeight = 20;
            this.offsetX = MathU.lerp(0, 18, k) * this.facing;
            p.hipY = 18; p.torsoLean = 0.44; p.squashX = 1.06; p.squashY = 0.94;
            p.lThigh = -0.52; p.lShin = 0.68; p.rThigh = 0.56; p.rShin = 0.62;
            if (k > 0.42) {
              this.fireOnce('os1', () => {
                this.vfx.spawnSparks(wx + this.facing * 48, groundY - 18, 6, '#ffffff', 0.95, false);
                this.vfx.spawnSmoke(wx, groundY - 4, 3, 0.65);
              });
            }
          } else if (prog < 0.40) {
            // Angle 2: Rising Diagonal 3D Spiral -> Steep Upward Uppercut
            const k = (prog - 0.20) / 0.20;
            this.isYawSpinning = true;
            this.yaw = Math.PI + MathU.easeInOutCubic(k) * Math.PI;
            this.spinIntensity = 0.82 * Math.sin(k * Math.PI);
            this.spinTilt = -0.34;
            this.spinHeight = -6;
            this.offsetX = MathU.lerp(18, 28, k) * this.facing;
            this.offsetY = 0;
            p.hipY = MathU.lerp(12, -2, k); p.torsoLean = -0.14; p.squashX = 0.95; p.squashY = 1.06;
            p.lThigh = -0.30; p.lShin = 0.26; p.rThigh = 0.36; p.rShin = 0.22;
            if (k > 0.45 && k < 0.65) this.recordAfterImage(0.32);
            if (k > 0.38) {
              this.fireOnce('os2', () => {
                this.vfx.spawnSparks(wx + this.facing * 52, wy - 18, 7, '#facc15', 1.0, false);
              });
            }
          } else if (prog < 0.60) {
            // Angle 3: High Steep Downward Diagonal 3D Cyclone -> Crashing Cleave
            const k = (prog - 0.40) / 0.20;
            this.isYawSpinning = true;
            this.yaw = Math.PI * 2 + MathU.easeInOutCubic(k) * Math.PI;
            this.spinIntensity = 0.90 * Math.sin(k * Math.PI);
            this.spinTilt = 0.36;
            this.spinHeight = -12;
            this.offsetX = MathU.lerp(28, 34, k) * this.facing;
            this.offsetY = 0;
            p.hipY = 8 * k; p.torsoLean = MathU.lerp(-0.14, 0.38, k);
            p.lThigh = -0.36; p.lShin = 0.34; p.rThigh = 0.40; p.rShin = 0.30;
            if (k > 0.40) {
              this.fireOnce('os3', () => {
                this.vfx.spawnSparks(wx + this.facing * 52, groundY - 12, 8, '#ffffff', 1.15, true);
              });
            }
          } else if (prog < 0.80) {
            // Angle 4: Blazing High-Speed Level Twin-Blade 360° Tornado
            const k = (prog - 0.60) / 0.20;
            this.isYawSpinning = true;
            this.yaw = Math.PI * 3 + MathU.easeOutCubic(k) * Math.PI;
            this.spinIntensity = 1.0 * Math.sin(k * Math.PI);
            this.spinTilt = -0.05;
            this.spinHeight = 0;
            this.offsetX = 34 * this.facing;
            this.offsetY = 0;
            p.hipY = 8; p.torsoLean = 0.26; p.squashX = 1.08; p.squashY = 0.93;
            if (k > 0.30 && k < 0.70) this.recordAfterImage(0.36);
            if (k > 0.40) {
              this.fireOnce('os4', () => {
                this.vfx.spawnSparks(wx + this.facing * 54, wy, 9, '#ffffff', 1.15, true);
              });
            }
          } else {
            // Angle 5: Crisp Braking Crossed-Steel Twin Finisher (Proper Scissor Wrist Snap!)
            const k = (prog - 0.80) / 0.20;
            const snap = MathU.easeOutCubic(Math.min(1, k * 1.8));
            this.isYawSpinning = false;
            this.yaw = 0;
            this.spinIntensity = 0;
            this.spinTilt = -0.10;
            this.spinHeight = 0;
            this.offsetY = 0;
            this.offsetX = MathU.lerp(34, 0, MathU.easeInOutCubic(k)) * this.facing;
            p.hipY = MathU.lerp(14, 0, k);
            p.torsoLean = MathU.lerp(0.46, 0.08, k);
            p.rShoulder = MathU.lerp(-2.3, 0.65, snap); p.rElbow = -0.12; p.rWrist = MathU.lerp(-0.4, 1.05, snap);
            p.lShoulder = MathU.lerp(1.0, -2.05, snap); p.lElbow = -0.15; p.lWrist = MathU.lerp(0.8, 0.35, snap);
            this.fireOnce('os5', () => {
              this.vfx.addSlashArc(wx + this.facing * 32, wy - 4, 86, -1.15, 0.95, '#e2e8f0', 12);
              this.vfx.spawnSparks(wx + this.facing * 58, wy, 10, '#ffffff', 1.15, true);
              this.vfx.spawnSmoke(wx + this.facing * 22, groundY - 4, 5, 0.75);
            });
          }
          if (prog >= 1) {
            this.isYawSpinning = false;
            this.yaw = 0;
            this.spinIntensity = 0;
            this.spinTilt = -0.10;
            this.spinHeight = 0;
            this.offsetY = 0;
            this.setAction('idle');
          }
          break;
        }

        case 'twinHorizontal': {
          this.yaw = 0;
          const dur = 0.85;
          const prog = Math.min(1, t / dur);
          const wx = this.homeX + this.offsetX;
          const wy = groundY - 56;
          if (prog < 0.25) {
            const k = prog / 0.25;
            this.offsetX = -14 * this.facing * k;
            p.hipY = 10 * k; p.torsoLean = 0.25 * k;
            p.rShoulder = -1.45; p.rElbow = -0.15; p.rWrist = 1.45;
            p.lShoulder = 0.95; p.lElbow = -0.30; p.lWrist = 0.40;
          } else if (prog < 0.62) {
            const k = (prog - 0.25) / 0.37;
            this.offsetX = MathU.lerp(-14, 44, MathU.easeOutCubic(k)) * this.facing;
            p.hipY = 6; p.torsoLean = 0.45;
            p.rShoulder = MathU.lerp(-1.45, 0.85, MathU.easeOutCubic(k)); p.rElbow = -0.12; p.rWrist = MathU.lerp(1.45, 0.45, k);
            p.lShoulder = MathU.lerp(0.95, -1.45, MathU.easeOutCubic(k)); p.lElbow = -0.12; p.lWrist = MathU.lerp(0.40, 1.45, k);
            this.fireOnce('horizCut', () => {
              this.vfx.spawnSmoke(this.homeX, groundY - 4, 3, 0.6);
              this.vfx.addSlashArc(wx + this.facing * 32, wy - 2, 76, -0.52, 0.44, '#e2e8f0', 12);
            });
          } else {
            const k = (prog - 0.62) / 0.38;
            this.offsetX = MathU.lerp(44, 0, MathU.easeInOutCubic(k)) * this.facing;
            p.hipY = 0; p.torsoLean = 0.08;
          }
          if (prog >= 1) this.setAction('idle');
          break;
        }

        case 'risingUppercut': {
          // Exact Small-Ninja Rising Uppercut (Deep Crouch Coil -> Leaping Upward Twin Slash!)
          this.yaw = 0;
          const dur = 0.95;
          const prog = Math.min(1, t / dur);
          const wx = this.homeX + this.offsetX;
          const wy = groundY - 56;
          if (prog < 0.26) {
            const k = prog / 0.26;
            p.hipY = 20 * k;
            p.squashX = 1 + 0.14 * k; p.squashY = 1 - 0.14 * k;
            p.torsoLean = 0.48 * k;
            p.lThigh = -0.68; p.lShin = 1.02; p.rThigh = 0.72; p.rShin = 0.96;
            p.rShoulder = 0.95; p.rElbow = -0.35; p.rWrist = 0.52;
            p.lShoulder = 0.85; p.lElbow = -0.35; p.lWrist = 0.48;
          } else if (prog < 0.68) {
            const k = (prog - 0.26) / 0.42;
            const hop = Math.sin(k * Math.PI);
            this.offsetY = -hop * 52;
            this.offsetX = MathU.lerp(0, 46, MathU.easeOutCubic(k)) * this.facing;
            p.hipY = -6;
            p.squashX = 0.92; p.squashY = 1.1;
            p.torsoLean = -0.18;
            p.rShoulder = MathU.lerp(0.95, -2.25, MathU.easeOutCubic(k)); p.rElbow = -0.15; p.rWrist = 0.65;
            p.lShoulder = MathU.lerp(0.85, -2.05, MathU.easeOutCubic(k)); p.lElbow = -0.2; p.lWrist = 0.55;
            this.fireOnce('upperCut', () => {
              this.vfx.spawnSmoke(wx, groundY - 4, 4, 0.75);
              this.vfx.addSlashArc(wx + this.facing * 32, wy - 18, 82, 0.90, -1.30, '#e2e8f0', 12);
              this.vfx.spawnSparks(wx + this.facing * 50, wy - 20, 7, '#ffffff', 1.05, false);
            });
          } else {
            const k = (prog - 0.68) / 0.32;
            this.offsetY = 0;
            this.offsetX = MathU.lerp(46, 0, MathU.easeInOutCubic(k)) * this.facing;
            p.hipY = k < 0.35 ? 10 : MathU.lerp(10, 0, (k - 0.35) / 0.65);
            this.fireOnce('upperLand', () => this.vfx.spawnSmoke(wx, groundY - 4, 3, 0.65));
          }
          if (prog >= 1) { this.offsetY = 0; this.setAction('idle'); }
          break;
        }

        case 'overheadCleave': {
          // Exact Small-Ninja Leaping Overhead Cleave (Athletic Leap -> Crashing Downward Slam!)
          this.yaw = 0;
          const dur = 1.08;
          const prog = Math.min(1, t / dur);
          const wx = this.homeX + this.offsetX;
          const wy = groundY - 56;
          if (prog < 0.42) {
            const k = prog / 0.42;
            this.offsetY = -Math.sin(k * Math.PI * 0.65) * 68;
            this.offsetX = MathU.lerp(0, 38, k) * this.facing;
            p.torsoLean = -0.22;
            p.lThigh = -0.58; p.lShin = 1.02; p.rThigh = 0.54; p.rShin = 0.92;
            p.rShoulder = -2.45; p.rElbow = -0.3; p.rWrist = -0.35;
            p.lShoulder = -2.35; p.lElbow = -0.35; p.lWrist = -0.35;
          } else if (prog < 0.72) {
            const k = (prog - 0.42) / 0.30;
            this.offsetY = MathU.lerp(-60, 0, Math.min(1, k * 1.6));
            this.offsetX = (38 + 18 * k) * this.facing;
            p.hipY = 16 * k;
            p.squashX = 1.12; p.squashY = 0.88;
            p.torsoLean = 0.54;
            p.rShoulder = MathU.lerp(-2.45, 0.78, MathU.easeOutCubic(k)); p.rElbow = -0.12; p.rWrist = MathU.lerp(-0.35, 0.95, k);
            p.lShoulder = MathU.lerp(-2.35, 0.72, MathU.easeOutCubic(k)); p.lElbow = -0.15; p.lWrist = MathU.lerp(-0.35, 0.90, k);
            if (k > 0.35) {
              this.fireOnce('cleaveSlam', () => {
                this.vfx.addSlashArc(wx + this.facing * 32, wy - 6, 86, -1.40, 0.90, '#e2e8f0', 13);
                this.vfx.spawnSmoke(wx + this.facing * 42, groundY - 4, 6, 0.9);
                this.vfx.spawnSparks(wx + this.facing * 52, groundY - 10, 8, '#ffffff', 1.15, true);
              });
            }
          } else {
            const k = (prog - 0.72) / 0.28;
            this.offsetY = 0;
            this.offsetX = MathU.lerp(56, 0, MathU.easeInOutCubic(k)) * this.facing;
            p.hipY = 0; p.torsoLean = 0.08;
            p.lThigh = -0.24; p.lShin = 0.22; p.rThigh = 0.26; p.rShin = 0.20;
          }
          if (prog >= 1) { this.offsetY = 0; this.setAction('idle'); }
          break;
        }

        case 'piercingThrust': {
          this.yaw = 0;
          const dur = 0.90;
          const prog = Math.min(1, t / dur);
          const wx = this.homeX + this.offsetX;
          const wy = groundY - 56;
          if (prog < 0.25) {
            const k = prog / 0.25;
            this.offsetX = -18 * this.facing * k;
            p.hipY = 12 * k; p.torsoLean = 0.26 * k;
            p.lThigh = -0.34; p.lShin = 0.36; p.rThigh = 0.38; p.rShin = 0.32;
            // Coiled fencing draw-back (right blade level at hip, left blade guarding back)
            p.rShoulder = 0.85; p.rElbow = -1.35; p.rWrist = 0.55;
            p.lShoulder = 0.95; p.lElbow = -0.55; p.lWrist = 0.25;
          } else if (prog < 0.62) {
            const k = (prog - 0.25) / 0.37;
            this.offsetX = MathU.lerp(-18, 48, MathU.easeOutCubic(k)) * this.facing;
            p.hipY = 8; p.torsoLean = 0.46; p.squashX = 1.08; p.squashY = 0.94;
            // Crisp grounded fencing lunge with blade pointing DEAD-STRAIGHT horizontally forward!
            p.lThigh = -0.46; p.lShin = 0.26; p.rThigh = 0.50; p.rShin = 0.42;
            p.rShoulder = -1.46; p.rElbow = -0.05; p.rWrist = 1.48;
            p.lShoulder = 0.95; p.lElbow = -0.35; p.lWrist = 0.30;
            if (k < 0.35) this.recordAfterImage(0.35);
            this.fireOnce('thrustHit', () => {
              this.vfx.addSlashLine(wx - this.facing * 8, wy, wx + this.facing * 92, wy, '#cbd5e1');
              this.vfx.spawnSparks(wx + this.facing * 64, wy, 7, '#ffffff', 1.05, true);
              this.vfx.spawnSmoke(wx - this.facing * 10, groundY - 4, 4, 0.7);
            });
          } else {
            const k = (prog - 0.62) / 0.38;
            this.offsetX = MathU.lerp(48, 0, MathU.easeInOutCubic(k)) * this.facing;
            p.hipY = 0; p.torsoLean = 0.08;
            p.lThigh = -0.24; p.lShin = 0.22; p.rThigh = 0.26; p.rShin = 0.20;
          }
          if (prog >= 1) this.setAction('idle');
          break;
        }

        case 'zDepthSpin': {
          // Upgraded 720° High-Velocity Twin-Cyclone (Deep Coil -> Sweeping Tilted 3D Double Spin -> Braking Strike!)
          const dur = 1.15;
          const prog = Math.min(1, t / dur);
          const wx = this.homeX + this.offsetX;
          const wy = groundY - 56;
          this.isYawSpinning = true;
          this.offsetY = 0;
          if (prog < 0.16) {
            const k = prog / 0.16;
            this.yaw = MathU.lerp(0, -0.58, MathU.easeOutCubic(k));
            this.spinIntensity = 0;
            this.spinTilt = 0.18 * k;
            this.spinHeight = 8 * k;
            this.offsetX = -14 * this.facing * k;
            p.hipY = 14 * k; p.torsoLean = 0.30 * k;
            p.squashX = 1 + 0.10 * k; p.squashY = 1 - 0.10 * k;
            p.lThigh = -0.44; p.lShin = 0.56; p.rThigh = 0.48; p.rShin = 0.52;
            this.fireOnce('zdCoil', () => this.vfx.spawnSmoke(wx, groundY - 4, 4, 0.75));
          } else if (prog < 0.80) {
            const k = (prog - 0.16) / 0.64;
            const eased = MathU.easeInOutCubic(k);
            this.yaw = -0.58 + eased * (Math.PI * 4 + 0.58);
            this.spinIntensity = Math.min(1, Math.sin(k * Math.PI) * 1.18);
            // Dynamic sweeping tilt: carves diagonal up-to-down 3D cyclone!
            this.spinTilt = -0.26 + Math.sin(k * Math.PI * 2) * 0.24;
            this.spinHeight = Math.cos(k * Math.PI * 2) * 8;
            this.offsetX = MathU.lerp(-14, 36, MathU.easeOutCubic(k)) * this.facing;
            p.hipY = 7; p.torsoLean = 0.22; p.squashX = 1.07; p.squashY = 0.94;
            p.lThigh = -0.34; p.lShin = 0.36; p.rThigh = 0.38; p.rShin = 0.34;
            if (k > 0.20 && k < 0.78 && Math.random() > 0.62) this.recordAfterImage(0.32);
            if (k > 0.30) {
              this.fireOnce('zdHit1', () => {
                this.vfx.spawnSparks(wx + this.facing * 50, wy - 4, 8, '#facc15', 1.1, true);
              });
            }
            if (k > 0.68) {
              this.fireOnce('zdHit2', () => {
                this.vfx.spawnSparks(wx + this.facing * 56, wy, 10, '#ffffff', 1.2, true);
              });
            }
          } else {
            const k = (prog - 0.80) / 0.20;
            this.yaw = 0; this.spinIntensity = 0; this.isYawSpinning = false;
            this.spinTilt = -0.10; this.spinHeight = 0;
            this.offsetX = MathU.lerp(36, 0, MathU.easeInOutCubic(k)) * this.facing;
            p.hipY = MathU.lerp(12, 0, k); p.torsoLean = MathU.lerp(0.34, 0.08, k);
            p.rShoulder = MathU.lerp(0.55, 0.52, k); p.rElbow = -1.4; p.rWrist = 0.52;
            p.lShoulder = MathU.lerp(-0.85, -0.78, k); p.lElbow = -0.35; p.lWrist = 0.48;
            p.lThigh = -0.28; p.lShin = 0.28; p.rThigh = 0.32; p.rShin = 0.26;
            this.fireOnce('zdBrake', () => this.vfx.spawnSmoke(wx + this.facing * 12, groundY - 4, 5, 0.8));
          }
          if (prog >= 1) {
            this.yaw = 0; this.isYawSpinning = false; this.spinIntensity = 0;
            this.spinTilt = -0.10; this.spinHeight = 0; this.offsetY = 0;
            this.setAction('idle');
          }
          break;
        }

        case 'kenjutsuCombo5': {
          const dur = 2.15;
          const prog = Math.min(1, t / dur);
          const wx = this.homeX + this.offsetX;
          const wy = groundY - 56;
          this.offsetY = 0;
          p.lThigh = -0.28; p.lShin = 0.24; p.rThigh = 0.32; p.rShin = 0.24;
          if (prog < 0.18) {
            this.yaw = 0; this.isYawSpinning = false; this.spinIntensity = 0;
            const k = prog / 0.18;
            this.offsetX = 18 * this.facing * MathU.easeOutCubic(k);
            p.torsoLean = 0.30; p.rShoulder = MathU.lerp(-1.55, 0.72, k); p.rElbow = -0.2;
            this.fireOnce('k1', () => this.vfx.addSlashArc(wx + this.facing * 28, wy, 74, -1.10, 0.80, '#cbd5e1', 11));
          } else if (prog < 0.36) {
            this.yaw = 0;
            const k = (prog - 0.18) / 0.18;
            this.offsetX = (18 + 14 * k) * this.facing;
            p.torsoLean = 0.18; p.lShoulder = MathU.lerp(0.95, -1.35, k); p.lElbow = -0.22;
          } else if (prog < 0.54) {
            this.yaw = 0;
            const k = (prog - 0.36) / 0.18;
            this.offsetX = (32 + 12 * k) * this.facing;
            p.hipY = 4; p.torsoLean = -0.06; p.rShoulder = MathU.lerp(0.9, -2.15, k); p.rElbow = -0.18;
            this.fireOnce('k3', () => this.vfx.addSlashArc(wx + this.facing * 32, wy - 14, 80, 0.85, -1.25, '#e2e8f0', 12));
          } else if (prog < 0.78) {
            const k = (prog - 0.54) / 0.24;
            this.isYawSpinning = true;
            this.yaw = MathU.easeInOutCubic(k) * Math.PI * 2;
            this.spinIntensity = Math.sin(k * Math.PI);
            this.offsetX = (44 + 10 * k) * this.facing;
            p.hipY = 5; p.torsoLean = 0.14;
          } else {
            const k = (prog - 0.78) / 0.22;
            this.yaw = 0; this.isYawSpinning = false; this.spinIntensity = 0;
            this.offsetX = MathU.lerp(54, 0, MathU.easeInOutCubic(k)) * this.facing;
            p.hipY = MathU.lerp(8, 0, k); p.torsoLean = 0.08;
          }
          if (prog >= 1) { this.yaw = 0; this.isYawSpinning = false; this.spinIntensity = 0; this.offsetY = 0; this.setAction('idle'); }
          break;
        }

        case 'zSpinFlurry': {
          // Signature 360° Z-Direction Multiple Sword Shot (2 quick cuts -> 720° 3D Z-Depth Yaw-Spin -> finisher!)
          const dur = 1.45;
          const prog = Math.min(1, t / dur);
          const wx = this.homeX + this.offsetX;
          const wy = groundY - 54;
          p.spinAngle = 0;

          if (prog < 0.16) {
            const k = prog / 0.16;
            this.isYawSpinning = true;
            this.yaw = MathU.lerp(0, -0.45, MathU.easeOutCubic(k));
            this.spinIntensity = 0;
            this.offsetX = -10 * this.facing * k;
            p.hipY = 14 * k;
            p.torsoLean = 0.22 * k;
            p.rShoulder = -1.45; p.lShoulder = 0.75;
            this.fireOnce('zsDust', () => this.vfx.spawnSmoke(wx, groundY - 4, 4, 0.7));
          } else if (prog < 0.40) {
            const k = (prog - 0.16) / 0.24;
            this.isYawSpinning = false;
            this.yaw = 0;
            this.spinIntensity = 0;
            this.offsetX = MathU.lerp(-10, 18, k) * this.facing;
            p.hipY = 8;
            p.torsoLean = 0.32;
            p.rShoulder = MathU.lerp(-1.55, 0.85, k);
            p.lShoulder = MathU.lerp(0.85, -1.35, k);
            this.fireOnce('zsCut1', () => {
              this.vfx.addSlashArc(wx + this.facing * 26, wy - 6, 76, -1.10, 0.80, '#cbd5e1', 11);
              this.vfx.spawnSparks(wx + this.facing * 52, wy - 4, 6, '#ffffff', 1.0, false);
            });
            if (k > 0.55) {
              this.fireOnce('zsCut2', () => {
                this.vfx.spawnSparks(wx + this.facing * 54, wy + 2, 6, '#ffffff', 1.0, false);
              });
            }
          } else if (prog < 0.84) {
            // True 360° x 2 (720°) 3D Z-Depth Yaw-Spin Multiple Sword Flurry (stays in front of Kael!)
            const k = (prog - 0.40) / 0.44;
            const eased = MathU.easeInOutCubic(k);
            this.isYawSpinning = true;
            this.yaw = -0.35 + eased * (Math.PI * 4 + 0.35);
            this.spinIntensity = Math.sin(k * Math.PI);
            this.offsetX = MathU.lerp(18, 26, Math.sin(k * Math.PI)) * this.facing;
            p.hipY = 6;
            p.torsoLean = 0.18;
            p.rShoulder = 0.25; p.rElbow = -0.15;
            p.lShoulder = -0.25; p.lElbow = -0.15;
            if (k > 0.25) {
              this.fireOnce('zsSpin1', () => {
                this.vfx.spawnSparks(wx + this.facing * 48, wy, 8, '#ffffff', 1.15, true);
              });
            }
            if (k > 0.65) {
              this.fireOnce('zsSpin2', () => {
                this.vfx.spawnSparks(wx + this.facing * 52, wy - 4, 10, '#ffffff', 1.2, true);
              });
            }
          } else {
            const k = (prog - 0.84) / 0.16;
            this.isYawSpinning = false;
            this.yaw = 0;
            this.spinIntensity = 0;
            this.offsetX = MathU.lerp(24, 0, k) * this.facing;
            p.hipY = MathU.lerp(10, 0, k);
            p.torsoLean = MathU.lerp(0.28, 0.08, k);
          }
          if (prog >= 1) {
            this.isYawSpinning = false;
            this.yaw = 0;
            this.spinIntensity = 0;
            this.setAction('idle');
          }
          break;
        }

        case 'overheadSlam': {
          // Angle 1: High Overhead Vertical Downward Samurai Cleave (wind-up high -> crashing vertical slash!)
          const dur = 0.88;
          const prog = Math.min(1, t / dur);
          const wx = this.homeX + this.offsetX;
          const wy = groundY - 56;
          p.spinAngle = 0;
          if (prog < 0.36) {
            const k = prog / 0.36;
            this.offsetX = -10 * this.facing * k;
            p.hipY = -6 * k;
            p.torsoLean = -0.22 * k;
            p.rShoulder = MathU.lerp(-0.4, -2.55, k); p.rElbow = -0.35;
            p.lShoulder = MathU.lerp(0.4, -2.25, k); p.lElbow = -0.45;
            p.lThigh = -0.38; p.rThigh = 0.52;
          } else if (prog < 0.68) {
            const k = (prog - 0.36) / 0.32;
            this.offsetX = MathU.lerp(-10, 36, MathU.easeOutCubic(k)) * this.facing;
            p.hipY = 12 * k;
            p.torsoLean = MathU.lerp(-0.22, 0.48, k);
            p.rShoulder = MathU.lerp(-2.55, 0.95, k); p.rElbow = -0.15;
            p.lShoulder = MathU.lerp(-2.25, 0.72, k); p.lElbow = -0.22;
            p.lThigh = -0.58; p.lShin = 0.65; p.rThigh = 0.64; p.rShin = 0.52;
            this.fireOnce('ovSlash', () => {
              // Steep vertical overhead arc!
              this.vfx.addSlashArc(wx + this.facing * 26, wy - 14, 84, -1.65, 0.55, '#f8fafc', 22);
              this.vfx.spawnSparks(wx + this.facing * 54, groundY - 10, 8, '#ffffff', 1.1, true);
              this.vfx.spawnSmoke(wx + this.facing * 42, groundY - 4, 4, 0.7);
            });
          } else {
            const k = (prog - 0.68) / 0.32;
            this.offsetX = MathU.lerp(36, 0, k) * this.facing;
            p.hipY = MathU.lerp(12, 0, k);
            p.torsoLean = MathU.lerp(0.48, 0.08, k);
          }
          if (prog >= 1) this.setAction('idle');
          break;
        }

        case 'lowSweep': {
          // Angle 2: Low Crouching Diagonal Ankle/Shin Sweep -> Rising Cross Uppercut!
          const dur = 1.02;
          const prog = Math.min(1, t / dur);
          const wx = this.homeX + this.offsetX;
          const wy = groundY - 44;
          p.spinAngle = 0;
          if (prog < 0.44) {
            const k = prog / 0.44;
            this.offsetX = MathU.lerp(0, 34, MathU.easeOutCubic(k)) * this.facing;
            p.hipY = 20;
            p.torsoLean = 0.52;
            p.lThigh = -0.78; p.lShin = 1.05; p.rThigh = 0.72; p.rShin = 0.85;
            p.rShoulder = MathU.lerp(1.25, -0.35, k); p.rElbow = -0.12;
            p.lShoulder = 0.95; p.lElbow = -0.55;
            if (k > 0.48) {
              this.fireOnce('ls1', () => {
                // Low sweeping arc near ground!
                this.vfx.addSlashArc(wx + this.facing * 32, groundY - 18, 76, 0.25, 1.55, '#cbd5e1', 18);
                this.vfx.spawnSparks(wx + this.facing * 52, groundY - 14, 5, '#ffffff', 0.95, false);
              });
            }
          } else if (prog < 0.80) {
            const k = (prog - 0.44) / 0.36;
            this.offsetX = MathU.lerp(34, 48, k) * this.facing;
            p.hipY = MathU.lerp(20, -4, k);
            p.torsoLean = MathU.lerp(0.52, -0.16, k);
            p.lShoulder = MathU.lerp(1.15, -2.05, k); p.lElbow = -0.18;
            p.rShoulder = 0.55; p.rElbow = -0.35;
            if (k > 0.32) {
              this.fireOnce('ls2', () => {
                // Sharp upward rising diagonal slash!
                this.vfx.addSlashArc(wx + this.facing * 30, wy - 12, 80, 1.05, -1.25, '#f8fafc', 20);
                this.vfx.spawnSparks(wx + this.facing * 56, wy - 24, 6, '#ffffff', 1.0, true);
              });
            }
          } else {
            const k = (prog - 0.80) / 0.20;
            this.offsetX = MathU.lerp(48, 0, k) * this.facing;
            p.hipY = 0; p.torsoLean = 0.08;
          }
          if (prog >= 1) this.setAction('idle');
          break;
        }

        case 'whirlwind': {
          // Grounded 2D Side-View Cross-Slash Barrage (ZERO Z-spin or cartwheel!)
          const dur = 1.15;
          const prog = Math.min(1, t / dur);
          this.offsetY = 0;
          this.offsetX = Math.sin(prog * Math.PI) * 28 * this.facing;
          p.spinAngle = 0;
          p.hipY = 6;
          p.torsoLean = 0.30;
          p.lThigh = -0.45; p.lShin = 0.48;
          p.rThigh = 0.48; p.rShin = 0.44;
          const cyc = prog * Math.PI * 6;
          p.rShoulder = Math.sin(cyc) * 1.15 - 0.2;
          p.lShoulder = -Math.sin(cyc) * 1.15 - 0.2;
          p.rElbow = -0.25; p.lElbow = -0.25;

          if (prog > 0.12 && prog < 0.86 && Math.random() > 0.58) {
            const wx = this.homeX + this.offsetX;
            const wy = groundY - 48;
            const a0 = -1.1 + (Math.random() - 0.5) * 0.6;
            this.vfx.addSlashArc(wx + this.facing * 28, wy, 76, a0, a0 + 2.0, '#e2e8f0', 16);
          }
          if (prog >= 1) {
            this.offsetY = 0;

            if (step === 0) {
              // Hit 1: Iaido Quick-Draw Horizontal Flash (razor-level horizontal slash across chest!)
              this.offsetX = MathU.lerp(-6, 20, snap) * this.facing;
              p.hipY = 12; p.torsoLean = 0.40; p.headTilt = -0.15;
              p.lThigh = -0.44; p.lShin = 0.50; p.rThigh = 0.48; p.rShin = 0.46;
              p.rShoulder = MathU.lerp(0.95, -1.45, snap); p.rElbow = -0.08; p.rWrist = MathU.lerp(0.35, 1.48, snap);
              p.lShoulder = 0.90; p.lElbow = -0.55; p.lWrist = 0.35;
              if (localK > 0.25) {
                this.fireOnce('rms1', () => {
                  this.vfx.addSlashLine(wx - this.facing * 10, wy - 2, wx + this.facing * 86, wy - 2, '#f8fafc');
                  this.vfx.addSlashArc(wx + this.facing * 28, wy, 76, -0.48, 0.48, '#e2e8f0', 17);
                  this.vfx.spawnSparks(wx + this.facing * 52, wy, 5, '#ffffff', 0.95, false);
                });
              }
            } else if (step === 1) {
              // Hit 2: Backhand Rising Flick (snaps upright, left blade whips diagonally upward!)
              this.offsetX = MathU.lerp(20, 26, snap) * this.facing;
              p.hipY = MathU.lerp(12, 0, snap); p.torsoLean = -0.14; p.headTilt = 0.06;
              p.lThigh = -0.28; p.lShin = 0.26; p.rThigh = 0.34; p.rShin = 0.24;
              p.lShoulder = MathU.lerp(1.05, -2.35, snap); p.lElbow = -0.14; p.lWrist = MathU.lerp(0.80, 1.25, snap);
              p.rShoulder = 0.85; p.rElbow = -0.40; p.rWrist = 0.30;
              if (localK > 0.24) {
                this.fireOnce('rms2', () => {
                  this.vfx.addSlashArc(wx + this.facing * 28, wy - 12, 80, 1.0, -1.35, '#f8fafc', 18);
                  this.vfx.spawnSparks(wx + this.facing * 54, wy - 16, 6, '#ffffff', 1.0, false);
                });
              }
            } else if (step === 2) {
              // Hit 3: Low Kneeling Twin-Scissor (drops low, both blades scissor at knee/shin height!)
              this.offsetX = MathU.lerp(26, 34, snap) * this.facing;
              p.hipY = 20; p.torsoLean = 0.54; p.headTilt = -0.24;
              p.squashX = 1.09; p.squashY = 0.91;
              p.lThigh = -0.62; p.lShin = 0.86; p.rThigh = 0.62; p.rShin = 0.78;
              p.rShoulder = MathU.lerp(1.10, -0.45, snap); p.rElbow = -0.15; p.rWrist = MathU.lerp(0.85, 1.30, snap);
              p.lShoulder = MathU.lerp(-0.55, 0.95, snap); p.lElbow = -0.18; p.lWrist = MathU.lerp(1.25, 0.55, snap);
              if (localK > 0.26) {
                this.fireOnce('rms3', () => {
                  this.vfx.addSlashArc(wx + this.facing * 28, groundY - 22, 78, 0.22, 1.55, '#cbd5e1', 18);
                  this.vfx.addSlashArc(wx + this.facing * 30, groundY - 16, 72, 1.40, 0.15, '#ffffff', 14);
                  this.vfx.spawnSparks(wx + this.facing * 52, groundY - 18, 6, '#facc15', 1.0, false);
                  this.vfx.spawnSmoke(wx + this.facing * 10, groundY - 4, 3, 0.65);
                });
              }
            } else if (step === 3) {
              // Hit 4: Agile Micro-Hop Downward Overhead Chop (springs slightly off ground -> steep chop!)
              this.offsetY = -Math.sin(localK * Math.PI) * 24;
              this.offsetX = MathU.lerp(34, 38, snap) * this.facing;
              p.hipY = 2; p.torsoLean = MathU.lerp(-0.14, 0.40, snap); p.headTilt = -0.10;
              p.lThigh = -0.42; p.lShin = 0.56; p.rThigh = 0.44; p.rShin = 0.48;
              p.rShoulder = MathU.lerp(-2.55, 0.55, snap); p.rElbow = -0.12; p.rWrist = MathU.lerp(-0.45, 0.98, snap);
              p.lShoulder = -1.85; p.lElbow = -0.35; p.lWrist = 0.40;
              if (localK > 0.30) {
                this.fireOnce('rms4', () => {
                  this.vfx.addSlashArc(wx + this.facing * 30, wy - 14, 84, -1.60, 0.65, '#f8fafc', 20);
                  this.vfx.spawnSparks(wx + this.facing * 56, wy - 6, 7, '#ffffff', 1.05, false);
                });
              }
            } else if (step === 4) {
              // Hit 5: Lightning Horizontal Piercing Lunge (TRUE level horizontal blade — NOT lifted up!)
              this.offsetX = MathU.lerp(38, 48, snap) * this.facing;
              p.hipY = 9; p.torsoLean = 0.48; p.headTilt = -0.18;
              p.squashX = 1.08; p.squashY = 0.93;
              p.lThigh = -0.50; p.lShin = 0.28; p.rThigh = 0.52; p.rShin = 0.44;
              // Right arm straight forward + wrist aligned so blade points DEAD-STRAIGHT horizontally!
              p.rShoulder = -1.48; p.rElbow = -0.04; p.rWrist = 1.48;
              p.lShoulder = 0.98; p.lElbow = -0.35; p.lWrist = 0.30;
              if (localK < 0.45) this.recordAfterImage(0.32);
              if (localK > 0.20) {
                this.fireOnce('rms5', () => {
                  this.vfx.addSlashLine(wx - this.facing * 6, wy - 5, wx + this.facing * 94, wy - 5, '#e2e8f0');
                  this.vfx.addSlashLine(wx, wy + 5, wx + this.facing * 86, wy + 5, '#ffffff');
                  this.vfx.spawnSparks(wx + this.facing * 66, wy, 7, '#ffffff', 1.1, true);
                });
              }
            } else {
              // Hit 6: Razor Horizontal Twin-Scissor Flash Finisher (clean horizontal cross-cut — NEVER lifts both swords up!)
              const s = MathU.easeOutCubic(Math.min(1, localK * 1.4));
              this.offsetX = MathU.lerp(48, 30, s) * this.facing;
              p.hipY = MathU.lerp(9, 14, s); p.torsoLean = 0.46;
              p.squashX = 1.08; p.squashY = 0.92;
              p.lThigh = -0.48; p.lShin = 0.54; p.rThigh = 0.52; p.rShin = 0.48;
              // Right sweeps forward-to-back horizontally, left sweeps back-to-forward horizontally!
              p.rShoulder = MathU.lerp(-1.48, 0.92, s); p.rElbow = -0.10; p.rWrist = MathU.lerp(1.48, 0.40, s);
              p.lShoulder = MathU.lerp(0.98, -1.48, s); p.lElbow = -0.10; p.lWrist = MathU.lerp(0.35, 1.48, s);
              if (s < 0.45) this.recordAfterImage(0.38);
              this.fireOnce('rms6', () => {
                this.vfx.addSlashArc(wx + this.facing * 36, wy - 4, 88, -0.65, 0.70, '#f8fafc', 22);
                this.vfx.addSlashArc(wx + this.facing * 32, wy + 6, 84, 0.70, -0.65, '#facc15', 16);
                this.vfx.spawnSparks(wx + this.facing * 64, wy, 12, '#facc15', 1.25, true);
                this.vfx.spawnSmoke(wx + this.facing * 26, groundY - 4, 5, 0.8);
              });
            }
            if (prog >= 1) { this.offsetY = 0; this.setAction('idle'); }
            break;
          }
          break;
        }

        case 'twinFlurry': {
          // PRIMARY SHOT 1: "Shadow Fang 5-Hit Kenjutsu" — 5 Distinct Full-Body Dual-Blade Variations!
          this.yaw = 0; this.isYawSpinning = false; this.spinIntensity = 0;
          const dur = 1.55;
          const prog = Math.min(1, t / dur);
          const wx = this.homeX + this.offsetX;
          const wy = groundY - 56;
          const step = Math.min(4, Math.floor(prog * 5));
          const localK = Math.min(1, (prog * 5) - step);
          const snap = MathU.easeOutCubic(Math.min(1, localK * 1.45));

          this.offsetY = 0;

          if (step === 0) {
            // Variation 1: Low Crouched Dash-In Ankle Sweep (deep shinobi crouch + sweeping low blade!)
            this.offsetX = MathU.lerp(-8, 22, snap) * this.facing;
            p.hipY = 18; p.torsoLean = 0.50; p.headTilt = -0.22;
            p.squashX = 1.07; p.squashY = 0.93;
            p.lThigh = -0.56; p.lShin = 0.78; p.rThigh = 0.58; p.rShin = 0.68;
            // Right blade sweeps low from back-down -> forward-down; left blade tucked guard behind back
            p.rShoulder = MathU.lerp(1.05, -0.55, snap); p.rElbow = -0.18; p.rWrist = MathU.lerp(0.85, 1.35, snap);
            p.lShoulder = 0.98; p.lElbow = -0.45; p.lWrist = 0.25;
            if (localK > 0.28) {
              this.fireOnce('tf1', () => {
                this.vfx.addSlashArc(wx + this.facing * 26, groundY - 20, 76, 0.20, 1.50, '#cbd5e1', 18);
                this.vfx.spawnSparks(wx + this.facing * 50, groundY - 16, 5, '#ffffff', 0.95, false);
                this.vfx.spawnSmoke(wx - this.facing * 6, groundY - 4, 3, 0.65);
              });
            }
          } else if (step === 1) {
            // Variation 2: Rising Reverse-Grip Uppercut (springs up from crouch, left wakizashi rips skyward!)
            this.offsetX = MathU.lerp(22, 28, snap) * this.facing;
            p.hipY = MathU.lerp(16, -2, snap); p.torsoLean = MathU.lerp(0.32, -0.20, snap); p.headTilt = 0.08;
            p.squashX = 0.94; p.squashY = 1.06;
            p.lThigh = -0.28; p.lShin = 0.26; p.rThigh = 0.34; p.rShin = 0.24;
            // Left arm whips from low-back -> high-up; right arm trails back for counterbalance
            p.lShoulder = MathU.lerp(0.95, -2.42, snap); p.lElbow = -0.14; p.lWrist = MathU.lerp(0.85, 1.25, snap);
            p.rShoulder = 0.88; p.rElbow = -0.32; p.rWrist = 0.40;
            if (localK > 0.25) {
              this.fireOnce('tf2', () => {
                this.vfx.addSlashArc(wx + this.facing * 28, wy - 12, 82, 1.05, -1.35, '#f8fafc', 19);
                this.vfx.spawnSparks(wx + this.facing * 52, wy - 18, 6, '#facc15', 1.0, false);
              });
            }
          } else if (step === 2) {
            // Variation 3: Heavy Overhead Vertical Samurai Cleave (high wind-up -> crashing downward arc!)
            this.offsetX = MathU.lerp(28, 34, snap) * this.facing;
            p.hipY = MathU.lerp(0, 12, snap); p.torsoLean = MathU.lerp(-0.18, 0.46, snap); p.headTilt = -0.14;
            p.lThigh = -0.44; p.lShin = 0.48; p.rThigh = 0.48; p.rShin = 0.44;
            // Right katana arcs from high behind head (-2.65) -> steep down-forward (+0.45)
            p.rShoulder = MathU.lerp(-2.65, 0.48, snap); p.rElbow = -0.12; p.rWrist = MathU.lerp(-0.45, 0.95, snap);
            p.lShoulder = MathU.lerp(-1.95, 0.85, snap); p.lElbow = -0.30; p.lWrist = 0.45;
            if (localK > 0.30) {
              this.fireOnce('tf3', () => {
                this.vfx.addSlashArc(wx + this.facing * 30, wy - 8, 86, -1.60, 0.72, '#f8fafc', 21);
                this.vfx.spawnSparks(wx + this.facing * 56, wy + 6, 7, '#ffffff', 1.05, true);
              });
            }
          } else if (step === 3) {
            // Variation 4: Step-In Horizontal Scissor Cross (blades whip across horizontally at chest level!)
            this.offsetX = MathU.lerp(34, 40, snap) * this.facing;
            p.hipY = 8; p.torsoLean = 0.34; p.headTilt = -0.10;
            p.lThigh = -0.38; p.lShin = 0.38; p.rThigh = 0.42; p.rShin = 0.36;
            // Opposite horizontal whip: right sweeps forward-to-back, left sweeps back-to-forward level!
            p.rShoulder = MathU.lerp(-1.42, 0.95, snap); p.rElbow = -0.12; p.rWrist = MathU.lerp(1.42, 0.35, snap);
            p.lShoulder = MathU.lerp(0.95, -1.42, snap); p.lElbow = -0.10; p.lWrist = MathU.lerp(0.45, 1.42, snap);
            if (localK > 0.24) {
              this.fireOnce('tf4', () => {
                this.vfx.addSlashArc(wx + this.facing * 32, wy - 2, 82, -0.55, 0.60, '#e2e8f0', 19);
                this.vfx.addSlashArc(wx + this.facing * 32, wy + 6, 78, 0.60, -0.55, '#ffffff', 15);
                this.vfx.spawnSparks(wx + this.facing * 58, wy, 6, '#ffffff', 1.0, false);
              });
            }
          } else {
            // Variation 5: Coiled Explosive Twin-Blade X-Finisher (anticipation coil -> snapping X-cut + afterimage!)
            if (localK < 0.24) {
              const c = localK / 0.24;
              this.offsetX = MathU.lerp(40, 24, c) * this.facing;
              p.hipY = 14; p.torsoLean = -0.12; p.squashX = 1.08; p.squashY = 0.92;
              p.rShoulder = -2.45; p.rElbow = -0.35; p.rWrist = -0.35;
              p.lShoulder = 1.05; p.lElbow = -0.35; p.lWrist = 0.75;
            } else {
              const s = MathU.easeOutCubic((localK - 0.24) / 0.76);
              this.offsetX = MathU.lerp(24, 46, s) * this.facing;
              p.hipY = MathU.lerp(14, 6, s); p.torsoLean = 0.48; p.squashX = 1.06; p.squashY = 0.95;
              p.lThigh = -0.50; p.lShin = 0.42; p.rThigh = 0.54; p.rShin = 0.46;
              // Right slashes steeply down-forward while left rips steeply up-forward (true X-cut!)
              p.rShoulder = MathU.lerp(-2.45, 0.62, s); p.rElbow = -0.12; p.rWrist = MathU.lerp(-0.35, 1.05, s);
              p.lShoulder = MathU.lerp(1.05, -2.25, s); p.lElbow = -0.12; p.lWrist = MathU.lerp(0.75, 1.15, s);
              if (s < 0.45) this.recordAfterImage(0.38);
              this.fireOnce('tf5', () => {
                this.vfx.addSlashArc(wx + this.facing * 36, wy - 4, 88, -1.35, 1.05, '#f8fafc', 22);
                this.vfx.addSlashArc(wx + this.facing * 36, wy + 4, 84, 1.25, -1.15, '#facc15', 16);
                this.vfx.spawnSparks(wx + this.facing * 64, wy, 12, '#facc15', 1.25, true);
                this.vfx.spawnSmoke(wx + this.facing * 20, groundY - 4, 4, 0.75);
              });
            }
          }
          if (prog >= 1) this.setAction('idle');
          break;
        }

        case 'rapidMultiSlash': {
          // PRIMARY SHOT 2: "Phantom Blade 6-Hit Storm" — 6 Advanced Varied Dual-Katana Techniques!
          this.yaw = 0; this.isYawSpinning = false; this.spinIntensity = 0;
          const dur = 1.68;
          const prog = Math.min(1, t / dur);
          const wx = this.homeX + this.offsetX;
          const wy = groundY - 56;
          const step = Math.min(5, Math.floor(prog * 6));
          const localK = Math.min(1, (prog * 6) - step);
          const snap = MathU.easeOutCubic(Math.min(1, localK * 1.45));

          this.offsetY = 0;

          if (step === 0) {
            // Hit 1: Iaido Quick-Draw Horizontal Flash (razor-level horizontal slash across chest!)
            this.offsetX = MathU.lerp(-6, 20, snap) * this.facing;
            p.hipY = 12; p.torsoLean = 0.40; p.headTilt = -0.15;
            p.lThigh = -0.44; p.lShin = 0.50; p.rThigh = 0.48; p.rShin = 0.46;
            p.rShoulder = MathU.lerp(0.95, -1.45, snap); p.rElbow = -0.08; p.rWrist = MathU.lerp(0.35, 1.48, snap);
            p.lShoulder = 0.90; p.lElbow = -0.55; p.lWrist = 0.35;
            if (localK > 0.25) {
              this.fireOnce('rms1', () => {
                this.vfx.addSlashLine(wx - this.facing * 10, wy - 2, wx + this.facing * 86, wy - 2, '#f8fafc');
                this.vfx.addSlashArc(wx + this.facing * 28, wy, 76, -0.48, 0.48, '#e2e8f0', 17);
                this.vfx.spawnSparks(wx + this.facing * 52, wy, 5, '#ffffff', 0.95, false);
              });
            }
          } else if (step === 1) {
            // Hit 2: Backhand Rising Flick (snaps upright, left blade whips diagonally upward!)
            this.offsetX = MathU.lerp(20, 26, snap) * this.facing;
            p.hipY = MathU.lerp(12, 0, snap); p.torsoLean = -0.14; p.headTilt = 0.06;
            p.lThigh = -0.28; p.lShin = 0.26; p.rThigh = 0.34; p.rShin = 0.24;
            p.lShoulder = MathU.lerp(1.05, -2.35, snap); p.lElbow = -0.14; p.lWrist = MathU.lerp(0.80, 1.25, snap);
            p.rShoulder = 0.85; p.rElbow = -0.40; p.rWrist = 0.30;
            if (localK > 0.24) {
              this.fireOnce('rms2', () => {
                this.vfx.addSlashArc(wx + this.facing * 28, wy - 12, 80, 1.0, -1.35, '#f8fafc', 18);
                this.vfx.spawnSparks(wx + this.facing * 54, wy - 16, 6, '#ffffff', 1.0, false);
              });
            }
          } else if (step === 2) {
            // Hit 3: Low Kneeling Twin-Scissor (drops low, both blades scissor at knee/shin height!)
            this.offsetX = MathU.lerp(26, 34, snap) * this.facing;
            p.hipY = 20; p.torsoLean = 0.54; p.headTilt = -0.24;
            p.squashX = 1.09; p.squashY = 0.91;
            p.lThigh = -0.62; p.lShin = 0.86; p.rThigh = 0.62; p.rShin = 0.78;
            p.rShoulder = MathU.lerp(1.10, -0.45, snap); p.rElbow = -0.15; p.rWrist = MathU.lerp(0.85, 1.30, snap);
            p.lShoulder = MathU.lerp(-0.55, 0.95, snap); p.lElbow = -0.18; p.lWrist = MathU.lerp(1.25, 0.55, snap);
            if (localK > 0.26) {
              this.fireOnce('rms3', () => {
                this.vfx.addSlashArc(wx + this.facing * 28, groundY - 22, 78, 0.22, 1.55, '#cbd5e1', 18);
                this.vfx.addSlashArc(wx + this.facing * 30, groundY - 16, 72, 1.40, 0.15, '#ffffff', 14);
                this.vfx.spawnSparks(wx + this.facing * 52, groundY - 18, 6, '#facc15', 1.0, false);
                this.vfx.spawnSmoke(wx + this.facing * 10, groundY - 4, 3, 0.65);
              });
            }
          } else if (step === 3) {
            // Hit 4: Agile Micro-Hop Downward Overhead Chop (springs slightly off ground -> steep chop!)
            this.offsetY = -Math.sin(localK * Math.PI) * 24;
            this.offsetX = MathU.lerp(34, 38, snap) * this.facing;
            p.hipY = 2; p.torsoLean = MathU.lerp(-0.14, 0.40, snap); p.headTilt = -0.10;
            p.lThigh = -0.42; p.lShin = 0.56; p.rThigh = 0.44; p.rShin = 0.48;
            p.rShoulder = MathU.lerp(-2.55, 0.55, snap); p.rElbow = -0.12; p.rWrist = MathU.lerp(-0.45, 0.98, snap);
            p.lShoulder = -1.85; p.lElbow = -0.35; p.lWrist = 0.40;
            if (localK > 0.30) {
              this.fireOnce('rms4', () => {
                this.vfx.addSlashArc(wx + this.facing * 30, wy - 14, 84, -1.60, 0.65, '#f8fafc', 20);
                this.vfx.spawnSparks(wx + this.facing * 56, wy - 6, 7, '#ffffff', 1.05, false);
              });
            }
          } else if (step === 4) {
            // Hit 5: Lightning Horizontal Piercing Lunge (TRUE level horizontal blade — NOT lifted up!)
            this.offsetX = MathU.lerp(38, 48, snap) * this.facing;
            p.hipY = 9; p.torsoLean = 0.48; p.headTilt = -0.18;
            p.squashX = 1.08; p.squashY = 0.93;
            p.lThigh = -0.50; p.lShin = 0.28; p.rThigh = 0.52; p.rShin = 0.44;
            // Right arm straight forward + wrist aligned so blade points DEAD-STRAIGHT horizontally!
            p.rShoulder = -1.48; p.rElbow = -0.04; p.rWrist = 1.48;
            p.lShoulder = 0.98; p.lElbow = -0.35; p.lWrist = 0.30;
            if (localK < 0.45) this.recordAfterImage(0.32);
            if (localK > 0.20) {
              this.fireOnce('rms5', () => {
                this.vfx.addSlashLine(wx - this.facing * 6, wy - 5, wx + this.facing * 94, wy - 5, '#e2e8f0');
                this.vfx.addSlashLine(wx, wy + 5, wx + this.facing * 86, wy + 5, '#ffffff');
                this.vfx.spawnSparks(wx + this.facing * 66, wy, 7, '#ffffff', 1.1, true);
              });
            }
          } else {
            // Hit 6: Crashing Twin-Katana Guillotine Finisher (both blades raised high -> slammed down!)
            if (localK < 0.25) {
              const c = localK / 0.25;
              this.offsetX = MathU.lerp(48, 32, c) * this.facing;
              p.hipY = 4; p.torsoLean = -0.20;
              p.rShoulder = -2.65; p.rElbow = -0.25; p.rWrist = -0.45;
              p.lShoulder = -2.45; p.lElbow = -0.30; p.lWrist = -0.40;
            } else {
              const s = MathU.easeOutCubic((localK - 0.25) / 0.75);
              this.offsetX = MathU.lerp(32, 46, s) * this.facing;
              p.hipY = MathU.lerp(4, 15, s); p.torsoLean = MathU.lerp(-0.20, 0.52, s);
              p.squashX = 1.09; p.squashY = 0.91;
              p.lThigh = -0.48; p.lShin = 0.56; p.rThigh = 0.52; p.rShin = 0.50;
              p.rShoulder = MathU.lerp(-2.65, 0.65, s); p.rElbow = -0.10; p.rWrist = MathU.lerp(-0.45, 1.05, s);
              p.lShoulder = MathU.lerp(-2.45, 0.52, s); p.lElbow = -0.14; p.lWrist = MathU.lerp(-0.40, 0.98, s);
              if (s < 0.45) this.recordAfterImage(0.38);
              this.fireOnce('rms6', () => {
                this.vfx.addSlashArc(wx + this.facing * 36, wy - 6, 90, -1.55, 0.95, '#f8fafc', 23);
                this.vfx.addSlashArc(wx + this.facing * 32, wy + 2, 84, -1.35, 1.05, '#facc15', 15);
                this.vfx.spawnSparks(wx + this.facing * 64, wy + 4, 12, '#facc15', 1.25, true);
                this.vfx.spawnSmoke(wx + this.facing * 36, groundY - 4, 5, 0.8);
              });
            }
          }
          if (prog >= 1) { this.offsetY = 0; this.setAction('idle'); }
          break;
        }

        case 'xCrossLunge': {
          const dur = 1.15;
          const prog = Math.min(1, t / dur);
          const wx = this.homeX + this.offsetX;
          const wy = groundY - 76;

          if (prog < 0.3) {
            const k = prog / 0.3;
            this.offsetX = -38 * this.facing * k;
            p.hipY = 16 * k;
            p.squashX = 1 + 0.14 * k;
            p.squashY = 1 - 0.14 * k;
            p.torsoLean = -0.12 * k;
            p.lShoulder = -1.65; p.lElbow = -0.2;
            p.rShoulder = -1.55; p.rElbow = -0.2;
          } else if (prog < 0.62) {
            const k = (prog - 0.3) / 0.32;
            this.offsetX = MathU.lerp(-18 * this.facing, 52 * this.facing, MathU.easeOutCubic(k));
            p.hipY = 6;
            p.squashX = 1.14; p.squashY = 0.88;
            p.torsoLean = 0.56;
            p.lShoulder = 0.45; p.lElbow = -0.35;
            p.rShoulder = 0.35; p.rElbow = -0.3;
            this.fireOnce('xBurst', () => {
              // Pure-steel double katana cross cut (no colored magic blast on normal move!)
              this.vfx.addSlashArc(wx + this.facing * 42, wy, 82, -1.1, 0.85, '#e2e8f0', 20);
              this.vfx.addSlashArc(wx + this.facing * 44, wy + 6, 80, 0.9, -1.0, '#ffffff', 16);
              this.vfx.spawnSparks(wx + this.facing * 56, wy, 8, '#ffffff', 1.05, true);
            });
          } else {
            const k = (prog - 0.62) / 0.38;
            this.offsetX = MathU.lerp(52 * this.facing, 0, MathU.easeInOutCubic(k));
            p.hipY = 0; p.torsoLean = 0.08;
          }
          if (prog >= 1) this.setAction('idle');
          break;
        }

        case 'cloneBlitz': {
          const dur = 2.15;
          const prog = Math.min(1, t / dur);
          const cx = this.homeX;
          const cy = groundY - 80;

          if (prog < 0.18) {
            const k = prog / 0.18;
            p.hipY = 14 * k;
            p.torsoLean = 0.24 * k;
            p.opacity = 1;
            this.fireOnce('cbPoof', () => {
              this.vfx.spawnSmoke(cx, cy, 8, 1.0);
            });
          } else if (prog < 0.72) {
            // Stay grounded & visible on 2D plane (zero Z-vanishing!) while shadow clones strike!
            p.opacity = 1;
            p.hipY = 8;
            p.torsoLean = 0.34;
            const cyc = (prog - 0.18) * 22;
            p.rShoulder = Math.sin(cyc) * 1.1;
            p.lShoulder = -Math.sin(cyc) * 1.1;
            const step = Math.floor(((prog - 0.18) / 0.54) * 3);
            const clones = [
              { dx: -68, dy: 0, dir: 1, x1: -90, y1: -28, x2: 90, y2: 24, col: '#f8fafc' },
              { dx: 68, dy: 0, dir: -1, x1: 90, y1: -34, x2: -90, y2: 20, col: '#f5d26b' },
              { dx: 24, dy: 0, dir: 1, x1: -75, y1: -55, x2: 85, y2: 38, col: '#ffffff' }
            ];
            const cl = clones[Math.min(2, step)];
            this.fireOnce('clone_' + step, () => {
              this.spawnClone(cx + cl.dx * this.facing, groundY, cl.dir * this.facing, {
                torsoLean: 0.42, rShoulder: -0.95, lShoulder: 0.75
              }, 0.42);
              this.vfx.addSlashLine(cx + cl.x1, cy + cl.y1, cx + cl.x2, cy + cl.y2, cl.col);
              this.vfx.spawnSparks(cx, cy, 10, '#f5d26b', 1.2, true);
            });
          } else {
            const k = (prog - 0.72) / 0.28;
            p.opacity = 1;
            this.offsetX = 0;
            this.offsetY = 0;
            p.hipY = MathU.lerp(12, 0, k);
            p.torsoLean = 0.24 * (1 - k) + 0.08 * k;

            if (k >= 0.22) {
              this.fireOnce('cbFinish', () => {
                this.vfx.spawnSmoke(cx, groundY - 10, 8, 1.0);
                this.vfx.addXSlash(cx + this.facing * 26, cy, 128);
                this.vfx.spawnSparks(cx + this.facing * 26, cy, 16, '#f5d26b', 1.3, true);
              });
            }
          }
          if (prog >= 1) {
            this.offsetY = 0;
            this.setAction('idle');
          }
          break;
        }
      }

      // Snappy interpolation during active sword attacks so every wind-up & slash hits its full crisp arc!
      const isCombatMove = this.state !== 'idle' && this.state !== 'ninjaSprint';
      const blend = Math.min(1, dt * (isCombatMove ? 34 : 18));
      for (let k in this.pose) {
        this.pose[k] = k === 'spinAngle' ? this.targetPose[k] : MathU.lerp(this.pose[k], this.targetPose[k], blend);
      }

      // Update Verlet Physics Chains
      this.computeWorldAnchors();
      if (!this.physicsReady) {
        this.ribbonTop.reset(this.anchors.headBack.x, this.anchors.headBack.y, this.facing);
        this.ribbonBot.reset(this.anchors.headBack.x, this.anchors.headBack.y + 7, this.facing);
        this.scarfChain.reset(this.anchors.neckBack.x, this.anchors.neckBack.y, this.facing);
        this.physicsReady = true;
      }

      const spinWhip = this.isYawSpinning ? Math.sin(this.yaw) * 420 * this.facing : 0;
      const fast = ['shadowDash', 'ninjaSprint', 'xCrossLunge', 'whirlwind', 'zDepthSpin', 'omniSpinCombo', 'zSpinFlurry'].includes(this.state);
      const windX = (fast ? -340 : -155) * this.facing + spinWhip + Math.sin(time * 3.6) * 46;

      this.ribbonTop.update(dt, this.anchors.headBack.x, this.anchors.headBack.y, windX * 1.15, -45, groundY);
      this.ribbonBot.update(dt, this.anchors.headBack.x, this.anchors.headBack.y + 7, windX * 0.92, -15, groundY);
      this.scarfChain.update(dt, this.anchors.neckBack.x, this.anchors.neckBack.y, windX * 1.05, 5, groundY);
    }

    computeWorldAnchors() {
      const wx = this.homeX + this.offsetX;
      const wy = this.groundY + this.offsetY;
      const s = this.scale;
      const f = this.facing;
      const p = this.pose;

      const hipY = -56 + p.hipY;
      const torsoH = 38;
      const cosY = this.isYawSpinning ? Math.cos(this.yaw) : 1;
      const tx = Math.sin(p.torsoLean * cosY) * torsoH;
      const ty = hipY - Math.cos(p.torsoLean * cosY) * torsoH;

      // Orbit back-of-head & neck anchors around vertical axis during 360° Z-depth yaw-spin
      const backNeckX = this.isYawSpinning ? -cosY * 12 : -12;
      const backHeadX = this.isYawSpinning ? -cosY * 20 : -24;

      this.anchors.neckBack.x = wx + (tx + backNeckX) * f * s;
      this.anchors.neckBack.y = wy + (ty + 2) * s;

      this.anchors.headBack.x = wx + (tx + backHeadX) * f * s;
      this.anchors.headBack.y = wy + (ty - 28) * s;
    }

    /* ========================================================================
       CEL-SHADED 2D VECTOR RENDERING METHODS
       ======================================================================== */

    drawVerletCloth(ctx) {
      const sc = MathU.clamp(this.scale / 1.45, 0.34, 1.2);

      // 1. Simple Clean Flowing Silk Ribbons (light cartoon ink outline!)
      for (let r = 0; r < 2; r++) {
        const nodes = r === 0 ? this.ribbonTop.nodes : this.ribbonBot.nodes;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = (r === 0 ? 7.2 : 6.0) * sc;
        ctx.beginPath();
        ctx.moveTo(nodes[0].x, nodes[0].y);
        for (let i = 1; i < nodes.length; i++) ctx.lineTo(nodes[i].x, nodes[i].y);
        ctx.stroke();

        ctx.strokeStyle = r === 0 ? PAL.goldMain : PAL.scarfBase;
        ctx.lineWidth = (r === 0 ? 4.8 : 3.8) * sc;
        ctx.stroke();
        ctx.restore();
      }

      // 2. Simple Clean Flowing Gold Ronin Scarf Tail (light cartoon outline!)
      const sn = this.scarfChain.nodes;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sn[0].x, sn[0].y - 5.5 * sc);
      for (let i = 1; i < sn.length; i++) ctx.lineTo(sn[i].x, sn[i].y - (5.5 + i * 1.3) * sc);
      const last = sn[sn.length - 1];
      const prev = sn[sn.length - 2];
      ctx.lineTo(last.x + (last.x - prev.x) * 0.42, last.y - 1.5 * sc);
      ctx.lineTo(last.x + (last.x - prev.x) * 0.16, last.y + 6.5 * sc);
      for (let i = sn.length - 1; i >= 0; i--) ctx.lineTo(sn[i].x, sn[i].y + (6.5 + i * 1.5) * sc);
      ctx.closePath();

      ctx.fillStyle = PAL.scarfBase;
      ctx.fill();
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.5 * sc;
      ctx.stroke();
      ctx.restore();
    }

    drawKatana(ctx, isPrimary = true) {
      ctx.save();
      const bladeLen = isPrimary ? 86 : 68;
      const hiltLen = isPrimary ? 24 : 18;

      // Clean Dark Hilt + Gold Tsuba
      ctx.fillStyle = '#131720';
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-hiltLen - 2, -3.4, hiltLen + 4, 6.8, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PAL.goldHi;
      ctx.beginPath();
      ctx.ellipse(3.5, 0, 3.0, 8.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Clean Curved Steel Blade
      ctx.fillStyle = PAL.steelMid;
      ctx.beginPath();
      ctx.moveTo(6, -3.2);
      ctx.quadraticCurveTo(bladeLen * 0.56, -5.4, bladeLen + 7, -1.8);
      ctx.lineTo(bladeLen - 2, 3.0);
      ctx.quadraticCurveTo(bladeLen * 0.50, 1.8, 6, 2.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PAL.steelLight;
      ctx.beginPath();
      ctx.moveTo(6, -3.0);
      ctx.quadraticCurveTo(bladeLen * 0.56, -5.2, bladeLen + 5, -1.8);
      ctx.quadraticCurveTo(bladeLen * 0.54, -2.2, 6, -0.8);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    drawLeg(ctx, hx, hy, tAng, sAng, isBack = false) {
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(tAng);

      const tLen = 30;
      const sLen = 26;

      // Simple Clean Hakama Thigh (subtle cartoon outline, minimal clutter!)
      ctx.fillStyle = isBack ? '#0f141d' : '#161e2b';
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-9, -2);
      ctx.lineTo(10, -2);
      ctx.quadraticCurveTo(12, tLen * 0.55, 7, tLen + 2);
      ctx.lineTo(-7.5, tLen + 2);
      ctx.quadraticCurveTo(-11, tLen * 0.55, -9, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Simple Lower Shin + Single Clean Gold Band
      ctx.translate(0, tLen);
      ctx.rotate(sAng);

      ctx.fillStyle = isBack ? '#0d121a' : '#141b27';
      ctx.beginPath();
      ctx.roundRect(-6.0, -1, 12.2, sLen + 1, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isBack ? PAL.goldShade : PAL.goldMain;
      ctx.fillRect(-5.6, 10, 11.4, 3.2);

      // Simple Rounded Tabi Boot
      ctx.translate(0, sLen - 1);
      ctx.fillStyle = '#0b0e14';
      ctx.beginPath();
      ctx.moveTo(-5.5, -1);
      ctx.lineTo(6.2, -1);
      ctx.lineTo(15.5, 4.2);
      ctx.quadraticCurveTo(17.5, 7.6, 13.5, 8.4);
      ctx.lineTo(-6.0, 8.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    drawArm(ctx, sx, sy, sAng, eAng, wAng, isPrimary = true, isBack = false) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sAng);

      const uLen = 22;
      const fLen = 20;

      // Simple Clean Sleeve + Single Minimalist Rounded Pauldron
      ctx.fillStyle = isBack ? PAL.tunicDark : PAL.tunicBase;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-6.5, -2, 13.2, uLen + 4, 5.5);
      ctx.fill();
      ctx.stroke();

      if (!isBack) {
        ctx.fillStyle = PAL.tunicHi;
        ctx.beginPath();
        ctx.roundRect(-9.5, -4, 19, 10, 4.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = PAL.goldMain;
        ctx.fillRect(-8.2, 3.2, 16.4, 2.2);
      }

      // Simple Clean Ivory Forearm Wrap
      ctx.translate(0, uLen);
      ctx.rotate(eAng);

      ctx.fillStyle = isBack ? PAL.kimonoShade : PAL.kimono;
      ctx.beginPath();
      ctx.roundRect(-5.2, -1, 10.6, fLen + 1, 3.5);
      ctx.fill();
      ctx.stroke();

      // Hand & Curved Katana
      ctx.translate(0, fLen);
      ctx.rotate(wAng);
      this.drawKatana(ctx, isPrimary);

      // Simple Clean Rounded Cartoon Hand
      ctx.fillStyle = isBack ? PAL.skinShadow : PAL.skin;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    drawDiagonalBackScabbard(ctx) {
      ctx.save();
      ctx.translate(-10, -28);
      ctx.rotate(0.62);
      ctx.fillStyle = '#11161f';
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-24, -3.4, 68, 6.8, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PAL.goldMain;
      ctx.fillRect(-22, -3.2, 6, 6.4);
      ctx.restore();
    }

    drawSamuraiKasaHat(ctx, cosY = 1, isBackView = false) {
      // HANDSOME SMOOTH FLOWING ANIME HAIR + STYLISH TIED SAMURAI PONYTAIL + NINJA HEADBAND ("JATAWA") — ZERO SPIKES!
      ctx.save();
      const hShift = isBackView ? 0 : cosY * 2.5;
      const ponySway = Math.sin(this.stateTime * 4.2) * 3.0;

      // 1. Stylish Flowing Tied Samurai Ponytail swept gracefully from the back of the head!
      const ponyDir = isBackView ? 0 : (cosY >= 0 ? -1 : 1);
      ctx.fillStyle = PAL.hairBase;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.6;
      if (!isBackView) {
        // Flowing curved ponytail ribbon behind the crown
        ctx.beginPath();
        ctx.moveTo(ponyDir * 19, -46);
        ctx.bezierCurveTo(ponyDir * 36, -54 + ponySway * 0.4, ponyDir * 44, -36 + ponySway, ponyDir * 38, -20 + ponySway);
        ctx.quadraticCurveTo(ponyDir * 31, -28 + ponySway * 0.6, ponyDir * 28, -37 + ponySway * 0.3);
        ctx.quadraticCurveTo(ponyDir * 23, -38, ponyDir * 17, -41);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Golden hair tie band binding the ponytail
        ctx.fillStyle = PAL.goldHi;
        ctx.beginPath();
        ctx.ellipse(ponyDir * 21, -43.5, 3.2, 5.2, ponyDir * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // 2. Smooth, Sculpted Flowing Anime Hair Crown (Handsome Rounded Silhouette — ZERO Jagged Spikes!)
      ctx.fillStyle = PAL.hairBase;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-21, -31);
      ctx.bezierCurveTo(-25, -45, -18, -58, hShift, -59.5);
      ctx.bezierCurveTo(18, -58, 25, -45, 22, -31);
      if (isBackView) {
        ctx.quadraticCurveTo(12, -26, 0, -26);
        ctx.quadraticCurveTo(-12, -26, -21, -31);
      } else {
        ctx.quadraticCurveTo(10, -34, 0, -34);
        ctx.quadraticCurveTo(-10, -34, -21, -31);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Silky Glossy Anime Hair Highlight Arcs across the smooth crown
      ctx.strokeStyle = PAL.hairHi;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14 + hShift * 0.3, -48);
      ctx.quadraticCurveTo(hShift, -54.5, 14 + hShift * 0.3, -48);
      ctx.moveTo(-10 + hShift * 0.3, -43);
      ctx.quadraticCurveTo(hShift, -47.5, 10 + hShift * 0.3, -43);
      ctx.stroke();

      // 3. Clean Ninja Headband ("Jatawa") Wrapped Snugly Around Forehead/Back!
      ctx.fillStyle = PAL.tunicBase;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.roundRect(-21.5, -39.5, 44.5, 9.6, 4);
      ctx.fill();
      ctx.stroke();

      if (isBackView) {
        // Tied Ninja Headband Knot + Flowing Ponytail from Behind!
        const knotX = -cosY * 12;
        ctx.fillStyle = PAL.goldMain;
        ctx.beginPath();
        ctx.arc(knotX, -34.7, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Back-view ponytail falling cleanly down the center-back
        ctx.fillStyle = PAL.hairBase;
        ctx.beginPath();
        ctx.moveTo(-6, -44);
        ctx.quadraticCurveTo(0 + ponySway * 0.5, -30, -8 + ponySway, -14);
        ctx.quadraticCurveTo(0 + ponySway, -10, 8 + ponySway, -14);
        ctx.quadraticCurveTo(0 + ponySway * 0.5, -30, 6, -44);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = PAL.goldHi;
        ctx.beginPath();
        ctx.roundRect(-6.5, -45.5, 13, 4.5, 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Brushed-Silver Metallic Forehead Plate + Diagonal Shine + Gold Lightning Mark!
        const px = cosY * 6.5;
        ctx.fillStyle = PAL.steelMid;
        ctx.beginPath();
        ctx.roundRect(px - 12.5, -38.5, 25, 7.8, 2.5);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = PAL.steelLight;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(px - 6, -37.6); ctx.lineTo(px - 1.5, -31.5);
        ctx.moveTo(px + 6.5, -37.6); ctx.lineTo(px + 9.5, -33.2);
        ctx.stroke();

        ctx.strokeStyle = PAL.goldMain;
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(px - 0.5, -37.2); ctx.lineTo(px + 2.5, -34.5);
        ctx.lineTo(px, -34.5); ctx.lineTo(px + 3.2, -31.8);
        ctx.stroke();
      }

      ctx.restore();
    }

    drawTorsoAndHead(ctx) {
      const p = this.pose;
      ctx.save();
      ctx.translate(0, -56 + p.hipY);
      ctx.rotate(p.torsoLean);

      // 1. Simple Back Scabbard
      this.drawDiagonalBackScabbard(ctx);

      // 2. Simple Clean Split Coat-Tails (subtle cartoon outline, minimal detail!)
      ctx.fillStyle = PAL.tunicBase;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-15.5, 0); ctx.lineTo(2, 0); ctx.lineTo(-2, 31); ctx.lineTo(-21, 29);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PAL.tunicHi;
      ctx.beginPath();
      ctx.moveTo(4, 0); ctx.lineTo(15.5, 0); ctx.lineTo(20, 30); ctx.lineTo(8, 31);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = PAL.goldMain;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-19.5, 27.5); ctx.lineTo(-3, 29.5);
      ctx.moveTo(8.5, 29.5); ctx.lineTo(18.5, 28.5);
      ctx.stroke();

      // 3. Clean Minimalist Tunic + Simple Ivory V-Collar
      ctx.fillStyle = PAL.tunicBase;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-16.5, -38); ctx.lineTo(16.5, -38);
      ctx.lineTo(15, 3); ctx.lineTo(-15, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Simple Ivory Kimono V-Chest
      ctx.fillStyle = PAL.kimono;
      ctx.beginPath();
      ctx.moveTo(-8, -37); ctx.lineTo(8, -37);
      ctx.lineTo(2, -10); ctx.lineTo(-4, -10);
      ctx.closePath();
      ctx.fill();

      // 4. Clean Bold Burnished-Gold Waist Obi Sash (simple rounded block with light cartoon outline!)
      ctx.fillStyle = PAL.goldMain;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-16.5, -8, 33, 9.5, 3.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = PAL.goldHi;
      ctx.fillRect(-14.5, -6.8, 29, 2.4);

      // 5. Simple Rounded Golden-Amber Neck Scarf (clean cartoon silhouette!)
      ctx.fillStyle = PAL.scarfBase;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.roundRect(-17.5, -43, 35, 11.5, 5.5);
      ctx.fill();
      ctx.stroke();

      // 6. CLEAN OPEN-FACE ANIME-CARTOON HEAD (Exact Kael Head-to-Body Proportions!)
      ctx.save();
      ctx.translate(1, -44);
      ctx.rotate(p.headTilt);
      ctx.scale(0.68, 0.63);

      const isFierce = this.state !== 'idle';
      const isShout = ['omniSpinCombo', 'zDepthSpin', 'kenjutsuCombo5', 'risingUppercut', 'overheadCleave'].includes(this.state);

      // Smooth Flowing Curved Back Hair Locks framing the neck (NO jagged spikes!)
      ctx.fillStyle = PAL.hairBase;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-16, -34);
      ctx.quadraticCurveTo(-26, -22, -23, -7);
      ctx.quadraticCurveTo(-20, 0, -13, -2);
      ctx.quadraticCurveTo(-8, -3, -6, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Clean Neck
      ctx.fillStyle = PAL.skin;
      ctx.beginPath();
      ctx.roundRect(-6.5, -3, 14, 12, 3);
      ctx.fill();
      ctx.fillStyle = PAL.skinShadow;
      ctx.fillRect(-6.5, -3, 14, 4.5);

      // Simple Warm Ear
      ctx.fillStyle = PAL.skin;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(-17.5, -17, 4.2, 5.6, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Clean Anime-Cartoon 3/4 Face (subtle 1.3px jawline stroke for light cartoon vibe!)
      ctx.fillStyle = PAL.skin;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-13, -34);
      ctx.lineTo(22, -33);
      ctx.bezierCurveTo(25, -28, 25.5, -21, 26.2, -16);
      ctx.bezierCurveTo(26.8, -11.5, 25, -5.5, 22, -1.2);
      ctx.bezierCurveTo(18, 4.2, 11.5, 6.0, 4.5, 5.0);
      ctx.bezierCurveTo(-5.5, 3.8, -13.5, -2.5, -16.2, -12.5);
      ctx.bezierCurveTo(-17.8, -20.0, -16.0, -28.0, -13, -34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Soft cel cheek shadow
      ctx.fillStyle = 'rgba(214, 146, 96, 0.25)';
      ctx.beginPath();
      ctx.moveTo(-14.5, -33); ctx.lineTo(-9, -33);
      ctx.quadraticCurveTo(-9, -12, -2, -2);
      ctx.quadraticCurveTo(4, 3, 11, 4);
      ctx.quadraticCurveTo(-8, 3.5, -15.5, -12);
      ctx.closePath();
      ctx.fill();

      // KAEL-STYLE CLEAR LUMINOUS GOLDEN EYES
      const blinkY = Math.max(0.06, 1 - Math.sin(this.blinkPhase));
      const narrowFactor = isFierce ? 0.82 : 1.0;

      const drawCleanEye = (ex, ey, w, h, isFar) => {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.scale(1, blinkY * narrowFactor);

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-w, 0.2);
        ctx.quadraticCurveTo(0, -h * 1.42, w, -0.1);
        ctx.quadraticCurveTo(0, h * 1.34, -w, 0.2);
        ctx.closePath();
        ctx.fill();

        ctx.save();
        ctx.clip();
        const ix = isFar ? 0.6 : 1.0;
        const r = h * 0.96;
        ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.beginPath(); ctx.arc(ix, 0.1, r * 1.26, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(ix, 0.1, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2d1604';
        ctx.beginPath(); ctx.arc(ix, 0.1, r * 0.44, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ix - r * 0.34, -r * 0.30, r * 0.28, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        ctx.strokeStyle = '#11151a';
        ctx.lineWidth = isFar ? 2.0 : 2.3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-w - 0.7, 0.2);
        ctx.quadraticCurveTo(0, -h * 1.58, w + 0.6, -0.1);
        ctx.stroke();

        ctx.restore();
      };

      drawCleanEye(2.5, -18.5, 5.8, 3.7, false);
      drawCleanEye(19.0, -18.7, 4.2, 3.4, true);

      // Clean Bold Eyebrows
      const browDrop = isFierce ? 1.6 : 0;
      ctx.strokeStyle = '#11151a';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2.5, -24.5 - browDrop * 0.3);
      ctx.quadraticCurveTo(3.5, -26.8, 9.2, -24.2 + browDrop);
      ctx.moveTo(15.2, -24.2 + browDrop);
      ctx.quadraticCurveTo(19.5, -26.5, 23.8, -24.8 - browDrop * 0.3);
      ctx.stroke();

      // Clean Minimal Nose
      ctx.strokeStyle = PAL.noseLine;
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(14.5, -14.2);
      ctx.lineTo(16.8, -11.2);
      ctx.quadraticCurveTo(16.9, -10.2, 14.8, -9.8);
      ctx.stroke();

      // Clean Expressive Mouth (supports animated syllable lip-sync when cutsceneTalk is active!)
      const talkWave = this.cutsceneTalk
        ? Math.sin(this.talkTime * 20.0) * 0.65 + Math.sin(this.talkTime * 33.5) * 0.35
        : -1;
      const isTalkingOpen = this.cutsceneTalk && talkWave > -0.15;
      if (isShout || isTalkingOpen) {
        const openH = isShout ? 4.2 : 1.9 + MathU.clamp((talkWave + 0.15) / 1.15, 0, 1) * 2.7;
        ctx.fillStyle = '#521420';
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(9.5, -5.8);
        ctx.quadraticCurveTo(14.0, -7.0, 18.5, -5.6);
        ctx.quadraticCurveTo(17.8, -5.6 + openH, 14.0, -5.6 + openH);
        ctx.quadraticCurveTo(10.2, -5.6 + openH, 9.5, -5.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(10.8, -5.8, 6.4, Math.min(1.5, openH * 0.42));
      } else {
        ctx.strokeStyle = PAL.mouthLine;
        ctx.lineWidth = 1.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (isFierce) {
          ctx.moveTo(9.5, -4.6); ctx.quadraticCurveTo(14.0, -6.5, 18.5, -4.5);
        } else {
          ctx.moveTo(9.8, -5.5); ctx.quadraticCurveTo(14.2, -3.5, 18.6, -5.8);
        }
        ctx.stroke();
      }

      // Soft Curved Side-Swept Handsome Anime Bangs (smooth curves — ZERO jagged spikes!)
      ctx.fillStyle = PAL.hairBase;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-18, -35);
      ctx.lineTo(23, -34);
      ctx.quadraticCurveTo(25, -27, 22, -23);
      ctx.quadraticCurveTo(18, -28, 12, -29);
      ctx.quadraticCurveTo(7, -25, 3, -29);
      ctx.quadraticCurveTo(-3, -24, -9, -29);
      ctx.quadraticCurveTo(-14, -22, -14.5, -12);
      ctx.quadraticCurveTo(-18, -18, -18, -35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      this.drawSamuraiKasaHat(ctx, 1, false);

      ctx.restore(); // End Head
      ctx.restore(); // End Torso
    }

    drawTorsoAndHeadYawSpin(ctx, isBackView, cosY, sinY) {
      const p = this.pose;
      ctx.save();
      ctx.translate(0, -56 + p.hipY);
      ctx.rotate(p.torsoLean * cosY);

      if (!isBackView) this.drawDiagonalBackScabbard(ctx);

      // 1. Clean Simple Split Coat-Tails
      const flare = Math.min(1, this.spinIntensity) * 6;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.6;
      if (isBackView) {
        ctx.fillStyle = PAL.tunicBase;
        ctx.beginPath();
        ctx.moveTo(-16.5, 0); ctx.lineTo(16.5, 0);
        ctx.lineTo(23 + flare, 31); ctx.lineTo(-23 - flare, 31);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = PAL.goldMain;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-21 - flare, 29.5); ctx.lineTo(21 + flare, 29.5);
        ctx.stroke();
      } else {
        const slitX = cosY * 3;
        ctx.fillStyle = PAL.tunicBase;
        ctx.beginPath();
        ctx.moveTo(-15.5, 0); ctx.lineTo(slitX - 1, 0);
        ctx.lineTo(slitX - 4, 31); ctx.lineTo(-21 - flare * 0.5, 29);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = PAL.tunicHi;
        ctx.beginPath();
        ctx.moveTo(slitX + 2, 0); ctx.lineTo(15.5, 0);
        ctx.lineTo(20 + flare * 0.5, 30); ctx.lineTo(slitX + 6, 31);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = PAL.goldMain;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-19.5 - flare * 0.5, 27.5); ctx.lineTo(slitX - 4, 29.5);
        ctx.moveTo(slitX + 6, 29.5); ctx.lineTo(18.5 + flare * 0.5, 28.5);
        ctx.stroke();
      }

      // 2. Clean Minimalist Torso
      ctx.fillStyle = isBackView ? PAL.tunicDark : PAL.tunicBase;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(-16.5, -38); ctx.lineTo(16.5, -38);
      ctx.lineTo(15, 3); ctx.lineTo(-15, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!isBackView) {
        const cx = cosY * 4;
        ctx.fillStyle = PAL.kimono;
        ctx.beginPath();
        ctx.moveTo(cx - 7, -37); ctx.lineTo(cx + 7, -37);
        ctx.lineTo(cx + 3, -10); ctx.lineTo(cx - 3, -10);
        ctx.closePath();
        ctx.fill();
      }

      // 3. Clean Bold Golden Waist Obi
      ctx.fillStyle = PAL.goldMain;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-16.5, -8, 33, 9.5, 3.5);
      ctx.fill();
      ctx.stroke();

      if (isBackView) {
        ctx.fillStyle = PAL.scarfDark;
        ctx.beginPath();
        ctx.roundRect(-5.5, -6.5, 11, 8, 2.5);
        ctx.fill();
        ctx.stroke();
        this.drawDiagonalBackScabbard(ctx);
      }

      // 4. Clean Simple Neck Scarf
      ctx.fillStyle = PAL.scarfBase;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.roundRect(-17.5, -43, 35, 11.5, 5.5);
      ctx.fill();
      ctx.stroke();

      // 5. 360° ROTATING HEAD + HEADBAND (Exact Kael Head-to-Body Proportions!)
      ctx.save();
      ctx.translate(cosY * 1.5, -44);
      ctx.rotate(p.headTilt * cosY);
      ctx.scale(0.68, 0.63);

      if (isBackView) {
        ctx.fillStyle = PAL.hairBase;
        ctx.strokeStyle = PAL.ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-17, -34); ctx.lineTo(17, -34);
        ctx.lineTo(20, -4); ctx.quadraticCurveTo(0, 4, -20, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        this.drawSamuraiKasaHat(ctx, cosY, true);
        ctx.restore();
        ctx.restore();
        return;
      }

      const sx = cosY * 7.5;
      ctx.fillStyle = PAL.hairBase;
      ctx.beginPath();
      ctx.moveTo(-19, -32);
      ctx.quadraticCurveTo(-25, -18, -21, -4);
      ctx.lineTo(21, -4);
      ctx.quadraticCurveTo(25, -18, 19, -32);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = PAL.skin;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-17, -34); ctx.lineTo(17, -34);
      ctx.quadraticCurveTo(21, -20, 18, -8);
      ctx.quadraticCurveTo(12, 4, cosY * 5.0, 5.2);
      ctx.quadraticCurveTo(-12, 4, -18, -8);
      ctx.quadraticCurveTo(-21, -20, -17, -34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const blinkY = Math.max(0.06, 1 - Math.sin(this.blinkPhase));
      const eyeLeftX = sx - 7.5;
      const eyeRightX = sx + 7.5;
      const eyeLeftW = MathU.lerp(4.0, 5.6, cosY * 0.5 + 0.5);
      const eyeRightW = MathU.lerp(5.6, 4.0, cosY * 0.5 + 0.5);

      const drawSpinEye = (ex, ey, w, h) => {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.scale(1, blinkY * 0.82);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-w, 0.2);
        ctx.quadraticCurveTo(0, -h * 1.42, w, -0.1);
        ctx.quadraticCurveTo(0, h * 1.34, -w, 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.save();
        ctx.clip();
        const r = h * 0.95;
        ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.beginPath(); ctx.arc(cosY * 0.8, 0.1, r * 1.25, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.arc(cosY * 0.8, 0.1, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2d1604';
        ctx.beginPath(); ctx.arc(cosY * 0.8, 0.1, r * 0.44, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(cosY * 0.8 - r * 0.32, -r * 0.28, r * 0.27, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#11151a';
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-w - 0.6, 0.2); ctx.quadraticCurveTo(0, -h * 1.56, w + 0.6, -0.1);
        ctx.stroke();
        ctx.restore();
      };

      drawSpinEye(eyeLeftX, -18.5, eyeLeftW, 3.6);
      drawSpinEye(eyeRightX, -18.5, eyeRightW, 3.6);

      ctx.strokeStyle = PAL.noseLine;
      ctx.lineWidth = 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + cosY * 1.2, -14.2);
      ctx.lineTo(sx + cosY * 2.8, -11.0);
      ctx.stroke();

      ctx.strokeStyle = PAL.mouthLine;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx - 4.0, -5.2); ctx.quadraticCurveTo(sx, -6.6, sx + 4.0, -5.2);
      ctx.stroke();

      ctx.fillStyle = PAL.hairBase;
      ctx.strokeStyle = PAL.ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-20, -35); ctx.lineTo(20, -35);
      ctx.quadraticCurveTo(22, -26, 18, -23);
      ctx.quadraticCurveTo(13, -28, 7 + sx * 0.2, -29);
      ctx.quadraticCurveTo(2 + sx * 0.2, -25, -3 + sx * 0.2, -29);
      ctx.quadraticCurveTo(-10, -25, -16, -28);
      ctx.quadraticCurveTo(-21, -24, -20, -35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      this.drawSamuraiKasaHat(ctx, cosY, false);

      ctx.restore(); // End Head
      ctx.restore(); // End Torso
    }

    drawSilhouette(ctx, x, y, facing, scale, pose, alpha) {
      // Ultra-fast shadow clone / afterimage silhouette (ZERO ctx.filter, ZERO full-rig redraw -> 40x faster!)
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(facing * scale, scale);
      ctx.globalAlpha = Math.min(0.55, alpha * 0.48);
      ctx.fillStyle = '#0c0e16';
      ctx.beginPath();
      ctx.ellipse(0, -58, 17, 30, (pose.torsoLean || 0.2), 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(4, -96, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e2436';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(8, -68); ctx.lineTo(74, -84);
      ctx.moveTo(-4, -56); ctx.lineTo(-56, -42);
      ctx.stroke();
      ctx.restore();
    }

    draw3DSlashRibbon(ctx, isFrontPass) {
      if (this.spinIntensity <= 0.06) return;
      const a = this.spinIntensity;
      const rx = 92;
      const ry = 22;
      const cy = -64 + this.pose.hipY + (this.spinHeight || 0);
      const tilt = this.spinTilt !== undefined ? this.spinTilt : -0.10;
      ctx.save();
      ctx.translate(0, cy);
      ctx.rotate(tilt);
      ctx.lineCap = 'round';
      if (!isFrontPass) {
        // Sleek, subtle back steel trail
        ctx.strokeStyle = `rgba(185, 200, 224, ${(a * 0.22).toFixed(3)})`;
        ctx.lineWidth = 4.2 * a;
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, Math.PI + 0.15, Math.PI * 2 - 0.15); ctx.stroke();
        ctx.strokeStyle = `rgba(226, 232, 240, ${(a * 0.38).toFixed(3)})`;
        ctx.lineWidth = 1.1 * a;
        ctx.beginPath(); ctx.ellipse(0, 0, rx + 2, ry + 1, 0, Math.PI + 0.22, Math.PI * 2 - 0.22); ctx.stroke();
      } else {
        // Crisp, slim front steel slash ribbon with thin white edge
        ctx.strokeStyle = `rgba(226, 232, 240, ${(a * 0.36).toFixed(3)})`;
        ctx.lineWidth = 6.2 * a;
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0.12, Math.PI - 0.12); ctx.stroke();
        if (a > 0.55) {
          ctx.strokeStyle = `rgba(250, 204, 21, ${(a * 0.30).toFixed(3)})`;
          ctx.lineWidth = 2.0 * a;
          ctx.beginPath(); ctx.ellipse(0, 4, rx * 0.92, ry * 0.84, -0.12, 0.30, Math.PI - 0.30); ctx.stroke();
        }
        ctx.strokeStyle = `rgba(255, 255, 255, ${(a * 0.58).toFixed(3)})`;
        ctx.lineWidth = 1.4 * a;
        ctx.beginPath(); ctx.ellipse(0, 0, rx + 3, ry + 1.5, 0, 0.18, Math.PI - 0.18); ctx.stroke();
      }
      ctx.restore();
    }

    draw3DSpinArm(ctx, theta, isPrimary) {
      // True 3D orbiting arm + katana following the dynamic tilted 3D slash plane!
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta); // -1 behind torso, +1 in front of torso
      const depthScale = 1 + sinT * 0.24;
      const tilt = this.spinTilt !== undefined ? this.spinTilt : -0.10;
      const hOff = (this.spinHeight || 0) * 0.65;
      const shoulderY = -84 + this.pose.hipY + hOff * 0.35;
      const handX = cosT * 42;
      const handY = shoulderY + sinT * 11 + cosT * Math.sin(tilt) * 34 + hOff * 0.45;

      ctx.save();
      if (sinT < 0) ctx.globalAlpha *= 0.82;

      // Tapered obsidian arm connecting shoulder to orbiting hand
      ctx.strokeStyle = sinT < 0 ? '#10161c' : '#1b222b';
      ctx.lineWidth = 10 * depthScale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cosT * 10, shoulderY);
      ctx.lineTo(handX, handY);
      ctx.stroke();

      // Golden forearm wrap accent
      ctx.strokeStyle = sinT < 0 ? PAL.goldMain : PAL.goldHi;
      ctx.lineWidth = 4.2 * depthScale;
      ctx.beginPath();
      ctx.moveTo(cosT * 24, MathU.lerp(shoulderY, handY, 0.55));
      ctx.lineTo(cosT * 34, MathU.lerp(shoulderY, handY, 0.78));
      ctx.stroke();

      ctx.translate(handX, handY);
      ctx.scale(depthScale, depthScale);

      const bladeReach = Math.max(0.45, Math.abs(cosT) * 0.88 + 0.24);
      const bladeDir = cosT >= 0 ? 1 : -1;
      ctx.save();
      ctx.rotate(tilt * bladeDir + sinT * 0.08);
      ctx.scale(bladeDir * bladeReach, 1);

      this.drawKatana(ctx, isPrimary);
      ctx.restore();

      // Matte-black shinobi glove with gold trim
      ctx.fillStyle = '#141922';
      ctx.strokeStyle = PAL.goldMain;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    drawRigLayers(ctx) {
      const p = this.pose;
      if (p.spinAngle !== 0) {
        ctx.translate(0, -66);
        ctx.rotate(p.spinAngle);
        ctx.translate(0, 66);
      }

      // True Cylindrical 3D Z-Depth 360° Body & Dual-Blade Spin (ZERO flat cardboard scaleX squash!)
      if (this.isYawSpinning) {
        const cosY = Math.cos(this.yaw);
        const sinY = Math.sin(this.yaw);
        const isBackView = sinY < -0.18;
        const legDir = cosY >= 0 ? 1 : -1;
        const theta1 = this.yaw;
        const theta2 = this.yaw + Math.PI;
        const z1 = Math.sin(theta1);
        const z2 = Math.sin(theta2);

        // 1. Back 3D elliptical steel slash ribbon (behind torso)
        this.draw3DSlashRibbon(ctx, false);
        // 2. Back orbiting arm & katana (whichever has z < 0)
        if (z1 < 0) this.draw3DSpinArm(ctx, theta1, true);
        if (z2 < 0) this.draw3DSpinArm(ctx, theta2, false);

        // 3. Depth-sorted rotating legs (orbiting hips + boots pointing in spin direction!)
        const drawSpinLeg = (hipX, tAng, sAng, isBack) => {
          ctx.save();
          ctx.translate(hipX, -56 + p.hipY);
          ctx.scale(legDir, 1);
          this.drawLeg(ctx, 0, 0, tAng, sAng, isBack);
          ctx.restore();
        };
        if (sinY >= 0) {
          drawSpinLeg(-10 * cosY, p.lThigh, p.lShin, true);
          drawSpinLeg(10 * cosY, p.rThigh, p.rShin, false);
        } else {
          drawSpinLeg(10 * cosY, p.rThigh, p.rShin, true);
          drawSpinLeg(-10 * cosY, p.lThigh, p.lShin, false);
        }

        // 4. Full 360° rotating torso, coat-tails, scabbard & head (Front <-> Side <-> Back!)
        this.drawTorsoAndHeadYawSpin(ctx, isBackView, cosY, sinY);

        // 5. Front orbiting arm & katana (whichever has z >= 0, perspective-scaled larger!)
        if (z1 >= 0) this.draw3DSpinArm(ctx, theta1, true);
        if (z2 >= 0) this.draw3DSpinArm(ctx, theta2, false);
        // 6. Front 3D elliptical steel slash ribbon (sweeping across torso!)
        this.draw3DSlashRibbon(ctx, true);
        return;
      }

      const tx = Math.sin(p.torsoLean) * 32;
      const ty = -56 + p.hipY - Math.cos(p.torsoLean) * 32;

      // Back Left Arm (shorter wakizashi)
      this.drawArm(ctx, tx + 14, ty + 6, p.lShoulder + p.torsoLean * 0.45, p.lElbow, p.lWrist, false, true);
      // Back Leg
      this.drawLeg(ctx, -10, -56 + p.hipY, p.lThigh, p.lShin, true);
      // Front Leg
      this.drawLeg(ctx, 11, -56 + p.hipY, p.rThigh, p.rShin, false);
      // Torso, Gold Waist Bow, Scroll & Sharp 3/4 Anime Head
      this.drawTorsoAndHead(ctx);
      // Front Right Arm (longer curved katana)
      this.drawArm(ctx, tx - 13, ty + 5, p.rShoulder + p.torsoLean * 0.45, p.rElbow, p.rWrist, true, false);
    }

    draw(ctx, showShadow = true) {
      // 1. Dark Silhouette Afterimages
      for (let img of this.vfx.afterImages) {
        this.drawSilhouette(ctx, img.x, img.y, img.facing, img.scale, img.pose, img.alpha);
      }

      // 2. Super Move Shadow Clones
      for (let cl of this.vfx.clones) {
        const a = Math.min(1, (cl.life / cl.maxLife) * 1.3);
        this.drawSilhouette(ctx, cl.x, cl.y, cl.facing, cl.scale, cl.pose, a * 1.45);
      }

      const wx = this.homeX + this.offsetX;
      const wy = this.groundY + this.offsetY + 3;

      // 3. Toggleable Ground Contact Shadow
      if (showShadow && this.pose.opacity > 0.05) {
        const jumpH = Math.max(0, -this.offsetY);
        const shScale = Math.max(0.32, 1 - jumpH / 220);
        ctx.save();
        ctx.globalAlpha = this.pose.opacity;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.ellipse(wx, this.groundY + 7, 52 * shScale * (this.scale / 1.4), 9 * shScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Phase-2 Storm-Gold Commander Aura Glow
      if (this.phase2 && this.pose.opacity > 0.1) {
        ctx.save();
        ctx.globalAlpha = 0.20 * this.pose.opacity;
        ctx.fillStyle = PAL.goldMain;
        ctx.beginPath();
        ctx.ellipse(wx, wy - 44 * this.scale, 34 * this.scale, 56 * this.scale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 4. World-Space Verlet Headband Ribbons & Ragged Scarf Tail (depth-sorted in front when back turns to camera!)
      if (this.pose.opacity > 0.05) {
        const clothInFront = this.isYawSpinning && Math.sin(this.yaw) < -0.18;

        if (!clothInFront) {
          ctx.save();
          ctx.globalAlpha = this.pose.opacity;
          this.drawVerletCloth(ctx);
          ctx.restore();
        }

        // Exact Kael height (~104px total, shoulders at -71.6px) & lean athletic torso width (~23.4px)!
        ctx.save();
        ctx.translate(wx, wy);
        ctx.scale(this.facing * this.scale * 0.96 * this.pose.squashX, this.scale * 1.03 * this.pose.squashY);
        ctx.globalAlpha = this.pose.opacity;
        this.drawRigLayers(ctx);
        if (this.hitFlash > 0) {
          ctx.globalAlpha = Math.min(0.65, this.hitFlash * 3.0);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(0, -64, 24, 52, 0, 0, Math.PI * 2);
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

  /**
   * ============================================================================
   * 4. SHOWCASE CONTROLLER, SAFE RESIZE & 60FPS ALPHA-CLEAR LOOP
   * ============================================================================
   */
  const appEl = document.getElementById('app');
  const stageWrap = document.getElementById('stage-wrap');
  const canvas = document.getElementById('stage');

  window.SakuraShadowLieutenantRig = { MathU, PAL, VerletChain, CombatVFX, ShadowBladeLieutenant };
})();
