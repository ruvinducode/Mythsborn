(function () {
  'use strict';

  /**
   * Hanging Tree Vines ("Gas Wal") & Pendulum Swing System
   * ------------------------------------------------------
   * Modular botanical vine-swing system for the wide open-water section of Area 4.
   * Integrates cleanly with PlayerController without modifying Kael's character design
   * or normal ground controls.
   *
   * Controls while airborne near a vine:
   *  - Jump into a vine (auto-grab while airborne) or press E near it to grab
   *  - A / D (Left / Right): Pump swing momentum
   *  - W / S (Up / Down): Climb slightly up/down the vine
   *  - Space: Release & launch forward across the river!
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

  // 3 widely spaced hanging vines anchored across Area 4's 578px open-water chasm (8782..9360)
  const VINE_SPECS = [
    { id: 'vine-1', anchorX: 8935, anchorY: 168, length: 266, phase: 0.4, seed: 3101 },
    { id: 'vine-2', anchorX: 9130, anchorY: 168, length: 266, phase: 1.9, seed: 3202 },
    { id: 'vine-3', anchorX: 9310, anchorY: 168, length: 266, phase: 3.4, seed: 3303 }
  ];

  // Pre-bake wide lush overarching canopy bough framing the upper river sky where all 3 vines attach
  function bakeCanopyBough() {
    const c = document.createElement('canvas');
    c.width = 760;
    c.height = 210;
    const g = c.getContext('2d');
    const rng = makeRng(4419);

    // Sweeping gnarled overhead cherry-wood bough arching across the full 3-vine river chasm
    g.lineCap = 'round';
    g.strokeStyle = '#2a1912';
    g.lineWidth = 24;
    g.beginPath();
    g.moveTo(0, 62);
    g.bezierCurveTo(210, 146, 520, 168, 760, 86);
    g.stroke();

    g.strokeStyle = '#573728';
    g.lineWidth = 17;
    g.stroke();

    g.strokeStyle = '#805640';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(0, 56);
    g.bezierCurveTo(210, 140, 520, 162, 760, 80);
    g.stroke();

    // Drooping vine-holder twigs at all 3 anchor zones (x ≈ 195, 390, 570)
    g.strokeStyle = '#3d2419';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(170, 126);
    g.quadraticCurveTo(192, 152, 195, 174);
    g.moveTo(372, 148);
    g.quadraticCurveTo(386, 162, 390, 174);
    g.moveTo(552, 144);
    g.quadraticCurveTo(566, 160, 570, 174);
    g.stroke();

    // Lush overhead green vine foliage + pink sakura blossom clouds framing top edge
    const drawCluster = (cx, cy, rx, ry, isSakura) => {
      const cols = isSakura
        ? ['#f59ec0', '#ffc4da', '#ffe6f0', '#f7b2cc']
        : ['#2c6326', '#428734', '#5eab42', '#7ec955'];
      for (let i = 0; i < 14; i++) {
        const px = cx + (rng() - 0.5) * rx * 1.6;
        const py = cy + (rng() - 0.5) * ry * 1.4;
        const r = 10 + rng() * 14;
        g.fillStyle = cols[Math.floor(rng() * cols.length)];
        g.beginPath();
        g.arc(px, py, r, 0, Math.PI * 2);
        g.fill();
      }
    };

    drawCluster(75, 58, 72, 32, true);
    drawCluster(195, 118, 68, 28, false);
    drawCluster(305, 128, 74, 30, true);
    drawCluster(405, 134, 68, 28, false);
    drawCluster(520, 126, 74, 30, true);
    drawCluster(635, 102, 70, 28, false);
    drawCluster(710, 74, 72, 32, true);

    return c;
  }

  class SakuraVineSystem {
    constructor() {
      this.boughCanvas = bakeCanopyBough();
      this.boughWorldX = 8740; // spans 8740..9500 cleanly over all 3 vine anchors (8935, 9130, 9310)
      this.boughWorldY = 0;

      this.vines = VINE_SPECS.map((sp) => {
        const rng = makeRng(sp.seed);
        const leaves = [];
        const segs = 11;
        for (let i = 1; i <= segs; i++) {
          const frac = i / segs;
          leaves.push({
            frac,
            side: i % 2 === 0 ? 1 : -1,
            size: 7 + rng() * 5,
            hasBlossom: rng() < 0.34,
            curl: rng() < 0.45
          });
        }
        return {
          ...sp,
          angle: 0,
          omega: 0,
          cooldown: 0,
          leaves
        };
      });

      this.activeVine = null;
      this.gripDist = 215;
      this.nearVine = null;
    }

    isSwinging() {
      return this.activeVine !== null;
    }

    /**
     * Computes world (x, y) at distance `dist` along a vine with subtle whip curve
     */
    _getPointOnVine(v, dist) {
      const frac = dist / v.length;
      // Slight realistic whip curve near lower tip proportional to angular velocity
      const bend = -v.omega * 0.08 * frac * frac;
      const effAngle = v.angle + bend;
      return {
        x: v.anchorX + Math.sin(effAngle) * dist,
        y: v.anchorY + Math.cos(effAngle) * dist
      };
    }

    /**
     * Steps all hanging vine pendulums + handles player grab, swing pumping & launch release.
     * Returns true when Kael is actively hanging/swinging on a vine (so normal ground physics pauses).
     */
    update(dt, player, keys, time) {
      this.nearVine = null;

      // 1. Step idle & active vine physics
      for (let i = 0; i < this.vines.length; i++) {
        const v = this.vines[i];
        if (v.cooldown > 0) v.cooldown = Math.max(0, v.cooldown - dt);

        if (v !== this.activeVine) {
          // Gentle natural pendulum return + mountain breeze sway
          const windTorque = Math.sin(time * 1.45 + v.phase) * 0.28;
          const gravityRestore = -(9.8 / 2.2) * Math.sin(v.angle);
          v.omega += (gravityRestore + windTorque) * dt;
          v.omega *= Math.pow(0.45, dt);
          v.angle += v.omega * dt;
          v.angle = clamp(v.angle, -1.15, 1.15);
        }
      }

      // 2. If NOT currently swinging, check for airborne vine catch!
      if (!this.activeVine) {
        const px = player.x + player.w * 0.5;
        const handY = player.y + 26;

        for (let i = 0; i < this.vines.length; i++) {
          const v = this.vines[i];
          if (v.cooldown > 0) continue;

          // Project player hand point onto vine segment (from 42% to 104% of length)
          const dx = px - v.anchorX;
          const dy = handY - v.anchorY;
          const sinA = Math.sin(v.angle);
          const cosA = Math.cos(v.angle);
          const proj = dx * sinA + dy * cosA;

          if (proj >= v.length * 0.38 && proj <= v.length + 22) {
            const perp = Math.abs(dx * cosA - dy * sinA);
            if (perp < 54) this.nearVine = v;

            // Auto-grab cleanly when airborne (or pressing E) within forgiving 38px radius
            if (perp < 38 && (!player.onGround || keys.interact)) {
              this.activeVine = v;
              if (window.sakuraAudio) window.sakuraAudio.playVineGrab();
              this.gripDist = clamp(proj, v.length * 0.52, v.length - 12);
              // Convert Kael's horizontal jump momentum into immediate forward swing velocity!
              const initialOmega = clamp((player.vx / Math.max(120, this.gripDist)) * 0.92, -2.6, 2.6);
              v.omega = clamp(v.omega * 0.5 + initialOmega, -3.0, 3.0);
              player.onGround = false;
              player.vy = 0;
              player.coyote = 0;
              player.jumpBuf = 0;
              break;
            }
          }
        }
        return false;
      }

      // 3. Actively swinging on `this.activeVine`!
      const v = this.activeVine;
      const moveDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const climbDir = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);

      // Slight climb up/down along the vine
      if (climbDir !== 0) {
        this.gripDist = clamp(this.gripDist + climbDir * 110 * dt, v.length * 0.45, v.length - 10);
      }

      // Pendulum gravity + responsive player swing pumping!
      const gTerm = -(1650 / Math.max(160, this.gripDist)) * Math.sin(v.angle) * 0.78;
      const pumpTerm = moveDir * 4.4;
      v.omega += (gTerm + pumpTerm) * dt;
      v.omega *= Math.pow(0.86, dt);
      v.omega = clamp(v.omega, -3.2, 3.2);
      v.angle = clamp(v.angle + v.omega * dt, -1.12, 1.12);
      if (Math.abs(v.angle) >= 1.11) v.omega *= -0.25;

      // Update Kael's facing & lock hands onto the vine grip point
      if (moveDir !== 0) player.facing = moveDir;
      else if (Math.abs(v.omega) > 0.35) player.facing = v.omega > 0 ? 1 : -1;

      const grip = this._getPointOnVine(v, this.gripDist);
      // Align Kael so his raised hands sit DEAD-CENTER on the vine grip point (grip.x, grip.y)!
      player.x = grip.x - player.w * 0.5 - player.facing * 2;
      player.y = grip.y + 4;
      player.vx = Math.cos(v.angle) * v.omega * this.gripDist;
      player.vy = -Math.sin(v.angle) * v.omega * this.gripDist;
      player.onGround = false;

      // 4. Launch off the vine when Space (jumpPressed) is pressed!
      if (keys.jumpPressed) {
        const tangVx = Math.cos(v.angle) * v.omega * this.gripDist;
        const tangVy = -Math.sin(v.angle) * v.omega * this.gripDist;

        // Generous forward & upward launch boost so chaining Vine 1 -> Vine 2 -> Bank feels great!
        const dirBoost = (moveDir !== 0 ? moveDir : player.facing) * 145;
        player.vx = clamp(tangVx * 1.12 + dirBoost, -430, 430);
        player.vy = clamp(Math.min(-450, tangVy - 280), -660, -420);
        player.squashX = 0.86;
        player.squashY = 1.16;

        v.cooldown = 0.36;
        if (window.sakuraAudio) window.sakuraAudio.playVineLaunch();
        this.activeVine = null;
        return false;
      }

      return true;
    }

    /**
     * Draws high overhanging Sakura/woodland canopy bough + realistic hanging tree vines (gas wal)
     */
    render(ctx, camX, logicalW, time) {
      const boughScreenX = this.boughWorldX - camX;
      if (boughScreenX + this.boughCanvas.width < -60 || boughScreenX > logicalW + 60) return;

      // 1. Overarching overhead Sakura & vine bough anchoring the vines cleanly into the upper forest
      ctx.drawImage(this.boughCanvas, Math.floor(boughScreenX), this.boughWorldY);

      // 2. Render each realistic braided woody liana vine with pointed ivy leaves, tendrils & blossoms
      for (let i = 0; i < this.vines.length; i++) {
        const v = this.vines[i];
        const ax = v.anchorX - camX;
        const ay = v.anchorY;
        const segs = 14;

        // Build curved vine polyline points + perpendicular normal for braided double-stem realism
        const pts = [{ x: ax, y: ay }];
        for (let s = 1; s <= segs; s++) {
          const pt = this._getPointOnVine(v, (v.length * s) / segs);
          pts.push({ x: pt.x - camX, y: pt.y });
        }

        // Subtle golden-pink catch glow halo when Kael is airborne near this vine
        if (this.nearVine === v && !this.activeVine) {
          const tip = pts[pts.length - 3];
          ctx.fillStyle = `rgba(255, 232, 168, ${(0.26 + 0.14 * Math.sin(time * 7)).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, 24, 0, Math.PI * 2);
          ctx.fill();
        }

        // Batched braided woody strand (3 single polyline strokes instead of 42 per-segment strokes!)
        const drawBraidedStrand = (phaseOff, amp, widthBase, colDark, colMid, colLit) => {
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          for (let s = 0; s <= segs; s++) {
            const u = s / segs;
            const off = Math.sin(u * Math.PI * 5 + phaseOff) * amp * (1 - u * 0.42);
            const p = pts[s];
            if (s === 0) ctx.moveTo(p.x + off, p.y);
            else ctx.lineTo(p.x + off, p.y);
          }
          ctx.strokeStyle = colDark;
          ctx.lineWidth = widthBase + 2.2;
          ctx.stroke();

          ctx.strokeStyle = colMid;
          ctx.lineWidth = widthBase * 0.86;
          ctx.stroke();

          ctx.strokeStyle = colLit;
          ctx.lineWidth = Math.max(1.4, widthBase * 0.30);
          ctx.stroke();
        };

        // Intertwined primary & secondary woody forest liana stems (braided organic thickness!)
        drawBraidedStrand(0, 3.2, 6.4, '#1b2614', '#4f3a22', '#82633d');
        drawBraidedStrand(Math.PI, 3.6, 4.4, '#1d2e16', '#3d5e2a', '#74ad4a');

        // Trailing slender lower wisp extending naturally below the knotted vine tip
        const endPt = pts[pts.length - 1];
        const wispSway = Math.sin(time * 2.6 + v.phase) * 9 - v.omega * 10;
        ctx.strokeStyle = '#3f6e2b';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(endPt.x, endPt.y);
        ctx.quadraticCurveTo(endPt.x + wispSway * 0.5, endPt.y + 18, endPt.x + wispSway, endPt.y + 34);
        ctx.stroke();

        // Pointed Japanese ivy leaves with veins, sunlit tips, curly tendrils & caught Sakura blossoms
        for (let l = 0; l < v.leaves.length; l++) {
          const lf = v.leaves[l];
          const pt = this._getPointOnVine(v, lf.frac * v.length);
          const lx = pt.x - camX;
          const ly = pt.y;
          const dir = lf.side;
          const sz = lf.size * (1.15 - lf.frac * 0.25);

          ctx.save();
          ctx.translate(lx + dir * 2.5, ly);
          ctx.rotate(-v.angle + dir * 0.58 + Math.sin(time * 2.4 + l) * 0.08);

          // Pointed organic ivy leaf silhouette (NOT a flat ellipse!)
          ctx.fillStyle = l % 2 === 0 ? '#2f6e27' : '#4a9436';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(dir * sz * 0.55, -sz * 0.58, dir * sz * 1.45, -sz * 0.08);
          ctx.quadraticCurveTo(dir * sz * 0.55, sz * 0.52, 0, 0);
          ctx.closePath();
          ctx.fill();

          // Sunlit upper leaf half + delicate center midrib vein
          ctx.fillStyle = '#80cc54';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(dir * sz * 0.52, -sz * 0.48, dir * sz * 1.25, -sz * 0.08);
          ctx.lineTo(0, 0);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(20, 44, 18, 0.55)';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(dir * sz * 1.2, -sz * 0.06);
          ctx.stroke();

          // Delicate curly spiral vine tendril
          if (lf.curl) {
            ctx.strokeStyle = '#5da33e';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(0, 2);
            ctx.bezierCurveTo(dir * 9, 10, dir * 16, 2, dir * 12, -4);
            ctx.stroke();
          }

          // Caught pink Sakura blossom nestled in the vine leaves
          if (lf.hasBlossom) {
            ctx.fillStyle = '#ffc0d6';
            ctx.beginPath();
            ctx.arc(dir * sz * 0.72, -3, 3.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fff0f6';
            ctx.beginPath();
            ctx.arc(dir * sz * 0.72 - 1, -4, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }
    }

    /**
     * Drawn on foreground canvas (z-index: 3, in front of Kael's SVG) while swinging:
     * Shows Kael's hands visibly wrapped tightly around the braided vine at the exact grip point!
     */
    renderFrontGrip(ctx, camX, player) {
      if (!this.activeVine) return;
      const v = this.activeVine;
      const grip = this._getPointOnVine(v, this.gripDist);
      const gx = grip.x - camX;
      const gy = grip.y;
      const f = player.facing || 1;

      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(-v.angle * 0.85);

      // Highlighted vine segment passing right through Kael's gripped palms
      ctx.strokeStyle = '#5c4327';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(0, 10);
      ctx.stroke();

      // Kael's two clenched fists / fingers gripping tightly around the vine (matches Kael's skin & wrist-wrap palette!)
      const drawClenchedHand = (oy) => {
        // Forearm bandage cuff peek
        ctx.fillStyle = '#e8dfc9';
        ctx.fillRect(-4.5, oy + 2.4, 9, 3.8);
        // Clenched hand & knuckles wrapped firmly over front of vine
        ctx.fillStyle = '#f0bc92';
        ctx.strokeStyle = '#7a482c';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(f * 0.5, oy, 5.2, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Crisp finger crease lines
        ctx.strokeStyle = 'rgba(138, 78, 46, 0.75)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(-2, oy - 2.5); ctx.lineTo(-2, oy + 2.5);
        ctx.moveTo(0.8, oy - 2.5); ctx.lineTo(0.8, oy + 2.5);
        ctx.stroke();
      };

      drawClenchedHand(-4.2);
      drawClenchedHand(3.6);
      ctx.restore();
    }
  }

  window.SakuraVineSystem = SakuraVineSystem;
})();
