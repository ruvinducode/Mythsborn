(function () {
  'use strict';

  /**
   * Realistic Multi-Variation Natural Adventure Obstacles & Grounded Elevated Routes
   * --------------------------------------------------------------------------------
   * Strictly separates solid/one-way collision geometry from non-collidable decor.
   * Zero modifications to PlayerController or existing player controls.
   *
   * Upgrades:
   * - Hand-painted offscreen-baked anime artwork with multiple distinct variations
   *   per obstacle type (no repeating blocky trapezoids or cartoon arches).
   * - Strict jump-required solid collision on every ground obstacle (player CANNOT
   *   walk forward through/over solid obstacles without jumping).
   * - 100% grounded elevated structures (mossy granite crag pillars & Japanese cedar
   *   timber walkways/trestles anchored solidly into the earth — zero floating platforms).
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
  // 1. CONNECTED 6-AREA OBSTACLE & GROUNDED ROUTE LAYOUT (0 .. 16,000px)
  //    Every solid obstacle has h >= 52px so Kael MUST jump to clear it!
  //    Rich `variant` assignments ensure varied organic silhouettes everywhere.
  // =========================================================================
  const SOLID_OBSTACLE_SPECS = [
    // AREA 1 — Sakura Grassland (Inviting mossy granite boulder cluster)
    { id: 'obs-a1-rock', type: 'moss-rock', variant: 0, x: 1120, w: 74, h: 54, seed: 4101 },

    // AREA 2 — Forest Hiking Trail (Varied gnarled root mounds & woodland boulders)
    { id: 'obs-a2-root1', type: 'exposed-root', variant: 0, x: 2760, w: 92, h: 54, seed: 4201 },
    { id: 'obs-a2-rock1', type: 'moss-rock', variant: 1, x: 3560, w: 76, h: 58, seed: 4202 },
    { id: 'obs-a2-root2', type: 'exposed-root', variant: 1, x: 4140, w: 96, h: 56, seed: 4203 },
    { id: 'obs-a2-rock2', type: 'moss-rock', variant: 2, x: 4680, w: 80, h: 56, seed: 4204 },

    // AREA 3 — Rocky Mountain Path (Fallen trunks, irregular mountain bluffs & shrine stone walls!)
    { id: 'obs-a3-log1', type: 'fallen-log', variant: 0, x: 5220, w: 108, h: 56, seed: 4301 },
    { id: 'obs-a3-wall1', type: 'rock-wall', variant: 0, x: 5800, w: 128, h: 82, seed: 4302 },
    { id: 'obs-a3-rock1', type: 'moss-rock', variant: 1, x: 6180, w: 78, h: 60, seed: 4303 },
    { id: 'obs-a3-log2', type: 'fallen-log', variant: 1, x: 6760, w: 112, h: 58, seed: 4304 },
    { id: 'obs-a3-wall2', type: 'rock-wall', variant: 1, x: 7180, w: 130, h: 84, seed: 4305 },

    // AREA 4 — River Crossing (Central river island mossy boulder)
    { id: 'obs-a4-rock', type: 'moss-rock', variant: 2, x: 9615, w: 72, h: 54, seed: 4401 },

    // AREA 5 — Deep Sakura Forest (Ancient fallen trunks, gnarled root buttresses & mossy bluff)
    { id: 'obs-a5-log1', type: 'fallen-log', variant: 1, x: 10840, w: 106, h: 56, seed: 4501 },
    { id: 'obs-a5-root1', type: 'exposed-root', variant: 0, x: 11420, w: 94, h: 56, seed: 4502 },
    { id: 'obs-a5-wall1', type: 'rock-wall', variant: 0, x: 11840, w: 126, h: 80, seed: 4503 },
    { id: 'obs-a5-log2', type: 'fallen-log', variant: 0, x: 12360, w: 104, h: 56, seed: 4504 },
    { id: 'obs-a5-root2', type: 'exposed-root', variant: 1, x: 12880, w: 90, h: 54, seed: 4505 },

    // AREA 6 — Scenic Mountain Viewpoint (Single weathered shrine boulder before summit)
    { id: 'obs-a6-rock', type: 'moss-rock', variant: 0, x: 13960, w: 70, h: 52, seed: 4601 }
  ];

  // Grounded Elevated Routes (Mossy Granite Pillars & Japanese Cedar Timber Walkways — ZERO floating!)
  const ELEVATED_OBSTACLE_SPECS = [
    // Area 2: Grounded mossy granite crag pillar
    { id: 'rp-a2-1', type: 'rock-platform', variant: 0, x1: 3740, x2: 3860, heightAbove: 72, seed: 5201 },

    // Area 3: Grounded granite step pillars + Japanese cedar timber walkways (Kakehashi) over cliff bluffs!
    { id: 'rp-a3-1', type: 'rock-platform', variant: 1, x1: 5570, x2: 5685, heightAbove: 74, seed: 5301 },
    { id: 'np-a3-1', type: 'narrow-path', variant: 0, x1: 5715, x2: 5945, heightAbove: 118, seed: 5302 },
    { id: 'rp-a3-2', type: 'rock-platform', variant: 0, x1: 6960, x2: 7075, heightAbove: 74, seed: 5303 },
    { id: 'np-a3-2', type: 'narrow-path', variant: 1, x1: 7105, x2: 7350, heightAbove: 118, seed: 5304 },

    // Area 5: Deep Sakura Forest — Grounded Timber & Stone Elevated Forest Routes!
    { id: 'rp-a5-1', type: 'rock-platform', variant: 1, x1: 10940, x2: 11060, heightAbove: 74, seed: 5501 },
    { id: 'np-a5-1', type: 'narrow-path', variant: 0, x1: 11620, x2: 11960, heightAbove: 116, seed: 5502 },
    { id: 'rp-a5-2', type: 'rock-platform', variant: 0, x1: 12440, x2: 12560, heightAbove: 74, seed: 5503 },
    { id: 'np-a5-2', type: 'narrow-path', variant: 1, x1: 12610, x2: 12960, heightAbove: 98, seed: 5504 }
  ];

  // Ultra-Realistic Towering Jungle-Sakura Crawl Landmarks (ONLY crouch-walk S + A/D underneath — TOO TALL to jump over!)
  // Strictly kept off Mountain Viewpoint (never blocks Mount Fuji!) and far from jump zones (~2,000px apart on flat ground!)
  const CRAWL_TUNNEL_SPECS = [
    // AREA 1 — Sakura Grassland (Flat meadow, 1,050px clear of boulders): Monolithic Mossy Jungle-Sakura Rock Cave!
    { id: 'tunnel-a1-cave', type: 'rock-cave',        variant: 0, x1: 2160, x2: 2390, clearance: 66, roofH: 218, seed: 7108 },
    // AREA 2 — Forest Hiking Trail (~1,910px later, razor-flat): Colossal Sacred Sakura Tree-Root & Jungle Vine Arch!
    { id: 'tunnel-a2-root', type: 'root-vine-tunnel', variant: 0, x1: 4300, x2: 4520, clearance: 66, roofH: 224, seed: 7209 }
  ];

  // =========================================================================
  // 2. OFFSCREEN HAND-PAINTED ANIME OBSTACLE BAKER (Rich Organic Variations)
  // =========================================================================
  function drawStoneSpeckles(ctx, rng, cx, cy, rw, rh, count) {
    for (let i = 0; i < count; i++) {
      const px = cx + (rng() - 0.5) * rw;
      const py = cy + (rng() - 0.5) * rh;
      const r = 1 + rng() * 2.2;
      ctx.fillStyle = rng() < 0.5 ? 'rgba(235, 228, 214, 0.24)' : 'rgba(22, 18, 16, 0.28)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFernTuft(ctx, x, y, scale, flip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip * scale, scale);
    ctx.strokeStyle = '#2d6625';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    const fronds = [
      { dx: -12, dy: -11, cpx: -7, cpy: -9 },
      { dx: -4, dy: -16, cpx: -4, cpy: -10 },
      { dx: 7, dy: -13, cpx: 3, cpy: -9 }
    ];
    for (let i = 0; i < fronds.length; i++) {
      const f = fronds[i];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(f.cpx, f.cpy, f.dx, f.dy);
      ctx.stroke();
      ctx.fillStyle = i === 1 ? '#72bf49' : '#4a9638';
      ctx.beginPath();
      ctx.ellipse(f.dx * 0.65, f.dy * 0.65, 3.8, 1.8, Math.atan2(f.dy, f.dx), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMossCushion(ctx, rng, cx, cy, rx, ry, puffCount) {
    // Deep forest moss underside
    ctx.fillStyle = '#2b5e24';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, rx * 1.02, ry * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    // Organic velvet moss puffs
    for (let i = 0; i < puffCount; i++) {
      const u = (i / Math.max(1, puffCount - 1)) * 2 - 1;
      const px = cx + u * rx * 0.78 + (rng() - 0.5) * 4;
      const py = cy + (1 - u * u) * (-ry * 0.25) + (rng() - 0.5) * 3;
      const pr = ry * (0.55 + rng() * 0.45);
      ctx.fillStyle = rng() < 0.45 ? '#4e963c' : '#65b347';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Sunlit lime-emerald moss highlights + occasional fallen sakura petal
    for (let i = 0; i < Math.ceil(puffCount * 0.5); i++) {
      const px = cx + (rng() - 0.6) * rx * 1.1;
      const py = cy - ry * (0.25 + rng() * 0.45);
      ctx.fillStyle = '#9ce065';
      ctx.beginPath();
      ctx.arc(px, py, 2.6 + rng() * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffc2d8';
    ctx.beginPath();
    ctx.ellipse(cx + rx * 0.2, cy - ry * 0.2, 3.2, 1.5, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  function bakeSolidObstacleSprite(o) {
    const padX = 28;
    const padTop = 26;
    const padBot = 18;
    const cw = Math.ceil(o.w + padX * 2);
    const ch = Math.ceil(o.h + padTop + padBot);
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    const rng = makeRng(o.seed);

    const cx = cw * 0.5;
    const by = ch - padBot;
    const hw = o.w * 0.5;
    const h = o.h;
    const topY = by - h;

    // Ground ambient occlusion shadow
    ctx.fillStyle = 'rgba(14, 20, 12, 0.44)';
    ctx.beginPath();
    ctx.ellipse(cx + 3, by + 2, hw + 10, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (o.type === 'moss-rock') {
      const v = o.variant % 3;
      const drawCraggyRock = (rcx, rby, rhw, rh, tintShift) => {
        const pts = [];
        const steps = 9;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps; // 0 = left base, 0.5 = crown, 1 = right base
          const ang = Math.PI - u * Math.PI;
          let x = rcx + Math.cos(ang) * rhw;
          let y = rby - Math.sin(ang) * rh;
          if (i > 0 && i < steps) {
            const jag = (rng() - 0.5) * 8;
            const cragY = (rng() - 0.5) * 6;
            if (v === 1 && i === 4) y += rh * 0.14; // natural split cleft in shrine monolith
            x += jag;
            y += cragY;
          }
          pts.push({ x, y });
        }

        const g = ctx.createLinearGradient(rcx - rhw, rby - rh, rcx + rhw, rby);
        g.addColorStop(0, tintShift ? '#aba293' : '#9c968b');
        g.addColorStop(0.48, tintShift ? '#787166' : '#6b675f');
        g.addColorStop(1, '#3d3a35');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, rby + 4);
        for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.lineTo(pts[pts.length - 1].x, rby + 4);
        ctx.closePath();
        ctx.fill();

        // Clipped multi-facet shading, mineral grain & realistic fracture lines
        ctx.save();
        ctx.clip();

        // Sunlit upper-left sculpted granite plane
        ctx.fillStyle = 'rgba(224, 218, 204, 0.44)';
        ctx.beginPath();
        ctx.moveTo(rcx - rhw, rby - rh * 0.25);
        ctx.lineTo(rcx - rhw * 0.35, rby - rh * 1.05);
        ctx.lineTo(rcx + rhw * 0.22, rby - rh * 0.92);
        ctx.lineTo(rcx - rhw * 0.08, rby - rh * 0.36);
        ctx.lineTo(rcx - rhw * 0.55, rby - rh * 0.18);
        ctx.closePath();
        ctx.fill();

        // Deep shaded lower-right cliff facet
        ctx.fillStyle = 'rgba(24, 20, 18, 0.38)';
        ctx.beginPath();
        ctx.moveTo(rcx + rhw * 0.18, rby - rh);
        ctx.lineTo(rcx + rhw * 1.08, rby - rh * 0.3);
        ctx.lineTo(rcx + rhw * 1.05, rby + 6);
        ctx.lineTo(rcx - rhw * 0.05, rby + 6);
        ctx.lineTo(rcx + rhw * 0.06, rby - rh * 0.42);
        ctx.closePath();
        ctx.fill();

        // Pale lichen blotches
        ctx.fillStyle = 'rgba(188, 198, 162, 0.32)';
        for (let l = 0; l < 3; l++) {
          ctx.beginPath();
          ctx.ellipse(
            rcx + (rng() - 0.5) * rhw * 0.9,
            rby - rh * (0.28 + rng() * 0.42),
            5 + rng() * 6, 3 + rng() * 3.5, rng(), 0, Math.PI * 2
          );
          ctx.fill();
        }

        drawStoneSpeckles(ctx, rng, rcx, rby - rh * 0.48, rhw * 1.6, rh * 0.8, 22);

        // Realistic branching rock fractures
        ctx.strokeStyle = 'rgba(24, 20, 16, 0.62)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        const fx = rcx + (v === 1 ? -4 : 6);
        ctx.moveTo(fx, rby - rh * 0.88);
        ctx.lineTo(fx + 5, rby - rh * 0.52);
        ctx.lineTo(fx - 4, rby - rh * 0.18);
        ctx.moveTo(fx + 5, rby - rh * 0.52);
        ctx.lineTo(fx + 16, rby - rh * 0.38);
        ctx.stroke();

        // Subtle rim highlight along fracture edge
        ctx.strokeStyle = 'rgba(235, 230, 218, 0.25)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(fx - 1.5, rby - rh * 0.86);
        ctx.lineTo(fx + 3.5, rby - rh * 0.52);
        ctx.stroke();

        ctx.restore();

        // Soft organic ink contour (not harsh thick box!)
        ctx.strokeStyle = 'rgba(28, 22, 18, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, rby + 3);
        for (let i = 0; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.lineTo(pts[pts.length - 1].x, rby + 3);
        ctx.stroke();
      };

      if (v === 0) {
        // Variant 0: Multi-boulder granite cluster (flanking stones + main crag)
        drawCraggyRock(cx - hw * 0.52, by + 2, hw * 0.54, h * 0.56, true);
        drawCraggyRock(cx + hw * 0.48, by + 2, hw * 0.50, h * 0.48, false);
        drawCraggyRock(cx + 2, by + 1, hw * 0.86, h, false);
        drawMossCushion(ctx, rng, cx - 2, topY + 6, hw * 0.46, 7.5, 7);
        drawFernTuft(ctx, cx - hw * 0.75, by + 1, 0.85, 1);
      } else if (v === 1) {
        // Variant 1: Tall split mossy shrine monolith
        drawCraggyRock(cx, by + 1, hw * 0.94, h, true);
        drawMossCushion(ctx, rng, cx - hw * 0.16, topY + 8, hw * 0.34, 7, 5);
        drawMossCushion(ctx, rng, cx + hw * 0.24, topY + 11, hw * 0.28, 6, 4);
        drawFernTuft(ctx, cx + hw * 0.68, by + 1, 0.95, -1);
      } else {
        // Variant 2: Broad glacial mossy boulder outcrop
        drawCraggyRock(cx, by + 1, hw, h * 0.96, false);
        drawCraggyRock(cx + hw * 0.58, by + 2, hw * 0.44, h * 0.44, true);
        drawMossCushion(ctx, rng, cx - hw * 0.08, topY + 9, hw * 0.56, 8.5, 8);
        drawFernTuft(ctx, cx - hw * 0.72, by + 2, 0.8, 1);
      }

      // Ground-blending dark earth & grass tufts hugging the boulder base
      ctx.fillStyle = '#336b2c';
      for (let g = -3; g <= 3; g++) {
        const gx = cx + g * (hw * 0.28);
        ctx.beginPath();
        ctx.moveTo(gx - 3, by + 4);
        ctx.lineTo(gx, by - 7 - (Math.abs(g) % 2) * 4);
        ctx.lineTo(gx + 3, by + 4);
        ctx.closePath();
        ctx.fill();
      }
    } else if (o.type === 'fallen-log') {
      const v = o.variant % 2;
      const barkGrad = ctx.createLinearGradient(cx, topY, cx, by);
      barkGrad.addColorStop(0, v === 0 ? '#7e5638' : '#6c4d35');
      barkGrad.addColorStop(0.42, v === 0 ? '#573822' : '#4a3220');
      barkGrad.addColorStop(1, '#2a180d');

      // Organic tapered gnarled trunk silhouette (NOT a flat rectangle!)
      ctx.fillStyle = barkGrad;
      ctx.beginPath();
      ctx.moveTo(cx - hw + 8, topY + 6);
      ctx.quadraticCurveTo(cx - hw * 0.2, topY - 3, cx + hw * 0.25, topY + 3);
      ctx.lineTo(cx + hw - (v === 1 ? 4 : 12), topY + 1);
      if (v === 1) {
        // Jagged splintered broken storm-felled cedar end
        ctx.lineTo(cx + hw + 6, topY + h * 0.28);
        ctx.lineTo(cx + hw - 6, topY + h * 0.48);
        ctx.lineTo(cx + hw + 8, topY + h * 0.72);
        ctx.lineTo(cx + hw - 8, by + 2);
      } else {
        ctx.quadraticCurveTo(cx + hw + 4, topY + h * 0.52, cx + hw - 10, by + 2);
      }
      ctx.lineTo(cx - hw + 10, by + 2);
      ctx.quadraticCurveTo(cx - hw - 6, topY + h * 0.52, cx - hw + 8, topY + 6);
      ctx.closePath();
      ctx.fill();

      // Clipped realistic furrowed bark texture & knots
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(26, 14, 7, 0.58)';
      ctx.lineWidth = 1.7;
      for (let r = 0; r < 6; r++) {
        const gy = topY + 7 + r * (h * 0.155);
        ctx.beginPath();
        ctx.moveTo(cx - hw + 16, gy);
        ctx.bezierCurveTo(
          cx - hw * 0.2, gy + (r % 2 === 0 ? 5 : -4),
          cx + hw * 0.25, gy + (r % 2 === 0 ? -4 : 5),
          cx + hw - 12, gy + 1
        );
        ctx.stroke();
      }
      // Sunlit upper bark ridge highlights
      ctx.strokeStyle = 'rgba(182, 134, 92, 0.34)';
      ctx.lineWidth = 1.5;
      for (let r = 0; r < 3; r++) {
        const gy = topY + 9 + r * 9;
        ctx.beginPath();
        ctx.moveTo(cx - hw + 22, gy);
        ctx.quadraticCurveTo(cx, gy - 2, cx + hw - 22, gy + 2);
        ctx.stroke();
      }
      ctx.restore();

      // Exposed warm heartwood cross-section & annual growth rings on left cut/broken face
      const endX = cx - hw + 11;
      const endY = topY + h * 0.54;
      ctx.fillStyle = '#cfa36e';
      ctx.beginPath();
      ctx.ellipse(endX, endY, 12, h * 0.43, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#734b2b';
      ctx.lineWidth = 1.2;
      for (const sc of [0.72, 0.44, 0.2]) {
        ctx.beginPath();
        ctx.ellipse(endX, endY, 12 * sc, h * 0.43 * sc, -0.08, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Hollow knot core on variant 0
      if (v === 0) {
        ctx.fillStyle = '#3b2212';
        ctx.beginPath();
        ctx.ellipse(endX + 1, endY + 2, 4.5, 6.5, 0.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Lush organic moss blanket + woodland shelf mushrooms on log
      drawMossCushion(ctx, rng, cx + 6, topY + 6, hw * 0.48, 7.5, 7);
      if (v === 0) {
        // Cream-ochre bracket fungi growing on shaded bark
        for (let m = 0; m < 3; m++) {
          const mx = cx - 10 + m * 14;
          const my = topY + h * 0.62 + (m % 2) * 5;
          ctx.fillStyle = '#e8d5b0';
          ctx.beginPath();
          ctx.ellipse(mx, my, 6.5, 3.0, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#b58d58';
          ctx.beginPath();
          ctx.ellipse(mx, my + 1.2, 5.2, 1.8, 0, 0, Math.PI);
          ctx.fill();
        }
        // Living sakura sprout twig jutting from fallen cherry trunk
        ctx.strokeStyle = '#4a2c18';
        ctx.lineWidth = 3.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx + hw * 0.32, topY + 8);
        ctx.quadraticCurveTo(cx + hw * 0.48, topY - 4, cx + hw * 0.56, topY - 12);
        ctx.stroke();
        ctx.fillStyle = '#ffbdd4';
        ctx.beginPath();
        ctx.arc(cx + hw * 0.56, topY - 12, 4.2, 0, Math.PI * 2);
        ctx.arc(cx + hw * 0.48, topY - 7, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Creeping emerald ivy vine wrapping variant 1 cedar trunk
        ctx.strokeStyle = '#2f6e28';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx - 16, by + 1);
        ctx.bezierCurveTo(cx - 4, topY + h * 0.45, cx + 18, topY + h * 0.35, cx + 26, topY + 6);
        ctx.stroke();
        drawFernTuft(ctx, cx - hw * 0.4, by + 2, 0.9, 1);
        drawFernTuft(ctx, cx + hw * 0.55, by + 2, 0.85, -1);
      }

      // Soft anime contour
      ctx.strokeStyle = 'rgba(30, 18, 10, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - hw + 8, topY + 6);
      ctx.quadraticCurveTo(cx - hw * 0.2, topY - 3, cx + hw * 0.25, topY + 3);
      ctx.lineTo(cx + hw - (v === 1 ? 4 : 12), topY + 1);
      ctx.stroke();
    } else if (o.type === 'exposed-root') {
      // COMPLETELY REPLACED: Realistic ancient gnarled Sakura root-mound & buttress (NO cartoon rainbow U-arch!)
      const v = o.variant % 2;

      // 1. Rich dark uplifted earth mound torn up by ancient tree roots
      const soilGrad = ctx.createLinearGradient(cx, topY + h * 0.25, cx, by);
      soilGrad.addColorStop(0, '#5c3c24');
      soilGrad.addColorStop(0.55, '#3f2716');
      soilGrad.addColorStop(1, '#26170d');
      ctx.fillStyle = soilGrad;
      ctx.beginPath();
      ctx.moveTo(cx - hw + 2, by + 3);
      ctx.quadraticCurveTo(cx - hw * 0.48, topY + h * 0.12, cx, topY + h * 0.16);
      ctx.quadraticCurveTo(cx + hw * 0.52, topY + h * 0.14, cx + hw - 2, by + 3);
      ctx.closePath();
      ctx.fill();

      // Embedded pebbles in the uplifted soil mound
      for (let p = 0; p < 5; p++) {
        ctx.fillStyle = p % 2 === 0 ? '#787268' : '#57524b';
        ctx.beginPath();
        ctx.ellipse(cx + (rng() - 0.5) * hw * 1.1, by - 8 - rng() * (h * 0.4), 5 + rng() * 4, 3 + rng() * 2.5, rng(), 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Massive twisting gnarled woody root limbs gripping over and into the earth
      const drawRootLimb = (x1, y1, c1x, c1y, c2x, c2y, x2, y2, thick) => {
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#24140b';
        ctx.lineWidth = thick + 3.2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x2, y2);
        ctx.stroke();

        ctx.strokeStyle = '#5e3b22';
        ctx.lineWidth = thick;
        ctx.stroke();

        ctx.strokeStyle = '#8c5d3a';
        ctx.lineWidth = thick * 0.36;
        ctx.beginPath();
        ctx.moveTo(x1, y1 - thick * 0.18);
        ctx.bezierCurveTo(c1x, c1y - thick * 0.2, c2x, c2y - thick * 0.2, x2, y2 - thick * 0.14);
        ctx.stroke();
      };

      if (v === 0) {
        // Variant 0: Knotted ancient sakura root-knuckle with 3 twisting grasping limbs
        drawRootLimb(cx - hw + 8, by + 2, cx - hw * 0.45, topY + 2, cx + hw * 0.1, topY - 4, cx + hw * 0.52, by + 2, 16);
        drawRootLimb(cx - hw * 0.35, by + 2, cx - hw * 0.12, topY + 12, cx + hw * 0.42, topY + 6, cx + hw - 6, by + 2, 13);
        drawRootLimb(cx - hw * 0.1, topY + 10, cx - hw * 0.28, topY + h * 0.55, cx - hw * 0.05, by - 8, cx + hw * 0.14, by + 2, 9);
      } else {
        // Variant 1: Weathered mossy stump & twin coiled root buttresses
        ctx.fillStyle = '#4f321e';
        ctx.beginPath();
        ctx.moveTo(cx - 22, by + 2);
        ctx.quadraticCurveTo(cx - 18, topY + 18, cx - 24, topY + 6);
        ctx.lineTo(cx + 18, topY + 2);
        ctx.quadraticCurveTo(cx + 16, topY + 22, cx + 26, by + 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#24140b';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        // Split pale wood top of ancient stump
        ctx.fillStyle = '#b88e5d';
        ctx.beginPath();
        ctx.ellipse(cx - 3, topY + 5, 20, 5.5, -0.08, 0, Math.PI * 2);
        ctx.fill();
        drawRootLimb(cx - 12, topY + 16, cx - hw * 0.52, topY + 18, cx - hw * 0.72, by - 12, cx - hw + 6, by + 2, 13);
        drawRootLimb(cx + 10, topY + 14, cx + hw * 0.48, topY + 20, cx + hw * 0.72, by - 10, cx + hw - 6, by + 2, 14);
      }

      // Velvet moss cushions & forest ferns nestled among the roots
      drawMossCushion(ctx, rng, cx - 4, topY + 8, hw * 0.34, 6.5, 6);
      drawFernTuft(ctx, cx - hw * 0.62, by + 2, 0.9, 1);
      drawFernTuft(ctx, cx + hw * 0.64, by + 2, 0.85, -1);
    } else if (o.type === 'rock-wall') {
      // COMPLETELY REPLACED: Realistic irregular craggy mountain bluff OR ancient mossy shrine stone terrace!
      const v = o.variant % 2;

      if (v === 0) {
        // Variant 0: Irregular stepped natural granite mountain bluff
        const grad = ctx.createLinearGradient(cx - hw, topY, cx + hw, by);
        grad.addColorStop(0, '#999387');
        grad.addColorStop(0.45, '#6a655d');
        grad.addColorStop(1, '#393632');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(cx - hw - 4, by + 4);
        ctx.lineTo(cx - hw + 2, topY + h * 0.52);
        ctx.lineTo(cx - hw * 0.88, topY + h * 0.24);
        ctx.lineTo(cx - hw * 0.76, topY + 4);
        ctx.lineTo(cx + hw * 0.78, topY + 2);
        ctx.lineTo(cx + hw * 0.90, topY + h * 0.30);
        ctx.lineTo(cx + hw + 2, topY + h * 0.62);
        ctx.lineTo(cx + hw + 4, by + 4);
        ctx.closePath();
        ctx.fill();

        ctx.save();
        ctx.clip();
        // Multi-tiered jagged rock facets & deep cliff shadow crevices
        ctx.fillStyle = 'rgba(222, 216, 204, 0.32)';
        ctx.beginPath();
        ctx.moveTo(cx - hw, topY + 4);
        ctx.lineTo(cx - hw * 0.15, topY + 4);
        ctx.lineTo(cx - hw * 0.34, by);
        ctx.lineTo(cx - hw, by);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(22, 18, 16, 0.36)';
        ctx.beginPath();
        ctx.moveTo(cx + hw * 0.24, topY + 4);
        ctx.lineTo(cx + hw + 6, topY + 4);
        ctx.lineTo(cx + hw + 6, by + 4);
        ctx.lineTo(cx + hw * 0.08, by + 4);
        ctx.closePath();
        ctx.fill();

        drawStoneSpeckles(ctx, rng, cx, topY + h * 0.52, o.w, h * 0.85, 36);

        // Stepped diagonal geological strata fractures
        ctx.strokeStyle = 'rgba(24, 20, 16, 0.65)';
        ctx.lineWidth = 1.8;
        for (let r = 1; r <= 3; r++) {
          const ry = topY + (h * r) / 4;
          ctx.beginPath();
          ctx.moveTo(cx - hw, ry + (r % 2 === 0 ? 4 : -3));
          ctx.lineTo(cx - hw * 0.22, ry + 6);
          ctx.lineTo(cx + hw * 0.28, ry - 4);
          ctx.lineTo(cx + hw, ry + 3);
          ctx.stroke();
        }
        ctx.restore();

        ctx.strokeStyle = 'rgba(28, 22, 18, 0.78)';
        ctx.lineWidth = 1.7;
        ctx.stroke();
      } else {
        // Variant 1: Ancient Japanese mossy dry-stone terrace wall (Ishigaki)
        const baseGrad = ctx.createLinearGradient(cx, topY, cx, by);
        baseGrad.addColorStop(0, '#5a564f');
        baseGrad.addColorStop(1, '#2b2926');
        ctx.fillStyle = baseGrad;
        ctx.beginPath();
        ctx.moveTo(cx - hw - 3, by + 4);
        ctx.lineTo(cx - hw * 0.86, topY + 4);
        ctx.lineTo(cx + hw * 0.86, topY + 4);
        ctx.lineTo(cx + hw + 3, by + 4);
        ctx.closePath();
        ctx.fill();

        ctx.save();
        ctx.clip();
        // Hand-laid irregular stone masonry courses
        const rows = 4;
        const rowH = h / rows;
        for (let r = 0; r < rows; r++) {
          const ry = topY + 6 + r * rowH;
          let bx = cx - hw - 6 + (r % 2) * 14;
          while (bx < cx + hw + 4) {
            const bw = 24 + Math.floor(rng() * 18);
            const shade = 112 + Math.floor(rng() * 38) - r * 10;
            ctx.fillStyle = `rgb(${shade}, ${shade - 4}, ${shade - 10})`;
            ctx.beginPath();
            ctx.moveTo(bx + 2, ry + 2);
            ctx.lineTo(bx + bw - 2, ry + 1 + (rng() - 0.5) * 2);
            ctx.lineTo(bx + bw - 1, ry + rowH - 2);
            ctx.lineTo(bx + 1, ry + rowH - 2);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(22, 19, 16, 0.72)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            // Occasional moss tucked in stone mortar joints
            if (rng() < 0.35) {
              ctx.fillStyle = '#4d913a';
              ctx.beginPath();
              ctx.ellipse(bx + bw * 0.5, ry + 2, 6, 2.5, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            bx += bw;
          }
        }
        ctx.restore();
      }

      // Lush organic overhanging grassy-moss turf cap & wildflowers on top of the bluff
      drawMossCushion(ctx, rng, cx, topY + 7, hw * 0.86, 10, 11);
      // Hanging emerald moss tendrils draping down the cliff face
      ctx.strokeStyle = '#3f8031';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (let vIdx = -2; vIdx <= 2; vIdx++) {
        const vx = cx + vIdx * (hw * 0.34);
        const vLen = 14 + rng() * 18;
        ctx.beginPath();
        ctx.moveTo(vx, topY + 12);
        ctx.quadraticCurveTo(vx + (rng() - 0.5) * 6, topY + 12 + vLen * 0.5, vx, topY + 12 + vLen);
        ctx.stroke();
      }
      drawFernTuft(ctx, cx - hw * 0.82, by + 2, 0.95, 1);
      drawFernTuft(ctx, cx + hw * 0.80, by + 2, 0.9, -1);
    }

    return { canvas, cw, ch, ax: cx, ay: by };
  }

  // =========================================================================
  // 2B. ULTRA-REALISTIC 2-LAYER CRAWL-TUNNEL BAKER (Rock Caves & Root Arches)
  //     Generates paired offscreen Back (cave interior behind player) +
  //     Front (overhanging mossy stone roof / braided roots in front of player)
  // =========================================================================
  function drawFacetedBoulder(ctx, rng, cx, cy, rx, ry, palette, seedShift) {
    const pts = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + seedShift;
      const jitter = 0.84 + rng() * 0.28;
      pts.push({
        x: cx + Math.cos(ang) * rx * jitter,
        y: cy + Math.sin(ang) * ry * jitter
      });
    }
    const g = ctx.createLinearGradient(cx - rx * 0.7, cy - ry, cx + rx * 0.6, cy + ry);
    g.addColorStop(0, palette.hi);
    g.addColorStop(0.45, palette.mid);
    g.addColorStop(0.82, palette.dark);
    g.addColorStop(1, palette.deep);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + cur.x) * 0.5, (prev.y + cur.y) * 0.5);
    }
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();

    // Top-left sunlit rock chisel plane
    ctx.fillStyle = 'rgba(245, 238, 222, 0.24)';
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.22, cy - ry * 0.42, rx * 0.62, ry * 0.36, -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Deep lower shadow bevel
    ctx.fillStyle = 'rgba(12, 16, 22, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx + rx * 0.12, cy + ry * 0.52, rx * 0.88, ry * 0.44, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Stratified granite cracks & fractured veins
    ctx.strokeStyle = 'rgba(18, 22, 28, 0.52)';
    ctx.lineWidth = 1.4;
    for (let c = 0; c < 3; c++) {
      const sx = cx + (rng() - 0.5) * rx * 1.1;
      const sy = cy + (rng() - 0.5) * ry * 0.9;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (rng() - 0.5) * rx * 0.65, sy + (rng() - 0.3) * ry * 0.55);
      ctx.lineTo(sx + (rng() - 0.5) * rx * 0.95, sy + (rng() - 0.2) * ry * 0.85);
      ctx.stroke();
    }

    drawStoneSpeckles(ctx, rng, cx, cy, rx * 1.5, ry * 1.4, 18);

    // Subtle olive-grey lichen dots on weathered rock
    for (let l = 0; l < 4; l++) {
      ctx.fillStyle = 'rgba(154, 182, 118, 0.28)';
      ctx.beginPath();
      ctx.ellipse(cx + (rng() - 0.5) * rx * 1.1, cy - ry * (0.1 + rng() * 0.5), 4 + rng() * 5, 2 + rng() * 2.5, rng(), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(20, 22, 26, 0.78)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < n; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + cur.x) * 0.5, (prev.y + cur.y) * 0.5);
    }
    ctx.closePath();
    ctx.stroke();
  }

  function drawWoodyRootStrand(ctx, x0, y0, cx1, cy1, cx2, cy2, x3, y3, wStart, wMid, wEnd, barkDark, barkMid, barkHi) {
    const steps = 22;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const mt = 1 - t;
      const x = mt * mt * mt * x0 + 3 * mt * mt * t * cx1 + 3 * mt * t * t * cx2 + t * t * t * x3;
      const y = mt * mt * mt * y0 + 3 * mt * mt * t * cy1 + 3 * mt * t * t * cy2 + t * t * t * y3;
      const r = t < 0.5
        ? wStart + (wMid - wStart) * (t * 2)
        : wMid + (wEnd - wMid) * ((t - 0.5) * 2);
      pts.push({ x, y, r });
    }

    const left = [], right = [];
    for (let i = 0; i <= steps; i++) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(steps, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.max(0.001, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      left.push({ x: pts[i].x + nx * pts[i].r, y: pts[i].y + ny * pts[i].r });
      right.push({ x: pts[i].x - nx * pts[i].r, y: pts[i].y - ny * pts[i].r });
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i <= steps; i++) ctx.lineTo(left[i].x, left[i].y);
    for (let i = steps; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
    ctx.closePath();

    const grad = ctx.createLinearGradient(x0, Math.min(y0, cy1, cy2) - wMid, x0, Math.max(y0, y3) + wStart);
    grad.addColorStop(0, barkHi);
    grad.addColorStop(0.45, barkMid);
    grad.addColorStop(1, barkDark);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.clip();

    // Sunlit upper bark highlight ribbon
    ctx.strokeStyle = 'rgba(214, 174, 130, 0.34)';
    ctx.lineWidth = Math.max(2, wMid * 0.36);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const lx = left[i].x * 0.72 + pts[i].x * 0.28;
      const ly = left[i].y * 0.72 + pts[i].y * 0.28;
      if (i === 0) ctx.moveTo(lx, ly);
      else ctx.lineTo(lx, ly);
    }
    ctx.stroke();

    // Fibrous dark bark ridge crevices
    ctx.strokeStyle = 'rgba(20, 11, 7, 0.56)';
    ctx.lineWidth = 1.4;
    for (const off of [-0.32, 0.15, 0.58]) {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const px = pts[i].x + (right[i].x - pts[i].x) * off;
        const py = pts[i].y + (right[i].y - pts[i].y) * off;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(24, 14, 9, 0.82)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i <= steps; i++) ctx.lineTo(left[i].x, left[i].y);
    for (let i = steps; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
    ctx.closePath();
    ctx.stroke();
  }

  function drawRichJungleFern(ctx, x, y, scale, flip) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip * scale, scale);
    const fronds = [
      { ang: -2.35, len: 28, curve: -8 },
      { ang: -1.85, len: 34, curve: -4 },
      { ang: -1.30, len: 32, curve: 5 },
      { ang: -0.78, len: 24, curve: 9 }
    ];
    for (let i = 0; i < fronds.length; i++) {
      const f = fronds[i];
      const ex = Math.cos(f.ang) * f.len;
      const ey = Math.sin(f.ang) * f.len;
      const cx = ex * 0.5 + f.curve;
      const cy = ey * 0.5 - 4;
      ctx.strokeStyle = '#1b471a';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.stroke();
      const pairs = 6;
      for (let p = 1; p <= pairs; p++) {
        const u = p / (pairs + 0.4);
        const mt = 1 - u;
        const px = 2 * mt * u * cx + u * u * ex;
        const py = 2 * mt * u * cy + u * u * ey;
        const lSize = (1 - u * 0.55) * 5.2;
        ctx.fillStyle = p > 4 ? '#86d959' : (i % 2 === 0 ? '#3f8f31' : '#52ab3c');
        ctx.beginPath();
        ctx.ellipse(px - 2.2, py - 1.2, lSize, lSize * 0.42, f.ang - 0.7, 0, Math.PI * 2);
        ctx.ellipse(px + 2.2, py + 1.0, lSize, lSize * 0.42, f.ang + 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawJungleCreeperOnSurface(ctx, rng, x0, y0, cx1, cy1, cx2, cy2, x3, y3, hasBlossoms) {
    // Organic woody creeping vine hugging the cliff face with rich layered jungle leaves!
    ctx.save();
    ctx.strokeStyle = 'rgba(14, 24, 12, 0.45)';
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 2);
    ctx.bezierCurveTo(cx1, cy1 + 2, cx2, cy2 + 2, x3, y3 + 2);
    ctx.stroke();

    ctx.strokeStyle = '#2d5721';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x3, y3);
    ctx.stroke();

    ctx.strokeStyle = '#5fa340';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 0.8);
    ctx.bezierCurveTo(cx1, cy1 - 0.8, cx2, cy2 - 0.8, x3, y3 - 0.8);
    ctx.stroke();

    const leafSteps = 14;
    for (let i = 1; i < leafSteps; i++) {
      const t = i / leafSteps;
      const mt = 1 - t;
      const lx = mt * mt * mt * x0 + 3 * mt * mt * t * cx1 + 3 * mt * t * t * cx2 + t * t * t * x3;
      const ly = mt * mt * mt * y0 + 3 * mt * mt * t * cy1 + 3 * mt * t * t * cy2 + t * t * t * y3;
      const side = (i % 2 === 0 ? 1 : -1);
      const ang = side * (0.55 + rng() * 0.55) + 0.35;
      const lr = 5.5 + rng() * 3.8;
      // Shadow leaf
      ctx.fillStyle = '#1b4719';
      ctx.beginPath();
      ctx.ellipse(lx + side * 4.5, ly + 2.2, lr, lr * 0.52, ang, 0, Math.PI * 2);
      ctx.fill();
      // Mid/sunlit emerald leaf
      ctx.fillStyle = rng() < 0.42 ? '#78cc4b' : '#3c8a2f';
      ctx.beginPath();
      ctx.ellipse(lx + side * 4, ly + 0.8, lr * 0.9, lr * 0.46, ang, 0, Math.PI * 2);
      ctx.fill();
      // Occasional blooming Sakura bud tucked in the jungle creeper!
      if (hasBlossoms && rng() < 0.34) {
        ctx.fillStyle = rng() < 0.5 ? '#ffb8d2' : '#ffe6f0';
        ctx.beginPath();
        ctx.arc(lx + side * 6.5, ly - 1.5, 2.8 + rng() * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawSakuraCanopyCluster(ctx, rng, cx, cy, rx, ry, density) {
    // Rich painterly anime Sakura blossom cloud (deep berry shadow -> warm rose -> soft pink -> sunlit snow-pink!)
    const layers = [
      { col: '#c7648c', yOff: ry * 0.28, rMul: 0.96, count: Math.round(density * 0.65) },
      { col: '#e88eb2', yOff: ry * 0.08, rMul: 0.88, count: Math.round(density * 0.85) },
      { col: '#ffbfd8', yOff: -ry * 0.12, rMul: 0.78, count: density },
      { col: '#ffe8f2', yOff: -ry * 0.28, rMul: 0.56, count: Math.round(density * 0.7) }
    ];
    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      ctx.fillStyle = L.col;
      for (let i = 0; i < L.count; i++) {
        const ang = rng() * Math.PI * 2;
        const dist = Math.sqrt(rng());
        const px = cx + Math.cos(ang) * rx * dist * L.rMul;
        const py = cy + L.yOff + Math.sin(ang) * ry * dist * L.rMul;
        const pr = (6.5 + rng() * 9.5) * (li === 3 ? 0.72 : 1.0);
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Crisp individual fluttering highlight petals along edges
    for (let p = 0; p < Math.round(density * 0.5); p++) {
      const px = cx + (rng() - 0.5) * rx * 2.1;
      const py = cy + (rng() - 0.5) * ry * 1.8;
      ctx.fillStyle = p % 2 === 0 ? '#ffffff' : '#ffd2e4';
      ctx.beginPath();
      ctx.ellipse(px, py, 3.2, 1.6, rng() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function bakeCrawlTunnelSprites(t) {
    const w = t.x2 - t.x1;
    const totalH = t.clearance + t.roofH;
    const padX = 110;
    const padTop = 96;
    const padBot = 34;
    const cw = Math.ceil(w + padX * 2);
    const ch = Math.ceil(totalH + padTop + padBot);
    const ox = padX;
    const baseY = padTop + totalH;
    const ceilY = baseY - t.clearance;
    const roofY = ceilY - t.roofH;
    const midX = ox + w * 0.5;

    const backCanvas = document.createElement('canvas');
    backCanvas.width = cw;
    backCanvas.height = ch;
    const bctx = backCanvas.getContext('2d');

    const frontCanvas = document.createElement('canvas');
    frontCanvas.width = cw;
    frontCanvas.height = ch;
    const fctx = frontCanvas.getContext('2d');

    const rng = makeRng(t.seed);

    // Helper: Organic parabolic cave-mouth curve (used identically for cutout + depth rim + interior!)
    function traceCaveOpening(c, expand) {
      const ex = expand || 0;
      const xL = ox + 12 - ex;
      const xR = ox + w - 12 + ex;
      const topArch = ceilY - 6 - ex * 0.65;
      c.moveTo(xL, baseY + 12);
      c.bezierCurveTo(xL - 4, ceilY + 24, xL + 16, topArch + 6, midX - 24, topArch);
      c.quadraticCurveTo(midX, topArch - 6, midX + 28, topArch + 2);
      c.bezierCurveTo(xR - 14, topArch + 8, xR + 4, ceilY + 24, xR, baseY + 12);
      c.closePath();
    }

    if (t.type === 'rock-cave') {
      // =========================================================================
      // GHIBLI / JUNGLE-SAKURA MONOLITHIC MOSSY MOUNTAIN ROCK CAVE (NO PEBBLE STACK!)
      // =========================================================================

      // --- 1. BACK CANVAS (Deep Atmospheric Recessed Cavern Interior — BEHIND Kael!) ---
      bctx.save();
      bctx.beginPath();
      traceCaveOpening(bctx, 14);
      const cavGrad = bctx.createLinearGradient(0, ceilY - 22, 0, baseY + 10);
      cavGrad.addColorStop(0, '#070c10');
      cavGrad.addColorStop(0.45, '#101d21');
      cavGrad.addColorStop(0.80, '#182b29');
      cavGrad.addColorStop(1, 'rgba(18, 30, 22, 0.0)');
      bctx.fillStyle = cavGrad;
      bctx.fill();
      bctx.clip();

      // Receding 3D interior stone ribs curving deeper into the mountain
      for (let rib = 0; rib < 3; rib++) {
        const inset = 10 + rib * 14;
        bctx.strokeStyle = rib === 0 ? 'rgba(54, 72, 78, 0.34)' : 'rgba(34, 52, 56, 0.28)';
        bctx.lineWidth = 10 - rib * 2;
        bctx.beginPath();
        bctx.moveTo(ox + inset, baseY + 8);
        bctx.bezierCurveTo(ox + inset + 6, ceilY + 18 + rib * 5, midX - 24, ceilY + rib * 6, midX, ceilY + 2 + rib * 6);
        bctx.bezierCurveTo(midX + 24, ceilY + rib * 6, ox + w - inset - 6, ceilY + 18 + rib * 5, ox + w - inset, baseY + 8);
        bctx.stroke();
      }

      // Subtle damp blue-emerald cave mineral light & delicate stone stalactites
      bctx.strokeStyle = 'rgba(128, 206, 212, 0.14)';
      bctx.lineWidth = 1.6;
      for (let s = 0; s < 4; s++) {
        const sy = ceilY + 12 + s * 11;
        bctx.beginPath();
        bctx.moveTo(ox + 18, sy);
        bctx.quadraticCurveTo(midX, sy - 4 + (rng() - 0.5) * 6, ox + w - 18, sy + 2);
        bctx.stroke();
      }
      for (let st = 0; st < 6; st++) {
        const sx = ox + 34 + (st / 5) * (w - 68) + (rng() - 0.5) * 10;
        const sh = 8 + rng() * 11;
        bctx.fillStyle = '#1b282e';
        bctx.beginPath();
        bctx.moveTo(sx - 4, ceilY - 12);
        bctx.lineTo(sx + 4, ceilY - 12);
        bctx.lineTo(sx, ceilY - 6 + sh);
        bctx.closePath();
        bctx.fill();
      }

      // Soft warm dappled emerald glow at inner floor edge + ferns peeking from shadows
      const innerGlow = bctx.createRadialGradient(midX, baseY - 12, 6, midX, baseY - 12, w * 0.42);
      innerGlow.addColorStop(0, 'rgba(84, 152, 108, 0.16)');
      innerGlow.addColorStop(1, 'rgba(84, 152, 108, 0)');
      bctx.fillStyle = innerGlow;
      bctx.fillRect(ox, ceilY - 10, w, t.clearance + 24);
      bctx.restore();

      // Background dark weeping Sakura boughs extending behind the cliff silhouette for lush depth
      bctx.save();
      drawSakuraCanopyCluster(bctx, rng, midX - 66, roofY + 38, 56, 32, 14);
      drawSakuraCanopyCluster(bctx, rng, midX + 74, roofY + 46, 58, 34, 14);
      bctx.restore();

      // --- 2. FRONT CANVAS (ONE SOLID SCULPTED MONOLITHIC MOUNTAIN CLIFF + CARVED ARCH!) ---
      // Build continuous sculpted mountain cliff outer contour (ZERO pebble stacking!)
      function traceCliffSilhouette(c) {
        c.beginPath();
        c.moveTo(ox - 54, baseY + 16);
        c.lineTo(ox - 46, baseY - 26);
        c.bezierCurveTo(ox - 42, ceilY - 12, ox - 28, ceilY - 64, ox - 16, ceilY - 96);
        c.lineTo(ox - 6, ceilY - 126);
        c.bezierCurveTo(ox + 8, roofY + 52, ox + 28, roofY + 24, ox + 56, roofY + 14);
        c.lineTo(midX - 24, roofY + 2);
        c.quadraticCurveTo(midX + 6, roofY - 10, midX + 36, roofY + 8);
        c.lineTo(ox + w - 42, roofY + 22);
        c.bezierCurveTo(ox + w - 14, roofY + 40, ox + w + 8, ceilY - 120, ox + w + 20, ceilY - 82);
        c.bezierCurveTo(ox + w + 34, ceilY - 40, ox + w + 46, baseY - 34, ox + w + 54, baseY + 16);
        c.closePath();
      }

      // Draw unified cliff massif & cleanly carve out the arched crawl-opening using evenodd!
      fctx.save();
      traceCliffSilhouette(fctx);
      traceCaveOpening(fctx, 0);
      fctx.clip('evenodd');

      // Rich directional mountain granite gradient
      const rockGrad = fctx.createLinearGradient(ox - 30, roofY - 10, ox + w + 30, baseY + 10);
      rockGrad.addColorStop(0, '#afa79a');
      rockGrad.addColorStop(0.28, '#817d76');
      rockGrad.addColorStop(0.62, '#515860');
      rockGrad.addColorStop(1, '#2a323a');
      fctx.fillStyle = rockGrad;
      fctx.fillRect(0, 0, cw, ch);

      // Large sculptural angular cliff planes (sunlit upper-left granite facets!)
      const sunPlanes = [
        [ox - 20, ceilY - 90, ox + 46, roofY + 16, midX + 12, roofY + 6, ox + 70, ceilY - 70, ox + 6, ceilY - 46],
        [midX - 26, roofY + 6, midX + 44, roofY + 10, ox + w - 20, roofY + 46, midX + 18, ceilY - 82],
        [ox - 42, baseY - 20, ox - 26, ceilY - 66, ox + 20, ceilY - 40, ox + 8, baseY - 6],
        [ox + 34, ceilY - 52, midX + 4, ceilY - 72, midX + 34, ceilY - 32, ox + 52, ceilY - 14],
        [ox + w - 46, ceilY - 68, ox + w + 10, ceilY - 76, ox + w + 24, ceilY - 22, ox + w - 20, ceilY - 18]
      ];
      for (let i = 0; i < sunPlanes.length; i++) {
        const pl = sunPlanes[i];
        fctx.fillStyle = i < 2 ? 'rgba(232, 224, 206, 0.24)' : 'rgba(218, 212, 198, 0.16)';
        fctx.beginPath();
        fctx.moveTo(pl[0], pl[1]);
        for (let k = 2; k < pl.length; k += 2) fctx.lineTo(pl[k], pl[k + 1]);
        fctx.closePath();
        fctx.fill();
      }

      // Deep cool mountain shadow planes (carves bold 3D geological relief!)
      const darkPlanes = [
        [midX + 10, roofY + 44, ox + w + 18, ceilY - 88, ox + w + 48, baseY + 12, ox + w - 16, baseY + 12, ox + w - 8, ceilY - 10, midX + 20, ceilY - 18],
        [ox + 12, ceilY - 44, midX + 16, ceilY - 36, midX - 8, ceilY - 4, ox + 6, ceilY + 10],
        [ox - 12, ceilY - 128, ox + 54, roofY + 48, ox + 22, ceilY - 64, ox - 22, ceilY - 82]
      ];
      for (let i = 0; i < darkPlanes.length; i++) {
        const pl = darkPlanes[i];
        fctx.fillStyle = i === 0 ? 'rgba(18, 26, 36, 0.36)' : 'rgba(20, 28, 36, 0.28)';
        fctx.beginPath();
        fctx.moveTo(pl[0], pl[1]);
        for (let k = 2; k < pl.length; k += 2) fctx.lineTo(pl[k], pl[k + 1]);
        fctx.closePath();
        fctx.fill();
      }

      // Layered sedimentary cliff strata & sharp rock fissure cracks with sunlit rim-edges
      for (let c = 0; c < 11; c++) {
        const sx = ox - 24 + rng() * (w + 48);
        const sy = roofY + 26 + rng() * (t.roofH - 12);
        const dx1 = (rng() - 0.3) * 48;
        const dy1 = 10 + rng() * 24;
        const dx2 = dx1 + (rng() - 0.4) * 44;
        const dy2 = dy1 + 8 + rng() * 22;
        fctx.strokeStyle = 'rgba(240, 232, 214, 0.22)';
        fctx.lineWidth = 1.6;
        fctx.beginPath();
        fctx.moveTo(sx, sy - 1.5);
        fctx.lineTo(sx + dx1, sy + dy1 - 1.5);
        fctx.lineTo(sx + dx2, sy + dy2 - 1.5);
        fctx.stroke();

        fctx.strokeStyle = 'rgba(18, 22, 28, 0.58)';
        fctx.lineWidth = 1.8;
        fctx.beginPath();
        fctx.moveTo(sx, sy);
        fctx.lineTo(sx + dx1, sy + dy1);
        fctx.lineTo(sx + dx2, sy + dy2);
        fctx.stroke();
      }

      // Natural rock grain speckles & subtle weathered moss/lichen washes across the stone face
      drawStoneSpeckles(fctx, rng, midX, roofY + t.roofH * 0.58, w + 60, t.roofH + 30, 85);
      for (let m = 0; m < 10; m++) {
        const mx = ox - 16 + rng() * (w + 32);
        const my = roofY + 22 + rng() * (t.roofH + 20);
        fctx.fillStyle = m % 2 === 0 ? 'rgba(72, 132, 54, 0.24)' : 'rgba(132, 178, 86, 0.18)';
        fctx.beginPath();
        fctx.ellipse(mx, my, 14 + rng() * 20, 6 + rng() * 9, (rng() - 0.5) * 0.6, 0, Math.PI * 2);
        fctx.fill();
      }

      // Sculpted 3D Beveled Inner Arch Rim (gives the cave mouth authentic rocky thickness!)
      fctx.strokeStyle = 'rgba(14, 20, 26, 0.85)';
      fctx.lineWidth = 16;
      fctx.beginPath();
      traceCaveOpening(fctx, 0);
      fctx.stroke();
      fctx.strokeStyle = 'rgba(76, 88, 92, 0.42)';
      fctx.lineWidth = 4;
      fctx.beginPath();
      traceCaveOpening(fctx, 6);
      fctx.stroke();

      // Thick cascading jungle moss blanket flowing down from the sunlit cliff crown!
      fctx.fillStyle = '#255c22';
      fctx.beginPath();
      fctx.moveTo(ox - 24, roofY - 12);
      fctx.lineTo(ox + w + 24, roofY - 12);
      fctx.lineTo(ox + w + 10, roofY + 62);
      fctx.bezierCurveTo(ox + w - 26, roofY + 78, midX + 42, roofY + 42, midX + 6, roofY + 64);
      fctx.bezierCurveTo(midX - 30, roofY + 84, ox + 26, roofY + 46, ox - 14, roofY + 66);
      fctx.closePath();
      fctx.fill();

      fctx.fillStyle = '#479434';
      fctx.beginPath();
      fctx.moveTo(ox - 20, roofY - 10);
      fctx.lineTo(ox + w + 20, roofY - 10);
      fctx.lineTo(ox + w, roofY + 44);
      fctx.bezierCurveTo(ox + w - 34, roofY + 58, midX + 34, roofY + 26, midX, roofY + 46);
      fctx.bezierCurveTo(midX - 34, roofY + 64, ox + 20, roofY + 30, ox - 10, roofY + 46);
      fctx.closePath();
      fctx.fill();

      // Sunlit lime-moss top highlight rim
      fctx.fillStyle = '#8ad65a';
      fctx.beginPath();
      fctx.ellipse(midX - 18, roofY + 14, 58, 13, -0.1, 0, Math.PI * 2);
      fctx.ellipse(midX + 34, roofY + 22, 46, 11, 0.14, 0, Math.PI * 2);
      fctx.fill();

      fctx.restore();

      // Crisp hand-inked cliff silhouette & inner cave-arch contour
      fctx.strokeStyle = 'rgba(22, 26, 30, 0.78)';
      fctx.lineWidth = 2.2;
      traceCliffSilhouette(fctx);
      fctx.stroke();

      // --- 3. LUSH JUNGLE CREEPERS ("VAL") WINDING ACROSS THE ROCK FACE & ARCH CURVE! ---
      drawJungleCreeperOnSurface(fctx, rng, ox + 24, roofY + 34, ox - 6, ceilY - 110, ox + 22, ceilY - 46, ox + 12, ceilY + 28, true);
      drawJungleCreeperOnSurface(fctx, rng, ox + w - 26, roofY + 38, ox + w + 6, ceilY - 96, ox + w - 26, ceilY - 42, ox + w - 14, ceilY + 26, true);
      drawJungleCreeperOnSurface(fctx, rng, midX - 38, roofY + 28, midX - 4, ceilY - 108, midX + 36, ceilY - 58, ox + w - 36, ceilY - 4, true);
      drawJungleCreeperOnSurface(fctx, rng, ox + 48, ceilY - 82, ox + 84, ceilY - 38, midX + 18, ceilY - 16, ox + w - 28, ceilY - 12, false);

      // Velvet moss pillows spilling right over the curved cave mouth lip & rock shoulders
      drawMossCushion(fctx, rng, ox + 22, ceilY - 4, 24, 7, 5);
      drawMossCushion(fctx, rng, midX, ceilY - 12, 34, 8, 6);
      drawMossCushion(fctx, rng, ox + w - 22, ceilY - 4, 24, 7, 5);

      // Lush tropical/woodland jungle ferns framing cave entrance & cliff ledges
      drawRichJungleFern(fctx, ox - 38, baseY + 4, 1.05, -1);
      drawRichJungleFern(fctx, ox + w + 38, baseY + 4, 1.05, 1);
      drawRichJungleFern(fctx, ox - 16, ceilY - 88, 0.85, -1);
      drawRichJungleFern(fctx, ox + w + 18, ceilY - 84, 0.85, 1);

      // --- 4. DRAMATIC WEEPING SAKURA TREE GROWING OUT OF THE MOSSY CLIFF CROWN! ---
      const treeX = midX - 12;
      const treeY = roofY + 22;
      // Gnarled cherry-bark trunk & sweeping weeping boughs overhanging the cave cliff
      drawWoodyRootStrand(fctx, treeX - 10, treeY + 26, treeX - 14, treeY - 6, treeX - 34, treeY - 34, treeX - 68, treeY - 42, 11, 8, 4, '#24130d', '#543222', '#82533b');
      drawWoodyRootStrand(fctx, treeX + 6, treeY + 22, treeX + 16, treeY - 14, treeX + 46, treeY - 38, treeX + 86, treeY - 26, 12, 8.5, 4, '#24130d', '#543222', '#82533b');
      drawWoodyRootStrand(fctx, treeX, treeY + 18, treeX + 4, treeY - 24, treeX - 6, treeY - 52, treeX + 18, treeY - 64, 10, 7, 3.5, '#24130d', '#593524', '#8a5940');

      // Rich layered anime Sakura blossom clouds crowning the cliff!
      drawSakuraCanopyCluster(fctx, rng, treeX - 58, treeY - 42, 48, 28, 18);
      drawSakuraCanopyCluster(fctx, rng, treeX + 74, treeY - 28, 52, 30, 18);
      drawSakuraCanopyCluster(fctx, rng, treeX + 8, treeY - 60, 62, 34, 24);
      // Soft pink Sakura petals scattered naturally on the mossy ledges & ground flanks
      for (let pt = 0; pt < 16; pt++) {
        fctx.fillStyle = pt % 2 === 0 ? '#ffc2da' : '#ffe6f0';
        fctx.beginPath();
        fctx.ellipse(ox - 24 + rng() * (w + 48), roofY + 16 + rng() * (t.roofH * 0.72), 3.4, 1.6, rng() * Math.PI, 0, Math.PI * 2);
        fctx.fill();
      }
    } else {
      // =========================================================================
      // COLOSSAL SACRED SAKURA TREE-ROOT & JUNGLE VINE ARCH (GHIBLI MONOLITH!)
      // =========================================================================

      // --- 1. BACK CANVAS (Deep Shaded Woodland Hollow — BEHIND Kael!) ---
      bctx.save();
      bctx.beginPath();
      traceCaveOpening(bctx, 14);
      const holGrad = bctx.createLinearGradient(0, ceilY - 24, 0, baseY + 10);
      holGrad.addColorStop(0, '#0c160b');
      holGrad.addColorStop(0.5, '#172814');
      holGrad.addColorStop(0.84, '#1e3319');
      holGrad.addColorStop(1, 'rgba(20, 34, 16, 0.0)');
      bctx.fillStyle = holGrad;
      bctx.fill();
      bctx.clip();

      // Warm golden forest sunbeams filtering softly down through the roots
      for (let r = 0; r < 3; r++) {
        const rx = ox + w * (0.22 + r * 0.26);
        const rayG = bctx.createLinearGradient(rx, ceilY - 18, rx + 20, baseY);
        rayG.addColorStop(0, 'rgba(255, 246, 198, 0.18)');
        rayG.addColorStop(1, 'rgba(255, 246, 198, 0)');
        bctx.fillStyle = rayG;
        bctx.beginPath();
        bctx.moveTo(rx - 9, ceilY - 18);
        bctx.lineTo(rx + 12, ceilY - 18);
        bctx.lineTo(rx + 30, baseY + 8);
        bctx.lineTo(rx + 2, baseY + 8);
        bctx.closePath();
        bctx.fill();
      }
      drawWoodyRootStrand(bctx, ox - 6, baseY + 8, ox + w * 0.16, ceilY - 26, ox + w * 0.84, ceilY - 26, ox + w + 6, baseY + 8, 16, 11, 16, '#180f0a', '#2d1c13', '#472d1e');
      drawRichJungleFern(bctx, ox + 26, baseY + 4, 0.75, 1);
      drawRichJungleFern(bctx, ox + w - 26, baseY + 4, 0.75, -1);
      bctx.restore();

      // Background blossom canopy depth
      drawSakuraCanopyCluster(bctx, rng, midX - 78, roofY + 24, 62, 36, 16);
      drawSakuraCanopyCluster(bctx, rng, midX + 78, roofY + 28, 62, 36, 16);

      // --- 2. FRONT CANVAS (MONOLITHIC ANCIENT SAKURA TRUNK + BRAIDED BUTTRESS ARCH!) ---
      function traceTreeArchSilhouette(c) {
        c.beginPath();
        c.moveTo(ox - 58, baseY + 16);
        c.bezierCurveTo(ox - 42, baseY - 38, ox - 24, ceilY - 46, ox - 8, ceilY - 96);
        c.bezierCurveTo(ox + 12, ceilY - 148, midX - 58, roofY + 46, midX - 66, roofY - 10);
        c.lineTo(midX + 66, roofY - 10);
        c.bezierCurveTo(midX + 58, roofY + 46, ox + w - 12, ceilY - 148, ox + w + 8, ceilY - 96);
        c.bezierCurveTo(ox + w + 24, ceilY - 46, ox + w + 42, baseY - 38, ox + w + 58, baseY + 16);
        c.closePath();
      }

      fctx.save();
      traceTreeArchSilhouette(fctx);
      traceCaveOpening(fctx, 0);
      fctx.clip('evenodd');

      const barkGrad = fctx.createLinearGradient(ox - 40, roofY, ox + w + 40, baseY);
      barkGrad.addColorStop(0, '#8f6346');
      barkGrad.addColorStop(0.32, '#66432d');
      barkGrad.addColorStop(0.70, '#3e2518');
      barkGrad.addColorStop(1, '#21120b');
      fctx.fillStyle = barkGrad;
      fctx.fillRect(0, 0, cw, ch);

      // Flowing fibrous bark grain ridges curving organically around the arch!
      for (let g = 0; g < 18; g++) {
        const u = g / 17;
        const bxTop = midX - 62 + u * 124;
        const bxBot = ox - 48 + u * (w + 96);
        fctx.strokeStyle = g % 3 === 0 ? 'rgba(186, 140, 102, 0.24)' : 'rgba(20, 10, 6, 0.52)';
        fctx.lineWidth = g % 3 === 0 ? 2.4 : 2.0;
        fctx.beginPath();
        fctx.moveTo(bxTop, roofY - 8);
        fctx.bezierCurveTo(bxTop + (bxBot - bxTop) * 0.25, roofY + t.roofH * 0.45, bxBot - (bxBot - bxTop) * 0.15, ceilY - 22, bxBot, baseY + 12);
        fctx.stroke();
      }

      // Sculpted dark inner arch bark thickness
      fctx.strokeStyle = 'rgba(18, 10, 6, 0.84)';
      fctx.lineWidth = 16;
      fctx.beginPath();
      traceCaveOpening(fctx, 0);
      fctx.stroke();
      fctx.restore();

      fctx.strokeStyle = 'rgba(24, 13, 8, 0.82)';
      fctx.lineWidth = 2.2;
      traceTreeArchSilhouette(fctx);
      fctx.stroke();

      // Braided foreground roots hugging the arch curve + spiraling jungle lianas!
      drawWoodyRootStrand(fctx, ox - 36, baseY + 12, ox - 16, ceilY - 28, ox + w + 16, ceilY - 28, ox + w + 36, baseY + 12, 16, 12, 16, '#24140d', '#634029', '#9b6c4a');
      drawJungleCreeperOnSurface(fctx, rng, midX - 48, roofY + 10, midX + 34, roofY + 72, midX - 38, ceilY - 58, ox + 10, ceilY + 24, true);
      drawJungleCreeperOnSurface(fctx, rng, midX + 46, roofY + 16, midX - 28, roofY + 84, midX + 44, ceilY - 52, ox + w - 12, ceilY + 22, true);
      drawJungleCreeperOnSurface(fctx, rng, ox + 18, ceilY - 34, midX - 18, ceilY - 12, midX + 26, ceilY - 26, ox + w - 16, ceilY - 8, true);

      drawMossCushion(fctx, rng, ox - 22, baseY - 24, 24, 7, 5);
      drawMossCushion(fctx, rng, ox + w + 22, baseY - 24, 24, 7, 5);
      drawMossCushion(fctx, rng, midX, ceilY - 16, 36, 9, 6);
      drawRichJungleFern(fctx, ox - 42, baseY + 4, 1.1, -1);
      drawRichJungleFern(fctx, ox + w + 42, baseY + 4, 1.1, 1);

      // Colossal lush Sakura + Emerald Jungle Canopy crowning the top of the sacred tree!
      drawSakuraCanopyCluster(fctx, rng, midX - 64, roofY - 12, 62, 34, 22);
      drawSakuraCanopyCluster(fctx, rng, midX + 64, roofY - 8, 64, 34, 22);
      drawSakuraCanopyCluster(fctx, rng, midX, roofY - 34, 78, 38, 28);
    }

    // Rich multi-length live swaying Jungle Vines ("val") & trailing Sakura Blossom Garlands!
    const hangingVines = [];
    const vineCount = t.type === 'rock-cave' ? 11 : 13;
    for (let v = 0; v < vineCount; v++) {
      const u = (v + 0.35) / vineCount;
      const archCurve = Math.sin(u * Math.PI) * 14;
      const isUpperDrop = v % 3 === 0;
      hangingVines.push({
        dx: 14 + u * (w - 28) + (rng() - 0.5) * 10,
        dy: isUpperDrop ? (-38 - rng() * 55) : (-4 - archCurve * 0.5),
        len: isUpperDrop ? (36 + rng() * 34) : (16 + rng() * 18),
        phase: rng() * Math.PI * 2,
        hasFlower: rng() < 0.52,
        thick: isUpperDrop ? 2.2 : 1.7
      });
    }

    const motes = [];
    for (let m = 0; m < 9; m++) {
      motes.push({
        u: 0.12 + rng() * 0.76,
        v: 0.16 + rng() * 0.72,
        r: 1.4 + rng() * 1.5,
        phase: rng() * Math.PI * 2,
        isPetal: m % 3 === 0
      });
    }

    return {
      backCanvas, frontCanvas,
      cw, ch,
      ax: ox,
      ay: baseY,
      hangingVines,
      motes
    };
  }

  // =========================================================================
  // 3. SAKURA OBSTACLE SYSTEM (Decoupled Collision Data + Visual Renderers)
  // =========================================================================
  class SakuraObstacleSystem {
    constructor(ground, riverSystem) {
      this.ground = ground;
      this.riverSystem = riverSystem || null;

      // Strictly separated data layers:
      this.solidColliders = [];   // Solid AABB obstacles (strictly block forward walking; MUST jump!)
      this.oneWayColliders = [];  // Grounded stone pillars & Japanese cedar walkways
      this.crawlTunnels = [];     // Low rock caves & tangled root-vine tunnels (Hold S + A/D to stealth crawl under!)
      this.visualSolids = [];     // Offscreen-baked realistic solid obstacle sprites
      this.visualElevated = [];   // Grounded elevated route specs
      this.backDecor = [];        // Non-collidable dense bushes (drawn behind player)
      this.frontDecor = [];       // Non-collidable scattered stones, broken branches & low debris

      this._buildObstacleData();
      this._buildDecorativeData();
    }

    _isInRiver(x, margin) {
      if (!this.riverSystem) return false;
      const rivers = this.riverSystem.getRivers();
      const m = margin || 0;
      for (let i = 0; i < rivers.length; i++) {
        if (x >= rivers[i].x1 - m && x <= rivers[i].x2 + m) return true;
      }
      return false;
    }

    _buildObstacleData() {
      // 1. Solid obstacles (tight solid collision + offscreen-baked organic anime sprites)
      for (let i = 0; i < SOLID_OBSTACLE_SPECS.length; i++) {
        const s = SOLID_OBSTACLE_SPECS[i];
        const baseY = this.ground.getTerrainY(s.x);
        const halfW = s.w * 0.5;
        const inset = s.type === 'rock-wall' ? 3 : 4; // tight hitbox so player MUST jump!
        const topY = baseY - s.h;

        this.solidColliders.push({
          id: s.id,
          type: s.type,
          x1: s.x - halfW + inset,
          x2: s.x + halfW - inset,
          topY,
          bottomY: baseY + 14
        });

        const vis = {
          ...s,
          baseY,
          topY,
          x1: s.x - halfW,
          x2: s.x + halfW
        };
        vis.sprite = bakeSolidObstacleSprite(vis);
        this.visualSolids.push(vis);
      }

      // 2. Grounded Elevated Routes (Mossy Stone Pillars & Cedar Timber Walkways)
      for (let i = 0; i < ELEVATED_OBSTACLE_SPECS.length; i++) {
        const e = ELEVATED_OBSTACLE_SPECS[i];
        const midX = (e.x1 + e.x2) * 0.5;
        const groundY = this.ground.getTerrainY(midX);
        const topY = Math.round(groundY - e.heightAbove);

        this.oneWayColliders.push({
          id: e.id,
          type: e.type,
          x1: e.x1 + 4,
          x2: e.x2 - 4,
          topY
        });

        this.visualElevated.push({
          ...e,
          topY,
          groundY,
          groundLeftY: this.ground.getTerrainY(e.x1 + 16),
          groundRightY: this.ground.getTerrainY(e.x2 - 16)
        });
      }

      // 3. Ultra-Realistic Towering Crawl-Under Rock Caves & Ancient Tree-Root Hollows (un-jumpable — ONLY crouch-walk S+A/D!)
      for (let i = 0; i < CRAWL_TUNNEL_SPECS.length; i++) {
        const t = CRAWL_TUNNEL_SPECS[i];
        const midX = (t.x1 + t.x2) * 0.5;
        const yL = this.ground.getTerrainY(t.x1 + 8);
        const yM = this.ground.getTerrainY(midX);
        const yR = this.ground.getTerrainY(t.x2 - 8);
        // Anchor visual base to lowest ground edge, and compute ceiling from HIGHEST ground point so crouched Kael NEVER hits the ceiling on gentle slopes!
        const baseY = Math.round(Math.max(yL, yM, yR));
        const highGroundY = Math.min(yL, yM, yR);
        const ceilY = Math.round(highGroundY - t.clearance);
        const roofTopY = Math.round(ceilY - t.roofH);
        const obj = { ...t, baseY, ceilY, roofTopY };
        obj.sprites = bakeCrawlTunnelSprites(obj);
        this.crawlTunnels.push(obj);
      }
    }

    _buildDecorativeData() {
      const rng = makeRng(66109);

      // 1. Dense Bushes (non-collidable, denser in Area 2 Forest Trail & Area 5 Deep Sakura Forest!)
      for (let bx = 120; bx < 15800; bx += (bx >= 10300 && bx <= 13400 ? 150 : 220) + Math.round(rng() * 170)) {
        if (this._isInRiver(bx, 95)) continue;
        if (bx > 14400 && bx < 15300) continue;
        const baseY = this.ground.getTerrainY(bx);
        this.backDecor.push({
          type: 'dense-bush',
          x: bx,
          y: baseY + 4,
          w: 56 + Math.round(rng() * 44),
          h: 34 + Math.round(rng() * 26),
          hasBlossoms: rng() < 0.7,
          seed: Math.floor(rng() * 100000),
          phase: rng() * Math.PI * 2
        });
      }

      // 2. Small Scattered Stones (non-collidable natural trail cobbles)
      for (let sx = 90; sx < 15850; sx += 155 + Math.round(rng() * 165)) {
        if (this._isInRiver(sx, 75)) continue;
        const baseY = this.ground.getTerrainY(sx);
        const count = 2 + Math.floor(rng() * 3);
        const stones = [];
        for (let k = 0; k < count; k++) {
          stones.push({
            dx: (rng() - 0.5) * 38,
            dy: (rng() - 0.3) * 5,
            rx: 4 + rng() * 6.5,
            ry: 2.5 + rng() * 3.8,
            moss: rng() < 0.55
          });
        }
        this.frontDecor.push({
          type: 'scattered-stones',
          x: sx,
          y: baseY + 2,
          stones
        });
      }

      // 3. Broken Branches & Natural Debris (non-collidable)
      for (let dx = 2200; dx < 14100; dx += 260 + Math.round(rng() * 220)) {
        if (this._isInRiver(dx, 85)) continue;
        const baseY = this.ground.getTerrainY(dx);
        this.frontDecor.push({
          type: 'branch-debris',
          x: dx,
          y: baseY + 3,
          len: 28 + rng() * 34,
          flip: rng() < 0.5 ? -1 : 1,
          hasLeaves: rng() < 0.65,
          seed: Math.floor(rng() * 100000)
        });
      }
    }

    /**
     * Returns highest walkable obstacle/platform surface Y at world x for actorFeetY.
     * STRICT RULE: Solid ground obstacles ONLY support the player when landing from ABOVE
     * (actorFeetY <= c.topY + 14) so the player can NEVER auto-step over them by holding Forward!
     */
    getSupportY(x, actorFeetY) {
      let bestY = null;

      // 1. Standable tops of solid obstacles (only when jumping onto them from above!)
      if (actorFeetY !== undefined && actorFeetY !== null) {
        for (let i = 0; i < this.solidColliders.length; i++) {
          const c = this.solidColliders[i];
          if (x >= c.x1 + 2 && x <= c.x2 - 2) {
            if (actorFeetY <= c.topY + 14) {
              if (bestY === null || c.topY < bestY) bestY = c.topY;
            }
          }
        }
      }

      // 2. Grounded One-Way Stone Pillars & Cedar Timber Walkways
      if (actorFeetY !== undefined && actorFeetY !== null) {
        for (let i = 0; i < this.oneWayColliders.length; i++) {
          const p = this.oneWayColliders[i];
          if (x >= p.x1 && x <= p.x2) {
            if (actorFeetY <= p.topY + 20) {
              if (bestY === null || p.topY < bestY) bestY = p.topY;
            }
          }
        }
      }

      // (Towering Rock Caves & Ancient Root Hollows are intentionally NOT walkable/jumpable on top — MUST crouch-walk S+A/D underneath!)
      return bestY;
    }

    /**
     * Returns true when Kael is horizontally inside a towering rock cave / root-vine tunnel
     * (keeps him safely auto-crouched until his body clears the far exit!).
     */
    isUnderLowCeiling(player) {
      if (!player) return false;
      const px1 = player.x;
      const px2 = player.x + player.w;
      const feetY = player.y + player.h;
      for (let i = 0; i < this.crawlTunnels.length; i++) {
        const t = this.crawlTunnels[i];
        if (px2 > t.x1 + 2 && px1 < t.x2 - 2) {
          if (feetY >= t.ceilY + 12) {
            return true;
          }
        }
      }
      return false;
    }

    /**
     * Strictly blocks horizontal forward/backward walking into every solid obstacle.
     * The player MUST jump to climb onto or clear rocks, fallen logs, gnarled roots & cliff bluffs!
     */
    resolveSolidCollisions(player) {
      const px1 = player.x;
      const px2 = player.x + player.w;
      const feetY = player.y + player.h;
      const headY = player.y;

      for (let i = 0; i < this.solidColliders.length; i++) {
        const c = this.solidColliders[i];
        if (px2 <= c.x1 || px1 >= c.x2) continue;
        // If player's feet are clearly below the top surface, block horizontally!
        if (headY >= c.bottomY || feetY <= c.topY + 10) continue;

        const pMid = (px1 + px2) * 0.5;
        const cMid = (c.x1 + c.x2) * 0.5;
        if (pMid < cMid) {
          player.x = c.x1 - player.w;
          if (player.vx > 0) player.vx = 0;
        } else {
          player.x = c.x2;
          if (player.vx < 0) player.vx = 0;
        }
      }

      // Towering Rock Cave & Ancient Tree-Root Hollow Collisions:
      // Un-jumpable 280px+ monolith wall — standing OR jumping Kael is ALWAYS blocked; ONLY crouch-walking (S + A/D) passes underneath!
      const px1Now = player.x;
      const px2Now = player.x + player.w;
      for (let i = 0; i < this.crawlTunnels.length; i++) {
        const t = this.crawlTunnels[i];
        if (px2Now <= t.x1 + 4 || px1Now >= t.x2 - 4) continue;
        // Grounded crouched Kael glides smoothly right through the low archway — NEVER blocked on slopes!
        if (player.isCrouching && feetY >= t.ceilY + 24) continue;

        const pMid = (px1Now + px2Now) * 0.5;
        const tMid = (t.x1 + t.x2) * 0.5;
        if (pMid < tMid) {
          player.x = t.x1 + 4 - player.w;
          if (player.vx > 0) player.vx = 0;
        } else {
          player.x = t.x2 - 4;
          if (player.vx < 0) player.vx = 0;
        }
      }
    }

    // =========================================================================
    // 4. BACKGROUND DECOR LAYER (Dense Bushes behind obstacles & player)
    // =========================================================================
    renderBack(ctx, camX, logicalW, time) {
      for (let i = 0; i < this.backDecor.length; i++) {
        const d = this.backDecor[i];
        const sx = d.x - camX;
        if (sx + d.w < -40 || sx - d.w > logicalW + 40) continue;
        this._drawDenseBush(ctx, d, sx, time);
      }
    }

    // =========================================================================
    // 5. MAIN OBSTACLES & GROUNDED ELEVATED ROUTES LAYER
    // =========================================================================
    renderObstacles(ctx, camX, logicalW, time) {
      // 1. Grounded Elevated Stone Pillars & Japanese Timber Walkways (drawn first so solid trail rocks sit cleanly in front)
      for (let i = 0; i < this.visualElevated.length; i++) {
        const e = this.visualElevated[i];
        const sx1 = e.x1 - camX;
        const sx2 = e.x2 - camX;
        if (sx2 < -60 || sx1 > logicalW + 60) continue;

        if (e.type === 'rock-platform') this._drawGroundedRockPillar(ctx, e, sx1, sx2, time);
        else this._drawGroundedTimberWalkway(ctx, e, sx1, sx2, time);
      }

      // 2. Offscreen-baked realistic solid ground obstacles (1 drawImage per visible obstacle!)
      for (let i = 0; i < this.visualSolids.length; i++) {
        const o = this.visualSolids[i];
        const sx = o.x - camX;
        if (sx + o.w < -60 || sx - o.w > logicalW + 60) continue;
        const sp = o.sprite;
        ctx.drawImage(sp.canvas, Math.floor(sx - sp.ax), Math.floor(o.baseY + 4 - sp.ay), sp.cw, sp.ch);
      }

      // 3. Crawl-Tunnel BACK Layer (Deep Rock Cave Interiors & Shaded Tree-Root Hollows BEHIND Kael!)
      for (let i = 0; i < this.crawlTunnels.length; i++) {
        const t = this.crawlTunnels[i];
        const sx1 = t.x1 - camX;
        const sx2 = t.x2 - camX;
        if (sx2 < -140 || sx1 > logicalW + 140) continue;
        const sp = t.sprites;
        ctx.drawImage(sp.backCanvas, Math.floor(sx1 - sp.ax), Math.floor(t.baseY - sp.ay), sp.cw, sp.ch);
      }
    }

    // =========================================================================
    // 6. FOREGROUND LAYER (Overhanging Cave Roofs, Swaying Vines & Low Debris — IN FRONT OF Kael!)
    // =========================================================================
    renderFront(ctx, camX, logicalW, time) {
      const now = time || 0;

      // 1. Crawl-Tunnel FRONT Layer (Overhanging Mossy Rock Roofs, Braided Roots & Live Swaying Hanging Vines!)
      for (let i = 0; i < this.crawlTunnels.length; i++) {
        const t = this.crawlTunnels[i];
        const sx1 = t.x1 - camX;
        const sx2 = t.x2 - camX;
        if (sx2 < -140 || sx1 > logicalW + 140) continue;
        const sp = t.sprites;
        ctx.drawImage(sp.frontCanvas, Math.floor(sx1 - sp.ax), Math.floor(t.baseY - sp.ay), sp.cw, sp.ch);

        // Live wind-swaying Jungle Vines ("val") & trailing Sakura Blossom Garlands draping from ledges & cave lip!
        ctx.save();
        ctx.lineCap = 'round';
        for (let v = 0; v < sp.hangingVines.length; v++) {
          const vn = sp.hangingVines[v];
          const vx = sx1 + vn.dx;
          const vy = t.ceilY + (vn.dy || -3);
          const sway = Math.sin(now * 1.9 + vn.phase) * (vn.len * 0.16);
          ctx.strokeStyle = '#1e4a1c';
          ctx.lineWidth = (vn.thick || 1.8) + 0.8;
          ctx.beginPath();
          ctx.moveTo(vx, vy);
          ctx.quadraticCurveTo(vx + sway * 0.45, vy + vn.len * 0.55, vx + sway, vy + vn.len);
          ctx.stroke();

          ctx.strokeStyle = '#4f9938';
          ctx.lineWidth = (vn.thick || 1.8) * 0.6;
          ctx.beginPath();
          ctx.moveTo(vx, vy);
          ctx.quadraticCurveTo(vx + sway * 0.45, vy + vn.len * 0.55, vx + sway, vy + vn.len);
          ctx.stroke();

          const leafCount = Math.max(3, Math.floor(vn.len / 7));
          for (let li = 1; li <= leafCount; li++) {
            const lf = li / (leafCount + 0.3);
            const lx = vx + sway * lf * lf;
            const ly = vy + vn.len * lf;
            const side = li % 2 === 0 ? 1 : -1;
            ctx.fillStyle = li % 3 === 0 ? '#8be05c' : '#429433';
            ctx.beginPath();
            ctx.ellipse(lx + side * 3.2, ly, 3.8, 1.8, side * 0.55, 0, Math.PI * 2);
            ctx.fill();
            if (vn.hasFlower && li % 3 === 1) {
              ctx.fillStyle = li === leafCount ? '#ffe6f0' : '#ffb8d4';
              ctx.beginPath();
              ctx.arc(lx - side * 2.5, ly + 1.5, 2.7, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          if (vn.hasFlower) {
            ctx.fillStyle = '#ffc6de';
            ctx.beginPath();
            ctx.arc(vx + sway, vy + vn.len, 3.0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Soft drifting Sakura petals & glowing emerald-gold jungle fireflies around the cave mouth
        for (let m = 0; m < sp.motes.length; m++) {
          const mt = sp.motes[m];
          const mx = sx1 + mt.u * (t.x2 - t.x1) + Math.sin(now * 0.9 + mt.phase) * 10;
          const my = t.ceilY + mt.v * t.clearance + Math.cos(now * 1.1 + mt.phase) * 5;
          const glow = 0.30 + 0.35 * Math.sin(now * 2.4 + mt.phase);
          if (mt.isPetal) {
            ctx.fillStyle = `rgba(255, 198, 222, ${(glow + 0.25).toFixed(2)})`;
            ctx.beginPath();
            ctx.ellipse(mx, my, 3.0, 1.5, now + mt.phase, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = t.type === 'rock-cave'
              ? `rgba(175, 250, 200, ${glow.toFixed(2)})`
              : `rgba(255, 244, 178, ${glow.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(mx, my, mt.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 2. Scattered trail stones & broken branches
      for (let i = 0; i < this.frontDecor.length; i++) {
        const d = this.frontDecor[i];
        const sx = d.x - camX;
        if (sx < -60 || sx > logicalW + 60) continue;

        if (d.type === 'scattered-stones') this._drawScatteredStones(ctx, d, sx);
        else if (d.type === 'branch-debris') this._drawBranchDebris(ctx, d, sx);
      }
    }

    // -------------------------------------------------------------------------
    // GROUNDED REALISTIC ELEVATED STRUCTURES (ZERO FLOATING PLATFORMS!)
    // -------------------------------------------------------------------------
    _drawGroundedRockPillar(ctx, e, sx1, sx2, time) {
      const w = sx2 - sx1;
      const mid = (sx1 + sx2) * 0.5;
      const topY = e.topY;
      const botY = e.groundY + 10;
      const v = e.variant % 2;

      // Ground ambient shadow at pillar base
      ctx.fillStyle = 'rgba(14, 20, 12, 0.36)';
      ctx.beginPath();
      ctx.ellipse(mid + 3, e.groundY + 4, w * 0.48, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Natural grounded granite stone column / stepped crag rising solidly from the earth!
      const colTopW = w * (v === 0 ? 0.56 : 0.46);
      const colBotW = w * (v === 0 ? 0.74 : 0.64);
      ctx.fillStyle = v === 0 ? '#57534c' : '#4f4c46';
      ctx.beginPath();
      ctx.moveTo(mid - colBotW * 0.5, botY);
      ctx.lineTo(mid - colTopW * 0.54, topY + (botY - topY) * 0.48);
      ctx.lineTo(mid - colTopW * 0.5, topY + 14);
      ctx.lineTo(mid + colTopW * 0.5, topY + 14);
      ctx.lineTo(mid + colTopW * 0.56, topY + (botY - topY) * 0.54);
      ctx.lineTo(mid + colBotW * 0.5, botY);
      ctx.closePath();
      ctx.fill();

      // Sunlit left stone face & dark right shaded face on column
      ctx.fillStyle = 'rgba(176, 170, 158, 0.30)';
      ctx.beginPath();
      ctx.moveTo(mid - colBotW * 0.46, botY - 2);
      ctx.lineTo(mid - colTopW * 0.46, topY + 14);
      ctx.lineTo(mid - colTopW * 0.06, topY + 14);
      ctx.lineTo(mid - colBotW * 0.12, botY - 2);
      ctx.closePath();
      ctx.fill();

      // Horizontal stone strata joints on the pillar
      ctx.strokeStyle = 'rgba(24, 20, 16, 0.58)';
      ctx.lineWidth = 1.6;
      const tiers = 3;
      for (let t = 1; t < tiers; t++) {
        const ty = topY + 16 + ((botY - topY - 18) * t) / tiers;
        ctx.beginPath();
        ctx.moveTo(mid - colTopW * 0.52, ty);
        ctx.lineTo(mid + colTopW * 0.52, ty + (t % 2 === 0 ? -2 : 3));
        ctx.stroke();
      }

      // Sculpted overhanging granite capstone ledge (walkable top)
      ctx.fillStyle = '#7c776e';
      ctx.beginPath();
      ctx.moveTo(sx1 - 2, topY + 5);
      ctx.lineTo(sx1 + 6, topY);
      ctx.lineTo(sx2 - 6, topY);
      ctx.lineTo(sx2 + 2, topY + 6);
      ctx.lineTo(sx2 - 10, topY + 18);
      ctx.lineTo(sx1 + 10, topY + 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(28, 22, 18, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Lush moss & grass cap on top of the stone pillar
      ctx.fillStyle = '#478f38';
      ctx.beginPath();
      ctx.moveTo(sx1 - 2, topY + 3);
      ctx.quadraticCurveTo(mid, topY - 3, sx2 + 2, topY + 3);
      ctx.lineTo(sx2 - 4, topY + 10);
      ctx.quadraticCurveTo(mid, topY + 13, sx1 + 4, topY + 10);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#8ad15e';
      ctx.beginPath();
      ctx.moveTo(sx1 + 2, topY + 1);
      ctx.quadraticCurveTo(mid, topY - 3, sx2 - 2, topY + 1);
      ctx.quadraticCurveTo(mid, topY + 5, sx1 + 2, topY + 1);
      ctx.closePath();
      ctx.fill();

      // Swaying grass & tiny sakura petal
      const sw = Math.sin(time * 2.4 + e.x1 * 0.02) * 3;
      ctx.strokeStyle = '#a5e874';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mid - 16, topY);
      ctx.quadraticCurveTo(mid - 16 + sw * 0.5, topY - 5, mid - 16 + sw, topY - 9);
      ctx.moveTo(mid + 18, topY);
      ctx.quadraticCurveTo(mid + 18 + sw * 0.5, topY - 4, mid + 18 + sw, topY - 8);
      ctx.stroke();

      // Grounding fern tufts at pillar base
      drawFernTuft(ctx, mid - colBotW * 0.48, e.groundY + 3, 0.85, 1);
      drawFernTuft(ctx, mid + colBotW * 0.48, e.groundY + 3, 0.80, -1);
    }

    _drawGroundedTimberWalkway(ctx, e, sx1, sx2, time) {
      // Traditional Japanese Mountain Timber Walkway (Kakehashi) — 100% grounded into earth!
      const w = sx2 - sx1;
      const topY = e.topY;
      const v = e.variant % 2;

      // 1. Vertical cedar support stilts / angled trestle posts anchored all the way into terrain below
      const postCount = w > 260 ? 4 : 3;
      const posts = [];
      for (let i = 0; i < postCount; i++) {
        const u = 0.08 + (i / (postCount - 1)) * 0.84;
        const wx = e.x1 + w * u;
        const px = sx1 + w * u;
        const footY = this.ground.getTerrainY(wx) + 6;
        posts.push({ px, footY });
      }

      // Diagonal wooden X-bracing / angled knee braces between timber stilts
      ctx.strokeStyle = v === 0 ? '#422818' : '#4a3520';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < posts.length - 1; i++) {
        const a = posts[i];
        const b = posts[i + 1];
        const braceBot = Math.min(a.footY - 10, b.footY - 10, topY + 66);
        if (v === 0) {
          // Cross-braced mountain cedar scaffold
          ctx.beginPath();
          ctx.moveTo(a.px, topY + 12);
          ctx.lineTo(b.px, braceBot);
          ctx.moveTo(b.px, topY + 12);
          ctx.lineTo(a.px, braceBot);
          ctx.stroke();
        } else {
          // Rustic diagonal knee-struts
          ctx.beginPath();
          ctx.moveTo(a.px, topY + 34);
          ctx.lineTo(a.px + 24, topY + 10);
          ctx.moveTo(b.px, topY + 34);
          ctx.lineTo(b.px - 24, topY + 10);
          ctx.stroke();
        }
      }

      // Vertical cedar timber posts + mossy stone base footings embedded in the ground
      for (let i = 0; i < posts.length; i++) {
        const { px, footY } = posts[i];
        const postH = Math.max(24, footY - (topY + 8));

        ctx.fillStyle = v === 0 ? '#5c3b24' : '#6b4e30';
        ctx.fillRect(px - 5, topY + 8, 10, postH);
        ctx.fillStyle = '#362013';
        ctx.fillRect(px + 1.5, topY + 8, 3.5, postH);
        ctx.fillStyle = '#875c3d';
        ctx.fillRect(px - 4, topY + 8, 2, postH);

        // Traditional hemp rope lashing collar under the deck beam
        ctx.fillStyle = '#b5986a';
        ctx.fillRect(px - 6.5, topY + 12, 13, 4);

        // Mossy granite footing stone planted into soil
        ctx.fillStyle = '#5c5852';
        ctx.beginPath();
        ctx.moveTo(px - 11, footY + 2);
        ctx.lineTo(px - 7, footY - 8);
        ctx.lineTo(px + 7, footY - 8);
        ctx.lineTo(px + 11, footY + 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#52943e';
        ctx.beginPath();
        ctx.ellipse(px - 1, footY - 8, 6, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Main horizontal cedar stringer beam + individually jointed weathered timber deck planks
      ctx.fillStyle = '#3f2616';
      ctx.fillRect(sx1 + 4, topY + 7, w - 8, 7);

      ctx.fillStyle = v === 0 ? '#7a4e30' : '#85623d';
      ctx.fillRect(sx1, topY, w, 8);
      ctx.fillStyle = '#a8784e';
      ctx.fillRect(sx1, topY, w, 2.5);

      // Individual plank joints & subtle nail heads
      ctx.strokeStyle = 'rgba(32, 18, 10, 0.58)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let lx = 18; lx < w - 12; lx += 22) {
        ctx.moveTo(sx1 + lx, topY);
        ctx.lineTo(sx1 + lx, topY + 8);
      }
      ctx.stroke();

      // Subtle back timber safety rail posts & weathered moss tufts + fallen sakura petals
      ctx.fillStyle = '#4e913c';
      for (let lx = 26; lx < w - 26; lx += 72) {
        ctx.beginPath();
        ctx.ellipse(sx1 + lx, topY + 1.5, 11, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffc4da';
      for (let lx = 38; lx < w - 20; lx += 54) {
        ctx.beginPath();
        ctx.ellipse(sx1 + lx, topY - 0.5, 3, 1.4, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crisp dark ink border on deck
      ctx.strokeStyle = '#24160e';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx1, topY, w, 8);
    }

    _drawDenseBush(ctx, d, sx, time) {
      const hw = d.w * 0.5;
      const h = d.h;
      const by = d.y;
      const sway = Math.sin(time * 1.8 + d.phase) * 2.5;

      ctx.fillStyle = 'rgba(14, 24, 12, 0.34)';
      ctx.beginPath();
      ctx.ellipse(sx, by + 2, hw + 4, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#235221';
      ctx.beginPath();
      ctx.arc(sx - hw * 0.45 + sway * 0.3, by - h * 0.36, h * 0.46, 0, Math.PI * 2);
      ctx.arc(sx + hw * 0.45 + sway * 0.3, by - h * 0.34, h * 0.44, 0, Math.PI * 2);
      ctx.arc(sx + sway * 0.5, by - h * 0.56, h * 0.56, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#478f38';
      ctx.beginPath();
      ctx.arc(sx - hw * 0.36 + sway * 0.5, by - h * 0.48, h * 0.38, 0, Math.PI * 2);
      ctx.arc(sx + hw * 0.34 + sway * 0.5, by - h * 0.46, h * 0.36, 0, Math.PI * 2);
      ctx.arc(sx + sway * 0.7, by - h * 0.66, h * 0.44, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#8ad15e';
      ctx.beginPath();
      ctx.arc(sx - hw * 0.24 + sway * 0.8, by - h * 0.64, h * 0.24, 0, Math.PI * 2);
      ctx.arc(sx + hw * 0.14 + sway * 0.8, by - h * 0.74, h * 0.22, 0, Math.PI * 2);
      ctx.fill();

      if (d.hasBlossoms) {
        ctx.fillStyle = '#ffb8d0';
        ctx.beginPath();
        ctx.arc(sx - hw * 0.28 + sway * 0.7, by - h * 0.58, 3.6, 0, Math.PI * 2);
        ctx.arc(sx + hw * 0.22 + sway * 0.7, by - h * 0.52, 3.2, 0, Math.PI * 2);
        ctx.arc(sx + sway * 0.8, by - h * 0.76, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawScatteredStones(ctx, d, sx) {
      for (let i = 0; i < d.stones.length; i++) {
        const st = d.stones[i];
        const px = sx + st.dx;
        const py = d.y + st.dy;
        ctx.fillStyle = 'rgba(18, 24, 14, 0.34)';
        ctx.beginPath();
        ctx.ellipse(px + 1, py + 1.8, st.rx + 1.2, st.ry * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#858077';
        ctx.beginPath();
        ctx.ellipse(px, py, st.rx, st.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#c4beb2';
        ctx.beginPath();
        ctx.ellipse(px - st.rx * 0.18, py - st.ry * 0.25, st.rx * 0.5, st.ry * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();

        if (st.moss) {
          ctx.fillStyle = '#63a845';
          ctx.beginPath();
          ctx.ellipse(px - st.rx * 0.35, py - st.ry * 0.1, st.rx * 0.38, st.ry * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    _drawBranchDebris(ctx, d, sx) {
      const f = d.flip;
      const y = d.y;
      const len = d.len;

      ctx.strokeStyle = 'rgba(18, 16, 12, 0.32)';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - len * 0.5 * f, y + 2);
      ctx.lineTo(sx + len * 0.5 * f, y);
      ctx.stroke();

      ctx.strokeStyle = '#5a3a22';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(sx - len * 0.5 * f, y);
      ctx.lineTo(sx + len * 0.5 * f, y - 3);
      ctx.stroke();

      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(sx + len * 0.08 * f, y - 1.5);
      ctx.lineTo(sx + len * 0.32 * f, y - 10);
      ctx.stroke();

      if (d.hasLeaves) {
        ctx.fillStyle = '#ffc0d6';
        ctx.beginPath();
        ctx.ellipse(sx + len * 0.34 * f, y - 10, 3.2, 1.6, 0.3, 0, Math.PI * 2);
        ctx.ellipse(sx - len * 0.2 * f, y + 1, 2.8, 1.4, -0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  window.SakuraObstacleSystem = SakuraObstacleSystem;
})();
