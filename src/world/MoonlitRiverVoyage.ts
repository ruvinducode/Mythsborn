import { audioManager } from '@core/AudioManager';
import type { PlayerController } from '@player/PlayerController';
import type { InputState } from '@/types/game';
import type {
  KaelAerialComboInstance,
  KaelCombatSystemInstance,
  SakuraElaraRescueInstance,
  SakuraForestAtmosphereInstance,
  SakuraPigeonGuideInstance,
  ShinobiFighterInstance,
  ShinobiVfxInstance,
} from '@/types/globals';
import { clamp, lerp, stepBlink } from '@utils/math';

export type VoyagePhaseId =
  | 'scenic_launch'   // 0..30s  — 30s free scenic paddling & sightseeing!
  | 'rapids_1'        // 30..58s — Idea 1: Rapids balance + driftwood logs + low arches + rocks
  | 'calm_1'          // 58..78s — 20s free scenic paddling & leak repair!
  | 'shinobi_ambush'  // 78..110s — Idea 2 + 4: Shadow-Clan river skiffs, boarding ninjas, fire arrows & hull leaks
  | 'calm_2'          // 110..130s — 20s free scenic paddling past Floating Vermilion Water Torii!
  | 'final_gauntlet'  // 130..160s — Climax Combo: Rapids + Logs + Fire Arrows + Elite River Captain
  | 'harbor_arrival'  // 160..174s — Peaceful glide into Village Harbor Dock
  | 'arrived';        // Docked Victory!

interface PhaseDef {
  readonly id: VoyagePhaseId;
  readonly label: string;
  readonly duration: number;
  readonly isCalm: boolean;
}

const VOYAGE_PHASES: readonly PhaseDef[] = [
  { id: 'scenic_launch', label: 'MOONLIT RIVER LAUNCH • FREE PADDLE', duration: 30, isCalm: true },
  { id: 'rapids_1', label: 'SURGING RAPIDS • BALANCE & SLASH LOGS!', duration: 28, isCalm: false },
  { id: 'calm_1', label: 'LANTERN VALLEY • FREE PADDLE', duration: 20, isCalm: true },
  { id: 'shinobi_ambush', label: 'SHADOW-CLAN RIVER AMBUSH!', duration: 32, isCalm: false },
  { id: 'calm_2', label: 'FLOATING WATER TORII • FREE PADDLE', duration: 20, isCalm: true },
  { id: 'final_gauntlet', label: 'FINAL RAPIDS & RIVER CAPTAIN!', duration: 30, isCalm: false },
  { id: 'harbor_arrival', label: 'APPROACHING VILLAGE HARBOR', duration: 14, isCalm: true },
];

const TOTAL_VOYAGE_DURATION = VOYAGE_PHASES.reduce((acc, p) => acc + p.duration, 0);

// Synchronized with area12-moonlit-river in waterZones.ts!
export const VOYAGE_BASE_CAM_X = 30480;
export const VOYAGE_CAM_Y = -185;
export const VOYAGE_WATER_Y = 304;
const BOAT_SCREEN_X = 415; // Boat center X on screen -> 865px forward sightline!
const BOAT_SCALE = 0.82;   // Sleek balanced ferry scale matching Kael & Mira's proportions!
const DECK_HALF_W = 104;   // Walkable Kael deck half-width along boat (-42 .. +96)

interface RiverHazard {
  id: number;
  kind: 'log' | 'rock' | 'arch';
  archVariant?: 'bridge' | 'tree' | 'gate';
  relX: number; // Horizontal offset from boatCenterX (spawns around +960, moves left)
  y: number;    // World Y
  w: number;
  h: number;
  speedMult: number;
  resolved: boolean;
  slashed: boolean;
  splitTimer: number;
  warned: boolean;
  hitBoat: boolean;
}

interface FireArrow {
  x: number; // Screen-relative offset from boatCenterX
  y: number; // World Y
  vx: number;
  vy: number;
  active: boolean;
  deflected: boolean;
  trail: Array<{ x: number; y: number }>;
}

interface BoardingNinja {
  id: number;
  isCaptain: boolean;
  state: 'skiff_approach' | 'leaping' | 'deck' | 'hurt' | 'attack' | 'knocked_water' | 'water_sinking';
  relX: number;     // Offset from boatCenterX
  y: number;        // World Y (feet)
  vx: number;
  vy: number;
  fallRot: number;
  fallRotSpeed: number;
  sinkTimer: number;
  secondaryRippleDone: boolean;
  leapT: number;
  leapStartX: number;
  leapStartY: number;
  leapTargetRelX: number;
  facing: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  hitCooldown: number;
  hurtTimer: number;
  attackCooldown: number;
  stateTimer: number;
  attackDur: number;
  attackHitDone: boolean;
  moveIdx: number;
  moves: readonly string[];
  fighter: ShinobiFighterInstance | null;
}

interface WaterSplashRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
}

interface BoatWakeWavelet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rx: number;
  ry: number;
  growX: number;
  life: number;
  maxLife: number;
  phase: number;
  isCrest: boolean;
}

interface HullLeak {
  localX: number; // -68 .. +78 along boat hull
  severity: number; // 0.65 .. 1.0
  patchProg: number; // 0 .. 1
  spoutPhase: number;
}

interface ScenicProp {
  kind: 'lantern' | 'torii' | 'bough';
  relX: number;
  y: number;
  scale: number;
  phase: number;
}

interface VoyageParticle {
  x: number; // World X (or boat-relative converted to world X at render)
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'spray' | 'splinter' | 'spark' | 'fire' | 'foam';
  rot?: number;
  vrot?: number;
}

interface FloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

/**
 * Area 12 — Ultra-Realistic Great Moonlit River Voyage (Ideas 1 + 2 + 4)
 * ----------------------------------------------------------------------
 * - Runs live on the real PixiJS v8 WebGL Moonlit River (`area12-moonlit-river`) at locked 60 FPS!
 * - Real SVG Kael (full sword combat, duck, jump, guard/deflect), real SVG Mira (steering stern oar),
 *   real Kiki macaw scout (warning ahead of hazards!), and real `SakuraShinobiRig` boarding ninjas!
 * - Exact user-requested pacing:
 *     30s Free Scenic Paddle -> Rapids & Driftwood -> 20s Free Paddle ->
 *     Shadow-Clan River Ambush & Hull Leaks -> 20s Free Paddle (Floating Torii) ->
 *     Final Rapids + Captain -> Village Harbor Arrival!
 */
export class MoonlitRiverVoyage {
  public active = false;
  public exitRequested = false;

  private phaseIdx = 0;
  private phaseTimer = 0;
  private totalElapsed = 0;
  private voyageDist = 0; // Total pixels traveled downstream

  // Boat physics (tilt balance, buoyancy/sinking, surge/steer!)
  private boatSpeed = 160;
  private boatTilt = 0;        // -1 (left capsize) .. +1 (right capsize)
  private boatTiltVel = 0;
  private tiltDangerTimer = 0; // Capsizes if |boatTilt| > 0.90 for 1.65s!
  private boatBob = 0;
  private boatSteerOffset = 0; // Visual dodge lift when pressing [E] lean-steer for rocks!
  private steerCooldown = 0;
  private steerActiveTimer = 0;

  // Hull & Idea 4 (Leak & Bilge Water Sinking + Interactive Hold-[E] Repair!)
  private hullHp = 100;
  private readonly maxHullHp = 100;
  private waterLevel = 0;      // 0..100% -> sinks at 100%!
  private leaks: HullLeak[] = [];
  private patchedMarks: Array<{ localX: number; life: number }> = [];
  private kaelRepairing = false;
  private activeRepairLeak: HullLeak | null = null;
  private repairPhase = 0;
  private repairSoundTimer = 0;

  // Kael local boat-deck physics (so Kael moves smoothly WITH the moving boat!)
  private kaelRelX = 18;
  private kaelJumpY = 0;       // <= 0 height above deck
  private kaelJumpVy = 0;
  private kaelOnDeck = true;
  private kaelHurtCooldown = 0;
  private damageFlash = 0;
  private screenShake = 0;

  // Failure & Victory states + Realistic Sinking / Water-Fall Physics!
  private failReason: 'capsize' | 'sink' | 'ko' | null = null;
  private failTimer = 0;
  private sinkBoatDrop = 0;
  private kaelWaterX = 0;
  private kaelWaterY = 0;
  private kaelWaterVy = 0;
  private kaelInRiver = false;
  private kaelFallStarted = false;
  private miraWaterX = 0;
  private miraWaterY = 0;
  private miraWaterVy = 0;
  private miraInRiver = false;
  private miraFallStarted = false;
  private miraDucking = false;
  private miraDuckForArchId: number | null = null;
  private kikiDucking = false;
  private kikiDuckBlend = 0;
  private arrived = false;
  private arrivedTimer = 0;
  private finaleTriggered = false;

  // Score stats for Victory card
  private logsSlashed = 0;
  private rocksDodged = 0;
  private arrowsDeflected = 0;
  private ninjasDefeated = 0;

  // Interactive Entities
  private hazards: RiverHazard[] = [];
  private arrows: FireArrow[] = [];
  private ninjas: BoardingNinja[] = [];
  private scenicProps: ScenicProp[] = [];
  private particles: VoyageParticle[] = [];
  private waterRipples: WaterSplashRipple[] = [];
  private boatWake: BoatWakeWavelet[] = [];
  private wakeSpawnAcc = 0;
  private floatTexts: FloatText[] = [];
  private shinobiVfx: ShinobiVfxInstance | null = null;

  // Spawner timers & narrative
  private nextId = 1;
  private archCycleIdx = 0;
  private hazardSpawnTimer = 0;
  private arrowSpawnTimer = 0;
  private ninjaWaveIdx = 0;
  private scenicSpawnTimer = 0;
  private toriiSpawned = false;
  private kikiAlertText = '';
  private kikiAlertTimer = 0;
  private subtitleSpeaker = '';
  private subtitleText = '';
  private subtitleTimer = 0;
  private toastText = '';
  private toastTimer = 0;
  private prevInteractDown = false;
  private prevJumpDown = false;
  private prevFightDown = false;
  private oarsPhase = 0;
  private kaelRidingBoat = true; // true = rowing at oar ([A] back / [D] forward); false = standing on deck ([R] to ride again!)
  private timerActive = false;   // Phase countdown ONLY runs while riding & holding [D]!
  private kaelRowing = true;
  private rowPower = 0.65;
  private prevOarDip = false;
  // Exact live world-space coordinates of Kael's SVG fists (computed via forward kinematics for 100% locked oar grip!)
  private kaelFrontHandX = 0;
  private kaelFrontHandY = 0;
  private kaelBackHandX = 0;
  private kaelBackHandY = 0;

  // Pre-baked studio sprites (baked ONCE -> 0 per-frame gradient allocations -> 60 FPS!)
  private ferryHullBack: HTMLCanvasElement | null = null;
  private ferryHullFront: HTMLCanvasElement | null = null;
  private skiffCanvas: HTMLCanvasElement | null = null;
  private logCanvas: HTMLCanvasElement | null = null;
  private logHalfCanvas: HTMLCanvasElement | null = null;
  private rockCanvas: HTMLCanvasElement | null = null;
  // 3 Ultra-Realistic Split-Layer 3D Ducking Arches (BACK supports in river + FRONT overhead beam above boat!)
  private archBridgeBack: HTMLCanvasElement | null = null;
  private archBridgeFront: HTMLCanvasElement | null = null;
  private archTreeBack: HTMLCanvasElement | null = null;
  private archTreeFront: HTMLCanvasElement | null = null;
  private archGateBack: HTMLCanvasElement | null = null;
  private archGateFront: HTMLCanvasElement | null = null;
  private waterToriiCanvas: HTMLCanvasElement | null = null;
  private lanternFloatCanvas: HTMLCanvasElement | null = null;
  private harborCanvas: HTMLCanvasElement | null = null;
  private glowAmber: HTMLCanvasElement | null = null;
  // Pre-baked panoramic Moonlit Night Sky, Full Moon & 3-Layer Seamless Parallax Mountain Ranges (0.1ms/frame -> 60 FPS!)
  private voyageSkyCanvas: HTMLCanvasElement | null = null;
  private moonGlowCanvas: HTMLCanvasElement | null = null;
  private farMountainsCanvas: HTMLCanvasElement | null = null;
  private midMountainsCanvas: HTMLCanvasElement | null = null;
  private nearBankCanvas: HTMLCanvasElement | null = null;
  private forestRef: SakuraForestAtmosphereInstance | null = null;
  private readonly bankTreeLayout: Array<{
    x: number;
    scale: number;
    flip: number;
    isSakura: boolean;
    ultraId: string;
    greenIdx: number;
  }> = [
      // Island 1 (x = 60..540): Tea-House & Sakura Mangrove Island
      { x: 124, scale: 0.29, flip: 1, isSakura: true, ultraId: 'tree-riverbank', greenIdx: 0 },
      { x: 212, scale: 0.28, flip: -1, isSakura: false, ultraId: 'tree-cliffside', greenIdx: 0 },
      { x: 298, scale: 0.29, flip: 1, isSakura: true, ultraId: 'tree-shidare', greenIdx: 1 },
      { x: 502, scale: 0.26, flip: -1, isSakura: true, ultraId: 'tree-somei-yoshino', greenIdx: 2 },
      // --- Medium-Wide Open Moonlit Channel #1 (x = 540..980 = 440px open river!) ---
      // Island 2 (x = 980..1540): Vermilion Torii Shrine & Cove Waterfall Island (Torii at x = 1330)
      { x: 1052, scale: 0.28, flip: 1, isSakura: true, ultraId: 'tree-spirit-sakura', greenIdx: 1 },
      { x: 1142, scale: 0.30, flip: -1, isSakura: false, ultraId: 'tree-cliffside', greenIdx: 3 },
      { x: 1224, scale: 0.30, flip: -1, isSakura: true, ultraId: 'tree-yamazakura', greenIdx: 2 },
      { x: 1438, scale: 0.29, flip: 1, isSakura: true, ultraId: 'tree-shidare', greenIdx: 0 },
      { x: 1496, scale: 0.27, flip: -1, isSakura: false, ultraId: 'tree-twin-trunk', greenIdx: 1 },
      // --- HUGE Wide-Open Moonlit River Expanse #2 (x = 1540..2520 = 980px open river!) ---
      // Island 3 (x = 2520..2810): Intimate Weeping Sakura & Kadolana Mangrove Islet!
      { x: 2584, scale: 0.29, flip: 1, isSakura: true, ultraId: 'tree-yaezakura', greenIdx: 4 },
      { x: 2672, scale: 0.27, flip: -1, isSakura: false, ultraId: 'tree-garden-gnarled', greenIdx: 4 },
      { x: 2748, scale: 0.28, flip: 1, isSakura: true, ultraId: 'tree-riverbank', greenIdx: 2 },
    ];

  // Exact shared elevation curve for our 3 Moonlit River Islands ("Podi Dupath") across a vast 3200px loop!
  // Varied organic spacing: 440px medium open channel -> 980px HUGE open river expanse -> 450px channel!
  private evalRiverIslandHeight(x: number): number {
    const islands: ReadonlyArray<{ x1: number; x2: number; peak: number; phase: number }> = [
      { x1: 60, x2: 540, peak: 52, phase: 0.4 },     // Island 1: Tea-House & Sakura Mangrove Island
      { x1: 980, x2: 1540, peak: 58, phase: 1.7 },   // Island 2: Vermilion Torii Shrine Island
      { x1: 2520, x2: 2810, peak: 46, phase: 3.1 },  // Island 3: Weeping Sakura & Kadolana Islet
    ];
    for (const isl of islands) {
      if (x >= isl.x1 && x <= isl.x2) {
        const u = (x - isl.x1) / (isl.x2 - isl.x1);
        const env = Math.pow(Math.sin(u * Math.PI), 0.78);
        const undul = 1 + Math.sin(u * Math.PI * 3 + isl.phase) * 0.14 + Math.cos(u * Math.PI * 5) * 0.06;
        return Math.max(0, isl.peak * env * undul);
      }
    }
    return 0;
  }

  constructor() {
    this.bakeAllSprites();
  }

  public attachForest(forest: SakuraForestAtmosphereInstance): void {
    this.forestRef = forest;
  }

  public isActive(): boolean {
    return this.active;
  }

  public getCurrentPhase(): PhaseDef {
    return VOYAGE_PHASES[clamp(this.phaseIdx, 0, VOYAGE_PHASES.length - 1)];
  }

  public getCameraX(): number {
    return VOYAGE_BASE_CAM_X + this.voyageDist;
  }

  public getCameraY(): number {
    return VOYAGE_CAM_Y;
  }

  public getBoatCenterX(): number {
    return this.getCameraX() + BOAT_SCREEN_X;
  }

  public getDamageFlash(): number {
    return this.damageFlash;
  }

  public getScreenShake(): number {
    return this.screenShake;
  }

  public isKaelInWater(): boolean {
    return this.kaelInRiver;
  }

  /**
   * Fires ONCE ~1.4s after docking at the Village Lantern Harbor so the player watches the ferry
   * glide smoothly up to the pier right before the Chapter 1 Finale Cutscene begins!
   */
  public consumeFinaleTrigger(): boolean {
    if (this.arrived && !this.finaleTriggered && this.arrivedTimer >= 1.35) {
      this.finaleTriggered = true;
      return true;
    }
    return false;
  }

  public getFerrySprites(): { back: HTMLCanvasElement | null; front: HTMLCanvasElement | null } {
    if (!this.ferryHullBack || !this.ferryHullFront) {
      this.bakeAllSprites();
    }
    return { back: this.ferryHullBack, front: this.ferryHullFront };
  }

  public getVoyageStats(): {
    hullPct: number;
    logsSlashed: number;
    rocksDodged: number;
    ninjasDefeated: number;
  } {
    return {
      hullPct: Math.round(clamp(this.hullHp, 0, 100)),
      logsSlashed: this.logsSlashed,
      rocksDodged: this.rocksDodged,
      ninjasDefeated: this.ninjasDefeated,
    };
  }

  /**
   * Exact world-space position for Kiki: proudly perched on the curved cedar bow lantern post
   * during clear water, and fluttering with flapping wings down into the sheltered boat bow
   * well BEFORE any low arch (then flying smoothly back up once clear!).
   */
  private getKikiPerchWorld(): { x: number; y: number; tiltRad: number; isFlying: boolean } {
    const boatX = this.getBoatCenterX();
    const boatY = VOYAGE_WATER_Y - 14 + this.boatBob + this.getSinkDrop() + this.boatSteerOffset * 0.45;
    const tiltRad = this.boatTilt * 0.24;
    const u = clamp(this.kikiDuckBlend, 0, 1);
    const e = u * u * (3 - 2 * u); // Smooth ease-in-out swoop!
    const isFlying = u > 0.04 && u < 0.96;
    // Graceful curved flutter arc: lifts slightly off the perch as wings open, then swoops down/up!
    const flutterArcY = Math.sin(u * Math.PI) * 32;
    const flutterArcX = Math.sin(u * Math.PI) * (this.kikiDucking ? -14 : 14);
    const localX = (lerp(165, 122, e) + flutterArcX) * BOAT_SCALE;
    const localY = (lerp(-107, -22, e) - flutterArcY) * BOAT_SCALE;
    return {
      x: boatX + localX * Math.cos(tiltRad) - localY * Math.sin(tiltRad),
      y: boatY + localX * Math.sin(tiltRad) + localY * Math.cos(tiltRad),
      tiltRad,
      isFlying,
    };
  }

  /**
   * Keeps Kiki perched proudly on the boat bow tip while sailing — briefly spreads & flaps her wings
   * to fly down into the boat before low arches (and fly back up after!) — and launches into worried
   * hovering flight above Kael & Mira if the boat sinks or capsizes!
   */
  public syncPigeon(dt: number, pigeonGuide: SakuraPigeonGuideInstance, time: number): void {
    if (!this.active) return;
    if (this.failReason === 'sink' || this.failReason === 'capsize') {
      const hoverX = this.kaelInRiver ? (this.kaelWaterX + this.miraWaterX) * 0.5 : this.getBoatCenterX();
      pigeonGuide.stepCutsceneFlight?.(dt, hoverX, VOYAGE_WATER_Y + 42, time);
      return;
    }
    const perch = this.getKikiPerchWorld();
    if (perch.isFlying && typeof pigeonGuide.stepBoatFlutter === 'function') {
      // Face toward flight direction while flapping wings: inward (-1) when diving into boat, forward (+1) when flying back up!
      const flyFacing = this.kikiDucking ? -1 : 1;
      pigeonGuide.stepBoatFlutter(dt, perch.x, perch.y, flyFacing, time);
    } else if (typeof pigeonGuide.stepBoatPerch === 'function') {
      pigeonGuide.stepBoatPerch(dt, perch.x, perch.y, 1, perch.tiltRad, time);
    } else {
      pigeonGuide.x = perch.x;
      pigeonGuide.y = perch.y;
      pigeonGuide.facing = 1;
    }
  }

  public isKaelRidingBoat(): boolean {
    return this.kaelRidingBoat;
  }

  public getObjectiveText(): string {
    if (this.failReason) return 'VOYAGE FAILED • PRESS [E] TO RETRY';
    if (this.arrived) return 'VILLAGE HARBOR REACHED! • [E] REPLAY';
    const ph = this.getCurrentPhase();
    const rem = Math.max(0, Math.ceil(ph.duration - this.phaseTimer));
    if (this.leaks.length > 0 && this.waterLevel > 40) return 'PATCH HULL LEAK [E] • DON\'T SINK!';
    if (!this.kaelRidingBoat) return `PRESS [R] TO RIDE BOAT (${rem}s)`;
    if (!this.timerActive) return `HOLD [D] TO ROW FORWARD (${rem}s)`;
    if (ph.isCalm) return `${ph.label} (${rem}s)`;
    return ph.label;
  }

  public startVoyage(player: PlayerController, elaraRescue?: SakuraElaraRescueInstance): void {
    this.active = true;
    this.exitRequested = false;
    this.phaseIdx = 0;
    this.phaseTimer = 0;
    this.totalElapsed = 0;
    this.voyageDist = 0;
    this.boatSpeed = 16;
    this.kaelRidingBoat = true;
    this.timerActive = false;
    this.boatTilt = 0;
    this.boatTiltVel = 0;
    this.tiltDangerTimer = 0;
    this.boatSteerOffset = 0;
    this.steerCooldown = 0;
    this.steerActiveTimer = 0;
    this.hullHp = this.maxHullHp;
    this.waterLevel = 0;
    this.leaks = [];
    this.patchedMarks = [];
    this.kaelRepairing = false;
    this.activeRepairLeak = null;
    this.repairPhase = 0;
    this.repairSoundTimer = 0;
    this.kaelRelX = 18;
    this.kaelJumpY = 0;
    this.kaelJumpVy = 0;
    this.kaelOnDeck = true;
    this.kaelRidingBoat = true;
    this.timerActive = false;
    this.boatSpeed = 16;
    this.kaelHurtCooldown = 0;
    this.damageFlash = 0;
    this.screenShake = 0;
    this.failReason = null;
    this.failTimer = 0;
    this.sinkBoatDrop = 0;
    this.kaelInRiver = false;
    this.kaelFallStarted = false;
    this.miraInRiver = false;
    this.miraFallStarted = false;
    this.miraDucking = false;
    this.miraDuckForArchId = null;
    this.kikiDucking = false;
    this.kikiDuckBlend = 0;
    this.setWaterlineSvgClip(false);
    this.arrived = false;
    this.arrivedTimer = 0;
    this.finaleTriggered = false;
    this.logsSlashed = 0;
    this.rocksDodged = 0;
    this.arrowsDeflected = 0;
    this.ninjasDefeated = 0;
    this.hazards = [];
    this.arrows = [];
    this.ninjas = [];
    this.scenicProps = [];
    this.particles = [];
    this.waterRipples = [];
    this.boatWake = [];
    this.wakeSpawnAcc = 0;
    this.floatTexts = [];
    this.hazardSpawnTimer = 2.0;
    this.arrowSpawnTimer = 4.0;
    this.ninjaWaveIdx = 0;
    this.scenicSpawnTimer = 1.4;
    this.toriiSpawned = false;
    this.kikiAlertText = '';
    this.kikiAlertTimer = 0;
    this.prevInteractDown = true; // Prevent immediate accidental trigger on launch frame!
    this.prevJumpDown = false;
    this.prevFightDown = false;

    if (!this.shinobiVfx && typeof window !== 'undefined' && window.SakuraShinobiRig?.PureSteelVFX) {
      this.shinobiVfx = new window.SakuraShinobiRig.PureSteelVFX();
    }

    // Seed initial floating river lanterns for instant atmospheric beauty!
    for (let i = 0; i < 6; i++) {
      this.scenicProps.push({
        kind: 'lantern',
        relX: 160 + i * 210 + (i % 2) * 45,
        y: VOYAGE_WATER_Y + 4 + (i % 3) * 14,
        scale: 0.78 + (i % 3) * 0.14,
        phase: i * 1.4,
      });
    }

    // Equip Kael's Twin Short Swords & cleanly reset ALL rig transform states (prevents any squash/skew/spin carryover!)
    player.weapon = 'dual-swords';
    player.hp = player.maxHp || 200;
    player.vx = 0;
    player.vy = 0;
    player.facing = 1;
    player.visualFacing = 1;
    player.isSwimming = false;
    player.swimBodyRot = 0;
    player.isDead = false;
    player.isDodging = false;
    player.isCrouching = false;
    player.isGuarding = false;
    player.isAttacking = false;
    player.squashX = 1;
    player.squashY = 1;
    player.spinAngle = 0;
    player.yawAngle = 0;
    player.turnTimer = 0;
    player.crouchBlend = 0;
    player.angryTimer = 0;
    player.angryBlend = 0;
    player.deathFallAngle = 0;
    player.deathDropY = 0;

    if (elaraRescue) {
      elaraRescue.activatePagodaCourtyardReunion?.();
      elaraRescue.courtyardReunionDone = true;
    }

    this.setSubtitle(
      'MIRA',
      '"We\'re finally on the Great Moonlit River! Hold [D] to row forward, [A] to paddle back, or [R] anytime to get back on the oar!"',
      7.2,
    );
    this.toastText = 'GREAT MOONLIT RIVER — Hold [D] Row Forward • [A] Back • [F] Fight • [R] Ride Boat!';
    this.toastTimer = 5.5;
    window.sakuraAudio?.playVictoryChime?.();
  }

  private setWaterlineSvgClip(active: boolean, camY = VOYAGE_CAM_Y): void {
    if (typeof document === 'undefined') return;
    const svg = document.getElementById('character-svg-layer') as HTMLElement | null;
    if (!svg) return;
    if (!active) {
      if (svg.style.clipPath) svg.style.clipPath = '';
      return;
    }
    // Clip character SVGs right at the REAL PixiJS GPU Moonlit Water surface (y = VOYAGE_WATER_Y + 4)
    // so Kael & Mira submerge smoothly into the real shimmering GPU water without changing the water at all!
    const screenWaterY = VOYAGE_WATER_Y + 4 - camY;
    const bottomInsetPct = clamp(((720 - screenWaterY) / 720) * 100, 0, 100);
    svg.style.clipPath = `inset(0px 0px ${bottomInsetPct.toFixed(2)}% 0px)`;
  }

  private syncKaelSwordDom(showSwords: boolean): void {
    if (typeof document === 'undefined') return;
    const disp = showSwords ? 'inline' : 'none';
    const swL = document.getElementById('kael-sword-left');
    const swR = document.getElementById('kael-sword-right');
    if (swL && swL.style.display !== disp) swL.style.display = disp;
    if (swR && swR.style.display !== disp) swR.style.display = disp;
  }

  public stopVoyage(): void {
    this.active = false;
    this.exitRequested = false;
    this.setWaterlineSvgClip(false);
    this.hazards = [];
    this.arrows = [];
    this.ninjas = [];
    this.leaks = [];
    this.particles = [];
  }

  private retryCurrentPhase(player: PlayerController): void {
    this.failReason = null;
    this.failTimer = 0;
    this.sinkBoatDrop = 0;
    this.kaelInRiver = false;
    this.kaelFallStarted = false;
    this.miraInRiver = false;
    this.miraFallStarted = false;
    this.miraDucking = false;
    this.miraDuckForArchId = null;
    this.kikiDucking = false;
    this.kikiDuckBlend = 0;
    this.setWaterlineSvgClip(false);
    this.phaseTimer = 0;
    this.boatTilt = 0;
    this.boatTiltVel = 0;
    this.tiltDangerTimer = 0;
    this.boatSteerOffset = 0;
    this.hullHp = this.maxHullHp;
    this.waterLevel = 0;
    this.leaks = [];
    this.patchedMarks = [];
    this.kaelRepairing = false;
    this.activeRepairLeak = null;
    this.repairPhase = 0;
    this.repairSoundTimer = 0;
    this.hazards = [];
    this.arrows = [];
    this.ninjas = [];
    this.particles = [];
    this.waterRipples = [];
    this.boatWake = [];
    this.kaelRelX = 18;
    this.kaelJumpY = 0;
    this.kaelJumpVy = 0;
    this.kaelOnDeck = true;
    this.kaelRidingBoat = true;
    this.timerActive = false;
    this.boatSpeed = 16;
    this.kaelHurtCooldown = 0.8;
    this.damageFlash = 0;
    this.hazardSpawnTimer = 1.6;
    this.arrowSpawnTimer = 3.2;
    this.ninjaWaveIdx = 0;
    player.hp = player.maxHp || 200;
    player.isDead = false;
    player.isSwimming = false;
    player.swimBodyRot = 0;
    player.isDodging = false;
    player.isCrouching = false;
    player.isGuarding = false;
    player.isAttacking = false;
    player.squashX = 1;
    player.squashY = 1;
    player.spinAngle = 0;
    player.yawAngle = 0;
    player.turnTimer = 0;
    player.crouchBlend = 0;
    player.deathFallAngle = 0;
    player.deathDropY = 0;
    this.prevInteractDown = true;
    this.prevJumpDown = true;
    const ph = this.getCurrentPhase();
    this.toastText = `RETRYING: ${ph.label} — Full Hull & Balance Restored!`;
    this.toastTimer = 3.6;
    window.sakuraAudio?.playTempleBell?.();
  }

  private setSubtitle(speaker: string, text: string, dur: number): void {
    this.subtitleSpeaker = speaker;
    this.subtitleText = text;
    this.subtitleTimer = dur;
  }

  private setKikiAlert(text: string, dur = 2.0): void {
    this.kikiAlertText = text;
    this.kikiAlertTimer = dur;
  }

  private spawnParticles(
    wx: number,
    wy: number,
    count: number,
    colorA: string,
    colorB: string,
    kind: VoyageParticle['kind'],
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 110) break;
      const ang = Math.random() * Math.PI * 2;
      const spd = kind === 'spray' ? 55 + Math.random() * 145 : 85 + Math.random() * 210;
      this.particles.push({
        x: wx + (Math.random() - 0.5) * 20,
        y: wy + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd - (kind === 'spray' ? 40 : 15),
        vy: Math.sin(ang) * spd - (kind === 'fire' ? 110 : 135),
        r: kind === 'splinter' ? 3.5 + Math.random() * 3.8 : 2.2 + Math.random() * 3.0,
        color: i % 2 === 0 ? colorA : colorB,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.48,
        kind,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
      });
    }
  }

  private addFloatText(x: number, y: number, text: string, color: string): void {
    this.floatTexts.push({ x, y, vy: -64, text, color, life: 0, maxLife: 0.95 });
  }

  private damageHull(dmg: number, leakLocalX: number, reason: string): void {
    this.hullHp = Math.max(0, this.hullHp - dmg);
    this.screenShake = Math.max(this.screenShake, 10);
    this.damageFlash = 0.55;
    audioManager.playLand('wood', 460);
    this.addFloatText(this.getBoatCenterX() + leakLocalX, VOYAGE_WATER_Y - 56, `-${dmg} HULL!`, '#ff6e82');

    // Idea 4: Open a hull leak whenever the boat takes real damage!
    if (this.leaks.length < 3) {
      this.leaks.push({
        localX: clamp(leakLocalX, -62, 74),
        severity: 0.78 + Math.random() * 0.25,
        patchProg: 0,
        spoutPhase: Math.random() * Math.PI * 2,
      });
      this.waterLevel = Math.min(100, this.waterLevel + 10);
      this.toastText = `HULL BREACH (${reason}) — Stand near leak & HOLD [E] to repair!`;
      this.toastTimer = 4.2;
      this.setSubtitle('MIRA', '"Water\'s pouring through a cracked plank! Crouch by the leak and hold [E] to fix it!"', 4.4);
    } else {
      this.waterLevel = Math.min(100, this.waterLevel + 18);
    }

    if (this.hullHp <= 0) {
      this.triggerFail('sink');
    }
  }

  private triggerFail(reason: 'capsize' | 'sink' | 'ko'): void {
    if (this.failReason) return;
    this.failReason = reason;
    this.failTimer = 0;
    this.sinkBoatDrop = clamp((this.waterLevel / 100) * 14, 0, 14);
    this.kaelInRiver = false;
    this.kaelFallStarted = false;
    this.miraInRiver = false;
    this.miraFallStarted = false;
    this.miraDucking = false;
    this.miraDuckForArchId = null;
    this.kaelRowing = false;
    this.kaelRepairing = false;
    this.activeRepairLeak = null;
    this.rowPower = 0;
    if (reason === 'sink') {
      this.waterLevel = 100;
    }
    // Knock any boarding ninjas off the sinking/capsizing deck using Bandit water-fall ragdoll physics!
    if (reason === 'sink' || reason === 'capsize') {
      for (const n of this.ninjas) {
        if (n.state !== 'knocked_water' && n.state !== 'water_sinking') {
          n.state = 'knocked_water';
          n.vx = 65 + Math.random() * 55;
          n.vy = -80;
          n.fallRot = 0.25;
          n.fallRotSpeed = 7.2 + Math.random() * 2.5;
          n.sinkTimer = 0;
          n.secondaryRippleDone = false;
          if (n.fighter) n.fighter.setAction('waterFall');
        }
      }
    }
    this.screenShake = 14;
    this.damageFlash = 0.72;
    const boatX = this.getBoatCenterX();
    // Dramatic initial water-flood burst over the hull rim!
    this.spawnParticles(boatX - 50, VOYAGE_WATER_Y - 8, 18, '#e8faff', '#78c8f0', 'spray');
    this.spawnParticles(boatX + 45, VOYAGE_WATER_Y - 8, 18, '#e8faff', '#78c8f0', 'spray');
    audioManager.playPlayerHurt(true);
    audioManager.playLand('water', 420);
    if (reason === 'capsize') {
      this.setSubtitle('MIRA', '"Whoa—! The boat flipped! Hold on, Kael!"', 5.0);
    } else if (reason === 'sink') {
      this.setSubtitle('MIRA', '"Water\'s flooding over the sides — the boat is sinking!!"', 5.2);
    } else {
      this.setSubtitle('MIRA', '"Kael! Hang on — let\'s regroup and push through those ninjas!"', 5.0);
    }
  }

  public update(
    dt: number,
    player: PlayerController,
    keys: InputState,
    time: number,
    combat: KaelCombatSystemInstance,
    aerialCombo: KaelAerialComboInstance,
    elaraRescue: SakuraElaraRescueInstance,
    pigeonGuide: SakuraPigeonGuideInstance,
  ): void {
    if (!this.active) return;

    const interactEdge = !!(keys.interact && !this.prevInteractDown);
    const jumpEdge = !!(keys.jumpPressed && !this.prevJumpDown);
    const fightEdge = !!(keys.fightPressed && !this.prevFightDown);
    this.prevInteractDown = !!keys.interact;
    this.prevJumpDown = !!keys.jumpPressed;
    this.prevFightDown = !!keys.fightPressed;

    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
    if (this.subtitleTimer > 0) this.subtitleTimer = Math.max(0, this.subtitleTimer - dt);
    if (this.kikiAlertTimer > 0) this.kikiAlertTimer = Math.max(0, this.kikiAlertTimer - dt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 1.9);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 28);
    if (this.kaelHurtCooldown > 0) this.kaelHurtCooldown = Math.max(0, this.kaelHurtCooldown - dt);
    if (this.steerCooldown > 0) this.steerCooldown = Math.max(0, this.steerCooldown - dt);
    if (this.steerActiveTimer > 0) this.steerActiveTimer = Math.max(0, this.steerActiveTimer - dt);

    // Update particles & floating texts even during fail/victory!
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === 'fire' ? 120 : 460) * dt;
      if (typeof p.rot === 'number' && typeof p.vrot === 'number') p.rot += p.vrot * dt;
    }
    for (let i = this.waterRipples.length - 1; i >= 0; i--) {
      const rp = this.waterRipples[i];
      rp.life += dt;
      rp.x -= this.boatSpeed * 0.72 * dt; // Ripple rings drift naturally backward with the river current!
      const u = clamp(rp.life / rp.maxLife, 0, 1);
      rp.r = lerp(8, rp.maxR, 1 - (1 - u) * (1 - u));
      if (rp.life >= rp.maxLife) this.waterRipples.splice(i, 1);
    }
    // Step realistic animated boat-wake foam & river wavelets streaming smoothly behind the moving ferry!
    for (let i = this.boatWake.length - 1; i >= 0; i--) {
      const wk = this.boatWake[i];
      wk.life += dt;
      if (wk.life >= wk.maxLife) {
        this.boatWake.splice(i, 1);
        continue;
      }
      wk.x += wk.vx * dt;
      wk.y += wk.vy * dt + Math.sin(time * 6.5 + wk.phase) * 5.0 * dt;
      wk.rx += wk.growX * dt;
      wk.ry += 1.6 * dt;
    }
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const ft = this.floatTexts[i];
      ft.life += dt;
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.25, dt);
      if (ft.life >= ft.maxLife) this.floatTexts.splice(i, 1);
    }

    // Handle Realistic Sinking / Capsize Water-Fall Sequence + Retry State!
    if (this.failReason) {
      this.failTimer += dt;
      this.boatSpeed = lerp(this.boatSpeed, 12, Math.min(1, dt * 2.2));
      this.voyageDist += this.boatSpeed * dt;
      const boatX = this.getBoatCenterX();

      // Let knocked-overboard ninjas finish tumbling, splashing & sinking realistically into the river!
      for (let i = this.ninjas.length - 1; i >= 0; i--) {
        const n = this.ninjas[i];
        if (n.state === 'knocked_water' || n.state === 'water_sinking') {
          this.stepNinjaWaterRagdoll(n, dt, time, boatX);
          if (n.sinkTimer > 5.4 || n.relX < -580) {
            this.ninjas.splice(i, 1);
          }
        }
      }

      if (this.failReason === 'sink' || this.failReason === 'capsize') {
        const isSink = this.failReason === 'sink';
        // Clip character SVGs cleanly at the REAL PixiJS GPU Moonlit Water surface (ZERO fake blue cover!)
        this.setWaterlineSvgClip(true, VOYAGE_CAM_Y);

        // 1. Boat floods, tilts steeply & sinks smoothly beneath the REAL GPU moonlit river waves!
        const targetTilt = isSink ? 0.88 : Math.sign(this.boatTilt || 1) * 1.95;
        this.boatTilt = lerp(this.boatTilt, targetTilt, Math.min(1, dt * (isSink ? 1.45 : 3.0)));
        this.sinkBoatDrop = lerp(this.sinkBoatDrop, isSink ? 124 : 74, Math.min(1, dt * (isSink ? 1.25 : 1.9)));
        if (isSink) this.waterLevel = 100;

        // Continuous rising whitewater foam & bubbles around the submerging boat!
        if (this.failTimer < 2.2 && Math.random() < dt * 22) {
          this.spawnParticles(
            boatX + (Math.random() - 0.5) * 195,
            VOYAGE_WATER_Y + 2,
            2,
            '#ecfbff',
            '#7ecdf4',
            'spray',
          );
        }

        // 2. Kael rides the sinking deck smoothly DOWN into the water (NO unrealistic upward hop!),
        //    dips naturally chest/neck-deep under buoyancy, then floats up to shoulder-deep treading water!
        const kaelDeckNow = this.getDeckYAt(this.kaelRelX);
        const kaelBuoyantY = VOYAGE_WATER_Y + 59; // Shoulders & chin right above the real GPU waterline!
        if (!this.kaelFallStarted && (kaelDeckNow >= VOYAGE_WATER_Y + 18 || (!isSink && this.failTimer >= 0.08))) {
          this.kaelFallStarted = true;
          this.kaelWaterX = boatX + this.kaelRelX;
          this.kaelWaterY = kaelDeckNow;
          this.kaelWaterVy = isSink ? 95 : 165; // Natural downward plunge into water (never jumping upward!)
          this.spawnParticles(this.kaelWaterX, VOYAGE_WATER_Y + 2, 22, '#f4fdff', '#82d4f8', 'spray');
          audioManager.playLand('water', 410);
        }
        if (this.kaelFallStarted) {
          // Spring-damper water buoyancy: plunges slightly deep -> smoothly floats to shoulder-deep & bobs!
          const targetY = kaelBuoyantY + Math.sin(time * 3.4) * 3.0;
          const buoyForce = (targetY - this.kaelWaterY) * 14.0;
          this.kaelWaterVy += buoyForce * dt;
          this.kaelWaterVy *= Math.exp(-dt * 4.4);
          this.kaelWaterY += this.kaelWaterVy * dt;
          this.kaelWaterX = lerp(this.kaelWaterX, boatX + 42, Math.min(1, dt * 1.1));
          if (!this.kaelInRiver && this.kaelWaterY >= VOYAGE_WATER_Y + 46) {
            this.kaelInRiver = true;
          }
        }

        // 3. Mira (Elara) rides the sinking stern deck smoothly DOWN into the water & buoyantly treads beside Kael!
        const miraDeckNow = this.getDeckYAt(-88);
        const miraBuoyantY = VOYAGE_WATER_Y + 56; // Mira's head & upper shoulders cleanly above the real GPU waterline!
        if (!this.miraFallStarted && (miraDeckNow >= VOYAGE_WATER_Y + 18 || (!isSink && this.failTimer >= 0.12))) {
          this.miraFallStarted = true;
          this.miraWaterX = boatX - 88;
          this.miraWaterY = miraDeckNow;
          this.miraWaterVy = isSink ? 90 : 155; // Smooth downward plunge into water!
          this.spawnParticles(this.miraWaterX, VOYAGE_WATER_Y + 2, 20, '#f4fdff', '#82d4f8', 'spray');
          audioManager.playLand('water', 380);
        }
        if (this.miraFallStarted) {
          const targetY = miraBuoyantY + Math.sin(time * 3.2 + 1.2) * 2.8;
          const buoyForce = (targetY - this.miraWaterY) * 14.0;
          this.miraWaterVy += buoyForce * dt;
          this.miraWaterVy *= Math.exp(-dt * 4.4);
          this.miraWaterY += this.miraWaterVy * dt;
          this.miraWaterX = lerp(this.miraWaterX, boatX - 48, Math.min(1, dt * 1.1));
          if (!this.miraInRiver && this.miraWaterY >= VOYAGE_WATER_Y + 44) {
            this.miraInRiver = true;
          }
        }
      }

      if (this.failTimer > 1.35 && (interactEdge || jumpEdge)) {
        this.retryCurrentPhase(player);
      }
      this.syncCharactersToBoat(dt, player, elaraRescue, pigeonGuide, time);
      return;
    }

    // Handle Docked Victory State
    if (this.arrived) {
      this.arrivedTimer += dt;
      this.boatSpeed = lerp(this.boatSpeed, 0, Math.min(1, dt * 4));
      this.boatTilt = lerp(this.boatTilt, 0, Math.min(1, dt * 5));
      this.voyageDist += this.boatSpeed * dt;
      if (this.arrivedTimer > 1.2 && interactEdge) {
        this.startVoyage(player, elaraRescue);
        return;
      }
      this.syncCharactersToBoat(dt, player, elaraRescue, pigeonGuide, time);
      return;
    }

    // -------------------------------------------------------------------------
    // 1. RIDE MODE TOGGLE ([R]), PHASE PROGRESSION (D-GATED!) & BOAT PROPULSION
    // -------------------------------------------------------------------------
    const curPhaseBefore = this.getCurrentPhase();
    const rideEdge = !!keys.ridePressed;
    const wantsDuck = !!(keys.down && this.kaelOnDeck);
    const wantsCombatNow =
      fightEdge ||
      !!keys.aerialPressed ||
      !!(combat && typeof combat.isAttacking === 'function' && combat.isAttacking()) ||
      !!(aerialCombo && typeof aerialCombo.isActive === 'function' && aerialCombo.isActive());

    // Obstacle actions ([F] slash logs, [E] steer rocks / guard arrows, [S] duck arches) ALL work
    // IN PARALLEL while riding the boat without knocking Kael off the oar!
    // Only jumping ([W]/[Space]), crouching to repair a hull leak, or pressing [R] switches off ride mode;
    // pressing [R] smoothly puts Kael right back onto the oar to ride!
    if (jumpEdge) {
      this.kaelRidingBoat = false;
    } else if (rideEdge && this.kaelOnDeck && !this.kaelRepairing && !wantsCombatNow) {
      this.kaelRidingBoat = !this.kaelRidingBoat;
      audioManager.playLand('wood', 190);
      this.addFloatText(
        this.getBoatCenterX() + this.kaelRelX,
        VOYAGE_WATER_Y - 96,
        this.kaelRidingBoat ? 'RIDING BOAT!' : 'ON DECK ([R] TO RIDE)',
        '#9af4ff',
      );
    }

    // Timer ONLY counts down while Kael is riding the boat AND pressing [D] to row forward!
    const pressingForward = this.kaelRidingBoat && keys.right;
    this.timerActive = pressingForward;
    if (pressingForward) {
      this.phaseTimer += dt;
      this.totalElapsed += dt;
      if (this.phaseTimer >= curPhaseBefore.duration) {
        this.advancePhase(player);
      }
    }

    const curPhase = this.getCurrentPhase();
    const isRapids = curPhase.id === 'rapids_1' || curPhase.id === 'final_gauntlet';
    const isAmbush = curPhase.id === 'shinobi_ambush';
    const isHarbor = curPhase.id === 'harbor_arrival';

    // Boat Speed:
    //  - Riding + [D] held -> Strong forward rowing!
    //  - Riding + [A] held -> Back-paddling BACKWARD!
    //  - Default (neither [A] nor [D], OR standing on deck) -> Very slow gentle river drift!
    let targetSpeed = 16;
    if (this.kaelRidingBoat) {
      if (keys.right) {
        if (isRapids) targetSpeed = 252;
        else if (isAmbush) targetSpeed = 195;
        else if (isHarbor) targetSpeed = lerp(185, 36, clamp(this.phaseTimer / curPhase.duration, 0, 1));
        else targetSpeed = 225;
      } else if (keys.left && !wantsDuck) {
        targetSpeed = -112; // Back-paddle backward!
      } else {
        targetSpeed = 16; // Very slow default river current drift
      }
    } else {
      // Standing on deck fighting/balancing/fixing leaks -> very gentle slow current drift
      targetSpeed = isRapids ? 36 : 16;
    }
    if (targetSpeed > 0) {
      targetSpeed *= 1 - (this.waterLevel / 100) * 0.28;
    }
    this.boatSpeed = lerp(this.boatSpeed, targetSpeed, Math.min(1, dt * 4.5));
    this.voyageDist = Math.max(0, this.voyageDist + this.boatSpeed * dt);
    if (this.voyageDist <= 0 && this.boatSpeed < 0) {
      this.boatSpeed = 0;
    }

    // -------------------------------------------------------------------------
    // 3. KAEL DECK MOVEMENT, ROWING, DUCK, JUMP, SWORD SLASH & GUARD/DEFLECT/BAIL
    // -------------------------------------------------------------------------
    const moveDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    player.onGround = this.kaelOnDeck;

    const deckMoveSpeed = keys.shift ? 265 : 195;
    if (this.kaelRidingBoat) {
      // Locked cleanly at the wooden rowing station (A/D drive the boat forward/backward!)
      this.kaelRelX = lerp(this.kaelRelX, 18, Math.min(1, dt * 10));
      player.facing = 1;
      player.visualFacing = 1;
      player.vx = 0;
    } else if (!wantsDuck && moveDir !== 0) {
      // Standing on deck: A/D walk Kael freely left & right to fight ninjas, balance boat, or reach leaks!
      this.kaelRelX = clamp(this.kaelRelX + moveDir * deckMoveSpeed * dt, -40, DECK_HALF_W - 8);
      player.facing = moveDir;
      player.visualFacing = moveDir;
      player.vx = moveDir * deckMoveSpeed;
    } else {
      player.vx = 0;
    }

    if (jumpEdge && this.kaelOnDeck) {
      this.kaelOnDeck = false;
      this.kaelJumpVy = -540;
      player.onGround = false;
      audioManager.playJump();
    }
    if (!this.kaelOnDeck) {
      this.kaelJumpVy += 1550 * dt;
      this.kaelJumpY += this.kaelJumpVy * dt;
      if (this.kaelJumpY >= 0) {
        this.kaelJumpY = 0;
        this.kaelJumpVy = 0;
        this.kaelOnDeck = true;
        player.onGround = true;
        audioManager.playLand('wood', 240);
      }
    }

    // Draw Twin Swords BEFORE combat.update when slashing or launching a Super Shot so attacks are always sword slashes!
    if (fightEdge || keys.aerialPressed || combat.isAttacking?.() || aerialCombo.isActive?.()) {
      player.weapon = 'dual-swords';
    }

    // Run real KaelCombatSystem & AerialCombo for crisp sword trails & poses.
    // Disable dodge flips & land cave-crawl crouch inside combat.update so Kael never somersaults, skews, or squashes on the boat!
    const boatCombatKeys: InputState = {
      ...keys,
      interact: false, // Handled smartly below for Guard/Deflect, Rock Steer & Leak Bailing
      dodgeDir: 0,     // No double-tap somersault flips off the rocking wooden boat deck
      dodgeFacing: 0,
      down: false,     // Boat ducking is handled cleanly below without land crouchTurn skew or SVG squash
    };
    aerialCombo.update(dt, player, boatCombatKeys, combat);
    if (!aerialCombo.isActive()) combat.update(dt, player, boatCombatKeys);
    const isSlashing =
      fightEdge ||
      !!(combat && typeof combat.isAttacking === 'function' && combat.isAttacking()) ||
      !!(aerialCombo && typeof aerialCombo.isActive === 'function' && aerialCombo.isActive());

    // Set boat crouch & guard flags AFTER combat.update so combat.update never wipes them out!
    player.isAttacking = isSlashing;
    player.isCrouching = !!(wantsDuck && !isSlashing);
    player.isGuarding = !!(
      keys.interact &&
      this.kaelOnDeck &&
      !isSlashing &&
      !player.isCrouching &&
      (this.leaks.length === 0 || this.hasIncomingArrowSoon()) &&
      !this.hasNearbyRock()
    );

    // Synchronize Mira's ducking with Kael: when Kael ducks for a low hanging branch (arch),
    // Mira IMMEDIATELY ducks too and STAYS ducked until that branch completely clears her at the stern!
    if (player.isCrouching) {
      let activeArch: RiverHazard | null = null;
      let bestDist = Infinity;
      for (const h of this.hazards) {
        if (h.kind === 'arch' && h.relX > -175 && h.relX < 560) {
          const d = Math.abs(h.relX);
          if (d < bestDist) {
            bestDist = d;
            activeArch = h;
          }
        }
      }
      if (activeArch) {
        this.miraDuckForArchId = activeArch.id;
      }
    }
    let holdingForArch = false;
    if (this.miraDuckForArchId !== null) {
      const arch = this.hazards.find((h) => h.id === this.miraDuckForArchId);
      if (arch && arch.relX > -175) {
        holdingForArch = true;
      } else {
        this.miraDuckForArchId = null;
      }
    }
    this.miraDucking = player.isCrouching || holdingForArch;

    // Kiki anticipates approaching low overhead arches EARLY ("kalin thiyama") and FLUTTERS/FLIES
    // with flapping wings down into the sheltered boat bow (~0.38s flutter), then flies back up once clear!
    const archNearBow = this.hazards.some(
      (h) => h.kind === 'arch' && h.relX < 560 && h.relX > -120,
    );
    if (archNearBow !== this.kikiDucking) {
      const pPos = this.getKikiPerchWorld();
      this.spawnParticles(pPos.x, pPos.y - 10, 4, '#ef2634', '#24b4f5', 'spark');
    }
    this.kikiDucking = archNearBow;
    const targetKikiBlend = archNearBow ? 1 : 0;
    const flutterSpeed = 2.65; // ~0.38s crisp visible wing-flapping flutter!
    if (this.kikiDuckBlend < targetKikiBlend) {
      this.kikiDuckBlend = Math.min(targetKikiBlend, this.kikiDuckBlend + dt * flutterSpeed);
    } else if (this.kikiDuckBlend > targetKikiBlend) {
      this.kikiDuckBlend = Math.max(targetKikiBlend, this.kikiDuckBlend - dt * flutterSpeed);
    }

    // Kael actively grips & rows the cedar oar ONLY while in Riding Mode (and not ducking/guarding/slashing)!
    this.kaelRowing =
      this.kaelRidingBoat &&
      this.kaelOnDeck &&
      !player.isCrouching &&
      !player.isGuarding &&
      !isSlashing;

    // Sheathe hand-held swords cleanly while Kael grips the wooden rowing oar; auto-draw Twin Swords when standing/fighting!
    player.weapon = this.kaelRowing ? 'unarmed' : 'dual-swords';

    const targetRowPower = this.kaelRowing
      ? keys.right
        ? 1.35
        : keys.left
          ? 0.92
          : 0.14
      : 0;
    this.rowPower = lerp(this.rowPower, targetRowPower, Math.min(1, dt * 6));
    if (this.kaelRowing && (keys.right || keys.left)) {
      // Forward strokes on [D], reverse back-paddle strokes on [A]!
      const rowDir = keys.right ? 1 : -0.78;
      this.oarsPhase += dt * (2.6 + this.rowPower * 2.9) * rowDir;
      // Spawn live splashing droplets right as Kael's wooden oar blade dips & pulls through the water!
      const oarDipped = Math.sin(this.oarsPhase) > 0.15;
      if (oarDipped && !this.prevOarDip) {
        const bx = this.getBoatCenterX();
        const splashX = bx + clamp(this.kaelRelX - 24, -64, 34);
        this.spawnParticles(splashX, VOYAGE_WATER_Y + 4, 6, '#e8fbff', '#8ad6f5', 'spray');
        audioManager.playOarRow(this.rowPower);
      }
      this.prevOarDip = oarDipped;
    }

    // [E] Smart Context Action:
    //  1) If a jagged rock is right ahead -> Lean-Steer with Mira to swerve past it cleanly!
    //  2) Else if an active Hull Leak is nearby -> HOLD [E] so Kael kneels & repairs the crack until the fixing bar fills 100%!
    //  3) Else -> Hold [E] Guard to deflect incoming Shadow-Clan Fire Arrows & ninja slashes!
    const boatX = this.getBoatCenterX();
    this.kaelRepairing = false;
    this.activeRepairLeak = null;

    if (interactEdge && this.hasNearbyRock() && this.steerCooldown <= 0) {
      this.steerCooldown = 1.1;
      this.steerActiveTimer = 0.85;
      this.spawnParticles(boatX + 45, VOYAGE_WATER_Y + 6, 12, '#e8fbff', '#8ad6f5', 'spray');
      audioManager.playLand('wood', 210);
      this.addFloatText(boatX + 20, VOYAGE_WATER_Y - 88, 'LEAN STEER!', '#88f2ff');
    } else if (
      keys.interact &&
      this.kaelOnDeck &&
      !isSlashing &&
      !wantsDuck &&
      this.leaks.length > 0 &&
      !this.hasIncomingArrowSoon()
    ) {
      // Find nearest active hull leak — Kael kneels & holds [E] to patch it until the fixing bar hits 100%!
      let nearest = this.leaks[0];
      let bestDist = Math.abs(this.kaelRelX - nearest.localX);
      for (const lk of this.leaks) {
        const d = Math.abs(this.kaelRelX - lk.localX);
        if (d < bestDist) {
          bestDist = d;
          nearest = lk;
        }
      }
      if (bestDist < 135) {
        this.kaelRidingBoat = false;
        this.kaelRepairing = true;
        this.activeRepairLeak = nearest;
        // Align Kael right beside the exact scaled boat leak position & kneel facing straight down into the hull!
        const leakDeckX = nearest.localX * BOAT_SCALE;
        const repairStandX = clamp(leakDeckX - 16, -42, DECK_HALF_W - 8);
        this.kaelRelX = lerp(this.kaelRelX, repairStandX, Math.min(1, dt * 10));
        player.facing = leakDeckX >= this.kaelRelX ? 1 : -1;
        player.visualFacing = player.facing;
        player.vx = 0;
        this.kaelRowing = false;
        player.weapon = 'unarmed';

        // Fast, satisfying continuous Hold-[E] repair (~1.05s to fill 0% -> 100%!)
        this.repairPhase += dt * 16.0;
        this.repairSoundTimer -= dt;
        nearest.patchProg = Math.min(1, nearest.patchProg + dt * 0.96);
        this.waterLevel = Math.max(0, this.waterLevel - 15 * dt);

        if (this.repairSoundTimer <= 0) {
          this.repairSoundTimer = 0.22;
          audioManager.playLand('wood', 180);
          // Wood chips, water droplets & hammering sparks bursting UP from inside the boat hull!
          this.spawnParticles(boatX + leakDeckX, VOYAGE_WATER_Y - 14, 4, '#d8a66e', '#925e36', 'splinter');
          this.spawnParticles(boatX + leakDeckX, VOYAGE_WATER_Y - 10, 4, '#e4fbff', '#8ad6f8', 'spray');
          this.spawnParticles(boatX + leakDeckX, VOYAGE_WATER_Y - 16, 2, '#ffe89c', '#ffffff', 'spark');
        }

        if (nearest.patchProg >= 1) {
          const idx = this.leaks.indexOf(nearest);
          if (idx >= 0) this.leaks.splice(idx, 1);
          this.patchedMarks.push({ localX: nearest.localX, life: 24 });
          this.hullHp = Math.min(this.maxHullHp, this.hullHp + 10);
          this.spawnParticles(boatX + leakDeckX, VOYAGE_WATER_Y - 16, 12, '#8ef8b8', '#f2cf84', 'spark');
          this.addFloatText(boatX + leakDeckX, VOYAGE_WATER_Y - 82, 'LEAK FIXED!', '#7cf5a8');
          audioManager.playWeaponSwitch(true);
          this.kaelRepairing = false;
          this.activeRepairLeak = null;
        }
      }
    }

    // Gently decay unfinished repair progress only when not actively fixing that leak
    for (const lk of this.leaks) {
      if (lk !== this.activeRepairLeak && lk.patchProg > 0) {
        lk.patchProg = Math.max(0, lk.patchProg - dt * 0.08);
      }
    }
    for (let i = this.patchedMarks.length - 1; i >= 0; i--) {
      this.patchedMarks[i].life -= dt;
      if (this.patchedMarks[i].life <= 0) this.patchedMarks.splice(i, 1);
    }

    this.boatSteerOffset = lerp(this.boatSteerOffset, this.steerActiveTimer > 0 ? -34 : 0, Math.min(1, dt * 10));

    // -------------------------------------------------------------------------
    // 4. IDEA 1: REAL BOAT TILT / CAPSIZE BALANCE PHYSICS
    // -------------------------------------------------------------------------
    let waveTorque = 0;
    if (isRapids) {
      // Strong oscillating river rapid swells that require Kael to shift left/right!
      waveTorque =
        Math.sin(time * 1.45) * 0.56 +
        Math.cos(time * 2.7 + 0.8) * 0.34;
    } else if (isAmbush) {
      waveTorque = Math.sin(time * 1.1) * 0.18;
    } else {
      // Gentle pleasant bobbing during calm scenic stretches
      waveTorque = Math.sin(time * 0.9) * 0.08;
    }

    // Boarding ninjas weigh down whichever side of the boat they stand on! (Idea 2 Weight Physics!)
    let ninjaTorque = 0;
    for (const n of this.ninjas) {
      if (n.state === 'deck' || n.state === 'attack' || n.state === 'hurt') {
        ninjaTorque += clamp(n.relX / 90, -1, 1) * (n.isCaptain ? 0.58 : 0.36);
      }
    }

    // Kael's own position on the boat counters tilt! (Standing right tilts right -> counters left wave; standing left counters right wave!)
    const kaelCounter = clamp((this.kaelRelX - 18) / 72, -1, 1) * (isRapids || isAmbush ? 0.68 : 0.18);
    // Natural boat keel restoring force (weakens as bilge water rises!)
    const keelRestore = -this.boatTilt * (curPhase.isCalm ? 3.2 : 1.15 - (this.waterLevel / 100) * 0.45);

    const netTorque = waveTorque + ninjaTorque + kaelCounter + keelRestore;
    this.boatTiltVel += netTorque * dt * 2.4;
    this.boatTiltVel *= Math.exp(-dt * (curPhase.isCalm ? 4.2 : 2.35));
    this.boatTilt = clamp(this.boatTilt + this.boatTiltVel * dt, -1.12, 1.12);

    if (!curPhase.isCalm && Math.abs(this.boatTilt) > 0.86) {
      this.tiltDangerTimer += dt;
      if (Math.random() < dt * 10) {
        const edgeX = boatX + Math.sign(this.boatTilt) * 120;
        this.spawnParticles(edgeX, VOYAGE_WATER_Y + 2, 2, '#eafaff', '#98daf8', 'spray');
      }
      if (this.tiltDangerTimer >= 1.65) {
        this.triggerFail('capsize');
        return;
      }
    } else {
      this.tiltDangerTimer = Math.max(0, this.tiltDangerTimer - dt * 1.8);
    }

    // -------------------------------------------------------------------------
    // 5. IDEA 4: HULL LEAKS & BILGE WATER FILLING
    // -------------------------------------------------------------------------
    if (this.leaks.length > 0) {
      let fillRate = 0;
      for (const lk of this.leaks) {
        lk.spoutPhase += dt * 12;
        // Choke flow dramatically while Kael is actively plugging this leak!
        const activePlugMult = lk === this.activeRepairLeak ? 0.25 : 1.0;
        fillRate += lk.severity * 4.2 * (1 - lk.patchProg * 0.55) * activePlugMult;
      }
      this.waterLevel = Math.min(100, this.waterLevel + fillRate * dt);
      if (this.waterLevel >= 100) {
        this.triggerFail('sink');
        return;
      }
    } else if (this.waterLevel > 0) {
      // Gentle self-drain once all leaks are patched!
      this.waterLevel = Math.max(0, this.waterLevel - dt * 5.5);
    }

    // -------------------------------------------------------------------------
    // 6. SCENIC PROPS (Floating Lanterns, Floating Water Torii — only spawn while sailing forward!)
    // -------------------------------------------------------------------------
    if (this.boatSpeed > 45) {
      this.scenicSpawnTimer -= dt;
    }
    if (this.scenicSpawnTimer <= 0 && !isHarbor) {
      this.scenicSpawnTimer = curPhase.isCalm ? 1.8 + Math.random() * 1.5 : 3.2 + Math.random() * 2.2;
      this.scenicProps.push({
        kind: 'lantern',
        relX: 980 + Math.random() * 120,
        y: VOYAGE_WATER_Y + 2 + Math.random() * 22,
        scale: 0.72 + Math.random() * 0.32,
        phase: Math.random() * Math.PI * 2,
      });
    }
    if (curPhase.id === 'calm_2' && !this.toriiSpawned && this.phaseTimer > 3.5) {
      this.toriiSpawned = true;
      this.scenicProps.push({
        kind: 'torii',
        relX: 1080,
        y: VOYAGE_WATER_Y + 6,
        scale: 1,
        phase: 0,
      });
    }
    for (let i = this.scenicProps.length - 1; i >= 0; i--) {
      const sp = this.scenicProps[i];
      const spd = sp.kind === 'torii' ? this.boatSpeed * 0.85 : this.boatSpeed * 0.92;
      sp.relX -= spd * dt;
      if (sp.relX < -680) this.scenicProps.splice(i, 1);
    }

    // -------------------------------------------------------------------------
    // 7. PHASE HAZARD & SHINOBI SPAWNERS (Ideas 1 & 2!)
    // -------------------------------------------------------------------------
    this.updateSpawners(dt, curPhase);
    this.updateHazards(dt, player, isSlashing, boatX);
    this.updateFireArrows(dt, player, keys, boatX);
    this.updateBoardingNinjas(dt, player, keys, isSlashing, time, boatX);

    // Realistic High-Detail Bow Spray Micro-Droplets & Trailing Wake Foam driven by live ferry speed!
    const spdFrac = clamp(this.boatSpeed / 200, 0.12, 1.35);
    this.wakeSpawnAcc += dt * (20 + spdFrac * 28);
    while (this.wakeSpawnAcc >= 1) {
      this.wakeSpawnAcc -= 1;
      if (this.boatWake.length < 52) {
        const atBow = Math.random() < 0.65;
        const spawnX = atBow
          ? boatX + (112 + Math.random() * 24) * BOAT_SCALE
          : boatX + (-110 + Math.random() * 210) * BOAT_SCALE;
        this.boatWake.push({
          x: spawnX,
          y: VOYAGE_WATER_Y + 7 + Math.random() * (atBow ? 6 : 11),
          vx: -this.boatSpeed * (0.88 + Math.random() * 0.24),
          vy: (Math.random() - 0.15) * (atBow ? 10 : 6),
          rx: atBow ? 2.0 + Math.random() * 2.4 : 6 + Math.random() * 8,
          ry: atBow ? 1.1 + Math.random() * 1.0 : 1.1 + Math.random() * 1.0,
          growX: atBow ? 8 + Math.random() * 10 : 16 + Math.random() * 20,
          life: 0,
          maxLife: atBow ? 0.36 + Math.random() * 0.26 : 0.65 + Math.random() * 0.55,
          phase: Math.random() * Math.PI * 2,
          isCrest: atBow,
        });
      }
    }
    // Delicate low-skimming water droplets right at the waterline (never arching high above the boat!)
    if (Math.random() < dt * (8 + spdFrac * 12) && this.particles.length < 110) {
      this.particles.push({
        x: boatX + 122 * BOAT_SCALE + (Math.random() - 0.5) * 12,
        y: VOYAGE_WATER_Y + 8 + this.boatBob * 0.35,
        vx: -this.boatSpeed * (0.35 + Math.random() * 0.35) + 18,
        vy: -(16 + Math.random() * 26) * spdFrac,
        r: 1.0 + Math.random() * 1.3,
        color: Math.random() < 0.6 ? '#eefcff' : '#9ee2ff',
        life: 0,
        maxLife: 0.26 + Math.random() * 0.20,
        kind: 'spray',
      });
    }

    this.boatBob = Math.sin(time * (isRapids ? 4.4 : 2.3)) * (isRapids ? 5.5 : 2.6);

    // Sync real SVG Kael, Mira & Kiki onto the moving boat!
    this.syncCharactersToBoat(dt, player, elaraRescue, pigeonGuide, time);
    if (!aerialCombo.applyPose(player, dt)) combat.applyPose(player, dt);
    if (this.shinobiVfx) this.shinobiVfx.update(dt);
  }

  private advancePhase(player: PlayerController): void {
    this.phaseIdx++;
    this.phaseTimer = 0;
    this.hazardSpawnTimer = 2.0;
    this.arrowSpawnTimer = 3.6;
    this.ninjaWaveIdx = 0;

    if (this.phaseIdx >= VOYAGE_PHASES.length) {
      this.phaseIdx = VOYAGE_PHASES.length - 1;
      this.arrived = true;
      this.arrivedTimer = 0;
      this.leaks = [];
      this.hazards = [];
      this.arrows = [];
      this.ninjas = [];
      window.sakuraAudio?.playVictoryChime?.();
      this.setSubtitle(
        'MIRA',
        '"Look at the warm village lanterns, Kael! We made it across the Great Moonlit River safely!"',
        8.0,
      );
      this.toastText = 'SAKURA VILLAGE HARBOR REACHED! Great Moonlit River Voyage Complete!';
      this.toastTimer = 6.5;
      return;
    }

    const next = this.getCurrentPhase();
    if (next.id === 'rapids_1') {
      this.setSubtitle(
        'MIRA',
        '"Hold on — rapids ahead! Balance the boat with [A]/[D], slash logs [F], duck branches [S], steer rocks [E]!"',
        6.5,
      );
      this.toastText = 'RAPIDS AHEAD! Balance [A]/[D] • Slash Logs [F] • Duck [S] • Steer Rocks [E]';
      this.toastTimer = 5.4;
      window.sakuraAudio?.playTempleBell?.();
    } else if (next.id === 'calm_1') {
      this.setSubtitle(
        'MIRA',
        '"Phew, we made it through the rapids! Enjoy the quiet lantern waters — patch any leaks [E] while it\'s calm!"',
        6.0,
      );
      this.toastText = 'CALM LANTERN WATERS — 20s Free Paddling! ([E] to patch any hull leaks)';
      this.toastTimer = 4.6;
      player.hp = Math.min(player.maxHp || 200, player.hp + 35);
    } else if (next.id === 'shinobi_ambush') {
      this.setSubtitle(
        'KAEL',
        '"Shadow skiffs closing in — Kurogane\'s River-Clan Ninjas! Stay low, Mira — I\'ll knock them overboard!"',
        5.8,
      );
      this.toastText = 'SHADOW-CLAN AMBUSH! Slash Boarding Ninjas [F] • Deflect Fire Arrows [E]!';
      this.toastTimer = 5.2;
      window.sakuraAudio?.playTempleBell?.();
    } else if (next.id === 'calm_2') {
      this.setSubtitle(
        'MIRA',
        '"That\'s the sacred Moonlit Water Torii! Our village harbor isn\'t far now — catch your breath, Kael!"',
        6.4,
      );
      this.toastText = 'FLOATING WATER TORII — 20s Free Paddling before the Final Rapids!';
      this.toastTimer = 4.8;
      player.hp = Math.min(player.maxHp || 200, player.hp + 45);
    } else if (next.id === 'final_gauntlet') {
      this.setSubtitle(
        'KAEL',
        '"One last stretch of rapids — and their River Captain is coming! Hold steady, Mira!"',
        5.6,
      );
      this.toastText = 'FINAL GAUNTLET! Survive the Rapids, Logs & River Captain!';
      this.toastTimer = 5.0;
      window.sakuraAudio?.playTempleBell?.();
    } else if (next.id === 'harbor_arrival') {
      this.hazards = [];
      this.arrows = [];
      this.ninjas = [];
      this.leaks = [];
      this.setSubtitle(
        'MIRA',
        '"There it is! The harbor lanterns of home — steady on the oar!"',
        6.0,
      );
      this.toastText = 'VILLAGE HARBOR IN SIGHT — Guiding the Ferry to the Lantern Dock!';
      this.toastTimer = 5.0;
      window.sakuraAudio?.playVictoryChime?.();
    }
  }

  private updateSpawners(dt: number, phase: PhaseDef): void {
    if (phase.isCalm || phase.id === 'harbor_arrival') return;

    // 1. Rapids Obstacles (Logs, Low Branches, River Rocks — only spawn while moving forward with [D]!)
    if ((phase.id === 'rapids_1' || phase.id === 'final_gauntlet') && this.boatSpeed > 75) {
      this.hazardSpawnTimer -= dt;
      if (this.hazardSpawnTimer <= 0 && this.phaseTimer < phase.duration - 4.0) {
        const roll = Math.random();
        const kind: RiverHazard['kind'] =
          phase.id === 'rapids_1'
            ? roll < 0.44
              ? 'log'
              : roll < 0.74
                ? 'arch'
                : 'rock'
            : roll < 0.52
              ? 'log'
              : roll < 0.78
                ? 'rock'
                : 'arch';

        const archVariantsRapids: ReadonlyArray<'tree' | 'bridge' | 'gate'> = ['tree', 'bridge', 'gate'];
        const archVariantsGauntlet: ReadonlyArray<'gate' | 'bridge' | 'tree'> = ['gate', 'bridge', 'tree'];
        const archVariant =
          kind === 'arch'
            ? (phase.id === 'final_gauntlet'
              ? archVariantsGauntlet[this.archCycleIdx++ % archVariantsGauntlet.length]
              : archVariantsRapids[this.archCycleIdx++ % archVariantsRapids.length])
            : undefined;

        this.hazards.push({
          id: this.nextId++,
          kind,
          archVariant,
          relX: kind === 'arch' ? 1240 : 1020,
          y: kind === 'arch' ? VOYAGE_WATER_Y - 120 : VOYAGE_WATER_Y - 6,
          w: kind === 'arch' ? 240 : kind === 'rock' ? 115 : 112,
          h: kind === 'arch' ? 76 : kind === 'rock' ? 62 : 34,
          speedMult: kind === 'log' ? 1.15 : 1.0,
          resolved: false,
          slashed: false,
          splitTimer: 0,
          warned: false,
          hitBoat: false,
        });
        this.hazardSpawnTimer = phase.id === 'rapids_1' ? 4.4 + Math.random() * 1.4 : 5.4 + Math.random() * 1.6;
      }
    }

    // 2. Shadow-Clan Boarding Ninjas & Riverbank Fire Arrows
    if (phase.id === 'shinobi_ambush' || phase.id === 'final_gauntlet') {
      const aliveDeck = this.ninjas.filter((n) => n.state !== 'knocked_water' && n.state !== 'water_sinking').length;
      if (phase.id === 'shinobi_ambush') {
        const waveTimes = [1.8, 10.5, 20.5];
        if (this.ninjaWaveIdx < waveTimes.length && this.phaseTimer >= waveTimes[this.ninjaWaveIdx] && aliveDeck < 2) {
          this.spawnBoardingNinja(false, this.ninjaWaveIdx === 1 ? -46 : 74);
          if (this.ninjaWaveIdx >= 1) {
            this.spawnBoardingNinja(false, 84);
          }
          this.ninjaWaveIdx++;
        }
      } else if (phase.id === 'final_gauntlet') {
        const waveTimes = [5.5, 16.0];
        if (this.ninjaWaveIdx < waveTimes.length && this.phaseTimer >= waveTimes[this.ninjaWaveIdx] && aliveDeck < 2) {
          const isCap = this.ninjaWaveIdx === 1;
          this.spawnBoardingNinja(isCap, isCap ? 70 : 80);
          this.ninjaWaveIdx++;
        }
      }

      // Incoming Flaming Riverbank Arrows (only while actively sailing forward or fighting ninjas!)
      if (this.timerActive || this.hasActiveCombat()) {
        this.arrowSpawnTimer -= dt;
      }
      if (this.arrowSpawnTimer <= 0 && this.phaseTimer < phase.duration - 3.5) {
        this.arrows.push({
          x: 880,
          y: VOYAGE_WATER_Y - 220 - Math.random() * 55,
          vx: -395,
          vy: 78,
          active: true,
          deflected: false,
          trail: [],
        });
        this.setKikiAlert('⚠️ FIRE ARROW — HOLD [E] GUARD!', 2.2);
        this.arrowSpawnTimer = phase.id === 'shinobi_ambush' ? 5.6 + Math.random() * 1.8 : 6.8 + Math.random() * 2.0;
      }
    }
  }

  private spawnBoardingNinja(isCaptain: boolean, targetRelX: number): void {
    let fighter: ShinobiFighterInstance | null = null;
    if (typeof window !== 'undefined' && window.SakuraShinobiRig?.ShinobiFighter) {
      if (!this.shinobiVfx && window.SakuraShinobiRig.PureSteelVFX) {
        this.shinobiVfx = new window.SakuraShinobiRig.PureSteelVFX();
      }
      fighter = new window.SakuraShinobiRig.ShinobiFighter(
        isCaptain ? 'raijin' : 'akakage',
        this.shinobiVfx,
      );
      fighter.scale = isCaptain ? 0.68 : 0.62;
      fighter.facing = -1;
      fighter.setAction('idle');
    }
    this.ninjas.push({
      id: this.nextId++,
      isCaptain,
      state: 'skiff_approach',
      relX: 690 + Math.random() * 110,
      y: VOYAGE_WATER_Y - 10,
      vx: 0,
      vy: 0,
      fallRot: 0,
      fallRotSpeed: 0,
      sinkTimer: 0,
      secondaryRippleDone: false,
      leapT: 0,
      leapStartX: 0,
      leapStartY: 0,
      leapTargetRelX: targetRelX,
      facing: -1,
      hp: isCaptain ? 130 : 72,
      maxHp: isCaptain ? 130 : 72,
      hitFlash: 0,
      hitCooldown: 0,
      hurtTimer: 0,
      attackCooldown: 0.75,
      stateTimer: 0,
      attackDur: 0.85,
      attackHitDone: false,
      moveIdx: 0,
      moves: ['twinHorizontal', 'piercingThrust', 'overheadCleave'],
      fighter,
    });
    this.setKikiAlert(isCaptain ? '⚠️ RIVER CAPTAIN BOARDING!' : '⚠️ NINJA BOARDING — SLASH [F]!', 2.5);
  }

  private hasActiveCombat(): boolean {
    return this.ninjas.some((n) => n.state === 'deck' || n.state === 'attack' || n.state === 'hurt');
  }

  private hasNearbyRock(): boolean {
    return this.hazards.some((h) => h.kind === 'rock' && !h.resolved && h.relX > 45 && h.relX < 390);
  }

  private hasIncomingArrowSoon(): boolean {
    return this.arrows.some((a) => a.active && !a.deflected && a.x > -40 && a.x < 340);
  }

  private updateHazards(dt: number, player: PlayerController, isSlashing: boolean, boatX: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.relX -= this.boatSpeed * h.speedMult * dt;

      if (!h.warned && h.relX < 740) {
        h.warned = true;
        if (h.kind === 'log') this.setKikiAlert('⚠️ DRIFTWOOD LOG — SLASH [F]!', 2.3);
        else if (h.kind === 'arch') {
          const msg =
            h.archVariant === 'bridge'
              ? '⚠️ LOW WOODEN BRIDGE — HOLD [S] DUCK!'
              : h.archVariant === 'gate'
                ? '⚠️ CLAN BARRIER GATE — HOLD [S] DUCK!'
                : '⚠️ FALLEN SAKURA ARCH — HOLD [S] DUCK!';
          this.setKikiAlert(msg, 2.4);
        } else this.setKikiAlert('⚠️ RIVER ROCK — STEER [E] OR JUMP!', 2.4);
      }

      if (h.slashed) {
        h.splitTimer += dt;
        if (h.splitTimer > 1.3 || h.relX < -420) this.hazards.splice(i, 1);
        continue;
      }

      if (!h.resolved) {
        if (h.kind === 'log') {
          // Generous bow slash window so sword combat feels super crisp & rewarding!
          if (isSlashing && h.relX > 55 && h.relX < 280) {
            h.slashed = true;
            h.resolved = true;
            this.logsSlashed++;
            this.spawnParticles(boatX + h.relX, VOYAGE_WATER_Y - 12, 18, '#8d5b3e', '#d6b48c', 'splinter');
            this.spawnParticles(boatX + h.relX, VOYAGE_WATER_Y, 10, '#e8fbff', '#8cd4f2', 'spray');
            this.addFloatText(boatX + h.relX, VOYAGE_WATER_Y - 64, 'LOG SPLIT!', '#ffe680');
            window.sakuraAudio?.playHitEnemy?.(true, true, true);
            continue;
          }
          // Hull impact check at boat bow
          if (h.relX <= 125 && h.relX >= -40 && !h.hitBoat) {
            h.hitBoat = true;
            h.resolved = true;
            this.boatTiltVel += (Math.random() < 0.5 ? -1 : 1) * 0.95;
            this.spawnParticles(boatX + 115, VOYAGE_WATER_Y - 10, 16, '#8a593c', '#e6f8ff', 'splinter');
            this.damageHull(20, 62, 'Driftwood slammed the bow');
          }
        } else if (h.kind === 'rock') {
          if (h.relX <= 128 && h.relX >= 20) {
            if (this.steerActiveTimer > 0 || !this.kaelOnDeck) {
              h.resolved = true;
              this.rocksDodged++;
              this.addFloatText(boatX + 85, VOYAGE_WATER_Y - 72, 'CLEAN DODGE!', '#88f4ff');
              window.sakuraAudio?.playGuardBlock?.();
            } else if (!h.hitBoat) {
              h.hitBoat = true;
              h.resolved = true;
              this.boatTiltVel -= 1.05;
              this.spawnParticles(boatX + 95, VOYAGE_WATER_Y, 18, '#d8f6ff', '#6c7c8e', 'spray');
              this.damageHull(22, 40, 'Boat scraped a river boulder');
            }
          }
        } else if (h.kind === 'arch') {
          if (Math.abs(h.relX - this.kaelRelX) < 62) {
            if (player.isCrouching) {
              h.resolved = true;
              this.addFloatText(boatX + this.kaelRelX, VOYAGE_WATER_Y - 102, 'DUCKED!', '#8ef5b4');
            } else if (!h.hitBoat) {
              h.hitBoat = true;
              h.resolved = true;
              this.boatTiltVel += 0.85;
              this.screenShake = 8;
              this.damageFlash = 0.45;
              player.hp = Math.max(10, player.hp - 14);
              const hitLabel =
                h.archVariant === 'bridge'
                  ? 'HIT BRIDGE! -14'
                  : h.archVariant === 'gate'
                    ? 'HIT GATE BEAM! -14'
                    : 'HIT TRUNK! -14';
              this.addFloatText(boatX + this.kaelRelX, VOYAGE_WATER_Y - 108, hitLabel, '#ff7b8e');
              audioManager.playPlayerHurt(false);
            }
          }
        }
      }

      if (h.relX < (h.kind === 'arch' ? -680 : -460)) this.hazards.splice(i, 1);
    }
  }

  private updateFireArrows(dt: number, player: PlayerController, keys: InputState, boatX: number): void {
    const deckY = this.getDeckYAt(this.kaelRelX);
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      a.trail.push({ x: a.x, y: a.y });
      if (a.trail.length > 7) a.trail.shift();

      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.vy += 125 * dt;

      if (!a.deflected && a.active && Math.abs(a.x - this.kaelRelX) < 76 && a.y >= deckY - 96 && a.y <= deckY + 18) {
        if (keys.interact || player.isGuarding) {
          a.deflected = true;
          a.vx = 360;
          a.vy = -260;
          this.arrowsDeflected++;
          this.spawnParticles(boatX + a.x, a.y, 14, '#ffe888', '#ff8c42', 'spark');
          this.addFloatText(boatX + a.x, a.y - 26, 'DEFLECTED!', '#88f2ff');
          window.sakuraAudio?.playGuardBlock?.();
          continue;
        }
      }

      // Arrow hits the wooden boat hull -> fire sparks + hull leak!
      if (!a.deflected && a.active && a.y >= VOYAGE_WATER_Y - 14) {
        a.active = false;
        if (a.x > -125 && a.x < 135) {
          this.spawnParticles(boatX + a.x, VOYAGE_WATER_Y - 14, 16, '#ff8a3d', '#ffe27a', 'fire');
          this.damageHull(16, a.x, 'Fire arrow scorched the deck');
        } else {
          this.spawnParticles(boatX + a.x, VOYAGE_WATER_Y, 8, '#e8fbff', '#7ac8ee', 'spray');
        }
      }

      if (a.x < -420 || a.x > 1100 || a.y > VOYAGE_WATER_Y + 90) {
        this.arrows.splice(i, 1);
      }
    }
  }

  private spawnNinjaWaterSplash(wx: number, entryVx: number): void {
    // Bandit-grade dramatic water impact plume (tall spray jets + mist + concentric expanding ripple rings!)
    for (let i = 0; i < 24; i++) {
      const spread = (Math.random() - 0.5) * 1.4;
      const spd = 110 + Math.random() * 220;
      if (this.particles.length < 110) {
        this.particles.push({
          x: wx + (Math.random() - 0.5) * 24,
          y: VOYAGE_WATER_Y + 2,
          vx: Math.sin(spread) * spd * 0.72 + entryVx * 0.25,
          vy: -Math.cos(spread) * spd * (1.05 + Math.random() * 0.45),
          r: 2.4 + Math.random() * 3.4,
          color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#d4f6ff' : '#78ccf2',
          life: 0,
          maxLife: 0.48 + Math.random() * 0.36,
          kind: 'spray',
        });
      }
    }
    for (let r = 0; r < 3; r++) {
      this.waterRipples.push({
        x: wx,
        y: VOYAGE_WATER_Y + 3,
        r: 8 + r * 6,
        maxR: 62 + r * 20,
        life: 0,
        maxLife: 0.54 + r * 0.16,
      });
    }
    audioManager.playWaterPlunge(1.12);
  }

  /**
   * Exact Bandit-grade overboard tumbling ragdoll -> high-velocity splash -> buoyant underwater sinking drift!
   */
  private stepNinjaWaterRagdoll(n: BoardingNinja, dt: number, time: number, boatX: number): void {
    if (n.state === 'knocked_water') {
      // Mid-air parabolic flailing ragdoll tumble
      n.vy += 960 * dt;
      if (n.vy > 940) n.vy = 940;
      n.vx *= Math.exp(-dt * 0.35);
      n.relX += (n.vx - this.boatSpeed * 0.35) * dt;
      n.y += n.vy * dt;
      n.fallRot += n.fallRotSpeed * dt;

      if (n.y >= VOYAGE_WATER_Y + 12 && n.vy > 0) {
        const entryVx = n.vx;
        const entryVy = n.vy;
        n.state = 'water_sinking';
        n.sinkTimer = 0;
        n.secondaryRippleDone = false;
        n.vy = clamp(entryVy * 0.24, 72, 185);
        n.vx = entryVx * 0.34;
        n.fallRotSpeed *= 0.24;
        this.spawnNinjaWaterSplash(boatX + n.relX, entryVx);
        if (n.fighter) n.fighter.setAction('waterSink');
      }
    } else if (n.state === 'water_sinking') {
      // Hydrodynamic drag, rising air bubbles & CLEARLY VISIBLE underwater sinking settling in the river!
      n.sinkTimer += dt;
      n.vx *= Math.exp(-dt * 4.4);
      // Drift gently backward so the player clearly watches the defeated ninja sink right beside/behind the boat!
      n.relX += (n.vx - this.boatSpeed * 0.22) * dt;
      const bedRestY = VOYAGE_WATER_Y + 148;

      if (!n.secondaryRippleDone && n.sinkTimer >= 0.14) {
        n.secondaryRippleDone = true;
        this.waterRipples.push({
          x: boatX + n.relX,
          y: VOYAGE_WATER_Y + 3,
          r: 10,
          maxR: 64,
          life: 0,
          maxLife: 0.65,
        });
      }

      if (n.y < bedRestY) {
        n.vy = lerp(n.vy, 34, Math.min(1, dt * 3.8));
        n.y = Math.min(bedRestY, n.y + n.vy * dt);
        n.fallRotSpeed *= Math.exp(-dt * 2.0);
        n.fallRot += n.fallRotSpeed * dt;
      } else {
        n.vy = 0;
        n.fallRotSpeed *= Math.exp(-dt * 6.0);
        n.fallRot += n.fallRotSpeed * dt;
      }

      // Continuous rising underwater air-bubble streams floating up to the moonlit river surface!
      if (n.sinkTimer < 3.6 && Math.random() < dt * (n.sinkTimer < 1.0 ? 22 : 11)) {
        if (this.particles.length < 110) {
          this.particles.push({
            x: boatX + n.relX + (Math.random() - 0.5) * 28,
            y: Math.max(VOYAGE_WATER_Y + 6, n.y - 20),
            vx: (Math.random() - 0.5) * 20 - this.boatSpeed * 0.12,
            vy: -64 - Math.random() * 48,
            r: 1.9 + Math.random() * 2.4,
            color: '#e8fbff',
            life: 0,
            maxLife: 0.68,
            kind: 'spray',
          });
        }
      }
    }

    if (n.fighter) {
      const fAny = n.fighter as unknown as { customFallRot?: number };
      fAny.customFallRot = n.fallRot * (n.facing < 0 ? -1 : 1);
      n.fighter.facing = n.facing;
      n.fighter.hitFlash = n.hitFlash;
      n.fighter.update(dt, time, boatX + n.relX, n.y);
    }
  }

  private updateBoardingNinjas(
    dt: number,
    player: PlayerController,
    keys: InputState,
    isSlashing: boolean,
    time: number,
    boatX: number,
  ): void {
    for (let i = this.ninjas.length - 1; i >= 0; i--) {
      const n = this.ninjas[i];
      if (n.hitFlash > 0) n.hitFlash = Math.max(0, n.hitFlash - dt);
      if (n.hitCooldown > 0) n.hitCooldown = Math.max(0, n.hitCooldown - dt);
      if (n.attackCooldown > 0) n.attackCooldown = Math.max(0, n.attackCooldown - dt);

      if (n.state === 'skiff_approach') {
        n.relX -= 165 * dt;
        n.y = VOYAGE_WATER_Y - 10 + Math.sin(time * 4 + n.id) * 2.5;
        if (n.relX <= 235) {
          n.state = 'leaping';
          n.leapT = 0;
          n.leapStartX = n.relX;
          n.leapStartY = n.y;
          audioManager.playJump();
        }
      } else if (n.state === 'leaping') {
        n.leapT = Math.min(1, n.leapT + dt * 1.85);
        const u = n.leapT;
        n.relX = lerp(n.leapStartX, n.leapTargetRelX, u);
        const deckTargetY = this.getDeckYAt(n.leapTargetRelX);
        n.y = lerp(n.leapStartY, deckTargetY, u) - Math.sin(u * Math.PI) * 115;
        if (n.leapT >= 1) {
          n.state = 'deck';
          n.y = deckTargetY;
          this.boatTiltVel += Math.sign(n.relX || 1) * 0.45;
          audioManager.playLand('wood', 280);
          if (n.fighter) n.fighter.setAction('idle');
        }
      } else if (n.state === 'knocked_water' || n.state === 'water_sinking') {
        this.stepNinjaWaterRagdoll(n, dt, time, boatX);
        if (n.sinkTimer > 5.4 || n.relX < -580) {
          this.ninjas.splice(i, 1);
        }
        continue;
      } else {
        // Fighting on the rocking boat deck!
        const deckY = this.getDeckYAt(n.relX);
        n.y = deckY;
        const dx = this.kaelRelX - n.relX;
        const absDx = Math.abs(dx);
        n.facing = dx >= 0 ? 1 : -1;

        // Kael Sword Slash Hit Check!
        if (isSlashing && n.hitCooldown <= 0 && absDx < 118) {
          const dmg = 38;
          n.hp = Math.max(0, n.hp - dmg);
          n.hitFlash = 0.24;
          n.hitCooldown = 0.28;
          n.hurtTimer = 0.28;
          n.state = 'hurt';
          n.vx = -n.facing * 145;
          if (n.fighter) n.fighter.setAction('hurt');
          this.addFloatText(boatX + n.relX, n.y - 96, `-${dmg}!`, '#ffe46c');
          if (this.shinobiVfx) this.shinobiVfx.spawnSteelSparks(boatX + n.relX, n.y - 50, 9, 1.0);
          window.sakuraAudio?.playHitEnemy?.(true, true, n.hp <= 0);
          if (n.hp <= 0) {
            const flingDir = n.relX >= this.kaelRelX ? 1 : -1;
            n.state = 'knocked_water';
            n.vx = flingDir * (265 + Math.random() * 75);
            n.vy = -345 - Math.random() * 55;
            n.fallRot = -flingDir * 0.35;
            n.fallRotSpeed = flingDir * (8.2 + Math.random() * 2.8);
            n.sinkTimer = 0;
            n.secondaryRippleDone = false;
            if (n.fighter) n.fighter.setAction('waterFall');
            this.ninjasDefeated++;
            // Dramatic crimson hit burst + OVERBOARD callout matching Bandit kills!
            this.spawnParticles(boatX + n.relX, n.y - 46, 12, '#dc2626', '#7f1d1d', 'fire');
            this.addFloatText(boatX + n.relX, n.y - 110, 'OVERBOARD!', '#88f4ff');
            continue;
          }
        }

        if (n.state === 'hurt') {
          n.hurtTimer -= dt;
          n.relX = clamp(n.relX + n.vx * dt, -52, DECK_HALF_W);
          n.vx *= Math.pow(0.05, dt);
          if (n.hurtTimer <= 0) {
            n.state = 'deck';
            if (n.fighter) n.fighter.setAction('idle');
          }
        } else if (n.state === 'attack') {
          n.stateTimer += dt;
          const p = clamp(n.stateTimer / n.attackDur, 0, 1);
          if (!n.attackHitDone && p >= 0.42) {
            n.attackHitDone = true;
            if (absDx <= 108 && this.kaelHurtCooldown <= 0) {
              if (keys.interact || player.isGuarding) {
                if (this.shinobiVfx) this.shinobiVfx.spawnSteelSparks(boatX + this.kaelRelX, n.y - 50, 10, 1.0);
                this.addFloatText(boatX + this.kaelRelX, n.y - 102, 'GUARD!', '#88f2ff');
                window.sakuraAudio?.playGuardBlock?.();
              } else {
                const hitDmg = n.isCaptain ? 14 : 9;
                player.hp = Math.max(0, player.hp - hitDmg);
                this.kaelHurtCooldown = 0.72;
                this.damageFlash = 0.42;
                this.screenShake = 6;
                this.addFloatText(boatX + this.kaelRelX, n.y - 102, `-${hitDmg}`, '#ff6e82');
                audioManager.playPlayerHurt(false);
                if (player.hp <= 0) {
                  this.triggerFail('ko');
                  return;
                }
              }
            }
          }
          if (n.stateTimer >= n.attackDur) {
            n.state = 'deck';
            n.stateTimer = 0;
            n.attackCooldown = n.isCaptain ? 0.65 : 0.92;
            if (n.fighter) n.fighter.setAction('idle');
          }
        } else {
          // Move along deck toward Kael or launch sword strike
          if (absDx <= 98 && n.attackCooldown <= 0) {
            const mv = n.moves[n.moveIdx++ % n.moves.length];
            n.state = 'attack';
            n.stateTimer = 0;
            n.attackHitDone = false;
            if (n.fighter) n.fighter.setAction(mv);
          } else if (absDx > 82) {
            n.relX = clamp(n.relX + n.facing * 125 * dt, -52, DECK_HALF_W);
            if (n.fighter && n.fighter.state !== 'sprint') n.fighter.setAction('sprint');
          } else if (n.fighter && n.fighter.state !== 'idle') {
            n.fighter.setAction('idle');
          }
        }
      }

      if (n.fighter) {
        n.fighter.facing = n.facing;
        n.fighter.hitFlash = n.hitFlash;
        n.fighter.update(dt, time, boatX + n.relX, n.y);
      }
    }
  }

  private getSinkDrop(): number {
    // During active gameplay, the boat sits slightly heavier as water fills (up to 14px) while keeping
    // its full iconic curved silhouette; once sinking/capsizing triggers, it smoothly plunges under!
    if (this.failReason === 'sink' || this.failReason === 'capsize') {
      return this.sinkBoatDrop;
    }
    return clamp((this.waterLevel / 100) * 14, 0, 14);
  }

  private getDeckYAt(relX: number): number {
    const tiltRad = this.boatTilt * 0.24;
    const baseDeckY = VOYAGE_WATER_Y - 19 + this.boatBob + this.getSinkDrop() + this.boatSteerOffset * 0.45;
    return baseDeckY + Math.sin(tiltRad) * relX;
  }

  private syncCharactersToBoat(
    dt: number,
    player: PlayerController,
    elaraRescue: SakuraElaraRescueInstance,
    pigeonGuide: SakuraPigeonGuideInstance,
    time: number,
  ): void {
    const boatX = this.getBoatCenterX();
    const kaelDeckY = this.getDeckYAt(this.kaelRelX);

    if (this.kaelFallStarted) {
      player.x = this.kaelWaterX - player.w * 0.5;
      player.y = this.kaelWaterY - player.h;
      player.onGround = false;
    } else {
      player.x = boatX + this.kaelRelX - player.w * 0.5;
      player.y = kaelDeckY + this.kaelJumpY - player.h;
      player.onGround = this.kaelOnDeck;
    }
    player.animTime += dt;
    stepBlink(player.blink, dt);

    // Keep Kael's SVG proportions 100% locked & distortion-free on the boat!
    // (Prevents KaelCombatSystem squashX/squashY stretch, crouch scale shrink, or stuck turnTimer/yawAngle skew!)
    player.squashX = 1;
    player.squashY = 1;
    player.crouchBlend = 0;
    player.turnTimer = 0;
    player.isDodging = false;
    player.deathFallAngle = 0;
    player.deathDropY = 0;
    player.spinAngle = 0;
    player.yawAngle = 0;

    // Keep Kael's SVG swords DOM cleanly in sync (hidden when rowing, repairing a leak, OR swimming in river!)
    this.syncKaelSwordDom(
      player.weapon === 'dual-swords' && !this.kaelRepairing && !this.kaelInRiver && !this.kaelFallStarted,
    );

    if (this.kaelInRiver) {
      player.isSwimming = true;
      player.swimPhase = (player.swimPhase || 0) + dt * 4.6;
      player.swimBodyRot = lerp(player.swimBodyRot || 0, 10, Math.min(1, dt * 5));
      player.facing = -1; // Looking calmly back toward Mira in the waves!
      player.visualFacing = -1;
      player.weapon = 'unarmed';
    } else {
      player.swimBodyRot = 0;
      player.isSwimming = false;
    }

    if (player.isAttacking || this.hasActiveCombat()) {
      player.angryTimer = Math.max(player.angryTimer || 0, 1.4);
    } else if (player.angryTimer > 0) {
      player.angryTimer = Math.max(0, player.angryTimer - dt);
    }
    player.angryBlend = lerp(player.angryBlend || 0, player.angryTimer > 0 ? 1 : 0, Math.min(1, dt * 14));

    // Animate Kael's crisp skeletal pose (chest-deep treading water, bracing on sinking deck, rowing, duck, jump, guard!)
    const speedAbs = Math.abs(player.vx);
    const blend = Math.min(1, dt * 14);
    player.swordAngleF = lerp(player.swordAngleF ?? 12, 12, blend);
    player.swordAngleB = lerp(player.swordAngleB ?? 14, 14, blend);
    if (this.kaelInRiver) {
      // Natural shoulder-deep breaststroke / water-treading (hands sculling smoothly below waterline!)
      const sp = player.swimPhase;
      const scull = Math.sin(sp);
      const kick = Math.sin(sp * 1.4);
      player.pose.bobY = lerp(player.pose.bobY, 2 + Math.sin(sp * 0.9) * 2.5, blend);
      player.pose.torsoLean = lerp(player.pose.torsoLean, 10 + scull * 2.5, blend);
      player.pose.headTilt = lerp(player.pose.headTilt, -10 + Math.sin(sp * 0.8) * 2.2, blend);
      player.pose.fHip = lerp(player.pose.fHip, -10 + kick * 20, blend);
      player.pose.fKnee = lerp(player.pose.fKnee, 34 + Math.max(0, kick) * 24, blend);
      player.pose.bHip = lerp(player.pose.bHip, 10 - kick * 20, blend);
      player.pose.bKnee = lerp(player.pose.bKnee, 34 + Math.max(0, -kick) * 24, blend);
      // Smooth low breaststroke sweeps under/at the surface (never stiff waving up in the sky!)
      player.pose.fShoulder = lerp(player.pose.fShoulder, -18 + scull * 26, blend);
      player.pose.fElbow = lerp(player.pose.fElbow, -36 - Math.max(0, scull) * 22, blend);
      player.pose.bShoulder = lerp(player.pose.bShoulder, -6 - scull * 26, blend);
      player.pose.bElbow = lerp(player.pose.bElbow, -34 - Math.max(0, -scull) * 22, blend);
      player.pose.secondary = lerp(player.pose.secondary, -14 + Math.sin(sp * 0.8) * 6, blend);
    } else if (this.kaelFallStarted || this.failReason === 'sink' || this.failReason === 'capsize') {
      // Bracing knees & reaching arms for balance as the deck goes under the waves!
      player.pose.bobY = lerp(player.pose.bobY, 10, blend);
      player.pose.torsoLean = lerp(player.pose.torsoLean, 12, blend);
      player.pose.headTilt = lerp(player.pose.headTilt, -8, blend);
      player.pose.fHip = lerp(player.pose.fHip, -24, blend);
      player.pose.fKnee = lerp(player.pose.fKnee, 44, blend);
      player.pose.bHip = lerp(player.pose.bHip, 20, blend);
      player.pose.bKnee = lerp(player.pose.bKnee, 40, blend);
      player.pose.fShoulder = lerp(player.pose.fShoulder, -38 + Math.sin(time * 9) * 10, blend);
      player.pose.fElbow = lerp(player.pose.fElbow, -36, blend);
      player.pose.bShoulder = lerp(player.pose.bShoulder, 24 - Math.sin(time * 9) * 10, blend);
      player.pose.bElbow = lerp(player.pose.bElbow, -32, blend);
      player.pose.secondary = lerp(player.pose.secondary, -22, blend);
    } else if (!this.kaelOnDeck) {
      player.pose.bobY = lerp(player.pose.bobY, -4, blend);
      player.pose.torsoLean = lerp(player.pose.torsoLean, 8, blend);
      player.pose.headTilt = lerp(player.pose.headTilt, -4, blend);
      player.pose.fHip = lerp(player.pose.fHip, -38, blend);
      player.pose.fKnee = lerp(player.pose.fKnee, 58, blend);
      player.pose.bHip = lerp(player.pose.bHip, 24, blend);
      player.pose.bKnee = lerp(player.pose.bKnee, 52, blend);
      player.pose.fShoulder = lerp(player.pose.fShoulder, -42, blend);
      player.pose.fElbow = lerp(player.pose.fElbow, -36, blend);
      player.pose.bShoulder = lerp(player.pose.bShoulder, 34, blend);
      player.pose.bElbow = lerp(player.pose.bElbow, -28, blend);
      player.pose.secondary = lerp(player.pose.secondary, -18, blend);
    } else if (this.kaelRepairing) {
      // Kael kneels deep inside the boat & reaches BOTH arms DOWN behind the wooden gunwale
      // straight onto the cracked floorboards to press & nail the cedar patch plank!
      const work = Math.sin(this.repairPhase);
      const thrust = Math.max(0, work); // Sharp downward press/hammer stroke!
      player.pose.bobY = lerp(player.pose.bobY, 78 + thrust * 5.0, blend);
      player.pose.torsoLean = lerp(player.pose.torsoLean, 38 + thrust * 4.5, blend);
      player.pose.headTilt = lerp(player.pose.headTilt, 26 + thrust * 3.0, blend);
      player.pose.fHip = lerp(player.pose.fHip, -96, blend);
      player.pose.fKnee = lerp(player.pose.fKnee, 122, blend);
      player.pose.bHip = lerp(player.pose.bHip, 34, blend);
      player.pose.bKnee = lerp(player.pose.bKnee, 112, blend);
      // Positive elbow + small negative shoulder points forearms STRAIGHT DOWN INTO THE BOAT FLOORBOARDS!
      player.pose.fShoulder = lerp(player.pose.fShoulder, -18 + work * 13, blend);
      player.pose.fElbow = lerp(player.pose.fElbow, 16 - work * 18, blend);
      player.pose.bShoulder = lerp(player.pose.bShoulder, -28 + thrust * 4, blend);
      player.pose.bElbow = lerp(player.pose.bElbow, 22 - thrust * 4, blend);
      player.pose.secondary = lerp(player.pose.secondary, -24 + work * 6, blend);
    } else if (player.isCrouching) {
      // Crisp bent-knee athletic boat duck (pure skeletal crouch with ZERO SVG scale squash or skew!)
      player.pose.bobY = lerp(player.pose.bobY, 54, blend);
      player.pose.torsoLean = lerp(player.pose.torsoLean, 26, blend);
      player.pose.headTilt = lerp(player.pose.headTilt, 10, blend);
      player.pose.fHip = lerp(player.pose.fHip, -82, blend);
      player.pose.fKnee = lerp(player.pose.fKnee, 114, blend);
      player.pose.bHip = lerp(player.pose.bHip, 28, blend);
      player.pose.bKnee = lerp(player.pose.bKnee, 102, blend);
      player.pose.fShoulder = lerp(player.pose.fShoulder, -22, blend);
      player.pose.fElbow = lerp(player.pose.fElbow, -68, blend);
      player.pose.bShoulder = lerp(player.pose.bShoulder, 28, blend);
      player.pose.bElbow = lerp(player.pose.bElbow, -56, blend);
      player.pose.secondary = lerp(player.pose.secondary, -22, blend);
    } else if (speedAbs > 16) {
      player.stridePhase += dt * (speedAbs > 230 ? 12.0 : 8.5);
      const s = Math.sin(player.stridePhase);
      const c = Math.cos(player.stridePhase);
      player.pose.bobY = lerp(player.pose.bobY, Math.abs(c) * 6 - 1.5, blend);
      player.pose.torsoLean = lerp(player.pose.torsoLean, 10 + c * 2, blend);
      player.pose.headTilt = lerp(player.pose.headTilt, -4 + s * 2, blend);
      player.pose.fHip = lerp(player.pose.fHip, s * 36, blend);
      player.pose.fKnee = lerp(player.pose.fKnee, Math.max(8, -s * 42 + 16), blend);
      player.pose.bHip = lerp(player.pose.bHip, -s * 36, blend);
      player.pose.bKnee = lerp(player.pose.bKnee, Math.max(8, s * 42 + 16), blend);
      player.pose.fShoulder = lerp(player.pose.fShoulder, -s * 30 - 6, blend);
      player.pose.fElbow = lerp(player.pose.fElbow, -30, blend);
      player.pose.bShoulder = lerp(player.pose.bShoulder, s * 28 + 6, blend);
      player.pose.bElbow = lerp(player.pose.bElbow, -26, blend);
      player.pose.secondary = lerp(player.pose.secondary, -22 + s * 8, blend);
    } else if (this.kaelRowing && this.rowPower > 0.08) {
      // Realistic rhythmic Japanese wooden-oar rowing pose (both hands aligned cleanly along the oar handle!)
      const pull = Math.cos(this.oarsPhase); // +1 = forward reach, -1 = strong pull back
      const dip = Math.sin(this.oarsPhase);  // +1 = oar blade deep in water pull stroke
      const amp = clamp(this.rowPower, 0.35, 1.35);
      const boatCounterLean = -this.boatTilt * 10 * player.facing;
      player.pose.bobY = lerp(player.pose.bobY, 2.5 + dip * 2.0 * amp, blend);
      player.pose.torsoLean = lerp(player.pose.torsoLean, 8 + pull * 12 * amp + boatCounterLean, blend);
      player.pose.headTilt = lerp(player.pose.headTilt, -2 - pull * 4.0 * amp, blend);
      // Planted wide athletic sea-legs stance on the rocking deck!
      player.pose.fHip = lerp(player.pose.fHip, -14 - pull * 4, blend);
      player.pose.fKnee = lerp(player.pose.fKnee, 22 + pull * 5, blend);
      player.pose.bHip = lerp(player.pose.bHip, 16 + pull * 3, blend);
      player.pose.bKnee = lerp(player.pose.bKnee, 18 - pull * 4, blend);
      // Both arms aligned naturally along the cedar oar shaft: back hand grips upper handle, front hand grips lower shaft!
      player.pose.fShoulder = lerp(player.pose.fShoulder, -52 - pull * 13 * amp, blend);
      player.pose.fElbow = lerp(player.pose.fElbow, 22 + pull * 6 * amp - dip * 7 * amp, blend);
      player.pose.bShoulder = lerp(player.pose.bShoulder, -16 - pull * 15 * amp, blend);
      player.pose.bElbow = lerp(player.pose.bElbow, -76 + pull * 6 * amp - dip * 8 * amp, blend);
      player.pose.secondary = lerp(player.pose.secondary, -22 - pull * 10 * amp, blend);
    } else {
      const breath = Math.sin(time * 2.6);
      const boatCounterLean = -this.boatTilt * 14 * player.facing;
      player.pose.bobY = lerp(player.pose.bobY, breath * 1.4, blend);
      player.pose.torsoLean = lerp(player.pose.torsoLean, boatCounterLean, blend);
      player.pose.headTilt = lerp(player.pose.headTilt, -boatCounterLean * 0.35, blend);
      player.pose.fHip = lerp(player.pose.fHip, -6, blend);
      player.pose.fKnee = lerp(player.pose.fKnee, 10, blend);
      player.pose.bHip = lerp(player.pose.bHip, 8, blend);
      player.pose.bKnee = lerp(player.pose.bKnee, 10, blend);
      player.pose.fShoulder = lerp(player.pose.fShoulder, player.isGuarding ? -46 : -8 + breath * 2, blend);
      player.pose.fElbow = lerp(player.pose.fElbow, player.isGuarding ? -78 : -20, blend);
      player.pose.bShoulder = lerp(player.pose.bShoulder, player.isGuarding ? -34 : 8 - breath * 2, blend);
      player.pose.bElbow = lerp(player.pose.bElbow, player.isGuarding ? -64 : -22, blend);
      player.pose.secondary = lerp(player.pose.secondary, -16 + Math.sin(time * 4.2) * 7, blend);
    }

    // Exact SVG Forward Kinematics for Kael's Front & Back Fists (matches PlayerController.syncSVG pixel-for-pixel!)
    const kRigX = player.x + player.w * 0.5;
    const kRigY = player.y + player.h + 7;
    const kScale = 0.32;
    const fSign = player.facing || 1;
    const rawLean = player.pose.torsoLean;
    const leanDeg = rawLean > 0 ? Math.min(14, rawLean * 0.48) : Math.max(-15, rawLean * 0.62);
    const leanRad = (leanDeg * Math.PI) / 180;
    const cT = Math.cos(leanRad);
    const sT = Math.sin(leanRad);
    const computeHandWorld = (
      shX: number,
      shY: number,
      elX: number,
      elY: number,
      hX: number,
      hY: number,
      shDeg: number,
      elDeg: number,
    ): [number, number] => {
      const shRad = (shDeg * Math.PI) / 180;
      const elRad = (elDeg * Math.PI) / 180;
      // Rotate hand around elbow
      const rx1 = hX - elX;
      const ry1 = hY - elY;
      const ex = elX + rx1 * Math.cos(elRad) - ry1 * Math.sin(elRad);
      const ey = elY + rx1 * Math.sin(elRad) + ry1 * Math.cos(elRad);
      // Rotate elbow+hand around shoulder
      const rx2 = ex - shX;
      const ry2 = ey - shY;
      const sx = shX + rx2 * Math.cos(shRad) - ry2 * Math.sin(shRad);
      const sy = shY + rx2 * Math.sin(shRad) + ry2 * Math.cos(shRad);
      // Add torso lean offset at shoulder & body bobY
      const tdx = shX * (cT - 1) - (shY + 145) * sT;
      const tdy = shX * sT + (shY + 145) * (cT - 1);
      const lx = sx + tdx;
      const ly = sy + tdy + player.pose.bobY;
      return [kRigX + lx * kScale * fSign, kRigY + ly * kScale];
    };
    [this.kaelFrontHandX, this.kaelFrontHandY] = computeHandWorld(
      -26,
      -212,
      -32,
      -158,
      -33,
      -105,
      player.pose.fShoulder,
      player.pose.fElbow,
    );
    [this.kaelBackHandX, this.kaelBackHandY] = computeHandWorld(
      18,
      -212,
      26,
      -158,
      28,
      -105,
      player.pose.bShoulder,
      player.pose.bElbow,
    );

    // Mira (Elara): stands gracefully on stern tatami, ducks in sync with Kael until obstacles clear,
    // or splashes & treads water realistically beside Kael if the ferry sinks/capsizes!
    const miraRelX = -88;
    const miraDeckY = this.getDeckYAt(miraRelX);
    if (this.miraFallStarted) {
      elaraRescue.elaraX = this.miraWaterX;
      elaraRescue.customGroundY = this.miraWaterY - 6;
    } else {
      elaraRescue.elaraX = boatX + miraRelX;
      elaraRescue.customGroundY = miraDeckY - 6; // Compensates for +7 foot offset in SakuraElaraRescue.syncSVG!
    }
    elaraRescue.facing = 1;
    elaraRescue.visualFacing = 1;
    if (elaraRescue.pose) {
      const breath = Math.sin(time * 2.4);
      const wind = Math.sin(time * 4.1);
      const alertWave = Math.abs(this.boatTilt) > 0.45 || this.hasActiveCombat();
      const mPose = elaraRescue.pose as unknown as Record<string, number>;

      if (this.miraInRiver) {
        // Natural shoulder-deep water-treading beside Kael (chin & shoulders bobbing cleanly above GPU waves!)
        const scull = Math.sin(time * 4.4 + 0.7);
        mPose.bobY = lerp(mPose.bobY || 0, 2 + Math.sin(time * 3.2) * 2.5, blend);
        mPose.torsoLean = lerp(mPose.torsoLean || 0, 8 + scull * 2.2, blend);
        mPose.headTilt = lerp(mPose.headTilt || 0, -9 + Math.sin(time * 2.8) * 2.0, blend);
        // Smooth low paddling arms sweeping beneath/at the waterline (never stiff waving high up!)
        mPose.fShoulder = lerp(mPose.fShoulder || 0, -16 + scull * 24, blend);
        mPose.fElbow = lerp(mPose.fElbow || 0, -34 - Math.max(0, scull) * 18, blend);
        mPose.bShoulder = lerp(mPose.bShoulder || 0, -6 - scull * 24, blend);
        mPose.bElbow = lerp(mPose.bElbow || 0, -30 - Math.max(0, -scull) * 18, blend);
        mPose.legF = lerp(mPose.legF || 0, scull * 18, blend);
        mPose.legB = lerp(mPose.legB || 0, -scull * 18, blend);
        mPose.ponytail = lerp(mPose.ponytail || 0, 18 + Math.sin(time * 3.8) * 7, blend);
        mPose.skirtSway = lerp(mPose.skirtSway || 0, scull * 8, blend);
        mPose.bowSway = lerp(mPose.bowSway || 0, scull * 10, blend);
      } else if (this.miraFallStarted || this.failReason === 'sink' || this.failReason === 'capsize') {
        // Bracing as the stern deck smoothly sinks beneath the waterline!
        mPose.bobY = lerp(mPose.bobY || 0, 10, blend);
        mPose.torsoLean = lerp(mPose.torsoLean || 0, 10, blend);
        mPose.headTilt = lerp(mPose.headTilt || 0, -6, blend);
        mPose.fShoulder = lerp(mPose.fShoulder || 0, -34 + Math.sin(time * 8) * 8, blend);
        mPose.fElbow = lerp(mPose.fElbow || 0, -40, blend);
        mPose.bShoulder = lerp(mPose.bShoulder || 0, 18 - Math.sin(time * 8) * 8, blend);
        mPose.bElbow = lerp(mPose.bElbow || 0, -34, blend);
        mPose.legF = lerp(mPose.legF || 0, -18, blend);
        mPose.legB = lerp(mPose.legB || 0, 18, blend);
        mPose.ponytail = lerp(mPose.ponytail || 0, 12, blend);
        mPose.skirtSway = lerp(mPose.skirtSway || 0, -8, blend);
        mPose.bowSway = lerp(mPose.bowSway || 0, -8, blend);
      } else if (this.miraDucking) {
        // Low athletic duck matching Kael — stays ducked until low branch clears her at the stern!
        mPose.bobY = lerp(mPose.bobY || 0, 62, blend);
        mPose.torsoLean = lerp(mPose.torsoLean || 0, 34, blend);
        mPose.headTilt = lerp(mPose.headTilt || 0, 16, blend);
        mPose.fShoulder = lerp(mPose.fShoulder || 0, -32, blend);
        mPose.fElbow = lerp(mPose.fElbow || 0, -74, blend);
        mPose.bShoulder = lerp(mPose.bShoulder || 0, 22, blend);
        mPose.bElbow = lerp(mPose.bElbow || 0, -64, blend);
        mPose.legF = lerp(mPose.legF || 0, -38, blend);
        mPose.legB = lerp(mPose.legB || 0, 34, blend);
        mPose.ponytail = lerp(mPose.ponytail || 0, -16 + wind * 5, blend);
        mPose.skirtSway = lerp(mPose.skirtSway || 0, -12 + wind * 2.5, blend);
        mPose.bowSway = lerp(mPose.bowSway || 0, -10 + wind * 3.0, blend);
      } else {
        const watchingFix = this.kaelRepairing;
        mPose.bobY = lerp(mPose.bobY || 0, (watchingFix ? 6 : 0) + breath * 1.4, blend);
        mPose.torsoLean = lerp(mPose.torsoLean || 0, (watchingFix ? 11 : -this.boatTilt * 8) + breath * 0.8, blend);
        mPose.headTilt = lerp(mPose.headTilt || 0, (watchingFix ? 14 : alertWave ? 3 : -2) + breath * 1.2, blend);
        mPose.fShoulder = lerp(mPose.fShoulder || 0, watchingFix ? -16 : alertWave ? -24 : 8 + breath * 2, blend);
        mPose.fElbow = lerp(mPose.fElbow || 0, watchingFix ? -38 : alertWave ? -44 : -18, blend);
        mPose.bShoulder = lerp(mPose.bShoulder || 0, watchingFix ? -8 : alertWave ? -18 : -10 - breath * 2, blend);
        mPose.bElbow = lerp(mPose.bElbow || 0, watchingFix ? -28 : alertWave ? -36 : -22, blend);
        mPose.legF = lerp(mPose.legF || 0, 0, blend);
        mPose.legB = lerp(mPose.legB || 0, 0, blend);
        mPose.ponytail = lerp(mPose.ponytail || 0, 15 + wind * 7 + (this.boatSpeed / 220) * 8, blend);
        mPose.skirtSway = lerp(mPose.skirtSway || 0, 4 + wind * 3.8, blend);
        mPose.bowSway = lerp(mPose.bowSway || 0, 5 + wind * 4.6, blend);
      }
    }

    // Keep Kiki's coordinates synced on boat bow perch (updated smoothly via syncPigeon as well!)
    if (!this.failReason) {
      const perch = this.getKikiPerchWorld();
      pigeonGuide.x = perch.x;
      pigeonGuide.y = perch.y;
      pigeonGuide.facing = 1;
    }
  }

  // ===========================================================================
  // RENDER BACK (On #world-canvas — refracted & reflected live in GPU Moonlit River!)
  // ===========================================================================
  public renderBack(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    logicalW: number,
    logicalH: number,
    time: number,
  ): void {
    if (!this.active) return;

    const boatX = this.getBoatCenterX();
    const curPhase = this.getCurrentPhase();

    ctx.save();
    ctx.translate(-camX, -camY);

    // 0. CINEMATIC PANORAMIC FULL-MOON STARRY SKY + 3-LAYER SEAMLESS PARALLAX MOUNTAIN RANGES!
    //    (Drawn on #world-canvas so our PixiJS v8 WebGL Moonlit River reflects the Full Moon & mountains LIVE!)
    const skyTopY = camY;
    if (this.voyageSkyCanvas) {
      ctx.drawImage(this.voyageSkyCanvas, camX, skyTopY);
    }
    // Live soft radial breathing Full-Moon silver corona (zero hard circle edges!)
    if (this.moonGlowCanvas) {
      const moonX = camX + 940;
      const moonY = skyTopY + 146;
      const glowR = 195 + Math.sin(time * 1.1) * 8;
      ctx.save();
      ctx.globalAlpha = 0.42 + Math.sin(time * 1.4) * 0.08;
      ctx.drawImage(this.moonGlowCanvas, moonX - glowR, moonY - glowR, glowR * 2, glowR * 2);
      ctx.restore();
    }

    // Helper for seamless horizontal scrolling parallax layers
    const drawParallaxStrip = (
      cvs: HTMLCanvasElement | null,
      parallax: number,
      bottomY: number,
    ): void => {
      if (!cvs) return;
      const w = cvs.width;
      const h = cvs.height;
      const shift = ((this.voyageDist * parallax) % w + w) % w;
      const startX = camX - shift;
      for (let x = startX; x < camX + logicalW + 4; x += w) {
        ctx.drawImage(cvs, Math.floor(x), bottomY - h);
      }
    };

    // Layer 1: Far Snow-Dusted Sacred Alpine Mountain Range (slow majestic parallax 0.06x)
    drawParallaxStrip(this.farMountainsCanvas, 0.06, VOYAGE_WATER_Y + 8);
    // Layer 2: Mid-Distance Misty Moonlit Mountain Ridges with glowing distant Pagoda & Village (0.16x)
    drawParallaxStrip(this.midMountainsCanvas, 0.16, VOYAGE_WATER_Y + 8);
    // Layer 3A: Real Developed Studio Prefab Japanese Trees (midGreenSprites & ultraSakuraSprites!) along Far Riverbank!
    if (this.forestRef) {
      const bankW = 3200;
      const bankShift = ((this.voyageDist * 0.34) % bankW + bankW) % bankW;
      const bankStartX = camX - bankShift;
      const fAny = this.forestRef as unknown as {
        ultraSakuraSprites?: Record<string, { canvas: HTMLCanvasElement; w: number; h: number; ax: number; ay: number }>;
        midGreenSprites?: Array<{ canvas: HTMLCanvasElement; w: number; h: number; ax: number; ay: number; ready?: boolean }>;
      };
      const ultraMap = fAny.ultraSakuraSprites;
      const greenSprites = fAny.midGreenSprites;
      for (let tileX = bankStartX; tileX < camX + logicalW + 220; tileX += bankW) {
        for (const tr of this.bankTreeLayout) {
          const wx = tileX + tr.x;
          if (wx < camX - 200 || wx > camX + logicalW + 200) continue;
          const bankH = this.evalRiverIslandHeight(tr.x);
          if (bankH <= 2) continue;
          const baseY = VOYAGE_WATER_Y + 8 - bankH + 10;

          if (!tr.isSakura && greenSprites && greenSprites.length > 0) {
            const gSp = greenSprites[tr.greenIdx % greenSprites.length];
            if (gSp && gSp.canvas) {
              const dw = gSp.w * tr.scale;
              const dh = gSp.h * tr.scale;
              ctx.save();
              ctx.translate(wx, baseY);
              if (tr.flip < 0) ctx.scale(-1, 1);
              ctx.globalAlpha = 0.88;
              ctx.drawImage(gSp.canvas, -gSp.ax * tr.scale, -gSp.ay * tr.scale, dw, dh);
              ctx.restore();
            }
          } else if (tr.isSakura && ultraMap) {
            const uSp = ultraMap[tr.ultraId];
            if (uSp && uSp.canvas) {
              const dw = uSp.w * tr.scale;
              const dh = uSp.h * tr.scale;
              ctx.save();
              ctx.translate(wx, baseY);
              if (tr.flip < 0) ctx.scale(-1, 1);
              ctx.globalAlpha = 0.84;
              ctx.drawImage(uSp.canvas, -uSp.ax * tr.scale, -uSp.ay * tr.scale, dw, dh);
              ctx.restore();
            }
          }
        }
      }
    }
    // Layer 3B: Near Moonlit Riverbank Cliffs, Tea-House, Vermilion Torii, Waterfalls & Silvery Mist (0.34x)
    drawParallaxStrip(this.nearBankCanvas, 0.34, VOYAGE_WATER_Y + 8);

    // 1. Subtle pre-dawn golden-rose glow on eastern horizon as we approach the Village Harbor!
    if (curPhase.id === 'harbor_arrival' || this.arrived) {
      const dawnProg = this.arrived ? 1 : clamp(this.phaseTimer / curPhase.duration, 0, 1);
      const dg = ctx.createLinearGradient(camX, VOYAGE_WATER_Y - 380, camX, VOYAGE_WATER_Y);
      dg.addColorStop(0, 'rgba(255, 168, 132, 0)');
      dg.addColorStop(0.6, `rgba(255, 166, 120, ${(dawnProg * 0.22).toFixed(3)})`);
      dg.addColorStop(1, `rgba(255, 212, 164, ${(dawnProg * 0.34).toFixed(3)})`);
      ctx.fillStyle = dg;
      ctx.fillRect(camX, VOYAGE_WATER_Y - 380, logicalW, 380);
    }

    // 3. Underwater Deep Moonlit Riverbed Backing (so PixiJS WebGL GPU Water has rich indigo depth!)
    ctx.fillStyle = '#071429';
    ctx.fillRect(camX - 20, VOYAGE_WATER_Y - 4, logicalW + 40, logicalH);

    // 4. Scenic Props Behind Boat (Floating Vermilion Water Torii + Drifting Paper River Lanterns!)
    for (const sp of this.scenicProps) {
      const px = boatX + sp.relX;
      if (sp.kind === 'torii' && this.waterToriiCanvas) {
        ctx.drawImage(this.waterToriiCanvas, px - 130, VOYAGE_WATER_Y - 294);
        // Glowing moonlit lanterns hanging on the Floating Water Torii!
        if (this.glowAmber) {
          const pulse = 0.72 + Math.sin(time * 3.2) * 0.14;
          ctx.globalAlpha = pulse;
          ctx.drawImage(this.glowAmber, px - 114, VOYAGE_WATER_Y - 220, 74, 74);
          ctx.drawImage(this.glowAmber, px + 40, VOYAGE_WATER_Y - 220, 74, 74);
          ctx.globalAlpha = 1;
        }
      } else if (sp.kind === 'lantern' && this.lanternFloatCanvas) {
        const bob = Math.sin(time * 2.4 + sp.phase) * 2.5;
        const w = 44 * sp.scale;
        const h = 48 * sp.scale;
        if (this.glowAmber) {
          ctx.globalAlpha = 0.52;
          ctx.drawImage(this.glowAmber, px - w * 1.1, sp.y - h * 1.15 + bob, w * 2.2, w * 2.2);
          ctx.globalAlpha = 1;
        }
        ctx.drawImage(this.lanternFloatCanvas, px - w * 0.5, sp.y - h + bob, w, h);
      }
    }

    // 5. Village Harbor Dock Gliding Into View on Phase 6!
    if ((curPhase.id === 'harbor_arrival' || this.arrived) && this.harborCanvas) {
      const prog = this.arrived ? 1 : clamp(this.phaseTimer / curPhase.duration, 0, 1);
      const dockX = boatX + lerp(1120, 165, prog);
      ctx.drawImage(this.harborCanvas, dockX, VOYAGE_WATER_Y - 222);
      if (this.glowAmber) {
        ctx.globalAlpha = 0.65;
        ctx.drawImage(this.glowAmber, dockX + 58, VOYAGE_WATER_Y - 190, 96, 96);
        ctx.drawImage(this.glowAmber, dockX + 260, VOYAGE_WATER_Y - 190, 96, 96);
        ctx.globalAlpha = 1;
      }
    }

    // 6. Shadow-Clan Enemy Skiffs & River Hazards (Logs, Rocks, Arches)
    for (const n of this.ninjas) {
      if (n.state === 'skiff_approach' && this.skiffCanvas) {
        ctx.drawImage(this.skiffCanvas, boatX + n.relX - 90, n.y - 38);
      }
    }

    for (const h of this.hazards) {
      const hx = boatX + h.relX;
      if (h.kind === 'log') {
        if (h.slashed && this.logHalfCanvas) {
          const sp = h.splitTimer * 90;
          ctx.save();
          ctx.translate(hx - sp * 0.45, VOYAGE_WATER_Y - 12 - Math.sin(Math.min(1, h.splitTimer * 2) * Math.PI) * 32);
          ctx.rotate(-h.splitTimer * 4.5);
          ctx.drawImage(this.logHalfCanvas, -34, -22);
          ctx.restore();
          ctx.save();
          ctx.translate(hx + sp * 0.55, VOYAGE_WATER_Y - 12 - Math.sin(Math.min(1, h.splitTimer * 2) * Math.PI) * 38);
          ctx.rotate(h.splitTimer * 5.2);
          ctx.drawImage(this.logHalfCanvas, -34, -22);
          ctx.restore();
        } else if (this.logCanvas) {
          const bob = Math.sin(time * 5.5 + h.id) * 3;
          ctx.drawImage(this.logCanvas, hx - 65, VOYAGE_WATER_Y - 26 + bob);
        }
      } else if (h.kind === 'rock' && this.rockCanvas) {
        ctx.drawImage(this.rockCanvas, hx - 70, VOYAGE_WATER_Y - 68);
      } else if (h.kind === 'arch') {
        // 3D SPLIT-LAYER BACK SUPPORTS (Wide multi-span bridge & approach islets / boulder islets & roots / river pilings!)
        // Drawn BEHIND the boat & refracted LIVE in our PixiJS GPU Moonlit Water!
        const backSpr =
          h.archVariant === 'bridge'
            ? this.archBridgeBack
            : h.archVariant === 'gate'
              ? this.archGateBack
              : this.archTreeBack;
        if (backSpr) {
          ctx.drawImage(backSpr, hx - backSpr.width * 0.5, VOYAGE_WATER_Y - 266);
        }
        // Subtle warm lantern reflection glow on the water behind bridge & clan gate
        if (this.glowAmber && (h.archVariant === 'bridge' || h.archVariant === 'gate')) {
          const pulse = 0.56 + Math.sin(time * 3.8 + h.id) * 0.10;
          ctx.save();
          ctx.globalAlpha = pulse;
          if (h.archVariant === 'bridge') {
            for (const gx of [-325, -148, 148, 325]) {
              ctx.drawImage(this.glowAmber, hx + gx - 43, VOYAGE_WATER_Y - 176, 86, 86);
            }
          } else {
            ctx.drawImage(this.glowAmber, hx - 178, VOYAGE_WATER_Y - 176, 86, 86);
            ctx.drawImage(this.glowAmber, hx + 92, VOYAGE_WATER_Y - 176, 86, 86);
          }
          ctx.restore();
        }
      }
    }

    // 7. Ultra-Detailed Ferry Boat BACK Layer (stern Yakatabune bamboo canopy, planked floor, bow lantern!)
    const boatY = VOYAGE_WATER_Y - 14 + this.boatBob + this.getSinkDrop() + this.boatSteerOffset * 0.45;
    const tiltRad = this.boatTilt * 0.24;
    ctx.save();
    ctx.translate(boatX, boatY);
    ctx.rotate(tiltRad);
    ctx.scale(BOAT_SCALE, BOAT_SCALE);
    if (this.ferryHullBack) {
      ctx.drawImage(this.ferryHullBack, -230, -152);
    }

    // Draw interior floorboards cracks & cedar repair planks INSIDE the boat cavity (right under Kael's hands!)
    for (const pm of this.patchedMarks) {
      const fade = clamp(pm.life / 3, 0, 1);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#a87446';
      ctx.strokeStyle = '#24140e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(pm.localX - 20, -16, 40, 11, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e5be62';
      for (const nx of [-14, 14]) {
        ctx.beginPath();
        ctx.arc(pm.localX + nx, -10.5, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    for (const lk of this.leaks) {
      const lx = lk.localX;
      // Dark jagged crack split directly in the wooden deck floorboards inside the hull!
      ctx.strokeStyle = '#090403';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx - 12, -13);
      ctx.lineTo(lx - 3, -9);
      ctx.lineTo(lx + 4, -14);
      ctx.lineTo(lx + 13, -8);
      ctx.stroke();
      ctx.strokeStyle = '#d4a36d';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(lx - 11, -14.5);
      ctx.lineTo(lx - 2, -10.5);
      ctx.moveTo(lx + 4, -15.2);
      ctx.lineTo(lx + 12, -10);
      ctx.stroke();
      // Cedar repair plank visibly being pressed down into the floor crack while Kael fixes it!
      if (lk === this.activeRepairLeak && this.kaelRepairing) {
        const pressY = Math.max(0, Math.sin(this.repairPhase)) * 2.5;
        ctx.fillStyle = '#b07b4a';
        ctx.strokeStyle = '#22120b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(lx - 18, -19 + pressY, 36, 9, 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Live-swaying Crimson-Gold Bow Chōchin Paper Lantern hanging off the ornate curved cedar davit!
    const lantSway = Math.sin(time * 3.1) * 0.14 - this.boatTilt * 0.28;
    ctx.save();
    ctx.translate(182, -104);
    ctx.rotate(lantSway);
    if (this.glowAmber) {
      ctx.globalAlpha = 0.78 + Math.sin(time * 4.5) * 0.12;
      ctx.drawImage(this.glowAmber, -48, -32, 96, 96);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = '#241410';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 10);
    ctx.stroke();
    ctx.fillStyle = '#fff0b2';
    ctx.beginPath();
    ctx.ellipse(0, 23, 10.5, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Ribbed crimson bands on paper lantern + swaying tassel
    ctx.strokeStyle = 'rgba(182, 46, 54, 0.52)';
    ctx.lineWidth = 1.2;
    for (const ry of [17, 23, 29]) {
      ctx.beginPath();
      ctx.moveTo(-9, ry);
      ctx.quadraticCurveTo(0, ry + 2.2, 9, ry);
      ctx.stroke();
    }
    ctx.fillStyle = '#261412';
    ctx.fillRect(-6.5, 9, 13, 3.8);
    ctx.fillRect(-6.5, 35, 13, 3.8);
    ctx.strokeStyle = '#d4384e';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 39);
    ctx.lineTo(Math.sin(time * 5.2) * 3, 52);
    ctx.stroke();
    ctx.restore();

    // Soft warm glow from stern canopy lantern behind Mira
    if (this.glowAmber) {
      ctx.globalAlpha = 0.56 + Math.sin(time * 3.6 + 1.2) * 0.10;
      ctx.drawImage(this.glowAmber, -158, -118, 92, 92);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    ctx.restore();
  }

  // ===========================================================================
  // RENDER FRONT FX (On #foreground-canvas — ABOVE GPU Water & Character SVGs!)
  // ===========================================================================
  public renderFrontFX(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    logicalW: number,
    logicalH: number,
    time: number,
  ): void {
    if (!this.active) return;

    const boatX = this.getBoatCenterX();
    const boatY = VOYAGE_WATER_Y - 14 + this.boatBob + this.getSinkDrop() + this.boatSteerOffset * 0.45;
    const tiltRad = this.boatTilt * 0.24;

    ctx.save();
    ctx.translate(-camX, -camY);

    // 1. Real Shinobi Fighters boarding / fighting / tumbling overboard / VISIBLY sinking beneath the moonlit waves!
    for (const n of this.ninjas) {
      if (n.fighter) {
        ctx.save();
        try {
          if (n.state === 'water_sinking') {
            // Clearly visible sinking body descending into the moonlit river depths with subtle underwater wave sheen!
            const subDepth = clamp((n.y - (VOYAGE_WATER_Y + 8)) / 140, 0, 1);
            const sinkFade = n.sinkTimer > 3.6 ? clamp(1 - (n.sinkTimer - 3.6) / 1.4, 0, 1) : 1;
            ctx.globalAlpha = lerp(0.92, 0.28, subDepth) * sinkFade;
            n.fighter.draw(ctx, false);
            // Localized shimmering moonlit river caustic bands gliding across the sinking ninja body!
            const nx = boatX + n.relX;
            const ny = Math.max(VOYAGE_WATER_Y + 6, n.y - 26);
            ctx.globalAlpha = 0.42 * sinkFade;
            ctx.strokeStyle = '#9be8ff';
            ctx.lineWidth = 2.0;
            for (let w = 0; w < 2; w++) {
              const wy = ny + w * 14 + Math.sin(time * 5.2 + w * 2.1) * 3;
              if (wy > VOYAGE_WATER_Y + 2) {
                ctx.beginPath();
                ctx.moveTo(nx - 24, wy);
                ctx.quadraticCurveTo(nx, wy - 3.5, nx + 24, wy);
                ctx.stroke();
              }
            }
          } else {
            n.fighter.draw(ctx, n.state !== 'knocked_water');
          }
        } catch {
          // Guard so a fighter draw error can never hide the foreground boat hull or HUD!
        } finally {
          ctx.restore();
        }
        // Overhead HP bar
        if (n.state !== 'knocked_water' && n.state !== 'water_sinking' && n.hp < n.maxHp) {
          const bw = n.isCaptain ? 60 : 44;
          const bx = boatX + n.relX - bw * 0.5;
          const by = n.y - 104;
          ctx.fillStyle = 'rgba(10, 14, 24, 0.84)';
          ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
          ctx.fillStyle = n.isCaptain ? '#ffaa38' : '#ff4d6a';
          ctx.fillRect(bx, by, bw * clamp(n.hp / n.maxHp, 0, 1), 5);
        }
      }
    }
    if (this.shinobiVfx) this.shinobiVfx.draw(ctx);

    // 2. Ferry Boat FRONT Hull Rim, Bilge Water & Active Spouting Hull Leaks (Idea 4!)
    ctx.save();
    // When sinking or capsizing, clip the foreground boat hull RIGHT AT the real GPU waterline so the boat
    // visibly disappears UNDER the real shimmering PixiJS GPU moonlit waves (ZERO fake blue water overlay!)
    if (this.failReason === 'sink' || this.failReason === 'capsize') {
      ctx.beginPath();
      ctx.rect(camX - 40, camY - 40, logicalW + 80, VOYAGE_WATER_Y + 6 - (camY - 40));
      ctx.clip();
    }
    ctx.translate(boatX, boatY);
    ctx.rotate(tiltRad);
    ctx.scale(BOAT_SCALE, BOAT_SCALE);

    // Realistic Rising & Sloshing Bilge Water Filling Inside the Wooden Boat Cavity!
    if (this.waterLevel > 1) {
      const fillFrac = clamp(this.waterLevel / 100, 0, 1);
      // Water rises smoothly from bottom floor (+24) right up over the floorboards (-16) to the rim (-14)!
      const surfY = lerp(22, -16, fillFrac);
      const sloshSlope = -Math.tan(tiltRad * 0.72);
      ctx.save();
      // Clip tightly inside the boat's interior hull cavity so water NEVER spills outside the wooden walls!
      ctx.beginPath();
      ctx.moveTo(-182, -26);
      ctx.quadraticCurveTo(0, -10, 190, -30);
      ctx.quadraticCurveTo(176, 22, 118, 32);
      ctx.lineTo(-122, 32);
      ctx.quadraticCurveTo(-168, 22, -182, -26);
      ctx.closePath();
      ctx.clip();

      // Translucent moonlit river-water body filling the boat interior
      const bilgeG = ctx.createLinearGradient(0, surfY - 6, 0, 34);
      bilgeG.addColorStop(0.0, 'rgba(134, 226, 255, 0.78)');
      bilgeG.addColorStop(0.35, 'rgba(54, 158, 218, 0.80)');
      bilgeG.addColorStop(1.0, 'rgba(14, 58, 112, 0.88)');
      ctx.fillStyle = bilgeG;
      ctx.beginPath();
      ctx.moveTo(-190, 38);
      for (let wx = -190; wx <= 195; wx += 14) {
        const wave =
          Math.sin(wx * 0.055 + time * 7.5) * (1.8 + fillFrac * 2.0) +
          Math.cos(wx * 0.09 - time * 5.2) * 1.1;
        const wy = surfY + wx * sloshSlope * 0.38 + wave;
        ctx.lineTo(wx, wy);
      }
      ctx.lineTo(195, 38);
      ctx.closePath();
      ctx.fill();

      // Sparkling silver-white moonlight foam crest along the rising sloshing interior waterline!
      ctx.strokeStyle = 'rgba(232, 252, 255, 0.90)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let wx = -182; wx <= 186; wx += 14) {
        const wave =
          Math.sin(wx * 0.055 + time * 7.5) * (1.8 + fillFrac * 2.0) +
          Math.cos(wx * 0.09 - time * 5.2) * 1.1;
        const wy = surfY + wx * sloshSlope * 0.38 + wave;
        if (wx === -182) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      // Rising fizzing air bubbles inside the rising bilge water
      ctx.fillStyle = 'rgba(220, 250, 255, 0.65)';
      for (let b = 0; b < 8; b++) {
        const bx = -120 + ((b * 43 + time * 18) % 240);
        const by = surfY + 6 + ((b * 13 + time * 24) % Math.max(8, 28 - surfY));
        ctx.beginPath();
        ctx.arc(bx, by, 1.4 + (b % 2) * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (this.ferryHullFront) {
      ctx.drawImage(this.ferryHullFront, -230, -152);
    }

    // KAEL'S ANIMATED JAPANESE WOODEN ROWING OAR (*KAI*) — 100% locked inside Kael's clenched fists!
    const oarLockX = 14;
    const oarLockY = -8;
    const activeRow = this.kaelRowing && this.rowPower > 0.08;
    const dip = Math.sin(this.oarsPhase);

    // Convert Kael's exact world-space SVG fist positions into scaled+rotated boat-local coordinates!
    const toBoatLocal = (wx: number, wy: number): [number, number] => {
      const dx = wx - boatX;
      const dy = wy - boatY;
      const cR = Math.cos(-tiltRad);
      const sR = Math.sin(-tiltRad);
      return [(dx * cR - dy * sR) / BOAT_SCALE, (dx * sR + dy * cR) / BOAT_SCALE];
    };

    const [fHandBX, fHandBY] = toBoatLocal(this.kaelFrontHandX, this.kaelFrontHandY);
    const [bHandBX, bHandBY] = toBoatLocal(this.kaelBackHandX, this.kaelBackHandY);

    // When rowing, the oar line runs DIRECTLY from Kael's upper back fist -> lower front fist -> through the river water!
    // (When fighting with swords, the oar tucks cleanly along the gunwale brass oarlock out of Kael's way.)
    let gripTopX = oarLockX + 52;
    let gripTopY = oarLockY - 3;
    let pivotX = oarLockX;
    let pivotY = oarLockY + 2;

    if (activeRow) {
      gripTopX = bHandBX;
      gripTopY = bHandBY;
      pivotX = fHandBX;
      pivotY = fHandBY;
    }

    const dxOar = pivotX - gripTopX;
    const dyOar = pivotY - gripTopY;
    const lenOar = Math.max(12, Math.hypot(dxOar, dyOar));
    const ux = dxOar / lenOar;
    const uy = dyOar / lenOar;

    // Extend past top grip by 14u (handle pommel) and past front hand/oarlock down into the moonlit water!
    const shaftStartX = gripTopX - ux * 14;
    const shaftStartY = gripTopY - uy * 14;
    const bladeDist = activeRow ? 114 : 68;
    const bladeTipX = pivotX + ux * bladeDist;
    const bladeTipY = pivotY + uy * bladeDist;
    const bladeAng = Math.atan2(uy, ux);

    // 1. Oar-blade water splash ring whenever blade pulls through the river surface!
    if (activeRow && bladeTipY > 14) {
      ctx.strokeStyle = 'rgba(232, 252, 255, 0.78)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(bladeTipX, Math.min(bladeTipY, 34), 16 + dip * 8, 4.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. Forged-iron outline + warm cedar oar shaft + sculpted paddle blade!
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#18100c';
    ctx.lineWidth = 8.4;
    ctx.beginPath();
    ctx.moveTo(shaftStartX, shaftStartY);
    ctx.lineTo(bladeTipX - ux * 18, bladeTipY - uy * 18);
    ctx.stroke();
    ctx.strokeStyle = '#a4754d';
    ctx.lineWidth = 5.0;
    ctx.stroke();
    // Leather grip wrap rings where Kael's hands hold the oar handle
    ctx.strokeStyle = '#4e2820';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(shaftStartX + ux * 6, shaftStartY + uy * 6);
    ctx.lineTo(pivotX + ux * 8, pivotY + uy * 8);
    ctx.stroke();
    // Moonlit top grain highlight on oar shaft
    ctx.strokeStyle = 'rgba(246, 224, 188, 0.52)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pivotX + ux * 10, pivotY + uy * 10 - 1);
    ctx.lineTo(bladeTipX - ux * 22, bladeTipY - uy * 22 - 1);
    ctx.stroke();

    // Flared Japanese cedar paddle blade with dark wet-water sheen & brass band
    ctx.save();
    ctx.translate(bladeTipX - ux * 12, bladeTipY - uy * 12);
    ctx.rotate(bladeAng);
    ctx.fillStyle = '#7e5234';
    ctx.strokeStyle = '#18100c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, -3.5);
    ctx.quadraticCurveTo(4, -9.5, 20, -6.5);
    ctx.quadraticCurveTo(24, 0, 20, 6.5);
    ctx.quadraticCurveTo(4, 9.5, -14, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Wet silver sheen on paddle blade
    ctx.fillStyle = 'rgba(204, 240, 255, 0.32)';
    ctx.beginPath();
    ctx.ellipse(6, -1.5, 11, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Brass oar collar band
    ctx.fillStyle = '#e5be62';
    ctx.fillRect(-15, -4, 4.5, 8);
    ctx.restore();

    // 3. KAEL'S CLENCHED FISTS (*MITA MOLAWALA*) WRAPPED RIGHT OVER THE OAR HANDLE!
    //    Draws 4 curved fingers + opposing thumb directly ON TOP of the oar shaft at BOTH exact SVG hand positions!
    if (activeRow) {
      const drawClenchedFist = (fx: number, fy: number, isFront: boolean): void => {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(bladeAng);
        // Outer finger wrap cylinder closing tightly over the oar shaft
        ctx.fillStyle = isFront ? '#f0bc92' : '#e4ab7e';
        ctx.strokeStyle = '#241510';
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.roundRect(-5.6, -5.0, 11.2, 9.8, 3.4);
        ctx.fill();
        ctx.stroke();
        // 3 crisp finger-separation knuckle creases (4 individual fingers gripping the shaft!)
        ctx.strokeStyle = '#b97445';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(-2.8, -4.4);
        ctx.lineTo(-2.8, 4.2);
        ctx.moveTo(0.0, -4.6);
        ctx.lineTo(0.0, 4.4);
        ctx.moveTo(2.8, -4.4);
        ctx.lineTo(2.8, 4.2);
        ctx.stroke();
        // Opposing curved thumb locking across the knuckles
        ctx.fillStyle = isFront ? '#f4c59e' : '#e8b388';
        ctx.strokeStyle = '#8f522c';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.ellipse(0.5, -4.2, 4.4, 2.2, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };
      drawClenchedFist(bHandBX, bHandBY, false);
      drawClenchedFist(fHandBX, fHandBY, true);
    }

    // Brass gunwale oarlock ring on the hull rim
    ctx.fillStyle = '#e5be62';
    ctx.strokeStyle = '#1a100c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(oarLockX, oarLockY, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Active Spouting Hull Leaks: Pressurized Water Jets bursting UP from inside the hull behind the gunwale!
    // (Kael's hands reach DOWN behind this front hull wall right onto the interior floorboard crack!)
    for (const lk of this.leaks) {
      const lx = lk.localX;
      const ly = -7;
      const flowScale = clamp(1 - lk.patchProg * 0.82, 0.14, 1);
      const gushH = (26 + Math.sin(lk.spoutPhase) * 9) * flowScale;

      // Pressurized arching moonlit cyan-white water jets shooting UP from inside the boat!
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(104, 210, 252, ${(0.82 * flowScale + 0.12).toFixed(2)})`;
      ctx.lineWidth = 5.4 * flowScale + 1.0;
      ctx.beginPath();
      ctx.moveTo(lx, ly + 2);
      ctx.quadraticCurveTo(lx - 8 * flowScale, ly - gushH, lx - 20 * flowScale, ly - gushH * 0.25);
      ctx.moveTo(lx, ly + 2);
      ctx.quadraticCurveTo(lx + 9 * flowScale, ly - gushH * 1.12, lx + 22 * flowScale, ly - gushH * 0.22);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(240, 253, 255, 0.96)';
      ctx.lineWidth = 2.4 * flowScale + 0.6;
      ctx.beginPath();
      ctx.moveTo(lx, ly + 2);
      ctx.quadraticCurveTo(lx - 7 * flowScale, ly - gushH * 0.94, lx - 17 * flowScale, ly - gushH * 0.22);
      ctx.moveTo(lx, ly + 2);
      ctx.quadraticCurveTo(lx + 8 * flowScale, ly - gushH * 1.06, lx + 19 * flowScale, ly - gushH * 0.20);
      ctx.stroke();

      // Bubbling whitewater foam collar foaming up at the rim
      ctx.fillStyle = 'rgba(232, 252, 255, 0.85)';
      ctx.beginPath();
      ctx.ellipse(lx, ly + 1, (9 + Math.sin(lk.spoutPhase * 1.4) * 2.5) * flowScale + 2, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle dark exterior hairline stress crack along the outer hull plank below the leak
      ctx.strokeStyle = 'rgba(14, 7, 5, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(lx - 4, 4);
      ctx.lineTo(lx + 1, 11);
      ctx.lineTo(lx - 2, 18);
      ctx.stroke();
    }

    ctx.restore();

    // 2A. REALISTIC UPRIGHT LEAK WARNING BADGES + UNDERNEATH FIXING PROGRESS BAR!
    //     (Drawn upright in world space so text & progress bars stay razor-sharp & easy to read!)
    if (!this.failReason && this.leaks.length > 0) {
      for (const lk of this.leaks) {
        const wx = boatX + lk.localX * BOAT_SCALE;
        const isFixingThis = this.kaelRepairing && lk === this.activeRepairLeak;
        const pulse = 0.78 + 0.22 * Math.sin(time * 7.5);
        const badgeY = VOYAGE_WATER_Y - 78 + Math.sin(time * 4.2 + lk.localX) * 2.2;

        // Top Sleek Maritime Glassmorphic Leak Warning Pill
        ctx.save();
        const pw = isFixingThis ? 116 : 112;
        const ph = 24;
        ctx.fillStyle = isFixingThis ? 'rgba(8, 28, 36, 0.92)' : 'rgba(18, 16, 30, 0.90)';
        ctx.strokeStyle = isFixingThis
          ? 'rgba(110, 246, 198, 0.95)'
          : `rgba(255, 168, 92, ${(0.72 + 0.28 * pulse).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(wx - pw * 0.5, badgeY - ph * 0.5, pw, ph, 12);
        ctx.fill();
        ctx.stroke();

        // Tiny glowing water-droplet / wrench status icon on the left
        ctx.fillStyle = isFixingThis ? '#6ef6c6' : '#64dcff';
        ctx.beginPath();
        ctx.moveTo(wx - pw * 0.5 + 14, badgeY - 6);
        ctx.quadraticCurveTo(wx - pw * 0.5 + 19, badgeY + 1, wx - pw * 0.5 + 14, badgeY + 5);
        ctx.quadraticCurveTo(wx - pw * 0.5 + 9, badgeY + 1, wx - pw * 0.5 + 14, badgeY - 6);
        ctx.fill();

        // Crisp [E] keycap + realistic label
        if (!isFixingThis) {
          ctx.fillStyle = '#ffcf70';
          ctx.beginPath();
          ctx.roundRect(wx - pw * 0.5 + 24, badgeY - 7.5, 16, 15, 4);
          ctx.fill();
          ctx.fillStyle = '#14121c';
          ctx.font = '900 9.5px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('E', wx - pw * 0.5 + 32, badgeY + 0.5);

          ctx.fillStyle = '#fff2d8';
          ctx.font = '800 10px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('HOLD FIX', wx - pw * 0.5 + 45, badgeY + 0.5);
        } else {
          ctx.fillStyle = '#b6ffe6';
          ctx.font = '800 10px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText('FIXING LEAK...', wx - pw * 0.5 + 25, badgeY + 0.5);
        }
        ctx.restore();

        // UNDERNEATH FIXING PROGRESS BAR (fills smoothly 0% -> 100% right below Kael & the leak!)
        if (isFixingThis || lk.patchProg > 0.02) {
          const barW = 136;
          const barH = 22;
          const barX = wx - barW * 0.5;
          const barY = VOYAGE_WATER_Y + 28;
          const prog = clamp(lk.patchProg, 0, 1);

          ctx.save();
          // Frosted dark marine capsule below the boat hull
          ctx.fillStyle = 'rgba(8, 16, 32, 0.92)';
          ctx.strokeStyle = isFixingThis ? 'rgba(110, 246, 198, 0.92)' : 'rgba(136, 212, 248, 0.55)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(barX, barY, barW, barH, 11);
          ctx.fill();
          ctx.stroke();

          // Inner progress track
          const trX = barX + 6;
          const trY = barY + 12;
          const trW = barW - 12;
          const trH = 6;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
          ctx.beginPath();
          ctx.roundRect(trX, trY, trW, trH, 3);
          ctx.fill();

          // Glowing cyan-to-emerald animated fill bar!
          const fillW = Math.max(4, trW * prog);
          const fg = ctx.createLinearGradient(trX, trY, trX + trW, trY);
          fg.addColorStop(0, '#4ad4ff');
          fg.addColorStop(1, '#68f6ae');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.roundRect(trX, trY, fillW, trH, 3);
          ctx.fill();

          // Leading white highlight pip on bar tip
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(trX + fillW, trY + trH * 0.5, 2.8, 0, Math.PI * 2);
          ctx.fill();

          // Compact status header inside top half of bar capsule
          ctx.fillStyle = isFixingThis ? '#c8ffea' : '#c6e2f8';
          ctx.font = '800 8.5px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            isFixingThis ? `FIXING  ${Math.round(prog * 100)}%` : `HOLD [E]  ${Math.round(prog * 100)}%`,
            wx,
            barY + 6.5,
          );
          ctx.restore();
        }
      }
    }

    // 2B. PURE TRANSPARENT WHITEWATER SWIMMING RIPPLES (Preserves 100% of the REAL PixiJS GPU Moonlit Water!)
    //     Because #character-svg-layer is clipped cleanly at the GPU waterline, we ONLY draw delicate
    //     translucent white splash rings right where Kael, Mira & the sinking boat break the surface!
    if (this.failReason === 'sink' || this.failReason === 'capsize') {
      ctx.save();
      const drawSwimRipples = (rx: number, phaseOffset: number, radiusScale = 1): void => {
        for (let r = 0; r < 2; r++) {
          const u = (time * 1.15 + phaseOffset + r * 0.5) % 1;
          const radX = (14 + u * 30) * radiusScale;
          const radY = (3.4 + u * 4.5) * radiusScale;
          ctx.strokeStyle = `rgba(236, 252, 255, ${((1 - u) * 0.82).toFixed(2)})`;
          ctx.lineWidth = 2.0 * (1 - u * 0.45);
          ctx.beginPath();
          ctx.ellipse(rx, VOYAGE_WATER_Y + 4, radX, radY, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      };
      if (this.kaelFallStarted) drawSwimRipples(this.kaelWaterX, 0.0, 0.92);
      if (this.miraFallStarted) drawSwimRipples(this.miraWaterX, 0.38, 0.88);
      // Swirling sinking foam whirlpool where the boat is going under!
      drawSwimRipples(boatX, 0.65, 1.35);
      ctx.restore();
    }

    // 2C. ULTRA-REALISTIC STUDIO ANIME HYDRODYNAMIC WATER WAKE & BOW-WAVE SYSTEM!
    //     Strictly clipped BELOW the river waterline (y >= VOYAGE_WATER_Y + 2) so the animated water
    //     sits 100% flush ON THE RIVER SURFACE — NEVER rising onto the dry wooden boat hull above water!
    if (!this.failReason) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(camX - 40, VOYAGE_WATER_Y + 2, logicalW + 80, logicalH);
      ctx.clip();

      const spd = clamp(Math.abs(this.boatSpeed) / 175, 0.08, 1.35);
      const bowX = boatX + 124 * BOAT_SCALE;
      const sternX = boatX - 118 * BOAT_SCALE;
      const wlY = VOYAGE_WATER_Y + 9 + this.boatBob * 0.38 + this.getSinkDrop() * 0.25;
      // World-locked phase so ripples stay anchored to the river water as the boat cuts forward!
      const wPhase = this.voyageDist * 0.085;

      // 1. Subtle Dark Churned Water Trough Shadow right along the submerged keel waterline
      ctx.fillStyle = `rgba(6, 20, 44, ${(0.34 * clamp(spd + 0.2, 0.3, 1)).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(sternX - 135 * spd, wlY + 4);
      for (let x = sternX - 135 * spd; x <= bowX + 14; x += 16) {
        const distBack = Math.max(0, (bowX - x) / 340);
        const und = Math.sin(x * 0.055 + wPhase) * (1.4 + distBack * 2.0);
        ctx.lineTo(x, wlY + und);
      }
      for (let x = bowX + 14; x >= sternX - 135 * spd; x -= 16) {
        const distBack = Math.max(0, (bowX - x) / 340);
        const spread = 4.2 + distBack * 13 * spd;
        const und = Math.cos(x * 0.048 + wPhase * 1.15) * (1.4 + distBack * 2.0);
        ctx.lineTo(x, wlY + spread + und);
      }
      ctx.closePath();
      ctx.fill();

      // 2. Low Sleek Horizontal Bow-Cut Ripple Wave skimming flush right on the water surface!
      const swellH = (2.4 + spd * 2.4) + Math.sin(time * 8.4) * 0.9;
      ctx.fillStyle = `rgba(116, 198, 240, ${(0.36 * clamp(spd, 0.3, 1)).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(bowX + 18, wlY + 2);
      ctx.quadraticCurveTo(bowX + 4, wlY - swellH, bowX - 24, wlY - swellH * 0.35);
      ctx.quadraticCurveTo(bowX - 46, wlY + 2, bowX - 58, wlY + 4);
      ctx.quadraticCurveTo(bowX - 14, wlY + 7, bowX + 18, wlY + 2);
      ctx.closePath();
      ctx.fill();

      // Crisp low moonlight foam lip hugging the water surface at the prow cutwater
      ctx.strokeStyle = `rgba(236, 252, 255, ${(0.70 * clamp(spd, 0.25, 1)).toFixed(2)})`;
      ctx.lineWidth = 1.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bowX + 15, wlY + 1);
      ctx.quadraticCurveTo(bowX + 2, wlY - swellH * 0.85, bowX - 22, wlY - swellH * 0.15);
      ctx.stroke();

      // Subtle low water-skimming ripple ribbons streaming back off the prow along the river surface!
      for (let s = 0; s < 3; s++) {
        const cycle = (time * (3.4 + spd * 1.8) + s * 0.33) % 1;
        const sa = Math.sin(cycle * Math.PI) * 0.58 * clamp(spd, 0.2, 1);
        const arcLen = (18 + s * 10 + cycle * 24) * spd;
        const arcH = (1.6 + s * 0.9) * Math.sin(cycle * Math.PI) * spd;
        ctx.strokeStyle = `rgba(224, 249, 255, ${sa.toFixed(2)})`;
        ctx.lineWidth = 1.45 * (1 - cycle * 0.5);
        ctx.beginPath();
        ctx.moveTo(bowX + 10 - s * 6, wlY + s * 1.5);
        ctx.quadraticCurveTo(bowX - arcLen * 0.45, wlY - arcH + s * 1.5, bowX - arcLen, wlY + 3 + s * 2.4);
        ctx.stroke();
      }

      // 3. Broken Organic Lace-Foam & World-Locked Diverging Kelvin V-Wake Ribbons streaming behind the hull!
      const wakeSpan = 260 * clamp(spd, 0.35, 1.25);
      const startX = sternX - wakeSpan;
      for (let seg = 0; seg < 18; seg++) {
        const rawOffset = (seg * 29 + this.voyageDist * 0.92) % (bowX - startX);
        const x = bowX - rawOffset;
        const u = clamp(rawOffset / Math.max(1, bowX - startX), 0, 1);
        const env = Math.sin(Math.min(1, u * 4.5) * Math.PI * 0.5) * Math.pow(1 - u, 1.15) * clamp(spd, 0.25, 1);
        if (env < 0.04) continue;

        const spreadY = u * 16 * spd;
        const waveBob = Math.sin(seg * 1.7 + time * 6.2) * (1.2 + u * 2.0);
        const len = (10 + u * 22) * (0.7 + (seg % 3) * 0.2);

        for (const branch of [-1, 1]) {
          if (branch < 0 && u < 0.32) continue;
          const wy = wlY + 2 + branch * spreadY * (branch < 0 ? 0.28 : 0.85) + waveBob;
          ctx.strokeStyle = `rgba(154, 224, 252, ${(env * 0.42).toFixed(3)})`;
          ctx.lineWidth = (2.6 - u * 1.3) * (branch > 0 ? 1.1 : 0.85);
          ctx.beginPath();
          ctx.moveTo(x + len * 0.5, wy);
          ctx.quadraticCurveTo(x, wy - 1.4 - u * 1.2, x - len * 0.5, wy + 0.8);
          ctx.stroke();

          if (seg % 2 === 0) {
            ctx.strokeStyle = `rgba(240, 253, 255, ${(env * 0.74).toFixed(3)})`;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(x + len * 0.32, wy - 0.4);
            ctx.quadraticCurveTo(x - len * 0.05, wy - 1.5, x - len * 0.36, wy - 0.1);
            ctx.stroke();
          }
        }
      }

      // 4. Fine Glittering Surface Spray & Trailing Froth Micro-Specks!
      for (let i = 0; i < this.boatWake.length; i++) {
        const wk = this.boatWake[i];
        const u = clamp(wk.life / wk.maxLife, 0, 1);
        const fade = Math.sin(u * Math.PI) * (1 - u * 0.4) * clamp(spd, 0.25, 1);
        if (fade <= 0.03) continue;
        if (wk.isCrest) {
          ctx.fillStyle = `rgba(240, 253, 255, ${(fade * 0.82).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(wk.x, wk.y, Math.max(0.9, wk.rx * 0.42 * (1 - u * 0.35)), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = `rgba(216, 246, 255, ${(fade * 0.46).toFixed(3)})`;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(wk.x - wk.rx * 0.55, wk.y);
          ctx.quadraticCurveTo(wk.x, wk.y - 1.0, wk.x + wk.rx * 0.55, wk.y + 0.4);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 3. 3D SPLIT-LAYER OVERHEAD ARCHES (Low Wooden Bridge / Fallen Sakura-Mangrove Tree / Shadow-Clan Barrier Gate!)
    //    Drawn in FOREGROUND ABOVE Kael & Mira so the ferry boat literally glides THROUGH underneath!
    for (const h of this.hazards) {
      if (h.kind !== 'arch') continue;
      const hx = boatX + h.relX;
      const ay = VOYAGE_WATER_Y - 266;
      const frontSpr =
        h.archVariant === 'bridge'
          ? this.archBridgeFront
          : h.archVariant === 'gate'
            ? this.archGateFront
            : this.archTreeFront;
      if (frontSpr) {
        ctx.drawImage(frontSpr, hx - frontSpr.width * 0.5, ay);
      }

      // Live subtle wind-swaying atmospheric details (glowing hanging lanterns / crimson banners / trailing vines!)
      if (h.archVariant === 'bridge') {
        for (const lxOff of [-325, -148, 148, 325]) {
          const sw = Math.sin(time * 2.8 + lxOff * 0.05) * 0.10;
          const isOuter = Math.abs(lxOff) > 220;
          ctx.save();
          ctx.translate(hx + lxOff, VOYAGE_WATER_Y - (isOuter ? 90 : 102));
          ctx.rotate(sw);
          if (this.glowAmber) {
            ctx.globalAlpha = 0.62 + Math.sin(time * 4.2 + lxOff) * 0.10;
            ctx.drawImage(this.glowAmber, -34, -18, 68, 68);
            ctx.globalAlpha = 1;
          }
          ctx.strokeStyle = '#1d120e';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, 9);
          ctx.stroke();
          ctx.fillStyle = '#fff0b2';
          ctx.beginPath();
          ctx.roundRect(-6.5, 9, 13, 18, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#241410';
          ctx.fillRect(-7.5, 8, 15, 3);
          ctx.fillRect(-7.5, 25, 15, 3);
          ctx.restore();
        }
      } else if (h.archVariant === 'gate') {
        // Live wind-fluttering tattered Crimson Shadow-Clan War Banners + Iron Cage Lanterns!
        for (const bxOff of [-104, 104]) {
          const flutter = Math.sin(time * 5.2 + bxOff * 0.04) * 6;
          const bx = hx + bxOff;
          const by = VOYAGE_WATER_Y - 118;
          ctx.save();
          ctx.fillStyle = '#8e1b26';
          ctx.strokeStyle = '#180a0c';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(bx - 10, by);
          ctx.lineTo(bx + 10, by);
          ctx.quadraticCurveTo(bx + 11 + flutter * 0.6, by + 22, bx + 8 + flutter, by + 40);
          ctx.lineTo(bx + flutter * 0.8, by + 32);
          ctx.lineTo(bx - 8 + flutter * 0.9, by + 42);
          ctx.quadraticCurveTo(bx - 9 + flutter * 0.4, by + 20, bx - 10, by);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Gold Shadow-Clan crescent crest on banner
          ctx.strokeStyle = '#ecc262';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(bx + flutter * 0.25, by + 16, 4.5, 0.4, Math.PI * 1.65);
          ctx.stroke();
          ctx.restore();
        }
        // Central glowing iron cage watch lantern swaying from the barrier beam
        const lsw = Math.sin(time * 3.1 + h.id) * 0.12;
        ctx.save();
        ctx.translate(hx, VOYAGE_WATER_Y - 114);
        ctx.rotate(lsw);
        if (this.glowAmber) {
          ctx.globalAlpha = 0.72 + Math.sin(time * 4.8) * 0.12;
          ctx.drawImage(this.glowAmber, -38, -20, 76, 76);
          ctx.globalAlpha = 1;
        }
        ctx.strokeStyle = '#181416';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 8);
        ctx.stroke();
        ctx.fillStyle = '#ffbc5e';
        ctx.fillRect(-6, 8, 12, 16);
        ctx.strokeRect(-6, 8, 12, 16);
        ctx.beginPath();
        ctx.moveTo(0, 8);
        ctx.lineTo(0, 24);
        ctx.moveTo(-6, 16);
        ctx.lineTo(6, 16);
        ctx.stroke();
        ctx.restore();
      } else {
        // Gentle moonlit breeze sway on delicate hanging sakura-vine tendrils under fallen tree arch
        ctx.save();
        ctx.strokeStyle = 'rgba(72, 148, 114, 0.78)';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        for (const vxOff of [-86, -24, 38, 92]) {
          const sw = Math.sin(time * 2.6 + vxOff * 0.08) * 5.5;
          const vx = hx + vxOff;
          const vy = VOYAGE_WATER_Y - 96;
          ctx.beginPath();
          ctx.moveTo(vx, vy);
          ctx.quadraticCurveTo(vx + sw * 0.5, vy + 12, vx + sw, vy + 24);
          ctx.stroke();
          ctx.fillStyle = '#ffd4e6';
          ctx.beginPath();
          ctx.arc(vx + sw * 0.85, vy + 20, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // 4. Flaming Riverbank Fire Arrows with Glowing Ember Trails!
    for (const a of this.arrows) {
      if (a.trail.length > 1) {
        ctx.strokeStyle = a.deflected ? 'rgba(138, 242, 255, 0.72)' : 'rgba(255, 142, 66, 0.78)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        for (let t = 0; t < a.trail.length; t++) {
          const pt = a.trail[t];
          if (t === 0) ctx.moveTo(boatX + pt.x, pt.y);
          else ctx.lineTo(boatX + pt.x, pt.y);
        }
        ctx.lineTo(boatX + a.x, a.y);
        ctx.stroke();
      }
      const ang = Math.atan2(a.vy, a.vx);
      ctx.save();
      ctx.translate(boatX + a.x, a.y);
      ctx.rotate(ang);
      ctx.strokeStyle = '#3a2218';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(12, 0);
      ctx.stroke();
      ctx.fillStyle = a.deflected ? '#9cf6ff' : '#ffcf54';
      ctx.beginPath();
      ctx.arc(12, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Splashes, Expanding Water-Impact Ripple Rings, Wood Splinters, Sparks & Floating Combat Callouts
    for (const rp of this.waterRipples) {
      const u = clamp(rp.life / rp.maxLife, 0, 1);
      ctx.strokeStyle = `rgba(232, 252, 255, ${((1 - u) * 0.84).toFixed(2)})`;
      ctx.lineWidth = 2.2 * (1 - u * 0.45);
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.23, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const p of this.particles) {
      const alpha = clamp(1 - p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.kind === 'splinter') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillRect(-p.r * 1.4, -p.r * 0.45, p.r * 2.8, p.r * 0.9);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    ctx.font = '900 15px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    for (const ft of this.floatTexts) {
      ctx.globalAlpha = clamp(1 - ft.life / ft.maxLife, 0, 1);
      ctx.strokeStyle = 'rgba(8, 12, 22, 0.9)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // 6. Kiki Live Hazard Alert Pill right above Kiki perched on the boat bow!
    if (this.kikiAlertTimer > 0 && !this.failReason) {
      const perch = this.getKikiPerchWorld();
      const kx = perch.x + 12;
      const ky = perch.y - 68 + Math.sin(time * 9) * 3;
      ctx.fillStyle = 'rgba(24, 12, 28, 0.92)';
      ctx.strokeStyle = '#ffcf6e';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(kx - 132, ky - 15, 264, 30, 15);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff0be';
      ctx.font = '900 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.kikiAlertText, kx, ky);
    }

    // 6B. Sleek "[R] RIDE BOAT" cue pill whenever Kael stood up on deck (so player knows [R] grabs the oar again!)
    if (!this.kaelRidingBoat && !this.kaelRepairing && !this.failReason && !this.arrived && !this.hasActiveCombat()) {
      const rx = boatX + 18;
      const ry = VOYAGE_WATER_Y - 126 + Math.sin(time * 4.5) * 2.5;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 20, 38, 0.90)';
      ctx.strokeStyle = 'rgba(136, 236, 255, 0.88)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(rx - 56, ry - 12, 112, 24, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#8ef4ff';
      ctx.beginPath();
      ctx.roundRect(rx - 47, ry - 7.5, 16, 15, 4);
      ctx.fill();
      ctx.fillStyle = '#0c1828';
      ctx.font = '900 9.5px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('R', rx - 39, ry + 0.5);
      ctx.fillStyle = '#e6f9ff';
      ctx.font = '800 10px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('RIDE BOAT', rx - 26, ry + 0.5);
      ctx.restore();
    }

    ctx.restore();

    // 7. SCREEN-SPACE VOYAGE HUD (Balance Gauge, Hull HP, Bilge Water, Progress & Subtitles!)
    this.renderVoyageHud(ctx, logicalW, logicalH, time);
  }

  private renderVoyageHud(ctx: CanvasRenderingContext2D, logicalW: number, logicalH: number, time: number): void {
    const phase = this.getCurrentPhase();
    const overallProg = this.arrived ? 1 : clamp(this.totalElapsed / TOTAL_VOYAGE_DURATION, 0, 1);

    // A. Top-Center Voyage Progress & Phase Pill (shifted +34px right so it never clips Player Mode Health Bar!)
    const cx = logicalW * 0.5 + 34;
    ctx.save();
    ctx.fillStyle = 'rgba(10, 18, 36, 0.88)';
    ctx.strokeStyle = phase.isCalm ? 'rgba(156, 232, 255, 0.65)' : 'rgba(255, 168, 92, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(cx - 210, 88, 420, 44, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = phase.isCalm ? '#d8f4ff' : '#ffe4a8';
    ctx.font = '800 11px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const rem = Math.max(0, Math.ceil(phase.duration - this.phaseTimer));
    const headerStr = this.arrived
      ? 'SAKURA VILLAGE HARBOR REACHED!'
      : !this.kaelRidingBoat
        ? `ON DECK  •  PRESS [R] TO RIDE BOAT  •  ${rem}s`
        : !this.timerActive
          ? `PAUSED  •  HOLD [D] TO ROW FORWARD  •  ${rem}s`
          : `${phase.label}  •  ${rem}s`;
    ctx.fillText(headerStr, cx, 102);

    // Voyage Progress Bar (Moonlit Pier -> Village Harbor)
    const barX = cx - 178;
    const barW = 356;
    const barY = 116;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = phase.isCalm ? '#7ee4ff' : '#ffba5c';
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(6, barW * overallProg), 7, 3.5);
    ctx.fill();
    // Tiny boat pip on progress track
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(barX + barW * overallProg, barY + 3.5, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // B. Bottom-Left Compact Boat Telemetry Card (Balance + Hull + Bilge Water!)
    const gx = 24;
    const gy = logicalH - 148;
    ctx.fillStyle = 'rgba(9, 16, 32, 0.86)';
    ctx.strokeStyle = this.tiltDangerTimer > 0.2 || this.waterLevel > 65 ? '#ff647c' : 'rgba(154, 212, 248, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(gx, gy, 248, 98, 14);
    ctx.fill();
    ctx.stroke();

    // 1. Boat Balance Gauge
    ctx.fillStyle = '#c8e4fa';
    ctx.font = '800 10px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BOAT BALANCE  [A] ◀ ▶ [D]', gx + 14, gy + 18);
    const balX = gx + 14;
    const balY = gy + 26;
    const balW = 220;
    ctx.fillStyle = 'rgba(255, 92, 114, 0.26)';
    ctx.beginPath();
    ctx.roundRect(balX, balY, balW, 9, 4.5);
    ctx.fill();
    // Safe center zone
    ctx.fillStyle = 'rgba(116, 236, 178, 0.34)';
    ctx.fillRect(balX + balW * 0.26, balY, balW * 0.48, 9);
    // Center tick
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(balX + balW * 0.5 - 1, balY - 2, 2, 13);
    // Live tilt marker
    const tiltNorm = clamp(this.boatTilt * 0.5 + 0.5, 0.04, 0.96);
    ctx.fillStyle = Math.abs(this.boatTilt) > 0.72 ? '#ff546e' : '#8ef6ff';
    ctx.beginPath();
    ctx.arc(balX + balW * tiltNorm, balY + 4.5, 6, 0, Math.PI * 2);
    ctx.fill();

    // 2. Hull Integrity Bar
    ctx.fillStyle = '#e6d2b8';
    ctx.fillText(`FERRY HULL  ${Math.round(this.hullHp)}%`, gx + 14, gy + 50);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.roundRect(balX, gy + 57, balW, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = this.hullHp > 45 ? '#e2a65e' : '#ff5a6e';
    ctx.beginPath();
    ctx.roundRect(balX, gy + 57, balW * clamp(this.hullHp / this.maxHullHp, 0, 1), 7, 3.5);
    ctx.fill();

    // 3. Bilge Water Level (Idea 4 — Sinking Meter!)
    const waterWarn = this.leaks.length > 0 || this.waterLevel > 25;
    ctx.fillStyle = waterWarn ? '#8ee8ff' : '#94b2cc';
    const leakTag = this.leaks.length > 0 ? '  •  [E] BAIL/PATCH!' : '';
    ctx.fillText(`WATER INSIDE  ${Math.round(clamp(this.waterLevel, 0, 100))}%${leakTag}`, gx + 14, gy + 77);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.roundRect(balX, gy + 84, balW, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = this.waterLevel > 68 ? '#ff5a72' : '#5ed4ff';
    ctx.beginPath();
    ctx.roundRect(balX, gy + 84, balW * clamp(this.waterLevel / 100, 0, 1), 7, 3.5);
    ctx.fill();

    // C. Toast & Subtitle
    if (this.toastTimer > 0 && !this.failReason) {
      ctx.globalAlpha = clamp(this.toastTimer / 0.5, 0, 1);
      ctx.fillStyle = 'rgba(14, 22, 42, 0.90)';
      ctx.strokeStyle = 'rgba(255, 214, 128, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cx - 280, 142, 560, 30, 15);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff0c2';
      ctx.font = '800 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.toastText, cx, 157);
      ctx.globalAlpha = 1;
    }

    if (this.subtitleTimer > 0 && this.subtitleText) {
      ctx.globalAlpha = clamp(this.subtitleTimer / 0.45, 0, 1);
      ctx.fillStyle = 'rgba(12, 18, 34, 0.88)';
      ctx.strokeStyle = this.subtitleSpeaker === 'MIRA' ? 'rgba(255, 174, 210, 0.82)' : 'rgba(138, 232, 255, 0.82)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx - 340, logicalH - 92, 680, 50, 16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = this.subtitleSpeaker === 'MIRA' ? '#ffb2d6' : '#8ceaff';
      ctx.font = '900 10.5px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.subtitleSpeaker, cx, logicalH - 76);
      ctx.fillStyle = '#f2f7ff';
      ctx.font = '600 12.5px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(this.subtitleText, cx, logicalH - 57);
      ctx.globalAlpha = 1;
    }

    // D. Capsize / Sink Retry Card (waits 1.35s so the player watches the FULL realistic sinking + splash-in scene!)
    if (this.failReason && this.failTimer >= 1.30) {
      const cardA = clamp((this.failTimer - 1.30) / 0.42, 0, 1);
      ctx.save();
      ctx.globalAlpha = cardA;
      ctx.fillStyle = 'rgba(6, 10, 22, 0.34)';
      ctx.fillRect(0, 0, logicalW, logicalH);
      const cardY = 148;
      ctx.fillStyle = 'rgba(14, 20, 38, 0.94)';
      ctx.strokeStyle = '#ff6b82';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(cx - 240, cardY, 480, 174, 22);
      ctx.fill();
      ctx.stroke();
      const title =
        this.failReason === 'capsize'
          ? 'THE FERRY CAPSIZED!'
          : this.failReason === 'sink'
            ? 'THE FERRY SANK!'
            : 'KAEL FELL IN BATTLE!';
      const tip =
        this.failReason === 'capsize'
          ? 'Shift weight with [A] / [D] to keep the Boat Balance bar centered!'
          : this.failReason === 'sink'
            ? 'Slash logs [F], steer rocks [E], and bail/patch leaks [E] before water fills 100%!'
            : 'Hold [E] Guard to deflect arrows and slash boarding ninjas overboard [F]!';
      ctx.fillStyle = '#ff8a9c';
      ctx.font = '900 23px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, cx, cardY + 44);
      ctx.fillStyle = '#dce8f8';
      ctx.font = '600 12.5px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(tip, cx, cardY + 82);
      const pulse = 0.85 + 0.15 * Math.sin(time * 5);
      ctx.globalAlpha = cardA * pulse;
      ctx.fillStyle = '#7ce8ff';
      ctx.beginPath();
      ctx.roundRect(cx - 138, cardY + 112, 276, 38, 19);
      ctx.fill();
      ctx.fillStyle = '#091426';
      ctx.font = '900 12.5px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText('PRESS [E] OR [SPACE] TO RETRY PHASE', cx, cardY + 131);
      ctx.restore();
    }

    // E. Village Harbor Arrival Victory Card!
    if (this.arrived) {
      ctx.fillStyle = 'rgba(12, 20, 38, 0.92)';
      ctx.strokeStyle = '#ffd87e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(cx - 265, 152, 530, 178, 22);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe89e';
      ctx.font = '900 22px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GREAT MOONLIT RIVER VOYAGE COMPLETE!', cx, 192);
      ctx.fillStyle = '#d8ecff';
      ctx.font = '700 13px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(
        `Hull: ${Math.round(this.hullHp)}%   •   Logs Split: ${this.logsSlashed}   •   Rocks Dodged: ${this.rocksDodged}   •   Ninjas Overboard: ${this.ninjasDefeated}`,
        cx,
        232,
      );
      ctx.fillStyle = '#a8d4f4';
      ctx.font = '600 12px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText('Kael, Mira & Kiki arrived safely at the Sakura Village Lantern Harbor!', cx, 262);
      ctx.fillStyle = '#ffe08a';
      ctx.font = '900 12.5px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText('[E] PLAY VOYAGE AGAIN', cx, 298);
    }

    ctx.restore();
  }

  // ===========================================================================
  // PRE-BAKED STUDIO SPRITES (ZERO PER-FRAME GRADIENT ALLOCATIONS!)
  // ===========================================================================
  private bakeAllSprites(): void {
    if (typeof document === 'undefined') return;

    // 1. Glow Sprite
    const gl = document.createElement('canvas');
    gl.width = 128;
    gl.height = 128;
    const gg = gl.getContext('2d');
    if (gg) {
      const grad = gg.createRadialGradient(64, 64, 2, 64, 64, 62);
      grad.addColorStop(0, 'rgba(255, 230, 152, 0.72)');
      grad.addColorStop(0.45, 'rgba(255, 162, 76, 0.28)');
      grad.addColorStop(1, 'rgba(255, 128, 54, 0)');
      gg.fillStyle = grad;
      gg.fillRect(0, 0, 128, 128);
    }
    this.glowAmber = gl;

    // 2. Museum-Grade Traditional Japanese Moonlit Ferry Boat (*Yakatabune / Wasen*, 460x230, anchor 230,152)
    const bakeBoat = (isFront: boolean): HTMLCanvasElement => {
      const c = document.createElement('canvas');
      c.width = 460;
      c.height = 230;
      const g = c.getContext('2d');
      if (!g) return c;
      g.translate(230, 152);

      if (!isFront) {
        // --- BACK LAYER (behind Mira & Kael's SVG rigs!) ---
        // 1. Ornate Open-Sided Stern Bamboo & Cedar Canopy Pavilion (*Toma / Yakatabune*) framing Mira!
        const cabGlow = g.createRadialGradient(-112, -62, 6, -112, -62, 74);
        cabGlow.addColorStop(0, 'rgba(255, 224, 144, 0.44)');
        cabGlow.addColorStop(0.6, 'rgba(255, 162, 74, 0.16)');
        cabGlow.addColorStop(1, 'rgba(255, 140, 60, 0)');
        g.fillStyle = cabGlow;
        g.fillRect(-190, -138, 156, 126);

        // Rear carved cedar support pillars + vermilion decorative cross-rail behind Mira
        g.fillStyle = '#3b241d';
        g.strokeStyle = '#140c0a';
        g.lineWidth = 1.8;
        for (const px of [-160, -64]) {
          g.fillRect(px - 4, -108, 8, 98);
          g.strokeRect(px - 4, -108, 8, 98);
        }
        // Decorative carved wooden lattice railing (*Kōran*) at stern back
        g.fillStyle = '#8e2830';
        g.fillRect(-162, -46, 100, 6);
        g.strokeRect(-162, -46, 100, 6);
        g.fillStyle = '#4f3023';
        g.fillRect(-162, -32, 100, 5);
        for (let rx = -152; rx <= -72; rx += 16) {
          g.fillRect(rx - 2, -40, 4, 28);
        }
        // Brass giboshi finials on stern railing posts
        g.fillStyle = '#e8c264';
        for (const px of [-160, -64]) {
          g.beginPath();
          g.arc(px, -49, 4.2, 0, Math.PI * 2);
          g.fill();
          g.stroke();
        }

        // Curved Woven Golden-Bamboo Arched Roof Canopy with exposed Shou Sugi Ban ribs!
        const roofG = g.createLinearGradient(0, -138, 0, -96);
        roofG.addColorStop(0.0, '#96764e');
        roofG.addColorStop(0.45, '#684b31');
        roofG.addColorStop(1.0, '#362318');
        g.fillStyle = roofG;
        g.beginPath();
        g.moveTo(-176, -102);
        g.quadraticCurveTo(-112, -142, -48, -102);
        g.lineTo(-54, -90);
        g.quadraticCurveTo(-112, -122, -170, -90);
        g.closePath();
        g.fill();
        g.stroke();
        // Woven bamboo strip weave lines along roof
        g.strokeStyle = 'rgba(24, 14, 10, 0.42)';
        g.lineWidth = 1.2;
        for (let b = -158; b <= -66; b += 11) {
          g.beginPath();
          g.moveTo(b, -100 - Math.cos(((b + 112) / 64) * 1.4) * 24);
          g.lineTo(b, -90 - Math.cos(((b + 112) / 64) * 1.4) * 18);
          g.stroke();
        }
        // Crisp silver moonlight highlight along roof ridge + pink fallen sakura petals
        g.strokeStyle = 'rgba(206, 238, 255, 0.56)';
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(-172, -103);
        g.quadraticCurveTo(-112, -141, -52, -103);
        g.stroke();
        g.fillStyle = '#ffc6de';
        for (const [sx, sy] of [
          [-142, -114],
          [-118, -122],
          [-88, -116],
          [-72, -107],
        ]) {
          g.beginPath();
          g.ellipse(sx, sy, 3.6, 1.9, 0.3, 0, Math.PI * 2);
          g.fill();
        }
        // Small warm stern lantern hanging under canopy eave
        g.fillStyle = '#fff0b8';
        g.strokeStyle = '#281612';
        g.lineWidth = 1.4;
        g.beginPath();
        g.ellipse(-112, -96, 6.5, 9, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();

        // 2. Recessed Dark Interior Cedar Hull Cavity & Full-Length Planked Deck Floor
        g.fillStyle = '#241410';
        g.beginPath();
        g.moveTo(-182, -26);
        g.quadraticCurveTo(0, -10, 192, -30);
        g.lineTo(166, 24);
        g.lineTo(-154, 24);
        g.closePath();
        g.fill();

        // Rich multi-toned wooden deck floorboards with individual bevel seams
        const deckG = g.createLinearGradient(0, -18, 0, 2);
        deckG.addColorStop(0, '#7c5339');
        deckG.addColorStop(0.55, '#5b3a28');
        deckG.addColorStop(1, '#3d2419');
        g.fillStyle = deckG;
        g.fillRect(-156, -16, 314, 16);
        g.strokeStyle = '#1e110c';
        g.lineWidth = 1.5;
        g.strokeRect(-156, -16, 314, 16);
        for (let px = -140; px <= 146; px += 20) {
          g.beginPath();
          g.moveTo(px, -16);
          g.lineTo(px, 0);
          g.stroke();
        }
        // Woven sage-gold Tatami mat runner where Mira stands
        g.fillStyle = '#7c8252';
        g.fillRect(-144, -17, 74, 4.5);
        g.strokeStyle = '#3a2216';
        g.lineWidth = 1.1;
        g.strokeRect(-144, -17, 74, 4.5);

        // Stowed Wooden Water-Bail Bucket (*Oke*) & Coiled Braided Hemp Mooring Rope at Bow!
        // Bail bucket at mid-stern
        g.fillStyle = '#8b5e3c';
        g.strokeStyle = '#18100c';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(-48, -14);
        g.lineTo(-32, -14);
        g.lineTo(-34, -27);
        g.lineTo(-46, -27);
        g.closePath();
        g.fill();
        g.stroke();
        g.strokeStyle = '#362218';
        g.beginPath();
        g.moveTo(-47, -18);
        g.lineTo(-33, -18);
        g.moveTo(-46, -23);
        g.lineTo(-34, -23);
        g.stroke();
        // Coiled golden hemp rope neatly on bow deck
        g.strokeStyle = '#d4aa5e';
        g.lineWidth = 3.2;
        for (let r = 0; r < 3; r++) {
          g.beginPath();
          g.ellipse(122, -15 - r * 3.2, 13 - r * 2, 3.8, 0, 0, Math.PI * 2);
          g.stroke();
        }

        // 3. Ornate Curved Shou Sugi Ban Cedar Bow Lantern Davit Pole (holds live swaying lantern!)
        g.strokeStyle = '#150d0b';
        g.lineWidth = 10;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(154, -22);
        g.quadraticCurveTo(152, -78, 162, -104);
        g.lineTo(184, -104);
        g.stroke();
        g.strokeStyle = '#4c2e22';
        g.lineWidth = 6.2;
        g.stroke();
        // Brass scroll collar & iron mounting bands on bow lantern post
        g.fillStyle = '#e5be62';
        g.fillRect(150, -48, 8, 4.5);
        g.fillRect(152, -76, 8, 4.5);
        g.beginPath();
        g.arc(184, -104, 3.5, 0, Math.PI * 2);
        g.fill();
      } else {
        // --- FRONT LAYER (Sweeping Sculpted Clinker-Planked Japanese Cedar Hull *Wasen*!) ---
        const hullG = g.createLinearGradient(0, -28, 0, 38);
        hullG.addColorStop(0.0, '#8c5e42');
        hullG.addColorStop(0.24, '#6a422e');
        hullG.addColorStop(0.62, '#45291e');
        hullG.addColorStop(1.0, '#1d100e');
        g.fillStyle = hullG;
        g.beginPath();
        g.moveTo(-190, -32);
        g.quadraticCurveTo(-108, -10, 0, -9);
        g.quadraticCurveTo(116, -10, 198, -36);
        g.quadraticCurveTo(182, 22, 118, 34);
        g.lineTo(-122, 34);
        g.quadraticCurveTo(-172, 24, -190, -32);
        g.closePath();
        g.fill();
        g.strokeStyle = '#140b09';
        g.lineWidth = 2.4;
        g.stroke();

        // Warm lantern-lit amber sheen across upper bow cedar strakes
        const bowGlow = g.createRadialGradient(148, -12, 8, 148, -12, 112);
        bowGlow.addColorStop(0, 'rgba(255, 212, 128, 0.28)');
        bowGlow.addColorStop(1, 'rgba(255, 160, 72, 0)');
        g.save();
        g.clip();
        g.fillStyle = bowGlow;
        g.fillRect(-200, -40, 410, 84);

        // 4 Sculpted Overlapping Clinker Cedar Plank Strakes + Wood Grain Lines
        g.strokeStyle = 'rgba(18, 9, 8, 0.62)';
        g.lineWidth = 1.6;
        for (const [yEnd, yMid] of [
          [-14, 0],
          [-2, 12],
          [10, 22],
          [22, 30],
        ]) {
          g.beginPath();
          g.moveTo(-180, yEnd);
          g.quadraticCurveTo(0, yMid, 186, yEnd - 2);
          g.stroke();
        }
        // Subtle sunlit/moonlit upper plank bevel highlights
        g.strokeStyle = 'rgba(218, 174, 134, 0.22)';
        g.lineWidth = 1.1;
        for (const [yEnd, yMid] of [
          [-12.5, 1.5],
          [-0.5, 13.5],
        ]) {
          g.beginPath();
          g.moveTo(-176, yEnd);
          g.quadraticCurveTo(0, yMid, 182, yEnd - 2);
          g.stroke();
        }

        // Transverse Curved Structural Ribs & Forged Copper/Iron Nail Rivet Rows!
        g.fillStyle = '#221410';
        for (let rx = -148; rx <= 148; rx += 37) {
          g.fillStyle = 'rgba(18, 10, 8, 0.34)';
          g.fillRect(rx - 1.5, -14, 3, 46);
          g.fillStyle = '#c89e5a';
          for (const ry of [-4, 8, 20]) {
            g.beginPath();
            g.arc(rx, ry, 1.35, 0, Math.PI * 2);
            g.fill();
          }
        }
        g.restore();

        // Heavy Carved Cedar Gunwale Rub-Rail + Crisp Silver Moonlight Rim Highlight!
        g.strokeStyle = '#180e0c';
        g.lineWidth = 7.5;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(-190, -32);
        g.quadraticCurveTo(-108, -10, 0, -9);
        g.quadraticCurveTo(116, -10, 198, -36);
        g.stroke();
        g.strokeStyle = '#8b5c3e';
        g.lineWidth = 4.2;
        g.stroke();
        g.strokeStyle = 'rgba(210, 240, 255, 0.68)';
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(-188, -33);
        g.quadraticCurveTo(-108, -11.5, 0, -10.5);
        g.quadraticCurveTo(116, -11.5, 196, -37);
        g.stroke();

        // Beaten-Gold Ornate Prow Crest Plate (*Miyoshi*) & Stern Brass Finial
        g.fillStyle = '#e8c464';
        g.strokeStyle = '#1c120e';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(199, -37);
        g.lineTo(176, -24);
        g.lineTo(170, -12);
        g.lineTo(192, -16);
        g.closePath();
        g.fill();
        g.stroke();
        g.beginPath();
        g.arc(199, -37, 5.2, 0, Math.PI * 2);
        g.fill();
        g.stroke();

        // Sacred Braided Hemp Shimenawa Bow Rope + 3 Crisp White Zigzag Shide Paper Streamers!
        g.strokeStyle = '#5c411e';
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(184, -28);
        g.quadraticCurveTo(148, -2, 114, -12);
        g.stroke();
        g.strokeStyle = '#e2be6e';
        g.lineWidth = 3;
        g.stroke();
        g.fillStyle = '#f8f6f2';
        g.strokeStyle = '#221c18';
        g.lineWidth = 1.1;
        for (const [sx, sy] of [
          [166, -16],
          [148, -10],
          [130, -12],
        ]) {
          g.beginPath();
          g.moveTo(sx, sy);
          g.lineTo(sx + 5, sy + 5);
          g.lineTo(sx - 2, sy + 9);
          g.lineTo(sx + 4, sy + 15);
          g.lineTo(sx - 4, sy + 13);
          g.lineTo(sx, sy + 7);
          g.lineTo(sx - 4, sy + 3);
          g.closePath();
          g.fill();
          g.stroke();
        }
      }
      return c;
    };
    this.ferryHullBack = bakeBoat(false);
    this.ferryHullFront = bakeBoat(true);

    // 3. Shadow-Clan Boarding Skiff (180x70)
    const sk = document.createElement('canvas');
    sk.width = 180;
    sk.height = 70;
    const sg = sk.getContext('2d');
    if (sg) {
      sg.translate(90, 42);
      sg.fillStyle = '#1b1d28';
      sg.strokeStyle = '#090b10';
      sg.lineWidth = 2;
      sg.beginPath();
      sg.moveTo(-82, -14);
      sg.quadraticCurveTo(0, -4, 82, -14);
      sg.quadraticCurveTo(64, 16, 36, 20);
      sg.lineTo(-42, 20);
      sg.quadraticCurveTo(-68, 16, -82, -14);
      sg.closePath();
      sg.fill();
      sg.stroke();
      // Crimson Shadow-Clan stripe
      sg.strokeStyle = '#c42e48';
      sg.lineWidth = 3;
      sg.beginPath();
      sg.moveTo(-64, 0);
      sg.quadraticCurveTo(0, 6, 64, 0);
      sg.stroke();
    }
    this.skiffCanvas = sk;

    // 4. Storm Driftwood Log & Split Half
    const lg = document.createElement('canvas');
    lg.width = 130;
    lg.height = 44;
    const lgg = lg.getContext('2d');
    if (lgg) {
      const grad = lgg.createLinearGradient(0, 6, 0, 38);
      grad.addColorStop(0, '#785038');
      grad.addColorStop(0.5, '#4b3022');
      grad.addColorStop(1, '#241610');
      lgg.fillStyle = grad;
      lgg.strokeStyle = '#140c0a';
      lgg.lineWidth = 2;
      lgg.beginPath();
      lgg.roundRect(8, 10, 114, 24, 10);
      lgg.fill();
      lgg.stroke();
      // Moss cap + stub branch
      lgg.fillStyle = '#2d7660';
      lgg.beginPath();
      lgg.ellipse(48, 11, 24, 5.5, -0.05, 0, Math.PI * 2);
      lgg.fill();
      lgg.strokeStyle = '#c8ecff';
      lgg.lineWidth = 1.6;
      lgg.beginPath();
      lgg.moveTo(14, 34);
      lgg.lineTo(116, 34);
      lgg.stroke();
    }
    this.logCanvas = lg;

    const lh = document.createElement('canvas');
    lh.width = 68;
    lh.height = 44;
    const lhg = lh.getContext('2d');
    if (lhg) {
      lhg.drawImage(lg, 0, 0, 64, 44, 0, 0, 64, 44);
      lhg.fillStyle = '#e0be8e';
      lhg.fillRect(58, 12, 7, 20);
    }
    this.logHalfCanvas = lh;

    // 5. Sculpted Wet Moonlit Basalt River Boulder (140x96 — multi-faceted rocky crag + moss & foam!)
    const rk = document.createElement('canvas');
    rk.width = 140;
    rk.height = 96;
    const rkg = rk.getContext('2d');
    if (rkg) {
      const rg = rkg.createLinearGradient(18, 10, 122, 86);
      rg.addColorStop(0, '#5d7c9c');
      rg.addColorStop(0.45, '#2b4059');
      rg.addColorStop(1, '#101b2c');
      rkg.fillStyle = rg;
      rkg.strokeStyle = '#09111d';
      rkg.lineWidth = 2.2;
      rkg.beginPath();
      rkg.moveTo(10, 86);
      rkg.lineTo(22, 46);
      rkg.lineTo(44, 24);
      rkg.lineTo(68, 12);
      rkg.lineTo(94, 22);
      rkg.lineTo(116, 42);
      rkg.lineTo(130, 86);
      rkg.closePath();
      rkg.fill();
      rkg.stroke();
      // Multi-faceted basalt rock planes (lit eastern facet + shadowed western cleavage + fissures!)
      rkg.fillStyle = 'rgba(136, 186, 232, 0.24)';
      rkg.beginPath();
      rkg.moveTo(68, 13);
      rkg.lineTo(94, 23);
      rkg.lineTo(115, 43);
      rkg.lineTo(126, 84);
      rkg.lineTo(74, 84);
      rkg.lineTo(64, 48);
      rkg.closePath();
      rkg.fill();
      rkg.fillStyle = 'rgba(8, 15, 28, 0.36)';
      rkg.beginPath();
      rkg.moveTo(12, 84);
      rkg.lineTo(24, 47);
      rkg.lineTo(64, 48);
      rkg.lineTo(74, 84);
      rkg.closePath();
      rkg.fill();
      // Damp moss cushion & silver moonlight edge highlight
      rkg.fillStyle = '#24584e';
      rkg.beginPath();
      rkg.ellipse(54, 26, 16, 5.5, -0.25, 0, Math.PI * 2);
      rkg.fill();
      rkg.strokeStyle = 'rgba(208, 238, 255, 0.68)';
      rkg.lineWidth = 2.0;
      rkg.beginPath();
      rkg.moveTo(45, 24);
      rkg.lineTo(68, 13);
      rkg.lineTo(94, 23);
      rkg.lineTo(114, 42);
      rkg.stroke();
      rkg.fillStyle = 'rgba(232, 252, 255, 0.72)';
      rkg.beginPath();
      rkg.ellipse(70, 84, 58, 6.5, 0, 0, Math.PI * 2);
      rkg.fill();
    }
    this.rockCanvas = rk;

    // 6. THREE ULTRA-REALISTIC SPLIT-LAYER 3D RIVER DUCKING ARCHES (380x310 each, waterline = y 266!)
    //    BACK layer = submerged river piers/boulders/pilings behind boat (refracted in GPU water!)
    //    FRONT layer = sculpted low overhead deck/trunk/barrier above Kael & Mira's heads (y = 148..174)!
    const AW = 380;
    const AH = 310;
    const WL = 266; // Exact river waterline Y inside sprite!

    // Helper: realistic foaming whitewater collar wrapping around submerged river pilings/boulders
    const drawPierWaterFoam = (g: CanvasRenderingContext2D, cx: number, rx: number): void => {
      g.fillStyle = 'rgba(220, 248, 255, 0.42)';
      g.beginPath();
      g.ellipse(cx, WL + 1, rx * 1.18, 5.5, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(240, 253, 255, 0.78)';
      g.lineWidth = 1.8;
      g.beginPath();
      g.ellipse(cx, WL, rx * 1.02, 3.6, 0, 0, Math.PI * 2);
      g.stroke();
    };

    // -------------------------------------------------------------------------
    // 6A. MONUMENTAL WIDE MULTI-SPAN JAPANESE WOODEN RIVER BRIDGE (*Ōhashi*, 880x310!)
    //     Spans all the way across from Left Mossy Riverbank Island -> Twin Main Stone Piers -> Right Island!
    // -------------------------------------------------------------------------
    const BW = 880;
    const bMid = BW * 0.5;
    // Shared sweeping multi-span bridge deck profile Y(x): gently arched across the central navigation channel
    // and descending gracefully onto the mossy left & right river island embankments!
    const evalBridgeDeckTop = (x: number): number => {
      const u = (x - bMid) / (BW * 0.46); // -1 .. +1
      return 134 + Math.min(1, u * u) * 42;
    };

    const bBack = document.createElement('canvas');
    bBack.width = BW;
    bBack.height = AH;
    const bbg = bBack.getContext('2d');
    if (bbg) {
      // 1. LEFT & RIGHT MOSSY RIVERBANK APPROACH ISLANDS / STONE EMBANKMENTS anchoring BOTH ends of the bridge!
      for (const side of [-1, 1]) {
        const isLeft = side < 0;
        const ixStart = isLeft ? 0 : BW - 186;
        const ixEnd = isLeft ? 186 : BW;
        const crestX = isLeft ? 72 : BW - 72;

        // Tapered mossy earth & wet river-stone island mound rising smoothly out of the river!
        const islG = bbg.createLinearGradient(0, 174, 0, WL + 38);
        islG.addColorStop(0.0, '#2a4d4c');
        islG.addColorStop(0.28, '#17313d');
        islG.addColorStop(0.68, '#0e2032');
        islG.addColorStop(1.0, '#071222');
        bbg.fillStyle = islG;
        bbg.strokeStyle = '#0a1420';
        bbg.lineWidth = 2.0;
        bbg.beginPath();
        if (isLeft) {
          bbg.moveTo(0, WL + 40);
          bbg.lineTo(0, 176);
          bbg.quadraticCurveTo(68, 170, 118, 188);
          bbg.quadraticCurveTo(162, 212, 186, WL + 8);
          bbg.lineTo(186, WL + 40);
        } else {
          bbg.moveTo(BW, WL + 40);
          bbg.lineTo(BW, 176);
          bbg.quadraticCurveTo(BW - 68, 170, BW - 118, 188);
          bbg.quadraticCurveTo(BW - 162, 212, BW - 186, WL + 8);
          bbg.lineTo(BW - 186, WL + 40);
        }
        bbg.closePath();
        bbg.fill();
        bbg.stroke();

        // Chiseled stone retaining wall abutment where the wooden bridge meets the island ground!
        const abX = isLeft ? 116 : BW - 116;
        const abG = bbg.createLinearGradient(abX - 24, 178, abX + 24, WL + 10);
        abG.addColorStop(0, '#4a607a');
        abG.addColorStop(0.6, '#26364c');
        abG.addColorStop(1, '#101a2c');
        bbg.fillStyle = abG;
        bbg.strokeStyle = '#0c131e';
        bbg.lineWidth = 1.8;
        bbg.beginPath();
        bbg.moveTo(abX - 22, 178);
        bbg.lineTo(abX + 22, 178);
        bbg.lineTo(abX + 30, WL + 28);
        bbg.lineTo(abX - 30, WL + 28);
        bbg.closePath();
        bbg.fill();
        bbg.stroke();

        // Wild river sedge grasses, reeds & mangrove roots growing on the approach island banks!
        bbg.strokeStyle = '#2d6850';
        bbg.lineWidth = 2.0;
        bbg.lineCap = 'round';
        for (let g = 0; g < 11; g++) {
          const gx = isLeft ? 12 + g * 14 : BW - 12 - g * 14;
          const gy = 180 + Math.max(0, (g - 5) * 9);
          if (gy > WL - 6) continue;
          const lean = (g % 2 === 0 ? -1 : 1) * (4 + (g % 3) * 2.5);
          bbg.beginPath();
          bbg.moveTo(gx, gy + 12);
          bbg.quadraticCurveTo(gx + lean * 0.5, gy - 4, gx + lean, gy - 14 - (g % 3) * 5);
          bbg.stroke();
        }
        // Sculpted Japanese Stone Approach Lantern (*Tōrō*) glowing softly on each island bridgehead!
        const toroX = isLeft ? 48 : BW - 48;
        const toroY = 176;
        bbg.fillStyle = '#3c4e64';
        bbg.strokeStyle = '#0d1420';
        bbg.lineWidth = 1.5;
        bbg.fillRect(toroX - 7, toroY - 38, 14, 38);
        bbg.strokeRect(toroX - 7, toroY - 38, 14, 38);
        bbg.fillStyle = '#ffe596';
        bbg.fillRect(toroX - 5, toroY - 50, 10, 12);
        bbg.strokeRect(toroX - 5, toroY - 50, 10, 12);
        bbg.fillStyle = '#2a394e';
        bbg.beginPath();
        bbg.moveTo(toroX - 15, toroY - 49);
        bbg.quadraticCurveTo(toroX, toroY - 62, toroX + 15, toroY - 49);
        bbg.closePath();
        bbg.fill();
        bbg.stroke();

        // Waterline whitewater lapping against the approach island shoreline
        drawPierWaterFoam(bbg, (ixStart + ixEnd) * 0.5 + (isLeft ? 34 : -34), 56);
        void crestX;
      }

      // 2. FOUR HEAVY CHISELED STONE MASONRY & CEDAR TRESTLE BRIDGE PIERS across the full 880px span!
      //    Outer approach piers (x = 195, 685) + Main central navigation-channel piers (x = 296, 584)!
      const pierDefs: ReadonlyArray<{ x: number; isMain: boolean; side: number }> = [
        { x: 192, isMain: false, side: -1 },
        { x: 294, isMain: true, side: -1 },
        { x: 586, isMain: true, side: 1 },
        { x: 688, isMain: false, side: 1 },
      ];
      for (const pier of pierDefs) {
        const px = pier.x;
        const pwTop = pier.isMain ? 24 : 18;
        const pwBot = pier.isMain ? 34 : 26;
        const capY = pier.isMain ? 204 : 212;
        const deckY = evalBridgeDeckTop(px) + 12;

        // Submerged & emergent battered stone masonry footing (y = capY..306)
        const stG = bbg.createLinearGradient(px - pwBot, capY, px + pwBot, 306);
        stG.addColorStop(0.0, '#4a607a');
        stG.addColorStop(0.45, '#2b3b52');
        stG.addColorStop(0.75, '#19263a');
        stG.addColorStop(1.0, '#0c1626');
        bbg.fillStyle = stG;
        bbg.strokeStyle = '#0c131e';
        bbg.lineWidth = 2.0;
        bbg.beginPath();
        bbg.moveTo(px - pwTop, capY);
        bbg.lineTo(px + pwTop, capY);
        bbg.lineTo(px + pwBot, 306);
        bbg.lineTo(px - pwBot, 306);
        bbg.closePath();
        bbg.fill();
        bbg.stroke();

        // Chiseled stone masonry courses, waterline soak & emerald moss cap!
        bbg.save();
        bbg.clip();
        for (let row = 0; row < 5; row++) {
          const ry = capY + 2 + row * 18;
          bbg.strokeStyle = 'rgba(10, 16, 26, 0.72)';
          bbg.lineWidth = 1.4;
          bbg.beginPath();
          bbg.moveTo(px - 38, ry);
          bbg.lineTo(px + 38, ry);
          bbg.stroke();
          bbg.strokeStyle = 'rgba(182, 218, 250, 0.24)';
          bbg.lineWidth = 1.0;
          bbg.beginPath();
          bbg.moveTo(px - 36, ry + 1.5);
          bbg.lineTo(px + 36, ry + 1.5);
          bbg.stroke();
          const jointOff = (row % 2) * 13 - 16;
          for (let j = 0; j < 3; j++) {
            const jx = px + jointOff + j * 17;
            bbg.strokeStyle = 'rgba(10, 16, 26, 0.65)';
            bbg.beginPath();
            bbg.moveTo(jx, ry);
            bbg.lineTo(jx, ry + 18);
            bbg.stroke();
          }
        }
        bbg.fillStyle = 'rgba(8, 18, 34, 0.45)';
        bbg.fillRect(px - 38, WL - 14, 76, 18);
        bbg.fillStyle = '#2d624c';
        bbg.beginPath();
        bbg.ellipse(px, capY + 2, pwTop, 5.2, 0, 0, Math.PI * 2);
        bbg.fill();
        bbg.restore();

        // Heavy vertical weathered cedar bridge pilings & diagonal X-bracing rising to bridge deck!
        const postG = bbg.createLinearGradient(px - 14, deckY, px + 14, deckY);
        postG.addColorStop(0.0, '#2a1812');
        postG.addColorStop(0.42, '#5c3926');
        postG.addColorStop(0.75, '#3b2218');
        postG.addColorStop(1.0, '#1e100c');
        bbg.fillStyle = postG;
        bbg.strokeStyle = '#120907';
        bbg.lineWidth = 1.8;
        const pSpread = pier.isMain ? 13 : 9;
        for (const dx of [-pSpread, pSpread]) {
          bbg.fillRect(px + dx - 5, deckY, 10, capY - deckY + 4);
          bbg.strokeRect(px + dx - 5, deckY, 10, capY - deckY + 4);
        }
        bbg.strokeStyle = '#140b09';
        bbg.lineWidth = 7.0;
        bbg.beginPath();
        bbg.moveTo(px - pSpread, deckY + 8);
        bbg.lineTo(px + pSpread, capY - 4);
        bbg.moveTo(px + pSpread, deckY + 8);
        bbg.lineTo(px - pSpread, capY - 4);
        bbg.stroke();
        bbg.strokeStyle = '#4e2f20';
        bbg.lineWidth = 4.2;
        bbg.stroke();

        // Diagonal knee-brace supporting the central boat arch span!
        if (pier.isMain) {
          bbg.strokeStyle = '#140b09';
          bbg.lineWidth = 9.0;
          bbg.beginPath();
          bbg.moveTo(px - pier.side * 12, capY - 8);
          bbg.lineTo(px - pier.side * 56, evalBridgeDeckTop(px - pier.side * 56) + 20);
          bbg.stroke();
          bbg.strokeStyle = '#523222';
          bbg.lineWidth = 5.4;
          bbg.stroke();
        }

        bbg.fillStyle = '#222834';
        bbg.fillRect(px - pSpread - 6, capY - 12, (pSpread + 6) * 2, 5);
        drawPierWaterFoam(bbg, px, pier.isMain ? 30 : 24);
      }

      // 3. Far-side dimly lit vermilion bridge railing spanning the full 880px behind the overhead deck!
      bbg.strokeStyle = '#4c161e';
      bbg.lineWidth = 6.5;
      bbg.beginPath();
      for (let x = 36; x <= BW - 36; x += 20) {
        const y = evalBridgeDeckTop(x) - 34;
        if (x === 36) bbg.moveTo(x, y);
        else bbg.lineTo(x, y);
      }
      bbg.stroke();
      bbg.fillStyle = '#381218';
      for (let rx = 48; rx <= BW - 48; rx += 28) {
        const y = evalBridgeDeckTop(rx) - 34;
        bbg.fillRect(rx - 2, y, 4, 34);
      }
    }
    this.archBridgeBack = bBack;

    const bFront = document.createElement('canvas');
    bFront.width = BW;
    bFront.height = AH;
    const bfg = bFront.getContext('2d');
    if (bfg) {
      // 1. Sweeping 880px-Wide Multi-Span Arched Cedar Bridge Girder & Heavy Floor Timbers!
      //    Central navigation arch bottom sits cleanly at y = 166..170 so Kael & Mira duck underneath!
      const deckG = bfg.createLinearGradient(0, 132, 0, 204);
      deckG.addColorStop(0.0, '#82553a');
      deckG.addColorStop(0.45, '#583524');
      deckG.addColorStop(0.82, '#341d15');
      deckG.addColorStop(1.0, '#1c100c');
      bfg.fillStyle = deckG;
      bfg.strokeStyle = '#100806';
      bfg.lineWidth = 2.2;
      bfg.beginPath();
      for (let x = 22; x <= BW - 22; x += 16) {
        const y = evalBridgeDeckTop(x);
        if (x === 22) bfg.moveTo(x, y);
        else bfg.lineTo(x, y);
      }
      for (let x = BW - 22; x >= 22; x -= 16) {
        const y = evalBridgeDeckTop(x) + 27;
        bfg.lineTo(x, y);
      }
      bfg.closePath();
      bfg.fill();
      bfg.stroke();

      // Individual overlapping bridge deck plank seams & heavy iron strap brackets with gold bolts!
      for (let x = 36; x <= BW - 36; x += 22) {
        const yTop = evalBridgeDeckTop(x);
        bfg.strokeStyle = 'rgba(16, 8, 6, 0.62)';
        bfg.lineWidth = 1.4;
        bfg.beginPath();
        bfg.moveTo(x, yTop);
        bfg.lineTo(x, yTop + 26);
        bfg.stroke();
      }
      for (const ix of [116, 192, 294, 380, 440, 500, 586, 688, 764]) {
        const iy = evalBridgeDeckTop(ix) + 1;
        bfg.fillStyle = '#252c38';
        bfg.fillRect(ix - 4, iy, 8, 25);
        bfg.fillStyle = '#d4aa56';
        bfg.beginPath();
        bfg.arc(ix, iy + 6, 1.5, 0, Math.PI * 2);
        bfg.arc(ix, iy + 19, 1.5, 0, Math.PI * 2);
        bfg.fill();
      }

      // 2. Full-Span Ornate Vermilion-Lacquered Japanese Bridge Railing (*Kōran*) with Gleaming Gold *Giboshi* Finials!
      const mainPosts = [44, 116, 192, 294, 440, 586, 688, 764, 836];
      for (let x = 44; x <= BW - 44; x += 24) {
        const yBot = evalBridgeDeckTop(x) + 2;
        const isPost = mainPosts.some((mp) => Math.abs(mp - x) < 12);
        const pw = isPost ? 10 : 5;
        const ph = isPost ? 50 : 40;
        bfg.fillStyle = isPost ? '#9e2830' : '#7c1e26';
        bfg.strokeStyle = '#1a0a0c';
        bfg.lineWidth = 1.5;
        bfg.fillRect(x - pw * 0.5, yBot - ph, pw, ph);
        bfg.strokeRect(x - pw * 0.5, yBot - ph, pw, ph);
        if (isPost) {
          bfg.fillStyle = '#e8c160';
          bfg.beginPath();
          bfg.moveTo(x - 6, yBot - ph);
          bfg.quadraticCurveTo(x - 6, yBot - ph - 11, x, yBot - ph - 15);
          bfg.quadraticCurveTo(x + 6, yBot - ph - 11, x + 6, yBot - ph);
          bfg.closePath();
          bfg.fill();
          bfg.stroke();
          bfg.fillStyle = '#fff5cc';
          bfg.beginPath();
          bfg.arc(x - 1.5, yBot - ph - 8, 1.8, 0, Math.PI * 2);
          bfg.fill();
        }
      }

      // Continuous sweeping top vermilion *Kasagi* handrail & mid-rail following the full 880px curve!
      const railG = bfg.createLinearGradient(0, 92, 0, 148);
      railG.addColorStop(0.0, '#c83a44');
      railG.addColorStop(0.55, '#96222c');
      railG.addColorStop(1.0, '#5a1218');
      bfg.fillStyle = railG;
      bfg.strokeStyle = '#18090b';
      bfg.lineWidth = 1.8;
      // Upper sweeping rail
      bfg.beginPath();
      for (let x = 28; x <= BW - 28; x += 16) {
        const y = evalBridgeDeckTop(x) - 44;
        if (x === 28) bfg.moveTo(x, y);
        else bfg.lineTo(x, y);
      }
      for (let x = BW - 28; x >= 28; x -= 16) {
        bfg.lineTo(x, evalBridgeDeckTop(x) - 34);
      }
      bfg.closePath();
      bfg.fill();
      bfg.stroke();
      // Mid sweeping rail
      bfg.beginPath();
      for (let x = 34; x <= BW - 34; x += 16) {
        const y = evalBridgeDeckTop(x) - 22;
        if (x === 34) bfg.moveTo(x, y);
        else bfg.lineTo(x, y);
      }
      for (let x = BW - 34; x >= 34; x -= 16) {
        bfg.lineTo(x, evalBridgeDeckTop(x) - 16);
      }
      bfg.closePath();
      bfg.fill();
      bfg.stroke();

      // Crisp silver moonlight rim sheen along the ENTIRE 880px top bridge rail!
      bfg.strokeStyle = 'rgba(218, 244, 255, 0.62)';
      bfg.lineWidth = 1.8;
      bfg.beginPath();
      for (let x = 32; x <= BW - 32; x += 16) {
        const y = evalBridgeDeckTop(x) - 44;
        if (x === 32) bfg.moveTo(x, y);
        else bfg.lineTo(x, y);
      }
      bfg.stroke();

      // Damp river moss patches under the girders & drifting pink sakura petals resting on the railing!
      bfg.fillStyle = '#2d684e';
      for (const [mx, mr] of [
        [240, 14],
        [360, 16],
        [490, 15],
        [632, 13],
      ]) {
        bfg.beginPath();
        bfg.ellipse(mx, evalBridgeDeckTop(mx) + 26, mr, 4.2, 0, 0, Math.PI * 2);
        bfg.fill();
      }
      bfg.fillStyle = '#ffcee2';
      for (const px of [148, 268, 392, 476, 612, 738]) {
        bfg.beginPath();
        bfg.ellipse(px, evalBridgeDeckTop(px) - 44, 3.4, 1.8, 0.25, 0, Math.PI * 2);
        bfg.fill();
      }
    }
    this.archBridgeFront = bFront;

    // -------------------------------------------------------------------------
    // 6B. FALLEN ANCIENT SAKURA & KADOLANA MANGROVE ROCK ARCH
    // -------------------------------------------------------------------------
    const tBack = document.createElement('canvas');
    tBack.width = AW;
    tBack.height = AH;
    const tbg = tBack.getContext('2d');
    if (tbg) {
      // Twin wet mossy faceted river boulders rising out of the moonlit water!
      const drawRiverBoulder = (cx: number, w: number, h: number): void => {
        const topY = WL - h;
        const rg = tbg.createLinearGradient(cx - w * 0.5, topY, cx + w * 0.4, WL + 34);
        rg.addColorStop(0.0, '#46617e');
        rg.addColorStop(0.35, '#253952');
        rg.addColorStop(0.75, '#132236');
        rg.addColorStop(1.0, '#091220');
        tbg.fillStyle = rg;
        tbg.strokeStyle = '#0a121d';
        tbg.lineWidth = 2.0;
        tbg.beginPath();
        tbg.moveTo(cx - w * 0.52, WL + 36);
        tbg.lineTo(cx - w * 0.48, topY + h * 0.42);
        tbg.lineTo(cx - w * 0.22, topY + 6);
        tbg.lineTo(cx + w * 0.16, topY);
        tbg.lineTo(cx + w * 0.46, topY + h * 0.36);
        tbg.lineTo(cx + w * 0.54, WL + 36);
        tbg.closePath();
        tbg.fill();
        tbg.stroke();

        // Moonlit rock facet planes & emerald moss cap
        tbg.save();
        tbg.clip();
        tbg.fillStyle = 'rgba(176, 220, 255, 0.18)';
        tbg.beginPath();
        tbg.moveTo(cx + w * 0.16, topY);
        tbg.lineTo(cx + w * 0.46, topY + h * 0.36);
        tbg.lineTo(cx + w * 0.08, topY + h * 0.52);
        tbg.closePath();
        tbg.fill();
        tbg.fillStyle = 'rgba(7, 14, 26, 0.42)';
        tbg.beginPath();
        tbg.moveTo(cx - w * 0.22, topY + 6);
        tbg.lineTo(cx + w * 0.08, topY + h * 0.52);
        tbg.lineTo(cx - w * 0.48, topY + h * 0.65);
        tbg.closePath();
        tbg.fill();
        // Moss cushion along upper wet rock ridge
        tbg.fillStyle = '#255c47';
        tbg.beginPath();
        tbg.ellipse(cx - 2, topY + 8, w * 0.34, 8, -0.08, 0, Math.PI * 2);
        tbg.fill();
        tbg.restore();

        drawPierWaterFoam(tbg, cx, w * 0.48);
      };

      drawRiverBoulder(52, 86, 68);
      drawRiverBoulder(AW - 48, 78, 56);

      // Massive gnarled base trunk + tangled Kadolana mangrove prop roots gripping the left boulder into the water!
      tbg.lineCap = 'round';
      // Tangled prop roots plunging off boulder into river
      for (const [rx1, ry1, cx1, cy1, rx2, ry2, lw] of [
        [36, 206, 18, 232, 16, 286, 6.5],
        [48, 204, 38, 240, 34, 288, 7.5],
        [60, 202, 68, 236, 72, 286, 6.2],
        [72, 208, 86, 238, 92, 278, 4.8],
        // Right boulder anchored broken limb & roots
        [AW - 54, 198, AW - 70, 232, AW - 78, 284, 6.0],
        [AW - 40, 200, AW - 32, 238, AW - 28, 286, 7.0],
      ]) {
        tbg.strokeStyle = '#140c09';
        tbg.lineWidth = lw + 2.6;
        tbg.beginPath();
        tbg.moveTo(rx1, ry1);
        tbg.quadraticCurveTo(cx1, cy1, rx2, ry2);
        tbg.stroke();
        tbg.strokeStyle = '#4e3326';
        tbg.lineWidth = lw;
        tbg.stroke();
      }

      // Gnarled lower trunk curving up from left rock & broken upper bough resting onto right rock!
      const trunkBaseG = tbg.createLinearGradient(20, 150, 88, 215);
      trunkBaseG.addColorStop(0, '#5a3b2c');
      trunkBaseG.addColorStop(1, '#2a1812');
      tbg.fillStyle = trunkBaseG;
      tbg.strokeStyle = '#120a08';
      tbg.lineWidth = 2.2;
      // Left ascending trunk pillar
      tbg.beginPath();
      tbg.moveTo(22, 214);
      tbg.quadraticCurveTo(18, 164, 48, 146);
      tbg.lineTo(74, 166);
      tbg.quadraticCurveTo(60, 188, 74, 216);
      tbg.closePath();
      tbg.fill();
      tbg.stroke();
      // Right anchored limb descending onto right boulder
      tbg.beginPath();
      tbg.moveTo(AW - 68, 156);
      tbg.quadraticCurveTo(AW - 34, 174, AW - 24, 218);
      tbg.lineTo(AW - 56, 222);
      tbg.quadraticCurveTo(AW - 60, 190, AW - 84, 172);
      tbg.closePath();
      tbg.fill();
      tbg.stroke();
    }
    this.archTreeBack = tBack;

    const tFront = document.createElement('canvas');
    tFront.width = AW;
    tFront.height = AH;
    const tfg = tFront.getContext('2d');
    if (tfg) {
      // 1. Massive Sculptural Fallen Ancient Sakura Trunk arching cleanly across the river (y = 128..172!)
      const barkG = tfg.createLinearGradient(0, 118, 0, 174);
      barkG.addColorStop(0.0, '#6a4938');
      barkG.addColorStop(0.38, '#4a2f24');
      barkG.addColorStop(0.78, '#2b1a15');
      barkG.addColorStop(1.0, '#160d0b');
      tfg.fillStyle = barkG;
      tfg.strokeStyle = '#100807';
      tfg.lineWidth = 2.4;
      tfg.beginPath();
      tfg.moveTo(30, 158);
      tfg.bezierCurveTo(106, 122, 242, 120, AW - 28, 162);
      tfg.lineTo(AW - 42, 178);
      tfg.bezierCurveTo(246, 152, 116, 156, 52, 174);
      tfg.closePath();
      tfg.fill();
      tfg.stroke();

      // Deep realistic twisted bark furrows, knot swirls, and silver moonlight upper rim highlight!
      tfg.save();
      tfg.clip();
      tfg.strokeStyle = 'rgba(14, 7, 6, 0.62)';
      tfg.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        const yOff = 136 + i * 7;
        tfg.beginPath();
        tfg.moveTo(34, yOff + 18);
        tfg.bezierCurveTo(128, yOff - 10 + (i % 2) * 5, 250, yOff - 6, AW - 32, yOff + 22);
        tfg.stroke();
      }
      // Sculpted bark knot swirl
      tfg.strokeStyle = 'rgba(18, 10, 8, 0.72)';
      tfg.lineWidth = 1.8;
      tfg.beginPath();
      tfg.ellipse(158, 146, 12, 6.5, -0.14, 0, Math.PI * 2);
      tfg.stroke();
      tfg.beginPath();
      tfg.ellipse(244, 144, 10, 5.2, 0.12, 0, Math.PI * 2);
      tfg.stroke();
      // Moonlight rim highlight along top spine of the trunk
      tfg.strokeStyle = 'rgba(202, 232, 255, 0.44)';
      tfg.lineWidth = 2.4;
      tfg.beginPath();
      tfg.moveTo(38, 156);
      tfg.bezierCurveTo(114, 122, 242, 121, AW - 36, 160);
      tfg.stroke();
      tfg.restore();

      // Lush emerald moss cushions growing along the top curve of the damp trunk
      for (const [mx, my, rx, ry] of [
        [98, 136, 28, 6.5],
        [188, 129, 34, 7.2],
        [278, 138, 26, 6.0],
      ]) {
        tfg.fillStyle = '#255c47';
        tfg.beginPath();
        tfg.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
        tfg.fill();
        tfg.fillStyle = '#489872';
        tfg.beginPath();
        tfg.ellipse(mx - 3, my - 1.8, rx * 0.65, ry * 0.45, 0, 0, Math.PI * 2);
        tfg.fill();
      }

      // Living twisted upper sakura branches & delicate individual 5-petal moonlit Sakura blossoms (ZERO plain oval blobs!)
      const drawSakuraSprig = (sx: number, sy: number, ex: number, ey: number): void => {
        tfg.strokeStyle = '#2c1a15';
        tfg.lineWidth = 3.2;
        tfg.lineCap = 'round';
        tfg.beginPath();
        tfg.moveTo(sx, sy);
        tfg.quadraticCurveTo((sx + ex) * 0.5, Math.min(sy, ey) - 10, ex, ey);
        tfg.stroke();
        // Individual layered sakura flowerets clustered organically along the twig!
        for (let f = 0; f < 9; f++) {
          const u = 0.25 + (f / 8) * 0.78;
          const fx = lerp(sx, ex, u) + Math.sin(f * 2.7 + sx) * 14;
          const fy = lerp(sy, ey, u) - Math.sin(u * Math.PI) * 8 + Math.cos(f * 3.1) * 10;
          const fr = 4.2 + (f % 3) * 1.4;
          tfg.fillStyle = f % 3 === 0 ? '#ffe8f2' : f % 3 === 1 ? '#ffb8d6' : '#e082ab';
          for (let p = 0; p < 5; p++) {
            const ang = (p / 5) * Math.PI * 2 + f * 0.4;
            tfg.beginPath();
            tfg.ellipse(fx + Math.cos(ang) * fr * 0.55, fy + Math.sin(ang) * fr * 0.55, fr * 0.52, fr * 0.34, ang, 0, Math.PI * 2);
            tfg.fill();
          }
          tfg.fillStyle = '#fff5c8';
          tfg.beginPath();
          tfg.arc(fx, fy, 1.3, 0, Math.PI * 2);
          tfg.fill();
        }
      };
      drawSakuraSprig(82, 138, 42, 96);
      drawSakuraSprig(146, 130, 128, 86);
      drawSakuraSprig(236, 132, 268, 88);
      drawSakuraSprig(306, 148, 344, 106);
    }
    this.archTreeFront = tFront;

    // -------------------------------------------------------------------------
    // 6C. SHADOW-CLAN RIVER CHECKPOINT GATE (*Kurogane's Fortified River Barrier*)
    // -------------------------------------------------------------------------
    const gBack = document.createElement('canvas');
    gBack.width = AW;
    gBack.height = AH;
    const gbg = gBack.getContext('2d');
    if (gbg) {
      // Twin massive charred *Shou Sugi Ban* black-cedar watch pilings driven straight into the riverbed!
      for (const side of [-1, 1]) {
        const px = side < 0 ? 48 : AW - 48;
        // Submerged timber crib & stone base
        gbg.fillStyle = '#1b283a';
        gbg.strokeStyle = '#090f18';
        gbg.lineWidth = 1.8;
        gbg.beginPath();
        gbg.moveTo(px - 22, 242);
        gbg.lineTo(px + 22, 242);
        gbg.lineTo(px + 28, 306);
        gbg.lineTo(px - 28, 306);
        gbg.closePath();
        gbg.fill();
        gbg.stroke();

        // Main colossal dark cedar watchtower column (y = 78..304)
        const colG = gbg.createLinearGradient(px - 14, 78, px + 14, 78);
        colG.addColorStop(0.0, '#140f14');
        colG.addColorStop(0.38, '#36272a');
        colG.addColorStop(0.75, '#20161a');
        colG.addColorStop(1.0, '#0e0a0d');
        gbg.fillStyle = colG;
        gbg.strokeStyle = '#0a0709';
        gbg.lineWidth = 2.0;
        gbg.fillRect(px - 13, 80, 26, 224);
        gbg.strokeRect(px - 13, 80, 26, 224);

        // Side buttress support brace angled into the river crib
        gbg.strokeStyle = '#0b080a';
        gbg.lineWidth = 9.5;
        gbg.beginPath();
        gbg.moveTo(px + side * 12, 168);
        gbg.lineTo(px + side * 28, 254);
        gbg.stroke();
        gbg.strokeStyle = '#2c2024';
        gbg.lineWidth = 5.5;
        gbg.stroke();

        // Forged iron reinforcing bands, copper rivets & coiled hemp mooring ropes!
        for (const by of [118, 174, 224]) {
          gbg.fillStyle = '#252c38';
          gbg.fillRect(px - 15, by, 30, 8);
          gbg.strokeStyle = '#0c0e14';
          gbg.lineWidth = 1.2;
          gbg.strokeRect(px - 15, by, 30, 8);
          gbg.fillStyle = '#d4ab54';
          gbg.beginPath();
          gbg.arc(px - 8, by + 4, 1.5, 0, Math.PI * 2);
          gbg.arc(px, by + 4, 1.5, 0, Math.PI * 2);
          gbg.arc(px + 8, by + 4, 1.5, 0, Math.PI * 2);
          gbg.fill();
        }
        // Braided hemp rope wraps near waterline
        gbg.strokeStyle = '#b48d4e';
        gbg.lineWidth = 2.6;
        for (let r = 0; r < 3; r++) {
          gbg.beginPath();
          gbg.moveTo(px - 14, 240 + r * 3.5);
          gbg.lineTo(px + 14, 242 + r * 3.5);
          gbg.stroke();
        }

        drawPierWaterFoam(gbg, px, 26);
      }
    }
    this.archGateBack = gBack;

    const gFront = document.createElement('canvas');
    gFront.width = AW;
    gFront.height = AH;
    const gfg = gFront.getContext('2d');
    if (gfg) {
      // 1. Curved Tiled-Slate Japanese Watch Gate Roof (*Kasagi* Eaves, y = 44..94)
      const roofG = gfg.createLinearGradient(0, 44, 0, 96);
      roofG.addColorStop(0.0, '#2a3852');
      roofG.addColorStop(0.45, '#192234');
      roofG.addColorStop(1.0, '#0e131e');
      gfg.fillStyle = roofG;
      gfg.strokeStyle = '#090c14';
      gfg.lineWidth = 2.2;
      gfg.beginPath();
      gfg.moveTo(6, 74);
      gfg.quadraticCurveTo(AW * 0.5, 92, AW - 6, 74);
      gfg.lineTo(AW - 18, 94);
      gfg.quadraticCurveTo(AW * 0.5, 108, 18, 94);
      gfg.closePath();
      gfg.fill();
      gfg.stroke();

      // Upper pitched tiled roof ridge
      gfg.beginPath();
      gfg.moveTo(22, 74);
      gfg.lineTo(54, 48);
      gfg.quadraticCurveTo(AW * 0.5, 56, AW - 54, 48);
      gfg.lineTo(AW - 22, 74);
      gfg.quadraticCurveTo(AW * 0.5, 86, 22, 74);
      gfg.closePath();
      gfg.fill();
      gfg.stroke();

      // Sculpted roof tile ridges + silver moonlight sheen + gleaming gold corner finial ornaments!
      gfg.strokeStyle = 'rgba(180, 218, 255, 0.28)';
      gfg.lineWidth = 1.2;
      for (let tx = 48; tx <= AW - 48; tx += 16) {
        gfg.beginPath();
        gfg.moveTo(tx, 52);
        gfg.lineTo(tx + (tx < AW * 0.5 ? -8 : 8), 84);
        gfg.stroke();
      }
      gfg.strokeStyle = 'rgba(218, 242, 255, 0.65)';
      gfg.lineWidth = 2.0;
      gfg.beginPath();
      gfg.moveTo(54, 48);
      gfg.quadraticCurveTo(AW * 0.5, 56, AW - 54, 48);
      gfg.stroke();
      gfg.fillStyle = '#e8c160';
      for (const gx of [52, AW - 52]) {
        gfg.beginPath();
        gfg.arc(gx, 46, 4.5, 0, Math.PI * 2);
        gfg.fill();
        gfg.stroke();
      }

      // 2. Crimson Lacquered Upper Tie-Beam + Twin Vertical Strut Brackets
      gfg.fillStyle = '#7e1a24';
      gfg.strokeStyle = '#14080a';
      gfg.lineWidth = 1.8;
      gfg.fillRect(32, 98, AW - 64, 14);
      gfg.strokeRect(32, 98, AW - 64, 14);
      for (const sx of [96, AW - 96]) {
        gfg.fillStyle = '#2c1e22';
        gfg.fillRect(sx - 6, 112, 12, 32);
        gfg.strokeRect(sx - 6, 112, 12, 32);
      }

      // 3. HEAVY IRON-REINFORCED LOW RIVER-BARRIER BEAM (*Nuki* Boom at y = 142..172!)
      const bmG = gfg.createLinearGradient(0, 142, 0, 174);
      bmG.addColorStop(0.0, '#4a322c');
      bmG.addColorStop(0.45, '#2c1c1a');
      bmG.addColorStop(1.0, '#140c0c');
      gfg.fillStyle = bmG;
      gfg.strokeStyle = '#0a0607';
      gfg.lineWidth = 2.2;
      gfg.fillRect(24, 142, AW - 48, 28);
      gfg.strokeRect(24, 142, AW - 48, 28);

      // Iron end-brackets, crossed hemp rope lashings & forged iron warning spikes along lower edge!
      for (const bx of [48, AW - 48]) {
        gfg.strokeStyle = '#c89e56';
        gfg.lineWidth = 3.2;
        gfg.beginPath();
        gfg.moveTo(bx - 14, 140);
        gfg.lineTo(bx + 14, 172);
        gfg.moveTo(bx + 14, 140);
        gfg.lineTo(bx - 14, 172);
        gfg.stroke();
      }
      // Subtle iron spike studs underneath barrier boom
      gfg.fillStyle = '#6e7e92';
      gfg.strokeStyle = '#12161e';
      gfg.lineWidth = 1.2;
      for (let spx = 84; spx <= AW - 84; spx += 34) {
        if (Math.abs(spx - AW * 0.5) < 28) continue;
        gfg.beginPath();
        gfg.moveTo(spx - 3.5, 170);
        gfg.lineTo(spx, 178);
        gfg.lineTo(spx + 3.5, 170);
        gfg.closePath();
        gfg.fill();
        gfg.stroke();
      }

      // 4. Center Ornate Kurogane Shadow-Clan Lacquered Plaque (*Gakuzuka*) with Gold Crescent Mon!
      gfg.fillStyle = '#161118';
      gfg.strokeStyle = '#d8ae54';
      gfg.lineWidth = 2.2;
      gfg.beginPath();
      gfg.roundRect(AW * 0.5 - 22, 102, 44, 52, 5);
      gfg.fill();
      gfg.stroke();
      // Crimson inner field & gold clan emblem
      gfg.fillStyle = '#7e1824';
      gfg.fillRect(AW * 0.5 - 16, 108, 32, 40);
      gfg.strokeStyle = '#f2cc6c';
      gfg.lineWidth = 2.4;
      gfg.beginPath();
      gfg.arc(AW * 0.5, 128, 10, 0.45, Math.PI * 1.65);
      gfg.stroke();
      gfg.fillStyle = '#f2cc6c';
      gfg.beginPath();
      gfg.arc(AW * 0.5 + 3, 128, 3, 0, Math.PI * 2);
      gfg.fill();
    }
    this.archGateFront = gFront;

    // 7. Monumental Floating Vermilion Water Torii Gate (260x310)
    const tr = document.createElement('canvas');
    tr.width = 260;
    tr.height = 310;
    const trg = tr.getContext('2d');
    if (trg) {
      // Twin vermilion pillars rising from river
      trg.fillStyle = '#b42c38';
      trg.strokeStyle = '#1c0c12';
      trg.lineWidth = 2.2;
      trg.fillRect(46, 56, 22, 246);
      trg.strokeRect(46, 56, 22, 246);
      trg.fillRect(192, 56, 22, 246);
      trg.strokeRect(192, 56, 22, 246);
      // Lower tie beam (Nuki)
      trg.fillRect(26, 94, 208, 16);
      trg.strokeRect(26, 94, 208, 16);
      // Curved upper Kasagi roof beam with black slate cap
      trg.beginPath();
      trg.moveTo(8, 54);
      trg.quadraticCurveTo(130, 74, 252, 54);
      trg.lineTo(244, 72);
      trg.quadraticCurveTo(130, 88, 16, 72);
      trg.closePath();
      trg.fill();
      trg.stroke();
      trg.fillStyle = '#1b1d28';
      trg.beginPath();
      trg.moveTo(4, 46);
      trg.quadraticCurveTo(130, 66, 256, 46);
      trg.lineTo(252, 56);
      trg.quadraticCurveTo(130, 74, 8, 56);
      trg.closePath();
      trg.fill();
      // Center golden shrine plaque
      trg.fillStyle = '#20161c';
      trg.fillRect(118, 68, 24, 34);
      trg.strokeStyle = '#f2cc6c';
      trg.lineWidth = 2;
      trg.strokeRect(118, 68, 24, 34);
      // Hanging warm paper lanterns on left & right eaves
      trg.fillStyle = '#fff0b8';
      trg.strokeStyle = '#241410';
      trg.lineWidth = 1.6;
      for (const lx of [56, 204]) {
        trg.beginPath();
        trg.ellipse(lx, 118, 8, 12, 0, 0, Math.PI * 2);
        trg.fill();
        trg.stroke();
      }
    }
    this.waterToriiCanvas = tr;

    // 8. Floating Tōrō Nagashi Paper River Lantern (44x48)
    const lf = document.createElement('canvas');
    lf.width = 44;
    lf.height = 48;
    const lfg = lf.getContext('2d');
    if (lfg) {
      lfg.fillStyle = '#4e3222';
      lfg.fillRect(8, 36, 28, 7);
      const lg2 = lfg.createLinearGradient(12, 12, 32, 36);
      lg2.addColorStop(0, '#fff6cc');
      lg2.addColorStop(1, '#ffba5a');
      lfg.fillStyle = lg2;
      lfg.strokeStyle = '#3c2418';
      lfg.lineWidth = 1.5;
      lfg.fillRect(12, 12, 20, 24);
      lfg.strokeRect(12, 12, 20, 24);
    }
    this.lanternFloatCanvas = lf;

    // 9. Sakura Village Lantern Harbor Dock (520x290)
    const hb = document.createElement('canvas');
    hb.width = 520;
    hb.height = 290;
    const hbg = hb.getContext('2d');
    if (hbg) {
      // Wooden harbor pilings into the river
      hbg.fillStyle = '#3c251c';
      hbg.strokeStyle = '#140c0a';
      hbg.lineWidth = 2;
      for (const px of [34, 134, 234, 344, 454]) {
        hbg.fillRect(px, 198, 16, 88);
        hbg.strokeRect(px, 198, 16, 88);
      }
      // Broad timber harbor pier deck
      hbg.fillStyle = '#6c4632';
      hbg.fillRect(14, 184, 496, 18);
      hbg.strokeRect(14, 184, 496, 18);
      hbg.fillStyle = '#b48258';
      hbg.fillRect(14, 184, 496, 5);
      // Welcome Village Harbor Gatehouse Silhouette with glowing warm Shoji windows
      hbg.fillStyle = '#2d1c1b';
      hbg.fillRect(280, 74, 184, 110);
      hbg.strokeRect(280, 74, 184, 110);
      hbg.fillStyle = '#ffda86';
      hbg.fillRect(306, 102, 46, 48);
      hbg.fillRect(388, 102, 46, 48);
      // Curved tiled Japanese harbor roof
      hbg.fillStyle = '#1f283c';
      hbg.beginPath();
      hbg.moveTo(248, 78);
      hbg.quadraticCurveTo(372, 28, 496, 78);
      hbg.lineTo(482, 86);
      hbg.quadraticCurveTo(372, 52, 262, 86);
      hbg.closePath();
      hbg.fill();
      hbg.stroke();
      // Hanging harbor welcome lantern posts
      for (const lx of [98, 298]) {
        hbg.fillStyle = '#38221a';
        hbg.fillRect(lx, 62, 8, 122);
        hbg.fillRect(lx - 14, 62, 36, 5);
        hbg.fillStyle = '#fff0b8';
        hbg.beginPath();
        hbg.ellipse(lx + 16, 84, 9, 13, 0, 0, Math.PI * 2);
        hbg.fill();
        hbg.stroke();
      }
    }
    this.harborCanvas = hb;
    this.bakeMoonlitMountainVista();
  }

  /**
   * Pre-bakes the Makoto Shinkai / Studio Ghibli style Moonlit River Sky, Luminous Full Moon
   * & 3 Seamless Scrolling Parallax Mountain Ranges ONCE offscreen -> 0.1ms GPU per frame (60 FPS)!
   * Zero blocky fillRect strips, zero hard circular rings — 100% painterly faceted alpine cliffs,
   * organic glacial snow gullies, multi-tiered Japanese cedar forests & soft atmospheric mist!
   */
  private bakeMoonlitMountainVista(): void {
    if (typeof document === 'undefined') return;
    let seed = 918273;
    const rng = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    // 0. Soft Pre-Baked Radial Full-Moon Corona Glow Sprite (zero sharp ring!)
    const mglow = document.createElement('canvas');
    mglow.width = 256;
    mglow.height = 256;
    const mgg = mglow.getContext('2d');
    if (mgg) {
      const rad = mgg.createRadialGradient(128, 128, 16, 128, 128, 126);
      rad.addColorStop(0.0, 'rgba(240, 249, 255, 0.72)');
      rad.addColorStop(0.26, 'rgba(186, 222, 255, 0.36)');
      rad.addColorStop(0.58, 'rgba(112, 168, 236, 0.12)');
      rad.addColorStop(1.0, 'rgba(30, 68, 132, 0)');
      mgg.fillStyle = rad;
      mgg.fillRect(0, 0, 256, 256);
    }
    this.moonGlowCanvas = mglow;

    // -------------------------------------------------------------------------
    // 1. STARRY MIDNIGHT SKY + REALISTIC FULL MOON + PAINTERLY CLOUDS (1280x500)
    // -------------------------------------------------------------------------
    const sky = document.createElement('canvas');
    sky.width = 1280;
    sky.height = 500;
    const sg = sky.getContext('2d');
    if (sg) {
      const bg = sg.createLinearGradient(0, 0, 0, 500);
      bg.addColorStop(0.0, '#030816');
      bg.addColorStop(0.22, '#07132c');
      bg.addColorStop(0.52, '#10244a');
      bg.addColorStop(0.80, '#1d3c70');
      bg.addColorStop(1.0, '#305c94');
      sg.fillStyle = bg;
      sg.fillRect(0, 0, 1280, 500);

      // Soft organic multi-puff Milky Way stardust nebula (no hard straight band edges!)
      for (let m = 0; m < 16; m++) {
        const u = m / 15;
        const nx = 60 + u * 860 + (rng() - 0.5) * 90;
        const ny = 245 - u * 180 + (rng() - 0.5) * 48;
        const nr = 95 + rng() * 115;
        const nb = sg.createRadialGradient(nx, ny, 4, nx, ny, nr);
        nb.addColorStop(0.0, 'rgba(154, 198, 252, 0.065)');
        nb.addColorStop(0.55, 'rgba(104, 148, 218, 0.025)');
        nb.addColorStop(1.0, 'rgba(36, 72, 138, 0)');
        sg.fillStyle = nb;
        sg.beginPath();
        sg.arc(nx, ny, nr, 0, Math.PI * 2);
        sg.fill();
      }

      // 210 Crisp Starry Night Stars (varied sizes, gentle clusters, diamond glints)
      for (let i = 0; i < 210; i++) {
        const sx = rng() * 1280;
        const sy = rng() * 320;
        const sr = 0.55 + Math.pow(rng(), 2.2) * 1.75;
        const sa = 0.22 + rng() * 0.74;
        sg.fillStyle =
          i % 8 === 0
            ? `rgba(255, 236, 196, ${sa.toFixed(2)})`
            : i % 3 === 0
              ? `rgba(188, 224, 255, ${sa.toFixed(2)})`
              : `rgba(244, 250, 255, ${sa.toFixed(2)})`;
        sg.beginPath();
        sg.arc(sx, sy, sr, 0, Math.PI * 2);
        sg.fill();
        if (sr > 1.55) {
          sg.strokeStyle = `rgba(224, 242, 255, ${(sa * 0.45).toFixed(2)})`;
          sg.lineWidth = 0.75;
          sg.beginPath();
          sg.moveTo(sx - sr * 3.6, sy);
          sg.lineTo(sx + sr * 3.6, sy);
          sg.moveTo(sx, sy - sr * 3.6);
          sg.lineTo(sx, sy + sr * 3.6);
          sg.stroke();
        }
      }

      // RADIANT CINEMATIC FULL MOON (cx = 940, cy = 146, r = 58)
      const mx = 940;
      const my = 146;
      const mr = 58;
      // Wide silky atmospheric scatter halo (smooth exponential fade -> zero ring!)
      const outerHalo = sg.createRadialGradient(mx, my, mr * 0.7, mx, my, mr * 6.0);
      outerHalo.addColorStop(0.0, 'rgba(232, 246, 255, 0.42)');
      outerHalo.addColorStop(0.18, 'rgba(162, 212, 255, 0.22)');
      outerHalo.addColorStop(0.45, 'rgba(104, 162, 234, 0.085)');
      outerHalo.addColorStop(0.76, 'rgba(54, 102, 178, 0.025)');
      outerHalo.addColorStop(1.0, 'rgba(24, 58, 118, 0)');
      sg.fillStyle = outerHalo;
      sg.fillRect(mx - mr * 6.0, 0, mr * 12.0, 500);

      // Luminous Pearl-Ivory Full Moon Disc with Organic Textured Lunar Maria!
      sg.save();
      sg.beginPath();
      sg.arc(mx, my, mr, 0, Math.PI * 2);
      sg.clip();
      const moonDisc = sg.createRadialGradient(mx - 14, my - 16, 6, mx, my, mr * 1.12);
      moonDisc.addColorStop(0.0, '#ffffff');
      moonDisc.addColorStop(0.55, '#f2f8ff');
      moonDisc.addColorStop(0.84, '#d4e6fc');
      moonDisc.addColorStop(1.0, '#aacbf4');
      sg.fillStyle = moonDisc;
      sg.fillRect(mx - mr, my - mr, mr * 2, mr * 2);

      // Soft multi-layered organic lunar maria clouds & micro-craters (no cartoon oval stamps!)
      for (let c = 0; c < 42; c++) {
        const ang = rng() * Math.PI * 2;
        const dist = Math.sqrt(rng()) * mr * 0.78;
        const cx = mx + Math.cos(ang) * dist;
        const cy = my + Math.sin(ang) * dist;
        const cr = 5 + rng() * 17;
        const mrg = sg.createRadialGradient(cx, cy, 1, cx, cy, cr);
        mrg.addColorStop(0.0, `rgba(132, 162, 204, ${(0.06 + rng() * 0.09).toFixed(3)})`);
        mrg.addColorStop(0.65, `rgba(148, 178, 218, ${(0.03 + rng() * 0.04).toFixed(3)})`);
        mrg.addColorStop(1.0, 'rgba(170, 200, 236, 0)');
        sg.fillStyle = mrg;
        sg.beginPath();
        sg.arc(cx, cy, cr, 0, Math.PI * 2);
        sg.fill();
      }
      // Subtle crisp silver limb illumination
      sg.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      sg.lineWidth = 2.2;
      sg.beginPath();
      sg.arc(mx, my, mr - 1, 0, Math.PI * 2);
      sg.stroke();
      sg.restore();

      // Painterly backlit wispy night clouds drifting softly across the sky & moon edge!
      const drawWispyCloud = (cx: number, cy: number, span: number, thick: number, alpha: number): void => {
        for (let p = 0; p < 7; p++) {
          const frac = (p / 6) * 2 - 1;
          const px = cx + frac * span * 0.45 + (rng() - 0.5) * 18;
          const py = cy + Math.abs(frac) * thick * 0.35 + (rng() - 0.5) * 6;
          const pr = (1 - Math.abs(frac) * 0.42) * thick * 1.45;
          const cg = sg.createRadialGradient(px, py - pr * 0.25, pr * 0.1, px, py, pr * 2.2);
          cg.addColorStop(0.0, `rgba(218, 238, 255, ${(alpha * 0.72).toFixed(3)})`);
          cg.addColorStop(0.45, `rgba(128, 174, 232, ${(alpha * 0.30).toFixed(3)})`);
          cg.addColorStop(1.0, 'rgba(32, 64, 118, 0)');
          sg.save();
          sg.translate(px, py);
          sg.scale(2.3, 0.58);
          sg.fillStyle = cg;
          sg.beginPath();
          sg.arc(0, 0, pr * 2.2, 0, Math.PI * 2);
          sg.fill();
          sg.restore();
        }
      };
      drawWispyCloud(210, 152, 230, 16, 0.18);
      drawWispyCloud(590, 114, 260, 17, 0.15);
      drawWispyCloud(895, 198, 240, 15, 0.28);
      drawWispyCloud(1145, 158, 200, 15, 0.22);
    }
    this.voyageSkyCanvas = sky;

    // -------------------------------------------------------------------------
    // 2. LAYER 1: PAINTERLY FACETED SNOW-CAPPED ALPINE PEAKS (Seamless 1920x315)
    //    True diagonal ridge-line planes + organic glacial snow couloirs (ZERO vertical blocks!)
    // -------------------------------------------------------------------------
    const far = document.createElement('canvas');
    far.width = 1920;
    far.height = 315;
    const fg = far.getContext('2d');
    if (fg) {
      const W = 1920;
      const H = 315;

      // Paint 5 overlapping hand-sculpted Japanese Alpine Peak massifs (wrapped seamlessly across W!)
      const peaks: Array<{
        cx: number;
        halfW: number;
        h: number;
        crag: number;
        snowLine: number;
        isFuji?: boolean;
      }> = [
          { cx: 180, halfW: 340, h: 178, crag: 0.22, snowLine: 0.56 },
          { cx: 640, halfW: 450, h: 258, crag: 0.08, snowLine: 0.42, isFuji: true }, // Majestic Sacred Peak!
          { cx: 1090, halfW: 360, h: 192, crag: 0.28, snowLine: 0.52 },
          { cx: 1470, halfW: 410, h: 234, crag: 0.24, snowLine: 0.46 },
          { cx: 1810, halfW: 320, h: 168, crag: 0.20, snowLine: 0.58 },
        ];

      const drawAlpineMassif = (
        offsetX: number,
        pk: { cx: number; halfW: number; h: number; crag: number; snowLine: number; isFuji?: boolean },
      ): void => {
        const cx = pk.cx + offsetX;
        const topY = H - pk.h;
        const lx = cx - pk.halfW;
        const rx = cx + pk.halfW;

        // Build organic rocky ridge silhouette points from left foot -> jagged summit -> right foot
        const leftPts: Array<[number, number]> = [];
        const rightPts: Array<[number, number]> = [];
        const steps = 14;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps; // 0 = foot, 1 = summit
          const curve = pk.isFuji ? Math.pow(u, 1.48) : Math.pow(u, 1.18);
          const jagL =
            u > 0.08 && u < 0.96
              ? Math.sin(u * 19 + pk.cx * 0.03) * pk.h * pk.crag * 0.22 * (1 - u * 0.4) +
              Math.cos(u * 31 + pk.cx * 0.07) * pk.h * pk.crag * 0.11
              : 0;
          const jagR =
            u > 0.08 && u < 0.96
              ? Math.sin(u * 23 + pk.cx * 0.05) * pk.h * pk.crag * 0.20 * (1 - u * 0.4) +
              Math.cos(u * 37 + pk.cx * 0.02) * pk.h * pk.crag * 0.10
              : 0;
          const xL = pk.isFuji && i === steps ? cx - 22 : lerp(lx, cx, u);
          const xR = pk.isFuji && i === steps ? cx + 22 : lerp(rx, cx, u);
          leftPts.push([xL, H - curve * pk.h + jagL]);
          rightPts.push([xR, H - curve * pk.h + jagR]);
        }

        // Central spine zig-zagging smoothly down from summit to valley separating lit vs shadowed mountain face!
        const spinePts: Array<[number, number]> = [];
        for (let s = 0; s <= 8; s++) {
          const v = s / 8;
          const sx = cx + Math.sin(v * 5.2 + pk.cx * 0.02) * pk.halfW * 0.14 * v - v * pk.halfW * 0.08;
          const sy = lerp(topY + 2, H, v);
          spinePts.push([sx, sy]);
        }

        // A. Full Mountain Mass Silhouette (deep sapphire-indigo shadow side!)
        const shGrad = fg.createLinearGradient(cx - pk.halfW * 0.6, topY, cx, H);
        shGrad.addColorStop(0.0, '#223e70');
        shGrad.addColorStop(0.45, '#162b54');
        shGrad.addColorStop(1.0, '#0e1e3e');
        fg.fillStyle = shGrad;
        fg.beginPath();
        fg.moveTo(lx, H);
        for (const [x, y] of leftPts) fg.lineTo(x, y);
        for (let i = rightPts.length - 1; i >= 0; i--) fg.lineTo(rightPts[i][0], rightPts[i][1]);
        fg.lineTo(rx, H);
        fg.closePath();
        fg.fill();

        // B. Moonlit Eastern Face Plane (smooth continuous polygon right of central spine — faces the Full Moon!)
        fg.save();
        fg.clip();
        const litGrad = fg.createLinearGradient(cx + pk.halfW * 0.35, topY, cx - 20, H);
        litGrad.addColorStop(0.0, '#4472b2');
        litGrad.addColorStop(0.38, '#2b4f88');
        litGrad.addColorStop(0.82, '#1a3464');
        litGrad.addColorStop(1.0, '#12264d');
        fg.fillStyle = litGrad;
        fg.beginPath();
        for (const [sx, sy] of spinePts) {
          if (sy === spinePts[0][1]) fg.moveTo(sx, sy);
          else fg.lineTo(sx, sy);
        }
        fg.lineTo(rx + 20, H);
        for (let i = 0; i < rightPts.length; i++) fg.lineTo(rightPts[i][0], rightPts[i][1]);
        fg.closePath();
        fg.fill();

        // Secondary diagonal sub-ridge shadow folds & rocky granite buttresses (painterly depth!)
        for (let r = 0; r < 3; r++) {
          const rf = 0.25 + r * 0.24;
          const rStartX = lerp(cx, rx, rf * 0.45);
          const rStartY = lerp(topY + 18, H - 40, rf * 0.45);
          fg.fillStyle = r % 2 === 0 ? 'rgba(9, 18, 40, 0.24)' : 'rgba(182, 220, 255, 0.10)';
          fg.beginPath();
          fg.moveTo(rStartX, rStartY);
          fg.lineTo(rStartX + pk.halfW * (0.28 + r * 0.1), H);
          fg.lineTo(rStartX - pk.halfW * 0.12, H);
          fg.closePath();
          fg.fill();
        }

        // C. Flowing Organic Snow-Cap Polygon with Jagged Glacial Gullies (*Couloirs* — zero rectangular bars!)
        const snowYBase = topY + pk.h * (1 - pk.snowLine);
        const snowGrad = fg.createLinearGradient(cx + 30, topY, cx - 20, snowYBase + 24);
        snowGrad.addColorStop(0.0, 'rgba(232, 245, 255, 0.88)');
        snowGrad.addColorStop(0.55, 'rgba(176, 214, 250, 0.56)');
        snowGrad.addColorStop(1.0, 'rgba(96, 146, 212, 0.04)');
        fg.fillStyle = snowGrad;
        fg.beginPath();
        fg.moveTo(cx - pk.halfW * 0.72, snowYBase + 22);
        // Trace jagged snow gullies sweeping organically across the mountain face!
        const gullyCount = 9;
        for (let gIdx = 0; gIdx <= gullyCount; gIdx++) {
          const gu = gIdx / gullyCount;
          const gx = lerp(cx - pk.halfW * 0.64, cx + pk.halfW * 0.68, gu);
          const tongue =
            (gIdx % 2 === 0 ? 1 : -1) * (14 + Math.sin(gIdx * 2.7 + pk.cx) * 10) +
            Math.abs(gu - 0.5) * 26;
          fg.lineTo(gx, snowYBase + tongue);
        }
        fg.lineTo(cx + pk.halfW * 0.72, topY - 12);
        fg.lineTo(cx - pk.halfW * 0.72, topY - 12);
        fg.closePath();
        fg.fill();

        // Dark shadowed snow-cap glaze on the western (left-of-spine) side so lighting stays 3D!
        fg.fillStyle = 'rgba(18, 38, 78, 0.44)';
        fg.beginPath();
        fg.moveTo(lx - 10, topY - 10);
        for (const [sx, sy] of spinePts) fg.lineTo(sx, sy);
        fg.lineTo(lx - 10, H);
        fg.closePath();
        fg.fill();
        fg.restore();

        // Crisp delicate silver moonlight rim-light ONLY along the moon-facing eastern crest!
        fg.strokeStyle = 'rgba(222, 242, 255, 0.52)';
        fg.lineWidth = 1.6;
        fg.beginPath();
        for (let i = rightPts.length - 1; i >= 0; i--) {
          const [x, y] = rightPts[i];
          if (i === rightPts.length - 1) fg.moveTo(x, y);
          else fg.lineTo(x, y);
        }
        fg.stroke();
      };

      for (const pk of peaks) {
        drawAlpineMassif(0, pk);
        if (pk.cx - pk.halfW < 0) drawAlpineMassif(W, pk);
        if (pk.cx + pk.halfW > W) drawAlpineMassif(-W, pk);
      }

      // Soft multi-layered glowing silver valley mist wrapping the entire alpine foothills!
      const farMist = fg.createLinearGradient(0, H - 115, 0, H);
      farMist.addColorStop(0.0, 'rgba(154, 204, 248, 0)');
      farMist.addColorStop(0.55, 'rgba(146, 198, 246, 0.24)');
      farMist.addColorStop(1.0, 'rgba(84, 138, 204, 0.36)');
      fg.fillStyle = farMist;
      fg.fillRect(0, H - 115, W, 115);
    }
    this.farMountainsCanvas = far;

    // -------------------------------------------------------------------------
    // 3. LAYER 2: CLEAN MAKOTO SHINKAI LAYERED MISTY MOUNTAIN RIDGES + HILLSIDE PAGODA (1800x240)
    //    Sweeping smooth mountain silhouettes with moonlight facets, misty valleys & warm shrine lights!
    // -------------------------------------------------------------------------
    const mid = document.createElement('canvas');
    mid.width = 1800;
    mid.height = 240;
    const mg = mid.getContext('2d');
    if (mg) {
      const W = 1800;
      const H = 240;
      const evalBackMidH = (x: number): number => {
        const t = (x / W) * Math.PI * 2;
        return (
          126 +
          Math.sin(t * 2 + 0.5) * 46 +
          Math.cos(t * 5 - 0.9) * 22 +
          Math.sin(t * 11 + 0.4) * 6 +
          Math.cos(t * 23) * 2.4
        );
      };
      const evalFrontMidH = (x: number): number => {
        const t = (x / W) * Math.PI * 2;
        return (
          78 +
          Math.sin(t * 3 + 2.1) * 32 +
          Math.cos(t * 7 + 0.4) * 15 +
          Math.sin(t * 15 + 1.1) * 4.5 +
          Math.cos(t * 29) * 2.0
        );
      };

      // Museum-grade detailed dark Japanese Cryptomeria Cedar (*Sugi*) silhouette painter:
      // 7-10 asymmetrical feathered bough tiers with serrated needle-tuft tips & silver moonlight rim (zero blunt cones!)
      const paintDetailedCedar = (
        ctx2: CanvasRenderingContext2D,
        tx: number,
        baseY: number,
        h: number,
        w: number,
        col: string,
        rimCol: string | null,
        lean: number,
      ): void => {
        const topX = tx + lean * h;
        const topY = baseY - h;

        // Tapered central trunk
        ctx2.strokeStyle = col;
        ctx2.lineWidth = Math.max(1.4, w * 0.14);
        ctx2.lineCap = 'round';
        ctx2.beginPath();
        ctx2.moveTo(tx, baseY + 4);
        ctx2.lineTo(topX, topY + 2);
        ctx2.stroke();

        // Crisp slender spire tip
        ctx2.fillStyle = col;
        ctx2.beginPath();
        ctx2.moveTo(topX, topY - 2);
        ctx2.lineTo(topX + w * 0.14, topY + h * 0.12);
        ctx2.lineTo(topX - w * 0.14, topY + h * 0.12);
        ctx2.closePath();
        ctx2.fill();

        // 7-9 jagged asymmetrical drooping pine-bough tiers with feathered needle sub-tips!
        const tiers = h > 28 ? 9 : 7;
        for (let k = 0; k < tiers; k++) {
          const u = (k + 0.6) / tiers; // 0 = near crown, 1 = near base
          const bx = lerp(topX, tx, u);
          const by = lerp(topY + h * 0.08, baseY - h * 0.06, u);
          const span = w * (0.18 + Math.pow(u, 0.85) * 0.56) * (0.86 + ((k * 19 + Math.floor(tx)) % 5) * 0.07);
          const droop = 2.2 + u * 4.5;

          // Left & right boughs with double-notched serrated pine needle fronds (organic Japanese conifer look!)
          for (const dir of [-1, 1]) {
            const sLen = span * (dir === 1 ? 1.04 : 0.94);
            ctx2.fillStyle = col;
            ctx2.beginPath();
            ctx2.moveTo(bx, by - 2.2);
            ctx2.lineTo(bx + dir * sLen * 0.42, by - 0.8 + droop * 0.25);
            ctx2.lineTo(bx + dir * sLen * 0.34, by + 1.1 + droop * 0.2);
            ctx2.lineTo(bx + dir * sLen * 0.78, by + droop * 0.55);
            ctx2.lineTo(bx + dir * sLen * 0.66, by + 1.8 + droop * 0.52);
            ctx2.lineTo(bx + dir * sLen, by + droop);
            ctx2.lineTo(bx + dir * sLen * 0.55, by + droop * 0.88 + 1.6);
            ctx2.lineTo(bx, by + droop * 0.45 + 1.8);
            ctx2.closePath();
            ctx2.fill();
          }

          // Delicate silver moonlight rim ONLY along upper-right moon-facing needles!
          if (rimCol && k < tiers - 2) {
            ctx2.strokeStyle = rimCol;
            ctx2.lineWidth = 0.85;
            ctx2.beginPath();
            ctx2.moveTo(bx + 0.5, by - 2.0);
            ctx2.lineTo(bx + span * 0.92, by + droop * 0.85);
            ctx2.stroke();
          }
        }
      };

      // Sculpted wind-swept Ancient Japanese Black Pine (*Kuromatsu*) silhouette for ridge crests & cliffs!
      const paintAncientPine = (
        ctx2: CanvasRenderingContext2D,
        tx: number,
        baseY: number,
        scale: number,
        flip: number,
        col: string,
        rimCol: string,
      ): void => {
        ctx2.save();
        ctx2.translate(tx, baseY);
        ctx2.scale(flip * scale, scale);
        ctx2.strokeStyle = col;
        ctx2.lineCap = 'round';
        // Gnarled twisting trunk
        ctx2.lineWidth = 4.2;
        ctx2.beginPath();
        ctx2.moveTo(0, 4);
        ctx2.bezierCurveTo(-5, -10, 8, -22, 2, -36);
        ctx2.stroke();
        // Spreading crooked horizontal samurai-pine limbs
        ctx2.lineWidth = 2.4;
        ctx2.beginPath();
        ctx2.moveTo(3, -18);
        ctx2.quadraticCurveTo(16, -24, 28, -20);
        ctx2.moveTo(1, -26);
        ctx2.quadraticCurveTo(-14, -32, -26, -27);
        ctx2.moveTo(2, -34);
        ctx2.quadraticCurveTo(12, -41, 20, -37);
        ctx2.stroke();

        // Flat horizontal wind-sculpted needle pads with serrated conifer fringe!
        const pads: Array<[number, number, number, number]> = [
          [26, -21, 15, 4.5],
          [-24, -28, 14, 4.2],
          [16, -38, 13, 4.0],
          [-2, -42, 16, 4.8],
        ];
        for (const [px, py, rx, ry] of pads) {
          ctx2.fillStyle = col;
          ctx2.beginPath();
          ctx2.moveTo(px - rx, py + ry * 0.3);
          for (let i = 0; i <= 8; i++) {
            const u = i / 8;
            const ang = Math.PI + u * Math.PI;
            const jag = i % 2 === 0 ? 1.16 : 0.86;
            ctx2.lineTo(px + Math.cos(ang) * rx * jag, py + Math.sin(ang) * ry * jag);
          }
          ctx2.quadraticCurveTo(px, py + ry * 0.72, px - rx, py + ry * 0.3);
          ctx2.closePath();
          ctx2.fill();
          // Crisp moonlight silver top edge on pine needle pad
          ctx2.strokeStyle = rimCol;
          ctx2.lineWidth = 0.9;
          ctx2.beginPath();
          ctx2.moveTo(px - rx * 0.55, py - ry * 0.65);
          ctx2.quadraticCurveTo(px + rx * 0.15, py - ry * 1.1, px + rx * 0.85, py - ry * 0.25);
          ctx2.stroke();
        }
        ctx2.restore();
      };

      // Sub-layer 2A: Sweeping Atmospheric Sapphire Mountain Range (clean faceted ridges + soft mist!)
      const m1Grad = mg.createLinearGradient(0, 35, 0, H);
      m1Grad.addColorStop(0.0, '#24487c');
      m1Grad.addColorStop(0.42, '#17325e');
      m1Grad.addColorStop(1.0, '#0d1f3f');
      mg.fillStyle = m1Grad;
      mg.beginPath();
      mg.moveTo(0, H);
      for (let x = 0; x <= W; x += 6) mg.lineTo(x, H - evalBackMidH(x));
      mg.lineTo(W, H);
      mg.closePath();
      mg.fill();

      // Moonlit eastern slope facets & shadowed western ravines clipped inside back ridge
      mg.save();
      mg.clip();
      for (let rx = 70; rx < W; rx += 210) {
        const ry = H - evalBackMidH(rx);
        mg.fillStyle = 'rgba(176, 218, 255, 0.13)';
        mg.beginPath();
        mg.moveTo(rx, ry + 4);
        mg.lineTo(rx + 108, ry + 86);
        mg.lineTo(rx + 26, ry + 96);
        mg.closePath();
        mg.fill();
        mg.fillStyle = 'rgba(7, 15, 34, 0.24)';
        mg.beginPath();
        mg.moveTo(rx, ry + 4);
        mg.lineTo(rx - 86, ry + 92);
        mg.lineTo(rx - 14, ry + 98);
        mg.closePath();
        mg.fill();
      }
      mg.restore();

      // Feathered distant misty Japanese cedar skyline crowning back mountain ridge!
      for (let tx = 8; tx < W - 8; tx += 11 + Math.floor(rng() * 11)) {
        const ty = H - evalBackMidH(tx) + 4;
        const th = 14 + rng() * 17;
        const tw = 8 + rng() * 6;
        paintDetailedCedar(mg, tx, ty, th, tw, '#142d56', 'rgba(182, 224, 255, 0.22)', (rng() - 0.5) * 0.08);
      }

      // Silky silver-blue canyon mist separating back & front mid-ridges!
      const sepMist = mg.createLinearGradient(0, H - 148, 0, H - 40);
      sepMist.addColorStop(0.0, 'rgba(168, 216, 255, 0)');
      sepMist.addColorStop(0.52, 'rgba(154, 206, 250, 0.28)');
      sepMist.addColorStop(1.0, 'rgba(84, 138, 204, 0)');
      mg.fillStyle = sepMist;
      mg.fillRect(0, H - 148, W, 108);

      // Sub-layer 2B: Closer deep indigo-navy foothill ridge crowned with detailed dark *Sugi* & *Kuromatsu* forest!
      const m2Grad = mg.createLinearGradient(0, 74, 0, H);
      m2Grad.addColorStop(0.0, '#142f52');
      m2Grad.addColorStop(0.52, '#0d203d');
      m2Grad.addColorStop(1.0, '#071429');
      mg.fillStyle = m2Grad;
      mg.beginPath();
      mg.moveTo(0, H);
      for (let x = 0; x <= W; x += 5) mg.lineTo(x, H - evalFrontMidH(x));
      mg.lineTo(W, H);
      mg.closePath();
      mg.fill();

      // Rich layered dark Japanese Cedars + occasional wind-swept Ancient Pines along the mid-mountain silhouette!
      for (let tx = 6; tx < W - 6; tx += 12 + Math.floor(rng() * 13)) {
        // Keep clean vista around the 4-story Pagoda spire
        if (Math.abs(tx - 1245) < 28) continue;
        const ty = H - evalFrontMidH(tx) + 5;
        if (rng() < 0.16) {
          paintAncientPine(mg, tx, ty, 0.68 + rng() * 0.34, rng() < 0.5 ? 1 : -1, '#091830', 'rgba(176, 220, 255, 0.28)');
        } else {
          const th = 19 + rng() * 23;
          const tw = 11 + rng() * 8;
          paintDetailedCedar(mg, tx, ty, th, tw, '#0a1a35', 'rgba(170, 216, 255, 0.24)', (rng() - 0.5) * 0.07);
        }
      }

      // Detailed Hillside Japanese Temple Pagoda & Warm Lantern Village Hamlet (x ~ 1245 & x ~ 310!)
      const drawHillsideHouse = (hx: number, hy: number, hw: number, hh: number): void => {
        const hg = mg.createRadialGradient(hx, hy - hh * 0.4, 2, hx, hy - hh * 0.4, hw * 1.45);
        hg.addColorStop(0.0, 'rgba(255, 218, 134, 0.42)');
        hg.addColorStop(1.0, 'rgba(255, 148, 64, 0)');
        mg.fillStyle = hg;
        mg.beginPath();
        mg.arc(hx, hy - hh * 0.4, hw * 1.45, 0, Math.PI * 2);
        mg.fill();
        mg.fillStyle = '#241a24';
        mg.fillRect(hx - hw * 0.44, hy - hh, hw * 0.88, hh);
        mg.fillStyle = '#ffe08e';
        const winW = hw * 0.22;
        mg.fillRect(hx - hw * 0.30, hy - hh * 0.72, winW, hh * 0.44);
        mg.fillRect(hx + hw * 0.08, hy - hh * 0.72, winW, hh * 0.44);
        mg.fillStyle = '#18243c';
        mg.beginPath();
        mg.moveTo(hx - hw * 0.66, hy - hh + 2);
        mg.quadraticCurveTo(hx, hy - hh - hh * 0.68, hx + hw * 0.66, hy - hh + 2);
        mg.lineTo(hx + hw * 0.50, hy - hh + 6);
        mg.lineTo(hx - hw * 0.50, hy - hh + 6);
        mg.closePath();
        mg.fill();
        mg.strokeStyle = 'rgba(196, 232, 255, 0.42)';
        mg.lineWidth = 1.1;
        mg.beginPath();
        mg.moveTo(hx - hw * 0.62, hy - hh + 1);
        mg.quadraticCurveTo(hx, hy - hh - hh * 0.66, hx + hw * 0.62, hy - hh + 1);
        mg.stroke();
      };

      const pagX = 1245;
      const pagY = H - evalFrontMidH(pagX) + 6;
      const pagGlow = mg.createRadialGradient(pagX, pagY - 30, 4, pagX, pagY - 30, 56);
      pagGlow.addColorStop(0.0, 'rgba(255, 214, 128, 0.38)');
      pagGlow.addColorStop(1.0, 'rgba(255, 148, 64, 0)');
      mg.fillStyle = pagGlow;
      mg.beginPath();
      mg.arc(pagX, pagY - 30, 56, 0, Math.PI * 2);
      mg.fill();
      for (let tier = 0; tier < 4; tier++) {
        const tw = 34 - tier * 5.5;
        const ty = pagY - 6 - tier * 11;
        mg.fillStyle = '#201826';
        mg.fillRect(pagX - tw * 0.34, ty - 8, tw * 0.68, 10);
        mg.fillStyle = '#ffdf8c';
        mg.fillRect(pagX - tw * 0.16, ty - 6, tw * 0.32, 4.5);
        mg.fillStyle = '#182640';
        mg.beginPath();
        mg.moveTo(pagX - tw * 0.68, ty - 7);
        mg.quadraticCurveTo(pagX, ty - 13, pagX + tw * 0.68, ty - 7);
        mg.lineTo(pagX + tw * 0.44, ty - 3);
        mg.lineTo(pagX - tw * 0.44, ty - 3);
        mg.closePath();
        mg.fill();
      }
      mg.strokeStyle = '#f2cc6c';
      mg.lineWidth = 1.6;
      mg.beginPath();
      mg.moveTo(pagX, pagY - 49);
      mg.lineTo(pagX, pagY - 62);
      mg.stroke();

      drawHillsideHouse(1196, H - evalFrontMidH(1196) + 18, 30, 16);
      drawHillsideHouse(1292, H - evalFrontMidH(1292) + 22, 28, 15);
      drawHillsideHouse(308, H - evalFrontMidH(308) + 18, 34, 18);
      drawHillsideHouse(352, H - evalFrontMidH(352) + 24, 26, 14);
      drawHillsideHouse(785, H - evalFrontMidH(785) + 20, 30, 15);

      const midMist = mg.createLinearGradient(0, H - 64, 0, H);
      midMist.addColorStop(0.0, 'rgba(154, 208, 252, 0)');
      midMist.addColorStop(0.62, 'rgba(146, 202, 248, 0.22)');
      midMist.addColorStop(1.0, 'rgba(84, 142, 206, 0.32)');
      mg.fillStyle = midMist;
      mg.fillRect(0, H - 64, W, 64);
    }
    this.midMountainsCanvas = mid;

    // -------------------------------------------------------------------------
    // 4. LAYER 3: 3 ORGANIC MOONLIT RIVER ISLANDS ("PODI DUPATH") WITH VARIED WIDE OPEN CHANNELS (3200x178)
    //    440px medium channel -> 980px HUGE wide-open moonlit expanse -> 450px channel!
    // -------------------------------------------------------------------------
    const near = document.createElement('canvas');
    near.width = 3200;
    near.height = 178;
    const ng = near.getContext('2d');
    if (ng) {
      const W = 3200;
      const H = 178;
      const evalNearH = (x: number): number => this.evalRiverIslandHeight(x);

      // A. Sculpt 3 Separate Natural Moonlit Mossy-Earth River Islands (ZERO ground in the open water channels!)
      const islandSpans: ReadonlyArray<[number, number]> = [
        [60, 540],
        [980, 1540],
        [2520, 2810],
      ];
      const nearGrad = ng.createLinearGradient(0, 108, 0, H);
      nearGrad.addColorStop(0.0, '#14304a');
      nearGrad.addColorStop(0.42, '#0c2036');
      nearGrad.addColorStop(0.82, '#071424');
      nearGrad.addColorStop(1.0, '#040c18');

      for (const [ix1, ix2] of islandSpans) {
        // Fill smooth organic island earth mound tapering to waterline at both tips!
        ng.fillStyle = nearGrad;
        ng.beginPath();
        ng.moveTo(ix1, H - 4);
        for (let x = ix1; x <= ix2; x += 5) {
          ng.lineTo(x, H - 4 - evalNearH(x));
        }
        ng.lineTo(ix2, H - 4);
        ng.closePath();
        ng.fill();

        // Soft curved mossy-earth contour bands clipped cleanly inside each island
        ng.save();
        ng.clip();
        ng.fillStyle = 'rgba(26, 68, 76, 0.28)';
        ng.beginPath();
        ng.moveTo(ix1, H);
        for (let x = ix1; x <= ix2; x += 8) {
          ng.lineTo(x, H - 4 - evalNearH(x) + 10 + Math.sin(x * 0.02) * 2.5);
        }
        ng.lineTo(ix2, H);
        ng.closePath();
        ng.fill();
        ng.fillStyle = 'rgba(4, 10, 20, 0.48)';
        ng.beginPath();
        ng.moveTo(ix1, H);
        for (let x = ix1; x <= ix2; x += 8) {
          ng.lineTo(x, H - 4 - evalNearH(x) * 0.44 + Math.cos(x * 0.024) * 3);
        }
        ng.lineTo(ix2, H);
        ng.closePath();
        ng.fill();
        ng.restore();

        // Subtle moonlit grass rim along the top of each island
        ng.strokeStyle = 'rgba(148, 210, 240, 0.28)';
        ng.lineWidth = 1.3;
        ng.beginPath();
        for (let x = ix1; x <= ix2; x += 5) {
          const y = H - 4 - evalNearH(x);
          if (x === ix1) ng.moveTo(x, y);
          else ng.lineTo(x, y);
        }
        ng.stroke();

        // Delicate silvery shoreline waterline foam hugging the base of each island!
        ng.strokeStyle = 'rgba(206, 240, 255, 0.42)';
        ng.lineWidth = 1.6;
        ng.beginPath();
        ng.moveTo(ix1 - 12, H - 4);
        ng.quadraticCurveTo((ix1 + ix2) * 0.5, H - 1.5, ix2 + 12, H - 4);
        ng.stroke();
      }

      // B. ULTRA-DETAILED WILD MOONLIT JUNGLE GRASSES, SWORD-FERNS, SEDGE TUSSOCKS & SUSUKI RIVER REEDS!
      //    Zero garden flowers — pure authentic wild nocturnal riverside jungle undergrowth ("kaleka vibe")!
      const bakeWildGrassClump = (variant: 0 | 1 | 2): HTMLCanvasElement => {
        const bc = document.createElement('canvas');
        bc.width = 148;
        bc.height = 88;
        const bg = bc.getContext('2d');
        if (!bg) return bc;
        const cx = 74;
        const by = 78;

        let gSeed = 4019 + variant * 7919;
        const grng = (): number => {
          gSeed = (gSeed * 1664525 + 1013904223) >>> 0;
          return gSeed / 4294967296;
        };

        // Grounded dark damp-earth & moss shadow bed under the wild grass clump
        bg.fillStyle = 'rgba(4, 11, 22, 0.68)';
        bg.beginPath();
        bg.ellipse(cx, by + 1, 48, 7, 0, 0, Math.PI * 2);
        bg.fill();

        // Helper: individually tapered curving wild grass blade (wide base -> razor-fine arching tip!)
        const drawGrassBlade = (
          bx: number,
          h: number,
          bendX: number,
          baseW: number,
          col: string,
          moonRim: boolean,
        ): void => {
          const tipX = bx + bendX;
          const tipY = by - h;
          const ctrlX = bx + bendX * 0.42;
          const ctrlY = by - h * 0.62;
          bg.fillStyle = col;
          bg.beginPath();
          bg.moveTo(bx - baseW * 0.5, by + 2);
          bg.quadraticCurveTo(ctrlX - baseW * 0.28, ctrlY, tipX, tipY);
          bg.quadraticCurveTo(ctrlX + baseW * 0.34, ctrlY + 1.5, bx + baseW * 0.5, by + 2);
          bg.closePath();
          bg.fill();
          if (moonRim) {
            bg.strokeStyle = 'rgba(176, 232, 248, 0.34)';
            bg.lineWidth = 0.8;
            bg.beginPath();
            bg.moveTo(bx + baseW * 0.15, by - h * 0.25);
            bg.quadraticCurveTo(ctrlX + baseW * 0.2, ctrlY, tipX, tipY);
            bg.stroke();
          }
        };

        // Helper: detailed arching wild jungle sword-fern frond with paired serrated leaflets!
        const drawWildFern = (ox: number, oy: number, dir: number, len: number, lift: number, colA: string, colB: string): void => {
          bg.strokeStyle = '#0c262e';
          bg.lineWidth = 1.6;
          bg.lineCap = 'round';
          bg.beginPath();
          bg.moveTo(ox, oy);
          bg.quadraticCurveTo(ox + dir * len * 0.52, oy - lift, ox + dir * len, oy - lift * 0.38);
          bg.stroke();
          const pairs = 9;
          for (let f = 1; f <= pairs; f++) {
            const u = f / (pairs + 1);
            const fx = ox + dir * len * u;
            const fy = oy - lift * Math.sin(u * Math.PI * 0.78);
            const ls = (1 - u * 0.52) * 7.2;
            bg.fillStyle = f % 2 === 0 ? colA : colB;
            bg.beginPath();
            bg.ellipse(fx, fy - ls * 0.44, ls * 0.92, ls * 0.28, -dir * 0.62, 0, Math.PI * 2);
            bg.ellipse(fx, fy + ls * 0.36, ls * 0.80, ls * 0.25, dir * 0.52, 0, Math.PI * 2);
            bg.fill();
          }
        };

        // 1. Back Layer: Deep shadowy dense jungle sedge blades fanning wide
        const backCount = variant === 1 ? 26 : 22;
        for (let i = 0; i < backCount; i++) {
          const frac = (i / (backCount - 1)) * 2 - 1;
          const bx = cx + frac * 38 + (grng() - 0.5) * 6;
          const h = (variant === 1 ? 34 : 24) + (1 - Math.abs(frac) * 0.45) * (18 + grng() * 20);
          const bend = frac * (16 + grng() * 22) + (grng() - 0.5) * 10;
          drawGrassBlade(bx, h, bend, 3.2 + grng() * 2.0, '#091f2b', false);
        }

        // 2. Wild Silvery-Moonlit *Susuki* River Reed Stalks & Feathery Plumes (on Variant 1!)
        if (variant === 1) {
          for (let r = 0; r < 5; r++) {
            const frac = (r / 4) * 2 - 1;
            const rx = cx + frac * 24 + (grng() - 0.5) * 6;
            const rh = 52 + grng() * 22;
            const rbend = frac * 22 + 8 + grng() * 10;
            const tx = rx + rbend;
            const ty = by - rh;
            bg.strokeStyle = '#143c44';
            bg.lineWidth = 1.5;
            bg.beginPath();
            bg.moveTo(rx, by);
            bg.quadraticCurveTo(rx + rbend * 0.45, by - rh * 0.62, tx, ty);
            bg.stroke();
            // Delicate feathery silver-mist Susuki seed plume curving gently at reed tip!
            bg.strokeStyle = 'rgba(186, 224, 240, 0.52)';
            bg.lineWidth = 1.0;
            for (let pl = 0; pl < 7; pl++) {
              const pu = pl / 6;
              const px = lerp(tx - rbend * 0.16, tx, pu);
              const py = lerp(ty + 10, ty, pu);
              bg.beginPath();
              bg.moveTo(px, py);
              bg.lineTo(px + 6 + (1 - pu) * 5, py - 4 + pu * 3);
              bg.moveTo(px, py);
              bg.lineTo(px + 4 + (1 - pu) * 4, py + 4);
              bg.stroke();
            }
          }
        }

        // 3. Mid Layer: Arching Wild Jungle Sword-Ferns + Tangled Woodland Undergrowth!
        if (variant === 0) {
          drawWildFern(cx - 10, by - 4, -1, 48, 26, '#194f54', '#123d44');
          drawWildFern(cx + 10, by - 4, 1, 50, 28, '#1e5c60', '#14444a');
          drawWildFern(cx - 4, by - 10, -1, 38, 34, '#24686a', '#184e54');
          drawWildFern(cx + 6, by - 10, 1, 40, 36, '#297274', '#1b565c');
        } else if (variant === 2) {
          drawWildFern(cx - 14, by - 3, -1, 42, 20, '#174b50', '#10373e');
          drawWildFern(cx + 14, by - 3, 1, 44, 22, '#1c565a', '#134046');
        } else {
          drawWildFern(cx - 12, by - 4, -1, 38, 22, '#184e54', '#113a42');
          drawWildFern(cx + 14, by - 4, 1, 40, 24, '#1e5a5e', '#14444c');
        }

        // 4. Mid-Front Layer: Rich Deep-Emerald & Nocturnal-Teal Wild Grass Tussock Blades
        const midCount = variant === 2 ? 26 : 20;
        for (let i = 0; i < midCount; i++) {
          const frac = (i / (midCount - 1)) * 2 - 1;
          const bx = cx + frac * 34 + (grng() - 0.5) * 5;
          const h = (variant === 2 ? 18 : 22) + (1 - Math.abs(frac) * 0.5) * (14 + grng() * 18);
          const bend = frac * (14 + grng() * 20) + (grng() - 0.5) * 10;
          const col = i % 3 === 0 ? '#184e54' : i % 2 === 0 ? '#123e46' : '#0e313c';
          drawGrassBlade(bx, h, bend, 2.8 + grng() * 1.6, col, i % 4 === 0);
        }

        // 5. Front Highlight Layer: Razor-fine Moonlit Silver-Teal Grass Shoots & Dewy Tips!
        const hiCount = 12;
        for (let i = 0; i < hiCount; i++) {
          const frac = (i / (hiCount - 1)) * 2 - 1;
          const bx = cx + frac * 26 + (grng() - 0.5) * 5;
          const h = 14 + (1 - Math.abs(frac) * 0.4) * (12 + grng() * 14);
          const bend = frac * (12 + grng() * 16) + 4;
          drawGrassBlade(bx, h, bend, 2.1 + grng() * 1.1, '#24666c', true);
        }

        return bc;
      };

      const wildGrasses = [bakeWildGrassClump(0), bakeWildGrassClump(1), bakeWildGrassClump(2)];

      // B2. AUTHENTIC *KADOLANA* (MANGROVE) ARCHING STILT/PROP ROOTS & LOW OVERHANGING MANGROVE FOLIAGE!
      //     Tangled dark bark prop-roots curving from the muddy shoreline straight into the moonlit river water!
      const drawKadolanaRoots = (kx: number, scale: number, flip: number): void => {
        const bankY = H - evalNearH(kx) + 12;
        const waterY = H - 6;
        ng.save();
        ng.translate(kx, bankY);
        ng.scale(flip * scale, scale);

        // Arching tangled mangrove prop roots (*Kadolana mul*) plunging down into the shallow river edge!
        const rootSpecs: Array<[number, number, number, number, number]> = [
          [-26, -6, -42, 14, 3.6],
          [-16, -8, -28, 22, 4.2],
          [-6, -10, -14, 28, 4.8],
          [4, -10, 12, 26, 4.5],
          [14, -8, 28, 22, 4.0],
          [24, -6, 40, 16, 3.4],
          [-10, -4, -4, 30, 3.2],
          [8, -4, 18, 28, 3.0],
        ];
        const dropH = Math.max(18, (waterY - bankY) / scale);
        ng.lineCap = 'round';
        for (const [sx, sy, ex, ctrlX, lw] of rootSpecs) {
          // Dark shadow root outline
          ng.strokeStyle = '#0c1218';
          ng.lineWidth = lw + 1.8;
          ng.beginPath();
          ng.moveTo(sx, sy);
          ng.quadraticCurveTo(ctrlX, sy + dropH * 0.32, ex, dropH);
          ng.stroke();
          // Damp mangrove bark core
          ng.strokeStyle = '#2d2522';
          ng.lineWidth = lw;
          ng.stroke();
          // Subtle silver-teal moonlight wet edge highlight on upper arch
          ng.strokeStyle = 'rgba(154, 214, 232, 0.26)';
          ng.lineWidth = 1.0;
          ng.beginPath();
          ng.moveTo(sx + 1, sy - 0.5);
          ng.quadraticCurveTo(ctrlX + 1, sy + dropH * 0.28, ex * 0.78, dropH * 0.65);
          ng.stroke();
          // Tiny silver waterline ripple right where each stilt root enters the river!
          ng.strokeStyle = 'rgba(206, 240, 255, 0.34)';
          ng.lineWidth = 1.1;
          ng.beginPath();
          ng.ellipse(ex, dropH, 5.5, 1.5, 0, 0, Math.PI * 2);
          ng.stroke();
        }
        // Emerging vertical mangrove breathing roots (*pneumatophores*) poking through the shallow water!
        ng.strokeStyle = '#1d1e24';
        ng.lineWidth = 2.0;
        for (const px of [-50, -34, -18, 22, 36, 48]) {
          const ph = 7 + (Math.abs(px * 7) % 8);
          ng.beginPath();
          ng.moveTo(px, dropH + 2);
          ng.lineTo(px + (px > 0 ? 1 : -1), dropH - ph);
          ng.stroke();
        }
        ng.restore();
      };

      // Place Kadolana mangrove root arches strictly on our 3 Moonlit River Islands!
      for (const kr of [
        // Island 1 (x = 60..540)
        { x: 118, s: 0.92, f: 1 },
        { x: 252, s: 1.04, f: -1 },
        { x: 348, s: 0.88, f: 1 },
        // Island 2 (x = 980..1540)
        { x: 1040, s: 0.96, f: 1 },
        { x: 1172, s: 1.06, f: -1 },
        { x: 1442, s: 0.98, f: 1 },
        // Island 3 (x = 2520..2810)
        { x: 2595, s: 1.02, f: -1 },
        { x: 2725, s: 0.92, f: 1 },
      ]) {
        drawKadolanaRoots(kr.x, kr.s, kr.f);
      }

      // Dense, layered wild jungle grasses, ferns & Susuki river reeds strictly carpeting the 3 Moonlit River Islands!
      const bushPlacements: Array<{ x: number; v: number; s: number; flip: number; low?: boolean }> = [
        // Island 1 (x = 60..540)
        { x: 104, v: 1, s: 0.82, flip: 1, low: true },
        { x: 154, v: 0, s: 0.92, flip: -1 },
        { x: 210, v: 2, s: 0.86, flip: 1, low: true },
        { x: 270, v: 1, s: 0.94, flip: -1 },
        { x: 325, v: 0, s: 0.92, flip: 1 },
        { x: 368, v: 2, s: 0.78, flip: -1, low: true },
        { x: 496, v: 1, s: 0.80, flip: 1, low: true },
        // Island 2 (x = 980..1540)
        { x: 1022, v: 1, s: 0.84, flip: 1, low: true },
        { x: 1078, v: 0, s: 0.94, flip: -1 },
        { x: 1138, v: 2, s: 0.88, flip: 1, low: true },
        { x: 1194, v: 1, s: 0.94, flip: -1 },
        { x: 1252, v: 0, s: 0.88, flip: 1 },
        { x: 1398, v: 1, s: 0.90, flip: 1 },
        { x: 1454, v: 0, s: 0.92, flip: -1, low: true },
        { x: 1502, v: 2, s: 0.78, flip: 1, low: true },
        // Island 3 (x = 2520..2810)
        { x: 2566, v: 1, s: 0.84, flip: 1, low: true },
        { x: 2624, v: 0, s: 0.94, flip: -1 },
        { x: 2684, v: 2, s: 0.86, flip: 1, low: true },
        { x: 2750, v: 1, s: 0.84, flip: -1, low: true },
      ];
      for (const bp of bushPlacements) {
        const sp = wildGrasses[bp.v];
        const by = bp.low ? H - 6 : H - 4 - evalNearH(bp.x) + 10;
        ng.save();
        ng.translate(bp.x, by);
        ng.scale(bp.flip * bp.s, bp.s);
        ng.drawImage(sp, -74, -78);
        ng.restore();
      }

      // C. Charming Moonlit Riverside Tea-House & Lantern Pier (x = 425 -> reflects warm gold in GPU river!)
      {
        const hx = 425;
        const hy = H - evalNearH(hx) + 10;
        const glow = ng.createRadialGradient(hx, hy - 22, 6, hx, hy - 22, 82);
        glow.addColorStop(0.0, 'rgba(255, 222, 138, 0.56)');
        glow.addColorStop(0.5, 'rgba(255, 152, 68, 0.18)');
        glow.addColorStop(1.0, 'rgba(255, 120, 48, 0)');
        ng.fillStyle = glow;
        ng.beginPath();
        ng.arc(hx, hy - 22, 82, 0, Math.PI * 2);
        ng.fill();

        // Timber stilts down into the river + wooden veranda
        ng.fillStyle = '#2d1c19';
        ng.fillRect(hx - 40, hy - 6, 5, H - hy + 6);
        ng.fillRect(hx + 35, hy - 6, 5, H - hy + 6);
        ng.fillRect(hx - 48, hy - 8, 96, 6);
        // Tea-house timber body + warm backlit Shoji screen doors with lattice muntins!
        ng.fillStyle = '#26181c';
        ng.fillRect(hx - 38, hy - 40, 76, 32);
        ng.fillStyle = '#ffe292';
        ng.fillRect(hx - 28, hy - 33, 22, 22);
        ng.fillRect(hx + 6, hy - 33, 22, 22);
        ng.strokeStyle = '#382018';
        ng.lineWidth = 1.1;
        for (const wx of [hx - 28, hx + 6]) {
          ng.strokeRect(wx, hy - 33, 22, 22);
          ng.beginPath();
          ng.moveTo(wx + 11, hy - 33);
          ng.lineTo(wx + 11, hy - 11);
          ng.moveTo(wx, hy - 22);
          ng.lineTo(wx + 22, hy - 22);
          ng.stroke();
        }
        // Curved moonlit Kawara tile roof with silver rim & hanging paper lanterns!
        ng.fillStyle = '#1b2842';
        ng.beginPath();
        ng.moveTo(hx - 54, hy - 38);
        ng.quadraticCurveTo(hx, hy - 66, hx + 54, hy - 38);
        ng.lineTo(hx + 44, hy - 32);
        ng.lineTo(hx - 44, hy - 32);
        ng.closePath();
        ng.fill();
        ng.strokeStyle = 'rgba(202, 236, 255, 0.52)';
        ng.lineWidth = 1.5;
        ng.beginPath();
        ng.moveTo(hx - 52, hy - 39);
        ng.quadraticCurveTo(hx, hy - 65, hx + 52, hy - 39);
        ng.stroke();
        // Twin warm eaves lanterns
        ng.fillStyle = '#fff2ba';
        ng.beginPath();
        ng.ellipse(hx - 40, hy - 28, 3.8, 5.5, 0, 0, Math.PI * 2);
        ng.ellipse(hx + 40, hy - 28, 3.8, 5.5, 0, 0, Math.PI * 2);
        ng.fill();
      }

      // D. Vermilion Riverside Shrine Torii Gate & Glowing Stone Toro Lanterns on Island 2 (x = 1330!)
      {
        const tx = 1330;
        const ty = H - evalNearH(tx) + 8;
        const tGlow = ng.createRadialGradient(tx, ty - 28, 4, tx, ty - 28, 66);
        tGlow.addColorStop(0.0, 'rgba(255, 206, 128, 0.44)');
        tGlow.addColorStop(1.0, 'rgba(255, 130, 64, 0)');
        ng.fillStyle = tGlow;
        ng.beginPath();
        ng.arc(tx, ty - 28, 66, 0, Math.PI * 2);
        ng.fill();

        ng.fillStyle = '#b4303e';
        ng.fillRect(tx - 20, ty - 48, 6, 50);
        ng.fillRect(tx + 14, ty - 48, 6, 50);
        ng.fillRect(tx - 27, ty - 38, 54, 5);
        ng.beginPath();
        ng.moveTo(tx - 34, ty - 52);
        ng.quadraticCurveTo(tx, ty - 44, tx + 34, ty - 52);
        ng.lineTo(tx + 30, ty - 45);
        ng.quadraticCurveTo(tx, ty - 39, tx - 30, ty - 45);
        ng.closePath();
        ng.fill();
        ng.fillStyle = '#181e2c';
        ng.beginPath();
        ng.moveTo(tx - 35, ty - 55);
        ng.quadraticCurveTo(tx, ty - 47, tx + 35, ty - 55);
        ng.lineTo(tx + 34, ty - 51);
        ng.quadraticCurveTo(tx, ty - 44, tx - 34, ty - 51);
        ng.closePath();
        ng.fill();
        // Stone Toro lantern beside Torii
        ng.fillStyle = '#5c728a';
        ng.fillRect(tx + 30, ty - 16, 7, 16);
        ng.fillStyle = '#ffe594';
        ng.fillRect(tx + 31, ty - 22, 5, 6);
        ng.fillStyle = '#3b4e64';
        ng.beginPath();
        ng.moveTo(tx + 26, ty - 22);
        ng.lineTo(tx + 33.5, ty - 28);
        ng.lineTo(tx + 41, ty - 22);
        ng.closePath();
        ng.fill();
      }

      // E. Shimmering Cove Waterfall on Island 2 (x = 1110) & Shoreline Granite Boulders on the 3 Islands!
      for (const wfX of [1110]) {
        const wfTop = H - 4 - evalNearH(wfX) + 10;
        const wfG = ng.createLinearGradient(wfX, wfTop, wfX, H - 6);
        wfG.addColorStop(0.0, 'rgba(218, 244, 255, 0.58)');
        wfG.addColorStop(0.55, 'rgba(176, 224, 252, 0.38)');
        wfG.addColorStop(1.0, 'rgba(240, 252, 255, 0.74)');
        ng.fillStyle = wfG;
        ng.beginPath();
        ng.moveTo(wfX - 3.5, wfTop);
        ng.lineTo(wfX + 4, wfTop);
        ng.quadraticCurveTo(wfX + 6.5, (wfTop + H) * 0.5, wfX + 9, H - 6);
        ng.lineTo(wfX - 7, H - 6);
        ng.quadraticCurveTo(wfX - 4.5, (wfTop + H) * 0.5, wfX - 3.5, wfTop);
        ng.closePath();
        ng.fill();
        const pMist = ng.createRadialGradient(wfX + 1, H - 6, 2, wfX + 1, H - 6, 24);
        pMist.addColorStop(0.0, 'rgba(230, 248, 255, 0.52)');
        pMist.addColorStop(1.0, 'rgba(176, 224, 252, 0)');
        ng.fillStyle = pMist;
        ng.beginPath();
        ng.ellipse(wfX + 1, H - 6, 24, 10, 0, 0, Math.PI * 2);
        ng.fill();
      }

      // Moonlit shoreline granite boulders anchored neatly on the 3 island tips (zero floating rocks in open channels!)
      for (const bx of [86, 338, 514, 1004, 1094, 1126, 1516, 2545, 2786]) {
        const by = H - 6;
        const rx = 16 + (bx % 10);
        const ry = 9 + (bx % 5);
        ng.fillStyle = '#152c4a';
        ng.beginPath();
        ng.ellipse(bx, by, rx, ry, 0, Math.PI, Math.PI * 2);
        ng.fill();
        ng.strokeStyle = 'rgba(186, 228, 255, 0.34)';
        ng.lineWidth = 1.3;
        ng.beginPath();
        ng.ellipse(bx + 2, by, rx * 0.88, ry * 0.88, 0, -Math.PI * 0.45, -Math.PI * 0.08);
        ng.stroke();
      }

      // Silky silver-blue luminous river mist softening the waterline where banks meet the GPU river!
      const shoreMist = ng.createLinearGradient(0, H - 42, 0, H);
      shoreMist.addColorStop(0.0, 'rgba(168, 218, 255, 0)');
      shoreMist.addColorStop(0.65, 'rgba(156, 210, 252, 0.22)');
      shoreMist.addColorStop(1.0, 'rgba(196, 234, 255, 0.34)');
      ng.fillStyle = shoreMist;
      ng.fillRect(0, H - 42, W, 42);
    }
    this.nearBankCanvas = near;
  }
}
