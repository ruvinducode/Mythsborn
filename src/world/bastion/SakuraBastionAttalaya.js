(function () {
  'use strict';

  /**
   * Sky Attalaya Sakura Treehouse Architecture, Climbing Ropes, Trunks & Traps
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
    _renderClimbingRopes(ctx, camX, camY, logicalW, logicalH, time) {
      for (let i = 0; i < this.climbingRopes.length; i++) {
        const rp = this.climbingRopes[i];
        const anchorSx = rp.x - camX;
        if (anchorSx < -220 || anchorSx > logicalW + 220) continue;

        const topSy = rp.topY - camY;
        const botSy = rp.botY - camY;
        if (botSy < -40 || topSy > logicalH + 40) continue;

        const ropeStep = 34;
        const startY = Math.max(rp.topY, Math.floor((camY - 90) / ropeStep) * ropeStep);
        const endY = Math.min(rp.botY, Math.ceil((camY + logicalH + 90) / ropeStep) * ropeStep);

        // Dynamic pendulum-swinging braided hemp rope (world-grid snapped = ZERO shimmer!)
        const drawStrand = (color, width, xOff) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.lineCap = 'round';
          ctx.beginPath();
          let first = true;
          for (let wy = startY; wy <= endY; wy += ropeStep) {
            const curX = this._getRopeXAtY(rp, wy, time) - camX + xOff;
            if (first) { ctx.moveTo(curX, wy - camY); first = false; }
            else ctx.lineTo(curX, wy - camY);
          }
          ctx.lineTo(this._getRopeXAtY(rp, endY, time) - camX + xOff, endY - camY);
          ctx.stroke();
        };

        drawStrand('#3b2816', 9.5, 0);
        drawStrand('#b8925a', 6.4, 0);
        drawStrand('#e0c289', 2.2, -1.6);

        // Knotted climbing grips & tiny sakura blossom sprigs moving along with the swinging rope!
        const firstKnot = Math.ceil(startY / 54) * 54;
        for (let wy = firstKnot; wy <= endY; wy += 54) {
          const kx = this._getRopeXAtY(rp, wy, time) - camX;
          const ky = wy - camY;

          ctx.fillStyle = '#9e7642';
          ctx.strokeStyle = '#3b2816';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(kx, ky, 6.5, 4.4, rp.angle + 0.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          if (Math.abs(Math.round(wy / 54)) % 3 === 0) {
            ctx.fillStyle = '#ffc2d9';
            ctx.beginPath();
            ctx.arc(kx + 6, ky - 2, 3.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffe58f';
            ctx.beginPath();
            ctx.arc(kx + 6, ky - 2, 1.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Subtle floating "W / ↑ CLIMB" hint pill when Kael stands near the rope!
        if (this.nearRope === rp && !this.activeRope) {
          const hintY = clamp(botSy - 110, 80, logicalH - 60);
          const hintX = this._getRopeXAtY(rp, hintY + camY, time) - camX;
          ctx.save();
          ctx.fillStyle = 'rgba(14, 20, 30, 0.84)';
          ctx.strokeStyle = 'rgba(255, 198, 220, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(hintX - 50, hintY - 14, 100, 26, 13);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fff5f8';
          ctx.font = '700 11px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('W / ↑ CLIMB', hintX, hintY - 1);
          ctx.restore();
        }
      }
    },

    // =========================================================================
    // 5C. UNIQUE SAKURA ATTALAYA ARCHITECTURAL DETAILS (Torii, Pagoda Alcoves,
    //     Sky-Shrine Summit Crown, Sunbeams & Translucent Fūrin Wind-Chimes!)
    // =========================================================================
    _getAttalayaRaySprite(idx) {
      if (!this._attalayaRaySprites) {
        this._attalayaRaySprites = [54, 82].map((bw) => {
          const c = document.createElement('canvas');
          c.width = bw + 180; c.height = 344;
          const g = c.getContext('2d');
          const grad = g.createLinearGradient(0, 0, 160, 340);
          grad.addColorStop(0, 'rgba(255, 240, 222, 1)');
          grad.addColorStop(0.55, 'rgba(255, 204, 226, 0.74)');
          grad.addColorStop(1, 'rgba(255, 204, 226, 0)');
          g.fillStyle = grad;
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(bw, 0);
          g.lineTo(bw + 175, 340);
          g.lineTo(175, 340);
          g.closePath();
          g.fill();
          return c;
        });
      }
      return this._attalayaRaySprites[idx & 1];
    },

    _drawAttalayaSunbeams(ctx, sx1, sx2, camY, logicalH, time) {
      for (let i = 0; i < 4; i++) {
        const wy = SUMMIT_Y + 80 + i * 310;
        const sy = wy - camY;
        if (sy > logicalH + 260 || sy + 320 < -140) continue;
        const sway = Math.sin(time * 0.45 + i * 1.4) * 24;
        const bx = sx1 + 95 + i * 115 + sway;
        const a = 0.088 + 0.034 * Math.sin(time * 1.1 + i * 1.7);
        ctx.globalAlpha = a;
        ctx.drawImage(this._getAttalayaRaySprite(i), Math.round(bx), Math.round(sy - 80));
      }
      ctx.globalAlpha = 1;
    },

    _drawGlassWindChime(ctx, ax, ay, time, phase, tintPink) {
      const sw = Math.sin(time * 2.5 + phase) * 5.2;
      const gx = ax + sw * 0.45;
      const gy = ay + 15;
      ctx.save();
      // Cord
      ctx.strokeStyle = '#4a2e20';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(gx, gy - 6); ctx.stroke();
      // Translucent Sakura glass dome (Fūrin)
      ctx.fillStyle = tintPink ? 'rgba(255, 198, 224, 0.62)' : 'rgba(186, 236, 255, 0.56)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(gx, gy, 6.2, Math.PI, 0);
      ctx.lineTo(gx + 6.8, gy + 3.2);
      ctx.lineTo(gx - 6.8, gy + 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Specular glass glint
      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.beginPath(); ctx.ellipse(gx - 2.2, gy - 2.4, 2.0, 1.1, -0.4, 0, Math.PI * 2); ctx.fill();
      // Swaying Tanzaku paper wish strip fluttering underneath
      const tx = gx + sw * 1.15;
      const ty = gy + 24;
      ctx.strokeStyle = tintPink ? '#ff9ec2' : '#fff0f6';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(gx, gy + 4);
      ctx.quadraticCurveTo(gx + sw * 0.7, gy + 14, tx, ty);
      ctx.stroke();
      ctx.restore();
    },

    _drawPagodaLookoutAlcove(ctx, sx, sy, side, time, phase) {
      const pulse = 0.82 + 0.18 * Math.sin(time * 2.4 + phase);
      ctx.save();
      ctx.translate(sx, sy);
      if (side > 0) ctx.scale(-1, 1);

      // Carved cedar timber support struts bracing against the ancient trunk
      ctx.strokeStyle = '#331d12';
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(-42, 42); ctx.lineTo(34, 18);
      ctx.moveTo(-42, 62); ctx.lineTo(14, 22);
      ctx.stroke();
      ctx.strokeStyle = '#6e452b';
      ctx.lineWidth = 4.2;
      ctx.stroke();

      // Recessed wooden shrine alcove wall + glowing warm Shoji lattice window!
      ctx.fillStyle = '#382218';
      ctx.strokeStyle = '#20110b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-42, -32, 74, 52, 3);
      ctx.fill();
      ctx.stroke();

      // Warm golden Shoji window glow aura (pre-baked radial glow sprite = ZERO per-frame gradient!)
      if (!this._shojiGlowSprite) {
        const c = document.createElement('canvas');
        c.width = 108; c.height = 108;
        const g = c.getContext('2d');
        const aura = g.createRadialGradient(54, 54, 4, 54, 54, 52);
        aura.addColorStop(0, 'rgba(255, 224, 144, 0.34)');
        aura.addColorStop(0.6, 'rgba(255, 178, 206, 0.12)');
        aura.addColorStop(1, 'rgba(255, 178, 206, 0)');
        g.fillStyle = aura;
        g.fillRect(0, 0, 108, 108);
        this._shojiGlowSprite = c;
      }
      ctx.globalAlpha = pulse;
      ctx.drawImage(this._shojiGlowSprite, -60, -62);
      ctx.globalAlpha = 1;

      // Shoji paper window panels + dark cedar Kumiko lattice bars
      ctx.fillStyle = '#ffebb8';
      ctx.fillRect(-30, -24, 48, 34);
      ctx.strokeStyle = '#5c3622';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-30, -24, 48, 34);
      for (let gx = -18; gx <= 6; gx += 12) {
        ctx.beginPath(); ctx.moveTo(gx, -24); ctx.lineTo(gx, 10); ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-30, -13); ctx.lineTo(18, -13);
      ctx.moveTo(-30, -1);  ctx.lineTo(18, -1);
      ctx.stroke();

      // Vermilion-lacquer Japanese balcony balustrade railing (Kōran)
      ctx.fillStyle = '#b8322c';
      ctx.strokeStyle = '#2b100e';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-44, 10, 86, 5);
      ctx.strokeRect(-44, 10, 86, 5);
      ctx.fillRect(-44, 18, 86, 6);
      ctx.strokeRect(-44, 18, 86, 6);
      for (let px = -34; px <= 34; px += 17) {
        ctx.fillStyle = '#9c2622';
        ctx.fillRect(px - 2, 10, 4, 12);
      }
      // Gilded Giboshi bronze post cap at outer corner
      ctx.fillStyle = '#f2ca70';
      ctx.beginPath(); ctx.arc(41, 8, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Sweeping Curved Slate-Indigo Japanese Pagoda Eave Roof with upturned wingtip!
      ctx.fillStyle = '#3b4863';
      ctx.strokeStyle = '#1b2233';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-48, -32);
      ctx.quadraticCurveTo(4, -56, 58, -36);
      ctx.quadraticCurveTo(48, -26, 36, -24);
      ctx.lineTo(-48, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Sunlit silver-lavender tile ridge highlight + Sakura petals perched on eaves!
      ctx.strokeStyle = '#9aa8c4';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-44, -34);
      ctx.quadraticCurveTo(4, -52, 54, -36);
      ctx.stroke();
      // Vermilion underside rafter trim + golden corner bell
      ctx.fillStyle = '#c43931';
      ctx.fillRect(-44, -27, 78, 4);
      ctx.fillStyle = '#f2ca70';
      ctx.beginPath(); ctx.arc(52, -32, 3.2, 0, Math.PI * 2); ctx.fill();

      // Fluttering Crimson-Gold Sakura Adventure Banner (Nobori) hanging off the balcony!
      const bw = Math.sin(time * 3.1 + phase) * 5.5;
      ctx.fillStyle = '#c42d38';
      ctx.strokeStyle = '#4a1016';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(30, 24);
      ctx.lineTo(42, 24);
      ctx.quadraticCurveTo(42 + bw * 0.6, 44, 41 + bw, 64);
      ctx.lineTo(35 + bw * 0.85, 57);
      ctx.lineTo(29 + bw, 64);
      ctx.quadraticCurveTo(30 + bw * 0.5, 44, 30, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gold Sakura blossom emblem on banner
      ctx.fillStyle = '#ffe09c';
      ctx.beginPath(); ctx.arc(35.5 + bw * 0.4, 41, 3.6, 0, Math.PI * 2); ctx.fill();

      // Moss cushion & pink blossoms resting on pagoda tiles
      ctx.fillStyle = '#4ca674';
      ctx.beginPath(); ctx.ellipse(-8, -42, 13, 3.8, -0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffc4de';
      ctx.beginPath();
      ctx.arc(14, -43, 3.2, 0, Math.PI * 2);
      ctx.arc(24, -41, 2.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    },

    _drawSakuraToriiEntrance(ctx, sx1, entY, time) {
      // 1. Living curved root-arch hugging the Vermilion Torii entrance
      ctx.strokeStyle = '#3b2419';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(sx1 - 36, entY + 12);
      ctx.quadraticCurveTo(sx1 - 32, entY - 154, sx1 + 78, entY - 172);
      ctx.stroke();
      ctx.strokeStyle = '#634131';
      ctx.lineWidth = 11;
      ctx.stroke();

      // 2. Classic Weathered Vermilion Japanese Sakura Torii Gate framing the Attalaya Entrance!
      const gx = sx1 + 6;
      // Stone pedestal footings (Kamebara)
      ctx.fillStyle = '#5f687a';
      ctx.strokeStyle = '#212633';
      ctx.lineWidth = 1.6;
      ctx.fillRect(gx - 42, entY - 16, 20, 20); ctx.strokeRect(gx - 42, entY - 16, 20, 20);
      ctx.fillRect(gx + 46, entY - 16, 20, 20); ctx.strokeRect(gx + 46, entY - 16, 20, 20);

      // Twin tapered vermilion pillars (Hashira — cached local gradient, ZERO per-frame alloc!)
      if (!this._toriiPillarGrad) {
        const pg = ctx.createLinearGradient(-40, 0, -24, 0);
        pg.addColorStop(0, '#8c1f1c');
        pg.addColorStop(0.45, '#d63e36');
        pg.addColorStop(1, '#7a1917');
        this._toriiPillarGrad = pg;
      }
      ctx.save();
      ctx.translate(gx, 0);
      ctx.fillStyle = this._toriiPillarGrad;
      ctx.beginPath();
      ctx.moveTo(-39, entY - 14); ctx.lineTo(-34, entY - 156);
      ctx.lineTo(-22, entY - 156); ctx.lineTo(-25, entY - 14);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(49, entY - 14); ctx.lineTo(52, entY - 156);
      ctx.lineTo(64, entY - 156); ctx.lineTo(63, entY - 14);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();

      // Lower tie-beam (Nuki) + sacred gold center tablet (Gakuzuka)
      ctx.fillStyle = '#c4322b';
      ctx.fillRect(gx - 50, entY - 134, 126, 11);
      ctx.strokeRect(gx - 50, entY - 134, 126, 11);

      ctx.fillStyle = '#221a1e';
      ctx.strokeStyle = '#f0c464';
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.roundRect(gx + 4, entY - 158, 18, 28, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffbfd8';
      ctx.beginPath(); ctx.arc(gx + 13, entY - 144, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe58f';
      ctx.beginPath(); ctx.arc(gx + 13, entY - 144, 1.6, 0, Math.PI * 2); ctx.fill();

      // Sweeping curved upturned top lintel (Kasagi) with dark-slate weather cap!
      ctx.fillStyle = '#d43b33';
      ctx.strokeStyle = '#241010';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(gx - 68, entY - 166);
      ctx.quadraticCurveTo(gx + 13, entY - 152, gx + 94, entY - 166);
      ctx.lineTo(gx + 88, entY - 152);
      ctx.quadraticCurveTo(gx + 13, entY - 142, gx - 62, entY - 152);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#2c3547';
      ctx.beginPath();
      ctx.moveTo(gx - 72, entY - 170);
      ctx.quadraticCurveTo(gx + 13, entY - 156, gx + 98, entY - 170);
      ctx.lineTo(gx + 94, entY - 162);
      ctx.quadraticCurveTo(gx + 13, entY - 150, gx - 68, entY - 162);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // Sacred twisted Shimenawa straw rope + fluttering white Shide paper lightning charms!
      ctx.strokeStyle = '#c8a56a';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(gx - 26, entY - 124);
      ctx.quadraticCurveTo(gx + 13, entY - 110, gx + 52, entY - 124);
      ctx.stroke();
      ctx.strokeStyle = '#75582e';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      for (let s = 0; s < 3; s++) {
        const sx = gx - 8 + s * 21;
        const sy = entY - 117 + (s === 1 ? 4 : 0);
        const sw = Math.sin(time * 2.8 + s * 1.4) * 3.2;
        ctx.fillStyle = '#fff9fc';
        ctx.strokeStyle = '#8a7e86';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 5 + sw * 0.4, sy + 7);
        ctx.lineTo(sx - 1 + sw * 0.6, sy + 11);
        ctx.lineTo(sx + 4 + sw, sy + 19);
        ctx.lineTo(sx - 3 + sw * 0.8, sy + 19);
        ctx.lineTo(sx - 5 + sw * 0.4, sy + 10);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }

      // Moss cushion & blooming Sakura canopy draping gracefully over the Torii roof!
      ctx.fillStyle = '#52a66c';
      ctx.beginPath();
      ctx.ellipse(gx - 28, entY - 165, 22, 5.5, -0.1, 0, Math.PI * 2);
      ctx.ellipse(gx + 44, entY - 163, 18, 4.8, 0.12, 0, Math.PI * 2);
      ctx.fill();
      const archSp = this.canopySprites[3];
      ctx.drawImage(archSp, sx1 - 62, entY - 232);

      // Welcoming glowing paper lanterns suspended under the Torii eaves!
      this._drawJapaneseLantern(ctx, gx - 48, entY - 150, time, 0.3, 1.08, true);
      this._drawJapaneseLantern(ctx, gx + 74, entY - 150, time, 1.9, 1.04, false);
    },

    _drawSummitSkyPagodaCrown(ctx, sx1, sx2, summitSy, time) {
      const midX = (sx1 + sx2) * 0.5;
      const eaveY = summitSy - 146;

      // 1. Twin Sweeping Curved Sakura Sky-Shrine Pagoda Roof Wings arching above the summit deck!
      ctx.save();
      const drawPagodaWing = (xStart, xEnd, isLeft) => {
        const dir = isLeft ? -1 : 1;
        ctx.fillStyle = '#36435c';
        ctx.strokeStyle = '#182030';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(xStart, eaveY + 18);
        ctx.quadraticCurveTo((xStart + xEnd) * 0.5, eaveY - 26, xEnd + dir * 24, eaveY - 8);
        ctx.quadraticCurveTo((xStart + xEnd) * 0.5 + dir * 10, eaveY + 8, xStart, eaveY + 32);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Silver-blush tile ridge highlight + vermilion rafter beam underneath
        ctx.strokeStyle = '#aab8d4';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(xStart, eaveY + 15);
        ctx.quadraticCurveTo((xStart + xEnd) * 0.5, eaveY - 23, xEnd + dir * 20, eaveY - 8);
        ctx.stroke();

        ctx.strokeStyle = '#c43630';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(xStart, eaveY + 28);
        ctx.lineTo(xEnd, eaveY + 6);
        ctx.stroke();

        // Gilded golden finial ornament at roof wingtip!
        ctx.fillStyle = '#f5cf76';
        ctx.strokeStyle = '#5c3c12';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(xEnd + dir * 22, eaveY - 10, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      };
      drawPagodaWing(midX - 6, sx1 - 24, true);
      drawPagodaWing(midX + 6, sx2 + 24, false);

      // Central Ornate Sakura Pagoda Capstone & Gilded Hōju Lotus Spire!
      ctx.fillStyle = '#b8302a';
      ctx.strokeStyle = '#291010';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(midX - 36, eaveY + 10, 72, 20, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#36435c';
      ctx.beginPath();
      ctx.moveTo(midX - 56, eaveY + 12);
      ctx.quadraticCurveTo(midX, eaveY - 36, midX + 56, eaveY + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Golden Sacred Lotus Spire (Hōju) gleaming against the morning clouds!
      ctx.fillStyle = '#f7d57c';
      ctx.strokeStyle = '#694616';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(midX, eaveY - 58);
      ctx.quadraticCurveTo(midX + 10, eaveY - 36, midX, eaveY - 26);
      ctx.quadraticCurveTo(midX - 10, eaveY - 36, midX, eaveY - 58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath(); ctx.ellipse(midX, eaveY - 25, 11, 3.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // 2. Swaying Ancient Weathered Bronze Temple Watch-Bell ("Bonshō") hung under the central summit eave!
      const bellSway = Math.sin(time * 1.45) * 0.08;
      ctx.save();
      ctx.translate(midX, eaveY + 30);
      ctx.rotate(bellSway);
      // Hanging bronze hook
      ctx.strokeStyle = '#3b2b1e';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 12); ctx.stroke();
      // Patinated jade-bronze temple bell silhouette (cached gradient!)
      if (!this._bellGrad) {
        const bg = ctx.createLinearGradient(-15, 12, 15, 42);
        bg.addColorStop(0, '#4f7a68');
        bg.addColorStop(0.45, '#76a68d');
        bg.addColorStop(1, '#2b473d');
        this._bellGrad = bg;
      }
      ctx.fillStyle = this._bellGrad;
      ctx.strokeStyle = '#182923';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-11, 12);
      ctx.quadraticCurveTo(-14, 28, -17, 42);
      ctx.lineTo(17, 42);
      ctx.quadraticCurveTo(14, 28, 11, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Horizontal bronze relief bands + golden lotus boss studs
      ctx.strokeStyle = '#b8d4be';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-13, 24); ctx.lineTo(13, 24);
      ctx.moveTo(-15, 36); ctx.lineTo(15, 36);
      ctx.stroke();
      ctx.fillStyle = '#f0cc75';
      ctx.beginPath(); ctx.arc(0, 30, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // 3. Fluttering Twin Crimson & Sakura-Pink Adventure Nobori Flags flanking the Summit Deck!
      for (const fl of [{ x: sx1 + 48, col: '#c92e3b', ph: 0.4 }, { x: sx2 - 48, col: '#e36494', ph: 2.1 }]) {
        const py = summitSy;
        ctx.strokeStyle = '#402618';
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(fl.x, py); ctx.lineTo(fl.x, py - 92); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(fl.x, py - 90); ctx.lineTo(fl.x + 26, py - 90); ctx.stroke();
        const wave = Math.sin(time * 3.4 + fl.ph) * 6;
        ctx.fillStyle = fl.col;
        ctx.strokeStyle = '#4a1524';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(fl.x + 2, py - 88);
        ctx.lineTo(fl.x + 25, py - 88);
        ctx.quadraticCurveTo(fl.x + 26 + wave * 0.6, py - 62, fl.x + 24 + wave, py - 34);
        ctx.lineTo(fl.x + 13 + wave * 0.85, py - 42);
        ctx.lineTo(fl.x + 3 + wave * 0.9, py - 34);
        ctx.quadraticCurveTo(fl.x + 3 + wave * 0.4, py - 62, fl.x + 2, py - 88);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Sakura crest motif on banner
        ctx.fillStyle = '#fff0f7';
        ctx.beginPath(); ctx.arc(fl.x + 14 + wave * 0.4, py - 64, 4.2, 0, Math.PI * 2); ctx.fill();
      }

      // 4. Mossy Carved Stone Lantern welcoming Kael onto the Summit Deck edge!
      this._drawStoneLantern(ctx, sx2 - 74, summitSy + 1, 0.82, time, 1.2);

      // 5. Festive Glowing Summit Lantern Garland draped gracefully across the open sky span!
      const sumCordY = summitSy - 114;
      ctx.strokeStyle = '#4a311e';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sx1 + 18, sumCordY - 12);
      ctx.quadraticCurveTo(midX, sumCordY + 34, sx2 - 18, sumCordY - 12);
      ctx.stroke();

      for (let gIdx = 0; gIdx < 5; gIdx++) {
        const t = 0.14 + gIdx * 0.18;
        const omt = 1 - t;
        const gx = omt * omt * (sx1 + 18) + 2 * omt * t * midX + t * t * (sx2 - 18);
        const gy = omt * omt * (sumCordY - 12) + 2 * omt * t * (sumCordY + 34) + t * t * (sumCordY - 12);
        this._drawJapaneseLantern(ctx, gx, gy, time, gIdx * 1.15, 1.12, gIdx % 2 === 0);
      }

      ctx.restore();
    },

    /**
     * Draws a monumental, organically curving Japanese Sakura tree trunk with bark lenticels,
     * mossy ridges, glowing spirit-sakura fissures, sacred Shimenawa ropes, warm lantern hollows & roots!
     */
    _drawAncientSakuraTrunk(ctx, centerX, topWorldY, botWorldY, camY, logicalH, halfW, side, time) {
      const topSy = topWorldY - camY;
      const botSy = botWorldY - camY;
      if (botSy < -60 || topSy > logicalH + 60) return;

      const step = 36;
      const startY = Math.max(topWorldY, Math.floor((camY - 120) / step) * step);
      const endY = Math.min(botWorldY, Math.ceil((camY + logicalH + 120) / step) * step);

      // Build fixed world-grid Y samples so the curved trunk polygon NEVER shifts or wobbles as camY moves!
      const ys = [];
      for (let wy = startY; wy <= endY; wy += step) ys.push(wy);
      if (ys.length === 0 || ys[ys.length - 1] < endY) ys.push(endY);

      // Compute gentle natural organic trunk sway curve as a function of world Y
      const curveX = (wy) => {
        const s = Math.sin(wy * 0.0055 + (side < 0 ? 0.4 : 2.1)) * 12 + Math.cos(wy * 0.011) * 5;
        // Flare outward gracefully into thick buttress roots near the mountain ground!
        const rootFlare = wy > BASE_Y - 140 ? Math.pow(clamp((wy - (BASE_Y - 140)) / 180, 0, 1), 1.7) * 28 : 0;
        return { cx: centerX + s, hw: halfW * 0.5 + rootFlare };
      };

      // Trunk silhouette body
      ctx.fillStyle = '#4f3326';
      ctx.beginPath();
      for (let i = 0; i < ys.length; i++) {
        const { cx, hw } = curveX(ys[i]);
        if (i === 0) ctx.moveTo(cx - hw, ys[i] - camY);
        else ctx.lineTo(cx - hw, ys[i] - camY);
      }
      for (let i = ys.length - 1; i >= 0; i--) {
        const { cx, hw } = curveX(ys[i]);
        ctx.lineTo(cx + hw, ys[i] - camY);
      }
      ctx.closePath();
      ctx.fill();

      // Sunlit warm left bark highlight band
      ctx.fillStyle = 'rgba(166, 118, 92, 0.34)';
      ctx.beginPath();
      for (let i = 0; i < ys.length; i++) {
        const { cx, hw } = curveX(ys[i]);
        if (i === 0) ctx.moveTo(cx - hw + 3, ys[i] - camY);
        else ctx.lineTo(cx - hw + 3, ys[i] - camY);
      }
      for (let i = ys.length - 1; i >= 0; i--) {
        const { cx, hw } = curveX(ys[i]);
        ctx.lineTo(cx - hw * 0.15, ys[i] - camY);
      }
      ctx.closePath();
      ctx.fill();

      // Deep shaded right bark contour
      ctx.fillStyle = 'rgba(28, 16, 11, 0.44)';
      ctx.beginPath();
      for (let i = 0; i < ys.length; i++) {
        const { cx, hw } = curveX(ys[i]);
        if (i === 0) ctx.moveTo(cx + hw * 0.25, ys[i] - camY);
        else ctx.lineTo(cx + hw * 0.25, ys[i] - camY);
      }
      for (let i = ys.length - 1; i >= 0; i--) {
        const { cx, hw } = curveX(ys[i]);
        ctx.lineTo(cx + hw, ys[i] - camY);
      }
      ctx.closePath();
      ctx.fill();

      // Signature Japanese Cherry-Bark horizontal lenticel streaks, mossy ridges,
      // glowing pink Sakura-spirit sap veins, sacred Shimenawa ropes & warm firefly tree hollows!
      const tNow = time || 0;
      const firstBand = Math.floor(startY / 36) * 36;
      for (let wy = firstBand; wy <= endY; wy += 36) {
        const { cx, hw } = curveX(wy);
        const sy = wy - camY;
        const idx = Math.abs(Math.round(wy / 36));
        ctx.strokeStyle = 'rgba(232, 198, 178, 0.24)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx - hw * 0.55, sy);
        ctx.lineTo(cx + hw * 0.35, sy + 2);
        ctx.stroke();

        // Lush emerald moss patch & sprouting pink Sakura blossoms clinging to sunlit bark!
        if (idx % 4 === 0) {
          ctx.fillStyle = '#4da66a';
          ctx.beginPath();
          ctx.ellipse(cx - hw * 0.72, sy + 6, 8.5, 16, 0.08, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffc6df';
          ctx.beginPath();
          ctx.arc(cx - hw * 0.62, sy - 1, 3.6, 0, Math.PI * 2);
          ctx.arc(cx - hw * 0.80, sy + 9, 3.0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Subtle luminous rose-pink Sakura spirit-sap vein pulsing gently inside ancient bark cracks!
        if (idx % 6 === 2) {
          const glowA = 0.24 + 0.16 * Math.sin(tNow * 2.1 + wy * 0.015);
          ctx.strokeStyle = `rgba(255, 184, 218, ${glowA.toFixed(2)})`;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(cx - hw * 0.18, sy - 14);
          ctx.quadraticCurveTo(cx + hw * 0.12, sy + 2, cx - hw * 0.08, sy + 20);
          ctx.stroke();
        }

        // Sacred Shimenawa twisted straw shrine belt + fluttering white Shide charm every ~360px!
        if (idx % 10 === 5 && wy < BASE_Y - 120 && wy > SUMMIT_Y + 60) {
          ctx.strokeStyle = '#c8a468';
          ctx.lineWidth = 6.2;
          ctx.beginPath();
          ctx.moveTo(cx - hw * 0.96, sy - 2);
          ctx.quadraticCurveTo(cx, sy + 7, cx + hw * 0.96, sy - 2);
          ctx.stroke();
          ctx.strokeStyle = '#6b4f26';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          // White paper Shide charm swaying in breeze
          const sw = Math.sin(tNow * 2.6 + wy * 0.02) * 2.8;
          ctx.fillStyle = '#fff9fc';
          ctx.beginPath();
          ctx.moveTo(cx, sy + 5);
          ctx.lineTo(cx + 4 + sw * 0.5, sy + 12);
          ctx.lineTo(cx - 1 + sw, sy + 19);
          ctx.lineTo(cx - 5 + sw * 0.5, sy + 13);
          ctx.closePath();
          ctx.fill();
        }

        // Warm glowing firefly tree-hollow nook carved into the ancient Sakura trunk every ~432px!
        if (idx % 12 === 8 && wy < BASE_Y - 180 && wy > SUMMIT_Y + 120) {
          const pulse = 0.72 + 0.28 * Math.sin(tNow * 3.0 + wy * 0.03);
          ctx.fillStyle = '#24130d';
          ctx.beginPath(); ctx.ellipse(cx, sy + 4, 8.5, 12.5, 0, 0, Math.PI * 2); ctx.fill();
          if (!this._hollowGlowSprite) {
            const hc = document.createElement('canvas');
            hc.width = 40; hc.height = 40;
            const hctx = hc.getContext('2d');
            const hg = hctx.createRadialGradient(20, 20, 1, 20, 20, 18);
            hg.addColorStop(0, 'rgba(255, 232, 152, 0.82)');
            hg.addColorStop(0.55, 'rgba(255, 184, 212, 0.28)');
            hg.addColorStop(1, 'rgba(255, 184, 212, 0)');
            hctx.fillStyle = hg;
            hctx.fillRect(0, 0, 40, 40);
            this._hollowGlowSprite = hc;
          }
          ctx.globalAlpha = pulse;
          ctx.drawImage(this._hollowGlowSprite, Math.round(cx - 20), Math.round(sy - 16));
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#fff6cc';
          ctx.beginPath(); ctx.arc(cx, sy + 5, 2.8, 0, Math.PI * 2); ctx.fill();
        }
      }
    },

    _renderTraps(ctx, camX, camY, logicalW, logicalH, time) {
      // 1. Timed Sharpened Bamboo Shoot Traps (emerging from mossy hollow-wood sleeves!)
      for (let i = 0; i < this.spikeTraps.length; i++) {
        const sp = this.spikeTraps[i];
        const sx = sp.x - camX;
        const sy = sp.y - camY;
        if (sx < -80 || sx > logicalW + 80 || sy < -60 || sy > logicalH + 60) continue;

        // Mossy bamboo-log trap sleeve (glows warm amber-red during brief warning tremor!)
        ctx.fillStyle = sp.state === 'warn' ? '#b85032' : '#4a6b32';
        ctx.beginPath();
        ctx.roundRect(sx - sp.w * 0.5, sy - 3, sp.w, 7, 3);
        ctx.fill();

        if (sp.extend > 0.04) {
          const spikeH = 23 * sp.extend;
          const count = 5;
          for (let k = 0; k < count; k++) {
            const bx = sx - sp.w * 0.42 + (k / (count - 1)) * sp.w * 0.84;
            // Natural sharpened bamboo stalk gradient (fresh green base -> pale sharp bamboo tip!)
            ctx.fillStyle = '#7bb852';
            ctx.strokeStyle = '#243d18';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(bx - 4.8, sy);
            ctx.lineTo(bx, sy - spikeH);
            ctx.lineTo(bx + 4.8, sy);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Pale beveled bamboo tip highlight
            ctx.fillStyle = '#e8f0c8';
            ctx.beginPath();
            ctx.moveTo(bx - 1.8, sy - spikeH * 0.55);
            ctx.lineTo(bx, sy - spikeH);
            ctx.lineTo(bx + 2.0, sy - spikeH * 0.55);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      // 2. Swinging Vine-Hung Mossy Thorn-Bramble Cedar Logs!
      for (let i = 0; i < this.pendulums.length; i++) {
        const pd = this.pendulums[i];
        const px = pd.pivotX - camX;
        const py = pd.pivotY - camY;
        const lx = pd.x - camX;
        const ly = pd.y - camY;
        if (ly < -180 || ly > logicalH + 180 || px < -220 || px > logicalW + 220) continue;

        // Thick twisted forest vine rope instead of iron chain!
        ctx.strokeStyle = '#2d4d20';
        ctx.lineWidth = 5.2;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(lx, ly); ctx.stroke();
        ctx.strokeStyle = '#68a646';
        ctx.lineWidth = 2.0;
        ctx.stroke();

        // Vine-wrapped branch knot pivot
        ctx.fillStyle = '#4c3222';
        ctx.beginPath(); ctx.arc(px, py, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5da642';
        ctx.beginPath(); ctx.arc(px - 2, py - 2, 4, 0, Math.PI * 2); ctx.fill();

        // Mossy natural cedar log ringed with sharp bamboo thorns!
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(-pd.angle);
        ctx.fillStyle = '#5c3b25';
        ctx.strokeStyle = '#26160d';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, pd.logR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#cfa06e';
        ctx.beginPath(); ctx.arc(0, 0, pd.logR * 0.68, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(92, 59, 37, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(0, 0, pd.logR * 0.36, 0, Math.PI * 2); ctx.stroke();

        // Sharp natural bamboo/wood thorns around log
        ctx.fillStyle = '#e6e8c3';
        ctx.strokeStyle = '#382a18';
        ctx.lineWidth = 1;
        for (let s = 0; s < 6; s++) {
          const a = (s / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a - 0.19) * pd.logR, Math.sin(a - 0.19) * pd.logR);
          ctx.lineTo(Math.cos(a) * (pd.logR + 9.5), Math.sin(a) * (pd.logR + 9.5));
          ctx.lineTo(Math.cos(a + 0.19) * pd.logR, Math.sin(a + 0.19) * pd.logR);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // 3. Hollow-Branch Bamboo Blow-Darts (Warm Blossom-Gold Warning Glint)
      for (let i = 0; i < this.arrowEmitters.length; i++) {
        const em = this.arrowEmitters[i];
        if (em.warn > 0.05) {
          const ex = em.x - camX;
          const ey = em.y - camY;
          ctx.fillStyle = `rgba(255, 206, 112, ${(em.warn * 0.85).toFixed(2)})`;
          ctx.beginPath(); ctx.arc(ex, ey, 6 + em.warn * 6, 0, Math.PI * 2); ctx.fill();
        }
      }

      for (let i = 0; i < this.arrows.length; i++) {
        const ar = this.arrows[i];
        const ax = ar.x - camX;
        const ay = ar.y - camY;
        const d = ar.dir;
        ctx.strokeStyle = '#8cc25a';
        ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.moveTo(ax - d * 18, ay); ctx.lineTo(ax + d * 12, ay); ctx.stroke();
        ctx.fillStyle = '#fff5d6';
        ctx.beginPath();
        ctx.moveTo(ax + d * 18, ay);
        ctx.lineTo(ax + d * 8, ay - 4.2);
        ctx.lineTo(ax + d * 8, ay + 4.2);
        ctx.closePath();
        ctx.fill();
        // Sakura-pink petal fletching!
        ctx.fillStyle = '#ff9ec2';
        ctx.fillRect(ax - d * 18, ay - 3, 6, 6);
      }
    }
  });
})();
