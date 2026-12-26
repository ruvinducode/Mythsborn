(function () {
  'use strict';

  /**
   * Sakura World — White Pigeon Messenger, Independent High-Sky Guide & Timed Rescue Mission
   * ----------------------------------------------------------------------------------------
   * - Uses the user's EXACT canonical White Pigeon from
   *   white_pigeon_ultra_realistic_2d_flight_studio.html verbatim (no glow/magic,
   *   no extra ribbon, full unclipped 220x220 wingtip padding!).
   * - Pre-baked into 32 silky-smooth frames per wingbeat cycle (cruise, glide, fast,
   *   takeoff) for continuous 100-120 FPS fluid avian wing motion at ~0.03ms/frame!
   * - Flies high in the open sky and ALWAYS moves forward independently; if Kael stops
   *   or falls behind, it hovers right at the right edge of the visible screen (or upper
   *   edge inside Sakura Attalaya) glancing back until Kael catches up!
   */

  const CONTOUR = '#3a1419';       // Rich deep maroon-charcoal contour for crimson macaw plumage
  const CONTOUR_SOFT = '#6e242c';  // Soft inner feather linework
  const FRAMES_PER_CYCLE = 32;     // Ultra-smooth continuous wingbeat at 60/100/120 FPS!
  const SPRITE_SIZE = 168;         // Generous padding so long flowing macaw tail & full blue wings NEVER clip!
  const SPRITE_DPR = 2;            // 2x Retina supersampled sprite bake (razor-sharp on HiDPI displays, 0 FPS cost!)
  const SPRITE_SCALE = 0.165;      // Compact natural Macaw proportion relative to Kael & Elara!

  const MISSION_DURATION_SEC = 210; // 3:30 reasonable countdown across 9 areas + 8 bandits
  const ATTALAYA_X1 = 15650;
  const ATTALAYA_X2 = 16440;
  const ATTALAYA_MID_X = 16030;
  const BANDIT_BRIDGE_X = 17860;
  const ELARA_TREE_X = 20756;

  const INTRO_LINES = [
    {
      speaker: 'KIKI',
      badge: 'bi-feather',
      isKael: false,
      text: "Squawk—! Kael! Please hurry! Mountain bandits captured Mira and tied her to the Ancient Sakura Tree past Bandit Bridge!"
    },
    {
      speaker: 'KAEL',
      badge: 'bi-person-fill',
      isKael: true,
      text: "Mira?! Hold on—I'm coming right now! Lead the fastest way there, Kiki!"
    },
    {
      speaker: 'KIKI',
      badge: 'bi-feather',
      isKael: false,
      text: "Follow me quickly! Climb the Ancient Sakura Attalaya, defeat the bandits at Bandit Bridge, and free Mira before time runs out! (Hold Shift to run!)"
    }
  ];

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // =========================================================================
  // 1. EXACT CANONICAL WHITE PIGEON RENDERER (from white_pigeon_ultra_realistic_2d_flight_studio.html)
  // =========================================================================
  function evaluateKinematics(mode, phase) {
    const tau = Math.PI * 2;
    const a = phase * tau;

    // Default Cruise Flight kinematics (figure-8 wingbeat)
    let wingAngle = Math.sin(a) * 1.12;
    let wingSweep = Math.cos(a) * 0.24;
    let wristFold = Math.max(0, -Math.cos(a)) * 0.58;
    let tipFlex = Math.sin(a - 0.55) * 0.42;
    let bodyPitch = 0.04 + Math.cos(a) * 0.045;
    let bodyBob = -Math.sin(a - 0.6) * 13;
    let tailSpread = 0.28 + Math.max(0, Math.sin(a)) * 0.12;
    let tailPitch = 0.08 - Math.cos(a) * 0.06;
    let feetExtend = 0.0;

    if (mode === 'glide') {
      const g = Math.sin(a);
      wingAngle = -0.18 + g * 0.08;
      wingSweep = 0.08 + Math.cos(a) * 0.04;
      wristFold = 0.05;
      tipFlex = 0.22 + g * 0.05;
      bodyPitch = -0.02 + g * 0.03;
      bodyBob = g * 10;
      tailSpread = 0.72 + g * 0.08;
      tailPitch = 0.14;
      feetExtend = 0.0;
    } else if (mode === 'fast') {
      wingAngle = Math.sin(a) * 1.24;
      wingSweep = Math.cos(a) * 0.30;
      wristFold = Math.max(0, -Math.cos(a)) * 0.68;
      tipFlex = Math.sin(a - 0.5) * 0.52;
      bodyPitch = 0.14 + Math.cos(a) * 0.06;
      bodyBob = -Math.sin(a - 0.55) * 16;
      tailSpread = 0.18;
      tailPitch = 0.02 - Math.cos(a) * 0.08;
      feetExtend = 0.0;
    } else if (mode === 'takeoff') {
      wingAngle = Math.sin(a) * 1.32;
      wingSweep = Math.cos(a) * 0.34;
      wristFold = Math.max(0, -Math.cos(a)) * 0.72;
      tipFlex = Math.sin(a - 0.45) * 0.55;
      bodyPitch = -0.26 + Math.cos(a) * 0.07;
      bodyBob = -Math.sin(a - 0.5) * 15;
      tailSpread = 0.82 + Math.max(0, Math.sin(a)) * 0.14;
      tailPitch = 0.28;
      feetExtend = 0.0; // Legs neatly tucked up against belly during flight & hovering!
    }

    return { wingAngle, wingSweep, wristFold, tipFlex, bodyPitch, bodyBob, tailSpread, tailPitch, feetExtend };
  }

  function drawFeather(ctx, len, wid, fillGrad, strokeCol, isPrimary) {
    ctx.beginPath();
    ctx.moveTo(0, -wid * 0.34);
    ctx.bezierCurveTo(len * 0.35, -wid * 0.58, len * 0.78, -wid * 0.46, len, -wid * 0.05);
    ctx.quadraticCurveTo(len * 1.03, 0, len, wid * 0.12);
    ctx.bezierCurveTo(len * 0.75, wid * 0.52, len * 0.32, wid * 0.50, 0, wid * 0.32);
    ctx.closePath();
    ctx.fillStyle = fillGrad;
    ctx.fill();
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = isPrimary ? 1.15 : 0.95;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.quadraticCurveTo(len * 0.5, -wid * 0.05, len * 0.94, 0);
    ctx.strokeStyle = isPrimary ? 'rgba(130, 142, 160, 0.38)' : 'rgba(130, 142, 160, 0.25)';
    ctx.lineWidth = 0.85;
    ctx.stroke();
  }

  function drawWing(ctx, k, isFar) {
    ctx.save();
    const baseX = isFar ? 18 : 6;
    const baseY = isFar ? -18 : -10;
    const depthScale = isFar ? 0.90 : 1.0;
    const flap = k.wingAngle + (isFar ? -0.14 : 0);
    const sweep = k.wingSweep + (isFar ? 0.08 : 0);
    const fold = k.wristFold;
    const flex = k.tipFlex;
    const spanScale = 0.78 + 0.22 * Math.cos(flap * 0.75);

    ctx.translate(baseX, baseY);
    ctx.scale(depthScale, depthScale);
    ctx.rotate(-Math.PI * 0.46 + flap * 0.92 + sweep * 0.55);

    // Exact Green-Winged Macaw 3-band wing palette from user's photo:
    // Crimson shoulder -> Vibrant Lime-Emerald middle band -> Electric Turquoise-to-Royal Blue flight feathers!
    const pal = isFar
      ? {
          blueTip: '#0a3a82', blueMid: '#1268c4', blueBase: '#1ea0e0',
          greenBright: '#54bd38', greenMid: '#2f9438',
          redLit: '#c91824', redDark: '#8a0c16',
          stroke: '#2e1016', blueStroke: '#0c2c5c'
        }
      : {
          blueTip: '#0d4ca6', blueMid: '#1888e8', blueBase: '#2ec8ff',
          greenBright: '#9ef048', greenMid: '#48c43c',
          redLit: '#f22430', redDark: '#ba101c',
          stroke: CONTOUR, blueStroke: '#0e366e'
        };

    // 1. Secondary Flight Feathers (Lime-Green inner base transitioning cleanly into Electric Turquoise-Blue!)
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      ctx.save();
      ctx.translate(-8 - t * 26, 12 + t * 18);
      ctx.rotate(0.45 + t * 0.36 - fold * 0.22);
      const len = (80 - t * 18) * spanScale;
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, pal.greenMid);
      g.addColorStop(0.28, pal.blueBase);
      g.addColorStop(0.70, pal.blueMid);
      g.addColorStop(1, pal.blueTip);
      drawFeather(ctx, len, 19.5 - t * 2, g, pal.blueStroke, false);
      ctx.restore();
    }

    // 2. Articulated Wrist & Hand carrying 8 Long Electric-Blue Primary Flight Feathers!
    ctx.save();
    ctx.translate(52 * spanScale, -4 + fold * 14);
    ctx.rotate(-0.18 + fold * 0.62 - flex * 0.32);
    for (let i = 7; i >= 0; i--) {
      const t = i / 7;
      ctx.save();
      const fanSpread = -0.34 + t * 0.72 + (1 - fold) * 0.14;
      const tipBend = flex * (0.25 + t * 0.65);
      ctx.translate(-12 + t * 16, 4 - t * 7);
      ctx.rotate(fanSpread - tipBend * 0.35);
      const len = (94 + Math.sin(t * Math.PI * 0.85) * 44) * spanScale;
      const wid = 17.5 - t * 4.0;
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, i < 3 ? pal.greenBright : pal.blueBase);
      g.addColorStop(0.32, pal.blueBase);
      g.addColorStop(0.72, pal.blueMid);
      g.addColorStop(1, pal.blueTip);
      drawFeather(ctx, len, wid, g, pal.blueStroke, true);
      ctx.restore();
    }
    ctx.restore();

    // 3. Lower Covert Row — Iconic Vibrant LIME-EMERALD GREEN Band right above the blue feathers!
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      ctx.save();
      ctx.translate(-4 + t * 46 * spanScale, 10 - t * 6);
      ctx.rotate(0.26 + t * 0.12 - fold * 0.12);
      const len = (46 - t * 6) * spanScale;
      const gg = ctx.createLinearGradient(0, 0, len, 0);
      gg.addColorStop(0, pal.greenBright);
      gg.addColorStop(0.65, pal.greenMid);
      gg.addColorStop(1, pal.blueBase);
      drawFeather(ctx, len, 16.5, gg, '#1e5c2c', false);
      ctx.restore();
    }

    // 4. Upper Covert Row — Rich Crimson-Scarlet Feathers overlapping the green band!
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      ctx.save();
      ctx.translate(-3 + t * 44 * spanScale, 1 - t * 6);
      ctx.rotate(0.28 + t * 0.12 - fold * 0.12);
      const len = (44 - t * 7) * spanScale;
      const rg = ctx.createLinearGradient(0, 0, len, 0);
      rg.addColorStop(0, pal.redLit);
      rg.addColorStop(0.78, pal.redDark);
      rg.addColorStop(1, pal.greenBright);
      drawFeather(ctx, len, 17, rg, pal.stroke, false);
      ctx.restore();
    }

    // 5. Sculpted Crimson-Scarlet Macaw Wing Shoulder & Alula
    ctx.beginPath();
    ctx.moveTo(-16, 12);
    ctx.bezierCurveTo(6, -13, 42 * spanScale, -16, 62 * spanScale, -4);
    ctx.bezierCurveTo(44 * spanScale, 12, 12, 20, -16, 12);
    ctx.closePath();
    const shGrad = ctx.createLinearGradient(0, -15, 0, 18);
    shGrad.addColorStop(0, isFar ? '#d41c28' : '#ff333e');
    shGrad.addColorStop(0.55, pal.redLit);
    shGrad.addColorStop(1, pal.redDark);
    ctx.fillStyle = shGrad;
    ctx.fill();
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Sunlit crimson feather rim along leading edge
    if (!isFar) {
      ctx.beginPath();
      ctx.moveTo(-5, 3);
      ctx.quadraticCurveTo(22 * spanScale, -13, 50 * spanScale, -6);
      ctx.strokeStyle = 'rgba(255, 168, 158, 0.58)';
      ctx.lineWidth = 1.8;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(44 * spanScale, -8);
    ctx.rotate(-0.22 + fold * 0.25);
    drawFeather(ctx, 25 * spanScale, 8, pal.redLit, pal.stroke, false);
    ctx.restore();

    ctx.restore();
  }

  function drawTail(ctx, k) {
    // Iconic Long, Flowing Tapered Green-Winged Macaw Tail Streamers (Crimson-Red & Electric Turquoise-Blue!)
    ctx.save();
    ctx.translate(-56, 9);
    ctx.rotate(k.tailPitch);
    const spread = 0.16 + k.tailSpread * 0.42;
    const count = 7;
    for (let i = 0; i < count; i++) {
      const u = (i / (count - 1)) * 2 - 1; // -1..+1
      ctx.save();
      ctx.rotate(Math.PI + u * spread * 0.45);
      // Long graceful graduated macaw central tail plumes (longest in center, tapering smoothly outward!)
      const len = 148 - Math.abs(u) * 58;
      const wid = 16 - Math.abs(u) * 3.5;
      const g = ctx.createLinearGradient(0, 0, len, 0);
      if (Math.abs(u) < 0.36) {
        // Long scarlet-crimson center plumes tipped in rich electric cobalt-blue!
        g.addColorStop(0, '#e61c28');
        g.addColorStop(0.52, '#c4121e');
        g.addColorStop(0.78, '#1fa6ec');
        g.addColorStop(1, '#0e4fa8');
      } else {
        // Electric turquoise-blue outer tail feathers!
        g.addColorStop(0, '#c81420');
        g.addColorStop(0.24, '#24b4f2');
        g.addColorStop(0.70, '#1478d8');
        g.addColorStop(1, '#0a3d8a');
      }
      drawFeather(ctx, len, wid, g, '#142c54', true);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawFeet(ctx, k) {
    // Realistic tucked-in-flight scaly dark-gray macaw feet folded tightly up against crimson belly feathers!
    const footLit = '#6e7682';
    const footDark = '#4a505c';
    const clawCol = '#1b1e24';

    const drawTuckedFoot = (ox, oy, isFar) => {
      ctx.save();
      ctx.translate(ox, oy);
      if (isFar) ctx.scale(0.88, 0.88);
      ctx.rotate(-0.20);

      // Soft crimson belly feather tuft covering folded leg
      ctx.fillStyle = isFar ? '#9c0e18' : '#c91420';
      ctx.beginPath();
      ctx.ellipse(2, -4.5, 10, 5.2, -0.08, 0, Math.PI * 2);
      ctx.fill();

      // Neatly tucked scaly dark-gray macaw toes flush against belly
      ctx.fillStyle = isFar ? footDark : footLit;
      ctx.strokeStyle = '#252930';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.ellipse(0, 0.5, 7.6, 3.8, 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = clawCol;
      ctx.lineWidth = 0.95;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2.8, -1.8); ctx.quadraticCurveTo(-1.2, 1.4, -3.4, 3.3);
      ctx.moveTo(1.8, -1.8);  ctx.quadraticCurveTo(3.2, 1.4, 1.0, 3.5);
      ctx.stroke();
      ctx.restore();
    };

    drawTuckedFoot(-18, 29, true);
    drawTuckedFoot(-10, 31, false);
  }

  /**
   * Draws Kiki's neatly folded 3-band Green-Winged Macaw wing tucked sleekly against her flank while perched!
   */
  function drawFoldedWing(ctx, breath) {
    ctx.save();
    ctx.translate(-8, -6 + breath * 0.5);
    ctx.rotate(-0.18);

    // 1. Long Electric-Blue Folded Primary Flight Feathers tapering down toward the rump
    const primGrad = ctx.createLinearGradient(-46, 8, -10, -4);
    primGrad.addColorStop(0, '#0a3a82');
    primGrad.addColorStop(0.45, '#1474d4');
    primGrad.addColorStop(1, '#26b6f5');
    ctx.fillStyle = primGrad;
    ctx.strokeStyle = '#0e2d5c';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(6, -4);
    ctx.bezierCurveTo(-18, -6, -48, 4, -66, 18);
    ctx.bezierCurveTo(-48, 25, -18, 20, 8, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle folded primary feather edge lines
    ctx.strokeStyle = 'rgba(10, 32, 74, 0.45)';
    ctx.lineWidth = 1.0;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-12 - i * 8, 2 + i * 3);
      ctx.quadraticCurveTo(-36 - i * 7, 10 + i * 2.5, -56 - i * 3, 17 + i * 1.2);
      ctx.stroke();
    }

    // 2. Vibrant Lime-Emerald Middle Covert Band (Green-Winged Macaw signature!)
    const grnGrad = ctx.createLinearGradient(-28, -2, 16, 4);
    grnGrad.addColorStop(0, '#2e9438');
    grnGrad.addColorStop(0.55, '#5cd142');
    grnGrad.addColorStop(1, '#9ef048');
    ctx.fillStyle = grnGrad;
    ctx.strokeStyle = '#1e5c24';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(24, -10);
    ctx.bezierCurveTo(4, -13, -22, -6, -38, 6);
    ctx.bezierCurveTo(-20, 14, 6, 10, 26, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 3. Glossy Scarlet-Crimson Upper Shoulder Coverts
    const redGrad = ctx.createLinearGradient(-8, -16, 30, 0);
    redGrad.addColorStop(0, '#c6121e');
    redGrad.addColorStop(0.55, '#f22430');
    redGrad.addColorStop(1, '#ff4048');
    ctx.fillStyle = redGrad;
    ctx.strokeStyle = CONTOUR;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(32, -12);
    ctx.bezierCurveTo(16, -22, -10, -17, -20, -5);
    ctx.bezierCurveTo(-4, 2, 18, 0, 32, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp sunlit highlight ridge on folded wing shoulder
    ctx.strokeStyle = 'rgba(255, 190, 182, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(24, -14);
    ctx.quadraticCurveTo(6, -18, -10, -10);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Renders Kiki perched proudly on a wooden boat bow/post with gripping claws,
   * folded wings, hanging long scarlet-turquoise tail & gentle breathing/head bob!
   */
  function drawPerchedMacaw(ctx, phase) {
    const a = phase * Math.PI * 2;
    const breath = Math.sin(a);
    const tailSway = Math.sin(a * 0.5 + 0.8) * 0.08;

    // 1. Two scaly dark-gray macaw claws gripping tightly around the wooden perch bar at local (0, 0)!
    const drawGripFoot = (fx, fy, isFar) => {
      ctx.save();
      ctx.translate(fx, fy);
      if (isFar) ctx.scale(0.9, 0.9);
      // Crimson thigh feather cuff above ankle
      ctx.fillStyle = isFar ? '#9c0e18' : '#cf1622';
      ctx.beginPath();
      ctx.ellipse(-2, -16, 11, 8, -0.2, 0, Math.PI * 2);
      ctx.fill();
      // Scaly tarsus leg down to perch
      ctx.strokeStyle = '#252930';
      ctx.lineWidth = 6.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, -14);
      ctx.lineTo(1, -1);
      ctx.stroke();
      ctx.strokeStyle = isFar ? '#4d5360' : '#707885';
      ctx.lineWidth = 3.6;
      ctx.stroke();
      // Zygodactyl macaw toes curling snugly around the wooden perch
      ctx.fillStyle = isFar ? '#4a505c' : '#6e7682';
      ctx.strokeStyle = '#1b1e24';
      ctx.lineWidth = 1.15;
      for (const tx of [-5, 1, 7]) {
        ctx.beginPath();
        ctx.ellipse(tx, 1.5, 3.6, 5.2, tx * 0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    };

    // Far foot gripping slightly behind
    drawGripFoot(-10, 0, true);

    // 2. Upright Proud Perched Body, Hanging Tail & Folded Wing!
    ctx.save();
    ctx.translate(10, -48 + breath * 2.2);
    ctx.rotate(-0.62 + breath * 0.025);

    // Long flowing macaw tail draping gracefully downward over the edge of the boat!
    drawTail(ctx, { tailPitch: -0.26 + tailSway, tailSpread: 0.08 });
    // Iconic Scarlet-Crimson torso, white striped cheek, hooked ivory/black beak & amber eye
    drawBodyAndHead(ctx);
    // Sleek folded scarlet-emerald-blue wing resting neatly on flank
    drawFoldedWing(ctx, breath);
    ctx.restore();

    // Near foot gripping cleanly in front of the perch bar
    drawGripFoot(5, 1, false);
  }

  function drawBodyAndHead(ctx) {
    // 1. Sculpted Crimson-Scarlet Macaw Torso & Deep Ruby Underbelly + Electric Blue Rump!
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-62, 6);
    ctx.bezierCurveTo(-48, -22, 4, -30, 44, -22);
    ctx.bezierCurveTo(64, -18, 76, -5, 74, 10);
    ctx.bezierCurveTo(68, 30, 28, 39, -16, 33);
    ctx.bezierCurveTo(-42, 29, -56, 18, -62, 6);
    ctx.closePath();

    const bodyGrad = ctx.createLinearGradient(10, -28, 10, 38);
    bodyGrad.addColorStop(0, '#f52632');   // Sunlit scarlet back
    bodyGrad.addColorStop(0.45, '#d91622'); // Rich crimson flank & breast
    bodyGrad.addColorStop(0.82, '#a80d18'); // Deep ruby belly shadow
    bodyGrad.addColorStop(1, '#7a0812');    // Core underbelly shade
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Clipped turquoise-blue rump patch + subtle crimson breast plumage arcs!
    ctx.save();
    ctx.clip();
    const rumpGrad = ctx.createRadialGradient(-52, 4, 4, -48, 5, 28);
    rumpGrad.addColorStop(0, '#36c4ff');
    rumpGrad.addColorStop(0.6, '#1680db');
    rumpGrad.addColorStop(1, 'rgba(22, 128, 219, 0)');
    ctx.fillStyle = rumpGrad;
    ctx.beginPath(); ctx.ellipse(-48, 5, 26, 18, -0.1, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = 'rgba(110, 10, 18, 0.34)';
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(0 + i * 11 + row * 4, 12 + row * 8 + Math.sin(i * 0.7) * 4, 7, 0.45, 2.25);
        ctx.stroke();
      }
    }
    ctx.restore();

    ctx.strokeStyle = CONTOUR;
    ctx.lineWidth = 1.45;
    ctx.stroke();
    ctx.restore();

    // 2. Iconic Macaw Crimson Head & Crown
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(30, -20);
    ctx.bezierCurveTo(44, -46, 66, -62, 90, -56);     // Broad curved scarlet macaw crown
    ctx.bezierCurveTo(104, -52, 108, -38, 102, -22);  // Forehead down to massive beak base
    ctx.bezierCurveTo(96, -8, 80, 0, 68, 8);          // Strong scarlet throat
    ctx.bezierCurveTo(52, 12, 36, -2, 30, -20);
    ctx.closePath();

    const headGrad = ctx.createLinearGradient(44, -60, 96, 6);
    headGrad.addColorStop(0, '#ff2c38');
    headGrad.addColorStop(0.50, '#df1824');
    headGrad.addColorStop(1, '#a60d18');
    ctx.fillStyle = headGrad;
    ctx.fill();
    ctx.strokeStyle = CONTOUR;
    ctx.lineWidth = 1.45;
    ctx.stroke();

    // 3. UNMISTAKABLE GREEN-WINGED MACAW WHITE FACIAL PATCH WITH FINE RED FEATHER STRIPES!
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(73, -47);
    ctx.bezierCurveTo(86, -50, 99, -46, 102, -34);
    ctx.bezierCurveTo(103, -22, 94, -14, 82, -16);
    ctx.bezierCurveTo(70, -18, 64, -29, 67, -40);
    ctx.quadraticCurveTo(69, -45, 73, -47);
    ctx.closePath();
    ctx.fillStyle = '#fff9f4';
    ctx.fill();
    ctx.strokeStyle = 'rgba(180, 26, 36, 0.42)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Fine curved red feather-line stripes across the white bare facial cheek (exact photo detail!)
    ctx.clip();
    ctx.strokeStyle = '#d91926';
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    const stripeYs = [-42, -35, -28, -22];
    for (let i = 0; i < stripeYs.length; i++) {
      const sy = stripeYs[i];
      ctx.beginPath();
      ctx.moveTo(68 + i * 1.5, sy - 1);
      ctx.quadraticCurveTo(82, sy + 2.5, 96 - i * 1.2, sy - 1);
      ctx.stroke();
    }
    ctx.restore();

    // 4. MASSIVE TWO-TONE CURVED MACAW BEAK (Ivory-Cream Upper Horn w/ Black Corner + Solid Jet-Black Lower!)
    // Solid glossy jet-black lower mandible
    ctx.beginPath();
    ctx.moveTo(95, -24);
    ctx.bezierCurveTo(108, -25, 114, -17, 108, -10);
    ctx.quadraticCurveTo(98, -7, 90, -14);
    ctx.closePath();
    const lowBeakGrad = ctx.createLinearGradient(92, -24, 112, -10);
    lowBeakGrad.addColorStop(0, '#3a424f');
    lowBeakGrad.addColorStop(0.5, '#1d222b');
    lowBeakGrad.addColorStop(1, '#0e1117');
    ctx.fillStyle = lowBeakGrad;
    ctx.fill();
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // Huge sweeping curved ivory-horn upper mandible!
    ctx.beginPath();
    ctx.moveTo(96, -44);
    ctx.bezierCurveTo(122, -46, 136, -30, 126, -6);   // Deep dramatic hooked parrot tip!
    ctx.bezierCurveTo(120, -14, 115, -20, 108, -22);
    ctx.quadraticCurveTo(100, -23, 95, -25);
    ctx.closePath();
    const upBeakGrad = ctx.createLinearGradient(98, -46, 130, -10);
    upBeakGrad.addColorStop(0, '#fff7e8');
    upBeakGrad.addColorStop(0.50, '#ecd7ba');
    upBeakGrad.addColorStop(0.82, '#c9ae8c');
    upBeakGrad.addColorStop(1, '#30343d'); // Dark horn hook tip!
    ctx.fillStyle = upBeakGrad;
    ctx.fill();

    // Iconic dark charcoal triangular patch at the back-lower notch of the upper mandible (exact photo match!)
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#1b2029';
    ctx.beginPath();
    ctx.moveTo(94, -36);
    ctx.quadraticCurveTo(109, -31, 114, -19);
    ctx.lineTo(94, -22);
    ctx.closePath();
    ctx.fill();
    // Crisp glossy ivory highlight ridge down the front curve of the upper beak
    ctx.beginPath();
    ctx.moveTo(104, -41);
    ctx.bezierCurveTo(120, -39, 128, -26, 125, -12);
    ctx.strokeStyle = 'rgba(255, 255, 252, 0.78)';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#241f1c';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // 5. Expressive Pale Silver-Amber Macaw Eye (matching photo!)
    const ex = 83.5, ey = -40.5;
    ctx.beginPath(); ctx.arc(ex, ey, 6.2, 0, Math.PI * 2);
    ctx.fillStyle = '#fff9f2'; ctx.fill();
    ctx.strokeStyle = 'rgba(130, 30, 36, 0.45)'; ctx.lineWidth = 0.85; ctx.stroke();

    const irisGrad = ctx.createRadialGradient(ex - 0.8, ey - 0.8, 0.8, ex, ey, 4.7);
    irisGrad.addColorStop(0, '#f2ecd6');
    irisGrad.addColorStop(0.65, '#c9c2a8');
    irisGrad.addColorStop(1, '#7a7566');
    ctx.beginPath(); ctx.arc(ex, ey, 4.7, 0, Math.PI * 2);
    ctx.fillStyle = irisGrad; ctx.fill();

    ctx.beginPath(); ctx.arc(ex + 0.2, ey, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#121318'; ctx.fill();

    ctx.beginPath(); ctx.arc(ex - 1.2, ey - 1.3, 1.35, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.restore();
  }

  function renderStudioFrame(mode, dir, phase) {
    const c = document.createElement('canvas');
    c.width = SPRITE_SIZE * SPRITE_DPR;
    c.height = SPRITE_SIZE * SPRITE_DPR;
    const ctx = c.getContext('2d');
    const k = evaluateKinematics(mode, phase);
    ctx.save();
    ctx.scale(SPRITE_DPR, SPRITE_DPR);
    // Slight forward center offset so long flowing Macaw tail has full unclipped clearance!
    ctx.translate(SPRITE_SIZE * (dir > 0 ? 0.56 : 0.44), SPRITE_SIZE * 0.54 + k.bodyBob * SPRITE_SCALE);
    ctx.scale(dir * SPRITE_SCALE, SPRITE_SCALE);
    ctx.rotate(k.bodyPitch);
    drawWing(ctx, k, true);
    drawTail(ctx, k);
    drawFeet(ctx, k);
    drawBodyAndHead(ctx);
    drawWing(ctx, k, false);
    ctx.restore();
    return c;
  }

  function bakeModeStrip(mode, dir) {
    const frames = new Array(FRAMES_PER_CYCLE);
    for (let i = 0; i < FRAMES_PER_CYCLE; i++) {
      frames[i] = renderStudioFrame(mode, dir, i / FRAMES_PER_CYCLE);
    }
    return frames;
  }

  // =========================================================================
  // 2. WHITE PIGEON INDEPENDENT HIGH-SKY GUIDE & RESCUE MISSION CONTROLLER
  // =========================================================================
  class SakuraPigeonGuide {
    constructor(ground, bastion, bandits, elaraRescue, callbacks) {
      this.ground = ground;
      this.bastion = bastion;
      this.bandits = bandits;
      this.elaraRescue = elaraRescue;
      this.callbacks = callbacks || {};

      // Lazy cache for 32-frame silky-smooth strips (cruiseR/L baked upfront; takeoff/glide/fast cached on demand!)
      this._stripCache = Object.create(null);
      this._stripCache['cruise_1'] = bakeModeStrip('cruise', 1);
      this._stripCache['cruise_-1'] = bakeModeStrip('cruise', -1);

      // Pigeon physics & animation state
      this.x = 580;
      this.y = 180;
      this.vx = 0;
      this.vy = 0;
      this.facing = -1;
      this.mode = 'cruise';
      this.simPhase = 0;
      this.glideCycle = 0;
      this.feathers = [];
      this.featherSpawnAcc = 0;

      // Story & Mission state: 'intro_swoop' | 'intro_dialogue' | 'guiding' | 'combat' | 'at_elara' | 'victory' | 'failed'
      this.phase = 'intro_swoop';
      this.introIdx = 0;
      this.introShownChars = 0;
      this.introCooldown = 0;
      this.prevInteractDown = false;
      this.timeLeft = MISSION_DURATION_SEC;
      this.timerRunning = false;
      this.waitingAtEdge = false;
      this.hintText = '';

      // Aerial Companion Combat State (swoops down to peck attacking bandits for low chip damage!)
      this.combatSub = 'circle';      // 'circle' | 'dive' | 'recover'
      this.combatTarget = null;
      this.combatCooldown = 1.1;
      this.combatRecoverTimer = 0;
      this.diveTimer = 0;
      this.diveTrail = [];
      this.peckFlash = null;

      // DOM cache
      this.dom = this._bindDom();
      this._lastTimerSec = -1;
      this._lastGoalStr = '';
      this._lastUrgency = '';
      this._lastIntroIdx = -1;
      this._lastIntroLen = -1;
      this._introVisible = false;
      this._failVisible = false;
    }

    _getStrip(mode, dir) {
      const d = dir >= 0 ? 1 : -1;
      const key = `${mode}_${d}`;
      let strip = this._stripCache[key];
      if (!strip) {
        strip = bakeModeStrip(mode, d);
        this._stripCache[key] = strip;
      }
      return strip;
    }

    _bindDom() {
      const dom = {
        timerPill: document.getElementById('mission-timer-pill'),
        timerClock: document.getElementById('mission-timer-clock'),
        timerGoal: document.getElementById('mission-timer-goal'),
        introBox: document.getElementById('pigeon-intro-dialogue'),
        introSpeaker: document.getElementById('pigeon-intro-speaker'),
        introProgress: document.getElementById('pigeon-intro-progress'),
        introText: document.getElementById('pigeon-intro-text'),
        introNextBtn: document.getElementById('pigeon-intro-next-btn'),
        failOverlay: document.getElementById('mission-fail-overlay'),
        retryStartBtn: document.getElementById('retry-start-btn'),
        retryBridgeBtn: document.getElementById('retry-bridge-btn')
      };

      if (dom.introNextBtn) {
        dom.introNextBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          dom.introNextBtn.blur();
          this.advanceIntro();
        });
      }
      if (dom.retryStartBtn) {
        dom.retryStartBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          dom.retryStartBtn.blur();
          if (this.callbacks.onRetryStart) this.callbacks.onRetryStart();
        });
      }
      if (dom.retryBridgeBtn) {
        dom.retryBridgeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          dom.retryBridgeBtn.blur();
          if (this.callbacks.onRetryBridge) this.callbacks.onRetryBridge();
        });
      }
      return dom;
    }

    initForPlayer(player, restoredMidGame) {
      const px = player.x + player.w * 0.5;
      const py = player.y + player.h;
      this.feathers.length = 0;
      this.timeLeft = MISSION_DURATION_SEC;
      this._lastTimerSec = -1;
      this._lastGoalStr = '';
      this._lastUrgency = '';
      this._setFailVisible(false);

      if (restoredMidGame && px > 900) {
        this.phase = px >= 19200 ? 'at_elara' : 'guiding';
        this.x = Math.min(ELARA_TREE_X, px + 260);
        this.y = py - 215;
        this.facing = 1;
        this.mode = 'cruise';
        this.timerRunning = true;
        this._setIntroVisible(false);
        this._syncTimerDom(true, player);
      } else {
        // Fresh story start in Area 1: White Pigeon glides down from the high morning sky to Kael!
        this.phase = 'intro_swoop';
        this.x = px + 460;
        this.y = py - 310;
        this.facing = -1;
        this.mode = 'cruise';
        this.introIdx = 0;
        this.introShownChars = 0;
        this.introCooldown = 0.25;
        this.timerRunning = false;
        this._setIntroVisible(false);
        this._syncTimerDom(true, player);
      }
    }

    resetForTeleport(player, fullReset, customTimeSec) {
      const px = player.x + player.w * 0.5;
      const py = player.y + player.h;
      this.feathers.length = 0;
      this.diveTrail.length = 0;
      this.peckFlash = null;
      this.combatSub = 'circle';
      this.combatTarget = null;
      this.combatCooldown = 1.1;
      this._setFailVisible(false);
      this.waitingAtEdge = false;

      if (fullReset) {
        this.timeLeft = typeof customTimeSec === 'number' ? customTimeSec : MISSION_DURATION_SEC;
        this.phase = 'intro_swoop';
        this.x = px + 460;
        this.y = py - 310;
        this.facing = -1;
        this.mode = 'cruise';
        this.introIdx = 0;
        this.introShownChars = 0;
        this.introCooldown = 0.25;
        this.timerRunning = false;
        this._setIntroVisible(false);
      } else {
        if (typeof customTimeSec === 'number') this.timeLeft = customTimeSec;
        if (this.phase === 'failed' || this.phase === 'intro_swoop' || this.phase === 'intro_dialogue') {
          this.phase = 'guiding';
          this.timerRunning = true;
          this._setIntroVisible(false);
        }
        this.x = Math.min(ELARA_TREE_X, px + 240);
        this.y = py - 215;
        this.facing = 1;
        this.mode = 'cruise';
      }
      this._lastTimerSec = -1;
      this._syncTimerDom(true, player);
    }

    isBlockingControls() {
      return this.phase === 'intro_swoop' || this.phase === 'intro_dialogue' || this.phase === 'failed';
    }

    advanceIntro() {
      if (this.phase !== 'intro_dialogue') return;
      const line = INTRO_LINES[this.introIdx];
      if (!line) return;
      if (this.introShownChars < line.text.length) {
        this.introShownChars = line.text.length;
        this.introCooldown = 0.16;
        this._syncIntroDom();
        if (window.sakuraAudio && typeof window.sakuraAudio.playUiClick === 'function') {
          window.sakuraAudio.playUiClick(false);
        }
        return;
      }
      this.introIdx++;
      this.introShownChars = 0;
      this.introCooldown = 0.22;
      if (this.introIdx >= INTRO_LINES.length) {
        this.phase = 'guiding';
        this.timerRunning = true;
        this.facing = 1;
        this.mode = 'takeoff';
        this.vx = 180;
        this.vy = -120;
        this._setIntroVisible(false);
        this._syncTimerDom(true);
        if (window.sakuraAudio && typeof window.sakuraAudio.playAreaDiscovery === 'function') {
          window.sakuraAudio.playAreaDiscovery();
        }
      } else {
        this._syncIntroDom();
        if (window.sakuraAudio && typeof window.sakuraAudio.playUiClick === 'function') {
          window.sakuraAudio.playUiClick(false);
        }
      }
    }

    _setIntroVisible(vis) {
      if (this._introVisible === vis) return;
      this._introVisible = vis;
      if (this.dom.introBox) this.dom.introBox.classList.toggle('open', vis);
    }

    _setFailVisible(vis) {
      if (this._failVisible === vis) return;
      this._failVisible = vis;
      if (this.dom.failOverlay) this.dom.failOverlay.classList.toggle('open', vis);
    }

    _syncIntroDom() {
      const d = this.dom;
      if (!d.introBox) return;
      if (this.phase !== 'intro_dialogue' || this.introIdx < 0 || this.introIdx >= INTRO_LINES.length) {
        this._setIntroVisible(false);
        return;
      }
      this._setIntroVisible(true);
      const line = INTRO_LINES[this.introIdx];
      const shownLen = Math.min(line.text.length, Math.floor(this.introShownChars));
      if (this._lastIntroIdx !== this.introIdx) {
        this._lastIntroIdx = this.introIdx;
        d.introBox.classList.toggle('is-kael', !!line.isKael);
        if (d.introSpeaker) {
          d.introSpeaker.innerHTML = `<i class="bi ${line.badge}" aria-hidden="true"></i> ${line.speaker}`;
        }
        if (d.introProgress) d.introProgress.textContent = `${this.introIdx + 1} / ${INTRO_LINES.length}`;
        if (d.introNextBtn) {
          d.introNextBtn.innerHTML = this.introIdx < INTRO_LINES.length - 1
            ? 'Next (Space / E) <i class="bi bi-chevron-right" aria-hidden="true"></i>'
            : '<i class="bi bi-compass" aria-hidden="true"></i> Follow Kiki (Space / E)';
        }
      }
      if (this._lastIntroLen !== shownLen) {
        this._lastIntroLen = shownLen;
        if (d.introText) d.introText.textContent = line.text.slice(0, shownLen);
      }
    }

    _formatClock(sec) {
      const s = Math.max(0, Math.ceil(sec));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${m < 10 ? '0' : ''}${m}:${r < 10 ? '0' : ''}${r}`;
    }

    _syncTimerDom(force, player) {
      const d = this.dom;
      if (!d.timerPill || !d.timerClock || !d.timerGoal) return;

      const secInt = Math.max(0, Math.ceil(this.timeLeft));
      if (force || secInt !== this._lastTimerSec) {
        this._lastTimerSec = secInt;
        d.timerClock.textContent = this._formatClock(this.timeLeft);
      }

      let goal = 'FOLLOW KIKI';
      let urgency = 'normal';
      if (this.riverVoyage && this.riverVoyage.isActive && this.riverVoyage.isActive()) {
        goal = this.riverVoyage.getObjectiveText();
        urgency = 'victory';
      } else if (this.moonlitCliff && player && (player.x + player.w * 0.5) >= 28380) {
        goal = this.moonlitCliff.getObjectiveText();
        urgency = 'victory';
      } else if (this.elaraRescue && this.elaraRescue.courtyardMode) {
        goal = this.elaraRescue.courtyardReunionDone
          ? 'HEAD EAST → MOONLIT WATERMILL CLIFF'
          : 'DESCEND PAGODA ↓ • MEET MIRA & KIKI';
        urgency = 'victory';
      } else if (this.phase === 'victory') {
        const chaseReady = !!(this.elaraRescue && this.elaraRescue.dialogueCompleted);
        goal = chaseReady ? 'CHASE GANG LEADER → KEY' : 'MIRA RESCUED!';
        urgency = 'victory';
      } else if (this.phase === 'failed') {
        goal = "TIME'S UP!";
        urgency = 'critical';
      } else if (this.phase === 'intro_swoop' || this.phase === 'intro_dialogue') {
        goal = 'URGENT MESSAGE FOR KAEL';
        urgency = 'normal';
      } else if (player) {
        const px = player.x + player.w * 0.5;
        const feetY = player.y + player.h;
        const alive = this.bandits ? this.bandits.getAliveCount() : 0;
        if (feetY < -520 && px >= BANDIT_BRIDGE_X - 300) {
          goal = alive > 0 ? `DEFEAT BANDITS (${alive} LEFT)` : "CUT MIRA'S ROPES [E]";
        } else if (px >= ATTALAYA_X1 - 120 && feetY > -680) {
          goal = 'CLIMB SAKURA ATTALAYA ↑';
        } else {
          const distM = Math.max(0, Math.round((BANDIT_BRIDGE_X - px) / 10));
          goal = `FOLLOW KIKI • ${distM}M TO BRIDGE`;
        }
        if (secInt <= 30) urgency = 'critical';
        else if (secInt <= 65) urgency = 'warning';
      }

      if (force || goal !== this._lastGoalStr) {
        this._lastGoalStr = goal;
        d.timerGoal.textContent = goal;
      }
      if (force || urgency !== this._lastUrgency) {
        this._lastUrgency = urgency;
        d.timerPill.dataset.urgency = urgency;
      }
    }

    _getGuideSurfaceY(wx, playerFeetY) {
      if (playerFeetY < -500 && wx > ATTALAYA_X2 - 80) {
        return this.bastion ? this.bastion.getUpperPlateauY(wx) : -756;
      }
      if (this.ground && typeof this.ground.getTerrainY === 'function') {
        return this.ground.getTerrainY(wx);
      }
      return 520;
    }

    update(dt, player, keys, time, camX, camY, logicalW) {
      if (!player) return;
      const px = player.x + player.w * 0.5;
      const py = player.y + player.h;
      const viewX = typeof camX === 'number' ? camX : Math.max(0, px - 512);
      const viewY = typeof camY === 'number' ? camY : 0;
      const viewW = logicalW || 1280;

      // 0. Lock victory timer the instant Kael begins cutting Elara's ropes!
      if (this.elaraRescue && (this.elaraRescue.state === 'cutting' || this.elaraRescue.state === 'rescued')) {
        if (this.phase !== 'victory') {
          this.phase = 'victory';
          this.timerRunning = false;
          this._setIntroVisible(false);
          this._setFailVisible(false);
          this._syncTimerDom(true, player);
        } else {
          this._syncTimerDom(false, player);
        }
      }

      // 1. Countdown Timer Tick
      if (this.timerRunning && (this.phase === 'guiding' || this.phase === 'combat' || this.phase === 'at_elara')) {
        this.timeLeft = Math.max(0, this.timeLeft - dt);
        if (this.timeLeft <= 0) {
          this.phase = 'failed';
          this.timerRunning = false;
          if (this.dom.retryBridgeBtn) {
            this.dom.retryBridgeBtn.style.display = (px >= ATTALAYA_X1 - 200) ? 'inline-flex' : 'none';
          }
          this._setFailVisible(true);
          this._syncTimerDom(true, player);
          return;
        }
      }

      const interactEdge = !!(keys && keys.interact && !this.prevInteractDown);
      this.prevInteractDown = !!(keys && keys.interact);
      if (this.introCooldown > 0) this.introCooldown = Math.max(0, this.introCooldown - dt);

      // Decay aerial peck strike flash & swoop wind-trail
      if (this.peckFlash) {
        this.peckFlash.life += dt;
        if (this.peckFlash.life >= this.peckFlash.maxLife) this.peckFlash = null;
      }
      for (let i = this.diveTrail.length - 1; i >= 0; i--) {
        this.diveTrail[i].life += dt;
        if (this.diveTrail[i].life >= this.diveTrail[i].maxLife) this.diveTrail.splice(i, 1);
      }

      // Enter Aerial Companion Combat mode whenever Kael is fighting active bandits on Bandit Bridge!
      const banditsActiveOnBridge = !!(
        this.bandits &&
        this.bandits.ambushTriggered &&
        this.bandits.getAliveCount() > 0 &&
        px >= 17650 &&
        py < -520
      );
      if ((this.phase === 'guiding' || this.phase === 'at_elara') && banditsActiveOnBridge) {
        this.phase = 'combat';
        this.combatSub = 'circle';
        this.combatTarget = null;
        this.combatCooldown = 0.85;
        this.waitingAtEdge = false;
        this.hintText = '';
      }

      // 2. Smooth Continuous Studio Wingbeat Frequency (matching white_pigeon_ultra_realistic_2d_flight_studio.html!)
      const baseFreq = this.mode === 'fast'
        ? 2.25
        : (this.mode === 'takeoff' ? 1.95 : (this.mode === 'glide' ? 0.55 : 1.55));
      this.simPhase = (this.simPhase + dt * baseFreq) % 1;
      this.glideCycle += dt;

      if (this.phase === 'intro_swoop') {
        const targetX = px + 112;
        const targetY = py - 118;
        const k = 1 - Math.exp(-3.4 * dt);
        this.x = lerp(this.x, targetX, k);
        this.y = lerp(this.y, targetY, k);
        this.facing = -1;
        this.mode = Math.hypot(targetX - this.x, targetY - this.y) < 95 ? 'takeoff' : 'cruise';
        player.facing = 1;
        player.visualFacing = 1;
        if (Math.hypot(targetX - this.x, targetY - this.y) < 24) {
          this.phase = 'intro_dialogue';
          this.mode = 'takeoff';
          this.introIdx = 0;
          this.introShownChars = 0;
          this.introCooldown = 0.25;
          this._lastIntroIdx = -1;
          this._lastIntroLen = -1;
          this._syncIntroDom();
        }
      } else if (this.phase === 'intro_dialogue') {
        this.x = lerp(this.x, px + 112 + Math.sin(time * 2.0) * 10, 1 - Math.exp(-5 * dt));
        this.y = lerp(this.y, py - 120 + Math.cos(time * 2.5) * 7, 1 - Math.exp(-5 * dt));
        this.facing = -1;
        this.mode = 'takeoff';
        player.facing = 1;
        player.visualFacing = 1;

        const line = INTRO_LINES[this.introIdx];
        if (line && this.introShownChars < line.text.length) {
          this.introShownChars = Math.min(line.text.length, this.introShownChars + dt * 46);
        }
        this._syncIntroDom();

        if (this.introCooldown <= 0 && (interactEdge || (keys && (keys.jumpPressed || keys.fightPressed)))) {
          this.advanceIntro();
        }
      } else if (this.phase === 'guiding') {
        // =========================================================================
        // INDEPENDENT HIGH-SKY FLIGHT + RIGHT-SCREEN-EDGE WAITING!
        // The pigeon ALWAYS flies forward on its own even if Kael stands still,
        // and pauses/hovers right at the right edge of the visible screen until Kael moves!
        // =========================================================================
        const inAttalaya = px >= ATTALAYA_X1 - 140 && px <= ATTALAYA_X2 + 40 && py > -710;
        const reachedElaraZone = py < -520 && (px >= 19150 || this.x >= ELARA_TREE_X - 95);

        if (reachedElaraZone) {
          this.phase = 'at_elara';
          this.waitingAtEdge = false;
        } else if (inAttalaya) {
          // Inside Sakura Attalaya: autonomously climbs UPWARD inside the shaft, pausing smoothly near top of screen!
          const topWaitY = Math.max(-955, viewY + 158);
          const climbSpeed = 190;
          const desiredX = ATTALAYA_MID_X + Math.sin(time * 1.75) * 135;
          this.x = lerp(this.x, desiredX, 1 - Math.exp(-3.5 * dt));

          // Clean anchor-locked hysteresis so hover oscillation NEVER flickers between climbing & waiting!
          if (!this.waitingAtEdge && this.y <= topWaitY + 4) {
            this.waitingAtEdge = true;
            this._waitAnchorY = topWaitY;
          } else if (this.waitingAtEdge && ((this._waitAnchorY - topWaitY) >= 32 || (this.y - py) > -110)) {
            this.waitingAtEdge = false;
          }

          if (!this.waitingAtEdge) {
            this.y = Math.max(topWaitY, this.y - climbSpeed * dt);
            this.mode = 'takeoff';
            this.facing = Math.cos(time * 1.75) >= 0 ? 1 : -1;
            this.hintText = 'CLIMB UP ↑';
          } else {
            this.y = lerp(this.y, this._waitAnchorY + Math.sin(time * 2.2) * 8, 1 - Math.exp(-4.5 * dt));
            this.mode = 'takeoff';
            this.facing = px < this.x ? -1 : 1;
            this.hintText = 'CLIMB UP ↑';
          }
        } else {
          // Open-Sky High Flight across Areas 1-6 & 8-9:
          // Safe right-edge hover anchor (165px inside 1280px logical edge so it NEVER clips on 16:10 screens!)
          const rightWaitX = Math.min(ELARA_TREE_X - 75, viewX + viewW - 165);
          // High soaring altitude in upper-mid sky (225px above terrain, comfortably below top HUD!)
          const surfY = this._getGuideSurfaceY(this.x, py);
          const rawSkyY = surfY - 228 + Math.sin(time * 1.85) * 18;
          const highSkyY = clamp(rawSkyY, viewY + 140, viewY + 345);

          // Anchor-locked hysteresis: bird hovers calmly at fixed world _waitAnchorX (ZERO jitter/flipping!),
          // and smoothly resumes flying right the moment Kael advances the camera or runs close!
          if (this.x < px + 115) {
            this.waitingAtEdge = false;
          } else if (!this.waitingAtEdge && this.x >= rightWaitX - 4) {
            this.waitingAtEdge = true;
            this._waitAnchorX = rightWaitX;
          } else if (this.waitingAtEdge && ((rightWaitX - this._waitAnchorX) >= 36 || (this._waitAnchorX - px) < 360)) {
            this.waitingAtEdge = false;
          }

          if (this.x < px + 115) {
            // Player caught up or ran ahead -> swiftly surge back ahead in the sky!
            const catchSpd = Math.max(390, Math.abs(player.vx) + 120);
            this.vx = lerp(this.vx, catchSpd, 1 - Math.exp(-6.5 * dt));
            this.x += this.vx * dt;
            this.facing = 1;
            this.mode = 'fast';
            this.hintText = '';
          } else if (!this.waitingAtEdge) {
            // Independently fly forward toward the right side of the screen!
            const flySpeed = Math.abs(player.vx) > 250 ? 355 : 275;
            this.vx = lerp(this.vx, flySpeed, 1 - Math.exp(-5.0 * dt));
            this.x = Math.min(rightWaitX, this.x + this.vx * dt);
            this.facing = 1;
            const inGlideBeat = (this.glideCycle % 4.5) > 3.4 && this.vx > 220;
            this.mode = inGlideBeat ? 'glide' : 'cruise';
            this.hintText = '';
          } else {
            // Smoothly locked in calm right-edge hover at fixed world spot looking back at Kael!
            this.vx = lerp(this.vx, 0, 1 - Math.exp(-7.0 * dt));
            const hoverX = this._waitAnchorX + Math.sin(time * 2.0) * 8;
            this.x = lerp(this.x, hoverX, 1 - Math.exp(-5.0 * dt));
            this.facing = -1;
            this.mode = 'takeoff';
            this.hintText = 'HURRY! →';
          }

          // Smooth high-sky vertical flight contour
          const vertBlend = 1 - Math.exp(-3.2 * dt);
          this.y = lerp(this.y, highSkyY, vertBlend);
        }
      } else if (this.phase === 'combat') {
        // =========================================================================
        // LOYAL RED MACAW AERIAL COMPANION COMBAT!
        // Circles above the Bandit Bridge battle & swoops down periodically to peck
        // attacking bandits for low chip damage (4-6 DMG), then banks smoothly back up!
        // =========================================================================
        if (!banditsActiveOnBridge) {
          this.phase = (this.bandits && this.bandits.getAliveCount() === 0) ? 'at_elara' : 'guiding';
          this.combatSub = 'circle';
          this.combatTarget = null;
        } else {
          const bridgeGroundY = this._getGuideSurfaceY(px, py);

          if (this.combatSub === 'circle') {
            // Patrol gracefully above the battle ready to dive!
            const orbitX = px + Math.sin(time * 1.55) * 145;
            const orbitY = bridgeGroundY - 168 + Math.cos(time * 2.4) * 18;
            this.x = lerp(this.x, orbitX, 1 - Math.exp(-3.8 * dt));
            this.y = lerp(this.y, orbitY, 1 - Math.exp(-3.8 * dt));
            this.facing = Math.cos(time * 1.55) >= 0 ? 1 : -1;
            this.mode = (this.glideCycle % 3.8) > 2.9 ? 'glide' : 'cruise';

            this.combatCooldown -= dt;
            if (this.combatCooldown <= 0) {
              // Pick the highest-priority active bandit near Kael (preferring bandits currently attacking!)
              let best = null;
              let bestScore = Infinity;
              const list = this.bandits.enemies;
              for (let i = 0; i < list.length; i++) {
                const e = list[i];
                if (!e || e.hp <= 0 || e.state === 'dead') continue;
                const ex = e.x + e.w * 0.5;
                const distToKael = Math.abs(ex - px);
                if (distToKael > 560) continue;
                const attackingBonus = (e.state === 'attack') ? -240 : ((e.state === 'chase') ? -80 : 0);
                const score = distToKael + attackingBonus;
                if (score < bestScore) {
                  bestScore = score;
                  best = e;
                }
              }
              if (best) {
                this.combatTarget = best;
                this.combatSub = 'dive';
                this.diveTimer = 0;
              } else {
                this.combatCooldown = 0.5;
              }
            }
          } else if (this.combatSub === 'dive') {
            const tgt = this.combatTarget;
            this.diveTimer += dt;
            if (!tgt || tgt.hp <= 0 || tgt.state === 'dead' || this.diveTimer > 1.8) {
              this.combatSub = 'recover';
              this.combatRecoverTimer = 0.52;
              this.combatTarget = null;
            } else {
              const tx = tgt.x + tgt.w * 0.5;
              const ty = tgt.y + tgt.h * 0.24; // Swoop right at bandit's head & shoulders!
              const dx = tx - this.x;
              const dy = ty - this.y;
              const dist = Math.hypot(dx, dy);
              const diveSpeed = 540;
              if (dist > 1) {
                this.vx = (dx / dist) * diveSpeed;
                this.vy = (dy / dist) * diveSpeed;
                this.x += this.vx * dt;
                this.y += this.vy * dt;
              }
              this.facing = dx >= 0 ? 1 : -1;
              this.mode = 'fast';

              // Leave crisp crimson/azure swoop trail markers during the dive
              if (this.diveTrail.length < 10) {
                this.diveTrail.push({ x: this.x, y: this.y, life: 0, maxLife: 0.22 });
              }

              // Beak/talon strike on contact -> low companion chip damage (4–6 DMG)!
              if (dist < 38) {
                const chipDmg = 4 + Math.floor(Math.random() * 3); // 4, 5, or 6 DMG (low companion chip!)
                const hitDir = this.facing;
                if (typeof this.bandits.applyCompanionPeck === 'function') {
                  this.bandits.applyCompanionPeck(tgt, chipDmg, hitDir);
                }
                this.peckFlash = { x: tx, y: ty, dir: hitDir, life: 0, maxLife: 0.24 };
                // Burst 2 colorful Macaw feathers on strike!
                for (let k = 0; k < 2; k++) {
                  if (this.feathers.length < 12) {
                    this.feathers.push({
                      x: tx, y: ty,
                      vx: -hitDir * (35 + Math.random() * 40),
                      vy: -30 - Math.random() * 45,
                      rot: Math.random() * Math.PI * 2,
                      vrot: (Math.random() - 0.5) * 6,
                      phase: Math.random() * Math.PI * 2,
                      col: k === 0 ? '#ef2634' : '#24b4f5',
                      life: 0, maxLife: 1.4
                    });
                  }
                }
                this.combatSub = 'recover';
                this.combatRecoverTimer = 0.58;
                this.combatTarget = null;
                this.combatCooldown = 2.3 + Math.random() * 0.9; // Natural 2.3–3.2s breather between swoops
              }
            }
          } else if (this.combatSub === 'recover') {
            // Bank smoothly upward out of the strike back into high patrol sky!
            this.combatRecoverTimer -= dt;
            const climbX = this.x + this.facing * 210 * dt;
            const targetSkyY = bridgeGroundY - 178;
            this.x = lerp(this.x, climbX, 1 - Math.exp(-8 * dt));
            this.y = lerp(this.y, targetSkyY, 1 - Math.exp(-4.8 * dt));
            this.mode = 'takeoff';
            if (this.combatRecoverTimer <= 0 || this.y <= targetSkyY + 24) {
              this.combatSub = 'circle';
            }
          }
        }
      } else if (this.phase === 'at_elara') {
        // Soar gracefully high above Elara's Ancient Sakura Tree while Kael defeats the bandits!
        const treeY = (this.bastion ? this.bastion.getUpperPlateauY(ELARA_TREE_X) : -756) - 240;
        const cx = ELARA_TREE_X + Math.sin(time * 1.25) * 115;
        const cy = treeY + Math.cos(time * 2.5) * 18;
        this.x = lerp(this.x, cx, 1 - Math.exp(-3.4 * dt));
        this.y = lerp(this.y, cy, 1 - Math.exp(-3.4 * dt));
        this.facing = Math.cos(time * 1.25) >= 0 ? 1 : -1;
        this.mode = (this.glideCycle % 4.2) > 3.1 ? 'glide' : 'cruise';
        this.waitingAtEdge = false;
        this.hintText = '';
      } else if (this.phase === 'victory') {
        if (this.moonlitCliff && px >= 28320) {
          // Moonlit Winch Cliff & Great Moonlit River: Kiki naturally guides Kael to the next vine/weight/lever/lift!
          const tgt = this.moonlitCliff.getKikiGuideTarget();
          const cx = tgt.x + Math.sin(time * 1.65) * 62;
          const cy = tgt.y + Math.sin(time * 3.1) * 14;
          if (Math.abs(this.x - tgt.x) > 1600 || Math.abs(this.y - tgt.y) > 1200) {
            this.x = tgt.x - 160;
            this.y = tgt.y - 80;
          }
          const prevX = this.x;
          this.x = lerp(this.x, cx, 1 - Math.exp(-3.8 * dt));
          this.y = lerp(this.y, cy, 1 - Math.exp(-3.8 * dt));
          this.facing = (this.x - prevX) >= -0.05 ? 1 : -1;
          this.mode = 'cruise';
          this.waitingAtEdge = false;
          this.hintText = '';
        } else if (this.elaraRescue && this.elaraRescue.courtyardMode) {
          // Post-Boss Pagoda Courtyard Reunion:
          // Before dialogue: hover happily beside Mira waiting for Kael.
          // After dialogue: fly east ahead of Kael leading him & Mira straight to the Moonlit Watermill House!
          const miraX = this.elaraRescue.elaraX || 27005;
          const groundY = this.bastion ? this.bastion.getUpperPlateauY(miraX) : -784;
          const kaelDown = py >= -905 && px > 25600;
          const leadEast = !!(this.elaraRescue.courtyardReunionDone && kaelDown);
          const anchorX = leadEast
            ? Math.min(28680, px + 220)
            : (kaelDown ? ((miraX + px) * 0.5) : miraX);
          const hoverH = leadEast ? 132 : (kaelDown ? 116 : 142);
          const orbitW = leadEast ? 44 : (kaelDown ? 68 : 96);
          const cx = anchorX + Math.sin(time * 1.55) * orbitW;
          const cy = (groundY - hoverH) + Math.sin(time * 3.1) * 14;
          // If Kiki was far away back at Bandit Bridge, swoop smoothly in from the western sky
          if (Math.abs(this.x - anchorX) > 1400) {
            this.x = miraX - 240;
            this.y = groundY - 190;
          }
          const prevX = this.x;
          this.x = lerp(this.x, cx, 1 - Math.exp(-4.2 * dt));
          this.y = lerp(this.y, cy, 1 - Math.exp(-4.2 * dt));
          this.facing = leadEast ? 1 : ((this.x - prevX) >= -0.05 ? 1 : -1);
          this.mode = 'cruise';
          this.waitingAtEdge = false;
          this.hintText = '';
        } else {
          // Celebratory high figure-8 glide & cruise right above freed Elara & Kael!
          const treeY = (this.bastion ? this.bastion.getUpperPlateauY(ELARA_TREE_X) : -756) - 195;
          const cx = (ELARA_TREE_X - 20) + Math.sin(time * 1.45) * 105;
          const cy = treeY + Math.sin(time * 2.9) * 20;
          this.x = lerp(this.x, cx, 1 - Math.exp(-3.8 * dt));
          this.y = lerp(this.y, cy, 1 - Math.exp(-3.8 * dt));
          this.facing = Math.cos(time * 1.45) >= 0 ? 1 : -1;
          this.mode = 'cruise';
          this.waitingAtEdge = false;
          this.hintText = '';
        }
      }

      // 3. Soft drifting crimson & electric-blue Macaw feathers (capped at 12!)
      this.featherSpawnAcc += dt;
      if (this.featherSpawnAcc >= 0.30 && this.phase !== 'failed') {
        this.featherSpawnAcc = 0;
        if (this.feathers.length < 12) {
          const r = Math.random();
          this.feathers.push({
            x: this.x - this.facing * 18 + (Math.random() - 0.5) * 8,
            y: this.y + 4 + (Math.random() - 0.5) * 8,
            vx: -this.facing * (12 + Math.random() * 16),
            vy: 14 + Math.random() * 14,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 2.8,
            phase: Math.random() * Math.PI * 2,
            col: r < 0.5 ? '#ef2634' : (r < 0.8 ? '#24b4f5' : '#7ae044'),
            life: 0,
            maxLife: 1.6 + Math.random() * 0.7
          });
        }
      }
      for (let i = this.feathers.length - 1; i >= 0; i--) {
        const f = this.feathers[i];
        f.life += dt;
        f.x += (f.vx + Math.sin(time * 3.0 + f.phase) * 16) * dt;
        f.y += f.vy * dt;
        f.rot += f.vrot * dt;
        if (f.life >= f.maxLife) this.feathers.splice(i, 1);
      }

      this._syncTimerDom(false, player);
    }

    /**
     * Smoothly animates Kiki's live wingbeats, graceful aerial circle & drifting feathers
     * during in-engine story cutscenes (so Kiki never freezes mid-air!).
     */
    stepCutsceneFlight(dt, anchorX, anchorY, time) {
      this.mode = 'cruise';
      this.waitingAtEdge = false;
      this.simPhase = (this.simPhase + dt * 2.55) % 1;
      const orbitAngle = time * 1.35;
      const targetX = anchorX + Math.sin(orbitAngle) * 118;
      const targetY = anchorY - 148 + Math.sin(orbitAngle * 2.0) * 18;
      const prevX = this.x;
      this.x = lerp(this.x, targetX, Math.min(1, dt * 4.5));
      this.y = lerp(this.y, targetY, Math.min(1, dt * 4.5));
      const dx = this.x - prevX;
      if (Math.abs(dx) > 0.15) this.facing = dx >= 0 ? 1 : -1;

      this.featherSpawnAcc += dt;
      if (this.featherSpawnAcc >= 0.32 && this.feathers.length < 12) {
        this.featherSpawnAcc = 0;
        const r = Math.random();
        this.feathers.push({
          x: this.x - this.facing * 16,
          y: this.y + 4,
          vx: -this.facing * (14 + Math.random() * 14),
          vy: 14 + Math.random() * 12,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 2.6,
          phase: Math.random() * Math.PI * 2,
          col: r < 0.5 ? '#ef2634' : (r < 0.8 ? '#24b4f5' : '#7ae044'),
          life: 0,
          maxLife: 1.5 + Math.random() * 0.6
        });
      }
      for (let i = this.feathers.length - 1; i >= 0; i--) {
        const f = this.feathers[i];
        f.life += dt;
        f.x += (f.vx + Math.sin(time * 3.0 + f.phase) * 14) * dt;
        f.y += f.vy * dt;
        f.rot += f.vrot * dt;
        if (f.life >= f.maxLife) this.feathers.splice(i, 1);
      }
    }

    /**
     * Perches Kiki proudly onto a swaying boat bow / wooden post with folded wings,
     * gentle breathing & hanging tail — zero flying wingbeats while perched!
     */
    stepBoatPerch(dt, perchX, perchY, facing, tiltRad, time) {
      this.mode = 'perched';
      this.waitingAtEdge = false;
      this.simPhase = (this.simPhase + dt * 0.42) % 1;
      this.x = perchX;
      this.y = perchY;
      this.facing = facing >= 0 ? 1 : -1;
      this.perchTilt = typeof tiltRad === 'number' ? tiltRad : 0;

      // Gently fade any remaining aerial feathers from before perching
      for (let i = this.feathers.length - 1; i >= 0; i--) {
        const f = this.feathers[i];
        f.life += dt;
        f.x += (f.vx + Math.sin(time * 3.0 + f.phase) * 14) * dt;
        f.y += f.vy * dt;
        f.rot += f.vrot * dt;
        if (f.life >= f.maxLife) this.feathers.splice(i, 1);
      }
    }

    /**
     * Short crisp wing-flapping flutter flight between the boat's high bow perch
     * and the sheltered boat interior (when ducking under bridges/trees/gates!).
     */
    stepBoatFlutter(dt, x, y, facing, time) {
      this.mode = 'takeoff';
      this.waitingAtEdge = false;
      this.simPhase = (this.simPhase + dt * 4.6) % 1;
      this.x = x;
      this.y = y;
      this.facing = facing >= 0 ? 1 : -1;
      this.perchTilt = 0;

      this.featherSpawnAcc += dt;
      if (this.featherSpawnAcc >= 0.14 && this.feathers.length < 10) {
        this.featherSpawnAcc = 0;
        const r = Math.random();
        this.feathers.push({
          x: this.x - this.facing * 8,
          y: this.y + 4,
          vx: -this.facing * (18 + Math.random() * 18),
          vy: 10 + Math.random() * 14,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 3.5,
          phase: Math.random() * Math.PI * 2,
          col: r < 0.5 ? '#ef2634' : (r < 0.8 ? '#24b4f5' : '#7ae044'),
          life: 0,
          maxLife: 0.9 + Math.random() * 0.4,
        });
      }
      for (let i = this.feathers.length - 1; i >= 0; i--) {
        const f = this.feathers[i];
        f.life += dt;
        f.x += (f.vx + Math.sin(time * 3.0 + f.phase) * 14) * dt;
        f.y += f.vy * dt;
        f.rot += f.vrot * dt;
        if (f.life >= f.maxLife) this.feathers.splice(i, 1);
      }
    }

    /**
     * Direct full-resolution vector renderer for Character Studio / HD video capture
     * (100% identical parrot geometry & kinematics, razor-sharp at any zoom level!).
     */
    drawVector(ctx, x, y, scale) {
      const dir = this.facing >= 0 ? 1 : -1;
      const sc = (typeof scale === 'number' ? scale : 1) * SPRITE_SCALE;
      if (this.mode === 'perched') {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.perchTilt || 0);
        ctx.scale(dir * sc * 0.96, sc * 0.96);
        drawPerchedMacaw(ctx, this.simPhase);
        ctx.restore();
        return;
      }
      const k = evaluateKinematics(this.mode, this.simPhase);
      ctx.save();
      ctx.translate(x, y + k.bodyBob * sc);
      ctx.scale(dir * sc, sc);
      ctx.rotate(k.bodyPitch);
      drawWing(ctx, k, true);
      drawTail(ctx, k);
      drawFeet(ctx, k);
      drawBodyAndHead(ctx);
      drawWing(ctx, k, false);
      ctx.restore();
    }

    /**
     * Renders the user's exact ultra-realistic White Pigeon from the 32-frame silky-smooth cache
     * (grounded naturalist style, zero glow/magic, ~0.03ms per frame!).
     */
    render(fgCtx, camX, camY, logicalW, logicalH, time) {
      const sx = this.x - camX;
      const sy = this.y - camY;

      // 1. Delicate trailing white feathers
      if (this.feathers.length > 0) {
        for (let i = 0; i < this.feathers.length; i++) {
          const f = this.feathers[i];
          const fx = f.x - camX;
          const fy = f.y - camY;
          if (fx < -20 || fx > logicalW + 20 || fy < -20 || fy > logicalH + 20) continue;
          fgCtx.globalAlpha = (1 - f.life / f.maxLife) * 0.84;
          fgCtx.fillStyle = f.col || '#ef2634';
          fgCtx.beginPath();
          fgCtx.ellipse(fx, fy, 3.0, 1.15, f.rot, 0, Math.PI * 2);
          fgCtx.fill();
        }
        fgCtx.globalAlpha = 1;
      }

      // 1B. Subtle Crimson-Azure Aerial Swoop Streak during companion dive attacks!
      if (this.diveTrail.length > 1) {
        fgCtx.save();
        fgCtx.lineCap = 'round';
        for (let i = 1; i < this.diveTrail.length; i++) {
          const p0 = this.diveTrail[i - 1];
          const p1 = this.diveTrail[i];
          const a = Math.max(0, 1 - p1.life / p1.maxLife) * 0.55;
          fgCtx.strokeStyle = i % 2 === 0
            ? `rgba(255, 72, 86, ${a.toFixed(2)})`
            : `rgba(46, 196, 255, ${a.toFixed(2)})`;
          fgCtx.lineWidth = 3.2 * (1 - p1.life / p1.maxLife);
          fgCtx.beginPath();
          fgCtx.moveTo(p0.x - camX, p0.y - camY);
          fgCtx.lineTo(p1.x - camX, p1.y - camY);
          fgCtx.stroke();
        }
        fgCtx.restore();
      }

      // 1C. Crisp Anime Beak/Talon Strike Flash when the Macaw pecks a bandit!
      if (this.peckFlash) {
        const pf = this.peckFlash;
        const u = clamp(pf.life / pf.maxLife, 0, 1);
        const px = pf.x - camX;
        const py = pf.y - camY;
        const a = Math.sin(u * Math.PI);
        const r = 10 + u * 18;
        fgCtx.save();
        fgCtx.globalAlpha = a;
        fgCtx.strokeStyle = '#ff6b78';
        fgCtx.lineWidth = 3.0 * (1 - u * 0.5);
        fgCtx.lineCap = 'round';
        fgCtx.beginPath();
        fgCtx.arc(px, py, r, pf.dir > 0 ? -0.9 : Math.PI - 0.9, pf.dir > 0 ? 0.9 : Math.PI + 0.9);
        fgCtx.stroke();
        fgCtx.strokeStyle = '#fff5c8';
        fgCtx.lineWidth = 1.6;
        fgCtx.beginPath();
        fgCtx.moveTo(px - 10 * (1 - u * 0.3), py - 8);
        fgCtx.lineTo(px + 10 * (1 - u * 0.3), py + 8);
        fgCtx.moveTo(px + 8 * (1 - u * 0.3), py - 9);
        fgCtx.lineTo(px - 8 * (1 - u * 0.3), py + 9);
        fgCtx.stroke();
        fgCtx.restore();
      }

      // 2. Ultra-Realistic Studio Red Macaw (direct Retina vector draw -> razor-sharp, zero bitmap blur!)
      if (sx > -120 && sx < logicalW + 120 && sy > -120 && sy < logicalH + 120) {
        this.drawVector(fgCtx, sx, sy, 1.0);

        // Subtle floating cue pill when waiting at the screen edge or climbing Attalaya
        if (this.hintText && this.waitingAtEdge) {
          const bob = Math.sin(time * 4.8) * 3;
          const bx = clamp(sx, 78, logicalW - 78);
          const by = Math.max(106, sy - 32 + bob);
          fgCtx.save();
          fgCtx.font = '800 11px -apple-system, BlinkMacSystemFont, sans-serif';
          const tw = fgCtx.measureText(this.hintText).width;
          const pw = tw + 20;
          fgCtx.fillStyle = 'rgba(14, 22, 34, 0.88)';
          fgCtx.strokeStyle = 'rgba(255, 224, 238, 0.85)';
          fgCtx.lineWidth = 1.4;
          fgCtx.beginPath();
          fgCtx.roundRect(bx - pw * 0.5, by - 12, pw, 23, 11.5);
          fgCtx.fill();
          fgCtx.stroke();
          fgCtx.fillStyle = '#fff8fb';
          fgCtx.textAlign = 'center';
          fgCtx.textBaseline = 'middle';
          fgCtx.fillText(this.hintText, bx, by);
          fgCtx.restore();
        }
      } else if (this.phase === 'guiding' || this.phase === 'at_elara') {
        // Off-screen directional beacon if player fell far behind or jumped across areas
        const pulse = 0.86 + 0.14 * Math.sin(time * 5.0);
        const isUp = sy < 40;
        const bx = isUp ? clamp(sx, 120, logicalW - 120) : (sx >= logicalW ? logicalW - 96 : 96);
        const by = isUp ? 112 : clamp(sy, 130, logicalH - 120);
        const label = isUp ? 'FOLLOW UP ↑' : (sx >= logicalW ? 'FOLLOW KIKI →' : '← KIKI');
        fgCtx.save();
        fgCtx.globalAlpha = pulse;
        fgCtx.font = '800 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
        const tw = fgCtx.measureText(label).width;
        const pw = tw + 22;
        fgCtx.fillStyle = 'rgba(14, 22, 34, 0.90)';
        fgCtx.strokeStyle = 'rgba(255, 224, 238, 0.85)';
        fgCtx.lineWidth = 1.5;
        fgCtx.beginPath();
        fgCtx.roundRect(bx - pw * 0.5, by - 13, pw, 26, 13);
        fgCtx.fill();
        fgCtx.stroke();
        fgCtx.fillStyle = '#ffffff';
        fgCtx.textAlign = 'center';
        fgCtx.textBaseline = 'middle';
        fgCtx.fillText(label, bx, by);
        fgCtx.restore();
      }
    }
  }

  window.SakuraPigeonGuide = SakuraPigeonGuide;
})();
