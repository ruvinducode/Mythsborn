(function () {
  'use strict';

  /**
   * Evening Sakura Pagoda Fallback, Crimson Torii Gates, Stone Toro & Chochin Lanterns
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

  Object.assign(window.SakuraTimberBastion.prototype, {
    // =========================================================================
    // 5B2. PRE-BAKED MONUMENTAL 4-TIER EVENING SAKURA PAGODA CITADEL ("TENSHUKAKU")
    //      Baked ONCE offscreen (~1180x700 -> <0.15ms/frame blit!) with Ishigaki stone base,
    //      4 climbable stories, glowing Shoji screens, Kawara curved eaves, Golden Shachihoko
    //      roof finials, ancient crimson Sakura trees & an 800px Top Roof Boss Arena!
    // =========================================================================
    _getPagodaSprite() {
      if (this._pagodaCanvas) return this._pagodaCanvas;

      const W = 1220;
      const H = 720;
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const g = c.getContext('2d');
      const rng = makeRng(88421);
      const cx = W * 0.5;   // maps to PAGODA_CX (27580)
      const baseY = 672;    // maps to PAGODA_GROUND_Y (-784)

      // Helper: draw curved Japanese Kawara tiled pagoda roof with upturned eaves & golden sunset rim!
      const drawPagodaRoof = (yTop, halfTopW, halfBotW, thickness, hasTileRibs, isBossDeck) => {
        const yBot = yTop + thickness;
        // Underside deep twilight shadow
        g.fillStyle = '#180d1a';
        g.beginPath();
        g.moveTo(cx - halfBotW - 14, yBot + 4);
        g.lineTo(cx + halfBotW + 14, yBot + 4);
        g.lineTo(cx + halfBotW - 12, yBot + 15);
        g.lineTo(cx - halfBotW + 12, yBot + 15);
        g.closePath();
        g.fill();

        // Main sweeping curved dark-indigo/plum glazed Kawara roof body
        const rGrad = g.createLinearGradient(0, yTop - 8, 0, yBot + 6);
        rGrad.addColorStop(0.0, isBossDeck ? '#4d2d4a' : '#402642');
        rGrad.addColorStop(0.45, '#2b1a33');
        rGrad.addColorStop(1.0, '#190e21');
        g.fillStyle = rGrad;
        g.strokeStyle = '#120814';
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(cx - halfTopW, yTop);
        g.lineTo(cx + halfTopW, yTop);
        // Sweeping upturned right dragon-tail eave!
        g.quadraticCurveTo(cx + (halfTopW + halfBotW) * 0.52, yBot - 4, cx + halfBotW + 22, yBot - 9);
        g.lineTo(cx + halfBotW + 10, yBot + 5);
        g.lineTo(cx - halfBotW - 10, yBot + 5);
        g.lineTo(cx - halfBotW - 22, yBot - 9);
        // Sweeping upturned left dragon-tail eave!
        g.quadraticCurveTo(cx - (halfTopW + halfBotW) * 0.52, yBot - 4, cx - halfTopW, yTop);
        g.closePath();
        g.fill();
        g.stroke();

        // Sculpted vertical Kawara ceramic roof tile ribs catching warm sunset rose-gold light!
        if (hasTileRibs) {
          g.strokeStyle = 'rgba(255, 184, 148, 0.24)';
          g.lineWidth = 1.4;
          const ribStep = 20;
          for (let dx = -halfTopW + 14; dx <= halfTopW - 14; dx += ribStep) {
            const frac = dx / Math.max(1, halfTopW);
            const botX = cx + frac * halfBotW;
            g.beginPath();
            g.moveTo(cx + dx, yTop + 2);
            g.lineTo(botX, yBot + 3);
            g.stroke();
          }
          // Scalloped circular Kawara eave end-caps (Nokimarugawara) along lower eave edge
          g.fillStyle = '#c9886b';
          for (let dx = -halfBotW + 4; dx <= halfBotW - 4; dx += 18) {
            g.beginPath();
            g.arc(cx + dx, yBot + 3, 3.0, 0, Math.PI * 2);
            g.fill();
          }
        }

        // Gleaming sunset-gold ridge beam crest & upturned eave tip ornaments!
        g.strokeStyle = isBossDeck ? '#ffcf8a' : '#e89d76';
        g.lineWidth = isBossDeck ? 3.2 : 2.2;
        g.beginPath();
        g.moveTo(cx - halfTopW + 2, yTop + 1);
        g.lineTo(cx + halfTopW - 2, yTop + 1);
        g.stroke();

        // Gold ornamental eave corner caps
        g.fillStyle = '#f2ba68';
        g.beginPath();
        g.arc(cx - halfBotW - 18, yBot - 7, 3.6, 0, Math.PI * 2);
        g.arc(cx + halfBotW + 18, yBot - 7, 3.6, 0, Math.PI * 2);
        g.fill();
      };

      // Helper: draw glowing warm evening Shoji lattice window panel
      const drawShojiWindow = (wx, wy, ww, wh, isArch) => {
        // Warm interior golden lantern glow halo
        g.fillStyle = 'rgba(255, 198, 112, 0.22)';
        g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
        const wGrad = g.createLinearGradient(0, wy, 0, wy + wh);
        wGrad.addColorStop(0, '#fff2ba');
        wGrad.addColorStop(0.55, '#ffc86b');
        wGrad.addColorStop(1, '#e88b46');
        g.fillStyle = wGrad;
        g.strokeStyle = '#30141a';
        g.lineWidth = 2.0;
        if (isArch) {
          g.beginPath();
          g.moveTo(wx, wy + wh);
          g.lineTo(wx, wy + wh * 0.42);
          g.quadraticCurveTo(wx, wy, wx + ww * 0.5, wy);
          g.quadraticCurveTo(wx + ww, wy, wx + ww, wy + wh * 0.42);
          g.lineTo(wx + ww, wy + wh);
          g.closePath();
          g.fill(); g.stroke();
        } else {
          g.fillRect(wx, wy, ww, wh);
          g.strokeRect(wx, wy, ww, wh);
        }
        // Fine dark cedar Shoji Kumiko lattice bars
        g.strokeStyle = 'rgba(54, 24, 24, 0.72)';
        g.lineWidth = 1.2;
        const cols = Math.max(2, Math.round(ww / 14));
        const rows = Math.max(2, Math.round(wh / 14));
        for (let i = 1; i < cols; i++) {
          const lx = wx + (ww * i) / cols;
          g.beginPath(); g.moveTo(lx, wy + (isArch ? 5 : 0)); g.lineTo(lx, wy + wh); g.stroke();
        }
        for (let j = 1; j < rows; j++) {
          const ly = wy + (wh * j) / rows;
          g.beginPath(); g.moveTo(wx + (isArch && j === 1 ? 4 : 0), ly); g.lineTo(wx + ww - (isArch && j === 1 ? 4 : 0), ly); g.stroke();
        }
      };

      // Helper: draw ornate vermilion balcony railing (Kōran) with golden giboshi knobs
      const drawBalconyRail = (rx1, rx2, ry) => {
        g.strokeStyle = '#2d0f16';
        g.lineWidth = 5.0;
        g.beginPath();
        g.moveTo(rx1, ry - 18); g.lineTo(rx2, ry - 18);
        g.moveTo(rx1, ry - 9);  g.lineTo(rx2, ry - 9);
        g.stroke();
        g.strokeStyle = '#bf2c38';
        g.lineWidth = 3.0;
        g.stroke();
        for (let px = rx1; px <= rx2; px += 46) {
          g.fillStyle = '#a82330';
          g.fillRect(px - 2.5, ry - 22, 5, 22);
          g.fillStyle = '#f5c26b';
          g.beginPath(); g.arc(px, ry - 23, 3.2, 0, Math.PI * 2); g.fill();
        }
      };

      // 1. GIANT ANCIENT CRIMSON SAKURA TREES FLANKING & ARCHING BEHIND THE CITADEL!
      const drawBackSakuraWing = (side) => {
        const tx = cx + side * 448;
        g.lineCap = 'round';
        g.strokeStyle = '#1f0e14';
        g.lineWidth = 36;
        g.beginPath();
        g.moveTo(tx, baseY + 6);
        g.quadraticCurveTo(tx + side * 26, baseY - 150, tx - side * 12, baseY - 310);
        g.stroke();
        g.strokeStyle = '#422029';
        g.lineWidth = 24;
        g.stroke();

        // Sweeping giant blossoms arching gracefully beside & above the eaves
        const branchEndX = tx - side * 95;
        const branchEndY = baseY - 395;
        g.strokeStyle = '#261118';
        g.lineWidth = 15;
        g.beginPath();
        g.moveTo(tx - side * 8, baseY - 285);
        g.quadraticCurveTo(tx - side * 46, baseY - 355, branchEndX, branchEndY);
        g.stroke();
        g.strokeStyle = '#4e2630';
        g.lineWidth = 9;
        g.stroke();

        const puffs = [
          { x: tx + side * 34, y: baseY - 295, r: 78 },
          { x: tx - side * 32, y: baseY - 355, r: 86 },
          { x: tx - side * 96, y: baseY - 404, r: 68 },
          { x: tx + side * 66, y: baseY - 225, r: 62 }
        ];
        for (let i = 0; i < puffs.length; i++) {
          const p = puffs[i];
          const sp = bakeCrimsonCluster(p.r, 9400 + (side > 0 ? 500 : 0) + i * 73);
          g.drawImage(sp, p.x - sp.width * 0.5, p.y - sp.height * 0.5);
        }
      };
      drawBackSakuraWing(-1);
      drawBackSakuraWing(1);

      // 2. MONUMENTAL SLOPED JAPANESE CASTLE STONE FOUNDATION (Ishigaki: baseY-88 .. baseY+6)
      const fTopY = baseY - 88;
      const fGrad = g.createLinearGradient(0, fTopY, 0, baseY + 6);
      fGrad.addColorStop(0, '#6a5364');
      fGrad.addColorStop(0.5, '#47364a');
      fGrad.addColorStop(1, '#2b1e30');
      g.fillStyle = fGrad;
      g.strokeStyle = '#170d1c';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(cx - 432, fTopY);
      g.lineTo(cx + 432, fTopY);
      g.lineTo(cx + 468, baseY + 6);
      g.lineTo(cx - 468, baseY + 6);
      g.closePath();
      g.fill();
      g.stroke();

      // Interlocking hand-cut polygonal Ishigaki castle masonry stones!
      g.save();
      g.clip();
      for (let row = 0; row < 4; row++) {
        const sy = fTopY + row * 23;
        let sx = cx - 472 + (row % 2) * 20;
        while (sx < cx + 472) {
          const sw = 38 + rng() * 34;
          const sh = 21 + rng() * 4;
          const tone = rng();
          g.fillStyle = tone < 0.34 ? '#755c6d' : (tone < 0.72 ? '#594459' : '#433247');
          g.fillRect(sx + 1, sy + 1, sw - 2, sh - 2);
          g.fillStyle = 'rgba(255, 206, 178, 0.22)';
          g.fillRect(sx + 2, sy + 2, sw - 4, 3.2);
          g.strokeStyle = 'rgba(20, 10, 24, 0.75)';
          g.lineWidth = 1.4;
          g.strokeRect(sx + 1, sy + 1, sw - 2, sh - 2);
          sx += sw;
        }
      }
      g.restore();

      // Grand Central Stone Staircase ascending into the Vermilion Entrance Gate!
      g.fillStyle = '#7d6372';
      g.strokeStyle = '#1b0f20';
      g.lineWidth = 1.8;
      for (let st = 0; st < 6; st++) {
        const sw = 124 + st * 14;
        const sy = fTopY + 14 + st * 12;
        g.fillStyle = st % 2 === 0 ? '#8c6f7d' : '#735869';
        g.fillRect(cx - sw * 0.5, sy, sw, 13);
        g.strokeRect(cx - sw * 0.5, sy, sw, 13);
        g.fillStyle = 'rgba(255, 212, 184, 0.28)';
        g.fillRect(cx - sw * 0.5 + 2, sy + 1, sw - 4, 2.5);
      }

      // Stepped Left Exterior Timber Climbing Porch (x: -575..-435, y: baseY - 48) -> Effortless Climb Entry!
      const porchY = baseY - 48;
      g.fillStyle = '#38181f';
      g.fillRect(cx - 562, porchY + 6, 12, 46);
      g.fillRect(cx - 458, porchY + 6, 12, 46);
      g.fillStyle = '#9e2632';
      g.strokeStyle = '#240b12';
      g.lineWidth = 2;
      g.fillRect(cx - 575, porchY, 140, 12);
      g.strokeRect(cx - 575, porchY, 140, 12);
      g.fillStyle = '#f2b878';
      g.fillRect(cx - 573, porchY + 1, 136, 3);
      drawBalconyRail(cx - 570, cx - 442, porchY);

      // 3. STORY 1 — GRAND VERANDA & ILLUMINATED SHRINE GALLERY (baseY - 190 .. baseY - 94)
      const s1Top = baseY - 186;
      const s1Bot = baseY - 90;
      g.fillStyle = '#f2e0d4'; // Warm twilight Shikkui white plaster wall
      g.strokeStyle = '#241019';
      g.lineWidth = 2.2;
      g.fillRect(cx - 385, s1Top, 770, s1Bot - s1Top);
      g.strokeRect(cx - 385, s1Top, 770, s1Bot - s1Top);
      // Warm sunset-rose plaster shadow gradient
      const p1G = g.createLinearGradient(0, s1Top, 0, s1Bot);
      p1G.addColorStop(0, 'rgba(72, 24, 48, 0.36)');
      p1G.addColorStop(0.5, 'rgba(255, 168, 128, 0.14)');
      p1G.addColorStop(1, 'rgba(54, 18, 36, 0.25)');
      g.fillStyle = p1G;
      g.fillRect(cx - 385, s1Top, 770, s1Bot - s1Top);

      // Central Grand Vermilion Double-Door Shrine Portal
      drawShojiWindow(cx - 64, s1Top + 18, 128, 72, false);
      g.strokeStyle = '#b82a36';
      g.lineWidth = 8;
      g.strokeRect(cx - 66, s1Top + 16, 132, 74);
      // Flanking Illuminated Shoji Galleries
      for (let side of [-1, 1]) {
        drawShojiWindow(cx + side * 165 - 42, s1Top + 24, 84, 58, false);
        drawShojiWindow(cx + side * 290 - 40, s1Top + 24, 80, 58, false);
      }
      // Vermilion Lacquered Columns (Hashira) & Horizontal Timber Beams
      g.fillStyle = '#a82430';
      g.strokeStyle = '#280c12';
      g.lineWidth = 1.6;
      const s1Cols = [-385, -230, -104, 104, 230, 385];
      for (let k = 0; k < s1Cols.length; k++) {
        g.fillRect(cx + s1Cols[k] - 7, s1Top, 14, s1Bot - s1Top);
        g.strokeRect(cx + s1Cols[k] - 7, s1Top, 14, s1Bot - s1Top);
      }
      drawBalconyRail(cx - 424, cx + 424, s1Bot);
      // Sweeping Tier 1 Roof Eave (walkable platform at baseY - 94!)
      drawPagodaRoof(baseY - 96, 446, 492, 24, true, false);

      // 4. STORY 2 — CRIMSON BLOSSOM GALLERY (baseY - 282 .. baseY - 190)
      const s2Top = baseY - 282;
      const s2Bot = baseY - 186;
      g.fillStyle = '#edd7cc';
      g.strokeStyle = '#241019';
      g.lineWidth = 2.2;
      g.fillRect(cx - 322, s2Top, 644, s2Bot - s2Top);
      g.strokeRect(cx - 322, s2Top, 644, s2Bot - s2Top);
      g.fillStyle = p1G;
      g.fillRect(cx - 322, s2Top, 644, s2Bot - s2Top);

      // Ornate Bell-Shaped Japanese Temple Windows (Katōmado) glowing warm sunset amber!
      drawShojiWindow(cx - 50, s2Top + 20, 100, 62, true);
      drawShojiWindow(cx - 198, s2Top + 24, 72, 54, true);
      drawShojiWindow(cx + 126, s2Top + 24, 72, 54, true);
      drawShojiWindow(cx - 294, s2Top + 28, 52, 48, false);
      drawShojiWindow(cx + 242, s2Top + 28, 52, 48, false);

      g.fillStyle = '#b32834';
      const s2Cols = [-322, -225, -96, 96, 225, 322];
      for (let k = 0; k < s2Cols.length; k++) {
        g.fillRect(cx + s2Cols[k] - 6.5, s2Top, 13, s2Bot - s2Top);
        g.strokeRect(cx + s2Cols[k] - 6.5, s2Top, 13, s2Bot - s2Top);
      }
      drawBalconyRail(cx - 364, cx + 364, s2Bot);
      // Sweeping Tier 2 Roof Eave (walkable platform at baseY - 190!)
      drawPagodaRoof(baseY - 192, 378, 430, 24, true, false);

      // 5. STORY 3 — TWILIGHT WATCH PAVILION (baseY - 380 .. baseY - 286)
      const s3Top = baseY - 380;
      const s3Bot = baseY - 282;
      g.fillStyle = '#e8cfc5';
      g.strokeStyle = '#241019';
      g.lineWidth = 2.2;
      g.fillRect(cx - 270, s3Top, 540, s3Bot - s3Top);
      g.strokeRect(cx - 270, s3Top, 540, s3Bot - s3Top);
      g.fillStyle = 'rgba(66, 22, 46, 0.30)';
      g.fillRect(cx - 270, s3Top, 540, s3Bot - s3Top);

      // Luminous Amber Shoji Pavilion Windows & Gold-Trimmed Crimson Colonnade
      drawShojiWindow(cx - 46, s3Top + 20, 92, 60, false);
      drawShojiWindow(cx - 178, s3Top + 24, 68, 54, true);
      drawShojiWindow(cx + 110, s3Top + 24, 68, 54, true);
      g.fillStyle = '#bd2c38';
      const s3Cols = [-270, -196, -86, 86, 196, 270];
      for (let k = 0; k < s3Cols.length; k++) {
        g.fillRect(cx + s3Cols[k] - 6, s3Top, 12, s3Bot - s3Top);
        g.strokeRect(cx + s3Cols[k] - 6, s3Top, 12, s3Bot - s3Top);
      }
      // Red-Gold Bracket Frieze (Tokyō) beneath the Grand Top Roof!
      g.fillStyle = '#8c1c28';
      g.fillRect(cx - 284, s3Top - 4, 568, 12);
      g.fillStyle = '#f2be6b';
      for (let bx = -268; bx <= 268; bx += 36) {
        g.fillRect(cx + bx - 4, s3Top - 2, 8, 8);
      }
      drawBalconyRail(cx - 312, cx + 312, s3Bot);
      // Sweeping Tier 3 Roof Eave (walkable platform at baseY - 286!)
      drawPagodaRoof(baseY - 288, 326, 376, 24, true, false);

      // 6. STORY 4 — BACKGROUND DECORATIVE CASTLE GABLE CROWN (Chidori-hafu) + TWIN GOLDEN SHACHIHOKO!
      //    Sits cleanly behind the 800px wide Top Roof Boss Arena (zero obstruction for combat!)
      const roofY = baseY - 384; // -1168 world Y!
      const gableTopY = roofY - 122;

      // Sweeping Background Irimoya Castle Ridge Crown behind the Boss Arena
      const gGrad = g.createLinearGradient(0, gableTopY, 0, roofY);
      gGrad.addColorStop(0, '#5a3154');
      gGrad.addColorStop(0.55, '#331d3b');
      gGrad.addColorStop(1, '#1f1128');
      g.fillStyle = gGrad;
      g.strokeStyle = '#140818';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(cx - 178, gableTopY + 14);
      g.lineTo(cx + 178, gableTopY + 14);
      g.quadraticCurveTo(cx + 235, roofY - 26, cx + 325, roofY);
      g.lineTo(cx - 325, roofY);
      g.quadraticCurveTo(cx - 235, roofY - 26, cx - 178, gableTopY + 14);
      g.closePath();
      g.fill();
      g.stroke();

      // Ornate Golden Gable Pediment (Chidori-hafu) & 5-Petal Golden Sakura Crest (Kamon!)
      g.fillStyle = '#261428';
      g.strokeStyle = '#f0bc68';
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(cx, gableTopY + 18);
      g.quadraticCurveTo(cx + 46, gableTopY + 62, cx + 114, roofY - 10);
      g.lineTo(cx - 114, roofY - 10);
      g.quadraticCurveTo(cx - 46, gableTopY + 62, cx, gableTopY + 18);
      g.closePath();
      g.fill();
      g.stroke();

      // Glowing 5-petal Golden Sakura Emblem in the Castle Gable!
      const crestY = gableTopY + 72;
      g.fillStyle = '#ffd57a';
      for (let pet = 0; pet < 5; pet++) {
        const ang = -Math.PI * 0.5 + (pet * Math.PI * 2) / 5;
        g.save();
        g.translate(cx + Math.cos(ang) * 12, crestY + Math.sin(ang) * 12);
        g.rotate(ang);
        g.beginPath(); g.ellipse(0, 0, 9.5, 5.2, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      g.fillStyle = '#c43248';
      g.beginPath(); g.arc(cx, crestY, 5.2, 0, Math.PI * 2); g.fill();

      // Heavy Gilded Castle Main Ridge Beam (Ōmune)
      g.fillStyle = '#381f3d';
      g.strokeStyle = '#f5c672';
      g.lineWidth = 2.0;
      g.fillRect(cx - 182, gableTopY + 6, 364, 14);
      g.strokeRect(cx - 182, gableTopY + 6, 364, 14);

      // TWIN GLEAMING GOLDEN SHACHIHOKO (Mythical Japanese Castle Carp Roof Finials!)
      const drawShachihoko = (sx, dir) => {
        g.save();
        g.translate(sx, gableTopY + 8);
        g.scale(dir, 1);
        g.fillStyle = '#ffd878';
        g.strokeStyle = '#4a2612';
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(-10, 0);
        g.quadraticCurveTo(-16, -24, -4, -38);
        g.quadraticCurveTo(8, -48, 16, -34); // Swept arched dorsal fin tail!
        g.quadraticCurveTo(10, -24, 4, -22);
        g.quadraticCurveTo(12, -10, 10, 0);
        g.closePath();
        g.fill();
        g.stroke();
        // Sunlit gold specular highlight
        g.fillStyle = '#fff5c4';
        g.beginPath();
        g.ellipse(-4, -22, 3.2, 9.0, 0.25, 0, Math.PI * 2);
        g.fill();
        g.restore();
      };
      drawShachihoko(cx - 166, -1);
      drawShachihoko(cx + 166, 1);

      // 7. GRAND 800px WIDE TOP ROOF BOSS-FIGHT ARENA DECK ("Uda Wahale" at roofY = baseY - 384!)
      drawPagodaRoof(roofY - 2, 396, 444, 28, true, true);
      // Subtle scattered crimson-gold Sakura petals resting on the Boss Arena tiles!
      for (let p = 0; p < 55; p++) {
        const px = cx - 380 + rng() * 760;
        const py = roofY + 2 + rng() * 8;
        g.fillStyle = p % 3 === 0 ? '#ffe5c4' : (p % 2 === 0 ? '#ff9aa8' : '#e0526c');
        g.beginPath();
        g.ellipse(px, py, 2.8 + rng() * 2.0, 1.3, rng() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }

      // Flanking Cast-Iron Rooftop Brazier Stands (Kagaribi) at far arena corners (x = ±375)
      for (const side of [-1, 1]) {
        const bx = cx + side * 374;
        g.fillStyle = '#1f1624';
        g.strokeStyle = '#0e0812';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(bx - 12, roofY); g.lineTo(bx - 4, roofY - 24);
        g.lineTo(bx + 4, roofY - 24); g.lineTo(bx + 12, roofY);
        g.closePath();
        g.fill(); g.stroke();
        // Iron fire basket bowl
        g.beginPath();
        g.moveTo(bx - 15, roofY - 34); g.lineTo(bx + 15, roofY - 34);
        g.lineTo(bx + 10, roofY - 22); g.lineTo(bx - 10, roofY - 22);
        g.closePath();
        g.fill(); g.stroke();
        g.strokeStyle = '#d98a4a';
        g.lineWidth = 1.2;
        g.strokeRect(bx - 13, roofY - 33, 26, 3);
      }

      this._pagodaCanvas = { canvas: c, cx, baseY, w: W, h: H };
      return this._pagodaCanvas;
    },

    _renderSakuraPagoda(ctx, camX, camY, logicalW, logicalH, time) {
      const sx = PAGODA_CX - camX;
      if (sx < -680 || sx > logicalW + 680) return;
      const sy = PAGODA_GROUND_Y - camY;
      if (sy < -120 || sy > logicalH + 740) return;

      const sp = this._getPagodaSprite();
      ctx.drawImage(sp.canvas, Math.round(sx - sp.cx), Math.round(sy - sp.baseY));

      // 1. Live Gently Swaying Glowing Chochin Paper Lanterns Hanging Under Every Pagoda Eave!
      const lanternMounts = [
        [-454, -74, true],  [454, -74, false],
        [-394, -170, false], [394, -170, true],
        [-342, -266, true],  [342, -266, false],
        [-210, -76, false],  [210, -76, true]
      ];
      for (let i = 0; i < lanternMounts.length; i++) {
        const [ox, oy, isRed] = lanternMounts[i];
        this._drawJapaneseLantern(ctx, sx + ox, sy + oy, time, i * 1.15, 0.94, isRed);
      }

      // 2. Flickering Rooftop Cast-Iron Fire Braziers (Kagaribi) Illuminating Both Ends of the Boss Arena!
      const roofSy = sy - 384;
      for (let b = 0; b < 2; b++) {
        const side = b === 0 ? -1 : 1;
        const bx = sx + side * 374;
        const by = roofSy - 34;
        const flick = 0.85 + 0.15 * Math.sin(time * 13 + b * 2.1) + 0.08 * Math.cos(time * 23 + b);
        const sway = Math.sin(time * 8.5 + b * 1.6) * 3.5;

        // Warm evening firelight aura glow
        ctx.fillStyle = `rgba(255, 168, 72, ${(0.20 * flick).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(bx, by - 12, 54 * flick, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(255, 224, 132, ${(0.34 * flick).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(bx, by - 10, 26 * flick, 0, Math.PI * 2); ctx.fill();

        // Outer crimson-orange flame tongue
        ctx.fillStyle = '#ff6a38';
        ctx.beginPath();
        ctx.moveTo(bx - 12, by);
        ctx.quadraticCurveTo(bx - 10, by - 22 * flick, bx + sway, by - 36 * flick);
        ctx.quadraticCurveTo(bx + 11, by - 20 * flick, bx + 12, by);
        ctx.closePath();
        ctx.fill();

        // Inner bright golden flame core
        ctx.fillStyle = '#ffe580';
        ctx.beginPath();
        ctx.moveTo(bx - 6.5, by);
        ctx.quadraticCurveTo(bx - 5, by - 15 * flick, bx + sway * 0.6, by - 24 * flick);
        ctx.quadraticCurveTo(bx + 6, by - 14 * flick, bx + 6.5, by);
        ctx.closePath();
        ctx.fill();
      }

      // 3. Softly Drifting Evening Sakura Petals & Rising Brazier Embers Across the Pagoda Citadel!
      if (this.pagodaPetals) {
        for (let i = 0; i < this.pagodaPetals.length; i++) {
          const pt = this.pagodaPetals[i];
          if (pt.isEmber) {
            const side = i % 2 === 0 ? -1 : 1;
            const prog = (time * 0.55 + pt.phase) % 1;
            const ex = sx + side * 374 + Math.sin(time * 5 + pt.phase) * 14;
            const ey = roofSy - 40 - prog * 78;
            ctx.fillStyle = `rgba(255, 214, 128, ${((1 - prog) * 0.92).toFixed(2)})`;
            ctx.beginPath(); ctx.arc(ex, ey, 1.8 * (1 - prog * 0.4), 0, Math.PI * 2); ctx.fill();
          } else {
            const prog = (time * 0.08 + pt.phase) % 1;
            const px = sx + pt.ox + Math.sin(time * 1.4 + pt.phase) * 28 - prog * 90;
            const py = sy + pt.oy + prog * 120;
            if (px < -30 || px > logicalW + 30 || py < -30 || py > logicalH + 30) continue;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(time * 1.8 + pt.phase);
            ctx.fillStyle = i % 2 === 0 ? '#ffd8c4' : '#ff8c9e';
            ctx.beginPath(); ctx.ellipse(0, 0, pt.r * 1.25, pt.r * 0.58, 0, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
        }
      }
    },

    _drawCrimsonTorii(ctx, sx, sy, scale, time) {
      // Iconic Weathered Vermilion Mountain Trail Torii Arch framing the Chaos Key Trail!
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(scale, scale);

      // Soft ground shadow
      ctx.fillStyle = 'rgba(28, 12, 20, 0.34)';
      ctx.beginPath();
      ctx.ellipse(-48, 3, 18, 5, 0, 0, Math.PI * 2);
      ctx.ellipse(48, 3, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stone pedestal bases (Nemaki)
      ctx.fillStyle = '#33222b';
      ctx.fillRect(-57, -18, 18, 20);
      ctx.fillRect(39, -18, 18, 20);

      // Twin tapered vermilion pillars (Hashira)
      ctx.fillStyle = '#b52e38';
      ctx.strokeStyle = '#381218';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-54, -18); ctx.lineTo(-42, -18); ctx.lineTo(-39, -142); ctx.lineTo(-49, -142); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(42, -18); ctx.lineTo(54, -18); ctx.lineTo(49, -142); ctx.lineTo(39, -142); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Sunlit vermilion edge highlight
      ctx.fillStyle = '#e05852';
      ctx.fillRect(-51, -138, 3.5, 118);
      ctx.fillRect(41, -138, 3.5, 118);

      // Lower tie-beam (Nuki) + central sacred tablet (Gakuzuka)
      ctx.fillStyle = '#a82934';
      ctx.beginPath(); ctx.roundRect(-64, -120, 128, 11, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2a1820';
      ctx.fillRect(-9, -138, 18, 22);
      ctx.strokeStyle = '#e8b96a';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-7, -136, 14, 18);

      // Curved upper lintel (Kasagi) with upturned dark slate cap
      ctx.fillStyle = '#c4363c';
      ctx.strokeStyle = '#381218';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-80, -149);
      ctx.quadraticCurveTo(0, -138, 80, -149);
      ctx.lineTo(74, -137);
      ctx.quadraticCurveTo(0, -129, -74, -137);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#261822';
      ctx.beginPath();
      ctx.moveTo(-84, -154);
      ctx.quadraticCurveTo(0, -142, 84, -154);
      ctx.lineTo(80, -148);
      ctx.quadraticCurveTo(0, -138, -80, -148);
      ctx.closePath();
      ctx.fill();

      // Braided Shimenawa rope & swaying paper Shide streamers hanging below Nuki!
      const sw = Math.sin(time * 2.4 + sx * 0.02) * 3.2;
      ctx.strokeStyle = '#d9b574';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-40, -109);
      ctx.quadraticCurveTo(0, -101, 40, -109);
      ctx.stroke();
      ctx.fillStyle = '#fff3e8';
      for (let k = -1; k <= 1; k++) {
        const px = k * 24;
        ctx.beginPath();
        ctx.moveTo(px - 2.5, -105);
        ctx.lineTo(px + 2.5, -105);
        ctx.lineTo(px + 3 + sw * 0.7, -93);
        ctx.lineTo(px - 2 + sw * 0.7, -93);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    },

    _drawStoneLantern(ctx, sx, sy, scale, time, phase) {
      // Classic Carved Mossy Japanese Stone Toro Lantern with warm glowing paper shrine core!
      const pulse = 0.78 + 0.22 * Math.sin(time * 2.8 + phase);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(scale, scale);

      // Soft ground shadow
      ctx.fillStyle = 'rgba(18, 24, 38, 0.38)';
      ctx.beginPath(); ctx.ellipse(0, 2, 22, 5.5, 0, 0, Math.PI * 2); ctx.fill();

      // Pedestal base + carved stone pillar
      ctx.fillStyle = '#737d94';
      ctx.strokeStyle = '#242b3d';
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.roundRect(-16, -9, 32, 10, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c5cde0';
      ctx.fillRect(-14, -8, 28, 3);

      ctx.fillStyle = '#68738a';
      ctx.fillRect(-6, -34, 12, 26);
      ctx.strokeRect(-6, -34, 12, 26);
      ctx.fillStyle = '#aeb8cc';
      ctx.fillRect(-5, -33, 3.5, 24);

      // Mid platform + glowing shrine firebox (Hibukuro)
      ctx.fillStyle = '#7e88a0';
      ctx.beginPath(); ctx.roundRect(-14, -40, 28, 7, 2); ctx.fill(); ctx.stroke();

      // Warm Sakura-gold sanctuary light aura (zero per-frame gradient allocation!)
      ctx.fillStyle = `rgba(255, 182, 168, ${(0.15 * pulse).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(0, -48, 42, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255, 224, 152, ${(0.34 * pulse).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(0, -48, 22, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#ffe59c';
      ctx.fillRect(-8, -56, 16, 16);
      // Warm inner flickering flame glow inside the stone firebox
      const flk = Math.sin(time * 8.4 + phase) * 0.8;
      ctx.fillStyle = '#fffef0';
      ctx.beginPath(); ctx.ellipse(flk * 0.4, -47.5, 2.8, 4.4, 0, 0, Math.PI * 2); ctx.fill();
      // Delicate wooden/stone lattice crossbars
      ctx.strokeStyle = 'rgba(72, 64, 82, 0.55)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(0, -56); ctx.lineTo(0, -40);
      ctx.moveTo(-7, -48); ctx.lineTo(7, -48);
      ctx.stroke();
      ctx.fillStyle = '#5a647a';
      ctx.fillRect(-10, -56, 3.2, 16);
      ctx.fillRect(6.8, -56, 3.2, 16);
      ctx.strokeRect(-10, -56, 20, 16);

      // Sweeping curved pagoda stone roof (Kasa) + lotus finial (Hōju)
      ctx.fillStyle = '#778199';
      ctx.beginPath();
      ctx.moveTo(-21, -54);
      ctx.quadraticCurveTo(-12, -62, 0, -67);
      ctx.quadraticCurveTo(12, -62, 21, -54);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d4dceb';
      ctx.beginPath();
      ctx.moveTo(-16, -57); ctx.quadraticCurveTo(-6, -63, 0, -66); ctx.lineTo(-4, -59); ctx.closePath(); ctx.fill();

      // Top jewel finial + emerald moss cushion + Sakura petal perched on roof!
      ctx.fillStyle = '#8b95ad';
      ctx.beginPath(); ctx.arc(0, -70, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4eb082';
      ctx.beginPath(); ctx.ellipse(-9, -59, 6.5, 2.3, -0.35, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffc4de';
      ctx.beginPath(); ctx.ellipse(8, -60, 3.4, 1.6, 0.3, 0, Math.PI * 2); ctx.fill();

      ctx.restore();
    },

    _getLanternSprite(isRed) {
      if (!this._lanternSprites) this._lanternSprites = {};
      const key = isRed ? 'red' : 'gold';
      if (this._lanternSprites[key]) return this._lanternSprites[key];
      const size = 68;
      const cx = size * 0.5;
      const cy = size * 0.5;
      const rx = 8.5, ry = 12;
      const c = document.createElement('canvas');
      c.width = size; c.height = size;
      const g = c.getContext('2d');
      // Soft radial golden/crimson aura halo
      const halo = g.createRadialGradient(cx, cy, 4, cx, cy, 29);
      if (isRed) {
        halo.addColorStop(0, 'rgba(255, 168, 118, 0.34)');
        halo.addColorStop(0.65, 'rgba(255, 168, 118, 0.14)');
        halo.addColorStop(1, 'rgba(255, 168, 118, 0)');
      } else {
        halo.addColorStop(0, 'rgba(255, 224, 140, 0.38)');
        halo.addColorStop(0.65, 'rgba(255, 224, 140, 0.15)');
        halo.addColorStop(1, 'rgba(255, 224, 140, 0)');
      }
      g.fillStyle = halo;
      g.beginPath(); g.arc(cx, cy, 29, 0, Math.PI * 2); g.fill();
      // Paper body
      g.fillStyle = isRed ? '#e05858' : '#ffebb8';
      g.strokeStyle = isRed ? '#781f24' : '#9c5234';
      g.lineWidth = 1.4;
      g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      // Inner warm candle core
      g.fillStyle = isRed ? 'rgba(255, 232, 166, 0.55)' : 'rgba(255, 255, 235, 0.72)';
      g.beginPath(); g.ellipse(cx, cy, rx * 0.52, ry * 0.58, 0, 0, Math.PI * 2); g.fill();
      // Horizontal bamboo ribs
      g.strokeStyle = isRed ? 'rgba(110, 24, 28, 0.42)' : 'rgba(166, 98, 52, 0.35)';
      g.lineWidth = 1.0;
      for (const frac of [-0.42, 0, 0.42]) {
        const yRib = cy + ry * frac;
        const wRib = rx * Math.sqrt(Math.max(0.1, 1 - frac * frac));
        g.beginPath(); g.moveTo(cx - wRib, yRib); g.lineTo(cx + wRib, yRib); g.stroke();
      }
      // Top & bottom dark lacquer wood caps
      g.fillStyle = '#261812';
      g.fillRect(cx - rx * 0.58, cy - ry - 2, rx * 1.16, 3.2);
      g.fillRect(cx - rx * 0.52, cy + ry - 1, rx * 1.04, 3.0);
      this._lanternSprites[key] = c;
      return c;
    },

    /**
     * Draws a warm, swaying traditional Japanese Chochin paper lantern using a pre-baked
     * full-detail sprite + live swaying cord & crimson silk tassel (10x faster, identical art!).
     */
    _drawJapaneseLantern(ctx, anchorX, anchorY, time, phase, scale, isRed) {
      const s = scale || 1;
      const sway = Math.sin(time * 2.1 + phase) * 4.5 * s;
      const lx = anchorX + sway;
      const ly = anchorY + 24 * s;
      const ry = 12 * s;

      // Hanging cord
      ctx.strokeStyle = '#332018';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(anchorX, anchorY);
      ctx.lineTo(lx, ly - ry);
      ctx.stroke();

      // Pre-baked full-detail Chochin lantern + warm radial aura!
      const sp = this._getLanternSprite(isRed);
      const dw = sp.width * s;
      const dh = sp.height * s;
      ctx.drawImage(sp, Math.round(lx - dw * 0.5), Math.round(ly - dh * 0.5), Math.round(dw), Math.round(dh));

      // Swaying crimson silk tassel underneath
      ctx.strokeStyle = '#a8262e';
      ctx.lineWidth = 2.0 * s;
      ctx.beginPath();
      ctx.moveTo(lx, ly + ry + 2);
      ctx.quadraticCurveTo(lx + sway * 0.35, ly + ry + 8 * s, lx + sway * 0.55, ly + ry + 13 * s);
      ctx.stroke();
    }
  });
})();
