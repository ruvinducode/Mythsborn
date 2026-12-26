(function () {
  'use strict';

  /**
   * Crimson Slope Pond, Arched Taiko-Bashi Bridge & Bridge Lanterns
   * Modular component attached to SakuraTimberBastion.prototype.
   */

  const {
    TOWER_X1, TOWER_X2, TOWER_W, BASE_Y, SUMMIT_Y,
    CRIMSON_START_X, PAGODA_CX, PAGODA_GROUND_Y, UPPER_END_X,
    CRIMSON_POND, AREA10_SPANS,
    LAKE_X1, LAKE_X2, LAKE_WATER_Y, LAKE_BED_Y, BRIDGE_X1, BRIDGE_X2,
    clamp, makeRng, smootherstep,
    bakeSakuraCluster, bakeGreenFoliageCluster, bakeNaturalBranchLedge,
    bakeHighlandSakuraTree, bakeCrimsonCluster, bakeCrimsonSakuraTree
  } = window.SakuraBastionCore;

  // Pre-baked Pink & Orange Grove Sprites (ZERO green — strictly pink & sunset orange!)
  function bakePinkOrangeCluster(radius, seed, palette) {
    const pad = 22;
    const size = Math.ceil(radius * 2.4 + pad * 2);
    const c = document.createElement('canvas');
    c.width = size;
    c.height = Math.ceil(radius * 1.75 + pad * 2);
    const g = c.getContext('2d');
    const rng = makeRng(seed);
    const cx = c.width * 0.5;
    const cy = c.height * 0.54;

    // 3 rich pink/orange-only palettes (no green!)
    const palettes = {
      pink: [
        { count: 14, rMin: 0.24, rMax: 0.42, yOff: 0.16, color: '#8f244d' },
        { count: 18, rMin: 0.20, rMax: 0.36, yOff: 0.05, color: '#d94c7a' },
        { count: 22, rMin: 0.15, rMax: 0.29, yOff: -0.05, color: '#ff7da6' },
        { count: 16, rMin: 0.11, rMax: 0.21, yOff: -0.15, color: '#ffb5ce' },
        { count: 11, rMin: 0.07, rMax: 0.14, yOff: -0.22, color: '#ffe3ee' }
      ],
      orange: [
        { count: 14, rMin: 0.24, rMax: 0.42, yOff: 0.16, color: '#9c3614' },
        { count: 18, rMin: 0.20, rMax: 0.36, yOff: 0.05, color: '#e05c1e' },
        { count: 22, rMin: 0.15, rMax: 0.29, yOff: -0.05, color: '#ff8a36' },
        { count: 16, rMin: 0.11, rMax: 0.21, yOff: -0.15, color: '#ffb96e' },
        { count: 11, rMin: 0.07, rMax: 0.14, yOff: -0.22, color: '#ffe1b0' }
      ],
      blend: [
        { count: 14, rMin: 0.24, rMax: 0.42, yOff: 0.16, color: '#962848' },
        { count: 18, rMin: 0.20, rMax: 0.36, yOff: 0.05, color: '#df5554' },
        { count: 22, rMin: 0.15, rMax: 0.29, yOff: -0.05, color: '#ff8470' },
        { count: 16, rMin: 0.11, rMax: 0.21, yOff: -0.15, color: '#ffaf7a' },
        { count: 11, rMin: 0.07, rMax: 0.14, yOff: -0.22, color: '#ffdfc4' }
      ]
    };

    const layers = palettes[palette] || palettes.pink;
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
        g.ellipse(px, py, pr * 1.16, pr * 0.84, (rng() - 0.5) * 0.5, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Crisp fluttering blossom specks (strictly pink / orange)
    const speckA = palette === 'orange' ? '#ffd99e' : '#ffe4f0';
    const speckB = palette === 'pink' ? '#ff94b8' : '#ffa154';
    for (let i = 0; i < 28; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = (0.34 + rng() * 0.74) * radius;
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist * 0.60;
      g.fillStyle = rng() < 0.48 ? speckA : speckB;
      g.beginPath();
      g.ellipse(px, py, 3.3, 1.9, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  function bakePinkOrangeGroveTree(seed, palette, leanDir, tall) {
    const c = document.createElement('canvas');
    c.width = 340;
    c.height = tall ? 350 : 316;
    const g = c.getContext('2d');
    const rng = makeRng(seed);
    const cx = 170;
    const baseY = c.height - 14;
    const hScale = tall ? 1.14 : 1.0;
    const lean = leanDir * (tall ? 20 : 16);

    // Sculpted dark mahogany-cherry trunk curving gracefully
    g.lineCap = 'round';
    g.strokeStyle = '#241116';
    g.lineWidth = tall ? 24 : 28;
    g.beginPath();
    g.moveTo(cx, baseY);
    g.quadraticCurveTo(cx - lean * 0.45, baseY - 78 * hScale, cx + lean, baseY - 152 * hScale);
    g.stroke();

    g.strokeStyle = '#4b232a';
    g.lineWidth = tall ? 17 : 20;
    g.stroke();

    // Warm sunset orange-pink rimlight on bark
    g.strokeStyle = palette === 'orange' ? '#9e5038' : '#8c4452';
    g.lineWidth = 4.2;
    g.beginPath();
    g.moveTo(cx - 6, baseY - 6);
    g.quadraticCurveTo(cx - 6 - lean * 0.45, baseY - 78 * hScale, cx - 4 + lean, baseY - 148 * hScale);
    g.stroke();

    // Flared surface roots
    g.strokeStyle = '#381920';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(cx - 5, baseY - 10); g.quadraticCurveTo(cx - 18, baseY - 3, cx - 28, baseY + 1);
    g.moveTo(cx + 5, baseY - 10); g.quadraticCurveTo(cx + 18, baseY - 3, cx + 27, baseY + 1);
    g.stroke();

    // Spreading artistic boughs
    const branches = [
      [cx + lean * 0.55, baseY - 118 * hScale, cx - 72 + lean * 0.5, baseY - 180 * hScale],
      [cx + lean * 0.85, baseY - 134 * hScale, cx + 76 + lean * 0.5, baseY - 186 * hScale],
      [cx + lean * 0.78, baseY - 144 * hScale, cx - 6 + lean,        baseY - 218 * hScale]
    ];
    for (const [x1, y1, x2, y2] of branches) {
      g.strokeStyle = '#261217';
      g.lineWidth = 10.5;
      g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) * 0.5, y1 - 24, x2, y2); g.stroke();
      g.strokeStyle = '#562930';
      g.lineWidth = 6.0;
      g.stroke();
    }

    // Delicate weeping pink / orange blossom curtains hanging under the boughs
    const vineCol = palette === 'orange' ? 'rgba(224, 98, 36, 0.68)' : 'rgba(224, 78, 128, 0.70)';
    const dotA = palette === 'orange' ? '#ffcb80' : '#ffc4dc';
    const dotB = palette === 'pink' ? '#ff7aa8' : '#ff8c3a';
    for (let w = 0; w < 7; w++) {
      const wx = cx - 86 + w * 28 + lean * 0.4 + (rng() - 0.5) * 10;
      const wy = baseY - 166 * hScale + (w % 2) * 14;
      const wLen = 36 + rng() * 38;
      g.strokeStyle = vineCol;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(wx, wy);
      g.quadraticCurveTo(wx + 5, wy + wLen * 0.5, wx - 2, wy + wLen);
      g.stroke();
      for (let d = 1; d <= 5; d++) {
        const u = d / 5.2;
        g.fillStyle = d % 2 === 0 ? dotA : dotB;
        g.beginPath();
        g.arc(wx + Math.sin(u * 3.2) * 2.5, wy + wLen * u, 2.7, 0, Math.PI * 2);
        g.fill();
      }
    }

    // Lush layered pink / orange blossom canopy puffs
    const puffs = [
      { x: cx - 70 + lean * 0.5, y: baseY - 178 * hScale, r: 58 },
      { x: cx + 74 + lean * 0.5, y: baseY - 184 * hScale, r: 60 },
      { x: cx - 4 + lean,        y: baseY - 220 * hScale, r: 74 },
      { x: cx + 24 + lean * 0.7, y: baseY - 166 * hScale, r: 52 },
      { x: cx - 32 + lean * 0.6, y: baseY - 162 * hScale, r: 46 }
    ];
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      const sp = bakePinkOrangeCluster(p.r, seed + i * 127, palette);
      g.drawImage(sp, p.x - sp.width * 0.5, p.y - sp.height * 0.5);
    }

    // Soft fallen pink/orange petal cushion around root base (zero green!)
    g.fillStyle = palette === 'orange' ? '#e6783a' : '#e06794';
    g.beginPath();
    g.ellipse(cx - 15, baseY - 2, 18, 4.5, -0.08, 0, Math.PI * 2);
    g.ellipse(cx + 16, baseY - 1.5, 16, 4.2, 0.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = palette === 'orange' ? '#ffc480' : '#ffbfd6';
    g.beginPath();
    g.ellipse(cx - 6, baseY - 3, 10, 2.5, 0, 0, Math.PI * 2);
    g.fill();

    return c;
  }

  Object.assign(window.SakuraTimberBastion.prototype, {
    _getCrimsonGroveSprites() {
      if (this._crimsonGroveSprites) return this._crimsonGroveSprites;
      this._crimsonGroveSprites = {
        pinkL:   bakePinkOrangeGroveTree(9101, 'pink',   -1, false),
        pinkR:   bakePinkOrangeGroveTree(9107, 'pink',    1, true),
        orangeL: bakePinkOrangeGroveTree(9203, 'orange', -1, true),
        orangeR: bakePinkOrangeGroveTree(9211, 'orange',  1, false),
        blendL:  bakePinkOrangeGroveTree(9301, 'blend',  -1, false),
        blendR:  bakePinkOrangeGroveTree(9317, 'blend',   1, true)
      };
      return this._crimsonGroveSprites;
    },

    _drawPinkOrangeGroveBush(ctx, sx, sy, rx, ry, isOrange, seed) {
      // Soft flowering undergrowth bush — strictly pink & orange (ZERO green!)
      ctx.fillStyle = 'rgba(38, 12, 24, 0.30)';
      ctx.beginPath(); ctx.ellipse(sx, sy + 2, rx * 1.05, 5.5, 0, 0, Math.PI * 2); ctx.fill();

      // Deep shadowed base
      ctx.fillStyle = isOrange ? '#9c3818' : '#8c244c';
      ctx.beginPath();
      ctx.ellipse(sx, sy - ry * 0.42, rx, ry * 0.66, 0, 0, Math.PI * 2);
      ctx.ellipse(sx - rx * 0.45, sy - ry * 0.28, rx * 0.62, ry * 0.52, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + rx * 0.46, sy - ry * 0.28, rx * 0.60, ry * 0.50, 0, 0, Math.PI * 2);
      ctx.fill();

      // Vibrant mid-layer pink / orange foliage puffs
      ctx.fillStyle = isOrange ? '#ed6b24' : '#e6588a';
      ctx.beginPath();
      ctx.ellipse(sx - rx * 0.28, sy - ry * 0.56, rx * 0.56, ry * 0.54, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + rx * 0.26, sy - ry * 0.52, rx * 0.54, ry * 0.52, 0, 0, Math.PI * 2);
      ctx.ellipse(sx, sy - ry * 0.72, rx * 0.48, ry * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sunlit upper pink / tangerine highlight puffs
      ctx.fillStyle = isOrange ? '#ffab5e' : '#ffa6c6';
      ctx.beginPath();
      ctx.ellipse(sx - rx * 0.22, sy - ry * 0.72, rx * 0.36, ry * 0.30, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + rx * 0.18, sy - ry * 0.68, rx * 0.34, ry * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp blossom specks
      for (let i = 0; i < 6; i++) {
        const fx = sx + Math.sin(seed * 3.1 + i * 2.1) * rx * 0.68;
        const fy = sy - ry * (0.34 + ((i * 37) % 52) * 0.01);
        ctx.fillStyle = i % 2 === 0
          ? (isOrange ? '#ffe0a8' : '#ffe3ef')
          : (isOrange ? '#ff8b38' : '#ff76a4');
        ctx.beginPath(); ctx.arc(fx, fy, 2.3, 0, Math.PI * 2); ctx.fill();
      }
    },

    _renderCrimsonBridgeGrove(ctx, camX, camY, logicalW, logicalH, time) {
      const p = CRIMSON_POND;
      const groveX1 = p.bridgeX1 - 460; // ~23470
      const groveX2 = p.bridgeX2 + 460; // ~24970
      if (groveX2 < camX - 240 || groveX1 > camX + logicalW + 240) return;

      const sprites = this._getCrimsonGroveSprites();
      const baseRidgeY = this._getBasePlateauY((p.x1 + p.x2) * 0.5) - camY;
      ctx.save();

      // 1. Soft Misty Distant Pink & Orange Forest Backdrop Behind the Pond & Bridge Clearing
      const backCanopies = [
        { x: 23540, r: 96,  h: 165, col: 'rgba(176, 62, 102, 0.36)', hi: 'rgba(255, 142, 178, 0.26)' },
        { x: 23670, r: 108, h: 190, col: 'rgba(196, 84, 42, 0.34)',  hi: 'rgba(255, 168, 96, 0.25)' },
        { x: 23805, r: 98,  h: 175, col: 'rgba(182, 66, 106, 0.36)', hi: 'rgba(255, 152, 188, 0.26)' },
        { x: 23945, r: 92,  h: 158, col: 'rgba(198, 92, 50, 0.30)',  hi: 'rgba(255, 178, 114, 0.22)' },
        { x: 24100, r: 84,  h: 142, col: 'rgba(178, 68, 104, 0.26)', hi: 'rgba(255, 160, 190, 0.20)' },
        { x: 24240, r: 90,  h: 152, col: 'rgba(202, 96, 52, 0.26)',  hi: 'rgba(255, 182, 116, 0.20)' },
        { x: 24380, r: 86,  h: 146, col: 'rgba(180, 68, 106, 0.28)', hi: 'rgba(255, 156, 188, 0.22)' },
        { x: 24515, r: 96,  h: 168, col: 'rgba(196, 86, 44, 0.34)',  hi: 'rgba(255, 170, 98, 0.25)' },
        { x: 24655, r: 110, h: 194, col: 'rgba(178, 62, 104, 0.36)', hi: 'rgba(255, 146, 182, 0.26)' },
        { x: 24795, r: 102, h: 178, col: 'rgba(198, 86, 44, 0.34)',  hi: 'rgba(255, 168, 96, 0.25)' },
        { x: 24915, r: 92,  h: 160, col: 'rgba(176, 62, 102, 0.32)', hi: 'rgba(255, 142, 178, 0.24)' }
      ];
      for (let i = 0; i < backCanopies.length; i++) {
        const bc = backCanopies[i];
        const bx = bc.x - camX;
        if (bx < -160 || bx > logicalW + 160) continue;
        const by = this._getBasePlateauY(bc.x) - camY;
        // Soft distant trunk silhouette
        ctx.fillStyle = 'rgba(78, 30, 44, 0.30)';
        ctx.fillRect(bx - 6, by - bc.h + 26, 12, bc.h);
        // Misty pink / orange distant canopy cloud
        ctx.fillStyle = bc.col;
        ctx.beginPath();
        ctx.ellipse(bx, by - bc.h, bc.r, bc.r * 0.62, 0, 0, Math.PI * 2);
        ctx.ellipse(bx - bc.r * 0.55, by - bc.h + 18, bc.r * 0.64, bc.r * 0.44, 0, 0, Math.PI * 2);
        ctx.ellipse(bx + bc.r * 0.55, by - bc.h + 16, bc.r * 0.62, bc.r * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = bc.hi;
        ctx.beginPath();
        ctx.ellipse(bx - bc.r * 0.14, by - bc.h - bc.r * 0.22, bc.r * 0.62, bc.r * 0.30, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Warm golden-rose sunset mist band settling softly through the grove trunks
      const mistX = groveX1 - camX;
      const mistW = groveX2 - groveX1;
      const mistGrad = ctx.createLinearGradient(0, baseRidgeY - 120, 0, baseRidgeY + 12);
      mistGrad.addColorStop(0, 'rgba(255, 196, 168, 0)');
      mistGrad.addColorStop(0.65, 'rgba(255, 182, 160, 0.13)');
      mistGrad.addColorStop(1, 'rgba(255, 166, 152, 0.22)');
      ctx.fillStyle = mistGrad;
      ctx.fillRect(Math.max(-40, mistX), baseRidgeY - 120, Math.min(logicalW + 80, mistW), 132);

      // 2. Dense Multi-Depth Pink & Orange Grove Trees Framing Both Sides of the Crimson Bridge!
      const groveTrees = [
        // West bank little forest (back-to-front layered scales, strictly pink & orange!)
        { x: 23545, sp: 'pinkR',   scale: 0.96, flip:  1, lanterns: false },
        { x: 23620, sp: 'orangeL', scale: 1.08, flip:  1, lanterns: false },
        { x: 23705, sp: 'blendR',  scale: 0.92, flip:  1, lanterns: true  },
        { x: 23775, sp: 'pinkL',   scale: 1.14, flip: -1, lanterns: false },
        { x: 23850, sp: 'orangeR', scale: 1.02, flip:  1, lanterns: true  },
        // Hero arching Sakura Pink tree right beside the west bridgehead!
        { x: 23905, sp: 'pinkR',   scale: 1.18, flip:  1, lanterns: true  },

        // Hero arching Sunset Orange tree right beside the east bridgehead!
        { x: 24535, sp: 'orangeL', scale: 1.18, flip:  1, lanterns: true  },
        // East bank little forest
        { x: 24595, sp: 'pinkL',   scale: 1.02, flip:  1, lanterns: true  },
        { x: 24670, sp: 'blendL',  scale: 1.14, flip:  1, lanterns: false },
        { x: 24745, sp: 'orangeR', scale: 0.94, flip: -1, lanterns: true  },
        { x: 24825, sp: 'pinkR',   scale: 1.08, flip: -1, lanterns: false },
        { x: 24900, sp: 'orangeL', scale: 0.95, flip: -1, lanterns: false }
      ];

      for (let i = 0; i < groveTrees.length; i++) {
        const gt = groveTrees[i];
        const tsx = gt.x - camX;
        if (tsx < -260 || tsx > logicalW + 260) continue;
        const tsy = this._getBasePlateauY(gt.x) - camY;
        const img = sprites[gt.sp];
        const dw = img.width * gt.scale;
        const dh = img.height * gt.scale;

        ctx.save();
        ctx.translate(tsx, tsy + 14);
        if (gt.flip < 0) ctx.scale(-1, 1);
        ctx.drawImage(img, -dw * 0.5, -dh + 10, dw, dh);
        ctx.restore();

        // Warm glowing Chōchin lanterns hanging gently under key grove boughs!
        if (gt.lanterns) {
          this._drawJapaneseLantern(ctx, tsx - 42 * gt.scale, tsy - 148 * gt.scale, time, gt.x * 0.013, 0.88, i % 2 === 0);
          this._drawJapaneseLantern(ctx, tsx + 48 * gt.scale, tsy - 154 * gt.scale, time, gt.x * 0.013 + 1.8, 0.86, i % 2 !== 0);
        }
      }

      // 3. Diagonal Warm Sunset Light Shafts Filtering Through the Pink & Orange Grove Canopy
      for (let s = 0; s < 6; s++) {
        const sx = (s < 3 ? 23620 + s * 115 : 24570 + (s - 3) * 115) - camX;
        if (sx < -120 || sx > logicalW + 120) continue;
        const rayAlpha = 0.045 + 0.025 * Math.sin(time * 1.1 + s * 1.7);
        ctx.fillStyle = s % 2 === 0
          ? `rgba(255, 206, 152, ${rayAlpha.toFixed(3)})`
          : `rgba(255, 184, 204, ${rayAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(sx - 24, baseRidgeY - 270);
        ctx.lineTo(sx + 26, baseRidgeY - 270);
        ctx.lineTo(sx + 92, baseRidgeY + 12);
        ctx.lineTo(sx + 22, baseRidgeY + 12);
        ctx.closePath();
        ctx.fill();
      }

      // 4. Lush Pink & Orange Flowering Undergrowth Bushes Along Both Grove Banks (ZERO green!)
      const groveBushes = [
        { x: 23575, rx: 34, ry: 22, orange: false },
        { x: 23660, rx: 40, ry: 25, orange: true  },
        { x: 23745, rx: 32, ry: 20, orange: false },
        { x: 23820, rx: 38, ry: 24, orange: true  },
        { x: 23878, rx: 28, ry: 18, orange: false },
        { x: 24562, rx: 28, ry: 18, orange: true  },
        { x: 24625, rx: 38, ry: 24, orange: false },
        { x: 24710, rx: 34, ry: 21, orange: true  },
        { x: 24790, rx: 40, ry: 25, orange: false },
        { x: 24868, rx: 32, ry: 20, orange: true  }
      ];
      for (let i = 0; i < groveBushes.length; i++) {
        const gb = groveBushes[i];
        const bx = gb.x - camX;
        if (bx < -70 || bx > logicalW + 70) continue;
        const by = this._getBasePlateauY(gb.x) - camY + 4;
        this._drawPinkOrangeGroveBush(ctx, bx, by, gb.rx, gb.ry, gb.orange, i + 1);
      }

      // 5. Gently Falling Pink & Orange Blossom Petals Drifting Through the Bridge Grove!
      for (let pt = 0; pt < 22; pt++) {
        const span = groveX2 - groveX1;
        const fallT = ((time * (18 + (pt % 5) * 4) + pt * 47) % 240);
        const px = groveX1 + ((pt * 173 + time * (10 + (pt % 4) * 3)) % span) - camX + Math.sin(time * 1.8 + pt) * 14;
        if (px < -20 || px > logicalW + 20) continue;
        const py = baseRidgeY - 230 + fallT;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(time * (1.2 + (pt % 3) * 0.4) + pt);
        ctx.fillStyle = pt % 3 === 0 ? '#ff94b8' : (pt % 3 === 1 ? '#ffa252' : '#ffd2e4');
        ctx.beginPath();
        ctx.ellipse(-1.1, 0, 3.4, 1.7, -0.3, 0, Math.PI * 2);
        ctx.ellipse(1.1, 0.4, 2.9, 1.5, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    },

    _drawCrimsonBridgeLanternPost(ctx, x, y, scale, time, phase, side) {
      const s = scale || 1;
      const pulse = 0.84 + 0.16 * Math.sin(time * 3.2 + phase) + 0.05 * Math.sin(time * 7.4 + phase * 1.9);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);

      // Carved stone base plinth with moss tufts
      ctx.fillStyle = '#4e4850';
      ctx.strokeStyle = '#20181f';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-15, 2); ctx.lineTo(15, 2); ctx.lineTo(12, -8); ctx.lineTo(-12, -8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8b838e';
      ctx.fillRect(-11, -7, 22, 2.5);
      ctx.fillStyle = '#538a62';
      ctx.beginPath(); ctx.ellipse(-8, -7.5, 4.5, 1.8, -0.2, 0, Math.PI * 2); ctx.fill();

      // Tapered vermilion-lacquered cedar pillar with wood grain & bronze collars
      const postGrad = ctx.createLinearGradient(-5, 0, 5, 0);
      postGrad.addColorStop(0, '#4f1e20');
      postGrad.addColorStop(0.35, '#9d3832');
      postGrad.addColorStop(0.7, '#752725');
      postGrad.addColorStop(1, '#3c1518');
      ctx.fillStyle = postGrad;
      ctx.beginPath();
      ctx.moveTo(-5.5, -8); ctx.lineTo(5.5, -8); ctx.lineTo(4.2, -62); ctx.lineTo(-4.2, -62);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // Decorative forged bronze collar bands + gold studs
      for (const cy of [-14, -42, -58]) {
        ctx.fillStyle = '#36282a';
        ctx.fillRect(-5.8, cy, 11.6, 3.6);
        ctx.fillStyle = '#d9b166';
        ctx.fillRect(-4.8, cy + 0.9, 9.6, 1.5);
      }

      // Curved bracket arms (hijiki) supporting the shrine lantern chamber
      ctx.fillStyle = '#6b2826';
      ctx.beginPath();
      ctx.moveTo(-14, -62); ctx.quadraticCurveTo(-8, -58, -4, -54);
      ctx.lineTo(4, -54); ctx.quadraticCurveTo(8, -58, 14, -62);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // Layered warm golden-sunset shrine aura (no shadowBlur for crisp 60+ FPS!)
      ctx.fillStyle = `rgba(255, 162, 108, ${(0.12 * pulse).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(0, -76, 54, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255, 212, 136, ${(0.22 * pulse).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(0, -76, 32, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255, 240, 186, ${(0.34 * pulse).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(0, -76, 17, 0, Math.PI * 2); ctx.fill();

      // Shrine lantern platform (Chūdai)
      ctx.fillStyle = '#4a2324';
      ctx.beginPath(); ctx.roundRect(-14, -66, 28, 5, 1.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d4a65a';
      ctx.fillRect(-12, -65, 24, 1.4);

      // Glowing shoji-paper lantern firebox (Hibukuro) with inner flickering flame
      const paperGrad = ctx.createRadialGradient(0, -75, 2, 0, -75, 14);
      paperGrad.addColorStop(0, '#fffef0');
      paperGrad.addColorStop(0.45, '#ffdf8c');
      paperGrad.addColorStop(1, '#f59e56');
      ctx.fillStyle = paperGrad;
      ctx.beginPath();
      ctx.moveTo(-10, -66); ctx.lineTo(10, -66); ctx.lineTo(11.5, -86); ctx.lineTo(-11.5, -86);
      ctx.closePath(); ctx.fill();

      // Inner flickering candle flame
      const flk = Math.sin(time * 9.5 + phase) * 1.1;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(flk * 0.4, -75, 2.4, 4.4, flk * 0.08, 0, Math.PI * 2);
      ctx.fill();

      // Delicate dark-lacquer kumiko wooden lattice mullions
      ctx.strokeStyle = '#33191b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-10, -66); ctx.lineTo(-11.5, -86);
      ctx.moveTo(10, -66); ctx.lineTo(11.5, -86);
      ctx.moveTo(-3.6, -66); ctx.lineTo(-4.0, -86);
      ctx.moveTo(3.6, -66); ctx.lineTo(4.0, -86);
      ctx.moveTo(-10.8, -76); ctx.lineTo(10.8, -76);
      ctx.stroke();

      // Sweeping upturned double-curved Japanese temple roof (Kasa)
      ctx.fillStyle = '#2d2430';
      ctx.strokeStyle = '#18111a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-24, -84);
      ctx.quadraticCurveTo(-13, -89, 0, -98);
      ctx.quadraticCurveTo(13, -89, 24, -84);
      ctx.quadraticCurveTo(13, -82, 0, -84);
      ctx.quadraticCurveTo(-13, -82, -24, -84);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // Warm sunset ridge highlight & roof tile ribs
      ctx.strokeStyle = 'rgba(255, 198, 152, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-21, -85); ctx.quadraticCurveTo(-10, -90, 0, -97);
      ctx.stroke();
      ctx.strokeStyle = '#534357';
      ctx.lineWidth = 1.0;
      for (const rx of [-11, -5, 5, 11]) {
        ctx.beginPath(); ctx.moveTo(0, -96); ctx.lineTo(rx, -84.5); ctx.stroke();
      }

      // Gleaming gold lotus finial (Hōju) atop the roof
      ctx.fillStyle = '#e5be6c';
      ctx.strokeStyle = '#593b1a';
      ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.ellipse(0, -99, 4.2, 1.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-3.2, -100); ctx.quadraticCurveTo(-3.5, -104, 0, -108);
      ctx.quadraticCurveTo(3.5, -104, 3.2, -100); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.arc(-1, -103.5, 1.1, 0, Math.PI * 2); ctx.fill();

      // Swaying crimson silk corner tassels hanging from the roof eaves
      const tSway = Math.sin(time * 2.4 + phase) * 2.6;
      ctx.strokeStyle = '#c4323b';
      ctx.lineWidth = 1.5;
      for (const ex of [-20, 20]) {
        ctx.beginPath();
        ctx.moveTo(ex, -84);
        ctx.quadraticCurveTo(ex + tSway * 0.5, -77, ex + tSway, -71);
        ctx.stroke();
        ctx.fillStyle = '#e6bd6b';
        ctx.beginPath(); ctx.arc(ex, -83.5, 1.4, 0, Math.PI * 2); ctx.fill();
      }

      // Optional curved iron side bracket carrying a swaying Chōchin lantern!
      if (side) {
        const dir = side;
        ctx.strokeStyle = '#2d2024';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(dir * 4.5, -52);
        ctx.quadraticCurveTo(dir * 16, -60, dir * 24, -55);
        ctx.stroke();
        ctx.fillStyle = '#d9b166';
        ctx.beginPath(); ctx.arc(dir * 24, -55, 1.8, 0, Math.PI * 2); ctx.fill();
        this._drawJapaneseLantern(ctx, dir * 24, -55, time, phase + 1.3, 0.72, dir < 0);
      }

      ctx.restore();
    },

    _drawCrimsonRailLantern(ctx, x, y, scale, time, phase) {
      const s = scale || 1;
      const pulse = 0.82 + 0.18 * Math.sin(time * 3.0 + phase);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);

      // Soft warm amber glow halo
      ctx.fillStyle = `rgba(255, 178, 114, ${(0.14 * pulse).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(0, -18, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255, 224, 150, ${(0.28 * pulse).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(0, -18, 16, 0, Math.PI * 2); ctx.fill();

      // Bronze pedestal collar on top of railing post
      ctx.fillStyle = '#3a2426';
      ctx.strokeStyle = '#1b1114';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-7, -7, 14, 7);
      ctx.strokeRect(-7, -7, 14, 7);
      ctx.fillStyle = '#d8ae62';
      ctx.fillRect(-8, -9, 16, 2.5);

      // Glowing miniature shoji chamber
      ctx.fillStyle = '#ffdf8e';
      ctx.fillRect(-6.5, -24, 13, 15);
      ctx.fillStyle = '#fffbe0';
      ctx.beginPath(); ctx.ellipse(0, -16.5, 3, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#381c1e';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(-6.5, -24, 13, 15);
      ctx.beginPath();
      ctx.moveTo(0, -24); ctx.lineTo(0, -9);
      ctx.moveTo(-6.5, -16.5); ctx.lineTo(6.5, -16.5);
      ctx.stroke();

      // Curved miniature roof + golden finial
      ctx.fillStyle = '#322634';
      ctx.beginPath();
      ctx.moveTo(-14, -23);
      ctx.quadraticCurveTo(-7, -27, 0, -32);
      ctx.quadraticCurveTo(7, -27, 14, -23);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e5be6c';
      ctx.beginPath(); ctx.arc(0, -33.5, 2.4, 0, Math.PI * 2); ctx.fill();

      ctx.restore();
    },

    _renderCrimsonPond(ctx, camX, camY, logicalW, logicalH, time) {
      const p = CRIMSON_POND;
      if (p.x2 < camX - 140 || p.x1 > camX + logicalW + 140) return;
      const left = p.x1 - camX, right = p.x2 - camX;
      const spanW = right - left;
      const centerX = (left + right) * 0.5;
      const ridgeY = this._getBasePlateauY((p.x1 + p.x2) * 0.5) - camY;
      const waterY = ridgeY + p.waterOff;
      if (waterY > logicalH + 80 || waterY + 150 < -80) return;

      ctx.save();

      // 1. Rich Multi-Stop Sunset Sakura Pond Water Basin (clipped naturally by carved banks!)
      const water = ctx.createLinearGradient(0, waterY - 4, 0, waterY + 116);
      water.addColorStop(0, '#ffdeb8');
      water.addColorStop(0.14, '#f698a5');
      water.addColorStop(0.32, '#c46c86');
      water.addColorStop(0.54, '#844b6d');
      water.addColorStop(0.76, '#433559');
      water.addColorStop(0.92, '#251e3d');
      water.addColorStop(1, '#161229');
      ctx.fillStyle = water;
      ctx.fillRect(left - 34, waterY, spanW + 68, 122);

      // 2. Slanting Underwater Sunset Light Shafts & Caustic Beams
      for (let i = 0; i < 7; i++) {
        const sx = left + 36 + i * 64 + Math.sin(time * 0.65 + i * 1.4) * 14;
        const bw = 18 + (i % 3) * 10;
        const alpha = 0.06 + 0.045 * Math.sin(time * 1.7 + i * 1.9);
        ctx.fillStyle = `rgba(255, 224, 186, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(sx, waterY);
        ctx.lineTo(sx + bw, waterY);
        ctx.lineTo(sx + bw + 34, waterY + 98);
        ctx.lineTo(sx + 34, waterY + 98);
        ctx.closePath();
        ctx.fill();
      }

      // 3. Detailed Submerged Pondbed: Layered Cobbles, Caustics, Mossy Branch & Swaying Weeds
      for (let i = 0; i < 26; i++) {
        const rx = left + 18 + (i / 25) * (spanW - 36) + Math.sin(i * 3.1) * 8;
        const ry = waterY + 52 + ((i * 29) % 42);
        const rw = 5.5 + (i % 4) * 3.2;
        const rh = 2.6 + (i % 3) * 1.1;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(92, 68, 86, 0.72)' : (i % 2 === 0 ? 'rgba(62, 50, 74, 0.78)' : 'rgba(74, 62, 78, 0.70)');
        ctx.beginPath(); ctx.ellipse(rx, ry, rw, rh, (i % 5) * 0.14 - 0.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255, 210, 186, 0.14)';
        ctx.beginPath(); ctx.ellipse(rx - rw * 0.2, ry - rh * 0.3, rw * 0.45, rh * 0.34, 0, 0, Math.PI * 2); ctx.fill();
      }

      // Shimmering underwater caustic ovals dancing softly near the bed
      for (let i = 0; i < 10; i++) {
        const cx = left + 42 + i * 42 + Math.sin(time * 0.9 + i * 1.7) * 12;
        const cy = waterY + 58 + (i % 3) * 14;
        const ca = 0.08 + 0.06 * Math.sin(time * 2.1 + i * 1.3);
        ctx.strokeStyle = `rgba(255, 224, 190, ${ca.toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(cx, cy, 14 + (i % 3) * 5, 3.2, 0, 0, Math.PI * 2); ctx.stroke();
      }

      // Submerged mossy fallen Sakura branch on the left-center pondbed
      ctx.strokeStyle = 'rgba(48, 28, 36, 0.76)';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(left + 64, waterY + 86);
      ctx.quadraticCurveTo(left + 112, waterY + 72, left + 168, waterY + 88);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(84, 122, 78, 0.45)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(left + 84, waterY + 78);
      ctx.quadraticCurveTo(left + 114, waterY + 70, left + 144, waterY + 79);
      ctx.stroke();

      // Swaying submerged aquatic pond weeds anchored to the bed
      ctx.strokeStyle = 'rgba(66, 118, 86, 0.56)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < 14; i++) {
        const wx = left + 34 + i * 32 + (i % 2) * 6;
        const wy = waterY + 88 + (i % 3) * 5;
        const wh = 22 + (i % 4) * 7;
        const sw = Math.sin(time * 1.5 + i * 0.9) * 7;
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + sw * 0.5, wy - wh * 0.55, wx + sw, wy - wh);
      }
      ctx.stroke();

      // 4. Soft Rippling Reflection of the Arched Red Bridge + Warm Lantern Glow Reflections!
      const bx1 = p.bridgeX1 - camX, bx2 = p.bridgeX2 - camX;
      ctx.fillStyle = 'rgba(38, 16, 28, 0.28)';
      ctx.beginPath();
      ctx.moveTo(bx1 + 32, waterY + 12);
      ctx.quadraticCurveTo(centerX, waterY + 46, bx2 - 32, waterY + 12);
      ctx.lineTo(bx2 - 32, waterY + 26);
      ctx.quadraticCurveTo(centerX, waterY + 60, bx1 + 32, waterY + 26);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(138, 46, 52, 0.16)';
      ctx.beginPath();
      ctx.moveTo(bx1 + 48, waterY + 15);
      ctx.quadraticCurveTo(centerX, waterY + 48, bx2 - 48, waterY + 15);
      ctx.lineTo(bx2 - 48, waterY + 23);
      ctx.quadraticCurveTo(centerX, waterY + 55, bx1 + 48, waterY + 23);
      ctx.closePath(); ctx.fill();

      // Shimmering golden lantern reflections dancing on the water beneath bridge & bank lanterns!
      const lanternReflXs = [
        bx1 + 14,
        bx1 + (bx2 - bx1) * 0.25,
        centerX,
        bx1 + (bx2 - bx1) * 0.75,
        bx2 - 14
      ];
      for (let li = 0; li < lanternReflXs.length; li++) {
        const lx = lanternReflXs[li];
        const lPulse = 0.75 + 0.25 * Math.sin(time * 2.9 + li * 1.4);
        for (let r = 0; r < 6; r++) {
          const ry = waterY + 7 + r * 8.5;
          const rw = (22 - r * 2.4) * (0.85 + 0.25 * Math.sin(time * 2.6 + li + r * 1.1));
          const rx = lx + Math.sin(time * 2.2 + r * 1.5 + li) * (3 + r * 0.8);
          ctx.fillStyle = `rgba(255, 212, 134, ${((0.26 - r * 0.036) * lPulse).toFixed(3)})`;
          ctx.beginPath(); ctx.ellipse(rx, ry, Math.max(4, rw), 2.2, 0, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 5. Five High-Detail Japanese Koi Fish (Kohaku, Yamabuki Gold, Sanke Calico, Showa, Ivory)
      const koiSpecs = [
        { ox: 0.18, oy: 34, amp: 56, spd: 0.24, len: 16, body: '#e0584d', spot: '#fff5e6', fin: '#ffd8b0', darkSpot: false },
        { ox: 0.44, oy: 56, amp: 68, spd: -0.21, len: 18, body: '#f7efe2', spot: '#d94842', fin: '#f5d2be', darkSpot: true },
        { ox: 0.68, oy: 42, amp: 58, spd: 0.27, len: 15, body: '#e8ae48', spot: '#fff1b8', fin: '#f7d688', darkSpot: false },
        { ox: 0.32, oy: 74, amp: 48, spd: 0.19, len: 14, body: '#d4464c', spot: '#2c1e26', fin: '#f2b8a8', darkSpot: false },
        { ox: 0.78, oy: 66, amp: 52, spd: -0.23, len: 15.5, body: '#fff3dc', spot: '#eb9a49', fin: '#ffe8c4', darkSpot: false }
      ];
      for (let i = 0; i < koiSpecs.length; i++) {
        const ks = koiSpecs[i];
        const phase = time * Math.abs(ks.spd) + i * 1.9;
        const dx = Math.cos(phase) * ks.amp * (ks.spd < 0 ? -1 : 1);
        const kx = left + spanW * ks.ox + Math.sin(phase) * ks.amp;
        const ky = waterY + ks.oy + Math.sin(time * (0.58 + i * 0.06) + i * 2.1) * 6;
        const dir = dx >= 0 ? 1 : -1;
        const tailWag = Math.sin(time * (5.8 + i * 0.5) + i * 1.7) * 3.8;

        ctx.save();
        ctx.translate(kx, ky);
        ctx.scale(dir, 1);
        ctx.rotate(Math.sin(time * 0.5 + i) * 0.09);

        // Soft underwater fish shadow
        ctx.fillStyle = 'rgba(18, 12, 28, 0.24)';
        ctx.beginPath(); ctx.ellipse(-2, 6, ks.len * 0.85, 4.2, 0, 0, Math.PI * 2); ctx.fill();

        // Translucent pectoral fins
        ctx.fillStyle = ks.fin;
        ctx.globalAlpha = 0.65;
        ctx.beginPath(); ctx.moveTo(1, 3); ctx.quadraticCurveTo(-2, 11, -7, 4.5); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(1, -3); ctx.quadraticCurveTo(-2, -10, -7, -4.5); ctx.closePath(); ctx.fill();

        // Undulating forked koi tail
        ctx.globalAlpha = 0.86;
        ctx.fillStyle = ks.fin;
        ctx.beginPath();
        ctx.moveTo(-ks.len * 0.72, 0);
        ctx.quadraticCurveTo(-ks.len * 1.25, -6.5 + tailWag, -ks.len * 1.38, -2.5 + tailWag);
        ctx.quadraticCurveTo(-ks.len * 1.1, tailWag * 0.4, -ks.len * 1.35, 3.5 + tailWag);
        ctx.quadraticCurveTo(-ks.len * 1.2, 6.5 + tailWag, -ks.len * 0.72, 1.5);
        ctx.closePath(); ctx.fill();

        // Sleek koi body
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = ks.body;
        ctx.beginPath(); ctx.ellipse(0, 0, ks.len * 0.86, 5.2, 0, 0, Math.PI * 2); ctx.fill();

        // Distinct Japanese koi markings
        ctx.fillStyle = ks.spot;
        ctx.beginPath(); ctx.ellipse(2, -1.2, ks.len * 0.34, 2.8, -0.15, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(-5, 0.8, ks.len * 0.22, 2.2, 0.2, 0, Math.PI * 2); ctx.fill();
        if (ks.darkSpot) {
          ctx.fillStyle = 'rgba(36, 26, 36, 0.78)';
          ctx.beginPath(); ctx.ellipse(-1, 1.6, 2.6, 1.5, 0, 0, Math.PI * 2); ctx.fill();
        }
        // Subtle dorsal ridge highlight & eyes + barbels
        ctx.fillStyle = 'rgba(255, 250, 236, 0.42)';
        ctx.beginPath(); ctx.ellipse(1, -2.0, ks.len * 0.42, 1.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#25171d';
        ctx.beginPath(); ctx.arc(ks.len * 0.62, -1.6, 1.1, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(92, 42, 48, 0.55)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(ks.len * 0.82, 0.8); ctx.lineTo(ks.len * 1.04, 2.8);
        ctx.moveTo(ks.len * 0.82, -0.6); ctx.lineTo(ks.len * 1.04, -2.4);
        ctx.stroke();
        ctx.restore();
      }

      // 6. Floating Emerald Water-Lily Pads & Blooming Pink/Ivory Lotus Flowers
      const lilies = [
        { u: 0.13, rx: 16, hasLotus: true, ivory: false },
        { u: 0.21, rx: 12, hasLotus: false, ivory: false },
        { u: 0.36, rx: 15, hasLotus: true, ivory: true },
        { u: 0.63, rx: 14, hasLotus: false, ivory: false },
        { u: 0.79, rx: 17, hasLotus: true, ivory: false },
        { u: 0.87, rx: 12, hasLotus: false, ivory: false }
      ];
      for (let i = 0; i < lilies.length; i++) {
        const ll = lilies[i];
        const lx = left + spanW * ll.u + Math.sin(time * 0.9 + i * 1.7) * 3.5;
        const ly = waterY + 3 + Math.sin(time * 1.8 + i * 1.3) * 1.2;
        ctx.fillStyle = 'rgba(24, 16, 30, 0.32)';
        ctx.beginPath(); ctx.ellipse(lx + 1, ly + 2.5, ll.rx, ll.rx * 0.26, 0, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = i % 2 === 0 ? '#3e7d50' : '#4f8f5a';
        ctx.strokeStyle = '#1f442c';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(lx, ly, ll.rx, ll.rx * 0.27, 0, 0.25, Math.PI * 2 - 0.18);
        ctx.lineTo(lx, ly);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        // Subtle sunlit leaf highlight
        ctx.fillStyle = 'rgba(148, 212, 146, 0.32)';
        ctx.beginPath(); ctx.ellipse(lx - ll.rx * 0.22, ly - 0.8, ll.rx * 0.45, ll.rx * 0.11, -0.1, 0, Math.PI * 2); ctx.fill();

        if (ll.hasLotus) {
          ctx.fillStyle = ll.ivory ? '#ffe8df' : '#ff99bd';
          ctx.beginPath();
          ctx.ellipse(lx - 4.2, ly - 3.6, 5.2, 3.0, -0.32, 0, Math.PI * 2);
          ctx.ellipse(lx + 4.2, ly - 3.6, 5.2, 3.0, 0.32, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = ll.ivory ? '#fffaf2' : '#ffdbe9';
          ctx.beginPath(); ctx.ellipse(lx, ly - 5.2, 3.8, 4.5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffd866';
          ctx.beginPath(); ctx.arc(lx, ly - 3.6, 1.9, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 7. Three Glowing Floating Water Lanterns ("Tōrō Nagashi") Drifting Gently on the Pond!
      const floatLanterns = [
        { u: 0.27, phase: 0.4, spd: 0.45 },
        { u: 0.52, phase: 2.3, spd: 0.38 },
        { u: 0.72, phase: 4.1, spd: 0.50 }
      ];
      for (let i = 0; i < floatLanterns.length; i++) {
        const fl = floatLanterns[i];
        const fx = left + spanW * fl.u + Math.sin(time * fl.spd + fl.phase) * 14;
        const fy = waterY + 2.5 + Math.sin(time * 2.1 + fl.phase) * 1.1;
        const fp = 0.82 + 0.18 * Math.sin(time * 3.5 + fl.phase);

        // Warm golden aura & shimmering reflection trail directly beneath the floating lantern
        ctx.fillStyle = `rgba(255, 198, 122, ${(0.22 * fp).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(fx, fy - 5, 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(255, 224, 152, ${(0.26 * fp).toFixed(3)})`;
        ctx.beginPath(); ctx.ellipse(fx, fy + 6, 14, 3.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(255, 200, 126, ${(0.16 * fp).toFixed(3)})`;
        ctx.beginPath(); ctx.ellipse(fx + Math.sin(time * 2.8 + i) * 2, fy + 13, 9, 2.2, 0, 0, Math.PI * 2); ctx.fill();

        // Dark cedar floating base tray
        ctx.fillStyle = '#472824';
        ctx.strokeStyle = '#201014';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(fx - 9, fy); ctx.lineTo(fx + 9, fy); ctx.lineTo(fx + 7, fy + 3); ctx.lineTo(fx - 7, fy + 3);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        // Glowing translucent washi paper lantern cube
        ctx.fillStyle = '#ffe59c';
        ctx.fillRect(fx - 5.5, fy - 11, 11, 11);
        ctx.fillStyle = '#fffef0';
        ctx.beginPath(); ctx.ellipse(fx, fy - 5.5, 2.5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#6b362b';
        ctx.lineWidth = 1.0;
        ctx.strokeRect(fx - 5.5, fy - 11, 11, 11);
      }

      // 8. Drifting Sakura Petals & Delicate Concentric Water Ripples
      for (let i = 0; i < 20; i++) {
        const travel = (i * 67 + time * (4.5 + (i % 4) * 1.4)) % (spanW - 36);
        const px = left + 18 + travel;
        const py = waterY + 5 + ((i * 29) % 36) + Math.sin(time * 0.8 + i) * 1.6;
        if (i % 4 === 0) {
          const rp = ((time * 0.45 + i * 0.37) % 1);
          ctx.strokeStyle = `rgba(255, 224, 214, ${((1 - rp) * 0.24).toFixed(3)})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.ellipse(px, py + 1, 4 + rp * 14, 1.4 + rp * 3.2, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.sin(time * 0.5 + i) * 0.6 + i);
        ctx.fillStyle = i % 4 === 0 ? '#fff0d8' : (i % 3 === 0 ? '#f0869e' : '#ffc2ce');
        ctx.beginPath();
        ctx.ellipse(-1.2, 0, 3.2, 1.6, -0.3, 0, Math.PI * 2);
        ctx.ellipse(1.2, 0.4, 2.8, 1.4, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 9. Crisp Animated Sunset Waterline & Sparkling Surface Glints
      ctx.strokeStyle = 'rgba(255, 238, 214, 0.82)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let wx = left - 12; wx <= right + 12; wx += 18) {
        const wy = waterY + Math.sin(time * 2.8 + (wx + camX) * 0.04) * 1.4;
        if (wx === left - 12) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      for (let s = 0; s < 10; s++) {
        const glint = Math.max(0, Math.sin(time * 3.4 + s * 2.3));
        if (glint < 0.5) continue;
        const gx = left + 36 + s * 44;
        const gy = waterY + 3 + (s % 3) * 4;
        ctx.fillStyle = `rgba(255, 246, 224, ${((glint - 0.5) * 1.6).toFixed(2)})`;
        ctx.beginPath(); ctx.ellipse(gx, gy, 5.5 * glint, 1.3, 0, 0, Math.PI * 2); ctx.fill();
      }

      // 10. Tall Swaying Lakeside Reeds, Cattails & Violet-Crimson Water Irises Framing Both Banks
      const reedClusters = [left + 12, left + 38, right - 38, right - 12];
      for (let g = 0; g < reedClusters.length; g++) {
        const bx = reedClusters[g];
        for (let r = -2; r <= 2; r++) {
          const rx = bx + r * 5.5;
          const rh = 28 + ((Math.abs(r) + g) % 3) * 9;
          const sw = Math.sin(time * 2.0 + g * 1.4 + r * 0.7) * 4.5;
          ctx.strokeStyle = r % 2 === 0 ? '#4d6f48' : '#6f8f54';
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(rx, waterY + 8);
          ctx.quadraticCurveTo(rx + sw * 0.5, waterY - rh * 0.5, rx + sw, waterY - rh);
          ctx.stroke();
          if (r === 0) {
            ctx.fillStyle = '#5e3524';
            ctx.beginPath(); ctx.ellipse(rx + sw * 0.9, waterY - rh + 6, 2.5, 5.8, sw * 0.03, 0, Math.PI * 2); ctx.fill();
          } else if (r === 1 && g % 2 === 0) {
            // Blooming Japanese water iris (Hanashōbu)
            ctx.fillStyle = '#a84e8c';
            ctx.beginPath(); ctx.ellipse(rx + sw - 2, waterY - rh - 1, 3.2, 2.0, -0.4, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.ellipse(rx + sw + 2, waterY - rh - 1, 3.2, 2.0, 0.4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#ffd978';
            ctx.beginPath(); ctx.arc(rx + sw, waterY - rh - 2, 1.3, 0, Math.PI * 2); ctx.fill();
          }
        }
      }

      // 11. Skimming Evening Dragonflies Hovering Softly Above the Pond
      for (let d = 0; d < 2; d++) {
        const dx = left + spanW * (0.28 + d * 0.44) + Math.sin(time * (1.2 + d * 0.3) + d * 2.5) * 44;
        const dy = waterY - 14 - d * 10 + Math.cos(time * 2.4 + d * 1.8) * 6;
        const wh = 2.2 + Math.abs(Math.sin(time * 30 + d)) * 3.0;
        ctx.fillStyle = 'rgba(255, 238, 224, 0.72)';
        ctx.beginPath();
        ctx.ellipse(dx - 2, dy - 2.5, 5.0, wh, -0.25, 0, Math.PI * 2);
        ctx.ellipse(dx + 2, dy - 2.5, 5.0, wh, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = d === 0 ? '#d94858' : '#e8a248';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(dx - 5.5, dy); ctx.lineTo(dx + 5.5, dy); ctx.stroke();
      }

      ctx.restore();
    },

    _renderCrimsonBridge(ctx, camX, camY, logicalW, logicalH, time) {
      const p = CRIMSON_POND;
      if (p.bridgeX2 < camX - 160 || p.bridgeX1 > camX + logicalW + 160) return;
      const bx1 = p.bridgeX1 - camX, bx2 = p.bridgeX2 - camX;
      const span = bx2 - bx1;
      const centerX = (bx1 + bx2) * 0.5;
      const bankL = this.getCrimsonBridgeY(p.bridgeX1) - camY;
      const bankR = this.getCrimsonBridgeY(p.bridgeX2) - camY;
      const ridgeY = this._getBasePlateauY((p.x1 + p.x2) * 0.5) - camY;
      const waterY = ridgeY + p.waterOff;
      if (bankL > logicalH + 140 && bankR > logicalH + 140) return;

      const archY = (u) => (1 - u) * bankL + u * bankR - Math.sin(u * Math.PI) * 26;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 1. Submerged Tapered Cedar Support Pilings, Iron Collar Bands & Diagonal Cross-Bracing
      const pilingUs = [0.14, 0.30, 0.50, 0.70, 0.86];
      const pilingPts = [];
      for (let i = 0; i < pilingUs.length; i++) {
        const u = pilingUs[i];
        const px = bx1 + span * u;
        const topY = archY(u) + 8;
        const botY = waterY + 62 + Math.sin(i * 1.7) * 5;
        pilingPts.push({ x: px, topY, botY });

        // Back-depth shadow piling (gives authentic 3D bridge thickness!)
        ctx.fillStyle = '#2a1a1d';
        ctx.fillRect(px + 5, topY + 2, 7, botY - topY - 4);

        // Front main tapered weathered cedar piling
        const pGrad = ctx.createLinearGradient(px - 7, 0, px + 7, 0);
        pGrad.addColorStop(0, '#2c1b1d');
        pGrad.addColorStop(0.35, '#68443a');
        pGrad.addColorStop(0.75, '#4b2f2a');
        pGrad.addColorStop(1, '#261719');
        ctx.fillStyle = pGrad;
        ctx.strokeStyle = '#1d1115';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(px - 6.5, topY);
        ctx.lineTo(px + 6.5, topY);
        ctx.lineTo(px + 5.5, botY);
        ctx.lineTo(px - 5.5, botY);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        // Wood grain crack line
        ctx.strokeStyle = 'rgba(26, 14, 16, 0.65)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(px - 1.5, topY + 4);
        ctx.quadraticCurveTo(px + 1, (topY + botY) * 0.5, px - 1, botY - 8);
        ctx.stroke();

        // Darkened wet waterline & moss collar right where piling enters the pond
        ctx.fillStyle = 'rgba(22, 16, 26, 0.45)';
        ctx.fillRect(px - 6, waterY - 2, 12, botY - waterY + 2);
        ctx.fillStyle = 'rgba(76, 122, 74, 0.72)';
        ctx.beginPath(); ctx.ellipse(px, waterY - 1, 7.2, 3.2, 0, 0, Math.PI * 2); ctx.fill();

        // Forged iron reinforcement straps (kanagu) with bronze rivets
        for (const sy of [topY + 12, Math.min(waterY - 10, topY + 34)]) {
          if (sy > waterY - 4) continue;
          ctx.fillStyle = '#2d282e';
          ctx.fillRect(px - 7.5, sy, 15, 4);
          ctx.fillStyle = '#c49b5a';
          ctx.beginPath();
          ctx.arc(px - 4, sy + 2, 1.0, 0, Math.PI * 2);
          ctx.arc(px + 4, sy + 2, 1.0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Gentle lapping water ripple ring around each submerged piling
        const rp = 0.5 + 0.5 * Math.sin(time * 2.2 + i * 1.3);
        ctx.strokeStyle = `rgba(255, 224, 204, ${(0.24 + rp * 0.16).toFixed(2)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.ellipse(px, waterY + 2, 11 + rp * 4, 2.6, 0, 0, Math.PI * 2); ctx.stroke();
      }

      // Diagonal timber cross-bracing (sujikai) connecting adjacent pilings
      for (let i = 0; i < pilingPts.length - 1; i++) {
        const a = pilingPts[i], b = pilingPts[i + 1];
        const yBot = Math.min(waterY - 4, a.topY + 34);
        ctx.strokeStyle = '#3d2224';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(a.x + 3, a.topY + 6); ctx.lineTo(b.x - 3, yBot);
        ctx.moveTo(b.x - 3, b.topY + 6); ctx.lineTo(a.x + 3, yBot);
        ctx.stroke();
        ctx.strokeStyle = '#6f3e36';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(a.x + 3, a.topY + 5); ctx.lineTo(b.x - 3, yBot - 1);
        ctx.stroke();
        // Center bronze bolt
        const mx = (a.x + b.x) * 0.5;
        const my = ((a.topY + 6) + yBot) * 0.5;
        ctx.fillStyle = '#c9a058';
        ctx.beginPath(); ctx.arc(mx, my, 2.0, 0, Math.PI * 2); ctx.fill();
      }

      // 2. Mossy Carved Stone Bridgehead Abutments (Ishigaki) Anchoring Both Banks
      const drawStoneAbutment = (ax, ay, isLeft) => {
        const dir = isLeft ? 1 : -1;
        ctx.save();
        ctx.translate(ax, ay);
        // Ground contact shadow
        ctx.fillStyle = 'rgba(20, 12, 22, 0.36)';
        ctx.beginPath(); ctx.ellipse(dir * 6, 10, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
        // Interlocking granite abutment blocks
        const blocks = [
          { x: -24, y: 0, w: 22, h: 13, c: '#5e5864', hi: '#9c95a6' },
          { x: -3,  y: 1, w: 24, h: 13, c: '#524c58', hi: '#8d8696' },
          { x: -18, y: 12, w: 26, h: 14, c: '#48434e', hi: '#7c7686' },
          { x: 6,   y: 12, w: 20, h: 14, c: '#403b46', hi: '#716b7a' }
        ];
        for (let k = 0; k < blocks.length; k++) {
          const bl = blocks[k];
          const bx = isLeft ? bl.x : -bl.x - bl.w;
          ctx.fillStyle = bl.c;
          ctx.strokeStyle = '#201a24';
          ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.roundRect(bx, bl.y, bl.w, bl.h, 2.5); ctx.fill(); ctx.stroke();
          ctx.fillStyle = bl.hi;
          ctx.fillRect(bx + 2, bl.y + 1.5, bl.w - 4, 2.5);
        }
        // Velvety moss cushions & fallen crimson sakura petals on the stone ledges
        ctx.fillStyle = '#4e8a5c';
        ctx.beginPath(); ctx.ellipse(dir * 10, 2, 10, 3.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#70b374';
        ctx.beginPath(); ctx.ellipse(dir * 8, 1.2, 5.5, 1.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffadc2';
        ctx.beginPath(); ctx.ellipse(-dir * 8, 1, 3.2, 1.4, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(dir * 4, 12, 2.6, 1.2, -0.3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      };
      drawStoneAbutment(bx1 + 4, bankL + 2, true);
      drawStoneAbutment(bx2 - 4, bankR + 2, false);

      // 3. Layered Curved Main Arch Stringers (Keta) — Deep Shadow + Rich Vermilion Lacquer + Gold Trim
      const strokeArch = (yOff, width, style) => {
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.beginPath();
        for (let i = 0; i <= 32; i++) {
          const u = i / 32;
          const x = bx1 + span * u;
          const y = archY(u) + yOff;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };
      strokeArch(12, 11, '#261419'); // Underside dark shadow arch
      strokeArch(9, 8.5, '#612525'); // Lower structural beam
      strokeArch(5, 11, '#2d1519');  // Main stringer outline
      strokeArch(5, 7.5, '#a83c34'); // Rich vermilion-lacquered main arch beam
      strokeArch(2.5, 2.0, 'rgba(255, 186, 146, 0.42)'); // Warm sunset sheen

      // Decorative bronze arch joint plates & studs along the main arch beam
      for (let i = 1; i < 8; i++) {
        const u = i / 8;
        const jx = bx1 + span * u;
        const jy = archY(u) + 5;
        ctx.fillStyle = '#332326';
        ctx.fillRect(jx - 3, jy - 4, 6, 8);
        ctx.fillStyle = '#d9b166';
        ctx.beginPath(); ctx.arc(jx, jy - 1.5, 1.1, 0, Math.PI * 2); ctx.arc(jx, jy + 1.5, 1.1, 0, Math.PI * 2); ctx.fill();
      }

      // 4. Individual Hand-Laid Weathered Cedar Deck Planks (Aligned Exactly to getCrimsonBridgeY!)
      const plankCount = 24;
      for (let i = 0; i < plankCount; i++) {
        const u0 = i / plankCount;
        const u1 = (i + 0.92) / plankCount;
        const x0 = bx1 + span * u0;
        const x1 = bx1 + span * u1;
        const y0 = archY(u0);
        const y1 = archY(u1);

        ctx.fillStyle = i % 4 === 0 ? '#91503c' : (i % 3 === 0 ? '#784034' : (i % 2 === 0 ? '#85493a' : '#69372e'));
        ctx.strokeStyle = '#261518';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(x0, y0 - 1);
        ctx.lineTo(x1, y1 - 1);
        ctx.lineTo(x1, y1 + 6);
        ctx.lineTo(x0, y0 + 6);
        ctx.closePath(); ctx.fill(); ctx.stroke();

        // Warm sunset top bevel highlight on each plank
        ctx.strokeStyle = 'rgba(255, 212, 174, 0.34)';
        ctx.lineWidth = 1.0;
        ctx.beginPath(); ctx.moveTo(x0 + 1, y0); ctx.lineTo(x1 - 1, y1); ctx.stroke();

        // Occasional wood grain / knot detail & scattered fallen Sakura petals
        if (i % 5 === 2) {
          ctx.fillStyle = 'rgba(42, 22, 24, 0.65)';
          ctx.beginPath(); ctx.ellipse((x0 + x1) * 0.5, (y0 + y1) * 0.5 + 2.5, 2.2, 1.1, 0, 0, Math.PI * 2); ctx.fill();
        }
        if (i % 4 === 1) {
          ctx.fillStyle = i % 8 === 1 ? '#ffc4d4' : '#f28fa4';
          ctx.beginPath(); ctx.ellipse((x0 + x1) * 0.5, (y0 + y1) * 0.5 - 1.2, 3.0, 1.2, 0.15, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 5. Ornate Traditional Japanese Vermilion Railings (Kōran), Carved Lattice & Sculpted Giboshi Posts
      // Subtle far-side background rail for 3D bridge depth
      strokeArch(-24, 3.0, 'rgba(68, 26, 29, 0.52)');

      // Decorative vertical balusters & traditional diamond fretwork between railing posts
      for (let i = 1; i < 32; i++) {
        if (i % 4 === 0) continue;
        const u = i / 32;
        const sx = bx1 + span * u;
        const dy = archY(u);
        ctx.strokeStyle = '#6c2928';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(sx, dy - 1); ctx.lineTo(sx, dy - 26); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 168, 134, 0.25)';
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(sx - 0.7, dy - 2); ctx.lineTo(sx - 0.7, dy - 25); ctx.stroke();
      }

      // Lower tie-rail (Hirageta)
      strokeArch(-12, 6.2, '#2d1418');
      strokeArch(-12, 3.6, '#9e3832');
      strokeArch(-13.2, 1.0, 'rgba(255, 184, 148, 0.35)');

      // Sweeping upper vermilion handrail (Kasagi)
      strokeArch(-27, 8.6, '#281216');
      strokeArch(-27, 5.2, '#bd463a');
      strokeArch(-28.6, 1.4, 'rgba(255, 204, 168, 0.52)');

      // Nine sculpted main newel posts (Oyabashira) with bronze bands & ornate multi-part Golden Giboshi finials!
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        const sx = bx1 + span * u;
        const dy = archY(u);
        const isEnd = (i === 0 || i === 8);
        const postH = isEnd ? 34 : 30;
        const postW = isEnd ? 9.5 : 8;

        // Lacquered post body
        ctx.fillStyle = '#331518';
        ctx.fillRect(sx - postW * 0.5 - 1, dy - postH - 1, postW + 2, postH + 3);
        ctx.fillStyle = '#993530';
        ctx.fillRect(sx - postW * 0.5, dy - postH, postW, postH + 1);
        ctx.fillStyle = 'rgba(255, 188, 152, 0.34)';
        ctx.fillRect(sx - postW * 0.5 + 1, dy - postH + 1, 2.2, postH - 2);

        // Dark base collar & decorative gold band
        ctx.fillStyle = '#2d1c20';
        ctx.fillRect(sx - postW * 0.5 - 1.2, dy - 5, postW + 2.4, 5);
        ctx.fillStyle = '#d9b062';
        ctx.fillRect(sx - postW * 0.5 - 0.5, dy - postH + 4, postW + 1, 2.2);

        // Ornate sculpted Golden Giboshi lotus-bud finial (on posts without mid-bridge lanterns)
        if (i !== 2 && i !== 6) {
          const gy = dy - postH;
          ctx.fillStyle = '#5c3c1c';
          ctx.fillRect(sx - postW * 0.55, gy - 2.5, postW * 1.1, 2.8);
          ctx.fillStyle = '#d8ae5c';
          ctx.strokeStyle = '#4f3318';
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(sx - 4.4, gy - 2.5);
          ctx.bezierCurveTo(sx - 6.2, gy - 7.5, sx - 2.5, gy - 11.5, sx, gy - 14.5);
          ctx.bezierCurveTo(sx + 2.5, gy - 11.5, sx + 6.2, gy - 7.5, sx + 4.4, gy - 2.5);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          // Gold specular gleam
          ctx.fillStyle = '#fff3c4';
          ctx.beginPath(); ctx.ellipse(sx - 1.6, gy - 7.8, 1.3, 2.6, -0.2, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 6. Mid-Arch Sculpted Bridge Rail Lanterns (u = 0.25 and u = 0.75)
      this._drawCrimsonRailLantern(ctx, bx1 + span * 0.25, archY(0.25) - 30, 1.0, time, 0.9);
      this._drawCrimsonRailLantern(ctx, bx1 + span * 0.75, archY(0.75) - 30, 1.0, time, 3.1);

      // 7. Festive Overhead Arched Lantern Rope & 5 Swaying Glowing Chōchin Paper Lanterns!
      const ropeLX = bx1 + 12, ropeLY = bankL - 86;
      const ropeRX = bx2 - 12, ropeRY = bankR - 86;
      const ropeMidY = Math.min(bankL, bankR) - 102;
      ctx.strokeStyle = '#3b2022';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(ropeLX, ropeLY);
      ctx.quadraticCurveTo(centerX, ropeMidY, ropeRX, ropeRY);
      ctx.stroke();

      for (let k = 1; k <= 5; k++) {
        const t = k / 6;
        const omt = 1 - t;
        const gx = omt * omt * ropeLX + 2 * omt * t * centerX + t * t * ropeRX;
        const gy = omt * omt * ropeLY + 2 * omt * t * ropeMidY + t * t * ropeRY;
        this._drawJapaneseLantern(ctx, gx, gy, time, k * 1.15, 0.94, k % 2 === 1);
      }

      // 8. Two Grand Carved Vermilion Bridgehead Shrine Lantern Posts (with Side-Hanging Chōchin!)
      this._drawCrimsonBridgeLanternPost(ctx, bx1 + 12, bankL - 2, 1.05, time, 0.4, -1);
      this._drawCrimsonBridgeLanternPost(ctx, bx2 - 12, bankR - 2, 1.05, time, 2.6, 1);

      // 9. Warm Golden Fireflies Drifting Lazily Around the Glowing Bridge Lanterns
      for (let f = 0; f < 10; f++) {
        const u = 0.04 + (f / 9) * 0.92;
        const fx = bx1 + span * u + Math.sin(time * (0.9 + (f % 3) * 0.3) + f * 1.8) * 18;
        const fy = archY(u) - 36 - (f % 4) * 16 + Math.cos(time * 1.4 + f * 2.1) * 9;
        const glow = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 3.6 + f * 1.9));
        ctx.fillStyle = `rgba(255, 214, 128, ${(glow * 0.30).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(fx, fy, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(255, 250, 214, ${(glow * 0.92).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(fx, fy, 1.6, 0, Math.PI * 2); ctx.fill();
      }

      ctx.restore();
    }
  });
})();
