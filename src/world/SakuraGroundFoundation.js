(function () {
  'use strict';

  /**
   * PROMPT 01 + PROMPT 02 — Detailed Sakura Ground Foundation & Natural Hiking Terrain
   * ----------------------------------------------------------------------------------
   * Extends the Prompt 01 Sakura Ground Foundation into a richly detailed side-view
   * Japanese mountain hiking environment — completely separate from player physics & animations.
   *
   * Extended Terrain Features:
   * 1. Natural uphill slopes with bold exposed soil, clay & stratified rock cutaways
   * 2. Smooth C2 downhill slopes with seamless transitions into meadows & sunken valleys
   * 3. Uneven rocky ground sections with polygonal mossy boulders, slate strata & ferns
   * 4. 9 playable elevated grassy platforms (single & 2-tier climbing ledges) with sculpted
   *    rocky undersides, dangling roots, wildflowers, sakura petals & soft ground shadows
   * 5. Small natural ledges & carved weathered-stone mountain hiking steps
   * 6. Multi-layered anime soil strata (humus topsoil, ochre clay, deep earth, dark bedrock)
   * 7. Clear elevation depth separation (background mossy embankment + sunlit rim highlights)
   * 8. Decoupled collision geometry getSurfaceY(x) supporting slopes, steps & one-way platforms
   */

  const CHUNK_W = 640;
  const WORLD_TOP_Y = 330; // Covers high mountain summits & upper elevated platforms
  const WORLD_BOT_Y = 736;
  const CHUNK_H = WORLD_BOT_Y - WORLD_TOP_Y; // 406px
  const CHUNK_CACHE_MAX = 30; // Holds entire 16,000px world in cache (zero re-bake hitches!)
  const LUT_LEN = 16500;

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  // C2-smooth quintic ease (zero slope & curvature at endpoints -> buttery uphill/downhill flow)
  function smootherstep(t) {
    const u = clamp(t, 0, 1);
    return u * u * u * (u * (u * 6 - 15) + 10);
  }

  function makeRng(seed) {
    let s = seed >>> 0;
    return function next() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  const PAL = {
    ink: '#241811',
    backRidgeTop: '#3e6e36',
    backRidgeBot: '#274624',
    grassBright: '#b5ed7b',
    grassLight: '#97de64',
    grassMid: '#56a341',
    grassDeep: '#2f6529',
    grassShadow: '#1a3b17',
    overhangShadow: 'rgba(18, 12, 8, 0.62)',
    humusTop: '#634027',
    humusBot: '#4a2e1b',
    clayTop: '#855a38',
    clayBot: '#654126',
    clayVein: 'rgba(196, 144, 96, 0.30)',
    earthTop: '#4c301d',
    earthBot: '#342013',
    bedrockTop: '#2f1e14',
    bedrockBot: '#1d120c',
    rockHighlight: '#cdc7ba',
    rockTop: '#969186',
    rockMid: '#6e6a62',
    rockDark: '#47443f',
    rockDeep: '#2d2b28',
    rootMain: '#583720',
    rootLight: '#8a603e',
    rootDark: '#2c190d',
    stoneLight: '#c8c2b5',
    stoneMid: '#8e887d',
    stoneDark: '#59554f',
    moss: '#63a845',
    petals: ['#ffd6e6', '#ffadc8', '#ffedf4', '#f791b4'],
    flowers: [
      { petal: '#ffbfd6', center: '#ffe27a' },
      { petal: '#fff7fa', center: '#ffd166' },
      { petal: '#f78fb3', center: '#fff0a8' },
      { petal: '#dcd0ff', center: '#ffe985' },
      { petal: '#ffeaa7', center: '#e08e36' }
    ]
  };

  // =========================================================================
  // 1. CONNECTED 6-AREA SAKURA ADVENTURE LEVEL PROFILE (0 .. 16,000px = 1,600m)
  //    AREA 1 (0..2400):      Sakura Grassland
  //    AREA 2 (2400..5000):   Forest Hiking Trail
  //    AREA 3 (5000..7900):   Rocky Mountain Path
  //    AREA 4 (7900..10300):  River Crossing (Stepping Stream + Island + Bridge Gorge)
  //    AREA 5 (10300..13400): Deep Sakura Forest
  //    AREA 6 (13400..16000): Scenic Mountain Viewpoint
  // =========================================================================
  const ELEVATION_SPANS = [
    // AREA 1 — Sakura Grassland (Open grassy ground, gentle hills & uneven meadow)
    { x1: 0, x2: 520, y1: 0, y2: 0, kind: 'flat' },
    { x1: 520, x2: 960, y1: 0, y2: -28, kind: 'slope' },
    { x1: 960, x2: 1380, y1: -28, y2: 8, kind: 'slope' },
    { x1: 1380, x2: 1860, y1: 8, y2: -32, kind: 'slope' },
    { x1: 1860, x2: 2400, y1: -32, y2: 0, kind: 'slope' },

    // AREA 2 — Forest Hiking Trail (Winding uphill/downhill trail, roots, steps, bushes)
    { x1: 2400, x2: 2860, y1: 0, y2: -58, kind: 'slope' },
    { x1: 2860, x2: 3160, y1: -58, y2: -58, kind: 'flat' },
    { x1: 3160, x2: 3500, y1: -58, y2: -16, kind: 'steps', stepCount: 3 },
    { x1: 3500, x2: 3960, y1: -16, y2: -74, kind: 'slope' },
    { x1: 3960, x2: 4340, y1: -74, y2: -74, kind: 'flat' },
    { x1: 4340, x2: 5000, y1: -74, y2: 0, kind: 'slope' },

    // AREA 3 — Rocky Mountain Path (High rocky ridges, cliffs, fallen logs, varied heights)
    { x1: 5000, x2: 5560, y1: 0, y2: -86, kind: 'slope' },
    { x1: 5560, x2: 6320, y1: -86, y2: -86, kind: 'rocky' },
    { x1: 6320, x2: 6680, y1: -86, y2: -44, kind: 'steps', stepCount: 3 },
    { x1: 6680, x2: 7440, y1: -44, y2: -44, kind: 'rocky' },
    { x1: 7440, x2: 7900, y1: -44, y2: 0, kind: 'slope' },

    // AREA 4 — River Crossing (Grand Waterfall & 3-Vine Chasm 8040..9360, Island 9360..9880, Bridge 9880..10480)
    { x1: 7900, x2: 10640, y1: 0, y2: 0, kind: 'flat' },

    // AREA 5 — Deep Sakura Forest (Rich woodland undulations, hidden elevated canopy routes)
    { x1: 10640, x2: 10940, y1: 0, y2: -38, kind: 'slope' },
    { x1: 10940, x2: 11260, y1: -38, y2: 14, kind: 'slope' },
    { x1: 11260, x2: 11720, y1: 14, y2: -48, kind: 'slope' },
    { x1: 11720, x2: 12360, y1: -48, y2: -48, kind: 'rocky' },
    { x1: 12360, x2: 12900, y1: -48, y2: -14, kind: 'slope' },
    { x1: 12900, x2: 13400, y1: -14, y2: -14, kind: 'flat' },

    // AREA 6 — Scenic Mountain Viewpoint (Grand peaceful summit overlook & ancient Sakura tree)
    { x1: 13400, x2: 13780, y1: -14, y2: -62, kind: 'steps', stepCount: 3 },
    { x1: 13780, x2: 14240, y1: -62, y2: -96, kind: 'slope' },
    { x1: 14240, x2: 15640, y1: -96, y2: -96, kind: 'flat' },
    { x1: 15640, x2: 16400, y1: -96, y2: -76, kind: 'slope' }
  ];

  // =========================================================================
  // 2. PLAYABLE ELEVATED GRASSY PLATFORMS ACROSS AREAS 1 - 6
  //    Relative to baseGroundY (560). All climb gaps 56-84px (Kael jump apex = 124px).
  // =========================================================================
  const ELEVATED_PLATFORM_SPECS = [
    // Area 1: Gentle Grassland Overlook (Natural Stone Archway Terrace)
    { id: 'plat-1', name: 'Grassland Blossom Knoll', x1: 1660, x2: 1920, dy: -102, thickness: 44, style: 'stone-arch', seed: 8011 },

    // Area 2: Forest Trail Overlook (Japanese Cedar Timber Mountain Deck)
    { id: 'plat-2', name: 'Forest Canopy Ledge', x1: 3980, x2: 4280, dy: -152, thickness: 42, style: 'timber-deck', seed: 8023 },

    // Area 3: Rocky Mountain Path Multi-Tier Platforms (Mossy Granite Cliff Buttresses)
    { id: 'plat-3', name: 'Mountain Path Lower Ledge', x1: 5980, x2: 6250, dy: -164, thickness: 48, style: 'cliff-buttress', seed: 8037 },
    { id: 'plat-4', name: 'Rocky Ridge Overlook', x1: 6820, x2: 7060, dy: -120, thickness: 46, style: 'stone-arch', seed: 8049 },

    // Area 4: Central River Island Elevated Ledge (Cedar Timber Overlook)
    { id: 'plat-5', name: 'River Island Overlook', x1: 9490, x2: 9740, dy: -78, thickness: 42, style: 'timber-deck', seed: 8061 },

    // Area 5: Deep Sakura Forest Hidden Elevated Canopy Route
    { id: 'plat-6', name: 'Deep Forest Canopy Shelf', x1: 11260, x2: 11560, dy: -78, thickness: 46, style: 'cliff-buttress', seed: 8073 },
    { id: 'plat-7', name: 'Blossom Bough Terrace', x1: 12060, x2: 12360, dy: -126, thickness: 44, style: 'timber-deck', seed: 8089 },

    // Area 6: Scenic Mountain Viewpoint Crowning Elevated Grassy Platform (Grand Stone Arch Terrace!)
    { id: 'plat-8', name: 'Scenic Mountain Viewpoint', x1: 14560, x2: 14980, dy: -174, thickness: 50, style: 'stone-arch', seed: 8103 }
  ];

  // Organic non-repetitive micro-irregularity (keeps terrain natural, never geometric lines)
  function evalMicroUndulation(x, rockyFactor) {
    const gentle =
      Math.sin(x * 0.0095) * 3.1 +
      Math.sin(x * 0.023 + 1.3) * 1.8 +
      Math.cos(x * 0.047 + 0.6) * 0.9;
    if (rockyFactor <= 0.01) return gentle;
    const rocky =
      Math.sin(x * 0.078 + 0.4) * 2.5 +
      Math.cos(x * 0.135 + 2.1) * 1.4;
    return gentle + rocky * rockyFactor;
  }

  // Smooth stone-rimmed natural hiking step profile (walkable up & down without snagging)
  function evalStepCurve(t, stepCount) {
    const scaled = clamp(t, 0, 1) * stepCount;
    const idx = Math.min(stepCount - 1, Math.floor(scaled));
    const frac = scaled - idx;
    const riser = smootherstep(frac / 0.34);
    return (idx + riser) / stepCount;
  }

  function findSpanAt(x) {
    for (let i = 0; i < ELEVATION_SPANS.length; i++) {
      const sp = ELEVATION_SPANS[i];
      if (x >= sp.x1 && x < sp.x2) return sp;
    }
    return ELEVATION_SPANS[ELEVATION_SPANS.length - 1];
  }

  function evalSpanElevation(x) {
    const sp = findSpanAt(x);
    const len = Math.max(1, sp.x2 - sp.x1);
    const t = clamp((x - sp.x1) / len, 0, 1);

    let macroY = sp.y1;
    let rockyFactor = 0;
    if (sp.kind === 'slope') {
      macroY = sp.y1 + (sp.y2 - sp.y1) * smootherstep(t);
      const steep = Math.abs(sp.y2 - sp.y1) / len;
      rockyFactor = clamp((steep - 0.06) * 3.8, 0, 0.85) * Math.sin(t * Math.PI);
    } else if (sp.kind === 'steps') {
      macroY = sp.y1 + (sp.y2 - sp.y1) * evalStepCurve(t, sp.stepCount || 3);
      rockyFactor = 0.72;
    } else if (sp.kind === 'rocky') {
      macroY = sp.y1;
      rockyFactor = Math.min(1, Math.min(t, 1 - t) * 7);
    }

    const microWeight = sp.kind === 'flat' ? 0.65 : 1.0;
    const micro = evalMicroUndulation(x, rockyFactor) * microWeight;
    return { dy: macroY + micro, rockyFactor, span: sp };
  }

  // =========================================================================
  // 3. OFFSCREEN ELEVATED GRASSY PLATFORM BAKER (Organic Anime Cliffside Ledge)
  // =========================================================================
  class ElevatedPlatformBaker {
    static bake(plat) {
      const padX = 24;
      const padTop = 28;
      const padBot = 40;
      const w = plat.x2 - plat.x1;
      const cw = w + padX * 2;
      const ch = plat.thickness + padTop + padBot;

      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      const rng = makeRng(plat.seed);

      const topY = (lx) => {
        const u = clamp(lx / w, 0, 1);
        return padTop - Math.sin(u * Math.PI) * 3.5 + Math.sin(u * Math.PI * 3) * 1.2;
      };

      // 1. Subtle clinging mossy vines tucked tightly against the ledge rim (no floating disconnected sticks!)
      ctx.strokeStyle = 'rgba(42, 92, 36, 0.72)';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const vx = padX + 22 + ((i + 0.35) / 4) * (w - 44);
        const startY = padTop + 14;
        const len = 10 + rng() * 11;
        ctx.beginPath();
        ctx.moveTo(vx, startY);
        ctx.quadraticCurveTo(vx + (rng() - 0.5) * 6, startY + len * 0.5, vx + (rng() - 0.5) * 4, startY + len);
        ctx.stroke();
      }

      // 2. Sculpted organic rocky-earth cliff underside
      const bodyGrad = ctx.createLinearGradient(0, padTop, 0, padTop + plat.thickness);
      bodyGrad.addColorStop(0, PAL.humusTop);
      bodyGrad.addColorStop(0.42, PAL.clayBot);
      bodyGrad.addColorStop(0.78, PAL.rockMid);
      bodyGrad.addColorStop(1, PAL.rockDeep);
      ctx.fillStyle = bodyGrad;

      ctx.beginPath();
      ctx.moveTo(padX - 5, topY(0) + 4);
      for (let lx = 0; lx <= w; lx += 10) ctx.lineTo(padX + lx, topY(lx) + 3);
      ctx.lineTo(padX + w + 5, topY(w) + 6);
      const underSteps = 14;
      for (let i = underSteps; i >= 0; i--) {
        const u = i / underSteps;
        const lx = u * w;
        const arch = Math.sin(u * Math.PI);
        const crag = Math.sin(u * Math.PI * 5 + plat.seed) * 5.2 + Math.cos(u * Math.PI * 9) * 2.6;
        const by = padTop + 13 + arch * (plat.thickness - 11) + crag * arch;
        ctx.lineTo(padX + lx, by);
      }
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.clip();
      for (let i = 0; i < 11; i++) {
        const sx = padX + 14 + rng() * (w - 28);
        const sy = padTop + 15 + rng() * (plat.thickness - 18);
        const rx = 9 + rng() * 15;
        const ry = 4.5 + rng() * 8.5;
        ctx.fillStyle = rng() < 0.5 ? PAL.rockMid : PAL.rockDark;
        ctx.beginPath();
        ctx.ellipse(sx, sy, rx, ry, (rng() - 0.5) * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PAL.rockHighlight;
        ctx.globalAlpha = 0.34;
        ctx.beginPath();
        ctx.ellipse(sx - rx * 0.16, sy - ry * 0.32, rx * 0.54, ry * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = 'rgba(22, 15, 10, 0.78)';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.restore();

      // 3. Overhanging grass shadow lip + emerald turf cap
      ctx.fillStyle = PAL.overhangShadow;
      ctx.beginPath();
      ctx.moveTo(padX - 7, topY(0) + 6);
      for (let lx = 0; lx <= w; lx += 8) ctx.lineTo(padX + lx, topY(lx) + 6);
      for (let lx = w; lx >= 0; lx -= 8) {
        const u = lx / w;
        const hang = 16 + Math.sin(u * Math.PI * 9 + plat.seed) * 4.0;
        ctx.lineTo(padX + lx, topY(lx) + hang);
      }
      ctx.closePath();
      ctx.fill();

      const turfGrad = ctx.createLinearGradient(0, padTop - 6, 0, padTop + 17);
      turfGrad.addColorStop(0, PAL.grassBright);
      turfGrad.addColorStop(0.45, PAL.grassMid);
      turfGrad.addColorStop(1, PAL.grassDeep);
      ctx.fillStyle = turfGrad;
      ctx.beginPath();
      ctx.moveTo(padX - 7, topY(0));
      for (let lx = 0; lx <= w; lx += 8) ctx.lineTo(padX + lx, topY(lx) - 1);
      ctx.lineTo(padX + w + 7, topY(w) + 4);
      for (let lx = w; lx >= 0; lx -= 8) {
        const u = lx / w;
        const lip = 11.5 + Math.sin(u * Math.PI * 9 + plat.seed) * 3.8;
        ctx.lineTo(padX + lx, topY(lx) + lip);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = PAL.grassShadow;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Sunlit top walkable rim highlight
      ctx.strokeStyle = 'rgba(235, 255, 195, 0.55)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let lx = 0; lx <= w; lx += 8) {
        if (lx === 0) ctx.moveTo(padX + lx, topY(lx) - 0.5);
        else ctx.lineTo(padX + lx, topY(lx) - 0.5);
      }
      ctx.stroke();

      // 4. Grass blades, wildflowers & pink sakura petals on top
      for (let lx = 6; lx < w - 6; lx += 5 + Math.floor(rng() * 6)) {
        const gx = padX + lx;
        const gy = topY(lx);
        const h = 6 + rng() * 11;
        const bend = (rng() - 0.45) * 7.5;
        ctx.fillStyle = rng() < 0.48 ? PAL.grassLight : (rng() < 0.72 ? PAL.grassMid : PAL.grassDeep);
        ctx.beginPath();
        ctx.moveTo(gx - 1.8, gy + 2);
        ctx.quadraticCurveTo(gx + bend * 0.4, gy - h * 0.6, gx + bend, gy - h);
        ctx.quadraticCurveTo(gx + bend * 0.25 + 1.3, gy - h * 0.45, gx + 1.8, gy + 2);
        ctx.closePath();
        ctx.fill();
      }

      for (let i = 0; i < 5; i++) {
        const fx = padX + 18 + rng() * (w - 36);
        const fy = topY(fx - padX);
        const spec = PAL.flowers[Math.floor(rng() * PAL.flowers.length)];
        const stemH = 6 + rng() * 8;
        ctx.strokeStyle = PAL.grassDeep;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(fx, fy + 1);
        ctx.lineTo(fx + (rng() - 0.5) * 4, fy - stemH);
        ctx.stroke();
        ctx.fillStyle = spec.petal;
        ctx.beginPath();
        ctx.arc(fx, fy - stemH, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = spec.center;
        ctx.beginPath();
        ctx.arc(fx, fy - stemH, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = 0; i < 14; i++) {
        const px = padX + 10 + rng() * (w - 20);
        const py = topY(px - padX) + rng() * 8;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate((rng() - 0.5) * 1.1);
        ctx.fillStyle = PAL.petals[Math.floor(rng() * PAL.petals.length)];
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.ellipse(0, 0, 2.8 + rng() * 1.8, 1.4 + rng() * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      return { canvas, padX, padTop, cw, ch };
    }
  }

  // =========================================================================
  // 4. ON-DEMAND WORLD-SPACE HIKING CHUNK BAKER (640 x 406px)
  // =========================================================================
  class HikingChunkBaker {
    static bake(chunkIdx, baseGroundY, terrainYFn) {
      const canvas = document.createElement('canvas');
      canvas.width = CHUNK_W;
      canvas.height = CHUNK_H;
      const ctx = canvas.getContext('2d');

      const worldStartX = chunkIdx * CHUNK_W;
      const rng = makeRng(((chunkIdx + 41) * 2654435761) >>> 0);

      const step = 4;
      const pts = [];
      for (let lx = 0; lx <= CHUNK_W; lx += step) {
        const wx = worldStartX + lx;
        const info = evalSpanElevation(wx);
        const wy = terrainYFn ? terrainYFn(wx) : (baseGroundY + info.dy);
        const wyNext = terrainYFn ? terrainYFn(wx + 4) : (baseGroundY + evalSpanElevation(wx + 4).dy);
        const slope = (wyNext - wy) / 4;
        pts.push({
          lx,
          wx,
          ly: wy - WORLD_TOP_Y,
          slope,
          absSlope: Math.abs(slope),
          rocky: Math.max(info.rockyFactor, Math.abs(slope) > 0.35 ? 0.85 : 0),
          spanKind: info.span.kind
        });
      }

      const sampleAt = (lx) => pts[clamp(Math.round(lx / step), 0, pts.length - 1)];

      // 0. Darker mossy background ridge behind the hiking trail for crisp 2.5D elevation depth
      this._drawBackEmbankment(ctx, pts);

      // 1. Multi-layered geological soil strata (Bedrock -> Deep Earth -> Ochre Clay -> Humus)
      this._drawSoilStrata(ctx, pts, rng);

      // 2. Exposed slope rock cutaways, diagonal clay erosion & carved mountain trail steps
      this._drawSlopeCutawaysAndRockyTerrain(ctx, pts, sampleAt, rng);

      // 3. Granular soil texture, gnarled underground roots & embedded fieldstones
      this._drawSoilTexture(ctx, sampleAt, rng);
      this._drawRoots(ctx, sampleAt, rng);
      this._drawEmbeddedStones(ctx, sampleAt, rng);

      // 4. Lush overhanging anime grass turf, layered blades & sunlit top ridge
      this._drawGrassSurface(ctx, pts, sampleAt, rng);

      // 5. Mossy surface boulders, mountain ferns, wildflowers & fallen pink sakura petals
      this._drawSurfaceRocksAndPlants(ctx, sampleAt, rng);
      this._drawFlowersAndPetals(ctx, sampleAt, rng);

      return canvas;
    }

    static _drawBackEmbankment(ctx, pts) {
      const grad = ctx.createLinearGradient(0, 110, 0, 290);
      grad.addColorStop(0, PAL.backRidgeTop);
      grad.addColorStop(1, PAL.backRidgeBot);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, pts[0].ly + 14);
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const lift = 8 + Math.sin(p.wx * 0.011 + 0.5) * 4.5 + (p.absSlope > 0.07 ? 5 : 0);
        ctx.lineTo(p.lx, p.ly - lift);
      }
      ctx.lineTo(CHUNK_W, pts[pts.length - 1].ly + 16);
      ctx.closePath();
      ctx.fill();
    }

    static _drawSoilStrata(ctx, pts, rng) {
      // Stratum 4: Deep Dark Bedrock Base
      const bedGrad = ctx.createLinearGradient(0, 210, 0, CHUNK_H);
      bedGrad.addColorStop(0, PAL.bedrockTop);
      bedGrad.addColorStop(1, PAL.bedrockBot);
      ctx.fillStyle = bedGrad;
      ctx.beginPath();
      ctx.moveTo(0, CHUNK_H);
      for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i].lx, pts[i].ly + 4);
      ctx.lineTo(CHUNK_W, CHUNK_H);
      ctx.closePath();
      ctx.fill();

      // Stratum 3: Deep Umber Earth
      const earthGrad = ctx.createLinearGradient(0, 150, 0, CHUNK_H - 20);
      earthGrad.addColorStop(0, PAL.earthTop);
      earthGrad.addColorStop(1, PAL.earthBot);
      ctx.fillStyle = earthGrad;
      ctx.beginPath();
      ctx.moveTo(0, pts[0].ly + 4);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].lx, pts[i].ly + 4);
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i];
        const wave = Math.sin(p.wx * 0.011) * 11 + Math.cos(p.wx * 0.025) * 5;
        ctx.lineTo(p.lx, p.ly + 128 + wave);
      }
      ctx.closePath();
      ctx.fill();

      // Stratum 2: Warm Ochre-Sienna Clay Subsoil
      const clayGrad = ctx.createLinearGradient(0, 120, 0, CHUNK_H - 60);
      clayGrad.addColorStop(0, PAL.clayTop);
      clayGrad.addColorStop(1, PAL.clayBot);
      ctx.fillStyle = clayGrad;
      ctx.beginPath();
      ctx.moveTo(0, pts[0].ly + 4);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].lx, pts[i].ly + 4);
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i];
        const wave = Math.sin(p.wx * 0.013 + 0.5) * 9 + Math.cos(p.wx * 0.029) * 4;
        ctx.lineTo(p.lx, p.ly + 86 + wave);
      }
      ctx.closePath();
      ctx.fill();

      // Shadowed geological seam between Clay Subsoil & Deep Earth
      ctx.strokeStyle = 'rgba(22, 13, 8, 0.48)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const sy = p.ly + 86 + Math.sin(p.wx * 0.013 + 0.5) * 9 + Math.cos(p.wx * 0.029) * 4;
        if (i === 0) ctx.moveTo(p.lx, sy);
        else ctx.lineTo(p.lx, sy);
      }
      ctx.stroke();

      // Stratum 1: Rich Dark-Brown Humus Topsoil
      const humusGrad = ctx.createLinearGradient(0, 90, 0, CHUNK_H - 120);
      humusGrad.addColorStop(0, PAL.humusTop);
      humusGrad.addColorStop(1, PAL.humusBot);
      ctx.fillStyle = humusGrad;
      ctx.beginPath();
      ctx.moveTo(0, pts[0].ly + 3);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].lx, pts[i].ly + 3);
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i];
        const wave = Math.sin(p.wx * 0.018 + 0.8) * 6.5 + Math.cos(p.wx * 0.039) * 3;
        ctx.lineTo(p.lx, p.ly + 42 + wave);
      }
      ctx.closePath();
      ctx.fill();

      // Warm sunlit clay rim highlight along humus/clay seam
      ctx.strokeStyle = PAL.clayVein;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const sy = p.ly + 44 + Math.sin(p.wx * 0.018 + 0.8) * 6.5 + Math.cos(p.wx * 0.039) * 3;
        if (i === 0) ctx.moveTo(p.lx, sy);
        else ctx.lineTo(p.lx, sy);
      }
      ctx.stroke();

      // Dappled horizontal sediment pockets aligned with slope tilt
      for (let i = 0; i < 24; i++) {
        const sx = 16 + rng() * (CHUNK_W - 68);
        const p = pts[clamp(Math.round(sx / 4), 0, pts.length - 1)];
        const sy = p.ly + 28 + rng() * Math.max(20, CHUNK_H - p.ly - 38);
        const sw = 24 + rng() * 60;
        const sh = 4 + rng() * 8;
        ctx.fillStyle = rng() < 0.52 ? 'rgba(24, 14, 8, 0.24)' : 'rgba(184, 130, 82, 0.14)';
        ctx.beginPath();
        ctx.ellipse(sx + sw * 0.5, sy, sw * 0.5, sh * 0.5, p.slope * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    static _drawSlopeCutawaysAndRockyTerrain(ctx, pts, sampleAt, rng) {
      // Exposed granite/slate rock shelves & ochre clay bands along slopes, rocky zones & steps
      for (let lx = 12; lx < CHUNK_W - 12; lx += 28) {
        const p = sampleAt(lx);
        const isSteep = p.absSlope > 0.065;
        const isRocky = p.rocky > 0.20;
        const isStep = p.spanKind === 'steps';
        if (!isSteep && !isRocky && !isStep) continue;

        const slabLayers = isRocky ? 3 : 2;
        for (let k = 0; k < slabLayers; k++) {
          const rw = 26 + rng() * 38;
          const rh = 11 + rng() * 16;
          const pad = rw * 0.56 + 6;
          const rawRx = lx + (rng() - 0.5) * 18;
          if (rawRx < pad || rawRx > CHUNK_W - pad) continue; // Never slice rock slabs across chunk borders!
          const rx = rawRx;
          const bp = sampleAt(rx);
          const depth = isStep ? (12 + k * 18 + rng() * 14) : (16 + k * 28 + rng() * 24);
          const ry = bp.ly + depth;
          if (ry > CHUNK_H - 12) continue;

          const tilt = bp.slope * 0.78 + (rng() - 0.5) * 0.14;

          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(tilt);

          ctx.fillStyle = 'rgba(18, 12, 8, 0.58)';
          ctx.beginPath();
          ctx.moveTo(-rw * 0.56, 2);
          ctx.lineTo(rw * 0.56, 3);
          ctx.lineTo(rw * 0.42, rh * 0.9);
          ctx.lineTo(-rw * 0.48, rh * 0.8);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = k === 0 ? PAL.rockTop : (k === 1 ? PAL.rockMid : PAL.rockDark);
          ctx.beginPath();
          ctx.moveTo(-rw * 0.54, -rh * 0.18);
          ctx.lineTo(-rw * 0.22, -rh * 0.60);
          ctx.lineTo(rw * 0.34, -rh * 0.50);
          ctx.lineTo(rw * 0.55, 0.05 * rh);
          ctx.lineTo(rw * 0.36, rh * 0.58);
          ctx.lineTo(-rw * 0.40, rh * 0.50);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = PAL.rockHighlight;
          ctx.globalAlpha = 0.52;
          ctx.beginPath();
          ctx.moveTo(-rw * 0.48, -rh * 0.18);
          ctx.lineTo(-rw * 0.20, -rh * 0.55);
          ctx.lineTo(rw * 0.30, -rh * 0.45);
          ctx.lineTo(rw * 0.16, -rh * 0.12);
          ctx.lineTo(-rw * 0.26, -rh * 0.06);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;

          ctx.strokeStyle = 'rgba(26, 20, 16, 0.72)';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.strokeStyle = 'rgba(30, 24, 20, 0.45)';
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(-rw * 0.1, -rh * 0.3);
          ctx.lineTo(rw * 0.08, rh * 0.28);
          ctx.stroke();

          ctx.restore();
        }

        if (isSteep) {
          ctx.strokeStyle = 'rgba(182, 128, 82, 0.40)';
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.moveTo(lx - 16, p.ly + 18);
          ctx.lineTo(lx + 20, p.ly + 18 + p.slope * 36);
          ctx.stroke();
        }
      }

      // Carved stone step-riser blocks on natural mountain staircase spans
      for (let lx = 6; lx < CHUNK_W - 6; lx += 8) {
        const p = sampleAt(lx);
        if (p.spanKind === 'steps' && p.absSlope > 0.22) {
          ctx.fillStyle = PAL.rockMid;
          ctx.strokeStyle = 'rgba(26, 20, 15, 0.78)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.rect(lx - 13, p.ly + 3, 26, 14);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = PAL.rockHighlight;
          ctx.globalAlpha = 0.55;
          ctx.fillRect(lx - 10, p.ly + 4, 20, 3.5);
          ctx.globalAlpha = 1;
        }
      }
    }

    static _drawSoilTexture(ctx, sampleAt, rng) {
      for (let i = 0; i < 185; i++) {
        const lx = 6 + rng() * (CHUNK_W - 12);
        const p = sampleAt(lx);
        const top = p.ly + 16;
        if (top >= CHUNK_H - 8) continue;
        const y = top + rng() * (CHUNK_H - top - 6);
        const r = 0.85 + rng() * 2.1;
        const pick = rng();
        if (pick < 0.48) ctx.fillStyle = 'rgba(22, 12, 7, 0.36)';
        else if (pick < 0.80) ctx.fillStyle = 'rgba(164, 118, 76, 0.26)';
        else ctx.fillStyle = 'rgba(218, 178, 134, 0.20)';
        ctx.beginPath();
        ctx.arc(lx, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(28, 16, 10, 0.36)';
      ctx.lineCap = 'round';
      for (let i = 0; i < 18; i++) {
        const lx = 20 + rng() * (CHUNK_W - 40);
        const p = sampleAt(lx);
        const y = p.ly + 32 + rng() * Math.max(12, CHUNK_H - p.ly - 46);
        const len = 14 + rng() * 32;
        ctx.lineWidth = 1.1 + rng() * 0.9;
        ctx.beginPath();
        ctx.moveTo(lx, y);
        ctx.quadraticCurveTo(lx + len * 0.45, y + p.slope * 10 + (rng() - 0.5) * 7, lx + len, y + p.slope * 18 + (rng() - 0.5) * 6);
        ctx.stroke();
      }
    }

    static _drawRoots(ctx, sampleAt, rng) {
      const rootCount = 7;
      for (let i = 0; i < rootCount; i++) {
        const rx = 34 + ((i + 0.25 + rng() * 0.5) / rootCount) * (CHUNK_W - 68);
        const p = sampleAt(rx);
        const startY = p.ly + 9;
        const depth = 38 + rng() * 72 + (p.absSlope > 0.07 ? 20 : 0);
        const dir = p.absSlope > 0.07 ? (p.slope > 0 ? 1 : -1) : (rng() < 0.5 ? -1 : 1);
        const endX = clamp(rx + dir * (18 + rng() * 40), 14, CHUNK_W - 14);
        const ctrlX = clamp(rx + dir * (7 + rng() * 22), 14, CHUNK_W - 14);
        const ctrlY = startY + depth * (0.45 + rng() * 0.2);

        ctx.strokeStyle = 'rgba(18, 10, 5, 0.48)';
        ctx.lineWidth = 5.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(rx + 2, startY + 2);
        ctx.quadraticCurveTo(ctrlX + 2, ctrlY + 2, endX + 2, startY + depth + 2);
        ctx.stroke();

        ctx.strokeStyle = PAL.rootMain;
        ctx.lineWidth = 4.2 + rng() * 1.8;
        ctx.beginPath();
        ctx.moveTo(rx, startY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, endX, startY + depth);
        ctx.stroke();

        ctx.strokeStyle = PAL.rootLight;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(rx - 0.8, startY + 2);
        ctx.quadraticCurveTo(ctrlX - 0.8, ctrlY - 1, endX - 0.6, startY + depth - 3);
        ctx.stroke();

        const forkX = (rx + ctrlX + endX) / 3;
        const forkY = startY + depth * 0.52;
        ctx.strokeStyle = PAL.rootDark;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(forkX, forkY);
        ctx.quadraticCurveTo(forkX - dir * 10, forkY + 12, forkX - dir * (14 + rng() * 16), forkY + 24 + rng() * 16);
        ctx.stroke();
      }
    }

    static _drawEmbeddedStones(ctx, sampleAt, rng) {
      for (let i = 0; i < 16; i++) {
        const rawSx = 26 + rng() * (CHUNK_W - 52);
        const p = sampleAt(rawSx);
        const top = p.ly + 24;
        if (top >= CHUNK_H - 18) continue;
        const sy = top + rng() * (CHUNK_H - top - 16);
        const sizeBoost = p.rocky > 0.25 ? 1.38 : 1.0;
        const rx = (5.5 + rng() * 12.5) * sizeBoost;
        const ry = (3.8 + rng() * 7.8) * sizeBoost;
        const sx = clamp(rawSx, rx + 8, CHUNK_W - rx - 8); // Never slice stones at chunk edges!
        const rot = p.slope * 0.4 + (rng() - 0.5) * 0.5;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rot);

        ctx.fillStyle = 'rgba(18, 11, 6, 0.54)';
        ctx.beginPath();
        ctx.ellipse(1.6, 2.3, rx + 1.6, ry + 1.3, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = rng() < 0.48 ? PAL.stoneMid : PAL.stoneDark;
        ctx.beginPath();
        ctx.moveTo(-rx, 0);
        ctx.quadraticCurveTo(-rx * 0.7, -ry * 1.05, 0, -ry);
        ctx.quadraticCurveTo(rx * 0.85, -ry * 0.9, rx, 0.1 * ry);
        ctx.quadraticCurveTo(rx * 0.75, ry * 1.05, -0.1 * rx, ry);
        ctx.quadraticCurveTo(-rx * 0.85, ry * 0.9, -rx, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = PAL.stoneLight;
        ctx.globalAlpha = 0.52;
        ctx.beginPath();
        ctx.ellipse(-rx * 0.18, -ry * 0.34, rx * 0.52, ry * 0.32, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.strokeStyle = 'rgba(28, 19, 13, 0.58)';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        ctx.restore();
      }
    }

    static _drawGrassSurface(ctx, pts, sampleAt, rng) {
      // 1. Contact occlusion shadow directly under overhanging turf
      ctx.fillStyle = PAL.overhangShadow;
      ctx.beginPath();
      ctx.moveTo(0, pts[0].ly + 7);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].lx, pts[i].ly + 7);
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i];
        const rockThin = 1 - p.rocky * 0.42;
        const hang = (20 + Math.sin(p.wx * 0.048) * 4.5 + Math.cos(p.wx * 0.11) * 2.5) * rockThin;
        ctx.lineTo(p.lx, p.ly + hang);
      }
      ctx.closePath();
      ctx.fill();

      // 2. Back deep-emerald turf ribbon
      ctx.fillStyle = PAL.grassDeep;
      ctx.beginPath();
      ctx.moveTo(0, pts[0].ly - 4);
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i];
        ctx.lineTo(p.lx, p.ly - 4 - Math.sin(p.wx * 0.055) * 1.6);
      }
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i];
        const rockThin = 1 - p.rocky * 0.42;
        const lip = (14.5 + Math.sin(p.wx * 0.048) * 4.2 + Math.cos(p.wx * 0.12) * 2.2) * rockThin;
        ctx.lineTo(p.lx, p.ly + lip);
      }
      ctx.closePath();
      ctx.fill();

      // 3. Main sunlit emerald turf body with wavy overhanging grass scallops
      const turfGrad = ctx.createLinearGradient(0, 100, 0, 290);
      turfGrad.addColorStop(0, PAL.grassBright);
      turfGrad.addColorStop(0.52, PAL.grassMid);
      turfGrad.addColorStop(1, PAL.grassDeep);
      ctx.fillStyle = turfGrad;
      ctx.beginPath();
      ctx.moveTo(0, pts[0].ly - 1);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].lx, pts[i].ly - 1);
      for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i];
        const rockThin = 1 - p.rocky * 0.46;
        const lip = (11.5 + Math.sin(p.wx * 0.048) * 4.0 + Math.cos(p.wx * 0.12) * 2.1) * rockThin;
        ctx.lineTo(p.lx, p.ly + lip);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = PAL.grassShadow;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const rockThin = 1 - p.rocky * 0.46;
        const lip = (11.5 + Math.sin(p.wx * 0.048) * 4.0 + Math.cos(p.wx * 0.12) * 2.1) * rockThin;
        if (i === 0) ctx.moveTo(p.lx, p.ly + lip);
        else ctx.lineTo(p.lx, p.ly + lip);
      }
      ctx.stroke();

      // 4. Sculpted overhanging grass tufts along slope edges
      for (let lx = 10; lx < CHUNK_W - 10; lx += 13 + Math.floor(rng() * 14)) {
        const p = sampleAt(lx);
        const y = p.ly + 6;
        const len = (8 + rng() * 11) * (1 - p.rocky * 0.35);
        const lean = (rng() - 0.5) * 6;
        ctx.fillStyle = rng() < 0.55 ? PAL.grassDeep : PAL.grassMid;
        ctx.beginPath();
        ctx.moveTo(lx - 3.4, y);
        ctx.quadraticCurveTo(lx + lean * 0.5, y + len * 0.65, lx + lean, y + len);
        ctx.quadraticCurveTo(lx + 2.4, y + len * 0.5, lx + 3.4, y);
        ctx.closePath();
        ctx.fill();
      }

      // 5. Layered individual grass blades
      for (let lx = 3; lx < CHUNK_W - 3; lx += 5 + Math.floor(rng() * 6)) {
        const p = sampleAt(lx);
        if (p.rocky > 0.58 && rng() < 0.44) continue;
        const y = p.ly;
        const h = 7 + rng() * 12;
        const bend = (rng() - 0.5) * 9;
        ctx.fillStyle = PAL.grassDeep;
        ctx.beginPath();
        ctx.moveTo(lx - 2.1, y + 2);
        ctx.quadraticCurveTo(lx + bend * 0.4, y - h * 0.55, lx + bend, y - h);
        ctx.quadraticCurveTo(lx + bend * 0.3 + 1.8, y - h * 0.45, lx + 2.1, y + 2);
        ctx.closePath();
        ctx.fill();
      }

      for (let lx = 4; lx < CHUNK_W - 4; lx += 6 + Math.floor(rng() * 7)) {
        const p = sampleAt(lx);
        if (p.rocky > 0.58 && rng() < 0.40) continue;
        const y = p.ly + 1;
        const h = 6 + rng() * 11;
        const bend = (rng() - 0.42) * 8;
        ctx.fillStyle = rng() < 0.46 ? PAL.grassLight : PAL.grassMid;
        ctx.beginPath();
        ctx.moveTo(lx - 1.8, y + 2);
        ctx.quadraticCurveTo(lx + bend * 0.4, y - h * 0.6, lx + bend, y - h);
        ctx.quadraticCurveTo(lx + bend * 0.25 + 1.4, y - h * 0.5, lx + 1.8, y + 2);
        ctx.closePath();
        ctx.fill();
      }

      // Warm sunlit rim highlight along top walkable contour
      ctx.strokeStyle = 'rgba(232, 255, 185, 0.44)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i].lx, pts[i].ly - 1);
        else ctx.lineTo(pts[i].lx, pts[i].ly - 1);
      }
      ctx.stroke();
    }

    static _drawSurfaceRocksAndPlants(ctx, sampleAt, rng) {
      // Mossy polygonal boulders & surface pebbles along rocky sections & slopes
      for (let i = 0; i < 11; i++) {
        const rawPx = 28 + rng() * (CHUNK_W - 56);
        const p = sampleAt(rawPx);
        const isRocky = p.rocky > 0.22;
        if (!isRocky && i > 4) continue;

        const py = p.ly + 2;
        const rx = (8 + rng() * 12) * (isRocky ? 1.38 : 1.0);
        const ry = (4.5 + rng() * 6) * (isRocky ? 1.3 : 1.0);
        const px = clamp(rawPx, rx + 8, CHUNK_W - rx - 8); // Never slice boulders at chunk edges!

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.slope * 0.55);

        ctx.fillStyle = 'rgba(18, 24, 14, 0.42)';
        ctx.beginPath();
        ctx.ellipse(1.5, 2.8, rx + 2.5, ry * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isRocky ? PAL.rockMid : PAL.stoneMid;
        ctx.beginPath();
        ctx.moveTo(-rx, ry * 0.35);
        ctx.lineTo(-rx * 0.72, -ry * 0.78);
        ctx.lineTo(0, -ry);
        ctx.lineTo(rx * 0.78, -ry * 0.65);
        ctx.lineTo(rx, ry * 0.35);
        ctx.quadraticCurveTo(0, ry * 0.9, -rx, ry * 0.35);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = isRocky ? PAL.rockHighlight : PAL.stoneLight;
        ctx.globalAlpha = 0.62;
        ctx.beginPath();
        ctx.moveTo(-rx * 0.68, -ry * 0.68);
        ctx.lineTo(0, -ry * 0.94);
        ctx.lineTo(rx * 0.68, -ry * 0.56);
        ctx.lineTo(rx * 0.22, -ry * 0.08);
        ctx.lineTo(-rx * 0.42, -ry * 0.06);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;

        if (rng() < 0.75) {
          ctx.fillStyle = PAL.moss;
          ctx.beginPath();
          ctx.ellipse(-rx * 0.34, -ry * 0.22, rx * 0.46, ry * 0.42, -0.18, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.strokeStyle = 'rgba(30, 24, 18, 0.62)';
        ctx.lineWidth = 1.3;
        ctx.stroke();

        ctx.restore();
      }

      // Small mountain fern & leafy plant tufts around terrain edges
      for (let i = 0; i < 8; i++) {
        const fx = 24 + rng() * (CHUNK_W - 48);
        const p = sampleAt(fx);
        const fy = p.ly + 2;
        for (let f = -2; f <= 2; f++) {
          const ang = f * 0.32 + p.slope * 0.4;
          const len = 8 + (2 - Math.abs(f)) * 3 + rng() * 4;
          ctx.strokeStyle = f % 2 === 0 ? PAL.grassMid : PAL.grassDeep;
          ctx.lineWidth = 1.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.quadraticCurveTo(fx + Math.sin(ang) * len * 0.6, fy - Math.cos(ang) * len * 0.7, fx + Math.sin(ang) * len, fy - Math.cos(ang) * len);
          ctx.stroke();
        }
      }
    }

    static _drawFlowersAndPetals(ctx, sampleAt, rng) {
      // Keep old procedural wildflowers very sparse (2 subtle accents/chunk, skipping rocky sections)
      // so the realistic Sakura Flower Studio clusters lead the visual atmosphere!
      for (let i = 0; i < 2; i++) {
        const fx = 40 + rng() * (CHUNK_W - 80);
        const p = sampleAt(fx);
        if (p.rockyFactor > 0.35) continue;
        const baseY = p.ly + 1;
        const stemH = 7 + rng() * 9;
        const lean = (rng() - 0.5) * 5;
        const spec = PAL.flowers[Math.floor(rng() * PAL.flowers.length)];

        ctx.strokeStyle = PAL.grassDeep;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(fx, baseY + 2);
        ctx.quadraticCurveTo(fx + lean * 0.4, baseY - stemH * 0.5, fx + lean, baseY - stemH);
        ctx.stroke();

        const bx = fx + lean;
        const by = baseY - stemH;
        const pr = 2.4 + rng() * 1.5;
        ctx.fillStyle = spec.petal;
        for (let k = 0; k < 5; k++) {
          const ang = (k / 5) * Math.PI * 2 + i;
          ctx.beginPath();
          ctx.arc(bx + Math.cos(ang) * pr * 0.85, by + Math.sin(ang) * pr * 0.85, pr * 0.68, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = spec.center;
        ctx.beginPath();
        ctx.arc(bx, by, pr * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = 0; i < 30; i++) {
        const px = 10 + rng() * (CHUNK_W - 20);
        const p = sampleAt(px);
        const py = p.ly - 1 + rng() * 11;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.slope * 0.6 + (rng() - 0.5) * 1.1);
        ctx.fillStyle = PAL.petals[Math.floor(rng() * PAL.petals.length)];
        ctx.globalAlpha = 0.82 + rng() * 0.16;
        ctx.beginPath();
        ctx.ellipse(0, 0, 2.6 + rng() * 2.4, 1.3 + rng() * 1.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // =========================================================================
  // 5. MAIN PLAYABLE SAKURA GROUND & HIKING TERRAIN CONTROLLER
  // =========================================================================
  class SakuraGroundFoundation {
    constructor(baseGroundY) {
      this.baseGroundY = baseGroundY || 560;
      this.chunkCache = new Map();
      this.platformCache = Object.create(null);
      this._actorFeetY = null;
      this.riverSystem = null;
      this.obstacleSystem = null;
      this._terrainLUT = new Float32Array(LUT_LEN);
      this._lutReady = false;
      this._lookaheadQueued = false;
      this._rebuildTerrainLUT();
      this.platforms = ELEVATED_PLATFORM_SPECS.map((s) => ({
        id: s.id,
        name: s.name,
        x1: s.x1,
        x2: s.x2,
        y: this.baseGroundY + s.dy,
        thickness: s.thickness,
        style: s.style,
        seed: s.seed
      }));
    }

    attachRiverSystem(riverSystem) {
      this.riverSystem = riverSystem;
      this.chunkCache.clear();
      this._rebuildTerrainLUT();
    }

    _rebuildTerrainLUT() {
      for (let x = 0; x < LUT_LEN; x++) {
        this._terrainLUT[x] = this._computeTerrainY(x);
      }
      this._lutReady = true;
    }

    _prewarmNextChunk(nextIdx) {
      if (this._lookaheadQueued || nextIdx < 0 || nextIdx > 26 || this.chunkCache.has(nextIdx)) return;
      this._lookaheadQueued = true;
      const run = () => {
        this._lookaheadQueued = false;
        if (!this.chunkCache.has(nextIdx)) this._getChunk(nextIdx);
      };
      if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 200 });
      else if (typeof setTimeout === 'function') setTimeout(run, 32);
    }

    attachObstacleSystem(obstacleSystem) {
      this.obstacleSystem = obstacleSystem;
    }

    attachBastionSystem(bastionSystem) {
      this.bastionSystem = bastionSystem;
    }

    /**
     * Supply active actor's feet Y from the game loop (keeps PlayerController 100% unmodified!)
     */
    setActorFeetY(feetY) {
      this._actorFeetY = feetY;
    }

    _getChunk(chunkIdx) {
      if (this.chunkCache.has(chunkIdx)) {
        const c = this.chunkCache.get(chunkIdx);
        this.chunkCache.delete(chunkIdx);
        this.chunkCache.set(chunkIdx, c);
        return c;
      }
      const baked = HikingChunkBaker.bake(chunkIdx, this.baseGroundY, (wx) => this.getTerrainY(wx));
      this.chunkCache.set(chunkIdx, baked);
      if (this.chunkCache.size > CHUNK_CACHE_MAX) {
        const oldestKey = this.chunkCache.keys().next().value;
        this.chunkCache.delete(oldestKey);
      }
      return baked;
    }

    _getPlatformSprite(plat) {
      if (!this.platformCache[plat.id]) {
        this.platformCache[plat.id] = ElevatedPlatformBaker.bake(plat);
      }
      return this.platformCache[plat.id];
    }

    /**
     * Exact base hiking terrain Y — O(1) Float32Array lookup with linear interpolation!
     */
    getTerrainY(x) {
      if (this._lutReady && x >= 0 && x < LUT_LEN - 1) {
        const xi = x | 0;
        const frac = x - xi;
        const lut = this._terrainLUT;
        return lut[xi] + (lut[xi + 1] - lut[xi]) * frac;
      }
      return this._computeTerrainY(x);
    }

    _computeTerrainY(x) {
      let y = this.baseGroundY + evalSpanElevation(x).dy;
      if (this.riverSystem) {
        const rivers = this.riverSystem.getRivers();
        for (let i = 0; i < rivers.length; i++) {
          const r = rivers[i];
          const bankMargin = 72;
          if (x < r.x1 - bankMargin || x > r.x2 + bankMargin) continue;

          // Smoothly blend outer riverbank approach to leftBankY / rightBankY (different elevations!)
          if (x < r.x1) {
            const t = smootherstep((x - (r.x1 - bankMargin)) / bankMargin);
            return y + (r.leftBankY - y) * t;
          }
          if (x > r.x2) {
            const t = smootherstep(((r.x2 + bankMargin) - x) / bankMargin);
            return y + (r.rightBankY - y) * t;
          }
          // Inside river channel: carve steep natural rocky/earthy riverbanks down to submerged riverbed
          const slopeW = 54;
          if (x < r.x1 + slopeW) {
            const t = smootherstep((x - r.x1) / slopeW);
            return r.leftBankY + (r.bedY - r.leftBankY) * t;
          }
          if (x > r.x2 - slopeW) {
            const t = smootherstep((r.x2 - x) / slopeW);
            return r.rightBankY + (r.bedY - r.rightBankY) * t;
          }
          return r.bedY;
        }
      }
      return y;
    }

    /**
     * Exact walkable collision surface Y (slopes + steps + wooden bridges + stepping stones + elevated platforms)
     */
    getSurfaceY(x, actorFeetY) {
      const groundY = this.getTerrainY(x);
      const feetY = actorFeetY !== undefined ? actorFeetY : this._actorFeetY;
      let bestY = groundY;

      // 1. Check walkable river crossings (wooden bridges & stepping stones)
      if (this.riverSystem) {
        const crossY = this.riverSystem.getWalkableCrossingY(x, feetY);
        if (crossY !== null && crossY < bestY) {
          bestY = crossY;
        }
      }

      // 2. Check standable obstacle tops, small rocky platforms & narrow elevated paths
      if (this.obstacleSystem) {
        const obsY = this.obstacleSystem.getSupportY(x, feetY);
        if (obsY !== null && obsY < bestY) {
          bestY = obsY;
        }
      }

      // 3. Check one-way elevated grassy platforms
      if (feetY !== undefined && feetY !== null) {
        for (let i = 0; i < this.platforms.length; i++) {
          const p = this.platforms[i];
          if (x >= p.x1 + 8 && x <= p.x2 - 8) {
            const u = clamp((x - p.x1) / Math.max(1, p.x2 - p.x1), 0, 1);
            const platY = p.y - Math.sin(u * Math.PI) * 3.5;
            if (feetY <= platY + 22 && platY < bestY) {
              bestY = platY;
            }
          }
        }
      }

      // 4. Check towering Sky Timber Bastion ledges & Cloudline Upper Highland
      if (this.bastionSystem) {
        const bastY = this.bastionSystem.getSupportY(x, feetY);
        if (bastY !== null && bastY < bestY) {
          bestY = bastY;
        }
      }

      return bestY;
    }

    getPlatforms() {
      return this.platforms;
    }

    /**
     * Draws realistic grounded support architecture beneath elevated grassy terraces
     * so ZERO platforms float in mid-air. Non-collidable background support (player walks freely underneath).
     */
    _drawPlatformSupport(ctx, p, sx1, sx2) {
      const w = sx2 - sx1;
      const topY = p.y + 18;
      const gLeft = this.getTerrainY(p.x1 + 26) + 10;
      const gRight = this.getTerrainY(p.x2 - 26) + 10;
      const gMid = this.getTerrainY((p.x1 + p.x2) * 0.5) + 10;
      const style = p.style || 'stone-arch';

      if (style === 'timber-deck') {
        // Traditional Japanese Cedar Mountain Terrace (posts, stone footings, horizontal beam & X-braces)
        const postOffsets = w > 300 ? [0.10, 0.37, 0.63, 0.90] : [0.12, 0.50, 0.88];
        const beamY = topY + 12;

        // Shaded cedar cross-beam under earth deck
        ctx.fillStyle = '#472c1b';
        ctx.fillRect(sx1 + 14, beamY - 5, w - 28, 10);
        ctx.fillStyle = '#6b452c';
        ctx.fillRect(sx1 + 14, beamY - 5, w - 28, 3.5);

        // Diagonal wooden X-bracing between outer bays
        ctx.strokeStyle = '#3f2617';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        for (let i = 0; i < postOffsets.length - 1; i++) {
          const ax = sx1 + w * postOffsets[i];
          const bx = sx1 + w * postOffsets[i + 1];
          const ag = this.getTerrainY(p.x1 + w * postOffsets[i]) + 4;
          const bg = this.getTerrainY(p.x1 + w * postOffsets[i + 1]) + 4;
          const span = bx - ax;
          if (span < 130) {
            ctx.beginPath();
            ctx.moveTo(ax, beamY + 4);
            ctx.lineTo(bx, Math.min(bg - 8, beamY + 48));
            ctx.moveTo(bx, beamY + 4);
            ctx.lineTo(ax, Math.min(ag - 8, beamY + 48));
            ctx.stroke();
          }
        }

        // Vertical weathered cedar timber posts + mossy stone base footings
        for (let i = 0; i < postOffsets.length; i++) {
          const wx = p.x1 + w * postOffsets[i];
          const px = sx1 + w * postOffsets[i];
          const footY = this.getTerrainY(wx) + 6;
          const postH = Math.max(18, footY - beamY);

          ctx.fillStyle = '#5a3924';
          ctx.fillRect(px - 6, beamY - 2, 12, postH);
          ctx.fillStyle = '#3a2214';
          ctx.fillRect(px + 2, beamY - 2, 4, postH);
          ctx.fillStyle = '#84593c';
          ctx.fillRect(px - 5, beamY - 2, 2.5, postH);

          // Rope lashing collar at top joint
          ctx.fillStyle = '#a88c62';
          ctx.fillRect(px - 7.5, beamY + 2, 15, 4);

          // Mossy granite footing stone anchored into soil
          ctx.fillStyle = '#5e5b54';
          ctx.beginPath();
          ctx.moveTo(px - 13, footY + 2);
          ctx.lineTo(px - 9, footY - 10);
          ctx.lineTo(px + 9, footY - 10);
          ctx.lineTo(px + 13, footY + 2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#559642';
          ctx.beginPath();
          ctx.ellipse(px - 2, footY - 10, 7, 2.6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (style === 'cliff-buttress') {
        // Natural Stratified Granite Cliff Buttress Pillars & Gnarled Roots anchored into hillside
        const drawButtress = (bx, footY, topW, botW) => {
          const topB = topY + 6;
          ctx.fillStyle = '#4e4b45';
          ctx.beginPath();
          ctx.moveTo(bx - botW * 0.5, footY + 4);
          ctx.lineTo(bx - topW * 0.58, topB + (footY - topB) * 0.45);
          ctx.lineTo(bx - topW * 0.5, topB);
          ctx.lineTo(bx + topW * 0.5, topB);
          ctx.lineTo(bx + topW * 0.56, topB + (footY - topB) * 0.52);
          ctx.lineTo(bx + botW * 0.5, footY + 4);
          ctx.closePath();
          ctx.fill();

          // Sunlit left stone edge + deep shaded right face
          ctx.fillStyle = 'rgba(166, 159, 148, 0.34)';
          ctx.beginPath();
          ctx.moveTo(bx - botW * 0.46, footY + 2);
          ctx.lineTo(bx - topW * 0.48, topB);
          ctx.lineTo(bx - topW * 0.08, topB);
          ctx.lineTo(bx - botW * 0.14, footY + 2);
          ctx.closePath();
          ctx.fill();

          // Rock strata crevices
          ctx.strokeStyle = 'rgba(26, 22, 18, 0.55)';
          ctx.lineWidth = 1.6;
          for (let r = 1; r <= 3; r++) {
            const ry = topB + ((footY - topB) * r) / 4;
            ctx.beginPath();
            ctx.moveTo(bx - topW * 0.45, ry);
            ctx.lineTo(bx + topW * 0.42, ry + (r % 2 === 0 ? 3 : -2));
            ctx.stroke();
          }

          // Twisting root gripping down the pillar into the soil
          ctx.strokeStyle = '#523420';
          ctx.lineWidth = 4.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(bx - topW * 0.2, topB + 2);
          ctx.quadraticCurveTo(bx - topW * 0.42, (topB + footY) * 0.55, bx - botW * 0.48, footY + 2);
          ctx.stroke();
        };

        drawButtress(sx1 + 42, gLeft, 36, 56);
        drawButtress(sx2 - 42, gRight, 38, 58);
      } else {
        // 'stone-arch': Natural Mossy Granite Cliff Archway framing a shaded pass-through beneath the terrace!
        const archTopY = topY + 20;
        const leftPillarX = sx1 + 18;
        const rightPillarX = sx2 - 18;
        const archInnerL = sx1 + Math.min(54, w * 0.22);
        const archInnerR = sx2 - Math.min(54, w * 0.22);

        // Deep shaded stone arch silhouette connecting terrace seamlessly into both earth foundations
        ctx.fillStyle = '#474440';
        ctx.beginPath();
        ctx.moveTo(leftPillarX - 10, gLeft + 4);
        ctx.lineTo(leftPillarX + 2, topY + 4);
        ctx.lineTo(rightPillarX - 2, topY + 4);
        ctx.lineTo(rightPillarX + 10, gRight + 4);
        ctx.lineTo(archInnerR + 8, gRight + 4);
        ctx.lineTo(archInnerR, Math.min(gMid - 12, archTopY + 34));
        ctx.quadraticCurveTo((archInnerL + archInnerR) * 0.5, archTopY - 12, archInnerL, Math.min(gMid - 12, archTopY + 34));
        ctx.lineTo(archInnerL - 8, gLeft + 4);
        ctx.closePath();
        ctx.fill();

        // Warm sunlit left inner stone masonry highlights
        ctx.fillStyle = 'rgba(168, 162, 150, 0.28)';
        ctx.beginPath();
        ctx.moveTo(leftPillarX - 6, gLeft + 2);
        ctx.lineTo(leftPillarX + 4, topY + 6);
        ctx.lineTo(leftPillarX + 22, topY + 6);
        ctx.lineTo(leftPillarX + 14, gLeft + 2);
        ctx.closePath();
        ctx.fill();

        // Subtle arched stone rib & mossy crevices
        ctx.strokeStyle = 'rgba(24, 20, 16, 0.55)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(archInnerL, Math.min(gMid - 12, archTopY + 34));
        ctx.quadraticCurveTo((archInnerL + archInnerR) * 0.5, archTopY - 12, archInnerR, Math.min(gMid - 12, archTopY + 34));
        ctx.stroke();

        // Mossy patches on arch shoulders
        ctx.fillStyle = '#4a8a38';
        ctx.beginPath();
        ctx.ellipse(leftPillarX + 14, gLeft - 14, 14, 5, -0.15, 0, Math.PI * 2);
        ctx.ellipse(rightPillarX - 14, gRight - 14, 14, 5, 0.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    /**
     * Frustum-culled 60/120 FPS renderer for sculpted hiking terrain + grounded elevated grassy terraces.
     */
    render(ctx, camX, logicalW, logicalH, time) {
      const firstChunk = Math.floor((camX - 24) / CHUNK_W);
      const lastChunk = Math.floor((camX + logicalW + 24) / CHUNK_W);

      // 1. Sculpted multi-elevation hiking terrain chunks (2-3 GPU drawImage calls!)
      const maxBaseChunk = 25; // Base terrain stops at Timber Bastion foundation; upper highland takes over above!
      const clampedLast = Math.min(lastChunk, maxBaseChunk);
      for (let cIdx = firstChunk; cIdx <= clampedLast; cIdx++) {
        const chunkCanvas = this._getChunk(cIdx);
        const screenX = Math.floor(cIdx * CHUNK_W - camX);
        ctx.drawImage(chunkCanvas, screenX, WORLD_TOP_Y, CHUNK_W + 1, CHUNK_H);
      }
      // Pre-warm the next chunk ahead during browser idle time so scrolling NEVER hitches!
      if (clampedLast + 1 <= maxBaseChunk) this._prewarmNextChunk(clampedLast + 1);

      // Live gentle wind-swaying sunlit grass tips along the visible hiking ridge
      const bladeStep = 34;
      const startX = Math.ceil((camX - 20) / bladeStep) * bladeStep;
      const endX = camX + logicalW + 20;
      ctx.strokeStyle = PAL.grassBright;
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      for (let wx = startX; wx <= endX; wx += bladeStep) {
        if (this.riverSystem && this.riverSystem.getRiverAt(wx)) continue;
        const sx = wx - camX;
        const sy = this.getTerrainY(wx);
        const sway = Math.sin(time * 2.1 + wx * 0.025) * 4.2 + Math.sin(time * 3.6 + wx * 0.06) * 1.4;
        const h = 8 + ((Math.abs(wx) * 13) % 7);
        ctx.moveTo(sx, sy + 1);
        ctx.quadraticCurveTo(sx + sway * 0.45, sy - h * 0.55, sx + sway, sy - h);
      }
      ctx.stroke();

      // 2. Grounded Elevated Grassy Terraces (Stone Archways / Cedar Timber Decks / Cliff Buttresses)
      for (let i = 0; i < this.platforms.length; i++) {
        const p = this.platforms[i];
        const sx1 = p.x1 - camX;
        const sx2 = p.x2 - camX;
        if (sx2 < -40 || sx1 > logicalW + 40) continue;

        const midWorldX = (p.x1 + p.x2) * 0.5;
        const groundBelowY = this.getTerrainY(midWorldX);
        const heightGap = Math.max(20, groundBelowY - p.y);
        const shadowAlpha = clamp(0.34 - heightGap * 0.001, 0.14, 0.30);
        ctx.fillStyle = `rgba(14, 18, 12, ${shadowAlpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(midWorldX - camX, groundBelowY + 5, (p.x2 - p.x1) * 0.48, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // Grounded architectural/natural support reaching all the way into the terrain below!
        this._drawPlatformSupport(ctx, p, sx1, sx2);

        const sp = this._getPlatformSprite(p);
        ctx.drawImage(sp.canvas, Math.floor(sx1 - sp.padX), Math.floor(p.y - sp.padTop), sp.cw, sp.ch);

        // Live wind-swaying grass tips along platform top
        ctx.strokeStyle = PAL.grassBright;
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let wx = p.x1 + 14; wx < p.x2 - 14; wx += 32) {
          const u = (wx - p.x1) / Math.max(1, p.x2 - p.x1);
          const sx = wx - camX;
          const sy = p.y - Math.sin(u * Math.PI) * 3.5;
          const sway = Math.sin(time * 2.4 + wx * 0.03) * 3.8;
          ctx.moveTo(sx, sy + 1);
          ctx.quadraticCurveTo(sx + sway * 0.45, sy - 5, sx + sway, sy - 9);
        }
        ctx.stroke();
      }
    }
  }

  window.SakuraGroundFoundation = SakuraGroundFoundation;
})();
