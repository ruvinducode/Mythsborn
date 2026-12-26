import { audioManager } from '@core/AudioManager';
import type { InputState } from '@/types/game';
import type {
  KaelAerialComboInstance,
  KaelCombatSystemInstance,
  PlayerLike,
  SakuraForestAtmosphereInstance,
  ShinobiFighterInstance,
  ShinobiVfxInstance,
} from '@/types/globals';
import { clamp, lerp } from '@utils/math';
import { MoonlitAncientSakura } from './MoonlitAncientSakura';

export interface MillPlatform {
  readonly id: string;
  readonly x1: number;
  readonly x2: number;
  readonly y: number;
}

interface FloatingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
  kind?: 'spark' | 'splinter' | 'leaf' | 'water';
  rot?: number;
  vrot?: number;
}

interface Firefly {
  x: number;
  y: number;
  phase: number;
  speed: number;
  ampX: number;
  ampY: number;
  r: number;
}

interface FloatNum {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  big: boolean;
  life: number;
  maxLife: number;
}

interface NightWatchman {
  id: string;
  name: string;
  spawnX: number;
  x: number;
  y: number;
  vx: number;
  minX: number;
  maxX: number;
  facing: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  state: 'idle' | 'chase' | 'attack' | 'hurt' | 'dead';
  stateTimer: number;
  attackType: string | null;
  attackDuration: number;
  attackHitDone: boolean;
  attackSpeed: number;
  speed: number;
  meleeCooldown: number;
  hitFlash: number;
  hitCooldown: number;
  hurtTimer: number;
  deadTimer: number;
  moves: string[];
  moveIdx: number;
  fighter: ShinobiFighterInstance | null;
}

export const CLIFF_START_X = 28380;
export const CLIFF_EDGE_X = 29755;
export const CLIFF_TOP_Y = -784;
export const RIVER_PIER_Y = 260;
export const RIVER_WATER_Y = 304;
export const LIFT_X1 = 29760;
export const LIFT_X2 = 29990;
export const LIFT_CX = (LIFT_X1 + LIFT_X2) * 0.5;
export const MIRA_DOCK_X = 29685;

// Hero Giant Waterwheel & Architectural Coordinates
const WHEEL_CX = 29458;
const WHEEL_CY = -944;
const WHEEL_R = 122;

const JAM_X = 29330;
const JAM_Y = -952;

const BOULDER_START_X = 29348;
const BOULDER_FALL_X = 29538;
const AQUEDUCT_Y = -1188;

const SLUICE_X = 29205;
const SLUICE_Y = -1448;

// Idea 1 & 2: 700px Overhead Guard Pulley Rope Cable + Grounded Giant Eastern Mountain Cliff Outpost
const CABLE_X1 = 29374;
const CABLE_Y1 = -1552;
const CABLE_X2 = 30074;
const CABLE_Y2 = -1552;
const CABLE_SAG = 36;
const OUTPOST_X1 = 30048;
const OUTPOST_X2 = 30495;
const CRANK_X = 30425;
const CRANK_Y = -1448;

// Idea 3: Mid-Descent Waterfall Cliff Ledge & Snagged Storm Root
const SNAG_LIFT_Y = -260;
const SNAG_ROOT_X = 30042;
const SNAG_ROOT_Y = -260;

/**
 * Area 11 & 12: Moonlit Cliffside Waterwheel Mill-House ("Suisha-goya") & Great Moonlit River
 * -------------------------------------------------------------------------------------------
 * Realistic Story-Driven Architectural Climbing & Water-Flow Repair:
 *   Story Context: Commander Kurogane's Shadow Clan shut the mountain spring Sluice Gate so
 *   villagers below could never ride the old Watermill Lift up to the Pagoda — and a mountain
 *   storm toppled a mossy cedar trunk into the Waterwheel & dropped a rockslide boulder onto
 *   the wooden water-chute!
 *
 *   Players can resolve the 3 real physical causes in ANY order (and see real-time water physics!):
 *     1. Cut the fallen storm-broken cedar trunk & tangled roots wedged in the Giant Waterwheel paddles.
 *     2. Push the fallen rockslide boulder off the tilted wooden aqueduct chute so it aligns over the wheel.
 *     3. Slash the Shadow-Clan iron chain & open the upper mountain spring Sluice Gate so foaming
 *        silver mountain water rushes along the wooden trough and spins the Giant Waterwheel to life!
 *   Once water spins the Giant Waterwheel, the braided hemp pulley cables engage the Wooden Cliff-Lift
 *   so Kael, Mira & Kiki descend 1,044px past the silver waterfall straight to the Ultra-Realistic Moonlit River!
 */
export class MoonlitWinchCliff {
  // 3 Real-World Physical Causes (can be solved in any order!)
  public wheelJamCleared = false;
  public jamClearAnim = 0;

  public chuteAligned = false;
  public boulderX = BOULDER_START_X;
  public boulderY = AQUEDUCT_Y;
  public boulderVy = 0;
  public boulderFalling = false;
  public boulderGone = false;
  public boulderRot = 0;
  public chuteTilt = 0.22; // Radians tilted downward under boulder weight -> smoothly springs to 0!

  public sluiceOpened = false;
  public sluiceOpenProg = 0; // 0 = chained shut, 1 = raised wide open!
  public waterFlowProg = 0;  // Animated rushing stream along spillway & wooden aqueduct trough

  // Idea 1: Missing Forged-Iron Sluice Crank Handle + 700px Overhead Guard Pulley Rope Cable
  public hasCrankHandle = false;
  public ropeGrabbed = false;
  public cableT = 0.04; // 0 = Sluice Dam West Anchor, 1 = Giant Mountain Peak Watch-Outpost East Anchor
  public cableVel = 0;
  public cableAutoDir = 0; // Smooth automatic glide direction when grabbed at either end (overridden anytime by A/D!)
  public ropeAngle = 0; // Gentle hanging body sway angle driven by cable acceleration/velocity
  public ropeCooldown = 0;
  private prevCableInteract = false;

  // Idea 2: 2 Real Shadow-Clan Night Watchmen (Akakage ShinobiFighter) guarding the Outpost
  public watchmen: NightWatchman[] = [];
  private shinobiVfx: ShinobiVfxInstance | null = null;
  private watchmenInitialized = false;
  private floatNums: FloatNum[] = [];
  public damageFlashTimer = 0;

  // Idea 3: Mid-Descent Cliff-Lift Emergency Snag beside the Silver Night Waterfall
  public snagCleared = false;
  public snagRootAnim = 0;
  public snagShakeTimer = 0;
  private snagTriggered = false;

  // Back-compat progression mirrors for Dev shortcuts & save hooks
  public stage1Done = false;
  public stage2Done = false;
  public stage3Done = false;
  public crateX = BOULDER_START_X;
  public readonly padTargetX = BOULDER_FALL_X;
  public balanceProgress = 0;
  public masterLeverProg = 0;

  // Giant Mossy Wooden Waterwheel physics
  public wheelAngle = 0;
  public wheelAngVel = 0;
  public millPowered = false;

  // Fast Rope-Slide from upper spring dam straight down to a clean wooden landing post west of Mira's Dock
  public zipActive = false;
  public zipT = 0;
  public readonly zipStartX = 29372;
  public readonly zipStartY = SLUICE_Y;
  public readonly zipEndX = 29608;
  public readonly zipEndY = CLIFF_TOP_Y;

  // Wooden Cliff-Lift descending from y = -784 to y = +260 (with Mid-Descent Waterfall Snag at y = -260!)
  public liftState: 'locked' | 'top' | 'descending' | 'snagged' | 'bottom' | 'ascending' = 'locked';
  public liftY = CLIFF_TOP_Y;
  public liftRideTime = 0;
  public riverArrived = false;
  public ferryPromptActive = false;
  public launchVoyageRequested = false;
  private introStoryShown = false;

  // Feedback & FX
  public toastText = '';
  public toastTimer = 0;
  public subtitleText = '';
  public subtitleSpeaker = '';
  private introSubTimer = 0;
  private prevInteractDown = false;
  private particles: FloatingParticle[] = [];
  private fireflies: Firefly[] = [];

  // Standalone Hero Wide-Spreading Ancient Moonlit Sakura Tree beside the Mill-House
  private readonly ancientSakura = new MoonlitAncientSakura();
  // Real developed studio tree prefabs from SakuraForestAtmosphere (UltraSakuraTrees + midGreenSprites!)
  private forestRef: (SakuraForestAtmosphereInstance & {
    ultraSakuraSprites?: Record<string, { canvas?: HTMLCanvasElement; w: number; h: number; ready?: boolean }>;
    midGreenSprites?: Array<{ canvas?: HTMLCanvasElement; w: number; h: number; ready?: boolean }>;
  }) | null = null;

  public attachForest(forest: SakuraForestAtmosphereInstance): void {
    this.forestRef = forest as typeof this.forestRef;
  }

  // Pre-baked ultra-detail sprites (locked 60 FPS!)
  private millHouseCanvas: HTMLCanvasElement | null = null;
  private watchOutpostCanvas: HTMLCanvasElement | null = null;
  private snagLedgeCanvas: HTMLCanvasElement | null = null;
  private waterwheelCanvas: HTMLCanvasElement | null = null;
  private liftPulleyCanvas: HTMLCanvasElement | null = null;
  private guideGearCanvas: HTMLCanvasElement | null = null;
  private crankWheelCanvas: HTMLCanvasElement | null = null;
  private boulderCanvas: HTMLCanvasElement | null = null;
  private liftCageCanvas: HTMLCanvasElement | null = null;
  private pierCanvas: HTMLCanvasElement | null = null;
  private ferryBoatCanvas: HTMLCanvasElement | null = null;
  private riverbedCanvas: HTMLCanvasElement | null = null;
  private cliffTexCanvas: HTMLCanvasElement | null = null;
  private snagRootCanvas: HTMLCanvasElement | null = null;
  private waterfallSheetA: HTMLCanvasElement | null = null;
  private waterfallSheetB: HTMLCanvasElement | null = null;
  private waterfallSheetC: HTMLCanvasElement | null = null;
  private canyonDepthCanvas: HTMLCanvasElement | null = null;
  private glowAmberSprite: HTMLCanvasElement | null = null;
  private glowMistSprite: HTMLCanvasElement | null = null;
  private glowFireflySprite: HTMLCanvasElement | null = null;

  // Walkable Architectural Balconies, Curved Roof Eaves, Ravine Stepping Stone,
  // Cliff Watch-Outpost & Mid-Descent Waterfall Snag Ledge
  public readonly platforms: readonly MillPlatform[] = [
    { id: 'porch-entry', x1: 28695, x2: 28895, y: -868 },
    { id: 'wheel-balcony', x1: 28925, x2: 29350, y: -952 },
    { id: 'mid-eave-left', x1: 28750, x2: 28965, y: -1042 },
    { id: 'mid-balcony', x1: 28975, x2: 29215, y: -1122 },
    { id: 'aqueduct-deck', x1: 29215, x2: 29565, y: -1188 },
    { id: 'upper-eave-left', x1: 29010, x2: 29225, y: -1278 },
    { id: 'upper-cliff-ledge', x1: 28830, x2: 29035, y: -1362 },
    { id: 'sluice-bridge', x1: 29050, x2: 29400, y: -1448 },
    { id: 'watch-outpost', x1: OUTPOST_X1, x2: OUTPOST_X2, y: -1448 },
    { id: 'waterfall-snag-ledge', x1: 30005, x2: 30215, y: -260 },
  ];

  constructor() {
    let seed = 77319;
    const rng = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 55; i++) {
      const inRiver = i >= 30;
      this.fireflies.push({
        x: inRiver ? 29720 + rng() * 2400 : 28450 + rng() * 2150,
        y: inRiver ? 60 + rng() * 260 : -1580 + rng() * 1690,
        phase: rng() * Math.PI * 2,
        speed: 0.75 + rng() * 1.1,
        ampX: 14 + rng() * 28,
        ampY: 10 + rng() * 22,
        r: 1.8 + rng() * 1.8,
      });
    }
    this.bakeMillHouseSprite();
    this.bakeWatchOutpostSprite();
    this.bakeSnagLedgeSprite();
    this.bakeWaterwheelSprite();
    this.bakeAuxWheelSprites();
    this.bakeBoulderSprite();
    this.bakeLiftCageSprite();
    this.bakePierAndFerrySprites();
    this.bakeRiverbedSprite();
    this.bakeLowerCliffExtension();
    this.bakeSnagRootSprite();
    this.bakeWaterfallSprites();
    this.bakeCanyonDepthBackdrop();
    this.bakeGlowSprites();
    this.ensureWatchmen();
  }

  private ensureWatchmen(): void {
    if (this.watchmenInitialized) return;
    const rigLib = typeof window !== 'undefined' ? window.SakuraShinobiRig : undefined;
    if (!rigLib) return;
    this.watchmenInitialized = true;
    this.shinobiVfx = new rigLib.PureSteelVFX();
    const specs = [
      {
        id: 'cliff-watch-scout',
        name: 'NIGHT WATCH SCOUT',
        x: 30215,
        minX: 30095,
        maxX: 30460,
        hp: 90,
        speed: 158,
        attackSpeed: 1.05,
        moves: ['twinHorizontal', 'piercingThrust', 'overheadCleave'],
      },
      {
        id: 'cliff-watch-captain',
        name: 'DAM WATCH CAPTAIN',
        x: 30355,
        minX: 30110,
        maxX: 30468,
        hp: 115,
        speed: 168,
        attackSpeed: 1.12,
        moves: ['overheadCleave', 'twinHorizontal', 'risingUppercut'],
      },
    ];
    this.watchmen = specs.map((sp) => {
      const fighter = new rigLib.ShinobiFighter('akakage', this.shinobiVfx);
      fighter.scale = 0.63;
      fighter.facing = -1;
      fighter.homeX = sp.x;
      fighter.groundY = CRANK_Y;
      fighter.hitFlash = 0;
      return {
        id: sp.id,
        name: sp.name,
        spawnX: sp.x,
        x: sp.x,
        y: CRANK_Y,
        vx: 0,
        minX: sp.minX,
        maxX: sp.maxX,
        facing: -1,
        hp: sp.hp,
        maxHp: sp.hp,
        alive: true,
        state: 'idle',
        stateTimer: 0,
        attackType: null,
        attackDuration: 0.85,
        attackHitDone: false,
        attackSpeed: sp.attackSpeed,
        speed: sp.speed,
        meleeCooldown: 0.45,
        hitFlash: 0,
        hitCooldown: 0,
        hurtTimer: 0,
        deadTimer: 0,
        moves: sp.moves,
        moveIdx: 0,
        fighter,
      };
    });
  }

  /**
   * Shared Studio-Grade Photorealistic / Ghibli Painterly Mountain Basalt Cliff Engine!
   * NO cartoon outlines around pebbles — instead paints massive columnar basalt strata,
   * soft directional moonlight rock planes, deep ambient-occlusion crevices, wet vertical
   * seepage sheen, tactile granite micro-grain speckles & lush organic moss seams!
   * Pre-baked ONCE at startup -> 0.0ms per-frame cost, locked 60 FPS!
   */
  private paintInterlockingCliffRock(
    g: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    w: number,
    h: number,
    seedInit: number,
    moonFacing: 'right' | 'left',
  ): void {
    let seed = seedInit >>> 0;
    const rng = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // 1. Deep Atmospheric Mountain Bedrock Gradient Base (volumetric moonlit canyon depth)
    const baseG = g.createLinearGradient(
      moonFacing === 'right' ? x0 : x0 + w,
      y0,
      moonFacing === 'right' ? x0 + w : x0,
      y0 + h * 0.4,
    );
    baseG.addColorStop(0.0, '#0a1222');
    baseG.addColorStop(0.55, '#132238');
    baseG.addColorStop(0.85, '#1e334f');
    baseG.addColorStop(1.0, '#2a4566');
    g.fillStyle = baseG;
    g.fillRect(x0, y0, w, h);

    // 2. Massive Vertical Columnar Basalt Cliff Pillars & Broad Sweeping Rock Buttresses
    const colStep = 86;
    for (let cx0 = x0 - 40; cx0 <= x0 + w + 40; cx0 += colStep) {
      const colW = colStep * (0.78 + rng() * 0.55);
      const colX = cx0 + (rng() - 0.5) * 24;
      const frac = clamp((colX - x0) / Math.max(1, w), 0, 1);
      const litBias = moonFacing === 'right' ? frac : 1 - frac;

      const cg = g.createLinearGradient(colX, y0, colX + colW, y0);
      if (moonFacing === 'right') {
        cg.addColorStop(0.0, `rgba(7, 13, 25, ${(0.55 - litBias * 0.22).toFixed(2)})`);
        cg.addColorStop(0.55, `rgba(26, 44, 68, ${(0.35 + litBias * 0.22).toFixed(2)})`);
        cg.addColorStop(1.0, `rgba(68, 102, 138, ${(0.22 + litBias * 0.34).toFixed(2)})`);
      } else {
        cg.addColorStop(0.0, `rgba(72, 108, 146, ${(0.24 + litBias * 0.34).toFixed(2)})`);
        cg.addColorStop(0.45, `rgba(26, 44, 68, ${(0.35 + litBias * 0.22).toFixed(2)})`);
        cg.addColorStop(1.0, `rgba(7, 13, 25, ${(0.55 - litBias * 0.22).toFixed(2)})`);
      }
      g.fillStyle = cg;
      g.beginPath();
      g.moveTo(colX, y0);
      for (let ry = y0; ry <= y0 + h; ry += 90) {
        g.lineTo(colX + (rng() - 0.5) * 18, ry);
      }
      for (let ry = y0 + h; ry >= y0; ry -= 90) {
        g.lineTo(colX + colW + (rng() - 0.5) * 18, ry);
      }
      g.closePath();
      g.fill();
    }

    // 3. Sculpted Multi-Scale Painterly Rock Shelf Ledges (Directional Volumetric Shading — NO harsh ink outlines!)
    const shelfPasses = [
      { stepX: 118, stepY: 68, rw: 82, rh: 42 },
      { stepX: 74, stepY: 46, rw: 52, rh: 26 },
      { stepX: 54, stepY: 36, rw: 34, rh: 16 },
    ];
    for (let p = 0; p < shelfPasses.length; p++) {
      const sp = shelfPasses[p];
      for (let ry = y0 - 15; ry <= y0 + h + 20; ry += sp.stepY) {
        const rowShift = (Math.floor(ry / sp.stepY) % 2) * (sp.stepX * 0.48);
        for (let rx0 = x0 - 30; rx0 <= x0 + w + 30; rx0 += sp.stepX) {
          if (p === 2 && rng() < 0.38) continue;
          const cx = rx0 + rowShift + (rng() - 0.5) * (sp.stepX * 0.55);
          const cy = ry + (rng() - 0.5) * (sp.stepY * 0.5);
          const rx = sp.rw * (0.72 + rng() * 0.58);
          const ryR = sp.rh * (0.68 + rng() * 0.54);
          const rot = (rng() - 0.5) * 0.24;
          const frac = clamp((cx - x0) / Math.max(1, w), 0, 1);
          const lit = moonFacing === 'right' ? frac : 1 - frac;

          g.save();
          g.translate(cx, cy);
          g.rotate(rot);

          // Organic chiseled mountain rock shelf silhouette
          const traceShelf = () => {
            g.beginPath();
            g.moveTo(-rx, ryR * 0.12);
            g.lineTo(-rx * 0.78, -ryR * 0.76);
            g.lineTo(-rx * 0.16, -ryR);
            g.lineTo(rx * 0.54, -ryR * 0.86);
            g.lineTo(rx, -ryR * 0.08);
            g.lineTo(rx * 0.72, ryR * 0.88);
            g.lineTo(-rx * 0.48, ryR * 0.96);
            g.closePath();
          };

          // Soft volumetric gradient fill from moonlit upper stone face -> deep shaded basalt underbelly
          const sg = g.createLinearGradient(0, -ryR, 0, ryR);
          const topR = Math.round(36 + lit * 34 + (rng() - 0.5) * 12);
          const topG = Math.round(56 + lit * 44 + (rng() - 0.5) * 14);
          const topB = Math.round(80 + lit * 52 + (rng() - 0.5) * 16);
          const botR = Math.round(12 + lit * 10);
          const botG = Math.round(20 + lit * 16);
          const botB = Math.round(35 + lit * 22);
          sg.addColorStop(0.0, `rgb(${topR}, ${topG}, ${topB})`);
          sg.addColorStop(0.55, `rgb(${Math.round((topR + botR) * 0.5)}, ${Math.round((topG + botG) * 0.5)}, ${Math.round((topB + botB) * 0.5)})`);
          sg.addColorStop(1.0, `rgb(${botR}, ${botG}, ${botB})`);

          // Soft ambient occlusion cast shadow directly underneath each rock overhang!
          g.fillStyle = 'rgba(4, 8, 18, 0.48)';
          g.beginPath();
          g.ellipse(0, ryR * 0.72, rx * 0.92, ryR * 0.42, 0, 0, Math.PI * 2);
          g.fill();

          traceShelf();
          g.fillStyle = sg;
          g.fill();

          // Soft feathered moonlight top-ridge catchlight (NOT a cartoon outline!)
          g.strokeStyle = `rgba(176, 224, 255, ${(0.08 + lit * 0.22).toFixed(2)})`;
          g.lineWidth = p === 0 ? 1.8 : 1.2;
          g.beginPath();
          g.moveTo(-rx * 0.74, -ryR * 0.72);
          g.lineTo(-rx * 0.16, -ryR * 0.95);
          g.lineTo(rx * 0.52, -ryR * 0.82);
          g.stroke();

          // Subtle internal geological hairline cleavage
          if (rng() < 0.52) {
            g.strokeStyle = 'rgba(6, 11, 22, 0.42)';
            g.lineWidth = 1.0;
            g.beginPath();
            g.moveTo(-rx * 0.42, -ryR * 0.28);
            g.lineTo(rx * 0.08, ryR * 0.12);
            g.lineTo(rx * 0.48, -ryR * 0.08);
            g.stroke();
          }

          // Feathered multi-tone organic moss carpet draped across damp horizontal ledges!
          if (p <= 1 && rng() < 0.28) {
            g.fillStyle = 'rgba(24, 96, 82, 0.52)';
            g.beginPath();
            g.ellipse(-rx * 0.08, -ryR * 0.78, rx * 0.56, 5.2, 0, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = 'rgba(64, 168, 138, 0.34)';
            g.beginPath();
            g.ellipse(-rx * 0.12, -ryR * 0.84, rx * 0.32, 2.6, 0, 0, Math.PI * 2);
            g.fill();
          }
          g.restore();
        }
      }
    }

    // 4. Deep Vertical Geological Fissures & Glistening Wet Moonlit Water-Seepage Streaks!
    const fissureCount = Math.max(8, Math.floor((w * h) / 72000));
    for (let f = 0; f < fissureCount; f++) {
      const fx = x0 + 24 + rng() * Math.max(20, w - 48);
      const fy = y0 + rng() * Math.max(20, h - 180);
      const fh = 85 + rng() * 190;
      // Dark rocky crack crevice
      g.strokeStyle = 'rgba(5, 9, 18, 0.56)';
      g.lineWidth = 1.4 + rng() * 1.6;
      g.beginPath();
      g.moveTo(fx, fy);
      g.quadraticCurveTo(fx + (rng() - 0.5) * 28, fy + fh * 0.5, fx + (rng() - 0.5) * 22, fy + fh);
      g.stroke();
      // Wet silver-blue water runoff highlight beside fissure
      if (rng() < 0.55) {
        g.strokeStyle = 'rgba(136, 206, 248, 0.14)';
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(fx + 3, fy + 6);
        g.lineTo(fx + 5, fy + fh * 0.88);
        g.stroke();
      }
    }

    // 5. Tactile Photographic Micro-Stone Granite Grain & Quartz Speckles (eliminates flat vector feel!)
    const grainCount = Math.min(2400, Math.floor((w * h) / 520));
    for (let i = 0; i < grainCount; i++) {
      const gx = x0 + rng() * w;
      const gy = y0 + rng() * h;
      const bright = rng() > 0.56;
      const sz = 1.0 + rng() * 1.6;
      g.fillStyle = bright
        ? `rgba(176, 218, 248, ${(0.05 + rng() * 0.12).toFixed(2)})`
        : `rgba(4, 8, 16, ${(0.12 + rng() * 0.2).toFixed(2)})`;
      g.fillRect(gx, gy, sz, sz);
    }

    // 6. Subtle Glowing Cyan-Emerald Subterranean Quartz Crystal Veins (harmonizing with Area 11 Highland Ground!)
    const veinCount = Math.max(4, Math.floor((w * h) / 165000));
    for (let v = 0; v < veinCount; v++) {
      const vx = x0 + 42 + rng() * Math.max(20, w - 84);
      const vy = y0 + 52 + rng() * Math.max(20, h - 104);
      g.strokeStyle = 'rgba(104, 224, 224, 0.28)';
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(vx, vy);
      g.lineTo(vx + (rng() - 0.5) * 38, vy + 28 + rng() * 34);
      g.lineTo(vx + (rng() - 0.5) * 52, vy + 62 + rng() * 40);
      g.stroke();
      for (let k = -1; k <= 1; k++) {
        g.fillStyle = k === 0 ? 'rgba(180, 248, 255, 0.85)' : 'rgba(78, 196, 208, 0.72)';
        g.beginPath();
        g.moveTo(vx + k * 5.5, vy);
        g.lineTo(vx + k * 9 - 2.6, vy - 11 - (1 - Math.abs(k)) * 5);
        g.lineTo(vx + k * 9 + 2.6, vy - 9 - (1 - Math.abs(k)) * 5);
        g.closePath();
        g.fill();
      }
    }
  }

  /**
   * Shared Museum-Grade Miniature Japanese Cliffside House & Shrine Pavilion Painter!
   * Anchored deep into the basalt mountain rock with ambient occlusion recess shadows,
   * hand-cut Ishigaki stone plinths, Shikkui plaster + charred cedar joinery, fine Kumiko Shoji
   * sliding doors with warm glowing light spill, crimson Noren curtains, scalloped Kawara tile
   * roofs with exposed rafters & golden Onigawara finials, Kōran railings with bronze Giboshi caps,
   * door lanterns, sake casks & curved-lintel Vermilion Torii Gates with Shimenawa ropes!
   */
  private paintDetailedCliffHouse(
    g: CanvasRenderingContext2D,
    px: number,
    py: number,
    bw: number,
    withTorii: boolean,
    toriiSide: 'left' | 'right',
  ): void {
    // 1. Deep Ambient Occlusion Recess Shadow embedding the cliff house naturally into the rock wall!
    const ao = g.createRadialGradient(px + bw * 0.5, py - 38, 14, px + bw * 0.5, py - 32, bw * 0.85);
    ao.addColorStop(0.0, 'rgba(3, 6, 14, 0.78)');
    ao.addColorStop(0.65, 'rgba(5, 10, 22, 0.42)');
    ao.addColorStop(1.0, 'rgba(5, 10, 22, 0)');
    g.fillStyle = ao;
    g.fillRect(px - 44, py - 128, bw + 88, 185);

    // 2. Hand-Cut Ishigaki Stone Plinth & Heavy Diagonal Timber Knee-Braces anchoring into the mountain!
    g.fillStyle = '#1f324a';
    g.fillRect(px - 6, py + 12, bw + 12, 20);
    g.strokeStyle = 'rgba(8, 12, 22, 0.7)';
    g.lineWidth = 1.4;
    for (let sx = px - 4; sx < px + bw; sx += 28) {
      g.strokeRect(sx, py + 12, 26, 10);
      g.strokeRect(sx + 10, py + 22, 26, 10);
    }
    g.strokeStyle = '#241512';
    g.lineWidth = 6.5;
    g.beginPath();
    g.moveTo(px + 14, py + 14);
    g.lineTo(px + 38, py + 44);
    g.moveTo(px + bw - 14, py + 14);
    g.lineTo(px + bw - 38, py + 44);
    g.stroke();

    // 3. Shikkui Moonlit Plaster + Charred Cedar Post-and-Beam Facade!
    g.fillStyle = '#261715';
    g.fillRect(px + 10, py - 78, bw - 20, 78);
    // Upper moonlit Shikkui stucco wall band
    const plG = g.createLinearGradient(0, py - 76, 0, py - 24);
    plG.addColorStop(0, '#899bb2');
    plG.addColorStop(1, '#55677e');
    g.fillStyle = plG;
    g.fillRect(px + 16, py - 72, bw - 32, 46);
    // Lower dark cedar wainscot planks
    g.fillStyle = '#33201b';
    g.fillRect(px + 16, py - 26, bw - 32, 26);

    // Warm Amber Interior Light Spill Halo radiating out of the Shoji doors!
    const winX = px + 28;
    const winY = py - 62;
    const winW = bw - 56;
    const winH = 44;
    const wg = g.createRadialGradient(winX + winW * 0.5, winY + winH * 0.5, 6, winX + winW * 0.5, winY + winH * 0.5, winW * 0.95);
    wg.addColorStop(0.0, 'rgba(255, 212, 128, 0.42)');
    wg.addColorStop(0.55, 'rgba(255, 150, 72, 0.16)');
    wg.addColorStop(1.0, 'rgba(255, 120, 52, 0)');
    g.fillStyle = wg;
    g.fillRect(winX - winW * 0.5, winY - winH * 0.6, winW * 2, winH * 2.2);

    // Backlit Handmade Washi Shoji Sliding Doors with Fine 2D Kumiko Lattice Grid!
    const sg = g.createLinearGradient(0, winY, 0, winY + winH);
    sg.addColorStop(0.0, '#fff4c8');
    sg.addColorStop(0.45, '#ffca74');
    sg.addColorStop(0.85, '#df8844');
    sg.addColorStop(1.0, '#9e4c2c');
    g.fillStyle = sg;
    g.fillRect(winX, winY, winW, winH);
    g.strokeStyle = '#201211';
    g.lineWidth = 2.4;
    g.strokeRect(winX, winY, winW, winH);
    g.lineWidth = 1.2;
    const cols = Math.max(4, Math.round(winW / 15));
    for (let c = 1; c < cols; c++) {
      const gx = winX + (winW * c) / cols;
      g.beginPath();
      g.moveTo(gx, winY);
      g.lineTo(gx, winY + winH);
      g.stroke();
    }
    for (let r = 1; r <= 3; r++) {
      const gy = winY + (winH * r) / 4;
      g.beginPath();
      g.moveTo(winX, gy);
      g.lineTo(winX + winW, gy);
      g.stroke();
    }

    // Heavy Charred Cedar Corner Columns & Cross-Beams
    g.fillStyle = '#1b1110';
    for (const cx of [px + 12, px + bw - 20]) {
      g.fillRect(cx, py - 80, 8, 80);
      g.fillStyle = '#4c3025';
      g.fillRect(cx + 2, py - 78, 2.5, 76);
      g.fillStyle = '#1b1110';
    }
    g.fillRect(px + 10, py - 78, bw - 20, 6);

    // Crimson & Gold Noren Curtains hanging softly beneath the top beam!
    const norenCount = 3;
    const norenW = (winW - 8) / norenCount;
    for (let n = 0; n < norenCount; n++) {
      const nx = winX + 4 + n * norenW;
      g.fillStyle = '#7e182a';
      g.fillRect(nx + 1.5, winY - 2, norenW - 3, 15);
      g.strokeStyle = '#e8c468';
      g.lineWidth = 1.1;
      g.beginPath();
      g.arc(nx + norenW * 0.5, winY + 5.5, 3.2, 0, Math.PI * 2);
      g.stroke();
    }

    // 4. Multi-Course Scalloped Kawara Tile Roof with Exposed Wooden Rafters & Golden Onigawara Finials!
    // Deep under-eave shadow & exposed wooden rafters (taruki)
    g.fillStyle = '#090e1a';
    g.fillRect(px - 6, py - 75, bw + 12, 10);
    g.fillStyle = '#523327';
    for (let rx = px; rx <= px + bw; rx += 12) {
      g.fillRect(rx - 2, py - 75, 4, 7);
    }
    // Sweeping curved slate tile roof
    const rg = g.createLinearGradient(0, py - 112, 0, py - 70);
    rg.addColorStop(0.0, '#3a5478');
    rg.addColorStop(0.45, '#223450');
    rg.addColorStop(1.0, '#101829');
    g.fillStyle = rg;
    g.beginPath();
    g.moveTo(px - 18, py - 72);
    g.quadraticCurveTo(px + 10, py - 82, px + 22, py - 108);
    g.lineTo(px + bw - 22, py - 108);
    g.quadraticCurveTo(px + bw - 10, py - 82, px + bw + 18, py - 72);
    g.closePath();
    g.fill();
    g.strokeStyle = '#080d18';
    g.lineWidth = 1.8;
    g.stroke();
    // Vertical scalloped Kawara tile ribs & eave medallions
    const midX = px + bw * 0.5;
    for (let tx = px + 8; tx <= px + bw - 8; tx += 13) {
      const slant = ((tx - midX) / Math.max(1, bw * 0.5)) * 7;
      g.strokeStyle = 'rgba(10, 14, 24, 0.72)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(tx, py - 106);
      g.lineTo(tx + slant, py - 73);
      g.stroke();
      g.fillStyle = '#324866';
      g.beginPath();
      g.arc(tx + slant, py - 73, 2.6, 0, Math.PI * 2);
      g.fill();
    }
    // White-silver ridge cap (mune), golden Onigawara roof finials, moss & fallen sakura petals!
    g.fillStyle = '#4c6688';
    g.fillRect(px + 20, py - 112, bw - 40, 5);
    g.strokeStyle = 'rgba(204, 238, 255, 0.68)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(px + 20, py - 112);
    g.lineTo(px + bw - 20, py - 112);
    g.stroke();
    for (const [fx, dir] of [[px + 20, -1], [px + bw - 20, 1]]) {
      g.fillStyle = '#24354e';
      g.beginPath();
      g.moveTo(fx, py - 107);
      g.lineTo(fx + dir * 9, py - 120);
      g.lineTo(fx + dir * 3, py - 121);
      g.lineTo(fx - dir * 3, py - 111);
      g.closePath();
      g.fill();
      g.fillStyle = '#ebc872';
      g.beginPath();
      g.arc(fx + dir * 6, py - 118, 2.3, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(42, 142, 114, 0.5)';
    g.beginPath();
    g.ellipse(px + bw * 0.34, py - 78, 14, 3.5, 0, 0, Math.PI * 2);
    g.ellipse(px + bw * 0.72, py - 79, 11, 3, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255, 200, 224, 0.8)';
    g.beginPath();
    g.ellipse(px + bw * 0.38, py - 80, 3, 1.6, 0.3, 0, Math.PI * 2);
    g.ellipse(px + bw * 0.68, py - 80, 2.6, 1.4, -0.2, 0, Math.PI * 2);
    g.fill();

    // 5. Planked Cedar Balcony Veranda, Kōran Railing with Bronze Giboshi Caps, Sake Casks & Porch Lantern!
    for (let rx = px + 6; rx <= px + bw - 6; rx += 28) {
      g.fillStyle = '#331f19';
      g.fillRect(rx - 2.5, py - 26, 5, 26);
      g.fillStyle = '#d4aa58';
      g.beginPath();
      g.arc(rx, py - 28, 3.1, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#523428';
    g.fillRect(px + 2, py - 24, bw - 4, 4.5);
    g.fillStyle = '#3a231c';
    g.fillRect(px + 4, py - 12, bw - 8, 3);
    g.fillStyle = '#2d1b16';
    g.fillRect(px - 6, py, bw + 12, 14);
    g.fillStyle = '#5c3b2e';
    g.fillRect(px - 6, py, bw + 12, 5.5);
    g.fillStyle = 'rgba(190, 232, 255, 0.45)';
    g.fillRect(px - 6, py, bw + 12, 1.8);
    g.strokeStyle = '#120b0a';
    g.lineWidth = 1.6;
    g.strokeRect(px - 6, py, bw + 12, 14);

    // Stacked Japanese Sake Casks + Mini Hanging Door Chōchin Lantern!
    g.fillStyle = '#5c3a28';
    g.strokeStyle = '#160d0c';
    g.lineWidth = 1.3;
    g.beginPath();
    g.roundRect(px + bw - 34, py - 22, 18, 22, 4);
    g.fill();
    g.stroke();
    g.fillStyle = '#a88c5c';
    g.fillRect(px + bw - 34, py - 16, 18, 2.5);
    g.fillRect(px + bw - 34, py - 7, 18, 2.5);
    // Warm miniature porch lantern under eave
    g.fillStyle = '#ffe598';
    g.strokeStyle = '#201210';
    g.lineWidth = 1.2;
    g.beginPath();
    g.roundRect(px + 18, py - 66, 11, 15, 4);
    g.fill();
    g.stroke();
    g.fillStyle = '#160e0e';
    g.fillRect(px + 19.5, py - 68, 8, 2.5);
    g.fillRect(px + 19.5, py - 51.5, 8, 2.5);

    // 6. Ornate Weathered Vermilion Mountain Shrine Torii Gate (curved Kasagi lintel + braided Shimenawa!)
    if (withTorii) {
      const tx = toriiSide === 'left' ? px - 64 : px - 8;
      // Vermilion tapered wooden pillars with black stone bases (Kamebara)
      g.fillStyle = '#181e2a';
      g.fillRect(tx - 2, py - 10, 12, 10);
      g.fillRect(tx + 40, py - 10, 12, 10);
      g.fillStyle = '#b42432';
      g.fillRect(tx, py - 72, 8, 64);
      g.fillRect(tx + 42, py - 72, 8, 64);
      g.fillStyle = '#d43a48';
      g.fillRect(tx + 1.5, py - 70, 2.5, 60);
      g.fillRect(tx + 43.5, py - 70, 2.5, 60);
      // Tie beam (Nuki) & center wooden shrine plaque (Gakuzuka)
      g.fillStyle = '#a8202e';
      g.fillRect(tx - 10, py - 58, 70, 6);
      g.fillStyle = '#181316';
      g.fillRect(tx + 21, py - 70, 8, 14);
      g.fillStyle = '#e8c468';
      g.fillRect(tx + 23.5, py - 67, 3, 8);
      // Curved upturned Japanese Kasagi top roof lintel!
      g.fillStyle = '#a8202e';
      g.beginPath();
      g.moveTo(tx - 16, py - 74);
      g.quadraticCurveTo(tx + 25, py - 68, tx + 66, py - 74);
      g.lineTo(tx + 62, py - 66);
      g.quadraticCurveTo(tx + 25, py - 62, tx - 12, py - 66);
      g.closePath();
      g.fill();
      g.fillStyle = '#141a26';
      g.beginPath();
      g.moveTo(tx - 18, py - 77);
      g.quadraticCurveTo(tx + 25, py - 70, tx + 68, py - 77);
      g.lineTo(tx + 66, py - 73);
      g.quadraticCurveTo(tx + 25, py - 67, tx - 16, py - 73);
      g.closePath();
      g.fill();
      // Hanging sacred Shimenawa rope + white paper Shide under Torii!
      g.strokeStyle = '#d4b26e';
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(tx + 6, py - 54);
      g.quadraticCurveTo(tx + 25, py - 46, tx + 44, py - 54);
      g.stroke();
      g.fillStyle = '#eef6ff';
      for (const sx of [tx + 15, tx + 25, tx + 35]) {
        g.fillRect(sx - 1.5, py - 50, 3, 8);
      }
    }
  }

  /**
   * Shared Lush Studio Miniature Cliffside Tree Painter ("podi podi gas"):
   * Draws gnarled multi-branched cliff bonsai pines & weeping moonlit sakura shrubs rooted
   * in mossy rock shelves — NEVER clipped when given proper canvas margin!
   */
  private paintOrganicCliffTree(
    g: CanvasRenderingContext2D,
    tx: number,
    ty: number,
    dir: 1 | -1,
    isSakura: boolean,
    scale: number,
  ): void {
    // 1. Sculpted mossy basalt pocket shelf anchoring the tree into the sheer cliff wall
    g.fillStyle = '#203650';
    g.strokeStyle = '#09101d';
    g.lineWidth = 1.6;
    g.beginPath();
    g.ellipse(tx - dir * 6 * scale, ty + 6 * scale, 26 * scale, 10 * scale, -dir * 0.08, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#247c6a';
    g.beginPath();
    g.ellipse(tx - dir * 2 * scale, ty + 1 * scale, 23 * scale, 5.5 * scale, -dir * 0.05, 0, Math.PI * 2);
    g.fill();

    // 2. Gnarled curved dark-cherry / black-pine trunk & 3 gracefully splitting branches!
    g.strokeStyle = '#1e1213';
    g.lineCap = 'round';
    g.lineWidth = 9 * scale;
    g.beginPath();
    g.moveTo(tx - dir * 10 * scale, ty + 2 * scale);
    g.quadraticCurveTo(tx + dir * 12 * scale, ty - 22 * scale, tx + dir * 48 * scale, ty - 18 * scale);
    g.stroke();
    g.lineWidth = 6 * scale;
    g.beginPath();
    g.moveTo(tx + dir * 6 * scale, ty - 14 * scale);
    g.quadraticCurveTo(tx + dir * 22 * scale, ty - 42 * scale, tx + dir * 46 * scale, ty - 48 * scale);
    g.moveTo(tx + dir * 20 * scale, ty - 22 * scale);
    g.quadraticCurveTo(tx + dir * 36 * scale, ty - 28 * scale, tx + dir * 62 * scale, ty - 34 * scale);
    g.stroke();
    // Warm bark core highlight
    g.strokeStyle = '#5a3a30';
    g.lineWidth = 2.4 * scale;
    g.beginPath();
    g.moveTo(tx - dir * 8 * scale, ty);
    g.quadraticCurveTo(tx + dir * 12 * scale, ty - 24 * scale, tx + dir * 46 * scale, ty - 20 * scale);
    g.stroke();

    // 3. Lush Multi-Layer Painterly Foliage Clouds (4 depth passes + individual blossoms/needles!)
    const puffs = [
      [54, -22, 24, 12],
      [64, -36, 22, 11],
      [42, -48, 26, 13],
      [22, -38, 22, 11],
      [14, -22, 18, 9],
    ] as const;

    if (isSakura) {
      for (const [ox, oy, rx, ry] of puffs) {
        const px = tx + dir * ox * scale;
        const py = ty + oy * scale;
        g.fillStyle = '#5a2d55';
        g.beginPath();
        g.ellipse(px, py + 4 * scale, rx * scale, ry * scale, dir * 0.1, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#d47ca6';
        g.beginPath();
        g.ellipse(px, py + 1 * scale, rx * 0.92 * scale, ry * 0.88 * scale, dir * 0.1, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fbc6de';
        g.beginPath();
        g.ellipse(px + dir * 3 * scale, py - 2 * scale, rx * 0.72 * scale, ry * 0.62 * scale, dir * 0.1, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#fff2f8';
        g.beginPath();
        g.ellipse(px + dir * 4 * scale, py - 4 * scale, rx * 0.42 * scale, ry * 0.34 * scale, dir * 0.1, 0, Math.PI * 2);
        g.fill();
      }
      // Delicate weeping sakura blossom tendrils drooping beneath the mini branches!
      g.fillStyle = '#ffd2e6';
      for (const [ox, oy, len] of [[30, -14, 24], [52, -14, 30], [66, -24, 22]]) {
        for (let d = 0; d < 4; d++) {
          g.beginPath();
          g.arc(tx + dir * ox * scale, ty + (oy + d * (len / 4)) * scale, (2.8 - d * 0.4) * scale, 0, Math.PI * 2);
          g.fill();
        }
      }
    } else {
      for (const [ox, oy, rx, ry] of puffs) {
        const px = tx + dir * ox * scale;
        const py = ty + oy * scale;
        g.fillStyle = '#0f2c2d';
        g.beginPath();
        g.ellipse(px, py + 4 * scale, rx * 1.05 * scale, ry * 0.85 * scale, -dir * 0.08, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#1b504b';
        g.beginPath();
        g.ellipse(px, py + 1 * scale, rx * 0.94 * scale, ry * 0.78 * scale, -dir * 0.08, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#2d766b';
        g.beginPath();
        g.ellipse(px + dir * 2 * scale, py - 2 * scale, rx * 0.72 * scale, ry * 0.52 * scale, -dir * 0.08, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(156, 236, 226, 0.38)';
        g.beginPath();
        g.ellipse(px + dir * 3 * scale, py - 4 * scale, rx * 0.46 * scale, ry * 0.28 * scale, -dir * 0.08, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  /**
   * Pre-bakes a Subtle Misty Distant Moonlit Canyon Depth Vista behind the Lift Shaft
   * (world x = 29745 .. 30075, y = -820 .. +330, w = 330, h = 1150) — layered foggy canyon cliffs,
   * distant silhouette mountain pines, misty gorge haze & far-off moonlit wooden suspension bridge!
   * Completely eliminates empty flat void behind the Lift Shaft at locked 60 FPS!
   */
  private bakeCanyonDepthBackdrop(): void {
    if (typeof document === 'undefined') return;
    const w = 330;
    const h = 1150;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return;

    // 1. Soft Atmospheric Nocturnal Canyon Depth Haze (fades seamlessly from starry night sky -> luminous misty gorge!)
    const haze = g.createLinearGradient(0, 0, 0, h);
    haze.addColorStop(0.0, 'rgba(20, 38, 68, 0.0)');
    haze.addColorStop(0.18, 'rgba(28, 52, 86, 0.24)');
    haze.addColorStop(0.55, 'rgba(42, 76, 114, 0.34)');
    haze.addColorStop(0.84, 'rgba(64, 112, 152, 0.44)');
    haze.addColorStop(1.0, 'rgba(20, 48, 82, 0.28)');
    g.fillStyle = haze;
    g.fillRect(0, 0, w, h);

    // 2. Layered Distant Misty Canyon Silhouettes & Craggy Rock Buttresses receding into depth
    g.fillStyle = 'rgba(14, 28, 50, 0.56)';
    g.beginPath();
    g.moveTo(0, 120);
    g.lineTo(78, 220);
    g.lineTo(54, 460);
    g.lineTo(105, 690);
    g.lineTo(68, 920);
    g.lineTo(125, h);
    g.lineTo(0, h);
    g.closePath();
    g.fill();

    g.fillStyle = 'rgba(16, 32, 58, 0.52)';
    g.beginPath();
    g.moveTo(w, 80);
    g.lineTo(w - 86, 260);
    g.lineTo(w - 58, 520);
    g.lineTo(w - 98, 780);
    g.lineTo(w - 64, h);
    g.lineTo(w, h);
    g.closePath();
    g.fill();

    // 3. Distant Misty Silhouette of an Ancient Wooden Canyon Footbridge far across the gorge (y = -340 -> local 480)
    g.strokeStyle = 'rgba(24, 44, 74, 0.58)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(32, 468);
    g.quadraticCurveTo(w * 0.5, 498, w - 32, 466);
    g.stroke();
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(32, 452);
    g.quadraticCurveTo(w * 0.5, 482, w - 32, 450);
    g.stroke();
    for (let px = 56; px < w - 50; px += 22) {
      const u = (px - 32) / (w - 64);
      const sag = 30 * 4 * u * (1 - u);
      g.beginPath();
      g.moveTo(px, 452 + sag);
      g.lineTo(px, 468 + sag);
      g.stroke();
    }

    // 4. Soft Layered Horizontal Silver-Blue Canyon Mist Ribbons drifting across the gorge!
    for (const [my, mh, alpha] of [
      [250, 95, 0.14],
      [540, 120, 0.18],
      [840, 145, 0.22],
      [1010, 110, 0.26],
    ]) {
      const mg = g.createLinearGradient(0, my - mh * 0.5, 0, my + mh * 0.5);
      mg.addColorStop(0.0, 'rgba(164, 214, 250, 0)');
      mg.addColorStop(0.5, `rgba(176, 224, 255, ${alpha})`);
      mg.addColorStop(1.0, 'rgba(164, 214, 250, 0)');
      g.fillStyle = mg;
      g.fillRect(0, my - mh * 0.5, w, mh);
    }

    this.canyonDepthCanvas = c;
  }

  /**
   * Pre-bakes THREE High-Resolution Seamless Tileable Ultra-Realistic Silver Night Waterfall Sheets
   * (192x512 each — 3 parallax speeds: deep refracted cyan volume, fine turbulent silver-white foam
   * braids, and wispy backlit moonlight mist & sparkling diamond spray streaks!).
   */
  private bakeWaterfallSprites(): void {
    if (typeof document === 'undefined') return;
    const makeSheet = (seedInit: number, mode: 'volume' | 'braids' | 'spray'): HTMLCanvasElement | null => {
      const w = 192;
      const h = 512;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      if (!g) return null;

      let seed = seedInit >>> 0;
      const rng = (): number => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      if (mode === 'volume') {
        // Translucent refracted deep aquamarine -> moonlit cyan -> luminous silver core water sheet!
        const colGrad = g.createLinearGradient(0, 0, w, 0);
        colGrad.addColorStop(0.0, 'rgba(28, 92, 148, 0)');
        colGrad.addColorStop(0.14, 'rgba(42, 134, 192, 0.38)');
        colGrad.addColorStop(0.32, 'rgba(84, 184, 232, 0.62)');
        colGrad.addColorStop(0.5, 'rgba(154, 224, 252, 0.74)');
        colGrad.addColorStop(0.68, 'rgba(84, 184, 232, 0.62)');
        colGrad.addColorStop(0.86, 'rgba(42, 134, 192, 0.38)');
        colGrad.addColorStop(1.0, 'rgba(28, 92, 148, 0)');
        g.fillStyle = colGrad;
        g.fillRect(0, 0, w, h);

        // Deep internal refracted water-chute shadow currents & broad turquoise ribbons
        for (let i = 0; i < 48; i++) {
          const cx = 24 + rng() * (w - 48);
          const startY = rng() * h;
          const len = 95 + rng() * 195;
          const amp = 3 + rng() * 6;
          const lw = 3.5 + rng() * 9.5;
          const isDark = i % 3 === 0;
          g.strokeStyle = isDark
            ? `rgba(18, 68, 118, ${(0.22 + rng() * 0.22).toFixed(2)})`
            : `rgba(164, 234, 255, ${(0.24 + rng() * 0.28).toFixed(2)})`;
          g.lineWidth = lw;
          g.lineCap = 'round';
          for (const yOff of [-h, 0, h]) {
            const y0 = startY + yOff;
            if (y0 + len < -20 || y0 > h + 20) continue;
            g.beginPath();
            g.moveTo(cx, y0);
            g.bezierCurveTo(cx + amp, y0 + len * 0.33, cx - amp, y0 + len * 0.66, cx + (rng() - 0.5) * 4, y0 + len);
            g.stroke();
          }
        }
      } else if (mode === 'braids') {
        // 96+ High-Frequency Fine Organic Silver-White Foam Filaments & Splitting Water Braids!
        for (let i = 0; i < 96; i++) {
          const edgeBias = (rng() + rng()) * 0.5;
          const cx = 22 + edgeBias * (w - 44);
          const startY = rng() * h;
          const len = 42 + rng() * 145;
          const amp = 1.6 + rng() * 4.2;
          const lw = 0.9 + rng() * 2.8;
          const alpha = 0.28 + rng() * 0.58;
          g.strokeStyle =
            i % 4 === 0
              ? `rgba(255, 255, 255, ${alpha.toFixed(2)})`
              : `rgba(206, 244, 255, ${(alpha * 0.88).toFixed(2)})`;
          g.lineWidth = lw;
          g.lineCap = 'round';
          for (const yOff of [-h, 0, h]) {
            const y0 = startY + yOff;
            if (y0 + len < -20 || y0 > h + 20) continue;
            g.beginPath();
            g.moveTo(cx, y0);
            g.bezierCurveTo(cx - amp, y0 + len * 0.35, cx + amp, y0 + len * 0.7, cx, y0 + len);
            g.stroke();
          }
        }
        // Lacy vertical stretched white-water foam knots
        for (let f = 0; f < 64; f++) {
          const fx = 28 + rng() * (w - 56);
          const fy = rng() * h;
          const rx = 1.6 + rng() * 4.2;
          const ry = 6 + rng() * 16;
          g.fillStyle = `rgba(244, 252, 255, ${(0.28 + rng() * 0.44).toFixed(2)})`;
          for (const yOff of [-h, 0, h]) {
            if (fy + yOff < -20 || fy + yOff > h + 20) continue;
            g.beginPath();
            g.ellipse(fx, fy + yOff, rx, ry, (rng() - 0.5) * 0.18, 0, Math.PI * 2);
            g.fill();
          }
        }
      } else {
        // Fast Wispy Backlit Moonlight Mist Streaks & Sparkling Diamond Water Droplets!
        for (let i = 0; i < 42; i++) {
          const cx = 14 + rng() * (w - 28);
          const startY = rng() * h;
          const len = 36 + rng() * 96;
          g.strokeStyle = `rgba(232, 248, 255, ${(0.18 + rng() * 0.34).toFixed(2)})`;
          g.lineWidth = 0.8 + rng() * 1.6;
          for (const yOff of [-h, 0, h]) {
            const y0 = startY + yOff;
            if (y0 + len < -15 || y0 > h + 15) continue;
            g.beginPath();
            g.moveTo(cx, y0);
            g.lineTo(cx + (cx < w * 0.5 ? -3 : 3), y0 + len);
            g.stroke();
          }
        }
        // Crisp glistening moonlight diamond water-drop glints!
        for (let d = 0; d < 90; d++) {
          const dx = 12 + rng() * (w - 24);
          const dy = rng() * h;
          const r = 1.0 + rng() * 1.9;
          g.fillStyle = d % 3 === 0 ? 'rgba(255, 255, 255, 0.88)' : 'rgba(186, 240, 255, 0.72)';
          for (const yOff of [-h, 0, h]) {
            if (dy + yOff < -8 || dy + yOff > h + 8) continue;
            g.beginPath();
            g.arc(dx, dy + yOff, r, 0, Math.PI * 2);
            g.fill();
          }
        }
      }

      return c;
    };

    this.waterfallSheetA = makeSheet(44109, 'volume');
    this.waterfallSheetB = makeSheet(89237, 'braids');
    this.waterfallSheetC = makeSheet(12973, 'spray');
  }

  /**
   * Pre-bakes a Twisted, Bark-Cracked, Moss-Draped Ancient Cliff Storm-Root (160x90)
   * hooking onto the eastern wooden corner of the Cliff-Lift at y = -260!
   */
  private bakeSnagRootSprite(): void {
    if (typeof document === 'undefined') return;
    const w = 164;
    const h = 92;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return;

    g.translate(90, 56);

    const drawGnarledBranch = (
      x0: number,
      y0: number,
      cx: number,
      cy: number,
      x1: number,
      y1: number,
      w0: number,
      w1: number,
    ) => {
      g.lineCap = 'round';
      g.strokeStyle = '#140c0a';
      g.lineWidth = w0 + 4;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo(cx, cy, x1, y1);
      g.stroke();

      g.strokeStyle = '#472c20';
      g.lineWidth = w0;
      g.stroke();

      g.strokeStyle = '#6c4634';
      g.lineWidth = Math.max(2, w1 * 0.8);
      g.beginPath();
      g.moveTo(x0, y0 - 3);
      g.quadraticCurveTo(cx, cy - 3.5, x1, y1 - 2);
      g.stroke();

      g.strokeStyle = 'rgba(180, 224, 255, 0.32)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x0 - 4, y0 - 5);
      g.quadraticCurveTo(cx, cy - 6, x1 + 4, y1 - 4);
      g.stroke();
    };

    // Main twisted ancient cedar cliff root + secondary hooking fork clamping the Lift beam!
    drawGnarledBranch(66, 16, 16, -32, -62, -6, 17, 7);
    drawGnarledBranch(32, -8, -4, -38, -46, -24, 9, 4);
    drawGnarledBranch(12, -10, -24, 6, -64, 4, 8, 3.5);
    drawGnarledBranch(44, 6, 10, 12, -24, 18, 7, 3);

    // Lush emerald waterfall moss cushions & tiny fern leaves clinging to the gnarled root
    for (const [mx, my, rx, ry] of [
      [18, -19, 14, 5],
      [-14, -22, 12, 4.5],
      [-42, -12, 10, 4],
      [34, -4, 11, 4.5],
    ]) {
      g.fillStyle = '#1e6e5c';
      g.beginPath();
      g.ellipse(mx, my, rx, ry, -0.15, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#46b292';
      g.beginPath();
      g.ellipse(mx - 2, my - 1.5, rx * 0.58, ry * 0.45, -0.15, 0, Math.PI * 2);
      g.fill();
    }
    // Delicate hanging wet root vine tendrils
    g.strokeStyle = '#277a66';
    g.lineWidth = 2.2;
    for (const [vx, vy, vh] of [[-46, -4, 20], [-18, -8, 26], [16, -6, 22]]) {
      g.beginPath();
      g.moveTo(vx, vy);
      g.quadraticCurveTo(vx - 5, vy + vh * 0.5, vx + 2, vy + vh);
      g.stroke();
    }

    this.snagRootCanvas = c;
  }

  /**
   * Pre-bakes the 100% Grounded Giant Eastern Moonlit Basalt Mountain Cliff Pillar
   * (world x = 29920 .. 30620, y = -1680 .. +360, w = 700, h = 2040 — +100px left headroom so mini trees NEVER clip!)
   */
  private bakeWatchOutpostSprite(): void {
    if (typeof document === 'undefined') return;
    const originX = 29920;
    const originY = -1680;
    const w = 700;
    const h = 2040;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return;

    const lx = (wx: number) => wx - originX;
    const ly = (wy: number) => wy - originY;

    // 1. MASSIVE GROUNDED BASALT MOUNTAIN CLIFF WALL + LOWER RIVER GORGE PILLAR & SEA-ARCH!
    const mtnGrad = g.createLinearGradient(lx(30040), 0, lx(30580), 0);
    mtnGrad.addColorStop(0.0, '#2a4262');
    mtnGrad.addColorStop(0.22, '#1c2f4a');
    mtnGrad.addColorStop(0.68, '#111d34');
    mtnGrad.addColorStop(1.0, '#091120');
    g.fillStyle = mtnGrad;
    g.beginPath();
    g.moveTo(lx(30046), ly(-1448));
    g.lineTo(lx(30502), ly(-1448));
    g.lineTo(lx(30565), ly(-1180));
    g.lineTo(lx(30590), ly(-760));
    g.lineTo(lx(30545), ly(-360));
    g.lineTo(lx(30445), ly(-210));
    g.quadraticCurveTo(lx(30315), ly(-160), lx(30268), ly(-30));
    g.lineTo(lx(30255), ly(355));
    g.lineTo(lx(30068), ly(355));
    g.lineTo(lx(30058), ly(-180));
    g.lineTo(lx(30042), ly(-340));
    g.lineTo(lx(30062), ly(-680));
    g.lineTo(lx(30038), ly(-1080));
    g.closePath();
    g.fill();

    // Clip Studio-Grade Interlocking Organic Chiseled Basalt Rock & Crystal Veins inside the Mountain Cliff!
    g.save();
    g.clip();
    this.paintInterlockingCliffRock(g, lx(30025), ly(-1448), 580, 1810, 91823, 'left');

    // Sculpted Mossy Wet Basalt Waterfall Gorge Lip & Overhanging Rock Outcrop (NO fuzzy black circle!)
    g.fillStyle = '#0c182a';
    g.beginPath();
    g.moveTo(lx(30082), ly(-652));
    g.quadraticCurveTo(lx(30148), ly(-704), lx(30214), ly(-652));
    g.lineTo(lx(30206), ly(-626));
    g.lineTo(lx(30090), ly(-626));
    g.closePath();
    g.fill();
    // Flanking sculpted wet mossy boulders framing the mountain waterfall spout + mid-cliff rock break!
    for (const [bx, by, brx, bry] of [
      [30090, -654, 28, 17],
      [30208, -654, 30, 18],
      [30148, -692, 46, 15],
      [30172, -456, 24, 13],
    ]) {
      g.fillStyle = '#1b2e46';
      g.strokeStyle = '#09111f';
      g.lineWidth = 1.8;
      g.beginPath();
      g.ellipse(lx(bx), ly(by), brx, bry, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#247c6a';
      g.beginPath();
      g.ellipse(lx(bx) - 2, ly(by) - bry * 0.52, brx * 0.72, bry * 0.36, -0.1, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(182, 232, 255, 0.48)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(lx(bx), ly(by), brx * 0.82, Math.PI * 1.15, Math.PI * 1.85);
      g.stroke();
    }
    g.restore();

    // Sculpted organic dark-basalt rock crags & emerald moss tufts along the western cliff lip (ZERO bright white border line!)
    for (const [cy, crx, cry] of [
      [-1320, 14, 24],
      [-1140, 16, 28],
      [-950, 14, 26],
      [-760, 18, 30],
      [-560, 15, 28],
      [-390, 17, 26],
      [-210, 16, 28],
      [-20, 18, 30],
      [155, 16, 26],
    ]) {
      const cx = lx(30052);
      g.fillStyle = '#16273d';
      g.beginPath();
      g.ellipse(cx, ly(cy), crx, cry, 0.08, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#236f60';
      g.beginPath();
      g.ellipse(cx - 2, ly(cy) - cry * 0.55, crx * 0.85, 5, -0.1, 0, Math.PI * 2);
      g.fill();
    }

    // 1C. RIGHT-SIDE CLIFF DESCENT ARCHITECTURAL DETAILS: Museum-Grade Mountain Shrine Pavilion,
    // Waterfall Observation House, Timber Cliff Ladder & Dense Mini Cliff Trees!
    this.paintDetailedCliffHouse(g, lx(30242), ly(-565), 146, true, 'right');
    this.paintDetailedCliffHouse(g, lx(30250), ly(-145), 138, false, 'right');
    // Heavy cedar cliff inspection ladder connecting the eastern mountain pavilions!
    g.strokeStyle = '#38221b';
    g.lineWidth = 4.5;
    g.beginPath();
    g.moveTo(lx(30275), ly(-545));
    g.lineTo(lx(30275), ly(-260));
    g.moveTo(lx(30296), ly(-545));
    g.lineTo(lx(30296), ly(-260));
    g.stroke();
    g.lineWidth = 2.6;
    for (let ry = -530; ry <= -270; ry += 18) {
      g.beginPath();
      g.moveTo(lx(30275), ly(ry));
      g.lineTo(lx(30296), ly(ry));
      g.stroke();
    }

    // Dense Staggered Mini Cliff Pines & Weeping Moonlit Sakura Shrubs along the Eastern Cliff Edge!
    this.paintOrganicCliffTree(g, lx(30058), ly(-765), -1, false, 0.94);
    this.paintOrganicCliffTree(g, lx(30060), ly(-655), -1, true, 0.86);
    this.paintOrganicCliffTree(g, lx(30056), ly(-555), -1, false, 0.92);
    this.paintOrganicCliffTree(g, lx(30054), ly(-458), -1, true, 0.98);
    this.paintOrganicCliffTree(g, lx(30048), ly(-362), -1, false, 0.84);
    this.paintOrganicCliffTree(g, lx(30056), ly(-168), -1, true, 0.92);
    this.paintOrganicCliffTree(g, lx(30060), ly(-78), -1, false, 0.96);
    this.paintOrganicCliffTree(g, lx(30064), ly(28), -1, true, 0.88);
    this.paintOrganicCliffTree(g, lx(30070), ly(135), -1, true, 1.04);

    // Lush hanging moss vines & tiny glowing cyan cliff blossoms dripping down the Eastern Mountain Wall!
    for (const [vx, vy, vh] of [
      [30056, -775, 68],
      [30078, -610, 84],
      [30054, -395, 76],
      [30066, -150, 92],
      [30082, 40, 74],
    ]) {
      g.strokeStyle = 'rgba(38, 148, 120, 0.65)';
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(lx(vx), ly(vy));
      g.quadraticCurveTo(lx(vx - 6), ly(vy + vh * 0.5), lx(vx + 2), ly(vy + vh));
      g.stroke();
      g.fillStyle = '#9ef4ff';
      g.beginPath();
      g.arc(lx(vx - 2), ly(vy + vh * 0.6), 2.4, 0, Math.PI * 2);
      g.arc(lx(vx + 1), ly(vy + vh - 4), 2.0, 0, Math.PI * 2);
      g.fill();
    }

    // 2. Summit Emerald Mountain Moss Turf & Moonlit Stone Lip (x = 30048 .. 30495, y = -1448)
    g.fillStyle = '#236860';
    g.beginPath();
    g.roundRect(lx(30046), ly(-1450), 454, 13, 5);
    g.fill();
    g.strokeStyle = 'rgba(176, 228, 255, 0.62)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(lx(30050), ly(-1448));
    g.lineTo(lx(30495), ly(-1448));
    g.stroke();

    // 3. Eastern Heavy A-Frame Cable Anchor Gantry Tower & Storm-Shattered Ancient Bridge Remnants!
    // Splintered broken cedar bridge deck beams & snapped rope strands jutting west into the canyon!
    g.fillStyle = '#3a231c';
    g.fillRect(lx(30016), ly(-1446), 40, 13);
    g.fillStyle = '#5c3b2d';
    g.fillRect(lx(30016), ly(-1446), 38, 4.5);
    g.strokeStyle = '#181010';
    g.lineWidth = 1.6;
    g.strokeRect(lx(30016), ly(-1446), 40, 13);
    // Jagged splintered plank tooth tips & torn hanging bridge ropes
    g.fillStyle = '#4e3126';
    g.beginPath();
    g.moveTo(lx(30016), ly(-1446));
    g.lineTo(lx(30005), ly(-1442));
    g.lineTo(lx(30016), ly(-1438));
    g.lineTo(lx(30008), ly(-1433));
    g.lineTo(lx(30016), ly(-1433));
    g.closePath();
    g.fill();
    g.strokeStyle = '#9c8258';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(lx(30024), ly(-1434));
    g.quadraticCurveTo(lx(30014), ly(-1402), lx(30022), ly(-1378));
    g.stroke();

    // Heavy A-Frame Bolted Cedar Cable Anchor Tower at CABLE_X2 = 30074
    g.fillStyle = '#2b1a16';
    g.fillRect(lx(CABLE_X2) - 8, ly(CABLE_Y2) - 22, 16, 128);
    g.fillStyle = '#503226';
    g.fillRect(lx(CABLE_X2) - 5, ly(CABLE_Y2) - 20, 4, 124);
    g.strokeStyle = '#120b0a';
    g.strokeRect(lx(CABLE_X2) - 8, ly(CABLE_Y2) - 22, 16, 128);
    // Diagonal timber compression strut + iron collar bands + coiled hemp winch drum!
    g.strokeStyle = '#38221b';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(lx(CABLE_X2) + 5, ly(CABLE_Y2) + 12);
    g.lineTo(lx(CABLE_X2) + 48, ly(-1448));
    g.stroke();
    g.fillStyle = '#243044';
    g.fillRect(lx(CABLE_X2) - 10, ly(CABLE_Y2) + 22, 20, 8);
    g.fillRect(lx(CABLE_X2) - 10, ly(-1468), 20, 10);
    // Coiled spare hemp rope drum bolted to the anchor frame
    g.fillStyle = '#b4925e';
    g.strokeStyle = '#3a271a';
    g.lineWidth = 1.6;
    g.beginPath();
    g.roundRect(lx(CABLE_X2) + 10, ly(-1482), 18, 22, 5);
    g.fill();
    g.stroke();
    // Spoked forged-iron grooved pulley sheave atop the Cable Anchor Tower
    g.fillStyle = '#1f2a3e';
    g.strokeStyle = '#b4d0ec';
    g.lineWidth = 2.4;
    g.beginPath();
    g.arc(lx(CABLE_X2), ly(CABLE_Y2), 13, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#e8c474';
    g.beginPath();
    g.arc(lx(CABLE_X2), ly(CABLE_Y2), 3.6, 0, Math.PI * 2);
    g.fill();

    // Gnarled Moonlit Japanese Black Pine (Kuromatsu) clinging dramatically off the eastern cliff flank!
    g.strokeStyle = '#241816';
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(lx(30498), ly(-1420));
    g.quadraticCurveTo(lx(30555), ly(-1455), lx(30588), ly(-1445));
    g.moveTo(lx(30538), ly(-1442));
    g.quadraticCurveTo(lx(30558), ly(-1492), lx(30594), ly(-1494));
    g.stroke();
    for (const [px, py, rx, ry] of [
      [30578, -1452, 28, 11],
      [30548, -1475, 24, 10],
      [30588, -1500, 26, 10],
    ]) {
      g.fillStyle = '#194a44';
      g.beginPath();
      g.ellipse(lx(px), ly(py), rx, ry, -0.1, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(130, 218, 214, 0.25)';
      g.beginPath();
      g.ellipse(lx(px), ly(py - 4), rx * 0.7, ry * 0.4, -0.1, 0, Math.PI * 2);
      g.fill();
    }

    // 4. SHADOW-CLAN YAGURA WATCHTOWER PAVILION ON THE MOUNTAIN SUMMIT (30312 .. 30510)
    // Heavy dark lacquered cedar corner pillars + diagonal braces + bamboo privacy screen
    g.fillStyle = '#1f1313';
    g.fillRect(lx(30336), ly(-1582), 13, 136);
    g.fillRect(lx(30470), ly(-1582), 13, 136);
    g.fillStyle = '#472c24';
    g.fillRect(lx(30339), ly(-1580), 3.5, 132);
    g.fillRect(lx(30473), ly(-1580), 3.5, 132);
    // Bamboo-lattice wooden parapet screen & crimson Shadow-Clan guard rail
    g.fillStyle = '#2d1c19';
    g.fillRect(lx(30344), ly(-1496), 130, 48);
    g.strokeStyle = '#150d0d';
    g.lineWidth = 1.6;
    g.strokeRect(lx(30344), ly(-1496), 130, 48);
    g.strokeStyle = 'rgba(196, 152, 92, 0.35)';
    g.lineWidth = 1.4;
    for (let bx = 30354; bx <= 30466; bx += 12) {
      g.beginPath();
      g.moveTo(lx(bx), ly(-1494));
      g.lineTo(lx(bx), ly(-1450));
      g.stroke();
    }
    // Crimson & Gold Kurogane Clan Noren Curtains hanging cleanly under the Watchtower eaves!
    for (let n = 0; n < 3; n++) {
      const nx = lx(30352 + n * 40);
      g.fillStyle = '#7e182a';
      g.fillRect(nx, ly(-1566), 34, 34);
      g.strokeStyle = '#e5be64';
      g.lineWidth = 1.4;
      g.strokeRect(nx + 2, ly(-1564), 30, 30);
      // Small gold Shadow-Moon emblem on each noren panel
      g.beginPath();
      g.arc(nx + 17, ly(-1549), 6, 0, Math.PI * 2);
      g.stroke();
    }
    // Ornate curved Kawara tile Watchtower Roof with exposed rafters & golden Onigawara finials!
    g.fillStyle = '#090e1a';
    g.fillRect(lx(30324), ly(-1566), 172, 11);
    const rg = g.createLinearGradient(0, ly(-1618), 0, ly(-1564));
    rg.addColorStop(0.0, '#364f70');
    rg.addColorStop(0.5, '#1e2e48');
    rg.addColorStop(1.0, '#0f1728');
    g.fillStyle = rg;
    g.beginPath();
    g.moveTo(lx(30306), ly(-1564));
    g.quadraticCurveTo(lx(30338), ly(-1576), lx(30352), ly(-1614));
    g.lineTo(lx(30470), ly(-1614));
    g.quadraticCurveTo(lx(30484), ly(-1576), lx(30516), ly(-1564));
    g.closePath();
    g.fill();
    g.strokeStyle = '#090e18';
    g.lineWidth = 2;
    g.stroke();
    for (let tx = 30344; tx <= 30478; tx += 15) {
      g.strokeStyle = 'rgba(10, 14, 24, 0.72)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(lx(tx), ly(-1612));
      g.lineTo(lx(tx + (tx < 30410 ? -6 : 6)), ly(-1565));
      g.stroke();
    }
    // White-silver ridge cap & golden roof finials
    g.fillStyle = '#486284';
    g.fillRect(lx(30350), ly(-1618), 122, 5);
    g.strokeStyle = 'rgba(200, 236, 255, 0.65)';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(lx(30350), ly(-1618));
    g.lineTo(lx(30472), ly(-1618));
    g.stroke();
    for (const [fx, dir] of [[30350, -1], [30472, 1]]) {
      g.fillStyle = '#e8c474';
      g.beginPath();
      g.arc(lx(fx + dir * 7), ly(-1625), 3.2, 0, Math.PI * 2);
      g.fill();
    }

    // Weapons Rack (Yari spears leaning by the watch-post) + Stacked Rice-Straw Supply Bales!
    g.strokeStyle = '#4c3024';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(lx(30362), ly(-1448));
    g.lineTo(lx(30352), ly(-1526));
    g.moveTo(lx(30372), ly(-1448));
    g.lineTo(lx(30366), ly(-1522));
    g.stroke();
    g.fillStyle = '#c8dff4';
    g.beginPath();
    g.moveTo(lx(30352), ly(-1526));
    g.lineTo(lx(30348), ly(-1540));
    g.lineTo(lx(30355), ly(-1534));
    g.closePath();
    g.fill();

    // Ornate Iron-Strapped Shadow-Clan Strongbox Chest Pedestal holding the Iron Sluice Crank at CRANK_X = 30425!
    g.fillStyle = '#4d2e22';
    g.beginPath();
    g.roundRect(lx(CRANK_X - 27), ly(CRANK_Y - 38), 54, 38, 4);
    g.fill();
    g.fillStyle = '#6c4230';
    g.fillRect(lx(CRANK_X - 25), ly(CRANK_Y - 36), 50, 9);
    g.strokeStyle = '#160d0c';
    g.lineWidth = 2;
    g.strokeRect(lx(CRANK_X - 27), ly(CRANK_Y - 38), 54, 38);
    // Forged iron corner straps, rivets & brass lock clasp
    g.fillStyle = '#202b3d';
    g.fillRect(lx(CRANK_X - 27), ly(CRANK_Y - 38), 54, 6);
    g.fillRect(lx(CRANK_X - 27), ly(CRANK_Y - 12), 54, 6);
    g.fillRect(lx(CRANK_X - 23), ly(CRANK_Y - 38), 7, 38);
    g.fillRect(lx(CRANK_X + 16), ly(CRANK_Y - 38), 7, 38);
    g.fillStyle = '#e8c468';
    g.fillRect(lx(CRANK_X - 5), ly(CRANK_Y - 34), 10, 11);

    this.watchOutpostCanvas = c;
  }

  /**
   * Pre-bakes the Mid-Descent Waterfall Cliff Ledge (x = 29990 .. 30235, y = -280 .. -165)
   * sculpted with multi-faceted wet basalt rock, glistening emerald waterfall moss & hanging cliff ferns!
   */
  private bakeSnagLedgeSprite(): void {
    if (typeof document === 'undefined') return;
    const originX = 29990;
    const originY = -280;
    const w = 245;
    const h = 115;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return;

    const lx = (wx: number) => wx - originX;
    const ly = (wy: number) => wy - originY;

    const grad = g.createLinearGradient(0, ly(-260), 0, ly(-175));
    grad.addColorStop(0.0, '#324e6e');
    grad.addColorStop(0.45, '#1d304a');
    grad.addColorStop(1.0, '#0b1424');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(lx(30004), ly(-260));
    g.lineTo(lx(30222), ly(-260));
    g.lineTo(lx(30210), ly(-190));
    g.lineTo(lx(30122), ly(-174));
    g.lineTo(lx(30048), ly(-192));
    g.lineTo(lx(30016), ly(-218));
    g.closePath();
    g.fill();
    g.strokeStyle = '#080e1a';
    g.lineWidth = 2;
    g.stroke();

    // Carved wet basalt facets inside the shelf
    g.fillStyle = 'rgba(138, 198, 242, 0.16)';
    g.beginPath();
    g.moveTo(lx(30025), ly(-248));
    g.lineTo(lx(30102), ly(-246));
    g.lineTo(lx(30088), ly(-210));
    g.lineTo(lx(30032), ly(-222));
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(8, 14, 26, 0.45)';
    g.beginPath();
    g.moveTo(lx(30106), ly(-246));
    g.lineTo(lx(30196), ly(-244));
    g.lineTo(lx(30175), ly(-196));
    g.lineTo(lx(30098), ly(-204));
    g.closePath();
    g.fill();

    // Thick glistening emerald waterfall moss cushion & bright silver moonlight water rim
    g.fillStyle = '#237c6d';
    g.beginPath();
    g.roundRect(lx(30003), ly(-263), 218, 12, 5);
    g.fill();
    g.fillStyle = 'rgba(116, 224, 192, 0.35)';
    g.fillRect(lx(30010), ly(-262), 200, 4);
    g.strokeStyle = 'rgba(196, 240, 255, 0.8)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(lx(30006), ly(-260));
    g.lineTo(lx(30216), ly(-260));
    g.stroke();

    // Hanging wet moss curtains & tiny cliff fern fronds
    g.strokeStyle = 'rgba(42, 158, 128, 0.72)';
    g.lineWidth = 2.6;
    for (const [vx, vh] of [[30032, 32], [30074, 24], [30112, 42], [30158, 28], [30195, 36]]) {
      g.beginPath();
      g.moveTo(lx(vx), ly(-252));
      g.quadraticCurveTo(lx(vx + 5), ly(-252 + vh * 0.5), lx(vx - 2), ly(-252 + vh));
      g.stroke();
    }

    this.snagLedgeCanvas = c;
  }

  /**
   * Pre-bakes the Ornate Japanese Lattice-Timber Wooden Cliff-Lift Cage with curved shingle
   * mini-canopy roof, brass corner brackets, planked cedar floor, and Kōran safety railing!
   * Anchored at local (x = LIFT_X1 - 24, y = liftY - 128) -> w = 278, h = 152.
   */
  private bakeLiftCageSprite(): void {
    if (typeof document === 'undefined') return;
    const w = LIFT_X2 - LIFT_X1 + 48;
    const h = 152;
    const ox = 24;
    const floorY = 128;
    const liftW = LIFT_X2 - LIFT_X1;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return;

    // 1. Back Decorative Lattice Railings & Cross-Braces
    g.strokeStyle = '#3c241c';
    g.lineWidth = 3.5;
    for (let rx = ox + 36; rx <= ox + liftW - 36; rx += 22) {
      g.beginPath();
      g.moveTo(rx, floorY - 40);
      g.lineTo(rx, floorY);
      g.stroke();
    }
    g.fillStyle = '#5c3a2d';
    g.fillRect(ox + 18, floorY - 44, liftW - 36, 7);
    g.fillStyle = 'rgba(182, 228, 255, 0.35)';
    g.fillRect(ox + 18, floorY - 44, liftW - 36, 2);

    // 2. Heavy Timber Corner Pillars with Brass Corner Brackets
    for (const px of [ox + 16, ox + liftW - 26]) {
      g.fillStyle = '#38221b';
      g.fillRect(px, floorY - 96, 10, 96);
      g.fillStyle = '#5e3c2e';
      g.fillRect(px + 2, floorY - 94, 3, 92);
      g.strokeStyle = '#140c0b';
      g.lineWidth = 1.6;
      g.strokeRect(px, floorY - 96, 10, 96);
      // Decorative brass mounting bands
      g.fillStyle = '#d4aa58';
      g.fillRect(px - 1, floorY - 92, 12, 5);
      g.fillRect(px - 1, floorY - 12, 12, 6);
    }

    // 3. Sweeping Curved Japanese Shingle Mini-Canopy Roof & Top Pulley Crossbeam
    const cg = g.createLinearGradient(0, floorY - 122, 0, floorY - 92);
    cg.addColorStop(0, '#324866');
    cg.addColorStop(1, '#152034');
    g.fillStyle = cg;
    g.beginPath();
    g.moveTo(ox - 4, floorY - 92);
    g.quadraticCurveTo(ox + 18, floorY - 102, ox + 32, floorY - 118);
    g.lineTo(ox + liftW - 32, floorY - 118);
    g.quadraticCurveTo(ox + liftW - 18, floorY - 102, ox + liftW + 4, floorY - 92);
    g.closePath();
    g.fill();
    g.strokeStyle = '#0a101d';
    g.lineWidth = 2;
    g.stroke();
    g.strokeStyle = 'rgba(188, 232, 255, 0.55)';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(ox + 32, floorY - 118);
    g.lineTo(ox + liftW - 32, floorY - 118);
    g.stroke();
    // Forged-iron twin rope attachment shackles atop the lift canopy
    g.fillStyle = '#243044';
    g.strokeStyle = '#b4cee8';
    g.lineWidth = 1.6;
    for (const sx of [ox + 22, ox + liftW - 22]) {
      g.beginPath();
      g.arc(sx, floorY - 96, 6, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    // 4. Heavy Bolted Cedar Plank Platform Floor with Iron Corner Straps & Joist Beams
    g.fillStyle = '#2e1c16';
    g.fillRect(ox, floorY, liftW, 18);
    g.fillStyle = '#624032';
    g.fillRect(ox, floorY, liftW, 7);
    g.fillStyle = 'rgba(192, 234, 255, 0.48)';
    g.fillRect(ox, floorY, liftW, 2.2);
    g.strokeStyle = '#150d0c';
    g.lineWidth = 2;
    g.strokeRect(ox, floorY, liftW, 18);
    for (let jx = ox + 16; jx <= ox + liftW - 16; jx += 28) {
      g.fillStyle = '#1c1110';
      g.fillRect(jx - 3, floorY + 12, 6, 8);
      g.fillStyle = '#9db4cc';
      g.fillRect(jx - 1, floorY + 4, 2, 2);
    }

    this.liftCageCanvas = c;
  }

  /**
   * Pre-bakes TWO ultra-detailed Great Moonlit River assets:
   *  1. `pierCanvas` (world x = 29700 .. 30400, y = 135 .. 480): Cross-braced soaked cedar pilings,
   *     planked boardwalk, wooden mooring bollards with coiled rope, miniature shrine-roofed lantern
   *     posts (tōrō), and travel crates/baskets waiting on the Moonlit Pier!
   *  2. `ferryBoatCanvas` (local centered at 120, 90, w = 240, h = 130): Traditional Japanese curved
   *     cedar river ferry (*Wasen / Yakatabune*) with upturned brass-tipped prow, rib planking, woven
   *     bamboo cabin canopy (*toma*), coiled bow rope & stowed sculling oar (*ro*)!
   */
  private bakePierAndFerrySprites(): void {
    if (typeof document === 'undefined') return;

    // 1. MOONLIT RIVERSIDE TIMBER LANTERN PIER (x = 29700 .. 30400, y = 135 .. 480)
    const pOx = 29700;
    const pOy = 135;
    const pc = document.createElement('canvas');
    pc.width = 700;
    pc.height = 345;
    const pg = pc.getContext('2d');
    if (pg) {
      const px = (wx: number) => wx - pOx;
      const py = (wy: number) => wy - pOy;

      // Cross-braced X-struts between soaked dark cedar pilings
      const pilings = [29755, 29908, 30060, 30212, 30355];
      pg.strokeStyle = '#241714';
      pg.lineWidth = 6;
      for (let i = 0; i < pilings.length - 1; i++) {
        pg.beginPath();
        pg.moveTo(px(pilings[i]), py(RIVER_PIER_Y + 18));
        pg.lineTo(px(pilings[i + 1]), py(RIVER_WATER_Y + 12));
        pg.moveTo(px(pilings[i + 1]), py(RIVER_PIER_Y + 18));
        pg.lineTo(px(pilings[i]), py(RIVER_WATER_Y + 12));
        pg.stroke();
      }
      // Heavy soaked cedar pilings with emerald water-line moss & silver moonlight edge
      for (const x of pilings) {
        pg.fillStyle = '#261814';
        pg.fillRect(px(x) - 9, py(RIVER_PIER_Y + 12), 18, 210);
        pg.fillStyle = '#472d24';
        pg.fillRect(px(x) - 6, py(RIVER_PIER_Y + 12), 5, 110);
        pg.fillStyle = 'rgba(170, 218, 255, 0.28)';
        pg.fillRect(px(x) + 5, py(RIVER_PIER_Y + 12), 3.5, 200);
        pg.fillStyle = 'rgba(34, 134, 112, 0.55)';
        pg.fillRect(px(x) - 9, py(RIVER_WATER_Y - 8), 18, 12);
      }

      // Planked Cedar Boardwalk Deck + Joist Tails + Iron Bolts
      pg.fillStyle = '#2f1d17';
      pg.fillRect(px(29710), py(RIVER_PIER_Y), 670, 18);
      pg.fillStyle = '#624033';
      pg.fillRect(px(29710), py(RIVER_PIER_Y), 670, 7);
      pg.fillStyle = 'rgba(190, 232, 255, 0.48)';
      pg.fillRect(px(29710), py(RIVER_PIER_Y), 670, 2.2);
      pg.strokeStyle = '#140c0b';
      pg.lineWidth = 2;
      pg.strokeRect(px(29710), py(RIVER_PIER_Y), 670, 18);
      for (let bx = 29724; bx <= 30365; bx += 22) {
        pg.fillStyle = '#1d1210';
        pg.fillRect(px(bx), py(RIVER_PIER_Y + 2), 1.6, 14);
        pg.fillStyle = '#8fa8c2';
        pg.fillRect(px(bx) + 6, py(RIVER_PIER_Y + 4), 2, 2);
      }

      // Carved Wooden Mooring Bollards with Coiled Hemp Mooring Rope
      for (const bx of [29980, 30330]) {
        pg.fillStyle = '#3b241d';
        pg.fillRect(px(bx) - 7, py(RIVER_PIER_Y - 22), 14, 22);
        pg.strokeStyle = '#150d0c';
        pg.lineWidth = 1.6;
        pg.strokeRect(px(bx) - 7, py(RIVER_PIER_Y - 22), 14, 22);
        pg.strokeStyle = '#cca972';
        pg.lineWidth = 3;
        for (let r = 0; r < 3; r++) {
          pg.beginPath();
          pg.moveTo(px(bx) - 8, py(RIVER_PIER_Y - 6 - r * 4.5));
          pg.lineTo(px(bx) + 8, py(RIVER_PIER_Y - 6 - r * 4.5));
          pg.stroke();
        }
      }

      // Ornate Miniature Shrine-Roofed Pier Lantern Posts (Tōrō)
      for (const lx of [29745, 30050, 30355]) {
        pg.fillStyle = '#2d1c17';
        pg.fillRect(px(lx) - 5, py(RIVER_PIER_Y - 94), 10, 94);
        pg.fillStyle = '#523428';
        pg.fillRect(px(lx) - 2, py(RIVER_PIER_Y - 92), 3, 90);
        // Projecting carved lantern arm
        pg.fillStyle = '#38221b';
        pg.fillRect(px(lx) - 6, py(RIVER_PIER_Y - 88), 28, 7);
        // Miniature upturned Kawara shrine roof cap atop each pier lantern post!
        pg.fillStyle = '#233552';
        pg.beginPath();
        pg.moveTo(px(lx) - 16, py(RIVER_PIER_Y - 92));
        pg.quadraticCurveTo(px(lx), py(RIVER_PIER_Y - 108), px(lx) + 22, py(RIVER_PIER_Y - 92));
        pg.closePath();
        pg.fill();
        pg.strokeStyle = 'rgba(182, 228, 255, 0.52)';
        pg.lineWidth = 1.4;
        pg.stroke();
      }

      // Travel Crates & Woven Bamboo Basket waiting on the Pier
      pg.fillStyle = '#523426';
      pg.strokeStyle = '#150d0c';
      pg.lineWidth = 1.8;
      pg.fillRect(px(30125), py(RIVER_PIER_Y - 28), 32, 28);
      pg.strokeRect(px(30125), py(RIVER_PIER_Y - 28), 32, 28);
      pg.fillStyle = '#9e7d4f';
      pg.beginPath();
      pg.roundRect(px(30162), py(RIVER_PIER_Y - 22), 24, 22, 6);
      pg.fill();
      pg.stroke();

      this.pierCanvas = pc;
    }

    // 2. TRADITIONAL JAPANESE MOONLIT WOODEN FERRY BOAT (*WASEN / YAKATABUNE*, 240x130)
    const bc = document.createElement('canvas');
    bc.width = 240;
    bc.height = 130;
    const bg = bc.getContext('2d');
    if (bg) {
      bg.translate(120, 88);

      // Woven Bamboo Arched Passenger Canopy (*Toma*) with wooden ribs & warm interior backlit glow!
      const cabGlow = bg.createRadialGradient(0, -24, 4, 0, -24, 46);
      cabGlow.addColorStop(0, 'rgba(255, 220, 138, 0.55)');
      cabGlow.addColorStop(1, 'rgba(255, 160, 74, 0)');
      bg.fillStyle = cabGlow;
      bg.fillRect(-52, -62, 104, 52);

      // Dark cabin interior silhouette
      bg.fillStyle = '#241412';
      bg.beginPath();
      bg.roundRect(-42, -46, 84, 34, [16, 16, 0, 0]);
      bg.fill();
      // Woven golden-brown bamboo arched roof canopy
      const roofG = bg.createLinearGradient(0, -56, 0, -34);
      roofG.addColorStop(0, '#8a6b48');
      roofG.addColorStop(0.55, '#5b422c');
      roofG.addColorStop(1, '#362419');
      bg.fillStyle = roofG;
      bg.beginPath();
      bg.moveTo(-48, -36);
      bg.quadraticCurveTo(0, -64, 48, -36);
      bg.lineTo(44, -26);
      bg.quadraticCurveTo(0, -48, -44, -26);
      bg.closePath();
      bg.fill();
      bg.strokeStyle = '#18100d';
      bg.lineWidth = 1.8;
      bg.stroke();
      bg.strokeStyle = 'rgba(196, 232, 255, 0.42)';
      bg.lineWidth = 1.4;
      bg.beginPath();
      bg.moveTo(-44, -37);
      bg.quadraticCurveTo(0, -63, 44, -37);
      bg.stroke();
      // Cabin wooden pillar posts
      bg.fillStyle = '#472c22';
      for (const cx of [-38, 0, 38]) {
        bg.fillRect(cx - 2.5, -38, 5, 26);
      }

      // Sweeping Curved Cedar River-Boat Hull (*Wasen*) with Upturned Prow & Rib Planking
      const hullG = bg.createLinearGradient(0, -22, 0, 22);
      hullG.addColorStop(0.0, '#6e4734');
      hullG.addColorStop(0.45, '#4b2e22');
      hullG.addColorStop(1.0, '#261612');
      bg.fillStyle = hullG;
      bg.beginPath();
      bg.moveTo(-98, -24);
      bg.quadraticCurveTo(-64, -14, 0, -14);
      bg.quadraticCurveTo(64, -14, 102, -26);
      bg.quadraticCurveTo(86, 18, 46, 22);
      bg.lineTo(-52, 22);
      bg.quadraticCurveTo(-84, 16, -98, -24);
      bg.closePath();
      bg.fill();
      bg.strokeStyle = '#150d0c';
      bg.lineWidth = 2;
      bg.stroke();

      // Horizontal hull plank seams & moonlight specular rim along gunwale
      bg.strokeStyle = 'rgba(18, 10, 10, 0.55)';
      bg.lineWidth = 1.4;
      bg.beginPath();
      bg.moveTo(-84, -4);
      bg.quadraticCurveTo(0, 2, 86, -4);
      bg.moveTo(-72, 10);
      bg.quadraticCurveTo(0, 14, 72, 10);
      bg.stroke();
      bg.strokeStyle = 'rgba(196, 236, 255, 0.58)';
      bg.lineWidth = 2;
      bg.beginPath();
      bg.moveTo(-97, -23);
      bg.quadraticCurveTo(0, -13, 101, -25);
      bg.stroke();

      // Ornate Brass Prow Ornament & Bow Lantern Pole + Stowed Wooden Sculling Oar (*Ro*)
      bg.fillStyle = '#e5be64';
      bg.beginPath();
      bg.arc(101, -26, 4.2, 0, Math.PI * 2);
      bg.fill();
      bg.fillStyle = '#36201a';
      bg.fillRect(-78, -74, 5, 56);
      bg.fillRect(-78, -74, 16, 4.5);
      // Stowed wooden oar resting along stern deck
      bg.strokeStyle = '#8b6244';
      bg.lineWidth = 3.5;
      bg.beginPath();
      bg.moveTo(46, -15);
      bg.lineTo(88, -32);
      bg.stroke();

      this.ferryBoatCanvas = bc;
    }
  }

  private bakeGlowSprite(size: number, stops: Array<[number, string]>): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    if (!g) return null;
    const half = size * 0.5;
    const grad = g.createRadialGradient(half, half, 1, half, half, half);
    for (const [pos, col] of stops) grad.addColorStop(pos, col);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  private bakeGlowSprites(): void {
    this.glowAmberSprite = this.bakeGlowSprite(128, [
      [0.0, 'rgba(255, 224, 138, 0.58)'],
      [0.45, 'rgba(255, 152, 74, 0.22)'],
      [1.0, 'rgba(255, 120, 62, 0)'],
    ]);
    this.glowMistSprite = this.bakeGlowSprite(192, [
      [0.0, 'rgba(220, 242, 255, 0.56)'],
      [0.52, 'rgba(156, 206, 244, 0.22)'],
      [1.0, 'rgba(120, 176, 224, 0)'],
    ]);
    this.glowFireflySprite = this.bakeGlowSprite(32, [
      [0.0, 'rgba(255, 252, 210, 0.96)'],
      [0.32, 'rgba(218, 255, 168, 0.42)'],
      [1.0, 'rgba(180, 255, 150, 0)'],
    ]);
  }

  /**
   * Pre-bakes the Studio-Grade 3-Story Japanese Stone & Cedar Watermill-House ("Suisha-goya")
   * with Shikkui plaster upper walls, Shou Sugi Ban charred timber joinery, ornate Kawara tile roofs
   * with exposed rafters & golden Onigawara finials, backlit Shoji windows with interior gear silhouettes,
   * Shimenawa shrine rope, stacked sake casks, carved lion-mouth spring spout & mossy Ishigaki stonework!
   * Covers world x = 28640 .. 29820 (w = 1180), y = -1680 .. -760 (h = 920).
   */
  private bakeMillHouseSprite(): void {
    if (typeof document === 'undefined') return;
    const originX = 28640;
    const originY = -1680;
    const w = 1400; // Extended to x = 30040 so the overhanging cedar crane boom & diagonal strut NEVER clip!
    const h = 920;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return;

    const lx = (wx: number) => wx - originX;
    const ly = (wy: number) => wy - originY;
    let seed = 66109;
    const rng = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const drawCurvedRoof = (wx1: number, wx2: number, wy: number, archH: number, ornateFinials = true) => {
      const x1 = lx(wx1);
      const x2 = lx(wx2);
      const y = ly(wy);
      const mid = (x1 + x2) * 0.5;

      // Deep under-eave shadow & exposed Japanese wooden rafters (taruki)
      g.fillStyle = '#090e1a';
      g.fillRect(x1 + 10, y + 4, x2 - x1 - 20, 14);
      g.fillStyle = '#4e3126';
      for (let rx = x1 + 16; rx <= x2 - 16; rx += 14) {
        g.fillRect(rx - 2.5, y + 4, 5, 9);
      }

      // Multi-tone sweeping upturned Japanese Kawara dark slate tile roof
      const rg = g.createLinearGradient(0, y - archH - 4, 0, y + 6);
      rg.addColorStop(0.0, '#375072');
      rg.addColorStop(0.28, '#233552');
      rg.addColorStop(0.7, '#162238');
      rg.addColorStop(1.0, '#0d1526');
      g.fillStyle = rg;
      g.beginPath();
      g.moveTo(x1 - 20, y + 5);
      g.quadraticCurveTo(x1 + 10, y - 3, x1 + 22, y - archH);
      g.lineTo(x2 - 22, y - archH);
      g.quadraticCurveTo(x2 - 10, y - 3, x2 + 20, y + 5);
      g.closePath();
      g.fill();
      g.strokeStyle = '#090e18';
      g.lineWidth = 2;
      g.stroke();

      // Horizontal layered tile course bands
      g.strokeStyle = 'rgba(10, 14, 24, 0.45)';
      g.lineWidth = 1.2;
      for (let row = 1; row <= 3; row++) {
        const ry = y - archH + (archH * row) / 4;
        const inset = (1 - row / 4) * 18;
        g.beginPath();
        g.moveTo(x1 + inset, ry);
        g.lineTo(x2 - inset, ry);
        g.stroke();
      }

      // Ribbed vertical cylindrical Kawara tile ribs + scalloped end-caps (marugawara)
      for (let tx = x1 + 14; tx <= x2 - 14; tx += 15) {
        const slant = ((tx - mid) / Math.max(1, (x2 - x1) * 0.5)) * 7;
        g.strokeStyle = 'rgba(12, 18, 30, 0.72)';
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(tx, y - archH + 3);
        g.lineTo(tx + slant, y + 4);
        g.stroke();
        g.strokeStyle = 'rgba(148, 202, 248, 0.22)';
        g.lineWidth = 1.1;
        g.beginPath();
        g.moveTo(tx - 1.5, y - archH + 3);
        g.lineTo(tx + slant - 1.5, y + 3);
        g.stroke();
        // Round decorative eave tile medallion along the lower rim
        g.fillStyle = '#2c415e';
        g.beginPath();
        g.arc(tx + slant, y + 3.5, 3.2, 0, Math.PI * 2);
        g.fill();
      }

      // White plaster ridge cap (mune) + cool silver moonlight rim + golden Onigawara roof finials!
      g.fillStyle = '#486284';
      g.fillRect(x1 + 20, y - archH - 4, x2 - x1 - 40, 6);
      g.strokeStyle = 'rgba(200, 236, 255, 0.65)';
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(x1 + 20, y - archH - 4);
      g.lineTo(x2 - 20, y - archH - 4);
      g.stroke();

      if (ornateFinials) {
        for (const fx of [x1 + 20, x2 - 20]) {
          const dir = fx < mid ? -1 : 1;
          g.fillStyle = '#24354e';
          g.beginPath();
          g.moveTo(fx, y - archH + 2);
          g.lineTo(fx + dir * 11, y - archH - 13);
          g.lineTo(fx + dir * 4, y - archH - 15);
          g.lineTo(fx - dir * 4, y - archH - 4);
          g.closePath();
          g.fill();
          g.fillStyle = '#e8c474';
          g.beginPath();
          g.arc(fx + dir * 7, y - archH - 11, 2.4, 0, Math.PI * 2);
          g.fill();
        }
      }

      // Lush damp moss cushions & scattered pink-silver moonlit sakura petals on tiles
      for (let tx = x1 + 24; tx < x2 - 24; tx += 42) {
        g.fillStyle = 'rgba(42, 140, 114, 0.45)';
        g.beginPath();
        g.ellipse(tx, y - 4, 13, 3.8, 0, 0, Math.PI * 2);
        g.fill();
        if (rng() < 0.55) {
          g.fillStyle = 'rgba(255, 198, 224, 0.72)';
          g.beginPath();
          g.ellipse(tx + 9, y - 6, 3.2, 1.7, 0.4, 0, Math.PI * 2);
          g.fill();
        }
      }
    };

    const drawShojiWindow = (wx: number, wy: number, ww: number, wh: number, showGearShadow = false) => {
      const x = lx(wx);
      const y = ly(wy);
      // Warm amber interior lantern glow halo spilling softly across cedar walls
      const wg = g.createRadialGradient(x + ww * 0.5, y + wh * 0.5, 4, x + ww * 0.5, y + wh * 0.5, ww * 1.25);
      wg.addColorStop(0, 'rgba(255, 214, 132, 0.42)');
      wg.addColorStop(0.55, 'rgba(255, 152, 72, 0.14)');
      wg.addColorStop(1, 'rgba(255, 130, 58, 0)');
      g.fillStyle = wg;
      g.fillRect(x - ww, y - wh, ww * 3, wh * 3);

      // Deep timber window frame & projecting carved sill
      g.fillStyle = '#1e1211';
      g.fillRect(x - 4, y - 4, ww + 8, wh + 8);

      // Warm backlit handmade washi rice-paper gradient
      const pg = g.createLinearGradient(0, y, 0, y + wh);
      pg.addColorStop(0.0, '#fff0be');
      pg.addColorStop(0.45, '#ffc972');
      pg.addColorStop(0.82, '#e48d48');
      pg.addColorStop(1.0, '#a65432');
      g.fillStyle = pg;
      g.fillRect(x, y, ww, wh);

      // Subtle silhouette of interior wooden mill gears or hanging shelves behind rice paper!
      if (showGearShadow) {
        g.save();
        g.beginPath();
        g.rect(x, y, ww, wh);
        g.clip();
        g.fillStyle = 'rgba(84, 34, 22, 0.34)';
        g.beginPath();
        g.arc(x + ww * 0.72, y + wh * 0.62, 18, 0, Math.PI * 2);
        g.fill();
        g.fillRect(x + 4, y + wh * 0.68, ww - 8, 5);
        g.restore();
      }

      // Fine Kumiko cedar lattice muntins
      g.strokeStyle = '#241413';
      g.lineWidth = 2.6;
      g.strokeRect(x, y, ww, wh);
      g.lineWidth = 1.4;
      for (let gx = x + ww / 4; gx < x + ww - 2; gx += ww / 4) {
        g.beginPath();
        g.moveTo(gx, y);
        g.lineTo(gx, y + wh);
        g.stroke();
      }
      for (let gy = y + wh / 4; gy < y + wh - 2; gy += wh / 4) {
        g.beginPath();
        g.moveTo(x, gy);
        g.lineTo(x + ww, gy);
        g.stroke();
      }
      // Carved outer sill ledge + moonlight edge
      g.fillStyle = '#3c241d';
      g.fillRect(x - 7, y + wh + 2, ww + 14, 6);
      g.fillStyle = 'rgba(180, 226, 255, 0.35)';
      g.fillRect(x - 7, y + wh + 2, ww + 14, 1.5);
    };

    const drawTimberBalcony = (wx1: number, wx2: number, wy: number, withRail = true) => {
      const x1 = lx(wx1);
      const x2 = lx(wx2);
      const y = ly(wy);
      const bw = x2 - x1;

      if (withRail) {
        // Traditional Japanese Kōran railing with decorative brass Giboshi caps & cross-slats
        for (let rx = x1 + 8; rx <= x2 - 8; rx += 50) {
          g.fillStyle = '#2f1c17';
          g.fillRect(rx - 3.5, y - 35, 7, 35);
          g.fillStyle = '#523228';
          g.fillRect(rx - 2, y - 34, 2.5, 33);
          // Ornate bronze Giboshi cap finial atop each newel post
          g.fillStyle = '#c89e52';
          g.beginPath();
          g.arc(rx, y - 37, 4.2, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#ffe69e';
          g.beginPath();
          g.arc(rx - 1, y - 38.5, 1.4, 0, Math.PI * 2);
          g.fill();
        }
        // Top & mid cedar rails + moonlight specular edge
        g.fillStyle = '#4e3026';
        g.fillRect(x1 + 2, y - 32, bw - 4, 5.5);
        g.fillStyle = 'rgba(176, 224, 255, 0.35)';
        g.fillRect(x1 + 2, y - 32, bw - 4, 1.5);
        g.fillStyle = '#3a231c';
        g.fillRect(x1 + 6, y - 16, bw - 12, 4);
      }

      // Thick layered cedar plank floor deck with joist tails, iron bolt heads & wood-grain seams
      g.fillStyle = '#2d1b16';
      g.fillRect(x1, y, bw, 17);
      g.fillStyle = '#58382c';
      g.fillRect(x1, y, bw, 7);
      g.fillStyle = 'rgba(182, 228, 255, 0.44)';
      g.fillRect(x1, y, bw, 2);
      // Individual plank notches & projecting joist beam ends underneath
      g.fillStyle = '#1d1110';
      for (let jx = x1 + 12; jx <= x2 - 12; jx += 26) {
        g.fillRect(jx - 3, y + 10, 6, 9);
        g.fillStyle = '#7e90a8';
        g.fillRect(jx - 1, y + 4, 2, 2);
        g.fillStyle = '#1d1110';
      }
      g.strokeStyle = '#140c0b';
      g.lineWidth = 1.8;
      g.strokeRect(x1, y, bw, 17);

      // Heavy curved cedar knee-brace corbels bolted into walls
      g.strokeStyle = '#241512';
      g.lineWidth = 6.5;
      g.beginPath();
      g.moveTo(x1 + 14, y + 17);
      g.lineTo(x1 + 38, y + 42);
      g.moveTo(x2 - 14, y + 17);
      g.lineTo(x2 - 38, y + 42);
      g.stroke();
    };

    // 1. MULTI-LAYERED SCULPTED MOONLIT CLIFF-ROCK SPRING BLUFF (cradling the mountain spring!)
    const rockGrad = g.createLinearGradient(lx(28755), ly(-1610), lx(29255), ly(-980));
    rockGrad.addColorStop(0.0, '#324a6a');
    rockGrad.addColorStop(0.35, '#1f324e');
    rockGrad.addColorStop(0.75, '#132036');
    rockGrad.addColorStop(1.0, '#0b1424');
    g.fillStyle = rockGrad;
    g.beginPath();
    g.moveTo(lx(28755), ly(-784));
    g.lineTo(lx(28780), ly(-1235));
    g.lineTo(lx(28815), ly(-1372));
    g.lineTo(lx(28858), ly(-1500));
    g.lineTo(lx(28962), ly(-1575));
    g.lineTo(lx(29140), ly(-1565));
    g.lineTo(lx(29222), ly(-1455));
    g.lineTo(lx(29248), ly(-1315));
    g.lineTo(lx(29258), ly(-784));
    g.closePath();
    g.fill();

    // Stratified basalt rock blocks & hanging moonlit mountain ivy clipped inside the Spring Bluff!
    g.save();
    g.clip();
    const rockPals = ['#29405e', '#1c2e48', '#142238', '#334d6e'];
    for (let r = 0; r < 14; r++) {
      const ry = ly(-1560 + r * 48);
      for (let col = 0; col < 7; col++) {
        const bx = lx(28760 + col * 74 + (r % 2) * 32);
        const bw = 54 + rng() * 28;
        const bh = 28 + rng() * 18;
        g.fillStyle = rockPals[(r + col) % rockPals.length];
        g.beginPath();
        g.moveTo(bx + 5, ry);
        g.lineTo(bx + bw - 5, ry + 2);
        g.lineTo(bx + bw, ry + bh);
        g.lineTo(bx, ry + bh - 2);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(8, 12, 22, 0.55)';
        g.lineWidth = 1.4;
        g.stroke();
      }
    }
    // Glistening wet mineral streaks & moss curtains
    g.strokeStyle = 'rgba(136, 206, 244, 0.16)';
    g.lineWidth = 3;
    for (const sx of [28860, 28935, 29020, 29110]) {
      g.beginPath();
      g.moveTo(lx(sx), ly(-1545));
      g.lineTo(lx(sx + 8), ly(-1320));
      g.stroke();
    }
    g.restore();

    // Silver moonlight ridge highlight & gnarled bonsai cliff-pine growing atop the upper spring bluff!
    g.strokeStyle = 'rgba(176, 226, 255, 0.45)';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(lx(28815), ly(-1372));
    g.lineTo(lx(28858), ly(-1500));
    g.lineTo(lx(28962), ly(-1575));
    g.lineTo(lx(29140), ly(-1565));
    g.lineTo(lx(29222), ly(-1455));
    g.stroke();

    // Small gnarled mountain pine silhouette on top-left peak (x = 28910, y = -1555)
    g.strokeStyle = '#241816';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(lx(28915), ly(-1545));
    g.quadraticCurveTo(lx(28895), ly(-1598), lx(28848), ly(-1604));
    g.moveTo(lx(28902), ly(-1578));
    g.quadraticCurveTo(lx(28935), ly(-1612), lx(28968), ly(-1608));
    g.stroke();
    g.fillStyle = '#1b4d48';
    for (const [px, py, rx, ry] of [
      [28844, -1608, 24, 10],
      [28892, -1618, 26, 11],
      [28964, -1612, 22, 9],
    ]) {
      g.beginPath();
      g.ellipse(lx(px), ly(py), rx, ry, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(128, 214, 210, 0.25)';
      g.beginPath();
      g.ellipse(lx(px), ly(py - 4), rx * 0.72, ry * 0.42, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1b4d48';
    }

    // Natural Sculpted Mossy Stone Ledge at upper-cliff-ledge (x = 28830 .. 29035, y = -1362)
    g.fillStyle = '#263c56';
    g.beginPath();
    g.moveTo(lx(28826), ly(-1362));
    g.lineTo(lx(29038), ly(-1362));
    g.lineTo(lx(29024), ly(-1330));
    g.lineTo(lx(28945), ly(-1324));
    g.lineTo(lx(28842), ly(-1336));
    g.closePath();
    g.fill();
    g.strokeStyle = '#0c1422';
    g.lineWidth = 1.8;
    g.stroke();
    g.fillStyle = '#25766a';
    g.beginPath();
    g.roundRect(lx(28826), ly(-1365), 212, 11, 5);
    g.fill();
    g.strokeStyle = 'rgba(176, 236, 248, 0.65)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(lx(28832), ly(-1363));
    g.lineTo(lx(29032), ly(-1363));
    g.stroke();
    // Hanging emerald cliff ivy beneath the mossy stone ledge
    g.strokeStyle = 'rgba(42, 148, 120, 0.65)';
    g.lineWidth = 2.4;
    for (const [vx, vh] of [[28852, 26], [28902, 34], [28975, 22], [29012, 30]]) {
      g.beginPath();
      g.moveTo(lx(vx), ly(-1354));
      g.quadraticCurveTo(lx(vx + 4), ly(-1354 + vh * 0.5), lx(vx - 2), ly(-1354 + vh));
      g.stroke();
    }

    // Carved Stone Mountain Spring Reservoir Basin behind the Sluice Gate
    const poolGrad = g.createLinearGradient(0, ly(-1496), 0, ly(-1444));
    poolGrad.addColorStop(0.0, '#b8ecff');
    poolGrad.addColorStop(0.35, '#58aedc');
    poolGrad.addColorStop(0.78, '#225e94');
    poolGrad.addColorStop(1.0, '#102d52');
    g.fillStyle = poolGrad;
    g.fillRect(lx(28955), ly(-1488), 252, 44);
    // Shimmering water ripples & submerged glowing river pebbles
    g.strokeStyle = 'rgba(232, 250, 255, 0.55)';
    g.lineWidth = 1.6;
    for (const ry of [-1484, -1476, -1468]) {
      g.beginPath();
      g.moveTo(lx(28970), ly(ry));
      g.lineTo(lx(29158), ly(ry));
      g.stroke();
    }
    // Hand-cut Stone Dam Masonry Wall & Carved Stone Spillway Mouth holding back the mountain spring
    g.fillStyle = '#324864';
    g.fillRect(lx(29170), ly(-1518), 58, 76);
    g.strokeStyle = '#101826';
    g.lineWidth = 2;
    g.strokeRect(lx(29170), ly(-1518), 58, 76);
    for (let dr = 0; dr < 4; dr++) {
      g.strokeRect(lx(29170), ly(-1518 + dr * 19), 58, 19);
    }

    // Vertical Heavy Stone & Timber Spillway Backboard aligned directly behind the GPU WebGL Upper Spillway Waterfall!
    g.fillStyle = '#241512';
    g.fillRect(lx(29238), ly(-1458), 28, 252);
    g.fillStyle = '#3d251d';
    g.fillRect(lx(29242), ly(-1456), 20, 248);
    g.fillStyle = '#181012';
    g.fillRect(lx(29245), ly(-1454), 14, 244);

    // 2. MUSEUM-GRADE ISHIGAKI RIVER-STONE MILL FOUNDATION (x = 28755 .. 29555, y = -952 .. -780)
    const foundG = g.createLinearGradient(0, ly(-955), 0, ly(-780));
    foundG.addColorStop(0.0, '#415976');
    foundG.addColorStop(0.45, '#2b3e58');
    foundG.addColorStop(1.0, '#162336');
    g.fillStyle = foundG;
    g.beginPath();
    g.moveTo(lx(28788), ly(-952));
    g.lineTo(lx(29514), ly(-952));
    g.lineTo(lx(29558), ly(-780));
    g.lineTo(lx(28752), ly(-780));
    g.closePath();
    g.fill();

    g.save();
    g.clip();
    // Individual beveled Ishigaki castle-granite stones with shadow cracks & river moss!
    for (let row = 0; row < 7; row++) {
      const sy = ly(-950 + row * 26);
      for (let col = 0; col < 17; col++) {
        const sx = lx(28758 + col * 49 + (row % 2) * 23);
        const sw = 44 + (rng() - 0.5) * 10;
        const sh = 23;
        g.fillStyle =
          (row + col) % 3 === 0
            ? 'rgba(12, 20, 34, 0.36)'
            : (row + col) % 2 === 0
              ? 'rgba(116, 152, 192, 0.16)'
              : 'rgba(66, 94, 128, 0.16)';
        g.beginPath();
        g.roundRect(sx, sy, sw, sh, 3);
        g.fill();
        // Moonlight top stone bevel
        g.fillStyle = 'rgba(182, 224, 255, 0.16)';
        g.fillRect(sx + 2, sy + 1, sw - 4, 2.2);
        g.strokeStyle = 'rgba(8, 12, 22, 0.68)';
        g.lineWidth = 1.5;
        g.stroke();
        if (rng() < 0.38) {
          g.fillStyle = 'rgba(38, 138, 112, 0.48)';
          g.beginPath();
          g.ellipse(sx + sw * 0.42, sy + 2, 13, 3.6, 0, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    g.restore();

    // Recessed Stone Tailrace Culvert Arch with iron floodgate bars & shimmering water pool beneath the Waterwheel!
    g.fillStyle = '#070d1a';
    g.beginPath();
    g.arc(lx(WHEEL_CX), ly(-812), 58, Math.PI, Math.PI * 2);
    g.lineTo(lx(WHEEL_CX + 58), ly(-780));
    g.lineTo(lx(WHEEL_CX - 58), ly(-780));
    g.closePath();
    g.fill();
    // Carved stone voussoir arch ring around the culvert!
    g.strokeStyle = '#48607e';
    g.lineWidth = 8;
    g.beginPath();
    g.arc(lx(WHEEL_CX), ly(-812), 61, Math.PI, Math.PI * 2);
    g.stroke();
    g.strokeStyle = '#121c2c';
    g.lineWidth = 2;
    for (let k = 0; k <= 8; k++) {
      const ang = Math.PI + (k / 8) * Math.PI;
      g.beginPath();
      g.moveTo(lx(WHEEL_CX) + Math.cos(ang) * 56, ly(-812) + Math.sin(ang) * 56);
      g.lineTo(lx(WHEEL_CX) + Math.cos(ang) * 66, ly(-812) + Math.sin(ang) * 66);
      g.stroke();
    }
    // Iron water-grate bars inside culvert & glowing tailrace reflection
    g.strokeStyle = '#243448';
    g.lineWidth = 3;
    for (let bx = WHEEL_CX - 36; bx <= WHEEL_CX + 36; bx += 18) {
      g.beginPath();
      g.moveTo(lx(bx), ly(-858));
      g.lineTo(lx(bx), ly(-782));
      g.stroke();
    }
    g.fillStyle = 'rgba(130, 212, 248, 0.34)';
    g.fillRect(lx(WHEEL_CX - 52), ly(-789), 104, 8);

    // 3. AUTHENTIC EDO-PERIOD 2-STORY JAPANESE MILL-HOUSE (Charred Cedar + Moonlit Shikkui Plaster!)
    // Story 1: Charred Shou Sugi Ban lower cedar wainscot + upper Shikkui plaster band
    const wall1 = g.createLinearGradient(lx(28820), 0, lx(29370), 0);
    wall1.addColorStop(0, '#2a1c1a');
    wall1.addColorStop(0.5, '#3e2925');
    wall1.addColorStop(1, '#251819');
    g.fillStyle = wall1;
    g.fillRect(lx(28835), ly(-1135), 520, 185);
    // Moonlit cream-slate Shikkui stucco plaster upper facade strip on Story 1 & Story 2!
    const plaster1 = g.createLinearGradient(0, ly(-1135), 0, ly(-1020));
    plaster1.addColorStop(0, '#8ea0b6');
    plaster1.addColorStop(1, '#5d6f86');
    g.fillStyle = plaster1;
    g.fillRect(lx(28842), ly(-1128), 506, 98);

    // Story 2 Upper Mill Loft: Shikkui plaster upper + cedar lower wainscot
    g.fillStyle = '#332220';
    g.fillRect(lx(28935), ly(-1305), 375, 172);
    const plaster2 = g.createLinearGradient(0, ly(-1300), 0, ly(-1190));
    plaster2.addColorStop(0, '#96a8be');
    plaster2.addColorStop(1, '#61738b');
    g.fillStyle = plaster2;
    g.fillRect(lx(28942), ly(-1298), 361, 102);

    // Vertical dark cedar plank siding seams along lower wainscoting
    g.strokeStyle = 'rgba(12, 8, 10, 0.45)';
    g.lineWidth = 1.3;
    for (let px = 28848; px < 29350; px += 15) {
      g.beginPath();
      g.moveTo(lx(px), ly(-1030));
      g.lineTo(lx(px), ly(-952));
      g.stroke();
    }
    for (let px = 28948; px < 29305; px += 15) {
      g.beginPath();
      g.moveTo(lx(px), ly(-1196));
      g.lineTo(lx(px), ly(-1135));
      g.stroke();
    }

    // Heavy Timber Post-and-Beam Joinery, Horizontal Girts & Diagonal Wood-Pegged Braces!
    g.fillStyle = '#1e1312';
    g.fillRect(lx(28832), ly(-1034), 526, 9);
    g.fillRect(lx(28832), ly(-1138), 526, 11);
    g.fillRect(lx(28932), ly(-1200), 382, 8);
    g.fillRect(lx(28932), ly(-1308), 382, 10);
    for (const cx of [28835, 29010, 29190, 29350]) {
      g.fillRect(lx(cx) - 7, ly(-1140), 14, 190);
      g.fillStyle = '#472c24';
      g.fillRect(lx(cx) - 4, ly(-1138), 3, 186);
      g.fillStyle = '#1e1312';
    }
    for (const cx of [28935, 29120, 29305]) {
      g.fillRect(lx(cx) - 7, ly(-1310), 14, 175);
      g.fillStyle = '#472c24';
      g.fillRect(lx(cx) - 4, ly(-1308), 3, 171);
      g.fillStyle = '#1e1312';
    }

    // Warm Backlit Rice-Paper Shoji Windows (with interior wooden gear shadows!)
    drawShojiWindow(28875, -1096, 56, 60, false);
    drawShojiWindow(29055, -1096, 70, 60, true);
    drawShojiWindow(29230, -1096, 56, 60, true);
    drawShojiWindow(28995, -1264, 58, 56, false);
    drawShojiWindow(29168, -1264, 68, 56, true);

    // Mill Entrance Porch Props: Stacked Japanese Sake / Flour Casks & Coiled Hemp Rope at Ground Level!
    const drawCask = (wx: number, wy: number) => {
      const cx = lx(wx);
      const cy = ly(wy);
      g.fillStyle = '#5a3929';
      g.strokeStyle = '#180f0d';
      g.lineWidth = 1.6;
      g.beginPath();
      g.roundRect(cx - 13, cy - 30, 26, 30, 5);
      g.fill();
      g.stroke();
      g.fillStyle = '#9a8056';
      g.fillRect(cx - 13, cy - 23, 26, 3.5);
      g.fillRect(cx - 13, cy - 10, 26, 3.5);
    };
    drawCask(28756, -784);
    drawCask(28784, -784);
    drawCask(28770, -813);

    // Heavy Cross-Braced Timber Aqueduct Support Trestle (x = 29215 .. 29565, y = -1188)
    g.fillStyle = '#2d1c19';
    g.fillRect(lx(29545), ly(-1188), 15, 408);
    g.fillRect(lx(29375), ly(-1188), 13, 240);
    g.fillStyle = '#4e3126';
    g.fillRect(lx(29548), ly(-1188), 4, 408);
    g.strokeStyle = '#241614';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(lx(29382), ly(-952));
    g.lineTo(lx(29550), ly(-1175));
    g.moveTo(lx(29550), ly(-952));
    g.lineTo(lx(29382), ly(-1175));
    g.stroke();
    // Iron bolt gusset plates on trestle joints
    g.fillStyle = '#243042';
    for (const [gx, gy] of [[29545, -1182], [29375, -1182], [29466, -1064]]) {
      g.fillRect(lx(gx) - 3, ly(gy) - 3, 18, 14);
    }

    // 4. ORNATE CURVED KAWARA TILE ROOFS & KŌRAN BALCONIES
    g.fillStyle = '#291a18';
    g.fillRect(lx(28712), ly(-868), 12, 86);
    g.fillRect(lx(28868), ly(-868), 12, 86);
    drawCurvedRoof(28695, 28895, -866, 28, true);

    drawTimberBalcony(28925, 29350, -952, true);
    drawCurvedRoof(28750, 28965, -1040, 30, true);
    drawTimberBalcony(28975, 29215, -1122, true);
    drawTimberBalcony(29215, 29565, -1188, false);
    drawCurvedRoof(28920, 29340, -1276, 50, true);
    drawTimberBalcony(29050, 29400, -1448, true);

    // Ornate Spring-Shrine Pavilion sheltering the Upper Sluice Gate + Sacred Shimenawa Rope & Shide!
    g.fillStyle = '#2d1c19';
    g.fillRect(lx(29155), ly(-1560), 11, 114);
    g.fillRect(lx(29255), ly(-1560), 11, 114);
    drawCurvedRoof(29125, 29290, -1556, 34, true);
    // Braided straw Shimenawa rope with crisp white zigzag paper Shide under the Sluice Shrine eave!
    g.strokeStyle = '#c8a868';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(lx(29162), ly(-1544));
    g.quadraticCurveTo(lx(29210), ly(-1534), lx(29258), ly(-1544));
    g.stroke();
    g.fillStyle = '#eef6ff';
    for (const sx of [29182, 29210, 29238]) {
      g.beginPath();
      g.moveTo(lx(sx), ly(-1538));
      g.lineTo(lx(sx - 4), ly(-1528));
      g.lineTo(lx(sx + 2), ly(-1526));
      g.lineTo(lx(sx - 2), ly(-1518));
      g.lineTo(lx(sx + 5), ly(-1525));
      g.lineTo(lx(sx + 1), ly(-1529));
      g.closePath();
      g.fill();
    }

    // 5. HEAVY IRON-BOLTED OVERHANGING CEDAR CRANE BOOM EXTENDING TO THE CLIFF-LIFT (y = -1216)
    g.fillStyle = '#36211b';
    g.fillRect(lx(29440), ly(-1218), 578, 24);
    g.fillStyle = '#58382c';
    g.fillRect(lx(29440), ly(-1218), 578, 7);
    g.strokeStyle = 'rgba(176, 224, 255, 0.42)';
    g.lineWidth = 1.8;
    g.strokeRect(lx(29440), ly(-1218), 578, 24);
    // Forged-iron reinforcement straps bolted along the crane boom
    g.fillStyle = '#243044';
    for (let bx = 29485; bx <= 29970; bx += 78) {
      g.fillRect(lx(bx), ly(-1220), 10, 28);
      g.fillStyle = '#9cb4cc';
      g.fillRect(lx(bx) + 3.5, ly(-1214), 3, 3);
      g.fillRect(lx(bx) + 3.5, ly(-1202), 3, 3);
      g.fillStyle = '#243044';
    }
    // Heavy diagonal crane boom support struts & steel cross-tie
    g.strokeStyle = '#2a1a17';
    g.lineWidth = 13;
    g.beginPath();
    g.moveTo(lx(29690), ly(-784));
    g.lineTo(lx(29755), ly(-1206));
    g.moveTo(lx(29755), ly(-960));
    g.lineTo(lx(29915), ly(-1206));
    g.stroke();
    g.strokeStyle = '#523428';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(lx(29692), ly(-788));
    g.lineTo(lx(29756), ly(-1204));
    g.moveTo(lx(29758), ly(-962));
    g.lineTo(lx(29914), ly(-1204));
    g.stroke();

    this.millHouseCanvas = c;
  }

  /**
   * Pre-bakes the Hero Giant Mossy Wooden Waterwheel (r = 122px) with double laminated cedar rims,
   * inner wooden drive gear-ring, 16 carved overshot scoop buckets, forged-iron tie-plates,
   * glistening wet moonlight highlights, lush river moss & sunburst cast-iron axle hub!
   */
  private bakeWaterwheelSprite(): void {
    if (typeof document === 'undefined') return;
    const pad = 28;
    const size = (WHEEL_R + pad) * 2;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    if (!g) return;

    const half = size * 0.5;
    g.translate(half, half);

    // 1. Inner Wooden Cog-Drive Ring (meshes with mill-house interior gear shaft!)
    g.strokeStyle = '#2b1b16';
    g.lineWidth = 12;
    g.beginPath();
    g.arc(0, 0, 56, 0, Math.PI * 2);
    g.stroke();
    for (let t = 0; t < 20; t++) {
      const a = (t / 20) * Math.PI * 2;
      g.save();
      g.rotate(a);
      g.fillStyle = '#4f3227';
      g.fillRect(-3.5, -67, 7, 9);
      g.restore();
    }

    // 2. 8 Heavy Cross-Braced Aged-Cedar Spokes with iron corner gussets
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      g.save();
      g.rotate(a);
      g.fillStyle = '#3d251d';
      g.fillRect(-8, -WHEEL_R + 8, 16, WHEEL_R - 8);
      g.fillStyle = '#684434';
      g.fillRect(-6, -WHEEL_R + 10, 4.5, WHEEL_R - 12);
      g.fillStyle = 'rgba(178, 224, 255, 0.22)';
      g.fillRect(-6, -WHEEL_R + 10, 1.5, WHEEL_R - 12);
      g.strokeStyle = '#140c0c';
      g.lineWidth = 1.6;
      g.strokeRect(-8, -WHEEL_R + 8, 16, WHEEL_R - 8);
      // Forged iron strap band halfway along spoke
      g.fillStyle = '#243044';
      g.fillRect(-9, -76, 18, 7);
      g.restore();
    }

    // 3. Double Laminated Cedar Wheel Rim + Iron Hoop Bands + Wet Moonlight Glaze
    g.strokeStyle = '#2d1c16';
    g.lineWidth = 26;
    g.beginPath();
    g.arc(0, 0, WHEEL_R - 15, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = '#5c3b2e';
    g.lineWidth = 15;
    g.beginPath();
    g.arc(0, 0, WHEEL_R - 15, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = '#754e3c';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(0, 0, WHEEL_R - 18, 0, Math.PI * 2);
    g.stroke();

    // Inner & Outer forged-iron tire bands
    g.strokeStyle = '#202a3b';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(0, 0, WHEEL_R - 2, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(186, 232, 255, 0.45)';
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(0, 0, WHEEL_R - 27, 0, Math.PI * 2);
    g.stroke();

    // 4. 16 Carved Wooden Overshot Scoop Buckets, Riveted Tie-Plates & Lush River Moss!
    for (let b = 0; b < 16; b++) {
      const a = (b / 16) * Math.PI * 2;
      g.save();
      g.rotate(a);
      // Angled wooden bucket scoop with dark inner shadow & wet top lip
      g.fillStyle = '#472c22';
      g.strokeStyle = '#150d0c';
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(-8, -WHEEL_R + 24);
      g.lineTo(13, -WHEEL_R - 8);
      g.lineTo(22, -WHEEL_R - 3);
      g.lineTo(2, -WHEEL_R + 27);
      g.closePath();
      g.fill();
      g.stroke();

      // Moonlight glint on wet bucket edge
      g.strokeStyle = 'rgba(188, 236, 255, 0.45)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(-4, -WHEEL_R + 22);
      g.lineTo(13, -WHEEL_R - 6);
      g.stroke();

      // Iron tie-plate & twin shiny rivets
      g.fillStyle = '#253146';
      g.fillRect(-5, -WHEEL_R + 9, 10, 11);
      g.fillStyle = '#b4cee8';
      g.beginPath();
      g.arc(0, -WHEEL_R + 12, 1.9, 0, Math.PI * 2);
      g.arc(0, -WHEEL_R + 17, 1.9, 0, Math.PI * 2);
      g.fill();

      // Clinging emerald river moss & tiny fern fronds on alternate buckets
      if (b % 2 === 0) {
        g.fillStyle = 'rgba(38, 142, 112, 0.72)';
        g.beginPath();
        g.ellipse(8, -WHEEL_R + 4, 9, 4.2, 0.35, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(98, 210, 168, 0.45)';
        g.beginPath();
        g.ellipse(6, -WHEEL_R + 2, 4.5, 2, 0.35, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    // 5. Ornate Cast-Iron Sunburst Drive Axle Hub with 8 Hex Bolts
    g.fillStyle = '#1a2232';
    g.strokeStyle = '#9ec0e0';
    g.lineWidth = 2.6;
    g.beginPath();
    g.arc(0, 0, 28, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#2c3a52';
    g.beginPath();
    g.arc(0, 0, 18, 0, Math.PI * 2);
    g.fill();
    for (let h = 0; h < 8; h++) {
      const a = (h / 8) * Math.PI * 2;
      g.fillStyle = '#c4dcf2';
      g.beginPath();
      g.arc(Math.cos(a) * 22, Math.sin(a) * 22, 2.2, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#d8b46e';
    g.beginPath();
    g.arc(0, 0, 7, 0, Math.PI * 2);
    g.fill();

    this.waterwheelCanvas = c;
  }

  /**
   * Pre-bakes THREE Ultra-Detailed Studio Mechanical Wheel Sprites (Locked 60 FPS!):
   *  1. `liftPulleyCanvas` (88x88): Heavy grooved laminated cedar & riveted forged-iron Lift Crane Pulley Wheel
   *  2. `guideGearCanvas` (58x58): 12-tooth forged-iron & aged-bronze cogged transfer gear / cable sheave
   *  3. `crankWheelCanvas` (56x56): Ornate Edo-period 6-spoke forged-iron Sluice Handwheel with turned cedar grip
   */
  private bakeAuxWheelSprites(): void {
    if (typeof document === 'undefined') return;

    // 1. HERO TOP CLIFF-LIFT PULLEY WHEEL (88x88)
    {
      const sz = 88;
      const c = document.createElement('canvas');
      c.width = sz;
      c.height = sz;
      const g = c.getContext('2d');
      if (g) {
        g.translate(sz * 0.5, sz * 0.5);
        const R = 33;

        // Deep outer cast-iron grooved rope flange + moonlight metallic rim!
        g.fillStyle = '#141c2a';
        g.beginPath();
        g.arc(0, 0, R + 5, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#9bb8d6';
        g.lineWidth = 2;
        g.stroke();

        // Recessed grooved iron channel
        g.strokeStyle = '#253348';
        g.lineWidth = 5;
        g.beginPath();
        g.arc(0, 0, R + 1.5, 0, Math.PI * 2);
        g.stroke();

        // Laminated aged-cedar wooden wheel body with inner bevel
        const woodG = g.createRadialGradient(-4, -4, 4, 0, 0, R);
        woodG.addColorStop(0, '#6a4434');
        woodG.addColorStop(0.7, '#4a2d22');
        woodG.addColorStop(1, '#2b1914');
        g.fillStyle = woodG;
        g.beginPath();
        g.arc(0, 0, R - 2, 0, Math.PI * 2);
        g.fill();

        // Cut out 8 deep dark recessed spoked windows to give real 3D spoked depth!
        for (let s = 0; s < 8; s++) {
          const a0 = (s / 8) * Math.PI * 2 + 0.14;
          const a1 = ((s + 1) / 8) * Math.PI * 2 - 0.14;
          g.fillStyle = '#0d1422';
          g.beginPath();
          g.arc(0, 0, R - 9, a0, a1);
          g.arc(0, 0, 13, a1, a0, true);
          g.closePath();
          g.fill();
          g.strokeStyle = 'rgba(182, 224, 255, 0.25)';
          g.lineWidth = 1;
          g.stroke();
        }

        // Brass perimeter rivets around the wooden rim!
        for (let r = 0; r < 8; r++) {
          const a = (r / 8) * Math.PI * 2;
          g.fillStyle = '#e5be68';
          g.beginPath();
          g.arc(Math.cos(a) * (R - 5.5), Math.sin(a) * (R - 5.5), 2.1, 0, Math.PI * 2);
          g.fill();
        }

        // Heavy Bolted Forged-Iron Center Hub Boss with 6 Hex Bolts & Brass Pin
        g.fillStyle = '#1b2434';
        g.strokeStyle = '#9ec0e0';
        g.lineWidth = 1.8;
        g.beginPath();
        g.arc(0, 0, 12.5, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        for (let h = 0; h < 6; h++) {
          const a = (h / 6) * Math.PI * 2;
          g.fillStyle = '#cbdcf0';
          g.beginPath();
          g.arc(Math.cos(a) * 8.5, Math.sin(a) * 8.5, 1.4, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = '#e8c474';
        g.beginPath();
        g.arc(0, 0, 4.2, 0, Math.PI * 2);
        g.fill();

        this.liftPulleyCanvas = c;
      }
    }

    // 2. 12-TOOTH FORGED-IRON & BRONZE COGGED TRANSFER GEAR / SHEAVE (58x58)
    {
      const sz = 58;
      const c = document.createElement('canvas');
      c.width = sz;
      c.height = sz;
      const g = c.getContext('2d');
      if (g) {
        g.translate(sz * 0.5, sz * 0.5);
        // 12 precision forged-iron gear teeth
        for (let t = 0; t < 12; t++) {
          const a = (t / 12) * Math.PI * 2;
          g.save();
          g.rotate(a);
          g.fillStyle = '#2d3c54';
          g.strokeStyle = '#0e1420';
          g.lineWidth = 1.2;
          g.beginPath();
          g.roundRect(-3.2, -26, 6.4, 7, 1.5);
          g.fill();
          g.stroke();
          g.restore();
        }
        // Main forged steel gear rim + aged bronze inner ring
        g.fillStyle = '#222f44';
        g.strokeStyle = '#9dbcd8';
        g.lineWidth = 1.8;
        g.beginPath();
        g.arc(0, 0, 20, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.strokeStyle = '#b48a4a';
        g.lineWidth = 2.6;
        g.beginPath();
        g.arc(0, 0, 15.5, 0, Math.PI * 2);
        g.stroke();
        // 6 recessed dark spoke cutouts
        for (let s = 0; s < 6; s++) {
          const a0 = (s / 6) * Math.PI * 2 + 0.18;
          const a1 = ((s + 1) / 6) * Math.PI * 2 - 0.18;
          g.fillStyle = '#0d1320';
          g.beginPath();
          g.arc(0, 0, 13.5, a0, a1);
          g.arc(0, 0, 7, a1, a0, true);
          g.closePath();
          g.fill();
        }
        // Brass axle hub & center bolt
        g.fillStyle = '#d4aa58';
        g.strokeStyle = '#18100d';
        g.lineWidth = 1.4;
        g.beginPath();
        g.arc(0, 0, 6.2, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = '#fff0b8';
        g.beginPath();
        g.arc(-1.5, -1.5, 1.8, 0, Math.PI * 2);
        g.fill();

        this.guideGearCanvas = c;
      }
    }

    // 3. ORNATE EDO-PERIOD FORGED-IRON SLUICE CRANK HANDWHEEL (56x56)
    {
      const sz = 56;
      const c = document.createElement('canvas');
      c.width = sz;
      c.height = sz;
      const g = c.getContext('2d');
      if (g) {
        g.translate(sz * 0.5, sz * 0.5);
        // Sculpted 6 curved S-spokes
        for (let s = 0; s < 6; s++) {
          const a = (s / 6) * Math.PI * 2;
          g.save();
          g.rotate(a);
          g.strokeStyle = '#141c28';
          g.lineWidth = 5;
          g.beginPath();
          g.moveTo(0, 0);
          g.quadraticCurveTo(6, -9, 0, -19);
          g.stroke();
          g.strokeStyle = '#7e98b4';
          g.lineWidth = 2.4;
          g.stroke();
          g.restore();
        }
        // Beveled outer cast-iron handwheel rim with moonlight specular sheen
        g.strokeStyle = '#141c2a';
        g.lineWidth = 7.5;
        g.beginPath();
        g.arc(0, 0, 19, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = '#8aa4c2';
        g.lineWidth = 3.6;
        g.stroke();
        g.strokeStyle = 'rgba(220, 242, 255, 0.72)';
        g.lineWidth = 1.3;
        g.beginPath();
        g.arc(0, 0, 20.5, -Math.PI * 0.8, Math.PI * 0.1);
        g.stroke();
        // Ornate brass center shaft boss + square iron keyway
        g.fillStyle = '#253246';
        g.strokeStyle = '#e5be68';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, 0, 7, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = '#ffe598';
        g.fillRect(-2.5, -2.5, 5, 5);
        // Turned hardwood cedar hand-crank grip knob with brass cap!
        g.fillStyle = '#6c422c';
        g.strokeStyle = '#180f0d';
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(19, 0, 5.5, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = '#f2cc72';
        g.beginPath();
        g.arc(19, 0, 2.2, 0, Math.PI * 2);
        g.fill();

        this.crankWheelCanvas = c;
      }
    }
  }

  /**
   * Pre-bakes a Museum-Grade, Ultra-Detailed Craggy Mossy Mountain Rockslide Boulder (96x96)
   * with angular chiseled granite facets, deep geological fracture cracks, chipped quartz mineral
   * speckles, Full-Moon silver-blue rim light, lush emerald moss cushion & fallen sakura petals!
   */
  private bakeBoulderSprite(): void {
    if (typeof document === 'undefined') return;
    const sz = 96;
    const c = document.createElement('canvas');
    c.width = sz;
    c.height = sz;
    const g = c.getContext('2d');
    if (!g) return;

    g.translate(sz * 0.5, sz * 0.5);

    // 1. Craggy 12-point organic granite boulder silhouette
    const traceBoulder = () => {
      g.beginPath();
      g.moveTo(-30, 8);
      g.lineTo(-32, -8);
      g.lineTo(-22, -23);
      g.lineTo(-8, -30);
      g.lineTo(10, -29);
      g.lineTo(25, -20);
      g.lineTo(32, -4);
      g.lineTo(29, 14);
      g.lineTo(18, 26);
      g.lineTo(-2, 29);
      g.lineTo(-20, 25);
      g.closePath();
    };

    const baseGrad = g.createLinearGradient(-28, -30, 28, 30);
    baseGrad.addColorStop(0.0, '#5a7696');
    baseGrad.addColorStop(0.38, '#364d68');
    baseGrad.addColorStop(0.75, '#1e2e44');
    baseGrad.addColorStop(1.0, '#101a2a');
    g.fillStyle = baseGrad;
    traceBoulder();
    g.fill();

    // Clip all chiseled granite facets, dark cracks & mineral flecks cleanly inside the boulder!
    g.save();
    traceBoulder();
    g.clip();

    // Multi-layered chiseled stone plane facets (top-left moonlit -> deep right-bottom shadow!)
    // Bright top-crown moonlit facet
    g.fillStyle = '#7393b6';
    g.beginPath();
    g.moveTo(-24, -22);
    g.lineTo(-8, -30);
    g.lineTo(11, -29);
    g.lineTo(18, -16);
    g.lineTo(-2, -10);
    g.lineTo(-18, -12);
    g.closePath();
    g.fill();

    // Crisp silver-moonlight specular edge along top-right & top-left ridge
    g.fillStyle = 'rgba(210, 238, 255, 0.52)';
    g.beginPath();
    g.moveTo(-18, -22);
    g.lineTo(-7, -28);
    g.lineTo(10, -27);
    g.lineTo(14, -22);
    g.lineTo(-4, -20);
    g.closePath();
    g.fill();

    // Mid-left angular slate plane
    g.fillStyle = '#47617f';
    g.beginPath();
    g.moveTo(-32, -8);
    g.lineTo(-18, -12);
    g.lineTo(-4, 2);
    g.lineTo(-14, 18);
    g.lineTo(-30, 8);
    g.closePath();
    g.fill();

    // Mid-right shaded basalt face
    g.fillStyle = '#25374e';
    g.beginPath();
    g.moveTo(18, -16);
    g.lineTo(32, -4);
    g.lineTo(29, 14);
    g.lineTo(10, 12);
    g.lineTo(6, -6);
    g.closePath();
    g.fill();

    // Deep underbelly ambient shadow crevice
    g.fillStyle = '#111b2c';
    g.beginPath();
    g.moveTo(-22, 24);
    g.lineTo(-10, 14);
    g.lineTo(10, 12);
    g.lineTo(28, 16);
    g.lineTo(18, 29);
    g.lineTo(-4, 31);
    g.closePath();
    g.fill();

    // Hand-inked deep geological fracture cracks & chiseled bevel lines
    g.strokeStyle = 'rgba(10, 15, 26, 0.78)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(-18, -12);
    g.lineTo(-2, -10);
    g.lineTo(18, -16);
    g.moveTo(-2, -10);
    g.lineTo(6, -6);
    g.lineTo(10, 12);
    g.lineTo(-10, 14);
    g.lineTo(-4, 2);
    g.lineTo(-18, -12);
    g.moveTo(-16, 4);
    g.lineTo(-24, 14);
    g.moveTo(14, -4);
    g.lineTo(24, 4);
    g.stroke();

    // Bright pale moonlight edge-highlights alongside major fracture ridges
    g.strokeStyle = 'rgba(196, 232, 255, 0.42)';
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(-17, -13);
    g.lineTo(-2, -11);
    g.lineTo(16, -17);
    g.moveTo(-3, 2);
    g.lineTo(8, 11);
    g.stroke();

    // Scattered quartz & mineral grain speckles across granite surface
    const specks = [
      [-14, -18, 1.4, '#d2e8ff'],
      [4, -22, 1.2, '#e2f2ff'],
      [-22, 0, 1.3, '#8fb2d4'],
      [14, 2, 1.5, '#121d2e'],
      [-6, 10, 1.4, '#92b6d8'],
      [20, -10, 1.2, '#b6d4f0'],
      [2, 20, 1.3, '#547092'],
      [-12, 20, 1.1, '#7898ba'],
    ] as const;
    for (const [sx, sy, sr, sc] of specks) {
      g.fillStyle = sc;
      g.beginPath();
      g.arc(sx, sy, sr, 0, Math.PI * 2);
      g.fill();
    }

    // Lush layered emerald mountain moss cap + creeping vine tendril + fallen sakura petals!
    g.fillStyle = '#1d6658';
    g.beginPath();
    g.ellipse(-6, -24, 16, 7.5, -0.18, 0, Math.PI * 2);
    g.ellipse(8, -22, 10, 5.5, 0.22, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#369a80';
    g.beginPath();
    g.ellipse(-8, -25, 11, 4.5, -0.18, 0, Math.PI * 2);
    g.ellipse(6, -24, 6.5, 3.2, 0.22, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#7de0ba';
    g.beginPath();
    g.ellipse(-10, -26.5, 5, 1.8, -0.15, 0, Math.PI * 2);
    g.fill();
    // Creeping emerald moss tendril & tiny pink fallen sakura petals on top of boulder!
    g.strokeStyle = '#2c826c';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-14, -20);
    g.quadraticCurveTo(-22, -10, -18, 2);
    g.moveTo(10, -19);
    g.quadraticCurveTo(18, -11, 15, -2);
    g.stroke();
    g.fillStyle = '#ffd2e6';
    g.beginPath();
    g.ellipse(-2, -25, 2.8, 1.5, 0.4, 0, Math.PI * 2);
    g.ellipse(8, -23, 2.4, 1.3, -0.3, 0, Math.PI * 2);
    g.fill();

    g.restore();

    // Crisp outer ink outline + subtle silver moonlight top-rim glow
    g.strokeStyle = '#0c1220';
    g.lineWidth = 2.2;
    traceBoulder();
    g.stroke();

    this.boulderCanvas = c;
  }

  /**
   * Pre-bakes the Ultra-Detailed Underwater Moonlit Riverbed & Lush Mossy Riverbank Ground
   * (world x = 29700 .. 33500, y = 220 .. 580) refracted live beneath the PixiJS WebGL Theme 3 River!
   */
  private bakeRiverbedSprite(): void {
    if (typeof document === 'undefined') return;
    const originX = 29700;
    const originY = 220;
    const w = 3800;
    const h = 360;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return;

    const lx = (wx: number) => wx - originX;
    const ly = (wy: number) => wy - originY;
    let seed = 55391;
    const rng = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // 1. Rich Multi-Depth Underwater Riverbed Canyon Gradient (y = RIVER_WATER_Y .. 580)
    const bedG = g.createLinearGradient(0, ly(RIVER_WATER_Y), 0, h);
    bedG.addColorStop(0.0, '#102d54');
    bedG.addColorStop(0.28, '#0b203f');
    bedG.addColorStop(0.65, '#07142b');
    bedG.addColorStop(1.0, '#030916');
    g.fillStyle = bedG;
    g.fillRect(0, ly(RIVER_WATER_Y), w, h - ly(RIVER_WATER_Y));

    // 2. Layered Submerged River-Bed Rock Ridges & Smooth Moonlit River Pebbles (visible via WebGL refraction!)
    for (let i = 0; i < 42; i++) {
      const rx = 60 + i * 90 + (rng() - 0.5) * 44;
      const ry = ly(365 + rng() * 165);
      const rw = 28 + rng() * 54;
      const rh = 11 + rng() * 18;
      g.fillStyle = i % 3 === 0 ? '#143356' : i % 2 === 0 ? '#0f2746' : '#1a3f62';
      g.beginPath();
      g.ellipse(rx, ry, rw, rh, (rng() - 0.5) * 0.25, 0, Math.PI * 2);
      g.fill();
      // Soft underwater cyan caustic rim on upper pebble edges
      g.strokeStyle = 'rgba(110, 210, 245, 0.22)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(rx, ry, rw * 0.72, Math.PI * 1.15, Math.PI * 1.85);
      g.stroke();
    }

    // 3. Underwater Swaying Kelp / River-Grass Ribbons & Bioluminescent Cyan Moon-Stones!
    for (let k = 0; k < 56; k++) {
      const kx = 40 + k * 66 + (rng() - 0.5) * 32;
      const ky = ly(440 + rng() * 115);
      const kh = 32 + rng() * 64;
      g.strokeStyle = k % 2 === 0 ? 'rgba(32, 134, 118, 0.48)' : 'rgba(46, 168, 148, 0.36)';
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(kx, ky);
      g.quadraticCurveTo(kx + 12, ky - kh * 0.5, kx - 5, ky - kh);
      g.stroke();
      if (k % 4 === 0) {
        g.fillStyle = 'rgba(130, 242, 255, 0.52)';
        g.beginPath();
        g.arc(kx + 6, ky - 4, 3.2, 0, Math.PI * 2);
        g.fill();
      }
    }

    // 4. Riverbank Mossy Boulders, Tall Moonlit Reeds & Glowing River Lilies around the Western Quay & Pier Pilings!
    const bankRocks = [
      [29735, 298, 42, 24],
      [29795, 306, 36, 18],
      [29875, 308, 30, 16],
      [29970, 310, 34, 18],
      [30115, 308, 40, 20],
      [30260, 312, 32, 16],
    ] as const;
    for (const [bx, by, brx, bry] of bankRocks) {
      g.fillStyle = '#1b314a';
      g.strokeStyle = '#09111e';
      g.lineWidth = 1.8;
      g.beginPath();
      g.ellipse(lx(bx), ly(by), brx, bry, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = '#247466';
      g.beginPath();
      g.ellipse(lx(bx) - 3, ly(by) - bry * 0.48, brx * 0.68, bry * 0.36, -0.1, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(176, 228, 255, 0.45)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(lx(bx), ly(by), brx * 0.85, Math.PI * 1.15, Math.PI * 1.85);
      g.stroke();
    }

    // Tall riverside cattail reeds & glowing moon-blossom blades near the Quay & Pier!
    for (const rx of [29724, 29748, 29818, 29886, 29962, 30138, 30248]) {
      for (let b = -2; b <= 2; b++) {
        const bx = lx(rx + b * 5);
        const bh = 38 + Math.abs(b) * 7 + (rx % 13);
        g.strokeStyle = b % 2 === 0 ? '#1f6458' : '#2c8472';
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(bx, ly(306));
        g.quadraticCurveTo(bx + b * 4, ly(306 - bh * 0.55), bx + b * 7, ly(306 - bh));
        g.stroke();
        if (b === 0) {
          g.fillStyle = '#5c3c28';
          g.beginPath();
          g.ellipse(bx, ly(306 - bh + 9), 3.2, 8.5, 0, 0, Math.PI * 2);
          g.fill();
        }
      }
    }

    this.riverbedCanvas = c;
  }

  /**
   * Pre-bakes the Ultra-Detailed Western Cliff Descent Wall, Lift-Shaft Stone Retaining Masonry,
   * Lush Unclipped Miniature Cliffside Pines & Sakura Shrubs ("podi podi gas"), Carved Jizō Shrine Alcoves,
   * Hanging Moss Curtains & Organic Basalt Riverbank!
   * World x = 28380 .. 29920 (w = 1540 -> +165px right margin so mini trees NEVER clip!), y = -784 .. +600 (h = 1384).
   */
  private bakeLowerCliffExtension(): void {
    if (typeof document === 'undefined') return;
    const originX = CLIFF_START_X;
    const originY = CLIFF_TOP_Y;
    const w = 1540;
    const h = 1384;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return;

    const lx = (wx: number) => wx - originX;
    const ly = (wy: number) => wy - originY;

    const wallEdgeX = lx(CLIFF_EDGE_X); // 1375
    // Start cliff rock masonry at y = -555 (overlapping smoothly into Highland ground's lower rock plates at -519!)
    // ZERO destination-in calls -> 100% solid, gap-free photorealistic basalt cliff wall behind every cliff house!
    const lowerStartY = ly(-560);       // 224

    // 1. PHOTOREALISTIC BASALT CLIFF MASS (y = -560 .. +600) with Organic Wavy Top Horizon!
    g.save();
    g.beginPath();
    g.moveTo(0, lowerStartY + 12);
    for (let rx = 0; rx <= wallEdgeX; rx += 36) {
      const wave = Math.sin(rx * 0.022) * 10 + Math.cos(rx * 0.057) * 5;
      g.lineTo(rx, lowerStartY + 12 + wave);
    }
    g.lineTo(wallEdgeX, h);
    g.lineTo(0, h);
    g.closePath();
    g.clip();
    this.paintInterlockingCliffRock(g, 0, lowerStartY, wallEdgeX, h - lowerStartY, 41983, 'right');
    g.restore();

    // 2. CARVED ISHIGAKI STONE LIFT-SHAFT RETAINING WALL & TIMBER LIFT GUIDE RAILS (y = -784 .. +360!)
    const shaftLeft = lx(29692);
    const shaftW = 68;
    const shaftGrad = g.createLinearGradient(shaftLeft, 0, shaftLeft + shaftW, 0);
    shaftGrad.addColorStop(0.0, '#16253c');
    shaftGrad.addColorStop(0.55, '#293f5e');
    shaftGrad.addColorStop(1.0, '#3a577c');
    g.fillStyle = shaftGrad;
    g.fillRect(shaftLeft, 0, shaftW, ly(360));
    for (let sy = 4; sy < ly(350); sy += 30) {
      const off = ((sy / 30) % 2) * 18;
      g.strokeStyle = 'rgba(8, 13, 24, 0.68)';
      g.lineWidth = 1.6;
      g.strokeRect(shaftLeft + off * 0.3, sy, shaftW - off * 0.3, 28);
      g.fillStyle = 'rgba(182, 228, 255, 0.16)';
      g.fillRect(shaftLeft + 2, sy + 1, shaftW - 4, 2);
    }

    // Vertical Heavy Bolted Cedar Lift Guide-Rail Timber anchored along the cliff face!
    g.fillStyle = '#2d1c17';
    g.fillRect(wallEdgeX - 10, 0, 14, ly(275));
    g.fillStyle = '#523428';
    g.fillRect(wallEdgeX - 7, 0, 4, ly(275));
    g.strokeStyle = '#120b0a';
    g.lineWidth = 1.6;
    g.strokeRect(wallEdgeX - 10, 0, 14, ly(275));
    for (let by = 24; by < ly(250); by += 86) {
      g.fillStyle = '#202b3d';
      g.fillRect(wallEdgeX - 24, by, 30, 10);
      g.fillStyle = '#a8c6e4';
      g.beginPath();
      g.arc(wallEdgeX - 16, by + 5, 2.2, 0, Math.PI * 2);
      g.arc(wallEdgeX - 2, by + 5, 2.2, 0, Math.PI * 2);
      g.fill();
    }

    // 3. LEFT-SIDE ARCHITECTURAL STORYTELLING: 3 Museum-Grade Cliffside Japanese Watch-Houses,
    // Ancient Vermilion Torii Mountain Shrines, Exposed Gnarled Roots & Carved Jizō Alcoves!
    this.paintDetailedCliffHouse(g, lx(29510), ly(-515), 166, true, 'left');
    this.paintDetailedCliffHouse(g, lx(29505), ly(-135), 168, false, 'left');
    this.paintDetailedCliffHouse(g, lx(29488), ly(185), 174, true, 'left');

    // Massive Exposed Gnarled Highland Tree Roots snaking down the upper Western Cliff Rock!
    g.strokeStyle = '#1e1210';
    g.lineCap = 'round';
    for (const [rx, ry0, ry1, lw] of [
      [29460, -400, -195, 11],
      [29615, -400, -245, 9],
      [29390, -340, -110, 10],
      [29580, -60, 130, 9],
    ]) {
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(lx(rx), ly(ry0));
      g.bezierCurveTo(lx(rx - 22), ly((ry0 + ry1) * 0.5 - 30), lx(rx + 26), ly((ry0 + ry1) * 0.5 + 30), lx(rx - 6), ly(ry1));
      g.stroke();
      g.strokeStyle = '#4e3124';
      g.lineWidth = lw * 0.36;
      g.stroke();
      g.strokeStyle = '#1e1210';
    }

    // Carved Stone Cliff Shrine Alcoves (Mini Jizō Guardian Statues tucked into the descent wall!)
    for (const sy of [-540, -155, 105]) {
      const ax = lx(29665);
      const ay = ly(sy);
      g.fillStyle = '#080e1c';
      g.beginPath();
      g.arc(ax, ay - 22, 22, Math.PI, Math.PI * 2);
      g.lineTo(ax + 22, ay + 6);
      g.lineTo(ax - 22, ay + 6);
      g.closePath();
      g.fill();
      g.strokeStyle = '#4a6484';
      g.lineWidth = 3.5;
      g.stroke();
      g.fillStyle = '#2d435e';
      g.fillRect(ax - 28, ay + 4, 56, 10);
      g.fillStyle = '#247868';
      g.fillRect(ax - 26, ay + 2, 52, 4);
      g.fillStyle = '#738ca8';
      g.beginPath();
      g.arc(ax, ay - 20, 7.5, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.roundRect(ax - 9, ay - 13, 18, 17, 5);
      g.fill();
      g.fillStyle = '#c82840';
      g.beginPath();
      g.moveTo(ax - 7, ay - 12);
      g.lineTo(ax + 7, ay - 12);
      g.lineTo(ax, ay - 3);
      g.closePath();
      g.fill();
      g.fillStyle = '#ffe594';
      g.beginPath();
      g.arc(ax + 13, ay - 2, 3, 0, Math.PI * 2);
      g.fill();
    }

    // 4. LEFT-SIDE CLIFF DESCENT LUSH FOREST: 10 Dense Staggered Mini Cliff Pines & Weeping Moonlit Sakura Shrubs!
    this.paintOrganicCliffTree(g, lx(29742), ly(-735), 1, false, 0.86);
    this.paintOrganicCliffTree(g, lx(29742), ly(-655), 1, true, 0.96);
    this.paintOrganicCliffTree(g, lx(29738), ly(-558), 1, false, 0.92);
    this.paintOrganicCliffTree(g, lx(29742), ly(-458), 1, true, 0.88);
    this.paintOrganicCliffTree(g, lx(29738), ly(-360), 1, false, 0.94);
    this.paintOrganicCliffTree(g, lx(29744), ly(-245), 1, true, 0.94);
    this.paintOrganicCliffTree(g, lx(29738), ly(-145), 1, false, 0.86);
    this.paintOrganicCliffTree(g, lx(29736), ly(-45), 1, true, 0.94);
    this.paintOrganicCliffTree(g, lx(29738), ly(62), 1, false, 0.92);
    this.paintOrganicCliffTree(g, lx(29732), ly(168), 1, true, 1.04);

    // 5. HANGING CLIFF IVY CURTAINS & GLOWING NIGHT-FLOWERS
    for (const [vx, vy, vh] of [
      [29730, -760, 95],
      [29712, -575, 110],
      [29738, -365, 105],
      [29718, -170, 96],
      [29734, 25, 112],
      [29615, -340, 88],
      [29520, -110, 94],
      [29640, 90, 86],
    ]) {
      g.strokeStyle = 'rgba(38, 148, 120, 0.65)';
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(lx(vx), ly(vy));
      g.quadraticCurveTo(lx(vx + 7), ly(vy + vh * 0.5), lx(vx - 3), ly(vy + vh));
      g.stroke();
      g.fillStyle = '#9ef4ff';
      g.beginPath();
      g.arc(lx(vx + 3), ly(vy + vh * 0.55), 2.5, 0, Math.PI * 2);
      g.arc(lx(vx - 1), ly(vy + vh - 5), 2.1, 0, Math.PI * 2);
      g.fill();
    }

    // Sculpted organic protruding basalt crags & moss cushions softening the western cliff shaft edge (ZERO bright white border line!)
    for (const [cy, crx, cry] of [
      [-710, 13, 24],
      [-510, 15, 26],
      [-310, 14, 24],
      [-110, 16, 28],
      [85, 15, 26],
      [225, 16, 24],
    ]) {
      g.fillStyle = '#16273d';
      g.beginPath();
      g.ellipse(wallEdgeX - 4, ly(cy), crx, cry, -0.06, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#226d5e';
      g.beginPath();
      g.ellipse(wallEdgeX - 2, ly(cy) - cry * 0.55, crx * 0.8, 4.5, 0.1, 0, Math.PI * 2);
      g.fill();
    }

    this.cliffTexCanvas = c;
  }

  public resetAll(): void {
    this.wheelJamCleared = false;
    this.jamClearAnim = 0;
    this.chuteAligned = false;
    this.boulderX = BOULDER_START_X;
    this.boulderY = AQUEDUCT_Y;
    this.boulderVy = 0;
    this.boulderFalling = false;
    this.boulderGone = false;
    this.boulderRot = 0;
    this.chuteTilt = 0.22;
    this.sluiceOpened = false;
    this.sluiceOpenProg = 0;
    this.waterFlowProg = 0;
    this.hasCrankHandle = false;
    this.ropeGrabbed = false;
    this.cableT = 0.04;
    this.cableVel = 0;
    this.cableAutoDir = 0;
    this.ropeAngle = 0;
    this.ropeCooldown = 0;
    this.prevCableInteract = false;
    this.snagCleared = false;
    this.snagRootAnim = 0;
    this.snagShakeTimer = 0;
    this.snagTriggered = false;
    this.damageFlashTimer = 0;
    this.floatNums.length = 0;
    this.wheelAngle = 0;
    this.wheelAngVel = 0;
    this.millPowered = false;

    this.ensureWatchmen();
    for (const w of this.watchmen) {
      w.x = w.spawnX;
      w.y = CRANK_Y;
      w.vx = 0;
      w.facing = -1;
      w.hp = w.maxHp;
      w.alive = true;
      w.state = 'idle';
      w.stateTimer = 0;
      w.attackType = null;
      w.attackHitDone = false;
      w.meleeCooldown = 0.45;
      w.hitFlash = 0;
      w.hitCooldown = 0;
      w.hurtTimer = 0;
      w.deadTimer = 0;
      if (w.fighter) {
        w.fighter.setAction('idle');
        w.fighter.offsetX = 0;
        w.fighter.offsetY = 0;
        w.fighter.homeX = w.x;
        w.fighter.groundY = w.y;
        w.fighter.pose.opacity = 1;
        w.fighter.physicsReady = false;
      }
    }
    if (this.shinobiVfx) {
      this.shinobiVfx.dusts.length = 0;
      this.shinobiVfx.sparks.length = 0;
      this.shinobiVfx.steelArcs.length = 0;
      this.shinobiVfx.thrustStreaks.length = 0;
    }

    this.stage1Done = false;
    this.stage2Done = false;
    this.stage3Done = false;
    this.crateX = BOULDER_START_X;
    this.balanceProgress = 0;
    this.masterLeverProg = 0;

    this.zipActive = false;
    this.zipT = 0;
    this.liftState = 'locked';
    this.liftY = CLIFF_TOP_Y;
    this.liftRideTime = 0;
    this.riverArrived = false;
    this.ferryPromptActive = false;
    this.launchVoyageRequested = false;
    this.introStoryShown = false;
    this.introSubTimer = 0;
    this.toastText = '';
    this.toastTimer = 0;
    this.subtitleText = '';
    this.subtitleSpeaker = '';
    this.particles.length = 0;
  }

  public unlockAllForRiverPreview(): void {
    this.resetAll();
    this.wheelJamCleared = true;
    this.jamClearAnim = 1;
    this.chuteAligned = true;
    this.boulderGone = true;
    this.chuteTilt = 0;
    this.sluiceOpened = true;
    this.sluiceOpenProg = 1;
    this.waterFlowProg = 1;
    this.hasCrankHandle = true;
    this.snagCleared = true;
    this.snagRootAnim = 1;
    this.snagTriggered = true;
    for (const w of this.watchmen) {
      w.hp = 0;
      w.alive = false;
      w.state = 'dead';
      w.deadTimer = 3.0;
    }
    this.millPowered = true;
    this.wheelAngVel = 1.45;
    this.stage1Done = true;
    this.stage2Done = true;
    this.stage3Done = true;
    this.liftState = 'bottom';
    this.liftY = RIVER_PIER_Y;
    this.riverArrived = true;
    this.introStoryShown = true;
  }

  public getAliveWatchmenCount(): number {
    let alive = 0;
    for (const w of this.watchmen) {
      if (w.alive) alive++;
    }
    return alive;
  }

  public hasActiveWatchmenCombat(player: PlayerLike): boolean {
    if (this.getAliveWatchmenCount() <= 0) return false;
    const px = player.x + player.w * 0.5;
    const feetY = player.y + player.h;
    return px >= 29960 && px <= 30540 && feetY <= -1220;
  }

  public isSwingingRope(): boolean {
    return this.ropeGrabbed;
  }

  public getRopeSwingAngle(): number {
    return this.ropeAngle;
  }

  /** Helper: world (x, y) on the sagging 700px Overhead Guard Cable for t in [0, 1]. */
  private getCablePoint(t: number): { x: number; y: number } {
    const u = clamp(t, 0, 1);
    const x = lerp(CABLE_X1, CABLE_X2, u);
    const y = lerp(CABLE_Y1, CABLE_Y2, u) + CABLE_SAG * 4 * u * (1 - u);
    return { x, y };
  }

  /**
   * Method 1 (700px Overhead Guard Pulley Rope Cable):
   * Kael hangs by both hands from the Wooden Pulley Handle & glides smoothly with A/D
   * across the wide moonlit waterfall canyon between the Sluice Dam and Mountain Watch-Outpost!
   */
  public updateRopeSwing(dt: number, player: PlayerLike, keys: InputState): boolean {
    if (this.ropeCooldown > 0) this.ropeCooldown = Math.max(0, this.ropeCooldown - dt);
    const cableInteractEdge = !!(keys.interact && !this.prevCableInteract);
    this.prevCableInteract = !!keys.interact;

    const px = player.x + player.w * 0.5;
    const feetY = player.y + player.h;
    const handY = player.y + 10;

    if (!this.ropeGrabbed) {
      this.ropeAngle = lerp(this.ropeAngle, 0, Math.min(1, dt * 8));
      this.cableVel *= Math.pow(0.05, dt);

      if (this.ropeCooldown <= 0 && !player.isDead && !this.zipActive && px >= CABLE_X1 - 105 && px <= CABLE_X2 + 105 && feetY <= -1320 && feetY >= -1720) {
        // Grab cleanly via [E] near either anchor post (generous 98px radius!) OR by jumping up to catch the cable!
        const nearWestPost = Math.abs(px - CABLE_X1) < 98 && Math.abs(feetY - SLUICE_Y) < 56;
        const nearEastPost = Math.abs(px - CABLE_X2) < 98 && Math.abs(feetY - CRANK_Y) < 56;
        const tProj = clamp((px - CABLE_X1) / (CABLE_X2 - CABLE_X1), 0.02, 0.98);
        const pt = this.getCablePoint(tProj);
        const nearCableMidAir = !player.onGround && px >= CABLE_X1 - 30 && px <= CABLE_X2 + 30 && Math.abs(handY - (pt.y + 20)) < 78;

        if ((cableInteractEdge && (nearWestPost || nearEastPost)) || nearCableMidAir) {
          this.ropeGrabbed = true;
          this.cableT = nearWestPost ? 0.03 : nearEastPost ? 0.97 : tProj;
          this.cableAutoDir = nearWestPost ? 1 : nearEastPost ? -1 : player.vx >= 0 ? 1 : -1;
          this.cableVel = this.cableAutoDir * 240;
          player.facing = this.cableAutoDir;
          player.vx = 0;
          player.vy = 0;
          player.onGround = false;
          audioManager.playWeaponSwitch(false);
          return true;
        }
      }
      return false;
    }

    // Hanging & gliding along the 700px Overhead Guard Pulley Cable!
    const span = CABLE_X2 - CABLE_X1;
    let steer = 0;
    if (keys.left) {
      steer = -1;
      this.cableAutoDir = -1;
      player.facing = -1;
    } else if (keys.right) {
      steer = 1;
      this.cableAutoDir = 1;
      player.facing = 1;
    }

    // Smooth effortless glide: auto-glides toward opposite cliff once grabbed, & A/D accelerates/reverses instantly!
    const activeDir = steer !== 0 ? steer : this.cableAutoDir;
    const targetVel = steer !== 0 ? steer * 380 : activeDir * 290;
    this.cableVel = lerp(this.cableVel, targetVel, Math.min(1, dt * 6.5));
    this.cableT = clamp(this.cableT + (this.cableVel * dt) / span, 0.015, 0.985);

    // Realistic slight body sway trailing behind travel speed
    const targetSway = clamp(-this.cableVel / 620, -0.52, 0.52);
    this.ropeAngle = lerp(this.ropeAngle, targetSway, Math.min(1, dt * 10));

    const pt = this.getCablePoint(this.cableT);
    player.x = pt.x - player.w * 0.5;
    player.y = pt.y + 16;
    player.vx = 0;
    player.vy = 0;
    player.onGround = false;

    // Subtle friction sparks from wooden pulley wheels when gliding!
    if (Math.abs(this.cableVel) > 160 && Math.random() < dt * 14) {
      this.spawnParticles(pt.x, pt.y + 2, 1, '#f4d898', '#bfe6ff', 'spark');
    }

    // Smooth auto-dismount upon arriving at Sluice Bridge (West) or Mountain Watch-Outpost (East)!
    if (this.cableT <= 0.018 && activeDir < 0) {
      this.ropeGrabbed = false;
      this.cableAutoDir = 0;
      this.ropeCooldown = 0.5;
      player.x = 29335 - player.w * 0.5;
      player.y = SLUICE_Y - player.h;
      player.vx = -110;
      player.vy = 0;
      player.onGround = true;
      audioManager.playLand('wood', 240);
      return false;
    }
    if (this.cableT >= 0.982 && activeDir > 0) {
      this.ropeGrabbed = false;
      this.cableAutoDir = 0;
      this.ropeCooldown = 0.5;
      player.x = OUTPOST_X1 + 56 - player.w * 0.5;
      player.y = CRANK_Y - player.h;
      player.vx = 110;
      player.vy = 0;
      player.onGround = true;
      audioManager.playLand('stone', 240);
      return false;
    }

    // Allow clean dismount via [E] only near either cliff platform — NEVER accidentally drop Kael in the middle of the canyon!
    if (cableInteractEdge && (this.cableT < 0.08 || this.cableT > 0.92)) {
      this.ropeGrabbed = false;
      this.cableAutoDir = 0;
      this.ropeCooldown = 0.45;
      if (this.cableT < 0.08) {
        player.x = 29335 - player.w * 0.5;
        player.y = SLUICE_Y - player.h;
        player.vx = -90;
        player.vy = 0;
        player.onGround = true;
        audioManager.playLand('wood', 220);
      } else {
        player.x = OUTPOST_X1 + 56 - player.w * 0.5;
        player.y = CRANK_Y - player.h;
        player.vx = 90;
        player.vy = 0;
        player.onGround = true;
        audioManager.playLand('stone', 220);
      }
      return false;
    }

    return true;
  }

  /**
   * Returns natural flight target for Kiki so she guides Kael through every adventure step!
   */
  public getKikiGuideTarget(): { x: number; y: number } {
    if (!this.wheelJamCleared) {
      return { x: JAM_X, y: JAM_Y - 76 };
    }
    if (!this.chuteAligned) {
      return { x: this.boulderX, y: AQUEDUCT_Y - 88 };
    }
    if (!this.hasCrankHandle) {
      const aliveWatchmen = this.getAliveWatchmenCount();
      if (aliveWatchmen > 0) {
        return { x: 30240, y: CRANK_Y - 108 };
      }
      return { x: CRANK_X, y: CRANK_Y - 88 };
    }
    if (!this.sluiceOpened) {
      return { x: SLUICE_X, y: SLUICE_Y - 86 };
    }
    if (this.liftState === 'snagged') {
      if (!this.snagCleared) {
        return { x: SNAG_ROOT_X + 18, y: SNAG_ROOT_Y - 82 };
      }
      return { x: LIFT_CX, y: this.liftY - 96 };
    }
    if (this.liftState === 'top' || this.liftState === 'descending') {
      return { x: LIFT_CX, y: this.liftY - 96 };
    }
    return { x: 30220, y: RIVER_PIER_Y - 105 };
  }

  public isRidingLiftOrZip(): boolean {
    return this.zipActive || this.liftState === 'descending' || this.liftState === 'ascending';
  }

  /**
   * Live bounds for the GPU WebGL Upper Sluice Spillway Waterfall pouring from the mountain
   * spring Sluice Gate straight down into the Wooden Aqueduct Chute (ZERO white dashed lines!).
   */
  public getMillSpillwayBounds(): { active: boolean; centerX: number; topY: number; bottomY: number; width: number } {
    if (!this.sluiceOpened || this.waterFlowProg <= 0.02) {
      return { active: false, centerX: 29252, topY: -1454, bottomY: -1202, width: 32 };
    }
    const spU = clamp(this.waterFlowProg * 2.2, 0, 1);
    const topY = SLUICE_Y - 10;
    const targetBotY = AQUEDUCT_Y - 12;
    return {
      active: true,
      centerX: 29252,
      topY,
      bottomY: lerp(topY + 20, targetBotY, spU),
      width: 34,
    };
  }

  /**
   * Live bounds for the GPU WebGL Watermill Chute Waterfall pouring off the wooden aqueduct
   * straight onto the Giant Waterwheel buckets (same GLSL shader quality as the main waterfall!).
   */
  public getMillWaterfallBounds(): { active: boolean; centerX: number; topY: number; bottomY: number; width: number } {
    if (!this.sluiceOpened || this.waterFlowProg <= 0.60) {
      return { active: false, centerX: 29492, topY: -1208, bottomY: -1012, width: 44 };
    }
    const fallU = clamp((this.waterFlowProg - 0.60) / 0.36, 0, 1);
    const topY = this.chuteAligned ? AQUEDUCT_Y - 22 : AQUEDUCT_Y + 34;
    const targetBotY = this.chuteAligned ? WHEEL_CY - WHEEL_R + 58 : CLIFF_TOP_Y + 6;
    return {
      active: true,
      centerX: this.chuteAligned ? 29496 : 29482,
      topY,
      bottomY: lerp(topY + 24, targetBotY, fallU),
      width: this.chuteAligned ? 46 : 38,
    };
  }

  public getObjectiveText(): string {
    if (!this.millPowered) {
      if (!this.wheelJamCleared) return 'CHOP FALLEN TREE FROM WATERWHEEL';
      if (!this.chuteAligned) return 'PUSH BOULDER OFF WATER-CHUTE';
      if (!this.hasCrankHandle) {
        const alive = this.getAliveWatchmenCount();
        return alive > 0
          ? `CROSS CABLE • DEFEAT WATCHMEN (${alive} LEFT)`
          : 'TAKE STOLEN IRON SLUICE CRANK [E]';
      }
      if (!this.sluiceOpened) return 'CROSS BACK & OPEN SLUICE GATE [E]';
    }
    if (this.liftState === 'top') {
      return 'WATERMILL RUNNING • RIDE LIFT DOWN [E]';
    }
    if (this.liftState === 'snagged') {
      return !this.snagCleared
        ? 'LIFT SNAGGED! HOP TO LEDGE & CUT ROOT'
        : 'ROOT CUT! RETURN TO THE WOODEN LIFT';
    }
    if (this.liftState === 'descending') {
      return 'DESCENDING TO MOONLIT RIVER...';
    }
    return 'MOONLIT RIVER PIER • JOURNEY AWAITS';
  }

  public getSupportY(x: number, actorFeetY?: number): number | null {
    const feetY = typeof actorFeetY === 'number' ? actorFeetY : CLIFF_TOP_Y;
    let bestY: number | null = null;

    const consider = (y: number, tol = 24): void => {
      if (feetY <= y + tol) {
        if (bestY === null || y < bestY) bestY = y;
      }
    };

    // 1. High Cliff Ground Plateau (x = 28380 .. 29755, y = -784)
    if (x >= CLIFF_START_X - 20 && x <= CLIFF_EDGE_X + 12) {
      if (feetY <= CLIFF_TOP_Y + 64) {
        consider(CLIFF_TOP_Y, 64);
      }
    }

    // 2. Wooden Cliff-Lift Platform
    if (x >= LIFT_X1 - 8 && x <= LIFT_X2 + 8) {
      consider(this.liftY, 34);
    }

    // 3. Lower Moonlit Riverside Timber Pier
    if (x >= 29710 && x <= 30380) {
      consider(RIVER_PIER_Y, 56);
    }

    // 4. Watermill-House Balconies, Curved Roof Eaves & Mossy Cliff Ledges
    for (const pl of this.platforms) {
      if (x >= pl.x1 - 4 && x <= pl.x2 + 4) {
        consider(pl.y, 24);
      }
    }

    return bestY;
  }

  private spawnParticles(
    wx: number,
    wy: number,
    count: number,
    colorA: string,
    colorB: string,
    kind: FloatingParticle['kind'] = 'spark',
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 96) break;
      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'water' ? 35 + Math.random() * 115 : 65 + Math.random() * 185;
      this.particles.push({
        x: wx + (Math.random() - 0.5) * 20,
        y: wy + (Math.random() - 0.5) * 16,
        vx: Math.cos(ang) * spd + (kind === 'water' ? 35 : 0),
        vy: Math.sin(ang) * spd - (kind === 'water' ? 40 : 95),
        r: kind === 'splinter' ? 3.5 + Math.random() * 3.5 : 2.2 + Math.random() * 2.6,
        color: i % 2 === 0 ? colorA : colorB,
        life: 0,
        maxLife: kind === 'water' ? 0.35 + Math.random() * 0.35 : 0.5 + Math.random() * 0.55,
        kind,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
      });
    }
  }

  public update(
    dt: number,
    player: PlayerLike,
    keys: InputState,
    time: number,
    combat: KaelCombatSystemInstance,
    aerialCombo?: KaelAerialComboInstance,
  ): void {
    this.ensureWatchmen();
    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
    if (this.snagShakeTimer > 0) this.snagShakeTimer = Math.max(0, this.snagShakeTimer - dt);
    if (this.damageFlashTimer > 0) this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt * 2.2);
    if (this.introSubTimer > 0) {
      this.introSubTimer = Math.max(0, this.introSubTimer - dt);
      if (this.introSubTimer <= 0 && this.liftState !== 'descending' && this.liftState !== 'snagged') {
        this.subtitleText = '';
        this.subtitleSpeaker = '';
      }
    }

    const interactEdge = !!(keys.interact && !this.prevInteractDown);
    this.prevInteractDown = !!keys.interact;

    // Update particles (splinters, leaves, chain sparks, foaming water spray!)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += (pt.kind === 'leaf' ? 95 : 380) * dt;
      if (typeof pt.rot === 'number' && typeof pt.vrot === 'number') pt.rot += pt.vrot * dt;
    }

    for (let i = this.floatNums.length - 1; i >= 0; i--) {
      const fn = this.floatNums[i];
      fn.life += dt;
      fn.y += fn.vy * dt;
      fn.vy *= Math.pow(0.25, dt);
      if (fn.life >= fn.maxLife) this.floatNums.splice(i, 1);
    }

    const px = player.x + player.w * 0.5;
    const feetY = player.y + player.h;
    const isAttacking =
      !!(combat && typeof combat.isAttacking === 'function' && combat.isAttacking()) ||
      !!(aerialCombo && typeof aerialCombo.isActive === 'function' && aerialCombo.isActive());
    const hasSwords = player.weapon === 'dual-swords';

    // Natural story line from Mira the first time they reach the broken village Watermill-House!
    if (!this.introStoryShown && !this.millPowered && px >= 28620 && px <= 29500) {
      this.introStoryShown = true;
      this.subtitleSpeaker = 'MIRA';
      this.subtitleText =
        '"That\'s our village watermill lift! Kurogane\'s men chained the spring gate — and the storm jammed the wheel!"';
      this.introSubTimer = 6.5;
    }

    // -------------------------------------------------------------------------
    // FAST ROPE-SLIDE BACK DOWN TO MIRA'S LIFT DOCK (once mill is running!)
    // -------------------------------------------------------------------------
    if (this.zipActive) {
      this.zipT = Math.min(1, this.zipT + dt * 0.72);
      const u = this.zipT * this.zipT * (3 - 2 * this.zipT);
      player.x = lerp(this.zipStartX, this.zipEndX, u) - player.w * 0.5;
      player.y = lerp(this.zipStartY, this.zipEndY, u) - player.h;
      player.vx = 0;
      player.vy = 0;
      player.facing = 1;
      player.visualFacing = 1;
      player.onGround = false;
      if (Math.random() < dt * 22) {
        this.spawnParticles(player.x + player.w * 0.5, player.y + 8, 1, '#fff0b8', '#9ee8ff', 'spark');
      }
      if (this.zipT >= 1) {
        this.zipActive = false;
        player.y = CLIFF_TOP_Y - player.h;
        player.onGround = true;
        audioManager.playLand('wood', 320);
        this.toastText = 'Watermill Lift Ready! Step onto the Wooden Lift & press [E] with Mira!';
        this.toastTimer = 4.2;
      }
      return;
    }

    // -------------------------------------------------------------------------
    // CAUSE 1: CLEAR FALLEN STORM-BROKEN CEDAR TRUNK & ROOTS WEDGED IN WATERWHEEL
    // -------------------------------------------------------------------------
    if (!this.wheelJamCleared) {
      const dist = Math.hypot(px - JAM_X, feetY - 30 - (JAM_Y - 26));
      if (dist < 86 && (isAttacking || interactEdge)) {
        this.wheelJamCleared = true;
        this.stage1Done = true;
        this.spawnParticles(JAM_X, JAM_Y - 28, 16, '#6e4532', '#3d251b', 'splinter');
        this.spawnParticles(JAM_X + 12, JAM_Y - 36, 12, '#3d9978', '#7ce0b4', 'leaf');
        audioManager.playWeaponSwitch(true);
        audioManager.playLand('wood', 300);
        this.toastText = !this.chuteAligned
          ? 'Fallen tree cleared from the wheel! Now push the rockslide boulder off the water-chute above!'
          : 'Waterwheel freed! Open the upper mountain spring Sluice Gate!';
        this.toastTimer = 4.4;
      }
    } else {
      this.jamClearAnim = Math.min(1, this.jamClearAnim + dt * 3.0);
    }

    // -------------------------------------------------------------------------
    // CAUSE 2: PUSH FALLEN ROCKSLIDE BOULDER OFF THE TILTED WOODEN WATER-CHUTE
    // -------------------------------------------------------------------------
    if (!this.chuteAligned) {
      const onAqueduct = Math.abs(feetY - AQUEDUCT_Y) < 28 && px >= 29200 && px <= 29575;
      if (onAqueduct) {
        const pushRight = px >= this.boulderX - 58 && px <= this.boulderX - 8 && keys.right;
        if (pushRight) {
          this.boulderX += 118 * dt;
          this.boulderRot += 3.2 * dt;
        } else if (Math.abs(px - this.boulderX) < 88 && (interactEdge || isAttacking)) {
          this.boulderX += 66;
          this.boulderRot += 1.4;
          this.spawnParticles(this.boulderX, AQUEDUCT_Y - 18, 8, '#7ea0b8', '#3c4e64', 'spark');
          audioManager.playLand('stone', 260);
        }
      }
      if (this.boulderX >= BOULDER_FALL_X) {
        this.chuteAligned = true;
        this.stage2Done = true;
        this.boulderFalling = true;
        this.boulderVy = -90;
        audioManager.playLand('stone', 380);
        this.toastText = !this.sluiceOpened
          ? 'Boulder cleared — wooden water-chute aligned! Climb up & open the chained Sluice Gate!'
          : 'Water-chute aligned — rushing mountain water hits the Giant Waterwheel!';
        this.toastTimer = 4.4;
      }
    } else {
      // Wooden water-chute springs smoothly back level over the Giant Waterwheel!
      this.chuteTilt = lerp(this.chuteTilt, 0, Math.min(1, dt * 6.5));
      if (this.boulderFalling && !this.boulderGone) {
        this.boulderVy += 1150 * dt;
        this.boulderX += 135 * dt;
        this.boulderY += this.boulderVy * dt;
        this.boulderRot += 5.2 * dt;
        if (this.boulderY > CLIFF_TOP_Y + 260) {
          this.boulderGone = true;
          this.boulderFalling = false;
        }
      }
    }

    // -------------------------------------------------------------------------
    // IDEA 2: 2 REAL SHADOW-CLAN NIGHT WATCHMEN ON THE CLIFF WATCH-OUTPOST
    // -------------------------------------------------------------------------
    const nearOutpost = px > 29650 && feetY < -1160;
    if (nearOutpost) {
      if (this.shinobiVfx) this.shinobiVfx.update(dt);
      for (const w of this.watchmen) {
        if (w.hitFlash > 0) w.hitFlash = Math.max(0, w.hitFlash - dt);
        if (w.hitCooldown > 0) w.hitCooldown = Math.max(0, w.hitCooldown - dt);
        if (w.meleeCooldown > 0) w.meleeCooldown = Math.max(0, w.meleeCooldown - dt);

        if (!w.alive) {
          if (w.deadTimer > 2.4) continue;
          w.deadTimer += dt;
          if (w.fighter) {
            w.fighter.facing = w.facing;
            w.fighter.hitFlash = w.hitFlash;
            w.fighter.update(dt, time, w.x, w.y);
          }
          continue;
        }

        const prevX = w.x;
        const dx = px - w.x;
        const dy = feetY - w.y;
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);
        w.facing = dx >= 0 ? 1 : -1;

        // Kael Sword / Aerial Strike Hit Check!
        if (isAttacking && w.hitCooldown <= 0 && absDx < (hasSwords ? 114 : 90) && absDy < 78) {
          const dmg = hasSwords ? 38 : 24;
          w.hp = Math.max(0, w.hp - dmg);
          if (typeof player.energy === 'number' && typeof player.maxEnergy === 'number') {
            player.energy = Math.min(player.maxEnergy, player.energy + 1);
          }
          w.hitFlash = 0.24;
          w.hitCooldown = 0.28;
          w.hurtTimer = 0.28;
          w.state = 'hurt';
          w.vx = -w.facing * 125;
          if (w.fighter) w.fighter.setAction('hurt');
          this.floatNums.push({
            x: w.x + (Math.random() - 0.5) * 14,
            y: w.y - 102,
            vy: -72,
            text: hasSwords ? `-${dmg}!` : `-${dmg}`,
            color: hasSwords ? '#ffe26a' : '#dce6f0',
            big: hasSwords,
            life: 0,
            maxLife: 0.72,
          });
          if (this.shinobiVfx) this.shinobiVfx.spawnSteelSparks(w.x, w.y - 52, 8, 1.0);
          window.sakuraAudio?.playHitEnemy?.(hasSwords, true, w.hp <= 0);
          if (w.hp <= 0) {
            w.alive = false;
            w.state = 'dead';
            w.deadTimer = 0;
            if (w.fighter) w.fighter.setAction('dead');
            this.spawnParticles(w.x, w.y - 48, 16, '#ffd878', '#ff647a', 'spark');
            if (this.getAliveWatchmenCount() === 0) {
              window.sakuraAudio?.playVictoryChime?.();
              this.toastText = 'Outpost cleared! Grab the stolen Iron Sluice Crank [E] on the crate!';
              this.toastTimer = 4.6;
            }
            continue;
          }
        }

        if (w.state === 'hurt') {
          w.hurtTimer -= dt;
          w.vx *= Math.pow(0.05, dt);
          if (w.hurtTimer <= 0) {
            w.state = 'idle';
            if (w.fighter) w.fighter.setAction('idle');
          }
        } else if (w.state === 'attack') {
          w.stateTimer += dt;
          const p = clamp(w.stateTimer / w.attackDuration, 0, 1);
          w.vx = p > 0.16 && p < 0.62 ? w.facing * 88 : w.vx * Math.pow(0.06, dt);
          if (!w.attackHitDone && p >= 0.40) {
            w.attackHitDone = true;
            const liveX = w.fighter ? w.fighter.homeX + w.fighter.offsetX : w.x;
            if (!player.isDodging && !player.isDead && Math.abs(px - liveX) <= 112 && absDy < 68 && (px - liveX) * w.facing >= -24) {
              const guarding = !!(player.isGuarding || combat?.guarding);
              if (guarding) {
                if (this.shinobiVfx) this.shinobiVfx.spawnSteelSparks(px + player.facing * 20, feetY - 52, 10, 1.0);
                window.sakuraAudio?.playGuardBlock?.();
                this.floatNums.push({
                  x: px,
                  y: feetY - 104,
                  vy: -60,
                  text: 'GUARD!',
                  color: '#88f2ff',
                  big: false,
                  life: 0,
                  maxLife: 0.65,
                });
                player.vx = -w.facing * -85;
              } else {
                player.hp = Math.max(0, player.hp - 8);
                player.angryTimer = 1.1;
                this.damageFlashTimer = 0.42;
                combat?.triggerHurtRecoil?.(player, w.facing);
                audioManager.playPlayerHurt(false);
                if (this.shinobiVfx) this.shinobiVfx.spawnSteelSparks(px, feetY - 52, 8, 0.9);
                this.floatNums.push({
                  x: px,
                  y: feetY - 104,
                  vy: -64,
                  text: '-8',
                  color: '#ff6e82',
                  big: false,
                  life: 0,
                  maxLife: 0.72,
                });
              }
            }
          }
          if (w.stateTimer >= w.attackDuration) {
            w.state = 'idle';
            w.stateTimer = 0;
            w.meleeCooldown = 0.62;
            if (w.fighter) {
              w.fighter.offsetX = 0;
              w.fighter.offsetY = 0;
              w.fighter.setAction('idle');
            }
          }
        } else {
          // Engage cleanly once Kael lands on the Giant Mountain Peak Watch-Outpost!
          const kaelOnOutpost = px >= 30020 && absDy < 85;
          if (kaelOnOutpost && absDx <= 125 && w.meleeCooldown <= 0) {
            const move = w.moves[w.moveIdx++ % w.moves.length];
            w.state = 'attack';
            w.attackType = move;
            w.stateTimer = 0;
            w.attackDuration = 0.92 / w.attackSpeed;
            w.attackHitDone = false;
            if (w.fighter) w.fighter.setAction(move);
          } else if (kaelOnOutpost && absDx > 125 && absDx < 420) {
            w.state = 'chase';
            w.vx = lerp(w.vx, w.facing * w.speed, clamp(dt * 10, 0, 1));
          } else {
            w.state = 'idle';
            w.vx *= Math.pow(0.06, dt);
          }
        }

        w.x = clamp(w.x + w.vx * dt, w.minX, w.maxX);
        if (!player.isDodging && absDy < 54) {
          const dxP = w.x - px;
          const minDist = 68;
          if (Math.abs(dxP) < minDist) {
            const sgn = Math.abs(dxP) > 0.5 ? (dxP > 0 ? 1 : -1) : player.facing || 1;
            w.x = clamp(px + sgn * minDist, w.minX, w.maxX);
            if (w.vx * sgn < 0) w.vx = 0;
          }
        }

        const moved = Math.abs(w.x - prevX);
        if (w.fighter) {
          if (w.state === 'chase' || w.state === 'idle') {
            if (moved > 0.65) {
              if (w.fighter.state !== 'sprint') w.fighter.setAction('sprint');
            } else if (w.fighter.state !== 'idle') {
              w.fighter.setAction('idle');
            }
          }
          const animDt = w.state === 'attack' ? dt * w.attackSpeed : dt;
          w.fighter.facing = w.facing;
          w.fighter.hitFlash = w.hitFlash;
          w.fighter.update(animDt, time, w.x, w.y);
        }
      }
    }

    // -------------------------------------------------------------------------
    // IDEA 1B: PICK UP STOLEN FORGED-IRON SLUICE CRANK HANDLE ON WATCH-OUTPOST
    // -------------------------------------------------------------------------
    if (!this.hasCrankHandle && Math.abs(px - CRANK_X) < 82 && Math.abs(feetY - CRANK_Y) < 46) {
      if (interactEdge) {
        if (this.getAliveWatchmenCount() > 0) {
          this.toastText = 'Defeat the Shadow-Clan Night Watchmen first to claim the Iron Sluice Crank!';
          this.toastTimer = 3.6;
        } else {
          this.hasCrankHandle = true;
          this.spawnParticles(CRANK_X, CRANK_Y - 46, 22, '#ffe888', '#88f2ff', 'spark');
          audioManager.playWeaponSwitch(true);
          window.sakuraAudio?.playVictoryChime?.();
          this.toastText = 'IRON SLUICE CRANK ACQUIRED! Hang on the Overhead Cable [E] back to the Sluice Gate!';
          this.toastTimer = 5.2;
        }
      }
    }

    // Keep Kael safely inside the Mountain Peak Watch-Outpost eastern cliff rail during combat!
    if (px >= OUTPOST_X1 - 10 && feetY <= -1350 && player.x + player.w > OUTPOST_X2 - 12) {
      player.x = OUTPOST_X2 - 12 - player.w;
      if (player.vx > 0) player.vx = 0;
    }

    // -------------------------------------------------------------------------
    // CAUSE 3: FIT IRON CRANK, SLASH SHADOW-CLAN CHAIN & OPEN UPPER SLUICE GATE
    // -------------------------------------------------------------------------
    if (!this.sluiceOpened) {
      const nearSluice = Math.abs(px - SLUICE_X) < 84 && Math.abs(feetY - SLUICE_Y) < 42;
      if (nearSluice && (interactEdge || isAttacking)) {
        if (!this.hasCrankHandle) {
          if (interactEdge) {
            this.toastText =
              'Sluice Crank Handle missing! Grab Kurogane\'s Overhead Guard Cable [E] east across the gorge!';
            this.toastTimer = 4.8;
            this.subtitleSpeaker = 'KAEL';
            this.subtitleText =
              '"Kurogane\'s guards took the iron crank handle — their supply cable leads right to that mountain peak!"';
            this.introSubTimer = 5.2;
          }
        } else {
          this.sluiceOpened = true;
          this.stage3Done = true;
          this.spawnParticles(SLUICE_X, SLUICE_Y - 38, 24, '#ffd878', '#ff546c', 'spark');
          audioManager.playWeaponSwitch(true);
          window.sakuraAudio?.playTempleBell?.();
          this.toastText =
            this.wheelJamCleared && this.chuteAligned
              ? 'Iron Crank fitted — Sluice Gate opened! Silver water spins the Giant Waterwheel!'
              : 'Sluice Gate opened! Clear the wheel & align the water-chute below so water can spin it!';
          this.toastTimer = 5.0;
        }
      }
    } else {
      this.sluiceOpenProg = Math.min(1, this.sluiceOpenProg + dt * 1.45);
      this.waterFlowProg = Math.min(1, this.waterFlowProg + dt * 1.25);
    }

    // -------------------------------------------------------------------------
    // REAL-TIME WATERWHEEL PHYSICS & AUTOMATIC LIFT UNLOCK WHEN ALL 3 CAUSES RESOLVED
    // -------------------------------------------------------------------------
    const canPowerWheel = this.wheelJamCleared && this.chuteAligned && this.sluiceOpened && this.waterFlowProg > 0.72;
    if (canPowerWheel && !this.millPowered) {
      this.millPowered = true;
      this.liftState = 'top';
      window.sakuraAudio?.playVictoryChime?.();
      this.toastText = 'THE GIANT WATERWHEEL IS TURNING! Ride the Fast Rope-Slide [E] back down to Mira!';
      this.toastTimer = 5.4;
    }

    const targetWheelVel = this.millPowered ? (this.liftState === 'descending' ? 2.1 : 1.45) : 0;
    this.wheelAngVel = lerp(this.wheelAngVel, targetWheelVel, Math.min(1, dt * 1.8));
    this.wheelAngle += this.wheelAngVel * dt;

    // Live foaming water spray droplets flying off spinning waterwheel buckets!
    if (this.sluiceOpened && this.waterFlowProg > 0.65 && Math.random() < dt * 24) {
      const spX = this.chuteAligned ? WHEEL_CX + 18 : 29390;
      const spY = this.chuteAligned ? WHEEL_CY - WHEEL_R + 18 : AQUEDUCT_Y + 46;
      this.spawnParticles(spX, spY, 1, '#e6f7ff', '#9cd8f8', 'water');
    }

    // Fast Rope-Slide trigger from upper sluice dam deck
    if (this.millPowered && Math.abs(px - this.zipStartX) < 76 && Math.abs(feetY - this.zipStartY) < 42 && interactEdge) {
      this.zipActive = true;
      this.zipT = 0;
      audioManager.playWeaponSwitch(true);
      return;
    }

    // -------------------------------------------------------------------------
    // STAGE 4: WATERMILL-POWERED CLIFF-LIFT DESCENT TO GREAT MOONLIT RIVER
    // -------------------------------------------------------------------------
    const onLift = px >= LIFT_X1 - 36 && px <= LIFT_X2 + 24 && Math.abs(feetY - this.liftY) < 38;
    if (this.liftState === 'top' && onLift && interactEdge) {
      this.liftState = 'descending';
      this.liftRideTime = 0;
      this.toastText = 'Waterwheel engaging — descending the Moonlit Cliff with Mira & Kiki...';
      this.toastTimer = 3.6;
      window.sakuraAudio?.playTempleBell?.();
    } else if (this.liftState === 'bottom' && onLift && interactEdge) {
      this.liftState = 'ascending';
      this.liftRideTime = 0;
      this.toastText = 'Riding the Watermill Lift back up to the cliff...';
      this.toastTimer = 3.0;
    }

    if (this.liftState === 'descending') {
      const dur = 10.6;
      this.liftRideTime = Math.min(dur, this.liftRideTime + dt);
      const u = this.liftRideTime / dur;
      const ease = u * u * (3 - 2 * u);
      this.liftY = lerp(CLIFF_TOP_Y, RIVER_PIER_Y, ease);

      // IDEA 3: Mid-Descent Waterfall Cliff-Root Emergency Snag at y = -260!
      if (!this.snagCleared && !this.snagTriggered && this.liftY >= SNAG_LIFT_Y) {
        this.snagTriggered = true;
        this.liftState = 'snagged';
        this.liftY = SNAG_LIFT_Y;
        this.snagShakeTimer = 0.65;
        player.x = clamp(player.x, LIFT_X1 + 24, LIFT_X2 - player.w - 24);
        player.y = this.liftY - player.h;
        player.vx = 0;
        player.vy = 0;
        player.onGround = true;
        this.spawnParticles(LIFT_X2 - 6, SNAG_LIFT_Y - 12, 16, '#8b5e3c', '#bfeaff', 'splinter');
        audioManager.playLand('wood', 420);
        this.toastText = 'LIFT SNAGGED! Hop east onto the Waterfall Ledge & cut the gnarled cliff root!';
        this.toastTimer = 5.4;
        this.subtitleSpeaker = 'MIRA';
        this.subtitleText =
          '"Whoa—! The lift caught on a cliff root by the waterfall! Hop onto that mossy ledge and cut us free!"';
        return;
      }

      player.x = clamp(player.x, LIFT_X1 + 18, LIFT_X2 - player.w - 18);
      player.y = this.liftY - player.h;
      player.vy = 0;
      player.onGround = true;

      if (u < 0.34) {
        this.subtitleSpeaker = 'MIRA';
        this.subtitleText = '"The old waterwheel works again! Look at the full moon shining on the river below!"';
      } else if (u < 0.72) {
        this.subtitleSpeaker = 'KAEL';
        this.subtitleText = '"That root won\'t hold us back. Just a little further down to the lantern pier!"';
      } else {
        this.subtitleSpeaker = 'MIRA';
        this.subtitleText = '"Look! The ferry boat is still moored at the pier! We finally made it!"';
      }

      if (this.liftRideTime >= dur) {
        this.liftState = 'bottom';
        this.liftY = RIVER_PIER_Y;
        this.riverArrived = true;
        this.subtitleText = '';
        this.subtitleSpeaker = '';
        audioManager.playLand('wood', 360);
        window.sakuraAudio?.playVictoryChime?.();
        this.toastText = 'ARRIVED AT THE GREAT MOONLIT RIVER! Walk out onto the Lantern Pier!';
        this.toastTimer = 5.5;
      }
    } else if (this.liftState === 'snagged') {
      // Kael moves & jumps freely between the suspended Wooden Lift and the Waterfall Cliff Ledge!
      this.liftY = SNAG_LIFT_Y;
      if (!this.snagCleared) {
        const distRoot = Math.hypot(px - SNAG_ROOT_X, feetY - 28 - (SNAG_ROOT_Y - 18));
        if (distRoot < 96 && (isAttacking || interactEdge)) {
          this.snagCleared = true;
          this.snagShakeTimer = 0.4;
          this.spawnParticles(SNAG_ROOT_X, SNAG_ROOT_Y - 18, 22, '#6e4532', '#3a2219', 'splinter');
          this.spawnParticles(SNAG_ROOT_X + 10, SNAG_ROOT_Y - 26, 14, '#3d9978', '#bfeaff', 'leaf');
          audioManager.playWeaponSwitch(true);
          audioManager.playLand('wood', 340);
          window.sakuraAudio?.playVictoryChime?.();
          this.toastText = 'CLIFF ROOT SEVERED! Jump back onto the Wooden Lift to resume descending!';
          this.toastTimer = 4.6;
          this.subtitleSpeaker = 'MIRA';
          this.subtitleText = '"The root snapped — we\'re free! Jump back onto the lift, Kael!"';
        }
      } else {
        this.snagRootAnim = Math.min(1, this.snagRootAnim + dt * 3.2);
        // Seamlessly resume descent the instant Kael steps back onto the suspended Lift!
        const backOnLift =
          px >= LIFT_X1 + 6 && px <= LIFT_X2 - 6 && Math.abs(feetY - SNAG_LIFT_Y) < 28 && player.onGround;
        if (backOnLift) {
          this.liftState = 'descending';
          audioManager.playLand('wood', 280);
          this.toastText = 'Resuming descent down to the Great Moonlit River...';
          this.toastTimer = 3.2;
        }
      }

      // Keep Kael safely on the Waterfall Ledge / Lift side & gentle rescue if he slips off!
      if (px > 30208) {
        player.x = 30208 - player.w * 0.5;
        if (player.vx > 0) player.vx = 0;
      }
      if (feetY > SNAG_LIFT_Y + 135) {
        player.x = 29905;
        player.y = SNAG_LIFT_Y - player.h;
        player.vx = 0;
        player.vy = 0;
        player.onGround = true;
        this.toastText = 'Mira caught your hand back onto the lift! Hop onto the eastern mossy ledge!';
        this.toastTimer = 3.0;
      }
    } else if (this.liftState === 'ascending') {
      const dur = 7.2;
      this.liftRideTime = Math.min(dur, this.liftRideTime + dt);
      const u = this.liftRideTime / dur;
      const ease = u * u * (3 - 2 * u);
      this.liftY = lerp(RIVER_PIER_Y, CLIFF_TOP_Y, ease);
      player.x = clamp(player.x, LIFT_X1 + 18, LIFT_X2 - player.w - 18);
      player.y = this.liftY - player.h;
      player.vy = 0;
      player.onGround = true;
      if (this.liftRideTime >= dur) {
        this.liftState = 'top';
        this.liftY = CLIFF_TOP_Y;
        audioManager.playLand('wood', 280);
      }
    }

    // Safe boundary guards (only block ground-level cliff edge while lift is locked — NEVER block upper cable / Mountain Outpost!)
    if (feetY > 120 && player.x > 30345) {
      player.x = 30345;
      if (player.vx > 0) player.vx = 0;
    }
    if (
      this.liftState === 'locked' &&
      !this.ropeGrabbed &&
      feetY >= CLIFF_TOP_Y - 120 &&
      feetY <= CLIFF_TOP_Y + 24 &&
      player.x + player.w > CLIFF_EDGE_X + 20
    ) {
      player.x = CLIFF_EDGE_X + 20 - player.w;
      if (player.vx > 0) player.vx = 0;
    }
    if (player.x >= CLIFF_START_X && player.y + player.h > 380) {
      player.x = this.liftState === 'bottom' ? 29860 : 28760;
      player.y = (this.liftState === 'bottom' ? RIVER_PIER_Y : CLIFF_TOP_Y) - player.h;
      player.vx = 0;
      player.vy = 0;
      player.onGround = true;
    }

    this.ferryPromptActive = this.riverArrived && px >= 30200 && Math.abs(feetY - RIVER_PIER_Y) < 44;
    if (this.ferryPromptActive && interactEdge) {
      this.launchVoyageRequested = true;
    }
  }

  // ===========================================================================
  // ULTRA-REALISTIC PRE-BAKED WATERMILL-HOUSE, GIANT WATERWHEEL, WATER & PIER
  // ===========================================================================
  public renderBack(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    logicalW: number,
    logicalH: number,
    time: number,
  ): void {
    if (camX + logicalW < CLIFF_START_X - 540) return;

    const viewTop = camY - 140;
    const viewBot = camY + logicalH + 140;
    const viewLeft = camX - 160;
    const viewRight = camX + logicalW + 160;

    ctx.save();
    ctx.translate(-camX, -camY);

    // 0. MISTY DISTANT MOONLIT CANYON DEPTH BACKDROP BEHIND THE LIFT SHAFT (x = 29745 .. 30075, y = -820 .. +330)
    if (
      this.canyonDepthCanvas &&
      viewRight > 29745 &&
      viewLeft < 30075 &&
      viewBot > -820 &&
      viewTop < 330
    ) {
      const srcY = Math.max(0, Math.floor(camY - -820));
      const srcBot = Math.min(this.canyonDepthCanvas.height, Math.ceil(camY + logicalH - -820));
      const sh = srcBot - srcY;
      if (sh > 0) {
        ctx.drawImage(this.canyonDepthCanvas, 0, srcY, this.canyonDepthCanvas.width, sh, 29745, -820 + srcY, this.canyonDepthCanvas.width, sh);
      }
    }

    // 1. ULTRA-DETAILED WESTERN CLIFF DESCENT WALL, LIFT-SHAFT STONEWORK, MINI TREES, JIZŌ SHRINES & QUAY (y = -784 .. +600)
    const lowerCliffX = CLIFF_START_X;
    const lowerCliffTopY = CLIFF_TOP_Y;
    if (
      this.cliffTexCanvas &&
      viewRight > lowerCliffX &&
      viewLeft < lowerCliffX + this.cliffTexCanvas.width &&
      viewBot > lowerCliffTopY
    ) {
      const srcX = Math.max(0, Math.floor(camX - lowerCliffX));
      const srcRight = Math.min(this.cliffTexCanvas.width, Math.ceil(camX + logicalW - lowerCliffX));
      const srcY = Math.max(0, Math.floor(camY - lowerCliffTopY));
      const srcBot = Math.min(this.cliffTexCanvas.height, Math.ceil(camY + logicalH - lowerCliffTopY));
      const sw = srcRight - srcX;
      const sh = srcBot - srcY;
      if (sw > 0 && sh > 0) {
        ctx.drawImage(this.cliffTexCanvas, srcX, srcY, sw, sh, lowerCliffX + srcX, lowerCliffTopY + srcY, sw, sh);
      }
    }

    // 1B. 100% GROUNDED GIANT EASTERN BASALT MOUNTAIN CLIFF PILLAR (x = 29920 .. 30620, y = -1680 .. +360)
    // Drawn BEFORE the Silver Night Waterfall so the waterfall pours right out of the carved mountain cavern!
    const mtnOriginX = 29920;
    const mtnOriginY = -1680;
    if (
      this.watchOutpostCanvas &&
      viewRight > mtnOriginX &&
      viewLeft < mtnOriginX + this.watchOutpostCanvas.width &&
      viewBot > mtnOriginY &&
      viewTop < mtnOriginY + this.watchOutpostCanvas.height
    ) {
      const srcX = Math.max(0, Math.floor(camX - mtnOriginX));
      const srcRight = Math.min(this.watchOutpostCanvas.width, Math.ceil(camX + logicalW - mtnOriginX));
      const srcY = Math.max(0, Math.floor(camY - mtnOriginY));
      const srcBot = Math.min(this.watchOutpostCanvas.height, Math.ceil(camY + logicalH - mtnOriginY));
      const sw = srcRight - srcX;
      const sh = srcBot - srcY;
      if (sw > 0 && sh > 0) {
        ctx.drawImage(this.watchOutpostCanvas, srcX, srcY, sw, sh, mtnOriginX + srcX, mtnOriginY + srcY, sw, sh);
      }
    }

    // 2. FALLBACK CANVAS2D WATERFALL (ONLY rendered if GPU WebGL Water is disabled — when GPU Water is ON,
    //    the real PixiJS WebGL GLSL Anime Waterfall Shader refracts the wet cliff rocks live at 60 FPS!)
    const gpuWaterOn =
      typeof document !== 'undefined' &&
      (document.getElementById('gpu-water-canvas') as HTMLElement | null)?.style.display !== 'none';
    const wfCx = 30148;
    const wfTopY = -664;
    const wfBotY = RIVER_WATER_Y + 24;
    if (!gpuWaterOn && viewRight > wfCx - 180 && viewLeft < wfCx + 180 && viewBot > wfTopY - 60 && viewTop < wfBotY + 150) {
      const segTop = Math.max(wfTopY, camY - 24);
      const segBot = Math.min(wfBotY, camY + logicalH + 24);
      if (segBot > segTop && this.waterfallSheetA && this.waterfallSheetB && this.waterfallSheetC) {
        ctx.save();
        ctx.beginPath();
        const steps = 16;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const y = lerp(wfTopY, wfBotY, u);
          const halfW = lerp(52, 74, u) + Math.sin(u * 16 - time * 5.6) * 4.2;
          if (i === 0) ctx.moveTo(wfCx - halfW, y);
          else ctx.lineTo(wfCx - halfW, y);
        }
        for (let i = steps; i >= 0; i--) {
          const u = i / steps;
          const y = lerp(wfTopY, wfBotY, u);
          const halfW = lerp(52, 74, u) + Math.cos(u * 15 - time * 5.2) * 4.2;
          ctx.lineTo(wfCx + halfW, y);
        }
        ctx.closePath();
        ctx.clip();
        const tileH = 512;
        const offA = (time * 290) % tileH;
        for (let y = wfTopY - tileH + offA; y < segBot; y += tileH) {
          if (y + tileH < segTop) continue;
          ctx.drawImage(this.waterfallSheetA, wfCx - 96, y, 192, tileH);
        }
        const offB = (time * 470) % tileH;
        for (let y = wfTopY - tileH + offB; y < segBot; y += tileH) {
          if (y + tileH < segTop) continue;
          ctx.drawImage(this.waterfallSheetB, wfCx - 96, y, 192, tileH);
        }
        ctx.restore();
      }
    }

    // 2B. REAL DEVELOPED STUDIO PREFAB TREES (UltraSakuraTrees + midGreenSprites) ON BOTH CLIFF DESCENT WALLS!
    //     Uses the game's actual pre-baked high-detail studio tree sprites with nocturnal moonlight depth!
    if (this.forestRef && viewRight > 29350 && viewLeft < 30600 && viewBot > -720 && viewTop < 360) {
      const ultraMap = this.forestRef.ultraSakuraSprites;
      const greenSprites = this.forestRef.midGreenSprites;
      const cliffPrefabTrees = [
        // Left Western Cliff Balconies & River Quay
        { x: 29565, y: -512, kind: 'sakura', id: 'tree-shidare', scale: 0.34, flip: 1 },
        { x: 29460, y: -275, kind: 'green', gIdx: 0, scale: 0.36, flip: 1 },
        { x: 29580, y: -132, kind: 'sakura', id: 'tree-cliffside', scale: 0.33, flip: 1 },
        { x: 29545, y: 188, kind: 'sakura', id: 'tree-somei-yoshino', scale: 0.42, flip: 1 },
        { x: 29435, y: 245, kind: 'green', gIdx: 2, scale: 0.44, flip: -1 },
        // Right Eastern Mountain Cliff Terraces & Waterfall Framing
        { x: 30325, y: -562, kind: 'sakura', id: 'tree-cliffside', scale: 0.36, flip: -1 },
        { x: 30415, y: -365, kind: 'green', gIdx: 1, scale: 0.38, flip: -1 },
        { x: 30335, y: -142, kind: 'sakura', id: 'tree-shidare', scale: 0.35, flip: -1 },
        { x: 30225, y: 185, kind: 'green', gIdx: 3, scale: 0.32, flip: -1 },
      ] as const;

      for (const ct of cliffPrefabTrees) {
        if (ct.x < viewLeft - 220 || ct.x > viewRight + 220 || ct.y < viewTop - 260 || ct.y > viewBot + 260) {
          continue;
        }
        if (ct.kind === 'sakura' && ultraMap) {
          const sp = ultraMap[ct.id] || ultraMap['tree-somei-yoshino'];
          if (sp?.canvas && sp.ready) {
            const dw = sp.w * ct.scale;
            const dh = sp.h * ct.scale;
            ctx.save();
            ctx.translate(ct.x, ct.y + 14);
            ctx.scale(ct.flip, 1);
            ctx.globalAlpha = 0.86;
            ctx.drawImage(sp.canvas, -dw * 0.5, -dh, dw, dh);
            ctx.restore();
          }
        } else if (ct.kind === 'green' && greenSprites && greenSprites.length > 0) {
          const gSp = greenSprites[ct.gIdx % greenSprites.length];
          if (gSp?.canvas && gSp.ready) {
            const dw = gSp.w * ct.scale;
            const dh = gSp.h * ct.scale;
            ctx.save();
            ctx.translate(ct.x, ct.y + 12);
            ctx.scale(ct.flip, 1);
            ctx.globalAlpha = 0.84;
            ctx.drawImage(gSp.canvas, -dw * 0.5, -dh, dw, dh);
            ctx.restore();
          }
        }
      }
    }

    // 2C. SACRED SHIMENAWA CANYON PRAYER ROPES & SWAYING FESTIVAL LANTERNS STRETCHED ACROSS THE LIFT GORGE!
    if (viewRight > 29720 && viewLeft < 30100) {
      for (const [ry, sag, phase] of [
        [-580, 32, 0.3],
        [-185, 36, 1.9],
      ]) {
        if (ry + 90 < viewTop || ry - 40 > viewBot) continue;
        const x1 = CLIFF_EDGE_X - 4;
        const x2 = 30058;
        const midX = (x1 + x2) * 0.5;
        ctx.strokeStyle = '#362216';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(x1, ry);
        ctx.quadraticCurveTo(midX, ry + sag * 2, x2, ry + 4);
        ctx.stroke();
        ctx.strokeStyle = '#cca96c';
        ctx.lineWidth = 2.8;
        ctx.stroke();
        // Hanging white paper Shide & twin warm swaying gorge lanterns along the sacred rope!
        for (let k = 1; k <= 5; k++) {
          const u = k / 6;
          const sx = lerp(x1, x2, u);
          const sy = ry + u * 4 + sag * 4 * u * (1 - u);
          if (k === 2 || k === 4) {
            const sw = Math.sin(time * 2.2 + phase + k) * 4;
            this.drawWarmLantern(ctx, sx + sw, sy + 20, time + phase + k, this.millPowered ? 0.92 : 0.55);
          } else {
            const sw = Math.sin(time * 3.1 + k) * 3;
            ctx.fillStyle = '#edf5ff';
            ctx.beginPath();
            ctx.moveTo(sx, sy + 2);
            ctx.lineTo(sx - 4 + sw * 0.4, sy + 12);
            ctx.lineTo(sx + 2 + sw * 0.7, sy + 14);
            ctx.lineTo(sx - 2 + sw, sy + 24);
            ctx.lineTo(sx + 5 + sw * 0.7, sy + 15);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
    }

    // 3. STANDALONE HERO WIDE-SPREADING ANCIENT MOONLIT SAKURA TREE + WATERMILL-HOUSE + 700px GUARD CABLE + WATCHMEN!
    if (viewTop < CLIFF_TOP_Y + 90 && viewRight > 27950 && viewLeft < 30640) {
      // Massive Ancient Sakura Tree stands right beside the Mill-House, spreading its blossoms wide over the roof & moon!
      this.ancientSakura.renderTree(ctx, 28640, CLIFF_TOP_Y, camX, camY, logicalW, logicalH, time);
      if (this.millHouseCanvas && viewLeft < 30060) {
        ctx.drawImage(this.millHouseCanvas, 28640, -1680);
      }
      if (viewRight > 29320 && viewTop < -1240) {
        this.drawWatchOutpostLive(ctx, time);
      }
      if (viewLeft < 29950) {
        this.drawLiveWatermillMechanisms(ctx, time);
      }
    }

    // 3B. MID-DESCENT WATERFALL CLIFF LEDGE & GNARLED SNAGGED STORM-ROOT (y = -260)
    if (viewRight > 29970 && viewLeft < 30250 && viewBot > -340 && viewTop < -120) {
      if (this.snagLedgeCanvas) {
        ctx.drawImage(this.snagLedgeCanvas, 29990, -280);
      }
      this.drawSnaggedCliffRoot(ctx, time);
    }

    // 4. ORNATE SHRINE-ROOFED HANGING LANTERNS ON BOTH SIDES OF THE CLIFF DESCENT SHAFT!
    const drawBracketLantern = (wallX: number, dir: 1 | -1, ly: number, phaseOffset: number, intensity: number) => {
      const lx = wallX + dir * 28;
      // Carved cedar bracket arm + diagonal brace
      ctx.strokeStyle = '#38221b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(wallX - dir * 6, ly - 18);
      ctx.lineTo(lx + dir * 10, ly - 18);
      ctx.moveTo(wallX - dir * 4, ly + 4);
      ctx.lineTo(lx - dir * 2, ly - 18);
      ctx.stroke();
      // Miniature upturned Kawara shrine roof sheltering each shaft lantern!
      ctx.fillStyle = '#233552';
      ctx.beginPath();
      ctx.moveTo(lx - 14, ly - 18);
      ctx.quadraticCurveTo(lx, ly - 30, lx + 14, ly - 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(182, 228, 255, 0.48)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      this.drawWarmLantern(ctx, lx, ly - 2, time + phaseOffset, intensity);
    };

    const lanternPower = this.millPowered ? 1.0 : 0.55;
    if (viewRight > CLIFF_EDGE_X - 40 && viewLeft < CLIFF_EDGE_X + 120) {
      const leftLanterns = [-615, -405, -195, 15, 195];
      for (let i = 0; i < leftLanterns.length; i++) {
        const ly = leftLanterns[i];
        if (ly < viewTop || ly > viewBot) continue;
        drawBracketLantern(CLIFF_EDGE_X, 1, ly, i * 0.7, lanternPower);
      }
    }
    if (viewRight > 29960 && viewLeft < 30140) {
      const rightLanterns = [-685, -475, -295, -75, 130];
      for (let i = 0; i < rightLanterns.length; i++) {
        const ly = rightLanterns[i];
        if (ly < viewTop || ly > viewBot) continue;
        drawBracketLantern(30056, -1, ly, i * 0.85 + 1.4, lanternPower);
      }
    }

    // 5. WATERMILL-DRIVEN WOODEN CLIFF-LIFT SYSTEM
    if (viewRight > 29620 && viewLeft < 30100) {
      this.drawCliffLiftSystem(ctx, time, viewTop, viewBot);
    }

    // 6. LOWER VALLEY: MOONLIT RIVER BED, TIMBER PIER & LANTERN FERRY BOAT
    if (viewBot > 140) {
      this.drawGreatMoonlitRiverBackdrop(ctx, time);
    }

    // 7. Real Wood Splinters, Forest Leaves, Chain Sparks & Foaming Water Spray!
    for (const pt of this.particles) {
      const a = clamp(1 - pt.life / pt.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      if (pt.kind === 'splinter') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot || 0);
        ctx.fillRect(-pt.r * 1.6, -pt.r * 0.45, pt.r * 3.2, pt.r * 0.9);
        ctx.restore();
      } else if (pt.kind === 'leaf') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot || 0);
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.r * 1.5, pt.r * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  private drawLiveWatermillMechanisms(ctx: CanvasRenderingContext2D, time: number): void {
    // A. HERO GIANT MOSSY WOODEN WATERWHEEL (Single Pre-Baked Rotated Blit = 60 FPS!)
    if (this.waterwheelCanvas) {
      ctx.save();
      ctx.translate(WHEEL_CX, WHEEL_CY);
      ctx.rotate(this.wheelAngle);
      ctx.drawImage(this.waterwheelCanvas, -this.waterwheelCanvas.width * 0.5, -this.waterwheelCanvas.height * 0.5);
      ctx.restore();
    }

    // Detailed Golden-Yellow Braided Japanese Hemp Drive-Rope & Pre-Baked Forged Transfer Gear!
    const drawBraidedGoldenRope = (x1: number, y1: number, x2: number, y2: number, scrollOff: number) => {
      ctx.save();
      ctx.lineCap = 'round';
      // 1. Dark hemp shadow outline
      ctx.strokeStyle = '#24170d';
      ctx.lineWidth = 7.4;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      // 2. Rich golden-amber braided hemp core
      ctx.strokeStyle = this.millPowered ? '#d4a34f' : '#8d734b';
      ctx.lineWidth = 4.6;
      ctx.stroke();
      // 3. Dark diagonal rope-twist notches
      ctx.strokeStyle = 'rgba(84, 52, 22, 0.72)';
      ctx.lineWidth = 4.2;
      ctx.setLineDash([2.5, 6.5]);
      ctx.lineDashOffset = scrollOff;
      ctx.stroke();
      // 4. Warm golden sunlit braided fiber highlights scrolling cleanly!
      ctx.strokeStyle = this.millPowered ? '#fae29c' : '#bca378';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([4.5, 4.5]);
      ctx.lineDashOffset = scrollOff + 2;
      ctx.stroke();
      ctx.restore();
    };
    const ropeOff = -this.wheelAngle * 28;
    drawBraidedGoldenRope(WHEEL_CX - 10, WHEEL_CY - 18, WHEEL_CX - 10, -1198, ropeOff);
    drawBraidedGoldenRope(WHEEL_CX + 10, WHEEL_CY - 18, WHEEL_CX + 10, -1198, -ropeOff);
    drawBraidedGoldenRope(WHEEL_CX, -1196, LIFT_CX, -1196, ropeOff);

    // Pre-Baked 12-Tooth Forged-Iron & Bronze Transfer Gear mounted under the Crane Boom!
    if (this.guideGearCanvas) {
      ctx.save();
      ctx.translate(WHEEL_CX, -1198);
      ctx.rotate(this.wheelAngle * 2.1);
      ctx.drawImage(this.guideGearCanvas, -29, -29);
      ctx.restore();
    }

    // B. CAUSE 1 — REAL FALLEN STORM-BROKEN CEDAR TRUNK & TANGLED ROOTS WEDGED IN WATERWHEEL SPOKES!
    if (this.jamClearAnim < 1) {
      const a = 1 - this.jamClearAnim;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(JAM_X, JAM_Y);
      // Heavy fallen storm-broken cedar trunk wedged diagonally straight into the waterwheel spokes!
      ctx.rotate(-0.32);
      ctx.fillStyle = '#3a2219';
      ctx.strokeStyle = '#140c0a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-24, -18, 128, 26, 7);
      ctx.fill();
      ctx.stroke();
      // Bark grain & sunlit-moonlight splintered top edge
      ctx.fillStyle = '#5a3829';
      ctx.fillRect(-18, -14, 114, 7);
      ctx.strokeStyle = 'rgba(164, 214, 248, 0.34)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-18, -15);
      ctx.lineTo(96, -15);
      ctx.stroke();
      // Jagged broken trunk end & tangled earthy roots + moss leaves gripping the wheel!
      ctx.strokeStyle = '#255444';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(18, -14);
      ctx.quadraticCurveTo(46, -34, 88, -18);
      ctx.moveTo(42, 8);
      ctx.quadraticCurveTo(78, 22, 112, -4);
      ctx.stroke();
      ctx.fillStyle = '#3e8c6e';
      for (const [lx, ly] of [[24, -22], [54, -28], [86, -20], [68, 14], [98, 6]]) {
        ctx.beginPath();
        ctx.ellipse(lx, ly, 7.5, 3.8, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // C. CAUSE 2 — IRON-BANDED OAK AQUEDUCT WATER-CHUTE (TILTS UNDER FALLEN ROCKSLIDE BOULDER!)
    ctx.save();
    ctx.translate(29245, AQUEDUCT_Y - 14);
    ctx.rotate(this.chuteTilt);
    // Heavy iron-strapped wooden aqueduct trough (ලී දිය පීල්ල)
    ctx.fillStyle = '#331e17';
    ctx.strokeStyle = '#150d0c';
    ctx.lineWidth = 2;
    ctx.fillRect(0, -18, 254, 20);
    ctx.strokeRect(0, -18, 254, 20);
    ctx.fillStyle = '#5e3c2e';
    ctx.fillRect(4, -15, 246, 6);
    ctx.fillStyle = 'rgba(180, 226, 255, 0.35)';
    ctx.fillRect(4, -17, 246, 2);
    // Forged-iron U-straps banding the wooden water trough
    ctx.fillStyle = '#243044';
    for (let sx = 24; sx <= 232; sx += 52) {
      ctx.fillRect(sx, -19, 7, 22);
    }
    // Flowing Translucent Moonlit Water inside the Wooden Aqueduct Trough (NO flat white bar!)
    if (this.sluiceOpened && this.waterFlowProg > 0.25) {
      const flowLen = clamp((this.waterFlowProg - 0.25) / 0.5, 0, 1) * 252;
      // Deep translucent sapphire-cyan water volume inside the wooden channel
      ctx.fillStyle = 'rgba(34, 134, 194, 0.72)';
      ctx.fillRect(2, -21, flowLen, 8);
      // Undulating luminous turquoise-silver wave surface
      ctx.fillStyle = 'rgba(154, 224, 252, 0.56)';
      ctx.beginPath();
      ctx.moveTo(2, -13);
      for (let wx = 2; wx <= flowLen; wx += 14) {
        const wy = -21 + Math.sin(wx * 0.14 - time * 14) * 1.8;
        ctx.lineTo(wx, wy);
      }
      ctx.lineTo(flowLen, -13);
      ctx.closePath();
      ctx.fill();
      // Subtle sparkling moonlight water droplets & thin surface glint (NO solid white stripe!)
      ctx.fillStyle = 'rgba(238, 251, 255, 0.78)';
      for (let d = 0; d < 10; d++) {
        const dx = 6 + ((d * 27 + time * 195) % Math.max(12, flowLen - 8));
        const dy = -19.5 + Math.sin(dx * 0.2 + d) * 1.4;
        ctx.beginPath();
        ctx.ellipse(dx, dy, 4.5, 1.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Ultra-Detailed Pre-Baked Craggy Mossy Rockslide Boulder weighing down the Aqueduct Chute!
    if (!this.boulderGone && this.boulderCanvas) {
      // Soft grounded contact shadow on the wooden aqueduct chute beneath the heavy boulder
      if (!this.boulderFalling) {
        ctx.fillStyle = 'rgba(6, 10, 18, 0.52)';
        ctx.beginPath();
        ctx.ellipse(this.boulderX, this.boulderY + 1, 28, 7, this.chuteTilt, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(this.boulderX, this.boulderY - 26);
      ctx.rotate(this.boulderRot);
      ctx.drawImage(this.boulderCanvas, -48, -48);
      ctx.restore();
    }

    // D. CAUSE 3 — UPPER MOUNTAIN SPRING HEAVY OAK SLUICE GATE + IRON CRANK SOCKET / WHEEL + SHADOW-CLAN CHAIN!
    const gateLift = this.sluiceOpenProg * 44;
    // Heavy oak vertical sliding gate planks inside stone grooves
    ctx.fillStyle = '#482d23';
    ctx.strokeStyle = '#181010';
    ctx.lineWidth = 2.2;
    ctx.fillRect(SLUICE_X - 10, SLUICE_Y - 52 - gateLift, 20, 52);
    ctx.strokeRect(SLUICE_X - 10, SLUICE_Y - 52 - gateLift, 20, 52);
    // Horizontal iron reinforcing bands on gate
    ctx.fillStyle = '#242e40';
    ctx.fillRect(SLUICE_X - 11, SLUICE_Y - 40 - gateLift, 22, 5);
    ctx.fillRect(SLUICE_X - 11, SLUICE_Y - 20 - gateLift, 22, 5);

    // Side Winch Pedestal & Square Crank Shaft right next to the Sluice Gate!
    const shaftX = SLUICE_X - 28;
    const shaftY = SLUICE_Y - 30;
    ctx.fillStyle = '#2b3648';
    ctx.fillRect(shaftX - 6, SLUICE_Y - 40, 12, 40);
    ctx.strokeStyle = '#121824';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(shaftX - 6, SLUICE_Y - 40, 12, 40);
    if (!this.hasCrankHandle) {
      // Clearly shows empty square iron shaft socket (missing Crank Wheel!)
      ctx.fillStyle = '#0d1320';
      ctx.fillRect(shaftX - 4, shaftY - 4, 8, 8);
      ctx.strokeStyle = 'rgba(255, 198, 122, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(shaftX - 4, shaftY - 4, 8, 8);
    } else {
      // Fitted Forged-Iron Sluice Crank Wheel turning smoothly!
      this.drawIronCrankWheel(ctx, shaftX, shaftY, this.sluiceOpenProg * Math.PI * 3.5);
    }

    if (!this.sluiceOpened) {
      // Rusted Iron Padlock Chain + Crimson Shadow-Clan Banner proving Kurogane's gang locked the water off!
      ctx.strokeStyle = '#6c7c92';
      ctx.lineWidth = 3.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(SLUICE_X - 18, SLUICE_Y - 42);
      ctx.lineTo(SLUICE_X + 18, SLUICE_Y - 14);
      ctx.moveTo(SLUICE_X + 18, SLUICE_Y - 42);
      ctx.lineTo(SLUICE_X - 18, SLUICE_Y - 14);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tattered Crimson Shadow-Clan Warning Banner fluttering in the night wind!
      const sway = Math.sin(time * 4.5) * 6;
      ctx.fillStyle = '#a81e34';
      ctx.beginPath();
      ctx.moveTo(SLUICE_X + 12, SLUICE_Y - 56);
      ctx.lineTo(SLUICE_X + 38 + sway, SLUICE_Y - 50);
      ctx.lineTo(SLUICE_X + 32 + sway * 0.7, SLUICE_Y - 26);
      ctx.lineTo(SLUICE_X + 12, SLUICE_Y - 32);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f2c868';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(SLUICE_X + 24 + sway * 0.4, SLUICE_Y - 41, 4.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // E. REALISTIC GPU-DRIVEN WATERMILL SPILLWAY SPLASH, WHEEL BUCKET SPRAY & TAILRACE MIST
    //    (Both vertical torrents — Upper Spillway & Aqueduct Chute — are rendered LIVE by the GPU WebGL Waterfall Shader!)
    if (this.sluiceOpened && this.waterFlowProg > 0.02) {
      const f = this.waterFlowProg;
      const spU = clamp(f * 2.2, 0, 1);
      ctx.save();

      // Translucent frothy mist at Sluice Gate outflow & Aqueduct intake splash!
      if (this.glowMistSprite) {
        ctx.globalAlpha = 0.52;
        ctx.drawImage(this.glowMistSprite, 29252 - 28, SLUICE_Y - 26, 56, 44);
        if (spU > 0.85) {
          const mr = 34 + Math.sin(time * 9.5) * 4;
          ctx.drawImage(this.glowMistSprite, 29252 - mr, AQUEDUCT_Y - 18 - mr * 0.7, mr * 2, mr * 1.4);
        }
        ctx.globalAlpha = 1;
      }

      // 2. Waterwheel Bucket Impact Mist, Spinning Water Arcs & Foaming Tailrace Discharge!
      if (f > 0.62) {
        const fallU = clamp((f - 0.62) / 0.35, 0, 1);
        const spoutX = this.chuteAligned ? 29496 : 29482;
        const hitY = this.chuteAligned ? WHEEL_CY - WHEEL_R + 34 : CLIFF_TOP_Y;

        if (this.glowMistSprite && fallU > 0.75) {
          const mr = 54 + Math.sin(time * 8.4) * 6;
          ctx.globalAlpha = 0.72;
          ctx.drawImage(this.glowMistSprite, spoutX - mr, hitY - mr * 0.8, mr * 2, mr * 1.6);
          ctx.globalAlpha = 1;
        }

        if (this.chuteAligned && fallU > 0.8) {
          ctx.fillStyle = 'rgba(226, 248, 255, 0.78)';
          for (let d = 0; d < 12; d++) {
            const p = (time * (1.8 + (d % 3) * 0.35) + d * 0.29) % 1;
            const ang = -0.7 + d * 0.28 + this.wheelAngle * 0.2;
            const dx = WHEEL_CX + Math.cos(ang) * (WHEEL_R + p * 26);
            const dy = WHEEL_CY + Math.sin(ang) * (WHEEL_R + p * 22) + p * p * 34;
            ctx.globalAlpha = (1 - p) * 0.78;
            ctx.beginPath();
            ctx.arc(dx, dy, 1.5 + (d % 3) * 0.75, 0, Math.PI * 2);
            ctx.fill();
          }
          if (this.glowMistSprite) {
            ctx.globalAlpha = 0.52;
            ctx.drawImage(this.glowMistSprite, WHEEL_CX - 64, CLIFF_TOP_Y - 26, 128, 42);
          }
          ctx.globalAlpha = 1;
        }
      }
      ctx.restore();
    }

    // F. ORGANIZED FAST ROPE-SLIDE ZIPLINE (Dedicated Timber Anchor Posts + Dark Braided Cable + Hanging Trolley!)
    if (this.millPowered) {
      ctx.save();
      // Clean Lower Landing Anchor Post west of Mira's Dock (zipEndX = 29608)
      ctx.fillStyle = '#2d1c17';
      ctx.fillRect(this.zipEndX - 5, this.zipEndY - 52, 10, 52);
      ctx.fillStyle = '#523428';
      ctx.fillRect(this.zipEndX - 3, this.zipEndY - 50, 3, 48);
      ctx.fillStyle = '#243044';
      ctx.beginPath();
      ctx.arc(this.zipEndX, this.zipEndY - 46, 6, 0, Math.PI * 2);
      ctx.fill();

      // Clean Upper Launch Anchor Post on Sluice Deck (zipStartX = 29372)
      ctx.fillStyle = '#2d1c17';
      ctx.fillRect(this.zipStartX - 5, this.zipStartY - 52, 10, 52);
      ctx.fillStyle = '#243044';
      ctx.beginPath();
      ctx.arc(this.zipStartX, this.zipStartY - 46, 6, 0, Math.PI * 2);
      ctx.fill();

      // Subtle weathered dark braided steel-hemp zipline cable (clean, unobtrusive, realistic!)
      ctx.strokeStyle = 'rgba(20, 26, 38, 0.85)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(this.zipStartX, this.zipStartY - 46);
      ctx.lineTo(this.zipEndX, this.zipEndY - 46);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(156, 174, 194, 0.52)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Hanging wooden zipline slide-handle waiting neatly at upper post (or sliding with Kael!)
      const zt = this.zipActive ? this.zipT : 0.04;
      const hx = lerp(this.zipStartX, this.zipEndX, zt);
      const hy = lerp(this.zipStartY - 46, this.zipEndY - 46, zt);
      ctx.fillStyle = '#6c4430';
      ctx.strokeStyle = '#d4b47c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(hx - 9, hy + 6, 18, 5, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Warm Mill-House Hanging Lanterns & Safe Brazier beside Mira's Cliff-Lift Dock
    this.drawWarmLantern(ctx, 28735, -838, time, 0.95);
    this.drawWarmLantern(ctx, 29090, -1088, time + 0.8, 0.9);
    this.drawWarmLantern(ctx, 29265, -1522, time + 1.4, this.sluiceOpened ? 1.0 : 0.65);
    this.drawDockBrazier(ctx, 29648, CLIFF_TOP_Y, time);
  }

  private drawIronCrankWheel(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number): void {
    if (!this.crankWheelCanvas) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(this.crankWheelCanvas, -28, -28);
    ctx.restore();
  }

  /**
   * Draws live elements of Idea 1 & 2 across the 700px Moonlit Canyon & Mountain Peak Watch-Outpost:
   *  - West Heavy A-Frame Cable Anchor Gantry & Storm-Broken Old Bridge Beam Stubs at Sluice Bridge
   *  - 700px Sagging Overhead Braided-Hemp Guard Supply Cable & Rolling Wooden Pulley Handle
   *  - Fluttering Shadow-Clan Outpost Banner & Ornate Chōchin Camp Lanterns on the Mountain Peak
   *  - Gleaming Stolen Forged-Iron Sluice Crank Wheel on the Iron-Strapped Strongbox Chest
   *  - 2 Real Developed SakuraShinobiRig Akakage Night Watchmen + PureSteelVFX + HP Bars!
   */
  private drawWatchOutpostLive(ctx: CanvasRenderingContext2D, time: number): void {
    // 1. West Heavy A-Frame Cable Anchor Gantry & Storm-Broken Old Canyon Bridge Stub (x = 29374)
    ctx.fillStyle = '#3a231c';
    ctx.fillRect(29388, SLUICE_Y + 2, 36, 13);
    ctx.fillStyle = '#5c3b2d';
    ctx.fillRect(29388, SLUICE_Y + 2, 34, 4.5);
    ctx.strokeStyle = '#181010';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(29388, SLUICE_Y + 2, 36, 13);
    // Splintered broken plank teeth & swaying torn bridge rope
    ctx.fillStyle = '#4e3126';
    ctx.beginPath();
    ctx.moveTo(29424, SLUICE_Y + 2);
    ctx.lineTo(29435, SLUICE_Y + 6);
    ctx.lineTo(29424, SLUICE_Y + 10);
    ctx.lineTo(29432, SLUICE_Y + 15);
    ctx.lineTo(29424, SLUICE_Y + 15);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9c8258';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(29418, SLUICE_Y + 14);
    ctx.quadraticCurveTo(29424 + Math.sin(time * 2.4) * 5, SLUICE_Y + 42, 29416 + Math.sin(time * 2.4) * 9, SLUICE_Y + 68);
    ctx.stroke();

    // Heavy A-Frame Bolted Cedar Cable Anchor Tower at CABLE_X1 = 29374
    ctx.fillStyle = '#2b1a16';
    ctx.fillRect(CABLE_X1 - 8, CABLE_Y1 - 22, 16, 128);
    ctx.fillStyle = '#503226';
    ctx.fillRect(CABLE_X1 - 5, CABLE_Y1 - 20, 4, 124);
    ctx.strokeStyle = '#120b0a';
    ctx.strokeRect(CABLE_X1 - 8, CABLE_Y1 - 22, 16, 128);
    ctx.strokeStyle = '#38221b';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(CABLE_X1 - 5, CABLE_Y1 + 12);
    ctx.lineTo(CABLE_X1 - 48, SLUICE_Y);
    ctx.stroke();
    ctx.fillStyle = '#243044';
    ctx.fillRect(CABLE_X1 - 10, CABLE_Y1 + 22, 20, 8);
    ctx.fillRect(CABLE_X1 - 10, SLUICE_Y - 20, 20, 10);
    // Coiled spare hemp rope drum bolted to the west anchor tower
    ctx.fillStyle = '#b4925e';
    ctx.strokeStyle = '#3a271a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(CABLE_X1 - 28, SLUICE_Y - 34, 18, 22, 5);
    ctx.fill();
    ctx.stroke();
    // Detailed Pre-Baked Forged-Iron Cable Anchor Sheave atop the west Cable Anchor Tower!
    if (this.guideGearCanvas) {
      ctx.save();
      ctx.translate(CABLE_X1, CABLE_Y1);
      ctx.rotate(this.cableT * Math.PI * 6);
      ctx.drawImage(this.guideGearCanvas, -18, -18, 36, 36);
      ctx.restore();
    }

    // 2. 700px Sagging Overhead Braided-Hemp Guard Supply Cable (realistic twisted dark-hemp rope weave!)
    const midX = (CABLE_X1 + CABLE_X2) * 0.5;
    const ctrlY = (CABLE_Y1 + CABLE_Y2) * 0.5 + CABLE_SAG * 2;
    ctx.save();
    ctx.strokeStyle = '#18100d';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(CABLE_X1, CABLE_Y1);
    ctx.quadraticCurveTo(midX, ctrlY, CABLE_X2, CABLE_Y2);
    ctx.stroke();

    ctx.strokeStyle = this.ropeGrabbed ? '#bfa074' : '#7a6248';
    ctx.lineWidth = 3.8;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(214, 192, 152, 0.52)';
    ctx.lineWidth = 2.0;
    ctx.setLineDash([7, 7]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Secondary tension guide-line slightly above for authentic Japanese mountain cableway realism
    ctx.strokeStyle = 'rgba(182, 214, 244, 0.32)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(CABLE_X1, CABLE_Y1 - 10);
    ctx.quadraticCurveTo(midX, ctrlY - 14, CABLE_X2, CABLE_Y2 - 10);
    ctx.stroke();

    // Rolling Wooden Pulley Trolley & Twin Rope Handle Grip riding smoothly at cableT!
    const pt = this.getCablePoint(this.cableT);
    ctx.translate(pt.x, pt.y);
    ctx.rotate(this.ropeAngle * 0.65);
    // Iron trolley yoke + top roller wheel
    ctx.fillStyle = '#253144';
    ctx.strokeStyle = '#b4cee8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -3, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Hanging rope strap + wooden grip bar where Kael's hands lock on!
    ctx.strokeStyle = '#d4b47c';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.lineTo(0, 22);
    ctx.stroke();
    ctx.fillStyle = '#6c4430';
    ctx.strokeStyle = '#f2dcb0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-13, 19, 26, 7, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 3. Shadow-Clan Watch-Outpost Banner & Warm Camp Lanterns on the Mountain Peak
    const sway = Math.sin(time * 4.2) * 7;
    ctx.fillStyle = '#241615';
    ctx.fillRect(30322, -1556, 5, 108);
    ctx.fillStyle = '#a81e34';
    ctx.beginPath();
    ctx.moveTo(30327, -1552);
    ctx.lineTo(30362 + sway, -1546);
    ctx.lineTo(30354 + sway * 0.7, -1512);
    ctx.lineTo(30327, -1520);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f2c868';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(30342 + sway * 0.4, -1532, 5.5, 0, Math.PI * 2);
    ctx.stroke();

    this.drawWarmLantern(ctx, CABLE_X1 - 6, CABLE_Y1 + 26, time + 0.2, 0.9);
    this.drawWarmLantern(ctx, CABLE_X2 + 6, CABLE_Y2 + 26, time + 0.9, 0.95);
    this.drawWarmLantern(ctx, 30364, -1538, time + 0.5, 1.0);

    // 4. Stolen Forged-Iron Sluice Crank Wheel resting on the Outpost Crate!
    if (!this.hasCrankHandle) {
      const bob = Math.sin(time * 3.8) * 3.5;
      const alive = this.getAliveWatchmenCount();
      if (alive === 0 && this.glowAmberSprite) {
        const gr = 38 + Math.sin(time * 5.2) * 5;
        ctx.globalAlpha = 0.72;
        ctx.drawImage(this.glowAmberSprite, CRANK_X - gr, CRANK_Y - 52 + bob - gr, gr * 2, gr * 2);
        ctx.globalAlpha = 1;
      }
      this.drawIronCrankWheel(ctx, CRANK_X, CRANK_Y - 50 + bob, time * (alive === 0 ? 1.1 : 0.15));
    }

    // 5. 2 Real Developed Akakage Night Watchmen (Canvas2D ShinobiFighter + PureSteelVFX!)
    for (const w of this.watchmen) {
      if (!w.alive && w.deadTimer > 2.4) continue;
      if (w.fighter) w.fighter.draw(ctx, true);
    }
    if (this.shinobiVfx) this.shinobiVfx.draw(ctx);

    // Crisp Overhead HP Bars for live Night Watchmen
    for (const w of this.watchmen) {
      if (!w.alive) continue;
      const pct = clamp(w.hp / w.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(10, 14, 24, 0.86)';
      ctx.beginPath();
      ctx.roundRect(w.x - 26, w.y - 112, 52, 7, 3.5);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.roundRect(w.x - 25, w.y - 111, 50 * pct, 5, 2.5);
      ctx.fill();
    }
  }

  /**
   * Idea 3: Ultra-Detailed Pre-Baked Twisted Ancient Storm-Root jutting out from the Waterfall Cliff Ledge
   * and snagging the eastern timber corner of the Wooden Cliff-Lift!
   */
  private drawSnaggedCliffRoot(ctx: CanvasRenderingContext2D, time: number): void {
    if (this.snagRootAnim >= 1 || !this.snagRootCanvas) return;
    const a = 1 - this.snagRootAnim;
    const shake = this.snagShakeTimer > 0 ? Math.sin(time * 52) * 3.5 * this.snagShakeTimer : 0;

    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(SNAG_ROOT_X + shake, SNAG_ROOT_Y);
    ctx.drawImage(this.snagRootCanvas, -90, -56);

    // Subtle moonlight highlight glint when lift is snagged so Kael spots the cut point naturally!
    if (this.liftState === 'snagged' && !this.snagCleared && this.glowAmberSprite) {
      const pulse = 0.45 + 0.35 * Math.sin(time * 6.0);
      ctx.globalAlpha = a * pulse;
      ctx.drawImage(this.glowAmberSprite, -42, -52, 84, 84);
    }
    ctx.restore();
  }

  private drawCliffLiftSystem(
    ctx: CanvasRenderingContext2D,
    time: number,
    viewTop: number,
    viewBot: number,
  ): void {
    // Pre-Baked Ultra-Detailed Rotating Cedar & Iron Lift Pulley Wheel + Overhead Forged Mounting Yoke!
    if (viewTop < -1120 && this.liftPulleyCanvas) {
      // Heavy forged-iron mounting yoke bracket straddling the crane boom
      ctx.fillStyle = '#1b2434';
      ctx.fillRect(LIFT_CX - 10, -1224, 20, 24);
      ctx.fillStyle = '#8aa8c8';
      ctx.fillRect(LIFT_CX - 7, -1220, 3, 3);
      ctx.fillRect(LIFT_CX + 4, -1220, 3, 3);

      ctx.save();
      ctx.translate(LIFT_CX, -1204);
      ctx.rotate(this.wheelAngle * 1.4);
      ctx.drawImage(this.liftPulleyCanvas, -44, -44);
      ctx.restore();
    }

    // Twin Detailed Golden-Yellow Braided Japanese Hemp Lift Hoist Ropes (with twisted fiber detail!)
    const ropeTop = Math.max(-1200, viewTop);
    const ropeBot = Math.min(this.liftY - 94, viewBot);
    if (ropeBot > ropeTop) {
      const scrollOff = -(this.liftY - CLIFF_TOP_Y);
      ctx.save();
      // 1. Deep umber hemp shadow outline
      ctx.strokeStyle = '#24170d';
      ctx.lineWidth = 7.4;
      ctx.beginPath();
      ctx.moveTo(LIFT_X1 + 22, ropeTop);
      ctx.lineTo(LIFT_X1 + 22, ropeBot);
      ctx.moveTo(LIFT_X2 - 22, ropeTop);
      ctx.lineTo(LIFT_X2 - 22, ropeBot);
      ctx.stroke();

      // 2. Rich warm golden-yellow braided hemp body
      ctx.strokeStyle = this.millPowered ? '#daa64e' : '#9c7d48';
      ctx.lineWidth = 4.6;
      ctx.stroke();

      // 3. Dark twisted braid notches scrolling smoothly with the Lift!
      ctx.strokeStyle = 'rgba(84, 52, 22, 0.72)';
      ctx.lineWidth = 4.2;
      ctx.setLineDash([2.5, 6.5]);
      ctx.lineDashOffset = scrollOff;
      ctx.stroke();

      // 4. Bright sunlit golden hemp fiber highlights!
      ctx.strokeStyle = this.millPowered ? '#fce59e' : '#c9ae78';
      ctx.lineWidth = 2.0;
      ctx.setLineDash([4.5, 4.5]);
      ctx.lineDashOffset = scrollOff + 2;
      ctx.stroke();
      ctx.restore();
    }

    const snagSwayY =
      this.liftState === 'snagged'
        ? Math.sin(time * 2.8) * 1.8 + (this.snagShakeTimer > 0 ? Math.sin(time * 48) * 4 * this.snagShakeTimer : 0)
        : 0;
    const ly = this.liftY + snagSwayY;
    if (ly + 40 < viewTop || ly - 135 > viewBot) return;

    // Single Pre-Baked Ornate Japanese Lattice-Timber Cliff-Lift Cage Blit (Locked 60 FPS!)
    if (this.liftCageCanvas) {
      ctx.drawImage(this.liftCageCanvas, LIFT_X1 - 24, ly - 128);
    }

    const lit = this.millPowered ? 1.0 : 0.25;
    this.drawWarmLantern(ctx, LIFT_X1 + 22, ly - 68, time, lit);
    this.drawWarmLantern(ctx, LIFT_X2 - 22, ly - 68, time + 1.1, lit);
  }

  private drawGreatMoonlitRiverBackdrop(ctx: CanvasRenderingContext2D, time: number): void {
    // 1. Far Misty Eastern Village Shore, Pagoda & Thatched Village Roof Silhouettes across the Great Moonlit River!
    // Back misty alpine ridge
    ctx.fillStyle = '#091328';
    ctx.beginPath();
    ctx.moveTo(30620, RIVER_WATER_Y + 6);
    ctx.quadraticCurveTo(31100, 155, 31680, 200);
    ctx.quadraticCurveTo(32180, 130, 32720, 185);
    ctx.lineTo(33500, 160);
    ctx.lineTo(33500, RIVER_WATER_Y + 14);
    ctx.closePath();
    ctx.fill();

    // Closer moonlit village shoreline & traditional Japanese village roof silhouettes!
    ctx.fillStyle = '#0e1d38';
    ctx.beginPath();
    ctx.moveTo(30690, RIVER_WATER_Y + 6);
    ctx.quadraticCurveTo(31120, 224, 31650, 250);
    ctx.quadraticCurveTo(32100, 205, 32600, 232);
    ctx.lineTo(33500, 212);
    ctx.lineTo(33500, RIVER_WATER_Y + 14);
    ctx.closePath();
    ctx.fill();

    // Distant Village Pagoda Spire & Traditional Thatched Roof Silhouettes glowing on the far shore!
    ctx.fillStyle = '#0a1428';
    for (const [hx, hy, hw] of [
      [30975, 254, 42],
      [31055, 246, 48],
      [31142, 256, 38],
      [31280, 248, 52],
      [31412, 258, 44],
      [31538, 246, 46],
    ]) {
      ctx.beginPath();
      ctx.moveTo(hx - hw * 0.62, hy);
      ctx.lineTo(hx, hy - 18);
      ctx.lineTo(hx + hw * 0.62, hy);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(hx - hw * 0.42, hy, hw * 0.84, 18);
    }

    const villageLights = [
      [30975, 260],
      [31055, 252],
      [31142, 262],
      [31280, 254],
      [31412, 264],
      [31538, 252],
    ];
    if (this.glowAmberSprite) {
      for (let i = 0; i < villageLights.length; i++) {
        const [vx, vy] = villageLights[i];
        const fl = 0.72 + 0.28 * Math.sin(time * 3.2 + i * 1.9);
        ctx.globalAlpha = fl;
        ctx.drawImage(this.glowAmberSprite, vx - 26, vy - 26, 52, 52);
        ctx.fillStyle = '#ffe59c';
        ctx.fillRect(vx - 3, vy - 2, 6, 4);
      }
      ctx.globalAlpha = 1;
    }

    // 2. Ultra-Detailed Pre-Baked Underwater Moonlit Riverbed, Mossy River Rocks & Tall Reeds (Locked 60 FPS!)
    if (this.riverbedCanvas) {
      ctx.drawImage(this.riverbedCanvas, 29700, 220);
    }

    // 3. Single Pre-Baked Moonlit Riverside Timber Lantern Pier Blit (Locked 60 FPS!)
    if (this.pierCanvas) {
      ctx.drawImage(this.pierCanvas, 29700, 135);
    }
    const pierPosts = [29745, 30050, 30355];
    for (let i = 0; i < pierPosts.length; i++) {
      this.drawWarmLantern(ctx, pierPosts[i] + 18, RIVER_PIER_Y - 64, time + i * 0.9, 1.0);
    }

    // 4. Moored Pre-Baked Traditional Japanese *Wasen* Ferry Boat gently bobbing on the Moonlit River!
    const bx = 30515;
    const by = RIVER_WATER_Y + Math.sin(time * 2.1) * 4.5;
    const tilt = Math.sin(time * 1.7 + 0.6) * 0.032;
    ctx.strokeStyle = '#c8a674';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(30330, RIVER_PIER_Y - 10);
    ctx.quadraticCurveTo(30392, RIVER_PIER_Y + 34, bx - 88, by - 18);
    ctx.stroke();

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(tilt);
    if (this.ferryBoatCanvas) {
      ctx.drawImage(this.ferryBoatCanvas, -120, -88);
    }
    this.drawWarmLantern(ctx, -64, -56, time + 0.4, 1.0);
    this.drawWarmLantern(ctx, 0, -24, time + 1.3, 0.85);
    ctx.restore();
  }

  private drawWarmLantern(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    time: number,
    intensity: number,
  ): void {
    const fl = 0.88 + 0.12 * Math.sin(time * 5.2);
    const a = intensity * fl;
    if (a > 0.05 && this.glowAmberSprite) {
      const r = 68 * intensity;
      ctx.globalAlpha = a;
      ctx.drawImage(this.glowAmberSprite, x - r, y - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
    }
    // Ornate Japanese Chōchin Paper Lantern: lacquered top/bottom caps, bamboo paper ribs & crimson tassel!
    ctx.fillStyle = a > 0.45 ? '#ffe394' : '#4a4654';
    ctx.strokeStyle = '#241410';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x - 8.5, y - 12, 17, 23, 7);
    ctx.fill();
    ctx.stroke();
    // Warm inner candle core + bamboo paper rings
    if (a > 0.45) {
      ctx.fillStyle = 'rgba(255, 252, 224, 0.72)';
      ctx.beginPath();
      ctx.ellipse(x, y - 1, 4.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(64, 30, 18, 0.48)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 5);
    ctx.lineTo(x + 8, y - 5);
    ctx.moveTo(x - 8, y + 3);
    ctx.lineTo(x + 8, y + 3);
    ctx.stroke();
    // Black lacquered top & bottom lantern collars + swaying crimson silk tassel!
    ctx.fillStyle = '#181010';
    ctx.fillRect(x - 6, y - 14.5, 12, 3.5);
    ctx.fillRect(x - 6, y + 10, 12, 3.5);
    ctx.strokeStyle = '#c82a42';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + 13.5);
    ctx.lineTo(x + Math.sin(time * 3.8 + x * 0.05) * 2.5, y + 22);
    ctx.stroke();
  }

  private drawDockBrazier(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
    ctx.fillStyle = '#202634';
    ctx.fillRect(x - 16, y - 24, 32, 10);
    ctx.fillRect(x - 12, y - 14, 5, 14);
    ctx.fillRect(x + 7, y - 14, 5, 14);
    const pulse = 0.88 + 0.12 * Math.sin(time * 9.5);
    if (this.glowAmberSprite) {
      const r = 98 * pulse;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(this.glowAmberSprite, x - r, y - 34 - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#ff8a38';
    ctx.beginPath();
    ctx.moveTo(x - 11, y - 24);
    ctx.quadraticCurveTo(x - 4, y - 48 - Math.sin(time * 12) * 5, x, y - 54 - Math.cos(time * 10) * 4);
    ctx.quadraticCurveTo(x + 6, y - 46, x + 11, y - 24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff0a4';
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 24);
    ctx.quadraticCurveTo(x, y - 40, x + 5, y - 24);
    ctx.closePath();
    ctx.fill();
  }

  // ===========================================================================
  // FOREGROUND LAYER: FIREFLIES, NATURAL PROMPTS & ATMOSPHERIC SUBTITLES
  // ===========================================================================
  public renderFrontFX(
    fgCtx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    logicalW: number,
    logicalH: number,
    time: number,
    player: PlayerLike,
  ): void {
    if (camX + logicalW < CLIFF_START_X - 540) return;

    // 0. Drifting Moonlit Cherry-Blossom Petals falling lazily from the Great Ancient Sakura Tree!
    this.ancientSakura.renderDriftingPetals(fgCtx, 28640, CLIFF_TOP_Y, camX, camY, logicalW, logicalH, time);

    // 0B. Glistening Upward Waterfall Mist Spray Micro-Droplets (foreground shimmer over GPU WebGL Waterfall!)
    const wfSx = 30148 - camX;
    if (wfSx > -160 && wfSx < logicalW + 160) {
      const plungeSy = RIVER_WATER_Y - camY;
      if (plungeSy > -120 && plungeSy < logicalH + 120) {
        fgCtx.save();
        fgCtx.fillStyle = '#ebfbff';
        for (let d = 0; d < 16; d++) {
          const p = (time * (1.25 + (d % 4) * 0.28) + d * 0.37) % 1;
          const spread = ((d - 7.5) / 7.5) * 96;
          const dx = wfSx + spread * (0.3 + p * 0.9);
          const dy = plungeSy + 4 - Math.sin(p * Math.PI) * (32 + (d % 5) * 12);
          fgCtx.globalAlpha = (1 - p) * 0.85;
          fgCtx.beginPath();
          fgCtx.arc(dx, dy, 1.4 + (d % 3) * 0.85, 0, Math.PI * 2);
          fgCtx.fill();
        }
        fgCtx.restore();
      }
    }

    // 1. Drifting Golden-Mint Nocturnal Fireflies
    if (this.glowFireflySprite) {
      fgCtx.save();
      for (const f of this.fireflies) {
        const fx = f.x + Math.sin(time * f.speed + f.phase) * f.ampX - camX;
        const fy = f.y + Math.cos(time * f.speed * 0.85 + f.phase) * f.ampY - camY;
        if (fx < -24 || fx > logicalW + 24 || fy < -24 || fy > logicalH + 24) continue;
        const glow = 0.35 + 0.65 * Math.abs(Math.sin(time * 2.6 + f.phase));
        const sz = f.r * 7.5;
        fgCtx.globalAlpha = glow;
        fgCtx.drawImage(this.glowFireflySprite, fx - sz * 0.5, fy - sz * 0.5, sz, sz);
      }
      fgCtx.restore();
    }

    // 1B. Floating Combat Damage Numbers for Night Watchmen Fight!
    if (this.floatNums.length > 0) {
      fgCtx.save();
      fgCtx.textAlign = 'center';
      fgCtx.textBaseline = 'middle';
      for (const fn of this.floatNums) {
        const sx = fn.x - camX;
        const sy = fn.y - camY;
        const alpha = clamp(1 - fn.life / fn.maxLife, 0, 1);
        fgCtx.globalAlpha = alpha;
        fgCtx.font = fn.big
          ? '900 18px -apple-system, BlinkMacSystemFont, sans-serif'
          : '800 14px -apple-system, BlinkMacSystemFont, sans-serif';
        fgCtx.strokeStyle = 'rgba(10, 14, 24, 0.92)';
        fgCtx.lineWidth = 3.5;
        fgCtx.strokeText(fn.text, sx, sy);
        fgCtx.fillStyle = fn.color;
        fgCtx.fillText(fn.text, sx, sy);
      }
      fgCtx.restore();
    }

    const px = player.x + player.w * 0.5;
    const feetY = player.y + player.h;

    const drawPromptPill = (wx: number, wy: number, keyLabel: string, text: string, borderCol = '#9ee8ff'): void => {
      const sx = wx - camX;
      const sy = wy - camY + Math.sin(time * 4.2) * 3.5;
      if (sx < -120 || sx > logicalW + 120 || sy < -40 || sy > logicalH + 40) return;
      fgCtx.save();
      const padW = Math.max(150, text.length * 7.5 + 56);
      fgCtx.fillStyle = 'rgba(12, 18, 34, 0.90)';
      fgCtx.strokeStyle = borderCol;
      fgCtx.lineWidth = 1.8;
      fgCtx.beginPath();
      fgCtx.roundRect(sx - padW * 0.5, sy - 16, padW, 32, 16);
      fgCtx.fill();
      fgCtx.stroke();

      fgCtx.fillStyle = borderCol;
      fgCtx.beginPath();
      fgCtx.roundRect(sx - padW * 0.5 + 9, sy - 10, 22, 20, 6);
      fgCtx.fill();
      fgCtx.fillStyle = '#0e1424';
      fgCtx.font = '900 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
      fgCtx.textAlign = 'center';
      fgCtx.textBaseline = 'middle';
      fgCtx.fillText(keyLabel, sx - padW * 0.5 + 20, sy + 0.5);

      fgCtx.fillStyle = '#edf6ff';
      fgCtx.font = '800 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
      fgCtx.textAlign = 'left';
      fgCtx.fillText(text, sx - padW * 0.5 + 39, sy + 0.5);
      fgCtx.restore();
    };

    // Context-sensitive Realistic Interaction Prompts
    if (!this.wheelJamCleared && Math.hypot(px - JAM_X, feetY - JAM_Y) < 115) {
      drawPromptPill(JAM_X, JAM_Y - 82, 'E', 'CHOP FALLEN TREE', '#88f2be');
    }
    if (!this.chuteAligned && Math.abs(px - this.boulderX) < 120 && Math.abs(feetY - AQUEDUCT_Y) < 42) {
      drawPromptPill(this.boulderX, AQUEDUCT_Y - 82, 'E', 'PUSH BOULDER OFF CHUTE', '#ffe588');
    }
    if (!this.sluiceOpened && Math.abs(px - SLUICE_X) < 115 && Math.abs(feetY - SLUICE_Y) < 48) {
      if (!this.hasCrankHandle) {
        drawPromptPill(SLUICE_X, SLUICE_Y - 90, 'E', 'CRANK MISSING • RIDE CABLE EAST →', '#ffd878');
      } else {
        drawPromptPill(SLUICE_X, SLUICE_Y - 90, 'E', 'FIT CRANK & OPEN SLUICE', '#88f2be');
      }
    }
    if (this.ropeGrabbed) {
      drawPromptPill(px, feetY - 126, 'A/D', 'HOLD D / A TO GLIDE ACROSS', '#9ee8ff');
    } else if (Math.abs(px - CABLE_X1) < 92 && Math.abs(feetY - SLUICE_Y) < 52) {
      drawPromptPill(CABLE_X1, CABLE_Y1 - 36, 'E', 'HANG ON GUARD CABLE →', '#9ee8ff');
    } else if (Math.abs(px - CABLE_X2) < 92 && Math.abs(feetY - CRANK_Y) < 52) {
      drawPromptPill(CABLE_X2, CABLE_Y2 - 36, 'E', '← HANG ON CABLE TO DAM', '#9ee8ff');
    }
    if (!this.hasCrankHandle && Math.abs(px - CRANK_X) < 115 && Math.abs(feetY - CRANK_Y) < 48) {
      if (this.getAliveWatchmenCount() > 0) {
        drawPromptPill(CRANK_X, CRANK_Y - 96, '!', 'DEFEAT NIGHT WATCHMEN FIRST', '#ff8e9e');
      } else {
        drawPromptPill(CRANK_X, CRANK_Y - 96, 'E', 'TAKE IRON SLUICE CRANK', '#ffe588');
      }
    }
    if (this.liftState === 'snagged') {
      if (!this.snagCleared) {
        drawPromptPill(SNAG_ROOT_X + 12, SNAG_ROOT_Y - 82, 'E', 'CHOP SNAGGED CLIFF ROOT', '#ff8e9e');
      } else {
        drawPromptPill(LIFT_CX, SNAG_LIFT_Y - 122, '←', 'JUMP BACK ONTO WOODEN LIFT', '#88f2be');
      }
    }
    if (this.millPowered && !this.zipActive && Math.abs(px - this.zipStartX) < 105 && Math.abs(feetY - this.zipStartY) < 48) {
      drawPromptPill(this.zipStartX, this.zipStartY - 82, 'E', 'ROPE-SLIDE TO MIRA', '#ffe588');
    }
    if (this.liftState === 'top' && px >= LIFT_X1 - 60 && px <= LIFT_X2 + 30 && Math.abs(feetY - this.liftY) < 48) {
      drawPromptPill(LIFT_CX, this.liftY - 122, 'E', 'RIDE LIFT TO RIVER', '#ffe588');
    } else if (this.liftState === 'locked' && px >= CLIFF_EDGE_X - 110 && Math.abs(feetY - CLIFF_TOP_Y) < 48) {
      drawPromptPill(LIFT_CX, CLIFF_TOP_Y - 116, '!', 'RESTORE WATERMILL TO LOWER LIFT', '#9ee8ff');
    } else if (this.liftState === 'bottom' && px >= LIFT_X1 - 30 && px <= LIFT_X2 + 30 && Math.abs(feetY - this.liftY) < 48) {
      drawPromptPill(LIFT_CX, this.liftY - 122, 'E', 'RIDE LIFT BACK UP', '#9ee8ff');
    }
    if (this.ferryPromptActive) {
      drawPromptPill(30350, RIVER_PIER_Y - 118, 'E', 'BOARD MOONLIT FERRY', '#ffe588');
    }

    // Quiet Atmospheric Night Subtitle Ribbon (Mira's Watermill Story & Scenic Cliff-Lift Descent!)
    if (this.subtitleText) {
      const bx = logicalW * 0.5;
      const by = logicalH - 64;
      fgCtx.save();
      fgCtx.fillStyle = 'rgba(8, 12, 24, 0.86)';
      fgCtx.strokeStyle = 'rgba(182, 224, 255, 0.55)';
      fgCtx.lineWidth = 1.5;
      fgCtx.beginPath();
      fgCtx.roundRect(bx - 350, by - 26, 700, 52, 14);
      fgCtx.fill();
      fgCtx.stroke();

      fgCtx.fillStyle = this.subtitleSpeaker === 'MIRA' ? '#ffafd2' : '#7ef2ff';
      fgCtx.font = '900 11px -apple-system, BlinkMacSystemFont, sans-serif';
      fgCtx.textAlign = 'center';
      fgCtx.fillText(this.subtitleSpeaker, bx, by - 9);

      fgCtx.fillStyle = '#f2f8ff';
      fgCtx.font = '600 13px -apple-system, BlinkMacSystemFont, sans-serif';
      fgCtx.fillText(this.subtitleText, bx, by + 11);
      fgCtx.restore();
    }
  }
}
