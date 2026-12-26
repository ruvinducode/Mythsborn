(function () {
  'use strict';

  /**
   * Sky Highland Ground Chunks, Alpine Sakura Lake, Fallen-Trunk Edanda & Foliage
   * Modular component attached to SakuraTimberBastion.prototype.
   */

  const {
    TOWER_X1, TOWER_X2, TOWER_W, BASE_Y, SUMMIT_Y,
    CRIMSON_START_X, NIGHT_JUNGLE_START_X, PAGODA_CX, PAGODA_GROUND_Y, UPPER_END_X,
    CRIMSON_POND, AREA10_SPANS,
    LAKE_X1, LAKE_X2, LAKE_WATER_Y, LAKE_BED_Y, BRIDGE_X1, BRIDGE_X2,
    clamp, makeRng, smootherstep,
    bakeSakuraCluster, bakeGreenFoliageCluster, bakeNaturalBranchLedge,
    bakeHighlandSakuraTree, bakeCrimsonCluster, bakeCrimsonSakuraTree
  } = window.SakuraBastionCore;

  Object.assign(window.SakuraTimberBastion.prototype, {
    // =========================================================================
    // 5B. OFFSCREEN-BAKED ULTRA-REALISTIC SAKURA-ALPINE GROUND CHUNK BAKER (640px)
    //     Chiseled lavender-granite masonry, rose-quartz crystal veins, hanging
    //     blossom ivy, scalloped velvet jade moss, carved shrine flagstones & micro-grain!
    // =========================================================================
    _getHighlandGroundChunk(chunkIdx) {
      if (this.highlandChunkCache.has(chunkIdx)) return this.highlandChunkCache.get(chunkIdx);

      const CHUNK_W = 640;
      const TOP_Y = SUMMIT_Y - 84;   // -840 (generous headroom for Area 10 rolling hills!)
      const BOT_Y = SUMMIT_Y + 380;  // -376
      const CHUNK_H = BOT_Y - TOP_Y; // 464px
      const x0 = chunkIdx * CHUNK_W;
      const x1 = x0 + CHUNK_W;
      const midX = x0 + CHUNK_W * 0.5;
      const isNightJungle = midX >= (NIGHT_JUNGLE_START_X - 40);
      const isCrimson = !isNightJungle && midX >= (CRIMSON_START_X - 40);

      const c = document.createElement('canvas');
      c.width = CHUNK_W;
      c.height = CHUNK_H;
      const g = c.getContext('2d');
      const rng = makeRng((910421 ^ Math.imul(chunkIdx + 17, 2654435761)) >>> 0);

      const minWorldX = Math.max(TOWER_X2 - 16, x0);
      const maxWorldX = Math.min(UPPER_END_X, x1);
      if (maxWorldX <= minWorldX) {
        const empty = { canvas: c, x0, topY: TOP_Y, w: CHUNK_W, h: CHUNK_H };
        this.highlandChunkCache.set(chunkIdx, empty);
        return empty;
      }

      const step = 16;
      const toLocalY = (wy) => wy - TOP_Y;

      // Helper: trace upper terrain surface polygon across this chunk
      const traceSurfaceToBottom = (yOff, waveAmp) => {
        g.beginPath();
        g.moveTo(minWorldX - x0, CHUNK_H + 6);
        for (let wx = minWorldX; wx <= maxWorldX; wx += step) {
          const wv = waveAmp ? (Math.sin(wx * 0.017 + yOff) * waveAmp + Math.cos(wx * 0.039 + yOff) * (waveAmp * 0.4)) : 0;
          g.lineTo(wx - x0, toLocalY(this.getUpperPlateauY(wx) + yOff + wv));
        }
        const wvEnd = waveAmp ? (Math.sin(maxWorldX * 0.017 + yOff) * waveAmp + Math.cos(maxWorldX * 0.039 + yOff) * (waveAmp * 0.4)) : 0;
        g.lineTo(maxWorldX - x0, toLocalY(this.getUpperPlateauY(maxWorldX) + yOff + wvEnd));
        g.lineTo(maxWorldX - x0, CHUNK_H + 6);
        g.closePath();
      };

      // 1. CLIP EVERYTHING INSIDE THE SCULPTED MOUNTAIN SILHOUETTE
      g.save();
      traceSurfaceToBottom(0, 0);
      g.clip();

      // Base atmospheric mountain stone gradient:
      // Area 8-9 = cool pearl-lavender alpine limestone; Area 10 = warm rose-terracotta;
      // Area 11 (Night Jungle) = deep midnight blue-teal jungle cliff basalt with smooth left-edge transition!
      const baseGrad = g.createLinearGradient(0, toLocalY(SUMMIT_Y), 0, CHUNK_H);
      if (isNightJungle) {
        baseGrad.addColorStop(0.00, '#3a586b'); // Moonlit mossy jungle slate
        baseGrad.addColorStop(0.18, '#263e54'); // Deep twilight forest blue-stone
        baseGrad.addColorStop(0.48, '#1a2c44'); // Midnight blue-indigo basalt
        baseGrad.addColorStop(0.78, '#111d32'); // Deep moonlit cliff rock
        baseGrad.addColorStop(1.00, '#0b1324'); // Nocturnal bedrock matching lower cliff shaft
      } else if (isCrimson) {
        baseGrad.addColorStop(0.00, '#a66b6e'); // Warm rose-terracotta volcanic sandstone
        baseGrad.addColorStop(0.18, '#7f4954'); // Antique sunset clay-stone
        baseGrad.addColorStop(0.48, '#532c3d'); // Deep mulberry-plum mountain basalt
        baseGrad.addColorStop(0.78, '#331a29'); // Twilight crimson-wine rock
        baseGrad.addColorStop(1.00, '#1e0f19'); // Deep volcanic bedrock
      } else {
        baseGrad.addColorStop(0.00, '#7e869c'); // Pale pearl-lavender alpine limestone
        baseGrad.addColorStop(0.18, '#5e6882'); // Weathered silver-slate stone
        baseGrad.addColorStop(0.48, '#3d4661'); // Deep indigo-plum mountain basalt
        baseGrad.addColorStop(0.78, '#262c42'); // Twilight sanctuary rock
        baseGrad.addColorStop(1.00, '#191e30'); // Cloud-abyss bedrock
      }
      const isTransitionChunk = isCrimson && x0 <= CRIMSON_START_X && x1 > CRIMSON_START_X;
      const isNightTransitionChunk = isNightJungle && x0 <= NIGHT_JUNGLE_START_X + 60 && x1 > NIGHT_JUNGLE_START_X - 40;
      g.fillStyle = baseGrad;
      g.fillRect(0, 0, CHUNK_W, CHUNK_H);
      if (isTransitionChunk) {
        // Seamless organic left-edge feather blending Area 9's cool slate into Area 10's warm rose-sandstone!
        const blendW = 220;
        const fadeG = g.createLinearGradient(0, 0, blendW, 0);
        fadeG.addColorStop(0.0, 'rgba(94, 104, 130, 0.94)');
        fadeG.addColorStop(0.45, 'rgba(94, 104, 130, 0.45)');
        fadeG.addColorStop(1.0, 'rgba(94, 104, 130, 0)');
        g.fillStyle = fadeG;
        g.fillRect(0, 0, blendW, CHUNK_H);
      } else if (isNightTransitionChunk) {
        // Seamless gradual feather blending Area 10's warm rose-plum ground into Area 11's dark moonlit jungle blue!
        const blendW = 360;
        const fadeG = g.createLinearGradient(0, 0, blendW, 0);
        fadeG.addColorStop(0.0, 'rgba(110, 62, 74, 0.94)');
        fadeG.addColorStop(0.42, 'rgba(78, 44, 62, 0.56)');
        fadeG.addColorStop(0.78, 'rgba(48, 38, 60, 0.22)');
        fadeG.addColorStop(1.0, 'rgba(38, 62, 84, 0)');
        g.fillStyle = fadeG;
        g.fillRect(0, 0, blendW, CHUNK_H);
      }

      // Layered curved geological rock strata waves with mineral rim veins
      const strata = isNightJungle ? [
        { off: 30,  col: 'rgba(34, 62, 78, 0.58)',  seam: 'rgba(132, 224, 218, 0.30)', amp: 6.5 },
        { off: 74,  col: 'rgba(24, 44, 66, 0.65)',  seam: 'rgba(154, 206, 250, 0.26)', amp: 8.5 },
        { off: 132, col: 'rgba(16, 30, 52, 0.74)',  seam: 'rgba(116, 198, 224, 0.22)', amp: 9.0 },
        { off: 205, col: 'rgba(10, 18, 34, 0.82)',  seam: 'rgba(128, 178, 232, 0.14)', amp: 10.0 }
      ] : isCrimson ? [
        { off: 30,  col: 'rgba(116, 60, 72, 0.55)',  seam: 'rgba(255, 214, 174, 0.34)', amp: 6.5 },
        { off: 74,  col: 'rgba(78, 38, 54, 0.62)',   seam: 'rgba(255, 168, 178, 0.30)', amp: 8.5 },
        { off: 132, col: 'rgba(48, 22, 36, 0.72)',   seam: 'rgba(255, 206, 148, 0.24)', amp: 9.0 },
        { off: 205, col: 'rgba(28, 13, 22, 0.80)',   seam: 'rgba(224, 150, 176, 0.16)', amp: 10.0 }
      ] : [
        { off: 30,  col: 'rgba(72, 82, 106, 0.55)', seam: 'rgba(226, 234, 250, 0.30)', amp: 6.5 },
        { off: 74,  col: 'rgba(46, 54, 76, 0.62)',  seam: 'rgba(248, 188, 216, 0.28)', amp: 8.5 },
        { off: 132, col: 'rgba(28, 34, 52, 0.72)',  seam: 'rgba(178, 220, 248, 0.22)', amp: 9.0 },
        { off: 205, col: 'rgba(18, 22, 36, 0.80)',  seam: 'rgba(210, 178, 212, 0.14)', amp: 10.0 }
      ];
      for (let s = 0; s < strata.length; s++) {
        const st = strata[s];
        traceSurfaceToBottom(st.off, st.amp);
        g.fillStyle = st.col;
        g.fill();
        g.strokeStyle = st.seam;
        g.lineWidth = 1.8;
        g.beginPath();
        for (let wx = minWorldX; wx <= maxWorldX; wx += step) {
          const wv = Math.sin(wx * 0.017 + st.off) * st.amp + Math.cos(wx * 0.039 + st.off) * (st.amp * 0.4);
          const lx = wx - x0;
          const ly = toLocalY(this.getUpperPlateauY(wx) + st.off + wv);
          if (wx === minWorldX) g.moveTo(lx, ly);
          else g.lineTo(lx, ly);
        }
        g.stroke();
      }

      // 2. INTERLOCKING CHISELED CLIFF PLATES (World-grid deterministic + organic biome scatter across transition!)
      const nightJunglePals = [
        ['#46687a', '#355368', '#52788a'],
        ['#2e485f', '#22394e', '#3c5a72'],
        ['#1e3148', '#15253a', '#29405a'],
        ['#132135', '#0d1829', '#1b2d45']
      ];
      const crimsonPals = [
        ['#b57a74', '#9a5f60', '#c4897c'],
        ['#874d56', '#6e3a46', '#9a5c62'],
        ['#5c2e3e', '#472131', '#6d3a4b'],
        ['#3c1d2b', '#2d1421', '#4b2636']
      ];
      const alpinePals = [
        ['#8d96ad', '#747e96', '#9da6bc'],
        ['#616c86', '#4f5973', '#737f99'],
        ['#414b66', '#333c54', '#4e5875'],
        ['#2b3248', '#22283b', '#363e57']
      ];
      const plateTiers = [
        { dyMin: 20,  dyMax: 52,  step: 46, rw: 34, rh: 15 },
        { dyMin: 56,  dyMax: 108, step: 50, rw: 44, rh: 20 },
        { dyMin: 112, dyMax: 176, step: 58, rw: 54, rh: 25 },
        { dyMin: 180, dyMax: 265, step: 70, rw: 64, rh: 30 }
      ];
      for (let ti = 0; ti < plateTiers.length; ti++) {
        const pt = plateTiers[ti];
        const firstCell = Math.floor((minWorldX - 88) / pt.step);
        const lastCell = Math.ceil((maxWorldX + 88) / pt.step);
        for (let ci = firstCell; ci <= lastCell; ci++) {
          const cellRng = makeRng((((ci + 131) * 2654435761) ^ ((ti + 7) * 374761393)) >>> 0);
          const wx = (ci + 0.5) * pt.step + (cellRng() - 0.5) * 30;
          if (wx < TOWER_X2 - 16 || wx > UPPER_END_X) continue;
          const surfY = this.getUpperPlateauY(wx);
          const lx = wx - x0;
          const ly = toLocalY(surfY + pt.dyMin + cellRng() * (pt.dyMax - pt.dyMin));
          const rx = pt.rw * (0.72 + cellRng() * 0.56);
          const ry = pt.rh * (0.72 + cellRng() * 0.52);
          if (lx + rx < -4 || lx - rx > CHUNK_W + 4) continue;
          const rot = (cellRng() - 0.5) * 0.28;
          const slabIsNight = wx >= NIGHT_JUNGLE_START_X + (cellRng() - 0.5) * 240;
          const slabIsCrimson = !slabIsNight && wx >= CRIMSON_START_X + (cellRng() - 0.5) * 160;
          const palList = slabIsNight ? nightJunglePals[ti] : (slabIsCrimson ? crimsonPals[ti] : alpinePals[ti]);
          const baseCol = palList[Math.floor(cellRng() * palList.length)];
          const hasCrack = cellRng() < 0.65;

          g.save();
          g.translate(lx, ly);
          g.rotate(rot);
          // Irregular chiseled 7-vertex granite slab
          g.beginPath();
          g.moveTo(-rx, ry * 0.15);
          g.lineTo(-rx * 0.72, -ry * 0.88);
          g.lineTo(-rx * 0.08, -ry);
          g.lineTo(rx * 0.68, -ry * 0.82);
          g.lineTo(rx, ry * 0.08);
          g.lineTo(rx * 0.64, ry * 0.92);
          g.lineTo(-rx * 0.58, ry);
          g.closePath();
          g.fillStyle = baseCol;
          g.fill();

          // Warm pearl-Sakura top-left sunlit facet bevel!
          g.fillStyle = ti === 0 ? 'rgba(244, 242, 252, 0.34)' : 'rgba(222, 230, 248, 0.22)';
          g.beginPath();
          g.moveTo(-rx * 0.88, 0);
          g.lineTo(-rx * 0.68, -ry * 0.82);
          g.lineTo(-rx * 0.08, -ry * 0.94);
          g.lineTo(rx * 0.58, -ry * 0.72);
          g.lineTo(rx * 0.22, -ry * 0.10);
          g.closePath();
          g.fill();

          // Deep cool underside shadow plane
          g.fillStyle = 'rgba(12, 16, 28, 0.42)';
          g.beginPath();
          g.moveTo(-rx * 0.74, ry * 0.32);
          g.lineTo(rx * 0.86, ry * 0.14);
          g.lineTo(rx * 0.58, ry * 0.88);
          g.lineTo(-rx * 0.54, ry * 0.94);
          g.closePath();
          g.fill();

          // Crisp mortar/crevice outline + internal hairline rock fracture
          g.strokeStyle = 'rgba(14, 18, 30, 0.62)';
          g.lineWidth = 1.4;
          g.stroke();
          if (hasCrack) {
            g.strokeStyle = 'rgba(16, 20, 34, 0.52)';
            g.lineWidth = 1.0;
            g.beginPath();
            g.moveTo(-rx * 0.32, -ry * 0.45);
            g.lineTo(rx * 0.05, ry * 0.05);
            g.lineTo(rx * 0.38, ry * 0.42);
            g.stroke();
          }
          g.restore();
        }
      }

      // 3. ANCIENT CARVED SHRINE ASHLAR STONE COPING (World-grid deterministic -> ZERO cut blocks across chunks!)
      const firstAsh = Math.floor((minWorldX - 40) / 54);
      const lastAsh = Math.ceil((maxWorldX + 40) / 54);
      for (let ai = firstAsh; ai <= lastAsh; ai++) {
        const wx = ai * 54;
        if (wx < TOWER_X2 - 16 || wx > UPPER_END_X + 120) continue;
        if (wx > LAKE_X1 - 24 && wx < LAKE_X2 + 24) continue;
        if (wx > CRIMSON_POND.x1 - 24 && wx < CRIMSON_POND.x2 + 24) continue;
        const aRng = makeRng(((ai + 73) * 1597334677) >>> 0);
        if (aRng() > 0.72) continue;
        const sy = toLocalY(this.getUpperPlateauY(wx));
        const lx = wx - x0;
        const bw = 34 + aRng() * 16;
        const bh = 16 + aRng() * 8;
        if (lx + bw * 0.5 < -2 || lx - bw * 0.5 > CHUNK_W + 2) continue;
        g.fillStyle = isNightJungle ? '#435d73' : (isCrimson ? '#a8706c' : '#8b94ab');
        g.beginPath();
        g.roundRect(lx - bw * 0.5, sy + 11, bw, bh, 2.5);
        g.fill();
        g.fillStyle = isNightJungle ? 'rgba(164, 218, 250, 0.34)' : (isCrimson ? 'rgba(255, 224, 198, 0.36)' : 'rgba(236, 240, 250, 0.34)');
        g.fillRect(lx - bw * 0.5 + 2, sy + 12, bw - 4, 3.5);
        g.strokeStyle = 'rgba(20, 26, 40, 0.58)';
        g.lineWidth = 1.2;
        g.strokeRect(lx - bw * 0.5, sy + 11, bw, bh);
        g.fillStyle = isNightJungle ? 'rgba(44, 162, 138, 0.54)' : (isCrimson ? 'rgba(186, 74, 96, 0.48)' : 'rgba(54, 146, 108, 0.45)');
        g.beginPath();
        g.ellipse(lx + bw * 0.25, sy + 13, 6, 3.2, 0.2, 0, Math.PI * 2);
        g.fill();
      }

      // 4. FINE QUARTZITE MINERAL SPECKLES (360 micro-grains per chunk!) & WEATHERED LICHEN WASHES
      for (let i = 0; i < 360; i++) {
        const wx = minWorldX + rng() * (maxWorldX - minWorldX);
        const sy = toLocalY(this.getUpperPlateauY(wx));
        const lx = wx - x0;
        const ly = sy + 16 + rng() * 240;
        const r = 0.8 + rng() * 1.9;
        const roll = rng();
        g.fillStyle = roll < 0.35
          ? 'rgba(240, 244, 255, 0.26)'
          : (roll < 0.52 ? 'rgba(255, 198, 224, 0.24)' : 'rgba(14, 18, 30, 0.36)');
        g.beginPath();
        g.arc(lx, ly, r, 0, Math.PI * 2);
        g.fill();
      }

      // Weathered silver-jade lichen blooms & damp vertical mountain seep trails (safely inset from chunk borders!)
      for (let i = 0; i < 14; i++) {
        const lx = 34 + rng() * (CHUNK_W - 68);
        const wx = x0 + lx;
        if (wx < minWorldX || wx > maxWorldX) continue;
        const sy = toLocalY(this.getUpperPlateauY(wx));
        const ly = sy + 24 + rng() * 90;
        g.fillStyle = i % 2 === 0 ? 'rgba(116, 192, 152, 0.20)' : 'rgba(196, 212, 206, 0.16)';
        g.beginPath();
        g.ellipse(lx, ly, 10 + rng() * 16, 4 + rng() * 6, (rng() - 0.5) * 0.5, 0, Math.PI * 2);
        g.fill();
      }

      // 5. BRANCHING LUMINOUS ROSE-QUARTZ & ICE-CRYSTAL VEINS + GEODE POCKETS (safely inset -> ZERO clipped veins!)
      for (let v = 0; v < 5; v++) {
        let vx = clamp(56 + ((v + 0.4) / 5) * (CHUNK_W - 112) + (rng() - 0.5) * 32, 48, CHUNK_W - 48);
        const wx = x0 + vx;
        if (wx < minWorldX + 24 || wx > maxWorldX - 24) continue;
        const sy = toLocalY(this.getUpperPlateauY(wx));
        let vy = sy + 42 + rng() * 95;
        const isPink = rng() < 0.72;
        const veinCol = isNightJungle
          ? (isPink ? 'rgba(116, 244, 228, 0.40)' : 'rgba(128, 196, 255, 0.38)')
          : isCrimson
            ? (isPink ? 'rgba(255, 194, 118, 0.42)' : 'rgba(255, 118, 152, 0.38)')
            : (isPink ? 'rgba(255, 178, 214, 0.36)' : 'rgba(164, 222, 255, 0.32)');
        const veinCore = isNightJungle
          ? (isPink ? 'rgba(218, 255, 250, 0.78)' : 'rgba(222, 244, 255, 0.72)')
          : isCrimson
            ? (isPink ? 'rgba(255, 240, 206, 0.74)' : 'rgba(255, 212, 224, 0.70)')
            : (isPink ? 'rgba(255, 240, 248, 0.68)' : 'rgba(232, 248, 255, 0.62)');
        g.strokeStyle = veinCol;
        g.lineWidth = 4.2;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(vx, vy);
        const pts = [[vx, vy]];
        for (let seg = 0; seg < 4; seg++) {
          vx = clamp(vx + (rng() - 0.35) * 36, 20, CHUNK_W - 20);
          vy += 12 + rng() * 24;
          g.lineTo(vx, vy);
          pts.push([vx, vy]);
        }
        g.stroke();

        g.strokeStyle = veinCore;
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k++) g.lineTo(pts[k][0], pts[k][1]);
        g.stroke();

        // Faceted crystal cluster sprouting at the start of the vein!
        const cx = pts[0][0], cy = pts[0][1];
        const glowG = g.createRadialGradient(cx, cy - 4, 2, cx, cy - 4, 24);
        glowG.addColorStop(0, isNightJungle
          ? (isPink ? 'rgba(110, 246, 226, 0.44)' : 'rgba(128, 202, 255, 0.40)')
          : isCrimson
            ? (isPink ? 'rgba(255, 198, 126, 0.40)' : 'rgba(255, 124, 158, 0.36)')
            : (isPink ? 'rgba(255, 188, 220, 0.36)' : 'rgba(170, 228, 255, 0.32)'));
        glowG.addColorStop(1, 'rgba(128, 202, 255, 0)');
        g.fillStyle = glowG;
        g.beginPath(); g.arc(cx, cy - 4, 24, 0, Math.PI * 2); g.fill();

        const shardCnt = 3 + Math.floor(rng() * 3);
        for (let sh = 0; sh < shardCnt; sh++) {
          const tilt = (sh - (shardCnt - 1) * 0.5) * 0.42;
          const shH = 12 + rng() * 15;
          const shW = 4.0 + rng() * 2.8;
          g.save();
          g.translate(cx + (sh - (shardCnt - 1) * 0.5) * 7, cy + 2);
          g.rotate(tilt);
          g.fillStyle = isNightJungle
            ? (isPink ? '#3ad4be' : '#4a9ce0')
            : isCrimson
              ? (isPink ? '#e69b54' : '#d6567c')
              : (isPink ? '#e27ca9' : '#76b8e0');
          g.beginPath();
          g.moveTo(-shW, 0); g.lineTo(-shW * 0.55, -shH * 0.72); g.lineTo(0, -shH); g.lineTo(shW * 0.65, -shH * 0.68); g.lineTo(shW, 0);
          g.closePath();
          g.fill();
          g.fillStyle = isNightJungle
            ? (isPink ? 'rgba(220, 255, 250, 0.90)' : 'rgba(224, 246, 255, 0.88)')
            : isCrimson
              ? (isPink ? 'rgba(255, 246, 214, 0.88)' : 'rgba(255, 226, 236, 0.86)')
              : (isPink ? 'rgba(255, 238, 247, 0.85)' : 'rgba(235, 250, 255, 0.85)');
          g.beginPath();
          g.moveTo(-shW * 0.72, -1); g.lineTo(-shW * 0.42, -shH * 0.68); g.lineTo(0, -shH * 0.96); g.lineTo(0, -1);
          g.closePath();
          g.fill();
          g.strokeStyle = 'rgba(32, 20, 44, 0.48)';
          g.lineWidth = 0.9;
          g.stroke();
          g.restore();
        }
      }

      // 6. DEEP FEATHERED OVERHANG AMBIENT OCCLUSION SHADOW under the mossy turf lip!
      for (let pass = 0; pass < 3; pass++) {
        g.fillStyle = pass === 0 ? 'rgba(14, 18, 34, 0.42)' : (pass === 1 ? 'rgba(14, 18, 34, 0.28)' : 'rgba(14, 18, 34, 0.16)');
        g.beginPath();
        for (let wx = minWorldX; wx <= maxWorldX; wx += step) {
          const sy = toLocalY(this.getUpperPlateauY(wx));
          if (wx === minWorldX) g.moveTo(wx - x0, sy + 2);
          else g.lineTo(wx - x0, sy + 2);
        }
        const depth = 18 + pass * 11;
        for (let wx = maxWorldX; wx >= minWorldX; wx -= step) {
          const sy = toLocalY(this.getUpperPlateauY(wx));
          const hang = depth + Math.sin(wx * 0.045) * 4.5;
          g.lineTo(wx - x0, sy + hang);
        }
        g.closePath();
        g.fill();
      }

      // 7. TRAILING CLIFF-FACE HANGING IVY VINES & PINK SAKURA BLOSSOM TENDRILS draping down the pale stone!
      for (let wx = Math.ceil(minWorldX / 68) * 68; wx < maxWorldX; wx += 68) {
        if (wx > LAKE_X1 - 18 && wx < LAKE_X2 + 18) continue;
        if (wx > CRIMSON_POND.x1 - 24 && wx < CRIMSON_POND.x2 + 24) continue;
        if (rng() > 0.76) continue;
        const lx = wx - x0 + (rng() - 0.5) * 18;
        const sy = toLocalY(this.getUpperPlateauY(wx)) + 14;
        const vLen = 28 + rng() * 52;
        const curve = (rng() - 0.5) * 18;
        g.strokeStyle = isNightJungle ? '#174c44' : (isCrimson ? '#6b283c' : '#1e5744');
        g.lineWidth = 2.0;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(lx, sy);
        g.quadraticCurveTo(lx + curve * 0.6, sy + vLen * 0.5, lx + curve, sy + vLen);
        g.stroke();
        const lCount = 4 + Math.floor(vLen / 11);
        for (let li = 1; li <= lCount; li++) {
          const u = li / (lCount + 0.3);
          const px = lx + curve * u * u;
          const py = sy + vLen * u;
          const side = li % 2 === 0 ? 1 : -1;
          g.fillStyle = isNightJungle
            ? (li % 3 === 0 ? '#5ad4b8' : '#237868')
            : isCrimson
              ? (li % 3 === 0 ? '#f09486' : '#a83c56')
              : (li % 3 === 0 ? '#7de0a8' : '#358c6b');
          g.beginPath();
          g.ellipse(px + side * 3.5, py, 4.0, 1.9, side * 0.55, 0, Math.PI * 2);
          g.fill();
          if (li % 3 === 1 && rng() < 0.65) {
            g.fillStyle = isNightJungle
              ? (li === lCount ? '#b8fff2' : '#7de6ff')
              : isCrimson
                ? (li === lCount ? '#ffe9c4' : '#ff9ca8')
                : (li === lCount ? '#fff0f7' : '#ffc0dc');
            g.beginPath();
            g.arc(px - side * 2.8, py + 1.2, 2.5, 0, Math.PI * 2);
            g.fill();
          }
        }
      }

      g.restore(); // End rock-silhouette clip

      // 8. ULTRA-DETAILED 4-LAYER VELVET ALPINE JADE-CELADON MOSS TURF LIP!
      const drawTurfRibbon = (fillStyle, topOff, botBase, waveFreq, waveAmp) => {
        g.fillStyle = fillStyle;
        g.beginPath();
        for (let wx = minWorldX; wx <= maxWorldX; wx += step) {
          const sy = toLocalY(this.getUpperPlateauY(wx));
          if (wx === minWorldX) g.moveTo(wx - x0, sy + topOff);
          else g.lineTo(wx - x0, sy + topOff);
        }
        for (let wx = maxWorldX; wx >= minWorldX; wx -= step) {
          const sy = toLocalY(this.getUpperPlateauY(wx));
          const hang = botBase + Math.sin(wx * waveFreq) * waveAmp + Math.cos(wx * waveFreq * 1.9) * (waveAmp * 0.45);
          g.lineTo(wx - x0, sy + hang);
        }
        g.closePath();
        g.fill();
      };
      if (isNightJungle) {
        // Area 11: Lush Deep-Emerald & Moonlit Blue-Jade Night Jungle Turf Lip!
        drawTurfRibbon('#0d3030', -2, 21, 0.055, 4.4);
        drawTurfRibbon('#1b5d54', -2, 14, 0.062, 3.4);
        drawTurfRibbon('#348c7e', -2, 7.8, 0.070, 2.3);
        if (isNightTransitionChunk) {
          // Smoothly blend Area 10's sunset crimson turf into Area 11's dark moonlit jungle moss across 300px!
          const nt1 = g.createLinearGradient(0, 0, 300, 0);
          nt1.addColorStop(0, 'rgba(166, 63, 88, 0.95)');
          nt1.addColorStop(0.5, 'rgba(116, 64, 86, 0.45)');
          nt1.addColorStop(1, 'rgba(27, 93, 84, 0)');
          drawTurfRibbon(nt1, -2, 16, 0.060, 3.2);
          const nt2 = g.createLinearGradient(0, 0, 240, 0);
          nt2.addColorStop(0, 'rgba(222, 117, 120, 0.90)');
          nt2.addColorStop(1, 'rgba(52, 140, 126, 0)');
          drawTurfRibbon(nt2, -2, 8, 0.070, 2.2);
        }
      } else if (isCrimson) {
        // Area 10: Distinct Velvet Sunset-Rose, Crimson-Berry & Warm Apricot-Gold Sakura Turf!
        drawTurfRibbon('#5c233a', -2, 20, 0.055, 4.4); // Deep wine-plum moss skirt
        drawTurfRibbon('#a63f58', -2, 13.5, 0.062, 3.4); // Rich crimson-rose mid turf
        drawTurfRibbon('#de7578', -2, 7.5, 0.070, 2.3); // Sunlit sunset-coral crest cap
        if (isTransitionChunk) {
          // Smoothly blend Area 9's jade moss lip into Area 10's sunset crimson turf across the first 190px!
          const tFade1 = g.createLinearGradient(0, 0, 190, 0);
          tFade1.addColorStop(0, 'rgba(47, 130, 102, 0.96)');
          tFade1.addColorStop(0.55, 'rgba(47, 130, 102, 0.42)');
          tFade1.addColorStop(1, 'rgba(47, 130, 102, 0)');
          drawTurfRibbon(tFade1, -2, 16, 0.060, 3.2);
          const tFade2 = g.createLinearGradient(0, 0, 160, 0);
          tFade2.addColorStop(0, 'rgba(82, 179, 134, 0.92)');
          tFade2.addColorStop(1, 'rgba(82, 179, 134, 0)');
          drawTurfRibbon(tFade2, -2, 8, 0.070, 2.2);
        }
      } else {
        drawTurfRibbon('#1b5241', -2, 19, 0.055, 4.2); // Deep shadowed alpine jade moss skirt
        drawTurfRibbon('#2f8266', -2, 13, 0.062, 3.2); // Rich mid jade moss
        drawTurfRibbon('#52b386', -2, 7.5, 0.070, 2.2); // Sunlit celadon moss cap
      }

      // Scalloped organic velvet moss cushions & hanging moss puffs along the entire lip!
      for (let wx = minWorldX + 8; wx < maxWorldX - 8; wx += 14 + rng() * 10) {
        const lx = wx - x0;
        const sy = toLocalY(this.getUpperPlateauY(wx));
        const r = 4.2 + rng() * 4.8;
        g.fillStyle = isNightJungle
          ? (rng() < 0.45 ? '#1b5a52' : '#32867a')
          : isCrimson
            ? (rng() < 0.45 ? '#9c3a54' : '#d66d74')
            : (rng() < 0.45 ? '#358c6c' : '#5bbd8e');
        g.beginPath();
        g.arc(lx, sy + 11 + rng() * 6, r, 0, Math.PI * 2);
        g.fill();
        if (rng() < 0.45) {
          g.fillStyle = isNightJungle ? '#8ce8dc' : (isCrimson ? '#ffc9b0' : '#a4f0c4');
          g.beginPath();
          g.arc(lx - 1.2, sy + 6 + rng() * 4, r * 0.55, 0, Math.PI * 2);
          g.fill();
        }
      }

      // Crisp sunlit / moonlit dew rim along crest
      g.strokeStyle = isNightJungle ? '#98e4e0' : (isCrimson ? '#ffdcc2' : '#a8f2c8');
      g.lineWidth = 2.4;
      g.beginPath();
      for (let wx = minWorldX; wx <= maxWorldX; wx += step) {
        const sy = toLocalY(this.getUpperPlateauY(wx));
        if (wx === minWorldX) g.moveTo(wx - x0, sy - 1);
        else g.lineTo(wx - x0, sy - 1);
      }
      g.stroke();

      // 9. HAND-CUT WEATHERED JAPANESE SHRINE FLAGSTONES ("TOBI-ISHI") BAKED FLUSH INTO TURF!
      for (let i = 0; i < this.highlandFlagstones.length; i++) {
        const fl = this.highlandFlagstones[i];
        if (fl.x < x0 - 40 || fl.x > x1 + 40) continue;
        const lx = fl.x - x0;
        const sy = toLocalY(this.getUpperPlateauY(fl.x));
        const hw = fl.w * 0.5;
        g.fillStyle = 'rgba(18, 24, 40, 0.52)';
        g.beginPath(); g.roundRect(lx - hw - 1.5, sy - 1, fl.w + 3, fl.h + 3, 3.5); g.fill();
        g.fillStyle = isNightJungle ? '#486075' : (isCrimson ? '#a67472' : '#8792a8');
        g.beginPath(); g.roundRect(lx - hw, sy - 2.5, fl.w, fl.h, 3); g.fill();
        g.fillStyle = isNightJungle ? '#9ec6e2' : (isCrimson ? '#f2d2c4' : '#d8deeb');
        g.beginPath(); g.roundRect(lx - hw + 2, sy - 2.5, fl.w - 4, fl.h * 0.44, 2); g.fill();
        // Fine chiseled seam & micro-speckles on flagstone
        g.strokeStyle = 'rgba(34, 42, 60, 0.46)';
        g.lineWidth = 1.0;
        g.beginPath(); g.moveTo(lx + fl.crack, sy - 2); g.lineTo(lx + fl.crack + 2.5, sy + fl.h - 2.5); g.stroke();
        if (fl.hasMoss) {
          g.fillStyle = isNightJungle ? '#3eb098' : (isCrimson ? '#d96c78' : '#4eb082');
          g.beginPath(); g.ellipse(lx - hw + 5, sy - 1.2, 6.5, 2.2, 0, 0, Math.PI * 2); g.fill();
        }
        if (fl.hasPetal) {
          g.fillStyle = isNightJungle ? '#a8f6f0' : (isCrimson ? '#ffe0b8' : '#ffc8df');
          g.beginPath(); g.ellipse(lx + hw * 0.35, sy - 2.8, 3.4, 1.5, 0.25, 0, Math.PI * 2); g.fill();
        }
      }

      // 10. DENSE MICRO-LAYERED FALLEN SAKURA PETAL CARPET ALONG THE HIGHLAND CREST!
      for (let p = 0; p < 165; p++) {
        const wx = minWorldX + rng() * (maxWorldX - minWorldX);
        if (wx > LAKE_X1 - 14 && wx < LAKE_X2 + 14) continue;
        if (wx > CRIMSON_POND.x1 - 24 && wx < CRIMSON_POND.x2 + 24) continue;
        const lx = wx - x0;
        const sy = toLocalY(this.getUpperPlateauY(wx)) + (rng() - 0.35) * 9;
        const roll = rng();
        g.fillStyle = isCrimson
          ? (roll < 0.32 ? '#ffebd1' : (roll < 0.72 ? '#ff98a4' : '#d94866'))
          : (roll < 0.35 ? '#fff2f7' : (roll < 0.78 ? '#ffc2dc' : '#f294bd'));
        g.beginPath();
        g.ellipse(lx, sy, 2.2 + rng() * 2.5, 1.0 + rng() * 1.1, rng() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }

      const entry = { canvas: c, x0, topY: TOP_Y, w: CHUNK_W, h: CHUNK_H };
      this.highlandChunkCache.set(chunkIdx, entry);
      return entry;
    },

    /**
     * Ultra-Realistic Sky Highland Alpine Sakura Lake:
     * Crystal turquoise-sapphire water depth, slanting underwater sunbeams & caustics,
     * visible submerged smooth pebbles & swaying aquatic weeds, 4 swimming Koi fish,
     * dark reflection of the fallen giant trunk, floating water-lilies & lotus blooms,
     * shoreline foam, swaying reeds & skimming dragonflies!
     */
    _getLakeBaseCanvas() {
      if (this._lakeBaseCanvas) return this._lakeBaseCanvas;
      const x0 = LAKE_X1 - 40;
      const w = (LAKE_X2 + 40) - x0;
      const h = 136;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      // 1. Crystal-Clear Alpine Turquoise-to-Sapphire Depth Gradient (baked once!)
      const wg = g.createLinearGradient(0, 0, 0, 130);
      wg.addColorStop(0, 'rgba(110, 214, 236, 0.86)');
      wg.addColorStop(0.24, 'rgba(46, 156, 188, 0.90)');
      wg.addColorStop(0.65, 'rgba(20, 92, 128, 0.95)');
      wg.addColorStop(1, 'rgba(10, 40, 64, 0.99)');
      g.fillStyle = wg;
      g.fillRect(0, 0, w, 134);
      // 2. Submerged River Pebbles on the Lakebed (baked once!)
      const bedOffY = LAKE_BED_Y - LAKE_WATER_Y;
      for (let i = 0; i < this.lakeBedPebbles.length; i++) {
        const pb = this.lakeBedPebbles[i];
        const px = pb.x - x0;
        const py = bedOffY + pb.dy;
        g.fillStyle = pb.tone;
        g.beginPath();
        g.ellipse(px, py, pb.rx, pb.ry, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(155, 224, 238, 0.16)';
        g.beginPath();
        g.ellipse(px - pb.rx * 0.2, py - pb.ry * 0.3, pb.rx * 0.45, pb.ry * 0.3, 0, 0, Math.PI * 2);
        g.fill();
      }
      this._lakeBaseCanvas = { canvas: c, x0, w, h };
      return this._lakeBaseCanvas;
    },

    _renderHighlandLake(ctx, camX, camY, logicalW, logicalH, time) {
      const sx1 = LAKE_X1 - 40 - camX;
      const sx2 = LAKE_X2 + 40 - camX;
      if (sx2 < -40 || sx1 > logicalW + 40) return;
      const waterSy = LAKE_WATER_Y - camY;
      const bedSy = LAKE_BED_Y + 18 - camY;
      if (waterSy > logicalH + 40 || bedSy < -40) return;

      // 1 & 3. Pre-Baked Crystal-Clear Lake Basin Gradient + Submerged Lakebed Pebbles (1 integer GPU blit, ZERO ctx.clip()!)
      const lakeBase = this._getLakeBaseCanvas();
      ctx.drawImage(lakeBase.canvas, Math.round(lakeBase.x0 - camX), Math.round(waterSy));

      // 2. Diagonal Underwater Morning Sunbeams & Shimmering Caustic Shafts (no clip mask needed — banks overlap edges!)
      for (let i = 0; i < 8; i++) {
        const bx = LAKE_X1 + 85 + i * 110 + Math.sin(time * 0.7 + i * 1.2) * 18 - camX;
        const bw = 22 + (i % 3) * 14;
        if (bx + bw + 44 < -20 || bx > logicalW + 20) continue;
        const alpha = 0.08 + 0.05 * Math.sin(time * 1.9 + i * 1.7);
        ctx.fillStyle = `rgba(215, 250, 255, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(bx, waterSy);
        ctx.lineTo(bx + bw, waterSy);
        ctx.lineTo(bx + bw + 44, waterSy + 124);
        ctx.lineTo(bx + 44, waterSy + 124);
        ctx.closePath();
        ctx.fill();
      }

      // 3B. Swaying Underwater Lake Grass on the Lakebed (single batched stroke!)
      ctx.strokeStyle = 'rgba(34, 118, 92, 0.52)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < this.lakeWeeds.length; i++) {
        const wd = this.lakeWeeds[i];
        const wx = wd.x - camX;
        if (wx < -30 || wx > logicalW + 30) continue;
        const wy = LAKE_BED_Y - camY;
        const sw = Math.sin(time * 1.6 + wd.phase) * 9;
        ctx.moveTo(wx, wy + 4);
        ctx.quadraticCurveTo(wx + sw * 0.5, wy - wd.h * 0.55, wx + sw, wy - wd.h);
      }
      ctx.stroke();

      // 4. Soft Pink Sakura Sky & Giant Fallen Log Reflection (2 batched fills instead of 40 separate fills!)
      ctx.fillStyle = 'rgba(255, 224, 238, 0.24)';
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const rx = LAKE_X1 + 35 + ((i * 58 + Math.sin(time * 0.9 + i) * 14) % (LAKE_X2 - LAKE_X1 - 70)) - camX;
        const ry = waterSy + 5 + (i % 4) * 8;
        const rw = 26 + (i % 3) * 18;
        ctx.moveTo(rx + rw, ry);
        ctx.ellipse(rx, ry, rw, 2.4, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      // Subtle dark rippling reflection of the massive fallen log & hanging vines right beneath it!
      ctx.fillStyle = 'rgba(18, 34, 42, 0.26)';
      ctx.beginPath();
      for (let wx = LAKE_X1 + 30; wx < LAKE_X2 - 30; wx += 42) {
        const rx = wx + Math.sin(time * 2.5 + wx * 0.04) * 5 - camX;
        ctx.moveTo(rx + 24, waterSy + 14);
        ctx.ellipse(rx, waterSy + 14, 24, 4.5, 0, 0, Math.PI * 2);
      }
      ctx.fill();

      // 5. Slow-Swimming Japanese Koi Fish beneath the crystal water!
      for (let i = 0; i < this.lakeKoi.length; i++) {
        const k = this.lakeKoi[i];
        const span = (LAKE_X2 - LAKE_X1) - 180;
        const raw = ((k.x - (LAKE_X1 + 90)) + time * k.vx) % (span * 2);
        const wrapped = raw < 0 ? raw + span * 2 : raw;
        const dir = wrapped < span ? 1 : -1;
        const wx = LAKE_X1 + 90 + (wrapped < span ? wrapped : span * 2 - wrapped);
        const kx = wx - camX;
        const ky = k.y + Math.sin(time * 2.2 + k.phase) * 3.5 - camY;
        const tailWag = Math.sin(time * 7.5 + k.phase) * 4;

        ctx.save();
        ctx.translate(kx, ky);
        if (dir < 0) ctx.scale(-1, 1);
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = k.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, k.len * 0.5, 4.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = k.accent;
        ctx.beginPath();
        ctx.ellipse(3, -0.5, k.len * 0.22, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = k.color;
        ctx.beginPath();
        ctx.moveTo(-k.len * 0.45, 0);
        ctx.lineTo(-k.len * 0.84, -4.5 + tailWag);
        ctx.lineTo(-k.len * 0.84, 4.5 + tailWag);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 6. Floating Emerald Water-Lily Pads, Blooming Pink Lotus Flowers & Drifting Sakura Petals!
      for (let i = 0; i < this.lakeLilies.length; i++) {
        const ll = this.lakeLilies[i];
        const lx = ll.x + Math.sin(time * 1.1 + ll.phase) * 3 - camX;
        const ly = waterSy + 2 + Math.sin(time * 2.0 + ll.phase) * 1.2;
        if (lx < -40 || lx > logicalW + 40) continue;

        ctx.fillStyle = '#3c8a3c';
        ctx.strokeStyle = '#1f4f22';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(lx, ly, ll.rx, ll.rx * 0.28, 0, 0.25, Math.PI * 2 - 0.15);
        ctx.lineTo(lx, ly);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (ll.hasLotus) {
          ctx.fillStyle = '#ff9ec4';
          ctx.beginPath();
          ctx.ellipse(lx - 3.2, ly - 4, 4.6, 3.2, -0.3, 0, Math.PI * 2);
          ctx.ellipse(lx + 3.2, ly - 4, 4.6, 3.2, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffe8f2';
          ctx.beginPath();
          ctx.ellipse(lx, ly - 5.5, 3.5, 4.3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffe066';
          ctx.beginPath(); ctx.arc(lx, ly - 4, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 7. Crisp Sunlit Rippling Water Surface Line + Morning Sunlight Glints!
      ctx.strokeStyle = 'rgba(232, 252, 255, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let wx = LAKE_X1 - 10; wx <= LAKE_X2 + 10; wx += 20) {
        const rx = wx - camX;
        const ry = waterSy + Math.sin(time * 3.1 + wx * 0.045) * 1.7;
        if (wx === LAKE_X1 - 10) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.stroke();

      // Gentle sparkling sunlit diamonds along the water surface
      for (let s = 0; s < 10; s++) {
        const glint = Math.max(0, Math.sin(time * 3.8 + s * 2.1));
        if (glint < 0.55) continue;
        const gx = LAKE_X1 + 65 + s * 86 - camX;
        const gy = waterSy + 2 + (s % 3) * 4;
        ctx.fillStyle = `rgba(255, 255, 255, ${((glint - 0.55) * 1.9).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(gx, gy, 5.5 * glint, 1.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 8. Tall Swaying Lakeside Reeds, Cattails & Skimming Dragonflies!
      const reedGroups = [LAKE_X1 + 14, LAKE_X1 + 46, LAKE_X2 - 46, LAKE_X2 - 14];
      for (let g = 0; g < reedGroups.length; g++) {
        const baseX = reedGroups[g] - camX;
        if (baseX < -60 || baseX > logicalW + 60) continue;
        for (let r = -2; r <= 2; r++) {
          const rx = baseX + r * 6;
          const rh = 34 + ((Math.abs(r) + g) % 3) * 10;
          const sw = Math.sin(time * 2.1 + g + r * 0.7) * 5;
          ctx.strokeStyle = r % 2 === 0 ? '#3d7d34' : '#58a344';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(rx, waterSy + 8);
          ctx.quadraticCurveTo(rx + sw * 0.5, waterSy - rh * 0.5, rx + sw, waterSy - rh);
          ctx.stroke();
          if (r === 0 || r === 1) {
            ctx.fillStyle = '#5c3822';
            ctx.beginPath();
            ctx.ellipse(rx + sw * 0.9, waterSy - rh + 7, 2.8, 6.5, sw * 0.03, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      for (let d = 0; d < this.lakeDragonflies.length; d++) {
        const df = this.lakeDragonflies[d];
        const dx = df.x + Math.sin(time * df.speed + df.phase) * 48 - camX;
        const dy = df.y + Math.cos(time * df.speed * 1.8 + df.phase) * 10 - camY;
        if (dx < -20 || dx > logicalW + 20) continue;
        ctx.fillStyle = 'rgba(235, 252, 255, 0.72)';
        const wingH = 2.5 + Math.abs(Math.sin(time * 32 + d)) * 3.5;
        ctx.beginPath();
        ctx.ellipse(dx - 2, dy - 3, 5.5, wingH, -0.25, 0, Math.PI * 2);
        ctx.ellipse(dx + 2, dy - 3, 5.5, wingH, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = df.color;
        ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.moveTo(dx - 6, dy); ctx.lineTo(dx + 6, dy); ctx.stroke();
      }
    },

    /**
     * Ultra-Realistic Fallen Ancient Tree Trunk Footbridge ("Gas Kota Edanda") — ZERO handrail!
     * One massive gnarled weathered tree trunk resting on mossy shoreline boulders across the lake,
     * richly wrapped in spiraling emerald forest vines ("gas wal"), moss pads, shelf fungi & pink blossoms!
     */
    _renderNaturalEdanda(ctx, camX, camY, logicalW, logicalH, time) {
      const sx1 = BRIDGE_X1 - camX;
      const sx2 = BRIDGE_X2 - camX;
      if (sx2 < -90 || sx1 > logicalW + 90) return;

      const step = 24;
      const xs = [];
      for (let wx = BRIDGE_X1; wx <= BRIDGE_X2; wx += step) xs.push(wx);
      if (xs[xs.length - 1] < BRIDGE_X2) xs.push(BRIDGE_X2);

      // Organic tapering trunk radius (thicker gnarly root-end on left bank, tapering slightly toward right!)
      const logRadius = (wx) => {
        const u = clamp((wx - BRIDGE_X1) / (BRIDGE_X2 - BRIDGE_X1), 0, 1);
        const knot = Math.sin(u * Math.PI * 7) * 1.4 + Math.cos(u * Math.PI * 13) * 0.9;
        return 17.5 - u * 4.2 + (u < 0.12 ? (0.12 - u) * 58 : 0) + knot;
      };

      // 1. Back-side vine loops dipping UNDER the fallen tree trunk + trailing vine tendrils over the water!
      for (let i = 0; i < 15; i++) {
        const u = 0.06 + (i / 14) * 0.88;
        const wx = BRIDGE_X1 + u * (BRIDGE_X2 - BRIDGE_X1);
        const vx = wx - camX;
        if (vx < -50 || vx > logicalW + 50) continue;
        const topY = this.getBridgeY(wx) - camY;
        const r = logRadius(wx);
        const hangLen = 20 + (i % 4) * 12;
        const sw = Math.sin(time * 2.0 + i * 1.35) * 4.5;

        ctx.strokeStyle = '#2d6629';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(vx, topY + r * 1.4);
        ctx.quadraticCurveTo(vx + sw * 0.5, topY + r * 1.4 + hangLen * 0.55, vx + sw, topY + r * 1.4 + hangLen);
        ctx.stroke();

        // Leaves & pink blossom buds dangling from the trailing vine!
        ctx.fillStyle = '#5eb849';
        ctx.beginPath();
        ctx.ellipse(vx + sw * 0.45 + 3.5, topY + r * 1.4 + hangLen * 0.45, 4.4, 2.0, 0.5, 0, Math.PI * 2);
        ctx.ellipse(vx + sw * 0.78 - 3.5, topY + r * 1.4 + hangLen * 0.78, 4.0, 1.9, -0.5, 0, Math.PI * 2);
        ctx.fill();
        if (i % 2 === 0) {
          ctx.fillStyle = '#ffb8d4';
          ctx.beginPath(); ctx.arc(vx + sw, topY + r * 1.4 + hangLen, 3.2, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 2. Massive Gnarled Fallen Tree Trunk Silhouette (Organic Bark Body + Shaded Underside + Sunlit Top!)
      ctx.fillStyle = '#4f3220';
      ctx.beginPath();
      for (let i = 0; i < xs.length; i++) {
        const wx = xs[i];
        const y = this.getBridgeY(wx) - camY;
        if (i === 0) ctx.moveTo(wx - camX, y);
        else ctx.lineTo(wx - camX, y);
      }
      for (let i = xs.length - 1; i >= 0; i--) {
        const wx = xs[i];
        const y = this.getBridgeY(wx) + logRadius(wx) * 1.85 - camY;
        ctx.lineTo(wx - camX, y);
      }
      ctx.closePath();
      ctx.fill();

      // Sunlit warm upper bark ridge (top third of trunk)
      ctx.fillStyle = '#7d5336';
      ctx.beginPath();
      for (let i = 0; i < xs.length; i++) {
        const wx = xs[i];
        const y = this.getBridgeY(wx) - camY;
        if (i === 0) ctx.moveTo(wx - camX, y);
        else ctx.lineTo(wx - camX, y);
      }
      for (let i = xs.length - 1; i >= 0; i--) {
        const wx = xs[i];
        const y = this.getBridgeY(wx) + logRadius(wx) * 0.58 - camY;
        ctx.lineTo(wx - camX, y);
      }
      ctx.closePath();
      ctx.fill();

      // Deep water-shadowed bottom bark underside
      ctx.fillStyle = '#29170d';
      ctx.beginPath();
      for (let i = 0; i < xs.length; i++) {
        const wx = xs[i];
        const y = this.getBridgeY(wx) + logRadius(wx) * 1.25 - camY;
        if (i === 0) ctx.moveTo(wx - camX, y);
        else ctx.lineTo(wx - camX, y);
      }
      for (let i = xs.length - 1; i >= 0; i--) {
        const wx = xs[i];
        const y = this.getBridgeY(wx) + logRadius(wx) * 1.88 - camY;
        ctx.lineTo(wx - camX, y);
      }
      ctx.closePath();
      ctx.fill();

      // Crisp dark ink outline + gnarled longitudinal wood-bark fissures & knot whorls!
      ctx.strokeStyle = '#1f120a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < xs.length; i++) {
        const wx = xs[i];
        const y = this.getBridgeY(wx) - camY;
        if (i === 0) ctx.moveTo(wx - camX, y);
        else ctx.lineTo(wx - camX, y);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(28, 16, 9, 0.58)';
      ctx.lineWidth = 1.5;
      for (let row = 0; row < 3; row++) {
        ctx.beginPath();
        for (let i = 0; i < xs.length; i++) {
          const wx = xs[i];
          const r = logRadius(wx);
          const y = this.getBridgeY(wx) + r * (0.34 + row * 0.42) + Math.sin(wx * 0.04 + row * 2) * 2.2 - camY;
          if (i === 0) ctx.moveTo(wx - camX, y);
          else ctx.lineTo(wx - camX, y);
        }
        ctx.stroke();
      }

      // Snapped gnarly root flare on left bank & weathered cut/broken branch stub on right bank
      const yL = this.getBridgeY(BRIDGE_X1) - camY;
      ctx.strokeStyle = '#3d2517';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx1 + 6, yL + 10); ctx.quadraticCurveTo(sx1 - 14, yL + 18, sx1 - 24, yL + 34);
      ctx.moveTo(sx1 + 10, yL + 22); ctx.quadraticCurveTo(sx1 - 8, yL + 34, sx1 - 12, yL + 46);
      ctx.stroke();

      // 3. Thick Lush Forest Vines ("Gas Wal") Spiraling & Wrapping Tightly Around the Fallen Tree Trunk!
      for (let i = 0; i < 16; i++) {
        const u = 0.05 + (i / 15) * 0.90;
        const wx = BRIDGE_X1 + u * (BRIDGE_X2 - BRIDGE_X1);
        const vx = wx - camX;
        if (vx < -50 || vx > logicalW + 50) continue;
        const topY = this.getBridgeY(wx) - camY;
        const r = logRadius(wx);
        const slant = (i % 2 === 0 ? 18 : 14);

        // Diagonal vine coil wrapping over the front of the bark (dark border + vibrant green stem!)
        ctx.strokeStyle = '#1f471d';
        ctx.lineWidth = 5.4;
        ctx.beginPath();
        ctx.moveTo(vx - slant * 0.5, topY - 1);
        ctx.quadraticCurveTo(vx + 2, topY + r * 0.95, vx + slant * 0.55, topY + r * 1.85);
        ctx.stroke();

        ctx.strokeStyle = '#4ea340';
        ctx.lineWidth = 3.0;
        ctx.stroke();

        // Sprouting emerald leaves & tiny pink Sakura flower buds hugging the vine wrap!
        ctx.fillStyle = '#79cc56';
        ctx.beginPath();
        ctx.ellipse(vx - 4, topY + r * 0.45, 5.2, 2.5, -0.45, 0, Math.PI * 2);
        ctx.ellipse(vx + 6, topY + r * 1.15, 5.0, 2.4, 0.5, 0, Math.PI * 2);
        ctx.fill();
        if (i % 3 === 0) {
          ctx.fillStyle = '#ffd2e4';
          ctx.beginPath(); ctx.arc(vx + 2, topY + r * 0.65, 3.4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffe58f';
          ctx.beginPath(); ctx.arc(vx + 2, topY + r * 0.65, 1.2, 0, Math.PI * 2); ctx.fill();
        }
      }

      // 4. Soft Emerald Moss Cushions, Tiny Bracket Fungi & Fallen Pink Sakura Petals along the Trunk!
      for (let wx = BRIDGE_X1 + 26; wx < BRIDGE_X2 - 20; wx += 44) {
        const mx = wx - camX;
        if (mx < -40 || mx > logicalW + 40) continue;
        const my = this.getBridgeY(wx) - camY;
        const idx = Math.round(wx / 44);
        if (idx % 2 === 0) {
          ctx.fillStyle = '#4e963a';
          ctx.beginPath(); ctx.ellipse(mx, my + 2, 13, 3.8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#7ecc56';
          ctx.beginPath(); ctx.ellipse(mx - 2, my + 0.5, 8, 2.2, 0, 0, Math.PI * 2); ctx.fill();
        }
        if (idx % 3 === 1) {
          ctx.fillStyle = '#ffd4e6';
          ctx.beginPath(); ctx.ellipse(mx + 6, my - 0.5, 3.6, 1.7, 0.3, 0, Math.PI * 2); ctx.fill();
        }
        // Small cream woodland shelf mushrooms clinging to damp lower bark!
        if (idx % 5 === 2) {
          const r = logRadius(wx);
          ctx.fillStyle = '#e8d8be';
          ctx.strokeStyle = '#5c4328';
          ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.ellipse(mx, my + r * 1.1, 6.5, 2.8, 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      }

      // 5. Natural Mossy Shoreline Boulders cradling both ends of the fallen tree trunk solidly into the banks!
      const drawShoreBoulder = (bx, by) => {
        ctx.fillStyle = '#5e5b54';
        ctx.strokeStyle = '#24211c';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(bx, by + 18, 26, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#569c40';
        ctx.beginPath();
        ctx.ellipse(bx - 4, by + 9, 14, 4.5, -0.1, 0, Math.PI * 2);
        ctx.fill();
      };
      drawShoreBoulder(sx1 + 4, yL);
      drawShoreBoulder(sx2 - 4, this.getBridgeY(BRIDGE_X2) - camY);
    },

    _renderHighlandFlowers(ctx, camX, camY, logicalW, frontOnly, time) {
      const flMap = this.forestRef && this.forestRef.flowerSprites;
      for (let i = 0; i < this.highlandFlowers.length; i++) {
        const fl = this.highlandFlowers[i];
        if (fl.isFront !== frontOnly) continue;
        const sx = fl.x - camX;
        if (sx < -100 || sx > logicalW + 100) continue;
        const sy = this.getUpperPlateauY(fl.x) - camY + 5;
        const sp = flMap && flMap[fl.id];
        const sway = Math.sin(time * 2.2 + fl.phase) * 2.4;

        if (sp && sp.canvas) {
          const dw = sp.w * fl.scale;
          const dh = sp.h * fl.scale;
          ctx.drawImage(sp.canvas, sx - sp.ax * fl.scale + sway, sy - sp.ay * fl.scale, dw, dh);
        } else {
          ctx.fillStyle = '#4e993b';
          ctx.beginPath(); ctx.ellipse(sx, sy - 4, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffbfd6';
          ctx.beginPath();
          ctx.arc(sx - 6 + sway * 0.4, sy - 9, 3.6, 0, Math.PI * 2);
          ctx.arc(sx + 5 + sway * 0.4, sy - 11, 4.0, 0, Math.PI * 2);
          ctx.arc(sx + sway * 0.4, sy - 7, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },

    _drawHighlandBush(ctx, sx, sy, b, time) {
      const sw = Math.sin(time * 1.9 + b.phase) * 2.5;
      const hw = b.w * 0.5;
      const h = b.h;
      const isNight = b.x >= NIGHT_JUNGLE_START_X;
      const isCrimson = !isNight && b.x >= CRIMSON_START_X;
      ctx.fillStyle = isNight ? 'rgba(6, 14, 24, 0.36)' : (isCrimson ? 'rgba(34, 12, 22, 0.30)' : 'rgba(16, 26, 14, 0.28)');
      ctx.beginPath(); ctx.ellipse(sx, sy + 2, hw * 0.95, 5.5, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = isNight ? '#0e2c30' : (isCrimson ? '#592038' : '#255926');
      ctx.beginPath();
      ctx.ellipse(sx - hw * 0.42 + sw * 0.4, sy - h * 0.36, hw * 0.52, h * 0.42, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + hw * 0.40 + sw * 0.4, sy - h * 0.34, hw * 0.50, h * 0.40, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + sw * 0.6, sy - h * 0.58, hw * 0.56, h * 0.50, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isNight ? '#1b5856' : (isCrimson ? '#9c3a56' : '#438f39');
      ctx.beginPath();
      ctx.ellipse(sx - hw * 0.32 + sw * 0.5, sy - h * 0.44, hw * 0.42, h * 0.36, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + hw * 0.32 + sw * 0.5, sy - h * 0.42, hw * 0.40, h * 0.34, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + sw * 0.7, sy - h * 0.64, hw * 0.46, h * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isNight ? '#3e968e' : (isCrimson ? '#de7878' : '#7ec955');
      ctx.beginPath();
      ctx.ellipse(sx - hw * 0.22 + sw * 0.6, sy - h * 0.54, hw * 0.24, h * 0.20, 0, 0, Math.PI * 2);
      ctx.ellipse(sx + sw * 0.8, sy - h * 0.74, hw * 0.28, h * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      if (b.hasBlossoms) {
        const pts = [[-0.42, 0.50], [-0.10, 0.76], [0.22, 0.62], [0.46, 0.44], [0.05, 0.42]];
        for (let k = 0; k < pts.length; k++) {
          const fx = sx + pts[k][0] * hw + sw * 0.6;
          const fy = sy - pts[k][1] * h;
          ctx.fillStyle = isNight
            ? (k % 2 === 0 ? '#bff6ff' : '#d8c4ff')
            : isCrimson
              ? (k % 2 === 0 ? '#ffe5c4' : '#ff9ca8')
              : (k % 2 === 0 ? '#ffd6e6' : '#ff9ec2');
          ctx.beginPath(); ctx.arc(fx, fy, 3.6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffe58f';
          ctx.beginPath(); ctx.arc(fx, fy, 1.3, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  });
})();
