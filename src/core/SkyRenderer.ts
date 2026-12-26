import { BASE_GROUND_Y, EVENING_CLOUD_INSTANCES, LOGICAL_H, LOGICAL_W } from '@config/worldConfig';
import type { SakuraForestAtmosphereInstance } from '@/types/globals';
import { clamp } from '@utils/math';

/**
 * Pre-baked multi-time-of-day sky & horizon renderer.
 * Bakes Morning Sky, Sakura Evening Twilight, and Pagoda Boss Sunset canvases ONCE at startup
 * so per-frame sky rendering is a ~0.08ms raw blit.
 */
export class SkyRenderer {
  public readonly morningSkyCanvas: HTMLCanvasElement;
  public readonly eveningSkyCanvas: HTMLCanvasElement;
  public readonly bossRoofSkyCanvas: HTMLCanvasElement;
  public readonly nightSkyCanvas: HTMLCanvasElement;
  private eveningCloudSprite: HTMLCanvasElement | null = null;

  constructor() {
    this.morningSkyCanvas = this.bakeMorningSky();
    this.eveningSkyCanvas = this.bakeEveningSky(false);
    this.bossRoofSkyCanvas = this.bakeEveningSky(true);
    this.nightSkyCanvas = this.bakeMoonlitNightSky();
    this.bakeStudioEveningCloud();
  }

  private bakeMorningSky(): HTMLCanvasElement {
    const cvs = document.createElement('canvas');
    cvs.width = LOGICAL_W;
    cvs.height = LOGICAL_H;
    const skyCtx = cvs.getContext('2d', { alpha: false });
    if (!skyCtx) return cvs;

    const skyGrad = skyCtx.createLinearGradient(0, 0, 0, BASE_GROUND_Y + 20);
    skyGrad.addColorStop(0, '#78b4e6');
    skyGrad.addColorStop(0.55, '#cde8f8');
    skyGrad.addColorStop(0.84, '#fce6ee');
    skyGrad.addColorStop(1, '#fff3e6');
    skyCtx.fillStyle = skyGrad;
    skyCtx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    return cvs;
  }

  private bakeEveningSky(isBossRoof: boolean): HTMLCanvasElement {
    const cvs = document.createElement('canvas');
    cvs.width = LOGICAL_W;
    cvs.height = LOGICAL_H;
    const evCtx = cvs.getContext('2d', { alpha: false });
    if (!evCtx) return cvs;

    const evGrad = evCtx.createLinearGradient(0, 0, 0, LOGICAL_H);
    evGrad.addColorStop(0.0, '#1b1336');
    evGrad.addColorStop(0.22, '#43204f');
    evGrad.addColorStop(0.46, '#8c3258');
    evGrad.addColorStop(0.68, '#d45a5a');
    evGrad.addColorStop(0.84, '#f29260');
    evGrad.addColorStop(1.0, '#ffd494');
    evCtx.fillStyle = evGrad;
    evCtx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    // First glowing twilight stars in the upper indigo zenith
    let evSeed = 42917;
    const evRng = (): number => {
      evSeed = (evSeed * 1664525 + 1013904223) >>> 0;
      return evSeed / 4294967296;
    };
    for (let s = 0; s < 52; s++) {
      const sx = evRng() * LOGICAL_W;
      const sy = 14 + evRng() * 210;
      const sr = 0.7 + evRng() * 1.4;
      const sa = (1 - sy / 235) * (0.35 + evRng() * 0.55);
      evCtx.fillStyle =
        s % 4 === 0
          ? `rgba(255, 224, 236, ${sa.toFixed(2)})`
          : `rgba(255, 246, 228, ${sa.toFixed(2)})`;
      evCtx.beginPath();
      evCtx.arc(sx, sy, sr, 0, Math.PI * 2);
      evCtx.fill();
    }

    if (isBossRoof) {
      const sunX = 640;
      const sunY = 345;
      const sunHalo = evCtx.createRadialGradient(sunX, sunY, 70, sunX, sunY, 470);
      sunHalo.addColorStop(0.0, 'rgba(255, 128, 28, 0.78)');
      sunHalo.addColorStop(0.32, 'rgba(255, 92, 24, 0.42)');
      sunHalo.addColorStop(0.65, 'rgba(226, 56, 48, 0.18)');
      sunHalo.addColorStop(1.0, 'rgba(180, 36, 62, 0)');
      evCtx.fillStyle = sunHalo;
      evCtx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      const sunCorona = evCtx.createRadialGradient(sunX, sunY, 115, sunX, sunY, 200);
      sunCorona.addColorStop(0.0, 'rgba(255, 146, 34, 0.65)');
      sunCorona.addColorStop(0.55, 'rgba(255, 96, 20, 0.28)');
      sunCorona.addColorStop(1.0, 'rgba(255, 72, 18, 0)');
      evCtx.fillStyle = sunCorona;
      evCtx.beginPath();
      evCtx.arc(sunX, sunY, 200, 0, Math.PI * 2);
      evCtx.fill();

      const sunCore = evCtx.createRadialGradient(sunX, sunY - 26, 14, sunX, sunY, 142);
      sunCore.addColorStop(0.0, '#ffd466');
      sunCore.addColorStop(0.34, '#ff9824');
      sunCore.addColorStop(0.72, '#ff6a14');
      sunCore.addColorStop(0.94, '#eb4210');
      sunCore.addColorStop(1.0, 'rgba(235, 66, 16, 0)');
      evCtx.fillStyle = sunCore;
      evCtx.beginPath();
      evCtx.arc(sunX, sunY, 142, 0, Math.PI * 2);
      evCtx.fill();
    } else {
      const sunX = 760;
      const sunY = 365;
      const sunHalo = evCtx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 185);
      sunHalo.addColorStop(0.0, 'rgba(255, 142, 62, 0.36)');
      sunHalo.addColorStop(0.45, 'rgba(242, 108, 58, 0.14)');
      sunHalo.addColorStop(1.0, 'rgba(210, 74, 70, 0)');
      evCtx.fillStyle = sunHalo;
      evCtx.beginPath();
      evCtx.arc(sunX, sunY, 185, 0, Math.PI * 2);
      evCtx.fill();

      const sunCore = evCtx.createRadialGradient(sunX, sunY - 8, 5, sunX, sunY, 48);
      sunCore.addColorStop(0.0, 'rgba(255, 214, 132, 0.92)');
      sunCore.addColorStop(0.48, 'rgba(255, 152, 66, 0.85)');
      sunCore.addColorStop(0.86, 'rgba(240, 102, 46, 0.68)');
      sunCore.addColorStop(1.0, 'rgba(240, 102, 46, 0)');
      evCtx.fillStyle = sunCore;
      evCtx.beginPath();
      evCtx.arc(sunX, sunY, 48, 0, Math.PI * 2);
      evCtx.fill();
    }

    // Diagonal warm orange-amber evening sunbeams
    evCtx.save();
    const rayAlphaTop = isBossRoof ? 0.09 : 0.05;
    const rayAlphaMid = isBossRoof ? 0.05 : 0.025;
    for (let b = 0; b < 5; b++) {
      const bx = 260 + b * 230;
      const rayG = evCtx.createLinearGradient(bx, 0, bx - 180, 560);
      rayG.addColorStop(0, `rgba(255, 174, 88, ${rayAlphaTop})`);
      rayG.addColorStop(0.55, `rgba(255, 116, 62, ${rayAlphaMid})`);
      rayG.addColorStop(1, 'rgba(255, 116, 62, 0)');
      evCtx.fillStyle = rayG;
      evCtx.beginPath();
      evCtx.moveTo(bx, 0);
      evCtx.lineTo(bx + 86, 0);
      evCtx.lineTo(bx - 120, 580);
      evCtx.lineTo(bx - 210, 580);
      evCtx.closePath();
      evCtx.fill();
    }
    evCtx.restore();

    // Far Atmospheric Rose-Violet Mountain Range
    const farMtnGrad = evCtx.createLinearGradient(0, 340, 0, 560);
    farMtnGrad.addColorStop(0.0, 'rgba(128, 52, 82, 0.72)');
    farMtnGrad.addColorStop(0.55, 'rgba(94, 38, 72, 0.84)');
    farMtnGrad.addColorStop(1.0, 'rgba(64, 24, 58, 0.92)');
    evCtx.fillStyle = farMtnGrad;
    evCtx.beginPath();
    evCtx.moveTo(0, LOGICAL_H);
    evCtx.lineTo(0, 412);
    evCtx.lineTo(78, 374);
    evCtx.lineTo(148, 396);
    evCtx.lineTo(222, 348);
    evCtx.lineTo(355, 424);
    evCtx.lineTo(448, 462);
    evCtx.quadraticCurveTo(640, 492, 832, 460);
    evCtx.lineTo(938, 412);
    evCtx.lineTo(1018, 362);
    evCtx.lineTo(1110, 398);
    evCtx.lineTo(1196, 356);
    evCtx.lineTo(1280, 396);
    evCtx.lineTo(LOGICAL_W, LOGICAL_H);
    evCtx.closePath();
    evCtx.fill();

    const farMist = evCtx.createLinearGradient(0, 420, 0, 520);
    farMist.addColorStop(0, 'rgba(255, 138, 58, 0)');
    farMist.addColorStop(0.5, isBossRoof ? 'rgba(255, 128, 54, 0.24)' : 'rgba(255, 128, 54, 0.14)');
    farMist.addColorStop(1, 'rgba(255, 110, 62, 0)');
    evCtx.fillStyle = farMist;
    evCtx.fillRect(0, 420, LOGICAL_W, 100);

    // Hero Sculpted Mt. Sakura + Craggy Twin Sunset Peaks
    const heroMtnGrad = evCtx.createLinearGradient(0, 305, 0, 580);
    heroMtnGrad.addColorStop(0.0, '#5a264a');
    heroMtnGrad.addColorStop(0.45, '#411c3d');
    heroMtnGrad.addColorStop(1.0, '#2a122e');
    evCtx.fillStyle = heroMtnGrad;
    evCtx.beginPath();
    evCtx.moveTo(0, LOGICAL_H);
    evCtx.lineTo(0, 444);
    evCtx.lineTo(68, 412);
    evCtx.lineTo(132, 428);
    evCtx.lineTo(192, 386);
    evCtx.quadraticCurveTo(246, 336, 288, 306);
    evCtx.quadraticCurveTo(336, 342, 398, 418);
    evCtx.lineTo(462, 472);
    evCtx.quadraticCurveTo(640, 502, 824, 472);
    evCtx.lineTo(896, 424);
    evCtx.lineTo(954, 376);
    evCtx.lineTo(1008, 398);
    evCtx.lineTo(1078, 342);
    evCtx.lineTo(1148, 392);
    evCtx.lineTo(1214, 372);
    evCtx.lineTo(1280, 418);
    evCtx.lineTo(LOGICAL_W, LOGICAL_H);
    evCtx.closePath();
    evCtx.fill();

    const facetBoost = isBossRoof ? 1.0 : 0.62;
    const leftSunFacet = evCtx.createLinearGradient(288, 306, 445, 475);
    leftSunFacet.addColorStop(0.0, `rgba(255, 148, 64, ${(0.42 * facetBoost).toFixed(2)})`);
    leftSunFacet.addColorStop(0.55, `rgba(224, 88, 66, ${(0.24 * facetBoost).toFixed(2)})`);
    leftSunFacet.addColorStop(1.0, 'rgba(130, 42, 68, 0.04)');
    evCtx.fillStyle = leftSunFacet;
    evCtx.beginPath();
    evCtx.moveTo(288, 306);
    evCtx.quadraticCurveTo(336, 342, 398, 418);
    evCtx.lineTo(462, 472);
    evCtx.lineTo(354, 488);
    evCtx.lineTo(318, 412);
    evCtx.lineTo(300, 366);
    evCtx.closePath();
    evCtx.fill();

    const rightSunFacet = evCtx.createLinearGradient(1078, 342, 840, 478);
    rightSunFacet.addColorStop(0.0, `rgba(255, 142, 58, ${(0.38 * facetBoost).toFixed(2)})`);
    rightSunFacet.addColorStop(0.6, `rgba(218, 82, 62, ${(0.2 * facetBoost).toFixed(2)})`);
    rightSunFacet.addColorStop(1.0, 'rgba(120, 38, 64, 0.04)');
    evCtx.fillStyle = rightSunFacet;
    evCtx.beginPath();
    evCtx.moveTo(1078, 342);
    evCtx.lineTo(1008, 398);
    evCtx.lineTo(954, 376);
    evCtx.lineTo(896, 424);
    evCtx.lineTo(824, 472);
    evCtx.lineTo(920, 492);
    evCtx.lineTo(976, 434);
    evCtx.lineTo(1038, 446);
    evCtx.lineTo(1062, 392);
    evCtx.closePath();
    evCtx.fill();

    // Two-Tone Alpine Snow-Cap on Mt. Sakura
    evCtx.fillStyle = 'rgba(202, 162, 194, 0.62)';
    evCtx.beginPath();
    evCtx.moveTo(288, 306);
    evCtx.quadraticCurveTo(266, 322, 246, 342);
    evCtx.lineTo(264, 354);
    evCtx.lineTo(276, 342);
    evCtx.lineTo(290, 354);
    evCtx.closePath();
    evCtx.fill();
    evCtx.fillStyle = 'rgba(255, 214, 158, 0.78)';
    evCtx.beginPath();
    evCtx.moveTo(288, 306);
    evCtx.quadraticCurveTo(312, 322, 330, 342);
    evCtx.lineTo(314, 352);
    evCtx.lineTo(302, 340);
    evCtx.lineTo(290, 354);
    evCtx.closePath();
    evCtx.fill();

    // Glowing Fiery-Orange Rim-Light along mountain ridges
    evCtx.save();
    evCtx.strokeStyle = isBossRoof ? 'rgba(255, 174, 78, 0.72)' : 'rgba(255, 162, 84, 0.42)';
    evCtx.lineWidth = isBossRoof ? 2.4 : 1.8;
    evCtx.lineCap = 'round';
    evCtx.beginPath();
    evCtx.moveTo(288, 307);
    evCtx.quadraticCurveTo(336, 343, 398, 418);
    evCtx.lineTo(462, 472);
    evCtx.stroke();
    evCtx.beginPath();
    evCtx.moveTo(1078, 343);
    evCtx.lineTo(1008, 398);
    evCtx.lineTo(954, 377);
    evCtx.lineTo(896, 424);
    evCtx.lineTo(824, 472);
    evCtx.stroke();
    evCtx.restore();

    // Closer Deep Mulberry-Indigo Pine-Clad Foothills
    const footGrad = evCtx.createLinearGradient(0, 445, 0, LOGICAL_H);
    footGrad.addColorStop(0.0, '#361738');
    footGrad.addColorStop(0.5, '#26102b');
    footGrad.addColorStop(1.0, '#190a1f');
    evCtx.fillStyle = footGrad;
    evCtx.beginPath();
    evCtx.moveTo(0, LOGICAL_H);
    evCtx.lineTo(0, 490);
    evCtx.bezierCurveTo(185, 434, 385, 524, 640, 518);
    evCtx.bezierCurveTo(895, 512, 1085, 444, 1280, 486);
    evCtx.lineTo(LOGICAL_W, LOGICAL_H);
    evCtx.closePath();
    evCtx.fill();

    evCtx.fillStyle = '#240f29';
    const drawRidgePines = (xStart: number, xEnd: number, baseFn: (x: number) => number): void => {
      for (let tx = xStart; tx <= xEnd; tx += 14) {
        const ty = baseFn(tx);
        const th = 12 + ((tx * 17) % 10);
        evCtx.beginPath();
        evCtx.moveTo(tx, ty - th);
        evCtx.lineTo(tx + 6, ty + 4);
        evCtx.lineTo(tx - 6, ty + 4);
        evCtx.closePath();
        evCtx.fill();
      }
    };
    drawRidgePines(12, 310, (x) => 486 - Math.sin((x / 310) * Math.PI) * 28);
    drawRidgePines(965, 1268, (x) => 484 - Math.sin(((x - 965) / 305) * Math.PI) * 24);

    const valleyMist = evCtx.createLinearGradient(0, 430, 0, 595);
    valleyMist.addColorStop(0, 'rgba(255, 138, 52, 0)');
    valleyMist.addColorStop(0.55, isBossRoof ? 'rgba(255, 126, 56, 0.26)' : 'rgba(255, 126, 56, 0.16)');
    valleyMist.addColorStop(1, 'rgba(130, 42, 74, 0.12)');
    evCtx.fillStyle = valleyMist;
    evCtx.fillRect(0, 430, LOGICAL_W, 165);

    return cvs;
  }

  /**
   * Pre-baked Ultra-Realistic Full-Moon Starry Night Sky for Area 11 & 12
   * (Moonlit Winch Cliff & Great Moonlit River).
   * Features deep obsidian-sapphire zenith, Milky Way nebula veil, 150+ stars,
   * crater-textured luminous Full Moon, rim-lit moonlit mountain ranges & silver mist.
   */
  private bakeMoonlitNightSky(): HTMLCanvasElement {
    const cvs = document.createElement('canvas');
    cvs.width = LOGICAL_W;
    cvs.height = LOGICAL_H;
    const nCtx = cvs.getContext('2d', { alpha: false });
    if (!nCtx) return cvs;

    // 1. Deep Atmospheric Midnight-Sapphire to Silver-Indigo Horizon Gradient
    const skyG = nCtx.createLinearGradient(0, 0, 0, LOGICAL_H);
    skyG.addColorStop(0.0, '#040816');
    skyG.addColorStop(0.24, '#09142c');
    skyG.addColorStop(0.50, '#12264b');
    skyG.addColorStop(0.74, '#1b3762');
    skyG.addColorStop(0.92, '#244774');
    skyG.addColorStop(1.0, '#182f52');
    nCtx.fillStyle = skyG;
    nCtx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    // 2. Soft Diagonal Milky Way Stardust Band across the upper sky
    nCtx.save();
    nCtx.translate(540, 175);
    nCtx.rotate(-0.24);
    const mw = nCtx.createRadialGradient(0, 0, 24, 0, 0, 560);
    mw.addColorStop(0.0, 'rgba(136, 182, 246, 0.14)');
    mw.addColorStop(0.45, 'rgba(98, 134, 214, 0.08)');
    mw.addColorStop(1.0, 'rgba(42, 68, 128, 0)');
    nCtx.fillStyle = mw;
    nCtx.scale(1.6, 0.38);
    nCtx.beginPath();
    nCtx.arc(0, 0, 480, 0, Math.PI * 2);
    nCtx.fill();
    nCtx.restore();

    // 3. 155 Crisp Multi-Tint Night Stars (ice-blue, warm-white, soft-gold)
    let seed = 88421;
    const rng = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let s = 0; s < 155; s++) {
      const sx = rng() * LOGICAL_W;
      const sy = 8 + rng() * 340;
      const sr = 0.55 + rng() * 1.45;
      const sa = (1 - sy / 380) * (0.35 + rng() * 0.65);
      nCtx.fillStyle =
        s % 5 === 0
          ? `rgba(182, 224, 255, ${sa.toFixed(2)})`
          : s % 7 === 0
            ? `rgba(255, 236, 194, ${sa.toFixed(2)})`
            : `rgba(244, 248, 255, ${sa.toFixed(2)})`;
      nCtx.beginPath();
      nCtx.arc(sx, sy, sr, 0, Math.PI * 2);
      nCtx.fill();
    }

    // 4. Monumental Luminous Full Moon with Atmospheric Corona & Subtle Lunar Maria Craters!
    const moonX = 918;
    const moonY = 148;
    const moonR = 64;

    const outerHalo = nCtx.createRadialGradient(moonX, moonY, moonR * 0.9, moonX, moonY, 390);
    outerHalo.addColorStop(0.0, 'rgba(196, 228, 255, 0.34)');
    outerHalo.addColorStop(0.32, 'rgba(130, 186, 246, 0.16)');
    outerHalo.addColorStop(0.68, 'rgba(72, 126, 204, 0.06)');
    outerHalo.addColorStop(1.0, 'rgba(42, 76, 148, 0)');
    nCtx.fillStyle = outerHalo;
    nCtx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    const innerCorona = nCtx.createRadialGradient(moonX, moonY, moonR * 0.85, moonX, moonY, moonR * 1.75);
    innerCorona.addColorStop(0.0, 'rgba(242, 250, 255, 0.68)');
    innerCorona.addColorStop(0.55, 'rgba(182, 218, 255, 0.24)');
    innerCorona.addColorStop(1.0, 'rgba(140, 188, 248, 0)');
    nCtx.fillStyle = innerCorona;
    nCtx.beginPath();
    nCtx.arc(moonX, moonY, moonR * 1.75, 0, Math.PI * 2);
    nCtx.fill();

    // Moon Disc + Subtle Realistic Lunar Maria Shading
    nCtx.save();
    nCtx.beginPath();
    nCtx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    nCtx.clip();

    const moonGrad = nCtx.createRadialGradient(moonX - 18, moonY - 18, 8, moonX, moonY, moonR);
    moonGrad.addColorStop(0.0, '#ffffff');
    moonGrad.addColorStop(0.55, '#eef6ff');
    moonGrad.addColorStop(0.86, '#cde0f8');
    moonGrad.addColorStop(1.0, '#a6c4ea');
    nCtx.fillStyle = moonGrad;
    nCtx.fillRect(moonX - moonR, moonY - moonR, moonR * 2, moonR * 2);

    // Subtle Crater / Maria blotches (gives photographic anime full-moon realism!)
    const maria = [
      [-18, -12, 18, 12, -0.3, 0.14],
      [14, -22, 14, 10, 0.4, 0.12],
      [20, 12, 20, 14, -0.2, 0.15],
      [-24, 18, 13, 9, 0.25, 0.11],
      [-4, 4, 11, 8, 0.1, 0.09],
      [6, -4, 9, 7, -0.5, 0.10],
    ];
    for (const [dx, dy, rx, ry, rot, alpha] of maria) {
      nCtx.fillStyle = `rgba(128, 158, 198, ${alpha})`;
      nCtx.beginPath();
      nCtx.ellipse(moonX + dx, moonY + dy, rx, ry, rot, 0, Math.PI * 2);
      nCtx.fill();
    }
    nCtx.restore();

    // Soft Diagonal Moonbeams slanting down across the night canyon
    for (let b = 0; b < 4; b++) {
      const bx = 660 + b * 175;
      const beamG = nCtx.createLinearGradient(bx, 60, bx - 220, 620);
      beamG.addColorStop(0, 'rgba(196, 228, 255, 0.065)');
      beamG.addColorStop(0.6, 'rgba(138, 192, 250, 0.03)');
      beamG.addColorStop(1, 'rgba(138, 192, 250, 0)');
      nCtx.fillStyle = beamG;
      nCtx.beginPath();
      nCtx.moveTo(bx, 0);
      nCtx.lineTo(bx + 76, 0);
      nCtx.lineTo(bx - 160, 640);
      nCtx.lineTo(bx - 245, 640);
      nCtx.closePath();
      nCtx.fill();
    }

    // 5. Layered Distant Moonlit Mountain Silhouettes with Silver Rim-Light
    const farMtn = nCtx.createLinearGradient(0, 310, 0, 560);
    farMtn.addColorStop(0, 'rgba(32, 56, 96, 0.85)');
    farMtn.addColorStop(1, 'rgba(16, 30, 58, 0.96)');
    nCtx.fillStyle = farMtn;
    nCtx.beginPath();
    nCtx.moveTo(0, LOGICAL_H);
    nCtx.lineTo(0, 392);
    nCtx.lineTo(130, 336);
    nCtx.lineTo(295, 386);
    nCtx.lineTo(445, 318);
    nCtx.lineTo(615, 388);
    nCtx.lineTo(790, 344);
    nCtx.lineTo(960, 302);
    nCtx.lineTo(1140, 358);
    nCtx.lineTo(LOGICAL_W, 326);
    nCtx.lineTo(LOGICAL_W, LOGICAL_H);
    nCtx.closePath();
    nCtx.fill();

    // Crisp Moonlight Silver Rim-Light along peaks facing the Full Moon
    nCtx.strokeStyle = 'rgba(176, 218, 255, 0.34)';
    nCtx.lineWidth = 2.0;
    nCtx.beginPath();
    nCtx.moveTo(130, 336);
    nCtx.lineTo(295, 386);
    nCtx.moveTo(445, 318);
    nCtx.lineTo(615, 388);
    nCtx.moveTo(790, 344);
    nCtx.lineTo(960, 302);
    nCtx.lineTo(1140, 358);
    nCtx.stroke();

    // Closer Deep Midnight Pine Valley Ridge
    const nearMtn = nCtx.createLinearGradient(0, 410, 0, LOGICAL_H);
    nearMtn.addColorStop(0, '#122242');
    nearMtn.addColorStop(0.55, '#0b162e');
    nearMtn.addColorStop(1, '#060c1a');
    nCtx.fillStyle = nearMtn;
    nCtx.beginPath();
    nCtx.moveTo(0, LOGICAL_H);
    nCtx.lineTo(0, 462);
    nCtx.bezierCurveTo(220, 412, 460, 492, 720, 468);
    nCtx.bezierCurveTo(960, 446, 1120, 416, LOGICAL_W, 452);
    nCtx.lineTo(LOGICAL_W, LOGICAL_H);
    nCtx.closePath();
    nCtx.fill();

    // Soft Glowing Nocturnal Silver-Blue Mist Band above the river valley
    const nightMist = nCtx.createLinearGradient(0, 395, 0, 560);
    nightMist.addColorStop(0, 'rgba(136, 188, 242, 0)');
    nightMist.addColorStop(0.5, 'rgba(136, 188, 242, 0.16)');
    nightMist.addColorStop(1, 'rgba(32, 64, 112, 0.12)');
    nCtx.fillStyle = nightMist;
    nCtx.fillRect(0, 395, LOGICAL_W, 165);

    return cvs;
  }

  private bakeStudioEveningCloud(): void {
    const cPrefab = window.USER_PREFABS?.['cloud-evening'];
    if (!cPrefab?.svg) return;

    const cImg = new Image();
    const svgBlob = new Blob([cPrefab.svg], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);
    cImg.onload = () => {
      const spr = document.createElement('canvas');
      spr.width = cPrefab.w || 800;
      spr.height = cPrefab.h || 360;
      const sCtx = spr.getContext('2d');
      if (sCtx) {
        sCtx.drawImage(cImg, 0, 0, spr.width, spr.height);
        this.eveningCloudSprite = spr;
      }
      URL.revokeObjectURL(svgUrl);
    };
    cImg.onerror = () => {
      URL.revokeObjectURL(svgUrl);
    };
    cImg.src = svgUrl;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    forest: SakuraForestAtmosphereInstance,
    camX: number,
    camY: number,
    time: number,
    inBossDuel: boolean,
    highlandHorizonBlend: number,
  ): void {
    const eveningBlend = camY < -520 ? clamp((camX - 20750) / 1150, 0, 1) : 0;
    const nightBlend = !inBossDuel ? clamp((camX - 27720) / 860, 0, 1) : 0;
    const bossSunBlend = inBossDuel
      ? 1
      : camX > 25600 && camY < -1950
        ? clamp((-1950 - camY) / 480, 0, 1)
        : 0;
    const backdropShiftY = Math.min(180, -camY * 0.16) * (1 - highlandHorizonBlend);
    const hasSkyTint = camY < -80 && highlandHorizonBlend < 0.99;

    if (nightBlend >= 0.995) {
      ctx.drawImage(this.nightSkyCanvas, 0, 0);
    } else if (bossSunBlend >= 0.995) {
      ctx.drawImage(this.bossRoofSkyCanvas, 0, 0);
    } else if (eveningBlend >= 0.995) {
      ctx.drawImage(this.eveningSkyCanvas, 0, 0);
      if (bossSunBlend > 0.005) {
        ctx.save();
        ctx.globalAlpha = bossSunBlend;
        ctx.drawImage(this.bossRoofSkyCanvas, 0, 0);
        ctx.restore();
      }
    } else {
      if (backdropShiftY < 0.5 && !hasSkyTint) {
        forest.renderFarBackdrop(ctx, camX, LOGICAL_W, LOGICAL_H, time, this.morningSkyCanvas);
      } else {
        ctx.drawImage(this.morningSkyCanvas, 0, 0);
        if (hasSkyTint) {
          const altRatio = clamp((-camY - 80) / 900, 0, 1) * (1 - highlandHorizonBlend);
          ctx.fillStyle = `rgba(62, 128, 206, ${(altRatio * 0.22).toFixed(2)})`;
          ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
        }
        ctx.save();
        ctx.translate(0, backdropShiftY);
        forest.renderFarBackdrop(ctx, camX, LOGICAL_W, LOGICAL_H, time, null);
        ctx.restore();
      }
      if (eveningBlend > 0.005) {
        ctx.save();
        ctx.globalAlpha = eveningBlend;
        ctx.drawImage(this.eveningSkyCanvas, 0, 0);
        ctx.restore();
      }
    }

    // Seamless Evening -> Starry Full-Moon Night crossfade past the Pagoda Courtyard!
    if (nightBlend > 0.005 && nightBlend < 0.995) {
      ctx.save();
      ctx.globalAlpha = nightBlend;
      ctx.drawImage(this.nightSkyCanvas, 0, 0);
      ctx.restore();
    }

    // Live Twinkling Star Sparkles & Drifting Nocturnal Silver Cloud Wisps in Night Zones!
    if (nightBlend > 0.15) {
      ctx.save();
      ctx.globalAlpha = nightBlend;
      for (let st = 0; st < 16; st++) {
        const sx = (st * 83 + 42) % LOGICAL_W;
        const sy = 24 + ((st * 59) % 210);
        const tw = 0.25 + 0.75 * Math.abs(Math.sin(time * (1.5 + (st % 4) * 0.45) + st * 1.9));
        ctx.fillStyle = `rgba(226, 242, 255, ${(tw * 0.92).toFixed(2)})`;
        const r = 1.2 + tw * 1.2;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        if (tw > 0.78 && st % 3 === 0) {
          ctx.strokeStyle = `rgba(216, 238, 255, ${((tw - 0.75) * 2.2).toFixed(2)})`;
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.moveTo(sx - 6, sy);
          ctx.lineTo(sx + 6, sy);
          ctx.moveTo(sx, sy - 6);
          ctx.lineTo(sx, sy + 6);
          ctx.stroke();
        }
      }
      // Subtle translucent moonlit cloud ribbons drifting past the Full Moon
      for (let c = 0; c < 3; c++) {
        const cx = (((c * 480 - camX * 0.03 - time * (6 + c * 2)) % (LOGICAL_W + 420)) + (LOGICAL_W + 420)) % (LOGICAL_W + 420) - 210;
        const cy = 96 + c * 52;
        ctx.fillStyle = 'rgba(154, 198, 244, 0.08)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 130 + c * 25, 18 + c * 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (eveningBlend > 0.04 && nightBlend < 0.95 && this.eveningCloudSprite) {
      ctx.save();
      const wrapW = LOGICAL_W + 760;
      for (let ci = 0; ci < EVENING_CLOUD_INSTANCES.length; ci++) {
        const cl = EVENING_CLOUD_INSTANCES[ci];
        const cw = Math.round(this.eveningCloudSprite.width * cl.scale);
        const ch = Math.round(this.eveningCloudSprite.height * cl.scale);
        const cx = (((cl.x0 - camX * cl.parallax - time * cl.speed) % wrapW) + wrapW) % wrapW - 580;
        ctx.globalAlpha = eveningBlend * (1 - nightBlend) * cl.alpha;
        ctx.drawImage(this.eveningCloudSprite, Math.round(cx), cl.y, cw, ch);
      }
      ctx.restore();
    }

    if (eveningBlend > 0.18 && nightBlend < 0.85) {
      ctx.save();
      ctx.globalAlpha = eveningBlend * (1 - nightBlend);
      for (let st = 0; st < 8; st++) {
        const sx = 95 + st * 155;
        const sy = 36 + ((st * 47) % 120);
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * (1.8 + st * 0.35) + st * 2.1));
        ctx.fillStyle = `rgba(255, 242, 224, ${(tw * 0.78).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.4 + tw * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(42, 16, 36, 0.72)';
      ctx.lineWidth = 1.8;
      for (let bd = 0; bd < 4; bd++) {
        const bx = ((time * (26 + bd * 6) + bd * 340) % (LOGICAL_W + 120)) - 60;
        const by = 148 + bd * 34 + Math.sin(time * 2.2 + bd) * 10;
        const flap = Math.sin(time * 7.5 + bd * 1.7) * 5.2;
        ctx.beginPath();
        ctx.moveTo(bx - 10, by - flap);
        ctx.quadraticCurveTo(bx - 4, by - 3, bx, by);
        ctx.quadraticCurveTo(bx + 4, by - 3, bx + 10, by - flap);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
