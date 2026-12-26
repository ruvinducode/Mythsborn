(function () {
  'use strict';

  /**
   * Bandit Bridge Finale — Giant Ancient Sakura Tree & Elara Rescue System
   * ----------------------------------------------------------------------
   * Places a monumental, sunlit Ancient Sakura Sanctuary Tree at the far end of
   * Bandit Bridge (x = 20,752) with Elara (exact canonical SVG rig!) tied firmly
   * to the trunk with thick braided hemp ropes.
   * - While bandits remain alive: Elara struggles gently against the ropes; walking
   *   near her prompts Kael to defeat the remaining bandits first.
   * - Once ALL bandits are defeated: an off-screen "-> RESCUE ELARA" guide & glowing
   *   "[E] Rescue Elara" prompt unlock. Pressing E snaps the ropes in a shower of
   *   Sakura petals, frees Elara with a joyful animation, and plays their reunion!
   */

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const TREE_X = 20790;
  const ELARA_TIED_X = 20756;
  const ELARA_SCALE = 0.285;

  const REUNION_LINES = [
    { speaker: 'MIRA', kind: 'elara', color: '#ff9ec4', text: 'Thank you so much, Kael! I knew you would come for me!' },
    { speaker: 'KAEL', kind: 'kael', color: '#7ff2ff', text: "Are you alright, Mira? You're safe now — those bandits won't trouble you again." },
    { speaker: 'MIRA', kind: 'elara', color: '#ff9ec4', text: 'Wait, Kael! Their Gang Leader stole the Chaos Cave Door Key I was guarding and ran off east!' },
    { speaker: 'KAEL', kind: 'kael', color: '#7ff2ff', text: 'The Chaos Cave Key?! If he unlocks that ancient door, the entire valley is in danger!' },
    { speaker: 'MIRA', kind: 'elara', color: '#ff9ec4', text: 'Hurry, Kael — follow his trail across the Crimson Sakura Slopes ahead and take back the key!' }
  ];

  const PAGODA_COURTYARD_WAIT_X = 27005;
  const PAGODA_REUNION_LINES = [
    { speaker: 'MIRA', kind: 'elara', color: '#ff9ec4', text: "Kael! You're safe! I hurried over here as soon as I saw the battle on the Pagoda roof!" },
    { speaker: 'KAEL', kind: 'kael', color: '#7ff2ff', text: "I'm alright, Mira. Commander Kurogane dove into the canyon river and escaped... but I got the Chaos Cave Key back!" },
    { speaker: 'MIRA', kind: 'elara', color: '#ff9ec4', text: "You really reclaimed it! Without this key, Kurogane can't unseal the Chaos Cave yet..." },
    { speaker: 'KAEL', kind: 'kael', color: '#7ff2ff', text: "He warned me something ancient sleeps inside that cave. We can't let him get another chance." },
    { speaker: 'MIRA', kind: 'elara', color: '#ff9ec4', text: "Then let's head east toward our village, Kael! The cliffside watermill lift leads down to the Great Moonlit River!" }
  ];

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function makeRng(seed) {
    let s = seed >>> 0;
    return function next() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /**
   * Pre-bakes a colossal, ultra-lush painterly Sakura blossom cloud for the Giant Rescue Tree!
   */
  function bakeRescueCanopy(radius, seed) {
    const pad = 26;
    const c = document.createElement('canvas');
    c.width = Math.ceil(radius * 2.5 + pad * 2);
    c.height = Math.ceil(radius * 1.72 + pad * 2);
    const g = c.getContext('2d');
    const rng = makeRng(seed);
    const cx = c.width * 0.5;
    const cy = c.height * 0.54;

    const layers = [
      { count: 18, rMin: 0.24, rMax: 0.42, yOff: 0.14, color: '#8f3f60' },
      { count: 22, rMin: 0.20, rMax: 0.36, yOff: 0.04, color: '#d46c94' },
      { count: 26, rMin: 0.15, rMax: 0.29, yOff: -0.06, color: '#f7a4c4' },
      { count: 20, rMin: 0.11, rMax: 0.21, yOff: -0.15, color: '#ffd8e8' },
      { count: 14, rMin: 0.07, rMax: 0.14, yOff: -0.22, color: '#fff5fa' }
    ];
    for (let l = 0; l < layers.length; l++) {
      const ly = layers[l];
      g.fillStyle = ly.color;
      for (let i = 0; i < ly.count; i++) {
        const ang = rng() * Math.PI * 2;
        const dist = Math.sqrt(rng()) * radius * 0.80;
        const px = cx + Math.cos(ang) * dist;
        const py = cy + Math.sin(ang) * dist * 0.56 + radius * ly.yOff;
        const pr = radius * (ly.rMin + rng() * (ly.rMax - ly.rMin));
        g.beginPath();
        g.ellipse(px, py, pr * 1.15, pr * 0.84, (rng() - 0.5) * 0.45, 0, Math.PI * 2);
        g.fill();
      }
    }
    for (let i = 0; i < 32; i++) {
      const ang = rng() * Math.PI * 2;
      const dist = (0.36 + rng() * 0.74) * radius;
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist * 0.58;
      g.fillStyle = rng() < 0.5 ? '#fff0f7' : '#ffbad5';
      g.beginPath();
      g.ellipse(px, py, 3.4, 2.0, rng() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  /**
   * Pre-bakes a compact, ultra-realistic botanical Japanese Sakura tree trunk,
   * twisting buttress roots, gnarled bark fissures, authentic horizontal cherry-bark
   * lenticels (kawa-me), knothole whorls, velvet moss & spreading boughs ONCE offscreen (60 FPS!).
   */
  function bakeRealisticSakuraTrunk(seed) {
    const W = 380;
    const H = 310;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    const rng = makeRng(seed || 77321);
    const cx = W * 0.5;
    const baseY = H - 24;

    // Helper: organic S-curve trunk centerline & tapered half-width at height h (0 = ground, 190 = crown fork)
    const trunkProfile = (h) => {
      const u = clamp(h / 192, 0, 1);
      const center = cx + Math.sin(u * Math.PI * 1.15) * 9 - u * 4;
      const rootFlare = u < 0.28 ? Math.pow(1 - u / 0.28, 2.0) * 26 : 0;
      const crownFlare = u > 0.78 ? Math.pow((u - 0.78) / 0.22, 1.8) * 11 : 0;
      const burl = Math.sin(u * Math.PI * 3.2) * 2.2;
      const hw = lerp(22, 15.5, u) + rootFlare + crownFlare + burl;
      return { cx: center, hw };
    };

    // 1. Back shadow buttress roots gripping behind the trunk
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const backRoots = [
      [cx - 18, baseY - 14, cx - 54, baseY - 2, cx - 72, baseY + 8, 10],
      [cx + 18, baseY - 14, cx + 52, baseY - 3, cx + 76, baseY + 7, 11]
    ];
    for (const [x1, y1, mx, my, x2, y2, lw] of backRoots) {
      g.strokeStyle = '#1d100b';
      g.lineWidth = lw + 4;
      g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo(mx, my, x2, y2); g.stroke();
      g.strokeStyle = '#382219';
      g.lineWidth = lw;
      g.stroke();
    }

    // 2. Sculpted spreading gnarled boughs & secondary forked limbs
    const boughs = [
      // Left sweeping main limb
      { pts: [[cx - 10, baseY - 156], [cx - 56, baseY - 184], [cx - 118, baseY - 216]], w: 17 },
      { pts: [[cx - 64, baseY - 186], [cx - 88, baseY - 222], [cx - 102, baseY - 246]], w: 8.5 },
      // Right sweeping main limb
      { pts: [[cx + 12, baseY - 152], [cx + 62, baseY - 182], [cx + 122, baseY - 210]], w: 16.5 },
      { pts: [[cx + 58, baseY - 178], [cx + 84, baseY - 216], [cx + 104, baseY - 238]], w: 8 },
      // Central ascending crown branches
      { pts: [[cx - 2, baseY - 172], [cx - 24, baseY - 224], [cx - 38, baseY - 262]], w: 13.5 },
      { pts: [[cx + 6, baseY - 170], [cx + 32, baseY - 218], [cx + 50, baseY - 252]], w: 12.5 }
    ];
    for (const b of boughs) {
      const [p0, p1, p2] = b.pts;
      // Dark bark outline
      g.strokeStyle = '#1e110c';
      g.lineWidth = b.w + 4.2;
      g.beginPath(); g.moveTo(p0[0], p0[1]); g.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]); g.stroke();
      // Main aged cherry bark
      g.strokeStyle = '#4e3125';
      g.lineWidth = b.w;
      g.stroke();
      // Warm sunlit upper bark rim
      g.strokeStyle = '#8a5f49';
      g.lineWidth = Math.max(2.2, b.w * 0.28);
      g.beginPath(); g.moveTo(p0[0] - 1, p0[1] - b.w * 0.26); g.quadraticCurveTo(p1[0] - 1, p1[1] - b.w * 0.26, p2[0] - 1, p2[1] - b.w * 0.22); g.stroke();
      // Dark under-bark shadow line
      g.strokeStyle = 'rgba(20, 10, 7, 0.55)';
      g.lineWidth = Math.max(2, b.w * 0.24);
      g.beginPath(); g.moveTo(p0[0] + 1, p0[1] + b.w * 0.28); g.quadraticCurveTo(p1[0] + 1, p1[1] + b.w * 0.28, p2[0] + 1, p2[1] + b.w * 0.24); g.stroke();
    }

    // 3. Main Organic Sculpted Trunk Silhouette (clipped for cylindrical shading & botanical bark texture!)
    const traceTrunk = () => {
      g.beginPath();
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const h = (i / steps) * 190;
        const { cx: x, hw } = trunkProfile(h);
        if (i === 0) g.moveTo(x - hw, baseY + 4);
        else g.lineTo(x - hw, baseY - h);
      }
      for (let i = steps; i >= 0; i--) {
        const h = (i / steps) * 190;
        const { cx: x, hw } = trunkProfile(h);
        g.lineTo(x + hw, baseY - h);
      }
      g.closePath();
    };

    g.save();
    traceTrunk();
    g.clip();

    // Rich 3D Cylindrical Cherry-Bark Gradient (warm sunlit left -> deep cool umber right!)
    const cylGrad = g.createLinearGradient(cx - 34, 0, cx + 38, 0);
    cylGrad.addColorStop(0.00, '#8d624c'); // Rim-lit left cherry bark
    cylGrad.addColorStop(0.22, '#694435'); // Warm sunlit chestnut-cherry
    cylGrad.addColorStop(0.56, '#482d22'); // Aged dark cherry umber
    cylGrad.addColorStop(0.84, '#2c1912'); // Deep shadow flank
    cylGrad.addColorStop(1.00, '#1d100c'); // Core ambient shadow
    g.fillStyle = cylGrad;
    g.fillRect(cx - 70, baseY - 200, 140, 215);

    // Deep Organic Vertical Bark Furrows & Weathered Wood-Grain Plates following the trunk S-curve!
    for (let f = 0; f < 9; f++) {
      const frac = -0.82 + (f / 8) * 1.62;
      const startH = rng() * 30;
      const endH = 145 + rng() * 44;
      g.strokeStyle = f % 2 === 0 ? 'rgba(22, 11, 7, 0.62)' : 'rgba(34, 18, 12, 0.45)';
      g.lineWidth = 1.6 + rng() * 1.8;
      g.beginPath();
      for (let h = startH; h <= endH; h += 10) {
        const { cx: x, hw } = trunkProfile(h);
        const wobble = Math.sin(h * 0.065 + f * 1.7) * 2.4;
        const px = x + hw * frac + wobble;
        const py = baseY - h;
        if (h === startH) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.stroke();

      // Sunlit raised bark ridge highlight right beside the dark fissure!
      if (frac < 0.35) {
        g.strokeStyle = 'rgba(182, 136, 110, 0.28)';
        g.lineWidth = 1.2;
        g.beginPath();
        for (let h = startH + 4; h <= endH - 6; h += 12) {
          const { cx: x, hw } = trunkProfile(h);
          const wobble = Math.sin(h * 0.065 + f * 1.7) * 2.4;
          const px = x + hw * frac + wobble - 1.8;
          const py = baseY - h;
          if (h === startH + 4) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.stroke();
      }
    }

    // Authentic Japanese Sakura Horizontal Bark Lenticels ("Kawa-me" silvery-rose bands wrapping the cylinder!)
    for (let h = 14; h < 184; h += 7 + rng() * 6) {
      const { cx: x, hw } = trunkProfile(h);
      const lx1 = x - hw * (0.25 + rng() * 0.62);
      const lx2 = lx1 + 7 + rng() * (hw * 0.68);
      const ly = baseY - h;
      const onSunSide = (lx1 + lx2) * 0.5 < x + 4;
      g.strokeStyle = onSunSide ? 'rgba(222, 184, 162, 0.42)' : 'rgba(168, 128, 110, 0.20)';
      g.lineWidth = 1.1 + rng() * 1.0;
      g.beginPath();
      g.moveTo(lx1, ly);
      g.quadraticCurveTo((lx1 + lx2) * 0.5, ly + 1.8, lx2, ly + (rng() - 0.4) * 1.4);
      g.stroke();
      // Thin dark shadow under each lenticel lip
      g.strokeStyle = 'rgba(20, 10, 7, 0.36)';
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(lx1 + 1, ly + 1.6);
      g.lineTo(lx2 - 1, ly + 2.2);
      g.stroke();
    }

    // Sculpted Ancient Knothole Whorl with concentric rings on mid-upper trunk
    const kn = trunkProfile(124);
    g.fillStyle = '#24130d';
    g.strokeStyle = '#7c5340';
    g.lineWidth = 2.0;
    g.beginPath(); g.ellipse(kn.cx - 4, baseY - 124, 5.2, 8.2, -0.15, 0, Math.PI * 2); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(24, 12, 8, 0.55)';
    g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(kn.cx - 4, baseY - 124, 8.5, 12.5, -0.15, 0, Math.PI * 2); g.stroke();

    // Subtle silvery-jade alpine lichen & damp vertical moss seep near base
    for (let i = 0; i < 8; i++) {
      const h = 12 + rng() * 145;
      const { cx: x, hw } = trunkProfile(h);
      g.fillStyle = i % 2 === 0 ? 'rgba(92, 166, 116, 0.34)' : 'rgba(182, 206, 188, 0.22)';
      g.beginPath();
      g.ellipse(x - hw * (0.2 + rng() * 0.55), baseY - h, 4 + rng() * 5, 6 + rng() * 8, (rng() - 0.5) * 0.4, 0, Math.PI * 2);
      g.fill();
    }

    g.restore(); // end trunk clip

    // Crisp organic bark outline around trunk silhouette
    traceTrunk();
    g.strokeStyle = '#1e100b';
    g.lineWidth = 2.2;
    g.stroke();

    // 4. Foreground Sculpted Twisting Buttress Roots anchoring firmly into the alpine soil!
    const frontRoots = [
      { x1: cx - 18, y1: baseY - 26, mx: cx - 34, my: baseY - 4, x2: cx - 58, y2: baseY + 10, w: 12 },
      { x1: cx - 4, y1: baseY - 22, mx: cx - 10, my: baseY + 2, x2: cx - 18, y2: baseY + 12, w: 10 },
      { x1: cx + 10, y1: baseY - 24, mx: cx + 24, my: baseY - 2, x2: cx + 48, y2: baseY + 10, w: 12.5 }
    ];
    for (const r of frontRoots) {
      g.strokeStyle = '#1d100b';
      g.lineWidth = r.w + 3.6;
      g.beginPath(); g.moveTo(r.x1, r.y1); g.quadraticCurveTo(r.mx, r.my, r.x2, r.y2); g.stroke();
      g.strokeStyle = '#573729';
      g.lineWidth = r.w;
      g.stroke();
      // Sunlit top ridge along each root
      g.strokeStyle = '#946850';
      g.lineWidth = Math.max(2, r.w * 0.28);
      g.beginPath(); g.moveTo(r.x1 - 1, r.y1 - r.w * 0.22); g.quadraticCurveTo(r.mx - 1, r.my - r.w * 0.26, r.x2, r.y2 - r.w * 0.2); g.stroke();
    }

    // 5. Lush Velvet Emerald-Jade Moss Cushions & Delicate Sprouting Sakura Twigs!
    const mossPads = [
      [cx - 38, baseY + 4, 16, 5.2, -0.18],
      [cx + 34, baseY + 5, 17, 5.5, 0.16],
      [cx - 8, baseY + 7, 13, 4.2, 0.04],
      [cx - 24, baseY - 154, 11, 4.2, -0.35],
      [cx + 22, baseY - 150, 10, 3.8, 0.32]
    ];
    for (const [mx, my, rx, ry, rot] of mossPads) {
      g.fillStyle = '#2d6e4c';
      g.beginPath(); g.ellipse(mx, my + 1, rx, ry, rot, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#5cc288';
      g.beginPath(); g.ellipse(mx - 1.5, my - 1, rx * 0.72, ry * 0.65, rot, 0, Math.PI * 2); g.fill();
    }

    // Tiny delicate pink Sakura blossoms & moss petals sprouting right on the gnarled bark!
    const barkBlooms = [[cx - 20, baseY - 108], [cx - 17, baseY - 114], [cx + 22, baseY - 144], [cx - 32, baseY + 1], [cx + 28, baseY + 2]];
    for (const [bx, by] of barkBlooms) {
      g.fillStyle = '#ffc4de';
      g.beginPath(); g.arc(bx, by, 3.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff2f8';
      g.beginPath(); g.arc(bx - 0.8, by - 0.6, 1.4, 0, Math.PI * 2); g.fill();
    }

    return { canvas: c, ax: cx, ay: baseY };
  }

  class SakuraElaraRescue {
    constructor(bastion, bandits) {
      this.bastion = bastion;
      this.bandits = bandits;
      this.treeX = TREE_X;
      this.elaraX = ELARA_TIED_X;
      this.elaraTargetX = ELARA_TIED_X;
      this.facing = -1; // Faces left toward Kael approaching from Bandit Bridge!
      this.visualFacing = -1;
      this.turnTimer = 0;
      this.squashX = 1;
      this.squashY = 1;

      this.state = 'tied'; // 'tied' | 'cutting' | 'rescued'
      this.cutElapsed = 0;
      this.cutDuration = 0.88;
      this.ropeCutTriggered = false;
      this.cutSlashTimer = 0;
      this.tempKnifeShown = false;
      this.rescueBannerTimer = 0;
      this.dialogueIdx = -1;
      this.dialogueShownChars = 0;
      this.dialogueIdleTimer = 0;
      this.dialogueAdvanceCooldown = 0;
      this.dialogueCompleted = false;
      this.pendingKeyCutscene = false;
      this.prevInteractDown = false;
      this.nearPlayer = false;
      this.canRescueNow = false;

      // Post-Boss Evening Sakura Pagoda Courtyard Reunion state
      this.courtyardMode = false;
      this.courtyardArrived = false;
      this.courtyardReunionDone = false;
      this.courtyardRunning = false;
      this.customGroundY = null;
      this.runPhase = 0;
      this.vx = 0;
      this.lastPlayerFeetY = -784;
      this.activeLines = REUNION_LINES;

      this.snappedRopes = [];
      this.cutSparks = [];
      this.rescuePetals = [];

      // Pre-bake realistic botanical Sakura trunk + compact lush canopy sprites ONCE offscreen (60 FPS!)
      this.trunkSprite = bakeRealisticSakuraTrunk(77321);
      this.canopySprites = [
        bakeRescueCanopy(84, 8811),
        bakeRescueCanopy(70, 8837),
        bakeRescueCanopy(76, 8861),
        bakeRescueCanopy(62, 8893)
      ];

      // Natural blinking & skeletal pose for Elara
      this.blink = { timer: 2.2, closing: false, progress: 0, eyeScaleY: 1 };
      this.pose = {
        bobY: 0, torsoLean: 0, headTilt: 0, ponytail: 0, skirtSway: 0, bowSway: 0,
        fShoulder: 36, fElbow: -38, bShoulder: -34, bElbow: -42,
        legF: 0, kneeF: 0, legB: 0, kneeB: 0
      };
      this._tf = Object.create(null);

      this.svgHost = typeof document !== 'undefined' ? document.getElementById('elara-rescue-layer') : null;
      this.dom = null;
      this.dlgDom = null;
      this._dlgLastOpen = false;
      this._dlgLastIdx = -1;
      this._dlgLastLen = -1;
      this._bindDialogueDom();
      this._buildElaraSVG();
    }

    _bindDialogueDom() {
      if (typeof document === 'undefined') return;
      const box = document.getElementById('reunion-dialogue');
      if (!box) return;
      this.dlgDom = {
        box,
        speaker: document.getElementById('reunion-speaker'),
        progress: document.getElementById('reunion-progress'),
        text: document.getElementById('reunion-text'),
        nextBtn: document.getElementById('reunion-next-btn')
      };
      const onClickAdvance = (ev) => {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        if (this.dlgDom && this.dlgDom.nextBtn && this.dlgDom.nextBtn.blur) this.dlgDom.nextBtn.blur();
        this._advanceDialogue();
      };
      box.addEventListener('click', onClickAdvance);
    }

    _advanceDialogue() {
      if (!this.isDialogueActive()) return;
      const lines = this.activeLines || REUNION_LINES;
      const line = lines[this.dialogueIdx];
      const fullLen = line.text.length;
      if (this.dialogueShownChars < fullLen) {
        this.dialogueShownChars = fullLen;
        this.dialogueAdvanceCooldown = 0.22;
      } else {
        this.dialogueIdx++;
        this.dialogueShownChars = 0;
        this.dialogueIdleTimer = 0;
        this.dialogueAdvanceCooldown = 0.28;
        if (this.dialogueIdx >= lines.length) {
          if (this.courtyardMode) {
            this.courtyardReunionDone = true;
            this.rescueBannerTimer = 8.0;
          } else {
            this.dialogueCompleted = true;
          }
        }
        if (window.sakuraAudio) window.sakuraAudio.playUiClick(true);
      }
      this._syncDialogueDom();
    }

    _syncDialogueDom() {
      const d = this.dlgDom;
      if (!d || !d.box) return;
      const open = this.isDialogueActive();
      if (open !== this._dlgLastOpen) {
        this._dlgLastOpen = open;
        d.box.classList.toggle('open', open);
      }
      if (!open) return;

      const lines = this.activeLines || REUNION_LINES;
      const line = lines[this.dialogueIdx];
      const shownLen = Math.floor(this.dialogueShownChars);
      if (this.dialogueIdx !== this._dlgLastIdx) {
        this._dlgLastIdx = this.dialogueIdx;
        d.box.classList.toggle('is-kael', line.kind === 'kael');
        if (d.speaker) {
          d.speaker.innerHTML = line.kind === 'elara'
            ? '<i class="bi bi-flower1" aria-hidden="true"></i> MIRA'
            : '<i class="bi bi-person-fill" aria-hidden="true"></i> KAEL';
        }
        if (d.progress) d.progress.textContent = `${this.dialogueIdx + 1} / ${lines.length}`;
        if (d.nextBtn) {
          d.nextBtn.innerHTML = (this.dialogueIdx === lines.length - 1)
            ? '<i class="bi bi-check2-circle" aria-hidden="true"></i> Finish (E / Space)'
            : 'Next (E / Space) <i class="bi bi-chevron-right" aria-hidden="true"></i>';
        }
      }
      if (shownLen !== this._dlgLastLen) {
        this._dlgLastLen = shownLen;
        if (d.text) d.text.textContent = line.text.slice(0, shownLen);
      }
    }

    /**
     * Area 11 & 12 Night Journey: Mira accompanies Kael onto the Moonlit Winch Cliff,
     * waits safely by the warm Dock Brazier while Kael climbs the 3-stage Winch Tower,
     * rides the Wooden Cliff-Lift right beside Kael down to the Great Moonlit River,
     * and walks out onto the Moonlit Lantern Pier with him!
     */
    syncWithMoonlitCliff(dt, player, cliff, time) {
      if (!player || !cliff) return;
      // NEVER spawn or teleport Mira to the Pagoda / Moonlit Cliff before Commander Kurogane is defeated
      // (courtyardMode is activated strictly after Boss KO or Dev Fast-Travel!)
      if (!this.courtyardMode) return;
      const px = player.x + player.w * 0.5;
      if (px < 28260) {
        if (this.customGroundY !== null) this.customGroundY = null;
        return;
      }

      if (this.elaraX < 27600 && px > 28250) {
        this.elaraX = Math.max(28080, px - 95);
      }

      const liftState = cliff.liftState || 'locked';
      let targetX = this.elaraX;
      let targetY = -784;
      const kaelSpeed = Math.abs(player.vx || 0);
      const kaelDir = kaelSpeed > 12 ? (player.vx >= 0 ? 1 : -1) : (player.facing || 1);
      // Always trail BEHIND Kael's current movement/facing direction so Kael ALWAYS leads!
      const behindX = px - kaelDir * 88;
      let speed = clamp(Math.max(325, kaelSpeed + 40), 325, 420);

      if (liftState === 'descending' || liftState === 'ascending' || liftState === 'snagged') {
        // Riding the lantern-lit Wooden Cliff-Lift right beside Kael (stays safely aboard during mid-descent snag!)
        targetX = 29828;
        targetY = cliff.liftY;
        speed = 380;
        this.facing = 1;
      } else if (liftState === 'bottom') {
        // Trail briskly BEHIND Kael along the Moonlit Timber Pier (Kael always leads!)
        targetX = clamp(behindX, 29790, 30285);
        targetY = 260;
        speed = clamp(Math.max(310, kaelSpeed + 35), 310, 410);
      } else {
        // On High Cliff Overlook: trail BEHIND Kael along the trail & wait safely at the Dock Brazier (x = 29685)
        targetX = clamp(behindX, 28160, 29685);
        if (px > 28750 && player.y + player.h < -830) {
          // While Kael is climbing the Winch Tower, Mira stays safely beside the warm Dock Brazier looking up!
          targetX = 29685;
        }
        targetY = -784;
      }

      // Catch-up boost if Kael sprints far ahead so Mira never falls behind!
      const gap = Math.abs(targetX - this.elaraX);
      if (gap > 180) speed = Math.min(440, speed + (gap - 180) * 0.45);
      // If Kael just turned around and Mira is still in front of him, wait politely so Kael passes ahead first!
      const miraAheadOfKael =
        liftState !== 'descending' &&
        liftState !== 'ascending' &&
        liftState !== 'snagged' &&
        kaelSpeed > 18 &&
        (this.elaraX - px) * kaelDir > 12;
      if (miraAheadOfKael) {
        targetX = this.elaraX;
      }

      this.customGroundY = targetY;
      this._stepLocomotion(dt, targetX, speed, liftState === 'descending' || liftState === 'ascending' ? this.elaraX + 100 : px, 10);

      // Animate Mira's smooth articulated running / watching / smiling skeletal pose!
      const p = this.pose;
      const moveAmp = clamp(Math.abs(this.vx) / 145, 0, 1);
      if (this.courtyardRunning || moveAmp > 0.08) {
        this._applyWalkRunPose(dt, moveAmp);
      } else {
        const breath = Math.sin(time * 2.4);
        const watchingClimb = liftState !== 'bottom' && player.y + player.h < -860;
        const miraSpeaking = liftState === 'descending' && cliff.subtitleSpeaker === 'MIRA';
        p.bobY = lerp(p.bobY, breath * 2.0, Math.min(1, dt * 10));
        p.torsoLean = lerp(p.torsoLean, watchingClimb ? -5 : (2 + breath * 1.2), Math.min(1, dt * 10));
        p.headTilt = lerp(p.headTilt, watchingClimb ? -18 : (-2 + Math.sin(time * 1.8) * 2.2), Math.min(1, dt * 10));
        p.kneeF = lerp(p.kneeF || 0, 0, Math.min(1, dt * 14));
        p.kneeB = lerp(p.kneeB || 0, 0, Math.min(1, dt * 14));
        p.ponytail = lerp(p.ponytail, Math.sin(time * 2.5) * 7, Math.min(1, dt * 10));
        p.skirtSway = lerp(p.skirtSway, Math.sin(time * 2.1) * 3.0, Math.min(1, dt * 10));
        p.bowSway = lerp(p.bowSway, Math.sin(time * 2.8) * 4.0, Math.min(1, dt * 10));
        p.legF = lerp(p.legF || 0, 0, Math.min(1, dt * 14));
        p.kneeF = lerp(p.kneeF || 0, 0, Math.min(1, dt * 14));
        p.legB = lerp(p.legB || 0, 0, Math.min(1, dt * 14));
        p.kneeB = lerp(p.kneeB || 0, 0, Math.min(1, dt * 14));
        p.fShoulder = lerp(p.fShoulder, miraSpeaking ? -24 : -6, Math.min(1, dt * 10));
        p.fElbow = lerp(p.fElbow, miraSpeaking ? -42 : -14, Math.min(1, dt * 10));
        p.bShoulder = lerp(p.bShoulder, 6 + breath * 1.8, Math.min(1, dt * 10));
        p.bElbow = lerp(p.bElbow, -12, Math.min(1, dt * 10));
        if (this.dom && this.dom.mouthTalk) {
          this.dom.mouthTalk.style.display = (miraSpeaking && Math.sin(time * 20) > -0.1) ? 'inline' : 'none';
        }
      }
    }

    _getGroundY(x) {
      if (typeof this.customGroundY === 'number') return this.customGroundY;
      return this.bastion ? this.bastion.getUpperPlateauY(x) : -756;
    }

    /**
     * Exact Kael-style volumetric anime turn (ZERO 2D cardboard scaleX squish through 0!):
     * Instant full-volume facing flip + 0.14s squash/stretch + skewX + ponytail/skirt/bow follow-through whip!
     */
    _setFacing(dir) {
      const next = dir >= 0 ? 1 : -1;
      if (next !== this.facing) {
        this.facing = next;
        this.visualFacing = next;
        this.turnTimer = 0.14;
        this.squashX = 0.90;
        this.squashY = 1.07;
        this.pose.torsoLean = -11;
        this.pose.headTilt = 7;
        this.pose.ponytail = 28;
        this.pose.skirtSway = 14;
        this.pose.bowSway = 16;
      }
    }

    _stepTurnPhysics(dt) {
      if (this.turnTimer > 0) this.turnTimer = Math.max(0, this.turnTimer - dt);
      this.squashX = lerp(this.squashX, 1, Math.min(1, dt * 14));
      this.squashY = lerp(this.squashY, 1, Math.min(1, dt * 14));
    }

    /**
     * Smooth acceleration/deceleration + distance-locked stride phase (TRUE FOOT-LOCK — zero cardboard sliding!).
     */
    _stepLocomotion(dt, targetX, maxSpeed, lookAtX, stopDist) {
      this._stepTurnPhysics(dt);
      const dx = targetX - this.elaraX;
      const dist = Math.abs(dx);
      const stop = stopDist || 10;
      let desiredVx = 0;
      if (dist > stop) {
        // Proportional ease-out brake within 60px of target so Mira slows down naturally like a real character
        const brake = clamp((dist - stop * 0.4) / 60, 0.25, 1.0);
        desiredVx = Math.sign(dx) * maxSpeed * brake;
      }
      const accel = Math.abs(desiredVx) > Math.abs(this.vx) ? 9.5 : 13.0;
      this.vx = lerp(this.vx, desiredVx, Math.min(1, dt * accel));
      if (Math.abs(this.vx) < 4 && desiredVx === 0) this.vx = 0;

      const stepX = this.vx * dt;
      if (Math.abs(stepX) > 0.01) {
        this.elaraX += stepX;
        // Clamp overshoot gently when arriving
        if (desiredVx !== 0 && Math.sign(targetX - this.elaraX) !== Math.sign(dx)) {
          this.elaraX = targetX;
          this.vx *= 0.25;
        }
        // Match Kael's exact arm & leg swing cadence (8.0 rad/s walk, 12.2 rad/s sprint)!
        const speedAbs = Math.abs(this.vx);
        this.runPhase += dt * (speedAbs > 250 ? 12.2 : 8.0);
      }

      const moving = Math.abs(this.vx) > 16;
      this.courtyardRunning = moving;
      if (moving) {
        this._setFacing(this.vx >= 0 ? 1 : -1);
      } else if (Math.abs(lookAtX - this.elaraX) > 14) {
        this._setFacing(lookAtX >= this.elaraX ? 1 : -1);
      }
    }

    /**
     * Full biomechanical anime walk/run cycle with articulated bending knees, springy vertical bounce,
     * opposite swinging arms + bending elbows, billowing crimson skirt, navy bow & bouncing ponytail!
     */
    _applyWalkRunPose(dt, moveAmp) {
      const p = this.pose;
      const s = Math.sin(this.runPhase);
      const c = Math.cos(this.runPhase);
      const amp = clamp(moveAmp, 0.35, 1);
      p.bobY = lerp(p.bobY, (Math.abs(c) * 8 - 2) * amp, Math.min(1, dt * 16));
      p.torsoLean = lerp(p.torsoLean, (6.5 + c * 1.6) * amp, Math.min(1, dt * 14));
      p.headTilt = lerp(p.headTilt, (-3.5 + s * 2.0) * amp, Math.min(1, dt * 14));
      p.ponytail = lerp(p.ponytail, (16 + Math.sin(this.runPhase * 2) * 7) * amp, Math.min(1, dt * 14));
      // Counter-balance torsoLean slightly so the crimson skirt stays naturally draped over her legs (never swings far back!)
      p.skirtSway = lerp(p.skirtSway, (-3.8 + s * 4.2) * amp, Math.min(1, dt * 14));
      p.bowSway = lerp(p.bowSway, (-2.5 + s * 6.5) * amp, Math.min(1, dt * 14));
      p.legF = lerp(p.legF || 0, s * 28 * amp, Math.min(1, dt * 18));
      p.kneeF = lerp(p.kneeF || 0, 0, Math.min(1, dt * 18));
      p.legB = lerp(p.legB || 0, -s * 28 * amp, Math.min(1, dt * 18));
      p.kneeB = lerp(p.kneeB || 0, 0, Math.min(1, dt * 18));
      p.fShoulder = lerp(p.fShoulder, (-s * 34 - 8) * amp, Math.min(1, dt * 16));
      p.fElbow = lerp(p.fElbow, -46 * amp - 12 * (1 - amp), Math.min(1, dt * 16));
      p.bShoulder = lerp(p.bShoulder, (s * 34 + 6) * amp, Math.min(1, dt * 16));
      p.bElbow = lerp(p.bElbow, -42 * amp - 10 * (1 - amp), Math.min(1, dt * 16));
      if (this.dom && this.dom.mouthTalk) this.dom.mouthTalk.style.display = 'none';
    }

    _setTf(key, el, val) {
      if (!el || this._tf[key] === val) return;
      this._tf[key] = val;
      el.setAttribute('transform', val);
    }

    _buildElaraSVG() {
      if (!this.svgHost || typeof document === 'undefined') return;
      this.svgHost.innerHTML = '';

      const wrap = document.createElementNS(SVG_NS, 'g');
      wrap.setAttribute('id', 'elara-rescue-wrap');
      wrap.style.display = 'none';

      // Exact Canonical Elara 2D Action SVG Rig (scaled cleanly to 0.285 beside Kael's 0.32!)
      wrap.innerHTML = `
        <g class="elara-scale" transform="scale(-${ELARA_SCALE}, ${ELARA_SCALE})">
          <g class="elara-body">
            <!-- Back Leg (Articulated Hip + Bending Knee + Charcoal Stocking + Mary Jane Shoe!) -->
            <g class="elara-leg-b">
              <path d="M 4,-132 L 25,-132 L 23,-58 L 5,-58 Z" fill="#2c2322" />
              <circle cx="14" cy="-60" r="9" fill="#2c2322" />
              <g class="elara-knee-b">
                <polygon points="6,-60 22,-60 21,-16 8,-16" fill="#2c2322" />
                <path d="M 7,-22 L 21,-22 L 38,-12 Q 45,-8 43,-3 Q 41,0 33,0 L 17,0 L 17,-2 L 13,-2 L 13,0 L 7,0 Q 5,0 5,-5 Z" fill="#10151c" />
                <path d="M 18,-21 L 28,-15 Q 23,-11 17,-15 Z" fill="#2c2322" />
                <path d="M 14,-15 Q 21,-17 27,-17" fill="none" stroke="#10151c" stroke-width="2.3" stroke-linecap="round" />
              </g>
            </g>

            <!-- Back Arm (Cream flared sleeve + warm peach hand) -->
            <g class="elara-arm-b">
              <path d="M 18,-244 Q 29,-244 34,-234 L 44,-192 L 24,-188 L 16,-226 Z" fill="#efe8d5" />
              <path d="M 18,-244 L 26,-242 L 36,-190 L 24,-188 L 16,-226 Z" fill="#dcd2ba" />
              <g class="elara-elbow-b">
                <path d="M 33,-156 L 44,-162 Q 54,-152 57,-138 Q 58,-130 54,-128 Q 52,-127 50,-132 Q 51,-125 48,-124 Q 45,-124 44,-130 Q 44,-124 40,-125 Q 37,-126 37,-134 Q 34,-130 32,-133 Q 30,-136 32,-143 Z" fill="#f2a874" />
                <path d="M 24,-194 L 44,-196 L 56,-158 L 28,-148 Z" fill="#efe8d5" />
                <path d="M 24,-194 L 35,-195 L 44,-154 L 28,-148 Z" fill="#dcd2ba" />
              </g>
            </g>

            <!-- Front Leg (Articulated Hip + Bending Knee + Stocking + Mary Jane Shoe!) -->
            <g class="elara-leg-f">
              <path d="M -25,-132 L -4,-132 L -5,-58 L -23,-58 Z" fill="#362c2b" />
              <circle cx="-14" cy="-60" r="9" fill="#362c2b" />
              <g class="elara-knee-f">
                <polygon points="-22,-60 -6,-60 -7,-16 -20,-16" fill="#362c2b" />
                <path d="M -21,-22 L -7,-22 L 10,-12 Q 17,-8 15,-3 Q 13,0 5,0 L -11,0 L -11,-2 L -15,-2 L -15,0 L -21,0 Q -23,0 -23,-5 Z" fill="#10151c" />
                <path d="M -10,-21 L 0,-15 Q -5,-11 -11,-15 Z" fill="#362c2b" />
                <path d="M -14,-15 Q -7,-17 -1,-17" fill="none" stroke="#10151c" stroke-width="2.3" stroke-linecap="round" />
              </g>
            </g>

            <!-- Torso, Crimson Skirt, Corset, Collar, Head & Front Arm -->
            <g class="elara-torso">
              <g class="elara-skirt">
                <path d="M -24,-178 L 27,-178 C 43,-152 60,-118 77,-87 Q -8,-48 -94,-90 C -73,-120 -47,-153 -24,-178 Z" fill="#8c2227" />
                <path d="M 15,-178 L 27,-178 C 43,-152 60,-118 77,-87 Q 52,-75 30,-71 C 26,-107 20,-144 15,-178 Z" fill="#751b20" />
                <path d="M -89,-97 Q -8,-58 73,-94" fill="none" stroke="#efe8d5" stroke-width="4.4" />
              </g>

              <!-- Cream Upper Bodice -->
              <path d="M -31,-248 Q 1,-256 28,-245 C 33,-232 34,-214 28,-198 L -24,-197 C -30,-214 -33,-232 -31,-248 Z" fill="#efe8d5" />

              <!-- Dark Crimson Corset -->
              <path d="M -24,-198 Q 4,-206 28,-199 L 27,-172 Q 2,-165 -25,-174 Z" fill="#7a1b20" />
              <path d="M -4,-202 L -3,-175 M 19,-201 L 17,-175" fill="none" stroke="#591216" stroke-width="2" stroke-linecap="round" />

              <!-- Dark Navy Waist Bow -->
              <g class="elara-bow">
                <path d="M -25,-180 Q 4,-170 28,-179" fill="none" stroke="#141923" stroke-width="3.6" stroke-linecap="round" />
                <path d="M 9,-173 L 1,-146 L 7,-145 L 12,-171 Z" fill="#141923" />
                <path d="M 13,-173 L 22,-147 L 16,-145 L 10,-171 Z" fill="#141923" />
                <path d="M 10,-174 C 0,-181 -8,-177 -5,-170 C -3,-165 5,-168 10,-172 Z" fill="none" stroke="#141923" stroke-width="3.4" stroke-linejoin="round" />
                <path d="M 12,-174 C 22,-181 30,-176 26,-169 C 24,-165 16,-168 12,-172 Z" fill="none" stroke="#141923" stroke-width="3.4" stroke-linejoin="round" />
                <circle cx="11" cy="-173" r="3.2" fill="#141923" />
              </g>

              <!-- Neck & Peter Pan Collar -->
              <path d="M -11,-264 L 11,-263 L 11,-241 Q -1,-236 -12,-246 Z" fill="#f2a874" />
              <path d="M -11,-264 L 11,-263 L 11,-253 Q -2,-252 -11,-258 Z" fill="#d98c58" />
              <path d="M -12,-253 Q -22,-251 -19,-242 Q -12,-231 1,-235 Q 7,-238 8,-243 Q -3,-244 -12,-253 Z" fill="#efe8d5" stroke="#c8bda5" stroke-width="1.8" stroke-linejoin="round" />
              <path d="M 8,-243 Q 11,-235 19,-237 Q 27,-239 24,-249 Q 19,-252 11,-250 Q 10,-246 8,-243 Z" fill="#efe8d5" stroke="#c8bda5" stroke-width="1.8" stroke-linejoin="round" />

              <!-- Head: High Black Ponytail, Crimson Ribbon, Glowing Cyan Eyes, Worried/Happy Expressions -->
              <g class="elara-head">
                <g class="elara-ponytail">
                  <path d="M -19,-335 C -30,-364 -58,-370 -76,-348 C -89,-332 -98,-310 -128,-309 C -119,-296 -108,-290 -94,-291 C -102,-285 -109,-283 -115,-284 C -101,-275 -81,-278 -66,-293 C -73,-282 -83,-277 -95,-276 C -74,-272 -53,-285 -40,-308 C -33,-320 -26,-326 -18,-327 Z" fill="#10151c" />
                </g>
                <g>
                  <path d="M -19,-334 L -6,-360 L 5,-354 L -13,-331 Z" fill="#8f252a" />
                  <path d="M -20,-332 L -42,-343 L -37,-353 L -16,-337 Z" fill="#8f252a" />
                  <ellipse cx="-17" cy="-333" rx="7" ry="4.5" transform="rotate(-24 -17 -333)" fill="#8f252a" />
                </g>
                <ellipse cx="5" cy="-297" rx="40" ry="37" fill="#10151c" />

                <!-- Face -->
                <ellipse cx="-23" cy="-286" rx="6.5" ry="8.5" fill="#f2a874" />
                <path d="M -13,-310 L 35,-312 C 41,-300 41,-281 35,-269 C 30,-260 21,-256 11,-256 C -2,-257 -12,-265 -15,-278 C -17,-289 -16,-301 -13,-310 Z" fill="#f2a874" />
                <path d="M 21,-280 Q 23,-278 21,-276" fill="none" stroke="#d68854" stroke-width="1.6" stroke-linecap="round" />

                <!-- Soft blush tint when rescued! -->
                <g class="elara-happy-expr" style="display:none">
                  <ellipse cx="2" cy="-276" rx="6" ry="3.2" fill="#ff8ea4" opacity="0.32" />
                  <ellipse cx="30" cy="-276" rx="5.5" ry="3" fill="#ff8ea4" opacity="0.32" />
                  <path d="M -4,-296 Q 4,-299 11.5,-296.5" fill="none" stroke="#11151c" stroke-width="2.1" stroke-linecap="round" />
                  <path d="M 25.5,-296.5 Q 32,-298.8 38,-296.5" fill="none" stroke="#11151c" stroke-width="2.0" stroke-linecap="round" />
                  <path d="M 11,-270.5 Q 18,-264.5 25,-270.5" fill="none" stroke="#b8643b" stroke-width="2.3" stroke-linecap="round" />
                  <ellipse class="elara-mouth-talk" cx="18" cy="-268.2" rx="4.2" ry="3.2" fill="#b84a42" style="display:none" />
                </g>

                <!-- Worried expression while tied to the Sakura tree! -->
                <g class="elara-worried-expr">
                  <path d="M -5,-294 Q 4,-297 12,-299.5" fill="none" stroke="#11151c" stroke-width="2.2" stroke-linecap="round" />
                  <path d="M 24,-299.5 Q 31,-297 38,-294" fill="none" stroke="#11151c" stroke-width="2.1" stroke-linecap="round" />
                  <path d="M 13,-268.5 Q 18,-272.5 23,-268.5" fill="none" stroke="#a65232" stroke-width="2.2" stroke-linecap="round" />
                  <ellipse class="elara-mouth-talk-worried" cx="18" cy="-268.0" rx="4.0" ry="3.3" fill="#a8433c" style="display:none" />
                </g>

                <!-- Glowing Cyan Almond Eyes -->
                <g class="elara-eye-l">
                  <path d="M -4.5,-286.0 Q 4.0,-293.0 12.8,-286.4 Q 4.2,-280.0 -4.5,-286.0 Z" fill="#ffffff" />
                  <g clip-path="url(#elara-left-eye-clip)">
                    <circle cx="4.8" cy="-286.0" r="5.3" fill="#48e5f5" />
                    <circle cx="6.2" cy="-287.4" r="1.7" fill="#ffffff" opacity="0.88" />
                  </g>
                  <path d="M -8.0,-288.4 L -4.2,-286.2 Q 4.0,-293.8 13.4,-286.5" fill="none" stroke="#11151c" stroke-width="2.5" stroke-linecap="round" />
                </g>
                <g class="elara-eye-r">
                  <path d="M 24.2,-286.4 Q 31.2,-292.8 37.8,-286.8 Q 31.0,-280.5 24.2,-286.4 Z" fill="#ffffff" />
                  <g clip-path="url(#elara-right-eye-clip)">
                    <circle cx="31.4" cy="-286.4" r="4.7" fill="#48e5f5" />
                    <circle cx="32.6" cy="-287.6" r="1.5" fill="#ffffff" opacity="0.88" />
                  </g>
                  <path d="M 23.6,-286.5 Q 31.2,-293.6 38.2,-287.0 L 41.6,-289.2" fill="none" stroke="#11151c" stroke-width="2.4" stroke-linecap="round" />
                </g>

                <!-- Sleek Black Front Bangs & Side Strands -->
                <path d="M -34,-299 C -35,-326 -14,-338 10,-335 C 33,-332 46,-316 43,-294 C 39,-300 34,-308 30,-314 C 25,-305 15,-300 4,-298 C 9,-303 15,-308 19,-313 C 8,-305 -4,-301 -17,-300 Z" fill="#10151c" />
                <path d="M -19,-302 L -10,-301 C -11,-282 -10,-266 -7,-253 C -15,-261 -19,-276 -19,-302 Z" fill="#10151c" />
                <path d="M 38,-302 L 44,-300 C 44,-280 41,-263 34,-251 C 36,-265 38,-282 38,-302 Z" fill="#10151c" />
              </g>

              <!-- Front Arm -->
              <g class="elara-arm-f">
                <path d="M -25,-248 Q -36,-247 -42,-237 L -50,-192 L -28,-190 L -22,-226 Z" fill="#efe8d5" />
                <g class="elara-elbow-f">
                  <path d="M -47,-156 L -32,-153 Q -27,-141 -28,-129 Q -29,-124 -32,-125 Q -34,-126 -34,-133 Q -35,-120 -39,-118 Q -42,-118 -42,-126 Q -43,-116 -47,-116 Q -50,-117 -49,-126 Q -52,-120 -54,-122 Q -56,-125 -53,-136 Q -52,-147 -47,-156 Z" fill="#f2a874" />
                  <path d="M -50,-195 L -28,-195 L -24,-152 Q -42,-150 -57,-159 Z" fill="#efe8d5" />
                </g>
              </g>

              <!-- THICK BRAIDED HEMP ROPES ("Kaba") BINDING ELARA TIGHTLY TO THE REALISTIC SAKURA TRUNK! -->
              <g class="elara-ropes" stroke-linecap="round" stroke-linejoin="round">
                <!-- Upper Chest / Arms Binding Coils wrapping tightly back into the trunk (-x) -->
                <path d="M -92,-224 Q -24,-216 36,-222" fill="none" stroke="#362211" stroke-width="15" />
                <path d="M -92,-224 Q -24,-216 36,-222" fill="none" stroke="#c49a5c" stroke-width="10" />
                <path d="M -88,-226 Q -24,-219 34,-224" fill="none" stroke="#e5c88e" stroke-width="3.2" stroke-dasharray="9 7" />

                <path d="M -94,-206 Q -22,-197 37,-205" fill="none" stroke="#362211" stroke-width="15" />
                <path d="M -94,-206 Q -22,-197 37,-205" fill="none" stroke="#b88d50" stroke-width="10" />
                <path d="M -90,-208 Q -22,-200 35,-207" fill="none" stroke="#e2c388" stroke-width="3.2" stroke-dasharray="9 7" />

                <!-- Diagonal Cross-Rope Lock over Corset & Waist -->
                <path d="M -92,-214 Q -18,-192 34,-182" fill="none" stroke="#362211" stroke-width="14" />
                <path d="M -92,-214 Q -18,-192 34,-182" fill="none" stroke="#c79e60" stroke-width="9.5" />
                <path d="M -88,-216 Q -18,-195 32,-184" fill="none" stroke="#ead098" stroke-width="3" stroke-dasharray="8 6" />

                <path d="M -94,-180 Q -20,-172 34,-178" fill="none" stroke="#362211" stroke-width="15" />
                <path d="M -94,-180 Q -20,-172 34,-178" fill="none" stroke="#b88c4e" stroke-width="10" />
                <path d="M -90,-182 Q -20,-175 32,-180" fill="none" stroke="#e3c58a" stroke-width="3.2" stroke-dasharray="9 7" />

                <!-- Tight Side Rope Knot & Hanging Hemp Tail -->
                <ellipse cx="28" cy="-182" rx="12" ry="9" fill="#b3884c" stroke="#362211" stroke-width="3.2" />
                <path d="M 28,-174 Q 36,-152 24,-138" fill="none" stroke="#362211" stroke-width="10" />
                <path d="M 28,-174 Q 36,-152 24,-138" fill="none" stroke="#c49b5d" stroke-width="6" />
              </g>
            </g>

            <!-- Lower Ankle Binding Rope (separate from torso sway so legs stay pinned to trunk!) -->
            <g class="elara-ankle-ropes" stroke-linecap="round">
              <path d="M -88,-44 Q -28,-38 28,-42" fill="none" stroke="#362211" stroke-width="14" />
              <path d="M -88,-44 Q -28,-38 28,-42" fill="none" stroke="#bd9254" stroke-width="9" />
              <path d="M -84,-46 Q -28,-41 26,-44" fill="none" stroke="#e4c68c" stroke-width="3" stroke-dasharray="8 6" />
            </g>
          </g>
        </g>
      `;

      this.svgHost.appendChild(wrap);
      this.dom = {
        wrap,
        scale: wrap.querySelector('.elara-scale'),
        body: wrap.querySelector('.elara-body'),
        torso: wrap.querySelector('.elara-torso'),
        skirt: wrap.querySelector('.elara-skirt'),
        bow: wrap.querySelector('.elara-bow'),
        head: wrap.querySelector('.elara-head'),
        ponytail: wrap.querySelector('.elara-ponytail'),
        armF: wrap.querySelector('.elara-arm-f'),
        elbowF: wrap.querySelector('.elara-elbow-f'),
        armB: wrap.querySelector('.elara-arm-b'),
        elbowB: wrap.querySelector('.elara-elbow-b'),
        legF: wrap.querySelector('.elara-leg-f'),
        kneeF: wrap.querySelector('.elara-knee-f'),
        legB: wrap.querySelector('.elara-leg-b'),
        kneeB: wrap.querySelector('.elara-knee-b'),
        eyeL: wrap.querySelector('.elara-eye-l'),
        eyeR: wrap.querySelector('.elara-eye-r'),
        worried: wrap.querySelector('.elara-worried-expr'),
        happy: wrap.querySelector('.elara-happy-expr'),
        mouthTalk: wrap.querySelector('.elara-mouth-talk'),
        mouthTalkWorried: wrap.querySelector('.elara-mouth-talk-worried'),
        ropes: wrap.querySelector('.elara-ropes'),
        ankleRopes: wrap.querySelector('.elara-ankle-ropes')
      };
    }

    isNearRescue(player) {
      if (!player || this.state !== 'tied') return false;
      const px = player.x + player.w * 0.5;
      const feetY = player.y + player.h;
      return Math.abs(px - this.elaraX) < 120 && feetY < -520 && this.bandits && this.bandits.getAliveCount() === 0;
    }

    isCuttingRopes() {
      return this.state === 'cutting';
    }

    isDialogueActive() {
      const lines = this.activeLines || REUNION_LINES;
      return this.dialogueIdx >= 0 && this.dialogueIdx < lines.length;
    }

    /**
     * Post-Boss Finale: Moves Mira (Elara) to the Evening Sakura Pagoda Courtyard below
     * so she eagerly waits for Kael to descend from the Pagoda roof and runs up to greet him!
     */
    activatePagodaCourtyardReunion() {
      this.state = 'rescued';
      this.dialogueCompleted = true;
      this.courtyardMode = true;
      this.courtyardArrived = false;
      this.courtyardReunionDone = false;
      this.courtyardRunning = false;
      this.customGroundY = null;
      this.elaraX = PAGODA_COURTYARD_WAIT_X - 180;
      this.elaraTargetX = PAGODA_COURTYARD_WAIT_X;
      this.facing = 1;
      this.visualFacing = 1;
      this.dialogueIdx = -1;
      this.activeLines = PAGODA_REUNION_LINES;
      this.rescueBannerTimer = 0;
      this._dlgLastIdx = -1;
      this._dlgLastLen = -1;
      if (this.dom) {
        if (this.dom.ropes) this.dom.ropes.style.display = 'none';
        if (this.dom.ankleRopes) this.dom.ankleRopes.style.display = 'none';
        if (this.dom.worried) this.dom.worried.style.display = 'none';
        if (this.dom.happy) this.dom.happy.style.display = 'inline';
        if (this.dom.mouthTalk) this.dom.mouthTalk.style.display = 'none';
        this.dom._vis = undefined;
      }
      this._syncDialogueDom();
    }

    resetCourtyardReunion() {
      if (!this.courtyardMode) return;
      this.courtyardMode = false;
      this.courtyardArrived = false;
      this.courtyardReunionDone = false;
      this.courtyardRunning = false;
      this.customGroundY = null;
      this.activeLines = REUNION_LINES;
      this.dialogueIdx = -1;
      this.elaraX = ELARA_TIED_X - 42;
      this.elaraTargetX = ELARA_TIED_X - 42;
      this.facing = -1;
      this.visualFacing = -1;
      this._dlgLastIdx = -1;
      this._dlgLastLen = -1;
      this._syncDialogueDom();
    }

    _spawnCourtyardJoyPetals() {
      const gy = this._getGroundY(this.elaraX);
      for (let i = 0; i < 36; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 140;
        this.rescuePetals.push({
          x: this.elaraX + (Math.random() - 0.5) * 64,
          y: gy - 44 - Math.random() * 72,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 85 - Math.random() * 65,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 6,
          r: 2.8 + Math.random() * 2.8,
          isGold: i % 3 === 0,
          life: 0,
          maxLife: 1.8 + Math.random() * 1.4
        });
      }
    }

    completeKeyCutscene() {
      this.pendingKeyCutscene = false;
      this.dialogueCompleted = true;
      this.dialogueIdx = -1;
      this.rescueBannerTimer = 7.5;
      this.dialogueAdvanceCooldown = 0.45;
      this._syncDialogueDom();
    }

    _setKaelTempKnife(player, show) {
      if (typeof document === 'undefined' || !player) return;
      if (player.weapon === 'dual-swords') return; // Already holding blades!
      const elR = document.getElementById('kael-sword-right');
      if (elR) {
        elR.style.display = show ? 'inline' : 'none';
        this.tempKnifeShown = !!show;
      }
    }

    _startKnifeCutRescue(player) {
      this.state = 'cutting';
      this.cutElapsed = 0;
      this.ropeCutTriggered = false;
      this.cutSlashTimer = 0;
      this.elaraTargetX = ELARA_TIED_X - 42;

      if (player) {
        player.vx = 0;
        player.facing = 1;
        player.visualFacing = 1;
        player.spinAngle = 0;
        player.yawAngle = 0;
        player.isGuarding = false;
        player.isCrouching = false;
        player.isDodging = false;
        this._setKaelTempKnife(player, true);
      }
      if (window.sakuraAudio) {
        window.sakuraAudio.playWeaponSwitch(true); // Crisp knife unsheathe!
      }
    }

    _executeRopeSliceBurst() {
      this.ropeCutTriggered = true;
      this.cutSlashTimer = 0.34;

      // Immediately release the ropes from Elara & the Sakura trunk on exact blade contact!
      if (this.dom) {
        if (this.dom.ropes) this.dom.ropes.style.display = 'none';
        if (this.dom.ankleRopes) this.dom.ankleRopes.style.display = 'none';
        if (this.dom.worried) this.dom.worried.style.display = 'none';
        if (this.dom.happy) this.dom.happy.style.display = 'inline';
      }

      const groundY = this._getGroundY(this.elaraX);
      // Spawn snapping cut hemp rope pieces flying off Elara!
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const spd = 115 + Math.random() * 155;
        this.snappedRopes.push({
          x: this.elaraX + (Math.random() - 0.5) * 22,
          y: groundY - 26 - Math.random() * 44,
          vx: Math.cos(ang) * spd - 25,
          vy: Math.sin(ang) * spd - 145,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 15,
          len: 12 + Math.random() * 10,
          settled: false
        });
      }

      // Gleaming steel knife-slice sparks right across the ropes!
      for (let s = 0; s < 14; s++) {
        const ang = -Math.PI * 0.65 + (s / 13) * Math.PI * 1.45 + (Math.random() - 0.5) * 0.2;
        const spd = 140 + Math.random() * 170;
        this.cutSparks.push({
          x: this.elaraX - 6 + (Math.random() - 0.5) * 16,
          y: groundY - 52 + (Math.random() - 0.5) * 20,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30,
          color: s % 2 === 0 ? '#ffffff' : '#9ef2ff',
          life: 0,
          maxLife: 0.28 + Math.random() * 0.14
        });
      }

      // Celebratory swirling Sakura blossom & golden sparkle shower!
      for (let i = 0; i < 48; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 160;
        this.rescuePetals.push({
          x: this.elaraX + (Math.random() - 0.5) * 56,
          y: groundY - 40 - Math.random() * 90,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 95 - Math.random() * 80,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 6,
          r: 2.8 + Math.random() * 3.0,
          isGold: i % 4 === 0,
          life: 0,
          maxLife: 1.8 + Math.random() * 1.4
        });
      }

      if (window.sakuraAudio) {
        if (typeof window.sakuraAudio.playPlayerSwing === 'function') {
          window.sakuraAudio.playPlayerSwing(true, 'heavy');
        }
        if (typeof window.sakuraAudio.playVictoryChime === 'function') {
          window.sakuraAudio.playVictoryChime();
        }
      }
    }

    /**
     * Drives Kael's 3-phase cinematic knife rope-cutting animation when rescuing Elara:
     * 1) Coil & raise knife (0..0.24s) -> 2) Swift diagonal rope slice (0.24..0.50s) -> 3) Relax & sheathe (0.50..0.88s)!
     */
    applyKaelPose(player, dt) {
      if (this.state !== 'cutting' || !player || !player.pose) return false;
      const t = this.cutElapsed;
      const smooth = (a, b, x) => {
        const u = clamp((x - a) / Math.max(0.001, b - a), 0, 1);
        return u * u * (3 - 2 * u);
      };
      const p = {
        bobY: 0, torsoLean: 0, headTilt: 0, secondary: 0, katanaAngle: 0,
        fHip: -10, fKnee: 16, bHip: 12, bKnee: 14,
        fShoulder: 0, fElbow: -18, bShoulder: 0, bElbow: -18
      };

      if (t < 0.24) {
        // Phase 1: Step forward & draw gleaming blade high ready to slice the ropes!
        const w = smooth(0, 0.24, t);
        p.bobY = 6 * w;
        p.torsoLean = 12 * w;
        p.headTilt = -4 * w;
        p.fHip = -18 * w; p.fKnee = 28 * w;
        p.bHip = 18 * w; p.bKnee = 22 * w;
        p.fShoulder = -118 * w; p.fElbow = -66 * w;
        p.bShoulder = 24 * w; p.bElbow = -44 * w;
        p.secondary = -14 * w;
        p.katanaAngle = 14 * w;
      } else if (t < 0.52) {
        // Phase 2: Crisp swift diagonal knife slash cutting cleanly through the hemp ropes!
        const s = smooth(0.24, 0.40, t);
        p.bobY = lerp(6, 12, s);
        p.torsoLean = lerp(12, 26, s);
        p.headTilt = lerp(-4, 6, s);
        p.fHip = lerp(-18, -28, s); p.fKnee = lerp(28, 42, s);
        p.bHip = lerp(18, 28, s); p.bKnee = lerp(22, 26, s);
        p.fShoulder = lerp(-118, -18, s);
        p.fElbow = lerp(-66, -6, s);
        p.bShoulder = lerp(24, 48, s);
        p.bElbow = -36;
        p.secondary = lerp(-14, -34, s);
        p.katanaAngle = lerp(14, -10, s);
      } else {
        // Phase 3: Gentle follow-through & lower knife into relieved protective stance!
        const r = smooth(0.52, this.cutDuration, t);
        p.bobY = lerp(12, 0, r);
        p.torsoLean = lerp(26, 2, r);
        p.headTilt = lerp(6, 0, r);
        p.fHip = lerp(-28, -4, r); p.fKnee = lerp(42, 8, r);
        p.bHip = lerp(28, 6, r); p.bKnee = lerp(26, 8, r);
        p.fShoulder = lerp(-18, 0, r);
        p.fElbow = lerp(-6, -16, r);
        p.bShoulder = lerp(48, 0, r);
        p.bElbow = lerp(-36, -16, r);
        p.secondary = lerp(-34, 0, r);
        p.katanaAngle = lerp(-10, 0, r);
      }

      const blend = Math.min(1, dt * 36);
      for (const k in player.pose) player.pose[k] = lerp(player.pose[k], p[k], blend);
      return true;
    }

    update(dt, player, keys, time) {
      if (!player) return;
      const px = player.x + player.w * 0.5;
      const feetY = player.y + player.h;
      const dist = Math.abs(px - this.elaraX);
      const onHighland = feetY < -520 && px > 17500;
      const aliveBandits = this.bandits ? this.bandits.getAliveCount() : 0;
      this.lastPlayerFeetY = feetY;

      this.nearPlayer = this.courtyardMode
        ? (feetY >= -920 && feetY <= -620 && dist < 138)
        : (onHighland && dist < 130);
      this.canRescueNow = !this.courtyardMode && this.state === 'tied' && this.nearPlayer && aliveBandits === 0;

      if (this.dialogueAdvanceCooldown > 0) {
        this.dialogueAdvanceCooldown = Math.max(0, this.dialogueAdvanceCooldown - dt);
      }
      if (this.cutSlashTimer > 0) {
        this.cutSlashTimer = Math.max(0, this.cutSlashTimer - dt);
      }

      // 1. Trigger Kael's Knife Rope-Cut Rescue when pressing E right next to Elara after all bandits fall!
      if (this.canRescueNow && keys.interact) {
        this._startKnifeCutRescue(player);
      }

      // 2. Cinematic Kael Knife Rope-Cut Sequence -> Freed Joyful Elara + Reunion Dialogue
      if (this.state === 'cutting') {
        this.cutElapsed += dt;
        // Smoothly align Kael directly in front of Elara's ropes so his knife visually slices right through them!
        const idealKaelX = (this.elaraX - 54) - player.w * 0.5;
        player.x = lerp(player.x, idealKaelX, Math.min(1, dt * 12));
        player.vx = 0;
        player.facing = 1;
        player.visualFacing = 1;
        player.angryTimer = 0;

        if (!this.ropeCutTriggered && this.cutElapsed >= 0.34) {
          this._executeRopeSliceBurst();
        }
        if (this.ropeCutTriggered) {
          this.elaraX = lerp(this.elaraX, this.elaraTargetX, Math.min(1, dt * 3.8));
        }

        if (this.cutElapsed >= this.cutDuration) {
          this._setKaelTempKnife(player, false);
          this.state = 'rescued';
          this.rescueBannerTimer = 7.5;
          this.dialogueIdx = -1;
          this.pendingKeyCutscene = true;
          this.dialogueAdvanceCooldown = 0.45;
          this._syncDialogueDom();
        }
      } else if (this.state === 'rescued') {
        const lines = this.activeLines || REUNION_LINES;
        const interactEdge = !!(keys.interact && !this.prevInteractDown);
        if (this.rescueBannerTimer > 0) this.rescueBannerTimer = Math.max(0, this.rescueBannerTimer - dt);

        if (this.courtyardMode) {
          const kaelOnGround = feetY >= -905 && px > 25600;
          const kaelSpd = Math.abs(player.vx || 0);
          if (!kaelOnGround) {
            // Walk smoothly up to the Pagoda courtyard entrance & wait looking up for Kael!
            this._stepLocomotion(dt, this.elaraTargetX, 250, this.elaraTargetX + 120, 6);
          } else if (!this.courtyardArrived) {
            // Kael descended from the Pagoda! Mira runs joyfully up to greet him, then waits for [E] to talk!
            const stopSide = px >= this.elaraX ? -1 : 1;
            const meetX = clamp(px + stopSide * 86, 26450, 28120);
            this._stepLocomotion(dt, meetX, 340, px, 12);
            if (!this.courtyardRunning && Math.abs(meetX - this.elaraX) <= 16) {
              this.courtyardArrived = true;
              this._spawnCourtyardJoyPetals();
              if (window.sakuraAudio && typeof window.sakuraAudio.playVictoryChime === 'function') {
                window.sakuraAudio.playVictoryChime();
              }
            }
          } else if (this.courtyardReunionDone && !this.isDialogueActive()) {
            // Reunion complete! Mira always trails BEHIND Kael whether moving left or right (Kael always leads!)
            const kaelDir = kaelSpd > 12 ? (player.vx >= 0 ? 1 : -1) : (player.facing || 1);
            const miraAheadOfKael = kaelSpd > 18 && (this.elaraX - px) * kaelDir > 12;
            const followX = miraAheadOfKael
              ? this.elaraX
              : clamp(px - kaelDir * 88, 26520, 29685);
            const followSpd = clamp(Math.max(330, kaelSpd + 40), 330, 420);
            this._stepLocomotion(dt, followX, followSpd, px, 12);
          } else {
            this._stepTurnPhysics(dt);
            this.vx = lerp(this.vx, 0, Math.min(1, dt * 14));
            if (Math.abs(this.vx) < 4) this.vx = 0;
            this.courtyardRunning = false;
            if (Math.abs(px - this.elaraX) > 14) {
              this._setFacing(px >= this.elaraX ? 1 : -1);
            }
          }
        } else {
          this._stepTurnPhysics(dt);
          this.vx = 0;
          this.courtyardRunning = false;
          this.elaraX = lerp(this.elaraX, this.elaraTargetX, Math.min(1, dt * 4.5));
          if (Math.abs(px - this.elaraX) > 14) {
            this._setFacing(px <= this.elaraX + 10 ? -1 : 1);
          }
        }

        if (this.dialogueIdx >= 0 && this.dialogueIdx < lines.length) {
          const line = lines[this.dialogueIdx];
          const fullLen = line.text.length;
          const typing = this.dialogueShownChars < fullLen;
          if (typing) {
            this.dialogueShownChars = Math.min(fullLen, this.dialogueShownChars + dt * 42);
            this.dialogueIdleTimer = 0;
          } else {
            this.dialogueIdleTimer += dt;
          }

          // Keep Kael calmly facing Elara while they talk!
          player.vx *= Math.exp(-dt * 14);
          player.facing = this.elaraX >= px ? 1 : -1;
          player.visualFacing = player.facing;

          const pressedAdvance = this.dialogueAdvanceCooldown <= 0 && (interactEdge || keys.jumpPressed || keys.fightPressed);
          if (pressedAdvance) {
            this._advanceDialogue();
          } else if (!typing && this.dialogueIdleTimer >= 7.5) {
            this.dialogueIdx++;
            this.dialogueShownChars = 0;
            this.dialogueIdleTimer = 0;
            if (this.dialogueIdx >= lines.length) {
              if (this.courtyardMode) {
                this.courtyardReunionDone = true;
                this.rescueBannerTimer = 8.0;
              } else {
                this.dialogueCompleted = true;
              }
            }
            if (window.sakuraAudio) window.sakuraAudio.playUiClick(true);
          }
          this._syncDialogueDom();
        } else if (this.nearPlayer && interactEdge && this.dialogueAdvanceCooldown <= 0) {
          if (this.courtyardMode) {
            // Replay the Pagoda Courtyard Reunion dialogue anytime by pressing E near Mira!
            this.activeLines = PAGODA_REUNION_LINES;
            this.dialogueIdx = 0;
            this.dialogueShownChars = 0;
            this.dialogueIdleTimer = 0;
            this.dialogueAdvanceCooldown = 0.45;
            this._dlgLastIdx = -1;
            this._dlgLastLen = -1;
            this._syncDialogueDom();
          } else {
            // Replay the multi-angle Stolen Chaos Cave Key cutscene anytime by pressing E near Mira!
            this.pendingKeyCutscene = true;
            this.dialogueAdvanceCooldown = 0.45;
          }
          if (window.sakuraAudio) window.sakuraAudio.playUiClick(true);
        }
      }
      this.prevInteractDown = !!keys.interact;

      // 3. Natural Eye Blinking
      const bl = this.blink;
      if (bl.closing) {
        bl.progress += dt * 11;
        if (bl.progress >= 2) { bl.closing = false; bl.progress = 0; bl.eyeScaleY = 1; bl.timer = 2.0 + Math.random() * 3.0; }
        else bl.eyeScaleY = Math.max(0.08, Math.abs(1 - bl.progress));
      } else {
        bl.timer -= dt;
        if (bl.timer <= 0) { bl.closing = true; bl.progress = 0; }
      }

      // 4. Expressive Skeletal Animation (Worried Struggling when Tied vs Joyful Freed Wave!)
      const p = this.pose;
      if (this.state === 'tied' || (this.state === 'cutting' && !this.ropeCutTriggered)) {
        const tugCycle = Math.sin(time * 1.45);
        const tug = tugCycle > 0.65 ? Math.sin((tugCycle - 0.65) * 28) : 0;
        const breath = Math.sin(time * 2.8);
        p.bobY = lerp(p.bobY, breath * 1.8, Math.min(1, dt * 10));
        p.torsoLean = lerp(p.torsoLean, -3.5 + tug * 4.5, Math.min(1, dt * 14));
        p.headTilt = lerp(p.headTilt, 4 + Math.sin(time * 1.6) * 3.5 + tug * 5, Math.min(1, dt * 12));
        p.ponytail = lerp(p.ponytail, Math.sin(time * 2.3) * 7 + tug * 10, Math.min(1, dt * 12));
        p.skirtSway = lerp(p.skirtSway, Math.sin(time * 2.1) * 2.5, Math.min(1, dt * 10));
        p.bowSway = lerp(p.bowSway, Math.sin(time * 2.6) * 4.0, Math.min(1, dt * 10));
        // Both arms pinned tightly inward/behind her torso inside the braided hemp ropes!
        p.fShoulder = lerp(p.fShoulder, 16 + tug * 4, Math.min(1, dt * 14));
        p.fElbow = lerp(p.fElbow, 22, Math.min(1, dt * 14));
        p.bShoulder = lerp(p.bShoulder, 24 - tug * 4, Math.min(1, dt * 14));
        p.bElbow = lerp(p.bElbow, 26, Math.min(1, dt * 14));
      } else if (this.courtyardRunning || Math.abs(this.vx) > 12) {
        // Lively articulated running/walking stride with bending knees & natural follow-through!
        this._applyWalkRunPose(dt, clamp(Math.abs(this.vx) / 145, 0.25, 1));
      } else {
        const breath = Math.sin(time * 2.4);
        const lines = this.activeLines || REUNION_LINES;
        const curLine = this.isDialogueActive() ? lines[this.dialogueIdx] : null;
        const elaraTalking = !!(curLine && curLine.kind === 'elara' && this.dialogueShownChars < curLine.text.length);
        const talkNod = elaraTalking ? Math.sin(time * 8.4) * 3.0 : 0;
        const waitingBelowPagoda = this.courtyardMode && !this.courtyardArrived && this.lastPlayerFeetY < -905;
        const waving = waitingBelowPagoda || (this.courtyardMode && this.courtyardArrived && !this.courtyardReunionDone && !this.isDialogueActive()) || this.rescueBannerTimer > 4.2 || (this.dialogueIdx === 0);
        const wave = waving ? Math.sin(time * 7.8) * 14 : 0;
        p.bobY = lerp(p.bobY, breath * 2.2 - (waving ? Math.abs(Math.sin(time * 3.9)) * 2.8 : 0), Math.min(1, dt * 10));
        p.torsoLean = lerp(p.torsoLean, waitingBelowPagoda ? -4 : (2 + breath * 1.4), Math.min(1, dt * 10));
        p.headTilt = lerp(p.headTilt, waitingBelowPagoda ? (-16 + Math.sin(time * 2.2) * 2.5) : (-2 + Math.sin(time * 1.9) * 2.4 + talkNod), Math.min(1, dt * 12));
        p.ponytail = lerp(p.ponytail, Math.sin(time * 2.6) * 8 + talkNod * 1.4, Math.min(1, dt * 10));
        p.skirtSway = lerp(p.skirtSway, Math.sin(time * 2.2) * 3.2, Math.min(1, dt * 10));
        p.bowSway = lerp(p.bowSway, Math.sin(time * 2.9) * 4.5, Math.min(1, dt * 10));
        p.legF = lerp(p.legF || 0, 0, Math.min(1, dt * 14));
        p.kneeF = lerp(p.kneeF || 0, 0, Math.min(1, dt * 14));
        p.legB = lerp(p.legB || 0, 0, Math.min(1, dt * 14));
        p.kneeB = lerp(p.kneeB || 0, 0, Math.min(1, dt * 14));
        // Joyful relieved hand wave when waiting below Pagoda or greeting Kael!
        p.fShoulder = lerp(p.fShoulder, waving ? (-104 + wave * 0.4) : (elaraTalking ? -24 : -4), Math.min(1, dt * 10));
        p.fElbow = lerp(p.fElbow, waving ? (-46 + wave) : (elaraTalking ? -44 + Math.sin(time * 6.5) * 6 : -12), Math.min(1, dt * 10));
        p.bShoulder = lerp(p.bShoulder, 6 + breath * 2, Math.min(1, dt * 10));
        p.bElbow = lerp(p.bElbow, -10, Math.min(1, dt * 10));

        // Animate Elara's mouth gently opening/closing while she speaks her dialogue lines!
        if (this.dom && this.dom.mouthTalk) {
          const mouthOpen = elaraTalking && Math.sin(time * 22) > -0.15;
          this.dom.mouthTalk.style.display = mouthOpen ? 'inline' : 'none';
        }
      }

      // 5. Update Snapped Rope Pieces & Celebratory Petals
      for (let i = 0; i < this.snappedRopes.length; i++) {
        const sr = this.snappedRopes[i];
        if (sr.settled) continue;
        sr.vy += 880 * dt;
        sr.x += sr.vx * dt;
        sr.y += sr.vy * dt;
        sr.rot += sr.vrot * dt;
        const gy = this._getGroundY(sr.x);
        if (sr.y >= gy - 2) {
          sr.y = gy - 2;
          sr.vx = 0;
          sr.vy = 0;
          sr.vrot = 0;
          sr.settled = true;
        }
      }
      for (let i = this.cutSparks.length - 1; i >= 0; i--) {
        const sp = this.cutSparks[i];
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 420 * dt;
        if (sp.life >= sp.maxLife) this.cutSparks.splice(i, 1);
      }
      for (let i = this.rescuePetals.length - 1; i >= 0; i--) {
        const pt = this.rescuePetals[i];
        pt.life += dt;
        pt.vy += 65 * dt;
        pt.vx *= Math.exp(-dt * 0.8);
        pt.x += (pt.vx + Math.sin(time * 3.5 + i) * 28) * dt;
        pt.y += pt.vy * dt;
        pt.rot += pt.vrot * dt;
        if (pt.life >= pt.maxLife) this.rescuePetals.splice(i, 1);
      }
    }

    /**
     * Renders the compact, ultra-realistic Ancient Sakura Rescue Tree right behind Elara & Kael
     * (1 single pre-baked drawImage for the realistic gnarled trunk + compact sunlit blossom crown +
     * zero per-frame gradient allocations = buttery 60 FPS!).
     */
    renderBack(ctx, camX, camY, logicalW, logicalH, time) {
      // Ground contact shadow beneath Mira when she's waiting/running in the Pagoda Courtyard!
      if (this.courtyardMode) {
        const msx = this.elaraX - camX;
        const msy = this._getGroundY(this.elaraX) + 7 - camY;
        if (msx > -120 && msx < logicalW + 120 && msy > -80 && msy < logicalH + 80) {
          ctx.save();
          ctx.fillStyle = 'rgba(18, 12, 26, 0.40)';
          ctx.beginPath();
          ctx.ellipse(msx, msy, 22, 5.2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      const tx = this.treeX - camX;
      if (tx < -340 || tx > logicalW + 340) return;
      const baseY = this._getGroundY(this.treeX) - camY + 5;
      if (baseY < -120 || baseY - 360 > logicalH + 120) return;

      ctx.save();

      // 1. Soft Diagonal Sanctuary Sunbeam (solid low-alpha polygon = ZERO per-frame gradient allocation!)
      const beamAlpha = 0.065 + 0.02 * Math.sin(time * 1.4);
      ctx.fillStyle = `rgba(255, 224, 232, ${beamAlpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(tx - 155, baseY - 340);
      ctx.lineTo(tx - 35, baseY - 340);
      ctx.lineTo(tx + 72, baseY + 8);
      ctx.lineTo(tx - 86, baseY + 8);
      ctx.closePath();
      ctx.fill();

      // 2. Ground contact shadow beneath the Sakura Rescue Tree
      ctx.fillStyle = 'rgba(18, 24, 42, 0.34)';
      ctx.beginPath();
      ctx.ellipse(tx - 4, baseY + 3, 98, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3. Pre-Baked Ultra-Realistic Botanical Cherry-Bark Trunk, Buttress Roots & Spreading Limbs!
      const ts = this.trunkSprite;
      ctx.drawImage(ts.canvas, Math.round(tx - ts.ax), Math.round(baseY - ts.ay));

      // 4. Heavy Coiled Hemp Ropes ("Kaba") hugging the realistic trunk curve while Elara is tied!
      if (this.state === 'tied' || (this.state === 'cutting' && !this.ropeCutTriggered)) {
        const ropeHeights = [62, 54, 46, 13];
        ctx.lineCap = 'round';
        for (let r = 0; r < ropeHeights.length; r++) {
          const ry = baseY - ropeHeights[r];
          const rw = r === 3 ? 28 : 22;
          ctx.strokeStyle = '#362211';
          ctx.lineWidth = 6.0;
          ctx.beginPath();
          ctx.moveTo(tx - rw, ry);
          ctx.quadraticCurveTo(tx + 4, ry + 4.5, tx + rw + 4, ry - 1);
          ctx.stroke();
          ctx.strokeStyle = r % 2 === 0 ? '#c49a5c' : '#b38649';
          ctx.lineWidth = 3.6;
          ctx.stroke();
        }
        // Tight hemp knot anchored on the right side of the trunk
        ctx.fillStyle = '#bd9254';
        ctx.strokeStyle = '#362211';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.ellipse(tx + 25, baseY - 52, 5.5, 4.2, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      // 5. Compact, Natural Sunlit Sakura Blossom Crown swaying gently in the mountain breeze!
      const puffs = [
        { dx: -102, dy: -212, idx: 1, ph: 0.4 },
        { dx: 106, dy: -206, idx: 2, ph: 1.7 },
        { dx: -34, dy: -252, idx: 0, ph: 2.9 },
        { dx: 48, dy: -244, idx: 0, ph: 4.1 },
        { dx: 6, dy: -194, idx: 3, ph: 5.2 }
      ];
      for (let i = 0; i < puffs.length; i++) {
        const pf = puffs[i];
        const sp = this.canopySprites[pf.idx];
        const sw = Math.sin(time * 1.4 + pf.ph) * 3.4;
        ctx.drawImage(sp, Math.round(tx + pf.dx - sp.width * 0.5 + sw), Math.round(baseY + pf.dy - sp.height * 0.5));
      }

      // 6. Delicate Weeping Sakura Blossom Tendrils & Warm Paper Lanterns framing the tree!
      for (let i = 0; i < 5; i++) {
        const vx = tx - 98 + i * 49;
        const vy = baseY - 190 + (i % 2) * 12;
        const len = 42 + (i % 3) * 16;
        const sw = Math.sin(time * 1.9 + i * 1.1) * 5.5;
        ctx.strokeStyle = 'rgba(196, 114, 148, 0.72)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        ctx.quadraticCurveTo(vx + sw * 0.5, vy + len * 0.5, vx + sw, vy + len);
        ctx.stroke();
        for (let k = 1; k <= 3; k++) {
          const u = k / 3.4;
          ctx.fillStyle = k % 2 === 0 ? '#ffe4f0' : '#ffbad6';
          ctx.beginPath(); ctx.arc(vx + sw * u, vy + len * u, 3.0, 0, Math.PI * 2); ctx.fill();
        }
      }

      if (this.bastion && typeof this.bastion._drawJapaneseLantern === 'function') {
        this.bastion._drawJapaneseLantern(ctx, tx - 90, baseY - 178, time, 0.5, 0.92, true);
        this.bastion._drawJapaneseLantern(ctx, tx + 92, baseY - 174, time, 2.2, 0.92, false);
      }

      // 7. Fallen Cut Rope Segments resting on the grass after Elara is rescued!
      for (let i = 0; i < this.snappedRopes.length; i++) {
        const sr = this.snappedRopes[i];
        const sx = sr.x - camX;
        const sy = sr.y - camY;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(sr.rot);
        ctx.strokeStyle = '#362211';
        ctx.lineWidth = 5.0;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-sr.len * 0.5, 0); ctx.lineTo(sr.len * 0.5, 0); ctx.stroke();
        ctx.strokeStyle = '#c49a5c';
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }

    syncSVG(camX, camY, logicalW, logicalH) {
      if (!this.dom) return;
      const sx = this.elaraX - camX;
      const sy = this._getGroundY(this.elaraX) + 7 - camY;
      const visible = sx > -160 && sx < logicalW + 160 && sy > -140 && sy < logicalH + 160;
      if (!visible) {
        if (this.dom._vis !== false) { this.dom._vis = false; this.dom.wrap.style.display = 'none'; }
        return;
      }
      if (this.dom._vis !== true) { this.dom._vis = true; this.dom.wrap.style.display = 'inline'; }

      const d = this.dom;
      const p = this.pose;
      const faceSign = (this.facing || 1) >= 0 ? 1 : -1;
      const turnSkew = this.turnTimer > 0 ? -(this.turnTimer / 0.14) * 7.5 : 0;
      const q2 = (v) => Math.round(v * 2) * 0.5;
      const skewTf = Math.abs(turnSkew) > 0.25 ? ` skewX(${q2(turnSkew)})` : '';
      this._setTf('wrap', d.wrap, `translate(${Math.round(sx)}, ${Math.round(sy)})`);
      this._setTf(
        'scale',
        d.scale,
        `scale(${(faceSign * ELARA_SCALE * (this.squashX || 1)).toFixed(3)}, ${(ELARA_SCALE * (this.squashY || 1)).toFixed(3)})${skewTf}`
      );
      this._setTf('body', d.body, `translate(0, ${q2(p.bobY)})`);
      this._setTf('torso', d.torso, `rotate(${q2(p.torsoLean)}, 0, -178)`);
      this._setTf('skirt', d.skirt, `rotate(${q2(p.skirtSway)}, 0, -178)`);
      this._setTf('bow', d.bow, `rotate(${q2(p.bowSway)}, 11, -173)`);
      this._setTf('head', d.head, `rotate(${q2(p.headTilt)}, 0, -256)`);
      this._setTf('ponytail', d.ponytail, `rotate(${q2(p.ponytail)}, -18, -333)`);
      this._setTf('armF', d.armF, `rotate(${q2(p.fShoulder)}, -26, -242)`);
      this._setTf('elbowF', d.elbowF, `rotate(${q2(p.fElbow)}, -37, -194)`);
      // Keep back shoulder locked smoothly to torsoLean rotation around (0, -178) so sleeve NEVER detaches!
      const leanRad = (p.torsoLean * Math.PI) / 180;
      const bShDx = q2(24 * (Math.cos(leanRad) - 1) - (-238 + 178) * Math.sin(leanRad));
      const bShDy = q2(24 * Math.sin(leanRad) + (-238 + 178) * (Math.cos(leanRad) - 1));
      this._setTf('armB', d.armB, `translate(${bShDx}, ${bShDy}) rotate(${q2(p.bShoulder + p.torsoLean * 0.45)}, 24, -238)`);
      this._setTf('elbowB', d.elbowB, `rotate(${q2(p.bElbow)}, 34, -194)`);
      if (d.legF) this._setTf('legF', d.legF, `rotate(${q2(p.legF || 0)}, -14, -132)`);
      if (d.kneeF) this._setTf('kneeF', d.kneeF, `rotate(${q2(p.kneeF || 0)}, -14, -60)`);
      if (d.legB) this._setTf('legB', d.legB, `rotate(${q2(p.legB || 0)}, 14, -132)`);
      if (d.kneeB) this._setTf('kneeB', d.kneeB, `rotate(${q2(p.kneeB || 0)}, 14, -60)`);
      const eyeTf = `translate(0, -286.2) scale(1, ${this.blink.eyeScaleY.toFixed(2)}) translate(0, 286.2)`;
      this._setTf('eyeL', d.eyeL, eyeTf);
      this._setTf('eyeR', d.eyeR, eyeTf);
    }

    /**
     * Renders foreground rescue petals, interactive "[E] Rescue Elara" prompt,
     * off-screen directional rescue beacon once bandits are defeated, and reunion dialogue!
     */
    renderFrontFX(fgCtx, camX, camY, logicalW, logicalH, time) {
      // 0. Gleaming Silver-Cyan Anime Knife Slash Arc cutting right across Elara's ropes!
      if (this.cutSlashTimer > 0 || this.cutSparks.length > 0) {
        fgCtx.save();
        fgCtx.translate(0, -camY);
        if (this.cutSlashTimer > 0) {
          const u = 1 - clamp(this.cutSlashTimer / 0.34, 0, 1);
          const a = Math.sin(u * Math.PI);
          const cx = this.elaraX - 6 - camX;
          const cy = this._getGroundY(this.elaraX) - 52;
          fgCtx.save();
          fgCtx.globalAlpha = a;
          fgCtx.strokeStyle = '#9ef2ff';
          fgCtx.lineWidth = 7 * (1 - u * 0.45);
          fgCtx.lineCap = 'round';
          fgCtx.beginPath();
          fgCtx.arc(cx - 24, cy + 4, 48, -1.05, 0.72);
          fgCtx.stroke();
          fgCtx.strokeStyle = '#ffffff';
          fgCtx.lineWidth = 3.2 * (1 - u * 0.4);
          fgCtx.beginPath();
          fgCtx.arc(cx - 22, cy + 4, 46, -0.92, 0.58);
          fgCtx.stroke();
          fgCtx.restore();
        }
        for (let i = 0; i < this.cutSparks.length; i++) {
          const sp = this.cutSparks[i];
          const a = clamp(1 - sp.life / sp.maxLife, 0, 1);
          fgCtx.globalAlpha = a;
          fgCtx.fillStyle = sp.color;
          fgCtx.beginPath(); fgCtx.arc(sp.x - camX, sp.y, 2.8, 0, Math.PI * 2); fgCtx.fill();
        }
        fgCtx.restore();
      }

      // 1. Celebratory swirling Sakura petals & golden sparkles (world-space)
      if (this.rescuePetals.length > 0) {
        fgCtx.save();
        fgCtx.translate(0, -camY);
        for (let i = 0; i < this.rescuePetals.length; i++) {
          const pt = this.rescuePetals[i];
          const sx = pt.x - camX;
          if (sx < -40 || sx > logicalW + 40) continue;
          const a = clamp(1 - pt.life / pt.maxLife, 0, 1);
          fgCtx.save();
          fgCtx.globalAlpha = a;
          fgCtx.translate(sx, pt.y);
          fgCtx.rotate(pt.rot);
          if (pt.isGold) {
            fgCtx.fillStyle = '#ffe588';
            fgCtx.beginPath(); fgCtx.arc(0, 0, pt.r * 0.8, 0, Math.PI * 2); fgCtx.fill();
          } else {
            fgCtx.fillStyle = i % 2 === 0 ? '#ffe8f2' : '#ff9ec4';
            fgCtx.beginPath(); fgCtx.ellipse(0, 0, pt.r * 1.25, pt.r * 0.62, 0, 0, Math.PI * 2); fgCtx.fill();
          }
          fgCtx.restore();
        }
        fgCtx.restore();
      }

      const sx = this.elaraX - camX;
      const sy = this._getGroundY(this.elaraX) - camY;
      const aliveBandits = this.bandits ? this.bandits.getAliveCount() : 0;

      // 2. World-Space Prompt Floating Above Elara
      if (this.state === 'tied' && sx > -60 && sx < logicalW + 60 && sy > 40 && sy < logicalH + 80) {
        const bob = Math.sin(time * 3.6) * 4;
        const py = sy - 118 + bob;
        if (this.canRescueNow) {
          // Crisp Glowing "[E]" Rescue Key Badge + "Cut Ropes & Rescue Elara"!
          fgCtx.save();
          const pulse = 0.85 + 0.15 * Math.sin(time * 5.2);
          fgCtx.fillStyle = 'rgba(18, 16, 28, 0.92)';
          fgCtx.strokeStyle = `rgba(255, 206, 228, ${pulse.toFixed(2)})`;
          fgCtx.lineWidth = 2.0;
          fgCtx.beginPath(); fgCtx.roundRect(sx - 84, py - 16, 168, 32, 16); fgCtx.fill(); fgCtx.stroke();
          // Keycap badge for [E]
          fgCtx.fillStyle = '#ff9ec4';
          fgCtx.beginPath(); fgCtx.roundRect(sx - 74, py - 10, 22, 20, 6); fgCtx.fill();
          fgCtx.fillStyle = '#181420';
          fgCtx.font = '900 12px -apple-system, BlinkMacSystemFont, sans-serif';
          fgCtx.textAlign = 'center';
          fgCtx.textBaseline = 'middle';
          fgCtx.fillText('E', sx - 63, py + 0.5);
          fgCtx.fillStyle = '#fff0f7';
          fgCtx.font = '800 12px -apple-system, BlinkMacSystemFont, sans-serif';
          fgCtx.textAlign = 'left';
          fgCtx.fillText('RESCUE MIRA', sx - 44, py + 0.5);
          fgCtx.restore();
        } else if (this.nearPlayer && aliveBandits > 0) {
          // Clear reminder while enemies are still alive!
          fgCtx.save();
          fgCtx.fillStyle = 'rgba(26, 14, 20, 0.90)';
          fgCtx.strokeStyle = 'rgba(255, 122, 134, 0.78)';
          fgCtx.lineWidth = 1.6;
          fgCtx.beginPath(); fgCtx.roundRect(sx - 114, py - 15, 228, 30, 15); fgCtx.fill(); fgCtx.stroke();
          fgCtx.fillStyle = '#ffd4d8';
          fgCtx.font = '800 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
          fgCtx.textAlign = 'center';
          fgCtx.textBaseline = 'middle';
          fgCtx.fillText(`DEFEAT ALL BANDITS FIRST (${aliveBandits} LEFT)`, sx, py);
          fgCtx.restore();
        } else if (aliveBandits === 0) {
          // Subtle floating heart/sakura marker above Elara so you spot her immediately!
          fgCtx.save();
          fgCtx.fillStyle = 'rgba(20, 18, 30, 0.82)';
          fgCtx.strokeStyle = 'rgba(255, 194, 222, 0.85)';
          fgCtx.lineWidth = 1.5;
          fgCtx.beginPath(); fgCtx.roundRect(sx - 56, py - 13, 112, 26, 13); fgCtx.fill(); fgCtx.stroke();
          fgCtx.fillStyle = '#ffcae2';
          fgCtx.font = '800 11px -apple-system, BlinkMacSystemFont, sans-serif';
          fgCtx.textAlign = 'center';
          fgCtx.textBaseline = 'middle';
          fgCtx.fillText('MIRA • FREE HER!', sx, py);
          fgCtx.restore();
        }
      }

      // 3. Screen-Space Off-Screen Beacon ("RESCUE ELARA ->") once all Bandits are defeated!
      if (this.state === 'tied' && this.bandits && this.bandits.ambushTriggered && aliveBandits === 0 && sx > logicalW - 40) {
        const pulse = 0.75 + 0.25 * Math.sin(time * 4.5);
        fgCtx.save();
        fgCtx.globalAlpha = pulse;
        fgCtx.fillStyle = 'rgba(22, 16, 30, 0.88)';
        fgCtx.strokeStyle = '#ffafd2';
        fgCtx.lineWidth = 1.8;
        fgCtx.beginPath(); fgCtx.roundRect(logicalW - 196, 62, 176, 32, 16); fgCtx.fill(); fgCtx.stroke();
        fgCtx.fillStyle = '#ffe6f2';
        fgCtx.font = '800 12px -apple-system, BlinkMacSystemFont, sans-serif';
        fgCtx.textAlign = 'center';
        fgCtx.textBaseline = 'middle';
        fgCtx.fillText('RESCUE MIRA  →', logicalW - 108, 78);
        fgCtx.restore();
      }

      if (this.state === 'rescued' && !this.courtyardMode && this.dialogueCompleted && camX < 21050) {
        const pulse = 0.78 + 0.22 * Math.sin(time * 4.2);
        fgCtx.save();
        fgCtx.globalAlpha = pulse;
        fgCtx.fillStyle = 'rgba(34, 14, 24, 0.92)';
        fgCtx.strokeStyle = '#ff9c7a';
        fgCtx.lineWidth = 1.8;
        fgCtx.beginPath(); fgCtx.roundRect(logicalW - 234, 144, 218, 32, 16); fgCtx.fill(); fgCtx.stroke();
        fgCtx.fillStyle = '#ffe2cc';
        fgCtx.font = '800 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
        fgCtx.textAlign = 'center';
        fgCtx.textBaseline = 'middle';
        fgCtx.fillText('CHASE GANG LEADER  →', logicalW - 125, 160);
        fgCtx.restore();
      }

      // 3B. Post-Boss Pagoda Descent & Courtyard Reunion Beacons!
      if (this.courtyardMode && !this.courtyardReunionDone && !this.isDialogueActive()) {
        const pulse = 0.80 + 0.20 * Math.sin(time * 4.6);
        if (this.lastPlayerFeetY < -905) {
          // Kael is still up on the Pagoda roof/stories -> clean bottom-center downward guidance pill!
          const bx = logicalW * 0.5;
          const by = logicalH - 68 + Math.sin(time * 4.2) * 3.5;
          fgCtx.save();
          fgCtx.globalAlpha = pulse;
          fgCtx.fillStyle = 'rgba(20, 14, 30, 0.92)';
          fgCtx.strokeStyle = '#ffb8d8';
          fgCtx.lineWidth = 1.8;
          fgCtx.beginPath(); fgCtx.roundRect(bx - 186, by - 18, 372, 36, 18); fgCtx.fill(); fgCtx.stroke();
          fgCtx.fillStyle = '#ffeaf4';
          fgCtx.font = '800 12.5px -apple-system, BlinkMacSystemFont, sans-serif';
          fgCtx.textAlign = 'center';
          fgCtx.textBaseline = 'middle';
          fgCtx.fillText('↓  GO DOWN PAGODA  •  MIRA & KIKI ARE WAITING', bx, by);
          fgCtx.restore();
        } else if (sx < 40 || sx > logicalW - 40) {
          // Kael landed on the courtyard ground, point straight toward Mira!
          const onLeft = sx < 40;
          const bx = onLeft ? 20 : logicalW - 216;
          fgCtx.save();
          fgCtx.globalAlpha = pulse;
          fgCtx.fillStyle = 'rgba(20, 14, 30, 0.90)';
          fgCtx.strokeStyle = '#ffafd2';
          fgCtx.lineWidth = 1.8;
          fgCtx.beginPath(); fgCtx.roundRect(bx, 118, 196, 32, 16); fgCtx.fill(); fgCtx.stroke();
          fgCtx.fillStyle = '#ffe8f4';
          fgCtx.font = '800 12px -apple-system, BlinkMacSystemFont, sans-serif';
          fgCtx.textAlign = 'center';
          fgCtx.textBaseline = 'middle';
          fgCtx.fillText(onLeft ? '←  MIRA IS WAITING' : 'MIRA IS WAITING  →', bx + 98, 134);
          fgCtx.restore();
        }
      }

      // 3C. Post-Reunion Eastward Beacon leading Kael & Mira straight to the Moonlit Waterwheel Mill-House!
      if (this.courtyardMode && this.courtyardReunionDone && !this.isDialogueActive() && camX < 28320) {
        const pulse = 0.80 + 0.20 * Math.sin(time * 4.4);
        fgCtx.save();
        fgCtx.globalAlpha = pulse;
        fgCtx.fillStyle = 'rgba(14, 24, 44, 0.92)';
        fgCtx.strokeStyle = '#9ee8ff';
        fgCtx.lineWidth = 1.8;
        fgCtx.beginPath(); fgCtx.roundRect(logicalW - 266, 144, 250, 34, 17); fgCtx.fill(); fgCtx.stroke();
        fgCtx.fillStyle = '#e8f8ff';
        fgCtx.font = '800 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
        fgCtx.textAlign = 'center';
        fgCtx.textBaseline = 'middle';
        fgCtx.fillText('MOONLIT WATERMILL CLIFF  →', logicalW - 141, 161);
        fgCtx.restore();
      }

      // 4. Celebratory Banner at safe upper-center (never cropped on wide viewports!)
      if (this.state === 'rescued' && this.rescueBannerTimer > 0) {
        const a = clamp(this.rescueBannerTimer / 0.8, 0, 1);
        fgCtx.save();
        fgCtx.globalAlpha = a;
        const bx = logicalW * 0.5;
        const isCh1Done = this.courtyardMode && this.courtyardReunionDone;
        const bw = isCh1Done ? 460 : 330;
        fgCtx.fillStyle = 'rgba(20, 16, 32, 0.90)';
        fgCtx.strokeStyle = isCh1Done ? 'rgba(158, 232, 255, 0.92)' : 'rgba(255, 198, 224, 0.90)';
        fgCtx.lineWidth = 2;
        fgCtx.beginPath(); fgCtx.roundRect(bx - bw * 0.5, 110, bw, 42, 21); fgCtx.fill(); fgCtx.stroke();
        fgCtx.fillStyle = isCh1Done ? '#dff7ff' : '#ffe8f4';
        fgCtx.font = '900 14.5px -apple-system, BlinkMacSystemFont, sans-serif';
        fgCtx.textAlign = 'center';
        fgCtx.textBaseline = 'middle';
        fgCtx.fillText(isCh1Done ? 'MIRA REUNITED • HEAD EAST TO WATERMILL CLIFF →' : 'MIRA RESCUED', bx, 131);
        fgCtx.restore();
      }

      // 5. "[E] Talk to Mira" prompt (shown when waiting for courtyard reunion or back at rescue tree — hidden once walking east to Moonlit Cliff!)
      if (this.state === 'rescued' && !this.isDialogueActive() && !(this.courtyardMode && this.courtyardReunionDone) && this.nearPlayer && sx > -60 && sx < logicalW + 60) {
        const py = sy - 118 + Math.sin(time * 3.0) * 3;
        fgCtx.save();
        fgCtx.fillStyle = 'rgba(18, 16, 28, 0.88)';
        fgCtx.strokeStyle = 'rgba(255, 198, 224, 0.82)';
        fgCtx.lineWidth = 1.6;
        fgCtx.beginPath(); fgCtx.roundRect(sx - 72, py - 14, 144, 28, 14); fgCtx.fill(); fgCtx.stroke();
        fgCtx.fillStyle = '#ff9ec4';
        fgCtx.beginPath(); fgCtx.roundRect(sx - 63, py - 9, 20, 18, 5); fgCtx.fill();
        fgCtx.fillStyle = '#181420';
        fgCtx.font = '900 11px -apple-system, BlinkMacSystemFont, sans-serif';
        fgCtx.textAlign = 'center';
        fgCtx.textBaseline = 'middle';
        fgCtx.fillText('E', sx - 53, py + 0.5);
        fgCtx.fillStyle = '#fff0f7';
        fgCtx.font = '800 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
        fgCtx.textAlign = 'left';
        fgCtx.fillText('TALK TO MIRA', sx - 37, py + 0.5);
        fgCtx.restore();
      }
    }
  }

  window.SakuraElaraRescue = SakuraElaraRescue;
})();
