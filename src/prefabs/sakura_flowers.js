/**
 * Extracted Realistic Sakura Flowers Engine (All 10 Variations)
 * Source: sakura_flowers_studio_10_variations.html
 * Exposes window.SakuraFlowerStudio for offscreen Canvas baking in sakura_world.html.
 */
    (function () {
      'use strict';

      const SIZE = 640;
      const GROUND_Y = 560;

      /* ----------------------------------------------------------------------
       * 1. CATALOG OF ALL 10 SAKURA FLOWER VARIATIONS
       * -------------------------------------------------------------------- */
      const FLOWER_CATALOG = [
        {
          id: 'sakura-somei-yoshino',
          name: 'Classic Somei-Yoshino Blossom Cluster',
          jp: '染井吉野',
          cat: 'shrubs',
          catLabel: 'Shrubs & Sprigs',
          desc: 'Pale blush-pink 5-petal blossoms blooming on a low mossy stone & cherry twig cluster.',
          baseSeed: 104729,
        },
        {
          id: 'sakura-yae-zakura',
          name: 'Deep Rose Yae-Zakura Double-Petal Bush',
          jp: '八重桜',
          cat: 'shrubs',
          catLabel: 'Shrubs & Sprigs',
          desc: 'Lush ruffled multi-layered crimson-pink blossoms framed by rich serrated cherry foliage.',
          baseSeed: 209357,
        },
        {
          id: 'sakura-shidare',
          name: 'Weeping Shidare-Zakura Trailing Florals',
          jp: '枝垂れ桜',
          cat: 'shrubs',
          catLabel: 'Shrubs & Sprigs',
          desc: 'Graceful arching stems draped with cascading pink blossom garlands and hanging buds.',
          baseSeed: 314159,
        },
        {
          id: 'sakura-shiba-zakura',
          name: 'Shiba-Zakura Moss Phlox Carpet',
          jp: '芝桜',
          cat: 'ground',
          catLabel: 'Ground & Moss',
          desc: 'Dense low-growing ground-cover mound of vibrant pink, magenta, and white star-shaped flowers.',
          baseSeed: 418273,
        },
        {
          id: 'sakura-yama-zakura',
          name: 'Wild Mountain Yama-Zakura Sprig',
          jp: '山桜',
          cat: 'shrubs',
          catLabel: 'Shrubs & Sprigs',
          desc: 'Delicate white-pink mountain blossoms paired with reddish-bronze young cherry leaves.',
          baseSeed: 528417,
        },
        {
          id: 'sakura-ukon-zakura',
          name: 'Golden Dawn Ukon-Zakura',
          jp: '鬱金桜',
          cat: 'rare',
          catLabel: 'Rare & Fantasy',
          desc: 'Rare pale creamy-yellow & warm peach-tinted sakura blossoms with sunlit highlights.',
          baseSeed: 639183,
        },
        {
          id: 'sakura-shrine-stone',
          name: 'Shrine Stone & Sakura Offering Mound',
          jp: '祠石と桜',
          cat: 'ground',
          catLabel: 'Ground & Moss',
          desc: 'Weathered mossy shrine stepping stone surrounded by blooming sakura shoots and fallen petals.',
          baseSeed: 741829,
        },
        {
          id: 'sakura-riverbank-clover',
          name: 'Dewy Riverbank Sakura & Clover Patch',
          jp: '川辺の桜とクローバー',
          cat: 'ground',
          catLabel: 'Ground & Moss',
          desc: 'Fresh morning sakura flowers nestled among smooth river pebbles, dewdrops, and green clover.',
          baseSeed: 852941,
        },
        {
          id: 'sakura-jugatsu-zakura',
          name: 'Autumn-Pink Jugatsu-Zakura',
          jp: '十月桜',
          cat: 'rare',
          catLabel: 'Rare & Fantasy',
          desc: 'Delicate sparse winter/autumn cherry blossoms on slender dark-bark twigs with crimson accents.',
          baseSeed: 963157,
        },
        {
          id: 'sakura-moonlit-spirit',
          name: 'Moonlit Spirit Sakura',
          jp: '月光霊桜',
          cat: 'rare',
          catLabel: 'Rare & Fantasy',
          desc: 'Dark-world fantasy variant with luminous cyan-pink bioluminescent petals and floating pollen motes.',
          baseSeed: 107419,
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

      /* ----------------------------------------------------------------------
       * 3. HAND-PAINTED ANIME BOTANICAL DRAWING PRIMITIVES
       * -------------------------------------------------------------------- */

      function drawGroundShadow(ctx, cx, rx, ry = 18, alpha = 0.42) {
        const g = ctx.createRadialGradient(cx, GROUND_Y + 4, rx * 0.1, cx, GROUND_Y + 4, rx);
        g.addColorStop(0, `rgba(8, 11, 15, ${alpha})`);
        g.addColorStop(0.65, `rgba(8, 11, 15, ${alpha * 0.4})`);
        g.addColorStop(1, 'rgba(8, 11, 15, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(cx, GROUND_Y + 4, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      function drawMossCushion(ctx, cx, cy, rx, ry, rot, rng, palette = ['#173624', '#2b613d', '#589e62', '#8fd488']) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.fillStyle = palette[0];
        ctx.beginPath();
        ctx.ellipse(0, 2.5, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = palette[1];
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = palette[2];
        ctx.beginPath();
        ctx.ellipse(-rx * 0.1, -ry * 0.22, rx * 0.72, ry * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = palette[3];
          ctx.globalAlpha = 0.78;
          ctx.beginPath();
          ctx.ellipse(
            rng.range(-rx * 0.5, rx * 0.5),
            -rng.range(ry * 0.1, ry * 0.52),
            rng.range(3.5, 8.5),
            rng.range(2.0, 4.5),
            0, 0, Math.PI * 2
          );
          ctx.fill();
        }
        ctx.restore();
      }

      function drawMossyStone(ctx, cx, cy, rx, ry, rng, opts = {}) {
        const dark = opts.dark || '#202a33';
        const mid = opts.mid || '#3c4c59';
        const lit = opts.lit || '#687b8a';
        const pts = [];
        const segs = 10;
        for (let i = 0; i < segs; i++) {
          const ang = (i / segs) * Math.PI * 2;
          const j = rng.range(0.88, 1.12);
          const yScale = Math.sin(ang) > 0 ? 0.62 : 1.05;
          pts.push({ x: cx + Math.cos(ang) * rx * j, y: cy + Math.sin(ang) * ry * j * yScale });
        }

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();

        const g = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
        g.addColorStop(0, lit);
        g.addColorStop(0.45, mid);
        g.addColorStop(1, dark);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(12, 18, 24, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Subtle stone fracture line
        ctx.strokeStyle = 'rgba(10, 15, 20, 0.38)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx - rx * 0.3, cy - ry * 0.15);
        ctx.lineTo(cx + rx * 0.08, cy + ry * 0.05);
        ctx.lineTo(cx + rx * 0.28, cy - ry * 0.1);
        ctx.stroke();

        if (opts.moss !== false) {
          drawMossCushion(ctx, cx - rx * 0.1, cy - ry * 0.56, rx * 0.62, Math.max(6, ry * 0.32), rng.range(-0.15, 0.15), rng, opts.mossPalette);
        }
        ctx.restore();
      }

      /**
       * Tapered woody cherry twig/stem with cylindrical shading & horizontal lenticels.
       */
      function drawTwig(ctx, p0, p1, p2, wStart, wEnd, rng, opts = {}) {
        const barkLit = opts.barkLit || '#785a4d';
        const barkMid = opts.barkMid || '#4a342c';
        const barkDark = opts.barkDark || '#241814';
        const lenticel = opts.lenticel || '#a3897a';
        const steps = 14;
        const left = [];
        const right = [];
        const centers = [];

        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const omt = 1 - t;
          const x = omt * omt * p0.x + 2 * omt * t * p1.x + t * t * p2.x;
          const y = omt * omt * p0.y + 2 * omt * t * p1.y + t * t * p2.y;
          const dx = 2 * omt * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
          const dy = 2 * omt * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          const hw = (wStart + (wEnd - wStart) * t) * 0.5;
          centers.push({ x, y, nx, ny, hw });
          left.push({ x: x + nx * hw, y: y + ny * hw });
          right.push({ x: x - nx * hw, y: y - ny * hw });
        }

        const mid = centers[7];
        const g = ctx.createLinearGradient(mid.x - mid.hw, mid.y - mid.hw, mid.x + mid.hw, mid.y + mid.hw);
        g.addColorStop(0, barkLit);
        g.addColorStop(0.45, barkMid);
        g.addColorStop(1, barkDark);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(left[0].x, left[0].y);
        for (let i = 1; i <= steps; i++) ctx.lineTo(left[i].x, left[i].y);
        for (let i = steps; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
        ctx.closePath();
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(18, 10, 8, 0.58)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Subtle cherry-bark horizontal lenticels on thicker stems
        if (wStart >= 8) {
          ctx.clip();
          for (let i = 2; i < steps - 1; i += 2) {
            const cp = centers[i];
            ctx.strokeStyle = lenticel;
            ctx.globalAlpha = 0.36;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(cp.x - cp.nx * cp.hw * 0.5, cp.y - cp.ny * cp.hw * 0.5);
            ctx.lineTo(cp.x + cp.nx * cp.hw * 0.35, cp.y + cp.ny * cp.hw * 0.35);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      }

      /**
       * Serrated cherry leaf with midrib and lateral branching veins.
       */
      function drawCherryLeaf(ctx, ox, oy, angRad, len, wid, colors = ['#2b663a', '#4ea358', '#9be08e']) {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(angRad);

        const g = ctx.createLinearGradient(0, -wid, len, wid);
        g.addColorStop(0, colors[0]);
        g.addColorStop(0.55, colors[1]);
        g.addColorStop(1, colors[2]);

        ctx.beginPath();
        ctx.moveTo(0, 0);
        // Upper serrated edge
        const teeth = 5;
        for (let i = 1; i <= teeth; i++) {
          const t = i / (teeth + 0.6);
          const x = len * t;
          const y = -Math.sin(t * Math.PI) * wid;
          ctx.lineTo(x - len * 0.04, y * 1.12);
          ctx.lineTo(x, y * 0.88);
        }
        ctx.lineTo(len, 0);
        // Lower serrated edge
        for (let i = teeth; i >= 1; i--) {
          const t = i / (teeth + 0.6);
          const x = len * t;
          const y = Math.sin(t * Math.PI) * wid;
          ctx.lineTo(x, y * 0.88);
          ctx.lineTo(x - len * 0.04, y * 1.12);
        }
        ctx.closePath();
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(14, 34, 20, 0.55)';
        ctx.lineWidth = 0.9;
        ctx.stroke();

        // Midrib & lateral veins
        ctx.strokeStyle = colors[2];
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.lineTo(len * 0.88, 0);
        for (let v = 1; v <= 3; v++) {
          const vx = len * (v * 0.22);
          ctx.moveTo(vx, 0);
          ctx.lineTo(vx + len * 0.14, -wid * 0.52);
          ctx.moveTo(vx, 0);
          ctx.lineTo(vx + len * 0.14, wid * 0.52);
        }
        ctx.stroke();
        ctx.restore();
      }

      /**
       * Iconic 5-petal notched Sakura blossom with soft gradient, fine petal veining,
       * and golden/crimson stamens & pistils.
       */
      function drawSakuraBlossom(ctx, cx, cy, radius, rot, pal, rng) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);

        // Optional bioluminescent outer halo
        if (pal.glow) {
          const hg = ctx.createRadialGradient(0, 0, radius * 0.1, 0, 0, radius * 1.65);
          hg.addColorStop(0, pal.glow);
          hg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.arc(0, 0, radius * 1.65, 0, Math.PI * 2);
          ctx.fill();
        }

        // 5 notched sakura petals
        for (let p = 0; p < 5; p++) {
          ctx.save();
          ctx.rotate((p / 5) * Math.PI * 2);

          const pg = ctx.createRadialGradient(0, -radius * 0.12, radius * 0.05, 0, -radius * 0.55, radius * 0.95);
          pg.addColorStop(0, pal.center);
          pg.addColorStop(0.32, pal.mid);
          pg.addColorStop(0.82, pal.outer);
          pg.addColorStop(1, pal.tip || pal.outer);

          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(-radius * 0.42, -radius * 0.26, -radius * 0.48, -radius * 0.88, -radius * 0.14, -radius);
          ctx.lineTo(0, -radius * 0.82); // Classic Sakura petal notch
          ctx.lineTo(radius * 0.14, -radius);
          ctx.bezierCurveTo(radius * 0.48, -radius * 0.88, radius * 0.42, -radius * 0.26, 0, 0);
          ctx.closePath();

          ctx.fillStyle = pg;
          ctx.fill();
          ctx.strokeStyle = pal.stroke || 'rgba(130, 56, 82, 0.34)';
          ctx.lineWidth = Math.max(0.7, radius * 0.035);
          ctx.stroke();

          // Fine anime petal veining
          ctx.strokeStyle = pal.vein || 'rgba(210, 95, 130, 0.22)';
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(0, -radius * 0.14);
          ctx.lineTo(0, -radius * 0.62);
          ctx.moveTo(0, -radius * 0.24);
          ctx.lineTo(-radius * 0.18, -radius * 0.58);
          ctx.moveTo(0, -radius * 0.24);
          ctx.lineTo(radius * 0.18, -radius * 0.58);
          ctx.stroke();

          ctx.restore();
        }

        // Radiating golden/crimson stamens & anthers
        const stamens = 9;
        for (let s = 0; s < stamens; s++) {
          const a = (s / stamens) * Math.PI * 2 + rng.range(-0.12, 0.12);
          const sLen = radius * rng.range(0.28, 0.42);
          const sx = Math.cos(a) * sLen;
          const sy = Math.sin(a) * sLen;
          ctx.strokeStyle = pal.filament || '#d95f76';
          ctx.lineWidth = Math.max(0.7, radius * 0.03);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(sx, sy);
          ctx.stroke();

          ctx.fillStyle = pal.anther || '#ffd866';
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(1.2, radius * 0.06), 0, Math.PI * 2);
          ctx.fill();
        }

        // Center pistil dot
        ctx.fillStyle = pal.pistil || '#b8324d';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1.8, radius * 0.1), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      /**
       * Multi-layered ruffled double-petal Yae-Zakura blossom.
       */
      function drawDoubleSakura(ctx, cx, cy, radius, rot, pal, rng) {
        drawSakuraBlossom(ctx, cx, cy, radius, rot, {
          center: pal.deep, mid: pal.outer, outer: pal.outer, tip: pal.tip,
          stroke: pal.stroke, vein: pal.vein, filament: pal.filament, anther: pal.anther, pistil: pal.pistil,
        }, rng);
        drawSakuraBlossom(ctx, cx, cy, radius * 0.78, rot + 0.62, pal, rng);
        drawSakuraBlossom(ctx, cx, cy, radius * 0.52, rot + 1.24, {
          ...pal, outer: pal.tip, mid: pal.mid,
        }, rng);
      }

      /**
       * Unopened pink sakura bud with tiny calyx.
       */
      function drawSakuraBud(ctx, bx, by, angRad, size, budCol = '#f285a8', calyxCol = '#3b6e42') {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(angRad);
        ctx.fillStyle = budCol;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-size * 0.6, -size * 0.4, -size * 0.45, -size * 1.2, 0, -size * 1.45);
        ctx.bezierCurveTo(size * 0.45, -size * 1.2, size * 0.6, -size * 0.4, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(110, 34, 58, 0.45)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Calyx cup
        ctx.fillStyle = calyxCol;
        ctx.beginPath();
        ctx.moveTo(-size * 0.42, -size * 0.35);
        ctx.quadraticCurveTo(0, size * 0.2, size * 0.42, -size * 0.35);
        ctx.lineTo(0, -size * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      /**
       * Star-shaped 5-petal Shiba-Zakura (Moss Phlox) blossom.
       */
      function drawShibaFlower(ctx, cx, cy, radius, rot, outerCol, eyeCol) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        for (let p = 0; p < 5; p++) {
          ctx.save();
          ctx.rotate((p / 5) * Math.PI * 2);
          ctx.fillStyle = outerCol;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-radius * 0.34, -radius * 0.92);
          ctx.lineTo(0, -radius * 0.78);
          ctx.lineTo(radius * 0.34, -radius * 0.92);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = eyeCol;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      function drawClover(ctx, cx, cy, scale, rot) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        for (let l = 0; l < 3; l++) {
          ctx.save();
          ctx.rotate((l / 3) * Math.PI * 2);
          ctx.fillStyle = l === 0 ? '#5ab567' : '#3d8f4d';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(-7 * scale, -6 * scale, -7 * scale, -14 * scale, 0, -10.5 * scale);
          ctx.bezierCurveTo(7 * scale, -14 * scale, 7 * scale, -6 * scale, 0, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      function drawDewdrop(ctx, cx, cy, r) {
        ctx.save();
        const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        g.addColorStop(0.5, 'rgba(180, 240, 255, 0.55)');
        g.addColorStop(1, 'rgba(80, 180, 220, 0.35)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - r * 0.32, cy - r * 0.32, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      function drawFallenPetals(ctx, cx, spread, colors, rng, count = 22) {
        for (let i = 0; i < count; i++) {
          const px = cx + rng.range(-spread, spread);
          const py = GROUND_Y + rng.range(-6, 16);
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(rng.range(-0.4, 0.4));
          ctx.fillStyle = rng.pick(colors);
          ctx.globalAlpha = rng.range(0.68, 0.95);
          ctx.beginPath();
          ctx.ellipse(0, 0, rng.range(4.2, 7.2), rng.range(1.8, 3.2), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }

      /* ----------------------------------------------------------------------
       * 4. BUILDERS FOR ALL 10 SAKURA FLOWER VARIATIONS (640x640, y = 560)
       * -------------------------------------------------------------------- */

      /* 1. Classic Somei-Yoshino Blossom Cluster */
      function buildSomeiYoshino(ctx, rng) {
        drawGroundShadow(ctx, 320, 175);
        drawMossyStone(ctx, 255, GROUND_Y - 18, 86, 36, rng);
        drawMossyStone(ctx, 395, GROUND_Y - 12, 74, 30, rng);
        drawMossCushion(ctx, 325, GROUND_Y - 6, 98, 22, 0, rng);

        const pal = {
          center: '#e88aa8', mid: '#ffd4e3', outer: '#ffedf3', tip: '#ffffff',
          filament: '#d96682', anther: '#ffd866', pistil: '#b83d5b',
        };

        // Low cherry twigs radiating from behind the mossy stones
        const twigs = [
          [{ x: 312, y: 545 }, { x: 240, y: 470 }, { x: 165, y: 395 }, 16, 5],
          [{ x: 320, y: 542 }, { x: 292, y: 420 }, { x: 255, y: 315 }, 14, 4.5],
          [{ x: 326, y: 542 }, { x: 365, y: 430 }, { x: 425, y: 335 }, 15, 4.5],
          [{ x: 332, y: 545 }, { x: 410, y: 482 }, { x: 485, y: 422 }, 13, 4],
        ];
        twigs.forEach(([p0, p1, p2, ws, we]) => drawTwig(ctx, p0, p1, p2, ws, we, rng));

        // Serrated green cherry leaves tucked behind blossoms
        twigs.forEach(([p0, p1, p2]) => {
          for (let i = 0; i < 4; i++) {
            const pt = quadPt(p0, p1, p2, rng.range(0.45, 0.95));
            drawCherryLeaf(ctx, pt.x, pt.y, rng.range(-Math.PI, 0), rng.range(36, 52), rng.range(12, 17));
          }
        });

        // 16 Classic 5-petal Somei-Yoshino blossoms + buds
        twigs.forEach(([p0, p1, p2]) => {
          for (let i = 0; i < 4; i++) {
            const pt = quadPt(p0, p1, p2, rng.range(0.55, 1.0));
            drawSakuraBlossom(ctx, pt.x + rng.range(-24, 24), pt.y + rng.range(-22, 22), rng.range(24, 36), rng.range(0, 6.28), pal, rng);
          }
          const tip = quadPt(p0, p1, p2, 0.92);
          drawSakuraBud(ctx, tip.x + rng.range(-18, 18), tip.y - 14, rng.range(-0.5, 0.5), 11);
        });

        drawFallenPetals(ctx, 320, 170, ['#ffd6e5', '#ffedf4', '#ffffff'], rng, 26);
      }

      /* 2. Deep Rose Yae-Zakura Double-Petal Bush */
      function buildYaeZakura(ctx, rng) {
        drawGroundShadow(ctx, 320, 195);
        drawMossCushion(ctx, 320, GROUND_Y - 12, 138, 28, 0, rng);

        const pal = {
          deep: '#9e1c4a', center: '#b82559', mid: '#e85a8f', outer: '#f78bb5', tip: '#ffc4db',
          stroke: 'rgba(110, 18, 52, 0.42)', vein: 'rgba(140, 22, 66, 0.25)',
          filament: '#f2c14e', anther: '#fff099', pistil: '#8c143d',
        };

        // Woody shrub stems
        for (let i = 0; i < 6; i++) {
          const u = (i / 5) * 2 - 1;
          drawTwig(ctx, { x: 320 + u * 38, y: 552 }, { x: 320 + u * 110, y: 440 }, { x: 320 + u * 165, y: 340 + Math.abs(u) * 55 }, 13, 4, rng);
        }

        // Dense lush serrated cherry foliage mound
        for (let i = 0; i < 34; i++) {
          const ang = rng.range(Math.PI * 1.02, Math.PI * 1.98);
          const dist = rng.range(40, 185);
          const lx = 320 + Math.cos(ang) * dist;
          const ly = 515 + Math.sin(ang) * (dist * 0.92);
          drawCherryLeaf(ctx, lx, ly, ang + rng.range(-0.4, 0.4), rng.range(40, 62), rng.range(14, 20), ['#1c4a2b', '#337a45', '#6bc272']);
        }

        // 15 Lush Multi-Layered Double-Petal Yae-Zakura blossoms
        for (let i = 0; i < 15; i++) {
          const ang = rng.range(Math.PI * 1.08, Math.PI * 1.92);
          const dist = Math.sqrt(rng.next()) * 168;
          const fx = 320 + Math.cos(ang) * dist;
          const fy = 495 + Math.sin(ang) * (dist * 0.88);
          drawDoubleSakura(ctx, fx, fy, rng.range(26, 40), rng.range(0, 6.28), pal, rng);
        }

        drawFallenPetals(ctx, 320, 185, ['#f78bb5', '#e85a8f', '#ffc4db'], rng, 28);
      }

      /* 3. Weeping Shidare-Zakura Trailing Florals */
      function buildShidareZakura(ctx, rng) {
        drawGroundShadow(ctx, 320, 182);
        drawMossyStone(ctx, 295, GROUND_Y - 12, 92, 28, rng);

        const pal = {
          center: '#e06b96', mid: '#ffb8d4', outer: '#ffe3ee', tip: '#ffffff',
          filament: '#d9577e', anther: '#ffe07d', pistil: '#b8325a',
        };

        // Main graceful arching weeping stem
        const mainP0 = { x: 250, y: 552 };
        const mainP1 = { x: 245, y: 240 };
        const mainP2 = { x: 430, y: 235 };
        drawTwig(ctx, mainP0, mainP1, mainP2, 20, 6, rng);

        // Secondary arching crown arm
        const armP0 = quadPt(mainP0, mainP1, mainP2, 0.55);
        const armP1 = { x: 195, y: 240 };
        const armP2 = { x: 145, y: 295 };
        drawTwig(ctx, armP0, armP1, armP2, 12, 4.5, rng);

        // Cascading weeping garlands hanging vertically down toward y=540
        const anchorPoints = [
          quadPt(armP0, armP1, armP2, 0.92),
          quadPt(armP0, armP1, armP2, 0.5),
          quadPt(mainP0, mainP1, mainP2, 0.58),
          quadPt(mainP0, mainP1, mainP2, 0.74),
          quadPt(mainP0, mainP1, mainP2, 0.88),
          quadPt(mainP0, mainP1, mainP2, 0.99),
        ];

        anchorPoints.forEach((ap) => {
          const drop = Math.min(GROUND_Y - 35 - ap.y, rng.range(190, 275));
          const sway = rng.range(-26, 26);
          const p2 = { x: ap.x + sway, y: ap.y + drop };
          const p1 = { x: ap.x + sway * 0.35, y: ap.y + drop * 0.5 };
          drawTwig(ctx, ap, p1, p2, 3.6, 1.4, rng);

          const count = 6;
          for (let k = 0; k < count; k++) {
            const t = (k + 0.4) / count;
            const pt = quadPt(ap, p1, p2, t);
            if (k % 2 === 0) drawCherryLeaf(ctx, pt.x, pt.y, Math.PI * 0.5 + rng.range(-0.6, 0.6), 28, 9);
            drawSakuraBlossom(ctx, pt.x + rng.range(-10, 10), pt.y, (26 - t * 10) * rng.range(0.9, 1.1), rng.range(0, 6.28), pal, rng);
          }
          drawSakuraBud(ctx, p2.x, p2.y + 4, Math.PI, 9);
        });

        drawFallenPetals(ctx, 320, 175, ['#ffb8d4', '#ffe3ee', '#ffffff'], rng, 26);
      }

      /* 4. Shiba-Zakura Moss Phlox Carpet */
      function buildShibaZakura(ctx, rng) {
        drawGroundShadow(ctx, 320, 225, 22, 0.46);

        // Low-growing lush mossy carpet base
        drawMossCushion(ctx, 215, GROUND_Y - 22, 118, 42, -0.06, rng);
        drawMossCushion(ctx, 425, GROUND_Y - 20, 116, 40, 0.06, rng);
        drawMossCushion(ctx, 320, GROUND_Y - 42, 148, 58, 0, rng);

        // Dense carpet of 85+ vibrant pink, magenta, and white star-shaped Shiba-Zakura flowers
        const palettes = [
          ['#ff5ca8', '#ffffff'],
          ['#ff94c8', '#d92678'],
          ['#ffffff', '#ff69b4'],
          ['#e6398f', '#ffe0f0'],
          ['#ffc2e0', '#b81d66'],
        ];

        for (let i = 0; i < 88; i++) {
          const u = rng.range(-1, 1);
          const arch = Math.cos(u * Math.PI * 0.5);
          const fx = 320 + u * 208;
          const fy = GROUND_Y - 8 - rng.range(0, 86) * (0.28 + 0.72 * arch);
          const [outer, eye] = rng.pick(palettes);
          drawShibaFlower(ctx, fx, fy, rng.range(10, 18), rng.range(0, 6.28), outer, eye);
        }

        drawFallenPetals(ctx, 320, 215, ['#ff5ca8', '#ff94c8', '#ffffff'], rng, 20);
      }

      /* 5. Wild Mountain Yama-Zakura Sprig */
      function buildYamaZakura(ctx, rng) {
        drawGroundShadow(ctx, 320, 165);
        drawMossyStone(ctx, 320, GROUND_Y - 14, 108, 32, rng, { dark: '#1c2329', mid: '#36424c', lit: '#5d6e7a' });

        const pal = {
          center: '#e69cb3', mid: '#fff0f5', outer: '#ffffff', tip: '#ffffff',
          filament: '#c95f72', anther: '#f2c14e', pistil: '#9e384b',
        };
        const bronzeLeaf = ['#5e261c', '#8f3f2b', '#c46c47'];

        // Rugged wild mountain cherry twigs
        const twigs = [
          [{ x: 305, y: 542 }, { x: 250, y: 420 }, { x: 185, y: 295 }, 16, 4.5],
          [{ x: 325, y: 542 }, { x: 355, y: 405 }, { x: 445, y: 310 }, 15, 4.5],
          [{ x: 318, y: 455 }, { x: 305, y: 350 }, { x: 332, y: 245 }, 11, 3.8],
        ];
        twigs.forEach(([p0, p1, p2, ws, we]) => drawTwig(ctx, p0, p1, p2, ws, we, rng, { barkLit: '#695850', barkMid: '#3d332f' }));

        // Signature reddish-bronze young mountain cherry leaves
        twigs.forEach(([p0, p1, p2]) => {
          for (let i = 0; i < 6; i++) {
            const pt = quadPt(p0, p1, p2, rng.range(0.35, 0.98));
            drawCherryLeaf(ctx, pt.x, pt.y, rng.range(-Math.PI, 0.2), rng.range(42, 62), rng.range(13, 19), bronzeLeaf);
          }
        });

        // Delicate white-pink Yama-Zakura blossoms
        twigs.forEach(([p0, p1, p2]) => {
          for (let i = 0; i < 5; i++) {
            const pt = quadPt(p0, p1, p2, rng.range(0.5, 1.0));
            drawSakuraBlossom(ctx, pt.x + rng.range(-22, 22), pt.y + rng.range(-20, 20), rng.range(22, 33), rng.range(0, 6.28), pal, rng);
          }
        });

        drawFallenPetals(ctx, 320, 165, ['#ffffff', '#ffe6ef', '#c46c47'], rng, 20);
      }

      /* 6. Golden Dawn Ukon-Zakura */
      function buildUkonZakura(ctx, rng) {
        drawGroundShadow(ctx, 320, 175);
        drawMossCushion(ctx, 320, GROUND_Y - 10, 118, 24, 0, rng, ['#21381d', '#3a6630', '#6da14c', '#b2d973']);

        const pal = {
          center: '#e8986b', mid: '#fce8a6', outer: '#fff6d4', tip: '#fffdf2',
          stroke: 'rgba(156, 118, 52, 0.36)', vein: 'rgba(204, 152, 72, 0.24)',
          filament: '#d97c45', anther: '#ffcf4d', pistil: '#b85a2c',
        };

        const twigs = [
          [{ x: 315, y: 548 }, { x: 245, y: 445 }, { x: 175, y: 345 }, 15, 4.5],
          [{ x: 320, y: 548 }, { x: 325, y: 410 }, { x: 318, y: 270 }, 15, 4.5],
          [{ x: 326, y: 548 }, { x: 398, y: 448 }, { x: 465, y: 350 }, 14, 4.5],
        ];
        twigs.forEach(([p0, p1, p2, ws, we]) => drawTwig(ctx, p0, p1, p2, ws, we, rng));

        twigs.forEach(([p0, p1, p2]) => {
          for (let i = 0; i < 4; i++) {
            const pt = quadPt(p0, p1, p2, rng.range(0.4, 0.95));
            drawCherryLeaf(ctx, pt.x, pt.y, rng.range(-Math.PI, 0), rng.range(38, 54), rng.range(13, 18), ['#335e28', '#5c943e', '#a8d46c']);
          }
          for (let i = 0; i < 5; i++) {
            const pt = quadPt(p0, p1, p2, rng.range(0.55, 1.0));
            drawSakuraBlossom(ctx, pt.x + rng.range(-24, 24), pt.y + rng.range(-22, 22), rng.range(24, 36), rng.range(0, 6.28), pal, rng);
          }
        });

        drawFallenPetals(ctx, 320, 165, ['#fff6d4', '#fce8a6', '#ffd9c2'], rng, 24);
      }

      /* 7. Shrine Stone & Sakura Offering Mound */
      function buildShrineStone(ctx, rng) {
        drawGroundShadow(ctx, 320, 210, 22, 0.48);

        // Weathered flat-topped mossy shrine stepping stone
        drawMossyStone(ctx, 320, GROUND_Y - 30, 148, 56, rng, { dark: '#1e272e', mid: '#3a4954', lit: '#657885' });
        drawMossyStone(ctx, 185, GROUND_Y - 12, 54, 22, rng);
        drawMossyStone(ctx, 452, GROUND_Y - 10, 50, 20, rng);

        // Subtle sacred shimenawa rope accent wrapped around stone
        ctx.save();
        ctx.strokeStyle = '#c9a66b';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(192, GROUND_Y - 26);
        ctx.quadraticCurveTo(320, GROUND_Y - 8, 448, GROUND_Y - 26);
        ctx.stroke();
        ctx.strokeStyle = '#6b4f26';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();

        const pal = {
          center: '#e07a9c', mid: '#ffccd9', outer: '#ffedf2', tip: '#ffffff',
          filament: '#d95b7e', anther: '#ffd966', pistil: '#b83254',
        };

        // Blooming sakura shoots sprouting from both sides of the shrine stone
        const shoots = [
          [{ x: 215, y: 545 }, { x: 165, y: 465 }, { x: 145, y: 385 }, 11, 3.5],
          [{ x: 425, y: 545 }, { x: 472, y: 460 }, { x: 495, y: 380 }, 11, 3.5],
          [{ x: 280, y: 510 }, { x: 265, y: 435 }, { x: 292, y: 368 }, 9, 3],
        ];
        shoots.forEach(([p0, p1, p2, ws, we]) => {
          drawTwig(ctx, p0, p1, p2, ws, we, rng);
          for (let i = 0; i < 3; i++) {
            const pt = quadPt(p0, p1, p2, rng.range(0.45, 0.95));
            drawCherryLeaf(ctx, pt.x, pt.y, rng.range(-Math.PI, 0), 36, 12);
          }
          for (let i = 0; i < 4; i++) {
            const pt = quadPt(p0, p1, p2, rng.range(0.58, 1.0));
            drawSakuraBlossom(ctx, pt.x + rng.range(-18, 18), pt.y + rng.range(-18, 18), rng.range(20, 30), rng.range(0, 6.28), pal, rng);
          }
        });

        // Fresh sakura blossoms & petals resting as an offering atop the flat shrine stone
        drawSakuraBlossom(ctx, 320, GROUND_Y - 62, 24, 0.3, pal, rng);
        drawSakuraBlossom(ctx, 354, GROUND_Y - 58, 19, 1.4, pal, rng);
        drawFallenPetals(ctx, 320, 195, ['#ffccd9', '#ffedf2', '#ffffff'], rng, 34);
      }

      /* 8. Dewy Riverbank Sakura & Clover Patch */
      function buildRiverbankClover(ctx, rng) {
        drawGroundShadow(ctx, 320, 200);

        // Smooth river pebbles & lush clover mound
        [
          [205, GROUND_Y - 12, 48, 22], [285, GROUND_Y - 16, 56, 24],
          [372, GROUND_Y - 14, 52, 22], [442, GROUND_Y - 10, 42, 18],
        ].forEach(([x, y, rx, ry]) => drawMossyStone(ctx, x, y, rx, ry, rng, { moss: false, mid: '#4e5f6b', lit: '#7d919e' }));

        drawMossCushion(ctx, 320, GROUND_Y - 22, 142, 32, 0, rng);

        // Dense green three-leaf clovers
        for (let i = 0; i < 24; i++) {
          const cx = 320 + rng.range(-155, 155);
          const cy = GROUND_Y - rng.range(12, 58);
          drawClover(ctx, cx, cy, rng.range(0.95, 1.55), rng.range(0, 6.28));
        }

        const pal = {
          center: '#e67e9f', mid: '#ffd1e0', outer: '#ffebf2', tip: '#ffffff',
          filament: '#d95f7e', anther: '#ffe078', pistil: '#b83558',
        };

        // Low riverbank sakura stems & fresh morning blossoms
        for (let i = 0; i < 5; i++) {
          const u = (i / 4) * 2 - 1;
          const p0 = { x: 320 + u * 65, y: 545 };
          const p1 = { x: 320 + u * 95, y: 465 };
          const p2 = { x: 320 + u * 125, y: 395 + Math.abs(u) * 35 };
          drawTwig(ctx, p0, p1, p2, 8, 3, rng);
          drawCherryLeaf(ctx, p2.x, p2.y + 12, rng.range(-Math.PI, 0), 38, 13);
          drawSakuraBlossom(ctx, p2.x, p2.y, rng.range(24, 34), rng.range(0, 6.28), pal, rng);
          drawSakuraBlossom(ctx, p1.x + rng.range(-14, 14), p1.y, rng.range(18, 26), rng.range(0, 6.28), pal, rng);
        }

        // Glistening morning dewdrops on pebbles & leaves
        for (let d = 0; d < 14; d++) {
          drawDewdrop(ctx, 320 + rng.range(-150, 150), GROUND_Y - rng.range(14, 145), rng.range(3.2, 5.8));
        }

        drawFallenPetals(ctx, 320, 185, ['#ffd1e0', '#ffffff'], rng, 22);
      }

      /* 9. Autumn-Pink Jugatsu-Zakura */
      function buildJugatsuZakura(ctx, rng) {
        drawGroundShadow(ctx, 320, 155);
        drawMossyStone(ctx, 315, GROUND_Y - 12, 86, 26, rng, { mossPalette: ['#2b241c', '#4f3a26', '#8a4c2e', '#c96f3e'] });

        const pal = {
          center: '#cc4b6e', mid: '#f5b3c7', outer: '#fce0e8', tip: '#ffffff',
          filament: '#b83254', anther: '#f2b84b', pistil: '#8f1d3b',
        };
        const autumnLeaf = ['#6b1d1d', '#b83228', '#e87838'];

        // Slender dark-bark winter/autumn twigs
        const twigs = [
          [{ x: 315, y: 548 }, { x: 280, y: 410 }, { x: 188, y: 275 }, 13, 3.2],
          [{ x: 318, y: 548 }, { x: 345, y: 395 }, { x: 438, y: 265 }, 12, 3.0],
          [{ x: 300, y: 430 }, { x: 255, y: 360 }, { x: 235, y: 245 }, 8, 2.5],
          [{ x: 335, y: 425 }, { x: 405, y: 380 }, { x: 472, y: 340 }, 8, 2.5],
        ];
        twigs.forEach(([p0, p1, p2, ws, we]) => drawTwig(ctx, p0, p1, p2, ws, we, rng, { barkLit: '#4d3e3d', barkMid: '#2c2324', barkDark: '#140f10' }));

        // Sparse warm crimson-orange autumn leaves
        twigs.forEach(([p0, p1, p2]) => {
          for (let i = 0; i < 2; i++) {
            const pt = quadPt(p0, p1, p2, rng.range(0.45, 0.85));
            drawCherryLeaf(ctx, pt.x, pt.y, rng.range(-Math.PI, 0.3), rng.range(34, 48), rng.range(11, 15), autumnLeaf);
          }
          // Delicate sparse Jugatsu-Zakura blossoms & buds
          for (let i = 0; i < 3; i++) {
            const pt = quadPt(p0, p1, p2, rng.range(0.6, 1.0));
            drawSakuraBlossom(ctx, pt.x + rng.range(-12, 12), pt.y + rng.range(-12, 12), rng.range(18, 26), rng.range(0, 6.28), pal, rng);
          }
          const tip = quadPt(p0, p1, p2, 0.96);
          drawSakuraBud(ctx, tip.x, tip.y - 6, rng.range(-0.4, 0.4), 9, '#d95b7e', '#4d2028');
        });

        drawFallenPetals(ctx, 320, 160, ['#fce0e8', '#b83228', '#e87838'], rng, 20);
      }

      /* 10. Moonlit Spirit Sakura (Fantasy Dark-World Variant) */
      function buildMoonlitSpirit(ctx, rng) {
        drawGroundShadow(ctx, 320, 180, 20, 0.55);

        // Dark indigo crystal-flecked stone & twilight moss
        drawMossyStone(ctx, 320, GROUND_Y - 16, 112, 34, rng, {
          dark: '#0c1021', mid: '#1d2745', lit: '#3c5280',
          mossPalette: ['#0d182b', '#17364f', '#266b85', '#5ce6f5'],
        });

        const pal = {
          center: '#48e5f5', mid: '#d9b8ff', outer: '#ffd6f2', tip: '#e3fcff',
          stroke: 'rgba(72, 229, 245, 0.45)', vein: 'rgba(72, 229, 245, 0.35)',
          filament: '#48e5f5', anther: '#ffffff', pistil: '#9cfaff',
          glow: 'rgba(110, 232, 255, 0.34)',
        };
        const spiritLeaf = ['#11233d', '#1c4a66', '#48c6d9'];

        const twigs = [
          [{ x: 312, y: 542 }, { x: 238, y: 435 }, { x: 162, y: 320 }, 15, 4],
          [{ x: 320, y: 542 }, { x: 324, y: 400 }, { x: 318, y: 255 }, 15, 4],
          [{ x: 328, y: 542 }, { x: 405, y: 438 }, { x: 478, y: 325 }, 14, 4],
        ];
        twigs.forEach(([p0, p1, p2, ws, we]) => drawTwig(ctx, p0, p1, p2, ws, we, rng, {
          barkLit: '#425078', barkMid: '#1f2842', barkDark: '#0d1121', lenticel: '#7ec8e8',
        }));

        twigs.forEach(([p0, p1, p2]) => {
          for (let i = 0; i < 4; i++) {
            const pt = quadPt(p0, p1, p2, rng.range(0.4, 0.92));
            drawCherryLeaf(ctx, pt.x, pt.y, rng.range(-Math.PI, 0), rng.range(36, 52), rng.range(12, 16), spiritLeaf);
          }
          for (let i = 0; i < 5; i++) {
            const pt = quadPt(p0, p1, p2, rng.range(0.55, 1.0));
            drawSakuraBlossom(ctx, pt.x + rng.range(-24, 24), pt.y + rng.range(-22, 22), rng.range(24, 36), rng.range(0, 6.28), pal, rng);
          }
        });

        // Floating bioluminescent pollen motes
        for (let m = 0; m < 26; m++) {
          const mx = 320 + rng.range(-220, 220);
          const my = rng.range(150, GROUND_Y - 25);
          const r = rng.range(4, 14);
          const mg = ctx.createRadialGradient(mx, my, 0.5, mx, my, r);
          mg.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
          mg.addColorStop(0.35, m % 2 === 0 ? 'rgba(72, 229, 245, 0.5)' : 'rgba(255, 168, 224, 0.45)');
          mg.addColorStop(1, 'rgba(72, 229, 245, 0)');
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.arc(mx, my, r, 0, Math.PI * 2);
          ctx.fill();
        }

        drawFallenPetals(ctx, 320, 175, ['#9cfaff', '#ffd6f2', '#d9b8ff'], rng, 24);
      }

      const BUILDERS = {
        'sakura-somei-yoshino': buildSomeiYoshino,
        'sakura-yae-zakura': buildYaeZakura,
        'sakura-shidare': buildShidareZakura,
        'sakura-shiba-zakura': buildShibaZakura,
        'sakura-yama-zakura': buildYamaZakura,
        'sakura-ukon-zakura': buildUkonZakura,
        'sakura-shrine-stone': buildShrineStone,
        'sakura-riverbank-clover': buildRiverbankClover,
        'sakura-jugatsu-zakura': buildJugatsuZakura,
        'sakura-moonlit-spirit': buildMoonlitSpirit,
      };

      function renderVariation(canvas, item, offset = 0) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, SIZE, SIZE);
        const rng = createRng(item.baseSeed + offset * 7919);
        BUILDERS[item.id](ctx, rng);
      }

      function bakeSprite(idOrIndex, targetSize, seedOffset) {
        const item = typeof idOrIndex === "number"
          ? FLOWER_CATALOG[idOrIndex % FLOWER_CATALOG.length]
          : (FLOWER_CATALOG.find((t) => t.id === idOrIndex) || FLOWER_CATALOG[0]);
        const hi = document.createElement("canvas");
        hi.width = SIZE;
        hi.height = SIZE;
        renderVariation(hi, item, seedOffset || 0);
        const outSize = targetSize || 180;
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
          id: item.id
        };
      }

      window.SakuraFlowerStudio = {
        catalog: FLOWER_CATALOG,
        size: SIZE,
        groundY: GROUND_Y,
        bakeSprite
      };
    })();
