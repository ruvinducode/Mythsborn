/**
 * Standalone Hero Asset: The Great Moonlit Ancient Sakura Tree ("Gekka-no-Ōzakura")
 * ---------------------------------------------------------------------------------
 * Developed as an independent, reusable studio-grade 2D anime tree asset matching the
 * UltraSakuraTrees painterly aesthetic — featuring:
 *   - Massive gnarled ancient trunk with mossy buttress roots & sacred Shimenawa shrine rope
 *   - Wide-spreading multi-order branching architecture (7 sweeping main boughs spanning >1,200px!)
 *   - Realistic cherry-bark horizontal lenticels, deep crevices & Full-Moon silver rim highlights
 *   - 4-layer painterly moonlit blossom canopies (deep plum night shadow -> sakura rose -> pearl-pink ->
 *     luminous moonlight crown rim) + hand-drawn 5-petal blossoms & weeping Shidarezakura curtains
 *   - Pre-baked ONCE to an offscreen canvas (1520x940) for locked 60 FPS viewport-clipped rendering,
 *     paired with lightweight live swaying Chōchin branch lanterns & gently drifting moonlit petals!
 */

interface LanternAnchor {
  lx: number;
  ly: number;
  cordLen: number;
  phase: number;
}

interface DriftingPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  phase: number;
  color: string;
}

interface BlossomCluster {
  x: number;
  y: number;
  rx: number;
  ry: number;
  depth: number; // 0 = far/deep, 1 = mid, 2 = bright moonlit crown
}

export class MoonlitAncientSakura {
  public readonly canvasWidth = 1520;
  public readonly canvasHeight = 940;
  // Local anchor point inside the 1520x940 canvas where the trunk meets the ground
  public readonly trunkLocalX = 630;
  public readonly groundLocalY = 890;

  private treeCanvas: HTMLCanvasElement | null = null;
  private glowAmberSprite: HTMLCanvasElement | null = null;
  private lanterns: LanternAnchor[] = [];
  private petals: DriftingPetal[] = [];

  constructor() {
    this.bakeAmberGlow();
    this.bakeHeroTreeCanvas();
    this.initDriftingPetals();
  }

  private bakeAmberGlow(): void {
    if (typeof document === 'undefined') return;
    const sz = 96;
    const c = document.createElement('canvas');
    c.width = sz;
    c.height = sz;
    const g = c.getContext('2d');
    if (!g) return;
    const h = sz * 0.5;
    const gr = g.createRadialGradient(h, h, 1, h, h, h);
    gr.addColorStop(0.0, 'rgba(255, 224, 140, 0.62)');
    gr.addColorStop(0.45, 'rgba(255, 148, 72, 0.22)');
    gr.addColorStop(1.0, 'rgba(255, 118, 58, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, sz, sz);
    this.glowAmberSprite = c;
  }

  private initDriftingPetals(): void {
    let seed = 314891;
    const rng = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const colors = ['#ffeef6', '#ffd0e4', '#ffb4d4', '#f79cc4', '#fff7fb'];
    for (let i = 0; i < 34; i++) {
      this.petals.push({
        x: 110 + rng() * 1300,
        y: 80 + rng() * 760,
        vx: 14 + rng() * 24,
        vy: 16 + rng() * 22,
        rot: rng() * Math.PI * 2,
        vrot: (rng() - 0.5) * 3.2,
        size: 2.8 + rng() * 3.2,
        phase: rng() * Math.PI * 2,
        color: colors[i % colors.length],
      });
    }
  }

  /**
   * Pre-bakes the entire Great Wide-Spreading Ancient Moonlit Sakura Tree onto a single
   * 1520x940 offscreen canvas with gnarled multi-order branching, cherry bark lenticels,
   * mossy roots, sacred Shimenawa rope, layered painterly sakura clouds, 5-petal blooms &
   * weeping Shidarezakura curtains!
   */
  private bakeHeroTreeCanvas(): void {
    if (typeof document === 'undefined') return;
    const c = document.createElement('canvas');
    c.width = this.canvasWidth;
    c.height = this.canvasHeight;
    const g = c.getContext('2d');
    if (!g) return;

    let seed = 884217;
    const rng = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const clusters: BlossomCluster[] = [];
    const weepingAnchors: Array<{ x: number; y: number; len: number }> = [];

    // Helper: Draws a sculpted, curved tapered organic cherry tree limb with:
    // dark bark silhouette, warm cherry-brown heartwood highlight, horizontal cherry bark lenticels,
    // and cool silver-indigo Full-Moon rim light!
    const drawTaperedBranch = (
      pts: Array<[number, number]>,
      startW: number,
      endW: number,
      addLenticels = true,
    ): void => {
      if (pts.length < 2) return;
      const steps = 20;
      const leftPts: Array<[number, number]> = [];
      const rightPts: Array<[number, number]> = [];
      const centerPts: Array<[number, number, number]> = [];

      const evalSpline = (t: number): [number, number] => {
        if (pts.length === 2) {
          return [pts[0][0] + (pts[1][0] - pts[0][0]) * t, pts[0][1] + (pts[1][1] - pts[0][1]) * t];
        }
        if (pts.length === 3) {
          const it = 1 - t;
          return [
            it * it * pts[0][0] + 2 * it * t * pts[1][0] + t * t * pts[2][0],
            it * it * pts[0][1] + 2 * it * t * pts[1][1] + t * t * pts[2][1],
          ];
        }
        // Cubic Bezier
        const it = 1 - t;
        return [
          it * it * it * pts[0][0] +
            3 * it * it * t * pts[1][0] +
            3 * it * t * t * pts[2][0] +
            t * t * t * pts[3][0],
          it * it * it * pts[0][1] +
            3 * it * it * t * pts[1][1] +
            3 * it * t * t * pts[2][1] +
            t * t * t * pts[3][1],
        ];
      };

      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const [px, py] = evalSpline(t);
        const [nx, ny] = evalSpline(Math.min(1, t + 0.02));
        const [bx, by] = evalSpline(Math.max(0, t - 0.02));
        let tx = nx - bx;
        let ty = ny - by;
        const len = Math.hypot(tx, ty) || 1;
        tx /= len;
        ty /= len;
        const perpX = -ty;
        const perpY = tx;
        const halfW = (startW + (endW - startW) * Math.pow(t, 0.88)) * 0.5;
        leftPts.push([px + perpX * halfW, py + perpY * halfW]);
        rightPts.push([px - perpX * halfW, py - perpY * halfW]);
        centerPts.push([px, py, halfW]);
      }

      // Main bark polygon with horizontal depth gradient
      const p0 = pts[0];
      const pEnd = pts[pts.length - 1];
      const grad = g.createLinearGradient(p0[0], p0[1], pEnd[0], pEnd[1]);
      grad.addColorStop(0.0, '#221518');
      grad.addColorStop(0.45, '#3b2528');
      grad.addColorStop(1.0, '#2c1c22');

      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(leftPts[0][0], leftPts[0][1]);
      for (let i = 1; i < leftPts.length; i++) g.lineTo(leftPts[i][0], leftPts[i][1]);
      for (let i = rightPts.length - 1; i >= 0; i--) g.lineTo(rightPts[i][0], rightPts[i][1]);
      g.closePath();
      g.fill();

      // Warm bark furrow highlight along core
      g.strokeStyle = 'rgba(116, 82, 78, 0.42)';
      g.lineWidth = Math.max(1.4, startW * 0.16);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(centerPts[0][0], centerPts[0][1]);
      for (let i = 1; i < centerPts.length; i++) {
        g.lineTo(centerPts[i][0] + centerPts[i][2] * 0.18, centerPts[i][1] - centerPts[i][2] * 0.14);
      }
      g.stroke();

      // Luminous cool silver-blue Full-Moon rim light along upper/right-facing branch contour!
      g.strokeStyle = 'rgba(182, 224, 255, 0.32)';
      g.lineWidth = Math.max(1.2, Math.min(3.0, startW * 0.08));
      g.beginPath();
      g.moveTo(leftPts[0][0], leftPts[0][1]);
      for (let i = 1; i < leftPts.length; i++) g.lineTo(leftPts[i][0], leftPts[i][1]);
      g.stroke();

      // Crisp dark anime ink contour on underside
      g.strokeStyle = 'rgba(14, 9, 14, 0.78)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(rightPts[0][0], rightPts[0][1]);
      for (let i = 1; i < rightPts.length; i++) g.lineTo(rightPts[i][0], rightPts[i][1]);
      g.stroke();

      // Signature Japanese Sakura Horizontal Bark Lenticel Marks on thick limbs
      if (addLenticels && startW >= 16) {
        g.strokeStyle = 'rgba(164, 134, 132, 0.32)';
        g.lineWidth = 1.4;
        for (let i = 2; i < centerPts.length - 2; i += 2) {
          const [cx, cy, hw] = centerPts[i];
          if (hw < 7) continue;
          const lw = hw * 0.65;
          g.beginPath();
          g.moveTo(cx - lw * 0.6, cy);
          g.lineTo(cx + lw * 0.5, cy - 1.5);
          g.stroke();
        }
      }
    };

    const addCanopyCloud = (x: number, y: number, rx: number, ry: number, depth: number): void => {
      clusters.push({ x, y, rx, ry, depth });
    };

    // Helper: Painterly multi-puff sakura blossom cloud (matches UltraSakuraTrees lush anime clouds!)
    const drawBlossomCloudLayer = (
      layer: 'shadow' | 'mid' | 'light' | 'rim',
      list: BlossomCluster[],
    ): void => {
      const palettes: Record<typeof layer, string[]> = {
        shadow: ['#462547', '#5c3158', '#733e69'],
        mid: ['#b96490', '#d17ba5', '#e396ba'],
        light: ['#f6b9d4', '#ffd2e6', '#ffe4f0'],
        rim: ['#fff0f7', '#ffffff'],
      };
      const cols = palettes[layer];

      for (const cl of list) {
        const count = layer === 'rim' ? 5 : 9;
        for (let k = 0; k < count; k++) {
          const ang = (k / count) * Math.PI * 2 + rng() * 0.6;
          const dist = (0.18 + rng() * 0.68) * (layer === 'rim' ? 0.85 : 1.0);
          let px = cl.x + Math.cos(ang) * cl.rx * dist;
          let py = cl.y + Math.sin(ang) * cl.ry * dist;
          if (layer === 'shadow') py += cl.ry * 0.24;
          if (layer === 'light') {
            px += cl.rx * 0.08;
            py -= cl.ry * 0.16;
          }
          if (layer === 'rim') {
            px += cl.rx * 0.14;
            py -= cl.ry * 0.34;
          }
          const pr = (layer === 'rim' ? 0.26 : layer === 'light' ? 0.42 : 0.54) * Math.min(cl.rx, cl.ry) * (0.75 + rng() * 0.55);
          g.fillStyle = cols[Math.floor(rng() * cols.length)];
          g.globalAlpha = layer === 'rim' ? 0.72 : layer === 'shadow' ? 0.92 : 0.9;
          g.beginPath();
          g.ellipse(px, py, pr * 1.24, pr * 0.88, (rng() - 0.5) * 0.5, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.globalAlpha = 1;
    };

    // Helper: Crisp individual 5-petal anime cherry blossom flower with golden stamen!
    const drawFivePetalBloom = (x: number, y: number, r: number, rot: number, col: string): void => {
      g.save();
      g.translate(x, y);
      g.rotate(rot);
      g.fillStyle = col;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        g.beginPath();
        g.ellipse(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.52, r * 0.34, a, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#f2b858';
      g.beginPath();
      g.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      g.fill();
      g.restore();
    };

    const tx = this.trunkLocalX;
    const gy = this.groundLocalY;

    // =========================================================================
    // 1. DEEP BACKGROUND SAKURA FOLIAGE BEHIND THE WIDE BOUGHS (gives huge 3D depth!)
    // =========================================================================
    const backClusters: BlossomCluster[] = [
      { x: tx - 360, y: gy - 410, rx: 145, ry: 72, depth: 0 },
      { x: tx - 190, y: gy - 540, rx: 165, ry: 82, depth: 0 },
      { x: tx + 10, y: gy - 640, rx: 185, ry: 90, depth: 0 },
      { x: tx + 245, y: gy - 585, rx: 180, ry: 86, depth: 0 },
      { x: tx + 475, y: gy - 525, rx: 175, ry: 82, depth: 0 },
      { x: tx + 680, y: gy - 430, rx: 145, ry: 70, depth: 0 },
    ];
    drawBlossomCloudLayer('shadow', backClusters);
    drawBlossomCloudLayer('mid', backClusters);

    // =========================================================================
    // 2. MASSIVE GNARLED ANCIENT TRUNK & SPRAWLING MOSSY BUTTRESS ROOTS
    // =========================================================================
    // Sprawling foreground & side buttress roots gripping the moonlit earth!
    drawTaperedBranch([[tx - 18, gy - 60], [tx - 78, gy - 20], [tx - 148, gy + 8]], 46, 10, true);
    drawTaperedBranch([[tx + 24, gy - 55], [tx + 92, gy - 18], [tx + 172, gy + 10]], 48, 10, true);
    drawTaperedBranch([[tx - 6, gy - 40], [tx - 38, gy - 4], [tx - 64, gy + 14]], 36, 9, false);
    drawTaperedBranch([[tx + 12, gy - 42], [tx + 46, gy - 5], [tx + 82, gy + 14]], 34, 9, false);

    // Main Ancient Gnarled Trunk curving majestically upward into the wide crown!
    drawTaperedBranch(
      [
        [tx, gy + 4],
        [tx - 24, gy - 155],
        [tx + 26, gy - 320],
        [tx + 14, gy - 465],
      ],
      118,
      62,
      true,
    );

    // Lush emerald moss cushions clinging to the ancient roots & lower trunk bark!
    for (const [mx, my, rx, ry] of [
      [tx - 92, gy - 8, 28, 9],
      [tx - 34, gy - 2, 24, 8],
      [tx + 68, gy - 10, 32, 10],
      [tx + 122, gy - 2, 22, 7],
      [tx - 16, gy - 135, 16, 7],
    ]) {
      g.fillStyle = 'rgba(34, 134, 104, 0.78)';
      g.beginPath();
      g.ellipse(mx, my, rx, ry, -0.08, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(122, 224, 186, 0.35)';
      g.beginPath();
      g.ellipse(mx, my - 3, rx * 0.62, ry * 0.4, -0.08, 0, Math.PI * 2);
      g.fill();
    }

    // Sacred Braided Straw Shimenawa Shrine Rope & White Zigzag Shide wrapped around the Ancient Trunk!
    g.strokeStyle = '#362414';
    g.lineWidth = 14;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(tx - 48, gy - 178);
    g.quadraticCurveTo(tx - 4, gy - 162, tx + 44, gy - 176);
    g.stroke();
    g.strokeStyle = '#d4b06a';
    g.lineWidth = 9.5;
    g.stroke();
    g.strokeStyle = '#f2da9a';
    g.lineWidth = 2.5;
    g.setLineDash([7, 7]);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#f2f7ff';
    for (const sx of [tx - 26, tx - 2, tx + 22]) {
      g.beginPath();
      g.moveTo(sx, gy - 166);
      g.lineTo(sx - 5, gy - 152);
      g.lineTo(sx + 3, gy - 149);
      g.lineTo(sx - 3, gy - 136);
      g.lineTo(sx + 7, gy - 147);
      g.lineTo(sx + 2, gy - 154);
      g.closePath();
      g.fill();
    }

    // =========================================================================
    // 3. WIDE-SPREADING MULTI-ORDER BRANCHING ARCHITECTURE (7 MASSIVE LIMBS!)
    // =========================================================================
    // Limb 1: Far-West Low Sweeping Bough (stretching -520px left!)
    drawTaperedBranch(
      [[tx - 14, gy - 285], [tx - 165, gy - 335], [tx - 345, gy - 345], [tx - 515, gy - 395]],
      46,
      10,
      true,
    );
    drawTaperedBranch([[tx - 185, gy - 328], [tx - 265, gy - 418], [tx - 365, gy - 462]], 22, 6, false);
    drawTaperedBranch([[tx - 330, gy - 348], [tx - 425, gy - 315], [tx - 495, gy - 335]], 16, 5, false);

    // Limb 2: Upper-West Sweeping Bough
    drawTaperedBranch(
      [[tx - 4, gy - 395], [tx - 125, gy - 475], [tx - 265, gy - 545], [tx - 410, gy - 585]],
      40,
      9,
      true,
    );
    drawTaperedBranch([[tx - 148, gy - 490], [tx - 195, gy - 585], [tx - 275, gy - 645]], 19, 5, false);

    // Limb 3: Soaring Central-West Crown Spire
    drawTaperedBranch(
      [[tx + 8, gy - 445], [tx - 25, gy - 565], [tx - 95, gy - 675], [tx - 165, gy - 755]],
      36,
      8,
      true,
    );
    drawTaperedBranch([[tx - 42, gy - 595], [tx + 28, gy - 695], [tx + 82, gy - 775]], 20, 5, false);

    // Limb 4: Majestic Central-East Crown Arch
    drawTaperedBranch(
      [[tx + 18, gy - 455], [tx + 125, gy - 565], [tx + 255, gy - 655], [tx + 395, gy - 705]],
      42,
      9,
      true,
    );
    drawTaperedBranch([[tx + 165, gy - 595], [tx + 215, gy - 695], [tx + 290, gy - 755]], 19, 5, false);

    // Limb 5: HERO MASSIVE EAST-SPREADING BOUGH (Sweeping +740px right across the Mill-House & Full Moon!)
    drawTaperedBranch(
      [[tx + 26, gy - 365], [tx + 215, gy - 455], [tx + 485, gy - 515], [tx + 745, gy - 555]],
      54,
      11,
      true,
    );
    drawTaperedBranch([[tx + 245, gy - 462], [tx + 365, gy - 565], [tx + 510, gy - 620]], 26, 6, true);
    drawTaperedBranch([[tx + 465, gy - 510], [tx + 595, gy - 585], [tx + 705, gy - 615]], 20, 5, false);
    drawTaperedBranch([[tx + 555, gy - 525], [tx + 665, gy - 468], [tx + 775, gy - 472]], 18, 5, false);

    // Limb 6: Dramatic Lower-East Overhanging Bough (framing the Mill-House Porch & Wheel!)
    drawTaperedBranch(
      [[tx + 28, gy - 265], [tx + 175, gy - 325], [tx + 345, gy - 360], [tx + 535, gy - 385]],
      40,
      9,
      true,
    );
    drawTaperedBranch([[tx + 215, gy - 335], [tx + 320, gy - 405], [tx + 425, gy - 428]], 18, 5, false);
    drawTaperedBranch([[tx + 365, gy - 365], [tx + 465, gy - 330], [tx + 565, gy - 338]], 15, 4.5, false);

    // Limb 7: High Eastern Arching Crown Bough
    drawTaperedBranch(
      [[tx + 24, gy - 425], [tx + 195, gy - 515], [tx + 395, gy - 585], [tx + 615, gy - 645]],
      34,
      8,
      true,
    );

    // Store graceful hanging lantern anchor positions along the wide outstretched branches!
    this.lanterns = [
      { lx: tx - 385, ly: gy - 355, cordLen: 36, phase: 0.4 },
      { lx: tx - 195, ly: gy - 348, cordLen: 42, phase: 1.7 },
      { lx: tx + 195, ly: gy - 336, cordLen: 38, phase: 2.8 },
      { lx: tx + 435, ly: gy - 375, cordLen: 44, phase: 4.1 },
      { lx: tx + 655, ly: gy - 472, cordLen: 40, phase: 5.2 },
    ];

    // =========================================================================
    // 4. LUSH WIDE-SPREADING MOONLIT SAKURA BLOSSOM CANOPY CLOUDS
    // =========================================================================
    // West sweeping clouds
    addCanopyCloud(tx - 485, gy - 392, 118, 56, 1);
    addCanopyCloud(tx - 375, gy - 445, 132, 66, 1);
    addCanopyCloud(tx - 240, gy - 485, 138, 68, 1);
    addCanopyCloud(tx - 370, gy - 575, 126, 62, 2);
    addCanopyCloud(tx - 235, gy - 625, 140, 68, 2);
    // Soaring central crown clouds
    addCanopyCloud(tx - 125, gy - 728, 145, 72, 2);
    addCanopyCloud(tx + 55, gy - 758, 155, 76, 2);
    addCanopyCloud(tx + 245, gy - 725, 152, 74, 2);
    addCanopyCloud(tx + 390, gy - 682, 145, 70, 2);
    // Massive far-east sweeping clouds arching over the Watermill-House!
    addCanopyCloud(tx + 545, gy - 622, 148, 70, 2);
    addCanopyCloud(tx + 695, gy - 572, 138, 64, 2);
    addCanopyCloud(tx + 762, gy - 492, 112, 54, 1);
    addCanopyCloud(tx + 520, gy - 418, 132, 62, 1);
    addCanopyCloud(tx + 345, gy - 415, 134, 62, 1);
    addCanopyCloud(tx + 145, gy - 475, 128, 62, 1);

    drawBlossomCloudLayer('shadow', clusters);
    drawBlossomCloudLayer('mid', clusters);
    drawBlossomCloudLayer('light', clusters);
    drawBlossomCloudLayer('rim', clusters);

    // =========================================================================
    // 5. GRACEFUL WEEPING SHIDAREZAKURA BLOSSOM CURTAINS DROOPING FROM WIDE BOUGHS!
    // =========================================================================
    for (const cl of clusters) {
      const strands = 3 + Math.floor(rng() * 3);
      for (let s = 0; s < strands; s++) {
        weepingAnchors.push({
          x: cl.x + (rng() - 0.5) * cl.rx * 1.45,
          y: cl.y + cl.ry * (0.35 + rng() * 0.45),
          len: 52 + rng() * 88,
        });
      }
    }
    const drapeColors = ['#e89ec0', '#ffc7df', '#ffe6f2', '#fff7fb'];
    for (const wa of weepingAnchors) {
      g.strokeStyle = 'rgba(130, 72, 108, 0.36)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(wa.x, wa.y);
      g.quadraticCurveTo(wa.x + 8, wa.y + wa.len * 0.5, wa.x + 4, wa.y + wa.len);
      g.stroke();

      const dots = Math.floor(wa.len / 11);
      for (let d = 0; d < dots; d++) {
        const u = d / Math.max(1, dots);
        const dx = wa.x + Math.sin(u * Math.PI) * 6 + (rng() - 0.5) * 4;
        const dy = wa.y + u * wa.len;
        const r = (1 - u * 0.45) * (4.2 + rng() * 2.6);
        g.fillStyle = drapeColors[Math.floor(rng() * drapeColors.length)];
        g.globalAlpha = 0.88 - u * 0.25;
        g.beginPath();
        g.arc(dx, dy, r, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;

    // =========================================================================
    // 6. HAND-DRAWN 5-PETAL INDIVIDUAL ANIME CHERRY BLOSSOMS ACROSS THE CROWN!
    // =========================================================================
    const bloomCols = ['#fff4f9', '#ffd8e9', '#ffc0dc', '#ffffff'];
    for (const cl of clusters) {
      for (let b = 0; b < 9; b++) {
        const bx = cl.x + (rng() - 0.5) * cl.rx * 1.5;
        const by = cl.y + (rng() - 0.5) * cl.ry * 1.3;
        drawFivePetalBloom(bx, by, 4.5 + rng() * 3.8, rng() * Math.PI * 2, bloomCols[b % bloomCols.length]);
      }
    }

    this.treeCanvas = c;
  }

  /**
   * Renders the Pre-Baked Great Wide-Spreading Ancient Moonlit Sakura Tree in 1 fast viewport-clipped blit,
   * anchored cleanly so its trunk base sits at (trunkWorldX, groundWorldY)!
   */
  public renderTree(
    ctx: CanvasRenderingContext2D,
    trunkWorldX: number,
    groundWorldY: number,
    camX: number,
    camY: number,
    logicalW: number,
    logicalH: number,
    time: number,
  ): void {
    const originX = trunkWorldX - this.trunkLocalX;
    const originY = groundWorldY - this.groundLocalY;

    if (
      !this.treeCanvas ||
      camX + logicalW < originX ||
      camX > originX + this.canvasWidth ||
      camY + logicalH < originY ||
      camY > originY + this.canvasHeight
    ) {
      return;
    }

    // 1. Viewport-clipped single blit of the entire 1520x940 Hero Sakura Tree (locked 60 FPS!)
    const srcX = Math.max(0, Math.floor(camX - originX));
    const srcRight = Math.min(this.canvasWidth, Math.ceil(camX + logicalW - originX));
    const srcY = Math.max(0, Math.floor(camY - originY));
    const srcBot = Math.min(this.canvasHeight, Math.ceil(camY + logicalH - originY));
    const sw = srcRight - srcX;
    const sh = srcBot - srcY;
    if (sw > 0 && sh > 0) {
      ctx.drawImage(this.treeCanvas, srcX, srcY, sw, sh, originX + srcX, originY + srcY, sw, sh);
    }

    // 2. Gently Swaying Golden Chōchin Paper Lanterns Hanging Beneath the Wide Outstretched Boughs!
    for (const ln of this.lanterns) {
      const anchorX = originX + ln.lx;
      const anchorY = originY + ln.ly;
      if (
        anchorX < camX - 90 ||
        anchorX > camX + logicalW + 90 ||
        anchorY < camY - 120 ||
        anchorY > camY + logicalH + 90
      ) {
        continue;
      }
      const sway = Math.sin(time * 2.1 + ln.phase) * 5.5;
      const lx = anchorX + sway;
      const ly = anchorY + ln.cordLen;

      ctx.strokeStyle = '#36221c';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(anchorX, anchorY);
      ctx.lineTo(lx, ly - 12);
      ctx.stroke();

      if (this.glowAmberSprite) {
        const fl = 0.85 + 0.15 * Math.sin(time * 4.8 + ln.phase);
        ctx.globalAlpha = fl;
        ctx.drawImage(this.glowAmberSprite, lx - 48, ly - 48, 96, 96);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#ffe296';
      ctx.strokeStyle = '#241410';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(lx - 7.5, ly - 11, 15, 21, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#181010';
      ctx.fillRect(lx - 5.5, ly - 13, 11, 3);
      ctx.fillRect(lx - 5.5, ly + 9, 11, 3);
      ctx.strokeStyle = '#c82a42';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(lx, ly + 12);
      ctx.lineTo(lx + sway * 0.45, ly + 20);
      ctx.stroke();
    }
  }

  /**
   * Lightweight drifting moonlit cherry-blossom petals floating lazily from the wide canopy!
   */
  public renderDriftingPetals(
    fgCtx: CanvasRenderingContext2D,
    trunkWorldX: number,
    groundWorldY: number,
    camX: number,
    camY: number,
    logicalW: number,
    logicalH: number,
    time: number,
  ): void {
    const originX = trunkWorldX - this.trunkLocalX;
    const originY = groundWorldY - this.groundLocalY;
    if (camX + logicalW < originX - 80 || camX > originX + this.canvasWidth + 160) return;

    fgCtx.save();
    for (const p of this.petals) {
      const px = ((p.x + time * p.vx + Math.sin(time * 1.4 + p.phase) * 26) % (this.canvasWidth + 100)) - 50;
      const py = ((p.y + time * p.vy) % (this.canvasHeight - 60)) + 40;
      const sx = originX + px - camX;
      const sy = originY + py - camY;
      if (sx < -14 || sx > logicalW + 14 || sy < -14 || sy > logicalH + 14) continue;

      fgCtx.save();
      fgCtx.translate(sx, sy);
      fgCtx.rotate(p.rot + time * p.vrot);
      fgCtx.fillStyle = p.color;
      fgCtx.globalAlpha = 0.85;
      fgCtx.beginPath();
      fgCtx.ellipse(0, 0, p.size * 1.35, p.size * 0.68, 0, 0, Math.PI * 2);
      fgCtx.fill();
      fgCtx.restore();
    }
    fgCtx.restore();
  }
}
