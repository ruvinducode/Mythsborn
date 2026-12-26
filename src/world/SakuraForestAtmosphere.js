(function () {
  'use strict';

  /**
   * PROMPT 05 — Detailed Sakura Forest Visual Enhancement & Atmosphere
   * -------------------------------------------------------------------
   * Purely visual/atmospheric multi-layer Sakura forest renderer for HTML5 Canvas.
   * Does NOT modify ground layout, collision geometry, or player mechanics.
   *
   * Visual Features:
   * - Distant misty Japanese mountains & pastel sakura treeline parallax layers (0.14x, 0.26x, 0.42x)
   * - 5 hand-painted offscreen-baked Sakura tree variants (gnarled trunks, exposed roots,
   *   sweeping branches, layered pink-white blossom canopies & hanging weeping sprays)
   * - Naturally spaced midground Sakura trees with gentle wind sway & canopy ground shadows
   * - Ground-level pink sakura flowers, mossy accent stones & small forest plants near trunks
   * - Diagonal warm morning sunlight shafts passing through the trees
   * - Top-edge overhanging sakura branches & subtle bottom-edge foreground framing (never hides player!)
   * - Multi-depth tumbling falling cherry blossom petals (zero-GC pooled animation)
   */

  function makeRng(seed) {
    let s = seed >>> 0;
    return function next() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // =========================================================================
  // 1. HAND-PAINTED ANIME SAKURA TREE BAKER (5 Distinct Sizes & Shapes)
  // =========================================================================
  const TREE_SPECS = [
    { name: 'grand-ancient', seed: 9101, w: 460, h: 460, trunkW: 34, lean: 14, weeping: false, twin: false },
    { name: 'tall-temple', seed: 9202, w: 420, h: 490, trunkW: 26, lean: -18, weeping: false, twin: false },
    { name: 'weeping-sakura', seed: 9303, w: 440, h: 450, trunkW: 28, lean: 28, weeping: true, twin: false },
    { name: 'twin-blossom', seed: 9404, w: 450, h: 440, trunkW: 24, lean: -8, weeping: false, twin: true },
    { name: 'broad-old', seed: 9505, w: 480, h: 440, trunkW: 38, lean: -12, weeping: true, twin: false }
  ];

  function drawBlossomCloud(ctx, cx, cy, rx, ry, rng, tintSoft) {
    // 1. Deep shaded cherry-rose underside
    ctx.fillStyle = tintSoft ? 'rgba(222, 148, 174, 0.72)' : '#d97a9b';
    ctx.beginPath();
    ctx.ellipse(cx + 4, cy + ry * 0.24, rx * 0.96, ry * 0.76, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Main layered sakura blossom puffs
    const puffs = Math.max(12, Math.round((rx + ry) * 0.22));
    const midCols = tintSoft
      ? ['#f7c6d8', '#fbd6e4', '#f2b5cc', '#ffe4ee']
      : ['#ffb8d0', '#ff9ec0', '#ffc9dc', '#f78fb3', '#ffdbe8'];
    for (let i = 0; i < puffs; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = Math.sqrt(rng()) * 0.85;
      const px = cx + Math.cos(ang) * rx * dist;
      const py = cy + Math.sin(ang) * ry * dist;
      const pr = (10 + rng() * 16) * (tintSoft ? 0.9 : 1.0);
      ctx.fillStyle = midCols[Math.floor(rng() * midCols.length)];
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Sunlit upper-left bright cream-pink blossom highlights
    const hiCount = Math.ceil(puffs * 0.42);
    for (let i = 0; i < hiCount; i++) {
      const px = cx + (rng() - 0.62) * rx * 1.15;
      const py = cy + (rng() - 0.82) * ry * 0.95;
      const pr = 7 + rng() * 11;
      ctx.fillStyle = rng() < 0.55 ? '#fff3f8' : '#ffe0ec';
      ctx.globalAlpha = tintSoft ? 0.65 : 0.88;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function bakeSakuraTree(spec, isFarHaze) {
    const canvas = document.createElement('canvas');
    canvas.width = spec.w;
    canvas.height = spec.h;
    const ctx = canvas.getContext('2d');
    const rng = makeRng(spec.seed);

    const cx = spec.w * 0.5;
    const baseY = spec.h - 26;
    const topCrownY = 128;

    // 1. Back blossom canopy layer (behind trunk & branches for rich 3D depth)
    drawBlossomCloud(ctx, cx - 78, topCrownY + 34, 84, 56, rng, isFarHaze);
    drawBlossomCloud(ctx, cx + 82, topCrownY + 28, 86, 54, rng, isFarHaze);
    drawBlossomCloud(ctx, cx + spec.lean * 0.4, topCrownY - 12, 96, 62, rng, isFarHaze);

    // 2. Gnarled cherry-bark trunk, exposed surface roots & sweeping branches
    const trunkDark = isFarHaze ? '#7e6d7a' : '#3a241d';
    const trunkMid = isFarHaze ? '#948290' : '#59392e';
    const trunkHi = isFarHaze ? '#ad9aa8' : '#805748';

    const drawTrunkAndBranches = (offsetX, widthScale, lean) => {
      const tw = spec.trunkW * widthScale;
      const bx = cx + offsetX;
      const midX = bx + lean * 0.55;
      const midY = baseY - (baseY - topCrownY) * 0.46;
      const topX = bx + lean;
      const topY = topCrownY + 58;

      // Exposed gnarled roots gripping the ground
      ctx.lineCap = 'round';
      for (let r = -2; r <= 2; r++) {
        if (r === 0) continue;
        const rx = bx + r * (tw * 0.42);
        const reach = (18 + rng() * 24) * Math.sign(r);
        ctx.strokeStyle = trunkDark;
        ctx.lineWidth = tw * 0.34;
        ctx.beginPath();
        ctx.moveTo(rx, baseY - 16);
        ctx.quadraticCurveTo(rx + reach * 0.45, baseY - 2, rx + reach, baseY + 6);
        ctx.stroke();

        ctx.strokeStyle = trunkMid;
        ctx.lineWidth = tw * 0.2;
        ctx.stroke();
      }

      // Main tapered organic trunk
      const grad = ctx.createLinearGradient(bx - tw, baseY, bx + tw, baseY);
      grad.addColorStop(0, trunkHi);
      grad.addColorStop(0.42, trunkMid);
      grad.addColorStop(1, trunkDark);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx - tw * 0.72, baseY + 4);
      ctx.quadraticCurveTo(midX - tw * 0.48, midY, topX - tw * 0.28, topY);
      ctx.lineTo(topX + tw * 0.30, topY);
      ctx.quadraticCurveTo(midX + tw * 0.52, midY, bx + tw * 0.78, baseY + 4);
      ctx.closePath();
      ctx.fill();

      // Subtle bark texture notches & moss patch near base
      if (!isFarHaze) {
        ctx.strokeStyle = 'rgba(28, 16, 12, 0.55)';
        ctx.lineWidth = 1.6;
        for (let b = 0; b < 7; b++) {
          const frac = 0.15 + b * 0.11;
          const gy = baseY - (baseY - topY) * frac;
          const gx = bx + lean * frac + (rng() - 0.5) * tw * 0.4;
          ctx.beginPath();
          ctx.moveTo(gx - 5, gy);
          ctx.lineTo(gx + 6, gy + 1.5);
          ctx.stroke();
        }
        // Soft moss hugging lower trunk base
        ctx.fillStyle = '#4e913c';
        ctx.beginPath();
        ctx.ellipse(bx - tw * 0.38, baseY - 6, tw * 0.34, 8, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sweeping primary boughs reaching out into the pink canopy
      const boughs = [
        { dx: -118, dy: -46, w: tw * 0.44 },
        { dx: 112, dy: -52, w: tw * 0.42 },
        { dx: -64, dy: -82, w: tw * 0.34 },
        { dx: 62, dy: -88, w: tw * 0.32 }
      ];
      for (let i = 0; i < boughs.length; i++) {
        const bg = boughs[i];
        ctx.strokeStyle = trunkDark;
        ctx.lineWidth = bg.w + 2;
        ctx.beginPath();
        ctx.moveTo(topX, topY + 12);
        ctx.quadraticCurveTo(topX + bg.dx * 0.45, topY + bg.dy * 0.25, topX + bg.dx, topY + bg.dy);
        ctx.stroke();

        ctx.strokeStyle = trunkMid;
        ctx.lineWidth = bg.w * 0.72;
        ctx.stroke();
      }
    };

    if (spec.twin) {
      drawTrunkAndBranches(-16, 0.78, -42);
      drawTrunkAndBranches(18, 0.85, 36);
    } else {
      drawTrunkAndBranches(0, 1.0, spec.lean);
    }

    // 3. Front lush blossom clouds overlapping the branches
    drawBlossomCloud(ctx, cx - 102, topCrownY + 46, 74, 46, rng, isFarHaze);
    drawBlossomCloud(ctx, cx + 104, topCrownY + 42, 76, 48, rng, isFarHaze);
    drawBlossomCloud(ctx, cx - 34, topCrownY + 8, 86, 54, rng, isFarHaze);
    drawBlossomCloud(ctx, cx + 44, topCrownY + 4, 82, 52, rng, isFarHaze);
    drawBlossomCloud(ctx, cx + spec.lean * 0.5, topCrownY - 34, 78, 46, rng, isFarHaze);

    // 4. Delicate hanging weeping sakura blossom sprays (Shidarezakura)
    if (spec.weeping) {
      const drapeCount = 11;
      for (let d = 0; d < drapeCount; d++) {
        const dx = cx - 135 + (d / (drapeCount - 1)) * 270 + (rng() - 0.5) * 14;
        const startY = topCrownY + 52 + rng() * 26;
        const len = 54 + rng() * 68;
        ctx.strokeStyle = isFarHaze ? 'rgba(230, 175, 198, 0.5)' : 'rgba(138, 88, 76, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(dx, startY);
        ctx.quadraticCurveTo(dx + (rng() - 0.5) * 14, startY + len * 0.55, dx + (rng() - 0.5) * 18, startY + len);
        ctx.stroke();

        // Blossom clusters strung along each hanging spray
        const nodes = 5 + Math.floor(rng() * 4);
        for (let n = 0; n < nodes; n++) {
          const u = n / nodes;
          const py = startY + u * len;
          const px = dx + Math.sin(u * Math.PI) * 5;
          ctx.fillStyle = n % 2 === 0 ? '#ffc4d9' : '#ffe8f0';
          ctx.globalAlpha = isFarHaze ? 0.65 : 0.88;
          ctx.beginPath();
          ctx.arc(px, py, 4.5 + (1 - u) * 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }

    return { canvas, w: spec.w, h: spec.h, ax: cx, ay: baseY };
  }

  // Pre-bake overhanging top-edge foreground sakura branch spray (frames top edge ONLY — never hides player!)
  function bakeOverhangBranch(seed, flipDir) {
    const c = document.createElement('canvas');
    c.width = 360;
    c.height = 140;
    const ctx = c.getContext('2d');
    const rng = makeRng(seed);

    ctx.save();
    if (flipDir === -1) {
      ctx.translate(360, 0);
      ctx.scale(-1, 1);
    }

    // Sweeping dark branch entering from upper corner
    ctx.strokeStyle = '#3b241d';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, 12);
    ctx.quadraticCurveTo(130, 32, 290, 56);
    ctx.stroke();

    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(95, 26);
    ctx.quadraticCurveTo(155, 58, 210, 82);
    ctx.stroke();

    // Lush foreground sakura blossom clusters along top-edge branch
    drawBlossomCloud(ctx, 78, 28, 72, 34, rng, false);
    drawBlossomCloud(ctx, 184, 46, 68, 32, rng, false);
    drawBlossomCloud(ctx, 272, 58, 52, 24, rng, false);

    // Delicate hanging blossom tips
    for (let i = 0; i < 6; i++) {
      const hx = 60 + i * 44;
      const hy = 46 + (i % 3) * 12;
      ctx.fillStyle = i % 2 === 0 ? '#ffc4d9' : '#ffeef4';
      ctx.beginPath();
      ctx.arc(hx, hy + 16, 5.5, 0, Math.PI * 2);
      ctx.arc(hx + 6, hy + 26, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return c;
  }

  // User's developed ultra-detailed Japanese Green Tree prefabs (loaded from prefabs/trees.js)
  const GREEN_TREE_IDS = [
    'tree-kuromatsu',
    'tree-keyaki',
    'tree-cedar',
    'tree-juniper',
    'tree-zelkova-classic',
    'tree-oak-twin',
    'tree-camphor-lean',
    'tree-beech-tall'
  ];

  // Bake a user SVG green tree prefab into an offscreen Canvas sprite (works cleanly on file://, zero runtime SVG cost!)
  function bakeUserGreenTree(prefabId, isFarHaze, onReady) {
    const w = 460;
    const h = 560;
    const ax = 230;
    const ay = 520;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    const prefab = window.USER_PREFABS && window.USER_PREFABS[prefabId];
    if (prefab && prefab.svg && typeof Image !== 'undefined') {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        if (isFarHaze) {
          // Soft morning atmospheric mist glaze so distant green trees blend smoothly with far Sakura grove
          ctx.globalCompositeOperation = 'source-atop';
          ctx.fillStyle = 'rgba(218, 224, 236, 0.34)';
          ctx.fillRect(0, 0, w, h);
          ctx.globalCompositeOperation = 'source-over';
        }
        if (typeof onReady === 'function') onReady();
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(prefab.svg);
    }
    return { canvas, w, h, ax, ay, isGreen: true, prefabId };
  }

  // =========================================================================
  // 2. SAKURA FOREST ATMOSPHERE ENGINE
  // =========================================================================
  class SakuraForestAtmosphere {
    constructor(ground, riverSystem, worldWidth) {
      this.ground = ground;
      this.riverSystem = riverSystem || null;
      this.worldWidth = worldWidth || 12000;

      // Pre-bake 5 crisp midground Sakura variants + 3 soft hazy distant Sakura variants
      this.midTreeSprites = TREE_SPECS.map((sp) => bakeSakuraTree(sp, false));
      this.farTreeSprites = TREE_SPECS.slice(0, 3).map((sp) => bakeSakuraTree(sp, true));

      // Bake user's developed Japanese Green Trees from prefabs/trees.js (blended at 3:1 Sakura:Green ratio!)
      // Invalidate cached distant-tree chunks as soon as any async SVG finishes decoding -> ZERO half-missing distant trees!
      const onFarTreeAssetReady = () => {
        if (this._farTreeChunks) this._farTreeChunks.clear();
        this._lastBgCamX = -999999;
      };
      this.midGreenSprites = GREEN_TREE_IDS.map((id) => bakeUserGreenTree(id, false));
      this.farGreenSprites = GREEN_TREE_IDS.slice(0, 4).map((id) => bakeUserGreenTree(id, true, onFarTreeAssetReady));

      // Progressively bake all 10 Ultra-Realistic Sakura trees & 10 Sakura flower sprites in ONE non-blocking idle queue!
      this.ultraSakuraSprites = Object.create(null);
      this.flowerSprites = Object.create(null);
      this.groundFlowers = [];
      this._initUnifiedIdleBakeQueue();

      // Pre-bake Sun Halo, Mt. Sakura Peak, Seamless Parallax Mountain & Sakura-Hill Strips + Sunbeam Sprites
      // (ZERO per-frame gradient rasterization, ZERO per-frame far-tree alpha-blend loops!)
      this._sunHaloCanvas = this._bakeSunHalo();
      this._m1Strip = this._bakeFarMountainStrip();
      this._m2Strip = this._bakeMidHillStrip();
      this._peakCanvas = this._bakeMtSakuraPeak();
      this._raySprites = this._bakeSunRaySprites();
      this._farTreeChunks = new Map();

      this.overhangL = bakeOverhangBranch(7711, 1);
      this.overhangR = bakeOverhangBranch(7729, -1);

      this.farTrees = [];
      this.midTrees = [];
      this.trunkDetails = [];
      this.overhangs = [];
      this.petals = [];
      this.birds = [];

      this._buildForestLayout();
      this._initFallingPetals(42);
      this._initSkyBirds();
    }

    _initUnifiedIdleBakeQueue() {
      const queue = [];

      // 1. Queue 10 Sakura Flower variations FIRST (fast ~4ms each, immediately visible in Area 1!)
      const flApi = window.SakuraFlowerStudio;
      if (flApi && flApi.catalog) {
        for (let i = 0; i < flApi.catalog.length; i++) {
          const item = flApi.catalog[i];
          queue.push(() => { this.flowerSprites[item.id] = flApi.bakeSprite(item.id, 180, 0); });
        }
      }

      // 2. Queue 10 Ultra-Realistic Sakura trees ONE by ONE during browser idle slices (zero frame drops!)
      const trApi = window.UltraSakuraTrees;
      if (trApi && trApi.catalog) {
        // Order closest to player start first so Area 1/2 trees appear earliest
        const order = [
          'tree-young-sapling', 'tree-garden-gnarled', 'tree-cliffside', 'tree-yamazakura',
          'tree-riverbank', 'tree-shidare', 'tree-twin-trunk', 'tree-yaezakura',
          'tree-spirit-sakura', 'tree-somei-yoshino'
        ];
        for (let i = 0; i < order.length; i++) {
          const id = order[i];
          queue.push(() => { this.ultraSakuraSprites[id] = trApi.bakeSprite(id, 540, 0); });
        }
      }

      // 3. Bake 4 sparse non-Sakura accent flowers asynchronously via Image
      const otherIds = ['flower-camellia', 'flower-cosmos', 'flower-higanbana', 'flower-spirit-lily'];
      for (let i = 0; i < otherIds.length; i++) {
        const id = otherIds[i];
        const prefab = window.USER_PREFABS && window.USER_PREFABS[id];
        if (prefab && prefab.svg && typeof Image !== 'undefined') {
          const w = 180, h = 146;
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          const g = c.getContext('2d');
          const img = new Image();
          img.onload = () => { g.clearRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); };
          img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(prefab.svg);
          this.flowerSprites[id] = { canvas: c, w, h, ax: w * 0.5, ay: h * 0.88, id };
        }
      }

      // Run 1 item per idle slice so main 60/120fps loop NEVER stalls!
      let qIdx = 0;
      const runNext = () => {
        if (qIdx >= queue.length) return;
        queue[qIdx++]();
        if (typeof requestIdleCallback === 'function') requestIdleCallback(runNext, { timeout: 140 });
        else if (typeof setTimeout === 'function') setTimeout(runNext, 42);
        else runNext();
      };
      runNext();
    }

    _bakeSunHalo() {
      const c = document.createElement('canvas');
      c.width = 440; c.height = 440;
      const g = c.getContext('2d');
      const halo = g.createRadialGradient(220, 220, 16, 220, 220, 220);
      halo.addColorStop(0, 'rgba(255, 252, 232, 0.85)');
      halo.addColorStop(0.24, 'rgba(255, 236, 206, 0.42)');
      halo.addColorStop(0.65, 'rgba(255, 212, 226, 0.14)');
      halo.addColorStop(1, 'rgba(255, 212, 226, 0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, 440, 440);
      return c;
    }

    _bakeFarMountainStrip() {
      const tileW = 2048;
      const tileH = 440;
      const c = document.createElement('canvas');
      c.width = tileW; c.height = tileH;
      const g = c.getContext('2d');
      const grad = g.createLinearGradient(0, 10, 0, 360);
      grad.addColorStop(0, '#9fb0d2');
      grad.addColorStop(0.55, '#c8c4dc');
      grad.addColorStop(1, '#ecdbe6');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(0, tileH);
      const twoPi = Math.PI * 2;
      for (let x = 0; x <= tileW; x += 16) {
        const u = x / tileW;
        const h = Math.sin(u * twoPi * 1) * 70 + Math.sin(u * twoPi * 2 + 1.4) * 34 + Math.cos(u * twoPi * 4) * 14;
        g.lineTo(x, 150 - h);
      }
      g.lineTo(tileW, tileH);
      g.closePath();
      g.fill();
      return { canvas: c, w: tileW, y: 180 };
    }

    _bakeMidHillStrip() {
      const tileW = 2048;
      const tileH = 420;
      const c = document.createElement('canvas');
      c.width = tileW; c.height = tileH;
      const g = c.getContext('2d');
      const grad = g.createLinearGradient(0, 20, 0, 280);
      grad.addColorStop(0, '#9cb59c');
      grad.addColorStop(0.5, '#7e9d82');
      grad.addColorStop(1, '#5d7c64');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(0, tileH);
      const twoPi = Math.PI * 2;
      for (let x = 0; x <= tileW; x += 16) {
        const u = x / tileW;
        const h = Math.sin(u * twoPi * 1 + 0.8) * 44 + Math.cos(u * twoPi * 3) * 18;
        g.lineTo(x, 142 - h);
      }
      g.lineTo(tileW, tileH);
      g.closePath();
      g.fill();

      // Soft pink distant sakura blossom haze wrapped seamlessly across tile edges (ZERO vertical seam!)
      g.fillStyle = 'rgba(255, 204, 222, 0.36)';
      const hazeCount = 18;
      const hazeStep = tileW / hazeCount;
      for (let i = 0; i < hazeCount; i++) {
        const x = (i + 0.5) * hazeStep;
        const u = x / tileW;
        const h = Math.sin(u * twoPi * 1 + 0.8) * 44 + Math.cos(u * twoPi * 3) * 18;
        const ey = 142 - h - 4;
        g.beginPath(); g.ellipse(x, ey, 34, 15, 0, 0, Math.PI * 2); g.fill();
        if (x < 40) { g.beginPath(); g.ellipse(x + tileW, ey, 34, 15, 0, 0, Math.PI * 2); g.fill(); }
        if (x > tileW - 40) { g.beginPath(); g.ellipse(x - tileW, ey, 34, 15, 0, 0, Math.PI * 2); g.fill(); }
      }

      // Soft Morning Atmospheric Mist Band baked directly into _m2Strip (screen y=390..550 -> local y=90..250)
      const mg = g.createLinearGradient(0, 90, 0, 240);
      mg.addColorStop(0, 'rgba(255, 240, 245, 0)');
      mg.addColorStop(0.55, 'rgba(255, 238, 244, 0.38)');
      mg.addColorStop(1, 'rgba(255, 238, 244, 0.08)');
      g.fillStyle = mg;
      g.fillRect(0, 90, tileW, 160);
      return { canvas: c, w: tileW, y: 300 };
    }

    _bakeMtSakuraPeak() {
      const c = document.createElement('canvas');
      c.width = 640; c.height = 310;
      const g = c.getContext('2d');
      const cx = 320;
      const pg = g.createLinearGradient(0, 0, 0, 290);
      pg.addColorStop(0, '#eef4ff');
      pg.addColorStop(0.26, '#c6d2ec');
      pg.addColorStop(0.68, '#9aa8cc');
      pg.addColorStop(1, '#e5d4e2');
      g.fillStyle = pg;
      g.beginPath();
      g.moveTo(cx - 310, 300);
      g.quadraticCurveTo(cx - 110, 150, cx - 34, 12);
      g.lineTo(cx + 34, 12);
      g.quadraticCurveTo(cx + 110, 150, cx + 310, 300);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255, 250, 252, 0.88)';
      g.beginPath();
      g.moveTo(cx - 34, 12);
      g.lineTo(cx + 34, 12);
      g.lineTo(cx + 82, 84);
      g.lineTo(cx + 32, 66);
      g.lineTo(cx, 92);
      g.lineTo(cx - 36, 68);
      g.lineTo(cx - 82, 84);
      g.closePath();
      g.fill();
      return c;
    }

    _bakeSunRaySprites() {
      const widths = [110, 165];
      return widths.map((rayW) => {
        const w = rayW + 224;
        const h = 590;
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d');
        const rg = g.createLinearGradient(0, 0, 0, h);
        rg.addColorStop(0, 'rgba(255, 246, 214, 1)');
        rg.addColorStop(0.55, 'rgba(255, 232, 224, 0.72)');
        rg.addColorStop(1, 'rgba(255, 232, 224, 0)');
        g.fillStyle = rg;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(rayW, 0);
        g.lineTo(rayW + 220, h);
        g.lineTo(190, h);
        g.closePath();
        g.fill();
        return c;
      });
    }

    _getFarTreeChunk(chunkIdx) {
      const cached = this._farTreeChunks.get(chunkIdx);
      if (cached) return cached;
      const CHUNK_W = 1024;
      const CHUNK_Y = 100; // Tall headroom so NO distant tree crown EVER clips horizontally at the top!
      const CHUNK_H = 520;
      const x0 = chunkIdx * CHUNK_W;
      const c = document.createElement('canvas');
      c.width = CHUNK_W; c.height = CHUNK_H;
      const g = c.getContext('2d');
      g.globalAlpha = 0.72;
      for (let i = 0; i < this.farTrees.length; i++) {
        const tr = this.farTrees[i];
        const sp = tr.isGreen ? this.farGreenSprites[tr.spriteIdx] : this.farTreeSprites[tr.spriteIdx];
        const dw = sp.w * tr.scale;
        const dh = sp.h * tr.scale;
        const sx = tr.x - x0;
        // Symmetric bounds check so BOTH normal and flipped trees spanning chunk boundaries draw seamlessly in both chunks!
        const halfW = Math.max(sp.ax, sp.w - sp.ax) * tr.scale + 16;
        if (sx + halfW < 0 || sx - halfW > CHUNK_W) continue;
        if (tr.flip === -1) {
          g.save();
          g.translate(sx, tr.y - CHUNK_Y);
          g.scale(-1, 1);
          g.drawImage(sp.canvas, -sp.ax * tr.scale, -sp.ay * tr.scale, dw, dh);
          g.restore();
        } else {
          g.drawImage(sp.canvas, sx - sp.ax * tr.scale, (tr.y - CHUNK_Y) - sp.ay * tr.scale, dw, dh);
        }
      }
      g.globalAlpha = 1;
      const entry = { canvas: c, x0, y: CHUNK_Y, w: CHUNK_W };
      this._farTreeChunks.set(chunkIdx, entry);
      return entry;
    }

    _isNearRiver(x, margin) {
      if (!this.riverSystem) return false;
      const rivers = this.riverSystem.getRivers();
      const m = margin || 0;
      for (let i = 0; i < rivers.length; i++) {
        if (x >= rivers[i].x1 - m && x <= rivers[i].x2 + m) return true;
      }
      return false;
    }

    _buildForestLayout() {
      const rng = makeRng(88421);

      // 1. Mid-Far Parallax Sakura + Green Forest (0.42x parallax, natural 3:1 Sakura:Green ratio!)
      const farMaxX = Math.round(this.worldWidth * 0.44) + 1200;
      let farIdx = 0;
      for (let fx = -140; fx < farMaxX; fx += 240 + Math.round(rng() * 190)) {
        const isGreen = (farIdx % 4 === 2); // 3 Sakura : 1 Green
        farIdx++;
        this.farTrees.push({
          isGreen,
          spriteIdx: isGreen
            ? Math.floor(rng() * this.farGreenSprites.length)
            : Math.floor(rng() * this.farTreeSprites.length),
          x: fx,
          y: 548 + Math.round(rng() * 24),
          scale: +(isGreen ? (0.48 + rng() * 0.20) : (0.52 + rng() * 0.22)).toFixed(2),
          flip: rng() < 0.5 ? -1 : 1
        });
      }

      // 2. Area-aware Midground Forest across all 6 Areas (0 .. 16,000px) — 3:1 Sakura : Green ratio!
      //    - Area 1 (0..2400): Open Sakura Grassland (airy spacing ~520px)
      //    - Area 2 (2400..5000): Forest Hiking Trail (natural woodland ~380px)
      //    - Area 3 (5000..7900): Rocky Mountain Path (windswept highland trees ~460px)
      //    - Area 4 (7900..10300): River Crossing (bank & central island trees)
      //    - Area 5 (10300..13400): Deep Sakura Forest (DENSE lush canopy ~240px!)
      //    - Area 6 (13400..16000): Open Scenic Mountain Viewpoint + ONE monumental Grand Sakura Tree!
      let tx = 180;
      let midCount = 0;
      let greenCursor = 0;
      while (tx < 13950) {
        if (!this._isNearRiver(tx, 125)) {
          const baseY = this.ground.getTerrainY(tx);
          const inDeepForest = tx >= 10300 && tx <= 13400;
          const isGreen = (midCount % 4 === 2); // Exact 3:1 ratio (Sakura, Sakura, Green, Sakura)
          midCount++;

          const scale = +(isGreen
            ? (inDeepForest ? (0.76 + rng() * 0.22) : (0.66 + rng() * 0.22))
            : (inDeepForest ? (0.86 + rng() * 0.28) : (0.74 + rng() * 0.26))
          ).toFixed(2);

          const spriteIdx = isGreen
            ? (greenCursor++ % this.midGreenSprites.length)
            : Math.floor(rng() * this.midTreeSprites.length);

          this.midTrees.push({
            isGreen,
            spriteIdx,
            x: tx,
            y: baseY + (isGreen ? 10 : 14),
            scale,
            flip: rng() < 0.5 ? -1 : 1,
            phase: rng() * Math.PI * 2
          });

          this.trunkDetails.push({
            x: tx + (rng() < 0.5 ? -42 : 42),
            y: baseY + 2,
            hasRock: rng() < 0.65,
            flowerCount: rng() < 0.28 ? 1 : 0, // Reduced old simple dot flowers
            seed: Math.floor(rng() * 10000)
          });
        }

        if (tx < 2400) tx += 460 + Math.round(rng() * 220);       // Area 1: Open Grassland
        else if (tx < 5000) tx += 340 + Math.round(rng() * 200);  // Area 2: Forest Trail
        else if (tx < 7900) tx += 430 + Math.round(rng() * 240);  // Area 3: Rocky Mountain Path
        else if (tx < 10300) tx += 360 + Math.round(rng() * 180); // Area 4: River Crossing
        else tx += 225 + Math.round(rng() * 135);                 // Area 5: Deep Sakura Forest (dense!)
      }

      // LANDMARK SHOWCASE: Place 1 of EVERY Ultra-Realistic Sakura Tree Type (all 10 types!)
      // near obstacles, right beside BOTH waterfalls, and next to large elevated jump decks!
      const ULTRA_PLACEMENTS = [
        { ultraId: 'tree-young-sapling',  x: 1605,  scale: 0.78, flip: 1  }, // Area 1: Beside Grassland Knoll (plat-1)
        { ultraId: 'tree-garden-gnarled', x: 3925,  scale: 0.88, flip: 1  }, // Area 2: Beside Forest Timber Deck (plat-2)
        { ultraId: 'tree-cliffside',      x: 5915,  scale: 0.94, flip: 1  }, // Area 3: Beside Cliff Buttress (plat-3) & Kakehashi walkway
        { ultraId: 'tree-yamazakura',     x: 6780,  scale: 0.92, flip: -1 }, // Area 3: Beside Rocky Ridge Overlook (plat-4) & fallen log
        { ultraId: 'tree-riverbank',      x: 7945,  scale: 0.96, flip: 1  }, // Area 4: Right beside Waterfall #1 (leaning toward stream!)
        { ultraId: 'tree-shidare',        x: 9425,  scale: 0.94, flip: 1  }, // Area 4: Central River Island beside Vine Landing & Timber Overlook (plat-5)
        { ultraId: 'tree-twin-trunk',     x: 9810,  scale: 0.98, flip: 1  }, // Area 4: Right beside Waterfall #2 & Cedar Arch Bridge!
        { ultraId: 'tree-yaezakura',      x: 11205, scale: 0.94, flip: 1  }, // Area 5: Beside Deep Forest Canopy Shelf (plat-6) & obstacles
        { ultraId: 'tree-spirit-sakura',  x: 12005, scale: 0.96, flip: -1 }, // Area 5: Beside Blossom Bough Terrace (plat-7) & hidden walkway
        { ultraId: 'tree-somei-yoshino',  x: 15160, scale: 1.18, flip: 1  }  // Area 6: Monumental Ancient Shrine Sakura crowning Scenic Viewpoint!
      ];

      for (let i = 0; i < ULTRA_PLACEMENTS.length; i++) {
        const up = ULTRA_PLACEMENTS[i];
        const baseY = this.ground.getTerrainY(up.x);
        this.midTrees.push({
          ultraId: up.ultraId,
          spriteIdx: i % this.midTreeSprites.length, // instant fallback while progressive bake finishes
          x: up.x,
          y: baseY + 14,
          scale: up.scale,
          flip: up.flip,
          phase: i * 0.7
        });
        this.trunkDetails.push({
          x: up.x + (up.flip === 1 ? -46 : 46),
          y: baseY + 2,
          hasRock: true,
          flowerCount: 5,
          seed: 9800 + i
        });
      }

      // Sort midTrees by x for clean consistent draw order
      this.midTrees.sort((a, b) => a.x - b.x);

      // 2B. Practical, Realistic Flower Pockets (NOT uniform everywhere!)
      //     ~83% Sakura Flowers (from sakura_flowers_studio_10_variations.html), ~17% sparse other flowers.
      //     Extra lush pockets along foreground grassy/soil rim edges, meadows, riverbanks & viewpoint summit;
      //     kept naturally sparse on barren rocky cliff sections!
      const FLOWER_POCKETS = [
        // AREA 1 — Sakura Grassland (Rich sunlit meadows & lush foreground grassy-soil rim clusters!)
        { id: 'sakura-somei-yoshino',    x: 115,   scale: 0.46, isFront: false },
        { id: 'sakura-shiba-zakura',     x: 175,   scale: 0.44, isFront: true  },
        { id: 'sakura-somei-yoshino',    x: 280,   scale: 0.50, isFront: false },
        { id: 'sakura-shiba-zakura',     x: 345,   scale: 0.46, isFront: true  },
        { id: 'sakura-ukon-zakura',      x: 415,   scale: 0.44, isFront: false },
        { id: 'sakura-yae-zakura',       x: 560,   scale: 0.48, isFront: true  },
        { id: 'sakura-yae-zakura',       x: 685,   scale: 0.52, isFront: false },
        { id: 'sakura-shiba-zakura',     x: 740,   scale: 0.46, isFront: true  },
        { id: 'sakura-ukon-zakura',      x: 805,   scale: 0.44, isFront: true  },
        { id: 'sakura-somei-yoshino',    x: 945,   scale: 0.48, isFront: false },
        { id: 'sakura-shidare',          x: 1015,  scale: 0.44, isFront: true  },
        { id: 'sakura-shiba-zakura',     x: 1245,  scale: 0.46, isFront: true  },
        { id: 'flower-cosmos',           x: 1320,  scale: 0.46, isFront: false }, // sparse other flower
        { id: 'sakura-yae-zakura',       x: 1385,  scale: 0.46, isFront: true  },
        { id: 'sakura-somei-yoshino',    x: 1555,  scale: 0.52, isFront: false },
        { id: 'sakura-shiba-zakura',     x: 1620,  scale: 0.48, isFront: true  },
        { id: 'sakura-ukon-zakura',      x: 1715,  scale: 0.46, isFront: false },
        { id: 'sakura-somei-yoshino',    x: 1855,  scale: 0.46, isFront: true  },
        { id: 'sakura-shidare',          x: 1965,  scale: 0.48, isFront: false },
        { id: 'sakura-yae-zakura',       x: 2025,  scale: 0.46, isFront: true  },
        { id: 'sakura-shiba-zakura',     x: 2175,  scale: 0.48, isFront: true  },
        { id: 'sakura-yama-zakura',      x: 2265,  scale: 0.46, isFront: false },

        // AREA 2 — Forest Hiking Trail (Sunlit woodland clearings, tree bases & slope-edge pockets)
        { id: 'sakura-yama-zakura',      x: 2520,  scale: 0.48, isFront: false },
        { id: 'sakura-shiba-zakura',     x: 2585,  scale: 0.44, isFront: true  },
        { id: 'sakura-somei-yoshino',    x: 2655,  scale: 0.46, isFront: false },
        { id: 'sakura-shrine-stone',     x: 2945,  scale: 0.50, isFront: false },
        { id: 'sakura-shiba-zakura',     x: 3015,  scale: 0.44, isFront: true  },
        { id: 'flower-camellia',         x: 3110,  scale: 0.46, isFront: true  }, // sparse other flower
        { id: 'sakura-yae-zakura',       x: 3340,  scale: 0.48, isFront: false },
        { id: 'sakura-ukon-zakura',      x: 3410,  scale: 0.44, isFront: true  },
        { id: 'sakura-shiba-zakura',     x: 3695,  scale: 0.46, isFront: true  },
        { id: 'sakura-jugatsu-zakura',   x: 3860,  scale: 0.50, isFront: false },
        { id: 'sakura-somei-yoshino',    x: 3935,  scale: 0.48, isFront: true  },
        { id: 'sakura-shidare',          x: 4015,  scale: 0.46, isFront: false },
        { id: 'sakura-yama-zakura',      x: 4310,  scale: 0.48, isFront: false },
        { id: 'sakura-ukon-zakura',      x: 4440,  scale: 0.48, isFront: false },
        { id: 'sakura-shiba-zakura',     x: 4510,  scale: 0.46, isFront: true  },
        { id: 'sakura-yae-zakura',       x: 4585,  scale: 0.46, isFront: false },
        { id: 'flower-cosmos',           x: 4845,  scale: 0.44, isFront: true  }, // sparse other flower
        { id: 'sakura-somei-yoshino',    x: 4920,  scale: 0.48, isFront: false },

        // AREA 3 — Rocky Mountain Path (Sheltered grassy pockets & shrine stones beside cliffs)
        { id: 'sakura-yama-zakura',      x: 5085,  scale: 0.46, isFront: true  },
        { id: 'sakura-yama-zakura',      x: 5440,  scale: 0.48, isFront: false },
        { id: 'sakura-shiba-zakura',     x: 5510,  scale: 0.44, isFront: true  },
        { id: 'sakura-shrine-stone',     x: 6045,  scale: 0.48, isFront: false },
        { id: 'sakura-shrine-stone',     x: 6480,  scale: 0.48, isFront: true  },
        { id: 'sakura-jugatsu-zakura',   x: 6560,  scale: 0.46, isFront: false },
        { id: 'sakura-yama-zakura',      x: 7520,  scale: 0.48, isFront: false },
        { id: 'sakura-shiba-zakura',     x: 7595,  scale: 0.46, isFront: true  },
        { id: 'sakura-somei-yoshino',    x: 7740,  scale: 0.48, isFront: false },

        // AREA 4 — River Crossing (Lush waterside riverbank & Central Island landing meadow!)
        { id: 'sakura-somei-yoshino',    x: 7875,  scale: 0.48, isFront: false },
        { id: 'sakura-riverbank-clover', x: 7935,  scale: 0.50, isFront: true  },
        { id: 'sakura-shidare',          x: 7985,  scale: 0.46, isFront: false },
        { id: 'sakura-riverbank-clover', x: 9415,  scale: 0.52, isFront: true  },
        { id: 'sakura-somei-yoshino',    x: 9475,  scale: 0.50, isFront: false },
        { id: 'sakura-shiba-zakura',     x: 9540,  scale: 0.46, isFront: true  },
        { id: 'sakura-yae-zakura',       x: 9695,  scale: 0.48, isFront: false },
        { id: 'sakura-riverbank-clover', x: 9775,  scale: 0.48, isFront: true  },
        { id: 'sakura-shidare',          x: 9825,  scale: 0.46, isFront: false },
        { id: 'sakura-riverbank-clover', x: 10545, scale: 0.50, isFront: true  },
        { id: 'sakura-somei-yoshino',    x: 10615, scale: 0.48, isFront: false },

        // AREA 5 — Deep Sakura Forest (Rich atmospheric woodland clearings & mystical shrine pockets)
        { id: 'sakura-shiba-zakura',     x: 10725, scale: 0.46, isFront: true  },
        { id: 'sakura-yae-zakura',       x: 10985, scale: 0.48, isFront: false },
        { id: 'sakura-yae-zakura',       x: 11145, scale: 0.52, isFront: false },
        { id: 'sakura-shiba-zakura',     x: 11215, scale: 0.48, isFront: true  },
        { id: 'sakura-ukon-zakura',      x: 11290, scale: 0.46, isFront: false },
        { id: 'sakura-shidare',          x: 11560, scale: 0.48, isFront: true  },
        { id: 'flower-higanbana',        x: 11660, scale: 0.46, isFront: false }, // sparse woodland accent
        { id: 'sakura-moonlit-spirit',   x: 11960, scale: 0.52, isFront: false },
        { id: 'sakura-shrine-stone',     x: 12040, scale: 0.48, isFront: true  },
        { id: 'sakura-moonlit-spirit',   x: 12125, scale: 0.48, isFront: false },
        { id: 'sakura-yae-zakura',       x: 12520, scale: 0.48, isFront: true  },
        { id: 'sakura-jugatsu-zakura',   x: 12660, scale: 0.50, isFront: false },
        { id: 'flower-spirit-lily',      x: 12740, scale: 0.46, isFront: true  }, // sparse woodland accent
        { id: 'sakura-shiba-zakura',     x: 12815, scale: 0.46, isFront: true  },
        { id: 'sakura-shidare',          x: 13090, scale: 0.50, isFront: false },
        { id: 'sakura-somei-yoshino',    x: 13175, scale: 0.48, isFront: true  },
        { id: 'sakura-ukon-zakura',      x: 13260, scale: 0.46, isFront: false },

        // AREA 6 — Scenic Mountain Viewpoint Summit (Grand blooming Sakura meadow!)
        { id: 'sakura-yama-zakura',      x: 14120, scale: 0.48, isFront: false },
        { id: 'sakura-shiba-zakura',     x: 14200, scale: 0.46, isFront: true  },
        { id: 'sakura-somei-yoshino',    x: 14410, scale: 0.52, isFront: false },
        { id: 'sakura-shiba-zakura',     x: 14485, scale: 0.48, isFront: true  },
        { id: 'sakura-yae-zakura',       x: 14560, scale: 0.48, isFront: false },
        { id: 'sakura-shrine-stone',     x: 14820, scale: 0.48, isFront: true  },
        { id: 'sakura-yama-zakura',      x: 15020, scale: 0.52, isFront: false },
        { id: 'sakura-shiba-zakura',     x: 15100, scale: 0.50, isFront: true  },
        { id: 'sakura-somei-yoshino',    x: 15185, scale: 0.52, isFront: false },
        { id: 'sakura-ukon-zakura',      x: 15265, scale: 0.48, isFront: true  },
        { id: 'sakura-shidare',          x: 15355, scale: 0.50, isFront: false },
        { id: 'sakura-shiba-zakura',     x: 15440, scale: 0.48, isFront: true  },
        { id: 'sakura-somei-yoshino',    x: 15530, scale: 0.48, isFront: false }
      ];

      for (let i = 0; i < FLOWER_POCKETS.length; i++) {
        const fp = FLOWER_POCKETS[i];
        if (this._isNearRiver(fp.x, 12)) continue;
        const baseY = this.ground.getTerrainY(fp.x);
        this.groundFlowers.push({
          id: fp.id,
          x: fp.x,
          y: baseY + (fp.isFront ? 9 : 3), // Foreground flowers hug the grassy-soil rim edge!
          scale: fp.scale,
          flip: i % 3 === 0 ? -1 : 1,
          isFront: fp.isFront,
          phase: i * 0.9
        });
      }

      // 3. Top-Edge Foreground Overhanging Sakura Branches (1.18x parallax — strictly top edge!)
      const fgMaxX = Math.round(this.worldWidth * 1.18) + 800;
      for (let ox = 220; ox < fgMaxX; ox += 780 + Math.round(rng() * 440)) {
        this.overhangs.push({
          x: ox,
          y: -14 + Math.round(rng() * 12),
          scale: +(0.78 + rng() * 0.28).toFixed(2),
          useRight: rng() < 0.5,
          phase: rng() * Math.PI * 2
        });
      }
    }

    _initFallingPetals(count) {
      const rng = makeRng(33117);
      const cols = ['#ffd6e6', '#ffadc8', '#fff0f5', '#f795b7'];
      for (let i = 0; i < count; i++) {
        const isFront = i >= Math.floor(count * 0.55);
        this.petals.push({
          x: rng() * 1360,
          y: rng() * 680,
          vx: -16 - rng() * 24,
          vy: (isFront ? 22 : 14) + rng() * 18,
          rx: (isFront ? 4.4 : 3.0) + rng() * 2.2,
          ry: (isFront ? 2.1 : 1.5) + rng() * 1.1,
          phase: rng() * Math.PI * 2,
          spin: 1.4 + rng() * 2.4,
          color: cols[Math.floor(rng() * cols.length)],
          isFront
        });
      }
    }

    _initSkyBirds() {
      const rng = makeRng(55219);
      // 11 graceful anime sky birds (white Japanese egrets & dark-winged swallows in natural loose flocks)
      for (let i = 0; i < 11; i++) {
        const isEgret = i % 3 === 0;
        const dir = i % 4 === 0 ? -1 : 1;
        this.birds.push({
          x: rng() * 1480 - 100,
          y: 54 + rng() * 195,
          vx: dir * (isEgret ? (28 + rng() * 18) : (46 + rng() * 26)),
          size: isEgret ? (11 + rng() * 5) : (6.5 + rng() * 3.5),
          flapSpeed: isEgret ? (3.8 + rng() * 1.1) : (7.2 + rng() * 2.4),
          phase: rng() * Math.PI * 2,
          isEgret,
          parallax: isEgret ? 0.16 : 0.24
        });
      }
    }

    _drawSkyBirds(ctx, camX, logicalW, time) {
      for (let i = 0; i < this.birds.length; i++) {
        const b = this.birds[i];
        const span = logicalW + 260;
        const rawX = b.x + time * b.vx - camX * b.parallax;
        const sx = ((rawX % span) + span) % span - 130;
        const flap = Math.sin(time * b.flapSpeed + b.phase);
        const glide = Math.sin(time * 0.7 + b.phase) > 0.55;
        const wingY = glide ? -b.size * 0.16 : flap * b.size * 0.58;
        const sy = b.y + Math.sin(time * 1.1 + b.phase) * 7 - wingY * 0.18;
        const dir = b.vx >= 0 ? 1 : -1;

        ctx.save();
        ctx.translate(sx, sy);
        if (dir === -1) ctx.scale(-1, 1);

        // Soft bird body silhouette
        ctx.fillStyle = b.isEgret ? 'rgba(255, 252, 250, 0.90)' : 'rgba(54, 62, 82, 0.76)';
        ctx.beginPath();
        ctx.ellipse(0, 0, b.size * 0.55, b.size * 0.22, -0.08, 0, Math.PI * 2);
        ctx.fill();

        // Sweeping articulated wings (natural anime V-arc flap & glide)
        ctx.strokeStyle = b.isEgret ? 'rgba(255, 250, 248, 0.94)' : 'rgba(42, 48, 66, 0.84)';
        ctx.lineWidth = b.isEgret ? 2.4 : 1.7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-b.size * 0.95, wingY);
        ctx.quadraticCurveTo(-b.size * 0.35, -b.size * 0.28 + wingY * 0.35, 0, 0);
        ctx.quadraticCurveTo(b.size * 0.35, -b.size * 0.32 + wingY * 0.25, b.size * 0.85, wingY * 0.85);
        ctx.stroke();

        // Delicate tail & beak accent on white egrets
        if (b.isEgret) {
          ctx.strokeStyle = 'rgba(232, 168, 92, 0.85)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(b.size * 0.5, 0);
          ctx.lineTo(b.size * 0.82, 0.8);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // =========================================================================
    // LAYER 1: DISTANT PARALLAX MOUNTAINS, MIST & FAR SAKURA TREES (0.14x - 0.42x)
    // =========================================================================
    renderFarBackdrop(ctx, camX, logicalW, logicalH, time, skyCanvas) {
      // When skyCanvas is passed (normal horizon: Areas 1-6, Sky Highland & Bandit Bridge = 95% of gameplay),
      // composite Sky + Sun + Mountains + Mt. Sakura + Rolling Hills + Mist + Far Trees into ONE OPAQUE
      // (alpha: false) 1280x720 offscreen buffer -> replaces 2ms of full-screen alpha-blending with a 0.08ms raw blit!
      const useOpaque = !!skyCanvas;
      if (!this._bgCache || this._bgCache.width !== logicalW || this._bgCacheOpaque !== useOpaque) {
        this._bgCache = document.createElement('canvas');
        this._bgCache.width = logicalW;
        this._bgCache.height = logicalH;
        this._bgCacheCtx = this._bgCache.getContext('2d', { alpha: !useOpaque });
        this._bgCacheOpaque = useOpaque;
        this._lastBgCamX = -999999;
      }
      if (Math.abs(camX - this._lastBgCamX) >= 1.5) {
        this._lastBgCamX = camX;
        const bc = this._bgCacheCtx;
        if (useOpaque) {
          bc.drawImage(skyCanvas, 0, 0);
        } else {
          bc.clearRect(0, 0, logicalW, logicalH);
        }

        // 1. Soft Morning Sun & Atmospheric Halo (0.03x parallax)
        const sunX = 240 - (camX * 0.03) % 160;
        bc.drawImage(this._sunHaloCanvas, (sunX - 220) | 0, -92);

        // 2. Distant Misty Japanese Mountain Silhouettes (0.14x parallax)
        const m1 = this._m1Strip;
        const m1Off = (((camX * 0.14) % m1.w + m1.w) % m1.w) | 0;
        bc.drawImage(m1.canvas, -m1Off, m1.y);
        if (m1.w - m1Off < logicalW) bc.drawImage(m1.canvas, m1.w - m1Off, m1.y);

        // Majestic distant snow-capped Mt. Sakura peak
        const peakScreenX = 2780 - camX * 0.14;
        if (peakScreenX > -320 && peakScreenX < logicalW + 320) {
          bc.drawImage(this._peakCanvas, (peakScreenX - 320) | 0, 140);
        }

        // 3 & 4. Mid-Distant Rolling Sakura-Clad Hills + Baked Morning Mist Band (0.26x parallax)
        const m2 = this._m2Strip;
        const m2Off = (((camX * 0.26) % m2.w + m2.w) % m2.w) | 0;
        bc.drawImage(m2.canvas, -m2Off, m2.y);
        if (m2.w - m2Off < logicalW) bc.drawImage(m2.canvas, m2.w - m2Off, m2.y);

        // 5. Mid-Far Parallax Sakura & Green Trees (0.42x parallax — cached 1024px chunks)
        const farCam = camX * 0.42;
        const firstC = Math.floor((farCam - 16) / 1024);
        const lastC = Math.floor((farCam + logicalW + 16) / 1024);
        for (let ci = firstC; ci <= lastC; ci++) {
          const ch = this._getFarTreeChunk(ci);
          bc.drawImage(ch.canvas, Math.round(ch.x0 - farCam), ch.y);
        }
      }

      // Single fast opaque blit of the entire sky + distant landscape!
      ctx.drawImage(this._bgCache, 0, 0);

      // Graceful anime birds gliding & flapping live at full 100+ FPS!
      this._drawSkyBirds(ctx, camX, logicalW, time);
    }

    // =========================================================================
    // LAYER 2: MIDGROUND SAKURA TREES, TRUNK DETAILS & BACKGROUND FALLING PETALS
    //          (Drawn behind terrain/player so playable ground stays 100% clear!)
    // =========================================================================
    renderMidForest(ctx, camX, logicalW, time) {
      // 1. Midground Sakura, Ultra-Realistic Landmark Sakura & User Green Trees (1.0x world space)
      for (let i = 0; i < this.midTrees.length; i++) {
        const tr = this.midTrees[i];
        const sp = tr.ultraId
          ? (this.ultraSakuraSprites[tr.ultraId] || this.midTreeSprites[tr.spriteIdx])
          : (tr.isGreen ? this.midGreenSprites[tr.spriteIdx] : this.midTreeSprites[tr.spriteIdx]);
        const dw = sp.w * tr.scale;
        const dh = sp.h * tr.scale;
        const sx = tr.x - camX;
        if (sx + dw * 0.6 < -60 || sx - dw * 0.6 > logicalW + 60) continue;

        const sway = Math.sin(time * 1.15 + tr.phase) * 0.014;
        ctx.save();
        ctx.translate(sx, tr.y);
        ctx.transform(1, 0, sway, 1, 0, 0);
        if (tr.flip === -1) ctx.scale(-1, 1);
        ctx.drawImage(sp.canvas, -sp.ax * tr.scale, -sp.ay * tr.scale, dw, dh);
        ctx.restore();
      }

      // 2. Ground-level pink sakura flowers, mossy stones & small plants around tree roots
      for (let i = 0; i < this.trunkDetails.length; i++) {
        const td = this.trunkDetails[i];
        const sx = td.x - camX;
        if (sx < -60 || sx > logicalW + 60) continue;

        if (td.hasRock) {
          ctx.fillStyle = '#7c7870';
          ctx.beginPath();
          ctx.ellipse(sx, td.y, 13, 6.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#63a845';
          ctx.beginPath();
          ctx.ellipse(sx - 4, td.y - 2, 7.5, 3.2, -0.15, 0, Math.PI * 2);
          ctx.fill();
        }
        for (let f = 0; f < td.flowerCount; f++) {
          const fx = sx - 16 + f * 12;
          const fy = td.y - 2 - (f % 2) * 4;
          ctx.strokeStyle = '#336b2c';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(fx, td.y + 2);
          ctx.lineTo(fx, fy);
          ctx.stroke();
          ctx.fillStyle = f % 2 === 0 ? '#ffbad2' : '#ffe6ef';
          ctx.beginPath();
          ctx.arc(fx, fy, 3.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Background drifting sakura petals (behind foreground ground & player)
      this._drawPetals(ctx, false, time);
    }

    // =========================================================================
    // LAYER 6 / 8A: REALISTIC SAKURA FLOWER POCKETS (Midground behind feet + Foreground rim edge!)
    // =========================================================================
    renderGroundFlowers(ctx, camX, logicalW, frontLayer, time) {
      for (let i = 0; i < this.groundFlowers.length; i++) {
        const fl = this.groundFlowers[i];
        if (fl.isFront !== frontLayer) continue;
        const sp = this.flowerSprites[fl.id];
        if (!sp) continue;
        const sx = fl.x - camX;
        const dw = sp.w * fl.scale;
        const dh = sp.h * fl.scale;
        if (sx + dw * 0.6 < -40 || sx - dw * 0.6 > logicalW + 40) continue;

        const sway = Math.sin(time * 2.0 + fl.phase) * 0.025;
        ctx.save();
        ctx.translate(sx, fl.y);
        ctx.transform(1, 0, sway, 1, 0, 0);
        if (fl.flip === -1) ctx.scale(-1, 1);
        ctx.drawImage(sp.canvas, -sp.ax * fl.scale, -sp.ay * fl.scale, dw, dh);
        ctx.restore();
      }
    }

    // =========================================================================
    // LAYER 2B: CANOPY GROUND SHADOWS (Drawn on ground layer, UNDER player!)
    // =========================================================================
    renderGroundShadows(ctx, camX, logicalW) {
      ctx.fillStyle = 'rgba(22, 34, 18, 0.14)';
      for (let i = 0; i < this.midTrees.length; i++) {
        const tr = this.midTrees[i];
        const sx = tr.x - camX;
        if (sx < -180 || sx > logicalW + 180) continue;
        ctx.beginPath();
        ctx.ellipse(sx, tr.y - 10, 96 * tr.scale, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // =========================================================================
    // LAYER 8: FOREGROUND TOP-EDGE OVERHANGING SAKURA BRANCHES
    //          (Strictly frames top edge y = 0..125 — NEVER blocks player!)
    // =========================================================================
    renderForegroundBranches(ctx, camX, logicalW, time) {
      const fgCam = camX * 1.18;
      for (let i = 0; i < this.overhangs.length; i++) {
        const oh = this.overhangs[i];
        const img = oh.useRight ? this.overhangR : this.overhangL;
        const dw = img.width * oh.scale;
        const dh = img.height * oh.scale;
        const sx = oh.x - fgCam;
        if (sx + dw < -40 || sx > logicalW + 40) continue;
        const sway = Math.sin(time * 1.4 + oh.phase) * 4;
        ctx.drawImage(img, sx + sway, oh.y, dw, dh);
      }
    }

    // =========================================================================
    // LAYER 9: ENVIRONMENTAL PARTICLE EFFECTS & DAPPLED SUNLIGHT SHAFTS
    //          (Cached vertical gradient & zero-save/restore ellipse petals!)
    // =========================================================================
    renderParticlesAndLighting(ctx, camX, camDeltaX, logicalW, logicalH, dt, time) {
      this._updatePetals(dt, time, camDeltaX, logicalW, logicalH);

      // 1. Soft dappled morning sunlight shafts (pre-baked sprite blits = 5x faster than gradient polygon fills!)
      for (let i = 0; i < 4; i++) {
        const rayBaseX = (((180 + i * 340 - camX * 0.22) % (logicalW + 320) + (logicalW + 320)) % (logicalW + 320) - 160) | 0;
        const pulse = 0.085 + 0.036 * Math.sin(time * 0.8 + i * 1.9);
        ctx.globalAlpha = pulse;
        ctx.drawImage(this._raySprites[i & 1], rayBaseX, 0);
      }
      ctx.globalAlpha = 1;

      // 2. Foreground tumbling falling cherry blossom petals
      this._drawPetals(ctx, true, time);
    }

    // Backwards-compatible combined foreground pass
    renderForegroundAtmosphere(ctx, camX, camDeltaX, logicalW, logicalH, dt, time) {
      this.renderGroundShadows(ctx, camX, logicalW);
      this.renderForegroundBranches(ctx, camX, logicalW, time);
      this.renderParticlesAndLighting(ctx, camX, camDeltaX, logicalW, logicalH, dt, time);
    }

    _updatePetals(dt, time, camDeltaX, logicalW, logicalH) {
      for (let i = 0; i < this.petals.length; i++) {
        const p = this.petals[i];
        const parallax = p.isFront ? 0.85 : 0.45;
        p.x -= camDeltaX * parallax;
        p.x += (p.vx + Math.sin(time * 1.3 + p.phase) * 20) * dt;
        p.y += (p.vy + Math.cos(time * 1.8 + p.phase) * 6) * dt;

        if (p.y > logicalH - 40) {
          p.y = -12;
          p.x = Math.random() * (logicalW + 140);
        }
        if (p.x < -30) p.x += logicalW + 80;
        else if (p.x > logicalW + 50) p.x -= logicalW + 80;
      }
    }

    _drawPetals(ctx, frontLayer, time) {
      // Color-batched single-path petal rendering (4 draw calls instead of 42+, 100% identical petals!)
      if (!this._petalBuckets) {
        const mapF = new Map();
        const mapB = new Map();
        for (let i = 0; i < this.petals.length; i++) {
          const p = this.petals[i];
          const m = p.isFront ? mapF : mapB;
          let arr = m.get(p.color);
          if (!arr) { arr = []; m.set(p.color, arr); }
          arr.push(p);
        }
        this._petalBuckets = {
          front: Array.from(mapF.entries()),
          back: Array.from(mapB.entries())
        };
      }
      const buckets = frontLayer ? this._petalBuckets.front : this._petalBuckets.back;
      ctx.globalAlpha = frontLayer ? 0.88 : 0.62;
      for (let b = 0; b < buckets.length; b++) {
        ctx.fillStyle = buckets[b][0];
        const list = buckets[b][1];
        ctx.beginPath();
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          const flip = Math.max(0.28, Math.abs(Math.cos(time * p.spin + p.phase)));
          const rot = time * p.spin * 0.65 + p.phase;
          ctx.moveTo(p.x + p.rx * Math.cos(rot), p.y + p.rx * Math.sin(rot));
          ctx.ellipse(p.x, p.y, p.rx, p.ry * flip, rot, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  window.SakuraForestAtmosphere = SakuraForestAtmosphere;
})();
