(function () {
  'use strict';

  /**
   * Ultra-Realistic Natural Ancient Sakura Tree Bastion ("Natural Sakura Attalaya")
   * + Organic Zig-Zag Branch/Timber Climb + Forest Traps + Cloudline Sakura Highland
   * --------------------------------------------------------------------------------
   * Built organically into two monumental, intertwined Ancient Sakura Trees rising
   * ~1,220px from Area 6's mountain summit (y = 464) up into the clouds (y = -756),
   * opening directly onto the lush Cloudline Sakura Highland (x = 16,440 .. 19,200).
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

  const TOWER_X1 = 15720;
  const TOWER_X2 = 16440;
  const TOWER_W = TOWER_X2 - TOWER_X1; // 720px wide open-air canopy treehouse span
  const BASE_Y = 464;
  const SUMMIT_Y = -756; // 1,220px towering natural climb!
  const CRIMSON_START_X = 21200; // Start of Area 10: Crimson Sakura Slopes (Chaos Key Trail)!
  const NIGHT_JUNGLE_START_X = 28380; // Start of Area 11: Moonlit Winch Cliff (Seamless Crimson -> Night Jungle Ground!)
  const PAGODA_CX = 27580;       // Center of the Monumental 4-Tier Evening Sakura Pagoda Citadel!
  const PAGODA_GROUND_Y = SUMMIT_Y - 28; // -784 (Grand Final Flat Sanctuary Plateau)
  const UPPER_END_X = 29755;     // Extended seamlessly to the sheer Moonlit Winch Cliff edge!
  // Compact Crimson Sakura pond and arched Taiko-bashi crossing in Blossom Hollow.
  const CRIMSON_POND = { x1: 23980, x2: 24460, y: 150, waterOff: 16, bedOff: 92, bridgeX1: 23930, bridgeX2: 24510 };

  // Handcrafted Area 10 Terrain Spans: Alternating flat plains ("thanithala") & gentle slopes ("podi baum")!
  // y1/y2 are offsets relative to SUMMIT_Y (-756); negative = uphill rise, positive = gentle valley dip.
  const AREA10_SPANS = [
    { x1: 21200, x2: 21660, y1: 0,   y2: 34,  kind: 'slope' }, // Gentle entry dip into Crimson Valley
    { x1: 21660, x2: 22320, y1: 34,  y2: 34,  kind: 'flat'  }, // Wide serene Crimson Sakura plain
    { x1: 22320, x2: 22780, y1: 34,  y2: -22, kind: 'slope' }, // Gentle uphill rise
    { x1: 22780, x2: 23380, y1: -22, y2: -22, kind: 'flat'  }, // Elevated sunset bluff plateau
    { x1: 23380, x2: 23860, y1: -22, y2: 46,  kind: 'slope' }, // Sweeping gentle downhill slope
    { x1: 23860, x2: 24500, y1: 46,  y2: 46,  kind: 'flat'  }, // Blossom hollow meadow plain
    { x1: 24500, x2: 25040, y1: 46,  y2: -14, kind: 'slope' }, // Gentle rolling climb
    { x1: 25040, x2: 25620, y1: -14, y2: -14, kind: 'flat'  }, // Mid-ridge Torii flat plain
    { x1: 25620, x2: 26120, y1: -14, y2: 36,  kind: 'slope' }, // Soft downhill dip
    { x1: 26120, x2: 26680, y1: 36,  y2: -28, kind: 'slope' }, // Final scenic uphill slope
    { x1: 26680, x2: 29760, y1: -28, y2: -28, kind: 'flat'  }  // Pagoda Sanctuary Plateau -> Seamless Moonlit Winch Cliff!
  ];

  // Sky Highland Alpine Sakura Lake & Natural Fallen-Tree-Trunk Footbridge ("Gas Kota Edanda")
  const LAKE_X1 = 17940;
  const LAKE_X2 = 18860;
  const LAKE_WATER_Y = SUMMIT_Y + 14; // -742
  const LAKE_BED_Y = SUMMIT_Y + 124;  // -632
  const BRIDGE_X1 = 17890;
  const BRIDGE_X2 = 18910;

  function smootherstep(t) {
    const u = clamp(t, 0, 1);
    return u * u * u * (u * (u * 6 - 15) + 10);
  }

  // =========================================================================
  // 1. PRE-BAKED NATURAL SAKURA BLOSSOM CLUSTER SPRITE (Lush Painterly Anime)
  // =========================================================================
  function bakeSakuraCluster(radius, seed) {
    const pad = 24;
    const size = Math.ceil(radius * 2.4 + pad * 2);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = Math.ceil(radius * 1.75 + pad * 2);
    const g = c.getContext('2d');
    const rng = makeRng(seed);
    const cx = c.width * 0.5;
    const cy = c.height * 0.54;

    // 1. Deep shadow plum-pink under-canopy volume
    const layers = [
      { count: 14, rMin: 0.24, rMax: 0.42, yOff: 0.14, color: '#9c4c6b' },
      { count: 18, rMin: 0.20, rMax: 0.36, yOff: 0.04, color: '#d47498' },
      { count: 22, rMin: 0.16, rMax: 0.30, yOff: -0.06, color: '#f5a8c4' },
      { count: 16, rMin: 0.11, rMax: 0.22, yOff: -0.16, color: '#ffd9e8' },
      { count: 10, rMin: 0.07, rMax: 0.14, yOff: -0.22, color: '#fff5f9' }
    ];

    for (let l = 0; l < layers.length; l++) {
      const ly = layers[l];
      g.fillStyle = ly.color;
      for (let i = 0; i < ly.count; i++) {
        const ang = rng() * Math.PI * 2;
        const dist = Math.sqrt(rng()) * radius * 0.78;
        const px = cx + Math.cos(ang) * dist;
        const py = cy + Math.sin(ang) * dist * 0.58 + radius * ly.yOff;
        const pr = radius * (ly.rMin + rng() * (ly.rMax - ly.rMin));
        g.beginPath();
        g.ellipse(px, py, pr * 1.12, pr * 0.86, (rng() - 0.5) * 0.5, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Delicate individual sakura petal flecks around the sunlit crown
    for (let i = 0; i < 24; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = (0.35 + rng() * 0.72) * radius;
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist * 0.6;
      g.fillStyle = rng() < 0.5 ? '#ffe8f1' : '#ffbfd6';
      g.beginPath();
      g.ellipse(px, py, 3.2, 2.0, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }

    return c;
  }

  // =========================================================================
  // 1B. PRE-BAKED NATURAL GREEN MOUNTAIN FOLIAGE CLUSTER (Organic Contrast!)
  // =========================================================================
  function bakeGreenFoliageCluster(radius, seed) {
    const pad = 20;
    const size = Math.ceil(radius * 2.3 + pad * 2);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = Math.ceil(radius * 1.7 + pad * 2);
    const g = c.getContext('2d');
    const rng = makeRng(seed);
    const cx = c.width * 0.5;
    const cy = c.height * 0.54;

    const layers = [
      { count: 14, rMin: 0.24, rMax: 0.40, yOff: 0.14, color: '#214d24' },
      { count: 18, rMin: 0.20, rMax: 0.34, yOff: 0.04, color: '#357834' },
      { count: 20, rMin: 0.15, rMax: 0.28, yOff: -0.07, color: '#58a846' },
      { count: 14, rMin: 0.10, rMax: 0.20, yOff: -0.17, color: '#8ad45d' },
      { count: 8,  rMin: 0.06, rMax: 0.12, yOff: -0.22, color: '#bdf086' }
    ];

    for (let l = 0; l < layers.length; l++) {
      const ly = layers[l];
      g.fillStyle = ly.color;
      for (let i = 0; i < ly.count; i++) {
        const ang = rng() * Math.PI * 2;
        const dist = Math.sqrt(rng()) * radius * 0.78;
        const px = cx + Math.cos(ang) * dist;
        const py = cy + Math.sin(ang) * dist * 0.58 + radius * ly.yOff;
        const pr = radius * (ly.rMin + rng() * (ly.rMax - ly.rMin));
        g.beginPath();
        g.ellipse(px, py, pr * 1.12, pr * 0.85, (rng() - 0.5) * 0.5, 0, Math.PI * 2);
        g.fill();
      }
    }
    return c;
  }

  // =========================================================================
  // 2. PRE-BAKED NATURAL LIVING-BRANCH & CEDAR TREEHOUSE LEDGE SPRITE
  // =========================================================================
  function bakeNaturalBranchLedge(w, seed) {
    const padX = 24;
    const padTop = 14;
    const h = 58;
    const c = document.createElement('canvas');
    c.width = w + padX * 2;
    c.height = h + padTop;
    const g = c.getContext('2d');
    const rng = makeRng(seed || (w * 73 + 19));

    // 1. Living curved Sakura support branch growing underneath the deck
    g.strokeStyle = '#382218';
    g.lineWidth = 17;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(padX - 10, padTop + 26);
    g.quadraticCurveTo(padX + w * 0.45, padTop + 13, padX + w + 10, padTop + 24);
    g.stroke();

    g.strokeStyle = '#5c3c2d';
    g.lineWidth = 11;
    g.beginPath();
    g.moveTo(padX - 8, padTop + 25);
    g.quadraticCurveTo(padX + w * 0.45, padTop + 12, padX + w + 8, padTop + 23);
    g.stroke();

    // Forked lower gnarled support twigs
    g.strokeStyle = '#472c20';
    g.lineWidth = 6.5;
    g.beginPath();
    g.moveTo(padX + 26, padTop + 20);
    g.quadraticCurveTo(padX + 14, padTop + 34, padX + 4, padTop + 46);
    g.moveTo(padX + w - 26, padTop + 20);
    g.quadraticCurveTo(padX + w - 14, padTop + 34, padX + w - 4, padTop + 46);
    g.stroke();

    // 2. Hand-hewn split cedar/bamboo treehouse deck logs resting atop the branch
    const deckH = 15;
    const deckGrad = g.createLinearGradient(0, padTop, 0, padTop + deckH);
    deckGrad.addColorStop(0, '#ba8c5e');
    deckGrad.addColorStop(0.42, '#855a36');
    deckGrad.addColorStop(1, '#472c18');
    g.fillStyle = deckGrad;
    g.beginPath();
    g.roundRect(padX, padTop, w, deckH, 5);
    g.fill();

    // Subtle vermilion shrine-lacquer trim rail & gilded brass corner studs!
    g.fillStyle = 'rgba(182, 48, 42, 0.82)';
    g.fillRect(padX + 4, padTop + deckH - 4.2, w - 8, 3.2);
    g.strokeStyle = '#29170c';
    g.lineWidth = 1.8;
    g.beginPath();
    g.roundRect(padX, padTop, w, deckH, 5);
    g.stroke();

    // Carved wooden shrine end-caps with antique gold rivets on left & right ends
    for (const ex of [padX + 2, padX + w - 9]) {
      g.fillStyle = '#9e2a26';
      g.strokeStyle = '#2b1310';
      g.lineWidth = 1.2;
      g.beginPath();
      g.roundRect(ex, padTop - 3, 7, deckH + 4, 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#f2ca74';
      g.beginPath();
      g.arc(ex + 3.5, padTop + 1.2, 1.8, 0, Math.PI * 2);
      g.arc(ex + 3.5, padTop + deckH - 2.2, 1.5, 0, Math.PI * 2);
      g.fill();
    }

    // Natural split-plank seams & wood grain
    g.strokeStyle = 'rgba(34, 18, 9, 0.42)';
    g.lineWidth = 1.1;
    for (let px = 22; px < w - 16; px += 28) {
      g.beginPath();
      g.moveTo(padX + px, padTop + 1);
      g.lineTo(padX + px, padTop + deckH - 1);
      g.stroke();
    }

    // 3. Natural vine & hemp rope lashings binding the deck to the living branch
    const lashXs = [padX + 20, padX + w * 0.5, padX + w - 20];
    for (let i = 0; i < lashXs.length; i++) {
      const lx = lashXs[i];
      g.strokeStyle = '#9e8458';
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(lx - 4, padTop - 1);
      g.lineTo(lx + 4, padTop + deckH + 8);
      g.moveTo(lx + 4, padTop - 1);
      g.lineTo(lx - 4, padTop + deckH + 8);
      g.stroke();
    }

    // 4. Soft emerald moss cushions, tiny dangling vine tendrils & fallen sakura petals!
    for (let i = 0; i < 6; i++) {
      const mx = padX + 16 + rng() * (w - 32);
      const mr = 8 + rng() * 11;
      g.fillStyle = i % 2 === 0 ? '#5ea646' : '#7ac258';
      g.beginPath();
      g.ellipse(mx, padTop + 1, mr, 3.6, 0, 0, Math.PI * 2);
      g.fill();
    }

    // Tiny hanging forest vines under ledge
    g.strokeStyle = '#3f7d32';
    g.lineWidth = 1.8;
    for (let i = 0; i < 4; i++) {
      const vx = padX + 26 + ((i + 0.3) / 4) * (w - 52);
      const vLen = 14 + rng() * 18;
      g.beginPath();
      g.moveTo(vx, padTop + deckH);
      g.quadraticCurveTo(vx + (rng() - 0.5) * 8, padTop + deckH + vLen * 0.5, vx + (rng() - 0.5) * 6, padTop + deckH + vLen);
      g.stroke();
      // Little leaves on vine
      g.fillStyle = '#6db84b';
      g.beginPath();
      g.ellipse(vx + 2, padTop + deckH + vLen * 0.55, 3.5, 1.8, 0.5, 0, Math.PI * 2);
      g.ellipse(vx - 2, padTop + deckH + vLen * 0.85, 3.2, 1.6, -0.5, 0, Math.PI * 2);
      g.fill();
    }

    // Scattered pink Sakura petals resting on the wooden ledge!
    for (let i = 0; i < 9; i++) {
      const px = padX + 12 + rng() * (w - 24);
      g.fillStyle = rng() < 0.5 ? '#ffd6e6' : '#ffadc8';
      g.beginPath();
      g.ellipse(px, padTop + 1.5, 3.4, 1.7, (rng() - 0.5) * 0.6, 0, Math.PI * 2);
      g.fill();
    }

    return c;
  }

  // =========================================================================
  // 3. PRE-BAKED ORGANIC HIGHLAND SAKURA TREE (For Upper Cloudline Plateau!)
  // =========================================================================
  function bakeHighlandSakuraTree(seed) {
    const c = document.createElement('canvas');
    c.width = 280;
    c.height = 290;
    const g = c.getContext('2d');
    const rng = makeRng(seed);
    const cx = 140;
    const baseY = 278;

    // Gnarled curving Sakura trunk & main boughs
    g.strokeStyle = '#332018';
    g.lineWidth = 28;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx, baseY);
    g.quadraticCurveTo(cx - 10, baseY - 70, cx + 6, baseY - 135);
    g.stroke();

    g.strokeStyle = '#5c3d2e';
    g.lineWidth = 20;
    g.stroke();

    // Spreading upper branches
    const branches = [
      [cx + 2, baseY - 110, cx - 58, baseY - 165],
      [cx + 6, baseY - 125, cx + 66, baseY - 172],
      [cx + 4, baseY - 130, cx - 12, baseY - 196]
    ];
    for (const [x1, y1, x2, y2] of branches) {
      g.strokeStyle = '#3c251b';
      g.lineWidth = 11;
      g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) * 0.5, y1 - 24, x2, y2); g.stroke();
      g.strokeStyle = '#634232';
      g.lineWidth = 6.5;
      g.stroke();
    }

    // Lush layered Sakura blossom crown
    const puffs = [
      { x: cx - 58, y: baseY - 166, r: 54 },
      { x: cx + 64, y: baseY - 172, r: 56 },
      { x: cx - 6,  y: baseY - 202, r: 66 },
      { x: cx + 18, y: baseY - 156, r: 48 }
    ];
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const sp = bakeSakuraCluster(p.r, seed + i * 97);
      g.drawImage(sp, p.x - sp.width * 0.5, p.y - sp.height * 0.5);
    }

    // Mossy roots at base
    g.fillStyle = '#589c42';
    g.beginPath();
    g.ellipse(cx - 12, baseY - 4, 16, 5, -0.1, 0, Math.PI * 2);
    g.ellipse(cx + 14, baseY - 3, 14, 4.5, 0.12, 0, Math.PI * 2);
    g.fill();

    return c;
  }

  // =========================================================================
  // 3B. PRE-BAKED CRIMSON-GOLD SUNSET SAKURA TREE (Distinct Area 10 Vibe!)
  // =========================================================================
  function bakeCrimsonCluster(radius, seed) {
    const pad = 24;
    const size = Math.ceil(radius * 2.4 + pad * 2);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = Math.ceil(radius * 1.75 + pad * 2);
    const g = c.getContext('2d');
    const rng = makeRng(seed);
    const cx = c.width * 0.5;
    const cy = c.height * 0.54;

    // Distinct warm ruby-crimson -> sunset-coral -> apricot-gold Sakura blossom layers!
    const layers = [
      { count: 14, rMin: 0.24, rMax: 0.42, yOff: 0.15, color: '#6b1d35' },
      { count: 18, rMin: 0.20, rMax: 0.36, yOff: 0.04, color: '#b53854' },
      { count: 22, rMin: 0.15, rMax: 0.29, yOff: -0.06, color: '#e86874' },
      { count: 16, rMin: 0.11, rMax: 0.21, yOff: -0.16, color: '#ffab96' },
      { count: 11, rMin: 0.07, rMax: 0.14, yOff: -0.22, color: '#ffe6c7' }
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
    for (let i = 0; i < 28; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = (0.34 + rng() * 0.74) * radius;
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist * 0.60;
      g.fillStyle = rng() < 0.45 ? '#ffe8c9' : '#ff9ca6';
      g.beginPath();
      g.ellipse(px, py, 3.4, 2.0, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  function bakeCrimsonSakuraTree(seed, variant) {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 310;
    const g = c.getContext('2d');
    const rng = makeRng(seed);
    const cx = 160;
    const baseY = 296;
    const lean = variant === 1 ? -14 : (variant === 2 ? 16 : 6);

    // Sculpted dark mahogany-ebony Japanese cherry trunk with graceful artistic curve
    g.lineCap = 'round';
    g.strokeStyle = '#241216';
    g.lineWidth = 28;
    g.beginPath();
    g.moveTo(cx, baseY);
    g.quadraticCurveTo(cx - lean * 0.8, baseY - 76, cx + lean, baseY - 148);
    g.stroke();

    g.strokeStyle = '#47252b';
    g.lineWidth = 20;
    g.stroke();

    // Warm sunset rimlight along left trunk bark
    g.strokeStyle = '#7d4448';
    g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(cx - 7, baseY - 6);
    g.quadraticCurveTo(cx - 7 - lean * 0.8, baseY - 76, cx - 5 + lean, baseY - 144);
    g.stroke();

    // Spreading gnarled boughs
    const branches = [
      [cx + lean * 0.6, baseY - 118, cx - 68 + lean * 0.4, baseY - 178],
      [cx + lean * 0.9, baseY - 134, cx + 74 + lean * 0.4, baseY - 184],
      [cx + lean * 0.8, baseY - 142, cx - 10 + lean,      baseY - 214]
    ];
    for (const [x1, y1, x2, y2] of branches) {
      g.strokeStyle = '#261317';
      g.lineWidth = 11.5;
      g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) * 0.5, y1 - 24, x2, y2); g.stroke();
      g.strokeStyle = '#522c32';
      g.lineWidth = 6.5;
      g.stroke();
    }

    // Weeping crimson-coral blossom curtains hanging softly below the boughs!
    for (let w = 0; w < 6; w++) {
      const wx = cx - 82 + w * 32 + (rng() - 0.5) * 10;
      const wy = baseY - 166 + (w % 2) * 14;
      const wLen = 36 + rng() * 34;
      g.strokeStyle = 'rgba(184, 62, 86, 0.72)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(wx, wy);
      g.quadraticCurveTo(wx + 5, wy + wLen * 0.5, wx - 2, wy + wLen);
      g.stroke();
      for (let d = 1; d <= 4; d++) {
        const u = d / 4.2;
        g.fillStyle = d % 2 === 0 ? '#ffc4aa' : '#f27284';
        g.beginPath();
        g.arc(wx + Math.sin(u * 3) * 2.5, wy + wLen * u, 2.8, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Rich crimson-coral & sunset-gold blossom canopy
    const puffs = [
      { x: cx - 68 + lean * 0.4, y: baseY - 176, r: 58 },
      { x: cx + 72 + lean * 0.4, y: baseY - 182, r: 60 },
      { x: cx - 6 + lean,        y: baseY - 216, r: 72 },
      { x: cx + 22 + lean * 0.6, y: baseY - 164, r: 50 }
    ];
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const sp = bakeCrimsonCluster(p.r, seed + i * 113);
      g.drawImage(sp, p.x - sp.width * 0.5, p.y - sp.height * 0.5);
    }

    // Warm rose-coral moss at root base
    g.fillStyle = '#a84a5e';
    g.beginPath();
    g.ellipse(cx - 14, baseY - 4, 17, 5, -0.1, 0, Math.PI * 2);
    g.ellipse(cx + 15, baseY - 3, 15, 4.5, 0.12, 0, Math.PI * 2);
    g.fill();

    return c;
  }


  window.SakuraBastionCore = {
    TOWER_X1, TOWER_X2, TOWER_W, BASE_Y, SUMMIT_Y,
    CRIMSON_START_X, NIGHT_JUNGLE_START_X, PAGODA_CX, PAGODA_GROUND_Y, UPPER_END_X,
    CRIMSON_POND, AREA10_SPANS,
    LAKE_X1, LAKE_X2, LAKE_WATER_Y, LAKE_BED_Y, BRIDGE_X1, BRIDGE_X2,
    clamp, makeRng, smootherstep,
    bakeSakuraCluster, bakeGreenFoliageCluster, bakeNaturalBranchLedge,
    bakeHighlandSakuraTree, bakeCrimsonCluster, bakeCrimsonSakuraTree
  };
})();
