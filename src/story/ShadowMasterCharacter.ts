/**
 * ============================================================================
 * MYTHSBORN — ULTRA-REALISTIC MYSTERIOUS FACELESS SHADOW MASTER ("THE STRANGER")
 * ============================================================================
 * Cinema-grade articulated Dark Shogun / Abyssal Ronin character developed
 * separately for the Chapter 1 Post-Credits Stinger & Chapter 2.
 *
 * Realism & Design Pillars:
 * - Face 100% hidden in impenetrable shadow beneath a low-tilted weathered
 *   woven-lacquer *Roningasa* conical war-hat, tattered silk brim-veil, deep
 *   cowled *Zukin* hood & high *Nodowa* armored throat-guard. Only two faint
 *   cold violet-crimson eye glints shimmer deep inside the shadow cavity.
 * - Multi-fold rain-soaked drapery cloth physics (sculpted shadow troughs +
 *   wet specular ridge folds, asymmetric *Jinbaori* war-mantle with gold trim).
 * - Forged dark-iron *Kozane* laminar samurai armor (*Sode* pauldrons, *Dō*
 *   cuirass, *Kusazuri* tassets, *Kote* vambraces & *Suneate* greaves) laced
 *   with fine crimson-plum *Odoshi* silk cords and dual-lit by warm *Kagaribi*
 *   firelight + cold storm moonlight/lightning!
 */

export interface ShadowMasterRenderParams {
  x: number;
  y: number;
  scale?: number;
  /** -1 = facing left (looking down at kneeling Kurogane), +1 = facing right */
  facing?: 1 | -1;
  time: number;
  /** 0..1 intensity of dramatic storm lightning rim flash */
  lightningFlash?: number;
  /** 0..1 intensity of warm flickering firelight on front-facing side */
  fireGlow?: number;
  /** True while delivering dialogue (raises gesturing hand & intensifies hidden eye glint) */
  isSpeaking?: boolean;
  /** 0..1 smooth speaking gesture weight */
  speakBlend?: number;
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

export class ShadowMasterCharacter {
  private auraSprite: HTMLCanvasElement | null = null;
  private warmBounceSprite: HTMLCanvasElement | null = null;

  private ensureSprites(): void {
    if (this.auraSprite || typeof document === 'undefined') return;
    const mk = (c0: string, c1: string, c2: string): HTMLCanvasElement => {
      const c = document.createElement('canvas');
      c.width = 180;
      c.height = 180;
      const g = c.getContext('2d');
      if (g) {
        const rg = g.createRadialGradient(90, 90, 6, 90, 90, 88);
        rg.addColorStop(0.0, c0);
        rg.addColorStop(0.45, c1);
        rg.addColorStop(1.0, c2);
        g.fillStyle = rg;
        g.fillRect(0, 0, 180, 180);
      }
      return c;
    };
    this.auraSprite = mk('rgba(168, 56, 244, 0.44)', 'rgba(84, 18, 138, 0.18)', 'rgba(16, 4, 30, 0)');
    this.warmBounceSprite = mk('rgba(255, 152, 68, 0.36)', 'rgba(220, 86, 32, 0.14)', 'rgba(120, 32, 12, 0)');
  }

  public render(ctx: CanvasRenderingContext2D, params: ShadowMasterRenderParams): void {
    this.ensureSprites();

    const {
      x,
      y,
      scale = 1.0,
      facing = -1,
      time: t,
      lightningFlash = 0,
      fireGlow = 0.72,
      isSpeaking = false,
      speakBlend = isSpeaking ? 1 : 0,
    } = params;

    const breath = Math.sin(t * 2.05) * 1.8;
    const wind1 = Math.sin(t * 6.2) * 17 + Math.sin(t * 11.4) * 5;
    const wind2 = Math.cos(t * 7.6 + 0.8) * 20;
    const rimA = clamp(0.28 + lightningFlash * 0.66, 0, 0.96);
    const warmA = clamp(fireGlow * 0.56, 0, 0.72);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing * scale, scale);

    // 1. Atmospheric Depth Aura, Grounded Soft AO Shadow & Swirling Wet Void Mist
    if (this.auraSprite) {
      ctx.save();
      ctx.globalAlpha = 0.26 + lightningFlash * 0.46 + speakBlend * 0.18;
      ctx.drawImage(this.auraSprite, -155, -260, 310, 310);
      ctx.restore();
    }
    const footShadow = ctx.createRadialGradient(-4, 4, 6, -4, 4, 62);
    footShadow.addColorStop(0.0, 'rgba(2, 3, 8, 0.90)');
    footShadow.addColorStop(0.58, 'rgba(4, 5, 12, 0.55)');
    footShadow.addColorStop(1.0, 'rgba(4, 5, 12, 0)');
    ctx.fillStyle = footShadow;
    ctx.beginPath();
    ctx.ellipse(-4, 4, 62, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle dark abyssal mist tendrils drifting off his rain-soaked hem into the storm wind
    ctx.save();
    for (let m = 0; m < 5; m++) {
      const cyc = (t * 0.52 + m * 0.2) % 1;
      const mx = -16 - cyc * (68 + m * 14);
      const my = -6 - cyc * 46 + Math.sin(t * 3.8 + m * 2.1) * 9;
      const mr = 14 + cyc * 26;
      const mg = ctx.createRadialGradient(mx, my, 2, mx, my, mr);
      mg.addColorStop(0, `rgba(104, 34, 162, ${((1 - cyc) * (0.20 + speakBlend * 0.16)).toFixed(3)})`);
      mg.addColorStop(1, 'rgba(14, 5, 28, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. SCULPTED MULTI-FOLD RAIN-SOAKED ABYSSAL STORM CLOAK (With Real 3D Drapery Shadow Troughs & Specular Ridges!)
    // Rear deep shadow layer of cloak whipping behind him (-X)
    const cloakOuterG = ctx.createLinearGradient(-136, -148, 18, 8);
    cloakOuterG.addColorStop(0.0, '#07060f');
    cloakOuterG.addColorStop(0.35, '#121022');
    cloakOuterG.addColorStop(0.68, '#1a152e');
    cloakOuterG.addColorStop(1.0, '#0a0814');
    ctx.fillStyle = cloakOuterG;
    ctx.beginPath();
    ctx.moveTo(-24, -146 + breath);
    ctx.bezierCurveTo(-62, -118, -98 - wind1 * 0.72, -56, -134 - wind1 * 1.25, -2 + wind2 * 0.28);
    ctx.lineTo(-114 - wind1 * 1.05, 8 + wind2 * 0.22);
    ctx.lineTo(-100 - wind1 * 0.92, -6 + wind2 * 0.16);
    ctx.lineTo(-82 - wind1 * 0.74, 10 + wind2 * 0.1);
    ctx.lineTo(-64 - wind1 * 0.54, -3);
    ctx.lineTo(-42 - wind1 * 0.3, 8);
    ctx.lineTo(14, -2);
    ctx.closePath();
    ctx.fill();

    // Sculpted 3D Cloth Drapery Fold Creases (alternating deep occluded fold shadows & wet sheen ridges!)
    ctx.save();
    for (let f = 0; f < 4; f++) {
      const fxEnd = -46 - f * 20 - wind1 * (0.45 + f * 0.2);
      const fyEnd = 5 - (f % 2) * 5 + wind2 * (0.06 * f);
      // Dark shadowed fold trough
      ctx.strokeStyle = 'rgba(3, 2, 8, 0.76)';
      ctx.lineWidth = 4.2 - f * 0.5;
      ctx.beginPath();
      ctx.moveTo(-18 - f * 3, -136 + breath);
      ctx.bezierCurveTo(-36 - f * 8, -92, fxEnd + 18, -42, fxEnd, fyEnd);
      ctx.stroke();
      // Wet rain-slick specular highlight tracing the raised fabric crest right beside each trough
      ctx.strokeStyle = `rgba(176, 168, 228, ${(0.10 + rimA * 0.22).toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-20 - f * 3, -137 + breath);
      ctx.bezierCurveTo(-39 - f * 8, -93, fxEnd + 15, -43, fxEnd - 2, fyEnd - 2);
      ctx.stroke();
    }
    ctx.restore();

    // Rich dark crimson-plum inner velvet cloak lining glimpsed inside the wind-lifted rear hem
    const liningG = ctx.createLinearGradient(-84, -76, -16, 6);
    liningG.addColorStop(0.0, 'rgba(38, 8, 24, 0.92)');
    liningG.addColorStop(0.55, 'rgba(84, 16, 46, 0.84)');
    liningG.addColorStop(1.0, 'rgba(136, 38, 48, 0.65)');
    ctx.fillStyle = liningG;
    ctx.beginPath();
    ctx.moveTo(-26, -82 + breath);
    ctx.quadraticCurveTo(-66 - wind1 * 0.65, -34, -92 - wind1 * 0.92, 4);
    ctx.lineTo(-42 - wind1 * 0.35, 6);
    ctx.quadraticCurveTo(-28, -32, -16, -74 + breath);
    ctx.closePath();
    ctx.fill();

    // Crisp cold silver-violet storm rim-light catching the billowing rear cloak contour
    ctx.strokeStyle = `rgba(202, 184, 255, ${(rimA * 0.78).toFixed(2)})`;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-24, -146 + breath);
    ctx.bezierCurveTo(-62, -118, -98 - wind1 * 0.72, -56, -134 - wind1 * 1.25, -2 + wind2 * 0.28);
    ctx.stroke();

    // Flowing tattered dark silk shoulder streamers whipping horizontally in the rainstorm
    for (const [ry, wMult, alpha] of [
      [-140, 1.0, 0.88],
      [-132, 0.78, 0.68],
    ] as const) {
      ctx.strokeStyle = `rgba(34, 16, 48, ${alpha})`;
      ctx.lineWidth = 3.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-18, ry + breath);
      ctx.bezierCurveTo(-56, ry + 6 + wind1 * 0.32 * wMult, -94, ry + 22 - wind2 * 0.38 * wMult, -138 - wind1 * wMult, ry + 40 + wind2 * 0.52);
      ctx.stroke();
    }

    // 3. HYPER-DETAILED CURSED *ŌDACHI* (GREAT KATANA) SLUNG ACROSS HIS HIP!
    ctx.save();
    ctx.translate(6, -78 + breath * 0.6);
    ctx.rotate(-0.34);
    // Lacquered black-obsidian scabbard (*Saya*) with specular lacquer reflection strip
    const sayaG = ctx.createLinearGradient(-122, -4, 34, 4);
    sayaG.addColorStop(0.0, '#07070d');
    sayaG.addColorStop(0.45, '#1d192c');
    sayaG.addColorStop(1.0, '#0e0c18');
    ctx.fillStyle = sayaG;
    ctx.beginPath();
    ctx.moveTo(-124, -2.5);
    ctx.quadraticCurveTo(-42, -5.8, 22, -3.5);
    ctx.lineTo(22, 4.5);
    ctx.quadraticCurveTo(-42, 2.2, -124, 4.2);
    ctx.closePath();
    ctx.fill();
    // Wet silver lacquer highlight running along the upper spine of the scabbard
    ctx.strokeStyle = `rgba(196, 212, 248, ${(0.24 + rimA * 0.36).toFixed(2)})`;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-120, -2.2);
    ctx.quadraticCurveTo(-42, -5.2, 20, -3.2);
    ctx.stroke();
    // Ornate tarnished-gold *Kojiri* end-cap, *Kurikata* cord loop & faintly pulsing cursed violet seal runes
    ctx.fillStyle = '#a48244';
    ctx.fillRect(-124, -2.6, 11, 6.8);
    ctx.fillStyle = `rgba(222, 128, 255, ${(0.38 + Math.sin(t * 4.2) * 0.18 + speakBlend * 0.36).toFixed(2)})`;
    for (let rk = -94; rk <= -14; rk += 15) {
      ctx.fillRect(rk, -1.1, 4.5, 2.0);
    }
    // Swaying crimson *Sageo* scabbard silk cord hanging off the scabbard knot
    ctx.strokeStyle = '#6e162e';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-18, 4);
    ctx.quadraticCurveTo(-34 - wind1 * 0.25, 24, -46 - wind1 * 0.45, 36);
    ctx.stroke();
    // Engraved dragon-ring *Tsuba* handguard + diamond-wrapped silk *Tsuka* hilt protruding forward (+X)
    ctx.fillStyle = '#bc944c';
    ctx.beginPath();
    ctx.ellipse(23, 0.5, 3.8, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#151020';
    ctx.fillRect(26, -3.8, 34, 8.6);
    ctx.strokeStyle = '#7e2452';
    ctx.lineWidth = 1.6;
    for (let hx = 29; hx <= 55; hx += 6) {
      ctx.beginPath();
      ctx.moveTo(hx, -3.6);
      ctx.lineTo(hx + 3.5, 4.4);
      ctx.stroke();
    }
    // Gilded pommel cap (*Kashira*) catching warm firelight
    ctx.fillStyle = '#c89e52';
    ctx.fillRect(58, -3.8, 4, 8.6);
    ctx.restore();

    // 4. ARMORED WAR-BOOTS (*TABI* + FORGED IRON *SUNEATE* SHIN-GREAVES) & PLEATED *HAKAMA* TROUSERS
    for (const [lx, isFront] of [
      [-16, false],
      [15, true],
    ] as const) {
      // Wide flowing pleated dark charcoal *Hakama* trousers with vertical fold shadows
      const hakG = ctx.createLinearGradient(lx - 15, -76, lx + 15, -18);
      hakG.addColorStop(0.0, isFront ? '#1c182c' : '#100e1c');
      hakG.addColorStop(0.65, '#110e1d');
      hakG.addColorStop(1.0, '#07060e');
      ctx.fillStyle = hakG;
      ctx.beginPath();
      ctx.moveTo(lx - 14, -78);
      ctx.lineTo(lx + 14, -78);
      ctx.lineTo(lx + 17, -22);
      ctx.lineTo(lx - 16, -22);
      ctx.closePath();
      ctx.fill();
      // Crisp pleated trouser vertical crease lines
      ctx.strokeStyle = 'rgba(4, 3, 10, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(lx - 4, -74);
      ctx.lineTo(lx - 5, -24);
      ctx.moveTo(lx + 5, -74);
      ctx.lineTo(lx + 6, -24);
      ctx.stroke();

      // Forged segmented dark-iron *Suneate* shin-armor greaves with horizontal strap ties!
      const shinG = ctx.createLinearGradient(lx - 8, -32, lx + 9, -6);
      shinG.addColorStop(0.0, isFront ? '#1a1e2e' : '#0f121c');
      shinG.addColorStop(0.62, isFront ? '#2d3248' : '#171b2a');
      shinG.addColorStop(1.0, isFront ? '#4a3034' : '#121520');
      ctx.fillStyle = shinG;
      ctx.fillRect(lx - 7.5, -31, 15, 24);
      // Crimson shin-guard binding cords
      ctx.strokeStyle = '#6c182e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lx - 7.5, -25);
      ctx.lineTo(lx + 7.5, -25);
      ctx.moveTo(lx - 7.5, -14);
      ctx.lineTo(lx + 7.5, -14);
      ctx.stroke();
      // Grounded armored samurai war-boot (*Kogake*) planted firmly on the wet basalt stone
      ctx.fillStyle = '#090a10';
      ctx.beginPath();
      ctx.moveTo(lx - 8.5, -8);
      ctx.lineTo(lx + 9, -8);
      ctx.lineTo(lx + 19, -1);
      ctx.lineTo(lx + 17, 2.5);
      ctx.lineTo(lx - 9.5, 2.5);
      ctx.closePath();
      ctx.fill();
      if (isFront) {
        ctx.strokeStyle = `rgba(255, 162, 82, ${(warmA * 0.85).toFixed(2)})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(lx + 6, -30);
        ctx.lineTo(lx + 7, -8);
        ctx.lineTo(lx + 17, -1);
        ctx.stroke();
      }
    }

    // 5. FORGED *KOZANE* LAMINAR *KUSAZURI* TASSETS, *DŌ* CUIRASS & ASYMMETRIC *JINBAORI* WAR-MANTLE!
    // 3 Overlapping armored waist tasset panels with horizontal iron lames & silk *Odoshi* lacing
    for (const [tx, tw, isFront] of [
      [-25, 19, false],
      [-9, 23, true],
      [11, 17, true],
    ] as const) {
      const tG = ctx.createLinearGradient(tx, -82, tx + tw, -42);
      tG.addColorStop(0.0, isFront ? '#1c182c' : '#110f1d');
      tG.addColorStop(0.68, isFront ? '#2c243e' : '#181528');
      tG.addColorStop(1.0, isFront ? '#4c2c34' : '#1a162a');
      ctx.fillStyle = tG;
      ctx.beginPath();
      ctx.moveTo(tx, -82 + breath * 0.4);
      ctx.lineTo(tx + tw, -82 + breath * 0.4);
      ctx.lineTo(tx + tw + 3.5, -42 + breath * 0.2);
      ctx.lineTo(tx - 3.5, -42 + breath * 0.2);
      ctx.closePath();
      ctx.fill();
      // 4 Forged horizontal laminar plate seams + braided crimson *Odoshi* silk vertical laces
      ctx.strokeStyle = 'rgba(6, 5, 12, 0.78)';
      ctx.lineWidth = 1.2;
      for (const py of [-72, -62, -52]) {
        ctx.beginPath();
        ctx.moveTo(tx - 2, py + breath * 0.3);
        ctx.lineTo(tx + tw + 2, py + breath * 0.3);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(132, 28, 56, 0.65)';
      ctx.lineWidth = 1.0;
      for (let lx = tx + 4; lx < tx + tw - 2; lx += 5.5) {
        ctx.beginPath();
        ctx.moveTo(lx, -80 + breath * 0.4);
        ctx.lineTo(lx, -45 + breath * 0.2);
        ctx.stroke();
      }
      // Tarnished gold hem trim catching the warm brazier light
      ctx.fillStyle = isFront ? 'rgba(198, 152, 82, 0.56)' : 'rgba(136, 108, 62, 0.35)';
      ctx.fillRect(tx - 2.5, -44 + breath * 0.2, tw + 5, 2.2);
    }

    // Towering Broad Armored Torso — Forged *Dō* Cuirass Beneath a Heavy Layered *Jinbaori* War-Coat!
    const torsoG = ctx.createLinearGradient(-30, -150, 32, -76);
    torsoG.addColorStop(0.0, '#100e1c');
    torsoG.addColorStop(0.45, '#1e1930');
    torsoG.addColorStop(0.80, '#2d223c');
    torsoG.addColorStop(1.0, '#583034'); // Warm flickering firelight grazing his chest front!
    ctx.fillStyle = torsoG;
    ctx.beginPath();
    ctx.moveTo(-29, -148 + breath);
    ctx.lineTo(29, -148 + breath);
    ctx.lineTo(24, -78 + breath * 0.4);
    ctx.lineTo(-24, -78 + breath * 0.4);
    ctx.closePath();
    ctx.fill();

    // Forged Horizontal Cuirass Chest Plates peeking between the *Jinbaori* coat lapels
    ctx.strokeStyle = 'rgba(8, 6, 16, 0.72)';
    ctx.lineWidth = 1.4;
    for (const cy of [-132, -120, -108, -96]) {
      ctx.beginPath();
      ctx.moveTo(-12, cy + breath * 0.7);
      ctx.lineTo(14, cy + breath * 0.7);
      ctx.stroke();
    }
    // Ornate *Jinbaori* War-Coat Lapels with Tarnished-Gold Embroidered Trim & Shoulder Clasp Cord (*Haori-himo*)!
    ctx.strokeStyle = 'rgba(204, 162, 92, 0.55)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-8, -146 + breath);
    ctx.lineTo(-2, -82 + breath * 0.4);
    ctx.moveTo(10, -146 + breath);
    ctx.lineTo(18, -82 + breath * 0.4);
    ctx.stroke();
    // Braided gold-crimson chest clasp cord connecting the war-coat across his sternum
    ctx.strokeStyle = '#9e2640';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-4, -126 + breath * 0.8);
    ctx.quadraticCurveTo(6, -120 + breath * 0.8, 15, -126 + breath * 0.8);
    ctx.stroke();
    ctx.fillStyle = '#c89e52';
    ctx.beginPath();
    ctx.arc(5.5, -123 + breath * 0.8, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Heavy Braided Crimson-Plum *Obi* Waist Sash & Wind-Whipped Silk Tassel Cords
    const obiG = ctx.createLinearGradient(-25, -88, 25, -76);
    obiG.addColorStop(0, '#2a0a1c');
    obiG.addColorStop(0.55, '#5e1430');
    obiG.addColorStop(1, '#8c283a');
    ctx.fillStyle = obiG;
    ctx.fillRect(-24, -89 + breath * 0.4, 48, 13);
    ctx.strokeStyle = 'rgba(255, 186, 118, 0.35)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-24, -88 + breath * 0.4);
    ctx.lineTo(24, -88 + breath * 0.4);
    ctx.stroke();
    ctx.strokeStyle = '#6c1832';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(10, -78 + breath * 0.4);
    ctx.quadraticCurveTo(6 - wind1 * 0.35, -56, -8 - wind1 * 0.65, -34);
    ctx.moveTo(16, -78 + breath * 0.4);
    ctx.quadraticCurveTo(16 - wind1 * 0.25, -52, 2 - wind1 * 0.55, -30);
    ctx.stroke();

    // 6. FORGED 4-TIER CURVED *SODE* SAMURAI SHOULDER PAULDRONS (With Crimson *Odoshi* Lacing & Specular Rim!)
    const drawSodeShoulder = (sx: number, sy: number, dir: number, lit: boolean): void => {
      ctx.save();
      ctx.translate(sx, sy);
      for (let tier = 0; tier < 4; tier++) {
        const ty = tier * 8.6;
        const tw = 25 + tier * 2.4;
        const plateG = ctx.createLinearGradient(-tw * 0.5, ty, tw * 0.5, ty + 8);
        plateG.addColorStop(0.0, lit ? '#181628' : '#0d0b18');
        plateG.addColorStop(0.58, lit ? '#302846' : '#181428');
        plateG.addColorStop(1.0, lit ? '#683838' : '#26203a');
        ctx.fillStyle = plateG;
        ctx.beginPath();
        ctx.moveTo(-tw * 0.46, ty);
        ctx.quadraticCurveTo(dir * tw * 0.2, ty - 2.6, tw * 0.54, ty + 2);
        ctx.lineTo(tw * 0.60, ty + 9.2);
        ctx.quadraticCurveTo(dir * tw * 0.2, ty + 6.2, -tw * 0.44, ty + 8.2);
        ctx.closePath();
        ctx.fill();
        // Fine crimson silk *Odoshi* lacing stitches between lames
        ctx.strokeStyle = 'rgba(138, 28, 56, 0.72)';
        ctx.lineWidth = 1.0;
        for (const ox of [-tw * 0.2, 0, tw * 0.22]) {
          ctx.beginPath();
          ctx.moveTo(ox, ty + 2);
          ctx.lineTo(ox, ty + 7.5);
          ctx.stroke();
        }
        // Wet specular highlight catching warm brazier firelight (front) or cold storm lightning (back)!
        ctx.strokeStyle = lit
          ? `rgba(255, 174, 96, ${(warmA * 0.95).toFixed(2)})`
          : `rgba(204, 184, 255, ${(rimA * 0.65).toFixed(2)})`;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(-tw * 0.42, ty + 0.5);
        ctx.quadraticCurveTo(dir * tw * 0.2, ty - 2.2, tw * 0.50, ty + 2);
        ctx.stroke();
      }
      ctx.restore();
    };
    drawSodeShoulder(-23, -150 + breath, -1, false);

    // 7. ARTICULATED FRONT ARM WITH SEGMENTED ARMORED GAUNTLET (*KOTE*) GESTURING IMPERIOUSLY!
    ctx.save();
    ctx.translate(19, -138 + breath);
    const armLift = -0.18 - speakBlend * 0.48 + Math.sin(t * 2.4) * 0.035;
    ctx.rotate(armLift);
    const slG = ctx.createLinearGradient(0, -10, 46, 26);
    slG.addColorStop(0.0, '#161224');
    slG.addColorStop(0.65, '#281e3a');
    slG.addColorStop(1.0, '#4c2c34');
    ctx.fillStyle = slG;
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(36, 5);
    ctx.lineTo(35, 22);
    ctx.quadraticCurveTo(10, 34, -8, 17);
    ctx.closePath();
    ctx.fill();
    // Forged dark-iron *Kote* forearm bracer with gold cuff & articulated armored fingers!
    const bracerG = ctx.createLinearGradient(25, 5, 50, 17);
    bracerG.addColorStop(0, '#1c1d2e');
    bracerG.addColorStop(0.6, '#302c44');
    bracerG.addColorStop(1, '#583436');
    ctx.fillStyle = bracerG;
    ctx.beginPath();
    ctx.roundRect(26, 6, 23, 10.5, 3);
    ctx.fill();
    ctx.fillStyle = '#b48d46';
    ctx.fillRect(46, 6.2, 3, 10);
    // Articulated armored gauntlet hand + subtly splayed fingers
    ctx.fillStyle = '#181724';
    ctx.beginPath();
    ctx.ellipse(52, 11, 6.5, 4.8, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#242234';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    for (const [fy, fl, ang] of [
      [8.5, 9, -0.25],
      [10.5, 10.5, -0.05],
      [12.5, 9.5, 0.14],
    ]) {
      ctx.beginPath();
      ctx.moveTo(55, fy);
      ctx.lineTo(55 + Math.cos(ang) * fl, fy + Math.sin(ang) * fl);
      ctx.stroke();
    }
    // Warm orange firelight specular along the underside of the armored forearm & fingers
    ctx.strokeStyle = `rgba(255, 168, 88, ${(warmA * 0.95).toFixed(2)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(28, 16);
    ctx.lineTo(58, 15.5);
    ctx.stroke();
    // Swirling dark-violet arcane void wisp coiling around his fingertips when speaking!
    if (speakBlend > 0.05) {
      ctx.strokeStyle = `rgba(216, 126, 255, ${(speakBlend * 0.62).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      const wRot = t * 5.2;
      ctx.beginPath();
      ctx.arc(58, 11, 13, wRot, wRot + Math.PI * 1.3);
      ctx.stroke();
    }
    ctx.restore();

    drawSodeShoulder(20, -150 + breath, 1, true);

    // 8. 100% FACELESS HEAD — HIGH ARMORED *NODOWA* COLLAR + COWLED *ZUKIN* HOOD + REALISTIC WOVEN *RONINGASA* WAR-HAT!!
    // (ZERO facial features visible — completely veiled in impenetrable shadow beneath the wide tilted brim!)
    ctx.save();
    ctx.translate(2, -154 + breath);
    ctx.rotate(0.06 + speakBlend * 0.05 + Math.sin(t * 1.6) * 0.014);

    // High layered dark-iron *Nodowa* armored throat-guard + deep cowled *Zukin* hood covering lower face & neck
    const cowlG = ctx.createLinearGradient(-23, -24, 24, 12);
    cowlG.addColorStop(0.0, '#080712');
    cowlG.addColorStop(0.55, '#18142a');
    cowlG.addColorStop(1.0, '#3a2230');
    ctx.fillStyle = cowlG;
    ctx.beginPath();
    ctx.moveTo(-23, 11);
    ctx.quadraticCurveTo(-25, -14, -14, -26);
    ctx.lineTo(19, -24);
    ctx.quadraticCurveTo(25, -10, 21, 11);
    ctx.closePath();
    ctx.fill();
    // Tarnished gold trim along the high armored *Nodowa* collar rim
    ctx.strokeStyle = 'rgba(186, 146, 82, 0.45)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-18, -2);
    ctx.quadraticCurveTo(2, 4, 21, -4);
    ctx.stroke();

    // Impenetrable pitch-black shadow void beneath the low-tilted *Roningasa* brim (ZERO face visible!)
    ctx.fillStyle = '#020106';
    ctx.beginPath();
    ctx.ellipse(2, -16, 20, 14, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Faint tattered translucent black silk brim-veil strands hanging along the shadowed face opening!
    ctx.strokeStyle = 'rgba(14, 10, 24, 0.85)';
    ctx.lineWidth = 2.0;
    for (let v = -12; v <= 18; v += 6) {
      ctx.beginPath();
      ctx.moveTo(v, -22);
      ctx.quadraticCurveTo(v - wind1 * 0.08, -12, v - 3 - wind1 * 0.15, -4);
      ctx.stroke();
    }

    // ONLY two faint, chilling razor-thin violet-crimson eye glints barely piercing the pitch-black shadow!
    const glint = clamp(0.36 + Math.sin(t * 3.8) * 0.12 + speakBlend * 0.36 + lightningFlash * 0.46, 0, 1);
    for (const [ex, ey] of [
      [6, -15],
      [15, -14.5],
    ]) {
      const eg = ctx.createRadialGradient(ex, ey, 0.5, ex, ey, 8.5);
      eg.addColorStop(0.0, `rgba(255, 224, 248, ${(glint * 0.90).toFixed(2)})`);
      eg.addColorStop(0.38, `rgba(226, 38, 124, ${(glint * 0.62).toFixed(2)})`);
      eg.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ex, ey, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 242, 255, ${(glint * 0.95).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 2.7, 0.95, 0.12, 0, Math.PI * 2);
      ctx.fill();
    }

    // ULTRA-DETAILED LOW-TILTED WOVEN-LACQUER *RONINGASA* (CONICAL SAMURAI WAR-HAT) COMPLETELY SHIELDING HIS FACE!
    ctx.save();
    ctx.translate(0, -24);
    ctx.rotate(0.15);

    // Deep recessed shadowed under-brim bowl
    ctx.fillStyle = '#04030a';
    ctx.beginPath();
    ctx.ellipse(0, 5.5, 62, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sculpted Conical Rain-Soaked Woven Lacquer Dome (dual-lit: cold silver moonlight left, warm firelight front!)
    const hatG = ctx.createLinearGradient(-62, -28, 62, 10);
    hatG.addColorStop(0.0, '#0d1222');
    hatG.addColorStop(0.32, '#22283e');
    hatG.addColorStop(0.58, '#161426');
    hatG.addColorStop(0.84, '#261a2c');
    hatG.addColorStop(1.0, '#522c30'); // Warm flickering firelight grazing the front hat rim!
    ctx.fillStyle = hatG;
    ctx.beginPath();
    ctx.moveTo(-64, 4.5);
    ctx.quadraticCurveTo(-26, -19, 0, -33);
    ctx.quadraticCurveTo(26, -19, 64, 4.5);
    ctx.quadraticCurveTo(0, 13, -64, 4.5);
    ctx.closePath();
    ctx.fill();

    // Fine realistic concentric woven bamboo tiers + radial ribs across the lacquered hat dome!
    ctx.strokeStyle = 'rgba(6, 8, 16, 0.56)';
    ctx.lineWidth = 0.95;
    for (const f of [0.32, 0.58, 0.82]) {
      const hw = 62 * f;
      const hy = -32 + 36.5 * f;
      ctx.beginPath();
      ctx.moveTo(-hw, hy);
      ctx.quadraticCurveTo(0, hy + 6.5 * f, hw, hy);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(176, 198, 240, 0.16)';
    ctx.lineWidth = 0.85;
    for (let r = -6; r <= 6; r++) {
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.quadraticCurveTo(r * 5.0, -13, r * 10.2, 5.5);
      ctx.stroke();
    }
    // Wet rain-slick specular reflection streak glistening along the upper left cone slope!
    const wetHatG = ctx.createLinearGradient(-34, -18, -8, -4);
    wetHatG.addColorStop(0, `rgba(218, 232, 255, ${(0.18 + rimA * 0.34).toFixed(2)})`);
    wetHatG.addColorStop(1, 'rgba(180, 206, 248, 0)');
    ctx.fillStyle = wetHatG;
    ctx.beginPath();
    ctx.moveTo(-42, -4);
    ctx.quadraticCurveTo(-18, -20, -2, -31);
    ctx.lineTo(-10, -14);
    ctx.closePath();
    ctx.fill();

    // Engraved tarnished-gold metallic apex finial + dual-lit rim trim along the wide brim
    ctx.fillStyle = '#b4904c';
    ctx.beginPath();
    ctx.moveTo(-8, -27);
    ctx.lineTo(0, -35);
    ctx.lineTo(8, -27);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(222, 196, 255, ${(rimA * 0.84).toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-62, 3.8);
    ctx.quadraticCurveTo(-26, -19, 0, -33);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 174, 96, ${(warmA * 0.96).toFixed(2)})`;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(8, 8.2);
    ctx.quadraticCurveTo(38, 7.6, 63, 4.5);
    ctx.stroke();

    // Fine silver rainwater droplets dripping steadily off the wide tilted front hat brim!
    ctx.strokeStyle = 'rgba(206, 232, 255, 0.42)';
    ctx.lineWidth = 1.05;
    for (let d = 0; d < 4; d++) {
      const cyc = (t * 2.3 + d * 0.25) % 1;
      const dx = 24 + d * 11;
      const dy = 6 + cyc * 26;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(dx - 2.2, dy + 6.5);
      ctx.stroke();
    }
    ctx.restore(); // end hat
    ctx.restore(); // end head

    // Soft warm brazier bounce glow subtly kissing his front armor chestplate
    if (this.warmBounceSprite) {
      ctx.save();
      ctx.globalAlpha = warmA * 0.65;
      ctx.drawImage(this.warmBounceSprite, -18, -165, 120, 120);
      ctx.restore();
    }

    ctx.restore();
  }
}
