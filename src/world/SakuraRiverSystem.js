(function () {
  'use strict';

  /**
   * PROMPT 03 — Sakura River, Waterfall, Stepping Stones & Wooden Bridge System
   * ----------------------------------------------------------------------------
   * Modular side-view river environment that integrates with SakuraGroundFoundation
   * and the existing Canvas rendering loop — zero changes to PlayerController or controls.
   *
   * Features:
   * 1. 3 flowing turquoise-blue river valleys with visible side-view underwater depth,
   *    submerged riverbed pebbles, animated light caustics, surface ripples & reflections
   * 2. Natural riverbanks at different elevations with grass, exposed soil & mossy boulders
   * 3. Walkable mossy stepping stones rising cleanly from the river with waterline foam
   * 4. Walkable traditional arched Japanese wooden bridge anchored into stone abutments
   * 5. Elevated cliffside waterfalls pouring animated whitewater ribbons, crest froth,
   *    plunge-pool foam, concentric ripples & rising mist into the river
   * 6. Background & foreground water/foliage layers for true side-view depth
   * 7. Environmental water hazard with splash burst & safe riverbank recovery + solid boulder collision
   */

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function makeRng(seed) {
    let s = seed >>> 0;
    return function next() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // =========================================================================
  // 1. AREA 4 — RIVER CROSSING (7,900 .. 10,300px):
  //    Stream 1: Stepping-Stone Blossom Stream + Small Elevated Waterfall
  //    Central River Island (8,500 .. 9,060px)
  //    Stream 2: Traditional Arched Wooden Bridge Gorge + Cliff Waterfall
  // =========================================================================
  const RIVER_ZONES = [
    {
      id: 'river-stepping',
      name: 'Area 4 • Grand Waterfall & Vine Chasm',
      x1: 8040,
      x2: 9360,
      leftBankY: 560,
      rightBankY: 552,
      waterY: 588,
      bedY: 688,
      flowSpeed: 58,
      waterfall: {
        x: 8084,
        topY: 368,
        width: 78,
        cliffW: 220,
        seed: 7101
      },
      // Wide epic running/sprint-jump gaps (155px, 175px, 190px), then 578px open water crossed by 3 hanging vines!
      steppingStones: [
        { x1: 8195, x2: 8269, y: 566, seed: 8101 },
        { x1: 8444, x2: 8518, y: 562, seed: 8102 },
        { x1: 8708, x2: 8782, y: 556, seed: 8103 }
      ],
      bridge: null,
      bankRocks: [
        { x: 7988, w: 42, h: 24, solid: false }
      ]
    },
    {
      id: 'river-bridge',
      name: 'Area 4 • Sakura Cedar Arch Bridge',
      x1: 9880,
      x2: 10480,
      leftBankY: 556,
      rightBankY: 548,
      waterY: 594,
      bedY: 696,
      flowSpeed: 64,
      waterfall: {
        x: 9924,
        topY: 332,
        width: 92,
        cliffW: 250,
        seed: 7202
      },
      steppingStones: [],
      bridge: {
        x1: 9896,
        x2: 10464,
        leftY: 554,
        rightY: 546,
        arch: 34,
        style: 'cedar-arch'
      },
      bankRocks: [
        { x: 9844, w: 46, h: 26, solid: false },
        { x: 10514, w: 46, h: 24, solid: false }
      ]
    }
  ];

  // =========================================================================
  // 2. PRE-BAKED SEAMLESS WATERFALL FOAM TILE, MIST PUFF, RAINBOW & ROCK SHELF (< 0.2ms/frame)
  // =========================================================================
  function bakeWaterfallTile() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const g = c.getContext('2d');
    const rng = makeRng(9921);

    // 1. Subtle clear-glass vertical refraction streaks (keeps water transparent so wet cliff shines through!)
    for (let i = 0; i < 10; i++) {
      const x = rng() * 128;
      const w = 10 + rng() * 18;
      const y = rng() * 256;
      const h = 80 + rng() * 120;
      const alpha = 0.08 + rng() * 0.10;
      const drawBand = (yy) => {
        const grad = g.createLinearGradient(0, yy, 0, yy + h);
        grad.addColorStop(0, 'rgba(210, 246, 252, 0)');
        grad.addColorStop(0.35, `rgba(215, 248, 255, ${alpha.toFixed(2)})`);
        grad.addColorStop(0.70, `rgba(242, 253, 255, ${(alpha * 1.1).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(210, 246, 252, 0)');
        g.fillStyle = grad;
        g.fillRect(x - w * 0.5, yy, w, h);
      };
      drawBand(y);
      if (y + h > 256) drawBand(y - 256);
    }

    // 2. Organic tapered crystal-white aerated water plumes
    for (let i = 0; i < 20; i++) {
      const x = rng() * 128;
      const w = 5 + rng() * 11;
      const y = rng() * 256;
      const h = 65 + rng() * 110;
      const alpha = 0.16 + rng() * 0.22;
      const drawPlume = (yy) => {
        const grad = g.createLinearGradient(0, yy, 0, yy + h);
        grad.addColorStop(0, 'rgba(240, 253, 255, 0)');
        grad.addColorStop(0.24, `rgba(245, 254, 255, ${alpha.toFixed(2)})`);
        grad.addColorStop(0.68, `rgba(255, 255, 255, ${(alpha * 1.3).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(240, 253, 255, 0)');
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(x - w * 0.35, yy);
        g.quadraticCurveTo(x - w * 0.60, yy + h * 0.45, x - w * 0.16, yy + h);
        g.lineTo(x + w * 0.16, yy + h);
        g.quadraticCurveTo(x + w * 0.60, yy + h * 0.45, x + w * 0.35, yy);
        g.closePath();
        g.fill();
      };
      drawPlume(y);
      if (y + h > 256) drawPlume(y - 256);
    }

    // 3. Crisp sunlit whitewater foam filaments & fast specular threads
    for (let i = 0; i < 44; i++) {
      const x = rng() * 128;
      const w = 1.2 + rng() * 2.8;
      const y = rng() * 256;
      const h = 28 + rng() * 82;
      const alpha = 0.32 + rng() * 0.48;
      const drawStreak = (yy) => {
        const grad = g.createLinearGradient(0, yy, 0, yy + h);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        grad.addColorStop(0.38, `rgba(255, 255, 255, ${alpha.toFixed(2)})`);
        grad.addColorStop(1, 'rgba(232, 253, 255, 0)');
        g.fillStyle = grad;
        g.fillRect(x - w * 0.5, yy, w, h);
      };
      drawStreak(y);
      if (y + h > 256) drawStreak(y - 256);
    }

    // 4. Aerated falling micro-bubble foam clusters
    for (let b = 0; b < 58; b++) {
      const bx = rng() * 128;
      const by = rng() * 256;
      const br = 0.9 + rng() * 2.1;
      g.fillStyle = `rgba(255, 255, 255, ${(0.28 + rng() * 0.42).toFixed(2)})`;
      g.beginPath();
      g.arc(bx, by, br, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  function bakeMistPuff() {
    const c = document.createElement('canvas');
    c.width = 80;
    c.height = 80;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(40, 40, 4, 40, 40, 38);
    grad.addColorStop(0, 'rgba(242, 253, 255, 0.52)');
    grad.addColorStop(0.48, 'rgba(210, 246, 255, 0.22)');
    grad.addColorStop(1, 'rgba(210, 246, 255, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 80, 80);
    return c;
  }

  function bakeRainbowMist() {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 90;
    const g = c.getContext('2d');
    const cx = 80, cy = 86;
    const bands = [
      { r: 66, col: 'rgba(255, 118, 128, 0.16)' },
      { r: 62, col: 'rgba(255, 186, 102, 0.16)' },
      { r: 58, col: 'rgba(255, 242, 132, 0.15)' },
      { r: 54, col: 'rgba(132, 242, 178, 0.15)' },
      { r: 50, col: 'rgba(122, 218, 255, 0.16)' },
      { r: 46, col: 'rgba(182, 152, 255, 0.13)' }
    ];
    g.lineWidth = 4.6;
    g.lineCap = 'round';
    for (let i = 0; i < bands.length; i++) {
      g.strokeStyle = bands[i].col;
      g.beginPath();
      g.arc(cx, cy, bands[i].r, Math.PI * 1.12, Math.PI * 1.88);
      g.stroke();
    }
    return c;
  }

  function bakeWetRockShelf() {
    const c = document.createElement('canvas');
    c.width = 68;
    c.height = 34;
    const g = c.getContext('2d');
    // Sculpted wet basalt rock outcrop
    const rockG = g.createLinearGradient(10, 6, 56, 30);
    rockG.addColorStop(0, '#5a666b');
    rockG.addColorStop(0.45, '#343f45');
    rockG.addColorStop(1, '#1a2328');
    g.fillStyle = rockG;
    g.beginPath();
    g.moveTo(8, 22);
    g.lineTo(16, 10);
    g.lineTo(36, 7);
    g.lineTo(54, 12);
    g.lineTo(61, 22);
    g.lineTo(52, 29);
    g.lineTo(20, 30);
    g.closePath();
    g.fill();
    // Sunlit wet specular ridge + dark under-cut shadow
    g.fillStyle = 'rgba(205, 238, 246, 0.34)';
    g.beginPath();
    g.moveTo(16, 10); g.lineTo(36, 7); g.lineTo(48, 12); g.lineTo(22, 15);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(10, 16, 20, 0.52)';
    g.beginPath();
    g.moveTo(12, 22); g.lineTo(58, 22); g.lineTo(52, 29); g.lineTo(20, 30);
    g.closePath();
    g.fill();
    // Damp emerald moss tuft clinging to the right edge of the wet rock shelf
    g.fillStyle = '#367530';
    g.beginPath();
    g.ellipse(48, 13, 9, 4.5, 0.18, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#62b24a';
    g.beginPath();
    g.ellipse(46, 11.5, 5.5, 2.5, 0.1, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(16, 20, 22, 0.72)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(8, 22); g.lineTo(16, 10); g.lineTo(36, 7); g.lineTo(54, 12); g.lineTo(61, 22); g.lineTo(52, 29); g.lineTo(20, 30); g.closePath();
    g.stroke();
    return c;
  }

  function bakeCausticsTile() {
    // True Seamless Voronoi Cellular Water Caustics (computed ONCE at startup in ~3ms -> 0 FPS cost!)
    // Produces organic interconnected sunlit caustic light webs (ZERO circles or ovals!)
    const W = 192;
    const H = 96;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    const rng = makeRng(4419);

    const pts = [];
    for (let i = 0; i < 20; i++) {
      pts.push({ x: rng() * W, y: rng() * H });
    }

    if (typeof g.createImageData === 'function') {
      const img = g.createImageData(W, H);
      const data = img.data;
      const halfW = W * 0.5;
      const halfH = H * 0.5;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          let d1 = 1e9, d2 = 1e9;
          for (let i = 0; i < pts.length; i++) {
            let dx = Math.abs(x - pts[i].x);
            if (dx > halfW) dx = W - dx;
            let dy = Math.abs(y - pts[i].y);
            if (dy > halfH) dy = H - dy;
            // Slightly compress Y so caustics feel naturally foreshortened in side-view water!
            const distSq = dx * dx + (dy * 1.65) * (dy * 1.65);
            if (distSq < d1) { d2 = d1; d1 = distSq; }
            else if (distSq < d2) { d2 = distSq; }
          }
          const edge = Math.sqrt(d2) - Math.sqrt(d1);
          const ridge = Math.max(0, 1 - edge / 8.8);
          const val = ridge * ridge * ridge; // sharp bright caustic filament, crystal clear between ridges!
          const idx = (y * W + x) * 4;
          data[idx]     = 214;
          data[idx + 1] = 244;
          data[idx + 2] = 255;
          data[idx + 3] = Math.min(255, Math.round(val * 205));
        }
      }
      g.putImageData(img, 0, 0);
    }
    return c;
  }

  function bakeReflectionStrip() {
    // Pre-baked seamless inverted sky, hillside & pink sakura-blossom reflection shimmer (0 FPS cost!)
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 28;
    const g = c.getContext('2d');
    const rng = makeRng(6183);

    for (let i = 0; i < 28; i++) {
      const x = rng() * 256;
      const y = 2 + rng() * 22;
      const w = 18 + rng() * 44;
      const h = 1.6 + rng() * 2.4;
      const roll = rng();
      const col = roll < 0.34
        ? 'rgba(255, 212, 230, 0.34)' // reflected pink sakura blossoms
        : (roll < 0.66 ? 'rgba(220, 246, 255, 0.30)' : 'rgba(138, 186, 152, 0.24)'); // sky & green hills
      const drawBar = (ox) => {
        g.fillStyle = col;
        g.beginPath();
        g.ellipse(x + ox, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
        g.fill();
      };
      drawBar(0);
      if (x - w * 0.5 < 0) drawBar(256);
      if (x + w * 0.5 > 256) drawBar(-256);
    }
    return c;
  }

  function bakeLotusPadSprite() {
    // Pre-baked foreshortened emerald-jade Lotus Leaf ("Nelum Kola") with V-notch, veins & droplets (0 FPS cost!)
    const c = document.createElement('canvas');
    c.width = 88;
    c.height = 36;
    const g = c.getContext('2d');
    const cx = 44, cy = 20;

    // Soft dark-teal floating shadow underneath the leaf on the water
    g.fillStyle = 'rgba(10, 44, 46, 0.34)';
    g.beginPath();
    g.ellipse(cx + 1, cy + 4.5, 36, 11.5, 0, 0, Math.PI * 2);
    g.fill();

    // Main foreshortened lotus pad with classic V-notch cutout
    const padG = g.createRadialGradient(cx - 8, cy - 3, 4, cx, cy, 38);
    padG.addColorStop(0.0, '#72c256');
    padG.addColorStop(0.45, '#42943c');
    padG.addColorStop(0.85, '#286a2a');
    padG.addColorStop(1.0, '#1c4d20');
    g.fillStyle = padG;
    g.beginPath();
    g.moveTo(cx, cy);
    g.ellipse(cx, cy, 36, 11.5, 0, 0.24, Math.PI * 2 - 0.14);
    g.closePath();
    g.fill();

    // Sunlit pale-emerald upturned rim highlight
    g.strokeStyle = 'rgba(174, 236, 132, 0.72)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.ellipse(cx, cy, 35.2, 10.8, 0, 0.26, Math.PI * 2 - 0.16);
    g.stroke();

    // Delicate radial pale-green leaf veins radiating from center
    g.strokeStyle = 'rgba(154, 224, 116, 0.48)';
    g.lineWidth = 1.05;
    for (let v = 0; v < 9; v++) {
      const ang = 0.45 + (v / 8) * (Math.PI * 2 - 0.8);
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(ang) * 30, cy + Math.sin(ang) * 9.2);
      g.stroke();
    }

    // Center dimple & 2 glistening crystal dew droplets
    g.fillStyle = '#a8e27a';
    g.beginPath(); g.ellipse(cx, cy, 3.2, 1.4, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(232, 252, 255, 0.85)';
    g.beginPath(); g.arc(cx - 14, cy - 2, 1.6, 0, Math.PI * 2); g.arc(cx + 11, cy + 2.5, 1.3, 0, Math.PI * 2); g.fill();

    return c;
  }

  function bakeLotusFlowerSprite() {
    // Pre-baked blooming Pink-Ivory Lotus Flower ("Nelum Mala") with golden stamen crown (0 FPS cost!)
    const c = document.createElement('canvas');
    c.width = 58;
    c.height = 44;
    const g = c.getContext('2d');
    const cx = 29, cy = 34;

    const drawPetal = (ang, len, wid, fillA, fillB) => {
      g.save();
      g.translate(cx, cy);
      g.rotate(ang);
      const pg = g.createLinearGradient(0, 0, 0, -len);
      pg.addColorStop(0, fillA);
      pg.addColorStop(0.65, fillB);
      pg.addColorStop(1, '#fff6fa');
      g.fillStyle = pg;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-wid, -len * 0.32, -wid * 0.82, -len * 0.78, 0, -len);
      g.bezierCurveTo(wid * 0.82, -len * 0.78, wid, -len * 0.32, 0, 0);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(182, 72, 114, 0.36)';
      g.lineWidth = 0.85;
      g.stroke();
      g.restore();
    };

    // Subtle green calyx base
    g.fillStyle = '#337530';
    g.beginPath(); g.ellipse(cx, cy + 1, 9, 3.4, 0, 0, Math.PI * 2); g.fill();

    // Back outer rose-pink petals
    drawPetal(-0.98, 19, 6.2, '#c8507e', '#ef8ab2');
    drawPetal(0.98,  19, 6.2, '#c8507e', '#ef8ab2');
    drawPetal(-0.56, 23, 6.8, '#d95e8c', '#f79ec2');
    drawPetal(0.56,  23, 6.8, '#d95e8c', '#f79ec2');
    drawPetal(0,     25, 7.2, '#e26a98', '#ffafd0');

    // Warm golden-amber stamen crown nestled in the heart
    g.fillStyle = '#f5b82e';
    g.beginPath(); g.ellipse(cx, cy - 8.5, 6.5, 4.2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff099';
    for (let s = -2; s <= 2; s++) {
      g.beginPath(); g.arc(cx + s * 2.2, cy - 10.2 + Math.abs(s) * 0.7, 1.3, 0, Math.PI * 2); g.fill();
    }

    // Front inner blush-pink & ivory petals cupping the stamens
    drawPetal(-0.42, 17, 5.8, '#ee7ea8', '#ffc4dc');
    drawPetal(0.42,  17, 5.8, '#ee7ea8', '#ffc4dc');
    drawPetal(0,     19, 6.2, '#f592b8', '#ffd8e8');

    return c;
  }

  function bakeAquaticPlantSprites() {
    // Pre-baked 3-variant botanical underwater plants ("podi gas") — baked ONCE at startup (0 FPS cost!)
    // Variant 0: Broad-Leaf Emerald River Sword Plant
    const c0 = document.createElement('canvas');
    c0.width = 72; c0.height = 68;
    const g0 = c0.getContext('2d');
    const drawSwordLeaf = (ang, len, wid, colA, colB) => {
      g0.save();
      g0.translate(36, 64);
      g0.rotate(ang);
      const lg = g0.createLinearGradient(0, 0, 0, -len);
      lg.addColorStop(0, colA);
      lg.addColorStop(0.65, colB);
      lg.addColorStop(1, '#9be078');
      g0.fillStyle = lg;
      g0.beginPath();
      g0.moveTo(0, 0);
      g0.bezierCurveTo(-wid, -len * 0.34, -wid * 0.85, -len * 0.78, 0, -len);
      g0.bezierCurveTo(wid * 0.85, -len * 0.78, wid, -len * 0.34, 0, 0);
      g0.closePath();
      g0.fill();
      g0.strokeStyle = 'rgba(182, 240, 140, 0.55)';
      g0.lineWidth = 0.9;
      g0.beginPath(); g0.moveTo(0, -3); g0.lineTo(0, -len * 0.86); g0.stroke();
      g0.restore();
    };
    drawSwordLeaf(-0.78, 42, 6.2, '#174828', '#2f7f42');
    drawSwordLeaf(0.74,  44, 6.4, '#174828', '#2f7f42');
    drawSwordLeaf(-0.42, 54, 7.2, '#1f5c30', '#449e4c');
    drawSwordLeaf(0.40,  52, 7.0, '#1f5c30', '#449e4c');
    drawSwordLeaf(-0.10, 60, 7.6, '#266d36', '#58b454');
    drawSwordLeaf(0.16,  48, 6.5, '#2b7a3c', '#6ec45e');

    // Variant 1: Feathery Branched Aquatic Fern (Hydrilla / River Weed)
    const c1 = document.createElement('canvas');
    c1.width = 64; c1.height = 74;
    const g1 = c1.getContext('2d');
    const stems = [
      { bx: 28, bend: -12, h: 58, col: '#2c7a3e' },
      { bx: 34, bend: 6,   h: 66, col: '#48a44e' },
      { bx: 38, bend: 15,  h: 52, col: '#358d46' }
    ];
    for (let s = 0; s < stems.length; s++) {
      const st = stems[s];
      g1.strokeStyle = '#1f5e30';
      g1.lineWidth = 1.6;
      g1.lineCap = 'round';
      g1.beginPath();
      g1.moveTo(st.bx, 70);
      g1.quadraticCurveTo(st.bx + st.bend * 0.5, 70 - st.h * 0.52, st.bx + st.bend, 70 - st.h);
      g1.stroke();
      for (let lf = 1; lf <= 8; lf++) {
        const u = lf / 9;
        const lx = st.bx + st.bend * u * u * 0.85 + st.bend * u * 0.15;
        const ly = 70 - st.h * u;
        const sz = (1 - u * 0.45) * 6.4;
        g1.fillStyle = u > 0.65 ? '#7ed068' : st.col;
        g1.beginPath();
        g1.ellipse(lx - sz * 0.72, ly - 1.2, sz, sz * 0.34, -0.42, 0, Math.PI * 2);
        g1.ellipse(lx + sz * 0.72, ly - 1.2, sz, sz * 0.34, 0.42, 0, Math.PI * 2);
        g1.fill();
      }
    }

    // Variant 2: Bushy Underwater River Shrub ("Podi Gas")
    const c2 = document.createElement('canvas');
    c2.width = 66; c2.height = 54;
    const g2 = c2.getContext('2d');
    const rng2 = makeRng(8321);
    // Tiny woody underwater branch stems
    g2.strokeStyle = '#254a2e';
    g2.lineWidth = 2.0;
    g2.lineCap = 'round';
    g2.beginPath();
    g2.moveTo(33, 51); g2.lineTo(22, 32);
    g2.moveTo(33, 51); g2.lineTo(33, 24);
    g2.moveTo(33, 51); g2.lineTo(44, 31);
    g2.stroke();
    // Layered translucent aquatic leaf clusters
    const blobs = [
      [20, 34, 11, '#1d5a2e'], [45, 33, 11, '#1d5a2e'], [33, 28, 13, '#256e38'],
      [25, 25, 9, '#3d9448'],  [41, 24, 9, '#3d9448'],  [33, 19, 9.5, '#54b054'],
      [22, 29, 6, '#76ca64'],  [37, 17, 5.5, '#8ee074']
    ];
    for (let i = 0; i < blobs.length; i++) {
      const b = blobs[i];
      g2.fillStyle = b[3];
      g2.beginPath();
      g2.arc(b[0] + (rng2() - 0.5) * 2, b[1] + (rng2() - 0.5) * 2, b[2], 0, Math.PI * 2);
      g2.fill();
    }
    return [c0, c1, c2];
  }

  // =========================================================================
  // 3. SAKURA RIVER & WATERFALL SYSTEM
  // =========================================================================
  class SakuraRiverSystem {
    constructor() {
      this.rivers = RIVER_ZONES;
      this.wfTile = bakeWaterfallTile();
      this.mistTex = bakeMistPuff();
      this.rainbowTex = bakeRainbowMist();
      this.shelfTex = bakeWetRockShelf();
      this.causticsTex = bakeCausticsTile();
      this.reflectionTex = bakeReflectionStrip();
      this.lotusPadTex = bakeLotusPadSprite();
      this.lotusFlowerTex = bakeLotusFlowerSprite();
      this.aquaticPlantTex = bakeAquaticPlantSprites();
      this.splashes = [];
      this.hazardCooldown = 0;
      this.hazardMessage = '';
      this.hazardMessageTimer = 0;
      this.deathFlashTimer = 0;

      // 2 Patrolling Half-Submerged River Crocodiles cruising the waterline in Area 4's Waterfall & Vine Chasm!
      this.crocodiles = [
        {
          id: 'croc-1', riverIdx: 0,
          x: 8420, minX: 8080, maxX: 8780,
          baseSpeed: 56, chaseSpeed: 168,
          vx: 56, dir: 1, depthOff: 4.2,
          phase: 0.4, snapTimer: 0,
          isChasing: false, chaseBlend: 0, sprayTimer: 0
        },
        {
          id: 'croc-2', riverIdx: 0,
          x: 9120, minX: 8800, maxX: 9315,
          baseSpeed: 62, chaseSpeed: 175,
          vx: -62, dir: -1, depthOff: 3.8,
          phase: 2.3, snapTimer: 0,
          isChasing: false, chaseBlend: 0, sprayTimer: 0
        }
      ];

      // Pre-generate deterministic submerged riverbed stones & drifting river petals per river
      this.riverDecor = this.rivers.map((r, idx) => {
        const rng = makeRng(5001 + idx * 911);
        const pebbles = [];
        for (let i = 0; i < 24; i++) {
          pebbles.push({
            x: r.x1 + 22 + rng() * (r.x2 - r.x1 - 44),
            y: r.bedY - 4 + rng() * 14,
            rx: 6 + rng() * 14,
            ry: 3.5 + rng() * 6.5,
            tone: rng() < 0.5 ? '#265c6b' : '#1b4754'
          });
        }
        const petals = [];
        for (let i = 0; i < 10; i++) {
          petals.push({
            offset: rng(),
            yJitter: (rng() - 0.5) * 4,
            speed: 0.65 + rng() * 0.6,
            size: 2.6 + rng() * 2.0,
            col: rng() < 0.5 ? '#ffd6e6' : '#ffadc8'
          });
        }
        // Tasteful clusters of floating Lotus Leaves ("Nelum Kola") & blooming Lotus Flowers ("Nelum Mal")
        // Placed along calmer stretches, clear of the waterfall plunge pool & stepping stones!
        const lotusPads = [];
        const minLotusX = r.waterfall ? (r.waterfall.x + r.waterfall.width + 78) : (r.x1 + 55);
        const maxLotusX = r.x2 - 48;
        const clusterCount = idx === 0 ? 5 : 3;
        for (let c = 0; c < clusterCount; c++) {
          const frac = (c + 0.35) / clusterCount;
          let cx = minLotusX + frac * (maxLotusX - minLotusX) + (rng() - 0.5) * 42;
          // Nudge gently away if directly overlapping a stepping stone
          for (let s = 0; s < r.steppingStones.length; s++) {
            const st = r.steppingStones[s];
            if (cx > st.x1 - 38 && cx < st.x2 + 38) cx = st.x2 + 54;
          }
          if (cx >= maxLotusX) continue;
          // Main lotus pad (with blooming flower on most clusters!)
          lotusPads.push({
            x: cx,
            yOff: -1 + (rng() - 0.5) * 4,
            scale: 0.82 + rng() * 0.24,
            flip: rng() < 0.5 ? 1 : -1,
            hasFlower: c % 2 === 0 || rng() < 0.55,
            flowerScale: 0.72 + rng() * 0.22,
            phase: rng() * Math.PI * 2
          });
          // Companion smaller lotus leaf tucked right beside it
          if (cx + 42 < maxLotusX) {
            lotusPads.push({
              x: cx + (rng() < 0.5 ? 36 : -36),
              yOff: 2 + (rng() - 0.5) * 3,
              scale: 0.56 + rng() * 0.22,
              flip: rng() < 0.5 ? 1 : -1,
              hasFlower: false,
              flowerScale: 0.7,
              phase: rng() * Math.PI * 2
            });
          }
        }
        // Lush underwater small plants & aquatic shrubs ("podi gas") rooted along the riverbed
        const aquaticPlants = [];
        const plantCount = idx === 0 ? 18 : 10;
        for (let p = 0; p < plantCount; p++) {
          const px = r.x1 + 42 + ((p + 0.35 + (rng() - 0.5) * 0.45) / plantCount) * (r.x2 - r.x1 - 84);
          aquaticPlants.push({
            x: px,
            yOff: (rng() - 0.5) * 6,
            kind: p % 3,
            scale: 0.68 + rng() * 0.48,
            flip: rng() < 0.5 ? 1 : -1,
            phase: rng() * Math.PI * 2
          });
        }

        // Tiny peaceful silver-jade stream minnows swimming among the underwater plants
        const streamFish = [];
        const fishCount = idx === 0 ? 5 : 3;
        for (let f = 0; f < fishCount; f++) {
          const minX = r.x1 + 95 + rng() * (r.x2 - r.x1 - 280);
          streamFish.push({
            minX,
            span: 95 + rng() * 115,
            depth: 26 + rng() * 44,
            speed: 0.28 + rng() * 0.26,
            size: 0.82 + rng() * 0.42,
            phase: rng() * Math.PI * 2
          });
        }

        return { pebbles, petals, lotusPads, aquaticPlants, streamFish };
      });
    }

    getRivers() {
      return this.rivers;
    }

    /**
     * Exact bridge deck surface Y at world x (smooth wooden arch)
     */
    _evalBridgeY(b, x) {
      const t = clamp((x - b.x1) / Math.max(1, b.x2 - b.x1), 0, 1);
      const base = b.leftY + (b.rightY - b.leftY) * t;
      return base - Math.sin(t * Math.PI) * (b.arch || 0);
    }

    /**
     * Returns walkable surface Y on any bridge or stepping stone at world x,
     * or null if x is over open water / not on a river crossing structure.
     */
    getWalkableCrossingY(x, actorFeetY) {
      for (let i = 0; i < this.rivers.length; i++) {
        const r = this.rivers[i];
        if (x < r.x1 - 24 || x > r.x2 + 24) continue;

        let bestY = null;

        // 1. Walkable wooden bridge deck (extends across stone abutments onto both banks for zero edge dip)
        if (r.bridge && x >= r.bridge.x1 - 24 && x <= r.bridge.x2 + 24) {
          const by = this._evalBridgeY(r.bridge, x);
          if (actorFeetY === undefined || actorFeetY === null || actorFeetY <= by + 26) {
            bestY = by;
          }
        }

        // 2. Walkable stepping stones
        for (let s = 0; s < r.steppingStones.length; s++) {
          const st = r.steppingStones[s];
          if (x >= st.x1 - 2 && x <= st.x2 + 2) {
            if (actorFeetY === undefined || actorFeetY === null || actorFeetY <= st.y + 24) {
              if (bestY === null || st.y < bestY) bestY = st.y;
            }
          }
        }

        return bestY;
      }
      return null;
    }

    /**
     * Returns true if world x lies inside a carved river basin
     */
    getRiverAt(x) {
      for (let i = 0; i < this.rivers.length; i++) {
        const r = this.rivers[i];
        if (x >= r.x1 && x <= r.x2) return r;
      }
      return null;
    }

    /**
     * Solid riverbank boulder collision (prevents walking through shore rocks; player can jump over!)
     * Called externally in main loop — PlayerController remains 100% unmodified.
     */
    resolveBankCollisions(player, ground) {
      const px1 = player.x;
      const px2 = player.x + player.w;
      const feetY = player.y + player.h;

      for (let i = 0; i < this.rivers.length; i++) {
        const r = this.rivers[i];
        if (px2 < r.x1 - 120 || px1 > r.x2 + 120) continue;

        for (let k = 0; k < r.bankRocks.length; k++) {
          const rk = r.bankRocks[k];
          if (!rk.solid) continue;
          const baseY = ground.getTerrainY(rk.x);
          const rx1 = rk.x - rk.w * 0.45;
          const rx2 = rk.x + rk.w * 0.45;
          const rTop = baseY - rk.h + 4;

          if (px2 > rx1 && px1 < rx2 && feetY > rTop + 10) {
            // Land cleanly on top of the boulder if falling from above
            if (player.vy >= 0 && feetY <= rTop + 18) {
              player.y = rTop - player.h;
              player.vy = 0;
              player.onGround = true;
            } else {
              // Push horizontally out of solid riverbank rock
              const playerMid = (px1 + px2) * 0.5;
              if (playerMid < rk.x) player.x = rx1 - player.w;
              else player.x = rx2;
              player.vx = 0;
            }
          }
        }
      }
    }

    /**
     * Environmental river & crocodile AI hazard system:
     * - Player can tread water / swim & jump back out of the river without automatic HP loss.
     * - When the player is in the river, nearby crocodiles actively swim toward the player.
     * - Player HP ONLY decreases (-35 HP) when a crocodile actually reaches & bites the player!
     * - If HP reaches 0, the player dies and respawns at the initial start point (x = 200) with full HP.
     */
    checkWaterHazard(player, ground, dt) {
      if (this.hazardCooldown > 0) this.hazardCooldown = Math.max(0, this.hazardCooldown - dt);
      if (this.hazardMessageTimer > 0) this.hazardMessageTimer = Math.max(0, this.hazardMessageTimer - dt);
      if (this.deathFlashTimer > 0) this.deathFlashTimer = Math.max(0, this.deathFlashTimer - dt);

      // Update active splash droplets
      for (let i = this.splashes.length - 1; i >= 0; i--) {
        const sp = this.splashes[i];
        sp.life -= dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 820 * dt;
        if (sp.life <= 0) this.splashes.splice(i, 1);
      }

      const cx = player.x + player.w * 0.5;
      const feetY = player.y + player.h;
      const r = this.getRiverAt(cx);
      const rIdx = r ? this.rivers.indexOf(r) : -1;
      const playerInWater = !!(r && feetY > r.waterY + 14 && !player.isDead);
      if (this._swimEntryGrace > 0) this._swimEntryGrace = Math.max(0, this._swimEntryGrace - dt);

      // Realistic swimming buoyancy, stroke splashes & AUTO-CLIMB onto stepping stones or riverbanks!
      if (playerInWater) {
        const wasSwimming = !!player.isSwimming;
        player.isSwimming = true;
        player.swimWaterY = r.waterY;
        const swimmingSpeed = Math.abs(player.vx);
        player.swimPhase = (player.swimPhase || 0) + dt * (swimmingSpeed > 20 ? 7.6 : 3.4);

        // Float Kael naturally at chest/neck depth so his head & forward-looking eyes stay cleanly above the surface!
        const swimBob = Math.sin(player.swimPhase * 0.8) * 2.2;
        const swimFloorY = r.waterY + (swimmingSpeed > 18 ? 64 : 56) + swimBob;
        if (feetY > swimFloorY && player.vy >= 0) {
          player.y = swimFloorY - player.h;
          player.vy = 0;
          player.onGround = true; // allows jumping out anytime with Space/W too
        } else if (feetY < swimFloorY - 4 && player.vy > 80) {
          // Gentle water buoyancy cushions plunging downward
          player.vy *= Math.pow(0.18, dt);
        }
        // Smooth aquatic drag (still responsive enough to swim away from crocodiles!)
        player.vx *= Math.pow(0.46, dt);

        // Live swim wake state for surface ripples around Kael's chest/shoulders
        this.swimWake = {
          active: true,
          riverIdx: rIdx,
          x: cx,
          waterY: r.waterY,
          dir: swimmingSpeed > 12 ? Math.sign(player.vx) : (player.facing || 1),
          speed: swimmingSpeed
        };

        // Periodic subtle water-stroke droplets while actively swimming
        if (swimmingSpeed > 26 && Math.random() < dt * 11) {
          this.splashes.push({
            x: cx + (Math.random() - 0.5) * 24,
            y: r.waterY + 2,
            vx: -Math.sign(player.vx) * (25 + Math.random() * 45),
            vy: -(40 + Math.random() * 55),
            r: 1.6 + Math.random() * 1.4,
            life: 0.28 + Math.random() * 0.16
          });
        }

        // Gentle splash when first plunging into water
        if (!this._wasInWater && !wasSwimming) {
          this._swimEntryGrace = 0.24;
          if (window.sakuraAudio) window.sakuraAudio.playWaterSplash(false);
          for (let i = 0; i < 14; i++) {
            const ang = -Math.PI * (0.16 + (i / 13) * 0.68);
            const spd = 115 + (i % 4) * 40;
            this.splashes.push({
              x: cx + (Math.random() - 0.5) * 20,
              y: r.waterY + 3,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 38,
              r: 2.2 + (i % 3) * 1.1,
              life: 0.45 + Math.random() * 0.22
            });
          }
        }

        // AUTO-CLIMB / VAULT UP when swimming close to ANY stepping-stone rock OR riverbank ("godabima")!
        if (this._swimEntryGrace <= 0) {
          let climbed = false;
          const pushDir = Math.abs(player.vx) > 12 ? Math.sign(player.vx) : (player.facing || 1);

          // 1. Check Stepping-Stone Rocks
          for (let s = 0; s < r.steppingStones.length; s++) {
            const st = r.steppingStones[s];
            const nearLeft = cx >= st.x1 - 28 && cx <= st.x1 + 14 && pushDir > 0;
            const nearRight = cx >= st.x2 - 14 && cx <= st.x2 + 28 && pushDir < 0;
            const insideRock = cx > st.x1 + 4 && cx < st.x2 - 4;
            if (nearLeft || nearRight || insideRock) {
              const targetCenterX = nearLeft ? (st.x1 + 26) : (nearRight ? (st.x2 - 26) : cx);
              player.x = clamp(targetCenterX - player.w * 0.5, st.x1 + 4, st.x2 - player.w - 4);
              player.y = st.y - player.h - 4;
              player.vx = pushDir * 85;
              player.vy = -175; // crisp athletic vault-up hop onto the rock!
              player.onGround = false;
              player.isSwimming = false;
              player.squashX = 0.88;
              player.squashY = 1.14;
              climbed = true;
              break;
            }
          }

          // 2. Check Left & Right Riverbanks ("Godabima")
          if (!climbed) {
            const nearLeftBank = cx <= r.x1 + 38 && pushDir < 0;
            const nearRightBank = cx >= r.x2 - 38 && pushDir > 0;
            if (nearLeftBank || nearRightBank) {
              const targetX = nearLeftBank ? (r.x1 - player.w - 14) : (r.x2 + 14);
              const bankY = ground.getTerrainY(targetX + player.w * 0.5);
              player.x = targetX;
              player.y = bankY - player.h - 6;
              player.vx = pushDir * 115;
              player.vy = -185; // crisp climb-out vault onto the grassy bank!
              player.onGround = false;
              player.isSwimming = false;
              player.squashX = 0.88;
              player.squashY = 1.14;
              climbed = true;
            }
          }

          if (climbed) {
            if (window.sakuraAudio) window.sakuraAudio.playWaterSplash(false);
            for (let i = 0; i < 8; i++) {
              this.splashes.push({
                x: cx + (Math.random() - 0.5) * 18,
                y: r.waterY + 2,
                vx: -pushDir * (35 + Math.random() * 65),
                vy: -(80 + Math.random() * 90),
                r: 2.0 + Math.random() * 1.4,
                life: 0.35 + Math.random() * 0.18
              });
            }
          }
        }
      } else {
        player.isSwimming = false;
        if (this.swimWake) this.swimWake.active = false;
      }
      this._wasInWater = playerInWater;

      // Update crocodiles: patrol half-submerged along the waterline, OR surge aggressively when chasing Kael!
      let biter = null;
      for (let i = 0; i < this.crocodiles.length; i++) {
        const c = this.crocodiles[i];
        if (c.snapTimer > 0) c.snapTimer = Math.max(0, c.snapTimer - dt);

        const crocRiver = this.rivers[c.riverIdx];
        if (playerInWater && rIdx === c.riverIdx) {
          c.isChasing = true;
          c.chaseBlend = Math.min(1, (c.chaseBlend || 0) + dt * 4.5);
          // Chase the player inside this river!
          const dx = cx - c.x;
          if (Math.abs(dx) > 8) {
            c.dir = dx >= 0 ? 1 : -1;
            c.vx = c.dir * c.chaseSpeed;
            c.x = clamp(c.x + c.vx * dt, crocRiver.x1 + 42, crocRiver.x2 - 42);
          }
          // Vigorous tail-thrash spray droplets while lunging through the surface
          c.sprayTimer = (c.sprayTimer || 0) + dt;
          if (c.sprayTimer > 0.11 && this.splashes.length < 44) {
            c.sprayTimer = 0;
            const tailX = c.x - c.dir * 68;
            this.splashes.push({
              x: tailX + (Math.random() - 0.5) * 18,
              y: crocRiver.waterY + 1,
              vx: -c.dir * (38 + Math.random() * 64),
              vy: -(55 + Math.random() * 75),
              r: 1.8 + Math.random() * 1.8,
              life: 0.34 + Math.random() * 0.2
            });
          }
          // Check actual crocodile jaw proximity for bite!
          const jawX = c.x + c.dir * 40;
          if (Math.abs(jawX - cx) < 44 && this.hazardCooldown <= 0) {
            biter = c;
          }
        } else {
          c.isChasing = false;
          c.chaseBlend = Math.max(0, (c.chaseBlend || 0) - dt * 2.5);
          // Calm half-submerged surface patrol within territory
          const spd = c.baseSpeed || 58;
          c.vx = (c.vx >= 0 ? 1 : -1) * spd;
          c.x += c.vx * dt;
          if (c.x <= c.minX) { c.x = c.minX; c.vx = spd; c.dir = 1; }
          else if (c.x >= c.maxX) { c.x = c.maxX; c.vx = -spd; c.dir = -1; }
        }
      }

      // ONLY deal damage when a crocodile actually swims up and bites the player!
      if (biter) {
        if (window.sakuraAudio) window.sakuraAudio.playCrocodileBite();
        biter.snapTimer = 0.88;
        biter.dir = cx >= biter.x ? 1 : -1;

        // Dramatic bite splash burst
        for (let i = 0; i < 24; i++) {
          const ang = -Math.PI * (0.12 + (i / 23) * 0.76);
          const spd = 155 + (i % 5) * 52;
          this.splashes.push({
            x: cx + (Math.random() - 0.5) * 24,
            y: r.waterY + 4,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 70,
            r: 2.8 + (i % 3) * 1.5,
            life: 0.60 + Math.random() * 0.35
          });
        }

        if (typeof player.maxHp !== 'number') player.maxHp = 200;
        if (typeof player.hp !== 'number') player.hp = player.maxHp;
        const biteDamage = 35;
        player.hp = Math.max(0, player.hp - biteDamage);

        this.hazardCooldown = 1.15;
        this.deathFlashTimer = 0.72;

        if (player.isDead) return null;
        if (player.hp <= 0) {
          this.hazardCooldown = 2.4;
          this.hazardMessage = 'Kael has fallen!';
          this.hazardMessageTimer = 1.8;
          const safeX = r ? Math.max(200, r.x1 - 95) : Math.max(200, player.x - 160);
          const safeY = ground.getTerrainY(safeX + player.w * 0.5);
          const doRespawn = () => {
            // HP reached 0 -> Respawn safely on the nearest riverbank (NEVER reset all the way back to Area 1 Grassland!)
            player.x = safeX;
            player.y = safeY - player.h;
            player.vx = 0;
            player.vy = 0;
            player.facing = 1;
            player.onGround = true;
            player.hp = player.maxHp;
            this._wasInWater = false;
            this.hazardMessage = 'Defeated by River Crocodile! Respawned on the Riverbank.';
            this.hazardMessageTimer = 2.8;
          };
          if (typeof player.triggerDeath === 'function') {
            player.triggerDeath(doRespawn, { knockDir: 0, duration: 1.55 });
          } else {
            doRespawn();
          }
          return 'dead';
        } else {
          // Survived bite -> knock Kael upward out of the jaws so player can escape/jump!
          const pushDir = cx >= biter.x ? 1 : -1;
          player.vy = -440;
          player.vx = pushDir * 210;
          player.onGround = false;

          this.hazardMessage = `Crocodile Bite! -${biteDamage} HP (${player.hp} / ${player.maxHp} HP)`;
          this.hazardMessageTimer = 2.4;
          return 'bitten';
        }
      }

      return false;
    }

    /**
     * Exposes live half-submerged crocodile positions for GPU water shader wakes.
     */
    getCrocodileWakes() {
      const out = [];
      for (let i = 0; i < this.crocodiles.length; i++) {
        const c = this.crocodiles[i];
        const r = this.rivers[c.riverIdx];
        if (!r) continue;
        out.push({
          x: c.x,
          waterY: r.waterY,
          dir: c.dir || 1,
          strength: c.isChasing ? 1.0 : 0.62,
        });
      }
      return out;
    }

    // =========================================================================
    // 4. BACKGROUND RIVER LAYER (Drawn BEFORE Ground: Waterfalls + Deep Underwater Basin)
    // =========================================================================
    renderBack(ctx, camX, logicalW, logicalH, time) {
      for (let i = 0; i < this.rivers.length; i++) {
        const r = this.rivers[i];
        const sx1 = r.x1 - camX;
        const sx2 = r.x2 - camX;
        if (sx2 < -180 || sx1 > logicalW + 180) continue;

        const decor = this.riverDecor[i];

        // 1. Elevated Cliffside Waterfall feeding the river
        if (r.waterfall) {
          this._drawWaterfall(ctx, r, r.waterfall, camX, time);
        }

        // 2. Side-View Deep Turquoise-Blue River Basin (visible underwater depth!)
        this._drawRiverDepth(ctx, r, decor, camX, logicalH, time);

        // 3. PASS 1 (SUBMERGED LOWER HALF): Underbelly, clawed paddling legs & lower jaw beneath the waterline
        //    so our PixiJS GPU Water Shader naturally refracts & tints the underwater lower body!
        for (let cIdx = 0; cIdx < this.crocodiles.length; cIdx++) {
          const c = this.crocodiles[cIdx];
          if (c.riverIdx !== i) continue;
          const csx = c.x - camX;
          if (csx < -170 || csx > logicalW + 170) continue;
          this._drawCrocodilePass(ctx, c, r, csx, time, 'submerged');
        }
      }
    }

    _drawCrocodilePass(ctx, c, r, sx, time, pass) {
      const chase = c.chaseBlend || 0;
      const swimFreq = 4.6 + chase * 3.4;
      const bob = Math.sin(time * (2.1 + chase * 1.4) + c.phase) * (1.8 + chase * 0.9);
      // Centerline sits right at the waterline (r.waterY + depthOff) so the upper armored back,
      // head crown, nostrils, predator eyes & tail keel emerge realistically ABOVE water!
      const cy = r.waterY + c.depthOff - chase * 2.4 + bob;
      const scale = 1.26;
      const waveAtCroc = Math.sin(time * 3.1 + c.x * 0.045) * 1.8;
      const waterLineY = r.waterY + waveAtCroc;

      ctx.save();
      if (pass === 'submerged') {
        // Clip strictly BELOW the waterline so the GPU Water Shader refracts only the underwater half
        ctx.beginPath();
        ctx.rect(sx - 180, waterLineY - 1.5, 360, 120);
        ctx.clip();
        this._drawCrocodileAnatomy(ctx, c, sx, cy, scale, time, swimFreq, chase, false);
      } else {
        // PASS 2 (EMERGED UPPER HALF ABOVE WATER SURFACE):
        // Clip cleanly ABOVE the animated waterline so the armored back, head, eyes, nostrils & dorsal tail crest
        // slice crisply through the live GPU water reflections!
        ctx.save();
        ctx.beginPath();
        ctx.rect(sx - 180, waterLineY - 92, 360, 94.5);
        ctx.clip();
        this._drawCrocodileAnatomy(ctx, c, sx, cy, scale, time, swimFreq, chase, true);
        ctx.restore();

        // Live waterline contact foam collar, bow wave & trailing V-wake right where body parts the water!
        this._drawCrocodileSurfaceWake(ctx, c, sx, waterLineY, scale, time, swimFreq, chase);
      }
      ctx.restore();
    }

    _drawCrocodileSurfaceWake(ctx, c, sx, waterLineY, scale, time, swimFreq, chase) {
      const dir = c.dir === -1 ? -1 : 1;
      const tailSway = Math.sin(time * swimFreq + c.phase - 1.1) * 7.5;
      const pulse = Math.sin(time * 6.2 + c.phase) * 1.6;

      ctx.save();
      ctx.translate(sx, waterLineY + 1.2);
      ctx.scale(dir, 1);

      // 1. Soft dark waterline contact ambient occlusion shadow beneath emerged snout & back
      ctx.fillStyle = 'rgba(7, 26, 34, 0.36)';
      ctx.beginPath();
      ctx.ellipse(2, 2.2, 74 * scale * 0.62, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Crisp V-shaped bow wave parting off the prowling snout & brow
      ctx.strokeStyle = `rgba(236, 253, 255, ${(0.68 + chase * 0.24).toFixed(2)})`;
      ctx.lineWidth = 1.6 + chase * 0.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(76 * scale * 0.92, -0.5);
      ctx.quadraticCurveTo(46 * scale, 3.6 + pulse * 0.35, -8 * scale, 4.8);
      ctx.moveTo(70 * scale * 0.9, 1.2);
      ctx.quadraticCurveTo(32 * scale, 6.2, -38 * scale, 6.8 + pulse * 0.3);
      ctx.stroke();

      // 3. Hugging whitewater meniscus foam pockets around snout tip, neck/back & sweeping tail base
      ctx.fillStyle = `rgba(242, 254, 255, ${(0.56 + chase * 0.26).toFixed(2)})`;
      ctx.beginPath();
      // Snout bow froth
      ctx.ellipse(68 * scale * 0.94, 0.8, 12 + pulse, 2.2, 0.04, 0, Math.PI * 2);
      // Mid-torso waterline collar
      ctx.ellipse(4 * scale, 1.4, 34 + pulse * 1.2, 2.5, 0, 0, Math.PI * 2);
      // Rear tail churn froth
      ctx.ellipse(-66 * scale, 1.0 + tailSway * 0.14, 18 + chase * 8, 2.8 + chase * 1.1, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // 4. Trailing undulating silver-cyan wake ribbons streaming behind the whipping tail
      ctx.strokeStyle = `rgba(218, 251, 255, ${(0.44 + chase * 0.28).toFixed(2)})`;
      ctx.lineWidth = 1.35;
      const drift = (time * (32 + chase * 45)) % 24;
      ctx.beginPath();
      ctx.moveTo(-58 * scale, 0.6);
      ctx.bezierCurveTo(
        -88 * scale, -1.8 + tailSway * 0.35,
        -118 * scale - drift * 0.4, 3.4 - tailSway * 0.3,
        -148 * scale - drift * 0.6, 1.8
      );
      ctx.moveTo(-48 * scale, 3.2);
      ctx.quadraticCurveTo(-92 * scale, 5.2 + tailSway * 0.22, -132 * scale - drift * 0.5, 4.2);
      ctx.stroke();

      // 5. Delicate nostril breathing mist ring when prowling calmly at the surface
      if (chase < 0.4) {
        const bp = (time * 0.55 + c.phase) % 1;
        if (bp < 0.65) {
          const p = bp / 0.65;
          ctx.strokeStyle = `rgba(235, 252, 255, ${((1 - p) * 0.42).toFixed(2)})`;
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.ellipse(73 * scale * 0.96, 1.0, 4 + p * 12, 1.4 + p * 2.4, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    _drawCrocodileAnatomy(ctx, c, sx, cy, scale, time, swimFreq, chase, isEmergedPass) {
      const tailWave1 = Math.sin(time * swimFreq + c.phase) * (5.6 + chase * 2.8);
      const tailWave2 = Math.sin(time * swimFreq + c.phase - 1.15) * (9.8 + chase * 4.6);
      const jawOpen = c.snapTimer > 0
        ? Math.sin(c.snapTimer * 18) * 0.42 + 0.46
        : (0.04 + chase * 0.28 + Math.max(0, Math.sin(time * 1.4 + c.phase)) * 0.05);

      // Cached realistic wet-reptile gradients (ZERO per-frame gradient allocations -> locked 60-120 FPS!)
      if (!this._crocBodyGrad) {
        const bg = ctx.createLinearGradient(0, -17, 0, 16);
        bg.addColorStop(0.00, '#5f8248');  // sunlit wet olive-moss armor crown
        bg.addColorStop(0.24, '#3e5e34');  // rich saltwater-croc olive-green
        bg.addColorStop(0.55, '#243c24');  // deep swamp charcoal-olive flank
        bg.addColorStop(0.82, '#5a724b');  // lateral transition
        bg.addColorStop(1.00, '#aebf8e');  // pale creamy-olive ventral belly
        this._crocBodyGrad = bg;

        const sg = ctx.createLinearGradient(0, -16, 0, 8);
        sg.addColorStop(0.00, '#62854b');
        sg.addColorStop(0.38, '#3b5a32');
        sg.addColorStop(0.78, '#203620');
        sg.addColorStop(1.00, '#142516');
        this._crocSnoutGrad = sg;

        const ug = ctx.createLinearGradient(0, 4, 0, 16);
        ug.addColorStop(0.00, '#8ba170');
        ug.addColorStop(0.55, '#c2d1a0');
        ug.addColorStop(1.00, '#788e62');
        this._crocBellyGrad = ug;
      }
      const bodyGrad = this._crocBodyGrad;
      const snoutGrad = this._crocSnoutGrad;
      const bellyGrad = this._crocBellyGrad;

      ctx.save();
      ctx.translate(sx, cy);
      ctx.scale(c.dir === -1 ? -scale : scale, scale);
      if (chase > 0.05) {
        // Subtle aggressive upward predator surge tilt when chasing Kael
        ctx.rotate(-chase * 0.045);
      }

      // 1. Underwater shadow & rising tail oxygen bubbles (only in submerged pass!)
      if (!isEmergedPass) {
        ctx.fillStyle = 'rgba(4, 20, 28, 0.50)';
        ctx.beginPath();
        ctx.ellipse(-6, 18.5, 76, 10.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(212, 250, 255, 0.50)';
        for (let b = 0; b < 5; b++) {
          const bp = (time * (0.95 + chase * 0.5) + b * 0.21 + c.phase) % 1;
          ctx.beginPath();
          ctx.arc(-62 - b * 12 - bp * 15, tailWave2 * 0.35 + 4 - bp * 16, 1.4 + (1 - bp) * 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Far-side webbed paddling hind & fore legs (submerged silhouette)
      const legSw = Math.sin(time * swimFreq + c.phase) * (6.8 + chase * 2.4);
      ctx.fillStyle = '#15271a';
      ctx.beginPath();
      ctx.ellipse(-22 + legSw * 0.55, 13.5, 10.5, 4.8, 0.52, 0, Math.PI * 2);
      ctx.ellipse(12 - legSw * 0.55, 13.5, 9.0, 4.3, -0.42, 0, Math.PI * 2);
      ctx.fill();

      // 3. Sculpted muscular S-wave crocodile tail with dark marsh banding & double dorsal keel
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-25, -8.0);
      ctx.bezierCurveTo(-50, -11.4 + tailWave1 * 0.52, -78, -6.2 + tailWave2 * 0.48, -108, tailWave2 * 0.85);
      ctx.bezierCurveTo(-78, 6.4 + tailWave2 * 0.48, -48, 11.4 + tailWave1 * 0.52, -24, 9.8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(9, 20, 12, 0.86)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Dark camouflage cross-bands & lateral scale rings along muscular tail
      ctx.fillStyle = 'rgba(11, 24, 14, 0.56)';
      for (let tb = 0; tb < 6; tb++) {
        const tFrac = tb / 6;
        const tbx = -34 - tb * 11.8;
        const tby = (tailWave1 * (1 - tFrac) + tailWave2 * tFrac) * 0.42;
        const tbh = 7.8 - tb * 1.05;
        ctx.beginPath();
        ctx.ellipse(tbx, tby, 3.1 - tb * 0.22, Math.max(2.0, tbh), 0.16, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Heavy armored reptilian torso with broad muscular shoulders, neck shields & haunches
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-36, 1);
      ctx.bezierCurveTo(-24, -15.8, 10, -15.8, 25, -7.8);
      ctx.lineTo(27, 8.8);
      ctx.bezierCurveTo(6, 16.0, -24, 15.0, -36, 6.8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(9, 20, 12, 0.88)';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Pale creamy-olive scaly underbelly strip with transverse ventral scute seams
      ctx.fillStyle = bellyGrad;
      ctx.beginPath();
      ctx.moveTo(-29, 8.6);
      ctx.bezierCurveTo(-12, 14.6, 10, 14.6, 25, 8.6);
      ctx.bezierCurveTo(9, 10.8, -12, 10.8, -29, 8.6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(26, 44, 24, 0.48)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let vs = -22; vs <= 20; vs += 5.5) {
        ctx.moveTo(vs, 9.2);
        ctx.lineTo(vs - 1, 13.4);
      }
      ctx.stroke();

      // Dark marsh-tiger camouflage flank bands
      ctx.fillStyle = 'rgba(10, 22, 13, 0.50)';
      for (let band = 0; band < 6; band++) {
        const bx = -28 + band * 9.6;
        ctx.beginPath();
        ctx.ellipse(bx, -1.8, 3.4, 9.8, 0.14, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Realistic Interlocking Beveled Osteoderm Armor Plates (3 staggered rows + wet specular sheen!)
      for (let row = 0; row < 3; row++) {
        const ry = row === 0 ? -9.6 : (row === 1 ? -4.2 : 1.4);
        const count = row === 0 ? 7 : (row === 1 ? 7 : 6);
        const startX = row === 0 ? -27 : (row === 1 ? -24 : -21);
        for (let sc = 0; sc < count; sc++) {
          const ox = startX + sc * 8.0;
          // Recessed dark dermal groove around each bony osteoderm
          ctx.fillStyle = 'rgba(10, 24, 14, 0.78)';
          ctx.beginPath();
          ctx.ellipse(ox, ry, 3.7, 2.25, 0, 0, Math.PI * 2);
          ctx.fill();
          // Central raised bony keel ridge
          ctx.fillStyle = row === 0 ? 'rgba(138, 178, 104, 0.64)' : (row === 1 ? 'rgba(112, 154, 88, 0.48)' : 'rgba(154, 184, 122, 0.34)');
          ctx.beginPath();
          ctx.ellipse(ox - 0.2, ry - 0.5, 2.6, 1.15, 0, 0, Math.PI * 2);
          ctx.fill();
          // Wet glistening sunlit top highlight on emerged upper row!
          if (row === 0 && isEmergedPass) {
            ctx.fillStyle = 'rgba(226, 250, 236, 0.48)';
            ctx.beginPath();
            ctx.ellipse(ox - 0.5, ry - 1.0, 1.45, 0.55, -0.08, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 6. Double-Crested Serrated Dorsal Osteoderm Scutes (cervical neck -> arched back -> high vertical tail keel!)
      for (let s = 0; s < 14; s++) {
        const rx = -96 + s * 8.8;
        const tailFrac = s < 7 ? (7 - s) / 7 : 0;
        const ry = -10.8 + (s < 7 ? (tailWave1 * 0.34 * tailFrac + tailWave2 * 0.38 * tailFrac) : -0.9);
        const sh = s < 2 ? 5.2 : (s < 7 ? 7.6 - s * 0.26 : (s > 11 ? 5.2 : 5.8));
        // Secondary dark back-row scute
        ctx.fillStyle = '#112114';
        ctx.beginPath();
        ctx.moveTo(rx - 4.8, ry + 3.2);
        ctx.lineTo(rx - 2.0, ry - sh);
        ctx.lineTo(rx + 4.2, ry + 3.2);
        ctx.closePath();
        ctx.fill();
        // Front beveled olive-moss armored ridge facet
        ctx.fillStyle = '#6c9252';
        ctx.beginPath();
        ctx.moveTo(rx - 2.0, ry - sh);
        ctx.lineTo(rx + 1.4, ry + 2.4);
        ctx.lineTo(rx - 2.9, ry + 2.4);
        ctx.closePath();
        ctx.fill();
        // Wet sunlight glint tracing the sharp crest peak (breaks cleanly above water!)
        if (isEmergedPass) {
          ctx.fillStyle = 'rgba(232, 252, 238, 0.58)';
          ctx.beginPath();
          ctx.moveTo(rx - 2.0, ry - sh);
          ctx.lineTo(rx - 0.5, ry - sh * 0.32);
          ctx.lineTo(rx - 2.2, ry - sh * 0.28);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 7. Near-side muscular clawed & webbed reptilian limbs (mostly visible underwater)
      const drawClawedLimb = (hipX, hipY, footX, footY, isHind) => {
        ctx.fillStyle = '#284528';
        ctx.strokeStyle = '#0d1d11';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(hipX - 4.2, hipY);
        ctx.quadraticCurveTo((hipX + footX) * 0.5 - 3, (hipY + footY) * 0.5 + 1, footX - 4.8, footY);
        ctx.lineTo(footX + 4.8, footY + 1.4);
        ctx.quadraticCurveTo((hipX + footX) * 0.5 + 4, (hipY + footY) * 0.5, hipX + 4.8, hipY + 1.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(132, 178, 110, 0.38)';
        ctx.beginPath();
        ctx.ellipse((hipX + footX) * 0.5, (hipY + footY) * 0.5 - 1, 3.2, 1.5, isHind ? -0.5 : 0.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#1e3620';
        ctx.beginPath();
        ctx.ellipse(footX + 0.5, footY + 1.2, 5.6, 2.6, 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#eae5cf';
        for (let cl = -1; cl <= 1; cl++) {
          const clx = footX + cl * 3.1 + (isHind ? -1.5 : 1.8);
          ctx.beginPath();
          ctx.moveTo(clx - 0.9, footY + 1.8);
          ctx.lineTo(clx + (isHind ? -2.0 : 2.0), footY + 5.5);
          ctx.lineTo(clx + 0.9, footY + 2.0);
          ctx.closePath();
          ctx.fill();
        }
      };
      drawClawedLimb(-17, 4.5, -27 + legSw, 16.5, true);
      drawClawedLimb(13, 4.2, 7 - legSw, 15.8, false);

      // 8. Sculpted Lower Jaw with glistening crimson throat, fleshy tongue & interlocking fangs
      ctx.save();
      ctx.translate(22, 4.0);
      ctx.rotate(jawOpen * 0.62);
      if (jawOpen > 0.08) {
        ctx.fillStyle = '#6c1f2b';
        ctx.beginPath();
        ctx.moveTo(-2, -1.6);
        ctx.lineTo(36, -0.8);
        ctx.lineTo(32, 3.8);
        ctx.lineTo(-2, 4.2);
        ctx.closePath();
        ctx.fill();
        // Ridged fleshy reptile tongue + wet gloss
        ctx.fillStyle = '#b44858';
        ctx.beginPath();
        ctx.ellipse(15, 1.2, 12, 2.3, 0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 200, 210, 0.35)';
        ctx.beginPath();
        ctx.ellipse(16, 0.6, 8, 0.8, 0.05, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#2d4e2d';
      ctx.strokeStyle = '#0f1e12';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(-1, -1.2);
      ctx.lineTo(39, 0);
      ctx.quadraticCurveTo(43, 3.4, 35, 7.0);
      ctx.lineTo(-1, 7.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pale scaly lower-jaw chin plates + sensory pit dots
      ctx.fillStyle = '#a4b988';
      ctx.beginPath();
      ctx.moveTo(1, 5.2);
      ctx.lineTo(34, 5.0);
      ctx.lineTo(32, 6.7);
      ctx.lineTo(1, 7.2);
      ctx.closePath();
      ctx.fill();

      // 7 curved jagged lower ivory fangs (prominent 4th crocodile canine protruding visibly!)
      ctx.fillStyle = '#fcf8ea';
      ctx.strokeStyle = 'rgba(38, 34, 24, 0.52)';
      ctx.lineWidth = 0.55;
      for (let t = 0; t < 7; t++) {
        const tx = 5.5 + t * 5.0;
        const th = t === 4 ? 6.2 : (t === 1 ? 4.8 : 3.4);
        ctx.beginPath();
        ctx.moveTo(tx - 1.4, 0.2);
        ctx.lineTo(tx + 0.2, -th);
        ctx.lineTo(tx + 1.4, 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // 9. Heavy Armored Upper Cranium, Twin Supraorbital Brow Hoods, Bumpy Snout, Nostril Boss & Predator Eye
      ctx.save();
      ctx.translate(21, -1.6);
      ctx.rotate(-jawOpen);
      ctx.fillStyle = snoutGrad;
      ctx.strokeStyle = '#0d1b10';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-6, -9.2);
      ctx.quadraticCurveTo(1.5, -16.2, 12.5, -11.2);  // prominent heavy bony supraorbital brow crown!
      ctx.quadraticCurveTo(23.5, -8.4, 34.5, -6.6);    // sculpted tapered bumpy snout bridge
      ctx.quadraticCurveTo(42.5, -9.4, 45.5, -2.8);    // pronounced raised crocodile nostril boss!
      ctx.lineTo(42.2, 3.2);
      ctx.quadraticCurveTo(33.5, 1.3, 25.0, 3.6);      // characteristic wavy crocodile jaw-line notch!
      ctx.quadraticCurveTo(13.5, 5.4, -1.5, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cranial bony armor table & bumpy snout ridge scale plates + wet sunlight highlights
      ctx.fillStyle = 'rgba(156, 206, 126, 0.50)';
      for (let sb = 0; sb < 6; sb++) {
        ctx.beginPath();
        ctx.ellipse(12 + sb * 5.4, -7.2 + sb * 0.42, 2.4, 1.15, -0.1, 0, Math.PI * 2);
        ctx.fill();
      }
      if (isEmergedPass) {
        // Gleaming wet water sheen along the upper snout bridge & cranial table
        ctx.strokeStyle = 'rgba(232, 252, 240, 0.52)';
        ctx.lineWidth = 1.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(14, -9.4);
        ctx.quadraticCurveTo(26, -7.8, 36, -6.6);
        ctx.stroke();
      }

      // Characteristic crocodilian integumentary sensory pits (ISOs) along jaw rim
      ctx.fillStyle = 'rgba(12, 22, 14, 0.68)';
      for (let pt = 0; pt < 7; pt++) {
        ctx.beginPath();
        ctx.arc(7.5 + pt * 5.3, 0.6, 0.78, 0, Math.PI * 2);
        ctx.fill();
      }

      // Raised flared nostril dome highlight + dark sculpted nostril slit
      ctx.fillStyle = 'rgba(164, 212, 134, 0.55)';
      ctx.beginPath();
      ctx.ellipse(41.0, -6.2, 3.1, 1.45, -0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09140b';
      ctx.beginPath();
      ctx.ellipse(41.8, -4.8, 2.2, 1.25, -0.22, 0, Math.PI * 2);
      ctx.fill();
      if (isEmergedPass) {
        ctx.fillStyle = 'rgba(238, 254, 248, 0.65)';
        ctx.beginPath();
        ctx.arc(40.2, -6.7, 1.0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 8 interlocking curved upper ivory fangs (razor predator canines!)
      ctx.fillStyle = '#fdfaf0';
      ctx.strokeStyle = 'rgba(38, 34, 24, 0.52)';
      ctx.lineWidth = 0.55;
      for (let t = 0; t < 8; t++) {
        const tx = 4.5 + t * 4.9;
        const baseY = (t >= 4 && t <= 5) ? 2.1 : 2.9;
        const th = (t === 1 || t === 5) ? 6.2 : (t === 7 ? 4.8 : 3.6);
        ctx.beginPath();
        ctx.moveTo(tx - 1.4, baseY);
        ctx.lineTo(tx - 0.1, baseY + th);
        ctx.lineTo(tx + 1.4, baseY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Fierce recessed bony eye socket, protective eyelid ridge & glowing golden-amber vertical-slit reptile eye
      ctx.fillStyle = '#182c18';
      ctx.beginPath();
      ctx.ellipse(6.8, -10.8, 5.6, 4.1, -0.06, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = chase > 0.3 ? '#ffd83d' : '#f5c638';
      ctx.strokeStyle = '#121f12';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.ellipse(6.8, -10.6, 4.4, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Fiery amber iris ring
      ctx.fillStyle = chase > 0.3 ? '#e86e14' : '#de821c';
      ctx.beginPath();
      ctx.ellipse(6.8, -10.2, 2.8, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      // Razor-thin vertical slit predator pupil (dilates slightly when chasing!)
      ctx.fillStyle = '#060a06';
      ctx.beginPath();
      ctx.ellipse(6.9, -10.6, 0.85 + chase * 0.35, 2.9, 0, 0, Math.PI * 2);
      ctx.fill();
      // Crisp sunlit wet catchlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(5.3, -11.7, 1.25, 0, Math.PI * 2);
      ctx.fill();

      // Heavy overhanging wet brow ridge rim glint
      ctx.strokeStyle = 'rgba(226, 252, 245, 0.56)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(6.8, -12.2, 5.5, Math.PI * 1.14, Math.PI * 1.86);
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }

    // =========================================================================
    // 4B. RIVER CROSSINGS & SHORE BOULDERS (Drawn AFTER Ground, BEFORE Foreground Water)
    //     Anchors wooden bridges, stepping stones & mossy shore rocks cleanly onto riverbanks!
    // =========================================================================
    renderStructures(ctx, camX, logicalW, time, ground) {
      for (let i = 0; i < this.rivers.length; i++) {
        const r = this.rivers[i];
        const sx1 = r.x1 - camX;
        const sx2 = r.x2 - camX;
        if (sx2 < -180 || sx1 > logicalW + 180) continue;

        // 1. Walkable Wooden Bridge Arch, Pilings, Railings & Stone Abutments
        if (r.bridge) {
          this._drawWoodenBridge(ctx, r, r.bridge, camX, time);
        }

        // 2. Walkable Mossy Stepping Stones rising from riverbed
        for (let s = 0; s < r.steppingStones.length; s++) {
          this._drawSteppingStone(ctx, r, r.steppingStones[s], camX, time);
        }

        // 3. Solid Riverbank Boulders sitting cleanly on the shores
        for (let k = 0; k < r.bankRocks.length; k++) {
          this._drawBankRock(ctx, r.bankRocks[k], camX, ground);
        }
      }
    }

    // =========================================================================
    // 5. FOREGROUND RIVER LAYER (Drawn AFTER Player: Translucent Surface, Ripples, Reflections, Splashes)
    // =========================================================================
    renderFront(ctx, camX, logicalW, time) {
      for (let i = 0; i < this.rivers.length; i++) {
        const r = this.rivers[i];
        const sx1 = r.x1 - camX;
        const sx2 = r.x2 - camX;
        if (sx2 < -120 || sx1 > logicalW + 120) continue;

        const decor = this.riverDecor[i];
        const w = r.x2 - r.x1;

        ctx.save();
        ctx.beginPath();
        ctx.rect(sx1 - 6, r.waterY - 38, w + 12, 186);
        ctx.clip();

        // Crystal-clear light-blue glassy surface sheen (luminous azure-sky tint while keeping underwater details crisp!)
        if (!r._surfGrad) {
          const sg = ctx.createLinearGradient(0, r.waterY, 0, r.waterY + 42);
          sg.addColorStop(0.00, 'rgba(210, 244, 255, 0.34)');
          sg.addColorStop(0.26, 'rgba(128, 212, 255, 0.18)');
          sg.addColorStop(0.68, 'rgba(66, 174, 236, 0.08)');
          sg.addColorStop(1.00, 'rgba(24, 102, 168, 0)');
          r._surfGrad = sg;
        }
        ctx.fillStyle = r._surfGrad;

        ctx.beginPath();
        ctx.moveTo(sx1 - 6, r.waterY + 42);
        for (let lx = -6; lx <= w + 6; lx += 14) {
          const wave = Math.sin(time * 3.1 + (r.x1 + lx) * 0.045) * 2.1 + Math.cos(time * 2.0 + lx * 0.09) * 0.9;
          ctx.lineTo(sx1 + lx, r.waterY + wave);
        }
        ctx.lineTo(sx2 + 6, r.waterY + 42);
        ctx.closePath();
        ctx.fill();

        // Refractive double-rim liquid-glass surface edge (cool azure underside + bright crystal-white meniscus!)
        ctx.strokeStyle = 'rgba(22, 104, 168, 0.44)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let lx = -4; lx <= w + 4; lx += 12) {
          const wave = Math.sin(time * 3.1 + (r.x1 + lx) * 0.045) * 2.1 + Math.cos(time * 2.0 + lx * 0.09) * 0.9;
          if (lx === -4) ctx.moveTo(sx1 + lx, r.waterY + wave + 1.9);
          else ctx.lineTo(sx1 + lx, r.waterY + wave + 1.9);
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(248, 254, 255, 0.90)';
        ctx.lineWidth = 1.85;
        ctx.beginPath();
        for (let lx = -4; lx <= w + 4; lx += 12) {
          const wave = Math.sin(time * 3.1 + (r.x1 + lx) * 0.045) * 2.1 + Math.cos(time * 2.0 + lx * 0.09) * 0.9;
          if (lx === -4) ctx.moveTo(sx1 + lx, r.waterY + wave);
          else ctx.lineTo(sx1 + lx, r.waterY + wave);
        }
        ctx.stroke();

        // Delicate glassy sky & pink sakura-blossom reflection strip scrolling across top surface plane
        const rTileW = this.reflectionTex.width;
        const rOff = (time * r.flowSpeed * 0.26) % rTileW;
        ctx.globalAlpha = 0.55;
        for (let rx = sx1 - rTileW + rOff; rx < sx2 + 20; rx += rTileW) {
          ctx.drawImage(this.reflectionTex, Math.floor(rx), r.waterY + 1, rTileW, 24);
        }
        ctx.globalAlpha = 1;

        // Floating pink sakura petals drifting gracefully on the crystal water surface (1 batched path!)
        ctx.fillStyle = 'rgba(255, 206, 224, 0.86)';
        ctx.beginPath();
        for (let pt = 0; pt < 7; pt++) {
          const px = sx1 + ((pt * 194 + time * r.flowSpeed * 0.44) % (w + 60)) - 30;
          const wave = Math.sin(time * 3.1 + (px + camX) * 0.045) * 2.0;
          const py = r.waterY + 1.5 + wave + (pt % 2) * 2.2;
          ctx.moveTo(px + 3.8, py);
          ctx.ellipse(px, py, 3.8, 1.5, Math.sin(time * 1.8 + pt) * 0.25, 0, Math.PI * 2);
        }
        ctx.fill();

        // Subtle crystal refraction ripples (ultra-light so underwater stones & crocodiles remain super clear!)
        for (let band = 0; band < 2; band++) {
          const by = r.waterY + 14 + band * 18;
          const phase = time * (2.2 + band * 0.55) + band * 2.1;
          ctx.fillStyle = band === 0
            ? 'rgba(245, 254, 255, 0.12)'
            : 'rgba(212, 248, 252, 0.07)';
          ctx.beginPath();
          ctx.moveTo(sx1 - 6, by + 4);
          for (let lx = -6; lx <= w + 6; lx += 22) {
            const wy = by + Math.sin(phase - lx * 0.028) * 2.2 + Math.cos(phase * 0.7 + lx * 0.055) * 1.1;
            ctx.lineTo(sx1 + lx, wy);
          }
          for (let lx = w + 6; lx >= -6; lx -= 22) {
            const wy = by + 3.2 + Math.sin(phase - lx * 0.028 + 0.9) * 1.8;
            ctx.lineTo(sx1 + lx, wy);
          }
          ctx.closePath();
          ctx.fill();
        }

        // Sparkling sunlit water-crest glints dancing gently on the ripples
        for (let gIdx = 0; gIdx < 10; gIdx++) {
          const gx = sx1 + ((gIdx * 131 + time * r.flowSpeed * 0.52) % (w + 40)) - 20;
          const gy = r.waterY + 2 + (gIdx % 3) * 5 + Math.sin(time * 3.1 + gx * 0.045) * 1.6;
          const twinkle = Math.max(0, Math.sin(time * 4.2 + gIdx * 1.9));
          if (twinkle < 0.25) continue;
          const sr = (1.5 + twinkle * 2.2);
          ctx.fillStyle = `rgba(255, 255, 255, ${(twinkle * 0.72).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(gx, gy, sr * 2.4, sr * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Soft animated whitewater foam pillows hugging stepping stones at waterline
        for (let s = 0; s < r.steppingStones.length; s++) {
          const st = r.steppingStones[s];
          const mid = (st.x1 + st.x2) * 0.5 - camX;
          const rx = (st.x2 - st.x1) * 0.54 + Math.sin(time * 3.8 + s * 1.7) * 2.4;
          ctx.fillStyle = 'rgba(240, 253, 255, 0.42)';
          ctx.beginPath();
          ctx.ellipse(mid, r.waterY + 2, rx + 4, 4.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(mid, r.waterY + 2, rx, 3.6, 0, 0, Math.PI);
          ctx.stroke();
        }

        // Floating Lotus Leaves ("Nelum Kola") & Blooming Pink Lotus Flowers ("Nelum Mal") bobbing gently on waves!
        if (decor.lotusPads && decor.lotusPads.length) {
          for (let l = 0; l < decor.lotusPads.length; l++) {
            const lp = decor.lotusPads[l];
            const lx = lp.x - camX;
            if (lx < -70 || lx > logicalW + 70) continue;
            const wave = Math.sin(time * 3.1 + lp.x * 0.045) * 2.0 + Math.cos(time * 2.0 + lp.phase) * 0.8;
            const ly = r.waterY + 2 + lp.yOff + wave;
            const tilt = Math.cos(time * 2.6 + lp.phase) * 0.038;
            const pw = 88 * lp.scale;
            const ph = 36 * lp.scale;
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(tilt);
            // Delicate waterline ripple hugging the floating lotus leaf
            ctx.strokeStyle = 'rgba(235, 252, 255, 0.36)';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.ellipse(0, 3 * lp.scale, pw * 0.44, ph * 0.36, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.scale(lp.flip, 1);
            ctx.drawImage(this.lotusPadTex, -pw * 0.5, -ph * 0.56, pw, ph);
            if (lp.hasFlower) {
              const fw = 58 * lp.flowerScale;
              const fh = 44 * lp.flowerScale;
              ctx.drawImage(this.lotusFlowerTex, -fw * 0.46, -fh * 0.82, fw, fh);
            }
            ctx.restore();
          }
        }

        // PASS 2 (EMERGED UPPER HALF OF CROCODILES ABOVE WATERLINE!):
        // Armored wet dorsal osteoderms, predator eyes, raised nostrils, serrated tail keel & live V-wake!
        for (let cIdx = 0; cIdx < this.crocodiles.length; cIdx++) {
          const c = this.crocodiles[cIdx];
          if (c.riverIdx !== i) continue;
          const csx = c.x - camX;
          if (csx < -170 || csx > logicalW + 170) continue;
          this._drawCrocodilePass(ctx, c, r, csx, time, 'emerged');
        }

        // Live animated surface wake ring & trailing foam ripples around Kael while swimming!
        if (this.swimWake && this.swimWake.active && this.swimWake.riverIdx === i) {
          const wx = this.swimWake.x - camX;
          const wy = r.waterY + 2;
          const wDir = this.swimWake.dir || 1;
          const fast = this.swimWake.speed > 18;
          ctx.strokeStyle = 'rgba(242, 253, 255, 0.82)';
          ctx.lineWidth = 1.8;
          const rPulse = Math.sin(time * 7.5) * 3.2;
          ctx.beginPath();
          ctx.ellipse(wx, wy, (fast ? 26 : 19) + rPulse, 4.4, 0, 0, Math.PI * 2);
          ctx.stroke();
          if (fast) {
            ctx.strokeStyle = 'rgba(220, 248, 255, 0.56)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(wx - wDir * 14, wy - 1);
            ctx.quadraticCurveTo(wx - wDir * 36, wy + 2 + Math.sin(time * 9) * 1.5, wx - wDir * 60, wy + 1);
            ctx.moveTo(wx - wDir * 18, wy + 3);
            ctx.quadraticCurveTo(wx - wDir * 40, wy + 5 - Math.sin(time * 9) * 1.5, wx - wDir * 64, wy + 4);
            ctx.stroke();
          }
        }

        // Drifting fallen pink sakura petals floating downstream on the river surface
        for (let p = 0; p < decor.petals.length; p++) {
          const pt = decor.petals[p];
          const px = sx1 + ((pt.offset * w + time * r.flowSpeed * pt.speed) % w);
          const py = r.waterY + 2 + pt.yJitter + Math.sin(time * 3 + p) * 1.4;
          ctx.fillStyle = pt.col;
          ctx.beginPath();
          ctx.ellipse(px, py, pt.size, pt.size * 0.48, 0.2, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();

        // When GPU WebGL Water & Waterfalls are active, layer crisp below-feet bridge deck/abutments
        // (so Cedar Arch Bridge stays razor-sharp in front of Waterfall #2 while Kael stands cleanly ON TOP!)
        // + sparkling sunlit airborne waterfall spray droplets & prismatic rainbow mist!
        const gpuWaterOn =
          typeof document !== 'undefined' &&
          document.getElementById('gpu-water-canvas')?.style.display !== 'none';
        if (gpuWaterOn) {
          if (r.bridge) {
            this._drawBridgeDeckFront(ctx, r, r.bridge, camX);
          }
          if (r.waterfall) {
            this._drawWaterfallFrontFX(ctx, r, r.waterfall, camX, time);
          }
        }
      }

      // Active water hazard splash droplets
      if (this.splashes.length > 0) {
        for (let i = 0; i < this.splashes.length; i++) {
          const sp = this.splashes[i];
          ctx.fillStyle = `rgba(220, 252, 255, ${clamp(sp.life * 1.6, 0, 0.92).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(sp.x - camX, sp.y, sp.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    _drawRiverDepth(ctx, r, decor, camX, logicalH, time) {
      const sx1 = r.x1 - camX;
      const sx2 = r.x2 - camX;
      const w = r.x2 - r.x1;

      // 0. 3D Foreshortened Back-Surface Water Plane behind stepping stones (crystal sky-blue glass!)
      if (!r._backSurfGrad) {
        const bsg = ctx.createLinearGradient(0, r.waterY - 7, 0, r.waterY + 2);
        bsg.addColorStop(0, 'rgba(182, 232, 255, 0.22)');
        bsg.addColorStop(1, 'rgba(128, 212, 255, 0.34)');
        r._backSurfGrad = bsg;
      }
      ctx.fillStyle = r._backSurfGrad;
      ctx.fillRect(sx1 - 12, r.waterY - 6, w + 24, 8);
      ctx.strokeStyle = 'rgba(220, 246, 255, 0.46)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(sx1 - 10, r.waterY - 5.5);
      ctx.lineTo(sx2 + 10, r.waterY - 5.5);
      ctx.stroke();

      // 1. Crystal-Clear Luminous Light-Blue Mountain Spring Water Volume!
      // Balanced azure-glass tint (neutralizes background green hill while keeping underwater plants, fish & crocodiles crisp!)
      if (!r._waterGrad) {
        const wg = ctx.createLinearGradient(0, r.waterY, 0, logicalH);
        wg.addColorStop(0.00, 'rgba(156, 226, 255, 0.28)');
        wg.addColorStop(0.28, 'rgba(72, 180, 240, 0.36)');
        wg.addColorStop(0.68, 'rgba(26, 114, 184, 0.56)');
        wg.addColorStop(1.00, 'rgba(10, 52, 102, 0.78)');
        r._waterGrad = wg;
      }
      ctx.fillStyle = r._waterGrad;
      ctx.fillRect(sx1 - 14, r.waterY, w + 28, logicalH - r.waterY + 4);

      // 2. Dual-Layer Pre-Baked Voronoi Underwater Caustics Light Mesh + Soft Sunbeams (0 FPS cost!)
      ctx.save();
      ctx.beginPath();
      ctx.rect(sx1 - 8, r.waterY, w + 16, r.bedY - r.waterY + 14);
      ctx.clip();

      const cTileW = this.causticsTex.width;
      const cH = Math.max(96, r.bedY - r.waterY + 8);
      const cOff1 = (time * r.flowSpeed * 0.44) % cTileW;
      const cOff2 = ((time * r.flowSpeed * 0.24) + 74) % cTileW;
      ctx.globalAlpha = 0.50;
      for (let cx = sx1 - cTileW + cOff1; cx < sx2 + 20; cx += cTileW) {
        ctx.drawImage(this.causticsTex, Math.floor(cx), r.waterY + 2, cTileW, cH);
      }
      ctx.globalAlpha = 0.26;
      for (let cx = sx1 - cTileW + cOff2; cx < sx2 + 20; cx += cTileW) {
        ctx.drawImage(this.causticsTex, Math.floor(cx), r.waterY + 10 + Math.sin(time * 1.6) * 3, cTileW, cH * 0.9);
      }
      ctx.globalAlpha = 1;

      ctx.fillStyle = 'rgba(232, 252, 255, 0.07)';
      for (let k = 0; k < 6; k++) {
        const bx = sx1 + ((k * 92 + Math.sin(time * 1.4 + k) * 18) % (w + 40)) - 20;
        ctx.beginPath();
        ctx.moveTo(bx, r.waterY);
        ctx.lineTo(bx + 26, r.waterY);
        ctx.lineTo(bx - 12, r.bedY + 10);
        ctx.lineTo(bx - 38, r.bedY + 10);
        ctx.closePath();
        ctx.fill();
      }

      // Tiny slow-drifting underwater oxygen micro-bubbles catching the sunlight (1 batched path!)
      ctx.fillStyle = 'rgba(232, 252, 255, 0.36)';
      ctx.beginPath();
      for (let mb = 0; mb < 12; mb++) {
        const mp = (time * 0.28 + mb * 0.13) % 1;
        const bx = sx1 + ((mb * 118 + time * r.flowSpeed * 0.32) % Math.max(120, w));
        const by = r.bedY - 12 - mp * (r.bedY - r.waterY - 18);
        const br = 1.0 + (mb % 3) * 0.45;
        ctx.moveTo(bx + br, by);
        ctx.arc(bx, by, br, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();

      // 3. Cool blue-slate sunlit riverbed floor (lets green underwater plants & pasi pop with crisp contrast!)
      if (!r._bedGrad) {
        const bg = ctx.createLinearGradient(0, r.bedY - 12, 0, logicalH);
        bg.addColorStop(0, '#26516e');
        bg.addColorStop(0.38, '#1a3850');
        bg.addColorStop(1, '#0e2033');
        r._bedGrad = bg;
      }
      ctx.fillStyle = r._bedGrad;
      ctx.beginPath();
      ctx.moveTo(sx1 - 16, logicalH + 4);
      ctx.lineTo(sx1 - 16, r.bedY - 14);
      for (let lx = 0; lx <= w; lx += 24) {
        const u = lx / w;
        const dip = Math.sin(u * Math.PI) * 14 + Math.sin(u * Math.PI * 5) * 3;
        ctx.lineTo(sx1 + lx, r.bedY - 12 + dip);
      }
      ctx.lineTo(sx2 + 16, r.bedY - 14);
      ctx.lineTo(sx2 + 16, logicalH + 4);
      ctx.closePath();
      ctx.fill();

      // 4. Submerged smooth river stones with sunlit caustic rim highlights & velvet moss ("pasi")!
      for (let i = 0; i < decor.pebbles.length; i++) {
        const pb = decor.pebbles[i];
        const px = pb.x - camX;
        ctx.fillStyle = pb.tone;
        ctx.beginPath();
        ctx.ellipse(px, pb.y, pb.rx, pb.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        // Sunlit underwater rim highlight on smooth pebbles
        ctx.fillStyle = 'rgba(186, 236, 224, 0.22)';
        ctx.beginPath();
        ctx.ellipse(px - pb.rx * 0.18, pb.y - pb.ry * 0.42, pb.rx * 0.52, pb.ry * 0.28, -0.1, 0, Math.PI * 2);
        ctx.fill();
        // Velvet underwater moss ("pasi") cap hugging larger riverbed stones
        if (i % 2 === 0) {
          ctx.fillStyle = i % 4 === 0 ? 'rgba(42, 114, 56, 0.72)' : 'rgba(66, 146, 70, 0.62)';
          ctx.beginPath();
          ctx.ellipse(px - pb.rx * 0.12, pb.y - pb.ry * 0.45, pb.rx * 0.82, pb.ry * 0.52, -0.08, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4A. Slender curving underwater Lotus Stems ("Nelum Natu") anchoring floating lotus leaves to the riverbed!
      if (decor.lotusPads && decor.lotusPads.length) {
        ctx.strokeStyle = 'rgba(42, 108, 54, 0.58)';
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let l = 0; l < decor.lotusPads.length; l++) {
          const lp = decor.lotusPads[l];
          const lx = lp.x - camX;
          if (lx < -40 || lx > 1360) continue;
          const sw = Math.sin(time * 2.1 + lp.phase) * 7 + 4;
          ctx.moveTo(lx, r.waterY + 4);
          ctx.quadraticCurveTo(lx + sw, (r.waterY + r.bedY) * 0.5, lx - 5 + sw * 0.35, r.bedY - 2);
        }
        ctx.stroke();
      }

      // 4A2. Pre-Baked Lush Underwater Small Plants & Shrubs ("Podi Gas") swaying in the clear current (0 FPS cost!)
      if (decor.aquaticPlants && decor.aquaticPlants.length) {
        for (let p = 0; p < decor.aquaticPlants.length; p++) {
          const ap = decor.aquaticPlants[p];
          const px = ap.x - camX;
          if (px < -80 || px > 1360) continue;
          const sp = this.aquaticPlantTex[ap.kind];
          const pw = sp.width * ap.scale;
          const ph = sp.height * ap.scale;
          const py = r.bedY - 2 + ap.yOff;
          const sway = Math.sin(time * 2.2 + ap.phase) * 0.14 + 0.08; // gentle downstream current bend!
          ctx.save();
          ctx.translate(px, py);
          ctx.transform(ap.flip, 0, sway, 1, 0, 0);
          ctx.globalAlpha = 0.86;
          ctx.drawImage(sp, -pw * 0.5, -ph + 4, pw, ph);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      // 4A3. Tiny peaceful silver-jade stream minnows darting gently among the underwater plants!
      if (decor.streamFish && decor.streamFish.length) {
        for (let f = 0; f < decor.streamFish.length; f++) {
          const fi = decor.streamFish[f];
          const cyc = time * fi.speed + fi.phase;
          const u = (Math.sin(cyc) + 1) * 0.5;
          const dir = Math.cos(cyc) >= 0 ? 1 : -1;
          const fx = (fi.minX + u * fi.span) - camX;
          if (fx < -30 || fx > 1320) continue;
          const fy = r.waterY + fi.depth + Math.sin(time * 3.4 + fi.phase) * 3.2;
          const sz = fi.size;
          const wag = Math.sin(time * 16 + fi.phase) * 2.4;
          ctx.save();
          ctx.translate(fx, fy);
          ctx.scale(dir * sz, sz);
          ctx.fillStyle = 'rgba(186, 232, 224, 0.72)';
          ctx.beginPath();
          ctx.ellipse(0, 0, 7.2, 2.5, 0, 0, Math.PI * 2);
          ctx.moveTo(-6, 0);
          ctx.lineTo(-11.5, -3.2 + wag * 0.5);
          ctx.lineTo(-10.5, 3.2 + wag * 0.5);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(18, 42, 46, 0.75)';
          ctx.beginPath(); ctx.arc(4.2, -0.5, 0.8, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }

      // 4B. Velvety underwater moss ("pasi") cushions blanketing the riverbed floor (batched into 2 fills!)
      ctx.fillStyle = 'rgba(28, 86, 44, 0.72)';
      ctx.beginPath();
      for (let mx = 22; mx < w - 22; mx += 44) {
        const rx = sx1 + mx;
        const mrx = 18 + (mx % 15);
        const mry = 6 + (mx % 5);
        const by = r.bedY - 6 + Math.sin(mx * 0.04) * 4;
        ctx.moveTo(rx + mrx, by);
        ctx.ellipse(rx, by, mrx, mry, 0, 0, Math.PI * 2);
      }
      ctx.fill();

      ctx.fillStyle = 'rgba(78, 158, 76, 0.54)';
      ctx.beginPath();
      for (let mx = 30; mx < w - 26; mx += 52) {
        const rx = sx1 + mx;
        const mrx = 12 + (mx % 10);
        const mry = 4 + (mx % 3);
        const by = r.bedY - 9 + Math.sin(mx * 0.04) * 4;
        ctx.moveTo(rx + mrx, by);
        ctx.ellipse(rx, by, mrx, mry, 0, 0, Math.PI * 2);
      }
      ctx.fill();

      // 4C. Flowing filamentous underwater "pasi" strands & swaying emerald river-weeds (batched into 2 paths!)
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(38, 112, 56, 0.66)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let gx = 28; gx < w - 28; gx += 46) {
        const rx = sx1 + gx;
        const by = r.bedY - 4 + Math.sin(gx * 0.03) * 3;
        const h1 = 22 + (gx % 18);
        const sw = Math.sin(time * 2.3 + gx * 0.045) * 9 + 6; // drifts downstream with current!
        ctx.moveTo(rx, by);
        ctx.quadraticCurveTo(rx + sw * 0.45, by - h1 * 0.55, rx + sw, by - h1);
        ctx.moveTo(rx + 8, by + 1);
        ctx.quadraticCurveTo(rx + 8 + sw * 0.35, by - h1 * 0.42, rx + 10 + sw * 0.8, by - h1 * 0.78);
      }
      ctx.stroke();

      // Finer sunlit chartreuse-green filamentous "pasi" tendrils drifting over the deeper weeds
      ctx.strokeStyle = 'rgba(104, 186, 88, 0.56)';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      for (let gx = 42; gx < w - 34; gx += 58) {
        const rx = sx1 + gx;
        const by = r.bedY - 6 + Math.sin(gx * 0.03) * 3;
        const h2 = 16 + (gx % 14);
        const sw = Math.sin(time * 2.8 + gx * 0.06 + 1.1) * 11 + 8;
        ctx.moveTo(rx, by);
        ctx.quadraticCurveTo(rx + sw * 0.5, by - h2 * 0.5, rx + sw, by - h2);
        ctx.moveTo(rx - 6, by + 2);
        ctx.quadraticCurveTo(rx - 6 + sw * 0.45, by - h2 * 0.45, rx - 4 + sw * 0.85, by - h2 * 0.85);
      }
      ctx.stroke();
    }

    _getWaterfallCliffSprite(r, wf) {
      if (wf._cliffSprite) return wf._cliffSprite;
      const rng = makeRng(wf.seed || 7101);
      const padX = 38;
      const padTop = 36;
      const fallH = (r.waterY + 26) - wf.topY;
      const cw = Math.ceil(wf.cliffW + padX * 2);
      const ch = Math.ceil(fallH + padTop + 16);
      const c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      const g = c.getContext('2d');

      const cx = cw * 0.5;
      const topY = padTop;
      const botY = ch - 10;
      const halfC = wf.cliffW * 0.5;
      const halfW = wf.width * 0.5;

      // Helper: draw irregular craggy layered cliff shoulder
      const drawCliffMass = (xOff, wScale, hOff, shade) => {
        const mx = cx + xOff;
        const hw = halfC * wScale;
        const ty = topY + hOff;
        const grad = g.createLinearGradient(mx - hw, ty, mx + hw, botY);
        grad.addColorStop(0, shade ? '#73706a' : '#858077');
        grad.addColorStop(0.45, shade ? '#4d4c48' : '#5c5953');
        grad.addColorStop(1, '#292c2e');
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(mx - hw, botY);
        const lSteps = 7;
        for (let i = 1; i <= lSteps; i++) {
          const u = i / lSteps;
          const lx = mx - hw * (1 - u * 0.24) + (rng() - 0.5) * 14;
          const ly = botY - u * (botY - ty);
          g.lineTo(lx, ly);
        }
        g.lineTo(mx - hw * 0.35, ty - 6 + (rng() - 0.5) * 6);
        g.lineTo(mx + hw * 0.35, ty - 4 + (rng() - 0.5) * 6);
        for (let i = lSteps; i >= 1; i--) {
          const u = i / lSteps;
          const rx = mx + hw * (1 - u * 0.22) + (rng() - 0.5) * 14;
          const ry = botY - u * (botY - ty);
          g.lineTo(rx, ry);
        }
        g.lineTo(mx + hw, botY);
        g.closePath();
        g.fill();

        g.save();
        g.clip();
        // Sunlit left facets & deep shadowed right cliff strata
        g.fillStyle = 'rgba(210, 206, 196, 0.22)';
        g.beginPath();
        g.moveTo(mx - hw, ty);
        g.lineTo(mx - hw * 0.12, ty);
        g.lineTo(mx - hw * 0.32, botY);
        g.lineTo(mx - hw, botY);
        g.closePath();
        g.fill();

        g.fillStyle = 'rgba(18, 22, 24, 0.36)';
        g.beginPath();
        g.moveTo(mx + hw * 0.16, ty);
        g.lineTo(mx + hw, ty);
        g.lineTo(mx + hw, botY);
        g.lineTo(mx, botY);
        g.closePath();
        g.fill();

        // Stepped geological strata cracks & mineral speckle
        g.strokeStyle = 'rgba(20, 22, 22, 0.62)';
        g.lineWidth = 1.6;
        for (let s = 1; s <= 5; s++) {
          const sy = ty + ((botY - ty) * s) / 6;
          g.beginPath();
          g.moveTo(mx - hw, sy + (rng() - 0.5) * 8);
          g.lineTo(mx - hw * 0.2, sy + 6);
          g.lineTo(mx + hw * 0.3, sy - 5);
          g.lineTo(mx + hw, sy + 4);
          g.stroke();
        }
        for (let d = 0; d < 45; d++) {
          g.fillStyle = rng() < 0.5 ? 'rgba(230,226,216,0.18)' : 'rgba(16,18,18,0.24)';
          g.beginPath();
          g.arc(mx + (rng() - 0.5) * hw * 1.8, ty + rng() * (botY - ty), 1.2 + rng() * 2.2, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();

        g.strokeStyle = 'rgba(22, 20, 18, 0.72)';
        g.lineWidth = 1.6;
        g.stroke();
      };

      // 1. Multi-layered craggy cliffside rock walls flanking the waterfall gorge
      drawCliffMass(-halfC * 0.34, 0.72, -10, false);
      drawCliffMass(halfC * 0.36, 0.70, -6, true);
      drawCliffMass(0, 0.88, 6, true);

      // 2. Dark wet slick basalt gorge behind the plunging water column + water-carved vertical flutes!
      const wetGrad = g.createLinearGradient(cx, topY, cx, botY);
      wetGrad.addColorStop(0, '#273a44');
      wetGrad.addColorStop(0.45, '#172933');
      wetGrad.addColorStop(1, '#0e1b24');
      g.fillStyle = wetGrad;
      g.beginPath();
      g.moveTo(cx - halfW - 10, topY + 2);
      g.lineTo(cx + halfW + 10, topY + 2);
      g.lineTo(cx + halfW + 18, botY);
      g.lineTo(cx - halfW - 18, botY);
      g.closePath();
      g.fill();

      // Glossy damp basalt sheen & carved wet rock strata along inner gorge walls
      for (let fl = -3; fl <= 3; fl++) {
        const fx = cx + fl * (halfW * 0.34);
        g.strokeStyle = fl % 2 === 0 ? 'rgba(130, 206, 224, 0.14)' : 'rgba(6, 12, 18, 0.38)';
        g.lineWidth = fl % 2 === 0 ? 2.2 : 3.0;
        g.beginPath();
        g.moveTo(fx, topY + 6);
        g.quadraticCurveTo(fx + (rng() - 0.5) * 6, topY + fallH * 0.5, fx + fl * 2, botY);
        g.stroke();
      }
      // Subtle turquoise-aqua caustic bounce light on the wet cliff walls right beside the waterfall
      const leftCaustic = g.createLinearGradient(cx - halfW - 34, topY, cx - halfW - 4, topY);
      leftCaustic.addColorStop(0, 'rgba(120, 232, 245, 0)');
      leftCaustic.addColorStop(1, 'rgba(140, 238, 250, 0.22)');
      g.fillStyle = leftCaustic;
      g.fillRect(cx - halfW - 34, topY + 12, 30, fallH - 20);
      const rightCaustic = g.createLinearGradient(cx + halfW + 4, topY, cx + halfW + 34, topY);
      rightCaustic.addColorStop(0, 'rgba(140, 238, 250, 0.20)');
      rightCaustic.addColorStop(1, 'rgba(120, 232, 245, 0)');
      g.fillStyle = rightCaustic;
      g.fillRect(cx + halfW + 4, topY + 12, 30, fallH - 20);

      // 2B. Sculpted wet mossy waterline boulders flanking the left & right base of the plunge pool!
      const drawWetBoulder = (bx, by, rx, ry, flip) => {
        const bg = g.createLinearGradient(bx - rx, by - ry, bx + rx, by + ry);
        bg.addColorStop(0, '#5a6366');
        bg.addColorStop(0.5, '#343d41');
        bg.addColorStop(1, '#182024');
        g.fillStyle = bg;
        g.beginPath();
        g.moveTo(bx - rx, by + ry * 0.55);
        g.quadraticCurveTo(bx - rx * 0.85, by - ry * 0.85, bx + flip * rx * 0.15, by - ry);
        g.quadraticCurveTo(bx + rx * 0.92, by - ry * 0.72, bx + rx, by + ry * 0.55);
        g.closePath();
        g.fill();
        // Wet specular highlight on top of boulder
        g.fillStyle = 'rgba(204, 240, 248, 0.26)';
        g.beginPath();
        g.ellipse(bx - flip * rx * 0.18, by - ry * 0.52, rx * 0.42, ry * 0.22, -0.18 * flip, 0, Math.PI * 2);
        g.fill();
        // Damp moss cap
        g.fillStyle = '#3d7e32';
        g.beginPath();
        g.ellipse(bx + flip * rx * 0.22, by - ry * 0.62, rx * 0.36, ry * 0.24, 0.14 * flip, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(14, 18, 20, 0.72)';
        g.lineWidth = 1.4;
        g.stroke();
      };
      drawWetBoulder(cx - halfW - 22, botY - 8, 24, 16, 1);
      drawWetBoulder(cx - halfW - 44, botY - 4, 17, 12, -1);
      drawWetBoulder(cx + halfW + 24, botY - 7, 26, 17, -1);
      drawWetBoulder(cx + halfW + 48, botY - 3, 18, 12, 1);

      // 3. Lush layered moss pillows, botanical fern fronds & leafy hanging ivy vines draping over cliff ledges
      const drawFernCluster = (fx, fy, dir, scale) => {
        for (let f = 0; f < 3; f++) {
          const ang = (dir > 0 ? -0.55 : Math.PI + 0.55) + (f - 1) * 0.34 * dir;
          const len = (20 + f * 4) * scale;
          const ex = fx + Math.cos(ang) * len;
          const ey = fy + Math.sin(ang) * len + 6 * scale;
          g.strokeStyle = '#2d6a27';
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(fx, fy);
          g.quadraticCurveTo((fx + ex) * 0.5, (fy + ey) * 0.5 - 5 * scale, ex, ey);
          g.stroke();
          g.fillStyle = f === 1 ? '#5db044' : '#3e8831';
          for (let lf = 1; lf <= 5; lf++) {
            const u = lf / 6;
            const lx = fx + (ex - fx) * u;
            const ly = fy + (ey - fy) * u - Math.sin(u * Math.PI) * 3 * scale;
            const lSz = (4.6 - u * 2.2) * scale;
            g.beginPath();
            g.ellipse(lx, ly - 1.5, lSz, lSz * 0.45, ang - 0.6, 0, Math.PI * 2);
            g.ellipse(lx, ly + 1.5, lSz, lSz * 0.45, ang + 0.6, 0, Math.PI * 2);
            g.fill();
          }
        }
      };

      const drawMossBank = (mx, my, rx, ry) => {
        g.fillStyle = '#1e461a';
        g.beginPath();
        g.ellipse(mx, my + 4, rx, ry * 0.92, 0, 0, Math.PI * 2);
        g.fill();
        for (let p = 0; p < 10; p++) {
          const u = (p / 9) * 2 - 1;
          g.fillStyle = p % 2 === 0 ? '#3b7e30' : '#58a63f';
          g.beginPath();
          g.arc(mx + u * rx * 0.78, my + (1 - u * u) * -3 + (rng() - 0.5) * 4, ry * (0.52 + rng() * 0.4), 0, Math.PI * 2);
          g.fill();
        }
        for (let h = 0; h < 6; h++) {
          g.fillStyle = '#9ce066';
          g.beginPath();
          g.arc(mx + (rng() - 0.55) * rx * 1.15, my - ry * 0.36, 2.8 + rng() * 2.2, 0, Math.PI * 2);
          g.fill();
        }
        // Draping emerald ivy vines with tiny heart leaves hanging down the wet cliffside
        g.lineCap = 'round';
        for (let v = 0; v < 5; v++) {
          const vx = mx - rx * 0.68 + (v / 4) * rx * 1.36;
          const vLen = 22 + rng() * 44;
          const sway = (rng() - 0.5) * 10;
          g.strokeStyle = '#2d6824';
          g.lineWidth = 1.9;
          g.beginPath();
          g.moveTo(vx, my + 4);
          g.quadraticCurveTo(vx + sway, my + 4 + vLen * 0.5, vx + sway * 0.8, my + 4 + vLen);
          g.stroke();
          g.fillStyle = '#5eb044';
          for (let lv = 1; lv <= 4; lv++) {
            const u = lv / 4.5;
            const lx = vx + sway * u * 0.9 + (lv % 2 === 0 ? 3.2 : -3.2);
            const ly = my + 4 + vLen * u;
            g.beginPath();
            g.ellipse(lx, ly, 3.0, 1.8, lv % 2 === 0 ? 0.45 : -0.45, 0, Math.PI * 2);
            g.fill();
          }
        }
      };

      drawMossBank(cx - halfW - 36, topY - 4, 46, 15);
      drawMossBank(cx + halfW + 38, topY, 48, 15);
      drawMossBank(cx - halfW - 50, topY + fallH * 0.38, 30, 11);
      drawMossBank(cx + halfW + 52, topY + fallH * 0.44, 32, 11);

      drawFernCluster(cx - halfW - 22, topY + 2, -1, 1.05);
      drawFernCluster(cx + halfW + 24, topY + 6, 1, 1.05);
      drawFernCluster(cx - halfW - 36, topY + fallH * 0.42, -1, 0.85);
      drawFernCluster(cx + halfW + 38, topY + fallH * 0.48, 1, 0.85);

      // Detailed 5-petal pink sakura blossoms tucked into the misty cliffside ledges
      for (let b = 0; b < 9; b++) {
        const side = b % 2 === 0 ? -1 : 1;
        const bx = cx + side * (halfW + 18 + rng() * 48);
        const by = topY - 6 + rng() * (b < 6 ? 18 : fallH * 0.45);
        g.fillStyle = '#ffc4da';
        for (let pt = 0; pt < 5; pt++) {
          const a = (pt / 5) * Math.PI * 2;
          g.beginPath();
          g.arc(bx + Math.cos(a) * 2.4, by + Math.sin(a) * 2.4, 2.0, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = '#ffe58f';
        g.beginPath();
        g.arc(bx, by, 1.3, 0, Math.PI * 2);
        g.fill();
      }

      wf._cliffSprite = { canvas: c, cw, ch, ax: cx, ay: topY };
      return wf._cliffSprite;
    }

    _drawWaterfall(ctx, r, wf, camX, time) {
      const cx = wf.x - camX;
      const topY = wf.topY;
      const botY = r.waterY + 4;
      const fallH = botY - topY;
      const halfW = wf.width * 0.5;

      // 1. Pre-baked towering craggy mossy mountain cliff backdrop (1 GPU drawImage — refracted live by GPU Waterfall Shader!)
      const sp = this._getWaterfallCliffSprite(r, wf);
      ctx.drawImage(sp.canvas, Math.floor(cx - sp.ax), Math.floor(topY - sp.ay), sp.cw, sp.ch);

      const gpuWaterOn =
        typeof document !== 'undefined' &&
        document.getElementById('gpu-water-canvas')?.style.display !== 'none';

      // Anchored mid-cliff wet mossy rock outcrop (drawn on world-canvas so GPU Waterfall Shader refracts & splits around it!)
      const shelfX = cx + halfW * 0.56;
      const shelfY = topY + fallH * 0.46;
      if (gpuWaterOn) {
        ctx.fillStyle = 'rgba(10, 20, 26, 0.36)';
        ctx.beginPath();
        ctx.ellipse(shelfX + 2, shelfY + 14, 24, 7, 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(this.shelfTex, Math.round(shelfX - 34), Math.round(shelfY - 14), 68, 34);
        return; // Real PixiJS v8 WebGL Anime Waterfall Shader renders the ultra-realistic cascading water!
      }

      // 2. Canvas2D Fallback (only when GPU Water is toggled OFF): Crystal-Clear Transparent Light-Blue Waterfall Veil
      if (!wf._colGrad) {
        const cg = ctx.createLinearGradient(0, topY, 0, botY);
        cg.addColorStop(0.00, 'rgba(234, 250, 255, 0.46)');
        cg.addColorStop(0.20, 'rgba(154, 224, 255, 0.28)');
        cg.addColorStop(0.74, 'rgba(110, 202, 250, 0.30)');
        cg.addColorStop(1.00, 'rgba(234, 250, 255, 0.52)');
        wf._colGrad = cg;
      }
      ctx.fillStyle = wf._colGrad;
      ctx.beginPath();
      ctx.moveTo(cx - halfW, topY + 2);
      ctx.quadraticCurveTo(cx, topY - 6, cx + halfW, topY + 2);
      ctx.quadraticCurveTo(cx + halfW + 4, topY + fallH * 0.5, cx + halfW + 12, botY);
      ctx.lineTo(cx - halfW - 12, botY);
      ctx.quadraticCurveTo(cx - halfW - 4, topY + fallH * 0.5, cx - halfW, topY + 2);
      ctx.closePath();
      ctx.fill();

      // Secondary slender transparent side-cascade trickle spilling off the left mossy ledge!
      const sideX = cx - halfW - 14;
      const sideTop = topY + 14;
      ctx.fillStyle = 'rgba(228, 250, 255, 0.28)';
      ctx.beginPath();
      ctx.moveTo(sideX - 4, sideTop);
      ctx.lineTo(sideX + 4, sideTop);
      ctx.quadraticCurveTo(sideX + 6, sideTop + (botY - sideTop) * 0.55, sideX + 8, botY);
      ctx.lineTo(sideX - 7, botY);
      ctx.quadraticCurveTo(sideX - 5, sideTop + (botY - sideTop) * 0.55, sideX - 4, sideTop);
      ctx.closePath();
      ctx.fill();

      // 3. Dual-speed scrolling seamless whitewater ribbons clipped to waterfall curtain + side trickle
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - halfW - 2, topY);
      ctx.lineTo(cx + halfW + 2, topY);
      ctx.lineTo(cx + halfW + 12, botY);
      ctx.lineTo(cx - halfW - 12, botY);
      ctx.closePath();
      ctx.moveTo(sideX - 5, sideTop);
      ctx.lineTo(sideX + 5, sideTop);
      ctx.lineTo(sideX + 8, botY);
      ctx.lineTo(sideX - 7, botY);
      ctx.closePath();
      ctx.clip();

      const tileH = this.wfTile.height;
      const offSlow = (time * 255) % tileH;
      const offFast = (time * 435) % tileH;

      ctx.globalAlpha = 0.78;
      for (let y = topY - tileH + offSlow; y < botY; y += tileH) {
        ctx.drawImage(this.wfTile, cx - halfW - 22, y, wf.width + 36, tileH);
      }
      ctx.globalAlpha = 0.64;
      for (let y = topY - tileH + offFast; y < botY; y += tileH) {
        ctx.drawImage(this.wfTile, cx - halfW + 2, y, wf.width - 4, tileH);
      }
      ctx.restore();

      // 4. Anchored mid-cliff wet mossy rock outcrop splitting the waterfall naturally into twin splash streams!
      // Soft wet shadow underneath outcrop anchoring it into the right cliff wall
      ctx.fillStyle = 'rgba(10, 20, 26, 0.36)';
      ctx.beginPath();
      ctx.ellipse(shelfX + 2, shelfY + 14, 24, 7, 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(this.shelfTex, Math.round(shelfX - 34), Math.round(shelfY - 14), 68, 34);
      // Animated whitewater foam crown & split splash ribbons pouring over/around the rock outcrop (1 batched path!)
      ctx.fillStyle = 'rgba(246, 254, 255, 0.88)';
      ctx.beginPath();
      const sBob = Math.sin(time * 8.4) * 1.5;
      ctx.ellipse(shelfX - 4, shelfY - 5 + sBob, 18, 4.8, 0.04, 0, Math.PI * 2);
      // Left spilling whitewater veil curving around rock edge down into the falls
      ctx.moveTo(shelfX - 24, shelfY - 1);
      ctx.quadraticCurveTo(shelfX - 30, shelfY + 26, shelfX - 22, botY - 8);
      ctx.lineTo(shelfX - 15, botY - 8);
      ctx.quadraticCurveTo(shelfX - 21, shelfY + 22, shelfX - 14, shelfY + 1);
      ctx.closePath();
      ctx.fill();

      // 5. Bubbling whitewater lip crest (batched into 1 path fill!)
      ctx.fillStyle = 'rgba(246, 254, 255, 0.94)';
      ctx.beginPath();
      for (let p = 0; p < 8; p++) {
        const px = cx - halfW * 0.90 + (p / 7) * wf.width * 0.90;
        const bob = Math.sin(time * 7.2 + p * 1.5) * 2.0;
        const rx = 9 + (p % 2) * 3.2;
        ctx.moveTo(px + rx, topY + 2 + bob * 0.45);
        ctx.ellipse(px, topY + 2 + bob * 0.45, rx, 4.6, 0, 0, Math.PI * 2);
      }
      ctx.fill();

      // 6. Boiling multi-layered plunge-pool foam, expanding ripples, downstream foam streaks, droplets, mist & sunlit rainbow!
      ctx.strokeStyle = '#ebfdff';
      ctx.lineWidth = 1.9;
      for (let ring = 0; ring < 3; ring++) {
        const rp = (time * 0.78 + ring * 0.33) % 1;
        ctx.globalAlpha = (1 - rp) * 0.68;
        ctx.beginPath();
        ctx.ellipse(cx, botY + 2, halfW * (0.72 + rp * 1.45), 4 + rp * 8.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Downstream-drifting whitewater foam ribbons carried out into the crocodile basin (1 batched path!)
      ctx.fillStyle = 'rgba(232, 253, 255, 0.56)';
      ctx.beginPath();
      for (let fs = 0; fs < 5; fs++) {
        const fp = (time * 0.42 + fs * 0.21) % 1;
        const fx = cx + halfW * 0.4 + fp * 135;
        const fy = botY + 2 + (fs % 3) * 3.4 + Math.sin(time * 4.2 + fs * 2) * 1.4;
        const fw = (1 - fp) * 22 + 5;
        ctx.moveTo(fx + fw, fy);
        ctx.ellipse(fx, fy, fw, 2.2 * (1 - fp * 0.4), 0, 0, Math.PI * 2);
      }
      ctx.fill();

      ctx.fillStyle = 'rgba(246, 254, 255, 0.92)';
      ctx.beginPath();
      for (let f = 0; f < 10; f++) {
        const frac = (f / 9) * 2 - 1;
        const fx = cx + frac * (halfW + 12) + Math.sin(time * 6.2 + f * 1.4) * 4.5;
        const fy = botY + Math.cos(time * 7.2 + f * 1.9) * 3.0;
        const rx = 10.5 + (f % 3) * 3.5;
        ctx.moveTo(fx + rx, fy);
        ctx.ellipse(fx, fy, rx, 5.4, 0, 0, Math.PI * 2);
      }
      ctx.fill();

      // Dancing airborne whitewater spray droplets (batched into 1 path fill!)
      ctx.fillStyle = 'rgba(242, 253, 255, 0.85)';
      ctx.beginPath();
      for (let d = 0; d < 10; d++) {
        const dp = (time * 1.38 + d * 0.14) % 1;
        const dir = (d % 2 === 0 ? 1 : -1) * (0.28 + (d % 4) * 0.24);
        const dx = cx + dir * (halfW + dp * 38);
        const dy = botY - Math.sin(dp * Math.PI) * (26 + (d % 3) * 15);
        const dr = 1.7 + (1 - dp) * 1.7;
        ctx.moveTo(dx + dr, dy);
        ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      }
      ctx.fill();

      // Rising mist puffs
      for (let m = 0; m < 6; m++) {
        const mp = (time * 0.48 + m * 0.166) % 1;
        const mx = cx + Math.sin(m * 2.1 + mp * 2.4) * (halfW + 16);
        const my = botY - mp * 62;
        const sz = 50 + mp * 46;
        ctx.globalAlpha = Math.sin(mp * Math.PI) * 0.54;
        ctx.drawImage(this.mistTex, mx - sz * 0.5, my - sz * 0.5, sz, sz * 0.78);
      }

      // Delicate sunlit prismatic mist rainbow shimmering softly above the plunge pool (1 GPU drawImage!)
      ctx.globalAlpha = 0.58 + 0.18 * Math.sin(time * 1.6);
      ctx.drawImage(this.rainbowTex, Math.round(cx - 54), Math.round(botY - 82), 148, 82);
      ctx.globalAlpha = 1;
    }

    /**
     * Foreground atmospheric FX layered cleanly over the PixiJS v8 WebGL Waterfall Shader:
     * downstream whitewater foam streaks, sunlit airborne splash droplets, soft plunge mist & sunlit rainbow!
     */
    _drawWaterfallFrontFX(ctx, r, wf, camX, time) {
      const cx = wf.x - camX;
      const botY = r.waterY + 4;
      const halfW = wf.width * 0.5;

      // 1. Downstream-drifting whitewater foam streaks carried out from the plunge pool (1 batched path)
      ctx.fillStyle = 'rgba(240, 254, 255, 0.54)';
      ctx.beginPath();
      for (let fs = 0; fs < 5; fs++) {
        const fp = (time * 0.42 + fs * 0.21) % 1;
        const fx = cx + halfW * 0.42 + fp * 135;
        const fy = botY + 1 + (fs % 3) * 3.2 + Math.sin(time * 4.2 + fs * 2) * 1.4;
        const fw = (1 - fp) * 20 + 5;
        ctx.moveTo(fx + fw, fy);
        ctx.ellipse(fx, fy, fw, 2.0 * (1 - fp * 0.4), 0, 0, Math.PI * 2);
      }
      ctx.fill();

      // 2. Dancing sunlit airborne whitewater spray droplets arcing out of the plunge pool (1 batched path)
      ctx.fillStyle = 'rgba(248, 254, 255, 0.88)';
      ctx.beginPath();
      for (let d = 0; d < 10; d++) {
        const dp = (time * 1.42 + d * 0.14) % 1;
        const dir = (d % 2 === 0 ? 1 : -1) * (0.28 + (d % 4) * 0.24);
        const dx = cx + dir * (halfW + dp * 42);
        const dy = botY - Math.sin(dp * Math.PI) * (28 + (d % 3) * 16);
        const dr = 1.6 + (1 - dp) * 1.7;
        ctx.moveTo(dx + dr, dy);
        ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      }
      ctx.fill();

      // 3. Soft sunlit rising mist puffs (4 pre-baked blits)
      for (let m = 0; m < 4; m++) {
        const mp = (time * 0.46 + m * 0.25) % 1;
        const mx = cx + Math.sin(m * 2.3 + mp * 2.2) * (halfW + 18);
        const my = botY - mp * 58;
        const sz = 54 + mp * 48;
        ctx.globalAlpha = Math.sin(mp * Math.PI) * 0.42;
        ctx.drawImage(this.mistTex, mx - sz * 0.5, my - sz * 0.5, sz, sz * 0.78);
      }

      // 4. Delicate sunlit prismatic mist rainbow shimmering gently above the plunge pool (1 GPU drawImage!)
      ctx.globalAlpha = 0.52 + 0.16 * Math.sin(time * 1.6);
      ctx.drawImage(this.rainbowTex, Math.round(cx - 54), Math.round(botY - 82), 148, 82);
      ctx.globalAlpha = 1;
    }

    /**
     * Below-feet Cedar Arch Bridge foreground pass when GPU WebGL Water is ON:
     * keeps stone abutments & curved cedar arch beam razor-sharp in front of Waterfall #2's base
     * while staying strictly below Kael's boots (y >= deckY + 1)!
     */
    _drawBridgeDeckFront(ctx, r, b, camX) {
      const sx1 = b.x1 - camX;
      const sx2 = b.x2 - camX;
      const span = b.x2 - b.x1;

      const drawAbutment = (ax, ay) => {
        ctx.fillStyle = '#736f67';
        ctx.strokeStyle = '#241b15';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.rect(ax - 18, ay + 1, 36, Math.max(12, r.waterY - ay + 4));
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#a6a095';
        ctx.fillRect(ax - 15, ay + 2, 30, 7);
      };
      drawAbutment(sx1, b.leftY);
      drawAbutment(sx2, b.rightY);

      ctx.strokeStyle = '#24150d';
      ctx.lineWidth = 16;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      for (let lx = -4; lx <= span + 4; lx += 14) {
        const px = sx1 + lx;
        const py = this._evalBridgeY(b, b.x1 + lx) + 7;
        if (lx === -4) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.strokeStyle = '#7c4e2e';
      ctx.lineWidth = 12;
      ctx.stroke();

      ctx.strokeStyle = '#c48d59';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let lx = -2; lx <= span + 2; lx += 14) {
        const px = sx1 + lx;
        const py = this._evalBridgeY(b, b.x1 + lx) + 2;
        if (lx === -2) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(34, 19, 10, 0.55)';
      ctx.lineWidth = 1.4;
      for (let lx = 10; lx < span - 10; lx += 18) {
        const px = sx1 + lx;
        const py = this._evalBridgeY(b, b.x1 + lx) + 1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + 10);
        ctx.stroke();
      }
    }

    _getSteppingStoneSprite(r, st) {
      if (st._sprite) return st._sprite;
      const rng = makeRng(st.seed || (st.x1 * 17));
      const w = st.x2 - st.x1;
      const padX = 24;
      const padTop = 18;
      const baseH = r.bedY - st.y + 18;
      const cw = Math.ceil(w + padX * 2);
      const ch = Math.ceil(baseH + padTop + 10);
      const c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      const g = c.getContext('2d');

      const cx = cw * 0.5;
      const topY = padTop;
      const waterLocalY = padTop + (r.waterY - st.y);
      const botY = ch - 6;
      const hw = w * 0.5;

      // 1. Irregular organic river-boulder silhouette (wide mossy crown tapering naturally into riverbed!)
      const pts = [
        { x: cx - hw * 0.94, y: topY + 12 },
        { x: cx - hw * 0.76, y: topY + 2 + (rng() - 0.5) * 3 },
        { x: cx - hw * 0.28, y: topY - 1 },
        { x: cx + hw * 0.30, y: topY - 1 },
        { x: cx + hw * 0.78, y: topY + 2 + (rng() - 0.5) * 3 },
        { x: cx + hw * 0.96, y: topY + 13 },
        { x: cx + hw * 1.04 + (rng() - 0.5) * 6, y: waterLocalY + 14 },
        { x: cx + hw * 0.92 + (rng() - 0.5) * 8, y: (waterLocalY + botY) * 0.56 },
        { x: cx + hw * 1.06, y: botY },
        { x: cx - hw * 1.06, y: botY },
        { x: cx - hw * 0.90 + (rng() - 0.5) * 8, y: (waterLocalY + botY) * 0.52 },
        { x: cx - hw * 1.02 + (rng() - 0.5) * 6, y: waterLocalY + 12 }
      ];

      const stoneGrad = g.createLinearGradient(cx - hw, topY, cx + hw, botY);
      stoneGrad.addColorStop(0, '#aba59a');
      stoneGrad.addColorStop(0.22, '#7b776f');
      stoneGrad.addColorStop(0.42, '#4d5d63');
      stoneGrad.addColorStop(0.74, '#2c4852');
      stoneGrad.addColorStop(1, '#19313b');
      g.fillStyle = stoneGrad;
      g.beginPath();
      g.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
      g.closePath();
      g.fill();

      g.save();
      g.clip();

      // Sunlit upper-left sculpted granite crown facet (clearly flat & walkable!)
      g.fillStyle = '#d6d0c4';
      g.beginPath();
      g.moveTo(cx - hw, topY - 4);
      g.lineTo(cx + hw * 0.85, topY - 4);
      g.lineTo(cx + hw * 0.65, topY + 11);
      g.quadraticCurveTo(cx, topY + 15, cx - hw * 0.82, topY + 10);
      g.closePath();
      g.fill();

      // Bright sunlit top rim highlight
      g.fillStyle = 'rgba(246, 242, 232, 0.72)';
      g.beginPath();
      g.ellipse(cx - hw * 0.1, topY + 3, hw * 0.56, 3.8, -0.04, 0, Math.PI * 2);
      g.fill();

      // Deep shaded right rock face
      g.fillStyle = 'rgba(18, 22, 24, 0.34)';
      g.beginPath();
      g.moveTo(cx + hw * 0.24, topY + 8);
      g.lineTo(cx + hw * 1.2, topY + 8);
      g.lineTo(cx + hw * 1.2, botY);
      g.lineTo(cx + hw * 0.12, botY);
      g.closePath();
      g.fill();

      // Dark glossy wet-stone splash band right above the waterline!
      const wetBand = g.createLinearGradient(0, waterLocalY - 10, 0, waterLocalY + 6);
      wetBand.addColorStop(0, 'rgba(16, 32, 38, 0)');
      wetBand.addColorStop(0.55, 'rgba(16, 36, 44, 0.52)');
      wetBand.addColorStop(1, 'rgba(14, 42, 54, 0.38)');
      g.fillStyle = wetBand;
      g.fillRect(0, waterLocalY - 10, cw, 18);

      // Mineral grain speckles & natural rock fissures
      for (let d = 0; d < 26; d++) {
        g.fillStyle = rng() < 0.5 ? 'rgba(240,235,224,0.24)' : 'rgba(20,18,16,0.26)';
        g.beginPath();
        g.arc(cx + (rng() - 0.5) * w * 1.5, topY + 6 + rng() * (waterLocalY - topY + 30), 1 + rng() * 1.8, 0, Math.PI * 2);
        g.fill();
      }
      g.strokeStyle = 'rgba(26, 22, 18, 0.52)';
      g.lineWidth = 1.3;
      g.beginPath();
      const fx = cx + (rng() - 0.5) * hw * 0.6;
      g.moveTo(fx, topY + 8);
      g.lineTo(fx + 5, topY + 20);
      g.lineTo(fx - 2, waterLocalY + 6);
      g.stroke();

      // Organic damp waterline stain + feathered dark-olive underwater moss ("pasi") blended into the wet stone!
      // (Pre-baked ONCE inside the pillar sprite -> 0 FPS cost, NO sticker dots!)
      const wetBandG = g.createLinearGradient(0, waterLocalY - 11, 0, waterLocalY + 22);
      wetBandG.addColorStop(0.0, 'rgba(14, 24, 26, 0)');
      wetBandG.addColorStop(0.45, 'rgba(16, 36, 30, 0.42)');
      wetBandG.addColorStop(0.70, 'rgba(26, 72, 38, 0.58)');
      wetBandG.addColorStop(1.0, 'rgba(20, 56, 32, 0.16)');
      g.fillStyle = wetBandG;
      g.fillRect(cx - hw - 10, waterLocalY - 11, (hw + 10) * 2, 33);

      // Continuous feathered moss clinging naturally to left & right submerged rock flanks
      const mossColG = g.createLinearGradient(0, waterLocalY, 0, botY);
      mossColG.addColorStop(0, 'rgba(34, 88, 42, 0.52)');
      mossColG.addColorStop(0.55, 'rgba(24, 68, 34, 0.44)');
      mossColG.addColorStop(1, 'rgba(16, 46, 26, 0.62)');
      g.fillStyle = mossColG;
      g.beginPath();
      g.moveTo(cx - hw - 8, waterLocalY + 2);
      for (let my = waterLocalY + 8; my <= botY; my += 12) {
        g.lineTo(cx - hw * 0.25 + (rng() - 0.5) * 14, my);
      }
      g.lineTo(cx - hw - 8, botY);
      g.closePath();
      g.fill();

      // Subtle fine moss micro-texture + delicate draping algae filaments
      for (let d = 0; d < 28; d++) {
        const dx = cx + (rng() - 0.5) * hw * 1.7;
        const dy = waterLocalY + rng() * (botY - waterLocalY - 4);
        g.fillStyle = d % 3 === 0 ? 'rgba(66, 128, 60, 0.28)' : 'rgba(22, 62, 32, 0.34)';
        g.beginPath();
        g.arc(dx, dy, 1.4 + rng() * 2.6, 0, Math.PI * 2);
        g.fill();
      }
      g.strokeStyle = 'rgba(42, 108, 50, 0.46)';
      g.lineWidth = 1.4;
      g.lineCap = 'round';
      for (let stIdx = 0; stIdx < 5; stIdx++) {
        const sx = cx - hw * 0.70 + (stIdx / 4) * hw * 1.40;
        const sy = waterLocalY + 2 + rng() * 14;
        const sLen = 16 + rng() * 32;
        g.beginPath();
        g.moveTo(sx, sy);
        g.quadraticCurveTo(sx + 5 + rng() * 5, sy + sLen * 0.5, sx + 3 + rng() * 5, sy + sLen);
        g.stroke();
      }

      g.restore();

      // Organic velvet moss cushion clinging to one shoulder of the boulder + fallen sakura petal
      const mossSide = rng() < 0.5 ? -1 : 1;
      const mx = cx + mossSide * hw * 0.44;
      g.fillStyle = '#336b2c';
      g.beginPath();
      g.ellipse(mx, topY + 8, hw * 0.34, 5.2, mossSide * 0.14, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#73be4d';
      g.beginPath();
      g.ellipse(mx - mossSide * 2, topY + 6.5, hw * 0.26, 3.2, mossSide * 0.12, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffc4da';
      g.beginPath();
      g.ellipse(cx - mossSide * hw * 0.2, topY + 4, 3.0, 1.4, 0.3, 0, Math.PI * 2);
      g.fill();

      // Soft natural ink contour around the above-water boulder crown
      g.strokeStyle = 'rgba(26, 22, 18, 0.72)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(pts[11].x, waterLocalY);
      g.lineTo(pts[0].x, pts[0].y);
      g.lineTo(pts[1].x, pts[1].y);
      g.lineTo(pts[2].x, pts[2].y);
      g.lineTo(pts[3].x, pts[3].y);
      g.lineTo(pts[4].x, pts[4].y);
      g.lineTo(pts[5].x, pts[5].y);
      g.lineTo(pts[6].x, waterLocalY);
      g.stroke();

      st._sprite = { canvas: c, cw, ch, ax: cx, ay: topY };
      return st._sprite;
    }

    _drawSteppingStone(ctx, r, st, camX, time) {
      const mid = (st.x1 + st.x2) * 0.5 - camX;
      const w = st.x2 - st.x1;
      const sp = this._getSteppingStoneSprite(r, st);
      ctx.drawImage(sp.canvas, Math.floor(mid - sp.ax), Math.floor(st.y - sp.ay), sp.cw, sp.ch);

      // Subtle animated waterline reflection shadow
      ctx.fillStyle = 'rgba(12, 48, 66, 0.30)';
      ctx.beginPath();
      ctx.ellipse(mid, r.waterY + 4, w * 0.52, 4 + Math.sin(time * 3 + st.x1) * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawWoodenBridge(ctx, r, b, camX, time) {
      const sx1 = b.x1 - camX;
      const sx2 = b.x2 - camX;
      const span = b.x2 - b.x1;
      const isArch = b.style === 'cedar-arch';

      // 1. Stone bridge abutments anchored solidly into left & right riverbanks
      const drawAbutment = (ax, ay) => {
        ctx.fillStyle = '#736f67';
        ctx.strokeStyle = '#241b15';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.rect(ax - 18, ay - 2, 36, 46);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#a6a095';
        ctx.fillRect(ax - 15, ay, 30, 8);
      };
      drawAbutment(sx1, b.leftY);
      drawAbutment(sx2, b.rightY);

      // 2. Vertical timber support pilings standing solidly in the turquoise river
      const pilingFracs = isArch ? [0.22, 0.50, 0.78] : [0.35, 0.68];
      for (let i = 0; i < pilingFracs.length; i++) {
        const wx = b.x1 + span * pilingFracs[i];
        const px = wx - camX;
        const deckY = this._evalBridgeY(b, wx);
        const pilGrad = ctx.createLinearGradient(px - 7, deckY, px + 7, deckY);
        pilGrad.addColorStop(0, '#3e2415');
        pilGrad.addColorStop(0.5, '#6b4228');
        pilGrad.addColorStop(1, '#311b10');
        ctx.fillStyle = pilGrad;
        ctx.fillRect(px - 7, deckY + 6, 14, r.bedY - deckY);
        ctx.strokeStyle = '#24150d';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px - 7, deckY + 6, 14, r.bedY - deckY);

        // Waterline foam ring around piling
        ctx.strokeStyle = 'rgba(232, 253, 255, 0.65)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(px, r.waterY + 2, 11 + Math.sin(time * 3.5 + i) * 1.8, 3.2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 3. Background wooden railing posts & curved Japanese handrail (behind player!)
      const railH = isArch ? 36 : 26;
      const postCount = isArch ? 7 : 4;
      const railColor = isArch ? '#9c322b' : '#73482b';
      const railTrim = isArch ? '#d49a4a' : '#a8764c';

      for (let i = 0; i <= postCount; i++) {
        const wx = b.x1 + (span * i) / postCount;
        const px = wx - camX;
        const dy = this._evalBridgeY(b, wx);
        ctx.fillStyle = railColor;
        ctx.strokeStyle = '#24150d';
        ctx.lineWidth = 1.5;
        ctx.fillRect(px - 4.5, dy - railH, 9, railH + 6);
        ctx.strokeRect(px - 4.5, dy - railH, 9, railH + 6);

        // Traditional golden giboshi finial cap on main arch posts
        if (isArch && (i === 0 || i === postCount || i === Math.floor(postCount / 2))) {
          ctx.fillStyle = railTrim;
          ctx.beginPath();
          ctx.arc(px, dy - railH - 3, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Upper & mid curved handrails
      [railH - 4, railH * 0.48].forEach((offset, idx) => {
        ctx.strokeStyle = '#24150d';
        ctx.lineWidth = idx === 0 ? 9 : 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let lx = 0; lx <= span; lx += 16) {
          const px = sx1 + lx;
          const py = this._evalBridgeY(b, b.x1 + lx) - offset;
          if (lx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.strokeStyle = idx === 0 ? railColor : '#7a4b2d';
        ctx.lineWidth = idx === 0 ? 5.6 : 3.4;
        ctx.stroke();
      });

      // 4. Curved structural cedar arch beam + individual walkable wooden planks
      ctx.strokeStyle = '#24150d';
      ctx.lineWidth = 17;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      for (let lx = -4; lx <= span + 4; lx += 14) {
        const px = sx1 + lx;
        const py = this._evalBridgeY(b, b.x1 + lx) + 6;
        if (lx === -4) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.strokeStyle = '#7c4e2e';
      ctx.lineWidth = 13;
      ctx.stroke();

      // Sunlit upper wooden deck plank edge (clear walkable surface!)
      ctx.strokeStyle = '#c48d59';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let lx = -2; lx <= span + 2; lx += 14) {
        const px = sx1 + lx;
        const py = this._evalBridgeY(b, b.x1 + lx) + 1;
        if (lx === -2) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Plank seam ticks along deck
      ctx.strokeStyle = 'rgba(34, 19, 10, 0.55)';
      ctx.lineWidth = 1.4;
      for (let lx = 10; lx < span - 10; lx += 18) {
        const px = sx1 + lx;
        const py = this._evalBridgeY(b, b.x1 + lx);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + 11);
        ctx.stroke();
      }
    }

    _drawBankRock(ctx, rk, camX, ground) {
      const sx = rk.x - camX;
      const baseY = ground.getTerrainY(rk.x);
      const rx = rk.w * 0.5;
      const ry = rk.h * 0.55;

      // Ground shadow under solid riverbank boulder
      ctx.fillStyle = 'rgba(18, 24, 14, 0.44)';
      ctx.beginPath();
      ctx.ellipse(sx + 2, baseY + 3, rx + 4, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sculpted mossy granite boulder
      ctx.fillStyle = '#736f67';
      ctx.beginPath();
      ctx.moveTo(sx - rx, baseY + 2);
      ctx.lineTo(sx - rx * 0.78, baseY - ry * 1.45);
      ctx.lineTo(sx - rx * 0.1, baseY - ry * 1.85);
      ctx.lineTo(sx + rx * 0.72, baseY - ry * 1.35);
      ctx.lineTo(sx + rx, baseY + 2);
      ctx.closePath();
      ctx.fill();

      // Sunlit upper boulder facet
      ctx.fillStyle = '#c4beb2';
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(sx - rx * 0.7, baseY - ry * 1.38);
      ctx.lineTo(sx - rx * 0.1, baseY - ry * 1.80);
      ctx.lineTo(sx + rx * 0.62, baseY - ry * 1.25);
      ctx.lineTo(sx + rx * 0.15, baseY - ry * 0.55);
      ctx.lineTo(sx - rx * 0.45, baseY - ry * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;

      // Moss cushion on boulder shoulder
      ctx.fillStyle = '#5da642';
      ctx.beginPath();
      ctx.ellipse(sx - rx * 0.34, baseY - ry * 1.22, rx * 0.38, ry * 0.36, -0.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(28, 22, 16, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx - rx, baseY + 2);
      ctx.lineTo(sx - rx * 0.78, baseY - ry * 1.45);
      ctx.lineTo(sx - rx * 0.1, baseY - ry * 1.85);
      ctx.lineTo(sx + rx * 0.72, baseY - ry * 1.35);
      ctx.lineTo(sx + rx, baseY + 2);
      ctx.closePath();
      ctx.stroke();
    }
  }

  window.SakuraRiverSystem = SakuraRiverSystem;
})();
