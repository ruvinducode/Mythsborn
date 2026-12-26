(function () {
  'use strict';

  /**
   * Monumental 7-Story Evening Sakura Pagoda Citadel ("Sakura Tenshukaku") — Ultra-Detail Edition
   * ---------------------------------------------------------------------------------------------
   * Towering 1,280px vertical Ninja/Samurai rooftop-parkour adventure rising from
   * Area 10's Sunset Sanctuary Courtyard (y = -784) to the 880px Top Roof Boss Arena (y = -2064).
   *
   * Ultra-Detail Features (100+ FPS Pre-Baked + Lightweight Live FX):
   *  1. 7-Story Japanese Tenshukaku Architecture (Ishigaki granite base + moss & creeping crimson ivy,
   *     grand crimson Noren entry portal, Tokyō stepped eave brackets, bamboo-silhouetted glowing
   *     Shoji & Katōmado screens, gilded Onigawara corner ridge ornaments, Golden Shachihoko finials!)
   *  2. 3 Canonical High-Detail SVG Forest Bowmen (exact same 2-joint skeletal archer rig from
   *     Bandit Bridge, animated bow-draw & release, feathered arrows + [E] Counter-Leap synergy!)
   *  3. Detailed Cracking / Collapsing Cedar Plank & Kawara Tile Overhangs (cedar corbels, iron
   *     rivets, scalloped ceramic tiles, glowing amber fracture cracks & flying wood/tile splinters!)
   *  4. Museum-Grade Sacred Bronze Temple Bell Pavilion (Shōrō curved tiled mini-roof, Shimenawa
   *     sacred rope & Shide streamers, aged patina Bonshō bell with 3 rows of metallic Nyū bosses,
   *     and animated hanging cedar striking ram "Shumoku"!)
   *  5. Magical Double-Helix Sakura Wind-Updraft Columns (carved lotus incense brazier "Kōro" with
   *     glowing sakura vents & coals, intertwined silk wind ribbons & 18 spiraling petals/motes!)
   *  6. Detailed Forged-Iron Swinging Ō-Chōchin Temple Lantern, Perforated Bronze Censer with
   *     trailing incense smoke plume, and 3-layer animated Kagaribi Rooftop Fire Braziers!
   */

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const PAGODA_CX = 27580;
  const BASE_Y = -784;          // Matches Area 10 final plateau (SUMMIT_Y - 28)
  const ROOF_Y = BASE_Y - 1280; // -2064 -> Monumental 1,280px tall vertical climb!

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function makeRng(seed) {
    let s = seed >>> 0;
    return function next() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function bakeCrimsonCluster(radius, seed) {
    const pad = 22;
    const size = Math.ceil(radius * 2.4 + pad * 2);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = Math.ceil(radius * 1.75 + pad * 2);
    const g = c.getContext('2d');
    const rng = makeRng(seed);
    const cx = c.width * 0.5;
    const cy = c.height * 0.54;
    const layers = [
      { count: 14, rMin: 0.24, rMax: 0.42, yOff: 0.15, color: '#5c1830' },
      { count: 18, rMin: 0.20, rMax: 0.36, yOff: 0.04, color: '#a8304d' },
      { count: 22, rMin: 0.15, rMax: 0.29, yOff: -0.06, color: '#e26270' },
      { count: 16, rMin: 0.11, rMax: 0.21, yOff: -0.16, color: '#ffa894' },
      { count: 10, rMin: 0.07, rMax: 0.14, yOff: -0.22, color: '#ffe6c7' }
    ];
    for (let l = 0; l < layers.length; l++) {
      const ly = layers[l];
      g.fillStyle = ly.color;
      for (let i = 0; i < ly.count; i++) {
        const ang = rng() * Math.PI * 2;
        const dist = Math.sqrt(rng()) * radius * 0.80;
        const px = cx + Math.cos(ang) * dist;
        const py = cy + Math.sin(ang) * dist * 0.58 + radius * ly.yOff;
        const pr = radius * (ly.rMin + rng() * (ly.rMax - ly.rMin));
        g.beginPath();
        g.ellipse(px, py, pr * 1.15, pr * 0.84, (rng() - 0.5) * 0.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    for (let i = 0; i < 24; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = (0.34 + rng() * 0.72) * radius;
      g.fillStyle = rng() < 0.5 ? '#ffe8ca' : '#ff9ca8';
      g.beginPath();
      g.ellipse(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist * 0.58, 3.2, 1.8, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  class SakuraPagodaCitadel {
    constructor(bastion) {
      this.bastion = bastion || null;
      this.cx = PAGODA_CX;
      this.baseY = BASE_Y;
      this.roofY = ROOF_Y;
      this.bossArena = {
        cx: PAGODA_CX,
        x1: PAGODA_CX - 440,
        x2: PAGODA_CX + 440,
        y: ROOF_Y
      };

      // 1. Permanent One-Way Walkable Pagoda Story Roofs & Boss Rooftop
      this.solidPlatforms = [
        { id: 'entry-porch', x1: PAGODA_CX - 635, x2: PAGODA_CX - 470, y: BASE_Y - 56 },    // -840
        { id: 'story-1',     x1: PAGODA_CX - 500, x2: PAGODA_CX + 500, y: BASE_Y - 136 },   // -920
        { id: 'story-2',     x1: PAGODA_CX - 465, x2: PAGODA_CX + 525, y: BASE_Y - 372 },   // -1156
        { id: 'story-3',     x1: PAGODA_CX - 445, x2: PAGODA_CX + 445, y: BASE_Y - 592 },   // -1376
        { id: 'story-3-out', x1: PAGODA_CX + 490, x2: PAGODA_CX + 655, y: BASE_Y - 752 },   // -1536
        { id: 'story-4',     x1: PAGODA_CX - 420, x2: PAGODA_CX + 420, y: BASE_Y - 816 },   // -1600
        { id: 'story-5',     x1: PAGODA_CX - 400, x2: PAGODA_CX + 400, y: BASE_Y - 1048 },  // -1832
        { id: 'boss-roof',   x1: PAGODA_CX - 440, x2: PAGODA_CX + 440, y: ROOF_Y }          // -2064 (880px BOSS ARENA!)
      ];

      // 2. Detailed Cracking / Collapsing Cedar Plank & Kawara Roof-Tile Overhangs!
      this.crackingTiles = [
        { id: 'tile-1a', x1: PAGODA_CX + 485, x2: PAGODA_CX + 615, y: BASE_Y - 220, state: 'solid', timer: 0, tilt: 0, dropY: 0, side: 1 },
        { id: 'tile-1b', x1: PAGODA_CX + 575, x2: PAGODA_CX + 705, y: BASE_Y - 302, state: 'solid', timer: 0, tilt: 0, dropY: 0, side: 1 },
        { id: 'tile-3a', x1: PAGODA_CX + 415, x2: PAGODA_CX + 540, y: BASE_Y - 676, state: 'solid', timer: 0, tilt: 0, dropY: 0, side: 1 },
        { id: 'tile-4a', x1: PAGODA_CX - 560, x2: PAGODA_CX - 430, y: BASE_Y - 900, state: 'solid', timer: 0, tilt: 0, dropY: 0, side: -1 },
        { id: 'tile-4b', x1: PAGODA_CX - 645, x2: PAGODA_CX - 515, y: BASE_Y - 984, state: 'solid', timer: 0, tilt: 0, dropY: 0, side: -1 }
      ];

      // 3. Unfolded Gilded Rooftop Steps (unlock when Sacred Temple Bell on Story 5 is rung!)
      this.bellSteps = [
        { id: 'bell-step-1', x1: PAGODA_CX + 365, x2: PAGODA_CX + 505, y: BASE_Y - 1132 },
        { id: 'bell-step-2', x1: PAGODA_CX + 405, x2: PAGODA_CX + 545, y: BASE_Y - 1210 }
      ];

      // 4. Magical Swirling Sakura Wind-Updraft Columns!
      this.updrafts = [
        {
          id: 'wind-story2-left',
          x1: PAGODA_CX - 595, x2: PAGODA_CX - 455,
          botY: BASE_Y - 356, topY: BASE_Y - 665,
          active: true, liftSpeed: -485
        },
        {
          id: 'wind-story5-right',
          x1: PAGODA_CX + 375, x2: PAGODA_CX + 520,
          botY: BASE_Y - 1032, topY: ROOF_Y - 75,
          active: false, liftSpeed: -520, requiresBell: true
        }
      ];

      // 5. Giant Swinging Ō-Chōchin Temple Lantern Grapple Chain (Story 3 Right Abyss!)
      this.lanternSwing = {
        pivotX: PAGODA_CX + 545,
        pivotY: BASE_Y - 915,
        length: 205,
        angle: 0.45,
        angVel: 0,
        grabbed: false,
        cooldown: 0,
        lanternX: PAGODA_CX + 545,
        lanternY: BASE_Y - 710
      };

      // 6. Swinging Perforated Heavy Bronze Temple Censer (Story 2!)
      this.censer = {
        pivotX: PAGODA_CX + 10,
        pivotY: BASE_Y - 565,
        length: 158,
        maxAngle: 0.86,
        speed: 1.95,
        x: PAGODA_CX + 10,
        y: BASE_Y - 407,
        r: 22,
        trail: []
      };

      // 7. Sacred Ancient Bronze Temple Bell Pavilion ("Shōrō" & "Bonshō") on Story 5!
      this.bell = {
        x: PAGODA_CX,
        y: BASE_Y - 1048,
        rung: false,
        ringAnim: 0,
        ramSwing: 0,
        shockR: 0,
        shockAlpha: 0,
        shock2R: 0,
        shock2Alpha: 0,
        unfoldProg: 0,
        nearPlayer: false
      };

      // 8. 3 Elite Red Ninjas (Akakage) Guarding the Pagoda Roofs (replaces old Bowmen!)
      const rigLib = typeof window !== 'undefined' ? window.SakuraShinobiRig : null;
      this.shinobiVfx = rigLib ? new rigLib.PureSteelVFX() : null;
      this.archers = [];
      this.arrows = [];
      this.floatNums = [];
      this._initArchers();

      // 9. FX, Splinters, Petals & Summit Feedback
      this.particles = [];
      this.splinters = [];
      this.hazardCooldown = 0;
      this.toastText = '';
      this.toastTimer = 0;
      this.flashTimer = 0;
      this.summitReached = false;
      this.summitBannerTimer = 0;
      this.peacefulDescent = false;
      this.prevInteractDown = false;
      this._sprite = null;

      const rng = makeRng(99317);
      this.ambientPetals = [];
      for (let i = 0; i < 36; i++) {
        this.ambientPetals.push({
          ox: (rng() - 0.5) * 1240,
          oy: -80 - rng() * 1340,
          r: 2.2 + rng() * 2.5,
          phase: rng() * Math.PI * 2,
          speed: 0.05 + rng() * 0.07,
          isGold: i % 5 === 0
        });
      }
    }

    _initArchers() {
      const rigLib = typeof window !== 'undefined' ? window.SakuraShinobiRig : null;
      const spawns = [
        { id: 'pagoda-red-ninja-1', x: PAGODA_CX - 345, y: BASE_Y - 372, minX: PAGODA_CX - 430, maxX: PAGODA_CX + 485, facing: 1, hp: 95, moves: ['twinHorizontal', 'piercingThrust', 'overheadCleave'] }, // Story 2
        { id: 'pagoda-red-ninja-2', x: PAGODA_CX - 285, y: BASE_Y - 592, minX: PAGODA_CX - 410, maxX: PAGODA_CX + 410, facing: 1, hp: 95, moves: ['risingUppercut', 'overheadCleave', 'twinHorizontal'] }, // Story 3
        { id: 'pagoda-red-ninja-3', x: PAGODA_CX - 205, y: BASE_Y - 816, minX: PAGODA_CX - 385, maxX: PAGODA_CX + 385, facing: 1, hp: 105, moves: ['twinHorizontal', 'risingUppercut', 'piercingThrust'] }  // Story 4
      ];
      for (let i = 0; i < spawns.length; i++) {
        const sp = spawns[i];
        // Clean up any legacy SVG archer node if present
        if (typeof document !== 'undefined') {
          const oldEl = document.getElementById(`pagoda-archer-${i + 1}`);
          if (oldEl && oldEl.parentNode) oldEl.parentNode.removeChild(oldEl);
        }
        const fighter = rigLib ? new rigLib.ShinobiFighter('akakage', this.shinobiVfx) : null;
        if (fighter) {
          fighter.scale = 0.63;
          fighter.facing = sp.facing;
          fighter.homeX = sp.x;
          fighter.groundY = sp.y;
          fighter.hitFlash = 0;
        }
        this.archers.push({
          id: sp.id,
          spawnX: sp.x,
          x: sp.x,
          y: sp.y, // feet Y directly on the Pagoda story roof!
          baseY: sp.y,
          vy: 0,
          onGround: true,
          leapCooldown: 1.4,
          leapDir: sp.facing,
          minX: sp.minX,
          maxX: sp.maxX,
          w: 36,
          h: 90,
          vx: 0,
          facing: sp.facing,
          hp: sp.hp,
          maxHp: sp.hp,
          speed: 165,
          attackSpeed: 0.98,
          alive: true,
          state: 'idle', // 'idle' | 'chase' | 'attack' | 'throw' | 'hurt' | 'dead'
          stateTimer: 0,
          moves: sp.moves,
          moveIdx: i % sp.moves.length,
          attackType: null,
          attackDuration: 0.9,
          attackHitDone: false,
          shootCooldown: 1.2 + i * 0.45,
          meleeCooldown: 0.4,
          hitFlash: 0,
          hitCooldown: 0,
          hurtTimer: 0,
          deadTimer: 0,
          animTime: i * 1.3,
          fighter
        });
      }
    }

    resetAll() {
      this.bell.rung = false;
      this.bell.ringAnim = 0;
      this.bell.ramSwing = 0;
      this.bell.shockR = 0; this.bell.shockAlpha = 0;
      this.bell.shock2R = 0; this.bell.shock2Alpha = 0;
      this.bell.unfoldProg = 0;
      this.updrafts[1].active = false;
      this.lanternSwing.grabbed = false;
      this.lanternSwing.cooldown = 0;
      this.lanternSwing.angle = 0.45;
      this.lanternSwing.angVel = 0;
      this.censer.trail.length = 0;
      this.summitReached = false;
      this.summitBannerTimer = 0;
      this.arrows.length = 0;
      this.floatNums.length = 0;
      this.particles.length = 0;
      this.splinters.length = 0;
      for (let i = 0; i < this.archers.length; i++) {
        const a = this.archers[i];
        a.x = a.spawnX; a.vx = 0;
        a.hp = a.maxHp; a.alive = true; a.state = 'idle';
        a.stateTimer = 0; a.shootCooldown = 1.2 + i * 0.45; a.meleeCooldown = 0.4;
        a.attackType = null; a.attackHitDone = false; a.hitFlash = 0;
        a.hitCooldown = 0; a.hurtTimer = 0; a.deadTimer = 0;
        if (a.fighter) {
          a.fighter.setAction('idle');
          a.fighter.offsetX = 0; a.fighter.offsetY = 0;
          a.fighter.homeX = a.x; a.fighter.groundY = a.y;
          a.fighter.pose.opacity = 1; a.fighter.physicsReady = false;
        }
      }
      if (this.shinobiVfx) {
        this.shinobiVfx.dusts.length = 0;
        this.shinobiVfx.sparks.length = 0;
        this.shinobiVfx.steelArcs.length = 0;
        this.shinobiVfx.thrustStreaks.length = 0;
      }
      for (let i = 0; i < this.crackingTiles.length; i++) {
        const ct = this.crackingTiles[i];
        ct.state = 'solid'; ct.timer = 0; ct.tilt = 0; ct.dropY = 0;
      }
    }

    isSwingingLantern() {
      return !!this.lanternSwing.grabbed;
    }

    /**
     * Post-Boss Peaceful Descent Mode:
     * Calms the Pagoda's traps/guards so Kael can glide & drop down smoothly from the
     * 7-story rooftop to reunite with Mira in the courtyard below!
     */
    setPeacefulDescent(enabled) {
      this.peacefulDescent = !!enabled;
      if (this.peacefulDescent) {
        for (let i = 0; i < this.archers.length; i++) {
          const a = this.archers[i];
          a.alive = false;
          a.hp = 0;
          a.state = 'dead';
        }
        this.arrows.length = 0;
      }
    }

    getSupportY(x, actorFeetY) {
      if (x < PAGODA_CX - 680 || x > PAGODA_CX + 730) return null;
      if (actorFeetY === undefined || actorFeetY === null) return null;
      let bestY = null;

      for (let i = 0; i < this.solidPlatforms.length; i++) {
        const pl = this.solidPlatforms[i];
        if (x >= pl.x1 && x <= pl.x2 && actorFeetY <= pl.y + 24) {
          if (bestY === null || pl.y < bestY) bestY = pl.y;
        }
      }
      for (let i = 0; i < this.crackingTiles.length; i++) {
        const ct = this.crackingTiles[i];
        if (ct.state === 'fallen') continue;
        if (x >= ct.x1 && x <= ct.x2 && actorFeetY <= ct.y + 24) {
          if (bestY === null || ct.y < bestY) bestY = ct.y;
        }
      }
      if (this.bell.rung && this.bell.unfoldProg > 0.45) {
        for (let i = 0; i < this.bellSteps.length; i++) {
          const bs = this.bellSteps[i];
          if (x >= bs.x1 && x <= bs.x2 && actorFeetY <= bs.y + 24) {
            if (bestY === null || bs.y < bestY) bestY = bs.y;
          }
        }
      }
      return bestY;
    }

    _spawnDustPetals(wx, wy, count, isGold) {
      for (let i = 0; i < count; i++) {
        if (this.particles.length >= 76) break;
        const ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
        const spd = 65 + Math.random() * 145;
        this.particles.push({
          x: wx + (Math.random() - 0.5) * 34,
          y: wy + (Math.random() - 0.5) * 10,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30,
          r: 2.2 + Math.random() * 2.6,
          color: isGold
            ? (i % 2 === 0 ? '#ffe588' : '#ffab8e')
            : (i % 3 === 0 ? '#ffd8c4' : (i % 2 === 0 ? '#ff8e9e' : '#b88276')),
          life: 0,
          maxLife: 0.45 + Math.random() * 0.4
        });
      }
    }

    _spawnWoodTileSplinters(wx, wy, count) {
      for (let i = 0; i < count; i++) {
        if (this.splinters.length >= 42) break;
        const isTile = i % 2 === 0;
        this.splinters.push({
          x: wx + (Math.random() - 0.5) * 95,
          y: wy + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 165,
          vy: -75 - Math.random() * 140,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 14,
          w: isTile ? (8 + Math.random() * 7) : (12 + Math.random() * 9),
          h: isTile ? (5 + Math.random() * 3.5) : (3.2 + Math.random() * 2.2),
          color: isTile ? '#3e2542' : '#7a4536',
          edge: isTile ? '#d98f74' : '#c98862',
          life: 0,
          maxLife: 0.65 + Math.random() * 0.35
        });
      }
    }

    _ringTempleBell() {
      if (this.bell.rung) return;
      this.bell.rung = true;
      this.bell.ringAnim = 1.0;
      this.bell.ramSwing = 1.0;
      this.bell.shockR = 14;
      this.bell.shockAlpha = 1.0;
      this.bell.shock2R = 4;
      this.bell.shock2Alpha = 0.88;
      this.updrafts[1].active = true;
      this.toastText = 'SACRED BELL RUNG! Rooftop Wind Pillar & Boss Arena Unlocked!';
      this.toastTimer = 4.2;
      this._spawnDustPetals(this.bell.x, this.bell.y - 46, 40, true);
      if (window.sakuraAudio && typeof window.sakuraAudio.playTempleBell === 'function') {
        window.sakuraAudio.playTempleBell();
      }
    }

    _hitPlayer(player, dmg, knockDir, msg, strikeZone, strikeY) {
      if (!player || player.isDodging || this.hazardCooldown > 0) return;
      if (player.isGuarding) {
        this.hazardCooldown = 0.22;
        if (typeof player._onGuardBlock === 'function') player._onGuardBlock(knockDir, strikeZone, strikeY);
        if (window.sakuraAudio) window.sakuraAudio.playGuardBlock(player.weapon === 'dual-swords');
        return;
      }
      this.hazardCooldown = 0.85;
      this.flashTimer = 0.45;
      player.hp = Math.max(10, (player.hp || 100) - dmg);
      player.vx = knockDir * 220;
      player.vy = -260;
      player.onGround = false;
      this.toastText = `${msg} (-${dmg} HP)`;
      this.toastTimer = 2.0;
      if (window.sakuraAudio) window.sakuraAudio.playTrapHit();
    }

    update(dt, player, keys, time, combat, aerialCombo) {
      if (!player) return false;
      const px = player.x + player.w * 0.5;
      const feetY = player.y + player.h;
      const pyMid = player.y + player.h * 0.5;

      if (this.hazardCooldown > 0) this.hazardCooldown = Math.max(0, this.hazardCooldown - dt);
      if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.flashTimer > 0) this.flashTimer = Math.max(0, this.flashTimer - dt);
      if (this.summitBannerTimer > 0) this.summitBannerTimer = Math.max(0, this.summitBannerTimer - dt);

      // Update particles, splinters & floating damage numbers
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) { this.particles.splice(i, 1); continue; }
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 320 * dt;
      }
      for (let i = this.splinters.length - 1; i >= 0; i--) {
        const sp = this.splinters[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) { this.splinters.splice(i, 1); continue; }
        sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 860 * dt; sp.rot += sp.vrot * dt;
      }
      for (let i = this.floatNums.length - 1; i >= 0; i--) {
        const fn = this.floatNums[i];
        fn.life += dt;
        if (fn.life >= fn.maxLife) { this.floatNums.splice(i, 1); continue; }
        fn.y += fn.vy * dt; fn.vy *= Math.exp(-dt * 3.5);
      }

      const nearPagoda = px > PAGODA_CX - 1080 && px < PAGODA_CX + 1080 && feetY < -420;
      const interactEdge = !!(keys && keys.interact && !this.prevInteractDown);
      this.prevInteractDown = !!(keys && keys.interact);
      if (!nearPagoda) {
        this.lanternSwing.grabbed = false;
        return false;
      }

      // 1. Detailed Cracking / Collapsing Cedar Plank & Kawara Tile Overhangs!
      for (let i = 0; i < this.crackingTiles.length; i++) {
        const ct = this.crackingTiles[i];
        const standingOn = player.onGround && px >= ct.x1 - 6 && px <= ct.x2 + 6 && Math.abs(feetY - ct.y) < 12;
        if (ct.state === 'solid') {
          ct.tilt = lerp(ct.tilt, 0, Math.min(1, dt * 10));
          ct.dropY = lerp(ct.dropY, 0, Math.min(1, dt * 10));
          if (standingOn) {
            ct.state = 'shaking';
            ct.timer = 0.90;
            this._spawnDustPetals((ct.x1 + ct.x2) * 0.5, ct.y, 9, false);
            this._spawnWoodTileSplinters((ct.x1 + ct.x2) * 0.5, ct.y + 4, 4);
            if (window.sakuraAudio && typeof window.sakuraAudio.playTileCrack === 'function') {
              window.sakuraAudio.playTileCrack();
            }
          }
        } else if (ct.state === 'shaking') {
          ct.timer -= dt;
          const u = 1 - clamp(ct.timer / 0.90, 0, 1);
          ct.tilt = Math.sin(time * 44) * 0.085 + u * 0.22 * ct.side;
          if (Math.random() < dt * 10) {
            this._spawnDustPetals((ct.x1 + ct.x2) * 0.5, ct.y + 8, 1, false);
          }
          if (ct.timer <= 0) {
            ct.state = 'fallen';
            ct.timer = 2.4;
            this._spawnDustPetals((ct.x1 + ct.x2) * 0.5, ct.y + 8, 14, false);
            this._spawnWoodTileSplinters((ct.x1 + ct.x2) * 0.5, ct.y + 8, 9);
            if (standingOn) {
              player.onGround = false;
              player.vy = Math.max(player.vy, 45);
            }
          }
        } else if (ct.state === 'fallen') {
          ct.timer -= dt;
          ct.dropY = Math.min(125, ct.dropY + 370 * dt);
          ct.tilt += 2.3 * ct.side * dt;
          if (ct.timer <= 0) {
            ct.state = 'solid'; ct.timer = 0; ct.tilt = 0; ct.dropY = 0;
          }
        }
      }

      // 2. Magical Swirling Sakura Wind-Updraft Columns!
      // During post-boss peaceful descent, only lift Kael if he holds Jump so descending is effortless!
      for (let i = 0; i < this.updrafts.length; i++) {
        const ud = this.updrafts[i];
        if (!ud.active) continue;
        if (this.peacefulDescent && !(keys && keys.jumpHeld)) continue;
        if (px >= ud.x1 && px <= ud.x2 && feetY <= ud.botY + 18 && player.y >= ud.topY - 20) {
          player.vy = lerp(player.vy, ud.liftSpeed, Math.min(1, dt * 10.5));
          player.onGround = false;
          player.coyote = 0;
          if (Math.random() < dt * 18) {
            this._spawnDustPetals(px, feetY - 12, 1, ud.requiresBell);
          }
          if (window.sakuraAudio && typeof window.sakuraAudio.playWindUpdraft === 'function') {
            window.sakuraAudio.playWindUpdraft();
          }
        }
      }

      // 3. Swinging Perforated Heavy Bronze Temple Censer + Trailing Incense Smoke!
      const cs = this.censer;
      const cAng = Math.sin(time * cs.speed) * cs.maxAngle;
      cs.x = cs.pivotX + Math.sin(cAng) * cs.length;
      cs.y = cs.pivotY + Math.cos(cAng) * cs.length;
      if (Math.random() < dt * 20 && cs.trail.length < 18) {
        cs.trail.push({ x: cs.x, y: cs.y - 6, vx: (Math.random() - 0.5) * 18, vy: -26 - Math.random() * 20, r: 5 + Math.random() * 5, life: 0, maxLife: 0.72 });
      }
      for (let i = cs.trail.length - 1; i >= 0; i--) {
        const sm = cs.trail[i];
        sm.life += dt;
        if (sm.life >= sm.maxLife) { cs.trail.splice(i, 1); continue; }
        sm.x += sm.vx * dt; sm.y += sm.vy * dt; sm.r += 10 * dt;
      }
      if (!this.peacefulDescent && !player.isCrouching && Math.hypot(px - cs.x, pyMid - cs.y) < cs.r + 16) {
        this._hitPlayer(player, 14, px < cs.x ? -1 : 1, 'Swinging Bronze Censer!');
      }

      // 4. Sacred Ancient Bronze Temple Bell Pavilion on Story 5!
      const b = this.bell;
      b.nearPlayer = !b.rung && Math.abs(px - b.x) < 110 && Math.abs(feetY - b.y) < 58;
      const attackBell = !b.rung && b.nearPlayer && combat && combat.isAttacking && combat.isAttacking();
      if (!b.rung && ((b.nearPlayer && interactEdge) || attackBell)) {
        const isPlayerMode =
          typeof document !== 'undefined' && document.body && document.body.dataset.gameMode === 'player';
        const alivePagodaNinjas = this.archers ? this.archers.filter((a) => a.alive).length : 0;
        if (isPlayerMode && alivePagodaNinjas > 0) {
          this.toastText = `BELL SEALED — Defeat all Pagoda Red Ninjas (${alivePagodaNinjas} left on Floors 2–4) first!`;
          this.toastTimer = 3.2;
        } else {
          this._ringTempleBell();
        }
      }
      if (b.rung) {
        b.unfoldProg = Math.min(1, b.unfoldProg + dt * 2.2);
        if (b.ringAnim > 0) b.ringAnim = Math.max(0, b.ringAnim - dt * 0.42);
        if (b.ramSwing > 0) b.ramSwing = Math.max(0, b.ramSwing - dt * 1.4);
        if (b.shockAlpha > 0) {
          b.shockR += dt * 440;
          b.shockAlpha = Math.max(0, b.shockAlpha - dt * 1.10);
        }
        if (b.shock2Alpha > 0) {
          b.shock2R += dt * 310;
          b.shock2Alpha = Math.max(0, b.shock2Alpha - dt * 0.82);
        }
      }

      // 5. 3 Elite Red Ninjas (Akakage) Guarding the Pagoda Roofs (Kenjutsu Melee + Crimson Shurikens!)
      const playerAttacking = (combat && combat.isAttacking && combat.isAttacking()) || (aerialCombo && aerialCombo.isActive && aerialCombo.isActive());
      const hasSwords = player.weapon === 'dual-swords';
      if (this.shinobiVfx) this.shinobiVfx.update(dt);

      for (let i = 0; i < this.archers.length; i++) {
        const a = this.archers[i];
        // Strict vertical culling: skip off-screen balcony ninjas when Kael is far above/below (e.g. Rooftop Boss Duel!)
        if (Math.abs(feetY - a.y) > 420) continue;
        const prevX = a.x;
        a.animTime += dt;
        if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt);
        if (a.hitCooldown > 0) a.hitCooldown = Math.max(0, a.hitCooldown - dt);
        if (a.meleeCooldown > 0) a.meleeCooldown = Math.max(0, a.meleeCooldown - dt);

        if (!a.alive) {
          if (a.deadTimer > 2.4) continue;
          a.deadTimer += dt;
          if (a.fighter) {
            a.fighter.facing = a.facing;
            a.fighter.hitFlash = a.hitFlash;
            a.fighter.update(dt, time, a.x, a.y);
          }
          continue;
        }

        const dx = px - a.x;
        const dy = feetY - a.y;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);
        a.facing = dx >= 0 ? 1 : -1;

        // Kael Melee / Super Strike Hit Check!
        if (playerAttacking && a.hitCooldown <= 0 && absDx < (hasSwords ? 112 : 90) && absDy < 78) {
          const dmg = hasSwords ? 38 : 24;
          a.hp = Math.max(0, a.hp - dmg);
          if (typeof player.energy === 'number' && typeof player.maxEnergy === 'number') {
            player.energy = Math.min(player.maxEnergy, player.energy + 1);
          }
          a.hitFlash = 0.24;
          a.hitCooldown = 0.28;
          a.hurtTimer = 0.28;
          a.state = 'hurt';
          a.vx = -a.facing * 120;
          if (a.fighter) a.fighter.setAction('hurt');
          this.floatNums.push({
            x: a.x + (Math.random() - 0.5) * 14, y: a.y - 104, vy: -70,
            text: hasSwords ? `-${dmg}!` : `-${dmg}`, color: hasSwords ? '#ffe26a' : '#dce6f0',
            big: hasSwords, life: 0, maxLife: 0.72
          });
          this._spawnDustPetals(a.x, a.y - 54, 10, false);
          if (this.shinobiVfx) this.shinobiVfx.spawnSteelSparks(a.x, a.y - 52, 8, 1.0);
          if (window.sakuraAudio) window.sakuraAudio.playHitEnemy(hasSwords, true, a.hp <= 0);
          if (a.hp <= 0) {
            a.alive = false;
            a.state = 'dead';
            a.deadTimer = 0;
            if (a.fighter) a.fighter.setAction('dead');
            this._spawnDustPetals(a.x, a.y - 52, 20, true);
            continue;
          }
        }

        if (a.state === 'hurt') {
          a.hurtTimer -= dt;
          a.vx *= Math.pow(0.05, dt);
          if (a.hurtTimer <= 0) {
            a.state = 'idle';
            if (a.fighter) a.fighter.setAction('idle');
          }
        } else if (a.state === 'leap') {
          // Pagoda Red Ninja rare 360° vault-leap cleanly over Kael to the other side of the balcony!
          a.vx = lerp(a.vx, a.leapDir * 285, clamp(dt * 5, 0, 1));
          a.facing = a.leapDir;
          a.vy += 1650 * dt;
          a.y += a.vy * dt;
          if (a.fighter && a.fighter.state !== 'vaultLeap') a.fighter.setAction('vaultLeap');
          if (a.y >= a.baseY) {
            a.y = a.baseY;
            a.vy = 0;
            a.onGround = true;
            a.vx *= 0.2;
            a.facing = px >= a.x ? 1 : -1;
            if (this.shinobiVfx) this.shinobiVfx.spawnDust(a.x, a.y, 4, 0.8);
            // Instant turn & surprise sword attack upon landing on the other side of Kael!
            if (Math.abs(px - a.x) <= 175 && absDy < 75) {
              const move = a.moves[a.moveIdx++ % a.moves.length];
              a.state = 'attack';
              a.attackType = move;
              a.stateTimer = 0;
              a.attackDuration = 0.92 / a.attackSpeed;
              a.attackHitDone = false;
              if (a.fighter) a.fighter.setAction(move);
            } else {
              a.state = 'idle';
              if (a.fighter) a.fighter.setAction('idle');
            }
          }
        } else if (a.state === 'attack') {
          a.stateTimer += dt;
          const p = clamp(a.stateTimer / a.attackDuration, 0, 1);
          a.vx = (p > 0.16 && p < 0.62) ? a.facing * 95 : a.vx * Math.pow(0.06, dt);
          if (!a.attackHitDone && p >= 0.40) {
            a.attackHitDone = true;
            const liveX = a.fighter ? (a.fighter.homeX + a.fighter.offsetX) : a.x;
            if (Math.abs(px - liveX) <= 118 && absDy < 72 && ((px - liveX) * a.facing >= -26 || a.attackType === 'zDepthSpin')) {
              this._hitPlayer(player, 9, a.facing, 'Red Shinobi Kenjutsu!', 'mid', a.y - 52);
            }
          }
          if (a.stateTimer >= a.attackDuration) {
            a.state = 'idle';
            a.stateTimer = 0;
            a.meleeCooldown = 0.55;
            if (a.fighter) {
              a.fighter.offsetX = 0;
              a.fighter.offsetY = 0;
              a.fighter.setAction('idle');
            }
          }
        } else if (a.state === 'throw') {
          a.stateTimer += dt;
          a.vx *= Math.pow(0.05, dt);
          if (a.stateTimer >= 0.42) {
            a.state = 'idle';
            a.stateTimer = 0;
            a.shootCooldown = 1.9 + (i % 2) * 0.45;
            if (a.fighter) a.fighter.setAction('idle');
          }
        } else {
          if (a.leapCooldown > 0) a.leapCooldown = Math.max(0, a.leapCooldown - dt);
          const corneredOnBalcony = (a.x < a.minX + 65 && a.facing > 0) || (a.x > a.maxX - 65 && a.facing < 0);
          if (absDy < 75 && absDx < 155 && a.onGround && a.leapCooldown <= 0 &&
              (corneredOnBalcony || Math.random() < 0.0022)) {
            a.state = 'leap';
            a.leapDir = a.facing;
            a.vy = -580;
            a.vx = a.facing * 285;
            a.onGround = false;
            a.leapCooldown = 8.5 + Math.random() * 3.5;
            if (a.fighter) a.fighter.setAction('vaultLeap');
            if (this.shinobiVfx) this.shinobiVfx.spawnDust(a.x, a.y, 5, 0.85);
          } else if (absDy < 75 && absDx <= 135 && a.meleeCooldown <= 0) {
            const move = a.moves[a.moveIdx++ % a.moves.length];
            a.state = 'attack';
            a.attackType = move;
            a.stateTimer = 0;
            a.attackDuration = (move === 'zDepthSpin' ? 1.15 : 0.92) / a.attackSpeed;
            a.attackHitDone = false;
            if (a.fighter) a.fighter.setAction(move);
          } else if (absDy < 75 && absDx > 135 && absDx < 440) {
            // Pace smoothly along the balcony toward Kael (controlled ninja speed!)
            a.state = 'chase';
            a.vx = lerp(a.vx, a.facing * a.speed, clamp(dt * 10, 0, 1));
          } else {
            a.state = 'idle';
            a.vx *= Math.pow(0.06, dt);
          }

          // Mid/Long-range Crimson Shuriken Throw (full [E] Counter-Leap support!)
          if (a.state !== 'attack' && absDx > 155 && absDx < 580 && absDy < 145) {
            a.shootCooldown -= dt;
            if (a.shootCooldown <= 0) {
              a.state = 'throw';
              a.stateTimer = 0;
              this.arrows.push({
                x: a.x + a.facing * 24,
                y: a.y - 54,
                vx: a.facing * 490,
                vy: clamp((pyMid - (a.y - 54)) * 0.35, -70, 70),
                dir: a.facing,
                rot: 0,
                ownerX: a.x,
                life: 0,
                maxLife: 1.65
              });
              if (a.fighter) a.fighter.setAction('twinHorizontal');
              if (this.shinobiVfx) this.shinobiVfx.spawnSteelSparks(a.x + a.facing * 20, a.y - 54, 6, 0.85);
              if (window.sakuraAudio && typeof window.sakuraAudio.playEnemyAttack === 'function') {
                window.sakuraAudio.playEnemyAttack('shuriken');
              }
            }
          }
        }

        // Clamp Red Ninja safely inside their Pagoda story balcony & maintain clean 72px spacing from Kael!
        a.x = clamp(a.x + a.vx * dt, a.minX, a.maxX);
        if (!player.isDodging && a.state !== 'leap' && absDy < 56) {
          const dxP = a.x - px;
          const minDist = 72;
          if (Math.abs(dxP) < minDist) {
            const sgn = Math.abs(dxP) > 0.5 ? (dxP > 0 ? 1 : -1) : (player.facing || 1);
            a.x = clamp(px + sgn * minDist, a.minX, a.maxX);
            if (a.vx * sgn < 0) a.vx = 0;
          }
        }
        const moved = Math.abs(a.x - prevX);
        if (a.fighter) {
          if (a.state === 'chase' || a.state === 'idle') {
            if (moved > 0.65) {
              if (a.fighter.state !== 'sprint') a.fighter.setAction('sprint');
            } else if (a.fighter.state !== 'idle') {
              a.fighter.setAction('idle');
            }
          }
          const animDt = a.state === 'attack' ? dt * a.attackSpeed : dt;
          a.fighter.facing = a.facing;
          a.fighter.hitFlash = a.hitFlash;
          a.fighter.update(animDt, time, a.x, a.y);
          if (!player.isDodging && a.state !== 'leap' && absDy < 56) {
            const baseSide = a.x >= px ? 1 : -1;
            const liveX = a.fighter.homeX + a.fighter.offsetX;
            const minVisualDist = 66;
            if (baseSide > 0 && liveX < px + minVisualDist) {
              a.fighter.offsetX = (px + minVisualDist) - a.fighter.homeX;
            } else if (baseSide < 0 && liveX > px - minVisualDist) {
              a.fighter.offsetX = (px - minVisualDist) - a.fighter.homeX;
            }
          }
        }
      }

      // Update Spinning Crimson Steel Shurikens (Full [E] Projectile Counter-Leap Support!)
      for (let i = this.arrows.length - 1; i >= 0; i--) {
        const ar = this.arrows[i];
        ar.life += dt;
        ar.x += ar.vx * dt;
        ar.y += ar.vy * dt;
        ar.rot = (ar.rot || 0) + dt * 22 * ar.dir;
        if (ar.life >= ar.maxLife) { this.arrows.splice(i, 1); continue; }

        if (Math.abs(ar.x - px) < 28 && ar.y > player.y + 4 && ar.y < feetY - 6) {
          if (player.isDodging) continue;
          if (player.isGuarding && typeof player._onProjectileCounterLeap === 'function') {
            player._onProjectileCounterLeap(ar.ownerX, ar.x, ar.y);
            this._spawnDustPetals(ar.x, ar.y, 10, true);
            this.arrows.splice(i, 1);
            continue;
          }
          this._hitPlayer(player, 9, ar.dir, 'Red Shinobi Shuriken!', ar.y < player.y + 42 ? 'high' : 'mid', ar.y);
          this.arrows.splice(i, 1);
        }
      }

      // 6. Check Reaching the Grand 880px Top Roof Boss Arena!
      if (!this.summitReached && player.onGround && Math.abs(feetY - ROOF_Y) < 12 && px >= this.bossArena.x1 && px <= this.bossArena.x2) {
        this.summitReached = true;
        this.summitBannerTimer = 5.0;
        this._spawnDustPetals(px, ROOF_Y - 12, 30, true);
        if (window.sakuraAudio) window.sakuraAudio.playVictoryChime();
      }

      // 7. Giant Swinging Ō-Chōchin Temple Lantern Grapple Chain (Story 3 Right Abyss!)
      const ls = this.lanternSwing;
      if (ls.cooldown > 0) ls.cooldown = Math.max(0, ls.cooldown - dt);
      if (!ls.grabbed) {
        ls.angle = Math.sin(time * 1.85) * 0.46;
        ls.angVel = Math.cos(time * 1.85) * 0.46 * 1.85;
        ls.lanternX = ls.pivotX + Math.sin(ls.angle) * ls.length;
        ls.lanternY = ls.pivotY + Math.cos(ls.angle) * ls.length;

        if (ls.cooldown <= 0 && !player.onGround && Math.hypot(px - ls.lanternX, pyMid - ls.lanternY) < 58) {
          ls.grabbed = true;
          ls.angVel = clamp((player.vx / ls.length) * 1.25 + (player.facing * 1.4), -3.2, 3.2);
          player.spinAngle = 0; player.yawAngle = 0;
          if (window.sakuraAudio) window.sakuraAudio.playVineGrab();
        }
        return false;
      }

      const moveDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const gravAcc = -(14.8 / (ls.length / 60)) * Math.sin(ls.angle);
      ls.angVel += (gravAcc + moveDir * 4.2) * dt;
      ls.angVel *= Math.exp(-dt * 0.35);
      ls.angle = clamp(ls.angle + ls.angVel * dt, -1.18, 1.18);
      ls.lanternX = ls.pivotX + Math.sin(ls.angle) * ls.length;
      ls.lanternY = ls.pivotY + Math.cos(ls.angle) * ls.length;

      player.x = ls.lanternX - player.w * 0.5;
      player.y = ls.lanternY - 22;
      player.vx = 0; player.vy = 0; player.onGround = false;
      if (moveDir !== 0) { player.facing = moveDir; player.visualFacing = moveDir; }

      if (keys.jumpPressed || keys.up) {
        ls.grabbed = false;
        ls.cooldown = 0.45;
        const tangVx = Math.cos(ls.angle) * ls.angVel * ls.length;
        player.vx = clamp(tangVx * 1.05 + (moveDir || player.facing) * 180, -440, 440);
        player.vy = -595;
        player.onGround = false;
        player.squashX = 0.85; player.squashY = 1.16;
        this._spawnDustPetals(ls.lanternX, ls.lanternY, 12, true);
        if (window.sakuraAudio) window.sakuraAudio.playVineLaunch();
        return false;
      }

      const p = player.pose;
      const lag = clamp(-ls.angVel * 14 * player.facing, -28, 28);
      const blend = Math.min(1, dt * 18);
      p.bobY = lerp(p.bobY, 0, blend); p.torsoLean = lerp(p.torsoLean, lag * 0.45, blend);
      p.headTilt = lerp(p.headTilt, -8, blend);
      p.fShoulder = lerp(p.fShoulder, -155, blend); p.fElbow = lerp(p.fElbow, -12, blend);
      p.bShoulder = lerp(p.bShoulder, -148, blend); p.bElbow = lerp(p.bElbow, -14, blend);
      p.fHip = lerp(p.fHip, -22 + lag, blend); p.fKnee = lerp(p.fKnee, 52, blend);
      p.bHip = lerp(p.bHip, 12 + lag, blend); p.bKnee = lerp(p.bKnee, 44, blend);
      p.secondary = lerp(p.secondary, -24 - lag, blend);
      return true;
    }

    // =========================================================================
    // SYNC CANONICAL HIGH-DETAIL FOREST BOWMAN SVG RIGS (Zero-Reflow 100+ FPS!)
    // =========================================================================
    // Red Ninjas render directly on Canvas2D via ShinobiFighter — no SVG sync needed!
    syncSVGs() {}

    // =========================================================================
    // PRE-BAKED ULTRA-DETAILED 7-STORY EVENING SAKURA PAGODA CITADEL (1360x1600)
    // =========================================================================
    _getSprite() {
      if (this._sprite) return this._sprite;

      const W = 1360;
      const H = 1600;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d');
      const rng = makeRng(77419);
      const cx = W * 0.5;
      const baseY = 1546;

      // Ornate Stepped Wooden Eave Brackets (Tokyō) beneath every Kawara roof!
      const drawTokyoBrackets = (yBeam, halfW) => {
        g.fillStyle = '#631520';
        g.fillRect(cx - halfW, yBeam, halfW * 2, 10);
        for (let bx = -halfW + 18; bx <= halfW - 18; bx += 38) {
          g.fillStyle = '#9e2330';
          g.strokeStyle = '#240910';
          g.lineWidth = 1.2;
          g.fillRect(cx + bx - 10, yBeam + 2, 20, 6);
          g.strokeRect(cx + bx - 10, yBeam + 2, 20, 6);
          g.fillStyle = '#f2be6b';
          g.fillRect(cx + bx - 6, yBeam + 8, 12, 5);
          g.strokeRect(cx + bx - 6, yBeam + 8, 12, 5);
        }
      };

      // Sculpted Curved Kawara Tiled Roof + Gilded Onigawara Corner Ridge Ornaments!
      const drawPagodaRoof = (yTop, halfTopW, halfBotW, thickness, isBossDeck) => {
        const yBot = yTop + thickness;
        // Stepped Tokyō bracket support cornice under eave!
        drawTokyoBrackets(yBot + 4, halfBotW - 22);

        g.fillStyle = '#140918';
        g.beginPath();
        g.moveTo(cx - halfBotW - 14, yBot + 4);
        g.lineTo(cx + halfBotW + 14, yBot + 4);
        g.lineTo(cx + halfBotW - 12, yBot + 15);
        g.lineTo(cx - halfBotW + 12, yBot + 15);
        g.closePath();
        g.fill();

        const rGrad = g.createLinearGradient(0, yTop - 8, 0, yBot + 6);
        rGrad.addColorStop(0.0, isBossDeck ? '#5a3458' : '#472a4a');
        rGrad.addColorStop(0.45, '#2b1936');
        rGrad.addColorStop(1.0, '#160b1e');
        g.fillStyle = rGrad;
        g.strokeStyle = '#100714';
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(cx - halfTopW, yTop);
        g.lineTo(cx + halfTopW, yTop);
        g.quadraticCurveTo(cx + (halfTopW + halfBotW) * 0.52, yBot - 4, cx + halfBotW + 26, yBot - 11);
        g.lineTo(cx + halfBotW + 11, yBot + 6);
        g.lineTo(cx - halfBotW - 11, yBot + 6);
        g.lineTo(cx - halfBotW - 26, yBot - 11);
        g.quadraticCurveTo(cx - (halfTopW + halfBotW) * 0.52, yBot - 4, cx - halfTopW, yTop);
        g.closePath();
        g.fill();
        g.stroke();

        // Detailed layered horizontal + vertical Kawara tile ribs catching sunset gold!
        g.strokeStyle = 'rgba(18, 9, 26, 0.55)';
        g.lineWidth = 1.1;
        g.beginPath();
        g.moveTo(cx - halfTopW - 16, yTop + thickness * 0.45);
        g.lineTo(cx + halfTopW + 16, yTop + thickness * 0.45);
        g.stroke();

        g.strokeStyle = 'rgba(255, 188, 148, 0.28)';
        g.lineWidth = 1.5;
        for (let dx = -halfTopW + 14; dx <= halfTopW - 14; dx += 18) {
          const frac = dx / Math.max(1, halfTopW);
          g.beginPath();
          g.moveTo(cx + dx, yTop + 2);
          g.lineTo(cx + frac * halfBotW, yBot + 4);
          g.stroke();
        }
        // Scalloped circular eave tiles (Nokimarugawara) with gilded inner dot
        for (let dx = -halfBotW + 4; dx <= halfBotW - 4; dx += 18) {
          g.fillStyle = '#cf8c6c';
          g.beginPath(); g.arc(cx + dx, yBot + 3.5, 3.2, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#ffe5b0';
          g.beginPath(); g.arc(cx + dx - 0.6, yBot + 2.8, 1.1, 0, Math.PI * 2); g.fill();
        }

        // Gleaming sunset-gold ridge crest & sculpted Onigawara corner dragon-tile ornaments!
        g.strokeStyle = isBossDeck ? '#ffd892' : '#eda47b';
        g.lineWidth = isBossDeck ? 3.4 : 2.3;
        g.beginPath(); g.moveTo(cx - halfTopW + 2, yTop + 1); g.lineTo(cx + halfTopW - 2, yTop + 1); g.stroke();
        for (const side of [-1, 1]) {
          const ox = cx + side * (halfBotW + 21);
          const oy = yBot - 9;
          g.fillStyle = '#f5c26b';
          g.strokeStyle = '#381b10';
          g.lineWidth = 1.4;
          g.beginPath();
          g.arc(ox, oy, 5.2, 0, Math.PI * 2);
          g.fill(); g.stroke();
          g.beginPath();
          g.moveTo(ox, oy - 4);
          g.quadraticCurveTo(ox + side * 6, oy - 12, ox + side * 2, oy - 15);
          g.quadraticCurveTo(ox - side * 2, oy - 10, ox - side * 2, oy - 4);
          g.fill(); g.stroke();
        }
      };

      // Glowing Warm Evening Shoji Lattice Screen with Soft Silhouetted Bamboo / Sakura Interior!
      const drawShojiWindow = (wx, wy, ww, wh, isArch) => {
        g.fillStyle = 'rgba(255, 198, 112, 0.24)';
        g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
        const wGrad = g.createLinearGradient(0, wy, 0, wy + wh);
        wGrad.addColorStop(0, '#fff5c4');
        wGrad.addColorStop(0.52, '#ffc96c');
        wGrad.addColorStop(1, '#e68542');
        g.save();
        g.beginPath();
        if (isArch) {
          g.moveTo(wx, wy + wh);
          g.lineTo(wx, wy + wh * 0.40);
          g.quadraticCurveTo(wx, wy, wx + ww * 0.5, wy);
          g.quadraticCurveTo(wx + ww, wy, wx + ww, wy + wh * 0.40);
          g.lineTo(wx + ww, wy + wh);
        } else {
          g.rect(wx, wy, ww, wh);
        }
        g.closePath();
        g.fillStyle = wGrad;
        g.fill();
        g.clip();

        // Soft warm interior shadow of hanging lantern / bamboo silhouette behind rice-paper screen!
        g.strokeStyle = 'rgba(138, 62, 34, 0.24)';
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(wx + ww * 0.22, wy + wh);
        g.quadraticCurveTo(wx + ww * 0.34, wy + wh * 0.55, wx + ww * 0.18, wy + 8);
        g.moveTo(wx + ww * 0.28, wy + wh * 0.62);
        g.lineTo(wx + ww * 0.52, wy + wh * 0.48);
        g.stroke();
        g.fillStyle = 'rgba(156, 70, 38, 0.20)';
        g.beginPath();
        g.ellipse(wx + ww * 0.52, wy + wh * 0.48, 8, 3, -0.35, 0, Math.PI * 2);
        g.ellipse(wx + ww * 0.42, wy + wh * 0.32, 7, 2.5, 0.3, 0, Math.PI * 2);
        g.fill();

        // Crisp dark cedar Shoji Kumiko wooden lattice grid
        g.strokeStyle = 'rgba(50, 20, 22, 0.76)';
        g.lineWidth = 1.25;
        const cols = Math.max(2, Math.round(ww / 16));
        const rows = Math.max(2, Math.round(wh / 16));
        for (let i = 1; i < cols; i++) {
          const lx = wx + (ww * i) / cols;
          g.beginPath(); g.moveTo(lx, wy); g.lineTo(lx, wy + wh); g.stroke();
        }
        for (let j = 1; j < rows; j++) {
          const ly = wy + (wh * j) / rows;
          g.beginPath(); g.moveTo(wx, ly); g.lineTo(wx + ww, ly); g.stroke();
        }
        g.restore();

        // Outer carved lacquer frame
        g.strokeStyle = '#30131a';
        g.lineWidth = 2.2;
        g.beginPath();
        if (isArch) {
          g.moveTo(wx, wy + wh);
          g.lineTo(wx, wy + wh * 0.40);
          g.quadraticCurveTo(wx, wy, wx + ww * 0.5, wy);
          g.quadraticCurveTo(wx + ww, wy, wx + ww, wy + wh * 0.40);
          g.lineTo(wx + ww, wy + wh);
        } else {
          g.rect(wx, wy, ww, wh);
        }
        g.closePath();
        g.stroke();
      };

      const drawBalconyRail = (rx1, rx2, ry) => {
        g.strokeStyle = '#2d0f16';
        g.lineWidth = 5.2;
        g.beginPath();
        g.moveTo(rx1, ry - 19); g.lineTo(rx2, ry - 19);
        g.moveTo(rx1, ry - 9);  g.lineTo(rx2, ry - 9);
        g.stroke();
        g.strokeStyle = '#c42d3a';
        g.lineWidth = 3.0;
        g.stroke();
        for (let px = rx1; px <= rx2; px += 46) {
          g.fillStyle = '#a82330';
          g.fillRect(px - 2.6, ry - 23, 5.2, 23);
          // Ornate golden Giboshi onion-dome post finial!
          g.fillStyle = '#f5c46c';
          g.strokeStyle = '#361810'; g.lineWidth = 1.0;
          g.beginPath(); g.arc(px, ry - 24, 3.6, 0, Math.PI * 2); g.fill(); g.stroke();
        }
      };

      // 1. COLOSSAL ANCIENT TWILIGHT CRIMSON SAKURA TREES CRADLING THE PAGODA!
      const drawGiantWingSakura = (side) => {
        const tx = cx + side * 495;
        g.lineCap = 'round';
        g.strokeStyle = '#1e0d14';
        g.lineWidth = 42;
        g.beginPath();
        g.moveTo(tx, baseY + 10);
        g.bezierCurveTo(tx + side * 45, baseY - 380, tx - side * 25, baseY - 760, tx + side * 12, baseY - 1160);
        g.stroke();
        g.strokeStyle = '#401e28';
        g.lineWidth = 28;
        g.stroke();
        g.strokeStyle = '#6e3740';
        g.lineWidth = 5;
        g.stroke();

        const boughs = [
          [tx + side * 16, baseY - 360, tx - side * 70, baseY - 460, 14],
          [tx - side * 6,  baseY - 780, tx + side * 80, baseY - 915, 16],
          [tx + side * 8,  baseY - 1120, tx - side * 95, baseY - 1295, 15]
        ];
        for (const [x1, y1, x2, y2, lw] of boughs) {
          g.strokeStyle = '#241017'; g.lineWidth = lw + 5;
          g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) * 0.5, y1 - 45, x2, y2); g.stroke();
          g.strokeStyle = '#4c242e'; g.lineWidth = lw; g.stroke();
        }

        const puffs = [
          { x: tx + side * 48,  y: baseY - 430,  r: 84 },
          { x: tx - side * 34,  y: baseY - 680,  r: 78 },
          { x: tx + side * 68,  y: baseY - 920,  r: 90 },
          { x: tx + side * 24,  y: baseY - 1180, r: 94 },
          { x: tx - side * 82,  y: baseY - 1300, r: 80 }
        ];
        for (let i = 0; i < puffs.length; i++) {
          const p = puffs[i];
          const sp = bakeCrimsonCluster(p.r, 9200 + (side > 0 ? 700 : 0) + i * 89);
          g.drawImage(sp, p.x - sp.width * 0.5, p.y - sp.height * 0.5);
        }
      };
      drawGiantWingSakura(-1);
      drawGiantWingSakura(1);

      // 2. MONUMENTAL ISHIGAKI CASTLE STONE FOUNDATION + MOSS & TRAILING CRIMSON IVY!
      const fTopY = baseY - 132;
      const fGrad = g.createLinearGradient(0, fTopY, 0, baseY + 12);
      fGrad.addColorStop(0, '#6c5466');
      fGrad.addColorStop(0.5, '#47364a');
      fGrad.addColorStop(1, '#281b2e');
      g.fillStyle = fGrad;
      g.strokeStyle = '#160b1b';
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(cx - 462, fTopY);
      g.lineTo(cx + 462, fTopY);
      g.lineTo(cx + 510, baseY + 12);
      g.lineTo(cx - 510, baseY + 12);
      g.closePath();
      g.fill(); g.stroke();

      g.save();
      g.clip();
      for (let row = 0; row < 6; row++) {
        const sy = fTopY + row * 24;
        let sx = cx - 516 + (row % 2) * 22;
        while (sx < cx + 516) {
          const sw = 40 + rng() * 34;
          const sh = 22 + rng() * 4;
          const tone = rng();
          g.fillStyle = tone < 0.34 ? '#755c6e' : (tone < 0.72 ? '#59445a' : '#413046');
          g.fillRect(sx + 1, sy + 1, sw - 2, sh - 2);
          g.fillStyle = 'rgba(255, 206, 178, 0.24)';
          g.fillRect(sx + 2, sy + 2, sw - 4, 3.2);
          g.strokeStyle = 'rgba(18, 9, 22, 0.76)';
          g.lineWidth = 1.4;
          g.strokeRect(sx + 1, sy + 1, sw - 2, sh - 2);
          // Subtle weathered hairline crack & mossy corner patch
          if (rng() < 0.35) {
            g.fillStyle = 'rgba(148, 62, 82, 0.42)';
            g.beginPath(); g.ellipse(sx + sw * 0.3, sy + 3, 7, 2.6, 0, 0, Math.PI * 2); g.fill();
          }
          sx += sw;
        }
      }
      // Creeping crimson Sakura blossom ivy draping down the fortress stone base!
      for (let iv = 0; iv < 14; iv++) {
        const ix = cx - 445 + iv * 68 + (rng() - 0.5) * 16;
        if (Math.abs(ix - cx) < 110) continue;
        const iLen = 42 + rng() * 68;
        g.strokeStyle = '#5e2336'; g.lineWidth = 2.0;
        g.beginPath(); g.moveTo(ix, fTopY + 4); g.quadraticCurveTo(ix + (rng() - 0.5) * 18, fTopY + iLen * 0.5, ix + (rng() - 0.5) * 16, fTopY + iLen); g.stroke();
        for (let lf = 1; lf <= 5; lf++) {
          const u = lf / 5.4;
          g.fillStyle = lf % 2 === 0 ? '#ff9ea8' : '#b83c58';
          g.beginPath(); g.arc(ix + Math.sin(u * 4) * 4, fTopY + 6 + iLen * u, 2.8, 0, Math.PI * 2); g.fill();
        }
      }
      g.restore();

      // Grand Ceremonial Stone Staircase + Crimson Noren Portal Banners!
      for (let st = 0; st < 8; st++) {
        const sw = 128 + st * 15;
        const sy = fTopY + 16 + st * 15;
        g.fillStyle = st % 2 === 0 ? '#8c6e7d' : '#735869';
        g.strokeStyle = '#1b0f20'; g.lineWidth = 1.8;
        g.fillRect(cx - sw * 0.5, sy, sw, 16); g.strokeRect(cx - sw * 0.5, sy, sw, 16);
        g.fillStyle = 'rgba(255, 212, 184, 0.28)';
        g.fillRect(cx - sw * 0.5 + 2, sy + 1, sw - 4, 2.8);
      }

      // Stepped Left Exterior Timber Climbing Porch with Diagonal Braces
      const porchY = baseY - 56;
      g.fillStyle = '#38181f';
      g.fillRect(cx - 618, porchY + 8, 13, 54);
      g.fillRect(cx - 492, porchY + 8, 13, 54);
      g.strokeStyle = '#4e2028'; g.lineWidth = 6;
      g.beginPath(); g.moveTo(cx - 612, porchY + 56); g.lineTo(cx - 492, porchY + 12); g.stroke();
      g.fillStyle = '#a32632'; g.strokeStyle = '#240b12'; g.lineWidth = 2;
      g.fillRect(cx - 635, porchY, 165, 13); g.strokeRect(cx - 635, porchY, 165, 13);
      g.fillStyle = '#f2b878'; g.fillRect(cx - 633, porchY + 1, 161, 3);
      drawBalconyRail(cx - 628, cx - 478, porchY);

      // 3. 5 TOWERING MULTI-TIER STORIES (baseY - 136 .. baseY - 1280)
      const stories = [
        { yBot: baseY - 136, yTop: baseY - 372, halfW: 410, eaveBot: 512, arch: false },
        { yBot: baseY - 372, yTop: baseY - 592, halfW: 382, eaveBot: 480, arch: true  },
        { yBot: baseY - 592, yTop: baseY - 816, halfW: 356, eaveBot: 452, arch: false },
        { yBot: baseY - 816, yTop: baseY - 1048, halfW: 332, eaveBot: 426, arch: true },
        { yBot: baseY - 1048, yTop: baseY - 1280, halfW: 312, eaveBot: 410, arch: false }
      ];

      for (let si = 0; si < stories.length; si++) {
        const st = stories[si];
        const wallH = st.yBot - st.yTop;
        const wallGrad = g.createLinearGradient(0, st.yTop, 0, st.yBot);
        wallGrad.addColorStop(0, '#c8a7a4');
        wallGrad.addColorStop(0.28, '#f2ded4');
        wallGrad.addColorStop(0.85, '#e2c7bf');
        wallGrad.addColorStop(1, '#b89496');

        g.fillStyle = wallGrad;
        g.strokeStyle = '#220e18'; g.lineWidth = 2.2;
        g.fillRect(cx - st.halfW, st.yTop, st.halfW * 2, wallH);
        g.strokeRect(cx - st.halfW, st.yTop, st.halfW * 2, wallH);

        const midY = st.yTop + wallH * 0.42;
        g.fillStyle = '#7d1b26';
        g.fillRect(cx - st.halfW - 6, midY, st.halfW * 2 + 12, 14);
        g.strokeRect(cx - st.halfW - 6, midY, st.halfW * 2 + 12, 14);
        g.fillStyle = '#f2be6b';
        for (let bx = -st.halfW + 24; bx <= st.halfW - 24; bx += 44) {
          g.fillRect(cx + bx - 4, midY + 3, 8, 8);
        }

        const winY = midY + 26;
        const winH = st.yBot - winY - 22;
        if (si === 4) {
          // Story 5: Deep recessed sanctuary alcove framing the Sacred Temple Bell Pavilion!
          g.fillStyle = '#1f0e1a';
          g.fillRect(cx - 114, midY + 14, 228, st.yBot - (midY + 14));
          drawShojiWindow(cx - 262, winY, 96, winH, true);
          drawShojiWindow(cx + 166, winY, 96, winH, true);
        } else {
          drawShojiWindow(cx - 58, winY - 4, 116, winH + 4, st.arch);
          drawShojiWindow(cx - 216, winY + 4, 92, winH - 4, st.arch);
          drawShojiWindow(cx + 124, winY + 4, 92, winH - 4, st.arch);
          if (st.halfW >= 360) {
            drawShojiWindow(cx - 344, winY + 8, 72, winH - 8, false);
            drawShojiWindow(cx + 272, winY + 8, 72, winH - 8, false);
          }
          // Story 1 Grand Crimson Noren Shrine Entrance Curtain over central portal!
          if (si === 0) {
            for (let nr = -1; nr <= 1; nr++) {
              g.fillStyle = '#9c1c2c'; g.strokeStyle = '#260a10'; g.lineWidth = 1.4;
              g.fillRect(cx + nr * 36 - 16, winY - 4, 32, 28);
              g.strokeRect(cx + nr * 36 - 16, winY - 4, 32, 28);
              g.fillStyle = '#ffd57a';
              g.beginPath(); g.arc(cx + nr * 36, winY + 10, 4.5, 0, Math.PI * 2); g.fill();
            }
          }
        }

        const topWinY = st.yTop + 22;
        const topWinH = Math.max(26, midY - topWinY - 14);
        for (let w = -2; w <= 2; w++) {
          const wx = cx + w * (st.halfW * 0.34) - 28;
          if (wx < cx - st.halfW + 18 || wx + 56 > cx + st.halfW - 18) continue;
          drawShojiWindow(wx, topWinY, 56, topWinH, false);
        }

        // Vermilion columns with gilded collar bands
        g.fillStyle = '#ab2431'; g.strokeStyle = '#260b12'; g.lineWidth = 1.6;
        const colFracs = [-1, -0.62, -0.28, 0.28, 0.62, 1];
        for (let k = 0; k < colFracs.length; k++) {
          const px = cx + st.halfW * colFracs[k];
          g.fillRect(px - 6.5, st.yTop, 13, wallH);
          g.strokeRect(px - 6.5, st.yTop, 13, wallH);
          g.fillStyle = '#f0be6a';
          g.fillRect(px - 7.5, st.yBot - 28, 15, 5);
          g.fillStyle = '#ab2431';
        }

        drawBalconyRail(cx - st.halfW - 26, cx + st.halfW + 26, st.yBot);
        drawPagodaRoof(st.yBot - 2, st.halfW + 46, st.eaveBot, 26, false);
      }

      // Outer Right Sunset Eave Balcony on Story 3-4 with ornate cedar truss
      const outY = baseY - 752;
      g.fillStyle = '#2e1522';
      g.beginPath();
      g.moveTo(cx + 420, outY + 46); g.lineTo(cx + 625, outY + 12); g.lineTo(cx + 625, outY + 24); g.lineTo(cx + 420, outY + 62);
      g.closePath(); g.fill();
      g.fillStyle = '#402542'; g.strokeStyle = '#120816'; g.lineWidth = 2;
      g.fillRect(cx + 490, outY, 165, 16); g.strokeRect(cx + 490, outY, 165, 16);
      g.fillStyle = '#f2b878'; g.fillRect(cx + 492, outY + 1, 161, 3);
      drawBalconyRail(cx + 498, cx + 648, outY);

      // 4. GRAND OPEN-AIR CEREMONIAL PAGODA ROOFTOP TERRACE ("UDA WAHALE" at baseY - 1280!)
      // Low-profile crimson-gold balustrade & flanking Shachihoko corner posts keep 100% of the Giant Orange Sunset wide open!
      const roofLocalY = baseY - 1280;
      const railTopY = roofLocalY - 30;

      // Low carved vermilion & gold ceremonial balustrade railing spanning the back of the rooftop stage
      g.fillStyle = '#33172c'; g.strokeStyle = '#120716'; g.lineWidth = 2.0;
      g.fillRect(cx - 368, roofLocalY - 11, 736, 11);
      g.strokeRect(cx - 368, roofLocalY - 11, 736, 11);

      // Vertical lacquered crimson balusters
      g.fillStyle = '#8c1d2c'; g.strokeStyle = '#1b0810'; g.lineWidth = 1.4;
      for (let rx = cx - 344; rx <= cx + 344; rx += 32) {
        if (Math.abs(rx - cx) < 34) continue; // leave center open for golden Sakura crest plaque
        g.fillRect(rx - 4, railTopY + 5, 8, 20);
        g.strokeRect(rx - 4, railTopY + 5, 8, 20);
      }

      // Twin horizontal crimson-lacquer & gold-trimmed handrails
      g.fillStyle = '#a82234'; g.strokeStyle = '#1a0810'; g.lineWidth = 1.8;
      g.fillRect(cx - 372, railTopY, 744, 7); g.strokeRect(cx - 372, railTopY, 744, 7);
      g.fillStyle = '#ffd275';
      g.fillRect(cx - 370, railTopY + 1, 740, 2.2);
      g.fillStyle = '#751828';
      g.fillRect(cx - 366, railTopY + 14, 732, 4);

      // Compact center gold-framed Sakura Crest plaque nestled cleanly inside the low railing
      g.fillStyle = '#251328'; g.strokeStyle = '#f5c26c'; g.lineWidth = 2.2;
      g.beginPath(); g.roundRect(cx - 28, railTopY - 6, 56, 34, 6); g.fill(); g.stroke();
      const crestY = railTopY + 11;
      g.fillStyle = '#ffda7e';
      for (let pet = 0; pet < 5; pet++) {
        const ang = -Math.PI * 0.5 + (pet * Math.PI * 2) / 5;
        g.save();
        g.translate(cx + Math.cos(ang) * 7.5, crestY + Math.sin(ang) * 7.5);
        g.rotate(ang);
        g.beginPath(); g.ellipse(0, 0, 6.2, 3.2, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      g.fillStyle = '#c43248';
      g.beginPath(); g.arc(cx, crestY, 3.4, 0, Math.PI * 2); g.fill();

      // Flanking Carved Terrace Corner Posts + Iconic Golden Shachihoko Finials (framing the sunset on left & right!)
      const drawShachihoko = (sx, dir) => {
        // Ornate vermilion & gold corner post
        g.fillStyle = '#8c1d2c'; g.strokeStyle = '#140710'; g.lineWidth = 2.0;
        g.fillRect(sx - 12, roofLocalY - 44, 24, 44); g.strokeRect(sx - 12, roofLocalY - 44, 24, 44);
        g.fillStyle = '#f2be68';
        g.fillRect(sx - 15, roofLocalY - 48, 30, 7); g.strokeRect(sx - 15, roofLocalY - 48, 30, 7);
        // Golden Shachihoko finial perched atop the corner post
        g.save(); g.translate(sx, roofLocalY - 48); g.scale(dir * 0.88, 0.88);
        g.fillStyle = '#ffd978'; g.strokeStyle = '#4a2612'; g.lineWidth = 1.9;
        g.beginPath();
        g.moveTo(-11, 0); g.quadraticCurveTo(-18, -28, -4, -44);
        g.quadraticCurveTo(10, -56, 19, -39); g.quadraticCurveTo(12, -28, 5, -25);
        g.quadraticCurveTo(14, -12, 11, 0); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#fff7cc';
        g.beginPath(); g.ellipse(-4, -26, 3.6, 10.5, 0.25, 0, Math.PI * 2); g.fill();
        g.restore();
      };
      drawShachihoko(cx - 366, -1);
      drawShachihoko(cx + 366, 1);

      drawPagodaRoof(roofLocalY - 2, 438, 488, 30, true);
      for (let p = 0; p < 68; p++) {
        const px = cx - 420 + rng() * 840;
        const py = roofLocalY + 2 + rng() * 9;
        g.fillStyle = p % 3 === 0 ? '#ffe5c4' : (p % 2 === 0 ? '#ff9aa8' : '#e0526c');
        g.beginPath(); g.ellipse(px, py, 3.0 + rng() * 2.0, 1.35, rng() * Math.PI, 0, Math.PI * 2); g.fill();
      }

      // Ornate Riveted Cast-Iron Rooftop Kagaribi Brazier Cages + Glowing Charcoal Logs!
      for (const side of [-1, 1]) {
        const bx = cx + side * 405;
        g.fillStyle = '#1f1624'; g.strokeStyle = '#0e0812'; g.lineWidth = 1.8;
        // Tripod wrought-iron legs with flared feet
        g.beginPath();
        g.moveTo(bx - 16, roofLocalY); g.lineTo(bx - 6, roofLocalY - 26);
        g.lineTo(bx + 6, roofLocalY - 26); g.lineTo(bx + 16, roofLocalY);
        g.closePath(); g.fill(); g.stroke();
        g.fillRect(bx - 3, roofLocalY - 26, 6, 26);
        // Riveted iron fire-cage basket with glowing ember bed inside!
        g.fillStyle = '#241826';
        g.beginPath();
        g.moveTo(bx - 20, roofLocalY - 40); g.lineTo(bx + 20, roofLocalY - 40);
        g.lineTo(bx + 13, roofLocalY - 23); g.lineTo(bx - 13, roofLocalY - 23);
        g.closePath(); g.fill(); g.stroke();
        // Glowing red-orange coals peeking through vertical iron cage bars!
        g.fillStyle = '#ff6a2e';
        g.beginPath(); g.ellipse(bx, roofLocalY - 35, 13, 5, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#140c16'; g.lineWidth = 2.0;
        for (let bar = -10; bar <= 10; bar += 5) {
          g.beginPath(); g.moveTo(bx + bar, roofLocalY - 40); g.lineTo(bx + bar * 0.72, roofLocalY - 24); g.stroke();
        }
        g.strokeStyle = '#e89d54'; g.lineWidth = 1.5;
        g.strokeRect(bx - 19, roofLocalY - 39, 38, 3.2);
      }

      this._sprite = { canvas: c, cx, baseY, w: W, h: H };
      return this._sprite;
    }

    renderBack(ctx, camX, camY, logicalW, logicalH, time) {
      const sx = PAGODA_CX - camX;
      if (sx < -780 || sx > logicalW + 780) return;
      const sy = BASE_Y - camY;
      if (sy < -160 || sy - 1560 > logicalH + 160) return;

      // 1. Pre-Baked 7-Story Monumental Sakura Pagoda Citadel (Clipped blit -> ONLY copies visible pixels for 100+ FPS!)
      const sp = this._getSprite();
      const dstX = Math.round(sx - sp.cx);
      const dstY = Math.round(sy - sp.baseY);
      const visX1 = Math.max(0, dstX);
      const visY1 = Math.max(0, dstY);
      const visX2 = Math.min(logicalW, dstX + sp.canvas.width);
      const visY2 = Math.min(logicalH, dstY + sp.canvas.height);
      const visW = visX2 - visX1;
      const visH = visY2 - visY1;
      if (visW > 0 && visH > 0) {
        ctx.drawImage(sp.canvas, visX1 - dstX, visY1 - dstY, visW, visH, visX1, visY1, visW, visH);
      }

      // 2. Live Swaying Glowing Chochin Paper Lanterns Under Every Story Eave
      if (this.bastion && typeof this.bastion._drawJapaneseLantern === 'function') {
        const mounts = [
          [-488, -110, true], [488, -110, false],
          [-456, -346, false], [456, -346, true],
          [-428, -566, true], [428, -566, false],
          [-402, -790, false], [402, -790, true],
          [-386, -1022, true], [386, -1022, false]
        ];
        for (let i = 0; i < mounts.length; i++) {
          const [ox, oy, isRed] = mounts[i];
          const ly = sy + oy;
          if (ly < -90 || ly > logicalH + 90) continue;
          this.bastion._drawJapaneseLantern(ctx, sx + ox, ly, time, i * 0.9, 0.92, isRed);
        }
      }

      // 3. ULTRA-DETAILED CRACKING / COLLAPSING CEDAR PLANK & KAWARA ROOF-TILE OVERHANGS!
      for (let i = 0; i < this.crackingTiles.length; i++) {
        const ct = this.crackingTiles[i];
        const mx = (ct.x1 + ct.x2) * 0.5 - camX;
        const my = ct.y + ct.dropY - camY;
        const w = ct.x2 - ct.x1;
        if (mx < -110 || mx > logicalW + 110 || my < -80 || my > logicalH + 140) continue;
        const alpha = ct.state === 'fallen' ? clamp(1 - ct.dropY / 125, 0, 1) : 1;
        if (alpha <= 0.02) continue;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(mx, my + 10);
        ctx.rotate(ct.tilt);

        // Carved dark cedar underside Tokyō support corbels with iron rivets!
        ctx.fillStyle = '#47221d';
        ctx.strokeStyle = '#170a0d'; ctx.lineWidth = 1.6;
        for (const bx of [-w * 0.34, w * 0.34]) {
          ctx.beginPath();
          ctx.moveTo(bx - 10, 6); ctx.lineTo(bx + 10, 6);
          ctx.lineTo(bx + (bx < 0 ? -4 : 4), 22); ctx.lineTo(bx + (bx < 0 ? -12 : 12), 22);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        // Heavy weathered cedar timber cross-plank with wood-grain streaks & iron corner bolts
        ctx.fillStyle = '#6b362b';
        ctx.beginPath(); ctx.roundRect(-w * 0.5, -2, w, 12, 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(28, 12, 10, 0.55)'; ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(-w * 0.44, 2); ctx.lineTo(w * 0.38, 2);
        ctx.moveTo(-w * 0.25, 6); ctx.lineTo(w * 0.44, 6);
        ctx.stroke();
        // Iron bolt rivets
        ctx.fillStyle = '#d9b584';
        ctx.beginPath();
        ctx.arc(-w * 0.42, 4, 2.0, 0, Math.PI * 2);
        ctx.arc(w * 0.42, 4, 2.0, 0, Math.PI * 2);
        ctx.fill();

        // Overlapping sculpted Kawara ceramic roof tiles lining the top surface!
        const tileCount = Math.max(5, Math.round(w / 18));
        const tw = w / tileCount;
        for (let t = 0; t < tileCount; t++) {
          const tx = -w * 0.5 + t * tw;
          ctx.fillStyle = t % 2 === 0 ? '#422546' : '#351d3a';
          ctx.strokeStyle = '#140818'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.roundRect(tx, -11, tw + 1, 11, 2.5); ctx.fill(); ctx.stroke();
          // Warm sunset apricot-gold tile ridge highlight
          ctx.fillStyle = ct.state === 'shaking' ? '#ffaa6e' : '#e09678';
          ctx.fillRect(tx + 2, -10, tw - 4, 2.6);
          // Circular ceramic tile front cap (Nokimarugawara)
          ctx.fillStyle = '#c48368';
          ctx.beginPath(); ctx.arc(tx + tw * 0.5, -1, 2.8, 0, Math.PI * 2); ctx.fill();
        }

        // Glowing jagged fracture cracks splitting through planks & tiles when shaking!
        if (ct.state === 'shaking' || ct.state === 'fallen') {
          ctx.strokeStyle = '#ffd978';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-24, -11); ctx.lineTo(-14, -2); ctx.lineTo(-20, 9);
          ctx.moveTo(8, -11);   ctx.lineTo(18, 0);   ctx.lineTo(10, 10);
          ctx.moveTo(32, -10);  ctx.lineTo(26, 2);   ctx.lineTo(34, 9);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. Unfolded Gilded Crimson Rooftop Steps (when Sacred Bell is rung!)
      if (this.bell.rung && this.bell.unfoldProg > 0.02) {
        const up = this.bell.unfoldProg;
        for (let i = 0; i < this.bellSteps.length; i++) {
          const bs = this.bellSteps[i];
          const w = (bs.x2 - bs.x1) * up;
          const bx = bs.x1 - camX, by = bs.y - camY;
          if (by < -60 || by > logicalH + 60) continue;
          ctx.fillStyle = '#a82232'; ctx.strokeStyle = '#240b12'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(bx, by, w, 16, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ffd980'; ctx.fillRect(bx + 2, by + 1, Math.max(0, w - 4), 3.6);
          // Gold filigree studs along side edge
          for (let sx2 = 12; sx2 < w - 10; sx2 += 24) {
            ctx.beginPath(); ctx.arc(bx + sx2, by + 9, 2.0, 0, Math.PI * 2); ctx.fill();
          }
        }
      }

      // 5. MAGICAL DOUBLE-HELIX SAKURA WIND-UPDRAFT COLUMNS & CARVED LOTUS INCENSE BRAZIERS!
      for (let i = 0; i < this.updrafts.length; i++) {
        const ud = this.updrafts[i];
        const ux = (ud.x1 + ud.x2) * 0.5 - camX;
        const uw = ud.x2 - ud.x1;
        const topSy = ud.topY - camY;
        const botSy = ud.botY - camY;
        if (ux < -130 || ux > logicalW + 130 || botSy < -40 || topSy > logicalH + 40) continue;

        // Ornate Carved Stone & Cast-Iron Lotus Incense Brazier Pedestal ("Kōro")
        ctx.fillStyle = '#332036'; ctx.strokeStyle = '#120816'; ctx.lineWidth = 1.9;
        // Stepped stone lotus base
        ctx.beginPath(); ctx.roundRect(ux - 32, botSy - 7, 64, 9, 3); ctx.fill(); ctx.stroke();
        // Curved cast-iron incense bowl with carved glowing Sakura vents!
        ctx.fillStyle = '#2c1c2f';
        ctx.beginPath();
        ctx.moveTo(ux - 26, botSy - 7);
        ctx.quadraticCurveTo(ux - 36, botSy - 18, ux - 30, botSy - 27);
        ctx.lineTo(ux + 30, botSy - 27);
        ctx.quadraticCurveTo(ux + 36, botSy - 18, ux + 26, botSy - 7);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // Ornate carved handles & rim trim
        ctx.strokeStyle = '#e0a25e'; ctx.lineWidth = 1.6;
        ctx.strokeRect(ux - 29, botSy - 26, 58, 3);
        // Glowing Sakura cutout vents in the iron bowl!
        ctx.fillStyle = ud.active ? (ud.requiresBell ? '#ffe082' : '#ff9eb8') : '#523c4e';
        for (let v = -1; v <= 1; v++) {
          ctx.beginPath(); ctx.arc(ux + v * 15, botSy - 16, 3.6, 0, Math.PI * 2); ctx.fill();
        }
        // Bed of incandescent glowing embers / incense coals at top of bowl
        if (ud.active) {
          ctx.fillStyle = ud.requiresBell ? 'rgba(255, 224, 132, 0.35)' : 'rgba(255, 168, 204, 0.35)';
          ctx.beginPath(); ctx.arc(ux, botSy - 28, 34, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffdf8c';
          ctx.beginPath(); ctx.ellipse(ux, botSy - 27, 24, 5.5, 0, 0, Math.PI * 2); ctx.fill();
        }

        if (!ud.active) continue;
        const colH = botSy - 26 - topSy;
        const midY = topSy + colH * 0.5;
        ctx.save();

        // Soft feathered multi-layered glowing wind-core aura (zero harsh edges!)
        ctx.fillStyle = ud.requiresBell ? 'rgba(255, 214, 148, 0.11)' : 'rgba(255, 164, 198, 0.10)';
        ctx.beginPath(); ctx.ellipse(ux, midY, uw * 0.44, colH * 0.49, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = ud.requiresBell ? 'rgba(255, 242, 196, 0.09)' : 'rgba(255, 218, 236, 0.09)';
        ctx.beginPath(); ctx.ellipse(ux, midY, uw * 0.20, colH * 0.45, 0, 0, Math.PI * 2); ctx.fill();

        // Intertwined Double-Helix Translucent Silk Wind Ribbons spiraling smoothly upward!
        ctx.lineCap = 'round';
        for (let strand = 0; strand < 2; strand++) {
          const phaseOff = strand * Math.PI;
          ctx.strokeStyle = strand === 0
            ? (ud.requiresBell ? 'rgba(255, 236, 174, 0.58)' : 'rgba(255, 214, 234, 0.56)')
            : (ud.requiresBell ? 'rgba(255, 174, 128, 0.44)' : 'rgba(255, 146, 188, 0.42)');
          ctx.lineWidth = strand === 0 ? 3.2 : 2.2;
          ctx.beginPath();
          const steps = 22;
          for (let s = 0; s <= steps; s++) {
            const u = s / steps;
            const wy = (botSy - 26) - u * colH;
            const env = Math.sin(u * Math.PI);
            const wx = ux + Math.sin(u * Math.PI * 3.5 - time * 6.2 + phaseOff) * (uw * 0.36 * (0.45 + 0.55 * env));
            if (s === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
          }
          ctx.stroke();
        }

        // Crisp vertical anime air-whoosh speed-lines + 16 twirling 3D Sakura petals & golden spirit motes!
        for (let p = 0; p < 16; p++) {
          const prog = (time * (0.95 + (p % 3) * 0.28) + p * 0.137) % 1;
          const py = (botSy - 26) - prog * colH;
          const env = Math.sin(prog * Math.PI);
          const px = ux + Math.sin(prog * 11 + p * 2.1 - time * 4.5) * (uw * 0.38 * (0.4 + 0.6 * env));
          if (p % 3 === 0) {
            // Fast upward wind speed-line
            ctx.strokeStyle = `rgba(255, 246, 236, ${(env * 0.52).toFixed(2)})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(px, py + 16); ctx.lineTo(px, py - 14); ctx.stroke();
          }
          ctx.globalAlpha = clamp(env * 1.15, 0, 0.95);
          if (p % 4 === 0) {
            // Shimmering golden spirit mote
            ctx.fillStyle = '#fff0b2';
            ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill();
          } else {
            // 3D tumbling Sakura blossom petal riding the vortex!
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(time * 5.2 + p * 1.3);
            ctx.fillStyle = p % 2 === 0 ? '#ffebf0' : (ud.requiresBell ? '#ffbd96' : '#ff94b8');
            ctx.beginPath(); ctx.ellipse(0, 0, 4.2, 2.0, 0, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
        }
        ctx.restore();
      }

      // 6. SWINGING PERFORATED HEAVY BRONZE TEMPLE CENSER + TRAILING INCENSE SMOKE!
      const cs = this.censer;
      const cpx = cs.pivotX - camX, cpy = cs.pivotY - camY;
      const csx = cs.x - camX, csy = cs.y - camY;
      if (csy > -100 && cpy < logicalH + 100) {
        // Soft curved amber incense smoke plume trailing behind the swinging censer!
        for (let i = 0; i < cs.trail.length; i++) {
          const sm = cs.trail[i];
          const a = clamp(1 - sm.life / sm.maxLife, 0, 1);
          ctx.fillStyle = `rgba(255, 212, 168, ${(a * 0.24).toFixed(2)})`;
          ctx.beginPath(); ctx.arc(sm.x - camX, sm.y - camY, sm.r, 0, Math.PI * 2); ctx.fill();
        }
        // Forged iron link chain
        ctx.strokeStyle = '#24141a'; ctx.lineWidth = 5.4;
        ctx.beginPath(); ctx.moveTo(cpx, cpy); ctx.lineTo(csx, csy); ctx.stroke();
        ctx.strokeStyle = '#d99e56'; ctx.lineWidth = 2.0; ctx.setLineDash([7, 5]); ctx.stroke();
        ctx.setLineDash([]);
        // Warm glow & chased hammered bronze incense orb with perforated vents!
        ctx.fillStyle = 'rgba(255, 152, 72, 0.30)';
        ctx.beginPath(); ctx.arc(csx, csy, cs.r + 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5e3c26'; ctx.strokeStyle = '#1b0e12'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(csx, csy, cs.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Ornate brass equatorial rim & glowing molten ember cutouts
        ctx.strokeStyle = '#e8b366'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(csx - cs.r, csy); ctx.lineTo(csx + cs.r, csy); ctx.stroke();
        ctx.fillStyle = '#ffcf6e';
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath(); ctx.arc(csx + k * 9, csy - 6, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(csx + k * 8, csy + 7, 2.5, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 7. GIANT SWINGING Ō-CHŌCHIN PALACE TEMPLE LANTERN GRAPPLE CHAIN!
      const ls = this.lanternSwing;
      const lpx = ls.pivotX - camX, lpy = ls.pivotY - camY;
      const lsx = ls.lanternX - camX, lsy = ls.lanternY - camY;
      if (lsy > -130 && lpy < logicalH + 130) {
        // Heavy wrought-iron chain links
        ctx.strokeStyle = '#260e16'; ctx.lineWidth = 5.8;
        ctx.beginPath(); ctx.moveTo(lpx, lpy); ctx.lineTo(lsx, lsy); ctx.stroke();
        ctx.strokeStyle = '#f0b664'; ctx.lineWidth = 2.2; ctx.setLineDash([7, 5]); ctx.stroke();
        ctx.setLineDash([]);

        // Soft twilight lantern halo
        ctx.fillStyle = 'rgba(255, 186, 102, 0.30)';
        ctx.beginPath(); ctx.arc(lsx, lsy, 48, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255, 224, 146, 0.26)';
        ctx.beginPath(); ctx.arc(lsx, lsy, 29, 0, Math.PI * 2); ctx.fill();

        // Ribbed Crimson-Silk Palace Lantern body + glowing core + golden Sakura Crest!
        ctx.fillStyle = '#d42c3c'; ctx.strokeStyle = '#260a12'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(lsx, lsy, 19, 25, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffdf88';
        ctx.beginPath(); ctx.ellipse(lsx, lsy, 11.5, 17, 0, 0, Math.PI * 2); ctx.fill();
        // Horizontal dark bamboo structural ribs
        ctx.strokeStyle = 'rgba(54, 14, 20, 0.55)'; ctx.lineWidth = 1.2;
        for (let r = -12; r <= 12; r += 6) {
          const rw = Math.sqrt(Math.max(0, 1 - (r / 25) * (r / 25))) * 19;
          ctx.beginPath(); ctx.moveTo(lsx - rw, lsy + r); ctx.lineTo(lsx + rw, lsy + r); ctx.stroke();
        }
        // Painted crimson Sakura emblem in center of lantern!
        ctx.fillStyle = '#b81e30';
        ctx.beginPath(); ctx.arc(lsx, lsy, 4.2, 0, Math.PI * 2); ctx.fill();
        // Gilded metal top & bottom lotus collars
        ctx.fillStyle = '#1e1018'; ctx.strokeStyle = '#f2be68'; ctx.lineWidth = 1.4;
        ctx.fillRect(lsx - 12, lsy - 28, 24, 6); ctx.strokeRect(lsx - 12, lsy - 28, 24, 6);
        ctx.fillRect(lsx - 12, lsy + 22, 24, 6); ctx.strokeRect(lsx - 12, lsy + 22, 24, 6);
        // Flowing 3-strand red-gold silk tassels!
        for (let ts = -1; ts <= 1; ts++) {
          ctx.strokeStyle = ts === 0 ? '#ffd878' : '#e03e4e';
          ctx.lineWidth = ts === 0 ? 2.6 : 1.8;
          ctx.beginPath();
          ctx.moveTo(lsx + ts * 4, lsy + 28);
          ctx.quadraticCurveTo(lsx + ts * 5 - ls.angVel * 3, lsy + 38, lsx + ts * 7 - ls.angVel * 6, lsy + 48);
          ctx.stroke();
        }
      }

      // 8. MUSEUM-GRADE SACRED ANCIENT BRONZE TEMPLE BELL PAVILION ("SHŌRŌ" + "BONSHŌ") ON STORY 5!
      const b = this.bell;
      const bx = b.x - camX, by = b.y - camY;
      if (by > -150 && by < logicalH + 140) {
        const bellSway = b.ringAnim > 0 ? Math.sin(time * 22) * 0.20 * b.ringAnim : Math.sin(time * 1.4) * 0.02;

        // Ornate Vermilion Bell-House Frame (Shōrō) with Golden Pillar Bases & Curved Kawara Mini-Roof!
        ctx.fillStyle = '#a82230'; ctx.strokeStyle = '#220a10'; ctx.lineWidth = 2.0;
        ctx.fillRect(bx - 64, by - 114, 12, 114); ctx.strokeRect(bx - 64, by - 114, 12, 114);
        ctx.fillRect(bx + 52, by - 114, 12, 114); ctx.strokeRect(bx + 52, by - 114, 12, 114);
        // Gilded metal pillar shoes & top collars
        ctx.fillStyle = '#f2be6b';
        ctx.fillRect(bx - 66, by - 10, 16, 10); ctx.fillRect(bx + 50, by - 10, 16, 10);
        ctx.fillRect(bx - 66, by - 112, 16, 7); ctx.fillRect(bx + 50, by - 112, 16, 7);
        // Carved cross-beam & miniature upturned Kawara Pavilion Roof
        ctx.fillStyle = '#8f1d2a';
        ctx.fillRect(bx - 74, by - 122, 148, 12); ctx.strokeRect(bx - 74, by - 122, 148, 12);
        ctx.fillStyle = '#2e1a38'; ctx.strokeStyle = '#120716'; ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(bx - 60, by - 142); ctx.lineTo(bx + 60, by - 142);
        ctx.quadraticCurveTo(bx + 76, by - 124, bx + 92, by - 124);
        ctx.lineTo(bx + 84, by - 116); ctx.lineTo(bx - 84, by - 116); ctx.lineTo(bx - 92, by - 124);
        ctx.quadraticCurveTo(bx - 76, by - 124, bx - 60, by - 142);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#ffd580'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(bx - 58, by - 141); ctx.lineTo(bx + 58, by - 141); ctx.stroke();

        // Braided Golden Shimenawa Sacred Rope + 3 Swaying White Shide Zigzag Paper Streamers!
        const shSw = Math.sin(time * 2.8) * 3.0;
        ctx.strokeStyle = '#dfb872'; ctx.lineWidth = 4.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx - 52, by - 108); ctx.quadraticCurveTo(bx, by - 98, bx + 52, by - 108); ctx.stroke();
        ctx.fillStyle = '#fff5ea';
        for (let k = -1; k <= 1; k++) {
          const sxp = bx + k * 30;
          ctx.beginPath();
          ctx.moveTo(sxp - 3, by - 103); ctx.lineTo(sxp + 3, by - 103);
          ctx.lineTo(sxp + 4 + shSw, by - 90); ctx.lineTo(sxp - 2 + shSw, by - 90);
          ctx.closePath(); ctx.fill();
        }

        // Sculpted Aged Patina Bronze Bell ("Bonshō") with Ryūzu Dragon Loop & 3 Rows of Nyū Sound-Bosses!
        ctx.save();
        ctx.translate(bx, by - 108);
        ctx.rotate(bellSway);
        if (b.rung) {
          ctx.fillStyle = 'rgba(255, 224, 132, 0.30)';
          ctx.beginPath(); ctx.arc(0, 52, 58, 0, Math.PI * 2); ctx.fill();
        }
        // Ryūzu dragon-head suspension ring + forged iron shackle
        ctx.strokeStyle = '#242b28'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(0, 12, 7, 0, Math.PI * 2); ctx.stroke();
        // Bell body silhouette (domed Kasagata crown -> fluted flared bronze skirt)
        ctx.fillStyle = b.rung ? '#9e7d47' : '#435e54';
        ctx.strokeStyle = '#141c1a'; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-22, 22);
        ctx.quadraticCurveTo(0, 8, 22, 22);
        ctx.quadraticCurveTo(28, 56, 36, 82);
        ctx.lineTo(-36, 82);
        ctx.quadraticCurveTo(-28, 56, -22, 22);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        // Metallic sunlit highlight sheen down left flank of bell
        ctx.fillStyle = b.rung ? 'rgba(255, 238, 174, 0.36)' : 'rgba(156, 206, 186, 0.28)';
        ctx.beginPath();
        ctx.moveTo(-16, 24); ctx.quadraticCurveTo(-20, 54, -24, 78);
        ctx.lineTo(-10, 78); ctx.quadraticCurveTo(-10, 54, -8, 24);
        ctx.closePath(); ctx.fill();
        // Horizontal relief bands (Ikenoma) & vertical framing ribs
        ctx.strokeStyle = b.rung ? '#ffe48e' : '#85a898'; ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(-24, 34); ctx.lineTo(24, 34);
        ctx.moveTo(-28, 56); ctx.lineTo(28, 56);
        ctx.moveTo(-34, 74); ctx.lineTo(34, 74);
        ctx.stroke();
        // 3 Rows of Raised Bronze Sound-Boss Studs ("Nyū")!
        ctx.fillStyle = b.rung ? '#ffea9e' : '#a8c9b8';
        for (let row = 0; row < 2; row++) {
          for (let col = -2; col <= 2; col++) {
            ctx.beginPath();
            ctx.arc(col * 9, 41 + row * 8, 2.1, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // Central Lotus Strike Medallion ("Tsukiza")
        ctx.fillStyle = b.rung ? '#ffe078' : '#7ea392';
        ctx.beginPath(); ctx.arc(0, 65, 6.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        // Heavy Hanging Horizontal Cedar Striking Ram ("Shumoku") that swings to strike the Bell!
        const ramShift = b.ramSwing > 0 ? Math.sin(b.ramSwing * Math.PI) * 34 : 0;
        const rx = bx - 68 + ramShift;
        const ry = by - 44;
        ctx.strokeStyle = '#c49a5c'; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bx - 56, by - 112); ctx.lineTo(rx - 14, ry);
        ctx.moveTo(bx - 38, by - 112); ctx.lineTo(rx + 14, ry);
        ctx.stroke();
        ctx.fillStyle = '#6e3c28'; ctx.strokeStyle = '#1f0f0c'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.roundRect(rx - 22, ry - 6, 44, 12, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e8b664'; ctx.fillRect(rx + 16, ry - 6, 5, 12);

        // Multi-Ring Expanding Golden Temple Bell Shockwave Halos!
        if (b.shockAlpha > 0.02) {
          ctx.save();
          ctx.strokeStyle = `rgba(255, 230, 146, ${b.shockAlpha.toFixed(2)})`;
          ctx.lineWidth = 5.0 * b.shockAlpha;
          ctx.beginPath(); ctx.arc(bx, by - 52, b.shockR, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        if (b.shock2Alpha > 0.02) {
          ctx.save();
          ctx.strokeStyle = `rgba(255, 174, 194, ${b.shock2Alpha.toFixed(2)})`;
          ctx.lineWidth = 3.2 * b.shock2Alpha;
          ctx.beginPath(); ctx.arc(bx, by - 52, b.shock2R, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }

      // 9. 3 Elite Red Ninjas (Akakage) on the Pagoda Balconies + Pure-Steel VFX + HP Bars!
      ctx.save();
      ctx.translate(-camX, -camY);
      for (let i = 0; i < this.archers.length; i++) {
        const a = this.archers[i];
        if (!a.alive && a.deadTimer > 2.4) continue;
        const asx = a.x - camX, asy = a.y - camY;
        if (asx < -120 || asx > logicalW + 120 || asy < -150 || asy > logicalH + 150) continue;
        if (a.fighter) a.fighter.draw(ctx, true);
      }
      if (this.shinobiVfx) this.shinobiVfx.draw(ctx);
      ctx.restore();

      for (let i = 0; i < this.archers.length; i++) {
        const a = this.archers[i];
        if (!a.alive) continue;
        const asx = a.x - camX, asy = a.y - camY;
        if (asx < -80 || asx > logicalW + 80 || asy < -120 || asy > logicalH + 120) continue;
        const pct = clamp(a.hp / a.maxHp, 0, 1);
        ctx.fillStyle = 'rgba(12, 16, 24, 0.86)';
        ctx.beginPath(); ctx.roundRect(asx - 24, asy - 110, 48, 7, 3.5); ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.roundRect(asx - 23, asy - 109, 46 * pct, 5, 2.5); ctx.fill();
      }

      // Spinning 4-Point Crimson Steel Shurikens (replaces wooden arrows!)
      for (let i = 0; i < this.arrows.length; i++) {
        const ar = this.arrows[i];
        const rx = ar.x - camX, ry = ar.y - camY;
        if (rx < -50 || rx > logicalW + 50 || ry < -50 || ry > logicalH + 50) continue;
        ctx.save();
        ctx.translate(rx, ry);
        // Crimson motion streak
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)'; ctx.lineWidth = 3.0;
        ctx.beginPath(); ctx.moveTo(-ar.dir * 26, 0); ctx.lineTo(0, 0); ctx.stroke();
        // Spinning 4-blade shuriken
        ctx.rotate(ar.rot || 0);
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let b = 0; b < 4; b++) {
          const ang = (b * Math.PI) / 2;
          ctx.lineTo(Math.cos(ang) * 11, Math.sin(ang) * 11);
          ctx.lineTo(Math.cos(ang + Math.PI / 4) * 3.8, Math.sin(ang + Math.PI / 4) * 3.8);
        }
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // 10. 3-LAYER ROARING ROOFTOP KAGARIBI FIRE BRAZIERS + RISING GLOWING EMBERS!
      const roofSy = ROOF_Y - camY;
      if (roofSy > -120 && roofSy < logicalH + 140) {
        const fireScale = this.bell.rung ? 1.24 : 0.68;
        for (let f = 0; f < 2; f++) {
          const side = f === 0 ? -1 : 1;
          const fx = sx + side * 405;
          const fy = roofSy - 39;
          const flick = (0.86 + 0.14 * Math.sin(time * 13 + f * 2.1) + 0.07 * Math.cos(time * 21 + f)) * fireScale;
          const sway = Math.sin(time * 8.5 + f * 1.6) * 4.5;

          // Layered evening firelight aura glow
          ctx.fillStyle = `rgba(255, 148, 62, ${(0.22 * flick).toFixed(2)})`;
          ctx.beginPath(); ctx.arc(fx, fy - 16, 66 * flick, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = `rgba(255, 224, 132, ${(0.36 * flick).toFixed(2)})`;
          ctx.beginPath(); ctx.arc(fx, fy - 14, 30 * flick, 0, Math.PI * 2); ctx.fill();

          // Layer 1: Deep crimson-scarlet outer licking flame tongues
          ctx.fillStyle = '#e8412a';
          ctx.beginPath();
          ctx.moveTo(fx - 15, fy);
          ctx.quadraticCurveTo(fx - 14, fy - 26 * flick, fx + sway * 1.1, fy - 46 * flick);
          ctx.quadraticCurveTo(fx + 14, fy - 24 * flick, fx + 15, fy);
          ctx.closePath(); ctx.fill();
          // Layer 2: Vibrant fiery amber-orange mid flame
          ctx.fillStyle = '#ff9036';
          ctx.beginPath();
          ctx.moveTo(fx - 10, fy);
          ctx.quadraticCurveTo(fx - 8, fy - 20 * flick, fx + sway * 0.8, fy - 35 * flick);
          ctx.quadraticCurveTo(fx + 9, fy - 18 * flick, fx + 10, fy);
          ctx.closePath(); ctx.fill();
          // Layer 3: Incandescent white-gold flame core
          ctx.fillStyle = '#fff3b8';
          ctx.beginPath();
          ctx.moveTo(fx - 5.5, fy);
          ctx.quadraticCurveTo(fx - 4, fy - 12 * flick, fx + sway * 0.4, fy - 21 * flick);
          ctx.quadraticCurveTo(fx + 4.5, fy - 11 * flick, fx + 5.5, fy);
          ctx.closePath(); ctx.fill();

          // Rising glowing embers swirling off each brazier!
          for (let em = 0; em < 4; em++) {
            const ep = (time * 0.65 + em * 0.25 + f * 0.4) % 1;
            const ex = fx + Math.sin(time * 5.2 + em * 2.1 + f) * (10 + ep * 14);
            const ey = fy - 18 - ep * 84 * fireScale;
            ctx.fillStyle = `rgba(255, 218, 128, ${((1 - ep) * 0.92).toFixed(2)})`;
            ctx.beginPath(); ctx.arc(ex, ey, 2.0 * (1 - ep * 0.45), 0, Math.PI * 2); ctx.fill();
          }
        }
      }

      // 11. Drifting High-Altitude Evening Sakura Petals, Wood/Tile Splinters & Particles
      for (let i = 0; i < this.ambientPetals.length; i++) {
        const pt = this.ambientPetals[i];
        const prog = (time * pt.speed + pt.phase) % 1;
        const px = sx + pt.ox - prog * 180 + Math.sin(time * 1.6 + pt.phase) * 24;
        const py = sy + pt.oy + prog * 140;
        if (px < -24 || px > logicalW + 24 || py < -24 || py > logicalH + 24) continue;
        ctx.fillStyle = pt.isGold ? '#ffe394' : (i % 2 === 0 ? '#ffd8c4' : '#ff8c9e');
        ctx.beginPath(); ctx.ellipse(px, py, pt.r * 1.25, pt.r * 0.58, time * 2 + pt.phase, 0, Math.PI * 2); ctx.fill();
      }
      for (let i = 0; i < this.splinters.length; i++) {
        const sp2 = this.splinters[i];
        const rx = sp2.x - camX, ry = sp2.y - camY;
        const a = clamp(1 - sp2.life / sp2.maxLife, 0, 1);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(rx, ry); ctx.rotate(sp2.rot);
        ctx.fillStyle = sp2.color; ctx.strokeStyle = sp2.edge; ctx.lineWidth = 1.0;
        ctx.fillRect(-sp2.w * 0.5, -sp2.h * 0.5, sp2.w, sp2.h);
        ctx.strokeRect(-sp2.w * 0.5, -sp2.h * 0.5, sp2.w, sp2.h);
        ctx.restore();
      }
      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];
        const rx = pt.x - camX, ry = pt.y - camY;
        const a = clamp(1 - pt.life / pt.maxLife, 0, 1);
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(rx, ry, pt.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    renderFrontHUD(fgCtx, camX, camY, logicalW, logicalH, time) {
      // Floating damage numbers on Pagoda Bowmen
      for (let i = 0; i < this.floatNums.length; i++) {
        const fn = this.floatNums[i];
        const fx = fn.x - camX, fy = fn.y - camY;
        if (fx < -40 || fx > logicalW + 40 || fy < -40 || fy > logicalH + 40) continue;
        const a = clamp(1 - (fn.life / fn.maxLife) * 0.9, 0, 1);
        fgCtx.save();
        fgCtx.globalAlpha = a;
        fgCtx.font = fn.big ? '900 17px -apple-system, BlinkMacSystemFont, sans-serif' : '800 13px -apple-system, BlinkMacSystemFont, sans-serif';
        fgCtx.textAlign = 'center';
        fgCtx.strokeStyle = 'rgba(10, 14, 20, 0.88)'; fgCtx.lineWidth = 3.2;
        fgCtx.strokeText(fn.text, fx, fy);
        fgCtx.fillStyle = fn.color; fgCtx.fillText(fn.text, fx, fy);
        fgCtx.restore();
      }

      // 1. Floating "[E] RING SACRED TEMPLE BELL" prompt on Story 5!
      const b = this.bell;
      if (!b.rung && b.nearPlayer) {
        const bx = b.x - camX;
        const by = b.y - 156 - camY + Math.sin(time * 4.5) * 4;
        if (bx > 40 && bx < logicalW - 40 && by > 40 && by < logicalH - 40) {
          fgCtx.save();
          fgCtx.fillStyle = 'rgba(22, 12, 28, 0.92)';
          fgCtx.strokeStyle = '#ffd580'; fgCtx.lineWidth = 2.0;
          fgCtx.beginPath(); fgCtx.roundRect(bx - 118, by - 16, 236, 32, 16); fgCtx.fill(); fgCtx.stroke();
          fgCtx.fillStyle = '#ffd580';
          fgCtx.beginPath(); fgCtx.roundRect(bx - 108, by - 10, 22, 20, 6); fgCtx.fill();
          fgCtx.fillStyle = '#1c1018';
          fgCtx.font = '900 12px -apple-system, BlinkMacSystemFont, sans-serif';
          fgCtx.textAlign = 'center'; fgCtx.textBaseline = 'middle';
          fgCtx.fillText('E', bx - 97, by + 0.5);
          fgCtx.fillStyle = '#fff4dc';
          fgCtx.font = '800 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
          fgCtx.textAlign = 'left';
          fgCtx.fillText('RING SACRED TEMPLE BELL', bx - 78, by + 0.5);
          fgCtx.restore();
        }
      }

      // 2. Swing Hint above Story 3's Giant Temple Lantern
      const ls = this.lanternSwing;
      if (!ls.grabbed) {
        const lx = ls.lanternX - camX;
        const ly = ls.lanternY - 48 - camY;
        if (lx > 60 && lx < logicalW - 60 && ly > 70 && ly < logicalH - 60) {
          fgCtx.save();
          fgCtx.globalAlpha = 0.75 + 0.22 * Math.sin(time * 3.8);
          fgCtx.fillStyle = 'rgba(22, 12, 28, 0.84)';
          fgCtx.strokeStyle = 'rgba(255, 206, 128, 0.80)'; fgCtx.lineWidth = 1.4;
          fgCtx.beginPath(); fgCtx.roundRect(lx - 66, ly - 12, 132, 24, 12); fgCtx.fill(); fgCtx.stroke();
          fgCtx.fillStyle = '#ffe6b8';
          fgCtx.font = '800 10.5px -apple-system, BlinkMacSystemFont, sans-serif';
          fgCtx.textAlign = 'center'; fgCtx.textBaseline = 'middle';
          fgCtx.fillText('JUMP TO SWING', lx, ly + 0.5);
          fgCtx.restore();
        }
      }

      // 3. Dramatic Summit Banner upon reaching the 880px Top Roof Boss Arena!
      if (this.summitBannerTimer > 0) {
        const a = clamp(this.summitBannerTimer / 0.8, 0, 1);
        fgCtx.save();
        fgCtx.globalAlpha = a;
        const cx = logicalW * 0.5;
        fgCtx.fillStyle = 'rgba(24, 12, 30, 0.92)';
        fgCtx.strokeStyle = '#ffd580'; fgCtx.lineWidth = 2.2;
        fgCtx.beginPath(); fgCtx.roundRect(cx - 210, 112, 420, 44, 22); fgCtx.fill(); fgCtx.stroke();
        fgCtx.fillStyle = '#fff0cc';
        fgCtx.font = '900 14px -apple-system, BlinkMacSystemFont, sans-serif';
        fgCtx.textAlign = 'center'; fgCtx.textBaseline = 'middle';
        fgCtx.fillText('PAGODA SUMMIT • BOSS ARENA REACHED', cx, 134);
        fgCtx.restore();
      }
    }
  }

  window.SakuraPagodaCitadel = SakuraPagodaCitadel;
})();
