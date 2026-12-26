/**
 * Extracted Ultra-Realistic 2D Sakura Tree Engine (All 10 Tree Types)
 * Source: ultra_realistic_2d_sakura_tree_asset_studio.html
 * Exposes window.UltraSakuraTrees for offscreen Canvas baking in sakura_world.html.
 */
    (function () {
      'use strict';

      const SIZE = 900;
      const GROUND_Y = 810;

      /* ----------------------------------------------------------------------
       * 1. THE 10 DISTINCT SAKURA TREE DEFINITIONS
       * -------------------------------------------------------------------- */
      const TREE_CATALOG = [
        {
          id: 'tree-somei-yoshino',
          name: 'Ancient Shrine Somei-Yoshino',
          jp: '染井吉野',
          badge: 'Ancient',
          filterCat: 'ancient',
          baseSeed: 104729,
          palette: {
            barkDark: '#231714', barkMid: '#49362e', barkLit: '#7a6257', lenticel: '#9e887a',
            shadowCloud: ['#7a4c6b', '#966280'],
            midCloud: ['#e8a5bd', '#f4bfd2', '#f7cedc'],
            blossoms: ['#ffeef4', '#ffd9e7', '#ffc2d7', '#f7a8c4', '#fff7fa'],
            rim: '#fff8fb', stamen: '#d97a4a',
          },
        },
        {
          id: 'tree-shidare',
          name: 'Weeping Shidare-Zakura',
          jp: '枝垂れ桜',
          badge: 'Weeping',
          filterCat: 'weeping',
          baseSeed: 209357,
          palette: {
            barkDark: '#241816', barkMid: '#4c3832', barkLit: '#7d645b', lenticel: '#a68f82',
            shadowCloud: ['#8a4d70', '#a66287'],
            midCloud: ['#f09ec0', '#f7b8d2', '#fccde0'],
            blossoms: ['#ffe8f2', '#ffc9df', '#ffaccf', '#f28eb7', '#fff5fa'],
            rim: '#fff5fa', stamen: '#d96b52',
          },
        },
        {
          id: 'tree-cliffside',
          name: 'Wind-Swept Cliffside Sakura',
          jp: '崖の風桜',
          badge: 'Windswept',
          filterCat: 'weeping',
          baseSeed: 314159,
          palette: {
            barkDark: '#1f1716', barkMid: '#473936', barkLit: '#786762', lenticel: '#a8968c',
            shadowCloud: ['#7d4b6a', '#995f7e'],
            midCloud: ['#e69bb8', '#f5b8ce', '#faccdd'],
            blossoms: ['#ffebf2', '#ffd1e2', '#ffb5d0', '#f094b7', '#fff7fa'],
            rim: '#fff7fa', stamen: '#d98245',
          },
        },
        {
          id: 'tree-twin-trunk',
          name: "Twin-Trunk Lover's Sakura",
          jp: '夫婦桜',
          badge: 'Ancient',
          filterCat: 'ancient',
          baseSeed: 418273,
          palette: {
            barkDark: '#241715', barkMid: '#4d372f', barkLit: '#82675b', lenticel: '#ab9284',
            shadowCloud: ['#804b6c', '#9e6284'],
            midCloud: ['#eda6c2', '#f7bfd6', '#fcd4e4'],
            blossoms: ['#fff0f6', '#ffd6e6', '#ffbcd6', '#f59ec0', '#ffffff'],
            rim: '#fff9fc', stamen: '#e0894a',
          },
        },
        {
          id: 'tree-young-sapling',
          name: 'Young Village Courtyard Sapling',
          jp: '若木桜',
          badge: 'Village',
          filterCat: 'village',
          baseSeed: 528417,
          palette: {
            barkDark: '#2b1d17', barkMid: '#594034', barkLit: '#8c6e5e', lenticel: '#bfa593',
            shadowCloud: ['#8c5272', '#a8698b'],
            midCloud: ['#f2a7c4', '#fac3d8', '#ffd9e7'],
            blossoms: ['#fff0f5', '#ffd1e3', '#ffb3d1', '#f796bc', '#ffffff'],
            rim: '#fff8fb', stamen: '#e3963e',
            leaves: ['#6cb85c', '#4c8f42', '#8fd674'],
          },
        },
        {
          id: 'tree-yaezakura',
          name: 'Deep Crimson Yae-Zakura',
          jp: '八重桜',
          badge: 'Flowering',
          filterCat: 'village',
          baseSeed: 639183,
          palette: {
            barkDark: '#211415', barkMid: '#452e2d', barkLit: '#70524e', lenticel: '#9c7e78',
            shadowCloud: ['#691f44', '#8c2d5c'],
            midCloud: ['#c9497e', '#e36497', '#f288b2'],
            blossoms: ['#f77eae', '#e64c89', '#ff9ec4', '#cc3370', '#ffc4dc'],
            rim: '#ffd9e8', stamen: '#f2c14e',
          },
        },
        {
          id: 'tree-riverbank',
          name: 'Riverbank Leaning Sakura',
          jp: '川辺の桜',
          badge: 'Windswept',
          filterCat: 'weeping',
          baseSeed: 741829,
          palette: {
            barkDark: '#211815', barkMid: '#47372f', barkLit: '#786256', lenticel: '#a38d7e',
            shadowCloud: ['#784c6b', '#946182'],
            midCloud: ['#e8a2bd', '#f5bdd2', '#fad4e2'],
            blossoms: ['#ffedf4', '#ffd4e4', '#ffb8d2', '#f299ba', '#ffffff'],
            rim: '#fff7fa', stamen: '#d97e48',
          },
        },
        {
          id: 'tree-yamazakura',
          name: 'Mossy Mountain Yama-Zakura',
          jp: '山桜',
          badge: 'Wild',
          filterCat: 'village',
          baseSeed: 852941,
          palette: {
            barkDark: '#1c1715', barkMid: '#3d3430', barkLit: '#6b5e57', lenticel: '#96877d',
            shadowCloud: ['#785060', '#966b78'],
            midCloud: ['#ebbac6', '#f7d4dc', '#fce6eb'],
            blossoms: ['#ffffff', '#fff0f4', '#ffdbe5', '#f5c4d2', '#fff9fa'],
            rim: '#ffffff', stamen: '#d47c3f',
            leaves: ['#8c4530', '#a65838', '#6b3626', '#698a47'],
          },
        },
        {
          id: 'tree-garden-gnarled',
          name: 'Bonsai-Style Gnarled Garden Sakura',
          jp: '盆栽風庭園桜',
          badge: 'Village',
          filterCat: 'village',
          baseSeed: 963157,
          palette: {
            barkDark: '#211613', barkMid: '#4a352c', barkLit: '#7d6254', lenticel: '#ab9180',
            shadowCloud: ['#824b6b', '#a36486'],
            midCloud: ['#eda4c0', '#f7bed4', '#fcd4e3'],
            blossoms: ['#fff0f6', '#ffd6e6', '#ffb8d4', '#f294b8', '#ffffff'],
            rim: '#fff8fb', stamen: '#e08b46',
          },
        },
        {
          id: 'tree-spirit-sakura',
          name: 'Moonlit Spirit Sakura',
          jp: '月光霊桜',
          badge: 'Fantasy',
          filterCat: 'fantasy',
          baseSeed: 107419,
          palette: {
            barkDark: '#14192b', barkMid: '#2c3654', barkLit: '#5b6c94', lenticel: '#95b2d9',
            shadowCloud: ['#39336e', '#584c94'],
            midCloud: ['#b598e6', '#e0b8f0', '#b8e8ff'],
            blossoms: ['#fff2fa', '#ffd9f2', '#d4f5ff', '#99ecff', '#f7c2eb'],
            rim: '#e0fbff', stamen: '#6ee8ff',
            isFantasy: true,
          },
        },
      ];

      /* ----------------------------------------------------------------------
       * 2. DETERMINISTIC PRNG (mulberry32) & MATH HELPERS
       * -------------------------------------------------------------------- */
      function mulberry32(seed) {
        let a = seed >>> 0;
        return function () {
          a |= 0;
          a = (a + 0x6d2b79f5) | 0;
          let t = Math.imul(a ^ (a >>> 15), 1 | a);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }

      function createRng(seed) {
        const next = mulberry32(seed);
        return {
          next,
          range: (min, max) => min + next() * (max - min),
          int: (min, max) => Math.floor(min + next() * (max - min + 1)),
          pick: (arr) => arr[Math.floor(next() * arr.length)],
          chance: (p) => next() < p,
        };
      }

      function quadPt(p0, p1, p2, t) {
        const omt = 1 - t;
        return {
          x: omt * omt * p0.x + 2 * omt * t * p1.x + t * t * p2.x,
          y: omt * omt * p0.y + 2 * omt * t * p1.y + t * t * p2.y,
        };
      }

      function quadTan(p0, p1, p2, t) {
        const omt = 1 - t;
        return {
          x: 2 * omt * (p1.x - p0.x) + 2 * t * (p2.x - p1.x),
          y: 2 * omt * (p1.y - p0.y) + 2 * t * (p2.y - p1.y),
        };
      }

      /* ----------------------------------------------------------------------
       * 3. PRE-RENDERED 5-PETAL SAKURA BLOSSOM & LEAF STAMPS (ULTRA-CRISP)
       * -------------------------------------------------------------------- */
      function buildBlossomStamps(palette) {
        const stamps = [];
        palette.blossoms.forEach((col, idx) => {
          const c = document.createElement('canvas');
          c.width = 28;
          c.height = 28;
          const ctx = c.getContext('2d');
          ctx.translate(14, 14);
          ctx.rotate((idx * 0.42) % Math.PI);

          // Draw 5 notched sakura petals
          for (let p = 0; p < 5; p++) {
            ctx.save();
            ctx.rotate((p / 5) * Math.PI * 2);
            const g = ctx.createRadialGradient(0, -2, 1, 0, -6, 10);
            g.addColorStop(0, palette.stamen);
            g.addColorStop(0.28, col);
            g.addColorStop(1, col);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(-4.6, -3.5, -5.2, -10.5, -1.6, -12.2);
            ctx.lineTo(0, -10.0); // Iconic sakura petal notch
            ctx.lineTo(1.6, -12.2);
            ctx.bezierCurveTo(5.2, -10.5, 4.6, -3.5, 0, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          // Tiny golden-crimson stamen core
          ctx.fillStyle = palette.stamen;
          ctx.beginPath();
          ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff5d6';
          ctx.beginPath();
          ctx.arc(-0.5, -0.5, 0.9, 0, Math.PI * 2);
          ctx.fill();

          stamps.push(c);
        });
        return stamps;
      }

      function buildLeafStamps(leafColors) {
        if (!leafColors || !leafColors.length) return [];
        return leafColors.map((col) => {
          const c = document.createElement('canvas');
          c.width = 24;
          c.height = 24;
          const ctx = c.getContext('2d');
          ctx.translate(12, 12);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(-9, 0);
          ctx.quadraticCurveTo(0, -6.5, 10, 0);
          ctx.quadraticCurveTo(0, 6.5, -9, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(-7, 0);
          ctx.lineTo(8, 0);
          ctx.stroke();
          return c;
        });
      }

      /* ----------------------------------------------------------------------
       * 4. REALISTIC BARK, LENTICELS, ROOTS & MOSS RENDERING ENGINE
       * -------------------------------------------------------------------- */
      function drawTaperedBranch(ctx, p0, p1, p2, wStart, wEnd, pal, rng, depth = 0) {
        const steps = Math.max(10, Math.floor(Math.hypot(p2.x - p0.x, p2.y - p0.y) / 14));
        const leftPts = [];
        const rightPts = [];
        const centerPts = [];
        const wobbleAmp = depth === 0 ? 3.2 : depth === 1 ? 1.8 : 0.7;

        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const pt = quadPt(p0, p1, p2, t);
          const tan = quadTan(p0, p1, p2, t);
          const len = Math.hypot(tan.x, tan.y) || 1;
          const nx = -tan.y / len;
          const ny = tan.x / len;

          // Subtle gnarl & root flare at very base
          const flare = depth === 0 && t < 0.22 ? Math.pow(1 - t / 0.22, 2) * (wStart * 0.45) : 0;
          const hw = ((wStart + (wEnd - wStart) * t) * 0.5) + flare;
          const wob = (i === 0 || i === steps) ? 0 : Math.sin(t * Math.PI * 3.5 + depth) * wobbleAmp;

          centerPts.push({ x: pt.x, y: pt.y, nx, ny, hw });
          leftPts.push({ x: pt.x + nx * (hw + wob), y: pt.y + ny * (hw + wob) });
          rightPts.push({ x: pt.x - nx * (hw - wob), y: pt.y - ny * (hw - wob) });
        }

        // Compute cross-sectional cylindrical bark gradient (sunlit upper-left -> shadowed lower-right)
        const mid = centerPts[Math.floor(steps * 0.5)];
        const grad = ctx.createLinearGradient(
          mid.x - mid.hw * 1.1, mid.y - mid.hw * 0.4,
          mid.x + mid.hw * 1.1, mid.y + mid.hw * 0.4
        );
        grad.addColorStop(0, pal.barkLit);
        grad.addColorStop(0.32, pal.barkMid);
        grad.addColorStop(0.78, pal.barkDark);
        grad.addColorStop(1, '#140c0a');

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(leftPts[0].x, leftPts[0].y);
        for (let i = 1; i <= steps; i++) ctx.lineTo(leftPts[i].x, leftPts[i].y);
        for (let i = steps; i >= 0; i--) ctx.lineTo(rightPts[i].x, rightPts[i].y);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        // Subtle dark ink edge on shadow side
        ctx.strokeStyle = 'rgba(18, 10, 8, 0.55)';
        ctx.lineWidth = Math.max(0.8, 1.8 - depth * 0.4);
        ctx.stroke();

        // Clip interior details (bark fissures & cherry-bark horizontal lenticels)
        if (wStart >= 10) {
          ctx.clip();

          // Longitudinal deep bark crevices
          const fissures = Math.min(8, Math.floor(wStart / 8));
          for (let fIdx = 0; fIdx < fissures; fIdx++) {
            const offsetFrac = rng.range(-0.68, 0.68);
            const tStart = rng.range(0.05, 0.45);
            const tEnd = Math.min(0.96, tStart + rng.range(0.25, 0.55));
            ctx.beginPath();
            for (let s = 0; s <= 8; s++) {
              const t = tStart + (tEnd - tStart) * (s / 8);
              const idx = Math.min(steps, Math.floor(t * steps));
              const cp = centerPts[idx];
              const fx = cp.x + cp.nx * (cp.hw * offsetFrac);
              const fy = cp.y + cp.ny * (cp.hw * offsetFrac);
              if (s === 0) ctx.moveTo(fx, fy);
              else ctx.lineTo(fx, fy);
            }
            ctx.strokeStyle = offsetFrac < -0.15 ? 'rgba(255, 224, 200, 0.14)' : 'rgba(14, 8, 6, 0.52)';
            ctx.lineWidth = rng.range(1.0, 2.4);
            ctx.lineCap = 'round';
            ctx.stroke();
          }

          // Characteristic horizontal cherry-bark lenticels (short horizontal striations)
          const lenticelCount = Math.floor(steps * (wStart > 30 ? 2.4 : 1.1));
          for (let l = 0; l < lenticelCount; l++) {
            const idx = rng.int(1, steps - 1);
            const cp = centerPts[idx];
            const frac = rng.range(-0.55, 0.45);
            const len = cp.hw * rng.range(0.28, 0.65);
            const lx = cp.x + cp.nx * (cp.hw * frac);
            const ly = cp.y + cp.ny * (cp.hw * frac);
            ctx.strokeStyle = pal.lenticel;
            ctx.globalAlpha = rng.range(0.22, 0.48);
            ctx.lineWidth = rng.range(0.9, 1.8);
            ctx.beginPath();
            ctx.moveTo(lx - cp.nx * len * 0.5, ly - cp.ny * len * 0.5);
            ctx.lineTo(lx + cp.nx * len * 0.5, ly + cp.ny * len * 0.5);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }

      function drawMossAndRoots(ctx, baseX, baseY, rootSpread, pal, rng, mossy = true) {
        // Flared surface roots gripping y=810
        const rootCount = 4 + rng.int(0, 2);
        for (let i = 0; i < rootCount; i++) {
          const u = (i / (rootCount - 1)) * 2 - 1;
          const rx = baseX + u * rootSpread * rng.range(0.75, 1.15);
          const p0 = { x: baseX + u * (rootSpread * 0.18), y: baseY - rng.range(18, 36) };
          const p1 = { x: baseX + u * (rootSpread * 0.55), y: baseY - rng.range(6, 16) };
          const p2 = { x: rx, y: baseY + rng.range(-2, 4) };
          drawTaperedBranch(ctx, p0, p1, p2, rng.range(16, 26), rng.range(4, 8), pal, rng, 1);
        }

        // Subtle moss & lichen cushions near base
        if (mossy) {
          const mossColors = pal.isFantasy
            ? ['#1b4054', '#2e6e82', '#64c2d4']
            : ['#264a2e', '#3c7344', '#69a662'];
          for (let m = 0; m < 8; m++) {
            const mx = baseX + rng.range(-rootSpread * 0.72, rootSpread * 0.72);
            const my = baseY - rng.range(0, 24);
            const rx = rng.range(8, 22);
            const ry = rng.range(4, 9);
            ctx.fillStyle = rng.pick(mossColors);
            ctx.globalAlpha = rng.range(0.55, 0.85);
            ctx.beginPath();
            ctx.ellipse(mx, my, rx, ry, rng.range(-0.2, 0.2), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }

      /* ----------------------------------------------------------------------
       * 5. 4-PASS VOLUMETRIC SAKURA CANOPY ENGINE
       * -------------------------------------------------------------------- */
      function drawVolumetricCloudPass(ctx, clusters, colors, alphaScale, rng, scaleMul = 1.0) {
        clusters.forEach((cl) => {
          const puffs = Math.max(4, Math.floor((cl.rx + cl.ry) / 24));
          for (let i = 0; i < puffs; i++) {
            const ang = rng.range(0, Math.PI * 2);
            const dist = Math.sqrt(rng.next()) * 0.65;
            const px = cl.x + Math.cos(ang) * cl.rx * dist;
            const py = cl.y + Math.sin(ang) * cl.ry * dist;
            const r = rng.range(cl.ry * 0.45, cl.rx * 0.72) * scaleMul;

            const g = ctx.createRadialGradient(px - r * 0.18, py - r * 0.2, r * 0.08, px, py, r);
            const col = rng.pick(colors);
            g.addColorStop(0, col);
            g.addColorStop(0.7, col);
            g.addColorStop(1, 'rgba(255,255,255,0)');

            ctx.globalAlpha = alphaScale * rng.range(0.75, 1.0);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
          }
        });
        ctx.globalAlpha = 1;
      }

      function stampBlossomsInClusters(ctx, clusters, stamps, leafStamps, pal, rng, density = 1.0) {
        clusters.forEach((cl) => {
          const area = (cl.rx * cl.ry) / 140;
          const count = Math.floor(area * density);
          for (let i = 0; i < count; i++) {
            const ang = rng.range(0, Math.PI * 2);
            const dist = Math.pow(rng.next(), 0.62);
            const bx = cl.x + Math.cos(ang) * cl.rx * dist;
            const by = cl.y + Math.sin(ang) * cl.ry * dist;

            // Occasional fresh leaf mixed in (for young sapling & yama-zakura)
            if (leafStamps.length && rng.chance(0.16)) {
              const ls = rng.pick(leafStamps);
              const s = rng.range(0.65, 1.25);
              ctx.save();
              ctx.translate(bx, by);
              ctx.rotate(rng.range(0, Math.PI * 2));
              ctx.globalAlpha = rng.range(0.72, 0.95);
              ctx.drawImage(ls, -12 * s, -12 * s, 24 * s, 24 * s);
              ctx.restore();
              continue;
            }

            const st = rng.pick(stamps);
            const s = rng.range(0.42, 0.96);
            ctx.save();
            ctx.translate(bx, by);
            ctx.rotate(rng.range(0, Math.PI * 2));
            ctx.globalAlpha = rng.range(0.78, 1.0);
            ctx.drawImage(st, -14 * s, -14 * s, 28 * s, 28 * s);
            ctx.restore();
          }

          // Pass 4: Warm sunlit upper-left rim highlight blossoms
          const rimCount = Math.floor(count * 0.22);
          for (let r = 0; r < rimCount; r++) {
            const ang = rng.range(Math.PI * 0.85, Math.PI * 1.65);
            const dist = rng.range(0.35, 0.92);
            const bx = cl.x + Math.cos(ang) * cl.rx * dist;
            const by = cl.y + Math.sin(ang) * cl.ry * dist;
            const st = stamps[0];
            const s = rng.range(0.48, 0.88);
            ctx.save();
            ctx.translate(bx, by);
            ctx.rotate(rng.range(0, Math.PI * 2));
            ctx.globalAlpha = rng.range(0.68, 0.95);
            ctx.drawImage(st, -14 * s, -14 * s, 28 * s, 28 * s);
            ctx.restore();
          }
        });
        ctx.globalAlpha = 1;
      }

      function drawFallenAndDriftingPetals(ctx, baseX, spread, pal, rng, windBias = 0) {
        // Scattered fallen petals around root base (y=806..824)
        for (let i = 0; i < 42; i++) {
          const px = baseX + rng.range(-spread, spread);
          const py = GROUND_Y + rng.range(-4, 16);
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(rng.range(-0.35, 0.35));
          ctx.fillStyle = rng.pick(pal.blossoms);
          ctx.globalAlpha = rng.range(0.62, 0.92);
          ctx.beginPath();
          ctx.ellipse(0, 0, rng.range(3.5, 6.2), rng.range(1.6, 2.8), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Drifting petals in mid-air
        const driftCount = windBias > 0 ? 34 : 16;
        for (let i = 0; i < driftCount; i++) {
          const px = baseX + rng.range(-260, 320) + windBias * rng.range(20, 140);
          const py = rng.range(220, GROUND_Y - 30);
          if (px < 20 || px > SIZE - 20) continue;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(rng.range(0, Math.PI));
          ctx.fillStyle = rng.pick(pal.blossoms);
          ctx.globalAlpha = rng.range(0.55, 0.9);
          ctx.beginPath();
          ctx.ellipse(0, 0, rng.range(3.2, 5.8), rng.range(1.5, 2.6), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      /* ----------------------------------------------------------------------
       * 6. RECURSIVE TREE ARCHITECTURES FOR ALL 10 VARIATIONS
       * -------------------------------------------------------------------- */
      function generateRecursiveBranches(branches, clusters, p0, ang, len, width, depth, maxDepth, opts, rng) {
        const bend = rng.range(-opts.bend, opts.bend) + (opts.wind || 0) * (depth + 1) * 0.08;
        const p2 = {
          x: p0.x + Math.cos(ang) * len,
          y: p0.y + Math.sin(ang) * len,
        };
        const midAng = ang + bend * 0.5;
        const p1 = {
          x: p0.x + Math.cos(midAng) * (len * 0.52),
          y: p0.y + Math.sin(midAng) * (len * 0.52),
        };
        const wEnd = Math.max(2.2, width * opts.taper);

        branches.push({ p0, p1, p2, wStart: width, wEnd, depth });

        if (depth >= maxDepth - 1) {
          clusters.push({
            x: p2.x + rng.range(-14, 14),
            y: p2.y + rng.range(-12, 10),
            rx: rng.range(opts.clMin, opts.clMax) * (depth === maxDepth ? 0.95 : 1.15),
            ry: rng.range(opts.clMin * 0.65, opts.clMax * 0.72),
          });
        }

        if (depth < maxDepth) {
          const kids = depth === 0 ? opts.firstSplit : (rng.chance(0.75) ? 2 : 3);
          for (let k = 0; k < kids; k++) {
            const spread = kids === 1 ? 0 : ((k / (kids - 1)) * 2 - 1);
            const childAng = ang + spread * rng.range(opts.spreadMin, opts.spreadMax) + (opts.wind || 0) * 0.18;
            const childLen = len * rng.range(opts.lenDecayMin, opts.lenDecayMax);
            const startT = rng.range(0.72, 0.98);
            const startPt = quadPt(p0, p1, p2, startT);
            generateRecursiveBranches(branches, clusters, startPt, childAng, childLen, wEnd * 0.94, depth + 1, maxDepth, opts, rng);
          }
        }
      }

      function renderTreeVariation(canvas, item, seedOffset = 0) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, SIZE, SIZE);

        const rng = createRng(item.baseSeed + seedOffset * 7919);
        const pal = item.palette;
        const stamps = buildBlossomStamps(pal);
        const leafStamps = buildLeafStamps(pal.leaves);

        const branches = [];
        const clusters = [];
        let baseX = 450;
        let rootSpread = 86;
        let windBias = 0;
        let density = 1.0;

        // Configure each of the 10 distinct silhouettes & branching structures
        switch (item.id) {
          case 'tree-somei-yoshino': {
            // 1. Massive wide-spreading ancient temple cherry tree
            rootSpread = 112;
            density = 1.15;
            generateRecursiveBranches(branches, clusters, { x: 450, y: GROUND_Y }, -Math.PI / 2 + 0.04, 195, 76, 0, 3, {
              firstSplit: 3, spreadMin: 0.48, spreadMax: 0.78, lenDecayMin: 0.68, lenDecayMax: 0.82,
              taper: 0.62, bend: 0.25, clMin: 72, clMax: 112,
            }, rng);
            break;
          }
          case 'tree-shidare': {
            // 2. Graceful cascading Weeping Shidare-Zakura
            rootSpread = 88;
            density = 0.95;
            generateRecursiveBranches(branches, clusters, { x: 450, y: GROUND_Y }, -Math.PI / 2 - 0.05, 225, 58, 0, 2, {
              firstSplit: 4, spreadMin: 0.42, spreadMax: 0.82, lenDecayMin: 0.66, lenDecayMax: 0.82,
              taper: 0.60, bend: 0.3, clMin: 58, clMax: 86,
            }, rng);
            break;
          }
          case 'tree-cliffside': {
            // 3. Dramatic leaning wind-swept cliffside sakura
            baseX = 290;
            rootSpread = 92;
            windBias = 1.6;
            density = 1.05;
            generateRecursiveBranches(branches, clusters, { x: 290, y: GROUND_Y }, -Math.PI / 2 + 0.48, 220, 60, 0, 3, {
              firstSplit: 3, spreadMin: 0.28, spreadMax: 0.56, lenDecayMin: 0.72, lenDecayMax: 0.86,
              taper: 0.62, bend: 0.22, wind: 0.52, clMin: 62, clMax: 96,
            }, rng);
            break;
          }
          case 'tree-twin-trunk': {
            // 4. Two intertwined trunks merging into a grand heart-like double canopy
            rootSpread = 108;
            density = 1.1;
            generateRecursiveBranches(branches, clusters, { x: 425, y: GROUND_Y }, -Math.PI / 2 - 0.28, 190, 52, 0, 3, {
              firstSplit: 2, spreadMin: 0.34, spreadMax: 0.58, lenDecayMin: 0.7, lenDecayMax: 0.82,
              taper: 0.64, bend: 0.26, clMin: 64, clMax: 96,
            }, rng);
            generateRecursiveBranches(branches, clusters, { x: 475, y: GROUND_Y }, -Math.PI / 2 + 0.28, 195, 50, 0, 3, {
              firstSplit: 2, spreadMin: 0.34, spreadMax: 0.58, lenDecayMin: 0.7, lenDecayMax: 0.82,
              taper: 0.64, bend: 0.26, clMin: 64, clMax: 96,
            }, rng);
            break;
          }
          case 'tree-young-sapling': {
            // 5. Slender, youthful upright courtyard sapling with fresh green shoots
            rootSpread = 52;
            density = 0.92;
            generateRecursiveBranches(branches, clusters, { x: 450, y: GROUND_Y }, -Math.PI / 2, 235, 34, 0, 3, {
              firstSplit: 3, spreadMin: 0.32, spreadMax: 0.55, lenDecayMin: 0.64, lenDecayMax: 0.78,
              taper: 0.60, bend: 0.16, clMin: 48, clMax: 74,
            }, rng);
            break;
          }
          case 'tree-yaezakura': {
            // 6. Rich double-petaled deep crimson Yae-Zakura
            rootSpread = 96;
            density = 1.32;
            generateRecursiveBranches(branches, clusters, { x: 450, y: GROUND_Y }, -Math.PI / 2 - 0.03, 185, 66, 0, 3, {
              firstSplit: 3, spreadMin: 0.44, spreadMax: 0.74, lenDecayMin: 0.68, lenDecayMax: 0.80,
              taper: 0.64, bend: 0.24, clMin: 68, clMax: 106,
            }, rng);
            break;
          }
          case 'tree-riverbank': {
            // 7. Low arching riverbank trunk extending far horizontally over water
            baseX = 215;
            rootSpread = 86;
            windBias = 1.0;
            density = 1.05;
            generateRecursiveBranches(branches, clusters, { x: 215, y: GROUND_Y }, -Math.PI / 2 + 0.72, 245, 58, 0, 3, {
              firstSplit: 3, spreadMin: 0.24, spreadMax: 0.52, lenDecayMin: 0.72, lenDecayMax: 0.84,
              taper: 0.64, bend: 0.2, wind: 0.36, clMin: 62, clMax: 94,
            }, rng);
            break;
          }
          case 'tree-yamazakura': {
            // 8. Wild mountain cherry with reddish-bronze young leaves & rugged bark
            rootSpread = 94;
            density = 1.02;
            generateRecursiveBranches(branches, clusters, { x: 450, y: GROUND_Y }, -Math.PI / 2 + 0.08, 210, 62, 0, 3, {
              firstSplit: 3, spreadMin: 0.42, spreadMax: 0.68, lenDecayMin: 0.68, lenDecayMax: 0.82,
              taper: 0.60, bend: 0.34, clMin: 60, clMax: 94,
            }, rng);
            break;
          }
          case 'tree-garden-gnarled': {
            // 9. Compact, sculpted bonsai-style low-profile courtyard cherry tree
            rootSpread = 82;
            density = 1.2;
            const p0 = { x: 430, y: GROUND_Y };
            const p1 = { x: 350, y: 690 };
            const p2 = { x: 470, y: 590 };
            branches.push({ p0, p1, p2, wStart: 62, wEnd: 38, depth: 0 });
            generateRecursiveBranches(branches, clusters, p2, -Math.PI / 2 - 0.45, 130, 34, 1, 3, {
              firstSplit: 2, spreadMin: 0.36, spreadMax: 0.64, lenDecayMin: 0.66, lenDecayMax: 0.78,
              taper: 0.62, bend: 0.28, clMin: 56, clMax: 84,
            }, rng);
            generateRecursiveBranches(branches, clusters, p2, -Math.PI / 2 + 0.55, 138, 34, 1, 3, {
              firstSplit: 2, spreadMin: 0.36, spreadMax: 0.64, lenDecayMin: 0.66, lenDecayMax: 0.78,
              taper: 0.62, bend: 0.28, clMin: 56, clMax: 84,
            }, rng);
            break;
          }
          case 'tree-spirit-sakura': {
            // 10. Mystical Moonlit Spirit Sakura with silvery-indigo bark & luminous blossoms
            rootSpread = 104;
            density = 1.15;
            generateRecursiveBranches(branches, clusters, { x: 450, y: GROUND_Y }, -Math.PI / 2, 205, 68, 0, 3, {
              firstSplit: 3, spreadMin: 0.46, spreadMax: 0.76, lenDecayMin: 0.68, lenDecayMax: 0.82,
              taper: 0.62, bend: 0.28, clMin: 68, clMax: 104,
            }, rng);
            break;
          }
        }

        // --- PASS 1: DEEP BACK SHADOW CANOPY (BEHIND BRANCHES) ---
        drawVolumetricCloudPass(ctx, clusters, pal.shadowCloud, 0.78, rng, 1.08);

        // --- PASS 2: ROOTS, MOSS, TRUNK & INTERIOR BRANCHES ---
        // Soft ground contact shadow directly under trunk base
        const shGrad = ctx.createRadialGradient(baseX, GROUND_Y + 4, 8, baseX, GROUND_Y + 4, rootSpread * 1.45);
        shGrad.addColorStop(0, 'rgba(10, 12, 16, 0.42)');
        shGrad.addColorStop(1, 'rgba(10, 12, 16, 0)');
        ctx.fillStyle = shGrad;
        ctx.beginPath();
        ctx.ellipse(baseX, GROUND_Y + 4, rootSpread * 1.45, 18, 0, 0, Math.PI * 2);
        ctx.fill();

        drawMossAndRoots(ctx, baseX, GROUND_Y, rootSpread, pal, rng, true);
        branches.forEach((b) => {
          drawTaperedBranch(ctx, b.p0, b.p1, b.p2, b.wStart, b.wEnd, pal, rng, b.depth);
        });

        // --- PASS 3 & 4: MID-TONE CLOUD MASSES + THOUSANDS OF 5-PETAL BLOSSOMS + RIM HIGHLIGHTS ---
        drawVolumetricCloudPass(ctx, clusters, pal.midCloud, 0.82, rng, 0.92);
        stampBlossomsInClusters(ctx, clusters, stamps, leafStamps, pal, rng, density);

        // Special Pass for Weeping Shidare-Zakura: Long cascading curtains of blossoms
        if (item.id === 'tree-shidare') {
          clusters.forEach((cl) => {
            const strands = 5 + rng.int(0, 3);
            for (let s = 0; s < strands; s++) {
              const sx = cl.x + rng.range(-cl.rx * 0.78, cl.rx * 0.78);
              const sy = cl.y + rng.range(-10, 15);
              const dropLen = Math.min(GROUND_Y - 45 - sy, rng.range(160, 340));
              if (dropLen < 40) continue;
              const sway = rng.range(-22, 22);

              // Slender drooping twig
              ctx.strokeStyle = 'rgba(72, 46, 42, 0.45)';
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(sx, sy);
              ctx.quadraticCurveTo(sx + sway * 0.5, sy + dropLen * 0.5, sx + sway, sy + dropLen);
              ctx.stroke();

              // Cascading blossoms along the weeping strand
              const steps = Math.floor(dropLen / 11);
              for (let k = 0; k <= steps; k++) {
                const t = k / steps;
                const bx = sx + sway * t * t + rng.range(-5, 5);
                const by = sy + dropLen * t;
                const st = rng.pick(stamps);
                const sc = (0.76 - t * 0.34) * rng.range(0.85, 1.15);
                ctx.save();
                ctx.translate(bx, by);
                ctx.rotate(rng.range(0, Math.PI * 2));
                ctx.globalAlpha = rng.range(0.8, 1.0);
                ctx.drawImage(st, -14 * sc, -14 * sc, 28 * sc, 28 * sc);
                ctx.restore();
              }
            }
          });
          ctx.globalAlpha = 1;
        }

        // Special Pass for Moonlit Spirit Sakura: Luminous spirit glow motes
        if (pal.isFantasy) {
          for (let m = 0; m < 28; m++) {
            const mx = 450 + rng.range(-310, 310);
            const my = rng.range(140, GROUND_Y - 25);
            const r = rng.range(6, 18);
            const mg = ctx.createRadialGradient(mx, my, 1, mx, my, r);
            mg.addColorStop(0, 'rgba(220, 252, 255, 0.95)');
            mg.addColorStop(0.35, 'rgba(110, 232, 255, 0.42)');
            mg.addColorStop(1, 'rgba(110, 232, 255, 0)');
            ctx.fillStyle = mg;
            ctx.beginPath();
            ctx.arc(mx, my, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // --- GROUNDED FALLEN PETALS & DRIFTING AIR PETALS ---
        drawFallenAndDriftingPetals(ctx, baseX, rootSpread * 1.55, pal, rng, windBias);
      }

      function bakeSprite(idOrIndex, targetSize, seedOffset) {
        const item = typeof idOrIndex === "number"
          ? TREE_CATALOG[idOrIndex % TREE_CATALOG.length]
          : (TREE_CATALOG.find((t) => t.id === idOrIndex) || TREE_CATALOG[0]);
        const hi = document.createElement("canvas");
        hi.width = SIZE;
        hi.height = SIZE;
        renderTreeVariation(hi, item, seedOffset || 0);
        const outSize = targetSize || 520;
        const c = document.createElement("canvas");
        c.width = outSize;
        c.height = outSize;
        const g = c.getContext("2d");
        g.drawImage(hi, 0, 0, outSize, outSize);
        return {
          canvas: c,
          w: outSize,
          h: outSize,
          ax: outSize * 0.5,
          ay: outSize * (GROUND_Y / SIZE),
          id: item.id,
          name: item.name,
          isUltraSakura: true
        };
      }

      window.UltraSakuraTrees = {
        catalog: TREE_CATALOG,
        size: SIZE,
        groundY: GROUND_Y,
        bakeSprite
      };
    })();
