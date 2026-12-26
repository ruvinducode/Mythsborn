/**
 * Sakura World — Final Boss Fight System: Shadow Ronin Gang Leader (Kurogane)
 * Mounted on the Evening Sakura Pagoda Top Roof Boss Arena (pagoda.bossArena).
 *
 * Features:
 *  - Exact Clean Cartoon-Anime SVG Rig matching Kael's style (Two-Handed 2-Bone IK Odachi Grip,
 *    3-View 3D Z-Depth Turnaround: Front -> 3/4 Turn Bridge -> Dynamic Leaning Back-View,
 *    Spring-Damper Scarf/Ponytail/Coat/Key physics, Restrained Steel & Ink VFX).
 *  - VERY HARD 2-Phase Shinobi Boss AI (1200 HP, Active Steel Parry, Back-Hop, Gap-Close Sprint).
 *  - Exact 4-Tier Attack Priority & Inverse Damage Scaling:
 *      Priority 1 (Most Frequent ~46%): Normal 4-Hit Two-Handed Combo   -> Lowest per-hit dmg (6-9 HP)
 *      Priority 2 (2nd Frequent  ~27%): Flash Lunge Thrust              -> Medium-High dmg (15 HP)
 *      Priority 3 (3rd Frequent  ~19%): 3D Turn & Blade Rush (2.02s)    -> High dmg (12-19 HP + 11 HP wind slices)
 *      Priority 4 (RARE           ~8%): Super: Shadow Severing Gale     -> MASSIVE dmg (28 HP, Guard-Breaking!)
 *  - Huge Top-Screen Ornate Boss Health Bar + Phase Awakening + Victory Chaos Key Drop.
 */
(function () {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const BOSS_SVG_SCALE = 0.305; // Exact eye-to-eye height match with Kael (0.32)!
  const DEG = Math.PI / 180;

  const clamp = (v, lo, hi) => (v < lo ? lo : (v > hi ? hi : v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOutSine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;
  const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);
  const easeInCubic = (t) => t * t * t;

  function rotPt(px, py, cx, cy, deg) {
    const r = deg * DEG, c = Math.cos(r), s = Math.sin(r);
    const dx = px - cx, dy = py - cy;
    return { x: cx + dx * c - dy * s, y: cy + dx * s + dy * c };
  }
  function rotVec(vx, vy, deg) {
    const r = deg * DEG, c = Math.cos(r), s = Math.sin(r);
    return { x: vx * c - vy * s, y: vx * s + vy * c };
  }
  function solveTwoBoneIK(sx, sy, tx, ty, L1, L2, bendDir) {
    const dx = tx - sx, dy = ty - sy;
    const dRaw = Math.hypot(dx, dy);
    const d = clamp(dRaw, Math.abs(L1 - L2) + 4, L1 + L2 - 0.5);
    const baseAng = Math.atan2(dy, dx);
    const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const a = Math.acos(cosA);
    const shAng = baseAng + bendDir * a;
    return {
      ex: sx + Math.cos(shAng) * L1,
      ey: sy + Math.sin(shAng) * L1,
      wx: sx + (dx / Math.max(0.001, dRaw)) * d,
      wy: sy + (dy / Math.max(0.001, dRaw)) * d
    };
  }

  const POSE_KEYS = ['bobY', 'bodyRot', 'torso', 'head', 'legF', 'kneeF', 'footF', 'legB', 'kneeB', 'footB', 'armF', 'elbowF', 'katana', 'armB', 'elbowB'];

  function sampleTimeline(frames, tNorm) {
    let a = frames[0], b = frames[frames.length - 1];
    for (let i = 0; i < frames.length - 1; i++) {
      if (tNorm >= frames[i].t && tNorm <= frames[i + 1].t) {
        a = frames[i]; b = frames[i + 1];
        break;
      }
    }
    const span = Math.max(0.0001, b.t - a.t);
    const raw = clamp((tNorm - a.t) / span, 0, 1);
    const ease = b.ease === 'snap' ? easeOutQuart(raw)
      : (b.ease === 'in' ? easeInCubic(raw)
        : (b.ease === 'out' ? easeOutCubic(raw)
          : (b.ease === 'lin' ? raw : easeInOutSine(raw))));
    const out = {};
    for (let i = 0; i < POSE_KEYS.length; i++) {
      const k = POSE_KEYS[i];
      out[k] = lerp(a[k] || 0, b[k] || 0, ease);
    }
    return out;
  }

  // =========================================================================
  // AUTHENTIC TWO-HANDED KENJUTSU & 3D Z-TURN KEYFRAME TIMELINES
  // =========================================================================
  const NORMAL_COMBO_FRAMES = [
    { t: 0.00, bobY: 8,   bodyRot: 0, torso: 8,   head: -5,  legF: -18, kneeF: 26, footF: -8,  legB: 20, kneeB: 20, footB: -14, armF: -44,  elbowF: -36, katana: 54 },
    { t: 0.10, ease: 'out',  bobY: 16,  bodyRot: 0, torso: -12, head: 6,   legF: -26, kneeF: 38, footF: -12, legB: 26, kneeB: 30, footB: -18, armF: -136, elbowF: -42, katana: 16 },
    { t: 0.19, ease: 'snap', bobY: 22,  bodyRot: 0, torso: 24,  head: -14, legF: -38, kneeF: 52, footF: -14, legB: 42, kneeB: 20, footB: -36, armF: -8,   elbowF: -22, katana: 64 },
    { t: 0.28, ease: 'out',  bobY: 24,  bodyRot: 0, torso: 26,  head: -16, legF: -40, kneeF: 54, footF: -14, legB: 44, kneeB: 22, footB: -36, armF: 4,    elbowF: -24, katana: 68 },
    { t: 0.39, ease: 'snap', bobY: 6,   bodyRot: 0, torso: -14, head: 7,   legF: -24, kneeF: 28, footF: -4,  legB: 30, kneeB: 24, footB: -24, armF: -132, elbowF: -22, katana: 12 },
    { t: 0.49, ease: 'out',  bobY: 28,  bodyRot: 0, torso: 14,  head: -10, legF: -42, kneeF: 64, footF: -18, legB: 38, kneeB: 48, footB: -28, armF: 18,   elbowF: -64, katana: 112 },
    { t: 0.60, ease: 'snap', bobY: 26,  bodyRot: 0, torso: 26,  head: -16, legF: -44, kneeF: 60, footF: -16, legB: 48, kneeB: 24, footB: -38, armF: -72,  elbowF: -16, katana: 72 },
    { t: 0.72, ease: 'out',  bobY: -44, bodyRot: -4, torso: -18, head: 8,  legF: -44, kneeF: 76, footF: 16,  legB: 24, kneeB: 62, footB: 22,  armF: -156, elbowF: -36, katana: 34 },
    { t: 0.83, ease: 'snap', bobY: 28,  bodyRot: 0, torso: 32,  head: -18, legF: -44, kneeF: 64, footF: -16, legB: 48, kneeB: 22, footB: -38, armF: 8,    elbowF: -18, katana: 56 },
    { t: 1.00, ease: 'out',  bobY: 16,  bodyRot: 0, torso: 14,  head: -8,  legF: -26, kneeF: 36, footF: -10, legB: 30, kneeB: 24, footB: -20, armF: -32,  elbowF: -38, katana: 52 }
  ];

  const SPIN_RUSH_FRAMES = [
    { t: 0.00, bobY: 28,  bodyRot: 0, torso: 22,  head: -14, legF: -42, kneeF: 64, footF: -18, legB: 40, kneeB: 54, footB: -30, armF: 20,   elbowF: -64, katana: 108 },
    { t: 0.12, ease: 'snap', bobY: 8,   bodyRot: 0, torso: -12, head: 6,   legF: -26, kneeF: 32, footF: -6,  legB: 32, kneeB: 24, footB: -26, armF: -136, elbowF: -22, katana: 16 },
    { t: 0.24, ease: 'snap', bobY: 24,  bodyRot: 0, torso: 26,  head: -14, legF: -44, kneeF: 60, footF: -14, legB: 46, kneeB: 26, footB: -36, armF: -76,  elbowF: -12, katana: 74 },
    { t: 0.36, ease: 'out',  bobY: 16,  bodyRot: 0, torso: -10, head: 4,   legF: -30, kneeF: 40, footF: -10, legB: 34, kneeB: 28, footB: -24, armF: -138, elbowF: -38, katana: 22 },
    { t: 0.45, ease: 'snap', bobY: 26,  bodyRot: 0, torso: 26,  head: -16, legF: -44, kneeF: 62, footF: -16, legB: 46, kneeB: 22, footB: -36, armF: -4,   elbowF: -20, katana: 64 },
    { t: 0.55, ease: 'snap', bobY: 10,  bodyRot: 0, torso: -12, head: 6,   legF: -28, kneeF: 36, footF: -8,  legB: 34, kneeB: 26, footB: -26, armF: -128, elbowF: -24, katana: 14 },
    { t: 0.67, ease: 'snap', bobY: 24,  bodyRot: 0, torso: 28,  head: -16, legF: -44, kneeF: 60, footF: -14, legB: 48, kneeB: 24, footB: -38, armF: -76,  elbowF: -12, katana: 74 },
    { t: 0.78, ease: 'out',  bobY: -44, bodyRot: -4, torso: -18, head: 8,  legF: -46, kneeF: 78, footF: 16,  legB: 26, kneeB: 62, footB: 22,  armF: -158, elbowF: -34, katana: 34 },
    { t: 0.87, ease: 'snap', bobY: 32,  bodyRot: 0, torso: 34,  head: -18, legF: -46, kneeF: 68, footF: -18, legB: 50, kneeB: 20, footB: -40, armF: 8,    elbowF: -16, katana: 56 },
    { t: 1.00, ease: 'out',  bobY: 18,  bodyRot: 0, torso: 16,  head: -10, legF: -30, kneeF: 40, footF: -12, legB: 34, kneeB: 26, footB: -24, armF: -32,  elbowF: -40, katana: 52 }
  ];

  const LUNGE_THRUST_FRAMES = [
    { t: 0.00, bobY: 34, bodyRot: 0, torso: 24, head: -16, legF: -44, kneeF: 68, footF: -18, legB: 42, kneeB: 58, footB: -34, armF: 18,  elbowF: -96,  katana: 68 },
    { t: 0.34, ease: 'out',  bobY: 38, bodyRot: 0, torso: 26, head: -18, legF: -46, kneeF: 72, footF: -20, legB: 44, kneeB: 62, footB: -36, armF: 22,  elbowF: -100, katana: 68 },
    { t: 0.48, ease: 'snap', bobY: 26, bodyRot: 0, torso: 30, head: -20, legF: -46, kneeF: 58, footF: -14, legB: 56, kneeB: 8,  footB: -42, armF: -82, elbowF: -8,   katana: 76 },
    { t: 0.76, ease: 'out',  bobY: 28, bodyRot: 0, torso: 28, head: -18, legF: -44, kneeF: 60, footF: -14, legB: 54, kneeB: 14, footB: -38, armF: -80, elbowF: -10,  katana: 76 },
    { t: 1.00, ease: 'inOut', bobY: 14, bodyRot: 0, torso: 12, head: -8, legF: -24, kneeF: 32, footF: -10, legB: 28, kneeB: 22, footB: -18, armF: -38, elbowF: -42,  katana: 54 }
  ];

  const SUPER_GALE_FRAMES = [
    { t: 0.00, bobY: 26, bodyRot: 0, torso: 18, head: -12, legF: -38, kneeF: 58, footF: -16, legB: 36, kneeB: 48, footB: -26, armF: 28,  elbowF: -84, katana: 152, armB: 24,  elbowB: -52 },
    { t: 0.36, ease: 'out',  bobY: 36, bodyRot: 0, torso: 24, head: -16, legF: -44, kneeF: 68, footF: -20, legB: 42, kneeB: 58, footB: -32, armF: 32,  elbowF: -92, katana: 156, armB: 28,  elbowB: -58 },
    { t: 0.45, ease: 'snap', bobY: 24, bodyRot: 0, torso: 32, head: -20, legF: -48, kneeF: 60, footF: -16, legB: 54, kneeB: 16, footB: -40, armF: -16, elbowF: -24, katana: 68,  armB: -48, elbowB: -36 },
    { t: 0.80, ease: 'out',  bobY: 28, bodyRot: 0, torso: 26, head: -16, legF: -44, kneeF: 62, footF: -16, legB: 48, kneeB: 26, footB: -36, armF: -18, elbowF: -28, katana: 66,  armB: -36, elbowB: -42 },
    { t: 1.00, ease: 'inOut', bobY: 12, bodyRot: 0, torso: 8,  head: -5,  legF: -20, kneeF: 28, footF: -8,  legB: 22, kneeB: 20, footB: -16, armF: -40, elbowF: -38, katana: 54,  armB: -12, elbowB: -28 }
  ];

  const BOSS_DEFS_MARKUP = `
    <linearGradient id="boss-blade-steel" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#c3cedb" />
      <stop offset="45%" stop-color="#eef4fa" />
      <stop offset="100%" stop-color="#d5e0ec" />
    </linearGradient>
    <linearGradient id="boss-subtle-air-arc" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#121620" stop-opacity="0" />
      <stop offset="55%" stop-color="#9da8ba" stop-opacity="0.22" />
      <stop offset="90%" stop-color="#dce4f0" stop-opacity="0.46" />
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0.58" />
    </linearGradient>
    <linearGradient id="boss-subtle-thrust-air" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#d2dce8" stop-opacity="0" />
      <stop offset="62%" stop-color="#ccd6e4" stop-opacity="0.16" />
      <stop offset="92%" stop-color="#e4ecf6" stop-opacity="0.38" />
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0.55" />
    </linearGradient>
    <linearGradient id="boss-gale-wave-grad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#0d1018" stop-opacity="0" />
      <stop offset="35%" stop-color="#1c2230" stop-opacity="0.65" />
      <stop offset="76%" stop-color="#cbd6e4" stop-opacity="0.88" />
      <stop offset="95%" stop-color="#ffffff" stop-opacity="0.96" />
      <stop offset="100%" stop-color="#b52034" stop-opacity="0.88" />
    </linearGradient>
    <clipPath id="w-boss-eye-l-clip"><path d="M 3,-275 Q 12,-281.5 22,-275.5 Q 12,-269.5 3,-275 Z" /></clipPath>
    <clipPath id="w-boss-eye-r-clip"><path d="M 32,-275.5 Q 38,-281 44,-275.8 Q 38,-270 32,-275.5 Z" /></clipPath>
  `;

  const BOSS_RIG_MARKUP = `
    <g id="w-boss-wind-gather" style="display:none; pointer-events:none">
      <ellipse id="w-boss-gather-r1" cx="0" cy="0" rx="140" ry="20" fill="none" stroke="#dce4ef" stroke-width="2.4" opacity="0.5" />
      <ellipse id="w-boss-gather-r2" cx="0" cy="0" rx="210" ry="30" fill="none" stroke="#151924" stroke-width="4.5" opacity="0.55" />
      <path d="M -240,-90 Q -120,-120 -18,-155" fill="none" stroke="#e4ecf5" stroke-width="2.2" stroke-linecap="round" opacity="0.58" />
      <path d="M 245,-190 Q 130,-165 20,-152" fill="none" stroke="#e4ecf5" stroke-width="2.0" stroke-linecap="round" opacity="0.52" />
      <path d="M -180,-280 Q -85,-225 -15,-162" fill="none" stroke="#b52034" stroke-width="1.8" stroke-linecap="round" opacity="0.48" />
      <path d="M 210,-55 Q 105,-95 16,-146" fill="none" stroke="#cbd5e3" stroke-width="2.2" stroke-linecap="round" opacity="0.50" />
    </g>

    <g id="w-boss-yaw-back" style="display:none; pointer-events:none">
      <path d="M -230,-168 A 230,42 0 0,1 230,-168" fill="none" stroke="#111520" stroke-width="14" stroke-linecap="round" opacity="0.34" />
      <path d="M -210,-168 A 210,38 0 0,1 210,-168" fill="none" stroke="#a61c2e" stroke-width="4.5" stroke-linecap="round" opacity="0.32" />
      <path d="M -205,-168 A 205,36 0 0,1 205,-168" fill="none" stroke="#dce4f0" stroke-width="1.8" stroke-linecap="round" opacity="0.30" />
    </g>

    <g id="w-boss-flip" transform="scale(1, 1)">
      <g id="w-boss-roll" transform="translate(0, 0) rotate(0, 0, -162)">

        <!-- FRONT / SIDE CANONICAL RIG (Refined Samurai × Ninja Details!) -->
        <g id="w-boss-front-view" stroke-linejoin="round" stroke-linecap="round">
          <g id="w-boss-saya-back">
            <path d="M -16,-156 Q -104,-120 -192,-76" fill="none" stroke="#10151d" stroke-width="11.5" stroke-linecap="round" />
            <path d="M -20,-158 Q -104,-123 -186,-80" fill="none" stroke="#364257" stroke-width="2.2" stroke-linecap="round" />
            <!-- Gold Kurikata cord ring & braided crimson Sageo wrap on scabbard -->
            <line x1="-68" y1="-136" x2="-82" y2="-130" stroke="#9e2030" stroke-width="12" stroke-linecap="butt" />
            <line x1="-73" y1="-134" x2="-77" y2="-132" stroke="#e6b050" stroke-width="13" stroke-linecap="butt" />
            <line x1="-180" y1="-82" x2="-194" y2="-75" stroke="#d9a54a" stroke-width="11.5" stroke-linecap="round" />
          </g>
          <g id="w-boss-leg-back">
            <path d="M -2,-128 L 36,-128 C 44,-96 40,-64 27,-48 C 12,-44 -1,-58 -3,-84 Z" fill="#121720" />
            <g id="w-boss-knee-back">
              <polygon points="4,-56 27,-56 30,-12 10,-12" fill="#121720" />
              <!-- Sleek Dark-Iron Samurai Knee Guard (Suneate) -->
              <path d="M 3,-62 Q 16,-66 29,-60 L 28,-46 Q 16,-43 4,-47 Z" fill="#242c3b" />
              <path d="M 5,-59 Q 16,-62 27,-57" fill="none" stroke="#485670" stroke-width="1.8" />
              <g fill="#8c1f2e">
                <path d="M 5,-46 L 28,-46 L 28,-40 L 5,-40 Z" />
                <path d="M 6,-38 L 28,-29 L 28.5,-23 L 6.5,-32 Z" />
                <path d="M 7.5,-25 L 29,-16 L 29.5,-11 L 8,-19 Z" />
              </g>
              <g id="w-boss-foot-back">
                <path d="M 9,-14 L 30,-14 L 51,-5 Q 56,-2 52,0 L 13,0 Q 9,0 9,-5 Z" fill="#0b0e14" />
                <path d="M 14,-11 L 34,-7" fill="none" stroke="#a62436" stroke-width="2.0" />
              </g>
            </g>
          </g>
          <g id="w-boss-arm-back">
            <path d="M 10,-232 Q 26,-234 34,-220 L 40,-168 Q 29,-159 16,-164 L 6,-210 Z" fill="#171c26" />
            <path d="M 7,-240 Q 26,-244 43,-228 L 46,-208 Q 28,-214 10,-212 Z" fill="#232a38" />
            <path d="M 10,-232 Q 26,-235 41,-223" fill="none" stroke="#45536d" stroke-width="1.8" />
            <path d="M 11,-222 Q 28,-225 44,-214" fill="none" stroke="#b02436" stroke-width="4.0" />
            <g id="w-boss-elbow-back">
              <path d="M 17,-170 L 38,-170 L 39,-124 L 20,-124 Z" fill="#1c222e" />
              <path d="M 18,-154 L 38,-154 L 39,-128 L 19,-128 Z" fill="#ebe3d2" />
              <path d="M 24,-152 L 38,-152 L 39,-131 L 25,-131 Z" fill="#252e3e" />
              <path id="w-boss-hand-b-fist" d="M 20,-125 L 38,-125 L 40,-111 Q 38,-103 31,-102 L 22,-102 Q 17,-104 18,-114 Z" fill="#eab68c" />
              <!-- Expressive Anime Beckoning Hand ("Come up here...") for First-Person Pagoda Cutscene! -->
              <g id="w-boss-hand-b-beckon" style="display:none">
                <path d="M 19,-125 L 37,-125 L 39,-109 Q 36,-102 27,-102 L 20,-104 Q 17,-111 19,-125 Z" fill="#e6ae84" stroke="#7d4a2d" stroke-width="1.3" />
                <g id="w-boss-beckon-fingers" stroke="#7d4a2d" stroke-width="1.25" stroke-linejoin="round" stroke-linecap="round">
                  <path d="M 22,-106 Q 19,-92 26,-86 Q 30,-84 31,-90 Q 28,-96 27,-105 Z" fill="#efb88f" />
                  <path d="M 28,-105 Q 27,-91 34,-85 Q 38,-84 38,-90 Q 35,-96 33,-105 Z" fill="#f3be96" />
                  <path d="M 34,-106 Q 34,-94 40,-89 Q 43,-89 43,-94 Q 40,-99 38,-106 Z" fill="#e8b086" />
                  <path d="M 19,-116 Q 11,-113 12,-105 Q 14,-101 20,-105 Z" fill="#f4c29b" />
                </g>
              </g>
              <!-- Realistic 3-Layer 5-Finger Closed-Fist Key Grip (Key Receive & Pagoda Sky Celebration!) -->
              <g id="w-boss-hand-b-grip" style="display:none">
                <!-- LAYER 1: Palm Heel BEHIND the Golden Key -->
                <path d="M 18,-124 L 38,-124 L 40,-106 Q 37,-100 28,-100 L 19,-102 Q 16,-107 18,-124 Z" fill="#d49668" stroke="#181c24" stroke-width="1.6" />
                <!-- LAYER 2: Golden Chaos Cave Key Gripped Inside All 5 Fingers! -->
                <g id="w-boss-hand-b-key" style="display:none">
                  <circle cx="52" cy="-109" r="22" fill="#ffe082" opacity="0.28" />
                  <path d="M 46,-109 L -6,-109 M 5,-109 L 5,-121 M -3,-109 L -3,-119" fill="none" stroke="#5c340e" stroke-width="7.8" stroke-linecap="round" />
                  <path d="M 46,-109 L -6,-109 M 5,-109 L 5,-121 M -3,-109 L -3,-119" fill="none" stroke="#f7c852" stroke-width="4.6" stroke-linecap="round" />
                  <circle cx="56" cy="-109" r="12" fill="none" stroke="#5c340e" stroke-width="7.0" />
                  <circle cx="56" cy="-109" r="12" fill="none" stroke="#f7c852" stroke-width="4.2" />
                  <circle cx="56" cy="-109" r="4.2" fill="#d42a40" stroke="#fff2b2" stroke-width="1.4" />
                </g>
                <!-- LAYER 3: 4 Curled Clenched Fingers + Locking Thumb IN FRONT of Key Shaft! -->
                <g stroke="#8c5432" stroke-width="1.4" stroke-linejoin="round">
                  <rect x="17.5" y="-116" width="5.4" height="16.5" rx="2.6" fill="#df9f74" />
                  <rect x="23.0" y="-117" width="5.6" height="18.0" rx="2.7" fill="#e8ab80" />
                  <rect x="28.7" y="-117" width="5.8" height="18.2" rx="2.7" fill="#efb489" />
                  <rect x="34.5" y="-116" width="5.6" height="17.0" rx="2.6" fill="#f3bc92" />
                  <!-- 5th Finger: Locking Thumb wrapping firmly over the front fingers -->
                  <path d="M 38,-122 C 42,-115 39,-107 31,-106 C 25,-105 23,-109 26,-112 C 30,-114 34,-116 35,-122 Z" fill="#f6c49c" />
                </g>
              </g>
            </g>
          </g>
          <g id="w-boss-left-forearm-ik" style="display:none; pointer-events:none">
            <path id="w-boss-ik-upper" d="" fill="none" stroke="#151a24" stroke-width="20" stroke-linecap="round" />
            <path id="w-boss-ik-forearm" d="" fill="none" stroke="#1a202c" stroke-width="17" stroke-linecap="round" />
            <path id="w-boss-ik-wrap" d="" fill="none" stroke="#dbd2bf" stroke-width="16" stroke-linecap="butt" />
          </g>
          <g id="w-boss-leg-front">
            <path d="M -36,-128 L 4,-128 C 8,-94 2,-62 -13,-48 C -30,-44 -42,-64 -38,-94 Z" fill="#141923" />
            <path d="M -22,-116 Q -14,-88 -19,-60" fill="none" stroke="#222b3b" stroke-width="1.6" />
            <g id="w-boss-knee-front">
              <polygon points="-30,-56 -7,-56 -6,-12 -28,-12" fill="#141923" />
              <!-- Sleek Dark-Iron Samurai Knee Guard (Suneate) -->
              <path d="M -31,-62 Q -18,-66 -5,-60 L -6,-46 Q -18,-43 -30,-47 Z" fill="#283142" />
              <path d="M -29,-59 Q -18,-62 -7,-57" fill="none" stroke="#536380" stroke-width="1.9" />
              <path d="M -29,-48 Q -18,-46 -7,-48" fill="none" stroke="#c92a3d" stroke-width="2.2" />
              <g fill="#9e2434">
                <path d="M -30,-45 L -7,-45 L -7,-39 L -30,-39 Z" />
                <path d="M -29.5,-37 L -7,-28 L -7,-22 L -29.5,-31 Z" />
                <path d="M -28.5,-25 L -6.5,-16 L -6.5,-11 L -28.5,-19 Z" />
              </g>
              <g id="w-boss-foot-front">
                <path d="M -29,-14 L -6,-14 L 15,-5 Q 20,-2 17,0 L -25,0 Q -29,0 -29,-5 Z" fill="#0b0e14" />
                <path d="M -24,-11 L -2,-7" fill="none" stroke="#c4283a" stroke-width="2.0" />
              </g>
            </g>
          </g>
          <g id="w-boss-skirt">
            <path d="M -38,-164 L 2,-164 L -8,-78 L -54,-86 Z" fill="#1c222d" />
            <path d="M -28,-164 L 0,-164 L -8,-84 L -36,-88 Z" fill="#252d3b" />
            <path d="M -52,-86 L -10,-80" fill="none" stroke="#c4283a" stroke-width="3.4" />
            <path d="M 18,-164 L 42,-164 L 50,-84 L 28,-78 Z" fill="#1c222d" />
            <path d="M 28,-80 L 49,-85" fill="none" stroke="#c4283a" stroke-width="3.2" />
            <!-- Segmented Samurai Kusazuri Waist Tassets with Clean Bevel & Crimson Odoshi -->
            <path d="M -42,-158 L -4,-155 L -8,-128 L -46,-132 Z" fill="#242c3b" />
            <path d="M -43,-145 L -6,-142" fill="none" stroke="#485670" stroke-width="2.0" />
            <path d="M -45,-133 L -8,-130" fill="none" stroke="#c92c3e" stroke-width="3.6" />
            <path d="M -45,-129 L -8,-126" fill="none" stroke="#e6b050" stroke-width="1.6" />
            <path d="M 6,-155 L 42,-158 L 45,-132 L 9,-128 Z" fill="#242c3b" />
            <path d="M 7,-142 L 43,-145" fill="none" stroke="#485670" stroke-width="2.0" />
            <path d="M 9,-130 L 45,-133" fill="none" stroke="#c92c3e" stroke-width="3.6" />
            <path d="M 9,-126 L 45,-129" fill="none" stroke="#e6b050" stroke-width="1.6" />
            <!-- Braided Crimson-Gold Sageo Waist Cord Tassel -->
            <path d="M -2,-156 C -8,-138 -10,-120 -6,-106 M 4,-156 C 8,-138 10,-122 6,-110" fill="none" stroke="#e6b050" stroke-width="2.4" />
            <circle cx="-6" cy="-106" r="3.3" fill="#c4283a" />
            <circle cx="6" cy="-110" r="3.1" fill="#c4283a" />
            <g id="w-boss-chaos-key" transform="translate(29, -156) rotate(-14)">
              <circle cx="0" cy="10" r="14" fill="#ffd478" opacity="0.26" />
              <circle cx="0" cy="4" r="6.5" fill="none" stroke="#f0bc58" stroke-width="3.5" />
              <line x1="0" y1="10.5" x2="0" y2="30" stroke="#f0bc58" stroke-width="3.5" />
              <path d="M 0,21 L 8,21 M 0,27 L 6.5,27" stroke="#f0bc58" stroke-width="2.9" />
            </g>
          </g>
          <g id="w-boss-torso">
            <path d="M -22,-240 L 26,-238 L 30,-156 Q 4,-152 -22,-156 Z" fill="#e6dece" />
            <path d="M -16,-238 L 12,-200 L 2,-180 L -18,-180 Z" fill="#d4cab5" />
            <path d="M -38,-242 L -10,-238 L 4,-158 L -40,-158 Z" fill="#1d232e" />
            <path d="M 18,-238 L 36,-234 L 43,-158 L 18,-158 Z" fill="#1d232e" />
            <!-- Layered Samurai Dō Chest Cuirass with Clean Cel Shine -->
            <path d="M -32,-232 L 32,-229 L 35,-174 Q 0,-168 -34,-174 Z" fill="#232a38" />
            <path d="M -28,-228 L -6,-226 L -12,-178 L -30,-179 Z" fill="#303b4f" opacity="0.52" />
            <path d="M -31,-226 Q 0,-221 31,-224" fill="none" stroke="#50607c" stroke-width="2.2" />
            <path d="M -32,-208 Q 0,-203 33,-206" fill="none" stroke="#39465d" stroke-width="1.9" />
            <path d="M -33,-190 Q 0,-185 34,-188" fill="none" stroke="#39465d" stroke-width="1.9" />
            <!-- Diagonal Crimson Sash + Refined Golden Crescent-Sakura Clan Emblem -->
            <path d="M -28,-234 L 30,-176" fill="none" stroke="#a62234" stroke-width="7.4" />
            <path d="M -26,-234 L 31,-178" fill="none" stroke="#d93c4f" stroke-width="1.8" />
            <circle cx="8" cy="-205" r="9.4" fill="#151923" stroke="#f0bc58" stroke-width="2.4" />
            <path d="M 3,-207 Q 8,-213 13,-207 Q 8,-204 3,-207 Z" fill="#ffe184" />
            <circle cx="8" cy="-201.5" r="2.7" fill="#d42c40" />
            <!-- Ornate Crimson Samurai Obi Waist Sash + Layered Gold Buckle -->
            <path d="M -41,-172 Q 0,-165 42,-172 L 43,-154 Q 0,-147 -42,-154 Z" fill="#941f2e" />
            <path d="M -39,-167 Q 0,-161 40,-167" fill="none" stroke="#d4364a" stroke-width="2.0" />
            <path d="M -39,-160 Q 0,-155 40,-160" fill="none" stroke="#5e121c" stroke-width="2.0" />
            <rect x="-8" y="-170" width="22" height="14" rx="3.2" fill="#e6b050" />
            <rect x="-4" y="-167" width="14" height="8" rx="2" fill="#9e2030" />
            <circle cx="3" cy="-163" r="2.5" fill="#ffe899" />
          </g>
          <g id="w-boss-scarf">
            <g id="w-boss-scarf-tail">
              <path d="M -22,-248 C -56,-252 -84,-238 -116,-220 L -132,-224 L -124,-206 C -94,-205 -64,-226 -20,-234 Z" fill="#5e121e" />
              <path d="M -20,-256 C -54,-272 -84,-270 -116,-252 C -138,-240 -158,-242 -176,-260 C -166,-238 -152,-222 -128,-222 C -100,-222 -74,-242 -46,-240 C -34,-239 -26,-237 -18,-235 Z" fill="#9a1f2f" />
              <path d="M -26,-252 C -58,-262 -84,-258 -114,-244" fill="none" stroke="#d43a4b" stroke-width="2.2" />
            </g>
            <path d="M -36,-244 Q 2,-228 38,-240 Q 42,-232 34,-224 Q 4,-215 -32,-227 Q -40,-234 -36,-244 Z" fill="#9a1f2f" />
            <path d="M -31,-234 Q 2,-221 34,-230" fill="none" stroke="#5e121e" stroke-width="2.0" />
            <path d="M -26,-227 Q 2,-218 28,-225" fill="none" stroke="#e6b050" stroke-width="1.5" opacity="0.78" />
          </g>
          <g id="w-boss-head-pivot">
            <g id="w-boss-ponytail">
              <path d="M -22,-292 C -54,-296 -76,-282 -98,-260 L -80,-260 L -90,-244 C -64,-249 -42,-266 -18,-274 Z" fill="#12161e" />
              <path d="M -30,-288 C -52,-288 -68,-279 -84,-264" fill="none" stroke="#2c374c" stroke-width="2.0" />
              <!-- Crimson hair-tie ribbon at ponytail base -->
              <path d="M -26,-284 Q -40,-277 -48,-268" fill="none" stroke="#c4283a" stroke-width="2.6" />
              <rect x="-26" y="-292" width="7" height="12" rx="2.5" fill="#c4283a" transform="rotate(-12, -22, -286)" />
            </g>
            <path d="M -22,-298 L -46,-288 L -34,-280 L -42,-266 L -18,-264 L -8,-296 Z" fill="#12161e" />
            <path d="M -11,-258 L 13,-257 L 14,-236 Q 2,-232 -11,-238 Z" fill="#eab68c" />
            <path d="M -11,-258 L 13,-257 L 13,-248 Q 2,-247 -11,-252 Z" fill="#cc8d60" />
            <ellipse cx="-24" cy="-274" rx="6.4" ry="8.8" fill="#eab68c" />
            <!-- Clean Borderless Anime Face + Subtle Cel Shadow -->
            <path d="M -16,-300 L 42,-298 C 46,-290 47,-281 49,-274 C 50,-268 47.5,-260 43.5,-253 C 37.5,-243.5 27.5,-240.5 16,-241.5 C 0,-243 -12,-252 -16,-266 C -18,-278 -17.5,-290 -16,-300 Z" fill="#eab68c" />
            <path d="M -15,-299 L 41,-297 L 43,-285 Q 12,-281 -16,-286 Z" fill="#ce8f62" opacity="0.50" />
            <path d="M -13,-266 C -7,-252 4,-245 18,-244 C 26,-243.5 34,-245 39,-249 C 31,-247 19,-247 7,-251 C -3,-255 -10,-260 -13,-266 Z" fill="#d4966a" opacity="0.45" />
            <!-- Clean Anime Cheek Scar -->
            <path d="M 11,-264 L 24,-254" fill="none" stroke="#a63642" stroke-width="2.1" />
            <!-- Sharp Anime Eyebrows -->
            <path d="M 2,-284.5 L 22.5,-279.2" fill="none" stroke="#11151c" stroke-width="3.0" />
            <path d="M 31.5,-279.8 L 44.5,-284.5" fill="none" stroke="#11151c" stroke-width="2.7" />
            <path d="M 33,-268.5 L 37,-264 Q 37.2,-262.2 33.8,-261.5" fill="none" stroke="#a6643a" stroke-width="1.8" />
            <g id="w-boss-mouth-calm"><path d="M 19.5,-253.5 Q 29,-256.5 36.5,-253" fill="none" stroke="#854828" stroke-width="2.3" /></g>
            <!-- Confident Challenging Anime Smirk for First-Person Pagoda Roof Cutscene -->
            <g id="w-boss-mouth-smirk" style="display:none">
              <path d="M 17.5,-254.2 C 25.5,-252.8 32.5,-254.8 39.2,-258.4" fill="none" stroke="#6b341b" stroke-width="2.5" stroke-linecap="round" />
              <path d="M 20.5,-253.6 C 27.5,-252.2 33.0,-253.5 37.8,-256.8 L 35.8,-254.0 C 31.4,-251.4 25.2,-251.2 20.5,-253.6 Z" fill="#fff4ea" opacity="0.88" />
              <path d="M 24.5,-250.2 Q 30.5,-249.4 34.8,-251.4" fill="none" stroke="#a6643a" stroke-width="1.3" opacity="0.65" />
            </g>
            <g id="w-boss-mouth-roar" style="display:none">
              <path d="M 19,-255 Q 29,-258 38,-254 C 38,-246 33,-243 26,-243 C 20,-243 18,-248 19,-255 Z" fill="#521420" />
              <path d="M 21,-254 Q 29,-256 36,-253 L 35,-250.5 L 21,-251 Z" fill="#f7f2ea" />
            </g>
            <!-- Crisp Anime Eyes (Crimson-Gold Iris + Pupil + Clean White Catchlight) -->
            <g id="w-boss-eye-l">
              <path d="M 3,-274.5 Q 12,-281 21.5,-275 Q 12,-269 3,-274.5 Z" fill="#ffffff" />
              <g clip-path="url(#w-boss-eye-l-clip)">
                <circle cx="14.2" cy="-274.8" r="6.2" fill="#ff4256" opacity="0.32" />
                <circle cx="14.2" cy="-274.8" r="4.9" fill="#e63046" />
                <circle cx="14.6" cy="-274.8" r="2.4" fill="#ffd96e" />
                <circle cx="14.8" cy="-274.8" r="1.1" fill="#18080c" />
                <circle cx="12.3" cy="-276.5" r="1.2" fill="#ffffff" />
              </g>
              <path d="M 2,-274.5 Q 12,-282.2 22.6,-275" fill="none" stroke="#11151c" stroke-width="2.8" />
            </g>
            <g id="w-boss-eye-r">
              <path d="M 32,-275 Q 38,-280.5 43.5,-275.3 Q 38,-269.5 32,-275 Z" fill="#ffffff" />
              <g clip-path="url(#w-boss-eye-r-clip)">
                <circle cx="38.2" cy="-275.2" r="5.2" fill="#ff4256" opacity="0.32" />
                <circle cx="38.2" cy="-275.2" r="4.1" fill="#e63046" />
                <circle cx="38.5" cy="-275.2" r="2.0" fill="#ffd96e" />
                <circle cx="38.7" cy="-275.2" r="0.95" fill="#18080c" />
                <circle cx="36.7" cy="-276.7" r="1.0" fill="#ffffff" />
              </g>
              <path d="M 31,-275 Q 38,-281.8 44.6,-275.4" fill="none" stroke="#11151c" stroke-width="2.6" />
            </g>
            <!-- Narrowed Challenging Gaze Eyelids + Piercing Sunset Eye Glow (Cutscene Only) -->
            <g id="w-boss-eye-narrow" style="display:none">
              <path d="M 2,-281 L 23.2,-277.6 L 22.8,-274.2 Q 12,-276.6 2,-274.8 Z" fill="#18121e" opacity="0.92" />
              <path d="M 30.6,-277.6 L 45.2,-281 L 44.6,-275.0 Q 38,-276.8 31,-274.6 Z" fill="#18121e" opacity="0.92" />
              <ellipse cx="14.6" cy="-274.2" rx="4.4" ry="2.2" fill="#ff5442" opacity="0.72" />
              <circle cx="14.8" cy="-274.2" r="1.8" fill="#ffe484" />
              <ellipse cx="38.5" cy="-274.6" rx="3.7" ry="1.9" fill="#ff5442" opacity="0.72" />
              <circle cx="38.7" cy="-274.6" r="1.5" fill="#ffe484" />
            </g>
            <path d="M -22,-302 L 44,-299 L 46,-288 L 37,-294 L 29,-289 L 20,-296 L 12,-287 L 2,-294 L -10,-276 L -18,-288 Z" fill="#12161e" />
            <!-- Refined Samurai War-Hat (Kasa) with Subtle Bamboo Ribs & Gleaming Horns (No Black Outer Border) -->
            <g transform="translate(0, -5)">
              <path d="M -82,-297 Q 8,-276 92,-287 Q 96,-289 91,-291 Q 8,-282 -82,-300 Z" fill="#0d1016" />
              <path d="M 8,-356 L -84,-302 Q -88,-298 -82,-295 Q 8,-279 92,-287 Q 98,-288 93,-292 Z" fill="#212734" />
              <path d="M 8,-356 L 93,-292 Q 52,-284 8,-285 Z" fill="#2e384b" />
              <path d="M 10,-352 L 56,-290 L 35,-287 Z" fill="#3c4963" opacity="0.36" />
              <!-- Subtle Bamboo-Weave Ribs -->
              <g stroke="#141923" stroke-width="1.3" opacity="0.40">
                <line x1="8" y1="-354" x2="-48" y2="-296" />
                <line x1="8" y1="-354" x2="-16" y2="-290" />
                <line x1="8" y1="-354" x2="20" y2="-287" />
                <line x1="8" y1="-354" x2="54" y2="-289" />
              </g>
              <path d="M -42,-324 Q 8,-315 54,-320" fill="none" stroke="#151b26" stroke-width="3.0" opacity="0.72" />
              <path d="M -26,-336 Q 8,-330 40,-333" fill="none" stroke="#e6b050" stroke-width="1.8" opacity="0.85" />
              <path d="M -80,-297 Q 8,-281 91,-289" fill="none" stroke="#c4283a" stroke-width="4.3" />
              <path d="M -76,-300 Q 8,-285 88,-292" fill="none" stroke="#f0bc58" stroke-width="1.4" opacity="0.82" />
              <path d="M 10,-350 C -2,-368 -18,-375 -26,-372 C -12,-367 -2,-359 4,-348 Z" fill="#f0bc58" />
              <path d="M 12,-350 C 26,-368 42,-374 52,-369 C 38,-364 25,-357 18,-347 Z" fill="#f0bc58" />
              <path d="M 12,-350 C 24,-365 38,-371 48,-368" fill="none" stroke="#fff3c4" stroke-width="1.6" />
              <circle cx="11" cy="-348" r="5.9" fill="#c4283a" stroke="#f0bc58" stroke-width="2.2" />
              <circle cx="11" cy="-348" r="2.1" fill="#ffe699" />
            </g>
          </g>
          <g id="w-boss-arm-front">
            <path d="M -36,-232 Q -20,-238 -10,-224 L -14,-168 Q -26,-160 -38,-170 L -43,-214 Z" fill="#1a202c" />
            <!-- Refined 3-Tier Segmented Samurai Sode Shoulder Armor -->
            <path d="M -45,-240 Q -24,-246 -7,-232 L -9,-204 Q -28,-212 -48,-208 Z" fill="#262e3d" />
            <path d="M -42,-237 Q -26,-242 -11,-231 L -12,-225 Q -26,-234 -43,-231 Z" fill="#37435a" opacity="0.55" />
            <path d="M -43,-234 Q -25,-239 -9,-228" fill="none" stroke="#50607c" stroke-width="1.9" />
            <path d="M -44,-224 Q -26,-229 -10,-218" fill="none" stroke="#c92a3d" stroke-width="4.2" />
            <path d="M -46,-214 Q -28,-218 -10,-210" fill="none" stroke="#39465d" stroke-width="1.8" />
            <path d="M -46,-208 Q -28,-212 -10,-204" fill="none" stroke="#f0bc58" stroke-width="2.2" />
            <g id="w-boss-elbow-front">
              <path d="M -37,-172 L -15,-172 L -15,-124 L -35,-124 Z" fill="#1c222e" />
              <path d="M -36,-154 L -15,-154 L -15,-128 L -35,-128 Z" fill="#ebe3d2" />
              <path d="M -36,-154 L -27,-154 L -27,-128 L -35,-128 Z" fill="#d4c7ae" />
              <!-- Sleek Armored Iron Kote Forearm Vambrace Plate -->
              <path d="M -37,-156 L -24,-156 L -23,-130 L -36,-130 Z" fill="#262f40" />
              <path d="M -35,-153 L -26,-153 L -25,-133" fill="none" stroke="#4f5f7a" stroke-width="1.6" />
              <path d="M -36,-132 L -23,-132" fill="none" stroke="#c92a3d" stroke-width="2.2" />
              <g id="w-boss-katana-hand" transform="translate(-22, -116) rotate(12)">
                <g id="w-boss-blade-sheen" style="display:none">
                  <path d="M 12,-7 Q 145,-15 276,-4 L 254,5 Q 136,2 12,5 Z" fill="#dce5f0" opacity="0.24" />
                </g>
                <rect x="-58" y="-4.6" width="64" height="9.2" rx="2.6" fill="#131720" />
                <path d="M -51,-3.8 L -45,3.8 M -41,-3.8 L -35,3.8 M -31,-3.8 L -25,3.8 M -21,-3.8 L -15,3.8 M -11,-3.8 L -5,3.8" stroke="#b52436" stroke-width="2.1" />
                <rect x="-60" y="-5" width="6" height="10" rx="1.8" fill="#e0ab4e" />
                <ellipse cx="8" cy="0" rx="3.9" ry="12.8" fill="#e0ab4e" />
                <!-- Golden Habaki Blade Collar -->
                <rect x="10" y="-5.2" width="11" height="10.4" rx="1.4" fill="#e8b454" />
                <path d="M 20,-4.6 Q 146,-12.5 270,-3.2 L 250,4.8 Q 140,1.6 20,4.4 Z" fill="url(#boss-blade-steel)" />
                <path d="M 20,-4.6 Q 146,-12.5 270,-3.2 L 260,-0.8 Q 144,-8.0 20,-1.6 Z" fill="#ffffff" />
                <path d="M 24,-1.0 Q 52,-4.6 80,-2.8 Q 108,-6.0 136,-4.0 Q 164,-6.8 192,-4.4 Q 220,-6.2 252,-2.2" fill="none" stroke="#b9c8dc" stroke-width="1.0" opacity="0.45" />
                <path d="M 20,2.0 Q 140,0.2 250,3.6 L 250,4.8 Q 140,1.6 20,4.4 Z" fill="#465366" />
                <g id="w-boss-left-grip-hand" transform="translate(-38, 0)">
                  <rect x="-9" y="-8.5" width="18" height="17" rx="5.5" fill="#e2ab80" />
                  <path d="M -4,-8 L -4,8 M 1,-8 L 1,8 M 6,-8 L 6,8" stroke="#b5774c" stroke-width="1.3" />
                </g>
              </g>
              <path d="M -35,-125 L -15,-125 L -12,-111 Q -14,-103 -22,-102 L -31,-102 Q -37,-104 -36,-114 Z" fill="#eab68c" />
              <path d="M -30,-110 L -30,-103 M -24,-110 L -24,-103 M -18,-110 L -18,-103" stroke="#be7e52" stroke-width="1.4" />
            </g>
          </g>
        </g>

        <!-- 3/4 DYNAMIC TURNING BRIDGE VIEW -->
        <g id="w-boss-turn-3q" style="display:none" stroke-linejoin="round" stroke-linecap="round">
          <g>
            <path d="M -38,-126 L -6,-126 C -14,-90 -24,-62 -36,-50 L -50,-56 Z" fill="#11161f" />
            <polygon points="-46,-54 -24,-54 -34,-12 -52,-12" fill="#11161f" />
            <path d="M -46,-44 L -26,-44 L -28,-38 L -48,-38 Z M -48,-30 L -29,-30 L -31,-24 L -50,-24 Z" fill="#8c1f2e" />
            <path d="M -52,-14 L -32,-14 L -18,-4 Q -16,0 -26,0 L -52,0 Z" fill="#0b0e14" />
            <path d="M 0,-126 L 34,-126 C 46,-94 48,-64 36,-48 L 12,-52 Z" fill="#141923" />
            <polygon points="14,-54 38,-54 44,-12 22,-12" fill="#141923" />
            <path d="M 16,-44 L 39,-44 L 40,-38 L 17,-38 Z M 19,-30 L 42,-30 L 43,-24 L 20,-24 Z" fill="#9e2434" />
            <path d="M 20,-14 L 46,-14 L 62,-4 Q 65,0 52,0 L 22,0 Z" fill="#0b0e14" />
          </g>
          <g id="w-boss-t3q-upper" transform="rotate(20, 0, -158)">
            <path d="M -40,-162 L 38,-162 L 72,-82 L -62,-86 Z" fill="#1b212d" />
            <path d="M -24,-160 L 26,-160 L 46,-84 L -36,-88 Z" fill="#232b3a" />
            <path d="M -58,-86 L 68,-82" fill="none" stroke="#c4283a" stroke-width="3.6" />
            <g transform="translate(-44, -150) rotate(42)">
              <circle cx="0" cy="4" r="6" fill="none" stroke="#f0bc58" stroke-width="3.2" />
              <line x1="0" y1="10" x2="0" y2="28" stroke="#f0bc58" stroke-width="3.2" />
              <path d="M 0,20 L 7,20 M 0,25 L 6,25" stroke="#f0bc58" stroke-width="2.6" />
            </g>
            <path d="M -36,-238 L 36,-236 L 34,-158 L -34,-158 Z" fill="#1d232e" />
            <path d="M -28,-228 L 28,-226 L 26,-172 L -28,-172 Z" fill="#242c3b" />
            <path d="M -28,-230 L 26,-174" fill="none" stroke="#9e2232" stroke-width="6.8" />
            <path d="M -38,-170 Q 0,-163 38,-170 L 40,-152 Q 0,-145 -40,-152 Z" fill="#941f2e" />
            <path d="M -48,-240 Q -24,-248 -4,-232 L -8,-204 Q -30,-212 -52,-208 Z" fill="#283142" />
            <path d="M -47,-222 Q -26,-227 -8,-216" fill="none" stroke="#c92a3d" stroke-width="4.0" />
            <path d="M -34,-242 Q 0,-226 34,-240 Q 38,-230 30,-223 Q 0,-214 -30,-224 Z" fill="#9a1f2f" />
            <path d="M 6,-240 C 64,-256 116,-244 182,-262 C 162,-232 114,-220 62,-224 C 34,-226 16,-228 0,-230 Z" fill="#9a1f2f" />
            <path d="M -24,-296 L 18,-296 C 24,-282 22,-260 10,-244 C -8,-244 -24,-254 -26,-270 Z" fill="#12161e" />
            <path d="M 4,-294 L 30,-292 C 33,-280 32,-262 24,-250 C 16,-244 6,-246 0,-254 Z" fill="#eab68c" />
            <path d="M 14,-276 Q 21,-280 27,-275.5 Q 21,-271 14,-276 Z" fill="#ffffff" />
            <circle cx="22" cy="-275.8" r="3.4" fill="#e63046" />
            <circle cx="22.3" cy="-275.8" r="1.4" fill="#ffd96e" />
            <circle cx="20.8" cy="-277" r="0.8" fill="#ffffff" />
            <path d="M -4,-282 C 42,-292 86,-282 124,-258 L 98,-258 L 110,-242 C 70,-248 34,-260 -6,-268 Z" fill="#12161e" />
            <g id="w-boss-t3q-mouth-calm"><path d="M 15,-264 Q 21,-262 27,-264" fill="none" stroke="#854828" stroke-width="1.9" /></g>
            <g id="w-boss-t3q-mouth-roar" style="display:none">
              <path d="M 15,-265 Q 21,-267 27,-265 C 27,-261 24,-259 21,-259 C 17,-259 15,-261 15,-265 Z" fill="#521420" />
              <path d="M 17,-264 Q 21,-265 25,-264 L 24,-262 L 17,-262 Z" fill="#f7f2ea" />
            </g>
            <g transform="translate(2, -6) rotate(4, 0, -305)">
              <path d="M 2,-356 L -88,-296 Q 2,-278 92,-292 Z" fill="#1f2532" />
              <path d="M 2,-356 L 92,-292 Q 46,-283 2,-285 Z" fill="#2d3648" />
              <path d="M -86,-297 Q 2,-279 90,-293" fill="none" stroke="#c4283a" stroke-width="4.2" />
              <path d="M 2,-350 C -10,-368 -26,-375 -34,-372 C -20,-367 -10,-359 -4,-348 Z" fill="#e8b454" />
              <path d="M 5,-350 C 18,-368 34,-374 44,-369 C 30,-364 17,-357 10,-347 Z" fill="#e8b454" />
            </g>
            <g id="w-boss-t3q-katana" transform="translate(14, -172) rotate(-6)">
              <rect x="-56" y="-4.5" width="62" height="9" rx="2.5" fill="#131720" />
              <ellipse cx="8" cy="0" rx="3.8" ry="12" fill="#e0ab4e" />
              <path d="M 12,-4.8 Q 144,-13 272,-3.2 L 252,4.8 Q 138,1.8 12,4.4 Z" fill="url(#boss-blade-steel)" />
              <path d="M 12,-4.8 Q 144,-13 272,-3.2 L 262,-0.8 Q 142,-8 12,-1.6 Z" fill="#ffffff" />
              <rect x="-40" y="-8" width="17" height="16" rx="5" fill="#e2ab80" />
              <rect x="-14" y="-8" width="17" height="16" rx="5" fill="#eab68c" />
            </g>
          </g>
        </g>

        <!-- DYNAMIC LEANING BACK-VIEW RIG -->
        <g id="w-boss-back-view" style="display:none" stroke-linejoin="round" stroke-linecap="round">
          <g>
            <path d="M -42,-126 L -8,-126 C -18,-92 -30,-62 -44,-48 L -58,-54 Z" fill="#11161f" />
            <polygon points="-52,-52 -28,-52 -34,-12 -54,-12" fill="#11161f" />
            <path d="M -52,-44 L -30,-44 L -31,-38 L -53,-38 Z M -53,-30 L -32,-30 L -33,-24 L -54,-24 Z" fill="#8c1f2e" />
            <path d="M -56,-14 L -32,-14 L -26,-2 Q -30,0 -56,0 Z" fill="#0b0e14" />
            <path d="M 2,-126 L 38,-126 C 54,-96 60,-66 48,-48 L 22,-52 Z" fill="#141923" />
            <polygon points="24,-54 50,-54 64,-12 40,-12" fill="#141923" />
            <path d="M 28,-44 L 54,-44 L 56,-38 L 30,-38 Z M 33,-30 L 59,-30 L 61,-24 L 35,-24 Z" fill="#9e2434" />
            <path d="M 38,-14 L 66,-14 L 80,-4 Q 82,0 68,0 L 40,0 Z" fill="#0b0e14" />
          </g>
          <g id="w-boss-back-upper" transform="rotate(16, 0, -158)">
            <g id="w-boss-back-katana" transform="translate(0, -162) rotate(-8)">
              <path d="M 18,-5 Q 148,-13 272,-3 L 252,5 Q 140,2 18,4 Z" fill="url(#boss-blade-steel)" />
              <path d="M 18,-5 Q 148,-13 272,-3 L 262,-0.5 Q 144,-8 18,-1.5 Z" fill="#ffffff" />
              <rect x="-48" y="-4.5" width="60" height="9" rx="2.5" fill="#131720" />
              <ellipse cx="14" cy="0" rx="3.8" ry="12" fill="#d8a54a" />
              <rect x="-32" y="-8" width="17" height="16" rx="5" fill="#e2ab80" />
              <rect x="-8" y="-8" width="17" height="16" rx="5" fill="#eab68c" />
            </g>
            <path d="M -42,-162 L 44,-162 L 74,-78 L -64,-82 Z" fill="#1a202b" />
            <path d="M -26,-160 L 28,-160 L 44,-82 L -36,-86 Z" fill="#222a38" />
            <path d="M -60,-84 L 70,-80" fill="none" stroke="#b82436" stroke-width="3.6" />
            <g transform="translate(-44, -150) rotate(44)">
              <circle cx="0" cy="4" r="6" fill="none" stroke="#f0bc58" stroke-width="3.2" />
              <line x1="0" y1="10" x2="0" y2="28" stroke="#f0bc58" stroke-width="3.2" />
              <path d="M 0,20 L 7,20 M 0,25 L 6,25" stroke="#f0bc58" stroke-width="2.6" />
            </g>
            <path d="M -44,-238 L 44,-238 L 40,-158 L -40,-158 Z" fill="#1d232e" />
            <path d="M -36,-230 L 36,-230 L 34,-172 L -34,-172 Z" fill="#232a38" />
            <path d="M -34,-232 L 32,-172" fill="none" stroke="#9e2232" stroke-width="7.0" />
            <path d="M -58,-238 Q -38,-246 -22,-232 L -24,-204 Q -42,-210 -60,-206 Z" fill="#262e3d" />
            <path d="M -57,-220 Q -40,-225 -24,-216" fill="none" stroke="#c4283a" stroke-width="4.0" />
            <path d="M 58,-238 Q 38,-246 22,-232 L 24,-204 Q 42,-210 60,-206 Z" fill="#262e3d" />
            <path d="M 57,-220 Q 40,-225 24,-216" fill="none" stroke="#c4283a" stroke-width="4.0" />
            <path d="M -42,-170 Q 0,-164 42,-170 L 44,-152 Q 0,-146 -44,-152 Z" fill="#941f2e" />
            <rect x="-14" y="-171" width="28" height="17" rx="5" fill="#781725" />
            <path d="M -36,-242 Q 0,-226 36,-242 Q 40,-232 32,-224 Q 0,-214 -32,-224 Z" fill="#941f2e" />
            <path d="M 10,-238 C 72,-252 132,-234 196,-256 C 174,-224 124,-212 68,-218 C 38,-222 18,-226 4,-228 Z" fill="#941f2e" />
            <path d="M -22,-294 L 22,-294 L 26,-252 Q 0,-244 -26,-252 Z" fill="#12161e" />
            <path d="M 4,-276 C 52,-288 94,-276 130,-252 L 104,-252 L 116,-236 C 74,-242 38,-256 2,-264 Z" fill="#12161e" />
            <g transform="translate(0, -5) rotate(3, 0, -305)">
              <path d="M 0,-356 L -90,-294 Q 0,-276 90,-294 Z" fill="#1d2330" />
              <path d="M 0,-356 L 90,-294 Q 44,-284 0,-285 Z" fill="#273040" />
              <path d="M -88,-295 Q 0,-277 88,-295" fill="none" stroke="#b82436" stroke-width="4.2" />
              <path d="M -2,-350 C -14,-368 -30,-375 -38,-372 C -24,-367 -14,-359 -8,-348 Z" fill="#d9a54a" />
              <path d="M 2,-350 C 14,-368 30,-375 38,-372 C 24,-367 14,-359 8,-348 Z" fill="#d9a54a" />
            </g>
          </g>
        </g>

      </g>
    </g>

    <!-- SUBTLE RESTRAINED VFX (MINIMAL WHITE ON NORMAL / SPIN / THRUST!) -->
    <g id="w-boss-steel-arc" style="display:none; pointer-events:none">
      <path d="M -20,-315 A 255,255 0 0,1 268,-45" fill="none" stroke="#10141e" stroke-width="18" stroke-linecap="round" opacity="0.28" />
      <path d="M -14,-311 A 251,251 0 0,1 264,-49" fill="none" stroke="#9e1c2e" stroke-width="5.5" stroke-linecap="round" opacity="0.34" />
      <path d="M -8,-308 A 248,248 0 0,1 262,-52" fill="none" stroke="url(#boss-subtle-air-arc)" stroke-width="4.5" stroke-linecap="round" opacity="0.62" />
      <path d="M 38,-286 A 242,242 0 0,1 252,-70" fill="none" stroke="#edf3fa" stroke-width="1.4" stroke-linecap="round" opacity="0.44" />
    </g>

    <g id="w-boss-yaw-front" style="display:none; pointer-events:none">
      <path d="M -235,-168 A 235,44 0 0,0 235,-168" fill="none" stroke="#0f131d" stroke-width="15" stroke-linecap="round" opacity="0.34" />
      <path d="M -220,-168 A 220,40 0 0,0 220,-168" fill="none" stroke="#a61c2e" stroke-width="5.0" stroke-linecap="round" opacity="0.36" />
      <path d="M -212,-168 A 212,38 0 0,0 212,-168" fill="none" stroke="url(#boss-subtle-air-arc)" stroke-width="4.2" stroke-linecap="round" opacity="0.58" />
      <path d="M -165,-144 A 208,36 0 0,0 185,-148" fill="none" stroke="#edf4fc" stroke-width="1.3" stroke-linecap="round" opacity="0.40" />
    </g>

    <g id="w-boss-thrust-vfx" style="display:none; pointer-events:none">
      <g id="w-boss-thrust-glint" opacity="0">
        <path d="M 0,-22 L 2.2,-2.2 L 26,0 L 2.2,2.2 L 0,22 L -2.2,2.2 L -26,0 L -2.2,-2.2 Z" fill="#eef4fc" opacity="0.82" />
        <circle cx="0" cy="0" r="4" fill="#b82034" opacity="0.60" />
      </g>
      <g id="w-boss-thrust-beam" opacity="0">
        <line x1="-290" y1="-206" x2="70" y2="-206" stroke="#c8d3e2" stroke-width="1.2" stroke-linecap="round" opacity="0.24" />
        <line x1="-340" y1="-168" x2="110" y2="-168" stroke="#dce5f0" stroke-width="1.5" stroke-linecap="round" opacity="0.32" />
        <line x1="-260" y1="-130" x2="60" y2="-130" stroke="#9e1e30" stroke-width="1.2" stroke-linecap="round" opacity="0.24" />
        <path d="M 45,-168 L 415,-168 L 285,-198 L 444,-168 L 285,-138 L 415,-168 Z" fill="url(#boss-subtle-thrust-air)" />
        <path d="M 300,-190 L 442,-168 L 300,-146" fill="none" stroke="#a81e30" stroke-width="1.3" opacity="0.36" />
        <ellipse cx="165" cy="-168" rx="8" ry="38" fill="none" stroke="#d0dae6" stroke-width="1.8" opacity="0.26" />
        <ellipse cx="262" cy="-168" rx="6.5" ry="26" fill="none" stroke="#dce5f0" stroke-width="1.5" opacity="0.34" />
        <ellipse cx="348" cy="-168" rx="5" ry="16" fill="none" stroke="#eef4fc" stroke-width="1.2" opacity="0.42" />
      </g>
    </g>
  `;

  const BOSS_INTRO_DIALOGUE = [
    {
      speaker: 'SHADOW RONIN KUROGANE',
      color: '#ff4d62',
      text: 'So you cut through my bridge shinobi and my Shadow Lieutenant to climb this far... You should not have come here.'
    },
    {
      speaker: 'KAEL',
      color: '#7ff2ff',
      text: 'Kurogane! Hand over the Chaos Cave Key — I came all this way to end your reign!'
    },
    {
      speaker: 'SHADOW RONIN KUROGANE',
      color: '#ff4d62',
      text: 'Foolish boy. Only the sharpest steel may claim this key. Let the evening sakura witness your fall!'
    },
    {
      speaker: 'KAEL',
      color: '#7ff2ff',
      text: "Then draw your katana, Ronin — I'm taking that key right now!"
    }
  ];

  class SakuraBossFight {
    constructor(pagoda, bandits) {
      this.pagoda = pagoda;
      this.bandits = bandits;
      this.arena = pagoda && pagoda.bossArena
        ? pagoda.bossArena
        : { cx: 27580, x1: 27140, x2: 28020, y: -2064 };

      // Boss Combat Stats (VERY HARD Final Boss!)
      this.maxHp = 1200;
      this.hp = this.maxHp;
      this.trailHp = this.maxHp;
      this.phase = 1; // 1 -> 2 at <= 50% HP (Shadow Awakening!)
      this.phase2Triggered = false;
      this.superShotsUsed = 0;

      // Encounter State
      this.active = false;       // True once Kael steps onto Top Roof Arena & finishes intro dialogue
      this.defeated = false;
      this.dialogueActive = false;
      this.dialogueDone = false;
      this.cutsceneActive = false;
      this.pendingIntroCutscene = false;
      this.cutsceneTalking = false;
      this.dialogueIdx = 0;
      this.dialogueTimer = 0;
      this._nextPressed = false;
      this._interactPressed = false;
      this.canTalkPrompt = false;
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('keydown', (ev) => {
          if (this.canTalkPrompt && !this.dialogueActive && ev.code === 'KeyE') {
            this._interactPressed = true;
            return;
          }
          if (!this.dialogueActive) return;
          if (ev.code === 'KeyE' || ev.code === 'Space' || ev.code === 'Enter' || ev.code === 'KeyF') {
            this._nextPressed = true;
          }
        });
      }
      this.counterWindowTimer = 0;
      this.counterAttackReady = false;
      this.guardCounterReady = false;
      this.unguardedTimer = 0;
      this.hurtReaction = null;
      this.parryCounterPending = false;
      this.counterRetaliationTimer = 0;
      this.dodgeCounterAwarded = false;
      this.lowHealthLinePlayed = false;
      this.hitReactTimer = 0;
      this.hitReactDuration = 0;
      this.hitReactVx = 0;
      this.keyClaimed = false;
      this.escapedToRiver = false;
      this.encounterTime = 0;
      this.bossVoiceReadyAt = 0;
      this.introTimer = 0;
      this.victoryTimer = 0;

      // World Position (feet at arena.y) & Vertical Jump Physics
      this.x = this.arena.cx + 220;
      this.y = this.arena.y;
      this.vx = 0;
      this.vy = 0;
      this.onGround = true;
      this.facing = -1; // Faces left toward approaching Kael!
      this.jumpDir = -1;
      this.jumpMode = 'flip';
      this.jumpHitDone = false;
      this.jumpFlipSign = 1;

      // State Machine: 'idle' | 'approach' | 'backstep' | 'jump_maneuver' | 'guard' | 'normal_combo' | 'lunge_thrust' | 'spin_multi' | 'super_power' | 'hurt' | 'phase_roar' | 'defeated'
      this.state = 'idle';
      this.stateTimer = 0;
      this.stateDur = 0.6;
      this.prevProg = 0;
      this.decisionTimer = 0.7;

      // Attack Cooldowns & Priority Tracking
      this.cooldowns = {
        normal_combo: 0,
        lunge_thrust: 1.3,
        spin_multi: 3.0,
        super_power: 10.5, // Rare! Cannot open the fight immediately with Super!
        jump_maneuver: 1.5
      };
      this.guardCooldown = 0;
      this.hurtTimer = 0;
      this.hitFlash = 0;
      this.playerHitCooldown = 0;
      this.damageFlashTimer = 0;
      this.screenShake = 0;
      this.superSkyDim = 0;
      this.stageFlash = 0;
      this.activeCallout = '';
      this.calloutTimer = 0;
      this.toastText = '';
      this.toastTimer = 0;

      // Track hits per swing so each hit registers cleanly once
      this.swingHitFlags = [];

      // World-space Projectiles & Super VFX (rendered on foreground canvas for 100+ FPS!)
      this.windSlices = [];    // Flying dark-mist wind-blade slices from 3D Turn & Blade Rush!
      this.superEffects = [];  // Zantetsuken vacuum slashes & Severing Gale waves!
      this.particles = [];     // Roof dust puffs & metallic steel sparks
      this.floatNums = [];     // Damage numbers & PARRY / GUARD BREAK callouts
      this.afterimages = [];   // Dark ink-shadow silhouettes during dashes/spins
      this.keyDrop = null;     // Golden Chaos Cave Door Key dropped on victory!

      // Pose & Secondary Physics State
      this.animT = 0;
      this.cur = {
        bobY: 10, bodyRot: 0, torso: 8, head: -6,
        legF: -20, kneeF: 28, footF: -8,
        legB: 22, kneeB: 20, footB: -16,
        armF: -44, elbowF: -36, katana: 54,
        armB: -12, elbowB: -28
      };
      this.phys = { prevX: this.x, scarf: 0, scarfV: 0, pony: 0, ponyV: 0, skirt: 0, skirtV: 0, key: 14, keyV: 0 };

      // DOM References (lazily created)
      this.svgMounted = false;
      this.svgRoot = null;
      this.dom = {};
      this.hud = null;
      this.playerDead = false;
      this.deathUi = null;
      this._deathPlayer = null;
      this._combatRef = null;
      this._buildTopBossHUD();
    }

    _buildTopBossHUD() {
      if (typeof document === 'undefined' || document.getElementById('boss-health-hud')) return;
      const style = document.createElement('style');
      style.textContent = `
        #boss-health-hud {
          position: fixed;
          top: 98px;
          left: 50%;
          transform: translateX(-50%) translateY(-16px);
          width: min(760px, 84vw);
          z-index: 60;
          pointer-events: none;
          opacity: 0;
          transition: opacity 380ms ease, transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }
        #boss-health-hud.visible {
          opacity: 1;
          transform: translateX(-50%) translateY(0);
        }
        .boss-hud-frame {
          background: linear-gradient(180deg, rgba(16, 9, 22, 0.97) 0%, rgba(10, 6, 16, 0.98) 100%);
          border: 1.5px solid rgba(236, 184, 112, 0.58);
          border-radius: 14px;
          padding: 10px 18px 11px;
          box-shadow: 0 14px 36px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 228, 178, 0.22);
        }
        #boss-health-hud.phase2 .boss-hud-frame {
          border-color: rgba(255, 92, 114, 0.76);
          box-shadow: 0 14px 40px rgba(155, 18, 42, 0.48), inset 0 0 18px rgba(215, 36, 62, 0.22);
        }
        .boss-hud-top {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 6px;
        }
        .boss-hud-title-wrap {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .boss-hud-name {
          font-size: 15px;
          font-weight: 900;
          letter-spacing: 0.12em;
          color: #fff2dc;
          text-shadow: 0 2px 8px rgba(0, 0, 0, 0.85);
        }
        .boss-hud-phase {
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.10em;
          padding: 2px 8px;
          border-radius: 999px;
          background: rgba(182, 34, 54, 0.34);
          border: 1px solid rgba(242, 196, 128, 0.45);
          color: #ffe3b0;
        }
        #boss-health-hud.phase2 .boss-hud-phase {
          background: linear-gradient(90deg, #b81b32, #781024);
          border-color: #ff9eaa;
          color: #ffffff;
        }
        .boss-hud-hp-text {
          font-size: 13px;
          font-weight: 900;
          letter-spacing: 0.06em;
          color: #f6dbe2;
          font-variant-numeric: tabular-nums;
        }
        .boss-hp-track {
          position: relative;
          width: 100%;
          height: 22px;
          border-radius: 8px;
          background: rgba(8, 5, 12, 0.92);
          border: 1px solid rgba(244, 198, 134, 0.36);
          overflow: hidden;
          box-shadow: inset 0 3px 8px rgba(0, 0, 0, 0.85);
        }
        .boss-hp-trail {
          position: absolute;
          top: 0; left: 0; bottom: 0;
          width: 100%;
          background: linear-gradient(90deg, #f0c26b 0%, #fff0c4 100%);
          transition: width 120ms linear;
        }
        .boss-hp-fill {
          position: absolute;
          top: 0; left: 0; bottom: 0;
          width: 100%;
          background: linear-gradient(90deg, #6e0f1f 0%, #b81d34 48%, #e0364d 86%, #ff6b7c 100%);
          box-shadow: inset 0 2px 0 rgba(255, 224, 210, 0.35), 0 0 14px rgba(224, 46, 72, 0.55);
        }
        .boss-hp-ticks {
          position: absolute;
          inset: 0;
          background: repeating-linear-gradient(90deg, transparent 0%, transparent calc(25% - 1px), rgba(16, 8, 18, 0.45) calc(25% - 1px), rgba(16, 8, 18, 0.45) 25%);
          pointer-events: none;
        }
        .boss-hud-sub {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-top: 5px;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.07em;
          color: #cbb5c2;
        }
        .boss-hud-move {
          color: #ffe2ad;
          font-weight: 800;
        }
      `;
      document.head.appendChild(style);

      const el = document.createElement('div');
      el.id = 'boss-health-hud';
      el.innerHTML = `
        <div class="boss-hud-frame">
          <div class="boss-hud-top">
            <div class="boss-hud-title-wrap">
              <span class="boss-hud-name"><i class="bi bi-shield-fill-exclamation" aria-hidden="true"></i> SHADOW RONIN — GANG LEADER KUROGANE</span>
              <span class="boss-hud-phase" id="boss-hud-phase">PHASE I</span>
            </div>
            <span class="boss-hud-hp-text" id="boss-hud-hp-text">1200 / 1200</span>
          </div>
          <div class="boss-hp-track">
            <div class="boss-hp-trail" id="boss-hp-trail"></div>
            <div class="boss-hp-fill" id="boss-hp-fill"></div>
            <div class="boss-hp-ticks"></div>
          </div>
          <div class="boss-hud-sub">
            <span>EVENING SAKURA PAGODA ROOF • HOLDER OF THE CHAOS CAVE KEY</span>
            <span class="boss-hud-move" id="boss-hud-move">STANCE: CHŪDAN-NO-KAMAE</span>
          </div>
        </div>
      `;
      document.body.appendChild(el);
      this.hud = {
        root: el,
        phase: el.querySelector('#boss-hud-phase'),
        hpText: el.querySelector('#boss-hud-hp-text'),
        trail: el.querySelector('#boss-hp-trail'),
        fill: el.querySelector('#boss-hp-fill'),
        move: el.querySelector('#boss-hud-move'),
        lastHp: -1,
        lastMove: '',
        visible: false
      };
    }

    _mountSVG() {
      if (this.svgMounted || typeof document === 'undefined') return;
      const layer = document.getElementById('bandits-svg-layer');
      if (!layer) return;
      const svgParent = layer.ownerSVGElement;
      if (svgParent) {
        let defs = svgParent.querySelector('defs');
        if (!defs) {
          defs = document.createElementNS(SVG_NS, 'defs');
          svgParent.insertBefore(defs, svgParent.firstChild);
        }
        if (!svgParent.querySelector('#boss-blade-steel')) {
          const tmp = document.createElementNS(SVG_NS, 'g');
          tmp.innerHTML = BOSS_DEFS_MARKUP;
          while (tmp.firstChild) defs.appendChild(tmp.firstChild);
        }
      }
      const g = document.createElementNS(SVG_NS, 'g');
      g.id = 'sakura-final-boss-root';
      g.style.display = 'none';
      g.innerHTML = BOSS_RIG_MARKUP;
      layer.appendChild(g);
      this.svgRoot = g;
      const q = (id) => g.querySelector('#' + id);
      this.dom = {
        windGather: q('w-boss-wind-gather'),
        gatherR1: q('w-boss-gather-r1'),
        gatherR2: q('w-boss-gather-r2'),
        yawBack: q('w-boss-yaw-back'),
        yawFront: q('w-boss-yaw-front'),
        flip: q('w-boss-flip'),
        roll: q('w-boss-roll'),
        frontView: q('w-boss-front-view'),
        turn3q: q('w-boss-turn-3q'),
        t3qUpper: q('w-boss-t3q-upper'),
        t3qKatana: q('w-boss-t3q-katana'),
        backView: q('w-boss-back-view'),
        backUpper: q('w-boss-back-upper'),
        backKatana: q('w-boss-back-katana'),
        saya: q('w-boss-saya-back'),
        legB: q('w-boss-leg-back'),
        kneeB: q('w-boss-knee-back'),
        footB: q('w-boss-foot-back'),
        legF: q('w-boss-leg-front'),
        kneeF: q('w-boss-knee-front'),
        footF: q('w-boss-foot-front'),
        armB: q('w-boss-arm-back'),
        elbowB: q('w-boss-elbow-back'),
        handBFist: q('w-boss-hand-b-fist'),
        handBBeckon: q('w-boss-hand-b-beckon'),
        beckonFingers: q('w-boss-beckon-fingers'),
        handBGrip: q('w-boss-hand-b-grip'),
        handBKey: q('w-boss-hand-b-key'),
        ikGroup: q('w-boss-left-forearm-ik'),
        ikUpper: q('w-boss-ik-upper'),
        ikForearm: q('w-boss-ik-forearm'),
        ikWrap: q('w-boss-ik-wrap'),
        skirt: q('w-boss-skirt'),
        key: q('w-boss-chaos-key'),
        torso: q('w-boss-torso'),
        scarf: q('w-boss-scarf'),
        scarfTail: q('w-boss-scarf-tail'),
        head: q('w-boss-head-pivot'),
        ponytail: q('w-boss-ponytail'),
        armF: q('w-boss-arm-front'),
        elbowF: q('w-boss-elbow-front'),
        katana: q('w-boss-katana-hand'),
        leftGripHand: q('w-boss-left-grip-hand'),
        bladeSheen: q('w-boss-blade-sheen'),
        mouthCalm: q('w-boss-mouth-calm'),
        mouthSmirk: q('w-boss-mouth-smirk'),
        mouthRoar: q('w-boss-mouth-roar'),
        eyeNarrow: q('w-boss-eye-narrow'),
        t3qMouthCalm: q('w-boss-t3q-mouth-calm'),
        t3qMouthRoar: q('w-boss-t3q-mouth-roar'),
        steelArc: q('w-boss-steel-arc'),
        thrustVfx: q('w-boss-thrust-vfx'),
        thrustGlint: q('w-boss-thrust-glint'),
        thrustBeam: q('w-boss-thrust-beam')
      };
      this.svgMounted = true;
    }

    resetForRematch() {
      this.hp = this.maxHp;
      this.trailHp = this.maxHp;
      this.phase = 1;
      this.phase2Triggered = false;
      this.superShotsUsed = 0;
      this.bossVoiceReadyAt = 0;
      this.active = false;
      this.dialogueActive = false;
      this.dialogueDone = false;
      this.cutsceneActive = false;
      this.pendingIntroCutscene = false;
      this.cutsceneTalking = false;
      this.dialogueIdx = 0;
      this.dialogueTimer = 0;
      this._nextPressed = false;
      this.defeated = false;
      this.escapedToRiver = false;
      this.playerDead = false;
      this.counterWindowTimer = 0;
      this.counterAttackReady = false;
      this.guardCounterReady = false;
      this.unguardedTimer = 0;
      this.hurtReaction = null;
      this.parryCounterPending = false;
      this.counterRetaliationTimer = 0;
      this.dodgeCounterAwarded = false;
      this.lowHealthLinePlayed = false;
      this.hitReactTimer = 0;
      this.hitReactDuration = 0;
      this.hitReactVx = 0;
      this.x = this.arena.cx + 220;
      this.y = this.arena.y;
      this.vx = 0;
      this.vy = 0;
      this.onGround = true;
      this.facing = -1;
      this.jumpDir = -1;
      this.jumpMode = 'flip';
      this.jumpHitDone = false;
      this.jumpFlipSign = 1;
      this.state = 'idle';
      this.stateTimer = 0;
      this.decisionTimer = 0.75;
      this.cooldowns = { normal_combo: 0, lunge_thrust: 1.4, spin_multi: 3.0, super_power: 10.5, jump_maneuver: 1.5 };
      if (this.cur) this.cur.bodyRot = 0;
      this.guardCooldown = 0;
      this.hurtTimer = 0;
      this.hitFlash = 0;
      this.windSlices.length = 0;
      this.superEffects.length = 0;
      this.afterimages.length = 0;
      this.superSkyDim = 0;
      if (this.hud) {
        this.hud.root.classList.remove('phase2');
        this.hud.phase.textContent = 'PHASE I';
      }
    }

    isBossActive() {
      return this.active && !this.defeated;
    }

    isDialogueActive() {
      return !!(this.dialogueActive || this.cutsceneActive);
    }

    canInteract(player) {
      if (this.active || this.dialogueActive || this.cutsceneActive || this.defeated || this.dialogueDone) return false;
      if (!player || !player.onGround) return false;
      const px = player.x + player.w * 0.5;
      const feetY = player.y + player.h;
      const onSolidRoof = px >= this.arena.x1 + 10 && px <= this.arena.x2 - 10 && Math.abs(feetY - this.arena.y) <= 22;
      if (!onSolidRoof) return false;
      // Player MUST be facing the Roof Boss to interact!
      return ((this.x - px) * (player.facing || 1)) > 0;
    }

    _spawnDust(x, y, dir, count) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          kind: 'dust',
          x: x + (Math.random() - 0.5) * 20,
          y: y - 3 - Math.random() * 5,
          vx: dir * (40 + Math.random() * 110) + (Math.random() - 0.5) * 35,
          vy: -16 - Math.random() * 42,
          r: 4 + Math.random() * 6,
          life: 0, maxLife: 0.28 + Math.random() * 0.24
        });
      }
    }

    _spawnSparks(x, y, dir, count, gold) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          kind: 'spark',
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: dir * (130 + Math.random() * 240) + (Math.random() - 0.5) * 140,
          vy: -80 - Math.random() * 170,
          r: 1.6 + Math.random() * 1.8,
          color: gold ? '#ffe394' : (Math.random() > 0.3 ? '#eef4fc' : '#d62e44'),
          life: 0, maxLife: 0.16 + Math.random() * 0.16
        });
      }
    }

    _spawnBlood(x, y, dir, count) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          kind: 'blood',
          x: x + (Math.random() - 0.5) * 10,
          y: y + (Math.random() - 0.5) * 12,
          vx: dir * (45 + Math.random() * 125) + (Math.random() - 0.5) * 115,
          vy: -55 - Math.random() * 150,
          r: 1.8 + Math.random() * 2.2,
          color: Math.random() > 0.5 ? '#b9253c' : '#e34350',
          life: 0, maxLife: 0.32 + Math.random() * 0.22
        });
      }
    }

    _damagePlayer(player, dmg, knockDir, msg, unblockable, strikeZone, strikeY, allowRapidHit, preserveBossAttack) {
      if (this.playerHitCooldown > 0 && !allowRapidHit) return false;

      // 1. Kung-Fu Dodge Flip grants full i-frames!
      if (player.isDodging) {
        this.playerHitCooldown = 0.28;
        this.floatNums.push({
          x: player.x + player.w * 0.5, y: player.y - 16, vy: -72,
          text: 'DODGE!', color: '#7ff2ff', big: true, life: 0, maxLife: 0.65
        });
        return false;
      }

      // 2. Kael Guard Block (Hold E): auto-turns Kael toward the incoming shot! Blocks normal attacks; Super Severing Gale BREAKS Guard!
      if (player.isGuarding) {
        const threatFace = knockDir > 0 ? -1 : 1;
        player.facing = threatFace;
        player.visualFacing = threatFace;
        player.turnTimer = 0;
        if (unblockable) {
          const chip = Math.round(dmg * 0.42);
          player.hp = Math.max(0, player.hp - chip);
          player.vx = knockDir * 320;
          player.vy = -290;
          player.onGround = false;
          this.playerHitCooldown = 0.62;
          this.damageFlashTimer = 0.45;
          this.screenShake = Math.max(this.screenShake, 9);
          this._spawnSparks(player.x + player.w * 0.5, player.y + 42, knockDir, 12, true);
          this._spawnBlood(player.x + player.w * 0.5, player.y + 42, knockDir, 5);
          if (window.sakuraAudio) window.sakuraAudio.playPlayerHurt(true);
          this.floatNums.push({
            x: player.x + player.w * 0.5, y: player.y - 18, vy: -75,
            text: `GUARD BREAK! -${chip}`, color: '#ff6e7c', big: true, life: 0, maxLife: 0.9
          });
          this.toastText = `${msg || 'Unblockable attack'} shattered Guard! (-${chip} HP — Tap A/D to Dodge!)`;
          this.toastTimer = 2.0;
          this._checkPlayerDefeat(player);
          return true;
        }
        this.playerHitCooldown = 0.14;
        if (typeof player._onGuardBlock === 'function') player._onGuardBlock(knockDir, strikeZone, strikeY);
        this._speakBossLine('Your guard will break.');
        if (!this.guardCounterReady) {
          this.guardCounterReady = true;
          this._setCallout('PARRY COUNTER READY!');
          this.toastText = 'PARRY SUCCESS! Press F for a counter strike!';
          this.toastTimer = 1.8;
        }
        this.parryCounterPending = false;
        if (!preserveBossAttack) {
          this.state = 'hurt';
          this.stateTimer = 0;
          this.hurtTimer = 0.42;
          this.hurtReaction = null;
        }
        this.vx = 0;
        player.vx = knockDir * 115;
        const sparkY = typeof strikeY === 'number' ? strikeY : (player.y + 44);
        this._spawnSparks(player.x + player.w * 0.5, sparkY, knockDir, 9, false);
        if (window.sakuraAudio) window.sakuraAudio.playGuardBlock(player.weapon === 'dual-swords');
        this.floatNums.push({
          x: player.x + player.w * 0.5, y: player.y - 16, vy: -68,
          text: player.weapon === 'dual-swords' ? 'PARRY!' : 'BLOCKED!',
          color: player.weapon === 'dual-swords' ? '#dfefff' : '#8ceeff',
          big: true, life: 0, maxLife: 0.68
        });
        return false;
      }

      // Direct Hit!
      if (this.counterRetaliationTimer > 0) {
        dmg = Math.round(dmg * 2.25);
      } else if (this._combatRef && this._combatRef.activeAttack) {
        dmg = Math.round(dmg * 2.0);
      }
      this.playerHitCooldown = dmg >= 15 ? 0.58 : 0.38;
      this.damageFlashTimer = dmg >= 15 ? 0.48 : 0.34;
      this.screenShake = Math.max(this.screenShake, dmg >= 20 ? 11 : (dmg >= 14 ? 7 : 4));
      player.hp = Math.max(0, (player.hp || 100) - dmg);
      player.vx = (knockDir || -1) * (dmg >= 20 ? 340 : (dmg >= 14 ? 260 : 175));
      player.vy = dmg >= 20 ? -360 : (dmg >= 14 ? -275 : -195);
      player.onGround = false;
      player.angryTimer = 3.2;
      this._spawnSparks(player.x + player.w * 0.5, player.y + 42, knockDir, dmg >= 15 ? 10 : 6, false);
      this._spawnBlood(player.x + player.w * 0.5, player.y + 42, knockDir, dmg >= 15 ? 7 : 4);
      if (window.sakuraAudio) window.sakuraAudio.playPlayerHurt(dmg >= 14);
      this.floatNums.push({
        x: player.x + player.w * 0.5, y: player.y - 14, vy: -70,
        text: `-${dmg}`, color: '#ff5266', big: dmg >= 14, life: 0, maxLife: 0.82
      });
      if (msg) {
        this.toastText = `${msg} (-${dmg} HP)`;
        this.toastTimer = 1.65;
      }
      this._checkPlayerDefeat(player);
      return true;
    }

    _checkPlayerDefeat(player, cause) {
      if (player.hp > 0 && cause !== 'fall') return;
      this._onPlayerDeath(player, cause === 'fall' ? 'fall' : 'hp');
    }

    // Freeze the duel, play Kael's collapse animation on the Pagoda roof, then fade in the DEAD menu!
    _onPlayerDeath(player, cause) {
      if (this.playerDead) return;
      this.playerDead = true;
      this._deathPlayer = player;
      player.hp = 0;
      player.isGuarding = false;
      player.isCrouching = false;
      this.windSlices.length = 0;
      this.superEffects.length = 0;
      this.superSkyDim = 0;
      if (typeof player.triggerDeath === 'function') {
        const kd = player.x < this.x ? -1 : 1;
        player.triggerDeath(null, {
          stayDead: true,
          knockDir: kd,
          floorY: cause === 'fall' ? (this.arena.y + 420) : this.arena.y
        });
      } else {
        player.vx = 0;
      }
      this._buildDeathOverlay();
      if (this._deathMenuTimer) clearTimeout(this._deathMenuTimer);
      const delayMs = cause === 'fall' ? 380 : 980;
      this._deathMenuTimer = setTimeout(() => {
        if (!this.playerDead || !this.deathUi) return;
        this.deathUi.reason.textContent = cause === 'fall'
          ? 'Kael fell off the Pagoda roof!'
          : 'Kael was cut down by Kurogane!';
        this.deathUi.root.classList.add('visible');
        setTimeout(() => { if (this.deathUi && this.playerDead) this.deathUi.btn.focus(); }, 60);
      }, delayMs);
    }

    _buildDeathOverlay() {
      if (this.deathUi || typeof document === 'undefined') return;
      const style = document.createElement('style');
      style.textContent = `
        #boss-death-menu {
          position: fixed; inset: 0; z-index: 400; display: none;
          align-items: center; justify-content: center; flex-direction: column;
          background: radial-gradient(ellipse at center, rgba(40, 6, 16, 0.72) 0%, rgba(6, 2, 10, 0.92) 100%);
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          opacity: 0; transition: opacity 420ms ease;
        }
        #boss-death-menu.visible { display: flex; opacity: 1; }
        #boss-death-menu .bdm-title {
          font-size: 64px; font-weight: 900; letter-spacing: 0.28em; color: #ff4d62;
          text-shadow: 0 0 28px rgba(255, 60, 90, 0.65), 0 4px 12px rgba(0, 0, 0, 0.9);
        }
        #boss-death-menu .bdm-reason {
          margin-top: 10px; font-size: 16px; font-weight: 700; letter-spacing: 0.12em; color: #f1d6dc;
        }
        #boss-death-menu .bdm-btn {
          margin-top: 30px; padding: 14px 44px; font-size: 18px; font-weight: 900; letter-spacing: 0.16em;
          color: #fff2dc; cursor: pointer; border-radius: 999px;
          background: linear-gradient(180deg, #c9283f 0%, #7d1426 100%);
          border: 1.5px solid rgba(255, 214, 160, 0.7);
          box-shadow: 0 10px 28px rgba(160, 20, 44, 0.55);
        }
        #boss-death-menu .bdm-btn:hover, #boss-death-menu .bdm-btn:focus { filter: brightness(1.18); outline: none; }
        #boss-death-menu .bdm-hint { margin-top: 12px; font-size: 12px; color: #bfa3ad; letter-spacing: 0.08em; }
      `;
      document.head.appendChild(style);
      const root = document.createElement('div');
      root.id = 'boss-death-menu';
      root.innerHTML = `
        <div class="bdm-title">DEAD</div>
        <div class="bdm-reason" id="bdm-reason"></div>
        <button class="bdm-btn" id="bdm-try-again" type="button">TRY AGAIN</button>
        <div class="bdm-hint">Restarts the Kurogane boss fight from the beginning (Enter)</div>
      `;
      document.body.appendChild(root);
      this.deathUi = { root, reason: root.querySelector('#bdm-reason'), btn: root.querySelector('#bdm-try-again') };
      this.deathUi.btn.addEventListener('click', () => this.retryFromDeath());
      window.addEventListener('keydown', (ev) => {
        if (this.playerDead && (ev.key === 'Enter' || ev.key === 'r' || ev.key === 'R')) {
          ev.preventDefault();
          ev.stopPropagation();
          this.retryFromDeath();
        }
      }, true);
    }

    retryFromDeath() {
      const player = this._deathPlayer;
      if (!this.playerDead || !player) return;
      this.playerDead = false;
      if (this._deathMenuTimer) {
        clearTimeout(this._deathMenuTimer);
        this._deathMenuTimer = null;
      }
      if (this.deathUi) this.deathUi.root.classList.remove('visible');
      if (typeof player.revive === 'function') player.revive();
      player.x = this.arena.x1 + 68;
      player.y = this.arena.y - player.h;
      player.vx = 0;
      player.vy = 0;
      player.onGround = true;
      player.facing = 1;
      player.visualFacing = 1;
      player.hp = player.maxHp || 200;
      player.energy = player.maxEnergy || 100;
      player.spinAngle = 0;
      player.yawAngle = 0;
      player.isDodging = false;
      player.isGuarding = false;
      const combat = this._combatRef;
      if (combat) {
        combat.activeAttack = null;
        combat.dodgeActive = false;
        combat.counterLeapActive = false;
        combat.guarding = false;
      }
      this.playerHitCooldown = 1.5;
      this.resetForRematch();
      this.dialogueDone = true;
      this.dialogueActive = false;
      this.active = true;
      this.encounterTime = 0;
      this.introTimer = 1.2;
      this.particles.length = 0;
      this.floatNums.length = 0;
      this.toastText = 'Rematch! Defeat Kurogane and reclaim the Chaos Cave Key!';
      this.toastTimer = 2.6;
    }

    /**
     * Solid horizontal pushbox collision between Kael and Shadow Ronin Kurogane.
     * Prevents Boss & Kael from EVER overlapping/ghosting into each other on the Z-axis
     * while still allowing clean jump-overs, Kung-Fu Dodge-Flips (for Back Crits), and Super Blink-Dash!
     */
    resolvePlayerBodyCollision(player) {
      if (!this.active || this.defeated || !player || player.isDodging) return;
      // Allow Kurogane's cinematic Rare Super blink-cut to dash straight through Kael!
      if (this.state === 'super_power') {
        const sp = this.stateDur > 0 ? (this.stateTimer / this.stateDur) : 0;
        if (sp >= 0.35 && sp <= 0.48) return;
      }
      // Allow clean jump-overs whenever Kael leaps high above Kurogane!
      const pFeet = player.y + player.h;
      if (Math.abs(pFeet - this.y) > 56) return;

      const px = player.x + player.w * 0.5;
      const bx = this.x;
      const dx = bx - px;
      const minDist = 74;
      if (Math.abs(dx) >= minDist) return;

      const sign = Math.abs(dx) > 0.5 ? (dx > 0 ? 1 : -1) : (player.facing || 1);
      const overlap = minDist - Math.abs(dx);

      // Push both fighters apart cleanly while staying inside rooftop arena bounds!
      const playerPush = Math.min(overlap * 0.45, 14);
      const bossPush = Math.min(overlap * 0.55, 16);
      player.x = clamp(player.x - sign * playerPush, this.arena.x1 + 10, this.arena.x2 - 10 - player.w);
      this.x = clamp(this.x + sign * bossPush, this.arena.x1 + 52, this.arena.x2 - 52);

      // Cancel inward velocity so neither fighter slides through the other on lunges/combos!
      if (player.vx * sign > 0) player.vx = 0;
      if (this.vx * sign < 0) this.vx = 0;
    }

    // =========================================================================
    // KAEL -> BOSS DAMAGE INTERFACE (Called seamlessly from banditSystem hooks!)
    // =========================================================================
    applyPlayerMeleeBox(player, reachX, unarmedDmg, swordDmg, isHeavy, hitSet, hitType, isSpaceCombo) {
      if (!this.active || this.defeated) return 0;
      if (hitSet && hitSet.has('FINAL_BOSS_KUROGANE')) return 0;
      const px = player.x + player.w * 0.5;
      const py = player.y + player.h * 0.5;
      const bx = this.x;
      const by = this.y - 54;
      const dx = bx - px;
      const dy = by - py;
      // Extra generous hit detection + point-blank overlap safety so Kael's shots NEVER whiff!
      const in3DTurn = (this.state === 'spin_multi');
      const backPad = in3DTurn ? -78 : -56;
      const reachPad = in3DTurn ? 88 : 72;
      const vertPad = in3DTurn ? 124 : 104;
      const inFront = (dx * player.facing >= backPad) || Math.abs(dx) < 54;
      if (!inFront || Math.abs(dx) > (reachX + reachPad) || Math.abs(dy) > vertPad) return 0;
      if (hitSet) hitSet.add('FINAL_BOSS_KUROGANE');
      const hasSwords = player.weapon === 'dual-swords';
      const dmg = hasSwords ? (swordDmg || 24) : (unarmedDmg || 12);
      return this._receivePlayerHit(player, dmg, !!isHeavy, hitType || 'MELEE', !!isSpaceCombo);
    }

    applyPlayerHit(hitX, hitY, radius, unarmedDmg, swordDmg, player, knockDir, isHeavy, hitType) {
      if (!this.active || this.defeated) return 0;
      const bx = this.x;
      const by = this.y - 54;
      const extraR = this.state === 'spin_multi' ? 74 : 52;
      if (Math.hypot(hitX - bx, hitY - by) > (radius + extraR)) return 0;
      const hasSwords = player && player.weapon === 'dual-swords';
      const dmg = hasSwords ? (swordDmg || 42) : (unarmedDmg || 22);
      return this._receivePlayerHit(player, dmg, !!isHeavy, hitType || 'SUPER');
    }

    _receivePlayerHit(player, baseDmg, isHeavy, hitType, isSpaceCombo) {
      if (!this.active || this.defeated) return 0;
      const px = player ? (player.x + player.w * 0.5) : (this.x - 60);
      const fromBehind = ((px - this.x) * this.facing < -14);
      const isSuper = String(hitType).indexOf('SUPER') !== -1;
      const counterStrike = !isSuper && this.counterAttackReady && this.counterWindowTimer > 0;
      const guardCounterStrike = !isSuper && !isSpaceCombo && this.guardCounterReady;
      const aerialBackStrike = !isSuper && fromBehind && player && !player.onGround;
      const aerialBackstab = aerialBackStrike && !counterStrike && !guardCounterStrike;
      const isOpeningStrike = counterStrike || guardCounterStrike || aerialBackStrike;

      // Front-facing F hits are heavily guarded; the F+Space combo has a better chance to break through.
      if (!fromBehind && !isSuper && !isOpeningStrike && this.unguardedTimer <= 0) {
        const guardChance = isSpaceCombo ? 0.40 : 0.90;
        if (Math.random() < guardChance) {
          this.state = 'guard';
          this.stateTimer = 0;
          this.stateDur = 0.22;
          this.guardCooldown = this.phase === 2 ? 2.1 : 3.0;
          this.vx = -this.facing * 95;
          this.parryCounterPending = true;
          this._setCallout('PARRY — KUROGANE COUNTERS!');
          this.toastText = 'KUROGANE BLOCKED YOUR STRIKE — COUNTERATTACK!';
          this.toastTimer = 1.6;
          this._spawnSparks(this.x + this.facing * 26, this.y - 62, -this.facing, 11, true);
          if (window.sakuraAudio) window.sakuraAudio.playGuardBlock(true);
          this.floatNums.push({
            x: this.x, y: this.y - 126, vy: -70,
            text: 'PARRIED!', color: '#ffd978', big: true, life: 0, maxLife: 0.65
          });
          return 1;
        } else if (this.state === 'guard') {
          this.state = 'hurt';
          this.stateTimer = 0;
          this.hurtTimer = 0.24;
        }
      }

      // Guard Break / Backstab Crit Bonus!
      let finalDmg = Math.round(baseDmg);
      let label = `-${finalDmg}`;
      let color = '#eef4fc';
      let big = isHeavy || isSuper;
      if (isOpeningStrike) {
        finalDmg = Math.round(baseDmg * (guardCounterStrike ? 0.55 : 0.85));
        label = `${guardCounterStrike ? 'PARRY' : 'STEALTH'} COUNTER! -${finalDmg}`;
        color = '#ffe26a';
        big = true;
        this.counterAttackReady = false;
        this.counterWindowTimer = 0;
        if (guardCounterStrike) {
          this.guardCounterReady = false;
          this.unguardedTimer = 3.0;
          this._setCallout('KUROGANE OPEN!');
          this.toastText = 'COUNTER HIT! Keep attacking — Kurogane is open for 3 seconds!';
          this.toastTimer = 1.8;
        }
        this.state = 'hurt';
        this.stateTimer = 0;
        this.hurtReaction = aerialBackstab ? 'backstab' : null;
        this.hurtTimer = aerialBackstab ? 0.36 : 0.72;
        if (aerialBackstab) this.facing = px >= this.x ? 1 : -1;
        this.vx = (Math.sign(this.x - px) || 1) * (aerialBackstab ? 65 : 185);
      } else if (this.state === 'guard' && (isHeavy || isSuper)) {
        finalDmg = Math.round(baseDmg * 1.25);
        label = `GUARD BREAK! -${finalDmg}`;
        color = '#ffe26a';
        big = true;
        this.state = 'hurt';
        this.stateTimer = 0;
        this.hurtTimer = 0.48;
        this.hurtReaction = null;
      } else if (fromBehind) {
        finalDmg = Math.round(baseDmg * 1.25);
        label = `BACK CRIT! -${finalDmg}`;
        color = '#ffd278';
        big = true;
      } else if (this.state === 'spin_multi') {
        // Full 100% damage during 3D Z-Turn (plus +20% COUNTER HIT on Heavy/Super punishes!)
        if (isHeavy || isSuper) {
          finalDmg = Math.round(baseDmg * 1.20);
          label = `COUNTER! -${finalDmg}`;
          color = '#ffe26a';
          big = true;
        }
      } else if (this.state === 'super_power' || this.state === 'lunge_thrust') {
        finalDmg = Math.max(4, Math.round(finalDmg * 0.85));
        label = `-${finalDmg}`;
      }

      // Boss Super Resistance: reduce Super Shot damage slightly on Kurogane so Boss duel remains VERY HARD!
      if (isSuper) {
        finalDmg = Math.max(6, Math.round(finalDmg * 0.60));
        label = label.indexOf('!') !== -1 ? label.replace(/-\d+$/, `-${finalDmg}`) : `-${finalDmg}`;
      }

      this.hp = Math.max(0, this.hp - finalDmg);
      this.hitFlash = 0.18;
      this.screenShake = Math.max(this.screenShake, isSuper ? 7 : (isHeavy ? 4.5 : 2.5));
      this._spawnSparks(this.x + (Math.random() - 0.5) * 20, this.y - 62, Math.sign(this.x - px) || 1, big ? 9 : 5, big);
      this._spawnBlood(this.x, this.y - 62, Math.sign(this.x - px) || 1, big ? 7 : 4);
      if (this.hp > this.maxHp * 0.15) {
        this._speakBossLine("You'll pay for that!");
      }
      this.hitReactDuration = isHeavy || isSuper ? 0.30 : 0.22;
      this.hitReactTimer = this.hitReactDuration;
      this.hitReactVx = Math.sign(this.x - px || 1) * (isHeavy || isSuper ? 320 : 240);
      this.facing = px >= this.x ? 1 : -1;
      if (window.sakuraAudio) window.sakuraAudio.playHitEnemy(player && player.weapon === 'dual-swords', big, this.hp <= 0);
      this.floatNums.push({
        x: this.x + (Math.random() - 0.5) * 18, y: this.y - 122, vy: -74,
        text: label, color: color, big: big, life: 0, maxLife: 0.78
      });

      // Only interrupt Boss into 'hurt' if not in hyper-armor signature move (or hit by Super)
      const hasHyperArmor = (this.state === 'super_power' || this.state === 'spin_multi' || this.state === 'lunge_thrust' || this.state === 'phase_roar');
      if (!isOpeningStrike && !hasHyperArmor && (isHeavy || isSuper || this.state === 'idle' || this.state === 'approach')) {
        this.state = 'hurt';
        this.stateTimer = 0;
        this.hurtTimer = isSuper ? 0.42 : 0.24;
        this.vx = (Math.sign(this.x - px) || 1) * (isSuper ? 220 : 120);
        this.hurtReaction = null;
      }

      // Check Phase 2 Shadow Awakening at <= 50% HP!
      if (!this.phase2Triggered && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
        this.phase2Triggered = true;
        this.phase = 2;
        this.state = 'phase_roar';
        this.stateTimer = 0;
        this.stateDur = 0.95;
        this.cooldowns.super_power = 0; // Guaranteed dramatic Phase 2 Super Severing Gale right after awakening!
        this._setCallout('PHASE II — SHADOW AWAKENING!');
        this._speakBossLine('Now, face my true strength.');
        this.toastText = 'KUROGANE AWAKENS! Phase II — Faster & Deadlier!';
        this.toastTimer = 2.6;
        if (this.hud) {
          this.hud.root.classList.add('phase2');
          this.hud.phase.textContent = 'PHASE II • AWAKENED';
        }
        if (window.sakuraAudio && window.sakuraAudio.playTempleBell) window.sakuraAudio.playTempleBell();
        this._spawnDust(this.x, this.y, -1, 8);
        this._spawnDust(this.x, this.y, 1, 8);
      }

      // Check Boss Victory!
      if (this.hp <= 0) {
        this.hp = 0;
        this.defeated = true;
        this.state = 'defeated';
        this.stateTimer = 0;
        this.victoryTimer = 0;
        this.windSlices.length = 0;
        this.superEffects.length = 0;
        this.superSkyDim = 0;
        this._setCallout('DEFEATED — CHAOS CAVE KEY RECLAIMED!');
        this.toastText = 'VICTORY! Shadow Ronin Kurogane Defeated — Chaos Cave Door Key Reclaimed!';
        this.toastTimer = 5.5;
        this.keyDrop = {
          x: this.x, y: this.y - 68, vx: -this.facing * 40, vy: -260,
          landed: false, collected: false, glow: 0
        };
        if (window.sakuraAudio) window.sakuraAudio.playVictoryChime();
        this._spawnSparks(this.x, this.y - 64, 1, 18, true);
        this._spawnSparks(this.x, this.y - 64, -1, 18, true);
      }

      return 1;
    }

    _setCallout(text) {
      this.activeCallout = text;
      this.calloutTimer = 2.2;
    }

    _speakBossLine(text, force) {
      if (!force && this.encounterTime < this.bossVoiceReadyAt) return false;
      if (window.sakuraAudio && typeof window.sakuraAudio.speakEnemyWord === 'function') {
        const started = window.sakuraAudio.speakEnemyWord('kurogane', text, false);
        if (started) this.bossVoiceReadyAt = this.encounterTime + 5;
        return started;
      }
      return false;
    }

    // =========================================================================
    // Boss attack selection: frequent normal combo and spin, medium thrust, rare super.
    // =========================================================================
    _pickNextAttack(player) {
      const px = player.x + player.w * 0.5;
      const dist = Math.abs(px - this.x);
      const p2 = this.phase === 2;
      const playerDefending = !!(player.isGuarding || player.isCrouching);

      // Force exactly two Super Shots per fight before returning to the regular attack pool.
      if (this.superShotsUsed < 2 && this.cooldowns.super_power <= 0 && (this.encounterTime > 10.0 || this.phase === 2)) {
        this._startAttack('super_power', player);
        return;
      }

      // Build weighted candidate pool obeying exact user priority order!
      const pool = [];
      // Prioritize the normal combo and spin; keep the thrust medium and super rare.
      if (this.cooldowns.normal_combo <= 0 && dist < 245) {
        pool.push({ move: 'normal_combo', w: p2 ? 68 : 62 });
      }
      // Flash Lunge Thrust remains a medium-frequency choice at mid/far distance.
      if (this.cooldowns.lunge_thrust <= 0 && dist > 115 && dist < 560) {
        const thrustWeight = dist > 235 ? (p2 ? 48 : 44) : (p2 ? 40 : 36);
        pool.push({ move: 'lunge_thrust', w: thrustWeight + (playerDefending ? 10 : 0) });
      }
      // 3D Turn & Blade Rush is another high-frequency multi-hit attack.
      if (this.cooldowns.spin_multi <= 0 && dist < 390) {
        pool.push({ move: 'spin_multi', w: (p2 ? 58 : 50) + (playerDefending ? 12 : 0) });
      }
      // Super: Shadow Severing Gale stays rare and retains its long cooldown.
      if (this.superShotsUsed < 2 && this.cooldowns.super_power <= 0 && this.encounterTime > 10.0) {
        pool.push({ move: 'super_power', w: p2 ? 8 : 6 });
      }

      // Tactical Shinobi Jump Maneuver (Left/Right Flip-Vault OR Leaping Kabuto Slash, just like Kael!)
      if (this.cooldowns.jump_maneuver <= 0 && this.onGround) {
        pool.push({ move: 'jump_maneuver', w: p2 ? 30 : 24 });
      }

      // If Kael is too far for normal_combo & others on cooldown, Sprint to close gap!
      if (pool.length === 0) {
        if (dist > 145) {
          this.state = 'approach';
          this.stateTimer = 0;
          this.stateDur = 0.55;
        } else {
          this._startAttack('normal_combo', player);
        }
        return;
      }

      // Tactical shinobi back-hop ~14% of the time if crowded right on top of Boss
      if (dist < 62 && Math.random() < 0.14 && this.x > this.arena.x1 + 130 && this.x < this.arena.x2 - 130) {
        this.state = 'backstep';
        this.stateTimer = 0;
        this.stateDur = 0.34;
        this.facing = px >= this.x ? 1 : -1;
        this.vx = -this.facing * 420;
        this._spawnDust(this.x, this.y, this.facing, 6);
        return;
      }

      let totalW = 0;
      for (let i = 0; i < pool.length; i++) totalW += pool[i].w;
      let r = Math.random() * totalW;
      let chosen = pool[0].move;
      for (let i = 0; i < pool.length; i++) {
        r -= pool[i].w;
        if (r <= 0) { chosen = pool[i].move; break; }
      }
      this._startAttack(chosen, player);
    }

    _startJumpManeuver(player, forcedMode) {
      if (!this.onGround) return;
      const px = player ? (player.x + player.w * 0.5) : this.arena.cx;
      const dist = px - this.x;
      const absDist = Math.abs(dist);
      const towardDir = dist >= 0 ? 1 : -1;
      const awayDir = -towardDir;
      const leftRoom = this.x - (this.arena.x1 + 64);
      const rightRoom = (this.arena.x2 - 64) - this.x;
      const awayRoom = awayDir < 0 ? leftRoom : rightRoom;
      const towardRoom = towardDir < 0 ? leftRoom : rightRoom;

      let mode = forcedMode;
      if (!mode) {
        if (absDist < 195) mode = Math.random() < 0.62 ? 'flip' : 'aerial_slash';
        else mode = Math.random() < 0.65 ? 'aerial_slash' : 'flip';
      }

      this.jumpMode = mode;
      this.jumpHitDone = false;
      this.onGround = false;
      this.state = 'jump_maneuver';
      this.stateTimer = 0;
      this.stateDur = 0.78;
      this.cooldowns.jump_maneuver = this.phase === 2 ? 1.55 : 2.15;

      if (mode === 'flip') {
        const shouldVaultOver = (awayRoom < 145 && towardRoom > 140) || (towardRoom > 220 && Math.random() < 0.48);
        this.jumpDir = shouldVaultOver ? towardDir : (awayRoom >= 115 ? awayDir : towardDir);
        const avail = this.jumpDir < 0 ? leftRoom : rightRoom;
        const speedBase = shouldVaultOver ? clamp(absDist * 1.45 + 175, 315, 455) : clamp(avail * 0.85, 230, 365);
        this.vx = this.jumpDir * speedBase;
        this.vy = shouldVaultOver ? -615 : -570;
        this.jumpFlipSign = (this.jumpDir === this.facing) ? 1 : -1;
        this._setCallout('SHADOW FLIP JUMP!');
      } else {
        this.jumpDir = towardDir;
        this.facing = towardDir;
        const stepIn = absDist < 95 ? 110 : clamp(absDist * 1.32, 220, 400);
        const avail = this.jumpDir < 0 ? leftRoom : rightRoom;
        this.vx = this.jumpDir * Math.min(stepIn, Math.max(120, avail * 1.25));
        this.vy = -595;
        this.jumpFlipSign = 1;
        this._setCallout('LEAPING KABUTO SLASH!');
      }

      this._spawnDust(this.x, this.arena.y, -this.jumpDir, 6);
      if (window.sakuraAudio && typeof window.sakuraAudio.playKungFuFlip === 'function') {
        window.sakuraAudio.playKungFuFlip(mode === 'flip' && this.jumpDir !== this.facing);
      }
    }

    _startAttack(move, player) {
      if (move === 'jump_maneuver') {
        this._startJumpManeuver(player);
        return;
      }
      const px = player ? (player.x + player.w * 0.5) : (this.x - 100);
      this.facing = px >= this.x ? 1 : -1;
      this.state = move;
      this.stateTimer = 0;
      this.prevProg = 0;
      this.swingHitFlags = [false, false, false, false, false, false];
      const p2Mult = this.phase === 2 ? 0.90 : 1.0;

      if (move === 'normal_combo') {
        this.stateDur = 1.62 * p2Mult;
        this.cooldowns.normal_combo = this.phase === 2 ? 0.65 : 0.85;
        this._setCallout('NORMAL 4-HIT KENJUTSU COMBO');
        this._speakBossLine('Keep up!');
      } else if (move === 'lunge_thrust') {
        this.stateDur = 1.38 * p2Mult;
        const playerDefending = !!(player && (player.isGuarding || player.isCrouching));
        this.cooldowns.lunge_thrust = playerDefending
          ? (this.phase === 2 ? 1.8 : 2.4)
          : (this.phase === 2 ? 2.2 : 3.0);
        this._setCallout('FLASH LUNGE THRUST!');
        this._speakBossLine('Too slow!');
      } else if (move === 'spin_multi') {
        // Quicker turn sequence and shorter recovery increase multi-slice pressure.
        this.stateDur = 1.78 * (this.phase === 2 ? 0.94 : 1.0);
        const playerDefending = !!(player && (player.isGuarding || player.isCrouching));
        this.cooldowns.spin_multi = playerDefending
          ? (this.phase === 2 ? 1.7 : 1.95)
          : (this.phase === 2 ? 1.9 : 2.2);
        this._setCallout('3D TURN & BLADE RUSH!');
        this._speakBossLine('Face the storm!');
      } else if (move === 'super_power') {
        this.stateDur = 2.55;
        this.cooldowns.super_power = this.superShotsUsed < 2
          ? 2.5
          : (this.phase === 2 ? 13.5 : 17.5);
        this._setCallout('SUPER: SHADOW SEVERING GALE!');
        this._speakBossLine(this.superShotsUsed === 0 ? 'Witness the severing gale!' : 'This ends now!');
        this.toastText = 'SHADOW SEVERING GALE! Tap A/D to Dodge-Flip or Jump!';
        this.toastTimer = 2.1;
        this._superStartX = this.x;
        this._superEndX = clamp(this.x + this.facing * 420, this.arena.x1 + 64, this.arena.x2 - 64);
        if (window.sakuraAudio && window.sakuraAudio.playWindUpdraft) window.sakuraAudio.playWindUpdraft();
      }
    }

    _crossed(prev, curr, mark) {
      return prev < mark && curr >= mark;
    }

    beginFightAfterIntroCutscene(player) {
      this.pendingIntroCutscene = false;
      this.cutsceneActive = false;
      this.cutsceneTalking = false;
      this.dialogueActive = false;
      this.dialogueDone = true;
      this.canTalkPrompt = false;
      this._interactPressed = false;
      this._nextPressed = false;
      if (this.defeated) return;
      if (player) player.hp = player.maxHp || 200;
      this.facing = player && (player.x + player.w * 0.5) >= this.x ? 1 : -1;
      this.active = true;
      this.introTimer = 1.0;
      this.encounterTime = 0;
      this.state = 'idle';
      this.toastText = 'FINAL BOSS: SHADOW RONIN KUROGANE — Reclaim the Chaos Cave Key!';
      this.toastTimer = 3.2;
      this._speakBossLine('You should not have come here.', true);
    }

    completeEscapeFinale(player) {
      this.defeated = true;
      this.escapedToRiver = true;
      this.active = false;
      this.cutsceneActive = false;
      this.cutsceneTalking = false;
      this.keyClaimed = true;
      if (this.keyDrop) {
        this.keyDrop.landed = true;
        this.keyDrop.collected = true;
      } else {
        this.keyDrop = { x: this.arena.cx, y: this.arena.y - 16, vx: 0, vy: 0, landed: true, collected: true, glow: 0 };
      }
      if (player) {
        player.hp = player.maxHp || 200;
        if (typeof player.maxEnergy === 'number') player.energy = player.maxEnergy;
      }
      this.toastText = 'CHAPTER 1 COMPLETE — CHAOS CAVE KEY RECLAIMED!';
      this.toastTimer = 6.0;
      if (this.hud && this.hud.root) {
        this.hud.root.classList.remove('show');
      }
      if (this.svgRoot) {
        this.svgRoot.style.display = 'none';
      }
    }

    update(dt, player, keys, time, combat) {
      this.animT += dt;
      if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
      if (this.playerHitCooldown > 0) this.playerHitCooldown = Math.max(0, this.playerHitCooldown - dt);
      if (this.damageFlashTimer > 0) this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
      if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 24);
      if (this.stageFlash > 0) this.stageFlash = Math.max(0, this.stageFlash - dt * 2.4);
      if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.calloutTimer > 0) this.calloutTimer = Math.max(0, this.calloutTimer - dt);
      if (this.unguardedTimer > 0) this.unguardedTimer = Math.max(0, this.unguardedTimer - dt);
      if (this.counterRetaliationTimer > 0) this.counterRetaliationTimer = Math.max(0, this.counterRetaliationTimer - dt);
      if (this.counterWindowTimer > 0) {
        this.counterWindowTimer = Math.max(0, this.counterWindowTimer - dt);
        if (this.counterWindowTimer === 0) this.counterAttackReady = false;
      }
      if (this.hp > 0 && !this.lowHealthLinePlayed && this.hp <= this.maxHp * 0.15) {
        this.lowHealthLinePlayed = this._speakBossLine('Not yet... I still stand!', true);
      }

      const px = player.x + player.w * 0.5;
      const feetY = player.y + player.h;

      // Facing-Only [E] Interact on Solid Boss Roof (NEVER triggers while floating over the wind updraft!)
      this.canTalkPrompt = this.canInteract(player);
      if (this.canTalkPrompt && (this._interactPressed || (keys && keys.interact))) {
        this._interactPressed = false;
        this._nextPressed = false;
        this.canTalkPrompt = false;
        if (player) player.hp = player.maxHp || 200;
        this.facing = px >= this.x ? 1 : -1;
        this.cutsceneActive = true;
        this.pendingIntroCutscene = true;
        if (window.sakuraAudio && window.sakuraAudio.playTempleBell) window.sakuraAudio.playTempleBell();
        return;
      } else if (!this.active && !this.dialogueActive && !this.cutsceneActive && !this.defeated && this.dialogueDone &&
                 player && player.onGround && px >= this.arena.x1 + 10 && px <= this.arena.x2 - 10 && Math.abs(feetY - this.arena.y) <= 22) {
        // Rematch after dialogue was already seen
        if (player) player.hp = player.maxHp || 200;
        this.facing = px >= this.x ? 1 : -1;
        this.active = true;
        this.introTimer = 1.4;
        this.encounterTime = 0;
        this.toastText = 'FINAL BOSS: SHADOW RONIN KUROGANE — Reclaim the Chaos Cave Key!';
        this.toastTimer = 3.2;
      }
      if (!this.canTalkPrompt) this._interactPressed = false;

      if (this.cutsceneActive) {
        return;
      }

      // Step Pre-Fight Dialogue (E / Space / Enter / F or auto 4.2s per line!)
      if (this.dialogueActive) {
        this.dialogueTimer += dt;
        this.facing = px >= this.x ? 1 : -1;
        if (player) {
          player.facing = this.x >= px ? 1 : -1;
          player.visualFacing = player.facing;
        }
        const pressedNew = this._nextPressed;
        this._nextPressed = false;
        if ((pressedNew && this.dialogueTimer > 0.14) || this.dialogueTimer >= 4.2) {
          this.dialogueIdx++;
          this.dialogueTimer = 0;
          if (this.dialogueIdx >= BOSS_INTRO_DIALOGUE.length) {
            this.dialogueActive = false;
            this.dialogueDone = true;
            this.active = true;
            if (player) player.hp = player.maxHp || 200;
            this.introTimer = 1.0;
            this.encounterTime = 0;
            this.toastText = 'FINAL BOSS: SHADOW RONIN KUROGANE — Reclaim the Chaos Cave Key!';
            this.toastTimer = 3.2;
          }
        }
        this._updateParticlesAndFX(dt, player, keys, combat);
        this._syncBossHUD(dt);
        return;
      }

      this._combatRef = combat;

      // Update floating particles, numbers, wind-slices & super FX
      this._updateParticlesAndFX(dt, player, keys, combat);

      // Update Top Boss Health Bar DOM
      this._syncBossHUD(dt);

      if (!this.active) return;

      if (this.playerDead) return;
      if (player.hp <= 0) {
        this._checkPlayerDefeat(player);
        return;
      }

      // Enforce subtle rooftop arena bounds while Boss is alive so neither fighter falls off during the duel!
      if (!this.defeated) {
        if (player.x < this.arena.x1 + 10) { player.x = this.arena.x1 + 10; if (player.vx < 0) player.vx = 0; }
        if (player.x + player.w > this.arena.x2 - 10) { player.x = this.arena.x2 - 10 - player.w; if (player.vx > 0) player.vx = 0; }
        // Falling off the Pagoda roof = DEAD menu with Try Again!
        if (feetY > this.arena.y + 150) {
          this._onPlayerDeath(player, 'fall');
          return;
        }
      }

      // Handle Victory Key Collection!
      if (this.defeated) {
        this.victoryTimer += dt;
        this.superSkyDim = lerp(this.superSkyDim, 0, Math.min(1, dt * 4));
        if (this.keyDrop && !this.keyDrop.collected) {
          this.keyDrop.glow += dt;
          if (!this.keyDrop.landed) {
            this.keyDrop.vy += 880 * dt;
            this.keyDrop.x = clamp(this.keyDrop.x + this.keyDrop.vx * dt, this.arena.x1 + 40, this.arena.x2 - 40);
            this.keyDrop.y += this.keyDrop.vy * dt;
            if (this.keyDrop.y >= this.arena.y - 16) {
              this.keyDrop.y = this.arena.y - 16;
              this.keyDrop.landed = true;
              this.keyDrop.vx = 0; this.keyDrop.vy = 0;
            }
          } else if (Math.abs(px - this.keyDrop.x) < 62 && Math.abs(feetY - this.arena.y) < 50) {
            this.keyDrop.collected = true;
            this.keyClaimed = true;
            this.toastText = 'CHAOS CAVE DOOR KEY RECLAIMED! Return to Mira!';
            this.toastTimer = 5.0;
            if (window.sakuraAudio) window.sakuraAudio.playVictoryChime();
            this._spawnSparks(this.keyDrop.x, this.keyDrop.y, 1, 16, true);
          }
        }
        return;
      }

      this.encounterTime += dt;
      for (const k in this.cooldowns) {
        if (this.cooldowns[k] > 0) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
      }
      if (this.guardCooldown > 0) this.guardCooldown = Math.max(0, this.guardCooldown - dt);

      if (this.introTimer > 0) {
        this.introTimer -= dt;
        this.facing = px >= this.x ? 1 : -1;
        this.state = 'idle';
        return;
      }

      // =====================================================================
      // BOSS STATE MACHINE EXECUTION
      // =====================================================================
      this.stateTimer += dt;
      const dist = px - this.x;
      const absDist = Math.abs(dist);
      const playerFeetDelta = Math.abs(feetY - this.y);
      if (this.hitReactTimer > 0) {
        this.hitReactTimer = Math.max(0, this.hitReactTimer - dt);
        this.x = clamp(this.x + this.hitReactVx * dt, this.arena.x1 + 52, this.arena.x2 - 52);
        this.hitReactVx *= Math.exp(-dt * 11);
        if (this.hitReactTimer === 0) this.hitReactVx = 0;
      }
      const isDodging = !!(combat && (combat.dodgeActive || combat.counterLeapActive));
      if (!isDodging) this.dodgeCounterAwarded = false;
      const bossAttacking = ['normal_combo', 'lunge_thrust', 'spin_multi', 'super_power', 'jump_maneuver'].includes(this.state);
      if (isDodging && !this.dodgeCounterAwarded && bossAttacking && absDist < 205) {
        this.dodgeCounterAwarded = true;
        this.counterAttackReady = true;
        this.counterWindowTimer = 1.15;
        this.state = 'hurt';
        this.stateTimer = 0;
        this.hurtTimer = 0.82;
        this.vx = 0;
        this._setCallout('DODGE COUNTER OPEN!');
        this.toastText = 'DODGE SUCCESS! Strike now — Kurogane cannot guard!';
        this.toastTimer = 1.8;
        this._spawnSparks(this.x, this.y - 62, -this.facing, 10, true);
      }

      if (this.state === 'hurt') {
        this.hurtTimer -= dt;
        this.x = clamp(this.x + this.vx * dt, this.arena.x1 + 52, this.arena.x2 - 52);
        this.vx *= (1 - Math.min(1, dt * 8));
        if (this.hurtTimer <= 0) {
          this.state = 'idle';
          this.hurtReaction = null;
          this.decisionTimer = this.phase === 2 ? 0.12 : 0.20;
        }
      } else if (this.state === 'phase_roar') {
        this.facing = dist >= 0 ? 1 : -1;
        this.superSkyDim = lerp(this.superSkyDim, 0.55, Math.min(1, dt * 6));
        if (this.stateTimer >= this.stateDur) {
          this._pickNextAttack(player);
        }
      } else if (this.state === 'guard') {
        this.facing = dist >= 0 ? 1 : -1;
        this.x = clamp(this.x + this.vx * dt, this.arena.x1 + 52, this.arena.x2 - 52);
        this.vx *= (1 - Math.min(1, dt * 9));
        if (this.parryCounterPending && this.stateTimer >= 0.16) {
          this.parryCounterPending = false;
          this.counterRetaliationTimer = 1.75;
          this._startAttack('normal_combo', player);
        } else if (this.stateTimer >= this.stateDur) {
          this.state = 'idle';
          this.decisionTimer = 0.12;
        }
      } else if (this.state === 'backstep') {
        this.x = clamp(this.x + this.vx * dt, this.arena.x1 + 52, this.arena.x2 - 52);
        this.vx *= (1 - Math.min(1, dt * 5));
        if (this.stateTimer >= this.stateDur) {
          this.facing = dist >= 0 ? 1 : -1;
          this._startAttack(Math.random() < 0.65 ? 'lunge_thrust' : 'spin_multi', player);
        }
      } else if (this.state === 'idle') {
        this.facing = dist >= 0 ? 1 : -1;
        this.superSkyDim = lerp(this.superSkyDim, 0, Math.min(1, dt * 5));
        if (!player.onGround && this.onGround && this.cooldowns.jump_maneuver <= 0 && absDist < 380 && Math.random() < 0.65) {
          this._startJumpManeuver(player, absDist < 175 ? 'aerial_slash' : undefined);
        } else {
          this.decisionTimer -= dt;
          if (this.decisionTimer <= 0) {
            if (absDist > 185 && this.cooldowns.jump_maneuver <= 0 && Math.random() < 0.45) {
              this._startJumpManeuver(player, 'aerial_slash');
            } else if (absDist > 215 && Math.random() < 0.55) {
              this.state = 'approach';
              this.stateTimer = 0;
              this.stateDur = 0.65;
            } else {
              this._pickNextAttack(player);
            }
          }
        }
      } else if (this.state === 'approach') {
        this.facing = dist >= 0 ? 1 : -1;
        const sprintSpeed = this.phase === 2 ? 365 : 315;
        this.x = clamp(this.x + this.facing * sprintSpeed * dt, this.arena.x1 + 52, this.arena.x2 - 52);
        if (Math.random() < dt * 8) this._spawnDust(this.x - this.facing * 12, this.y, -this.facing, 1);
        if (absDist < 134 || this.stateTimer >= this.stateDur) {
          this._pickNextAttack(player);
        }
      } else if (this.state === 'jump_maneuver') {
        const jumpAirEst = 0.72;
        const p = clamp(this.stateTimer / jumpAirEst, 0, 1);
        if (this.jumpMode === 'aerial_slash') {
          this.facing = dist >= 0 ? 1 : -1;
          if (!this.jumpHitDone && p >= 0.48 && !this.onGround && Math.abs(dist) < 138 && Math.abs((this.y - 45) - (player.y + player.h * 0.5)) < 88) {
            this.jumpHitDone = true;
            this._spawnDust(this.x + this.facing * 26, this.y, -this.facing, 5);
            if (window.sakuraAudio) window.sakuraAudio.playEnemyAttack('sword');
            this._damagePlayer(player, 13, this.facing, 'Leaping Kabuto Cleave!', false, 'high', this.y - 68);
          }
        } else if (!this.onGround && Math.random() < dt * 15) {
          this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, life: 0, maxLife: 0.20 });
        }
        this.x = clamp(this.x + this.vx * dt, this.arena.x1 + 52, this.arena.x2 - 52);
      } else if (this.state === 'normal_combo') {
        // PRIORITY 1: Normal 4-Hit Two-Handed Combo (Most Frequent, Lowest Damage: 6, 7, 7, 9 HP!)
        const p = clamp(this.stateTimer / this.stateDur, 0, 1);
        const stepSpeed = (p > 0.12 && p < 0.86) ? (this.phase === 2 ? 155 : 132) : 0;
        if (dist * this.facing > 78) {
          this.x = clamp(this.x + this.facing * stepSpeed * dt, this.arena.x1 + 52, this.arena.x2 - 52);
        }
        const hitMarks = [0.18, 0.38, 0.59, 0.82];
        const hitDmgs  = [7, 8, 8, 10];
        const hitZones = ['high', 'low', 'low', 'high'];
        const hitYs    = [this.y - 78, this.y - 30, this.y - 38, this.y - 82];
        for (let i = 0; i < 4; i++) {
          if (!this.swingHitFlags[i] && this._crossed(this.prevProg, p, hitMarks[i])) {
            this.swingHitFlags[i] = true;
            this._spawnDust(this.x, this.y, -this.facing, 4);
            if (window.sakuraAudio) window.sakuraAudio.playEnemyAttack('sword');
            if (playerFeetDelta < 84 && (dist * this.facing) > -20 && Math.abs(dist) < 138) {
              this._damagePlayer(player, hitDmgs[i], this.facing, i === 3 ? 'Kenjutsu Overhand Cut!' : 'Odachi Combo Slash!', false, hitZones[i], hitYs[i], false, true);
            }
          }
        }
        this.prevProg = p;
        if (p >= 1) {
          this.state = 'idle';
          this.decisionTimer = this.phase === 2 ? 0.18 : 0.28;
        }
      } else if (this.state === 'lunge_thrust') {
        // PRIORITY 2: Flash Lunge Thrust (2nd Most Frequent, Higher Damage: 15 HP!)
        const p = clamp(this.stateTimer / this.stateDur, 0, 1);
        if (p < 0.34) {
          this.facing = dist >= 0 ? 1 : -1;
        } else if (p < 0.52) {
          // Blinding horizontal step-in pierce across the roof — stops cleanly at duel contact instead of ghosting through Kael!
          const dashSpeed = this.phase === 2 ? 1180 : 1040;
          const approachingPlayer = (dist * this.facing > 0);
          if (!approachingPlayer || absDist > 80) {
            this.x = clamp(this.x + this.facing * dashSpeed * dt, this.arena.x1 + 52, this.arena.x2 - 52);
          }
          if (Math.random() < dt * 26) {
            this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, life: 0, maxLife: 0.22 });
          }
          if (!this.swingHitFlags[0] && this._crossed(this.prevProg, p, 0.35)) {
            this.swingHitFlags[0] = true;
            this._spawnDust(this.x, this.y, -this.facing, 9);
            if (window.sakuraAudio) window.sakuraAudio.playEnemyAttack('dagger');
          }
          if (!this.swingHitFlags[1] && playerFeetDelta < 74 && (dist * this.facing) > -34 && Math.abs(dist) < 170) {
            this.swingHitFlags[1] = true;
            this._damagePlayer(player, 17, this.facing, 'Flash Lunge Pierce!', false, 'thrust', this.y - 54);
          }
        }
        this.prevProg = p;
        if (p >= 1) {
          this.state = 'idle';
          this.decisionTimer = this.phase === 2 ? 0.30 : 0.48;
        }
      } else if (this.state === 'spin_multi') {
        // PRIORITY 3: 3D Turn & Blade Rush (Slowed nicely to 2.02s! High Damage: 12-19 HP + 11 HP Wind Slices!)
        const p = clamp(this.stateTimer / this.stateDur, 0, 1);
        // Re-track Kael cleanly between phases if Kael jumped/flipped over him, and never step through Kael!
        if (this._crossed(this.prevProg, p, 0.36) || this._crossed(this.prevProg, p, 0.55) || this._crossed(this.prevProg, p, 0.76)) {
          if (Math.abs(dist) > 12) this.facing = dist >= 0 ? 1 : -1;
        }
        if (p > 0.10 && p < 0.88) {
          const adv = (p >= 0.14 && p <= 0.35) || (p >= 0.56 && p <= 0.74) ? 170 : 112;
          if (dist * this.facing > 78) {
            this.x = clamp(this.x + this.facing * adv * dt, this.arena.x1 + 52, this.arena.x2 - 52);
          }
        }
        const inTurn1 = (p >= 0.16 && p <= 0.34);
        const inTurn2 = (p >= 0.56 && p <= 0.74);
        if (inTurn1 || inTurn2) {
          if (Math.random() < dt * 16) {
            this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, life: 0, maxLife: 0.20 });
          }
          // Continuous 360° active sword sweep hit window during BOTH 3D Z-Depth Turns so spin slashes reliably connect!
          const turnIdx = inTurn1 ? 1 : 4;
          const turnDmg = inTurn1 ? 14 : 15;
          if (!this.swingHitFlags[turnIdx] && playerFeetDelta < 88 && Math.abs(dist) < 168) {
            const hitDir = dist >= 0 ? 1 : -1;
            const prevCd = this.playerHitCooldown;
            if (prevCd > 0.12) this.playerHitCooldown = 0; // allow 3D turn sweep to land cleanly after opener!
            if (this._damagePlayer(player, turnDmg, hitDir, '3D Turn Blade Rush!', false, 'mid', this.y - 54, false, true) || player.isGuarding || player.isDodging) {
              this.swingHitFlags[turnIdx] = true;
            }
          }
        }

        // 6 sword hit beats + 8 flying wind-blade slices!
        const hitMarks = [0.11, 0.24, 0.44, 0.54, 0.66, 0.86];
        const hitDmgs  = [13, 14, 13, 13, 15, 20];
        const hitRange = [140, 168, 144, 144, 168, 160];
        const hitZones = ['low', 'mid', 'high', 'low', 'mid', 'high'];
        const hitYs    = [this.y - 34, this.y - 54, this.y - 78, this.y - 36, this.y - 56, this.y - 84];
        for (let i = 0; i < 6; i++) {
          if (this._crossed(this.prevProg, p, hitMarks[i])) {
            this._spawnDust(this.x, this.y, -this.facing, i === 5 ? 10 : 5);
            if (window.sakuraAudio) window.sakuraAudio.playEnemyAttack(i === 5 ? 'club' : 'sword');
            // Fire paired slices through both turns and the final finisher.
            if (i === 1 || i === 3 || i === 4 || i === 5) {
              const baseY = this.y - (i === 1 ? 62 : (i === 3 ? 42 : (i === 4 ? 52 : 68)));
              const verticalOffsets = [-20, 20];
              for (const offsetY of verticalOffsets) {
                this.windSlices.push({
                  x: this.x + this.facing * 52,
                  y: baseY + offsetY,
                  vx: this.facing * (i === 5 ? 700 : 620),
                  dir: this.facing,
                  dmg: 12,
                  blockable: Math.random() < 0.2,
                  life: 0, maxLife: 1.15,
                  hitDone: false
                });
              }
            }
            if (!this.swingHitFlags[i] && playerFeetDelta < 84 && Math.abs(dist) < hitRange[i] && (i === 1 || i === 4 || (dist * this.facing) > -28)) {
              this.swingHitFlags[i] = true;
              const hitDir = (i === 1 || i === 4) ? (dist >= 0 ? 1 : -1) : this.facing;
              this._damagePlayer(player, hitDmgs[i], hitDir, i === 5 ? 'Kabutowari Overhead Finisher!' : '3D Turn Blade Rush!', false, hitZones[i], hitYs[i], false, true);
            }
          }
        }
        this.prevProg = p;
        if (p >= 1) {
          this.state = 'idle';
          const playerDefending = !!(player.isGuarding || player.isCrouching);
          this.decisionTimer = playerDefending
            ? (this.phase === 2 ? 0.18 : 0.24)
            : (this.phase === 2 ? 0.26 : 0.38);
        }
      } else if (this.state === 'super_power') {
        // PRIORITY 4 (RARE!): SUPER: SHADOW SEVERING GALE — MASSIVE 28 HP GUARD-BREAKING ULTIMATE!
        const p = clamp(this.stateTimer / this.stateDur, 0, 1);
        if (p < 0.36) {
          // Grounded Battōjutsu focus — stormy twilight sky dimming!
          this.facing = dist >= 0 ? 1 : -1;
          this._superStartX = this.x;
          this._superEndX = clamp(this.x + this.facing * 430, this.arena.x1 + 58, this.arena.x2 - 58);
          this.superSkyDim = clamp((p / 0.36) * 0.72, 0, 0.72);
        } else if (p < 0.46) {
          // Blink-of-an-eye Shadow-Step flash cut across the rooftop!
          const u = (p - 0.36) / 0.10;
          this.x = lerp(this._superStartX, this._superEndX, easeOutQuart(u));
          this.superSkyDim = 0.76;
          if (!this.swingHitFlags[0]) {
            this.swingHitFlags[0] = true;
            this.superShotsUsed++;
            this.cooldowns.super_power = this.superShotsUsed < 2
              ? 2.5
              : (this.phase === 2 ? 13.5 : 17.5);
            this.stageFlash = 0.42;
            this.screenShake = 10;
            this._spawnDust(this._superStartX, this.y, -this.facing, 12);
            if (window.sakuraAudio) window.sakuraAudio.playEnemyAttack('club');
            for (let g = 1; g <= 3; g++) {
              this.afterimages.push({
                x: lerp(this._superStartX, this._superEndX, g * 0.25),
                y: this.y, facing: this.facing, life: 0, maxLife: 0.36
              });
            }
            // Spawn the 5 crisp Zantetsuken Spatial Vacuum Slashes across his cut path!
            const midX = (this._superStartX + this._superEndX) * 0.5;
            this.superEffects.push({
              kind: 'vacuum_storm',
              cx: midX, cy: this.y - 68, dir: this.facing,
              x1: Math.min(this._superStartX, this._superEndX) - 45,
              x2: Math.max(this._superStartX, this._superEndX) + 45,
              life: 0, maxLife: 1.05, hitDone: false
            });
          }
        } else if (p < 0.84) {
          this.superSkyDim = lerp(0.76, 0.12, (p - 0.46) / 0.38);
          // Launch the sweeping Severing Gale Crescent Wave!
          if (!this.swingHitFlags[1] && this._crossed(this.prevProg, p, 0.50)) {
            this.swingHitFlags[1] = true;
            this.superEffects.push({
              kind: 'gale_wave',
              x: (this._superStartX + this._superEndX) * 0.5,
              y: this.y,
              vx: this.facing * 560,
              dir: this.facing,
              life: 0, maxLife: 0.95, hitDone: false
            });
          }
        } else {
          this.superSkyDim = lerp(0.12, 0, (p - 0.84) / 0.16);
        }
        this.prevProg = p;
        if (p >= 1) {
          this.superSkyDim = 0;
          this.state = 'idle';
          this.decisionTimer = this.phase === 2 ? 0.55 : 0.85;
        }
      }
      // Integrate Boss vertical jump & rooftop landing physics!
      if (!this.onGround || this.vy < 0 || this.y < this.arena.y) {
        this.vy += 1650 * dt;
        this.y += this.vy * dt;
        if (this.y >= this.arena.y) {
          this.y = this.arena.y;
          this.vy = 0;
          this.onGround = true;
          this._spawnDust(this.x, this.arena.y, -1, 5);
          this._spawnDust(this.x, this.arena.y, 1, 5);
          if (this.state === 'jump_maneuver') {
            if (this.cur) this.cur.bodyRot = 0;
            this.facing = dist >= 0 ? 1 : -1;
            this.vx = 0;
            if (this.jumpMode === 'aerial_slash' && !this.jumpHitDone && Math.abs(dist) < 140 && Math.abs(playerFeetDelta) < 82) {
              this.jumpHitDone = true;
              if (window.sakuraAudio) window.sakuraAudio.playEnemyAttack('sword');
              this._damagePlayer(player, 13, this.facing, 'Leaping Kabuto Cleave!', false, 'high', this.y - 72);
            }
            this.state = 'idle';
            this.stateTimer = 0;
            this.decisionTimer = this.phase === 2 ? 0.12 : 0.20;
          }
        }
      }
      // Enforce solid body pushbox collision so Kurogane & Kael maintain clean sword-dueling space!
      this.resolvePlayerBodyCollision(player);
    }

    _updateParticlesAndFX(dt, player, keys, combat) {
      const px = player.x + player.w * 0.5;
      const py = player.y + player.h * 0.5;

      // 1. Wind-Blade Slices: 20% are guardable; the rest break guard and must be dodged.
      for (let i = this.windSlices.length - 1; i >= 0; i--) {
        const w = this.windSlices[i];
        w.life += dt;
        w.x += w.vx * dt;
        if (w.life >= w.maxLife || w.x < this.arena.x1 - 120 || w.x > this.arena.x2 + 120) {
          this.windSlices.splice(i, 1);
          continue;
        }
        if (!w.hitDone && Math.abs(w.x - px) < 38 && Math.abs(w.y - py) < 52) {
          w.hitDone = true;
          if (keys && keys.e && combat && typeof combat.triggerProjectileCounterLeap === 'function' && !player.isDodging) {
            combat.triggerProjectileCounterLeap(player, this.x, w.x, w.y);
            this._spawnSparks(w.x, w.y, -w.dir, 10, true);
            this.windSlices.splice(i, 1);
            continue;
          }
          if (!this.playerDead) {
            this._damagePlayer(player, w.dmg, w.dir, 'Spinning Wind-Blade Slice!', !w.blockable, 'mid', w.y, true, true);
          }
          this.windSlices.splice(i, 1);
        }
      }

      // 2. Super Shot: Shadow Severing Gale Effects (28 HP MASSIVE GUARD-BREAKING DAMAGE!)
      for (let i = this.superEffects.length - 1; i >= 0; i--) {
        const ef = this.superEffects[i];
        ef.life += dt;
        if (ef.life >= ef.maxLife) {
          this.superEffects.splice(i, 1);
          continue;
        }
        if (ef.kind === 'vacuum_storm') {
          // Delayed vacuum snap hits at life >= 0.16!
          if (!ef.hitDone && ef.life >= 0.16 && ef.life <= 0.42) {
            if (px >= ef.x1 && px <= ef.x2 && Math.abs((player.y + player.h) - this.y) < 92) {
              ef.hitDone = true;
              this._damagePlayer(player, 28, ef.dir, 'SUPER: Shadow Severing Gale!', true, undefined, undefined, true);
            }
          }
        } else if (ef.kind === 'gale_wave') {
          ef.x += ef.vx * dt;
          if (!ef.hitDone && Math.abs(ef.x - px) < 58 && Math.abs((player.y + player.h) - ef.y) < 110) {
            ef.hitDone = true;
            this._damagePlayer(player, 28, ef.dir, 'SUPER: Severing Gale Wave!', true, undefined, undefined, true);
          }
        }
      }

      // 3. Afterimages
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].life += dt;
        if (this.afterimages[i].life >= this.afterimages[i].maxLife) this.afterimages.splice(i, 1);
      }

      // 4. Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) { this.particles.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'dust') { p.vx *= (1 - dt * 4); p.vy *= (1 - dt * 3); }
        else { p.vy += 580 * dt; }
      }

      // 5. Floating Damage / Parry Numbers
      for (let i = this.floatNums.length - 1; i >= 0; i--) {
        const f = this.floatNums[i];
        f.life += dt;
        f.y += f.vy * dt;
        f.vy *= (1 - dt * 2.5);
        if (f.life >= f.maxLife) this.floatNums.splice(i, 1);
      }
    }

    _syncBossHUD(dt) {
      if (!this.hud) return;
      const shouldShow = this.active && (!this.defeated || this.victoryTimer < 3.6);
      if (shouldShow !== this.hud.visible) {
        this.hud.visible = shouldShow;
        this.hud.root.classList.toggle('visible', shouldShow);
        const areaBanner = document.getElementById('area-banner');
        if (areaBanner && shouldShow) areaBanner.classList.remove('show');
      }
      if (!shouldShow) return;

      this.trailHp = lerp(this.trailHp, this.hp, Math.min(1, dt * 3.8));
      const hpPct = clamp((this.hp / this.maxHp) * 100, 0, 100).toFixed(1) + '%';
      const trPct = clamp((this.trailHp / this.maxHp) * 100, parseFloat(hpPct), 100).toFixed(1) + '%';
      if (hpPct !== this.hud.lastHpPct) {
        this.hud.lastHpPct = hpPct;
        this.hud.fill.style.width = hpPct;
      }
      if (trPct !== this.hud.lastTrPct) {
        this.hud.lastTrPct = trPct;
        this.hud.trail.style.width = trPct;
      }
      if (this.hp !== this.hud.lastHp) {
        this.hud.lastHp = this.hp;
        this.hud.hpText.textContent = `${this.hp} / ${this.maxHp}`;
      }
      const moveLabel = this.calloutTimer > 0 ? this.activeCallout : (this.phase === 2 ? 'PHASE II • RELENTLESS PURSUIT' : 'STANCE: CHŪDAN-NO-KAMAE');
      if (moveLabel !== this.hud.lastMove) {
        this.hud.lastMove = moveLabel;
        this.hud.move.textContent = moveLabel;
      }
    }

    // =========================================================================
    // WORLD CANVAS BACK LAYER (Ground Shadow, Arena Barrier Pillars & Ink Ghosts)
    // =========================================================================
    renderBack(ctx, camX, camY, viewW, viewH, time) {
      if (this.escapedToRiver) return;
      const screenX = this.x - camX;
      const screenY = this.y + 7 - camY;
      if (screenX < -450 || screenX > viewW + 450 || screenY < -350 || screenY > viewH + 350) return;

      ctx.save();
      ctx.translate(0, -camY);

      // Subtle atmospheric twilight dim during Rare Super Severing Gale!
      if (this.superSkyDim > 0.02) {
        ctx.fillStyle = `rgba(10, 12, 22, ${(this.superSkyDim * 0.56).toFixed(2)})`;
        ctx.fillRect(0, camY, viewW, viewH);
      }

      // Subtle Rooftop Duel Spiritual Ward Borders while Boss is alive (zero per-frame gradient allocations!)
      if (this.active && !this.defeated) {
        const pulse = 0.24 + Math.sin(time * 4.2) * 0.08;
        const sx1 = this.arena.x1 + 6 - camX;
        const sx2 = this.arena.x2 - 6 - camX;
        ctx.fillStyle = `rgba(196, 36, 56, ${(pulse * 1.15).toFixed(2)})`;
        ctx.fillRect(sx1 - 3, this.arena.y - 115, 6, 115);
        ctx.fillRect(sx2 - 3, this.arena.y - 115, 6, 115);
        ctx.fillStyle = `rgba(235, 186, 114, ${(pulse * 0.55).toFixed(2)})`;
        ctx.fillRect(sx1 - 2, this.arena.y - 190, 4, 90);
        ctx.fillRect(sx2 - 2, this.arena.y - 190, 4, 90);
      }

      // Smoky Obsidian Ink Afterimages behind dashes/spins
      for (let i = 0; i < this.afterimages.length; i++) {
        const a = this.afterimages[i];
        const u = a.life / a.maxLife;
        const alpha = (1 - u) * 0.28;
        const ax = a.x - camX;
        const ay = a.y;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.scale(a.facing * BOSS_SVG_SCALE, BOSS_SVG_SCALE);
        ctx.fillStyle = `rgba(18, 22, 34, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(8, -361); ctx.lineTo(-84, -307); ctx.lineTo(93, -297); ctx.closePath();
        ctx.fill();
        ctx.fillRect(-38, -242, 78, 160);
        ctx.fillRect(-30, -128, 66, 128);
        ctx.restore();
      }

      // Ground Contact Shadow on Pagoda Rooftop (pinned to rooftop floor & scales cleanly with Boss jump height!)
      const heightAboveRoof = Math.max(0, this.arena.y - this.y);
      const shScale = clamp(1 - heightAboveRoof / 240, 0.42, 1);
      const shAlpha = clamp(0.52 - heightAboveRoof / 340, 0.16, 0.52);
      ctx.fillStyle = `rgba(10, 5, 16, ${shAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(screenX, this.arena.y + 7, 34 * shScale, 6.5 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // =========================================================================
    // WORLD SVG RIG SYNC (Exact 2-Bone IK Two-Handed Grip + 3D Z-Turn Views!)
    // =========================================================================
    syncSVG(camX, camY, viewW, viewH, dt) {
      if (!this.svgMounted) this._mountSVG();
      if (!this.svgRoot) return;
      if (!this._svgCache) this._svgCache = {};
      const cache = this._svgCache;
      const setDisp = (key, el, show) => {
        const v = show ? 'inline' : 'none';
        if (cache[key] !== v) { cache[key] = v; el.style.display = v; }
      };
      const setAttr = (key, el, attr, val) => {
        if (cache[key] !== val) { cache[key] = val; el.setAttribute(attr, val); }
      };

      const screenX = this.x - camX;
      const screenY = this.y + 7 - camY;
      const onScreen = !this.escapedToRiver && (screenX > -320 && screenX < viewW + 320 && screenY > -260 && screenY < viewH + 260);
      if (!onScreen) {
        setDisp('root', this.svgRoot, false);
        return;
      }
      setDisp('root', this.svgRoot, true);
      setAttr('rootTx', this.svgRoot, 'transform', `translate(${screenX.toFixed(1)}, ${screenY.toFixed(1)}) scale(${BOSS_SVG_SCALE}, ${BOSS_SVG_SCALE})`);

      const d = this.dom;
      const br = Math.sin(this.animT * 2.4);
      let tgt = {
        bobY: 10 + br * 2.4, bodyRot: 0, torso: 8 + br * 1.0, head: -6 + br * 1.1,
        legF: -20, kneeF: 28, footF: -8,
        legB: 22, kneeB: 20, footB: -16,
        armF: -44 + br * 1.6, elbowF: -36, katana: 54,
        armB: -12, elbowB: -28
      };

      let useTwoHandIK = true;
      let activeView = 'front';
      let viewFlip = this.facing;
      let depthScaleX = 1.0;
      let roarMouth = false;
      let showBladeSheen = false;
      let showWindGather = false;
      let showYaw = false;
      let showSteelArc = false;
      let showThrustVfx = false;
      const voiceSpeaking = !!(window.sakuraAudio
        && typeof window.sakuraAudio.isVoiceSpeaking === 'function'
        && window.sakuraAudio.isVoiceSpeaking('kurogane'));

      const p = this.stateDur > 0 ? clamp(this.stateTimer / this.stateDur, 0, 1) : 0;

      if (this.state === 'defeated') {
        useTwoHandIK = false;
        tgt = {
          bobY: 64, bodyRot: 0, torso: 28, head: 22,
          legF: -64, kneeF: 108, footF: -22, legB: 44, kneeB: 84, footB: -36,
          armF: 18, elbowF: -12, katana: 68, armB: 22, elbowB: -26
        };
      } else if (this.state === 'hurt' && this.hurtReaction === 'backstab') {
        const recoil = Math.sin(Math.PI * clamp(this.stateTimer / 0.36, 0, 1));
        tgt = {
          bobY: 14 + recoil * 8, bodyRot: 0,
          torso: -16 - recoil * 26, head: -14 - recoil * 18,
          legF: -12 - recoil * 10, kneeF: 20 + recoil * 14, footF: -6,
          legB: 26 + recoil * 10, kneeB: 32 + recoil * 10, footB: -22,
          armF: -68 - recoil * 42, elbowF: -44 - recoil * 18, katana: 40 + recoil * 54,
          armB: -36 - recoil * 30, elbowB: -42 - recoil * 18
        };
      } else if (this.state === 'hurt') {
        tgt = {
          bobY: 14, bodyRot: 0, torso: -16, head: -14,
          legF: -12, kneeF: 20, footF: -6, legB: 26, kneeB: 32, footB: -22,
          armF: -68, elbowF: -44, katana: 40, armB: -36, elbowB: -42
        };
      } else if (this.state === 'phase_roar') {
        roarMouth = true;
        tgt = {
          bobY: 16, bodyRot: 0, torso: -12, head: -16,
          legF: -28, kneeF: 44, footF: -12, legB: 30, kneeB: 36, footB: -22,
          armF: -68, elbowF: -38, katana: 38, armB: -40, elbowB: -56
        };
        showWindGather = true;
        const shrink = 1.25 - ((this.animT * 2.2) % 0.9);
        setAttr('gatherR1', d.gatherR1, 'rx', (155 * shrink).toFixed(1));
      } else if (this.state === 'key_receive') {
        useTwoHandIK = false;
        const rp = clamp(this.receiveProg || 0, 0, 1);
        const br2 = Math.sin(this.animT * 2.6);
        tgt = {
          bobY: 8 + br2 * 1.8, bodyRot: 0, torso: lerp(4, 11, rp), head: lerp(-4, 2, rp),
          legF: -20, kneeF: 28, footF: -8, legB: 22, kneeB: 20, footB: -16,
          armF: -22, elbowF: -28, katana: 58,
          armB: lerp(-18, -86, rp), elbowB: lerp(-34, -8, rp)
        };
      } else if (this.state === 'roof_beckon') {
        // Stoic, calm rooftop-edge watching stance — arms relaxed & still (NO hand waving!),
        // katana lowered calmly at side, scarf flowing in evening wind, communicating purely via gaze & expression!
        useTwoHandIK = false;
        const br = Math.sin(this.animT * 2.1);
        const headExtra = typeof this.cutsceneHeadTilt === 'number' ? this.cutsceneHeadTilt : 14;
        const torsoExtra = typeof this.cutsceneTorsoLean === 'number' ? this.cutsceneTorsoLean : 6;
        tgt = {
          bobY: 8 + br * 1.2, bodyRot: 0, torso: torsoExtra + br * 0.6, head: headExtra,
          legF: -18, kneeF: 24, footF: -6, legB: 20, kneeB: 18, footB: -14,
          armF: 10 + br * 0.8, elbowF: -14, katana: 78,
          armB: 10 - br * 0.7, elbowB: -16
        };
      } else if (this.state === 'key_show') {
        // Final Boss Intro Cutscene: holds the stolen golden Chaos Cave Key up in his 5-finger clenched fist!
        useTwoHandIK = false;
        const kp = clamp(this.receiveProg || 0, 0, 1);
        const br2 = Math.sin(this.animT * 2.6);
        tgt = {
          bobY: 8 + br2 * 1.4, bodyRot: 0, torso: lerp(4, -3, kp), head: lerp(4, -2, kp),
          legF: -20, kneeF: 26, footF: -8, legB: 22, kneeB: 20, footB: -16,
          armF: 10, elbowF: -16, katana: 74,
          armB: lerp(-12, -112, kp), elbowB: lerp(-24, -12, kp)
        };
      } else if (this.state === 'key_celebrate') {
        useTwoHandIK = false;
        roarMouth = true;
        showWindGather = true;
        const pulse = Math.sin(this.animT * 5.2);
        tgt = {
          bobY: 8 + pulse * 2.2, bodyRot: 0, torso: -10, head: -20,
          legF: -24, kneeF: 36, footF: -10, legB: 28, kneeB: 28, footB: -20,
          armF: -22, elbowF: -26, katana: 62,
          armB: -166 + pulse * 3.5, elbowB: -8
        };
        const shrink = 1.25 - ((this.animT * 2.2) % 0.9);
        setAttr('gatherR1', d.gatherR1, 'rx', (168 * shrink).toFixed(1));
        setAttr('gatherR2', d.gatherR2, 'rx', (232 * (1.25 - (((this.animT + 0.25) * 2.2) % 0.9))).toFixed(1));
      } else if (this.state === 'guard') {
        tgt = {
          bobY: 20, bodyRot: 0, torso: 8, head: -6,
          legF: -28, kneeF: 44, footF: -14, legB: 30, kneeB: 36, footB: -22,
          armF: -58, elbowF: -52, katana: -52, armB: -42, elbowB: -64
        };
      } else if (this.state === 'approach' || this.state === 'backstep') {
        const ph = this.animT * 13.0;
        const s = Math.sin(ph), c = Math.cos(ph);
        tgt = {
          bobY: 16 + Math.abs(c) * 14, bodyRot: 0,
          torso: this.state === 'backstep' ? -10 : 28, head: -16,
          legF: s * 52, kneeF: clamp(32 - c * 42, 6, 86), footF: clamp(-14 - s * 18, -36, 18),
          legB: -s * 52, kneeB: clamp(32 + c * 42, 6, 86), footB: clamp(-14 + s * 18, -36, 18),
          armF: 24 + c * 5, elbowF: -22, katana: 145, armB: -36, elbowB: -64
        };
      } else if (this.state === 'dive_plunge') {
        // Athletic Swimmer / Cliff-Diver Head-First Plunge (NO spinning/rotation!)
        // Arms stretched straight past head in sleek spearhead, legs extended straight & toes pointed!
        useTwoHandIK = false;
        const dp = clamp(this.stateTimer / 0.32, 0, 1);
        const de = 1 - Math.pow(1 - dp, 3);
        const flutter = Math.sin(this.animT * 10.5) * 2.2;
        const diveRot = typeof this.diveAngleDeg === 'number' ? this.diveAngleDeg : 148;
        tgt = {
          bobY: 0,
          bodyRot: diveRot,
          torso: lerp(14, -8, de),
          head: lerp(-6, -12, de),
          legF: lerp(-22, 8 + flutter, de),
          kneeF: lerp(34, 6, de),
          footF: lerp(-8, 28, de),
          legB: lerp(28, 14 - flutter, de),
          kneeB: lerp(42, 10, de),
          footB: lerp(-12, 30, de),
          armF: lerp(-112, -168, de),
          elbowF: lerp(-22, -6, de),
          katana: lerp(30, -86, de),
          armB: lerp(-96, -162, de),
          elbowB: lerp(-28, -8, de)
        };
      } else if (this.state === 'jump_maneuver') {
        if (this.jumpMode === 'flip') {
          const u = clamp(this.stateTimer / 0.68, 0, 1);
          const sm = u * u * u * (u * (u * 6 - 15) + 10);
          tgt = {
            bobY: 6, bodyRot: sm * 360 * (this.jumpFlipSign || 1), torso: 12, head: 10,
            legF: -58, kneeF: 94, footF: -20, legB: 28, kneeB: 96, footB: -24,
            armF: -34, elbowF: -72, katana: 44, armB: -36, elbowB: -64
          };
        } else {
          const u = clamp(this.stateTimer / 0.72, 0, 1);
          if (u < 0.44) {
            const c = easeOutCubic(u / 0.44);
            tgt = {
              bobY: 4, bodyRot: 0, torso: lerp(4, -14, c), head: lerp(-4, 8, c),
              legF: -52, kneeF: 88, footF: -18, legB: 32, kneeB: 64, footB: -20,
              armF: lerp(-44, -148, c), elbowF: lerp(-36, -12, c), katana: lerp(54, 20, c),
              armB: -36, elbowB: -48
            };
          } else {
            const c = easeOutCubic(clamp((u - 0.44) / 0.34, 0, 1));
            roarMouth = true;
            showBladeSheen = true;
            tgt = {
              bobY: 12, bodyRot: 0, torso: lerp(-14, 24, c), head: lerp(8, -14, c),
              legF: -38, kneeF: 64, footF: -12, legB: 38, kneeB: 42, footB: -16,
              armF: lerp(-148, 20, c), elbowF: -10, katana: lerp(20, 128, c),
              armB: -32, elbowB: -44
            };
            const arcOp = Math.sin(clamp((u - 0.44) / 0.36, 0, 1) * Math.PI);
            if (arcOp > 0.05) {
              showSteelArc = true;
              setAttr('steelArcOp', d.steelArc, 'opacity', (arcOp * 0.78).toFixed(2));
              setAttr('steelArcTx', d.steelArc, 'transform', `translate(0, ${(tgt.bobY - 165).toFixed(1)}) scale(${this.facing * 1.15}, 1.15) rotate(${lerp(-24, 18, c).toFixed(1)}) translate(0, 165)`);
            }
          }
        }
      } else if (this.state === 'normal_combo') {
        tgt = sampleTimeline(NORMAL_COMBO_FRAMES, p);
        let arcOp = 0, arcRot = 0, arcFlipY = 1, arcScale = 1.0;
        if (p >= 0.14 && p <= 0.27) { arcOp = Math.sin(((p - 0.14) / 0.13) * Math.PI); arcRot = 6; }
        else if (p >= 0.34 && p <= 0.46) { arcOp = Math.sin(((p - 0.34) / 0.12) * Math.PI); arcRot = -18; arcFlipY = -1; }
        else if (p >= 0.54 && p <= 0.66) { arcOp = Math.sin(((p - 0.54) / 0.12) * Math.PI); arcRot = 24; arcScale = 1.1; }
        else if (p >= 0.77 && p <= 0.90) { arcOp = Math.sin(((p - 0.77) / 0.13) * Math.PI); arcRot = 12; arcScale = 1.22; roarMouth = true; }
        if (arcOp > 0.04) {
          showBladeSheen = true;
          showSteelArc = true;
          setAttr('steelArcOp', d.steelArc, 'opacity', (arcOp * 0.74).toFixed(2));
          setAttr('steelArcTx', d.steelArc, 'transform', `translate(0, ${(tgt.bobY - 165).toFixed(1)}) scale(${this.facing * arcScale}, ${arcFlipY * arcScale}) rotate(${arcRot}) translate(0, 165)`);
        }
      } else if (this.state === 'lunge_thrust') {
        tgt = sampleTimeline(LUNGE_THRUST_FRAMES, p);
        showThrustVfx = true;
        let glintOp = '0', beamOp = '0';
        if (p < 0.34) {
          const gp = Math.sin(clamp((p - 0.10) / 0.22, 0, 1) * Math.PI);
          glintOp = gp.toFixed(2);
          setAttr('thrustVfxTx', d.thrustVfx, 'transform', `translate(0, ${tgt.bobY.toFixed(1)}) scale(${this.facing}, 1)`);
          setAttr('thrustGlintTx', d.thrustGlint, 'transform', `translate(40, -250) scale(${(0.5 + gp * 0.75).toFixed(2)})`);
        } else if (p < 0.72) {
          const u = (p - 0.34) / 0.38;
          roarMouth = u < 0.45;
          showBladeSheen = u < 0.65;
          setAttr('thrustVfxTx', d.thrustVfx, 'transform', `translate(0, ${(tgt.bobY - 38).toFixed(1)}) scale(${this.facing}, 1)`);
          const bOp = u < 0.14 ? u / 0.14 : clamp(1 - (u - 0.24) * 1.45, 0, 1);
          beamOp = (bOp * 0.76).toFixed(2);
        }
        setAttr('thrustGlintOp', d.thrustGlint, 'opacity', glintOp);
        setAttr('thrustBeamOp', d.thrustBeam, 'opacity', beamOp);
      } else if (this.state === 'spin_multi') {
        tgt = sampleTimeline(SPIN_RUSH_FRAMES, p);
        let inSpin = false, spinProg = 0;
        if (p >= 0.15 && p <= 0.35) { inSpin = true; spinProg = (p - 0.15) / 0.20; }
        else if (p >= 0.56 && p <= 0.75) { inSpin = true; spinProg = (p - 0.56) / 0.19; }

        if (inSpin) {
          showBladeSheen = true;
          roarMouth = true;
          if (spinProg < 0.16) {
            activeView = 'front'; viewFlip = this.facing; depthScaleX = lerp(1.0, 0.88, spinProg / 0.16);
          } else if (spinProg < 0.36) {
            const u3 = (spinProg - 0.16) / 0.20;
            activeView = 'turn3q'; viewFlip = this.facing; depthScaleX = lerp(0.92, 0.98, Math.sin(u3 * Math.PI));
            setAttr('t3qUpper', d.t3qUpper, 'transform', `rotate(${lerp(22, 16, u3).toFixed(1)}, 0, -158)`);
            setAttr('t3qKatana', d.t3qKatana, 'transform', `translate(14, -172) rotate(${lerp(-14, 4, u3).toFixed(1)})`);
          } else if (spinProg < 0.64) {
            const ub = (spinProg - 0.36) / 0.28;
            activeView = 'back'; viewFlip = this.facing; depthScaleX = lerp(0.96, 1.0, Math.sin(ub * Math.PI));
            setAttr('backUpper', d.backUpper, 'transform', `rotate(${lerp(18, -14, ub).toFixed(1)}, 0, -158)`);
            setAttr('backKatana', d.backKatana, 'transform', `translate(0, -162) rotate(${lerp(-14, 14, ub).toFixed(1)})`);
          } else if (spinProg < 0.84) {
            const u3 = (spinProg - 0.64) / 0.20;
            activeView = 'turn3q'; viewFlip = -this.facing; depthScaleX = lerp(0.92, 0.98, Math.sin(u3 * Math.PI));
            setAttr('t3qUpper', d.t3qUpper, 'transform', `rotate(${lerp(-14, -22, u3).toFixed(1)}, 0, -158)`);
            setAttr('t3qKatana', d.t3qKatana, 'transform', `translate(14, -172) rotate(${lerp(10, -8, u3).toFixed(1)})`);
          } else {
            activeView = 'front'; viewFlip = this.facing; depthScaleX = lerp(0.88, 1.0, (spinProg - 0.84) / 0.16);
          }
          const ribOp = Math.sin(spinProg * Math.PI) * 0.82;
          showYaw = true;
          const rTx = `translate(0, ${tgt.bobY.toFixed(1)}) scale(${this.facing}, 1)`;
          setAttr('yawBackTx', d.yawBack, 'transform', rTx);
          setAttr('yawFrontTx', d.yawFront, 'transform', rTx);
          setAttr('yawBackOp', d.yawBack, 'opacity', (ribOp * 0.85).toFixed(2));
          setAttr('yawFrontOp', d.yawFront, 'opacity', ribOp.toFixed(2));
        } else {
          let arcOp = 0, arcRot = 0, arcFlipY = 1, arcScale = 1.0;
          if (p >= 0.07 && p <= 0.15) { arcOp = Math.sin(((p - 0.07) / 0.08) * Math.PI); arcRot = -20; arcFlipY = -1; }
          else if (p >= 0.40 && p <= 0.49) { arcOp = Math.sin(((p - 0.40) / 0.09) * Math.PI); arcRot = 10; }
          else if (p >= 0.50 && p <= 0.56) { arcOp = Math.sin(((p - 0.50) / 0.06) * Math.PI); arcRot = -22; arcFlipY = -1; }
          else if (p >= 0.81 && p <= 0.93) { arcOp = Math.sin(((p - 0.81) / 0.12) * Math.PI); arcRot = 14; arcScale = 1.24; roarMouth = true; }
          if (arcOp > 0.04) {
            showBladeSheen = true;
            showSteelArc = true;
            setAttr('steelArcOp', d.steelArc, 'opacity', (arcOp * 0.74).toFixed(2));
            setAttr('steelArcTx', d.steelArc, 'transform', `translate(0, ${(tgt.bobY - 165).toFixed(1)}) scale(${this.facing * arcScale}, ${arcFlipY * arcScale}) rotate(${arcRot}) translate(0, 165)`);
          }
        }
      } else if (this.state === 'super_power') {
        tgt = sampleTimeline(SUPER_GALE_FRAMES, p);
        useTwoHandIK = (p >= 0.37 && p <= 0.90);
        if (p < 0.36) {
          showWindGather = true;
          const shrink = 1.25 - ((this.animT * 2.0) % 0.9);
          setAttr('gatherR1', d.gatherR1, 'rx', (155 * shrink).toFixed(1));
          setAttr('gatherR2', d.gatherR2, 'rx', (220 * (1.25 - (((this.animT + 0.25) * 2.0) % 0.9))).toFixed(1));
          if (p > 0.24) {
            showThrustVfx = true;
            setAttr('thrustBeamOp', d.thrustBeam, 'opacity', '0');
            setAttr('thrustVfxTx', d.thrustVfx, 'transform', `translate(0, ${tgt.bobY.toFixed(1)}) scale(${this.facing}, 1)`);
            const gp = Math.sin(((p - 0.24) / 0.12) * Math.PI);
            setAttr('thrustGlintOp', d.thrustGlint, 'opacity', gp.toFixed(2));
            setAttr('thrustGlintTx', d.thrustGlint, 'transform', `translate(-18, -162) scale(${(0.6 + gp * 0.95).toFixed(2)})`);
          }
        } else if (p < 0.50) {
          roarMouth = true;
          showBladeSheen = true;
        }
      }

      setDisp('windGather', d.windGather, showWindGather);
      setDisp('yawBack', d.yawBack, showYaw);
      setDisp('yawFront', d.yawFront, showYaw);
      setDisp('steelArc', d.steelArc, showSteelArc);
      setDisp('thrustVfx', d.thrustVfx, showThrustVfx);

      if (this.hitReactTimer > 0 && this.hitReactDuration > 0) {
        const recoil = Math.sin(Math.PI * clamp(1 - this.hitReactTimer / this.hitReactDuration, 0, 1));
        tgt.bobY += recoil * 5;
        tgt.torso -= recoil * 20;
        tgt.head -= recoil * 12;
        tgt.legF += recoil * 14;
        tgt.kneeF += recoil * 24;
        tgt.legB -= recoil * 12;
        tgt.kneeB += recoil * 10;
        tgt.armF -= recoil * 18;
        tgt.katana += recoil * 30;
      }

      // Smooth pose integration
      const isTL = (this.state === 'normal_combo' || this.state === 'lunge_thrust' || this.state === 'spin_multi' || this.state === 'super_power' || this.state === 'jump_maneuver' || this.state === 'dive_plunge');
      const bl = isTL ? 1 : Math.min(1, dt * 16);
      for (let i = 0; i < POSE_KEYS.length; i++) {
        const k = POSE_KEYS[i];
        this.cur[k] = lerp(this.cur[k], tgt[k] || 0, bl);
      }

      // Spring-Damper Secondary Physics (Scarf, Ponytail, Skirt, Chaos Key)
      const vx = clamp((this.x - this.phys.prevX) / Math.max(0.008, dt), -1500, 1500) * this.facing;
      this.phys.prevX = this.x;
      const rooftopWind = this.state === 'roof_beckon' ? 18 + Math.sin(this.animT * 5.2) * 8.5 : 0;
      const windBase = Math.sin(this.animT * 3.6) * 5 + Math.cos(this.animT * 6.4) * 2.5 + rooftopWind;
      const stepSpring = (val, vel, target, k, damp) => {
        const acc = (target - val) * k - vel * damp;
        const nv = vel + acc * dt;
        return [val + nv * dt, nv];
      };
      [this.phys.scarf, this.phys.scarfV] = stepSpring(this.phys.scarf, this.phys.scarfV, clamp(-vx * 0.032 + windBase, -46, 36), 95, 11);
      [this.phys.pony, this.phys.ponyV]   = stepSpring(this.phys.pony, this.phys.ponyV, clamp(-vx * 0.025 + windBase * 0.7, -38, 30), 110, 12);
      [this.phys.skirt, this.phys.skirtV] = stepSpring(this.phys.skirt, this.phys.skirtV, clamp(-vx * 0.014 + this.cur.torso * 0.25, -24, 24), 120, 14);
      [this.phys.key, this.phys.keyV]     = stepSpring(this.phys.key, this.phys.keyV, clamp(14 + Math.abs(vx) * 0.024 + Math.sin(this.animT * 2.5) * 4, -20, 48), 85, 9);

      // Zero-cost GPU-friendly SVG visibility & transforms (NO CPU SVG style.filter!)
      setDisp('frontView', d.frontView, activeView === 'front');
      setDisp('turn3q', d.turn3q, activeView === 'turn3q');
      setDisp('backView', d.backView, activeView === 'back');

      setAttr('flip', d.flip, 'transform', `scale(${(viewFlip * depthScaleX).toFixed(3)}, 1)`);
      setAttr('roll', d.roll, 'transform', `translate(0, ${this.cur.bobY.toFixed(1)}) rotate(${this.cur.bodyRot.toFixed(1)}, 0, -162)`);
      setDisp('bladeSheen', d.bladeSheen, showBladeSheen);

      const voiceMouthOpen = voiceSpeaking && Math.sin(this.animT * 24) > 0;
      const cutsceneMouthOpen = !!(this.cutsceneTalking && Math.sin(this.animT * 19) > -0.18);
      const mouthOpen = this.cutsceneTalking ? cutsceneMouthOpen : (voiceSpeaking ? voiceMouthOpen : roarMouth);
      if (activeView === 'front') {
        const rad = this.cur.torso * DEG;
        const cR = Math.cos(rad), sR = Math.sin(rad);
        const fk = (px, py) => {
          const dx = px, dy = py + 158;
          return `${(dx * cR - dy * sR - dx).toFixed(1)}, ${(dx * sR + dy * cR - dy).toFixed(1)}`;
        };
        setAttr('legF', d.legF, 'transform', `rotate(${this.cur.legF.toFixed(1)}, -18, -126)`);
        setAttr('kneeF', d.kneeF, 'transform', `rotate(${this.cur.kneeF.toFixed(1)}, -20, -56)`);
        setAttr('footF', d.footF, 'transform', `rotate(${this.cur.footF.toFixed(1)}, -18, -12)`);
        setAttr('legB', d.legB, 'transform', `rotate(${this.cur.legB.toFixed(1)}, 16, -126)`);
        setAttr('kneeB', d.kneeB, 'transform', `rotate(${this.cur.kneeB.toFixed(1)}, 16, -56)`);
        setAttr('footB', d.footB, 'transform', `rotate(${this.cur.footB.toFixed(1)}, 18, -12)`);
        setAttr('skirt', d.skirt, 'transform', `rotate(${this.phys.skirt.toFixed(1)}, 0, -158)`);
        const showHipKey = !this.defeated && !this.hideHipKey;
        setDisp('keyDisp', d.key, showHipKey);
        if (showHipKey) setAttr('key', d.key, 'transform', `translate(29, -156) rotate(${(-this.phys.key).toFixed(1)})`);
        setAttr('saya', d.saya, 'transform', `rotate(${(this.cur.torso * 0.35).toFixed(1)}, -20, -154)`);
        setAttr('torso', d.torso, 'transform', `rotate(${this.cur.torso.toFixed(1)}, 0, -158)`);
        setAttr('scarf', d.scarf, 'transform', `translate(${fk(0, -236)}) rotate(${(this.cur.torso * 0.65).toFixed(1)}, 0, -236)`);
        setAttr('scarfTail', d.scarfTail, 'transform', `rotate(${this.phys.scarf.toFixed(1)}, -24, -246)`);
        setAttr('head', d.head, 'transform', `translate(${fk(0, -252)}) rotate(${(this.cur.torso * 0.6 + this.cur.head).toFixed(1)}, 0, -252)`);
        setAttr('ponytail', d.ponytail, 'transform', `rotate(${this.phys.pony.toFixed(1)}, -24, -290)`);

        const frontArmAng = this.cur.torso * 0.45 + this.cur.armF;
        setAttr('armF', d.armF, 'transform', `translate(${fk(-24, -228)}) rotate(${frontArmAng.toFixed(1)}, -24, -228)`);
        setAttr('elbowF', d.elbowF, 'transform', `rotate(${this.cur.elbowF.toFixed(1)}, -26, -172)`);
        setAttr('katana', d.katana, 'transform', `translate(-22, -116) rotate(${this.cur.katana.toFixed(1)})`);

        if (useTwoHandIK) {
          const fs = rotPt(-24, -228, 0, -158, this.cur.torso);
          const vElb = rotVec(-2, 56, frontArmAng);
          const fe = { x: fs.x + vElb.x, y: fs.y + vElb.y };
          const foreAng = frontArmAng + this.cur.elbowF;
          const vKat = rotVec(4, 56, foreAng);
          const kp = { x: fe.x + vKat.x, y: fe.y + vKat.y };
          const vGrip = rotVec(-38, 0, foreAng + this.cur.katana);
          const gripPt = { x: kp.x + vGrip.x, y: kp.y + vGrip.y };
          const bs = rotPt(22, -226, 0, -158, this.cur.torso);
          const ik = solveTwoBoneIK(bs.x, bs.y, gripPt.x, gripPt.y, 58, 56, 1);

          setDisp('armB', d.armB, false);
          setDisp('leftGripHand', d.leftGripHand, true);
          setDisp('ikGroup', d.ikGroup, true);
          setAttr('ikUpper', d.ikUpper, 'd', `M ${bs.x.toFixed(1)},${bs.y.toFixed(1)} L ${ik.ex.toFixed(1)},${ik.ey.toFixed(1)}`);
          setAttr('ikForearm', d.ikForearm, 'd', `M ${ik.ex.toFixed(1)},${ik.ey.toFixed(1)} L ${ik.wx.toFixed(1)},${ik.wy.toFixed(1)}`);
          const wx0 = lerp(ik.ex, ik.wx, 0.36), wy0 = lerp(ik.ey, ik.wy, 0.36);
          const wx1 = lerp(ik.ex, ik.wx, 0.86), wy1 = lerp(ik.ey, ik.wy, 0.86);
          setAttr('ikWrap', d.ikWrap, 'd', `M ${wx0.toFixed(1)},${wy0.toFixed(1)} L ${wx1.toFixed(1)},${wy1.toFixed(1)}`);
        } else {
          setDisp('armB', d.armB, true);
          const useGripB = this.state === 'key_receive' || this.state === 'key_show' || this.state === 'key_celebrate';
          const useBeckonB = this.state === 'roof_beckon' && (this.beckonProg || 0) > 0.18;
          if (d.handBFist) setDisp('handBFist', d.handBFist, !useGripB && !useBeckonB);
          if (d.handBBeckon) setDisp('handBBeckon', d.handBBeckon, useBeckonB);
          if (d.beckonFingers && useBeckonB) {
            const curlDeg = (typeof this.beckonCurl === 'number' ? this.beckonCurl : 0) * -28;
            setAttr('beckonFingers', d.beckonFingers, 'transform', `rotate(${curlDeg.toFixed(1)}, 29, -106)`);
          }
          if (d.handBGrip) setDisp('handBGrip', d.handBGrip, useGripB);
          if (d.handBKey) setDisp('handBKey', d.handBKey, !!(useGripB && this.holdingHandKey));
          setDisp('leftGripHand', d.leftGripHand, false);
          setDisp('ikGroup', d.ikGroup, false);
          setAttr('armB', d.armB, 'transform', `translate(${fk(24, -228)}) rotate(${(this.cur.torso * 0.45 + this.cur.armB).toFixed(1)}, 24, -228)`);
          setAttr('elbowB', d.elbowB, 'transform', `rotate(${this.cur.elbowB.toFixed(1)}, 28, -170)`);
        }

        const useSmirk = !!(this.cutsceneSmirk && !mouthOpen);
        setDisp('mouthCalm', d.mouthCalm, !mouthOpen && !useSmirk);
        if (d.mouthSmirk) setDisp('mouthSmirk', d.mouthSmirk, useSmirk);
        setDisp('mouthRoar', d.mouthRoar, mouthOpen);
        if (d.eyeNarrow) setDisp('eyeNarrow', d.eyeNarrow, !!this.cutsceneNarrowEyes);
        setDisp('t3qMouthCalm', d.t3qMouthCalm, false);
        setDisp('t3qMouthRoar', d.t3qMouthRoar, false);
      } else if (activeView === 'turn3q') {
        setDisp('t3qMouthCalm', d.t3qMouthCalm, !mouthOpen);
        setDisp('t3qMouthRoar', d.t3qMouthRoar, mouthOpen);
      }
    }

    // =========================================================================
    // FOREGROUND CANVAS VFX (Wind-Blade Slices, Zantetsuken Super Cuts, Sparks, Floating Text!)
    // =========================================================================
    renderFrontFX(ctx, camX, camY, viewW, viewH, time) {
      if (!this.active && !this.dialogueActive && !this.canTalkPrompt && this.particles.length === 0 && this.floatNums.length === 0) return;

      ctx.save();
      ctx.translate(0, -camY);

      // Facing-only [E] Talk Prompt above Shadow Ronin Kurogane
      if (this.canTalkPrompt && !this.dialogueActive && !this.active && !this.defeated) {
        const bx = this.x - camX;
        const by = this.y - 166 + Math.sin((time || 0) * 4.2) * 3.5;
        ctx.save();
        ctx.font = '900 12px system-ui, sans-serif';
        const lbl = '[E] TALK TO KUROGANE';
        const tw = ctx.measureText(lbl).width;
        ctx.fillStyle = 'rgba(14, 10, 22, 0.90)';
        ctx.strokeStyle = '#ff6b7a';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.roundRect(bx - tw * 0.5 - 14, by - 14, tw + 28, 26, 9); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff1f2';
        ctx.textAlign = 'center';
        ctx.fillText(lbl, bx, by + 3);
        ctx.restore();
      }

      // Fast GPU-friendly canvas Hit Flash pulse on Boss (replaces expensive SVG style.filter!)
      if (this.hitFlash > 0.01) {
        const bx = this.x - camX;
        const by = this.y - 54;
        ctx.fillStyle = `rgba(255, 248, 232, ${(Math.min(1, this.hitFlash * 5) * 0.38).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(bx, by, 26, 46, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 1. Flying Wind-Blade Slices (subtle dark-mist + razor crimson trim!)
      for (let i = 0; i < this.windSlices.length; i++) {
        const w = this.windSlices[i];
        const sx = w.x - camX;
        const u = w.life / w.maxLife;
        const alpha = u < 0.12 ? u / 0.12 : (u > 0.72 ? (1 - u) / 0.28 : 0.85);
        ctx.save();
        ctx.translate(sx, w.y);
        ctx.scale(w.dir, 1);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = w.blockable ? 'rgba(24, 114, 142, 0.66)' : 'rgba(18, 22, 34, 0.52)';
        ctx.beginPath();
        ctx.moveTo(-10, -28); ctx.bezierCurveTo(18, -18, 22, 18, -10, 28);
        ctx.bezierCurveTo(6, 14, 6, -14, -10, -28);
        ctx.fill();
        ctx.fillStyle = w.blockable ? 'rgba(133, 239, 255, 0.78)' : 'rgba(216, 226, 238, 0.46)';
        ctx.beginPath();
        ctx.moveTo(-4, -23); ctx.bezierCurveTo(14, -14, 18, 14, -4, 23);
        ctx.bezierCurveTo(6, 11, 6, -11, -4, -23);
        ctx.fill();
        ctx.strokeStyle = w.blockable ? 'rgba(106, 235, 255, 0.96)' : 'rgba(176, 28, 48, 0.75)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(4, -20); ctx.quadraticCurveTo(18, 0, 4, 20);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Super Shot: Shadow Severing Gale (Full Crisp Ink + White-Silver Zantetsuken Vacuum Cuts!)
      for (let i = 0; i < this.superEffects.length; i++) {
        const ef = this.superEffects[i];
        const u = ef.life / ef.maxLife;
        if (ef.kind === 'vacuum_storm') {
          const cx = ef.cx - camX;
          const cy = ef.cy;
          const cuts = [
            [-145, -110, 130, 62, 0.00],
            [-115, 58, 145, -112, 0.07],
            [-180, -32, 185, 16, 0.14],
            [-36, -135, 36, 68, 0.20],
            [-92, -85, 195, -52, 0.26]
          ];
          ctx.save();
          ctx.lineCap = 'round';
          for (let c = 0; c < cuts.length; c++) {
            const [x1, y1, x2, y2, st] = cuts[c];
            const cu = (u - st) / 0.65;
            if (cu <= 0 || cu >= 1) continue;
            const alpha = cu < 0.12 ? cu / 0.12 : (cu > 0.55 ? (1 - cu) / 0.45 : 0.96);
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = 'rgba(14, 18, 28, 0.56)';
            ctx.lineWidth = 10;
            ctx.beginPath(); ctx.moveTo(cx + x1, cy + y1); ctx.lineTo(cx + x2, cy + y2); ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3.2;
            ctx.beginPath(); ctx.moveTo(cx + x1, cy + y1); ctx.lineTo(cx + x2, cy + y2); ctx.stroke();
            ctx.strokeStyle = 'rgba(182, 30, 50, 0.72)';
            ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(cx + x1 + 2, cy + y1 + 2); ctx.lineTo(cx + x2 + 2, cy + y2 + 2); ctx.stroke();
          }
          ctx.restore();
        } else if (ef.kind === 'gale_wave') {
          const sx = ef.x - camX;
          const alpha = u < 0.12 ? u / 0.12 : (u > 0.68 ? (1 - u) / 0.32 : 0.94);
          ctx.save();
          ctx.translate(sx, ef.y);
          ctx.scale(ef.dir * (0.9 + u * 0.35), 0.9 + u * 0.35);
          ctx.globalAlpha = alpha;
          if (!this._galeGrad) {
            const g = ctx.createLinearGradient(-45, 0, 62, 0);
            g.addColorStop(0, 'rgba(13, 16, 24, 0)');
            g.addColorStop(0.38, 'rgba(28, 34, 48, 0.65)');
            g.addColorStop(0.76, 'rgba(205, 216, 230, 0.90)');
            g.addColorStop(0.95, '#ffffff');
            g.addColorStop(1, 'rgba(181, 32, 52, 0.88)');
            this._galeGrad = g;
          }
          ctx.fillStyle = this._galeGrad;
          ctx.beginPath();
          ctx.moveTo(-42, -145);
          ctx.bezierCurveTo(38, -120, 64, -64, 42, 4);
          ctx.lineTo(-6, 4);
          ctx.bezierCurveTo(16, -56, -4, -108, -42, -145);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(181, 32, 52, 0.82)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-16, -128);
          ctx.bezierCurveTo(32, -102, 52, -58, 36, 4);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 3. Dropped Golden Chaos Cave Door Key on Boss Defeat!
      if (this.keyDrop && !this.keyDrop.collected) {
        const kx = this.keyDrop.x - camX;
        const ky = this.keyDrop.y + Math.sin(time * 5.2) * 5;
        ctx.save();
        ctx.translate(kx, ky);
        ctx.fillStyle = 'rgba(255, 212, 112, 0.22)';
        ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255, 238, 160, 0.45)';
        ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffd974';
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(0, -10, 7, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(0, 18); ctx.moveTo(0, 8); ctx.lineTo(8, 8); ctx.moveTo(0, 14); ctx.lineTo(6, 14); ctx.stroke();
        ctx.fillStyle = '#fff5cc';
        ctx.font = '800 11px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('CHAOS CAVE KEY — WALK TO CLAIM', 0, -28);
        ctx.restore();
      }

      // 4. Roof Dust Puffs & Sharp Steel Sparks
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const u = p.life / p.maxLife;
        const sx = p.x - camX;
        if (p.kind === 'blood') {
          ctx.save();
          ctx.globalAlpha = (1 - u) * 0.84;
          ctx.fillStyle = p.color;
          ctx.translate(sx, p.y);
          ctx.rotate(Math.atan2(p.vy, p.vx) + Math.PI / 2);
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 0.7, p.r * 1.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          continue;
        }
        ctx.globalAlpha = p.kind === 'dust' ? (1 - u) * 0.34 : (1 - u) * 0.92;
        ctx.fillStyle = p.kind === 'dust' ? '#d9d3de' : p.color;
        ctx.beginPath();
        ctx.arc(sx, p.y, p.kind === 'dust' ? p.r * (0.8 + u * 1.3) : p.r * (1 - u * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 5. Floating Combat Numbers & Parry Callouts
      ctx.textAlign = 'center';
      for (let i = 0; i < this.floatNums.length; i++) {
        const f = this.floatNums[i];
        const u = f.life / f.maxLife;
        const sx = f.x - camX;
        ctx.globalAlpha = u > 0.65 ? (1 - u) / 0.35 : 1;
        ctx.font = f.big ? '900 18px -apple-system, sans-serif' : '800 14px -apple-system, sans-serif';
        ctx.strokeStyle = 'rgba(12, 8, 18, 0.92)';
        ctx.lineWidth = 4;
        ctx.strokeText(f.text, sx, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, sx, f.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // Subtle White-Steel Screen Flash on Super Shadow-Step
      if (this.stageFlash > 0.01) {
        ctx.fillStyle = `rgba(236, 244, 252, ${(this.stageFlash * 0.65).toFixed(2)})`;
        ctx.fillRect(0, 0, viewW, viewH);
      }

      // Pre-Fight Anime Dialogue Box ("Podi Debasak" — positioned cleanly above the bottom Fast Travel bar!)
      if (this.dialogueActive) {
        const line = BOSS_INTRO_DIALOGUE[this.dialogueIdx];
        if (line) {
          ctx.save();
          const boxW = Math.min(760, viewW - 80);
          const boxH = 104;
          const bx = (viewW - boxW) * 0.5;
          const by = (viewH || 720) - boxH - 122;

          ctx.fillStyle = 'rgba(14, 10, 22, 0.93)';
          ctx.strokeStyle = line.color;
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.roundRect(bx, by, boxW, boxH, 14); ctx.fill(); ctx.stroke();

          ctx.fillStyle = line.color;
          ctx.font = '900 13px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(line.speaker, bx + 22, by + 28);

          ctx.fillStyle = '#f8fafc';
          ctx.font = '600 15px system-ui, sans-serif';
          ctx.fillText(line.text, bx + 22, by + 58, boxW - 44);

          ctx.fillStyle = 'rgba(203, 213, 225, 0.80)';
          ctx.font = '700 11px system-ui, sans-serif';
          ctx.textAlign = 'right';
          const stepLbl = `${this.dialogueIdx + 1}/${BOSS_INTRO_DIALOGUE.length}  •  Press [E] / [SPACE] to continue ▸`;
          ctx.fillText(stepLbl, bx + boxW - 20, by + boxH - 14);
          ctx.restore();
        }
      }
    }
  }

  window.SakuraBossFight = SakuraBossFight;
})();
