import { IS_DEV_MODE, IS_PLAYER_MODE } from '@config/runtimeMode';
import { AREAS, LOGICAL_H, LOGICAL_W, RENDER_DPR, WORLD_WIDTH } from '@config/worldConfig';
import { audioManager } from '@core/AudioManager';
import { InputManager, createEmptyInputState } from '@core/InputManager';
import { SaveSystem } from '@core/SaveSystem';
import { SkyRenderer } from '@core/SkyRenderer';
import { ViewportManager } from '@core/ViewportManager';
import { GpuWaterRenderer } from '@graphics/GpuWaterRenderer';
import { PlayerController } from '@player/PlayerController';
import { createWorldSystems, type WorldSystems } from '@systems/createWorldSystems';
import type { CameraState, CheckpointData, InputState, KaelPose } from '@/types/game';
import { BanditBridgeCutscene, type BanditBridgeDirectorFrame } from '@ui/BanditBridgeCutscene';
import { CrimsonSlopeCutscene, type CrimsonSlopeDirectorFrame } from '@ui/CrimsonSlopeCutscene';
import { CutscenePlayer } from '@ui/CutscenePlayer';
import { HudController } from '@ui/HudController';
import { ChapterOneFinaleCutscene, type FinaleCastSyncParams } from '@ui/ChapterOneFinaleCutscene';
import { KuroganeEscapeCutscene, type KuroganeEscapeDirectorFrame } from '@ui/KuroganeEscapeCutscene';
import { KuroganeIntroCutscene, type KuroganeIntroDirectorFrame } from '@ui/KuroganeIntroCutscene';
import { LieutenantDuelCutscene, type LieutenantDuelDirectorFrame } from '@ui/LieutenantDuelCutscene';
import { MiraKeyCutscene, type MiraCutsceneDirectorFrame } from '@ui/MiraKeyCutscene';
import { MobileTouchControls } from '@ui/MobileTouchControls';
import { PagodaBeckonCutscene, type PagodaBeckonDirectorFrame } from '@ui/PagodaBeckonCutscene';
import { PlayerTutorialController } from '@ui/PlayerTutorialController';
import { WeaponWheel } from '@ui/WeaponWheel';
import { clamp, lerp, stepBlink } from '@utils/math';

const CALM_KEYS: InputState = createEmptyInputState();
const COMBAT_KEYS_SCRATCH: InputState = createEmptyInputState();

const POSE_KEYS: readonly (keyof KaelPose)[] = [
  'bobY',
  'torsoLean',
  'headTilt',
  'secondary',
  'katanaAngle',
  'fHip',
  'fKnee',
  'bHip',
  'bKnee',
  'fShoulder',
  'fElbow',
  'bShoulder',
  'bElbow',
];

export class GameEngine {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly fgCtx: CanvasRenderingContext2D;
  private readonly viewport: ViewportManager;
  private readonly skyRenderer: SkyRenderer;
  private readonly gpuWater: GpuWaterRenderer;
  private readonly saveSystem: SaveSystem;
  private readonly systems: WorldSystems;
  private readonly player: PlayerController;
  private readonly hud: HudController;
  private readonly cutscenes: CutscenePlayer;
  private readonly banditBridgeCutscene: BanditBridgeCutscene;
  private readonly crimsonSlopeCutscene: CrimsonSlopeCutscene;
  private readonly pagodaBeckonCutscene: PagodaBeckonCutscene;
  private readonly lieutenantDuelCutscene: LieutenantDuelCutscene;
  private readonly kuroganeIntroCutscene: KuroganeIntroCutscene;
  private readonly kuroganeEscapeCutscene: KuroganeEscapeCutscene;
  private readonly chapterOneFinale: ChapterOneFinaleCutscene;
  private readonly miraCutscene: MiraKeyCutscene;
  private readonly tutorial: PlayerTutorialController | null;
  private readonly weaponWheel: WeaponWheel | null;
  private readonly input: InputManager;
  private readonly mobileControls: MobileTouchControls;

  private readonly camera: CameraState = { x: 0, y: 0, prevX: 0 };
  private lastSafeX: number;
  private lastSafeY: number;
  private checkpointTimer = 0;
  private time = 0;
  private lastTime = performance.now();
  private prevAliveEnemies = -1;
  private banditBridgeSwordAutoEquipped = false;
  private devAutoBossKoStage: 0 | 1 | 2 = 0;
  private devAutoBossKoTimer = 0;
  private rafId: number | null = null;
  private miraCutsceneSnapshot: {
    playerX: number;
    playerY: number;
    playerFacing: number;
    playerVisualFacing: number;
    playerAngryTimer: number;
    playerAngryBlend: number;
    playerInBattle: boolean;
    playerWeapon: 'unarmed' | 'dual-swords';
    elaraX: number;
    elaraFacing: number;
    elaraVisualFacing: number;
    elaraState: string;
    elaraSnappedRopes: unknown[];
    elaraPose?: {
      bobY: number;
      torsoLean: number;
      headTilt: number;
      ponytail: number;
      skirtSway: number;
      bowSway: number;
      fShoulder: number;
      fElbow: number;
      bShoulder: number;
      bElbow: number;
    };
    bossX: number;
    bossY: number;
    bossFacing: number;
    bossState: string;
    bossStateTimer: number;
    bossStateDur: number;
    bossAnimT: number;
    bossHideHipKey: boolean;
    bossReceiveProg: number;
    banditActors: Array<{
      index: number;
      x: number;
      y: number;
      hp: number;
      facing: number;
      state: string;
      deadTimer: number;
      fallingIntoWater?: boolean;
      animTime: number;
      handoverProg?: number;
    }>;
    ninjas: Array<{
      x: number;
      y: number;
      facing: number;
      state: string;
      deadTimer: number;
      homeX: number;
      groundY: number;
      fighterFacing: number;
      fighterState: string;
    }>;
    kiki?: {
      x: number;
      y: number;
      facing: number;
      mode: string;
      simPhase: number;
      waitingAtEdge: boolean;
    };
    camX: number;
    camY: number;
    camPrevX: number;
  } | null = null;
  private sprintHintEl: HTMLDivElement | null = null;
  private sprintHintVisible = false;
  private sprintHintLearned = false;
  private walkWithoutShiftTime = 0;
  private sprintHoldTime = 0;
  private sprintHintLinger = 0;

  private bossClueEl: HTMLDivElement | null = null;
  private bossHintsBtnEl: HTMLButtonElement | null = null;
  private bossHintsArrowEl: HTMLDivElement | null = null;
  private bossHintsPanelEl: HTMLDivElement | null = null;
  private bossHintsLiveEl: HTMLDivElement | null = null;
  private bossClueVisible = false;
  private bossHintsOpen = false;
  private bossHintsClickedOnce = false;
  private bossClueLastKey = '';

  private banditCutsceneSnapshot: {
    playerX: number;
    playerY: number;
    playerFacing: number;
    playerVisualFacing: number;
    playerAngryTimer: number;
    playerAngryBlend: number;
    playerInBattle: boolean;
    ambushTriggered: boolean;
    bandits: Array<{
      x: number;
      y: number;
      facing: number;
      state: string;
      isActuallyMoving?: boolean;
      walkPhase?: number;
      animTime: number;
    }>;
    kiki: {
      x: number;
      y: number;
      facing: number;
      mode: string;
      simPhase: number;
      waitingAtEdge: boolean;
    };
    camX: number;
    camY: number;
    camPrevX: number;
  } | null = null;
  private crimsonCutsceneSnapshot: {
    playerX: number;
    playerY: number;
    playerFacing: number;
    playerVisualFacing: number;
    playerAngryTimer: number;
    playerAngryBlend: number;
    playerInBattle: boolean;
    ninjas: Array<{
      x: number;
      y: number;
      facing: number;
      state: string;
      deadTimer: number;
      homeX: number;
      groundY: number;
      fighterFacing: number;
      fighterState: string;
    }>;
    lieutenant?: {
      homeX: number;
      groundY: number;
      facing: number;
      state: string;
      phase2: boolean;
    };
    camX: number;
    camY: number;
    camPrevX: number;
  } | null = null;

  private pagodaBeckonSnapshot: {
    bossX: number;
    bossY: number;
    bossFacing: number;
    bossState: string;
    bossStateTimer: number;
    bossStateDur: number;
    bossAnimT: number;
    bossHideHipKey: boolean;
    camX: number;
    camY: number;
    camPrevX: number;
  } | null = null;

  private lieutenantDuelSnapshot: {
    playerX: number;
    playerY: number;
    ltX: number;
    ltY: number;
    camX: number;
    camY: number;
    camPrevX: number;
  } | null = null;

  private kuroganeIntroSnapshot: {
    playerX: number;
    playerY: number;
    bossX: number;
    bossY: number;
    camX: number;
    camY: number;
    camPrevX: number;
  } | null = null;

  constructor() {
    const canvas = document.getElementById('world-canvas') as HTMLCanvasElement | null;
    const fgCanvas = document.getElementById('foreground-canvas') as HTMLCanvasElement | null;
    if (!canvas || !fgCanvas) {
      throw new Error('GameEngine: Missing #world-canvas or #foreground-canvas');
    }

    // Standard Metal/GPU-composited 2D contexts (avoid `desynchronized: true` which conflicts with stacked SVG + WebGL on macOS Chrome!)
    const ctx = canvas.getContext('2d', { alpha: false });
    const fgCtx = fgCanvas.getContext('2d', { alpha: true });
    if (!ctx || !fgCtx) {
      throw new Error('GameEngine: Failed to acquire 2D rendering contexts');
    }
    this.ctx = ctx;
    this.fgCtx = fgCtx;

    canvas.width = Math.round(LOGICAL_W * RENDER_DPR);
    canvas.height = Math.round(LOGICAL_H * RENDER_DPR);
    this.ctx.setTransform(RENDER_DPR, 0, 0, RENDER_DPR, 0, 0);

    // Match logical 1280x720 resolution on foreground canvas too (4x lower Retina fill-rate -> locked 60 FPS on Sky Highland!)
    fgCanvas.width = Math.round(LOGICAL_W * RENDER_DPR);
    fgCanvas.height = Math.round(LOGICAL_H * RENDER_DPR);
    this.fgCtx.setTransform(RENDER_DPR, 0, 0, RENDER_DPR, 0, 0);

    this.viewport = new ViewportManager('stage-scaler');
    this.skyRenderer = new SkyRenderer();
    this.gpuWater = new GpuWaterRenderer('gpu-water-canvas', 'world-canvas');
    this.saveSystem = new SaveSystem();

    this.systems = createWorldSystems({
      onRetryStart: () => this.handleRetryFromStart(),
      onRetryBridge: () => this.handleRetryFromBridge(),
    });

    this.player = new PlayerController(200, this.systems.ground, this.systems.bastion);
    this.lastSafeX = this.player.x;
    this.lastSafeY = this.player.y;

    this.cutscenes = new CutscenePlayer({
      persist: IS_PLAYER_MODE,
      onStart: () => {
        this.input.resetAll();
        this.input.clearEdgeTriggers();
      },
      onEnd: (id) => {
        if (id === 'ninja_leader') {
          this.systems.shadowLieutenant.beginFightAfterCutscene?.(this.player);
        }
        this.input.resetAll();
        this.input.clearEdgeTriggers();
      },
    });

    this.banditBridgeCutscene = new BanditBridgeCutscene({
      persist: IS_PLAYER_MODE,
      onStart: () => this.beginBanditBridgeCutscene(),
      onRenderFrame: (frame) => this.renderBanditBridgeCutsceneFrame(frame),
      onEnd: () => this.endBanditBridgeCutscene(),
    });

    this.crimsonSlopeCutscene = new CrimsonSlopeCutscene({
      persist: IS_PLAYER_MODE,
      onStart: () => this.beginCrimsonSlopeCutscene(),
      onRenderFrame: (frame) => this.renderCrimsonSlopeCutsceneFrame(frame),
      onEnd: () => this.endCrimsonSlopeCutscene(),
    });

    this.pagodaBeckonCutscene = new PagodaBeckonCutscene({
      persist: IS_PLAYER_MODE,
      onStart: () => this.beginPagodaBeckonCutscene(),
      onRenderFrame: (frame) => this.renderPagodaBeckonCutsceneFrame(frame),
      onEnd: () => this.endPagodaBeckonCutscene(),
    });

    this.lieutenantDuelCutscene = new LieutenantDuelCutscene({
      onStart: () => this.beginLieutenantDuelCutscene(),
      onRenderFrame: (frame) => this.renderLieutenantDuelCutsceneFrame(frame),
      onEnd: () => this.endLieutenantDuelCutscene(),
    });

    this.kuroganeIntroCutscene = new KuroganeIntroCutscene({
      onStart: () => this.beginKuroganeIntroCutscene(),
      onRenderFrame: (frame) => this.renderKuroganeIntroCutsceneFrame(frame),
      onEnd: () => this.endKuroganeIntroCutscene(),
    });

    this.kuroganeEscapeCutscene = new KuroganeEscapeCutscene({
      persist: false,
      onStart: () => this.beginKuroganeEscapeCutscene(),
      onRenderFrame: (frame) => this.renderKuroganeEscapeCutsceneFrame(frame),
      onEnd: () => this.endKuroganeEscapeCutscene(),
    });

    this.chapterOneFinale = new ChapterOneFinaleCutscene({
      onStart: () => this.beginChapterOneFinale(),
      onRenderFrame: () => this.renderChapterOneFinaleFrame(),
      onSyncRealCast: (params) => this.syncChapterOneFinaleRealCast(params),
      onEnd: () => this.endChapterOneFinale(),
      onReplayVoyage: () => {
        this.systems.riverVoyage.startVoyage(this.player, this.systems.elaraRescue);
      },
      onContinueExplore: () => {
        this.spawnAtWaterwheelCliffStart(true);
      },
    });

    this.miraCutscene = new MiraKeyCutscene({
      onStart: () => this.beginMiraCutscene(),
      onRenderFrame: (frame) => this.renderMiraCutsceneFrame(frame),
      onEnd: () => this.endMiraCutscene(),
    });

    this.tutorial = IS_PLAYER_MODE
      ? new PlayerTutorialController(() => {
        this.input.resetAll();
        this.input.clearEdgeTriggers();
      })
      : null;

    this.weaponWheel = IS_PLAYER_MODE
      ? new WeaponWheel({
        getCurrentWeapon: () => this.player.weapon,
        onSelectWeapon: (mode) => this.hud.equipWeapon(mode, true),
        onStateChange: (open) => {
          if (open) {
            this.input.resetAll();
            this.input.clearEdgeTriggers();
          }
        },
      })
      : null;

    this.hud = new HudController(this.player, this.systems, {
      onTeleportArea: (idx) => this.teleportToArea(idx),
      onToggleGpuWater: () => this.gpuWater.toggle(),
      isGpuWaterEnabled: () => this.gpuWater.isEnabled(),
      onResetFightGuides: () => this.tutorial?.resetSeenGuides(),
      onOpenWeaponWheel: () => this.weaponWheel?.toggle(),
    });

    this.input = new InputManager({
      getPlayerFacing: () => this.player.facing,
      getPlayerWeapon: () => this.player.weapon,
      isInstantSteerMode: () =>
        this.systems.vines.isSwinging() ||
        this.systems.bastion.isClimbingRope() ||
        this.systems.moonlitCliff.isSwingingRope() ||
        this.systems.riverVoyage.isActive(),
      isFlipBlocked: () =>
        this.systems.pigeonGuide.isBlockingControls() ||
        this.systems.elaraRescue.isDialogueActive() ||
        this.systems.elaraRescue.isCuttingRopes(),
      onToggleMute: () => this.hud.toggleSound(),
      onToggleGpuWater: () => this.hud.toggleGpuWater(),
      onToggleGuide: IS_PLAYER_MODE ? () => this.hud.toggleControlsGuide() : undefined,
      onToggleWeaponWheel: IS_PLAYER_MODE ? () => this.weaponWheel?.toggle() : undefined,
      onEquipWeapon: (mode, showDrawer) => this.hud.equipWeapon(mode, showDrawer),
    });
    this.mobileControls = new MobileTouchControls(this.input);
  }

  public start(resumeSave: CheckpointData | null = null): void {
    this.saveSystem.clearSession();
    let restoredMidGame = false;

    if (IS_PLAYER_MODE && resumeSave && Number.isFinite(resumeSave.x) && Number.isFinite(resumeSave.y)) {
      restoredMidGame = this.restoreFromCheckpoint(resumeSave);
    }

    this.systems.pigeonGuide.initForPlayer(this.player, restoredMidGame);
    this.viewport.mount();
    this.hud.mount();
    if (resumeSave?.weapon) {
      this.hud.equipWeapon(resumeSave.weapon, false);
    }
    this.hud.syncHealthHud();
    this.cutscenes?.mount();
    this.banditBridgeCutscene.mount();
    this.crimsonSlopeCutscene.mount();
    this.pagodaBeckonCutscene.mount();
    this.lieutenantDuelCutscene.mount();
    this.kuroganeIntroCutscene.mount();
    this.kuroganeEscapeCutscene.mount();
    this.chapterOneFinale.mount();
    if (IS_PLAYER_MODE && resumeSave && resumeSave.progress?.bossDefeated) {
      this.kuroganeEscapeCutscene.markSeen();
    } else {
      this.kuroganeEscapeCutscene.resetSeen();
    }
    if (IS_PLAYER_MODE && resumeSave && (resumeSave.progress?.banditsCleared || resumeSave.x >= 18200)) {
      this.cutscenes?.markSeen('bandit_bridge');
      this.banditBridgeCutscene.markSeen();
    }
    if (IS_PLAYER_MODE && resumeSave && (resumeSave.progress?.shinobiCleared || resumeSave.x >= 24600)) {
      this.crimsonSlopeCutscene.markSeen();
    }
    if (IS_PLAYER_MODE && resumeSave && (resumeSave.progress?.miniBossDefeated || resumeSave.x >= 26400)) {
      this.pagodaBeckonCutscene.markSeen();
    }
    this.tutorial?.mount();
    this.weaponWheel?.mount();
    this.mountSprintHint();
    this.mountBossClueBox();
    this.input.mount();
    this.mobileControls.mount();
    void this.gpuWater.init();

    // Persist an initial save snapshot once gameplay begins in Player Mode so returning users get Resume Game
    if (IS_PLAYER_MODE) {
      this.saveSystem.saveCheckpoint(this.player, this.systems, true);
    }

    window.addEventListener('beforeunload', () => {
      if (this.chapterOneFinale.isPlaying() || this.systems.riverVoyage.isActive() || this.player.x >= 28380) {
        // Reloading during the Ending / Finale / River Voyage ALWAYS saves cleanly at the Waterwheel Setup!
        this.saveSystem.saveCheckpoint(this.player, this.systems, true, {
          x: 28615,
          y: -784 - this.player.h,
        });
        return;
      }
      if (this.isAnyCutscenePlaying()) return;
      this.saveSystem.saveCheckpoint(this.player, this.systems, true);
    });

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame((ts) => this.loop(ts));
  }

  private isAnyCutscenePlaying(): boolean {
    return !!(
      this.cutscenes?.isPlaying() ||
      this.banditBridgeCutscene.isPlaying() ||
      this.crimsonSlopeCutscene.isPlaying() ||
      this.pagodaBeckonCutscene.isPlaying() ||
      this.lieutenantDuelCutscene.isPlaying() ||
      this.kuroganeIntroCutscene.isPlaying() ||
      this.kuroganeEscapeCutscene.isPlaying() ||
      this.chapterOneFinale.isPlaying() ||
      this.miraCutscene.isPlaying()
    );
  }

  /**
   * Un-freezes & resets ALL SVG character rigs, cutscene DOM overrides, camera lens, and live transforms
   * so jumping to any section or reloading a checkpoint NEVER leaves Kael, Mira, Kiki, or enemies frozen!
   */
  private sanitizeAllCharacterRigs(): void {
    this.resetCinemaLens();
    const charSvg = document.getElementById('character-svg-layer');
    if (charSvg) {
      charSvg.style.zIndex = '';
      charSvg.style.clipPath = '';
    }
    for (const id of ['kael-rig', 'elara-rescue-layer', 'bandits-svg-layer']) {
      const el = document.getElementById(id);
      if (el) {
        el.style.display = '';
        el.style.filter = '';
      }
    }
    const keyInHand = document.getElementById('kael-chaos-key-hand');
    if (keyInHand) keyInHand.style.display = 'none';
    const kaelRightArm = document.getElementById('kael-right-arm-shoulder');
    if (kaelRightArm) kaelRightArm.style.display = '';
    document.getElementById('kael-brow-left')?.removeAttribute('transform');
    document.getElementById('kael-brow-right')?.removeAttribute('transform');
    const kmCalm = document.getElementById('kael-mouth-calm');
    const kmAngry = document.getElementById('kael-mouth-angry');
    const kmTalk = document.getElementById('kael-mouth-talk');
    if (kmCalm) kmCalm.style.display = 'inline';
    if (kmAngry) kmAngry.style.display = 'none';
    if (kmTalk) {
      kmTalk.style.display = 'none';
      kmTalk.removeAttribute('transform');
    }

    // Reset Kael rig physics/cutscene flags so he immediately breathes & responds cleanly
    this.player.squashX = 1;
    this.player.squashY = 1;
    this.player.crouchBlend = 0;
    this.player.turnTimer = 0;
    this.player.yawAngle = 0;
    this.player.spinAngle = 0;
    this.player.isTalking = false;
    this.player.isGuarding = false;
    this.player.isCrouching = false;
    this.player.isDodging = false;

    const { elaraRescue, bandits, crimsonShinobi, pagoda, bossFight } = this.systems;

    // Reset Mira's ropes, facial expression, eye transforms & transform cache cleanly according to her state
    const er = elaraRescue as unknown as {
      vx?: number;
      turnTimer?: number;
      squashX?: number;
      squashY?: number;
      courtyardRunning?: boolean;
      _tf?: Record<string, string>;
      dom?: {
        ropes?: SVGElement | null;
        ankleRopes?: SVGElement | null;
        worried?: SVGElement | null;
        happy?: SVGElement | null;
        mouthTalk?: SVGElement | null;
        mouthTalkWorried?: SVGElement | null;
        eyeL?: SVGElement | null;
        eyeR?: SVGElement | null;
      };
    };
    er.vx = 0;
    er.turnTimer = 0;
    er.squashX = 1;
    er.squashY = 1;
    er.courtyardRunning = false;
    if (er._tf) er._tf.wrap = '';
    const isTied = elaraRescue.state === 'tied';
    if (er.dom) {
      if (er.dom.ropes) er.dom.ropes.style.display = isTied ? 'inline' : 'none';
      if (er.dom.ankleRopes) er.dom.ankleRopes.style.display = isTied ? 'inline' : 'none';
      if (er.dom.worried) er.dom.worried.style.display = isTied ? 'inline' : 'none';
      if (er.dom.happy) er.dom.happy.style.display = isTied ? 'none' : 'inline';
      if (er.dom.mouthTalk) er.dom.mouthTalk.style.display = 'none';
      if (er.dom.mouthTalkWorried) er.dom.mouthTalkWorried.style.display = 'none';
      if (er.dom.eyeL) er.dom.eyeL.setAttribute('transform', 'translate(0, -286.2) scale(1, 1) translate(0, 286.2)');
      if (er.dom.eyeR) er.dom.eyeR.setAttribute('transform', 'translate(0, -286.2) scale(1, 1) translate(0, 286.2)');
    }

    // Clear Boss cutscene overrides & re-enable bandits-svg-layer child visibility cleanly
    bossFight.cutsceneTalking = false;
    bossFight.cutsceneSmirk = false;
    bossFight.cutsceneNarrowEyes = false;
    if (bossFight.svgRoot) bossFight.svgRoot.style.filter = '';

    // Immediately sync all active SVG rigs to the current camera so Frame 0 never renders frozen/stale positions!
    const camX = this.camera.x;
    const camY = this.camera.y;
    this.player.syncSVG(camX, camY);
    elaraRescue.syncSVG(camX, camY, LOGICAL_W, LOGICAL_H);
    bandits.syncSVGs(camX, camY, LOGICAL_W, LOGICAL_H, 0.016);
    crimsonShinobi.syncSVGs(camX, camY, LOGICAL_W, LOGICAL_H, 0.016);
    pagoda.syncSVGs(camX, camY, LOGICAL_W, LOGICAL_H, 0.016);
    bossFight.syncSVG(camX, camY, LOGICAL_W, LOGICAL_H, 0.016);
  }

  /**
   * Cleanly spawns Kael, Mira & Kiki at the Moonlit Watermill Cliff / Waterwheel Setup entrance (x = 28615)
   * with fresh Waterwheel puzzle state, all prior sections cleanly cleared, and zero frozen character rigs!
   */
  private spawnAtWaterwheelCliffStart(saveFresh = false): void {
    const {
      bandits,
      crimsonShinobi,
      shadowLieutenant,
      pagoda,
      bossFight,
      elaraRescue,
      moonlitCliff,
      riverVoyage,
      pigeonGuide,
    } = this.systems;

    riverVoyage.stopVoyage();
    moonlitCliff.resetAll();
    moonlitCliff.launchVoyageRequested = false;

    // Mark all pre-cliff sections cleanly cleared (zero re-locking or stale living enemies behind Kael)
    bandits.ambushTriggered = true;
    if (Array.isArray(bandits.enemies)) {
      for (const e of bandits.enemies) {
        e.hp = 0;
        e.state = 'dead';
      }
    }
    crimsonShinobi.ambushTriggered = true;
    const cEnemies = (crimsonShinobi as unknown as { enemies?: Array<{ hp: number; alive?: boolean; state?: string }> }).enemies;
    if (Array.isArray(cEnemies)) {
      for (const e of cEnemies) {
        e.hp = 0;
        e.alive = false;
        e.state = 'dead';
      }
    }
    shadowLieutenant.phase = 'defeated';
    if (Array.isArray(pagoda.archers)) {
      for (const a of pagoda.archers) {
        const archer = a as { alive: boolean; hp?: number };
        archer.alive = false;
        archer.hp = 0;
      }
    }
    if (pagoda.bell) pagoda.bell.rung = true;
    bossFight.completeEscapeFinale?.(this.player);
    pagoda.setPeacefulDescent?.(true);

    // Mark earlier cutscenes seen so none replay spuriously
    this.cutscenes?.markSeen('bandit_bridge');
    this.banditBridgeCutscene.markSeen();
    this.crimsonSlopeCutscene.markSeen();
    this.pagodaBeckonCutscene.markSeen();
    this.kuroganeEscapeCutscene.markSeen();

    // Place Kael cleanly at the Waterwheel Setup entrance!
    if (this.player.isDead) this.player.revive();
    this.player.x = 28615;
    this.player.y = -784 - this.player.h;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.onGround = true;
    this.player.facing = 1;
    this.player.visualFacing = 1;
    this.player.hp = this.player.maxHp;
    this.player.energy = this.player.maxEnergy;
    this.player.inBattle = false;
    this.player.angryBlend = 0;
    this.lastSafeX = this.player.x;
    this.lastSafeY = this.player.y;

    // Place Mira cleanly alive & smiling right behind Kael!
    elaraRescue.activatePagodaCourtyardReunion?.();
    const er = elaraRescue as unknown as { courtyardArrived?: boolean; courtyardReunionDone?: boolean };
    er.courtyardArrived = true;
    er.courtyardReunionDone = true;
    elaraRescue.elaraX = 28520;
    elaraRescue.customGroundY = -784;
    elaraRescue.facing = 1;
    elaraRescue.visualFacing = 1;

    this.camera.x = clamp(this.player.x - LOGICAL_W * 0.35, 0, WORLD_WIDTH - LOGICAL_W);
    this.camera.y = -1229;
    this.camera.prevX = this.camera.x;

    this.sanitizeAllCharacterRigs();
    pigeonGuide.resetForTeleport(this.player, false);
    this.hud.syncHealthHud();

    if (saveFresh) {
      this.saveSystem.saveCheckpoint(this.player, this.systems, true, {
        x: 28615,
        y: -784 - this.player.h,
      });
    }
  }

  private restoreFromCheckpoint(saved: CheckpointData): boolean {
    const { bastion, pagoda, ground, shadowLieutenant, bossFight } = this.systems;
    const clampedX = clamp(saved.x, 40, WORLD_WIDTH - this.player.w - 40);

    // If reloading anywhere inside the ending part (Moonlit Watermill Cliff, Lantern Pier, River Voyage, or Finale),
    // always restore cleanly at the Waterwheel Setup entrance so every character & puzzle loads fresh & un-frozen!
    if (clampedX >= 28380 || (saved.progress?.bossDefeated && clampedX >= 28340)) {
      this.player.weapon = saved.weapon === 'dual-swords' ? 'dual-swords' : 'unarmed';
      this.spawnAtWaterwheelCliffStart(false);
      return true;
    }

    this.player.x = clampedX;
    this.player.y = saved.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.facing = saved.facing === -1 ? -1 : 1;
    this.player.visualFacing = this.player.facing;
    this.player.maxHp = saved.maxHp || 200;
    this.player.hp = clamp(saved.hp > 0 ? saved.hp : this.player.maxHp, 1, this.player.maxHp);
    this.player.energy = clamp(
      typeof saved.energy === 'number' ? saved.energy : this.player.maxEnergy,
      0,
      this.player.maxEnergy,
    );
    this.player.weapon = saved.weapon === 'dual-swords' ? 'dual-swords' : 'unarmed';
    this.player.onGround = true;

    // Snap Y safely onto valid terrain if needed
    const midX = this.player.x + this.player.w * 0.5;
    if (!Number.isFinite(this.player.y) || this.player.y > 700 || this.player.y < -2800) {
      this.player.y = ground.getSurfaceY(midX, 0) - this.player.h;
    }

    this.lastSafeX = this.player.x;
    this.lastSafeY = this.player.y;

    // Position camera cleanly on the restored zone
    const feetY = this.player.y + this.player.h;
    this.camera.x = clamp(this.player.x - LOGICAL_W * 0.35, 0, WORLD_WIDTH - LOGICAL_W);
    this.camera.prevX = this.camera.x;
    if (this.player.x > 26400 && feetY < bastion.summitY - 58) {
      this.camera.y = clamp(feetY - 520, pagoda.bossArena.y - 578, bastion.summitY - 555);
    } else if (feetY < bastion.summitY + 90) {
      const slopeOff =
        this.player.x > 21100
          ? clamp((bastion.getUpperPlateauY(midX) - bastion.summitY) * 0.45, -24, 34)
          : 0;
      this.camera.y = bastion.summitY - 555 + slopeOff;
    } else {
      this.camera.y = clamp(Math.min(0, feetY - 430), bastion.summitY - 555, 0);
    }

    // Restore major encounter progress flags when present (so Player Mode section gates never re-lock cleared areas!)
    if (saved.progress) {
      const { bandits, elaraRescue, crimsonShinobi } = this.systems;
      if (saved.progress.banditsCleared || clampedX > 21200) {
        bandits.ambushTriggered = true;
        if (Array.isArray(bandits.enemies)) {
          for (const e of bandits.enemies) {
            e.hp = 0;
            e.state = 'dead';
          }
        }
        elaraRescue.state = 'rescued';
      }
      if (saved.progress.shinobiCleared || clampedX > 25360) {
        crimsonShinobi.ambushTriggered = true;
        const cEnemies = (crimsonShinobi as unknown as { enemies?: Array<{ hp: number; alive?: boolean; state?: string }> }).enemies;
        if (Array.isArray(cEnemies)) {
          for (const e of cEnemies) {
            e.hp = 0;
            e.alive = false;
            e.state = 'dead';
          }
        }
      }
      if (saved.progress.miniBossDefeated || clampedX > 25360) {
        shadowLieutenant.phase = 'defeated';
      }
      if (Array.isArray(saved.progress.pagodaNinjasDead) && Array.isArray(pagoda.archers)) {
        for (let i = 0; i < pagoda.archers.length; i++) {
          if (saved.progress.pagodaNinjasDead[i]) {
            const archer = pagoda.archers[i] as { alive: boolean; hp?: number };
            archer.alive = false;
            archer.hp = 0;
          }
        }
      }
      if (saved.progress.pagodaBellRung && pagoda.bell) pagoda.bell.rung = true;
      if (saved.progress.bossDefeated) {
        bossFight.completeEscapeFinale?.(this.player);
        pagoda.setPeacefulDescent?.(true);
        elaraRescue.activatePagodaCourtyardReunion?.();
      }
    }

    // Sanitize & sync all character rigs immediately so nobody spawns frozen or with stale ropes/poses!
    this.sanitizeAllCharacterRigs();
    return clampedX > 520;
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.input.destroy();
    this.viewport.destroy();
    this.gpuWater.destroy();
    this.cutscenes?.destroy();
    this.banditBridgeCutscene.destroy();
    this.crimsonSlopeCutscene.destroy();
    this.pagodaBeckonCutscene.destroy();
    this.lieutenantDuelCutscene.destroy();
    this.kuroganeIntroCutscene.destroy();
    this.kuroganeEscapeCutscene.destroy();
    this.chapterOneFinale.destroy();
    this.miraCutscene.destroy();
    this.tutorial?.destroy();
    this.weaponWheel?.destroy();
    this.sprintHintEl?.remove();
    this.sprintHintEl = null;
    this.bossClueEl?.remove();
    this.bossClueEl = null;
    this.bossHintsBtnEl = null;
    this.bossHintsArrowEl = null;
    this.bossHintsPanelEl?.remove();
    this.bossHintsPanelEl = null;
    this.bossHintsLiveEl = null;
  }

  private resetEncounterAndPlayerCombat(): void {
    const { vines, bastion, pagoda, combat, bandits, crimsonShinobi, shadowLieutenant } = this.systems;
    vines.activeVine = null;
    bastion.activeRope = null;
    if (pagoda.lanternSwing) pagoda.lanternSwing.grabbed = false;
    combat.activeAttack = null;
    combat.dodgeActive = false;
    combat.counterLeapActive = false;
    if (typeof bandits.resetAll === 'function') bandits.resetAll();
    if (typeof crimsonShinobi.resetAll === 'function') crimsonShinobi.resetAll();
    if (typeof shadowLieutenant.resetAll === 'function') shadowLieutenant.resetAll();
  }

  private handleRetryFromStart(): void {
    const { ground, pigeonGuide } = this.systems;
    this.banditBridgeSwordAutoEquipped = false;
    this.cutscenes?.resetSeen('bandit_bridge');
    this.banditBridgeCutscene.resetSeen();
    this.crimsonSlopeCutscene.resetSeen();
    this.pagodaBeckonCutscene.resetSeen();
    this.kuroganeEscapeCutscene.resetSeen();
    this.resetEncounterAndPlayerCombat();
    this.player.x = 200;
    this.player.y = ground.getSurfaceY(200 + this.player.w * 0.5, 0) - this.player.h;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.onGround = true;
    this.player.facing = 1;
    this.player.visualFacing = 1;
    this.player.hp = this.player.maxHp;
    this.player.energy = this.player.maxEnergy;
    this.camera.x = 0;
    this.camera.prevX = 0;
    this.camera.y = 0;
    this.hud.syncHealthHud();
    pigeonGuide.resetForTeleport(this.player, true, 210);
    this.saveSystem.saveCheckpoint(this.player, this.systems);
  }

  private handleRetryFromBridge(): void {
    const { bastion, pigeonGuide } = this.systems;
    this.banditBridgeSwordAutoEquipped = false;
    this.resetEncounterAndPlayerCombat();
    this.player.x = 17680;
    this.player.y = bastion.getUpperPlateauY(17680 + this.player.w * 0.5) - this.player.h;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.onGround = true;
    this.player.facing = 1;
    this.player.visualFacing = 1;
    this.player.hp = this.player.maxHp;
    this.player.energy = this.player.maxEnergy;
    this.camera.x = clamp(this.player.x - LOGICAL_W * 0.35, 0, WORLD_WIDTH - LOGICAL_W);
    this.camera.prevX = this.camera.x;
    this.camera.y = bastion.summitY - 555;
    this.hud.syncHealthHud();
    pigeonGuide.resetForTeleport(this.player, false, 90);
    this.saveSystem.saveCheckpoint(this.player, this.systems);
  }

  private teleportToArea(idx: number): void {
    // Fast-travel teleportation is disabled in Player Mode!
    if (!IS_DEV_MODE) return;
    if (idx === 14) {
      audioManager.unlock();
      audioManager.playUiClick(false);
      this.chapterOneFinale.play(this.systems.riverVoyage.getVoyageStats());
      return;
    }
    const area = AREAS[idx] || (idx >= 10 && idx <= 13 ? AREAS[9] : null);
    if (!area) return;

    if (this.chapterOneFinale.isPlaying()) this.chapterOneFinale.close();
    this.systems.riverVoyage.stopVoyage();
    this.systems.moonlitCliff.launchVoyageRequested = false;
    this.devAutoBossKoStage = 0;
    this.devAutoBossKoTimer = 0;

    const { vines, bastion, pagoda, combat, ground, bossFight, pigeonGuide } = this.systems;
    vines.activeVine = null;
    bastion.activeRope = null;
    if (pagoda.lanternSwing) pagoda.lanternSwing.grabbed = false;
    combat.activeAttack = null;
    combat.dodgeActive = false;
    combat.counterLeapActive = false;
    combat.crouching = false;
    combat.guarding = false;

    this.player.isCrouching = false;
    if (this.player.isDead) {
      this.player.revive();
      this.player.hp = this.player.maxHp;
    }
    this.player.isDodging = false;
    this.player.isGuarding = false;
    this.player.spinAngle = 0;
    this.player.yawAngle = 0;

    if (idx === 6) {
      this.player.x = 15540;
      this.player.y = ground.getTerrainY(this.player.x + this.player.w * 0.5) - this.player.h;
    } else if (idx === 7) {
      this.player.x = 16540;
      this.player.y = bastion.getUpperPlateauY(this.player.x + this.player.w * 0.5) - this.player.h;
      this.cutscenes.resetSeen('bandit_bridge');
      this.banditBridgeCutscene.resetSeen();
    } else if (idx === 8) {
      this.player.x = 17680;
      this.player.y = bastion.getUpperPlateauY(this.player.x + this.player.w * 0.5) - this.player.h;
      this.cutscenes.resetSeen('bandit_bridge');
      this.banditBridgeCutscene.resetSeen();
      if (this.systems.bandits.ambushTriggered) {
        this.systems.bandits.resetAll?.();
      }
    } else if (idx === 9) {
      this.player.x = 23660;
      const surfY =
        (typeof bastion.getSupportY === 'function' ? bastion.getSupportY(this.player.x + this.player.w * 0.5, -740) : null) ??
        bastion.getUpperPlateauY(this.player.x + this.player.w * 0.5);
      this.player.y = surfY - this.player.h;
      this.crimsonSlopeCutscene.resetSeen();
      this.pagodaBeckonCutscene.resetSeen();
      if (this.systems.crimsonShinobi.ambushTriggered) {
        this.systems.crimsonShinobi.resetAll?.();
      }
      if (this.systems.shadowLieutenant.phase !== 'waiting') {
        this.systems.shadowLieutenant.resetAll?.();
      }
    } else if (idx === 10) {
      this.player.x = pagoda.bossArena.x1 + 92;
      this.player.y = pagoda.bossArena.y - this.player.h;
      this.player.facing = 1;
      this.player.hp = this.player.maxHp;
      this.player.energy = Math.max(50, this.player.energy);
      this.kuroganeEscapeCutscene.resetSeen();
      pagoda.setPeacefulDescent?.(false);
      this.systems.elaraRescue.resetCourtyardReunion?.();
      if (!bossFight.defeated && !bossFight.active && !bossFight.dialogueActive) {
        bossFight.resetForRematch();
      } else if (bossFight.defeated) {
        bossFight.resetForRematch();
      }
    } else if (idx === 11) {
      // Dev-only instant Boss KO -> Auto-plays Kael's finishing strike, drops Kurogane HP to 0,
      // and launches the 6-shot Option 1 Rooftop Escape & Giant River Splash finale cutscene!
      this.kuroganeEscapeCutscene.resetSeen();
      pagoda.setPeacefulDescent?.(false);
      this.systems.elaraRescue.resetCourtyardReunion?.();
      bossFight.resetForRematch();
      this.hud.equipWeapon('dual-swords', false);
      this.player.x = pagoda.bossArena.cx - 72;
      this.player.y = pagoda.bossArena.y - this.player.h;
      this.player.facing = 1;
      this.player.visualFacing = 1;
      this.player.inBattle = true;
      this.player.hp = this.player.maxHp;
      this.player.energy = this.player.maxEnergy;

      bossFight.x = pagoda.bossArena.cx + 26;
      bossFight.y = pagoda.bossArena.y;
      bossFight.facing = -1;
      bossFight.dialogueDone = true;
      bossFight.active = true;
      bossFight.hp = 12;
      bossFight.trailHp = 12;
      bossFight.unguardedTimer = 3.5;
      bossFight.decisionTimer = 3.0;

      this.devAutoBossKoStage = 1;
      this.devAutoBossKoTimer = 0.24;
    } else if (idx === 12) {
      // Dev Fast-Travel: Moonlit Winch Cliff (Waterwheel Setup — cleanly reset & un-frozen!)
      this.hud.equipWeapon('dual-swords', false);
      this.spawnAtWaterwheelCliffStart(false);
      audioManager.unlock();
      audioManager.playUiClick(false);
      this.saveSystem.saveCheckpoint(this.player, this.systems);
      return;
    } else if (idx === 13) {
      // Dev Fast-Travel: Great Moonlit River Valley & Lantern Pier (Ultra-Realistic PixiJS Night Water!)
      const { moonlitCliff } = this.systems;
      moonlitCliff.unlockAllForRiverPreview();
      bossFight.completeEscapeFinale?.(this.player);
      pagoda.setPeacefulDescent?.(true);
      this.systems.elaraRescue.activatePagodaCourtyardReunion?.();
      {
        const er = this.systems.elaraRescue as unknown as {
          courtyardArrived?: boolean;
          courtyardReunionDone?: boolean;
        };
        er.courtyardArrived = true;
        er.courtyardReunionDone = true;
      }
      this.systems.elaraRescue.elaraX = 29865;
      this.systems.elaraRescue.customGroundY = 260;
      this.player.x = 29960;
      this.player.y = 260 - this.player.h;
      this.player.facing = 1;
      this.player.visualFacing = 1;
      this.player.hp = this.player.maxHp;
      this.camera.x = clamp(this.player.x - LOGICAL_W * 0.28, 0, WORLD_WIDTH - LOGICAL_W);
      this.camera.y = -185;
      this.camera.prevX = this.camera.x;
    } else {
      this.player.x = Math.max(120, area.x1 + 120);
      this.player.y = ground.getSurfaceY(this.player.x + this.player.w * 0.5, 0) - this.player.h;
    }

    this.player.vx = 0;
    this.player.vy = 0;
    this.player.onGround = true;

    this.camera.x =
      idx === 10 || idx === 11
        ? clamp(pagoda.bossArena.cx - LOGICAL_W * 0.5, 0, WORLD_WIDTH - LOGICAL_W)
        : clamp(this.player.x - LOGICAL_W * 0.35, 0, WORLD_WIDTH - LOGICAL_W);
    this.camera.prevX = this.camera.x;
    this.camera.y =
      idx === 10 || idx === 11
        ? pagoda.bossArena.y - 578
        : idx === 12
          ? -1229
          : idx === 13
            ? -185
            : idx === 9
              ? bastion.getUpperPlateauY(this.player.x + this.player.w * 0.5) - 280
              : idx === 7 || idx === 8
                ? bastion.summitY - 555
                : clamp(Math.min(0, this.player.y + this.player.h - 430), bastion.summitY - 555, 0);

    audioManager.unlock();
    audioManager.playUiClick(false);
    this.sanitizeAllCharacterRigs();
    pigeonGuide.resetForTeleport(this.player, idx === 0, idx === 0 ? 210 : undefined);
    this.saveSystem.saveCheckpoint(this.player, this.systems);
  }

  private loop(ts: number): void {
    this.rafId = requestAnimationFrame((nextTs) => this.loop(nextTs));

    // Cleanly pause simulation while a story cutscene, Fight Guide, or Radial Weapon Wheel is open (zero dt spike!)
    if (
      this.cutscenes?.isPlaying() ||
      this.banditBridgeCutscene.isPlaying() ||
      this.crimsonSlopeCutscene.isPlaying() ||
      this.pagodaBeckonCutscene.isPlaying() ||
      this.lieutenantDuelCutscene.isPlaying() ||
      this.kuroganeIntroCutscene.isPlaying() ||
      this.kuroganeEscapeCutscene.isPlaying() ||
      this.chapterOneFinale.isPlaying() ||
      this.miraCutscene.isPlaying() ||
      this.tutorial?.isPaused() ||
      this.weaponWheel?.isOpen() ||
      this.bossHintsOpen
    ) {
      this.setSprintHintVisible(false);
      if (!this.bossHintsOpen) {
        this.setBossClueVisible(false);
      }
      this.mobileControls.sync({
        hidden: true,
        energy: this.player.energy,
        inRiverVoyage: false,
        isRidingBoat: false,
        facing: this.player.facing,
      });
      this.lastTime = ts;
      this.input.clearEdgeTriggers();
      return;
    }

    const {
      ground,
      rivers,
      obstacles,
      bastion,
      pagoda,
      moonlitCliff,
      riverVoyage,
      vines,
      combat,
      aerialCombo,
      bandits,
      crimsonShinobi,
      shadowLieutenant,
      bossFight,
      elaraRescue,
      forest,
      pigeonGuide,
    } = this.systems;
    const player = this.player;
    const keys = this.input.keys;

    const frameStartMs = performance.now();
    const rawMs = ts - this.lastTime;
    const rawDt = clamp(rawMs / 1000, 0.0005, 0.05);
    if (combat.slowMoTimer > 0) combat.slowMoTimer = Math.max(0, combat.slowMoTimer - rawDt);
    const dt = rawDt * (typeof combat.getTimeScale === 'function' ? combat.getTimeScale() : 1);
    this.lastTime = ts;
    this.time += dt;

    // 0. AREA 12 — GREAT MOONLIT RIVER VOYAGE (Interactive Boat Gameplay: Ideas 1 + 2 + 4!)
    if (moonlitCliff.launchVoyageRequested) {
      moonlitCliff.launchVoyageRequested = false;
      riverVoyage.startVoyage(player, elaraRescue);
      this.input.clearEdgeTriggers();
    }
    if (riverVoyage.isActive()) {
      this.setSprintHintVisible(false);
      this.setBossClueVisible(false);
      this.input.syncDirectionalHold(ts);
      riverVoyage.update(dt, player, keys, this.time, combat, aerialCombo, elaraRescue, pigeonGuide);
      if (riverVoyage.consumeFinaleTrigger()) {
        this.chapterOneFinale.play(riverVoyage.getVoyageStats());
        this.lastTime = ts;
        return;
      }
      riverVoyage.syncPigeon(dt, pigeonGuide, this.time);
      (pigeonGuide as unknown as { _syncTimerDom?: (force: boolean, p: typeof player) => void })._syncTimerDom?.(
        false,
        player,
      );
      this.input.clearEdgeTriggers();

      this.hud.updateEnergyRegen(dt);
      this.hud.syncHealthHud();
      audioManager.updateAmbience(dt, 30500, 120, this.time, false);

      const shake = riverVoyage.getScreenShake();
      const shakeX = shake > 0.2 ? Math.sin(this.time * 88) * shake : 0;
      const shakeY = shake > 0.2 ? Math.cos(this.time * 102) * shake * 0.65 : 0;
      const camX = riverVoyage.getCameraX() + shakeX;
      const camY = riverVoyage.getCameraY() + shakeY;
      this.camera.prevX = this.camera.x;
      this.camera.x = camX;
      this.camera.y = camY;

      this.skyRenderer.render(this.ctx, forest, camX, camY, this.time, false, 1);
      riverVoyage.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, this.time);

      elaraRescue.syncSVG(camX, camY, LOGICAL_W, LOGICAL_H);
      player.syncSVG(camX, camY);

      this.gpuWater.render({
        camX,
        camY,
        time: this.time,
        playerX: player.x,
        playerY: player.y,
        playerW: player.w,
        playerH: player.h,
        playerVx: player.vx,
        playerVy: player.vy,
        isSwimming: riverVoyage.isKaelInWater(),
      });

      this.fgCtx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
      this.fgCtx.save();
      this.fgCtx.translate(0, -camY);
      combat.renderFX(this.fgCtx, camX, player);
      aerialCombo.renderFX(this.fgCtx, camX, player);
      this.fgCtx.restore();

      pigeonGuide.render(this.fgCtx, camX, camY, LOGICAL_W, LOGICAL_H, this.time);
      riverVoyage.renderFrontFX(this.fgCtx, camX, camY, LOGICAL_W, LOGICAL_H, this.time);

      const vFlash = riverVoyage.getDamageFlash();
      if (vFlash > 0) {
        this.fgCtx.fillStyle = `rgba(175, 22, 34, ${(vFlash * 0.42).toFixed(2)})`;
        this.fgCtx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      }

      this.hud.sampleFps(ts, performance.now() - frameStartMs);
      this.hud.syncStatusAndToasts();
      this.mobileControls.sync({
        hidden: false,
        energy: player.energy,
        inRiverVoyage: true,
        isRidingBoat: riverVoyage.isKaelRidingBoat(),
        facing: player.facing,
      });
      return;
    }

    // 1. Directional hold/tap sync & proximity flags
    this.input.syncDirectionalHold(ts);
    const pxNow = player.x;
    const pyNow = player.y;
    const nearVines = pxNow > 7200 && pxNow < 11200 && pyNow > -320;
    const nearBastion = pxNow > 15000;
    const nearBandits = pxNow > 16800 && pxNow < 22400 && pyNow < -420;
    const miraReunionDone = !!(elaraRescue as unknown as { courtyardReunionDone?: boolean }).courtyardReunionDone;
    const nearElara =
      (pxNow > 18400 && pxNow < 22800 && pyNow < -420) ||
      (!!elaraRescue.courtyardMode &&
        pxNow > 25000 &&
        (pxNow <= 28260 || (IS_PLAYER_MODE && !miraReunionDone && pxNow <= 28380)));
    const nearShinobi = pxNow > 22200 && pxNow < 26000 && pyNow < -420;
    const nearPagoda = pxNow > 25000 && pxNow < 28900;
    const nearMoonlitCliff = pxNow > 28260;
    const onLowerWorld = pxNow < 16200 && pyNow > -320;

    pigeonGuide.update(dt, player, keys, this.time, this.camera.x, this.camera.y, LOGICAL_W);
    const pigeonBlocking = pigeonGuide.isBlockingControls();
    const isVineSwinging =
      !pigeonBlocking && (nearVines || vines.isSwinging()) && vines.update(dt, player, keys, this.time);
    const isCliffRopeSwinging =
      !pigeonBlocking &&
      !isVineSwinging &&
      (nearMoonlitCliff || moonlitCliff.isSwingingRope()) &&
      moonlitCliff.updateRopeSwing(dt, player, keys);
    const isSwinging = isVineSwinging || isCliffRopeSwinging;
    const isClimbing =
      !pigeonBlocking &&
      !isSwinging &&
      (nearBastion || bastion.isClimbingRope()) &&
      bastion.updateRopeClimb(dt, player, keys, this.time);

    // 2. Player movement, combat & world interactions
    if (player.isDead || pigeonBlocking || bossFight.playerDead) {
      ground.setActorFeetY(player.y + player.h);
      if (player.isDead) {
        player.updateDeath(dt);
      } else if (!bossFight.playerDead) {
        player.update(dt, CALM_KEYS);
      }
      this.input.clearEdgeTriggers();
    } else if (isSwinging) {
      player.animTime += dt;
      stepBlink(player.blink, dt);
      player.squashX = lerp(player.squashX, 1, Math.min(1, dt * 14));
      player.squashY = lerp(player.squashY, 1, Math.min(1, dt * 14));
      player.visualFacing = lerp(player.visualFacing, player.facing, Math.min(1, dt * 15));
      const sw = isCliffRopeSwinging
        ? moonlitCliff.getRopeSwingAngle() * 34
        : vines.activeVine
          ? vines.activeVine.angle * 34
          : 0;
      const blend = Math.min(1, dt * 22);
      const hangPose: KaelPose = {
        bobY: 0,
        torsoLean: -sw * 0.65 * player.facing,
        headTilt: -10,
        secondary: -24 - sw * 0.75,
        katanaAngle: 12,
        fHip: -32 + sw * 0.35,
        fKnee: 64,
        bHip: 18 + sw * 0.35,
        bKnee: 62,
        fShoulder: -168,
        fElbow: -14,
        bShoulder: -160,
        bElbow: -12,
      };
      for (const k of POSE_KEYS) {
        player.pose[k] = lerp(player.pose[k], hangPose[k], blend);
      }
      if (isCliffRopeSwinging) {
        moonlitCliff.update(dt, player, keys, this.time, combat, aerialCombo);
        elaraRescue.syncWithMoonlitCliff?.(dt, player, moonlitCliff, this.time);
      }
      this.input.clearEdgeTriggers();
    } else if (isClimbing) {
      player.animTime += dt;
      stepBlink(player.blink, dt);
      player.squashX = lerp(player.squashX, 1, Math.min(1, dt * 14));
      player.squashY = lerp(player.squashY, 1, Math.min(1, dt * 14));
      player.visualFacing = player.facing;
      bastion.updateTraps(dt, player, this.time);
      this.input.clearEdgeTriggers();
    } else {
      ground.setActorFeetY(player.y + player.h);
      player.isUnderLowCeiling = onLowerWorld ? obstacles.isUnderLowCeiling(player) : false;
      if (nearElara) elaraRescue.update(dt, player, keys, this.time);
      if (elaraRescue.pendingKeyCutscene) {
        elaraRescue.pendingKeyCutscene = false;
        player.vx = 0;
        this.miraCutscene.play();
        this.lastTime = ts;
        return;
      }
      const swingingLantern = nearPagoda
        ? pagoda.update(dt, player, keys, this.time, combat, aerialCombo)
        : false;

      if (swingingLantern) {
        player.animTime += dt;
        stepBlink(player.blink, dt);
        player.squashX = lerp(player.squashX, 1, Math.min(1, dt * 14));
        player.squashY = lerp(player.squashY, 1, Math.min(1, dt * 14));
      } else if (elaraRescue.isCuttingRopes()) {
        player.animTime += dt;
        stepBlink(player.blink, dt);
        player.squashX = lerp(player.squashX, 1, Math.min(1, dt * 14));
        player.squashY = lerp(player.squashY, 1, Math.min(1, dt * 14));
        elaraRescue.applyKaelPose(player, dt);
      } else if (
        elaraRescue.isDialogueActive() ||
        bossFight.isDialogueActive() ||
        shadowLieutenant.isDialogueActive()
      ) {
        player.update(dt, CALM_KEYS);
      } else {
        const suppressGuardForRescue =
          elaraRescue.isNearRescue(player) ||
          !!(pagoda.bell && pagoda.bell.nearPlayer) ||
          !!(typeof bossFight.canInteract === 'function' && bossFight.canInteract(player)) ||
          !!(
            typeof shadowLieutenant.canInteract === 'function' &&
            shadowLieutenant.canInteract(player)
          );

        let combatKeys: InputState = keys;
        if (suppressGuardForRescue) {
          COMBAT_KEYS_SCRATCH.left = keys.left;
          COMBAT_KEYS_SCRATCH.right = keys.right;
          COMBAT_KEYS_SCRATCH.up = keys.up;
          COMBAT_KEYS_SCRATCH.down = keys.down;
          COMBAT_KEYS_SCRATCH.shift = keys.shift;
          COMBAT_KEYS_SCRATCH.jumpHeld = keys.jumpHeld;
          COMBAT_KEYS_SCRATCH.jumpPressed = keys.jumpPressed;
          COMBAT_KEYS_SCRATCH.interact = false;
          COMBAT_KEYS_SCRATCH.fightHeld = keys.fightHeld;
          COMBAT_KEYS_SCRATCH.fightPressed = keys.fightPressed;
          COMBAT_KEYS_SCRATCH.aerialPressed = keys.aerialPressed;
          COMBAT_KEYS_SCRATCH.dodgeDir = keys.dodgeDir;
          COMBAT_KEYS_SCRATCH.dodgeFacing = keys.dodgeFacing;
          combatKeys = COMBAT_KEYS_SCRATCH;
        }

        if (this.devAutoBossKoStage > 0) {
          this.devAutoBossKoTimer -= dt;
          if (this.devAutoBossKoStage === 1 && this.devAutoBossKoTimer <= 0) {
            // Auto-swing Kael's finishing Twin Short Sword strike!
            combatKeys.fightPressed = true;
            combatKeys.fightHeld = true;
            this.devAutoBossKoStage = 2;
            this.devAutoBossKoTimer = 0.14;
          } else if (this.devAutoBossKoStage === 2 && this.devAutoBossKoTimer <= 0) {
            // Ensure Kurogane's HP hits 0 cleanly right on the strike impact so the finale cutscene auto-launches!
            this.devAutoBossKoStage = 0;
            if (bossFight.active && !bossFight.defeated) {
              bossFight._receivePlayerHit?.(player, 80, true, 'HEAVY');
            }
          }
        }
        aerialCombo.update(dt, player, combatKeys, combat);
        if (!aerialCombo.isActive()) combat.update(dt, player, combatKeys);
        player.update(dt, keys);
        bandits.resolvePlayerBodyCollisions(player);
        crimsonShinobi.resolvePlayerBodyCollisions(player);
        shadowLieutenant.resolvePlayerBodyCollision(player);
        if (!aerialCombo.applyPose(player, dt)) combat.applyPose(player, dt);
      }
      this.input.clearEdgeTriggers();

      player.isAttacking = !!(combat.isAttacking() || aerialCombo.isActive());
      if (player.isAttacking) {
        player.angryTimer = 2.4;
      } else if (player.angryTimer > 0) {
        player.angryTimer = Math.max(0, player.angryTimer - dt);
      }

      if (combat.recoilTimer > 0 && !player.isAttacking && !player.isDead) {
        const rp = Math.sin((combat.recoilTimer / combat.recoilDur) * Math.PI);
        player.pose.torsoLean -= rp * 12;
        player.pose.headTilt -= rp * 10;
        player.pose.secondary += rp * 18;
      }

      const targetAngry = player.angryTimer > 0 ? 1 : 0;
      player.angryBlend = lerp(player.angryBlend, targetAngry, Math.min(1, dt * (targetAngry ? 18 : 4.5)));

      this.hud.updateEnergyRegen(dt);

      if (onLowerWorld) obstacles.resolveSolidCollisions(player);
      if (nearBastion) {
        bastion.resolveWallCollisions(player);
        bastion.updateTraps(dt, player, this.time);
      }

      // Trigger 5-Shot Real In-Engine Bandit Bridge Confrontation Cutscene right as Kael arrives at Bandit Bridge!
      if (
        !this.banditBridgeCutscene.hasSeen() &&
        !player.isDead &&
        !bandits.ambushTriggered &&
        bandits.getAliveCount() > 0 &&
        player.x + player.w * 0.5 >= 17620 &&
        player.y + player.h < -520
      ) {
        player.vx = 0;
        this.banditBridgeCutscene.play();
        this.lastTime = ts;
        return;
      }

      if (nearBandits || bandits.ambushTriggered) bandits.update(dt, player, this.time);

      // Trigger 5-Shot Real In-Engine Crimson Slope Cutscene right as Kael reaches Crimson Arched Bridge!
      if (
        !this.crimsonSlopeCutscene.hasSeen() &&
        !player.isDead &&
        !crimsonShinobi.ambushTriggered &&
        (typeof crimsonShinobi.getAliveCount === 'function' ? crimsonShinobi.getAliveCount() > 0 : true) &&
        player.x + player.w * 0.5 >= 23540 &&
        player.y + player.h < -520
      ) {
        player.vx = 0;
        this.crimsonSlopeCutscene.play();
        this.lastTime = ts;
        return;
      }

      if (nearShinobi || crimsonShinobi.ambushTriggered) crimsonShinobi.update(dt, player, this.time);
      if (nearShinobi || shadowLieutenant.phase !== 'waiting') {
        shadowLieutenant.update(dt, player, keys, this.time);
      }
      if (shadowLieutenant.pendingCutscene) {
        shadowLieutenant.pendingCutscene = false;
        player.vx = 0;
        this.lieutenantDuelCutscene.play();
        this.lastTime = ts;
        return;
      }
      // After Shadow Blade Lieutenant (Ninja Leader) is defeated, launch Kael's First-Person POV Cutscene
      // looking up at Commander Kurogane silhouetted against the blazing sunset on the Pagoda Roof!
      if (
        !this.pagodaBeckonCutscene.hasSeen() &&
        !player.isDead &&
        shadowLieutenant.phase === 'defeated' &&
        (shadowLieutenant.deadTimer ?? 0) >= 1.55
      ) {
        player.vx = 0;
        this.pagodaBeckonCutscene.play();
        this.lastTime = ts;
        return;
      }
      if (nearPagoda || bossFight.active || bossFight.dialogueActive || bossFight.defeated) {
        bossFight.update(dt, player, keys, this.time, combat);
      }
      if (bossFight.pendingIntroCutscene) {
        bossFight.pendingIntroCutscene = false;
        player.vx = 0;
        this.kuroganeIntroCutscene.play();
        this.lastTime = ts;
        return;
      }
      // Option 1 Chapter 1 Finale: Right after Commander Kurogane is defeated on the Pagoda Roof,
      // play the 6-shot Rooftop Counter -> 7-Story Leap -> Giant River Splash Escape & Chaos Key Claim cutscene!
      if (
        !this.kuroganeEscapeCutscene.hasSeen() &&
        !player.isDead &&
        bossFight.defeated &&
        !bossFight.escapedToRiver &&
        (bossFight.victoryTimer ?? 0) >= 0.45
      ) {
        player.vx = 0;
        this.kuroganeEscapeCutscene.play();
        this.lastTime = ts;
        return;
      }
      // Player Mode Section-Wise Progression Validation:
      // Each major section MUST be completed before entering the next (Bandits + Mira -> Crimson Shinobi + Shadow Lieutenant -> Pagoda -> Commander Kurogane -> Moonlit Cliff)!
      // (Developer Mode stays 100% unlocked so devs can walk or fast-travel anywhere freely.)
      if (IS_PLAYER_MODE && player.y + player.h < -400) {
        this.enforcePlayerModeSectionGates(player);
      }

      if (nearMoonlitCliff) {
        moonlitCliff.update(dt, player, keys, this.time, combat, aerialCombo);
        const reunionDone = !!(elaraRescue as unknown as { courtyardReunionDone?: boolean }).courtyardReunionDone;
        if (bossFight.defeated && (!IS_PLAYER_MODE || reunionDone)) {
          elaraRescue.syncWithMoonlitCliff?.(dt, player, moonlitCliff, this.time);
        }
      }
      if (onLowerWorld) {
        rivers.resolveBankCollisions(player, ground);
        const hazardResult = rivers.checkWaterHazard(player, ground, dt);
        if (hazardResult === 'dead') {
          this.camera.x = clamp(player.x - LOGICAL_W * 0.35, 0, WORLD_WIDTH - LOGICAL_W);
          this.camera.y = 0;
          this.camera.prevX = this.camera.x;
        }
      }
    }

    // 3. Self-healing bounds guard & periodic checkpoint save
    if (!Number.isFinite(player.x) || !Number.isFinite(player.y)) {
      player.x = this.lastSafeX;
      player.y = this.lastSafeY;
      player.vx = 0;
      player.vy = 0;
    } else {
      this.lastSafeX = player.x;
      this.lastSafeY = player.y;
      this.checkpointTimer += dt;
      if (this.checkpointTimer >= 5.0 && !combat.isAttacking()) {
        this.checkpointTimer = 0;
        this.saveSystem.saveCheckpoint(player, this.systems);
      }
    }

    // Automatically draw Kael's Twin Short Swords when entering the Bandit Bridge Ambush!
    const banditBridgeFightActive = !!(
      bandits.ambushTriggered &&
      bandits.getAliveCount() > 0 &&
      player.x > 17200 &&
      player.y < -520
    );
    if (banditBridgeFightActive && !this.banditBridgeSwordAutoEquipped) {
      this.banditBridgeSwordAutoEquipped = true;
      if (player.weapon !== 'dual-swords') {
        this.hud.equipWeapon('dual-swords', false);
        audioManager.playWeaponSwitch(true);
      }
    }

    const inBossDuel = bossFight.isBossActive() || bossFight.isDialogueActive();
    const inBattle =
      inBossDuel ||
      !!(bandits.ambushTriggered && bandits.getAliveCount() > 0 && player.x > 17200 && player.y < -520) ||
      crimsonShinobi.isActive() ||
      shadowLieutenant.isActive() ||
      moonlitCliff.hasActiveWatchmenCombat(player);
    player.inBattle = inBattle;

    const shinobiAlive =
      typeof crimsonShinobi.getAliveCount === 'function'
        ? crimsonShinobi.getAliveCount()
        : crimsonShinobi.enemies
          ? crimsonShinobi.enemies.filter((e) => e.hp > 0).length
          : 0;
    const totalAliveNow =
      bandits.getAliveCount() +
      shinobiAlive +
      (shadowLieutenant.phase !== 'defeated' ? 1 : 0) +
      (!bossFight.defeated ? 1 : 0);
    if (this.prevAliveEnemies !== -1 && totalAliveNow < this.prevAliveEnemies && !player.isDead) {
      combat.triggerKoSlowMo();
    }
    this.prevAliveEnemies = totalAliveNow;

    if (!inBossDuel) this.hud.updateHealthRegen(dt, inBattle);
    this.hud.syncHealthHud();
    audioManager.updateAmbience(dt, player.x + player.w * 0.5, player.y, this.time, inBattle);

    // 4. Camera framing & shake
    this.camera.prevX = this.camera.x;
    const bossShakeX =
      (bossFight.screenShake > 0.2 ? Math.sin(this.time * 95) * bossFight.screenShake : 0) +
      (combat.camKickX || 0);
    const bossShakeY =
      (bossFight.screenShake > 0.2 ? Math.cos(this.time * 112) * bossFight.screenShake * 0.65 : 0) +
      (combat.camKickY || 0);

    const targetCamX = inBossDuel
      ? clamp(lerp(pagoda.bossArena.cx, (player.x + bossFight.x) * 0.5, 0.35) - LOGICAL_W * 0.5, 0, WORLD_WIDTH - LOGICAL_W)
      : clamp(player.x + player.facing * 56 - LOGICAL_W * 0.4, 0, WORLD_WIDTH - LOGICAL_W);
    this.camera.x = lerp(this.camera.x, targetCamX, 1 - Math.exp(-6.2 * dt)) + bossShakeX;

    const feetYNow = player.y + player.h;
    const onSummitRatio = clamp((bastion.summitY + 84 - feetYNow) / 70, 0, 1);
    const highlandHorizonBlend = onSummitRatio * clamp((player.x - 16050) / 360, 0, 1);
    const climbCamY = clamp(Math.min(0, feetYNow - 430), bastion.summitY - 555, 0);
    const area10SlopeOff =
      player.x > 21100
        ? clamp((bastion.getUpperPlateauY(player.x + player.w * 0.5) - bastion.summitY) * 0.45, -24, 34)
        : 0;
    const pagodaClimbCamY = inBossDuel
      ? pagoda.bossArena.y - 578
      : player.x > 28280
        ? clamp(feetYNow - 445, -1960, -185)
        : player.x > 26400 && feetYNow < bastion.summitY - 58
          ? clamp(feetYNow - 520, pagoda.bossArena.y - 578, bastion.summitY - 555)
          : bastion.summitY - 555 + area10SlopeOff;
    const targetCamY = player.x > 28280 ? pagodaClimbCamY : lerp(climbCamY, pagodaClimbCamY, onSummitRatio);
    this.camera.y = lerp(this.camera.y, targetCamY, 1 - Math.exp(-5.4 * dt)) + bossShakeY;
    const camDeltaX = this.camera.x - this.camera.prevX;

    // 5. Structured 9-Layer Rendering Pipeline
    const camX = this.camera.x;
    const camY = this.camera.y;

    this.skyRenderer.render(this.ctx, forest, camX, camY, this.time, inBossDuel, highlandHorizonBlend);

    const lowerWorldVisible = camY > -540 && camX < 17500;
    if (lowerWorldVisible) {
      this.ctx.save();
      this.ctx.translate(0, -camY);
      forest.renderMidForest(this.ctx, camX, LOGICAL_W, this.time);
      rivers.renderBack(this.ctx, camX, LOGICAL_W, LOGICAL_H, this.time);
      obstacles.renderBack(this.ctx, camX, LOGICAL_W, this.time);
      ground.render(this.ctx, camX, LOGICAL_W, LOGICAL_H, this.time);
      forest.renderGroundShadows(this.ctx, camX, LOGICAL_W);
      rivers.renderStructures(this.ctx, camX, LOGICAL_W, this.time, ground);
      vines.render(this.ctx, camX, LOGICAL_W, this.time);
      obstacles.renderObstacles(this.ctx, camX, LOGICAL_W, this.time);
      forest.renderGroundFlowers(this.ctx, camX, LOGICAL_W, false, this.time);
      this.ctx.restore();
    }

    const skipLowerHighland = inBossDuel && camY < -1100;
    const bastionInView = !skipLowerHighland && camX > 14600 && camX < 29950 && camY < 180;
    const pagodaInView = camX > 25000 && camX < 28820 && camY < -420;
    const cliffInView = camX > 27100;
    const banditsInView = !skipLowerHighland && camX > 16800 && camX < 22400;
    const elaraInView =
      !skipLowerHighland &&
      ((camX > 18400 && camX < 22800) || (!!elaraRescue.courtyardMode && (pagodaInView || cliffInView)));
    const shinobiInView = !skipLowerHighland && camX > 22000 && camX < 26200;

    if (bastionInView) bastion.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, this.time);
    if (cliffInView) moonlitCliff.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, this.time);
    if (elaraInView) elaraRescue.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, this.time);
    if (pagodaInView) {
      pagoda.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, this.time);
      bossFight.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, this.time);
    }

    ground.setActorFeetY(player.y + player.h);
    this.ctx.save();
    this.ctx.translate(0, -camY);
    if (banditsInView) bandits.renderShadows(this.ctx, camX);
    if (shinobiInView) {
      crimsonShinobi.renderShadows(this.ctx, camX);
      shadowLieutenant.renderShadows(this.ctx, camX);
    }
    if (
      !vines.isSwinging() &&
      !bastion.isClimbingRope() &&
      !pagoda.isSwingingLantern() &&
      !moonlitCliff.isSwingingRope()
    ) {
      player.drawShadow(this.ctx, camX);
    }
    this.ctx.restore();

    if (banditsInView || bandits.ambushTriggered) bandits.syncSVGs(camX, camY, LOGICAL_W, LOGICAL_H, dt);
    if (elaraInView) elaraRescue.syncSVG(camX, camY, LOGICAL_W, LOGICAL_H);
    if (shinobiInView) crimsonShinobi.syncSVGs(camX, camY, LOGICAL_W, LOGICAL_H, dt);
    if (pagodaInView) {
      pagoda.syncSVGs(camX, camY, LOGICAL_W, LOGICAL_H, dt);
      bossFight.syncSVG(camX, camY, LOGICAL_W, LOGICAL_H, dt);
    }
    player.syncSVG(camX, camY);

    // LAYER 7B — PixiJS v8 WebGL Hybrid GPU Anime Water Shader Pass (0.0ms when off-screen!)
    const crimsonPondWaterY =
      typeof bastion._getBasePlateauY === 'function'
        ? bastion._getBasePlateauY(24220) + 16
        : undefined;
    this.gpuWater.render({
      camX,
      camY,
      time: this.time,
      playerX: player.x,
      playerY: player.y,
      playerW: player.w,
      playerH: player.h,
      playerVx: player.vx,
      playerVy: player.vy,
      isSwimming: player.isSwimming,
      crimsonPondWaterY,
      crocodileWakes: typeof rivers.getCrocodileWakes === 'function' ? rivers.getCrocodileWakes() : undefined,
      millWaterfall: moonlitCliff.getMillWaterfallBounds(),
      millSpillway: moonlitCliff.getMillSpillwayBounds(),
    });

    // Foreground Canvas (z:3)
    this.fgCtx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
    this.fgCtx.save();
    this.fgCtx.translate(0, -camY);
    if (lowerWorldVisible) vines.renderFrontGrip(this.fgCtx, camX, player);
    if (bastionInView) bastion.renderFrontRopeGrip(this.fgCtx, camX, player, this.time);
    combat.renderFX(this.fgCtx, camX, player);
    aerialCombo.renderFX(this.fgCtx, camX, player);
    if (banditsInView) bandits.renderWorldFX(this.fgCtx, camX, LOGICAL_W);
    if (shinobiInView) {
      crimsonShinobi.renderWorldFX(this.fgCtx, camX, LOGICAL_W);
      shadowLieutenant.renderWorldFX(this.fgCtx, camX, LOGICAL_W);
    }
    if (lowerWorldVisible) {
      obstacles.renderFront(this.fgCtx, camX, LOGICAL_W, this.time);
      forest.renderGroundFlowers(this.fgCtx, camX, LOGICAL_W, true, this.time);
      rivers.renderFront(this.fgCtx, camX, LOGICAL_W, this.time);
    }
    if (bastionInView) bastion.renderFrontHighlandFlowers(this.fgCtx, camX, LOGICAL_W, this.time);
    this.fgCtx.restore();

    if (!skipLowerHighland && camX < 27900 && (camY > -260 || highlandHorizonBlend > 0.35)) {
      forest.renderForegroundBranches(this.fgCtx, camX, LOGICAL_W, this.time);
    }
    if (camX < 28450) {
      forest.renderParticlesAndLighting(this.fgCtx, camX, camDeltaX, LOGICAL_W, LOGICAL_H, dt, this.time);
    }

    if (!bossFight.isBossActive()) {
      if (banditsInView) bandits.renderScreenHUD(this.fgCtx, LOGICAL_W);
      if (shinobiInView) {
        crimsonShinobi.renderScreenHUD(this.fgCtx, LOGICAL_W);
        shadowLieutenant.renderScreenHUD(this.fgCtx, LOGICAL_W, LOGICAL_H);
      }
      if (pagodaInView) pagoda.renderFrontHUD(this.fgCtx, camX, camY, LOGICAL_W, LOGICAL_H, this.time);
    }
    if (elaraInView) elaraRescue.renderFrontFX(this.fgCtx, camX, camY, LOGICAL_W, LOGICAL_H, this.time);
    if (cliffInView) moonlitCliff.renderFrontFX(this.fgCtx, camX, camY, LOGICAL_W, LOGICAL_H, this.time, player);
    if (IS_PLAYER_MODE) {
      this.drawPlayerModeSectionGates(this.fgCtx, camX, camY, this.time);
    }
    if (pagodaInView) bossFight.renderFrontFX(this.fgCtx, camX, camY, LOGICAL_W, LOGICAL_H, this.time);
    player.drawDeathFX(this.fgCtx, camX, camY);
    if (!skipLowerHighland) pigeonGuide.render(this.fgCtx, camX, camY, LOGICAL_W, LOGICAL_H, this.time);

    const deathVignette = player.isDead ? clamp(player.deathTimer / 0.85, 0, 1) * 0.32 : 0;
    const flashAlpha = Math.max(
      deathVignette,
      rivers.deathFlashTimer || 0,
      bastion.trapFlashTimer || 0,
      bandits.damageFlashTimer || 0,
      crimsonShinobi.damageFlashTimer || 0,
      shadowLieutenant.damageFlashTimer || 0,
      pagoda.flashTimer || 0,
      bossFight.damageFlashTimer || 0,
      moonlitCliff.damageFlashTimer || 0,
    );
    if (flashAlpha > 0) {
      this.fgCtx.fillStyle = `rgba(175, 22, 34, ${(flashAlpha * 0.45).toFixed(2)})`;
      this.fgCtx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    }

    this.hud.sampleFps(ts, performance.now() - frameStartMs);
    this.hud.syncStatusAndToasts();
    this.updateBossClueBox();
    this.updateSprintHint(dt, keys);
    this.mobileControls.sync({
      hidden:
        player.isDead ||
        pigeonGuide.isBlockingControls() ||
        elaraRescue.isDialogueActive() ||
        bossFight.isDialogueActive() ||
        shadowLieutenant.isDialogueActive(),
      energy: player.energy,
      inRiverVoyage: false,
      isRidingBoat: false,
      facing: player.facing,
      canvasDialogueActive:
        bossFight.isDialogueActive() || shadowLieutenant.isDialogueActive(),
      hasInteractPrompt:
        elaraRescue.isNearRescue(player) ||
        !!(typeof bossFight.canInteract === 'function' && bossFight.canInteract(player)) ||
        !!(typeof shadowLieutenant.canInteract === 'function' && shadowLieutenant.canInteract(player)) ||
        !!moonlitCliff.ferryPromptActive,
    });
    this.tutorial?.checkTriggers(player, this.systems);
  }

  private mountBossClueBox(): void {
    if (typeof document === 'undefined' || this.bossClueEl) return;

    // Inject lightweight CSS keyframes ONCE for the sleek animated Hints pointer arrow & soft pulse
    if (!document.getElementById('boss-hints-anim-style')) {
      const st = document.createElement('style');
      st.id = 'boss-hints-anim-style';
      st.textContent = `
        @keyframes bossHintsArrowBounce {
          0%, 100% { transform: translateX(0px); opacity: 0.92; }
          50% { transform: translateX(8px); opacity: 1; }
        }
        @keyframes bossHintsBtnGlow {
          0%, 100% { box-shadow: 0 0 0 0 rgba(255, 216, 107, 0.45), 0 4px 16px rgba(0, 0, 0, 0.25); }
          50% { box-shadow: 0 0 18px 4px rgba(255, 216, 107, 0.65), 0 4px 16px rgba(0, 0, 0, 0.25); }
        }
      `;
      document.head.appendChild(st);
    }

    const wrap = document.createElement('div');
    wrap.id = 'boss-hints-wrap';
    wrap.style.cssText = [
      'position:fixed',
      'right:16px',
      'top:112px',
      'z-index:225',
      'display:none',
      'align-items:center',
      'gap:10px',
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
      'user-select:none',
    ].join(';');

    const kbd = (txt: string, color = '#9ef0ff'): string =>
      `<kbd style="display:inline-block;padding:2px 7px;margin:0 2px;border-radius:5px;background:rgba(255,255,255,0.14);border:1px solid ${color}99;color:${color};font-size:12px;font-weight:800;font-family:inherit;">${txt}</kbd>`;

    // Sleek animated pointer arrow callout guiding player's eyes to "Hints" at fight start (vanishes forever once clicked!)
    const arrow = document.createElement('div');
    arrow.id = 'boss-hints-arrow-callout';
    arrow.style.cssText = [
      'display:inline-flex',
      'align-items:center',
      'gap:6px',
      'padding:4px 10px',
      'border-radius:999px',
      'background:rgba(8, 14, 28, 0.34)',
      'border:1px solid rgba(255, 216, 118, 0.52)',
      'backdrop-filter:blur(4px)',
      'color:#ffe598',
      'text-shadow:0 1px 4px rgba(0, 0, 0, 0.85)',
      'font-size:11px',
      'font-weight:700',
      'letter-spacing:0.3px',
      'pointer-events:none',
      'animation:bossHintsArrowBounce 1.05s ease-in-out infinite',
    ].join(';');
    arrow.innerHTML =
      '<span>Click for Boss Hints</span>' +
      '<span style="font-size:14px;line-height:1;color:#ffd86b;">➜</span>';

    // Sleek tiny transparent "Hints" icon button on the right edge
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'boss-hints-toggle-btn';
    btn.title = 'Commander Kurogane Fight Hints (Pauses Fight)';
    btn.style.cssText = [
      'display:inline-flex',
      'align-items:center',
      'gap:6px',
      'padding:6px 12px',
      'border-radius:999px',
      'background:rgba(8, 14, 28, 0.26)',
      'border:1px solid rgba(255, 214, 130, 0.58)',
      'box-shadow:0 4px 16px rgba(0, 0, 0, 0.25)',
      'backdrop-filter:blur(5px)',
      'color:#fff4d4',
      'text-shadow:0 1px 4px rgba(0, 0, 0, 0.78)',
      'font-size:11.5px',
      'font-weight:700',
      'letter-spacing:0.35px',
      'cursor:pointer',
      'pointer-events:auto',
      'animation:bossHintsBtnGlow 1.4s ease-in-out infinite',
      'transition:background 0.2s ease, border-color 0.2s ease, transform 0.15s ease',
    ].join(';');
    btn.innerHTML =
      '<i class="bi bi-lightbulb-fill" style="color:#ffd86b;font-size:12px;" aria-hidden="true"></i>' +
      '<span>Hints</span>';

    // Large, crystal-clear Centered TRANSPARENT Glass Modal (PAUSES the boss fight while open!)
    const modal = document.createElement('div');
    modal.id = 'boss-hints-modal';
    modal.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:480',
      'display:none',
      'align-items:center',
      'justify-content:center',
      'padding:24px',
      'background:rgba(4, 7, 16, 0.28)',
      'backdrop-filter:blur(4px)',
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
      'user-select:none',
    ].join(';');

    modal.innerHTML = `
      <div id="boss-hints-card" style="width:min(600px, 92vw);padding:24px 28px;border-radius:20px;background:rgba(8, 12, 24, 0.32);border:1.5px solid rgba(255, 224, 152, 0.38);box-shadow:0 16px 48px rgba(0, 0, 0, 0.38);backdrop-filter:blur(10px);color:#f8fbff;text-shadow:0 1px 5px rgba(0,0,0,0.92);">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.20);">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span style="width:32px;height:32px;border-radius:10px;background:rgba(255,214,120,0.18);border:1px solid rgba(255,214,120,0.52);display:inline-flex;align-items:center;justify-content:center;color:#ffd86b;font-size:16px;">
              <i class="bi bi-lightbulb-fill" aria-hidden="true"></i>
            </span>
            <div>
              <div style="font-size:16px;font-weight:900;letter-spacing:0.6px;color:#ffe69e;">HOW TO BEAT COMMANDER KUROGANE</div>
              <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;color:#a8e0ff;text-transform:uppercase;margin-top:2px;">GAME PAUSED • BOSS BATTLE TACTICS</div>
            </div>
          </div>
          <button id="boss-hints-close-btn" type="button" aria-label="Close hints" style="width:32px;height:32px;border-radius:999px;border:1px solid rgba(255,255,255,0.32);background:rgba(255,255,255,0.12);color:#ffffff;font-size:15px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;">✕</button>
        </div>

        <ul style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:10px;font-size:14px;line-height:1.5;color:rgba(246,250,255,0.98);">
          <li><b>Don't spam front ${kbd('F', '#ffe28a')}:</b> Kurogane blocks <b>90%</b> of frontal strikes and immediately counterattacks!</li>
          <li><b>Parry &amp; Counter (Best Method!):</b> Hold ${kbd('E', '#8ef8b8')} right as he swings to Parry — then press ${kbd('F', '#ffe28a')} immediately to <b>break his guard for 3 full seconds</b>!</li>
          <li><b>Attack From Behind:</b> Jump over him or double-tap ${kbd('A')} / ${kbd('D')} to flip behind his back — strikes from behind are <b>100% unblockable</b>!</li>
          <li><b>Air Guard-Breaker:</b> Press ${kbd('F', '#ffe28a')} + ${kbd('Space')} together for an aerial slash combo that pierces his guard.</li>
          <li><b>Super Attack:</b> When Energy reaches <b>60+</b>, press ${kbd('G', '#f0b4ff')} to smash straight through his defense for heavy damage!</li>
          <li><b>Equip Twin Swords:</b> Press ${kbd('Q', '#ffe28a')} to draw Twin Swords for faster combos &amp; stronger Parries.</li>
          <li><b>Dodge Crimson Super:</b> When the sky turns dark red, hold ${kbd('E', '#8ef8b8')} to Guard or flip away from his Severing Gale!</li>
        </ul>

        <div id="boss-hints-live-status" style="margin-top:14px;padding:8px 12px;border-radius:10px;background:rgba(8,14,28,0.26);border:1px solid rgba(255,255,255,0.22);font-size:12.5px;font-weight:700;text-align:center;color:#d6f0ff;"></div>

        <div style="display:flex;justify-content:center;margin-top:16px;">
          <button id="boss-hints-resume-btn" type="button" style="padding:10px 28px;border-radius:999px;border:1.5px solid rgba(154,238,255,0.72);background:rgba(22, 92, 144, 0.52);backdrop-filter:blur(6px);color:#ffffff;font-size:13px;font-weight:800;letter-spacing:1.1px;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,0.32);">
            ▶  RESUME FIGHT
          </button>
        </div>
      </div>
    `;

    const setOpen = (open: boolean): void => {
      if (this.bossHintsOpen === open) return;
      this.bossHintsOpen = open;
      if (open && !this.bossHintsClickedOnce) {
        this.bossHintsClickedOnce = true;
        arrow.style.display = 'none';
        btn.style.animation = 'none';
      }
      modal.style.display = open ? 'flex' : 'none';
      btn.style.background = open ? 'rgba(255, 214, 120, 0.28)' : 'rgba(8, 14, 28, 0.26)';
      btn.style.borderColor = open ? 'rgba(255, 224, 148, 0.85)' : 'rgba(255, 214, 130, 0.52)';
      this.input.resetAll();
      this.input.clearEdgeTriggers();
      this.lastTime = performance.now();
      btn.blur();
    };

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      audioManager.playUiClick(false);
      setOpen(!this.bossHintsOpen);
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        audioManager.playUiClick(false);
        setOpen(false);
      }
    });
    modal.querySelector('#boss-hints-close-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      audioManager.playUiClick(false);
      setOpen(false);
    });
    modal.querySelector('#boss-hints-resume-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      audioManager.playUiClick(true);
      setOpen(false);
    });
    window.addEventListener('keydown', (e) => {
      if (this.bossHintsOpen && e.code === 'Escape') {
        e.preventDefault();
        audioManager.playUiClick(false);
        setOpen(false);
      }
    });

    wrap.appendChild(arrow);
    wrap.appendChild(btn);
    document.body.appendChild(wrap);
    document.body.appendChild(modal);

    this.bossClueEl = wrap;
    this.bossHintsBtnEl = btn;
    this.bossHintsArrowEl = arrow;
    this.bossHintsPanelEl = modal;
    this.bossHintsLiveEl = modal.querySelector('#boss-hints-live-status');
  }

  private setBossClueVisible(show: boolean): void {
    if (this.bossClueVisible === show) return;
    this.bossClueVisible = show;
    if (!this.bossClueEl) return;
    this.bossClueEl.style.display = show ? 'flex' : 'none';
    if (this.bossHintsArrowEl) {
      this.bossHintsArrowEl.style.display = show && !this.bossHintsClickedOnce ? 'inline-flex' : 'none';
    }
    if (!show && this.bossHintsOpen) {
      this.bossHintsOpen = false;
      if (this.bossHintsPanelEl) this.bossHintsPanelEl.style.display = 'none';
      if (this.bossHintsBtnEl) {
        this.bossHintsBtnEl.style.background = 'rgba(8, 14, 28, 0.28)';
        this.bossHintsBtnEl.style.borderColor = 'rgba(255, 214, 130, 0.48)';
      }
    }
  }

  private updateBossClueBox(): void {
    const boss = this.systems.bossFight as unknown as {
      active?: boolean;
      defeated?: boolean;
      playerDead?: boolean;
      state?: string;
      guardCounterReady?: boolean;
      unguardedTimer?: number;
      isDialogueActive?: () => boolean;
    };
    const show = !!(
      boss &&
      boss.active &&
      !boss.defeated &&
      !boss.playerDead &&
      !this.player.isDead &&
      !(boss.isDialogueActive && boss.isDialogueActive())
    );
    if (!show) {
      this.setBossClueVisible(false);
      return;
    }

    this.setBossClueVisible(true);

    // Update compact live combat cue inside the Hints panel (only when DOM text changes)
    const unguarded = boss.unguardedTimer || 0;
    const superReady = (this.player.energy || 0) >= 60;
    let key = 'calm';
    let liveText = 'Tip: Hold [E] to Parry, then hit [F]!';
    let liveColor = '#cfeaff';

    if (boss.guardCounterReady) {
      key = 'parry';
      liveText = '⚡ PARRY READY — Press [F] NOW!';
      liveColor = '#9effc4';
    } else if (unguarded > 0.15) {
      const sec = Math.ceil(unguarded);
      key = `open-${sec}`;
      liveText = `🔥 GUARD BROKEN (${sec}s) — Strike [F] NOW!`;
      liveColor = '#9ef0ff';
    } else if (boss.state === 'super_power') {
      key = 'super-warn';
      liveText = '⚠️ SEVERING GALE — Hold [E] or Flip away!';
      liveColor = '#ff9cb0';
    } else if (superReady) {
      key = 'super-ready';
      liveText = '✨ SUPER READY — Press [G] to break guard!';
      liveColor = '#f0b8ff';
    }

    if (key !== this.bossClueLastKey) {
      this.bossClueLastKey = key;
      if (this.bossHintsLiveEl) {
        this.bossHintsLiveEl.textContent = liveText;
        this.bossHintsLiveEl.style.color = liveColor;
      }
    }
  }

  private mountSprintHint(): void {
    if (typeof document === 'undefined' || this.sprintHintEl) return;
    const el = document.createElement('div');
    el.id = 'sprint-hint-pill';
    el.style.cssText = [
      'position:fixed',
      'left:50%',
      'bottom:22px',
      'transform:translateX(-50%) translateY(8px)',
      'z-index:210',
      'pointer-events:none',
      'display:inline-flex',
      'align-items:center',
      'gap:6px',
      'padding:5px 14px',
      'border-radius:999px',
      'background:rgba(8, 14, 28, 0.22)',
      'border:1px solid rgba(255, 255, 255, 0.24)',
      'box-shadow:0 4px 16px rgba(0, 0, 0, 0.16)',
      'backdrop-filter:blur(4px)',
      'color:rgba(245, 250, 255, 0.94)',
      'text-shadow:0 1px 4px rgba(0, 0, 0, 0.72)',
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
      'font-size:11.5px',
      'font-weight:600',
      'letter-spacing:0.35px',
      'opacity:0',
      'transition:opacity 0.28s ease, transform 0.28s ease',
    ].join(';');
    el.innerHTML =
      '<span>Hold</span>' +
      '<kbd style="display:inline-block;padding:1px 6px;border-radius:5px;background:rgba(255,255,255,0.12);border:1px solid rgba(180,236,255,0.52);color:#b6f4ff;font-size:10.5px;font-weight:800;letter-spacing:0.6px;font-family:inherit;text-shadow:0 1px 3px rgba(0,0,0,0.65);">SHIFT</kbd>' +
      '<span>while moving to run faster</span>';
    document.body.appendChild(el);
    this.sprintHintEl = el;
  }

  private setSprintHintVisible(show: boolean): void {
    if (this.sprintHintVisible === show) return;
    this.sprintHintVisible = show;
    if (!this.sprintHintEl) return;
    this.sprintHintEl.style.opacity = show ? '1' : '0';
    this.sprintHintEl.style.transform = show
      ? 'translateX(-50%) translateY(0px)'
      : 'translateX(-50%) translateY(8px)';
  }

  private updateSprintHint(dt: number, keys: InputState): void {
    const { riverVoyage, elaraRescue, bossFight, shadowLieutenant, pigeonGuide, vines, bastion } = this.systems;
    const blocked =
      this.player.isDead ||
      riverVoyage.isActive() ||
      pigeonGuide.isBlockingControls() ||
      elaraRescue.isDialogueActive() ||
      bossFight.isDialogueActive() ||
      shadowLieutenant.isDialogueActive() ||
      vines.isSwinging() ||
      bastion.isClimbingRope();
    if (blocked) {
      this.setSprintHintVisible(false);
      return;
    }

    const movingInput = !!(keys.left || keys.right);
    const sprinting = movingInput && !!keys.shift && Math.abs(this.player.vx) > 220;

    if (sprinting) {
      this.sprintHoldTime += dt;
      this.walkWithoutShiftTime = 0;
      this.sprintHintLinger = 0;
      if (this.sprintHoldTime >= 0.45) {
        this.sprintHintLearned = true;
      }
      this.setSprintHintVisible(false);
      return;
    }

    if (movingInput && !keys.shift && this.player.onGround && !this.player.isCrouching && !this.player.isGuarding) {
      this.walkWithoutShiftTime += dt;
      // Show quickly at game start (0.35s) or after 2.4s of slow walking without Shift!
      const threshold = !this.sprintHintLearned ? (this.player.x < 1600 ? 0.35 : 1.0) : 2.8;
      if (this.walkWithoutShiftTime >= threshold) {
        this.sprintHintLinger = 2.6;
      }
    } else if (!movingInput) {
      this.walkWithoutShiftTime = Math.max(0, this.walkWithoutShiftTime - dt * 1.6);
    }

    if (this.sprintHintLinger > 0) {
      this.sprintHintLinger = Math.max(0, this.sprintHintLinger - dt);
      this.setSprintHintVisible(true);
    } else {
      this.setSprintHintVisible(false);
    }
  }

  // =========================================================================
  // 100% REAL IN-ENGINE MULTI-ANGLE CUTSCENE ("THE STOLEN CHAOS CAVE KEY")
  // Drives the ACTUAL game world (Area 9 Sanctuary, Area 10 Crimson Slopes,
  // Real 7-Story Evening Pagoda) & ACTUAL SVG Character Rigs (Kael, Mira,
  // Kurogane, Kiki) across 6 cinematic camera angles!
  // =========================================================================
  private getActivePlayerModeGates(): Array<{
    readonly blockX: number;
    readonly visualX: number;
    readonly label: string;
    readonly toast: string;
  }> {
    const { bandits, elaraRescue, crimsonShinobi, shadowLieutenant, bossFight } = this.systems;
    const gates: Array<{
      readonly blockX: number;
      readonly visualX: number;
      readonly label: string;
      readonly toast: string;
    }> = [];

    // 1. Area 9 Bandit Bridge & Mira Rescue -> Area 10 Crimson Slopes
    const aliveBandits = bandits.getAliveCount();
    if (aliveBandits > 0 || elaraRescue.state !== 'rescued') {
      gates.push({
        blockX: 21155,
        visualX: 21170,
        label:
          aliveBandits > 0
            ? `SEALED • DEFEAT ALL BANDITS (${aliveBandits} LEFT)`
            : 'SEALED • RESCUE MIRA AT SAKURA TREE [E]',
        toast:
          aliveBandits > 0
            ? `CRIMSON TRAIL SEALED — Defeat all remaining Mountain Bandits (${aliveBandits}) on Bandit Bridge first!`
            : 'CRIMSON TRAIL SEALED — Untie and rescue Mira at the Ancient Sakura Tree [E] before advancing!',
      });
    }

    // 2. Area 10 Crimson Bridge (Masked Shinobi + Shadow Blade Lieutenant) -> Pagoda Fortress
    const aliveShinobi =
      typeof crimsonShinobi.getAliveCount === 'function' ? crimsonShinobi.getAliveCount() : 0;
    const ltDefeated = shadowLieutenant.phase === 'defeated';
    if (aliveShinobi > 0 || !ltDefeated) {
      gates.push({
        blockX: 25345,
        visualX: 25360,
        label:
          aliveShinobi > 0
            ? `SEALED • DEFEAT CRIMSON SHINOBI (${aliveShinobi} LEFT)`
            : 'SEALED • DEFEAT THE SHADOW LIEUTENANT',
        toast:
          aliveShinobi > 0
            ? `PAGODA GATE SEALED — Defeat all Masked Shinobi (${aliveShinobi}) on Crimson Bridge first!`
            : 'PAGODA GATE SEALED — Defeat the Shadow Blade Lieutenant before entering the Pagoda Fortress!',
      });
    }

    // 3. Pagoda Boss Roof (Commander Kurogane) + Mira Courtyard Reunion [E] -> Area 11 Moonlit Watermill Cliff
    const miraCourtyardDone = !!(
      elaraRescue as unknown as { courtyardReunionDone?: boolean }
    ).courtyardReunionDone;
    if (!bossFight.defeated || !miraCourtyardDone) {
      gates.push({
        blockX: 28330,
        visualX: 28345,
        label: !bossFight.defeated
          ? 'SEALED • DEFEAT COMMANDER KUROGANE'
          : 'SEALED • TALK TO MIRA IN COURTYARD [E]',
        toast: !bossFight.defeated
          ? 'CLIFF PATH SEALED — Defeat Commander Kurogane atop the Pagoda first!'
          : 'CLIFF PATH SEALED — Press [E] to talk with Mira in the Pagoda Courtyard before heading to Moonlit Cliff!',
      });
    }

    return gates;
  }

  private enforcePlayerModeSectionGates(player: PlayerController): void {
    const { bossFight } = this.systems;
    const gates = this.getActivePlayerModeGates();
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (player.x + player.w > g.blockX) {
        player.x = g.blockX - player.w;
        if (player.vx > 0) player.vx = 0;
        if ((bossFight.toastTimer ?? 0) <= 0.4) {
          bossFight.toastText = g.toast;
          bossFight.toastTimer = 2.8;
        }
        break;
      }
    }
  }

  private drawPlayerModeSectionGates(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    t: number,
  ): void {
    const { bastion } = this.systems;
    const gates = this.getActivePlayerModeGates();
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      if (camX + LOGICAL_W < g.visualX - 160 || camX > g.visualX + 160) continue;
      const sx = g.visualX - camX;
      const groundY = bastion.getUpperPlateauY(g.visualX);
      const baseY = groundY - camY;
      const topY = baseY - 290;
      const pulse = 0.72 + Math.sin(t * 4.2 + i) * 0.24;

      ctx.save();
      const wallG = ctx.createLinearGradient(sx - 24, 0, sx + 24, 0);
      wallG.addColorStop(0.0, 'rgba(215, 36, 92, 0)');
      wallG.addColorStop(0.5, `rgba(240, 62, 118, ${(0.34 * pulse).toFixed(2)})`);
      wallG.addColorStop(1.0, 'rgba(215, 36, 92, 0)');
      ctx.fillStyle = wallG;
      ctx.fillRect(sx - 24, topY, 48, 295);

      ctx.strokeStyle = `rgba(255, 138, 178, ${(0.84 * pulse).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx, topY);
      ctx.lineTo(sx, baseY);
      ctx.stroke();

      // Floating mystical crimson-gold lock diamond emblem
      const midY = baseY - 122 + Math.sin(t * 3.1 + i) * 5;
      ctx.fillStyle = 'rgba(22, 10, 28, 0.88)';
      ctx.strokeStyle = `rgba(255, 168, 120, ${(0.92 * pulse).toFixed(2)})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(sx, midY - 18);
      ctx.lineTo(sx + 15, midY);
      ctx.lineTo(sx, midY + 18);
      ctx.lineTo(sx - 15, midY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crisp world sign telling the player the exact section objective to unlock
      const labelY = midY - 46;
      ctx.font = '800 11px -apple-system, BlinkMacSystemFont, sans-serif';
      const tw = ctx.measureText(g.label).width + 22;
      ctx.fillStyle = 'rgba(12, 8, 22, 0.88)';
      ctx.strokeStyle = 'rgba(255, 108, 146, 0.68)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(sx - tw * 0.5, labelY - 12, tw, 24, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd8e4';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(g.label, sx, labelY);
      ctx.restore();
    }
  }

  private getStageLayers(): HTMLElement[] {
    const ids = ['world-canvas', 'gpu-water-canvas', 'character-svg-layer', 'foreground-canvas'];
    const els: HTMLElement[] = [];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) els.push(el);
    }
    return els;
  }

  private applyCinemaLens(
    originX: number,
    originY: number,
    zoom: number,
    tiltDeg: number,
    shakeX: number,
    shakeY: number,
    flashback: boolean,
    pitchDeg = 0,
    yawDeg = 0,
  ): void {
    // 1. NATIVE RAZOR-SHARP ZOOM (ZERO SVG/Canvas bitmap blur at 2.4x close-ups!):
    //    - Canvas 2D (#world-canvas & #foreground-canvas) zoomed natively via setTransform()
    //    - Vector SVG (#character-svg-layer) zoomed natively via viewBox -> 100% crisp 4K vector edges!
    const fx = (originX / 100) * LOGICAL_W;
    const fy = (originY / 100) * LOGICAL_H;
    const txCanvas = fx * (1 - zoom);
    const tyCanvas = fy * (1 - zoom);

    this.ctx.setTransform(RENDER_DPR * zoom, 0, 0, RENDER_DPR * zoom, RENDER_DPR * txCanvas, RENDER_DPR * tyCanvas);
    this.fgCtx.setTransform(RENDER_DPR * zoom, 0, 0, RENDER_DPR * zoom, RENDER_DPR * txCanvas, RENDER_DPR * tyCanvas);

    const svgLayer = document.getElementById('character-svg-layer');
    if (svgLayer) {
      const vx = fx * (1 - 1 / zoom);
      const vy = fy * (1 - 1 / zoom);
      const vw = LOGICAL_W / zoom;
      const vh = LOGICAL_H / zoom;
      svgLayer.setAttribute('viewBox', `${vx.toFixed(2)} ${vy.toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}`);
    }

    // 2. ROCK-STEADY 3D PERSPECTIVE CAMERA (Gentle cinema tilt + tiny foreshortening boost ~1.05x -> ZERO wobble & ZERO blur!)
    // NOTE: Never apply CSS `filter: sepia(...)` on live-animating SVG/Canvas layers (causes heavy GPU re-rasterization lag!);
    // flashback warmth is composited at 0ms cost by `.mc-flashback .mc-stage::after`.
    void flashback;
    const has3D = Math.abs(pitchDeg) > 0.05 || Math.abs(yawDeg) > 0.05 || Math.abs(tiltDeg) > 0.05;
    const perspBoost = has3D
      ? 1 + Math.abs(yawDeg) * 0.0085 + Math.abs(pitchDeg) * 0.0105 + Math.abs(tiltDeg) * 0.012
      : 1;

    for (const el of this.getStageLayers()) {
      if (el.id === 'gpu-water-canvas') {
        // WebGL water canvas scales smoothly in CSS to lock pixel-for-pixel onto native zoomed world-canvas!
        const wScale = zoom * perspBoost;
        el.style.transformOrigin = `${originX.toFixed(1)}% ${originY.toFixed(1)}%`;
        el.style.transform = has3D
          ? `perspective(1500px) translate3d(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px, 0) rotateX(${pitchDeg.toFixed(2)}deg) rotateY(${yawDeg.toFixed(2)}deg) rotateZ(${tiltDeg.toFixed(2)}deg) scale(${wScale.toFixed(3)})`
          : `translate3d(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px, 0) scale(${wScale.toFixed(3)})`;
        if (el.style.filter) el.style.filter = '';
        continue;
      }

      // Subtle foreground depth parallax ONLY on petals/foliage plane (characters stay 100% glued to bridge/ground!)
      const fgPx = el.id === 'foreground-canvas' ? -yawDeg * 0.9 : 0;
      const fgPy = el.id === 'foreground-canvas' ? pitchDeg * 0.7 : 0;

      el.style.transformOrigin = '50% 50%';
      el.style.transform = has3D
        ? `perspective(1500px) translate3d(${(shakeX + fgPx).toFixed(1)}px, ${(shakeY + fgPy).toFixed(1)}px, 0) rotateX(${pitchDeg.toFixed(2)}deg) rotateY(${yawDeg.toFixed(2)}deg) rotateZ(${tiltDeg.toFixed(2)}deg) scale(${perspBoost.toFixed(3)})`
        : shakeX !== 0 || shakeY !== 0
          ? `translate3d(${shakeX.toFixed(1)}px, ${shakeY.toFixed(1)}px, 0)`
          : '';
      if (el.style.filter) el.style.filter = '';
    }
  }

  private resetCinemaLens(): void {
    this.ctx.setTransform(RENDER_DPR, 0, 0, RENDER_DPR, 0, 0);
    this.fgCtx.setTransform(RENDER_DPR, 0, 0, RENDER_DPR, 0, 0);
    const svgLayer = document.getElementById('character-svg-layer');
    if (svgLayer) {
      svgLayer.setAttribute('viewBox', `0 0 ${LOGICAL_W} ${LOGICAL_H}`);
    }
    for (const el of this.getStageLayers()) {
      el.style.transformOrigin = '';
      el.style.transform = '';
      el.style.filter = '';
    }
  }

  private beginMiraCutscene(): void {
    this.input.resetAll();
    this.input.clearEdgeTriggers();
    const { elaraRescue, bossFight, bandits, crimsonShinobi } = this.systems;
    const actorIndices = [0, 2, 3, 4]; // Dagger Thief, Agile Bandit, Kanabo Bandit Leader, Forest Bowman
    const banditActors: NonNullable<GameEngine['miraCutsceneSnapshot']>['banditActors'] = [];
    for (const idx of actorIndices) {
      const b = bandits.enemies?.[idx];
      if (!b) continue;
      banditActors.push({
        index: idx,
        x: b.x,
        y: b.y,
        hp: b.hp,
        facing: b.facing,
        state: b.state,
        deadTimer: b.deadTimer,
        fallingIntoWater: b.fallingIntoWater,
        animTime: b.animTime,
        handoverProg: b.handoverProg,
      });
    }

    const ninjas = (crimsonShinobi.enemies ?? []).map((e) => ({
      x: e.x,
      y: e.y,
      facing: e.facing,
      state: e.state,
      deadTimer: e.deadTimer,
      homeX: e.fighter?.homeX ?? e.x,
      groundY: e.fighter?.groundY ?? e.y + e.h,
      fighterFacing: e.fighter?.facing ?? e.facing,
      fighterState: e.fighter?.state ?? 'idle',
    }));

    this.miraCutsceneSnapshot = {
      playerX: this.player.x,
      playerY: this.player.y,
      playerFacing: this.player.facing,
      playerVisualFacing: this.player.visualFacing,
      playerAngryTimer: this.player.angryTimer,
      playerAngryBlend: this.player.angryBlend,
      playerInBattle: this.player.inBattle,
      playerWeapon: this.player.weapon,
      elaraX: elaraRescue.elaraX,
      elaraFacing: elaraRescue.facing,
      elaraVisualFacing: elaraRescue.visualFacing,
      elaraState: elaraRescue.state,
      elaraSnappedRopes: elaraRescue.snappedRopes ? [...elaraRescue.snappedRopes] : [],
      elaraPose: elaraRescue.pose ? { ...elaraRescue.pose } : undefined,
      bossX: bossFight.x,
      bossY: bossFight.y,
      bossFacing: bossFight.facing,
      bossState: bossFight.state,
      bossStateTimer: bossFight.stateTimer,
      bossStateDur: bossFight.stateDur,
      bossAnimT: bossFight.animT,
      bossHideHipKey: !!bossFight.hideHipKey,
      bossReceiveProg: bossFight.receiveProg ?? 0,
      banditActors,
      ninjas,
      kiki: {
        x: this.systems.pigeonGuide.x ?? 20650,
        y: this.systems.pigeonGuide.y ?? -900,
        facing: this.systems.pigeonGuide.facing ?? 1,
        mode: this.systems.pigeonGuide.mode ?? 'cruise',
        simPhase: this.systems.pigeonGuide.simPhase ?? 0,
        waitingAtEdge: !!this.systems.pigeonGuide.waitingAtEdge,
      },
      camX: this.camera.x,
      camY: this.camera.y,
      camPrevX: this.camera.prevX,
    };
  }

  private endMiraCutscene(): void {
    const { elaraRescue, bossFight, bandits, crimsonShinobi } = this.systems;
    const snap = this.miraCutsceneSnapshot;
    this.miraCutsceneSnapshot = null;

    this.resetCinemaLens();

    const kaelRig = document.getElementById('kael-rig');
    if (kaelRig) kaelRig.style.display = '';
    const waterCanvas = document.getElementById('gpu-water-canvas');
    if (waterCanvas) waterCanvas.style.display = '';
    const banditsLayer = document.getElementById('bandits-svg-layer');
    if (banditsLayer) {
      banditsLayer.style.display = '';
    }

    if (snap) {
      this.player.x = snap.playerX;
      this.player.y = snap.playerY;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.facing = snap.playerFacing;
      this.player.visualFacing = snap.playerVisualFacing;
      this.player.angryTimer = snap.playerAngryTimer;
      this.player.angryBlend = snap.playerAngryBlend;
      this.player.inBattle = snap.playerInBattle;
      this.player.isTalking = false;
      this.hud.equipWeapon(snap.playerWeapon, false);

      elaraRescue.state = snap.elaraState;
      elaraRescue.elaraX = snap.elaraX;
      elaraRescue.facing = snap.elaraFacing;
      elaraRescue.visualFacing = snap.elaraVisualFacing;
      if (elaraRescue.snappedRopes) {
        elaraRescue.snappedRopes.length = 0;
        elaraRescue.snappedRopes.push(...snap.elaraSnappedRopes);
      }
      if (elaraRescue.pose && snap.elaraPose) {
        Object.assign(elaraRescue.pose, snap.elaraPose);
      }
      if (elaraRescue.dom) {
        if (elaraRescue.dom.ropes) elaraRescue.dom.ropes.style.display = 'none';
        if (elaraRescue.dom.ankleRopes) elaraRescue.dom.ankleRopes.style.display = 'none';
        if (elaraRescue.dom.worried) elaraRescue.dom.worried.style.display = 'none';
        if (elaraRescue.dom.happy) elaraRescue.dom.happy.style.display = 'inline';
        if (elaraRescue.dom.mouthTalk) elaraRescue.dom.mouthTalk.style.display = 'none';
        if (elaraRescue.dom.mouthTalkWorried) elaraRescue.dom.mouthTalkWorried.style.display = 'none';
      }

      if (snap.kiki) {
        this.systems.pigeonGuide.x = snap.kiki.x;
        this.systems.pigeonGuide.y = snap.kiki.y;
        this.systems.pigeonGuide.facing = snap.kiki.facing;
        this.systems.pigeonGuide.mode = snap.kiki.mode;
        this.systems.pigeonGuide.simPhase = snap.kiki.simPhase;
        this.systems.pigeonGuide.waitingAtEdge = snap.kiki.waitingAtEdge;
      }

      for (const ba of snap.banditActors) {
        const b = bandits.enemies?.[ba.index];
        if (!b) continue;
        b.x = ba.x;
        b.y = ba.y;
        b.hp = ba.hp;
        b.facing = ba.facing;
        b.state = ba.state;
        b.deadTimer = ba.deadTimer;
        b.fallingIntoWater = ba.fallingIntoWater;
        b.animTime = ba.animTime;
        b.handoverProg = ba.handoverProg ?? 0;
        b.holdingKey = false;
        b._vis = undefined;
      }

      const ninjaList = crimsonShinobi.enemies ?? [];
      for (let i = 0; i < snap.ninjas.length && i < ninjaList.length; i++) {
        const e = ninjaList[i];
        const ns = snap.ninjas[i];
        e.x = ns.x;
        e.y = ns.y;
        e.facing = ns.facing;
        e.state = ns.state;
        e.deadTimer = ns.deadTimer;
        if (e.fighter) {
          e.fighter.homeX = ns.homeX;
          e.fighter.groundY = ns.groundY;
          e.fighter.facing = ns.fighterFacing;
          e.fighter.offsetX = 0;
          e.fighter.offsetY = 0;
          e.fighter.setAction(ns.fighterState || 'idle');
        }
      }

      bossFight.x = snap.bossX;
      bossFight.y = snap.bossY;
      bossFight.facing = snap.bossFacing;
      bossFight.state = snap.bossState;
      bossFight.stateTimer = snap.bossStateTimer;
      bossFight.stateDur = snap.bossStateDur;
      bossFight.animT = snap.bossAnimT;
      bossFight.hideHipKey = snap.bossHideHipKey;
      bossFight.holdingHandKey = false;
      bossFight.receiveProg = snap.bossReceiveProg;

      this.camera.x = snap.camX;
      this.camera.y = snap.camY;
      this.camera.prevX = snap.camPrevX;

      // Sync SVG layers once back to restored gameplay framing (keeps internal SVG caches 100% in sync!)
      this.player.syncSVG(this.camera.x, this.camera.y);
      elaraRescue.syncSVG(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H);
      bandits.syncSVGs(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H, 0.016);
      bossFight.syncSVG(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H, 0.016);
    }

    elaraRescue.completeKeyCutscene?.();
    this.input.resetAll();
    this.input.clearEdgeTriggers();
    this.saveSystem.saveCheckpoint(this.player, this.systems, true);
  }

  private renderMiraCutsceneFrame(frame: MiraCutsceneDirectorFrame): void {
    const { bastion, pagoda, bandits, crimsonShinobi, elaraRescue, bossFight, forest, pigeonGuide } = this.systems;
    const player = this.player;
    const { shotId, u, elapsed, dt, isFlashback } = frame;
    const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
    const easeInOut = (x: number) => {
      const c = clamp(x, 0, 1);
      return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
    };

    const sanctuaryGroundY = bastion.getUpperPlateauY(20720);
    const t = this.time + elapsed;
    const kaelRig = document.getElementById('kael-rig');
    const banditsLayer = document.getElementById('bandits-svg-layer');
    const ninjaList = crimsonShinobi.enemies ?? [];
    const snap = this.miraCutsceneSnapshot;

    let camX = 20050;
    let camY = sanctuaryGroundY - 475;
    let zoom = 1.15;
    let originX = 50;
    let originY = 56;
    let tiltDeg = 0;
    let pitchDeg = 0;
    let yawDeg = 0;
    let shakeX = 0;
    let shakeY = 0;
    let eveningSky = false;
    let showKael = false;
    let showMira = false;
    let showMiraTied = false;
    let showFlashbackBandits = false;
    let showKurogane = false;
    let showKiki = false;
    let activeNinjaCount = 0;
    let activeNinjaIndices: number[] = [];
    let leaderHandoverProg = 0;
    let commanderReceiveProg = 0;

    player.isTalking = false;

    // 1. Direct exact world camera, real SVG rigs, poses & expressions per shot!
    if (shotId === 0) {
      // SHOT 1: Present-day Sunlit Sanctuary — ONLY Kael, Freed Mira & Kiki (ZERO dead bandits / ZERO Bandit Leader!)
      showKael = true;
      showMira = true;
      showMiraTied = false;
      showFlashbackBandits = false;
      showKiki = true;
      eveningSky = false;

      player.x = 20596;
      player.y = bastion.getUpperPlateauY(20596 + player.w * 0.5) - player.h;
      player.facing = 1;
      player.visualFacing = 1;
      player.inBattle = false;
      player.angryBlend = u > 0.52 ? clamp((u - 0.52) * 3, 0, 0.7) : 0;
      player.animTime += dt;

      elaraRescue.elaraX = 20718;
      elaraRescue.facing = -1;
      elaraRescue.visualFacing = -1;
      if (elaraRescue.dom) {
        const shocked = u > 0.44;
        if (elaraRescue.dom.worried) elaraRescue.dom.worried.style.display = shocked ? 'inline' : 'none';
        if (elaraRescue.dom.happy) elaraRescue.dom.happy.style.display = shocked ? 'none' : 'inline';
      }

      camX = 20055;
      camY = sanctuaryGroundY - 476;
      zoom = lerp(1.18, 1.56, easeInOut(u));
      originX = 53;
      originY = 58;
      pitchDeg = -1.5;
      yawDeg = lerp(-4.0, 1.5, easeInOut(u));
    } else if (shotId === 1) {
      // SHOT 2: Flashback Dutch Angle — Mira TIED TIGHTLY to Sakura Tree + Bandits & Masked Ninjas on guard + Commander arrives!
      showMira = true;
      showMiraTied = true;
      showFlashbackBandits = true;
      showKurogane = true;
      activeNinjaCount = 3;
      eveningSky = true;

      elaraRescue.elaraX = 20756;
      elaraRescue.facing = -1;
      elaraRescue.visualFacing = -1;
      if (elaraRescue.dom) {
        if (elaraRescue.dom.worried) elaraRescue.dom.worried.style.display = 'inline';
        if (elaraRescue.dom.happy) elaraRescue.dom.happy.style.display = 'none';
      }

      // Bandit Leader waiting beside tied Mira with armed Bandit Guards flanking the Sanctuary!
      leaderHandoverProg = easeOut(clamp((u - 0.55) / 0.45, 0, 1)) * 0.45;
      const guardPlacements: Array<{ idx: number; x: number; facing: number; state: string }> = [
        { idx: 3, x: 20636, facing: -1, state: 'cutscene_handover' }, // Kanabo Bandit Leader
        { idx: 0, x: 20700, facing: -1, state: 'idle' },              // Dagger Thief Guard beside Mira
        { idx: 2, x: 20816, facing: -1, state: 'idle' },              // Agile Sword Bandit Guard behind tree
        { idx: 4, x: 20884, facing: -1, state: 'idle' },              // Forest Bowman Guard on outer right
      ];
      for (const gp of guardPlacements) {
        const b = bandits.enemies?.[gp.idx];
        if (!b) continue;
        b.x = gp.x;
        b.y = bastion.getUpperPlateauY(gp.x + b.w * 0.5) - b.h;
        b.hp = b.maxHp;
        b.facing = gp.facing;
        b.state = gp.state;
        b.deadTimer = 0;
        b.fallingIntoWater = false;
        b.animTime += dt;
        b.handoverProg = gp.idx === 3 ? leaderHandoverProg : 0;
        b.holdingKey = gp.idx === 3;
      }

      const arriveU = easeOut(clamp(u * 1.08, 0, 1));
      bossFight.x = lerp(20310, 20560, arriveU);
      bossFight.y = bastion.getUpperPlateauY(bossFight.x);
      bossFight.facing = 1;
      bossFight.hideHipKey = true;
      bossFight.holdingHandKey = false;
      bossFight.receiveProg = 0;
      bossFight.state = arriveU < 0.88 ? 'approach' : 'idle';
      bossFight.stateDur = 1.0;
      bossFight.stateTimer = u;
      bossFight.animT += dt * 1.1;

      // 4 Real Red (Akakage) & Yellow (Raijin) Masked Ninjas following closely BEHIND Commander Kurogane!
      activeNinjaIndices = [1, 0, 3, 2]; // Red, Yellow, Red, Yellow alternating!
      activeNinjaCount = activeNinjaIndices.length;
      const offsets = [74, 134, 194, 254];
      for (let i = 0; i < activeNinjaIndices.length; i++) {
        const n = ninjaList[activeNinjaIndices[i]];
        if (!n) continue;
        const nx = bossFight.x - offsets[i];
        const ny = bastion.getUpperPlateauY(nx);
        n.x = nx;
        n.y = ny - n.h;
        n.facing = 1;
        n.state = 'chase';
        n.deadTimer = 0;
        if (n.fighter) {
          n.fighter.homeX = nx;
          n.fighter.groundY = ny;
          n.fighter.facing = 1;
          n.fighter.offsetX = 0;
          n.fighter.offsetY = 0;
          const desired = arriveU < 0.88 ? 'sprint' : 'idle';
          if (n.fighter.state !== desired) n.fighter.setAction(desired);
          n.fighter.update(dt, t, nx, ny);
        }
      }

      camX = lerp(19975, 20020, easeOut(u));
      camY = sanctuaryGroundY - 474;
      zoom = lerp(1.10, 1.40, easeOut(u));
      originX = 52;
      originY = 58;
      pitchDeg = lerp(-4.5, -1.5, easeInOut(u));
      yawDeg = lerp(-6.5, 0.5, easeInOut(u));
      tiltDeg = -1.8;
    } else if (shotId === 2) {
      // SHOT 3: Flashback Close-Up — Realistic Hand-to-Hand Key Transfer (Bandit Leader -> Commander) with Tied Mira + Bandit & Ninja Guards!
      showMira = true;
      showMiraTied = true;
      showFlashbackBandits = true;
      showKurogane = true;
      activeNinjaCount = 3;
      eveningSky = true;

      elaraRescue.elaraX = 20756;
      elaraRescue.facing = -1;
      elaraRescue.visualFacing = -1;
      if (elaraRescue.dom) {
        if (elaraRescue.dom.worried) elaraRescue.dom.worried.style.display = 'inline';
        if (elaraRescue.dom.happy) elaraRescue.dom.happy.style.display = 'none';
      }

      // Realistic hand-to-hand reach choreography:
      // u: 0.00..0.32 -> Bandit Leader extends hand holding key forward (0.45 -> 1.0)
      // u: 0.16..0.50 -> Commander reaches his hand forward to meet Bandit Leader's hand (0.0 -> 1.0)
      // u: 0.50..0.84 -> Bandit Leader lowers empty hand (1.0 -> 0.0) while Commander pulls key back in his hand (1.0 -> 0.15)
      if (u < 0.50) {
        leaderHandoverProg = lerp(0.45, 1.0, easeOut(clamp(u / 0.32, 0, 1)));
        commanderReceiveProg = easeInOut(clamp((u - 0.16) / 0.34, 0, 1));
      } else {
        leaderHandoverProg = lerp(1.0, 0.0, easeInOut(clamp((u - 0.50) / 0.34, 0, 1)));
        commanderReceiveProg = lerp(1.0, 0.12, easeInOut(clamp((u - 0.50) / 0.36, 0, 1)));
      }

      const guardPlacements: Array<{ idx: number; x: number; facing: number; state: string }> = [
        { idx: 3, x: 20636, facing: -1, state: 'cutscene_handover' }, // Kanabo Bandit Leader handing Key!
        { idx: 0, x: 20704, facing: -1, state: 'idle' },              // Dagger Thief Guard beside Mira
        { idx: 2, x: 20822, facing: -1, state: 'idle' },              // Agile Sword Bandit Guard
        { idx: 4, x: 20886, facing: -1, state: 'idle' },              // Forest Bowman Guard
      ];
      for (const gp of guardPlacements) {
        const b = bandits.enemies?.[gp.idx];
        if (!b) continue;
        b.x = gp.x;
        b.y = bastion.getUpperPlateauY(gp.x + b.w * 0.5) - b.h;
        b.hp = b.maxHp;
        b.facing = gp.facing;
        b.state = gp.state;
        b.deadTimer = 0;
        b.fallingIntoWater = false;
        b.animTime += dt;
        b.handoverProg = gp.idx === 3 ? leaderHandoverProg : 0;
        b.holdingKey = gp.idx === 3 && u < 0.50;
        b.cutsceneTalk = gp.idx === 3 && u > 0.04 && u < 0.90;
      }

      bossFight.x = 20560;
      bossFight.y = bastion.getUpperPlateauY(bossFight.x);
      bossFight.facing = 1;
      bossFight.hideHipKey = u < 0.86;
      bossFight.holdingHandKey = u >= 0.50 && u < 0.86;
      bossFight.receiveProg = commanderReceiveProg;
      bossFight.state = 'key_receive';
      bossFight.stateDur = 1.0;
      bossFight.stateTimer = u;
      bossFight.animT += dt;

      // Real Red & Yellow Masked Ninjas standing guard behind Commander!
      activeNinjaIndices = [1, 0, 3, 2];
      activeNinjaCount = activeNinjaIndices.length;
      const guardOffsets = [74, 134, 194, 254];
      for (let i = 0; i < activeNinjaIndices.length; i++) {
        const n = ninjaList[activeNinjaIndices[i]];
        if (!n) continue;
        const nx = bossFight.x - guardOffsets[i];
        const ny = bastion.getUpperPlateauY(nx);
        n.x = nx;
        n.y = ny - n.h;
        n.facing = 1;
        n.state = 'idle';
        n.deadTimer = 0;
        if (n.fighter) {
          n.fighter.homeX = nx;
          n.fighter.groundY = ny;
          n.fighter.facing = 1;
          n.fighter.offsetX = 0;
          n.fighter.offsetY = 0;
          if (n.fighter.state !== 'idle') n.fighter.setAction('idle');
          n.fighter.update(dt, t, nx, ny);
        }
      }

      camX = 20004;
      camY = sanctuaryGroundY - 466;
      zoom = lerp(1.88, 2.16, easeOut(u));
      originX = 50.5;
      originY = 57.5;
      // Keep 3D CSS rotation at 0 during heavy 6-SVG-rig close-up -> locked 60 FPS with zero SVG tile re-rasterization lag!
      pitchDeg = 0;
      yawDeg = 0;
      tiltDeg = 0;
    } else if (shotId === 3) {
      // SHOT 4: Flashback Tracking East — Commander & his Masked Ninjas sprint east toward the Evening Sakura Pagoda!
      showKurogane = true;
      activeNinjaCount = 3;
      eveningSky = true;

      const runX = lerp(25760, 26900, easeInOut(u));
      const runY = bastion.getUpperPlateauY(runX);
      bossFight.x = runX;
      bossFight.y = runY;
      bossFight.facing = 1;
      bossFight.hideHipKey = false;
      bossFight.holdingHandKey = false;
      bossFight.receiveProg = 0;
      bossFight.state = 'approach';
      bossFight.stateDur = 1.0;
      bossFight.stateTimer = u;
      bossFight.animT += dt * 1.28;

      // ALL 5 Real Red (Akakage) & Yellow (Raijin) Ninjas sprinting closely behind Commander toward the Pagoda!
      activeNinjaIndices = [1, 0, 3, 2, 4]; // Red, Yellow, Red, Yellow, Yellow!
      activeNinjaCount = activeNinjaIndices.length;
      const chaseOffsets = [68, 128, 188, 248, 308];
      for (let i = 0; i < activeNinjaIndices.length; i++) {
        const n = ninjaList[activeNinjaIndices[i]];
        if (!n) continue;
        const nx = runX - chaseOffsets[i];
        const ny = bastion.getUpperPlateauY(nx);
        n.x = nx;
        n.y = ny - n.h;
        n.facing = 1;
        n.state = 'chase';
        n.deadTimer = 0;
        if (n.fighter) {
          n.fighter.homeX = nx;
          n.fighter.groundY = ny;
          n.fighter.facing = 1;
          n.fighter.offsetX = 0;
          n.fighter.offsetY = 0;
          if (n.fighter.state !== 'sprint') n.fighter.setAction('sprint');
          n.fighter.update(dt * (1.12 + (i % 2) * 0.08), t, nx, ny);
        }
      }

      camX = clamp(lerp(25360, 26520, easeInOut(u)), 0, WORLD_WIDTH - LOGICAL_W);
      camY = lerp(runY - 475, runY - 565, easeInOut(u));
      zoom = lerp(1.10, 1.24, easeOut(u));
      originX = 56;
      originY = 56;
      pitchDeg = -1.5;
      yawDeg = lerp(-5.5, 3.5, easeInOut(u));
      tiltDeg = -1.0;
    } else if (shotId === 4) {
      // SHOT 5: Flashback Finale — Commander leaps onto the REAL Evening Sakura Pagoda Roof & raises the Key to the Sky Celebrating!
      showKurogane = true;
      activeNinjaCount = 2;
      eveningSky = true;

      const roofCx = pagoda.bossArena.cx;
      const roofY = pagoda.bossArena.y;
      const leapU = easeOut(clamp(u / 0.24, 0, 1));
      const landed = u >= 0.24;

      bossFight.x = landed ? roofCx : lerp(roofCx - 165, roofCx, leapU);
      bossFight.y = landed ? roofY : lerp(roofY + 185, roofY, leapU) - Math.sin(leapU * Math.PI) * 115;
      bossFight.facing = -1;
      bossFight.hideHipKey = landed;
      bossFight.holdingHandKey = landed;
      bossFight.receiveProg = 0;
      bossFight.state = landed ? 'key_celebrate' : 'approach';
      bossFight.stateDur = 1.0;
      bossFight.stateTimer = u;
      bossFight.animT += dt;

      // 4 Real Red & Yellow Ninjas flanking Commander atop the Evening Sakura Pagoda Rooftop!
      activeNinjaIndices = [1, 0, 3, 2]; // Red & Yellow on left, Red & Yellow on right!
      activeNinjaCount = activeNinjaIndices.length;
      const roofFlanks: Array<[number, number]> = [
        [roofCx - 148, 1],
        [roofCx - 224, 1],
        [roofCx + 148, -1],
        [roofCx + 224, -1],
      ];
      for (let i = 0; i < activeNinjaIndices.length; i++) {
        const n = ninjaList[activeNinjaIndices[i]];
        if (!n) continue;
        const [nx, nf] = roofFlanks[i];
        n.x = nx;
        n.y = roofY - n.h;
        n.facing = nf;
        n.state = 'idle';
        n.deadTimer = 0;
        if (n.fighter) {
          n.fighter.homeX = nx;
          n.fighter.groundY = roofY;
          n.fighter.facing = nf;
          n.fighter.offsetX = 0;
          n.fighter.offsetY = 0;
          if (n.fighter.state !== 'idle') n.fighter.setAction('idle');
          n.fighter.update(dt, t, nx, roofY);
        }
      }

      camX = roofCx - LOGICAL_W * 0.5;
      camY = lerp(roofY - 470, roofY - 515, easeInOut(u));
      zoom = lerp(1.32, 1.88, easeOut(u));
      originX = 50;
      originY = 55;
      pitchDeg = lerp(7.5, 5.0, easeInOut(u));
      yawDeg = lerp(6.0, -4.0, easeInOut(u));
      tiltDeg = 0.6;

      if (u >= 0.24 && u < 0.36) {
        const amp = (1 - (u - 0.24) / 0.12) * 10;
        shakeX = (Math.random() - 0.5) * amp;
        shakeY = (Math.random() - 0.5) * amp;
      }
    } else {
      // SHOT 6: Present-Day Hero Close-Up — ONLY Real Kael, Freed Mira & Kiki (ZERO dead bandits!)
      showKael = true;
      showMira = true;
      showMiraTied = false;
      showFlashbackBandits = false;
      showKiki = true;
      eveningSky = false;

      if (player.weapon !== 'dual-swords') {
        this.hud.equipWeapon('dual-swords', false);
      }
      player.x = 20608;
      player.y = bastion.getUpperPlateauY(20608 + player.w * 0.5) - player.h;
      player.facing = 1;
      player.visualFacing = 1;
      player.inBattle = true;
      player.isTalking = u > 0.08 && u < 0.92;
      player.angryTimer = 3.0;
      player.angryBlend = 1.0;
      player.animTime += dt;

      elaraRescue.elaraX = 20724;
      elaraRescue.facing = -1;
      elaraRescue.visualFacing = -1;
      if (elaraRescue.dom) {
        if (elaraRescue.dom.worried) elaraRescue.dom.worried.style.display = 'none';
        if (elaraRescue.dom.happy) elaraRescue.dom.happy.style.display = 'inline';
      }

      camX = 20010;
      camY = sanctuaryGroundY - 476;
      zoom = lerp(1.78, 2.28, easeOut(u));
      originX = 48.5;
      originY = 56;
      pitchDeg = 4.0;
      yawDeg = lerp(-6.5, 1.5, easeInOut(u));
      tiltDeg = 0;
    }

    // Configure Mira's FULL trunk-binding ropes + struggling tied arms pose vs Freed Present state!
    elaraRescue.state = showMiraTied ? 'tied' : 'rescued';
    if (elaraRescue.snappedRopes) {
      if (showMiraTied) {
        elaraRescue.snappedRopes.length = 0;
      } else if (snap && elaraRescue.snappedRopes.length === 0 && snap.elaraSnappedRopes.length > 0) {
        elaraRescue.snappedRopes.push(...snap.elaraSnappedRopes);
      }
    }
    if (elaraRescue.pose) {
      const p = elaraRescue.pose;
      const blend = Math.min(1, dt * 14);
      if (showMiraTied) {
        // Arms pinned tightly inside the braided hemp ropes against the Sakura trunk + gentle rope-tug struggle!
        const tugCycle = Math.sin(t * 2.1);
        const tug = tugCycle > 0.55 ? Math.sin((tugCycle - 0.55) * 26) : 0;
        p.bobY = lerp(p.bobY, Math.sin(t * 3.0) * 1.6, blend);
        p.torsoLean = lerp(p.torsoLean, -3.5 + tug * 4.2, blend);
        p.headTilt = lerp(p.headTilt, 4 + Math.sin(t * 1.8) * 3.2 + tug * 4.5, blend);
        p.ponytail = lerp(p.ponytail, Math.sin(t * 2.6) * 7 + tug * 9, blend);
        p.skirtSway = lerp(p.skirtSway, Math.sin(t * 2.2) * 2.2, blend);
        p.bowSway = lerp(p.bowSway, Math.sin(t * 2.4) * 2.0, blend);
        p.fShoulder = lerp(p.fShoulder, 16 + tug * 4, blend);
        p.fElbow = lerp(p.fElbow, 22, blend);
        p.bShoulder = lerp(p.bShoulder, 24 - tug * 4, blend);
        p.bElbow = lerp(p.bElbow, 26, blend);
      } else if (shotId === 0) {
        // SHOT 1: Mira speaking expressively to Kael — realistic conversational arm gestures (NOT stuck up!), head nods & lip-sync!
        const talking = u > 0.05 && u < 0.94;
        const alarmed = u > 0.44;
        const breath = Math.sin(t * 2.8);
        const talkNod = talking ? Math.sin(t * 7.6) * 2.8 : 0;
        const gestureWave = Math.sin(t * 5.2);
        const gestureWave2 = Math.cos(t * 6.1);

        // First half: warm relieved gesture; second half: urgent alarmed hand motion toward waist/Kael!
        const tgtFShoulder = alarmed ? -26 + gestureWave * 11 : -16 + gestureWave * 8;
        const tgtFElbow = alarmed ? -48 + gestureWave2 * 12 : -34 + gestureWave2 * 9;
        const tgtBShoulder = alarmed ? 12 + gestureWave2 * 7 : 6 + gestureWave * 4;
        const tgtBElbow = alarmed ? -26 + gestureWave * 8 : -16 + gestureWave2 * 5;

        p.bobY = lerp(p.bobY, breath * 1.8, blend);
        p.torsoLean = lerp(p.torsoLean, (alarmed ? 5.5 : 2.5) + breath * 1.2, blend);
        p.headTilt = lerp(p.headTilt, (alarmed ? -4 : -1.5) + talkNod, blend);
        p.ponytail = lerp(p.ponytail, Math.sin(t * 2.8) * 7 + talkNod * 1.3, blend);
        p.skirtSway = lerp(p.skirtSway, Math.sin(t * 2.4) * 2.8, blend);
        p.bowSway = lerp(p.bowSway, Math.sin(t * 2.8) * 3.5, blend);
        p.fShoulder = lerp(p.fShoulder, tgtFShoulder, blend);
        p.fElbow = lerp(p.fElbow, tgtFElbow, blend);
        p.bShoulder = lerp(p.bShoulder, tgtBShoulder, blend);
        p.bElbow = lerp(p.bElbow, tgtBElbow, blend);
      } else {
        // SHOT 6: Mira calmly listening to Kael's vow — relaxed natural arms down at her sides!
        const breath = Math.sin(t * 2.5);
        p.bobY = lerp(p.bobY, breath * 1.8, blend);
        p.torsoLean = lerp(p.torsoLean, 1.5 + breath * 1.0, blend);
        p.headTilt = lerp(p.headTilt, -1.5 + Math.sin(t * 1.8) * 1.8, blend);
        p.ponytail = lerp(p.ponytail, Math.sin(t * 2.5) * 6, blend);
        p.skirtSway = lerp(p.skirtSway, Math.sin(t * 2.2) * 2.6, blend);
        p.bowSway = lerp(p.bowSway, Math.sin(t * 2.6) * 3.0, blend);
        p.fShoulder = lerp(p.fShoulder, -6 + breath * 2.4, blend);
        p.fElbow = lerp(p.fElbow, -14 + breath * 1.8, blend);
        p.bShoulder = lerp(p.bShoulder, 6 - breath * 2.0, blend);
        p.bElbow = lerp(p.bElbow, -12, blend);
      }
    }
    if (elaraRescue.dom) {
      const ropeDisp = showMiraTied ? 'inline' : 'none';
      if (elaraRescue.dom.ropes) elaraRescue.dom.ropes.style.display = ropeDisp;
      if (elaraRescue.dom.ankleRopes) elaraRescue.dom.ankleRopes.style.display = ropeDisp;

      // Animate Mira's talking mouth open/close naturally while she speaks in Shot 1!
      const miraSpeaking = shotId === 0 && u > 0.05 && u < 0.94;
      const mouthOpen = miraSpeaking && Math.sin(t * 21) > -0.18;
      const alarmed = shotId === 0 && u > 0.44;
      if (elaraRescue.dom.mouthTalk) {
        elaraRescue.dom.mouthTalk.style.display = !alarmed && mouthOpen ? 'inline' : 'none';
      }
      if (elaraRescue.dom.mouthTalkWorried) {
        elaraRescue.dom.mouthTalkWorried.style.display = alarmed && mouthOpen ? 'inline' : 'none';
      }
    }

    // Apply True 3D Multi-Plane Perspective Camera Lens across Canvas + WebGL + SVG layers
    this.applyCinemaLens(originX, originY, zoom, tiltDeg, shakeX, shakeY, isFlashback, pitchDeg, yawDeg);

    // 2. Render 100% REAL GAME WORLD at (camX, camY)
    const camDeltaX = camX - this.camera.prevX;
    this.camera.prevX = camX;
    const onPagodaRoof = shotId === 4;

    this.skyRenderer.render(this.ctx, forest, camX, camY, t, eveningSky, 1);

    if (!onPagodaRoof && camX > 14600) {
      bastion.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, t);
    }
    if (!onPagodaRoof && camX > 18400 && camX < 22800) {
      elaraRescue.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, t);
    }
    if (camX > 25000) {
      pagoda.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, t);
    }

    // Real ground contact shadows + Real Masked Crimson Shinobi Ninjas (Canvas2D Articulated Rigs!)
    this.ctx.save();
    this.ctx.translate(0, -camY);
    if (showKael) player.drawShadow(this.ctx, camX);
    if (showFlashbackBandits) {
      for (const idx of [0, 2, 3, 4]) {
        const b = bandits.enemies?.[idx];
        if (!b) continue;
        this.ctx.fillStyle = 'rgba(12, 10, 22, 0.40)';
        this.ctx.beginPath();
        this.ctx.ellipse(b.x + b.w * 0.5 - camX, b.y + b.h + 7, idx === 3 ? 34 : 24, 6, 0, 0, Math.PI * 2);
        this.ctx.fill();
      }
    }
    if (showKurogane) {
      this.ctx.fillStyle = 'rgba(12, 10, 22, 0.44)';
      this.ctx.beginPath();
      this.ctx.ellipse(bossFight.x - camX, bossFight.y + 7, 32, 6.5, 0, 0, Math.PI * 2);
      this.ctx.fill();
    }
    if (activeNinjaCount > 0) {
      this.ctx.save();
      this.ctx.translate(-camX, 0);
      for (let i = 0; i < activeNinjaIndices.length; i++) {
        ninjaList[activeNinjaIndices[i]]?.fighter?.draw(this.ctx, true);
      }
      this.ctx.restore();
    }
    this.ctx.restore();

    // 3. Sync 100% REAL SVG CHARACTER RIGS
    if (kaelRig) kaelRig.style.display = showKael ? '' : 'none';
    if (showKael) {
      const targetKaelX = player.x;
      const targetKaelY = bastion.getUpperPlateauY(targetKaelX + player.w * 0.5) - player.h;
      this.systems.ground.setActorFeetY(targetKaelY + player.h);
      player.update(dt, CALM_KEYS);
      player.x = targetKaelX;
      player.y = targetKaelY;
      player.vx = 0;
      player.vy = 0;
      player.syncSVG(camX, camY);
    }

    elaraRescue.syncSVG(showMira ? camX : -99999, camY, LOGICAL_W, LOGICAL_H);

    // Sync ONLY the active Flashback Bandits (Leader + Guards) in Shots 2 & 3; HIDE ALL Bandits in Present Shots 1 & 6!
    const allowedBanditWraps = new Set<SVGElement>();
    if (showFlashbackBandits) {
      bandits.syncSVGs(camX, camY, LOGICAL_W, LOGICAL_H, dt);
      for (const idx of [0, 2, 3, 4]) {
        const w = bandits.enemies?.[idx]?.dom?.wrap;
        if (w) allowedBanditWraps.add(w);
      }
    }
    if (banditsLayer) {
      if (banditsLayer.style.display !== '') banditsLayer.style.display = '';
      for (let i = 0; i < banditsLayer.children.length; i++) {
        const child = banditsLayer.children[i] as SVGElement;
        if (child.id === 'sakura-final-boss-root') continue;
        const want = allowedBanditWraps.has(child) ? 'inline' : 'none';
        if (child.style.display !== want) child.style.display = want;
      }
    }

    bossFight.syncSVG(showKurogane ? camX : -99999, camY, LOGICAL_W, LOGICAL_H, dt);

    // Hide unused WebGL water canvas during Mira Sanctuary/Pagoda cutscene (zero water in view -> saves full GPU shader pass!)
    const waterCanvas = document.getElementById('gpu-water-canvas');
    if (waterCanvas && waterCanvas.style.display !== 'none') {
      waterCanvas.style.display = 'none';
    }

    // 4. Real Foreground Foliage, Real Swirling Petals, Real Kiki & World-Space Key VFX
    this.fgCtx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
    this.fgCtx.save();
    this.fgCtx.translate(0, -camY);
    if (!onPagodaRoof && camX > 14600) {
      bastion.renderFrontHighlandFlowers(this.fgCtx, camX, LOGICAL_W, t);
    }
    this.fgCtx.restore();

    if (!onPagodaRoof) {
      forest.renderForegroundBranches(this.fgCtx, camX, LOGICAL_W, t);
    }
    forest.renderParticlesAndLighting(this.fgCtx, camX, camDeltaX, LOGICAL_W, LOGICAL_H, dt, t);

    if (showKiki) {
      pigeonGuide.stepCutsceneFlight?.(dt, 20655, sanctuaryGroundY, t);
      pigeonGuide.render(this.fgCtx, camX, camY, LOGICAL_W, LOGICAL_H, t);
    }

    // 5. Crisp World-Space Hand-to-Hand Chaos Cave Key Transfer & Pagoda Roof Sky-Celebration FX!
    this.renderCutsceneStoryVfx(
      this.fgCtx,
      shotId,
      u,
      t,
      camX,
      camY,
      sanctuaryGroundY,
      leaderHandoverProg,
      commanderReceiveProg,
    );
  }

  private renderCutsceneStoryVfx(
    ctx: CanvasRenderingContext2D,
    shotId: number,
    u: number,
    t: number,
    camX: number,
    camY: number,
    sanctuaryGroundY: number,
    leaderHandoverProg: number,
    commanderReceiveProg: number,
  ): void {
    const { elaraRescue, bossFight, bandits } = this.systems;
    const leader = bandits.enemies?.[3];
    const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

    // Exact world-space hand coordinates matching the real SVG arm joints!
    const getLeaderHand = () => {
      if (!leader) return { x: 0, y: 0 };
      const cx = leader.x + leader.w * 0.5;
      const baseY = leader.y + leader.h;
      return {
        x: cx - lerp(24, 49, leaderHandoverProg) - camX,
        y: baseY - lerp(50, 74, leaderHandoverProg) - camY,
      };
    };
    const getCommanderHand = () => ({
      x: bossFight.x + lerp(14, 43, commanderReceiveProg) - camX,
      y: bossFight.y - lerp(52, 72, commanderReceiveProg) - camY,
    });

    if (shotId === 0 && u > 0.44 && u < 0.82) {
      // Shock burst lines above real Mira when she realizes the key was handed to the Commander
      const pulse = Math.sin(((u - 0.44) / 0.38) * Math.PI);
      const mx = elaraRescue.elaraX - camX;
      const my = sanctuaryGroundY - camY - 96;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 240, 190, ${(pulse * 0.92).toFixed(2)})`;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const ang = -2.35 + i * 0.35;
        ctx.beginPath();
        ctx.moveTo(mx + Math.cos(ang) * 20, my + Math.sin(ang) * 20);
        ctx.lineTo(mx + Math.cos(ang) * 34, my + Math.sin(ang) * 34);
        ctx.stroke();
      }
      ctx.restore();
    } else if (shotId === 1 && leader) {
      // Subtle golden glint radiating from the Chaos Cave Key gripped inside Bandit Leader's 5-finger closed fist!
      const lh = getLeaderHand();
      const pulse = 0.55 + 0.45 * Math.sin(t * 6.0);
      this.drawCutsceneStarFlare(ctx, lh.x, lh.y - 6, 18 * pulse, '#ffe89c');
    } else if (shotId === 2 && leader) {
      // REALISTIC HAND-TO-HAND KEY TRANSFER (Key is physically gripped inside their 5-finger SVG fists!):
      // Radiant golden star-flare gleam right where Bandit Leader's & Commander's hands exchange the Key (u = 0.50)!
      const lh = getLeaderHand();
      const ch = getCommanderHand();
      if (u >= 0.44 && u < 0.74) {
        const burst = Math.sin(((u - 0.44) / 0.30) * Math.PI);
        const mx = (lh.x + ch.x) * 0.5;
        const my = (lh.y + ch.y) * 0.5 - 4;
        this.drawCutsceneStarFlare(ctx, mx, my, 42 * burst, '#ffe89c');
      }
    } else if (shotId === 3) {
      // Golden key trail sparks & anime speed-lines as Commander & Ninjas sprint east toward the Pagoda!
      const kx = bossFight.x + 8 - camX;
      const ky = bossFight.y - 46 - camY;
      this.drawCutsceneChaosKey(ctx, kx, ky, 0.68, -0.45, t);
      for (let i = 0; i < 10; i++) {
        const sx = kx - 14 - i * 18 - ((t * 240) % 18);
        const sy = ky + Math.sin(t * 11 + i) * 8;
        ctx.fillStyle = `rgba(255, 224, 130, ${((1 - i / 10) * 0.82).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.5 - i * 0.18, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 220, 228, 0.22)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 14; i++) {
        const lx = LOGICAL_W - ((t * 1450 + i * 260) % (LOGICAL_W + 320));
        const ly = 96 + ((i * 57) % 480);
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + 95 + (i % 3) * 65, ly);
        ctx.stroke();
      }
      ctx.restore();
    } else if (shotId === 4 && u >= 0.24) {
      // PAGODA ROOF SKY CELEBRATION: Commander raises the blazing golden Chaos Cave Key high toward the sky!
      const celebU = clamp((u - 0.24) / 0.76, 0, 1);
      const lift = easeOut(clamp(celebU * 2.4, 0, 1));
      const keyX = bossFight.x + bossFight.facing * 12 - camX;
      const keyY = bossFight.y - lerp(76, 114, lift) - camY;
      const pulse = 0.78 + 0.22 * Math.sin(t * 7.5);

      ctx.save();
      const beamGrad = ctx.createRadialGradient(keyX, keyY, 4, keyX, keyY, 175 * lift);
      beamGrad.addColorStop(0, 'rgba(255, 244, 184, 0.75)');
      beamGrad.addColorStop(0.45, 'rgba(255, 198, 86, 0.28)');
      beamGrad.addColorStop(1, 'rgba(255, 140, 62, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.arc(keyX, keyY, 175 * lift, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 232, 152, ${(0.22 * lift * pulse).toFixed(2)})`;
      for (let r = -2; r <= 2; r++) {
        const ang = -Math.PI * 0.5 + r * 0.34 + Math.sin(t * 1.6 + r) * 0.04;
        ctx.beginPath();
        ctx.moveTo(keyX, keyY);
        ctx.lineTo(keyX + Math.cos(ang - 0.07) * 260, keyY + Math.sin(ang - 0.07) * 260);
        ctx.lineTo(keyX + Math.cos(ang + 0.07) * 260, keyY + Math.sin(ang + 0.07) * 260);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Golden star-flare & sky-beams radiating right off the SVG Chaos Cave Key gripped in Commander's raised fist!
      this.drawCutsceneStarFlare(ctx, keyX, keyY - 6, 46 * pulse * lift, '#fff2b0');

      for (let i = 0; i < 14; i++) {
        const pT = (t * 0.9 + i * 0.23) % 1;
        const ex = keyX + Math.sin(i * 2.4 + t * 2.2) * (24 + pT * 78);
        const ey = bossFight.y - camY - pT * 170;
        const a = Math.sin(pT * Math.PI) * 0.85 * lift;
        ctx.fillStyle = i % 2 === 0 ? `rgba(255, 232, 140, ${a.toFixed(2)})` : `rgba(255, 128, 150, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(ex, ey, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (shotId === 5 && u > 0.28 && u < 0.84) {
      // Piercing Cyan-White Eye Glint Star across Real Kael's eye & Twin Swords!
      const gA = Math.sin(((u - 0.28) / 0.56) * Math.PI);
      const eyeX = this.player.x + this.player.w * 0.5 + 8 - camX;
      const eyeY = this.player.y + 18 - camY;
      this.drawCutsceneStarFlare(ctx, eyeX, eyeY, 34 * gA, '#8af4ff');
    }
  }

  private drawCutsceneChaosKey(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale: number,
    rot: number,
    t: number,
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    const pulse = 0.82 + 0.18 * Math.sin(t * 7);
    const aura = ctx.createRadialGradient(0, 6, 2, 0, 6, 28 * pulse);
    aura.addColorStop(0, 'rgba(255, 238, 160, 0.85)');
    aura.addColorStop(0.5, 'rgba(255, 196, 86, 0.34)');
    aura.addColorStop(1, 'rgba(255, 170, 56, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 6, 28 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Matches exact #w-boss-chaos-key golden skeleton key design!
    ctx.strokeStyle = '#5c340e';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -6, 6.2, 0, Math.PI * 2);
    ctx.moveTo(0, 0.5);
    ctx.lineTo(0, 19);
    ctx.moveTo(0, 11);
    ctx.lineTo(7.2, 11);
    ctx.moveTo(0, 16.5);
    ctx.lineTo(5.8, 16.5);
    ctx.stroke();

    ctx.strokeStyle = '#ffd56c';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, -6, 6.2, 0, Math.PI * 2);
    ctx.moveTo(0, 0.5);
    ctx.lineTo(0, 19);
    ctx.moveTo(0, 11);
    ctx.lineTo(7.2, 11);
    ctx.moveTo(0, 16.5);
    ctx.lineTo(5.8, 16.5);
    ctx.stroke();
    ctx.restore();
  }

  private drawCutsceneStarFlare(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    color: string,
  ): void {
    if (size < 1.5) return;
    ctx.save();
    ctx.translate(x, y);
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, size);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, size, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-size * 1.15, 0);
    ctx.quadraticCurveTo(0, -size * 0.12, size * 1.15, 0);
    ctx.quadraticCurveTo(0, size * 0.12, -size * 1.15, 0);
    ctx.moveTo(0, -size * 0.95);
    ctx.quadraticCurveTo(size * 0.12, 0, 0, size * 0.95);
    ctx.quadraticCurveTo(-size * 0.12, 0, 0, -size * 0.95);
    ctx.fill();
    ctx.restore();
  }

  // =========================================================================
  // 100% REAL IN-ENGINE 5-SHOT PRE-FIGHT CUTSCENE ("AMBUSH AT BANDIT BRIDGE")
  // Uses actual Area 9 Alpine Lake, Bandit Bridge, PixiJS WebGL Water, Real Kael,
  // Real Kiki, Real Kanabo Bandit Leader, Full 8-Bandit Squad & Real Tied Mira!
  // =========================================================================
  private beginBanditBridgeCutscene(): void {
    this.input.resetAll();
    this.input.clearEdgeTriggers();
    const { bandits, pigeonGuide } = this.systems;

    this.banditCutsceneSnapshot = {
      playerX: this.player.x,
      playerY: this.player.y,
      playerFacing: this.player.facing,
      playerVisualFacing: this.player.visualFacing,
      playerAngryTimer: this.player.angryTimer,
      playerAngryBlend: this.player.angryBlend,
      playerInBattle: this.player.inBattle,
      ambushTriggered: bandits.ambushTriggered,
      bandits: (bandits.enemies ?? []).map((b) => ({
        x: b.x,
        y: b.y,
        facing: b.facing,
        state: b.state,
        isActuallyMoving: b.isActuallyMoving,
        walkPhase: b.walkPhase,
        animTime: b.animTime,
      })),
      kiki: {
        x: pigeonGuide.x ?? 17820,
        y: pigeonGuide.y ?? -900,
        facing: pigeonGuide.facing ?? 1,
        mode: pigeonGuide.mode ?? 'cruise',
        simPhase: pigeonGuide.simPhase ?? 0,
        waitingAtEdge: !!pigeonGuide.waitingAtEdge,
      },
      camX: this.camera.x,
      camY: this.camera.y,
      camPrevX: this.camera.prevX,
    };
  }

  private endBanditBridgeCutscene(): void {
    const { bandits, pigeonGuide, elaraRescue } = this.systems;
    const snap = this.banditCutsceneSnapshot;
    this.banditCutsceneSnapshot = null;

    this.resetCinemaLens();

    const kaelRig = document.getElementById('kael-rig');
    if (kaelRig) kaelRig.style.display = '';
    const banditsLayer = document.getElementById('bandits-svg-layer');
    if (banditsLayer) banditsLayer.style.display = '';

    if (snap) {
      this.player.x = snap.playerX;
      this.player.y = snap.playerY;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.facing = 1;
      this.player.visualFacing = 1;
      this.player.angryTimer = 2.6;
      this.player.angryBlend = 1.0;
      this.player.inBattle = true;
      this.player.isTalking = false;

      // Keep Kael's Twin Short Swords drawn right out of Shot 5 straight into the bridge battle!
      this.banditBridgeSwordAutoEquipped = true;
      if (this.player.weapon !== 'dual-swords') {
        this.hud.equipWeapon('dual-swords', false);
      }

      bandits.ambushTriggered = snap.ambushTriggered;
      const list = bandits.enemies ?? [];
      for (let i = 0; i < snap.bandits.length && i < list.length; i++) {
        const b = list[i];
        const bs = snap.bandits[i];
        b.x = bs.x;
        b.y = bs.y;
        b.facing = bs.facing;
        b.state = bs.state;
        b.isActuallyMoving = bs.isActuallyMoving;
        b.walkPhase = bs.walkPhase;
        b.animTime = bs.animTime;
        b.cutsceneTalk = false;
        b._vis = undefined;
      }

      pigeonGuide.x = snap.kiki.x;
      pigeonGuide.y = snap.kiki.y;
      pigeonGuide.facing = snap.kiki.facing;
      pigeonGuide.mode = snap.kiki.mode;
      pigeonGuide.simPhase = snap.kiki.simPhase;
      pigeonGuide.waitingAtEdge = snap.kiki.waitingAtEdge;

      this.camera.x = snap.camX;
      this.camera.y = snap.camY;
      this.camera.prevX = snap.camPrevX;

      this.player.syncSVG(this.camera.x, this.camera.y);
      elaraRescue.syncSVG(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H);
      bandits.syncSVGs(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H, 0.016);
    }

    this.input.resetAll();
    this.input.clearEdgeTriggers();
  }

  private renderBanditBridgeCutsceneFrame(frame: BanditBridgeDirectorFrame): void {
    const { bastion, bandits, elaraRescue, forest, pigeonGuide } = this.systems;
    const player = this.player;
    const { shotId, u, elapsed, dt } = frame;
    const t = this.time + elapsed;
    const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
    const easeInOut = (x: number) => {
      const c = clamp(x, 0, 1);
      return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
    };

    const getBridgeSurfaceY = (wx: number): number => {
      const by = typeof bastion.getBridgeY === 'function' ? bastion.getBridgeY(wx) : null;
      return by !== null ? by : bastion.getUpperPlateauY(wx);
    };
    const bridgeGroundY = getBridgeSurfaceY(17820);
    const sanctuaryGroundY = bastion.getUpperPlateauY(20756);
    const kaelRig = document.getElementById('kael-rig');
    const banditsLayer = document.getElementById('bandits-svg-layer');
    const list = bandits.enemies ?? [];

    // Ensure bandits.syncSVGs renders all bridge & guard bandits cleanly during the cutscene
    bandits.ambushTriggered = true;

    let camX = 17520;
    let camY = bridgeGroundY - 472;
    let zoom = 1.1;
    let originX = 50;
    let originY = 57;
    let tiltDeg = 0;
    let pitchDeg = 0;
    let yawDeg = 0;
    let showKael = false;
    let showMira = false;
    let showKiki = false;
    let kikiAnchorX = 17820;

    player.isTalking = false;

    // Clear talking flag each frame before setting active speaker
    for (const b of list) {
      b.cutsceneTalk = false;
      b.isActuallyMoving = false;
    }

    const placeBandit = (idx: number, x: number, facing: number, state: string, talk = false, moving = false) => {
      const b = list[idx];
      if (!b) return;
      b.x = x;
      // Use exact Edanda Bridge deck height (`getBridgeY`) so bandits stand FIRMLY ON THE WOODEN BRIDGE, never underwater!
      b.y = getBridgeSurfaceY(x + b.w * 0.5) - b.h;
      b.facing = facing;
      b.state = state;
      b.cutsceneTalk = talk;
      b.isActuallyMoving = moving;
      b.animTime += dt;
      if (moving) b.walkPhase = (b.walkPhase ?? 0) + dt * 8.5;
    };

    if (shotId === 0) {
      // SHOT 1: 3D Crane Wide Bridge Reveal — Kael meets Kanabo Bandit Leader & squad ON TOP of the Edanda Bridge!
      showKael = true;
      showKiki = true;
      kikiAnchorX = 17840;

      player.x = 17748;
      player.facing = 1;
      player.visualFacing = 1;
      player.inBattle = false;
      player.angryBlend = clamp(u * 1.4, 0, 0.75);
      player.animTime += dt;

      const stepU = easeOut(clamp(u / 0.42, 0, 1));
      const leaderX = lerp(18165, 18058, stepU);
      placeBandit(3, leaderX, -1, stepU < 0.92 ? 'idle' : 'cutscene_taunt', u > 0.14 && u < 0.92, stepU < 0.92);
      placeBandit(0, 18168, -1, 'idle');
      placeBandit(2, 18248, -1, 'idle');
      placeBandit(4, 18332, -1, 'cutscene_ready');
      placeBandit(1, 18420, -1, 'idle');
      placeBandit(5, 18520, -1, 'idle');
      placeBandit(6, 18610, -1, 'idle');
      placeBandit(7, 18710, -1, 'cutscene_ready');

      camX = 17530;
      camY = bridgeGroundY - 472;
      zoom = lerp(1.06, 1.28, easeInOut(u));
      originX = 48;
      originY = 57;
      pitchDeg = lerp(-4.0, -1.0, easeInOut(u));
      yawDeg = lerp(-6.0, 2.0, easeInOut(u));
      tiltDeg = 0;
    } else if (shotId === 1) {
      // SHOT 2A (u < 0.28, ~1.7s -> "Mira...!"): Steady 3D Captive Glimpse ->
      // SHOT 2B (u >= 0.28, ~4.4s -> "Step aside — let her go right now..."): Crisp Reverse 3D Cut onto Kael Talking!
      if (u < 0.28) {
        const subU = u / 0.28;
        showMira = true;

        elaraRescue.elaraX = 20756;
        elaraRescue.facing = -1;
        elaraRescue.visualFacing = -1;
        if (elaraRescue.pose) {
          const tugCycle = Math.sin(t * 2.2);
          const tug = tugCycle > 0.52 ? Math.sin((tugCycle - 0.52) * 26) : 0;
          elaraRescue.pose.bobY = Math.sin(t * 3.0) * 1.6;
          elaraRescue.pose.torsoLean = -3.5 + tug * 4.2;
          elaraRescue.pose.headTilt = 4 + Math.sin(t * 1.8) * 3.2 + tug * 4.5;
          elaraRescue.pose.ponytail = Math.sin(t * 2.6) * 7 + tug * 9;
          elaraRescue.pose.fShoulder = 16 + tug * 4;
          elaraRescue.pose.fElbow = 22;
          elaraRescue.pose.bShoulder = 24 - tug * 4;
          elaraRescue.pose.bElbow = 26;
        }

        placeBandit(5, 20648, -1, 'cutscene_ready');
        placeBandit(7, 20842, -1, 'cutscene_ready');

        camX = 20115;
        camY = sanctuaryGroundY - 474;
        zoom = lerp(1.56, 1.94, easeOut(subU));
        originX = 50;
        originY = 57;
        pitchDeg = -2.2;
        yawDeg = lerp(5.5, -1.5, easeInOut(subU));
        tiltDeg = 0;
      } else {
        // Crisp Reverse 3D Close-Up onto Kael shouting fiercely back at the Bandit Leader (live talking mouth!)
        const subU = (u - 0.28) / 0.72;
        showKael = true;
        showKiki = true;
        kikiAnchorX = 17810;

        player.x = 17748;
        player.facing = 1;
        player.visualFacing = 1;
        player.inBattle = false;
        player.angryTimer = 2.0;
        player.angryBlend = 0.92;
        player.isTalking = subU < 0.92;
        player.animTime += dt;

        placeBandit(3, 18058, -1, 'idle');
        placeBandit(0, 18168, -1, 'idle');

        camX = 17135;
        camY = bridgeGroundY - 470;
        zoom = lerp(1.94, 2.30, easeOut(subU));
        originX = 49.5;
        originY = 56;
        pitchDeg = 3.8;
        yawDeg = lerp(-7.0, -2.0, easeInOut(subU));
        tiltDeg = 0;
      }
    } else if (shotId === 2) {
      // SHOT 3: Rock-Steady 3D Low-Angle Close-Up on Armored Kanabo Bandit Leader on the Edanda Bridge!
      showKael = true;
      player.x = 17748;
      player.facing = 1;
      player.visualFacing = 1;

      placeBandit(3, 18058, -1, 'cutscene_taunt', u > 0.08 && u < 0.94);
      placeBandit(0, 18162, -1, 'cutscene_ready');
      placeBandit(2, 18242, -1, 'cutscene_ready');
      placeBandit(4, 18328, -1, 'cutscene_ready');

      const leaderBridgeY = getBridgeSurfaceY(18082);
      camX = 17445;
      camY = leaderBridgeY - 462;
      zoom = lerp(2.02, 2.36, easeOut(u));
      originX = 50;
      originY = 57;
      pitchDeg = 7.2;
      yawDeg = lerp(6.5, -2.5, easeInOut(u));
      tiltDeg = 1.2;
    } else if (shotId === 3) {
      // SHOT 4: Smooth 3D Tracking Dolly along the Edanda Bridge — Archers draw arrows, Blades ready!
      showKael = true;
      player.x = 17748;
      player.facing = 1;
      player.visualFacing = 1;

      placeBandit(3, 18058, -1, 'cutscene_taunt', u > 0.06 && u < 0.85);
      placeBandit(0, 18168, -1, 'cutscene_ready');
      placeBandit(2, 18268, -1, 'cutscene_ready');
      placeBandit(4, 18378, -1, 'cutscene_ready');
      placeBandit(1, 18488, -1, 'cutscene_ready');
      placeBandit(5, 18605, -1, 'cutscene_ready');
      placeBandit(6, 18715, -1, 'cutscene_ready');
      placeBandit(7, 18825, -1, 'cutscene_ready');

      camX = lerp(17510, 17960, easeInOut(u));
      camY = bridgeGroundY - 468;
      zoom = lerp(1.26, 1.44, easeOut(u));
      originX = 52;
      originY = 57;
      pitchDeg = -2.0;
      yawDeg = lerp(-6.5, 5.5, easeInOut(u));
      tiltDeg = -1.2;
    } else {
      // SHOT 5: Rock-Steady 3D Hero Close-Up on Real Kael Speaking Fiercely & Drawing Twin Short Swords!
      showKael = true;
      showKiki = true;
      kikiAnchorX = 17790;

      if (u >= 0.26 && player.weapon !== 'dual-swords') {
        this.hud.equipWeapon('dual-swords', false);
      }
      player.x = 17748;
      player.facing = 1;
      player.visualFacing = 1;
      player.inBattle = u >= 0.24;
      player.isTalking = u > 0.08 && u < 0.88;
      player.angryTimer = 3.0;
      player.angryBlend = 1.0;
      player.animTime += dt;

      placeBandit(3, 18058, -1, 'cutscene_ready');
      placeBandit(0, 18168, -1, 'cutscene_ready');

      camX = 17135;
      camY = bridgeGroundY - 470;
      zoom = lerp(1.86, 2.32, easeOut(u));
      originX = 49.5;
      originY = 56;
      pitchDeg = 4.5;
      yawDeg = lerp(-7.5, 2.0, easeInOut(u));
      tiltDeg = 0;
    }

    // Apply True 3D Multi-Plane Perspective Camera Lens across all 4 real game layers!
    this.applyCinemaLens(originX, originY, zoom, tiltDeg, 0, 0, false, pitchDeg, yawDeg);

    // 1. Render 100% REAL Area 9 Alpine Lake, Bandit Bridge & Ancient Sakura Tree!
    const camDeltaX = camX - this.camera.prevX;
    this.camera.prevX = camX;

    this.skyRenderer.render(this.ctx, forest, camX, camY, t, false, 1);
    bastion.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, t);
    if (showMira) {
      elaraRescue.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, t);
    }

    // Real ground contact shadows
    this.ctx.save();
    this.ctx.translate(0, -camY);
    bandits.renderShadows(this.ctx, camX);
    if (showKael) player.drawShadow(this.ctx, camX);
    this.ctx.restore();

    // 2. Sync 100% REAL SVG CHARACTER RIGS
    if (kaelRig) kaelRig.style.display = showKael ? '' : 'none';
    if (showKael) {
      const targetKaelX = player.x;
      const targetKaelY = bastion.getUpperPlateauY(targetKaelX + player.w * 0.5) - player.h;
      this.systems.ground.setActorFeetY(targetKaelY + player.h);
      player.update(dt, CALM_KEYS);
      player.x = targetKaelX;
      player.y = targetKaelY;
      player.vx = 0;
      player.vy = 0;
      player.syncSVG(camX, camY);
    }

    elaraRescue.syncSVG(showMira ? camX : -99999, camY, LOGICAL_W, LOGICAL_H);
    if (banditsLayer) banditsLayer.style.display = '';
    bandits.syncSVGs(camX, camY, LOGICAL_W, LOGICAL_H, dt);

    // Real PixiJS WebGL GPU Alpine Lake Water Reflections!
    this.gpuWater.render({
      camX,
      camY,
      time: t,
      playerX: player.x,
      playerY: player.y,
      playerW: player.w,
      playerH: player.h,
      playerVx: 0,
      playerVy: 0,
      isSwimming: false,
    });

    // 3. Real Foreground Foliage, Real Swirling Petals, Real Live Flying Kiki & Hero Glint FX!
    this.fgCtx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
    this.fgCtx.save();
    this.fgCtx.translate(0, -camY);
    bastion.renderFrontHighlandFlowers(this.fgCtx, camX, LOGICAL_W, t);
    this.fgCtx.restore();

    forest.renderForegroundBranches(this.fgCtx, camX, LOGICAL_W, t);
    forest.renderParticlesAndLighting(this.fgCtx, camX, camDeltaX, LOGICAL_W, LOGICAL_H, dt, t);

    if (showKiki) {
      pigeonGuide.stepCutsceneFlight?.(dt, kikiAnchorX, bridgeGroundY, t);
      pigeonGuide.render(this.fgCtx, camX, camY, LOGICAL_W, LOGICAL_H, t);
    }

    // Crisp Cyan-White Eye & Twin Sword Glint right as Kael draws his swords in Shot 5!
    if (shotId === 4 && u >= 0.26 && u < 0.82) {
      const gA = Math.sin(((u - 0.26) / 0.56) * Math.PI);
      const eyeX = player.x + player.w * 0.5 + 8 - camX;
      const eyeY = player.y + 18 - camY;
      this.drawCutsceneStarFlare(this.fgCtx, eyeX, eyeY, 36 * gA, '#8af4ff');
      if (u < 0.56) {
        const sA = Math.sin(((u - 0.26) / 0.30) * Math.PI);
        this.drawCutsceneStarFlare(this.fgCtx, eyeX + 26, eyeY + 34, 42 * sA, '#ffffff');
      }
    }
  }

  // =========================================================================
  // 100% REAL IN-ENGINE 5-SHOT CUTSCENE ("AMBUSH AT CRIMSON SLOPE")
  // Uses actual Area 10 Crimson Slopes, Crimson Arched Bridge, Crimson Pond
  // WebGL Water, Real Red & Yellow Ninjas, Real Shadow Blade Lieutenant & Kael!
  // =========================================================================
  private beginCrimsonSlopeCutscene(): void {
    this.input.resetAll();
    this.input.clearEdgeTriggers();
    const { crimsonShinobi, shadowLieutenant } = this.systems;
    const ltFighter = shadowLieutenant.fighter;

    this.crimsonCutsceneSnapshot = {
      playerX: this.player.x,
      playerY: this.player.y,
      playerFacing: this.player.facing,
      playerVisualFacing: this.player.visualFacing,
      playerAngryTimer: this.player.angryTimer,
      playerAngryBlend: this.player.angryBlend,
      playerInBattle: this.player.inBattle,
      ninjas: (crimsonShinobi.enemies ?? []).map((e) => ({
        x: e.x,
        y: e.y,
        facing: e.facing,
        state: e.state,
        deadTimer: e.deadTimer,
        homeX: e.fighter?.homeX ?? e.x,
        groundY: e.fighter?.groundY ?? e.y + e.h,
        fighterFacing: e.fighter?.facing ?? e.facing,
        fighterState: e.fighter?.state ?? 'idle',
      })),
      lieutenant: ltFighter
        ? {
          homeX: ltFighter.homeX,
          groundY: ltFighter.groundY,
          facing: ltFighter.facing,
          state: ltFighter.state,
          phase2: !!ltFighter.phase2,
        }
        : undefined,
      camX: this.camera.x,
      camY: this.camera.y,
      camPrevX: this.camera.prevX,
    };
  }

  private endCrimsonSlopeCutscene(): void {
    const { crimsonShinobi, shadowLieutenant } = this.systems;
    const snap = this.crimsonCutsceneSnapshot;
    this.crimsonCutsceneSnapshot = null;

    this.resetCinemaLens();

    const kaelRig = document.getElementById('kael-rig');
    if (kaelRig) kaelRig.style.display = '';

    if (snap) {
      this.player.x = snap.playerX;
      this.player.y = snap.playerY;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.facing = 1;
      this.player.visualFacing = 1;
      this.player.angryTimer = 2.8;
      this.player.angryBlend = 1.0;
      this.player.inBattle = true;
      this.player.isTalking = false;

      if (this.player.weapon !== 'dual-swords') {
        this.hud.equipWeapon('dual-swords', false);
      }

      const ninjaList = crimsonShinobi.enemies ?? [];
      for (let i = 0; i < snap.ninjas.length && i < ninjaList.length; i++) {
        const e = ninjaList[i];
        const ns = snap.ninjas[i];
        e.x = ns.x;
        e.y = ns.y;
        e.facing = ns.facing;
        e.state = ns.state;
        e.deadTimer = ns.deadTimer;
        if (e.fighter) {
          e.fighter.homeX = ns.homeX;
          e.fighter.groundY = ns.groundY;
          e.fighter.facing = ns.fighterFacing;
          e.fighter.offsetX = 0;
          e.fighter.offsetY = 0;
          e.fighter.setAction(ns.fighterState || 'idle');
        }
      }

      if (shadowLieutenant.fighter && snap.lieutenant) {
        shadowLieutenant.fighter.cutsceneTalk = false;
        shadowLieutenant.fighter.homeX = snap.lieutenant.homeX;
        shadowLieutenant.fighter.groundY = snap.lieutenant.groundY;
        shadowLieutenant.fighter.facing = snap.lieutenant.facing;
        shadowLieutenant.fighter.offsetX = 0;
        shadowLieutenant.fighter.offsetY = 0;
        shadowLieutenant.fighter.phase2 = snap.lieutenant.phase2;
        shadowLieutenant.fighter.setAction(snap.lieutenant.state || 'idle');
      }

      this.camera.x = snap.camX;
      this.camera.y = snap.camY;
      this.camera.prevX = snap.camPrevX;

      this.player.syncSVG(this.camera.x, this.camera.y);
    }

    this.input.resetAll();
    this.input.clearEdgeTriggers();
  }

  private renderCrimsonSlopeCutsceneFrame(frame: CrimsonSlopeDirectorFrame): void {
    const { bastion, crimsonShinobi, shadowLieutenant, forest } = this.systems;
    const player = this.player;
    const { shotId, u, elapsed, dt } = frame;
    const t = this.time + elapsed;
    const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
    const easeInOut = (x: number) => {
      const c = clamp(x, 0, 1);
      return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
    };

    // Exact Crimson Bridge / Crimson Islet surface height (keeps every Ninja, Lieutenant & Kael ABOVE Crimson Pond water!)
    const getCrimsonSurfaceY = (wx: number): number => {
      const sy = typeof bastion.getSupportY === 'function' ? bastion.getSupportY(wx, -740) : null;
      return sy !== null && Number.isFinite(sy) ? sy : bastion.getUpperPlateauY(wx);
    };

    const kaelRig = document.getElementById('kael-rig');
    const ninjaList = crimsonShinobi.enemies ?? [];
    const ltFighter = shadowLieutenant.fighter;

    // Balanced Crimson Bridge standoff spacing: generous gap on Kael's left while keeping both sides clearly framed!
    const kaelX = 23800;
    const kaelGroundY = getCrimsonSurfaceY(kaelX + player.w * 0.5);
    const isletGroundY = getCrimsonSurfaceY(24195);

    let camX = 23465;
    let camY = isletGroundY - 470;
    let zoom = 1.12;
    let originX = 50;
    let originY = 57;
    let tiltDeg = 0;
    let pitchDeg = 0;
    let yawDeg = 0;
    let showKael = true;
    let showLieutenant = false;
    let ltX = 24195;
    let ltGroundY = isletGroundY;
    let ltAirLift = 0;
    let smokeBursts: Array<{ x: number; y: number; progress: number; gold: boolean }> = [];

    player.isTalking = false;
    if (ltFighter) ltFighter.cutsceneTalk = false;

    const placeNinja = (idx: number, x: number, facing: number, action: string, airLift = 0) => {
      const n = ninjaList[idx];
      if (!n?.fighter) return;
      const gy = getCrimsonSurfaceY(x);
      n.x = x;
      n.y = gy - n.h - airLift;
      n.facing = facing;
      n.fighter.homeX = x;
      n.fighter.groundY = gy;
      n.fighter.facing = facing;
      n.fighter.offsetX = 0;
      n.fighter.offsetY = -airLift;
      if (n.fighter.state !== action) n.fighter.setAction(action);
      n.fighter.update(dt, t, x, gy);
      n.fighter.offsetY = -airLift;
    };

    if (shotId === 0) {
      // SHOT 1: Wide Crimson Bridge Ambush — Kael on left with clean standoff gap as 5 Red & Yellow Ninjas drop in!
      player.x = kaelX;
      player.facing = 1;
      player.visualFacing = 1;
      player.inBattle = false;
      player.angryBlend = clamp(u * 1.6, 0, 0.85);
      player.animTime += dt;

      const dropU = easeOut(clamp(u / 0.34, 0, 1));
      const dropLift = (1 - dropU) * 165;
      const ninjaSpots: Array<[number, number, string]> = [
        [1, 24060, dropU < 0.92 ? 'vaultLeap' : 'steelParry'], // Red Akakage front
        [0, 24130, dropU < 0.92 ? 'vaultLeap' : 'idle'],       // Yellow Raijin
        [3, 24205, dropU < 0.92 ? 'vaultLeap' : 'steelParry'], // Red Akakage center
        [2, 24280, dropU < 0.92 ? 'vaultLeap' : 'idle'],       // Yellow Raijin
        [4, 24355, dropU < 0.92 ? 'vaultLeap' : 'steelParry'], // Yellow Raijin back
      ];
      for (const [idx, nx, act] of ninjaSpots) {
        placeNinja(idx, nx, -1, act, dropLift);
      }
      if (u >= 0.22 && u < 0.62) {
        const sp = (u - 0.22) / 0.40;
        smokeBursts.push(
          { x: 24060, y: getCrimsonSurfaceY(24060) - 36, progress: sp, gold: false },
          { x: 24205, y: getCrimsonSurfaceY(24205) - 36, progress: sp, gold: true },
          { x: 24335, y: getCrimsonSurfaceY(24335) - 36, progress: sp, gold: false },
        );
      }

      camX = 23455;
      camY = isletGroundY - 472;
      zoom = lerp(1.08, 1.32, easeInOut(u));
      originX = 50;
      originY = 57;
      pitchDeg = lerp(-3.5, -1.0, easeInOut(u));
      yawDeg = lerp(-5.5, 2.0, easeInOut(u));
    } else if (shotId === 1) {
      // SHOT 2: Shadow Blade Lieutenant drops onto Crimson Islet flanked by Red & Yellow Ninjas facing Kael!
      showLieutenant = true;
      player.x = kaelX;
      player.facing = 1;
      player.visualFacing = 1;
      player.inBattle = true;
      player.angryBlend = 0.85;

      const dropU = easeOut(clamp(u / 0.28, 0, 1));
      ltX = 24195;
      ltGroundY = getCrimsonSurfaceY(ltX);
      ltAirLift = (1 - dropU) * 195;

      placeNinja(1, 24060, -1, 'idle');
      placeNinja(0, 24122, -1, 'steelParry');
      placeNinja(3, 24272, -1, 'steelParry');
      placeNinja(2, 24335, -1, 'idle');
      placeNinja(4, 24400, -1, 'idle');

      if (ltFighter) {
        ltFighter.homeX = ltX;
        ltFighter.groundY = ltGroundY;
        ltFighter.facing = -1;
        ltFighter.offsetX = 0;
        ltFighter.phase2 = false;
        ltFighter.cutsceneTalk = u > 0.16 && u < 0.94;
        const desired = dropU < 0.92 ? 'vaultLeap' : u < 0.65 ? 'twinParry' : 'idle';
        if (ltFighter.state !== desired) ltFighter.setAction(desired);
        ltFighter.update(dt, t, ltX, ltGroundY);
        ltFighter.offsetY = -ltAirLift;
      }

      if (u >= 0.18 && u < 0.65) {
        smokeBursts.push({ x: ltX, y: ltGroundY - 42, progress: (u - 0.18) / 0.47, gold: true });
      }

      camX = 23475;
      camY = ltGroundY - 466;
      zoom = lerp(1.42, 1.72, easeOut(u));
      originX = 53;
      originY = 57;
      pitchDeg = 6.0;
      yawDeg = lerp(5.5, -2.0, easeInOut(u));
      tiltDeg = 0.9;
    } else if (shotId === 2) {
      // SHOT 3: Cinematic Face-Off Two-Shot — Kael on left with clean spacing facing Red/Yellow Ninjas & Ninja Leader!
      showLieutenant = true;
      player.x = kaelX;
      player.facing = 1;
      player.visualFacing = 1;
      player.inBattle = true;
      player.angryTimer = 3.0;
      player.angryBlend = 0.96;
      player.isTalking = u > 0.06 && u < 0.92;
      player.animTime += dt;

      if (player.weapon !== 'dual-swords') {
        this.hud.equipWeapon('dual-swords', false);
      }

      placeNinja(1, 24060, -1, 'steelParry');
      placeNinja(0, 24125, -1, 'idle');
      placeNinja(3, 24270, -1, 'steelParry');
      placeNinja(2, 24335, -1, 'idle');
      if (ltFighter) {
        ltFighter.homeX = 24195;
        ltFighter.groundY = isletGroundY;
        ltFighter.facing = -1;
        ltFighter.offsetX = 0;
        ltFighter.offsetY = 0;
        if (ltFighter.state !== 'idle') ltFighter.setAction('idle');
        ltFighter.update(dt, t, 24195, isletGroundY);
      }

      camX = 23395;
      camY = kaelGroundY - 468;
      zoom = lerp(1.44, 1.70, easeOut(u));
      originX = 48;
      originY = 56.5;
      pitchDeg = 3.4;
      yawDeg = lerp(-5.5, -1.0, easeInOut(u));
    } else if (shotId === 3) {
      // SHOT 4: Ninja Leader orders all 5 Ninjas forward toward Kael & shadow-dashes away in golden smoke!
      player.x = kaelX;
      player.facing = 1;
      player.visualFacing = 1;
      player.inBattle = true;
      player.angryBlend = 1.0;

      const retreatStart = 0.78;
      const retreating = u >= retreatStart;
      const retreatU = easeInOut(clamp((u - retreatStart) / 0.20, 0, 1));
      showLieutenant = u < 0.97;
      ltX = retreating ? lerp(24195, 24680, retreatU) : 24195;
      ltGroundY = getCrimsonSurfaceY(ltX);

      if (ltFighter && showLieutenant) {
        ltFighter.homeX = ltX;
        ltFighter.groundY = ltGroundY;
        ltFighter.facing = retreating ? 1 : -1;
        ltFighter.offsetX = 0;
        ltFighter.offsetY = 0;
        ltFighter.cutsceneTalk = !retreating && u > 0.04;
        const desired = retreating ? 'ninjaSprint' : 'twinParry';
        if (ltFighter.state !== desired) ltFighter.setAction(desired);
        ltFighter.update(dt, t, ltX, ltGroundY);
      }

      if (u >= retreatStart && u < retreatStart + 0.20) {
        smokeBursts.push({ x: 24195, y: isletGroundY - 42, progress: (u - retreatStart) / 0.20, gold: true });
      }

      // All 5 Red & Yellow Ninjas advance cleanly while preserving dramatic standoff spacing from Kael!
      const adv = easeOut(clamp((u - 0.18) / 0.65, 0, 1));
      const sqSpots: Array<[number, number, string]> = [
        [1, lerp(24060, 24020, adv), adv < 0.85 ? 'sprint' : 'steelParry'],
        [0, lerp(24125, 24090, adv), adv < 0.85 ? 'sprint' : 'steelParry'],
        [3, lerp(24245, 24170, adv), adv < 0.85 ? 'sprint' : 'steelParry'],
        [2, lerp(24315, 24245, adv), adv < 0.85 ? 'sprint' : 'idle'],
        [4, lerp(24385, 24320, adv), adv < 0.85 ? 'sprint' : 'steelParry'],
      ];
      for (const [idx, nx, act] of sqSpots) {
        placeNinja(idx, nx, -1, act);
      }

      camX = lerp(23445, 23545, easeInOut(u));
      camY = isletGroundY - 470;
      zoom = lerp(1.18, 1.40, easeOut(u));
      originX = 50;
      originY = 57;
      pitchDeg = -1.8;
      yawDeg = lerp(-5.5, 4.5, easeInOut(u));
      tiltDeg = -1.0;
    } else {
      // SHOT 5: Dramatic Anime Standoff Close-Up — Kael on left with clean spacing facing the advancing Ninjas on right!
      if (player.weapon !== 'dual-swords') {
        this.hud.equipWeapon('dual-swords', false);
      }
      player.x = kaelX;
      player.facing = 1;
      player.visualFacing = 1;
      player.inBattle = true;
      player.isTalking = u > 0.08 && u < 0.86;
      player.angryTimer = 3.0;
      player.angryBlend = 1.0;
      player.animTime += dt;

      placeNinja(1, 24020, -1, 'steelParry');
      placeNinja(0, 24090, -1, 'steelParry');
      placeNinja(3, 24170, -1, 'steelParry');
      placeNinja(2, 24245, -1, 'idle');
      placeNinja(4, 24320, -1, 'steelParry');

      camX = 23370;
      camY = kaelGroundY - 468;
      zoom = lerp(1.48, 1.76, easeOut(u));
      originX = 48;
      originY = 56.5;
      pitchDeg = 4.0;
      yawDeg = lerp(-6.0, 1.8, easeInOut(u));
    }

    // Apply Native Crisp Vector Zoom + Rock-Steady 3D Multi-Plane Perspective Lens!
    this.applyCinemaLens(originX, originY, zoom, tiltDeg, 0, 0, false, pitchDeg, yawDeg);

    // 1. Render 100% REAL Area 10 Crimson Sakura Citadel, Arched Bridge & Evening Sky!
    const camDeltaX = camX - this.camera.prevX;
    this.camera.prevX = camX;

    this.skyRenderer.render(this.ctx, forest, camX, camY, t, true, 1);
    bastion.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, t);

    // Real Ground Contact Shadows + Real Red & Yellow Ninjas + Real Shadow Blade Lieutenant (Canvas2D Rigs!)
    this.ctx.save();
    this.ctx.translate(0, -camY);
    if (showKael) player.drawShadow(this.ctx, camX);

    this.ctx.save();
    this.ctx.translate(-camX, 0);
    for (let i = 0; i < ninjaList.length; i++) {
      ninjaList[i]?.fighter?.draw(this.ctx, true);
    }
    if (showLieutenant && ltFighter) {
      ltFighter.draw(this.ctx, true);
    }
    this.ctx.restore();
    this.ctx.restore();

    // 2. Sync 100% REAL KAEL SVG RIG
    if (kaelRig) kaelRig.style.display = showKael ? '' : 'none';
    if (showKael) {
      const targetKaelX = player.x;
      const targetKaelY = getCrimsonSurfaceY(targetKaelX + player.w * 0.5) - player.h;
      this.systems.ground.setActorFeetY(targetKaelY + player.h);
      player.update(dt, CALM_KEYS);
      player.x = targetKaelX;
      player.y = targetKaelY;
      player.vx = 0;
      player.vy = 0;
      player.syncSVG(camX, camY);
    }

    // Real PixiJS WebGL Crimson Pond Water Reflections!
    const crimsonPondWaterY =
      typeof bastion._getBasePlateauY === 'function' ? bastion._getBasePlateauY(24220) + 16 : undefined;
    this.gpuWater.render({
      camX,
      camY,
      time: t,
      playerX: player.x,
      playerY: player.y,
      playerW: player.w,
      playerH: player.h,
      playerVx: 0,
      playerVy: 0,
      isSwimming: false,
      crimsonPondWaterY,
    });

    // 3. Real Foreground Flowers, Branches, Drifting Petals, Ninja Smoke Bursts & Kael Glint FX!
    this.fgCtx.clearRect(-200, -200, LOGICAL_W + 400, LOGICAL_H + 400);
    this.fgCtx.save();
    this.fgCtx.translate(0, -camY);
    bastion.renderFrontHighlandFlowers(this.fgCtx, camX, LOGICAL_W, t);
    this.fgCtx.restore();

    forest.renderForegroundBranches(this.fgCtx, camX, LOGICAL_W, t);
    forest.renderParticlesAndLighting(this.fgCtx, camX, camDeltaX, LOGICAL_W, LOGICAL_H, dt, t);

    // Golden-Obsidian Ninja Smoke Bursts
    for (const sb of smokeBursts) {
      this.drawNinjaSmokeBurst(this.fgCtx, sb.x - camX, sb.y - camY, sb.progress, sb.gold);
    }

    // Crisp Cyan-White Eye & Twin Sword Glint right on Shot 5!
    if (shotId === 4 && u >= 0.20 && u < 0.82) {
      const gA = Math.sin(((u - 0.20) / 0.62) * Math.PI);
      const eyeX = player.x + player.w * 0.5 + 8 - camX;
      const eyeY = player.y + 18 - camY;
      this.drawCutsceneStarFlare(this.fgCtx, eyeX, eyeY, 36 * gA, '#8af4ff');
      if (u < 0.52) {
        const sA = Math.sin(((u - 0.20) / 0.32) * Math.PI);
        this.drawCutsceneStarFlare(this.fgCtx, eyeX + 26, eyeY + 34, 42 * sA, '#ffffff');
      }
    }
  }

  private drawNinjaSmokeBurst(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    p: number,
    goldAccent: boolean,
  ): void {
    const u = clamp(p, 0, 1);
    const alpha = Math.sin(u * Math.PI) * 0.72;
    if (alpha <= 0.02) return;
    ctx.save();
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2 + 0.3;
      const dist = u * (24 + (i % 3) * 18);
      const r = 14 + u * 22 + (i % 2) * 8;
      ctx.globalAlpha = alpha * (i % 3 === 0 ? 0.65 : 0.85);
      ctx.fillStyle = goldAccent && i % 3 === 0 ? '#facc15' : i % 2 === 0 ? '#1c1f2e' : '#3a3f56';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist * 0.65 - u * 16, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // =========================================================================
  // REAL IN-ENGINE 4-SHOT FIRST-PERSON POV CUTSCENE: "THE COMMANDER'S CHALLENGE"
  // Triggers after defeating Shadow Blade Lieutenant — Kael looks up from
  // Crimson Bridge toward Commander Kurogane silhouetted against the blazing
  // sunset sun atop the Evening Sakura Pagoda Roof!
  // =========================================================================
  private beginPagodaBeckonCutscene(): void {
    const { bossFight } = this.systems;
    this.input.resetAll();
    this.input.clearEdgeTriggers();

    this.pagodaBeckonSnapshot = {
      bossX: bossFight.x,
      bossY: bossFight.y,
      bossFacing: bossFight.facing,
      bossState: bossFight.state,
      bossStateTimer: bossFight.stateTimer,
      bossStateDur: bossFight.stateDur,
      bossAnimT: bossFight.animT,
      bossHideHipKey: !!bossFight.hideHipKey,
      camX: this.camera.x,
      camY: this.camera.y,
      camPrevX: this.camera.prevX,
    };
  }

  private endPagodaBeckonCutscene(): void {
    const { bossFight, bandits, elaraRescue } = this.systems;
    const snap = this.pagodaBeckonSnapshot;
    this.pagodaBeckonSnapshot = null;

    this.resetCinemaLens();

    const kaelRig = document.getElementById('kael-rig');
    if (kaelRig) kaelRig.style.display = '';
    const banditsLayer = document.getElementById('bandits-svg-layer');
    if (banditsLayer) {
      banditsLayer.style.display = '';
      for (let i = 0; i < banditsLayer.children.length; i++) {
        const child = banditsLayer.children[i] as SVGElement;
        if (child.id === 'sakura-final-boss-root') continue;
        child.style.display = 'none';
      }
    }
    for (const b of bandits.enemies ?? []) {
      b._vis = undefined;
    }

    bossFight.beckonProg = 0;
    bossFight.beckonCurl = 0;
    bossFight.cutsceneHeadTilt = undefined;
    bossFight.cutsceneTorsoLean = undefined;
    bossFight.cutsceneSmirk = false;
    bossFight.cutsceneNarrowEyes = false;
    if (bossFight.svgRoot) {
      bossFight.svgRoot.style.filter = '';
    }

    if (snap) {
      bossFight.x = snap.bossX;
      bossFight.y = snap.bossY;
      bossFight.facing = snap.bossFacing;
      bossFight.state = snap.bossState;
      bossFight.stateTimer = snap.bossStateTimer;
      bossFight.stateDur = snap.bossStateDur;
      bossFight.animT = snap.bossAnimT;
      bossFight.hideHipKey = snap.bossHideHipKey;

      this.camera.x = snap.camX;
      this.camera.y = snap.camY;
      this.camera.prevX = snap.camPrevX;

      this.player.syncSVG(this.camera.x, this.camera.y);
      elaraRescue.syncSVG(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H);
      bandits.syncSVGs(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H, 0.016);
      bossFight.syncSVG(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H, 0.016);
    }

    this.input.resetAll();
    this.input.clearEdgeTriggers();
    this.saveSystem.saveCheckpoint(this.player, this.systems, true);
  }

  private renderPagodaBeckonCutsceneFrame(frame: PagodaBeckonDirectorFrame): void {
    const { bastion, pagoda, bossFight, elaraRescue, forest } = this.systems;
    const { shotId, u, elapsed, dt } = frame;
    const t = this.time + elapsed;
    const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
    const easeInOut = (x: number) => {
      const c = clamp(x, 0, 1);
      return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
    };

    const roofCx = pagoda.bossArena.cx; // 27580
    const roofY = pagoda.bossArena.y;   // -2064
    // Commander stands firmly planted (ZERO sliding!) right at the western Pagoda roof edge beside the Golden Shachihoko finial!
    const bossX = roofCx - 332; // 27248

    // Gentle human First-Person POV breathing sway (standing on the ground looking straight up!)
    const breathY = Math.sin(t * 1.85) * 1.8;
    const breathX = Math.sin(t * 0.90) * 1.4;

    // 100% LEVEL, UPRIGHT architectural framing (ZERO crooked Pagoda house/roof!)
    let camX = bossX - 660 + breathX;
    let camY = roofY - 510 + breathY;
    let zoom = 1.08;
    let originX = 52;
    let originY = 60;
    const pitchDeg = 0;
    const yawDeg = 0;
    const tiltDeg = 0;

    // Kurogane stoic watching expression controls (100% normal full colors — NO shadow darkening, NO sliding!)
    let torsoLean = 6.5;
    let headTilt = 16.0;
    let smirk = false;
    let narrowEyes = true;
    let sunRayIntensity = 0.85;

    if (shotId === 0) {
      // SHOT 0: KAEL'S FIRST-PERSON POV FROM THE GROUND — Smooth, level crane-up along the upright
      // 7-story Evening Sakura Pagoda up to Commander standing firmly at the western roof edge!
      const lookUp = easeInOut(clamp(u / 0.84, 0, 1));
      camX = lerp(bossX - 820, bossX - 660, lookUp) + breathX;
      camY = lerp(roofY + 640, roofY - 510, lookUp) + breathY;
      zoom = lerp(1.02, 1.16, easeOut(u));
      originX = 52;
      originY = 60;

      torsoLean = 7.0;
      headTilt = 17.0;
      smirk = false;
      narrowEyes = true;
      sunRayIntensity = lerp(0.50, 0.85, lookUp);
    } else if (shotId === 1) {
      // SHOT 1: KAEL'S POV FOCUS ON THE ROOF EDGE — Commander stands rock-solid at the edge,
      // watching Kael below in natural sunset light with his crimson scarf billowing in the wind!
      camX = bossX - lerp(660, 646, easeInOut(u)) + breathX * 0.6;
      camY = roofY - lerp(510, 504, easeInOut(u)) + breathY * 0.6;
      zoom = lerp(1.18, 1.98, easeInOut(u));
      originX = 51;
      originY = 59.5;

      torsoLean = lerp(7.0, 5.5, easeInOut(u));
      headTilt = lerp(17.0, 15.0, easeInOut(u));
      smirk = u > 0.62;
      narrowEyes = true;
      sunRayIntensity = 0.88;
    } else if (shotId === 2) {
      // SHOT 2: KAEL'S POV SHARP CLOSE-UP ON COMMANDER'S FACE ("mune iriyawwen") —
      // Normal crisp full colors: narrowed glowing crimson-gold eyes gaze down at Kael ->
      // cold confident anime smirk -> subtle challenging upward chin-tilt ("Come up to the roof...")!
      camX = bossX - 642 + breathX * 0.35;
      camY = roofY - 502 + breathY * 0.35;
      zoom = lerp(2.26, 2.74, easeOut(u));
      originX = 50.2;
      originY = 57.5;

      torsoLean = lerp(5.5, 3.5, easeInOut(u));
      smirk = u >= 0.24;
      narrowEyes = true;

      if (u < 0.32) {
        headTilt = 16.0;
      } else if (u < 0.66) {
        headTilt = lerp(16.0, -4.0, easeInOut((u - 0.32) / 0.34));
      } else {
        headTilt = lerp(-4.0, 12.0, easeInOut((u - 0.66) / 0.34));
      }
      sunRayIntensity = 0.90;
    } else {
      // SHOT 3: KAEL'S POV PULL-BACK — Commander remains firmly planted (ZERO foot sliding!) on the roof edge
      // gazing down calmly while evening wind & backlit crimson sakura petals sweep across Kael's view!
      camX = bossX - 655 + breathX;
      camY = roofY - 510 + breathY;
      zoom = lerp(2.44, 1.38, easeInOut(u));
      originX = 51.5;
      originY = 59.5;

      torsoLean = lerp(3.5, 5.0, easeInOut(u));
      headTilt = lerp(12.0, 15.0, easeInOut(u));
      smirk = true;
      narrowEyes = true;
      sunRayIntensity = lerp(0.90, 1.0, easeOut(u));
    }

    // Apply Native Crisp Vector Zoom (ZERO CSS tilt/warp -> 100% straight, majestic Pagoda & razor-sharp Commander!)
    this.applyCinemaLens(originX, originY, zoom, tiltDeg, 0, 0, false, pitchDeg, yawDeg);

    // 1. Render 100% REAL Pagoda Sunset Sky (Blazing Sunset Sun!) + Lower Courtyard (on initial upward pan) + Real 7-Story Pagoda!
    const camDeltaX = camX - this.camera.prevX;
    this.camera.prevX = camX;

    this.skyRenderer.render(this.ctx, forest, camX, camY, t, true, 1);

    // Warm golden evening sunset rays radiating behind the Pagoda roof!
    const kuroScreenX = bossX - camX;
    const kuroSunY = roofY - 86 - camY;
    this.drawPagodaBacklightRays(this.ctx, kuroScreenX + 20, kuroSunY - 12, t, sunRayIntensity);

    if (camY > -1850) {
      bastion.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, t);
    }
    pagoda.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, t);

    // Real rooftop edge shadow beneath Kurogane
    this.ctx.save();
    this.ctx.translate(0, -camY);
    this.ctx.fillStyle = 'rgba(10, 6, 18, 0.56)';
    this.ctx.beginPath();
    this.ctx.ellipse(bossX - camX, roofY + 7, 32, 6, 0, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();

    // Hide Kael, Mira & Bandits (First-Person POV from Kael's eyes down on the ground!)
    const kaelRig = document.getElementById('kael-rig');
    if (kaelRig) kaelRig.style.display = 'none';
    elaraRescue.syncSVG(-99999, camY, LOGICAL_W, LOGICAL_H);

    const banditsLayer = document.getElementById('bandits-svg-layer');
    if (banditsLayer) {
      banditsLayer.style.display = '';
      for (let i = 0; i < banditsLayer.children.length; i++) {
        const child = banditsLayer.children[i] as SVGElement;
        if (child.id === 'sakura-final-boss-root') continue;
        child.style.display = 'none';
      }
    }

    // 2. Direct 100% REAL COMMANDER KUROGANE SVG RIG in FULL NORMAL COLORS standing firmly planted on the roof edge!
    bossFight.x = bossX;
    bossFight.y = roofY;
    bossFight.facing = -1; // Facing west/left, looking straight DOWN over the edge toward Kael on Crimson Bridge!
    bossFight.hideHipKey = false;
    bossFight.holdingHandKey = false;
    bossFight.state = 'roof_beckon';
    bossFight.stateDur = 1.0;
    bossFight.stateTimer = u;
    bossFight.animT += dt * 1.15;
    bossFight.beckonProg = 0;
    bossFight.beckonCurl = 0;
    bossFight.cutsceneTorsoLean = torsoLean;
    bossFight.cutsceneHeadTilt = headTilt;
    bossFight.cutsceneSmirk = smirk;
    bossFight.cutsceneNarrowEyes = narrowEyes;
    bossFight.syncSVG(camX, camY, LOGICAL_W, LOGICAL_H, dt);

    if (bossFight.svgRoot) {
      // Normal crisp full appearance (NO shadow darkening!) with only a subtle warm sunset rim highlight
      bossFight.svgRoot.style.filter = 'drop-shadow(0 0 6px rgba(255, 188, 86, 0.45))';
    }

    // Clear GPU water overlay (looking high up into the Pagoda evening sky!)
    this.gpuWater.render({
      camX,
      camY,
      time: t,
      playerX: bossX,
      playerY: roofY,
      playerW: 36,
      playerH: 96,
      playerVx: 0,
      playerVy: 0,
      isSwimming: false,
    });

    // 3. Foreground Sunset Shafts Streaming DOWN from Roof Edge -> Kael + Eye Glint + First-Person POV Overlay!
    this.fgCtx.clearRect(-300, -300, LOGICAL_W + 600, LOGICAL_H + 600);
    forest.renderParticlesAndLighting(this.fgCtx, camX, camDeltaX, LOGICAL_W, LOGICAL_H, dt, t);

    // Warm golden rim-bloom & downward diagonal sunset shafts streaming from Commander's roof edge toward Kael below!
    const kuroFaceX = bossX - 8 - camX;
    const kuroFaceY = roofY - 82 - camY;
    this.fgCtx.save();
    const wrapBloom = this.fgCtx.createRadialGradient(kuroFaceX + 10, kuroFaceY - 6, 10, kuroFaceX + 10, kuroFaceY - 6, 230);
    wrapBloom.addColorStop(0, `rgba(255, 208, 104, ${(0.22 * sunRayIntensity).toFixed(3)})`);
    wrapBloom.addColorStop(0.45, `rgba(255, 132, 48, ${(0.12 * sunRayIntensity).toFixed(3)})`);
    wrapBloom.addColorStop(1, 'rgba(255, 80, 32, 0)');
    this.fgCtx.fillStyle = wrapBloom;
    this.fgCtx.beginPath();
    this.fgCtx.arc(kuroFaceX + 10, kuroFaceY - 6, 230, 0, Math.PI * 2);
    this.fgCtx.fill();

    // Diagonal backlit sunset shafts streaming DOWN-LEFT from Commander's roof edge straight into Kael's eyes!
    for (let s = 0; s < 4; s++) {
      const ang = 2.30 + s * 0.14 + Math.sin(t * 0.8 + s) * 0.025;
      const sx0 = kuroFaceX + 18 + s * 14;
      const sy0 = kuroFaceY - 12;
      const len = 560;
      const shaftG = this.fgCtx.createLinearGradient(sx0, sy0, sx0 + Math.cos(ang) * len, sy0 + Math.sin(ang) * len);
      shaftG.addColorStop(0, `rgba(255, 212, 118, ${(0.18 * sunRayIntensity).toFixed(3)})`);
      shaftG.addColorStop(0.5, `rgba(255, 146, 60, ${(0.07 * sunRayIntensity).toFixed(3)})`);
      shaftG.addColorStop(1, 'rgba(255, 104, 42, 0)');
      this.fgCtx.fillStyle = shaftG;
      this.fgCtx.beginPath();
      this.fgCtx.moveTo(sx0, sy0);
      this.fgCtx.lineTo(sx0 + Math.cos(ang - 0.06) * len, sy0 + Math.sin(ang - 0.06) * len);
      this.fgCtx.lineTo(sx0 + Math.cos(ang + 0.06) * len, sy0 + Math.sin(ang + 0.06) * len);
      this.fgCtx.closePath();
      this.fgCtx.fill();
    }
    this.fgCtx.restore();

    if (shotId === 2 && u >= 0.34 && u <= 0.88) {
      const gA = Math.sin(((u - 0.34) / 0.54) * Math.PI);
      this.drawCutsceneStarFlare(this.fgCtx, kuroFaceX - 4, kuroFaceY + 2, 24 * gA, '#ffe478');
      this.drawCutsceneStarFlare(this.fgCtx, kuroFaceX - 4, kuroFaceY + 2, 13 * gA, '#ff4858');
    }

    // Screen-Space First-Person POV Framing (Kael's kasa brim tilted upward, POV vignette, sun-flare & close petals!)
    this.fgCtx.save();
    this.fgCtx.setTransform(RENDER_DPR, 0, 0, RENDER_DPR, 0, 0);
    this.drawFirstPersonPovOverlay(this.fgCtx, t, shotId, u, breathX, breathY, sunRayIntensity);
    this.fgCtx.restore();
  }

  private drawPagodaBacklightRays(
    ctx: CanvasRenderingContext2D,
    sunX: number,
    sunY: number,
    t: number,
    intensity: number,
  ): void {
    ctx.save();
    const halo = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 340);
    halo.addColorStop(0, `rgba(255, 232, 146, ${(0.62 * intensity).toFixed(3)})`);
    halo.addColorStop(0.28, `rgba(255, 158, 52, ${(0.38 * intensity).toFixed(3)})`);
    halo.addColorStop(0.62, `rgba(235, 76, 44, ${(0.16 * intensity).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(180, 36, 62, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 340, 0, Math.PI * 2);
    ctx.fill();

    // Slow-drifting volumetric golden god-rays fanning outward from behind Commander Kurogane!
    const rayCount = 11;
    for (let i = 0; i < rayCount; i++) {
      const baseAng = (i / rayCount) * Math.PI * 2 + Math.sin(t * 0.45 + i * 1.3) * 0.06 + t * 0.035;
      const spread = 0.065 + (i % 3) * 0.025;
      const len = 420 + (i % 2) * 140;
      const rayGrad = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, len);
      rayGrad.addColorStop(0, `rgba(255, 224, 134, ${(0.24 * intensity).toFixed(3)})`);
      rayGrad.addColorStop(0.55, `rgba(255, 148, 56, ${(0.09 * intensity).toFixed(3)})`);
      rayGrad.addColorStop(1, 'rgba(255, 108, 42, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(sunX + Math.cos(baseAng - spread) * len, sunY + Math.sin(baseAng - spread) * len);
      ctx.lineTo(sunX + Math.cos(baseAng + spread) * len, sunY + Math.sin(baseAng + spread) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawFirstPersonPovOverlay(
    ctx: CanvasRenderingContext2D,
    t: number,
    shotId: number,
    u: number,
    breathX: number,
    breathY: number,
    sunIntensity: number,
  ): void {
    // 1. Subtle First-Person Peripheral Eye Vignette (focuses gaze naturally like looking through Kael's eyes)
    const vig = ctx.createRadialGradient(
      LOGICAL_W * 0.5,
      LOGICAL_H * 0.50,
      LOGICAL_W * 0.28,
      LOGICAL_W * 0.5,
      LOGICAL_H * 0.50,
      LOGICAL_W * 0.68,
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(0.74, 'rgba(12, 6, 18, 0.22)');
    vig.addColorStop(1, 'rgba(8, 4, 14, 0.68)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    // 2. Subtle Curved Silhouette of Kael's Bamboo Kasa Hat Brim at the Top Edge of Vision (First-Person POV!)
    const brimDip = (shotId === 0 ? lerp(28, 12, u) : 10) + breathY * 1.4;
    const brimShiftX = breathX * 2.2;
    ctx.save();
    ctx.fillStyle = 'rgba(12, 10, 18, 0.88)';
    ctx.beginPath();
    ctx.moveTo(-40, 0);
    ctx.lineTo(LOGICAL_W + 40, 0);
    ctx.lineTo(LOGICAL_W + 40, 62 + brimDip);
    ctx.quadraticCurveTo(LOGICAL_W * 0.5 + brimShiftX, 18 + brimDip * 0.7, -40, 62 + brimDip);
    ctx.closePath();
    ctx.fill();

    // Warm sunset rim-reflection along the underside edge of Kael's bamboo kasa brim!
    ctx.strokeStyle = `rgba(255, 168, 76, ${(0.34 * sunIntensity).toFixed(2)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-20, 61 + brimDip);
    ctx.quadraticCurveTo(LOGICAL_W * 0.5 + brimShiftX, 17 + brimDip * 0.7, LOGICAL_W + 20, 61 + brimDip);
    ctx.stroke();
    ctx.restore();

    // 3. Anamorphic Warm Sunset Lens-Flare Rings (looking directly into the low evening sun!)
    ctx.save();
    const flareRings = [
      { x: 0.54, y: 0.58, r: 44, a: 0.08, c: '255, 194, 92' },
      { x: 0.61, y: 0.67, r: 24, a: 0.10, c: '255, 134, 72' },
      { x: 0.42, y: 0.41, r: 30, a: 0.06, c: '255, 220, 148' },
    ];
    for (let i = 0; i < flareRings.length; i++) {
      const fr = flareRings[i];
      const fx = LOGICAL_W * fr.x + breathX * (5 + i * 3);
      const fy = LOGICAL_H * fr.y + breathY * (4 + i * 2);
      ctx.fillStyle = `rgba(${fr.c}, ${(fr.a * sunIntensity).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(fx, fy, fr.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 4. Close Foreground Backlit Crimson Sakura Petals Sweeping Past Kael's Eyes!
    const gustBoost = shotId === 3 ? 2.1 : 1.0;
    const petalCount = shotId === 3 ? 24 : 14;
    ctx.save();
    for (let i = 0; i < petalCount; i++) {
      const spd = (170 + (i % 5) * 65) * gustBoost;
      const px = LOGICAL_W + 60 - (((t * spd + i * 197) % (LOGICAL_W + 140)));
      const py = ((i * 93 + t * (28 + (i % 4) * 14) + Math.sin(t * 2.4 + i) * 38) % (LOGICAL_H + 60)) - 30;
      const rot = t * (2.2 + (i % 3) * 0.9) + i * 1.4;
      const sz = 5.5 + (i % 4) * 2.6;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rot);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 206, 136, 0.72)' : 'rgba(242, 108, 126, 0.68)';
      ctx.beginPath();
      ctx.ellipse(0, 0, sz, sz * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // =========================================================================
  // REAL IN-ENGINE 6-SHOT MULTI-ANGLE FINAL BOSS CONFRONTATION CUTSCENE:
  // "FINAL DUEL · EVENING SAKURA PAGODA"
  // Triggers when pressing [E] next to Commander Kurogane on the Pagoda Roof!
  // =========================================================================
  private beginKuroganeIntroCutscene(): void {
    const { bossFight } = this.systems;
    this.input.resetAll();
    this.input.clearEdgeTriggers();

    this.kuroganeIntroSnapshot = {
      playerX: this.player.x,
      playerY: this.player.y,
      bossX: bossFight.x,
      bossY: bossFight.y,
      camX: this.camera.x,
      camY: this.camera.y,
      camPrevX: this.camera.prevX,
    };
  }

  private endKuroganeIntroCutscene(): void {
    const { pagoda, bossFight, bandits, elaraRescue } = this.systems;
    const snap = this.kuroganeIntroSnapshot;
    this.kuroganeIntroSnapshot = null;

    this.resetCinemaLens();

    const kaelRig = document.getElementById('kael-rig');
    if (kaelRig) kaelRig.style.display = '';
    const banditsLayer = document.getElementById('bandits-svg-layer');
    if (banditsLayer) {
      banditsLayer.style.display = '';
      for (let i = 0; i < banditsLayer.children.length; i++) {
        const child = banditsLayer.children[i] as SVGElement;
        if (child.id === 'sakura-final-boss-root') continue;
        child.style.display = 'none';
      }
    }
    for (const b of bandits.enemies ?? []) {
      b._vis = undefined;
    }

    const roofCx = pagoda.bossArena.cx;
    const roofY = pagoda.bossArena.y;

    this.player.x = roofCx - 170;
    this.player.y = roofY - this.player.h;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.onGround = true;
    this.player.facing = 1;
    this.player.visualFacing = 1;
    this.player.inBattle = true;
    this.player.isTalking = false;
    this.player.angryTimer = 3.0;
    this.player.angryBlend = 1.0;
    if (this.player.weapon !== 'dual-swords') {
      this.hud.equipWeapon('dual-swords', false);
    }

    bossFight.x = roofCx + 165;
    bossFight.y = roofY;
    bossFight.facing = -1;
    bossFight.hideHipKey = false;
    bossFight.holdingHandKey = false;
    bossFight.receiveProg = 0;
    bossFight.cutsceneTalking = false;
    bossFight.cutsceneSmirk = false;
    bossFight.cutsceneNarrowEyes = false;
    bossFight.cutsceneHeadTilt = undefined;
    bossFight.cutsceneTorsoLean = undefined;
    if (bossFight.svgRoot) bossFight.svgRoot.style.filter = '';

    this.camera.x = clamp(roofCx - LOGICAL_W * 0.5, 0, WORLD_WIDTH - LOGICAL_W);
    this.camera.y = snap ? snap.camY : roofY - 578;
    this.camera.prevX = this.camera.x;

    this.player.syncSVG(this.camera.x, this.camera.y);
    elaraRescue.syncSVG(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H);
    bandits.syncSVGs(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H, 0.016);
    bossFight.beginFightAfterIntroCutscene?.(this.player);
    bossFight.syncSVG(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H, 0.016);

    this.input.resetAll();
    this.input.clearEdgeTriggers();
  }

  private renderKuroganeIntroCutsceneFrame(frame: KuroganeIntroDirectorFrame): void {
    const { pagoda, bossFight, elaraRescue, forest } = this.systems;
    const player = this.player;
    const { shotId, u, elapsed, dt } = frame;
    const t = this.time + elapsed;
    const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
    const easeInOut = (x: number) => {
      const c = clamp(x, 0, 1);
      return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
    };

    const roofCx = pagoda.bossArena.cx; // 27580
    const roofY = pagoda.bossArena.y;   // -2064
    // Both warriors stand rock-solid on the Pagoda Top Roof framing the giant blazing evening sun between them!
    const kaelX = roofCx - 165;
    const bossX = roofCx + 155;

    let camX = roofCx - 640;
    let camY = roofY - 486;
    let zoom = 1.06;
    let originX = 50;
    let originY = 58;
    let bossState = 'idle';
    let bossTalking = false;
    let bossSmirk = false;
    let bossNarrow = false;
    let hideHipKey = false;
    let holdingHandKey = false;
    let receiveProg = 0;

    player.x = kaelX;
    player.y = roofY - player.h;
    player.vx = 0;
    player.vy = 0;
    player.facing = 1;
    player.visualFacing = 1;
    player.isTalking = false;

    if (shotId === 0) {
      // SHOT 0: Grand Pagoda Top Roof Standoff — Kael & Commander Kurogane face-to-face under the giant sunset!
      player.inBattle = false;
      player.angryBlend = clamp(u * 1.4, 0, 0.75);
      bossState = 'idle';
      bossTalking = u > 0.08 && u < 0.92;
      bossSmirk = u <= 0.08;
      bossNarrow = true;

      camX = roofCx - 640;
      camY = roofY - 486;
      zoom = lerp(1.04, 1.18, easeInOut(u));
      originX = 50;
      originY = 58;
    } else if (shotId === 1) {
      // SHOT 1: Crisp Hero Close-Up on Kael shouting back fiercely!
      player.inBattle = false;
      player.angryTimer = 3.0;
      player.angryBlend = 1.0;
      player.isTalking = u > 0.06 && u < 0.92;
      bossState = 'idle';

      camX = kaelX - 580;
      camY = roofY - 472;
      zoom = lerp(1.86, 2.26, easeOut(u));
      originX = 46;
      originY = 57;
    } else if (shotId === 2) {
      // SHOT 2: Crisp Close-Up on Commander Kurogane raising the stolen golden Chaos Cave Key in his clenched fist!
      player.inBattle = false;
      player.angryBlend = 1.0;
      bossState = 'key_show';
      hideHipKey = true;
      holdingHandKey = true;
      receiveProg = easeOut(clamp(u / 0.34, 0, 1));
      bossSmirk = u < 0.16;
      bossTalking = u >= 0.16 && u < 0.94;
      bossNarrow = true;

      camX = bossX - 665;
      camY = roofY - 476;
      zoom = lerp(1.92, 2.34, easeOut(u));
      originX = 52;
      originY = 56;
    } else if (shotId === 3) {
      // SHOT 3: Hero Close-Up — Kael draws his Twin Short Swords with a blazing cyan-white steel glint!
      if (u >= 0.16 && player.weapon !== 'dual-swords') {
        this.hud.equipWeapon('dual-swords', false);
      }
      player.inBattle = u >= 0.16;
      player.angryTimer = 3.0;
      player.angryBlend = 1.0;
      player.isTalking = u > 0.08 && u < 0.92;
      bossState = 'idle';

      camX = kaelX - 585;
      camY = roofY - 472;
      zoom = lerp(1.86, 2.26, easeOut(u));
      originX = 46;
      originY = 57;
    } else if (shotId === 4) {
      // SHOT 4: Dramatic Boss Close-Up — Commander Kurogane grips his Odachi & unleashes Sakura Gale wind rings!
      if (player.weapon !== 'dual-swords') {
        this.hud.equipWeapon('dual-swords', false);
      }
      player.inBattle = true;
      player.angryBlend = 1.0;
      bossState = 'phase_roar';
      bossTalking = u > 0.06 && u < 0.92;
      bossNarrow = true;

      camX = bossX - 660;
      camY = roofY - 478;
      zoom = lerp(1.82, 2.24, easeOut(u));
      originX = 52;
      originY = 56;
    } else {
      // SHOT 5: Epic Wide Final Duel Ignition — Both warriors blades drawn across the Pagoda Roof under the sunset!
      if (player.weapon !== 'dual-swords') {
        this.hud.equipWeapon('dual-swords', false);
      }
      player.inBattle = true;
      player.angryTimer = 3.0;
      player.angryBlend = 1.0;
      player.isTalking = u > 0.08 && u < 0.78;
      bossState = u < 0.55 ? 'phase_roar' : 'idle';
      bossNarrow = true;

      camX = roofCx - 640;
      camY = roofY - 486;
      zoom = lerp(1.08, 1.34, easeOut(u));
      originX = 50;
      originY = 58;
    }

    // Native Crisp Vector Zoom (ZERO tilt/warp -> 100% upright Pagoda roof & 4K sharp characters!)
    this.applyCinemaLens(originX, originY, zoom, 0, 0, 0, false, 0, 0);

    // 1. Render 100% REAL Pagoda Sunset Sky + Golden Sun Rays + Real 7-Story Evening Sakura Pagoda!
    const camDeltaX = camX - this.camera.prevX;
    this.camera.prevX = camX;

    this.skyRenderer.render(this.ctx, forest, camX, camY, t, true, 1);
    this.drawPagodaBacklightRays(this.ctx, roofCx - camX, roofY - 125 - camY, t, shotId === 5 ? 0.95 : 0.65);
    pagoda.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, t);

    // Real ground contact shadows for Kael & Commander Kurogane on the Pagoda Roof
    this.ctx.save();
    this.ctx.translate(0, -camY);
    player.drawShadow(this.ctx, camX);
    this.ctx.fillStyle = 'rgba(10, 6, 18, 0.50)';
    this.ctx.beginPath();
    this.ctx.ellipse(bossX - camX, roofY + 7, 34, 6.5, 0, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.restore();

    // 2. Sync 100% REAL KAEL & REAL COMMANDER KUROGANE SVG RIGS (full crisp normal colors!)
    const kaelRig = document.getElementById('kael-rig');
    if (kaelRig) kaelRig.style.display = '';
    this.systems.ground.setActorFeetY(roofY);
    player.update(dt, CALM_KEYS);
    player.x = kaelX;
    player.y = roofY - player.h;
    player.vx = 0;
    player.vy = 0;
    player.syncSVG(camX, camY);

    elaraRescue.syncSVG(-99999, camY, LOGICAL_W, LOGICAL_H);
    const banditsLayer = document.getElementById('bandits-svg-layer');
    if (banditsLayer) {
      banditsLayer.style.display = '';
      for (let i = 0; i < banditsLayer.children.length; i++) {
        const child = banditsLayer.children[i] as SVGElement;
        if (child.id === 'sakura-final-boss-root') continue;
        child.style.display = 'none';
      }
    }

    bossFight.x = bossX;
    bossFight.y = roofY;
    bossFight.facing = -1;
    bossFight.hideHipKey = hideHipKey;
    bossFight.holdingHandKey = holdingHandKey;
    bossFight.receiveProg = receiveProg;
    bossFight.state = bossState;
    bossFight.stateDur = 1.0;
    bossFight.stateTimer = u;
    bossFight.animT += dt * 1.15;
    bossFight.cutsceneTalking = bossTalking;
    bossFight.cutsceneSmirk = bossSmirk;
    bossFight.cutsceneNarrowEyes = bossNarrow;
    bossFight.cutsceneHeadTilt = undefined;
    bossFight.cutsceneTorsoLean = undefined;
    if (bossFight.svgRoot) bossFight.svgRoot.style.filter = '';
    bossFight.syncSVG(camX, camY, LOGICAL_W, LOGICAL_H, dt);

    // Clear GPU water overlay (high atop the Pagoda!)
    this.gpuWater.render({
      camX,
      camY,
      time: t,
      playerX: player.x,
      playerY: player.y,
      playerW: player.w,
      playerH: player.h,
      playerVx: 0,
      playerVy: 0,
      isSwimming: false,
    });

    // 3. Foreground Swirling Petals, Chaos Cave Key Shimmer, Twin-Sword & Odachi Duel Glints!
    this.fgCtx.clearRect(-300, -300, LOGICAL_W + 600, LOGICAL_H + 600);
    forest.renderParticlesAndLighting(this.fgCtx, camX, camDeltaX, LOGICAL_W, LOGICAL_H, dt, t);

    // Shot 2: Golden Star-Flare & Rising Sparkles right off the Chaos Cave Key in Kurogane's clenched fist!
    if (shotId === 2 && u >= 0.24) {
      const kAlpha = easeOut(clamp((u - 0.24) / 0.25, 0, 1));
      const pulse = 0.78 + 0.22 * Math.sin(t * 7.5);
      const kx = bossX - 30 - camX;
      const ky = roofY - 76 - camY;
      this.drawCutsceneStarFlare(this.fgCtx, kx, ky, 32 * kAlpha * pulse, '#ffe588');
      for (let i = 0; i < 8; i++) {
        const pT = (t * 0.95 + i * 0.19) % 1;
        const sx = kx + Math.sin(t * 3 + i * 2.1) * (10 + pT * 26);
        const sy = ky - pT * 46;
        const a = Math.sin(pT * Math.PI) * 0.85 * kAlpha;
        this.fgCtx.fillStyle = `rgba(255, 232, 138, ${a.toFixed(2)})`;
        this.fgCtx.beginPath();
        this.fgCtx.arc(sx, sy, 2.0, 0, Math.PI * 2);
        this.fgCtx.fill();
      }
    }

    // Shot 3: Piercing Cyan-White Eye & Twin Short Swords Unsheath Glint on Kael!
    if (shotId === 3 && u >= 0.18 && u <= 0.80) {
      const gA = Math.sin(((u - 0.18) / 0.62) * Math.PI);
      const ex = kaelX + player.w * 0.5 + 8 - camX;
      const ey = roofY - player.h + 18 - camY;
      this.drawCutsceneStarFlare(this.fgCtx, ex, ey, 34 * gA, '#8af4ff');
      if (u < 0.52) {
        const sA = Math.sin(((u - 0.18) / 0.34) * Math.PI);
        this.drawCutsceneStarFlare(this.fgCtx, ex + 26, ey + 34, 42 * sA, '#ffffff');
      }
    }

    // Shot 4: Crimson-Gold Odachi Awakening Wind Sparks & Blade Glint on Commander Kurogane!
    if (shotId === 4 && u >= 0.14 && u <= 0.86) {
      const gA = Math.sin(((u - 0.14) / 0.72) * Math.PI);
      const bx = bossX - 18 - camX;
      const by = roofY - 76 - camY;
      this.drawCutsceneStarFlare(this.fgCtx, bx - 10, by + 22, 40 * gA, '#ff6878');
      this.drawCutsceneStarFlare(this.fgCtx, bx - 10, by + 22, 22 * gA, '#ffe89c');
    }

    // Shot 5: Dual Blades Glint + Sweeping Horizontal Sunset Wind Streaks between Kael & Kurogane!
    if (shotId === 5) {
      this.fgCtx.save();
      this.fgCtx.strokeStyle = 'rgba(255, 224, 178, 0.28)';
      this.fgCtx.lineWidth = 1.8;
      for (let i = 0; i < 12; i++) {
        const lx = LOGICAL_W - ((t * 1180 + i * 240) % (LOGICAL_W + 300));
        const ly = 140 + ((i * 53) % 410);
        this.fgCtx.beginPath();
        this.fgCtx.moveTo(lx, ly);
        this.fgCtx.lineTo(lx + 90 + (i % 3) * 55, ly);
        this.fgCtx.stroke();
      }
      this.fgCtx.restore();

      if (u >= 0.16 && u <= 0.62) {
        const gA = Math.sin(((u - 0.16) / 0.46) * Math.PI);
        this.drawCutsceneStarFlare(this.fgCtx, kaelX + 42 - camX, roofY - 48 - camY, 36 * gA, '#8af4ff');
        this.drawCutsceneStarFlare(this.fgCtx, bossX - 38 - camX, roofY - 54 - camY, 38 * gA, '#ff6878');
      }
    }
  }

  // =========================================================================
  // REAL IN-ENGINE 5-SHOT MULTI-ANGLE MINI-BOSS CONFRONTATION CUTSCENE:
  // "CRIMSON BRIDGE · SHADOW BLADE DUEL"
  // Replaces the old external MP4 clip when pressing [E] next to Shadow Blade Lieutenant!
  // =========================================================================
  private beginLieutenantDuelCutscene(): void {
    const { shadowLieutenant } = this.systems;
    this.input.resetAll();
    this.input.clearEdgeTriggers();

    this.lieutenantDuelSnapshot = {
      playerX: this.player.x,
      playerY: this.player.y,
      ltX: shadowLieutenant.x ?? 24290,
      ltY: shadowLieutenant.y ?? -820,
      camX: this.camera.x,
      camY: this.camera.y,
      camPrevX: this.camera.prevX,
    };
  }

  private endLieutenantDuelCutscene(): void {
    const { bastion, shadowLieutenant, bandits, elaraRescue } = this.systems;
    const snap = this.lieutenantDuelSnapshot;
    this.lieutenantDuelSnapshot = null;

    this.resetCinemaLens();

    const kaelRig = document.getElementById('kael-rig');
    if (kaelRig) kaelRig.style.display = '';
    const banditsLayer = document.getElementById('bandits-svg-layer');
    if (banditsLayer) {
      banditsLayer.style.display = '';
      for (let i = 0; i < banditsLayer.children.length; i++) {
        const child = banditsLayer.children[i] as SVGElement;
        if (child.id === 'sakura-final-boss-root') continue;
        child.style.display = 'none';
      }
    }
    for (const b of bandits.enemies ?? []) {
      b._vis = undefined;
    }

    const getBridgeY = (wx: number): number => {
      const sy = typeof bastion.getSupportY === 'function' ? bastion.getSupportY(wx, -740) : null;
      return sy !== null ? sy : bastion.getUpperPlateauY(wx);
    };

    const kaelX = 24065;
    const ltX = 24295;
    this.player.x = kaelX;
    this.player.y = getBridgeY(kaelX + this.player.w * 0.5) - this.player.h;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.onGround = true;
    this.player.facing = 1;
    this.player.visualFacing = 1;
    this.player.inBattle = true;
    this.player.isTalking = false;
    this.player.angryTimer = 3.0;
    this.player.angryBlend = 1.0;
    if (this.player.weapon !== 'dual-swords') {
      this.hud.equipWeapon('dual-swords', false);
    }

    const ltW = shadowLieutenant.w ?? 36;
    const ltH = shadowLieutenant.h ?? 100;
    const ltGroundY = getBridgeY(ltX + ltW * 0.5);
    shadowLieutenant.x = ltX;
    shadowLieutenant.y = ltGroundY - ltH;
    shadowLieutenant.facing = -1;
    if (shadowLieutenant.fighter) {
      shadowLieutenant.fighter.cutsceneTalk = false;
      shadowLieutenant.fighter.homeX = ltX + ltW * 0.5;
      shadowLieutenant.fighter.groundY = ltGroundY;
      shadowLieutenant.fighter.facing = -1;
      shadowLieutenant.fighter.offsetX = 0;
      shadowLieutenant.fighter.offsetY = 0;
      shadowLieutenant.fighter.setAction('idle');
    }

    this.camera.x = snap ? snap.camX : clamp(kaelX - LOGICAL_W * 0.38, 0, WORLD_WIDTH - LOGICAL_W);
    this.camera.y = snap ? snap.camY : ltGroundY - 472;
    this.camera.prevX = this.camera.x;

    this.player.syncSVG(this.camera.x, this.camera.y);
    elaraRescue.syncSVG(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H);
    bandits.syncSVGs(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H, 0.016);
    shadowLieutenant.beginFightAfterCutscene?.(this.player);

    this.input.resetAll();
    this.input.clearEdgeTriggers();
  }

  private renderLieutenantDuelCutsceneFrame(frame: LieutenantDuelDirectorFrame): void {
    const { bastion, shadowLieutenant, elaraRescue, forest } = this.systems;
    const player = this.player;
    const { shotId, u, elapsed, dt } = frame;
    const t = this.time + elapsed;
    const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
    const easeInOut = (x: number) => {
      const c = clamp(x, 0, 1);
      return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
    };

    const getCrimsonSurfaceY = (wx: number): number => {
      const sy = typeof bastion.getSupportY === 'function' ? bastion.getSupportY(wx, -740) : null;
      return sy !== null ? sy : bastion.getUpperPlateauY(wx);
    };

    // Both duelists stand firmly planted on the Crimson Arched Bridge crest above the shimmering Crimson Pond!
    const kaelX = 24065;
    const ltCenterX = 24315;
    const kaelGroundY = getCrimsonSurfaceY(kaelX + player.w * 0.5);
    const ltGroundY = getCrimsonSurfaceY(ltCenterX);
    const midX = (kaelX + ltCenterX) * 0.5;
    const midY = (kaelGroundY + ltGroundY) * 0.5;
    const ltFighter = shadowLieutenant.fighter;

    let camX = midX - 640;
    let camY = midY - 468;
    let zoom = 1.08;
    let originX = 50;
    let originY = 57;
    let ltAction = 'idle';
    let ltTalking = false;

    player.x = kaelX;
    player.y = kaelGroundY - player.h;
    player.vx = 0;
    player.vy = 0;
    player.facing = 1;
    player.visualFacing = 1;
    player.isTalking = false;
    if (ltFighter) ltFighter.cutsceneTalk = false;

    if (shotId === 0) {
      // SHOT 0: Wide Crimson Bridge Two-Shot — Shadow Blade Lieutenant praises Kael with live lip-sync!
      player.inBattle = true;
      player.angryBlend = clamp(0.65 + u * 0.35, 0, 1);
      ltAction = 'idle';
      ltTalking = u > 0.06 && u < 0.92;

      camX = midX - 640;
      camY = midY - 468;
      zoom = lerp(1.06, 1.24, easeInOut(u));
      originX = 50;
      originY = 57;
    } else if (shotId === 1) {
      // SHOT 1: Crisp Hero Close-Up on Kael shouting fiercely back on Crimson Bridge!
      player.inBattle = true;
      player.angryTimer = 3.0;
      player.angryBlend = 1.0;
      player.isTalking = u > 0.06 && u < 0.92;
      ltAction = 'idle';

      camX = kaelX - 585;
      camY = kaelGroundY - 466;
      zoom = lerp(1.88, 2.24, easeOut(u));
      originX = 46.5;
      originY = 57;
    } else if (shotId === 2) {
      // SHOT 2: Crisp Close-Up on Shadow Blade Lieutenant raising Twin Steel in twinParry stance!
      player.inBattle = true;
      player.angryBlend = 1.0;
      ltAction = u < 0.72 ? 'twinParry' : 'idle';
      ltTalking = u > 0.06 && u < 0.92;

      camX = ltCenterX - 670;
      camY = ltGroundY - 466;
      zoom = lerp(1.88, 2.24, easeOut(u));
      originX = 52.5;
      originY = 57;
    } else if (shotId === 3) {
      // SHOT 3: Crisp Reverse Close-Up on Kael with Twin Short Swords glowing!
      if (player.weapon !== 'dual-swords') {
        this.hud.equipWeapon('dual-swords', false);
      }
      player.inBattle = true;
      player.angryTimer = 3.0;
      player.angryBlend = 1.0;
      player.isTalking = u > 0.06 && u < 0.92;
      ltAction = 'twinParry';

      camX = kaelX - 585;
      camY = kaelGroundY - 466;
      zoom = lerp(1.88, 2.24, easeOut(u));
      originX = 46.5;
      originY = 57;
    } else {
      // SHOT 4: Dramatic Wide Crimson Bridge Duel Ignition — Dual Steel Glints & Sweeping Wind!
      if (player.weapon !== 'dual-swords') {
        this.hud.equipWeapon('dual-swords', false);
      }
      player.inBattle = true;
      player.angryBlend = 1.0;
      ltAction = 'twinParry';

      camX = midX - 640;
      camY = midY - 468;
      zoom = lerp(1.12, 1.38, easeOut(u));
      originX = 50;
      originY = 57;
    }

    // Native Crisp Vector Zoom (ZERO tilt/warp -> 100% level Crimson Bridge & 60 FPS crisp characters!)
    this.applyCinemaLens(originX, originY, zoom, 0, 0, 0, false, 0, 0);

    // 1. Render 100% REAL Area 10 Evening Sky, Crimson Arched Bridge & Shimmering Crimson Pond!
    const camDeltaX = camX - this.camera.prevX;
    this.camera.prevX = camX;

    this.skyRenderer.render(this.ctx, forest, camX, camY, t, true, 1);
    bastion.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, t);

    // Real Ground Contact Shadow + Real Shadow Blade Lieutenant (Canvas2D Rig with animated talking mouth!)
    this.ctx.save();
    this.ctx.translate(0, -camY);
    player.drawShadow(this.ctx, camX);

    if (ltFighter) {
      ltFighter.homeX = ltCenterX;
      ltFighter.groundY = ltGroundY;
      ltFighter.facing = -1;
      ltFighter.offsetX = 0;
      ltFighter.offsetY = 0;
      ltFighter.phase2 = false;
      ltFighter.cutsceneTalk = ltTalking;
      if (ltFighter.state !== ltAction) ltFighter.setAction(ltAction);
      ltFighter.update(dt, t, ltCenterX, ltGroundY);

      this.ctx.save();
      this.ctx.translate(-camX, 0);
      ltFighter.draw(this.ctx, true);
      this.ctx.restore();
    }
    this.ctx.restore();

    // 2. Sync 100% REAL KAEL SVG RIG
    const kaelRig = document.getElementById('kael-rig');
    if (kaelRig) kaelRig.style.display = '';
    this.systems.ground.setActorFeetY(kaelGroundY);
    player.update(dt, CALM_KEYS);
    player.x = kaelX;
    player.y = kaelGroundY - player.h;
    player.vx = 0;
    player.vy = 0;
    player.syncSVG(camX, camY);

    elaraRescue.syncSVG(-99999, camY, LOGICAL_W, LOGICAL_H);
    const banditsLayer = document.getElementById('bandits-svg-layer');
    if (banditsLayer) {
      for (let i = 0; i < banditsLayer.children.length; i++) {
        const child = banditsLayer.children[i] as SVGElement;
        if (child.style.display !== 'none') child.style.display = 'none';
      }
    }

    // Real PixiJS WebGL Crimson Pond Water Reflections right beneath the bridge!
    const crimsonPondWaterY =
      typeof bastion._getBasePlateauY === 'function' ? bastion._getBasePlateauY(24220) + 16 : undefined;
    this.gpuWater.render({
      camX,
      camY,
      time: t,
      playerX: player.x,
      playerY: player.y,
      playerW: player.w,
      playerH: player.h,
      playerVx: 0,
      playerVy: 0,
      isSwimming: false,
      crimsonPondWaterY,
    });

    // 3. Foreground Flowers, Branches, Drifting Petals & Twin-Blade Steel Glints!
    this.fgCtx.clearRect(-300, -300, LOGICAL_W + 600, LOGICAL_H + 600);
    this.fgCtx.save();
    this.fgCtx.translate(0, -camY);
    bastion.renderFrontHighlandFlowers(this.fgCtx, camX, LOGICAL_W, t);
    this.fgCtx.restore();

    forest.renderForegroundBranches(this.fgCtx, camX, LOGICAL_W, t);
    forest.renderParticlesAndLighting(this.fgCtx, camX, camDeltaX, LOGICAL_W, LOGICAL_H, dt, t);

    // Shot 2: Golden Twin-Steel Blade Glint on Shadow Blade Lieutenant!
    if (shotId === 2 && u >= 0.14 && u <= 0.64) {
      const gA = Math.sin(((u - 0.14) / 0.50) * Math.PI);
      this.drawCutsceneStarFlare(this.fgCtx, ltCenterX - 34 - camX, ltGroundY - 56 - camY, 38 * gA, '#facc15');
      this.drawCutsceneStarFlare(this.fgCtx, ltCenterX - 34 - camX, ltGroundY - 56 - camY, 20 * gA, '#ffffff');
    }

    // Shot 3: Piercing Cyan-White Eye & Twin-Sword Glint on Kael!
    if (shotId === 3 && u >= 0.16 && u <= 0.72) {
      const gA = Math.sin(((u - 0.16) / 0.56) * Math.PI);
      const ex = kaelX + player.w * 0.5 + 8 - camX;
      const ey = kaelGroundY - player.h + 18 - camY;
      this.drawCutsceneStarFlare(this.fgCtx, ex, ey, 34 * gA, '#8af4ff');
      this.drawCutsceneStarFlare(this.fgCtx, ex + 26, ey + 34, 40 * gA, '#ffffff');
    }

    // Shot 4: Dual Steel Clash Glints + Horizontal Wind Speed-Lines across Crimson Bridge!
    if (shotId === 4) {
      this.fgCtx.save();
      this.fgCtx.strokeStyle = 'rgba(255, 224, 168, 0.28)';
      this.fgCtx.lineWidth = 1.8;
      for (let i = 0; i < 12; i++) {
        const lx = LOGICAL_W - ((t * 1240 + i * 240) % (LOGICAL_W + 300));
        const ly = 140 + ((i * 53) % 410);
        this.fgCtx.beginPath();
        this.fgCtx.moveTo(lx, ly);
        this.fgCtx.lineTo(lx + 92 + (i % 3) * 55, ly);
        this.fgCtx.stroke();
      }
      this.fgCtx.restore();

      if (u >= 0.14 && u <= 0.66) {
        const gA = Math.sin(((u - 0.14) / 0.52) * Math.PI);
        this.drawCutsceneStarFlare(this.fgCtx, kaelX + 42 - camX, kaelGroundY - 48 - camY, 36 * gA, '#8af4ff');
        this.drawCutsceneStarFlare(this.fgCtx, ltCenterX - 38 - camX, ltGroundY - 54 - camY, 38 * gA, '#facc15');
      }
    }
  }

  // =========================================================================
  // CHAPTER 1 FINALE CINEMATIC — ULTRA-DETAILED ENVIRONMENTS + REAL GAME CAST!
  // =========================================================================
  private static readonly FINALE_HUD_SELECTORS = [
    '.top-hud',
    '#mission-timer-pill',
    '#combo-badge',
    '#area-banner',
    '.journey-hud',
    '#weapon-hud',
    '#hazard-toast',
    '#pigeon-intro-dialogue',
    '#reunion-dialogue',
    '.player-hud-root',
  ] as const;

  private finaleCastSnapshot: {
    playerX: number;
    playerY: number;
    playerFacing: number;
    playerSquashX: number;
    playerSquashY: number;
    playerInBattle: boolean;
    playerAngry: number;
    elaraX: number;
    elaraCustomGroundY: number | null | undefined;
    elaraFacing: number;
    bossX: number;
    bossY: number;
    bossFacing: number;
    bossState: string;
    bossDefeated: boolean;
    bossEscaped: boolean | undefined;
    bossHideHipKey: boolean | undefined;
    kikiX: number | undefined;
    kikiY: number | undefined;
  } | null = null;

  private beginChapterOneFinale(): void {
    this.input.resetAll();
    this.input.clearEdgeTriggers();
    this.resetCinemaLens();

    const { elaraRescue, bossFight, pigeonGuide } = this.systems;
    const p = this.player;
    this.finaleCastSnapshot = {
      playerX: p.x,
      playerY: p.y,
      playerFacing: p.facing,
      playerSquashX: p.squashX,
      playerSquashY: p.squashY,
      playerInBattle: p.inBattle,
      playerAngry: p.angryBlend,
      elaraX: elaraRescue.elaraX,
      elaraCustomGroundY: elaraRescue.customGroundY,
      elaraFacing: elaraRescue.facing,
      bossX: bossFight.x,
      bossY: bossFight.y,
      bossFacing: bossFight.facing,
      bossState: bossFight.state,
      bossDefeated: bossFight.defeated,
      bossEscaped: bossFight.escapedToRiver,
      bossHideHipKey: bossFight.hideHipKey,
      kikiX: pigeonGuide.x,
      kikiY: pigeonGuide.y,
    };

    // Elevate #character-svg-layer to z-index 4 (IN FRONT OF #foreground-canvas pier/riverbank, BEHIND #finale-post-fx-canvas rain/letterbox!)
    const charSvg = document.getElementById('character-svg-layer');
    if (charSvg) {
      charSvg.style.clipPath = '';
      charSvg.style.zIndex = '4';
    }
    for (const id of ['kael-rig', 'elara-rescue-layer', 'bandits-svg-layer']) {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    }
    // Hide gameplay HUD overlays cleanly via visibility (preserves their internal display state on restore!)
    for (const sel of GameEngine.FINALE_HUD_SELECTORS) {
      document.querySelectorAll<HTMLElement>(sel).forEach((el) => {
        el.style.visibility = 'hidden';
        el.style.pointerEvents = 'none';
      });
    }
  }

  private renderChapterOneFinaleFrame(): void {
    this.chapterOneFinale.renderEngineFrame(
      this.ctx,
      this.fgCtx,
      this.systems.forest,
      this.gpuWater,
      LOGICAL_W,
      LOGICAL_H,
      this.systems.riverVoyage.getFerrySprites(),
    );
  }

  private syncChapterOneFinaleRealCast(params: FinaleCastSyncParams): void {
    const { shot, u, t, dt, panX, lightningFlash, postFxCtx } = params;
    const { elaraRescue, bossFight, pigeonGuide } = this.systems;
    const player = this.player;

    const kaelRig = document.getElementById('kael-rig');
    const elaraLayer = document.getElementById('elara-rescue-layer');
    const banditsLayer = document.getElementById('bandits-svg-layer');
    const keyInHand = document.getElementById('kael-chaos-key-hand');
    const kaelBrowL = document.getElementById('kael-brow-left');
    const kaelBrowR = document.getElementById('kael-brow-right');
    const kaelMouthCalm = document.getElementById('kael-mouth-calm');
    const kaelMouthAngry = document.getElementById('kael-mouth-angry');
    const kaelMouthTalk = document.getElementById('kael-mouth-talk');
    const kaelEyeL = document.getElementById('kael-eye-left-lid');
    const kaelEyeR = document.getElementById('kael-eye-right-lid');
    const kaelRightArm = document.getElementById('kael-right-arm-shoulder');

    const resetKaelAweOverrides = (): void => {
      if (keyInHand) keyInHand.style.display = 'none';
      if (kaelRightArm) kaelRightArm.style.display = '';
      if (kaelBrowL) kaelBrowL.removeAttribute('transform');
      if (kaelBrowR) kaelBrowR.removeAttribute('transform');
      if (kaelMouthAngry) kaelMouthAngry.style.display = 'none';
      if (kaelMouthTalk) kaelMouthTalk.removeAttribute('transform');
    };

    const hideAllSvgCast = (): void => {
      resetKaelAweOverrides();
      if (kaelRig) {
        kaelRig.style.display = 'none';
        kaelRig.style.filter = '';
      }
      if (elaraLayer) {
        elaraLayer.style.display = 'none';
        elaraLayer.style.filter = '';
      }
      if (banditsLayer) banditsLayer.style.display = 'none';
      if (bossFight.svgRoot) bossFight.svgRoot.style.filter = '';
    };

    if (shot === 0) {
      resetKaelAweOverrides();
      // SHOT 0: PRE-DAWN SAKURA VILLAGE LANTERN HARBOR — FOOT-LOCKED REAL KAEL, ROPE-FREE REAL MIRA & REAL KIKI!
      if (banditsLayer) banditsLayer.style.display = 'none';
      if (kaelRig) {
        kaelRig.style.display = '';
        kaelRig.style.filter = 'brightness(0.96) saturate(0.96)';
      }
      if (elaraLayer) {
        elaraLayer.style.display = '';
        elaraLayer.style.filter = 'brightness(0.96) saturate(0.96)';
      }

      // Smooth eased stroll onto the wooden pier planks (y = 456) with TRUE FOOT-LOCK stride phase (ZERO floating/sliding!)
      const sm = (e0: number, e1: number, x: number): number => {
        const c = clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
        return c * c * (3 - 2 * c);
      };
      const walkMove = sm(0.0, 0.72, u);
      const walkAmp = 1 - sm(0.56, 0.74, u);
      const walkDist = walkMove * 124;
      const walkX = (468 + walkDist) + panX * 1.15;
      const footY = 456;

      // Direct biomechanical walk kinematics (avoids Area-1 gravity falling pose!)
      const phase = walkDist * 0.095;
      const sinP = Math.sin(phase);
      const cosP = Math.cos(phase);
      player.squashX = 1.0;
      player.squashY = 1.0;
      player.crouchBlend = 0;
      player.turnTimer = 0;
      player.yawAngle = 0;
      player.facing = 1;
      player.visualFacing = 1;
      player.inBattle = false;
      player.isTalking = false;
      player.isGuarding = false;
      player.isCrouching = false;
      player.angryBlend = 0;
      player.vx = 0;
      player.vy = 0;
      player.onGround = true;
      player.x = walkX - player.w * 0.5;
      player.y = footY - player.h - 7;

      // Realistic grounded heel-to-toe walking stride + smooth settle into calm breathing idle!
      player.pose.bobY = Math.abs(sinP) * -3.6 * walkAmp + Math.sin(t * 2.3) * 1.4;
      player.pose.torsoLean = 5.5 * walkAmp + Math.sin(t * 1.8) * 1.0;
      player.pose.headTilt = -2.5 * walkAmp + Math.sin(t * 2.0) * 1.5;
      player.pose.secondary = -10 - walkAmp * 10 + Math.sin(t * 4.8) * 5.5;
      player.pose.katanaAngle = -2 - walkAmp * 3;
      player.pose.fHip = -sinP * 26 * walkAmp;
      player.pose.fKnee = Math.max(0, cosP) * 34 * walkAmp;
      player.pose.bHip = sinP * 26 * walkAmp;
      player.pose.bKnee = Math.max(0, -cosP) * 34 * walkAmp;
      player.pose.fShoulder = sinP * 18 * walkAmp - 3;
      player.pose.fElbow = -14 - Math.max(0, sinP) * 12 * walkAmp;
      player.pose.bShoulder = -sinP * 18 * walkAmp + 3;
      player.pose.bElbow = -14 - Math.max(0, -sinP) * 12 * walkAmp;
      player.syncSVG(0, 0);

      // Hide combat swords during peaceful harbor arrival
      const swL = document.getElementById('kael-sword-left');
      const swR = document.getElementById('kael-sword-right');
      if (swL) swL.style.display = 'none';
      if (swR) swR.style.display = 'none';

      // Hide Mira's captive ropes & ankle ropes 100% + set warm happy rescued expression & natural mouth talking!
      const elaraDom = (elaraRescue as unknown as {
        dom?: {
          ropes?: SVGElement | null;
          ankleRopes?: SVGElement | null;
          worried?: SVGElement | null;
          happy?: SVGElement | null;
          mouthTalk?: SVGElement | null;
          mouthTalkWorried?: SVGElement | null;
        };
      }).dom;
      if (elaraDom) {
        if (elaraDom.ropes) elaraDom.ropes.style.display = 'none';
        if (elaraDom.ankleRopes) elaraDom.ankleRopes.style.display = 'none';
        if (elaraDom.worried) elaraDom.worried.style.display = 'none';
        if (elaraDom.happy) elaraDom.happy.style.display = 'inline';
        if (elaraDom.mouthTalkWorried) elaraDom.mouthTalkWorried.style.display = 'none';
        if (elaraDom.mouthTalk) {
          const miraLiveSpeak = params.voiceSpeaking ?? (t > 0.22 && t < 5.38);
          elaraDom.mouthTalk.style.display = miraLiveSpeak && Math.sin(t * 17) > -0.15 ? 'inline' : 'none';
        }
      }

      // Ground & animate REAL Mira walking warmly right beside Kael (foot-locked stride!)
      const miraPhase = walkDist * 0.102 + 0.9;
      const mSin = Math.sin(miraPhase);
      elaraRescue.elaraX = walkX - 68;
      elaraRescue.customGroundY = footY - 7;
      elaraRescue.facing = 1;
      elaraRescue.visualFacing = 1;
      if (elaraRescue.pose) {
        elaraRescue.pose.bobY = Math.abs(mSin) * -3.0 * walkAmp + Math.sin(t * 2.5) * 1.4;
        elaraRescue.pose.torsoLean = 3.5 * walkAmp + Math.sin(t * 1.8) * 1.0;
        elaraRescue.pose.headTilt = Math.sin(t * 2.1) * 2.2 - 2;
        elaraRescue.pose.ponytail = Math.sin(t * 4.4) * 6 - (5 + walkAmp * 8);
        elaraRescue.pose.skirtSway = mSin * 5.5 * walkAmp;
        elaraRescue.pose.bowSway = Math.sin(t * 3.8) * 4.5;
        elaraRescue.pose.fShoulder = -mSin * 15 * walkAmp - 3;
        elaraRescue.pose.fElbow = -14;
        elaraRescue.pose.bShoulder = mSin * 15 * walkAmp + 3;
        elaraRescue.pose.bElbow = -12;
        const poseExt = elaraRescue.pose as Record<string, number>;
        poseExt.legF = mSin * 20 * walkAmp;
        poseExt.kneeF = 0;
        poseExt.legB = -mSin * 20 * walkAmp;
        poseExt.kneeB = 0;
      }
      elaraRescue.syncSVG(0, 0, LOGICAL_W, LOGICAL_H);

      // REAL Kiki perched proudly on the harbor pier Andon lantern post roof!
      const kikiPerchX = 705 + panX * 1.15;
      pigeonGuide.stepBoatPerch?.(dt, kikiPerchX, 338, -1, 0, t);
      pigeonGuide.render(postFxCtx, 0, 0, LOGICAL_W, LOGICAL_H, t);
    } else if (shot === 1) {
      // SHOT 1 (CLIP 2): TRUE ANIME MEDIUM CLOSE-UP — 100% REAL KAEL (WAIST-UP) HOLDING OUT HIS REAL RIGHT HAND
      // GRIPPING THE BURNING, TREMBLING CHAOS CAVE KEY AS ARCANE POWER IGNITES AROUND HIS FINGERS!!
      if (elaraLayer) elaraLayer.style.display = 'none';
      if (banditsLayer) banditsLayer.style.display = 'none';
      if (kaelRightArm) kaelRightArm.style.display = '';

      const ignite = clamp((u - 0.12) / 0.72, 0, 1);
      const kaelZoom = lerp(5.15, 5.75, u);
      const footY = lerp(862, 910, u);
      const shiver = ignite > 0.18 ? Math.sin(t * 50) * 1.9 * ignite : 0;

      if (kaelRig) {
        kaelRig.style.display = '';
        kaelRig.style.filter = `brightness(${(0.92 + ignite * 0.16).toFixed(2)}) drop-shadow(0 0 ${Math.round(12 + ignite * 24)}px rgba(212,118,255,${(0.32 + ignite * 0.48).toFixed(2)}))`;
      }

      player.squashX = kaelZoom;
      player.squashY = kaelZoom;
      player.crouchBlend = 0;
      player.turnTimer = 0;
      player.yawAngle = 0;
      player.facing = 1;
      player.visualFacing = 1;
      player.inBattle = false;
      player.isTalking = false;
      player.isGuarding = false;
      player.isCrouching = false;
      player.angryBlend = 0;
      player.vx = 0;
      player.vy = 0;
      player.onGround = true;
      player.x = 505 + shiver - player.w * 0.5;
      player.y = footY - player.h - 7;

      // Kael leans back in genuine shock, raising ONLY his Key-holding right arm up in front of him
      // while his other (left) arm hangs naturally much lower down by his side!
      const armTremble = ignite > 0.12 ? Math.sin(t * 54) * 3.0 * ignite : 0;
      player.pose.bobY = Math.sin(t * 3.0) * 1.3;
      player.pose.torsoLean = -6 - ignite * 5;
      player.pose.headTilt = 3;
      player.pose.secondary = -18 - ignite * 18 + Math.sin(t * 9.5) * 9;
      player.pose.katanaAngle = -4;
      player.pose.fHip = 0;
      player.pose.fKnee = 0;
      player.pose.bHip = 0;
      player.pose.bKnee = 0;
      player.pose.fShoulder = -102 + armTremble;
      player.pose.fElbow = -16 + armTremble * 0.55;
      player.pose.bShoulder = -32;
      player.pose.bElbow = -18;
      player.syncSVG(0, 0);

      // Show Kael's REAL Chaos Cave Key gripped cleanly inside his REAL outstretched clenched right hand!
      if (keyInHand) keyInHand.style.display = '';
      const swL = document.getElementById('kael-sword-left');
      const swR = document.getElementById('kael-sword-right');
      if (swL) swL.style.display = 'none';
      if (swR) swR.style.display = 'none';

      // Genuine SCARED / SHOCKED Anime Expression on Kael (NEVER smiling! Fearful / \ brows, wide eyes, shouting/worried mouth!)
      if (kaelBrowL) kaelBrowL.setAttribute('transform', 'translate(0, -4.8) rotate(-14, 12.5, -276)');
      if (kaelBrowR) kaelBrowR.setAttribute('transform', 'translate(0, -4.8) rotate(14, 36.5, -276)');
      if (kaelEyeL) kaelEyeL.setAttribute('transform', 'translate(0, -266.5) scale(1, 1.32) translate(0, 266.5)');
      if (kaelEyeR) kaelEyeR.setAttribute('transform', 'translate(0, -266.5) scale(1, 1.32) translate(0, 266.5)');
      if (kaelMouthCalm) kaelMouthCalm.style.display = 'none';
      const kaelLiveSpeak = params.voiceSpeaking ?? (t > 6.02 && t < 10.42);
      const speaking = kaelLiveSpeak && Math.sin(t * 17) > -0.35;
      if (kaelMouthTalk) {
        kaelMouthTalk.style.display = speaking ? 'inline' : 'none';
        if (speaking) {
          const syM = (0.72 + Math.abs(Math.sin(t * 19)) * 0.45).toFixed(2);
          kaelMouthTalk.setAttribute('transform', `translate(0, -246.0) scale(1, ${syM}) translate(0, 246.0)`);
        }
      }
      if (kaelMouthAngry) kaelMouthAngry.style.display = speaking ? 'none' : 'inline';
    } else if (shot === 2) {
      if (kaelRightArm) kaelRightArm.style.display = '';
      // SHOT 2: OVER-THE-SHOULDER PIER & SKY BEAM — AMAZED/IMPRESSED REAL KAEL (HOLDING KEY!), AMAZED REAL MIRA & REAL KIKI!
      if (banditsLayer) banditsLayer.style.display = 'none';
      if (kaelRig) {
        kaelRig.style.display = '';
        kaelRig.style.filter = 'brightness(0.96) drop-shadow(0 0 14px rgba(218,142,255,0.48))';
      }
      if (elaraLayer) {
        elaraLayer.style.display = '';
        elaraLayer.style.filter = 'brightness(0.95) drop-shadow(0 0 12px rgba(218,142,255,0.38))';
      }

      const footY = 588;
      player.squashX = 1.56;
      player.squashY = 1.56;
      player.crouchBlend = 0;
      player.turnTimer = 0;
      player.yawAngle = 0;
      player.facing = 1;
      player.visualFacing = 1;
      player.inBattle = false; // Calm/amazed eyes (NO angry battle scowl!)
      player.isTalking = false;
      player.isGuarding = false;
      player.isCrouching = false;
      player.angryBlend = 0;
      player.vx = 0;
      player.vy = 0;
      player.onGround = true;
      player.x = 286 - player.w * 0.5;
      player.y = footY - player.h - 7;
      // Fearful defensive recoil posture + arm trembling uncontrollably as terrifying power erupts from the Key!
      const fearShiver = Math.sin(t * 46) * 2.2;
      player.pose.bobY = Math.sin(t * 3.8) * 1.6 + 3;
      player.pose.torsoLean = -9;
      player.pose.headTilt = -12;
      player.pose.secondary = -28 + Math.sin(t * 11.5) * 11;
      player.pose.katanaAngle = -6;
      player.pose.fHip = -14;
      player.pose.fKnee = 18;
      player.pose.bHip = 14;
      player.pose.bKnee = 12;
      player.pose.fShoulder = -104 + fearShiver;
      player.pose.fElbow = -20 + fearShiver * 0.55;
      player.pose.bShoulder = -28;
      player.pose.bElbow = -18;
      player.syncSVG(0, 0);

      // Show the REAL Chaos Cave Key gripped securely inside Kael's trembling raised front hand!
      if (keyInHand) keyInHand.style.display = '';
      const swL = document.getElementById('kael-sword-left');
      const swR = document.getElementById('kael-sword-right');
      if (swL) swL.style.display = 'none';
      if (swR) swR.style.display = 'none';

      // SCARED / SHOCKED / TERRIFIED Anime Face on Kael (upturned fearful / \ eyebrows, wide shocked eyes, tense open gasp!)
      if (kaelBrowL) kaelBrowL.setAttribute('transform', 'translate(0, -4.5) rotate(-14, 12.5, -276)');
      if (kaelBrowR) kaelBrowR.setAttribute('transform', 'translate(0, -4.5) rotate(14, 36.5, -276)');
      if (kaelEyeL) kaelEyeL.setAttribute('transform', 'translate(0, -266.5) scale(1, 1.32) translate(0, 266.5)');
      if (kaelEyeR) kaelEyeR.setAttribute('transform', 'translate(0, -266.5) scale(1, 1.32) translate(0, 266.5)');
      if (kaelMouthCalm) kaelMouthCalm.style.display = 'none';
      if (kaelMouthTalk) kaelMouthTalk.style.display = 'inline';

      // Ensure Mira's ropes stay 100% hidden + TERRIFIED / SCARED expression (worried fearful brows + wide shocked eyes + gasping!)
      const elaraDom = (elaraRescue as unknown as {
        dom?: {
          ropes?: SVGElement | null;
          ankleRopes?: SVGElement | null;
          worried?: SVGElement | null;
          happy?: SVGElement | null;
          mouthTalk?: SVGElement | null;
          mouthTalkWorried?: SVGElement | null;
          eyeL?: SVGElement | null;
          eyeR?: SVGElement | null;
        };
      }).dom;
      if (elaraDom) {
        if (elaraDom.ropes) elaraDom.ropes.style.display = 'none';
        if (elaraDom.ankleRopes) elaraDom.ankleRopes.style.display = 'none';
        if (elaraDom.happy) elaraDom.happy.style.display = 'none';
        if (elaraDom.worried) elaraDom.worried.style.display = 'inline';
        if (elaraDom.mouthTalk) elaraDom.mouthTalk.style.display = 'none';
        if (elaraDom.mouthTalkWorried) {
          const miraLiveSpeak = params.voiceSpeaking ?? (t > 11.4 && t < 16.55);
          elaraDom.mouthTalkWorried.style.display = miraLiveSpeak ? (Math.sin(t * 17) > -0.45 ? 'inline' : 'none') : 'none';
        }
      }

      // REAL Mira recoiling back in fear beside Kael — clutching both hands tightly up near her chest, trembling!
      const miraShiver = Math.sin(t * 38) * 1.4;
      elaraRescue.elaraX = 174;
      elaraRescue.customGroundY = footY - 7;
      elaraRescue.facing = 1;
      elaraRescue.visualFacing = 1;
      if (elaraRescue.pose) {
        elaraRescue.pose.bobY = Math.sin(t * 3.8) * 1.4 + 2.5;
        elaraRescue.pose.torsoLean = -11 + miraShiver * 0.4;
        elaraRescue.pose.headTilt = -16;
        elaraRescue.pose.ponytail = -26 + Math.sin(t * 9.5) * 10;
        elaraRescue.pose.skirtSway = -9 + Math.sin(t * 8.2) * 5;
        elaraRescue.pose.bowSway = -11 + Math.sin(t * 8.6) * 6;
        // Defensive frightened hands clutched close to chest/chin!
        elaraRescue.pose.fShoulder = -56 + miraShiver;
        elaraRescue.pose.fElbow = -96;
        elaraRescue.pose.bShoulder = -48 - miraShiver;
        elaraRescue.pose.bElbow = -88;
        const poseExt = elaraRescue.pose as Record<string, number>;
        poseExt.legF = -6;
        poseExt.kneeF = 0;
        poseExt.legB = 6;
        poseExt.kneeB = 0;
      }
      elaraRescue.syncSVG(0, 0, LOGICAL_W, LOGICAL_H);
      // Widen Mira's bright cyan eyes in pure shock & fear!
      if (elaraDom?.eyeL) elaraDom.eyeL.setAttribute('transform', 'translate(0, -286.2) scale(1, 1.32) translate(0, 286.2)');
      if (elaraDom?.eyeR) elaraDom.eyeR.setAttribute('transform', 'translate(0, -286.2) scale(1, 1.32) translate(0, 286.2)');
      const elaraWrap = document.getElementById('elara-rescue-wrap');
      if (elaraWrap) {
        elaraWrap.setAttribute('transform', `translate(174, ${footY}) scale(1.52, 1.52)`);
        const erAny = elaraRescue as unknown as { _tf?: Record<string, string> };
        if (erAny._tf) erAny._tf.wrap = '';
      }

      // REAL Kiki bursting skyward across Sakura Bay in dramatic wing-flapping flight!
      const kikiX = 505 + u * 295;
      const kikiY = 266 - Math.sin(u * Math.PI * 0.7) * 95 + Math.sin(t * 14) * 8;
      pigeonGuide.stepBoatFlutter?.(dt, kikiX, kikiY, 1, t);
      pigeonGuide.render(postFxCtx, 0, 0, LOGICAL_W, LOGICAL_H, t);
    } else if (shot === 5) {
      resetKaelAweOverrides();
      // SHOT 5: POST-CREDITS RAINY VOLCANIC RIVERBANK — REAL INJURED COMMANDER KUROGANE KNEELING!
      if (kaelRig) kaelRig.style.display = 'none';
      if (elaraLayer) elaraLayer.style.display = 'none';

      if (banditsLayer) {
        banditsLayer.style.display = '';
        for (let i = 0; i < banditsLayer.children.length; i++) {
          const child = banditsLayer.children[i] as SVGElement;
          if (child.id === 'sakura-final-boss-root') continue;
          if (child.style.display !== 'none') child.style.display = 'none';
        }
      }

      bossFight.escapedToRiver = false;
      bossFight.x = 455;
      bossFight.y = 510;
      bossFight.facing = 1; // Facing right (+1) bowing toward the towering Faceless Shadow Master!
      bossFight.state = 'defeated';
      bossFight.defeated = true;
      bossFight.hideHipKey = true;
      bossFight.cutsceneTalking = t < 32.3 && (params.voiceSpeaking ?? (t >= 26.55 && t < 31.95));
      bossFight.cutsceneSmirk = false;
      bossFight.cutsceneNarrowEyes = true;
      bossFight.animT += dt;
      bossFight.syncSVG(0, 0, LOGICAL_W, LOGICAL_H, dt);

      if (bossFight.svgRoot) {
        const bright = (0.76 + lightningFlash * 0.44).toFixed(2);
        bossFight.svgRoot.style.filter = `brightness(${bright}) saturate(0.84) contrast(1.06)`;
      }
    } else {
      hideAllSvgCast();
    }
  }

  private endChapterOneFinale(): void {
    this.resetCinemaLens();
    this.input.resetAll();
    this.input.clearEdgeTriggers();

    const charSvg = document.getElementById('character-svg-layer');
    if (charSvg) {
      charSvg.style.zIndex = '';
      charSvg.style.clipPath = '';
    }
    const waterCanvas = document.getElementById('gpu-water-canvas');
    if (waterCanvas) {
      waterCanvas.style.display = this.gpuWater.isEnabled() ? 'block' : 'none';
      waterCanvas.style.visibility = 'visible';
    }
    for (const id of ['kael-rig', 'elara-rescue-layer', 'bandits-svg-layer']) {
      const el = document.getElementById(id);
      if (el) {
        el.style.display = '';
        el.style.filter = '';
      }
    }
    const { elaraRescue, bossFight, pigeonGuide } = this.systems;
    const keyInHand = document.getElementById('kael-chaos-key-hand');
    if (keyInHand) keyInHand.style.display = 'none';
    const kaelRightArm = document.getElementById('kael-right-arm-shoulder');
    if (kaelRightArm) kaelRightArm.style.display = '';
    document.getElementById('kael-brow-left')?.removeAttribute('transform');
    document.getElementById('kael-brow-right')?.removeAttribute('transform');
    if (bossFight.svgRoot) bossFight.svgRoot.style.filter = '';
    if (this.finaleCastSnapshot) {
      const snap = this.finaleCastSnapshot;
      this.player.x = snap.playerX;
      this.player.y = snap.playerY;
      this.player.facing = snap.playerFacing;
      this.player.squashX = snap.playerSquashX;
      this.player.squashY = snap.playerSquashY;
      this.player.inBattle = snap.playerInBattle;
      this.player.angryBlend = snap.playerAngry;
      elaraRescue.elaraX = snap.elaraX;
      elaraRescue.customGroundY = snap.elaraCustomGroundY;
      elaraRescue.facing = snap.elaraFacing;
      const eDom = (elaraRescue as unknown as {
        dom?: {
          ropes?: SVGElement | null;
          ankleRopes?: SVGElement | null;
          worried?: SVGElement | null;
          happy?: SVGElement | null;
          mouthTalk?: SVGElement | null;
          mouthTalkWorried?: SVGElement | null;
        };
      }).dom;
      if (eDom) {
        const isTied = elaraRescue.state === 'tied';
        if (eDom.ropes) eDom.ropes.style.display = isTied ? 'inline' : 'none';
        if (eDom.ankleRopes) eDom.ankleRopes.style.display = isTied ? 'inline' : 'none';
        if (eDom.worried) eDom.worried.style.display = isTied ? 'inline' : 'none';
        if (eDom.happy) eDom.happy.style.display = isTied ? 'none' : 'inline';
        if (eDom.mouthTalk) eDom.mouthTalk.style.display = 'none';
        if (eDom.mouthTalkWorried) eDom.mouthTalkWorried.style.display = 'none';
      }
      bossFight.x = snap.bossX;
      bossFight.y = snap.bossY;
      bossFight.facing = snap.bossFacing;
      bossFight.state = snap.bossState;
      bossFight.defeated = snap.bossDefeated;
      bossFight.escapedToRiver = snap.bossEscaped;
      bossFight.hideHipKey = snap.bossHideHipKey;
      bossFight.cutsceneTalking = false;
      bossFight.cutsceneNarrowEyes = false;
      if (typeof snap.kikiX === 'number') pigeonGuide.x = snap.kikiX;
      if (typeof snap.kikiY === 'number') pigeonGuide.y = snap.kikiY;
      this.finaleCastSnapshot = null;
    }
    for (const sel of GameEngine.FINALE_HUD_SELECTORS) {
      document.querySelectorAll<HTMLElement>(sel).forEach((el) => {
        el.style.visibility = '';
        el.style.pointerEvents = '';
      });
    }
    this.sanitizeAllCharacterRigs();
  }

  // =========================================================================
  // REAL IN-ENGINE 6-SHOT CHAPTER 1 FINALE CUTSCENE (OPTION 1):
  // "ROOFTOP ESCAPE & THE CHAOS CAVE KEY"
  // Kael severs the Chaos Cave Key -> Kurogane fires a desperate Shadow Gale
  // counter -> delivers Chaos Cave warning -> leaps backward off the 7-story
  // Pagoda roof -> plunges into the giant twilight canyon river with a huge
  // splash & escapes downstream -> Kael claims the blazing golden Key!
  // =========================================================================
  private beginKuroganeEscapeCutscene(): void {
    this.input.resetAll();
    this.input.clearEdgeTriggers();
    const waterCanvas = document.getElementById('gpu-water-canvas');
    if (waterCanvas) waterCanvas.style.display = 'none';
  }

  private endKuroganeEscapeCutscene(): void {
    const { pagoda, bossFight, bandits, elaraRescue, pigeonGuide } = this.systems;
    this.resetCinemaLens();

    const waterCanvas = document.getElementById('gpu-water-canvas');
    if (waterCanvas) waterCanvas.style.display = '';
    const kaelRig = document.getElementById('kael-rig');
    if (kaelRig) kaelRig.style.display = '';
    const banditsLayer = document.getElementById('bandits-svg-layer');
    if (banditsLayer) {
      banditsLayer.style.display = '';
      for (let i = 0; i < banditsLayer.children.length; i++) {
        const child = banditsLayer.children[i] as SVGElement;
        if (child.id === 'sakura-final-boss-root') continue;
        child.style.display = 'none';
      }
    }
    for (const b of bandits.enemies ?? []) {
      b._vis = undefined;
    }

    const roofCx = pagoda.bossArena.cx;
    const roofY = pagoda.bossArena.y;

    this.player.x = roofCx - 40;
    this.player.y = roofY - this.player.h;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.onGround = true;
    this.player.facing = 1;
    this.player.visualFacing = 1;
    this.player.inBattle = false;
    this.player.isTalking = false;
    this.player.isGuarding = false;
    this.player.isCrouching = false;
    this.player.angryBlend = 0;

    bossFight.completeEscapeFinale?.(this.player);
    bossFight.cutsceneTalking = false;
    bossFight.cutsceneSmirk = false;
    bossFight.cutsceneNarrowEyes = false;
    bossFight.toastText = 'CHAOS CAVE KEY RECLAIMED — Go down the Pagoda! Mira & Kiki are waiting below!';
    bossFight.toastTimer = 5.2;
    if (bossFight.svgRoot) bossFight.svgRoot.style.filter = '';

    // Calm Pagoda hazards for effortless descent & place Mira + Kiki in the Pagoda Courtyard below!
    pagoda.setPeacefulDescent?.(true);
    elaraRescue.activatePagodaCourtyardReunion?.();
    if (this.systems.moonlitCliff.riverArrived) {
      this.systems.moonlitCliff.resetAll();
    }

    this.camera.x = clamp(roofCx - LOGICAL_W * 0.5, 0, WORLD_WIDTH - LOGICAL_W);
    this.camera.y = roofY - 578;
    this.camera.prevX = this.camera.x;

    this.player.syncSVG(this.camera.x, this.camera.y);
    elaraRescue.syncSVG(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H);
    bandits.syncSVGs(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H, 0.016);
    bossFight.syncSVG(this.camera.x, this.camera.y, LOGICAL_W, LOGICAL_H, 0.016);
    pigeonGuide.resetForTeleport(this.player, false);

    this.input.resetAll();
    if (IS_PLAYER_MODE) {
      this.saveSystem.saveCheckpoint(this.player, this.systems, true);
    }
    this.input.clearEdgeTriggers();
    this.saveSystem.saveCheckpoint(this.player, this.systems, true);
  }

  private renderKuroganeEscapeCutsceneFrame(frame: KuroganeEscapeDirectorFrame): void {
    const { pagoda, bossFight, elaraRescue, forest, pigeonGuide } = this.systems;
    const player = this.player;
    const { shotId, u, elapsed, dt } = frame;
    const t = this.time + elapsed;
    const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
    const easeInOut = (x: number) => {
      const c = clamp(x, 0, 1);
      return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
    };

    const roofCx = pagoda.bossArena.cx; // 27580
    const roofY = pagoda.bossArena.y;   // -2064
    const edgeEastX = roofCx + 365;

    let camX = roofCx - 640;
    let camY = roofY - 486;
    let zoom = 1.08;
    let originX = 50;
    let originY = 58;
    let shakeX = 0;
    let shakeY = 0;

    let showKael = true;
    let showKurogane = true;
    let showPagoda = true;
    let showRiverScene = false;
    let showKiki = false;

    let kaelX = roofCx - 110;
    let kaelInput = CALM_KEYS;
    let kaelMoveVx = 0;
    let kaelSlashWeight = 0;
    let kaelGuardSkidWeight = 0;
    let kaelReachKeyWeight = 0;
    let kaelSkiddingDust = false;

    let bossX = roofCx + 150;
    let bossY = roofY;
    let bossFacing = -1;
    let bossState = 'idle';
    let bossStateTimer = u;
    let bossStateDur = 1.0;
    let bossAnimRate = 1.15;
    let bossTalking = false;
    let bossSmirk = false;
    let bossHideHipKey = true;
    let bossSprintDust = false;
    let bossTakeoffDust = false;

    player.isTalking = false;
    player.isGuarding = false;
    player.isCrouching = false;
    player.facing = 1;
    player.visualFacing = 1;

    if (shotId === 0) {
      // SHOT 0: Final Clash — Kael lunges forward with Twin Swords, severing the Chaos Cave Key off Kurogane's obi!
      if (player.weapon !== 'dual-swords') this.hud.equipWeapon('dual-swords', false);
      const lungeU = clamp(u / 0.22, 0, 1);
      kaelX = lerp(roofCx - 175, roofCx - 68, easeOut(lungeU));
      if (u < 0.19) {
        kaelInput = { ...CALM_KEYS, right: true, shift: true };
        kaelMoveVx = 360;
      }
      // Crisp finishing dual-blade slash pose that settles cleanly back into battle stance
      if (u >= 0.08 && u < 0.62) {
        const slIn = clamp((u - 0.08) / 0.09, 0, 1);
        const slOut = 1 - clamp((u - 0.36) / 0.26, 0, 1);
        kaelSlashWeight = Math.min(slIn, slOut);
      }

      bossX = lerp(roofCx + 85, roofCx + 165, easeOut(clamp(u / 0.34, 0, 1)));
      bossY = roofY;
      bossFacing = -1;
      bossState = u < 0.26 ? 'hurt' : 'defeated';
      bossStateTimer = u < 0.26 ? clamp(u / 0.26, 0, 1) * 0.36 : u;
      bossTalking = frame.voiceSpeaking ?? (u > 0.03 && u < 0.92);
      bossHideHipKey = true;
      player.inBattle = true;
      player.angryBlend = 1.0;

      if (u < 0.16) {
        const amp = (1 - u / 0.16) * 11;
        shakeX = (Math.random() - 0.5) * amp;
        shakeY = (Math.random() - 0.5) * amp;
      }

      camX = roofCx - 640;
      camY = roofY - 482;
      zoom = lerp(1.14, 1.34, easeOut(u));
      originX = 50;
      originY = 58;
    } else if (shotId === 1) {
      // SHOT 1: Desperate Counter & Realistic Forward Escape Sprint!
      // Beat A (u 0.00..0.34): Kurogane faces left (-1) and fires Shadow Gale shockwave, knocking Kael into a braced guard-skid!
      // Beat B (u 0.34..0.41): Kurogane snaps upright and pivots 180° to face EAST (+1).
      // Beat C (u 0.41..0.93): Kurogane SPRINTS FORWARD EAST (bossFacing=+1, state='approach') at full shinobi speed!
      // Beat D (u 0.93..1.00): Kurogane plants his boots at the eastern roof edge and pivots back (-1).
      if (player.weapon !== 'dual-swords') this.hud.equipWeapon('dual-swords', false);

      // Kael: braces in guard crouch while skidding backward from Shadow Gale, then recovers & steps forward watching him run!
      if (u < 0.19) {
        kaelX = roofCx - 68;
      } else if (u < 0.56) {
        const skidU = easeOut(clamp((u - 0.19) / 0.37, 0, 1));
        kaelX = lerp(roofCx - 68, roofCx - 258, skidU);
        player.isGuarding = true;
        kaelGuardSkidWeight = Math.sin(clamp((u - 0.19) / 0.37, 0, 1) * Math.PI * 0.85 + 0.15);
        kaelSkiddingDust = u < 0.50;
      } else {
        const stepU = easeOut(clamp((u - 0.60) / 0.24, 0, 1));
        kaelX = lerp(roofCx - 258, roofCx - 228, stepU);
        if (u >= 0.60 && u < 0.80) {
          kaelInput = { ...CALM_KEYS, right: true };
          kaelMoveVx = 165;
        }
      }

      // Commander Kurogane: Shadow Gale -> 180° Turn -> FULL FORWARD SPRINT EAST -> Plant at Edge!
      if (u < 0.35) {
        bossFacing = -1;
        bossX = roofCx + 165;
        bossState = 'super_power';
        bossStateTimer = clamp(u / 0.35, 0, 1) * 0.64;
        bossStateDur = 1.0;
      } else if (u < 0.41) {
        // Quick tactical pivot toward the eastern roof edge
        bossFacing = u < 0.38 ? -1 : 1;
        bossX = roofCx + 165;
        bossState = 'idle';
        bossStateTimer = 0;
        bossStateDur = 1.0;
      } else if (u < 0.93) {
        // FULL-SPEED FORWARD SHINOBI SPRINT EAST (NO walking backward!)
        const runU = clamp((u - 0.41) / 0.52, 0, 1);
        bossFacing = 1;
        bossX = lerp(roofCx + 165, edgeEastX, easeInOut(runU));
        bossState = 'approach';
        bossStateTimer = runU;
        bossStateDur = 1.0;
        bossAnimRate = 1.52;
        bossSprintDust = true;
      } else {
        // Plants boots cleanly at eastern roof edge & turns back to face Kael
        bossFacing = -1;
        bossX = edgeEastX;
        bossState = 'roof_beckon';
        bossStateTimer = 0;
        bossStateDur = 1.0;
      }
      bossY = roofY;

      player.inBattle = true;
      player.angryBlend = 1.0;
      player.isTalking = frame.voiceSpeaking ?? (u > 0.52 && u < 0.94);

      if (u >= 0.16 && u < 0.34) {
        const amp = (1 - (u - 0.16) / 0.18) * 13;
        shakeX = (Math.random() - 0.5) * amp;
        shakeY = (Math.random() - 0.5) * amp;
      }

      // Smooth camera pan east following Kurogane's sprint while keeping Kael recovering on the left!
      const panU = easeInOut(clamp((u - 0.38) / 0.54, 0, 1));
      camX = lerp(roofCx - 640, roofCx - 535, panU);
      camY = roofY - 486;
      zoom = lerp(1.12, 1.24, easeInOut(u));
      originX = 50;
      originY = 58;
    } else if (shotId === 2) {
      // SHOT 2: Rooftop Edge — Crisp Close-Up on Commander Kurogane delivering his Chaos Cave warning!
      kaelX = roofCx - 228;
      bossX = edgeEastX;
      bossY = roofY;
      bossFacing = u > 0.95 ? 1 : -1;
      bossState = 'roof_beckon';
      bossTalking = frame.voiceSpeaking ?? (u >= 0.02 && u <= 0.94);
      bossSmirk = !bossTalking && (u < 0.14 || (u > 0.88 && u <= 0.95));
      player.inBattle = true;
      player.angryBlend = 1.0;

      camX = bossX - 665;
      camY = roofY - 476;
      zoom = lerp(1.90, 2.22, easeOut(u));
      originX = 52;
      originY = 56;
    } else if (shotId === 3) {
      // SHOT 3: The 7-Story Pagoda Plunge — Kurogane runs off the eastern edge & launches into a real forward ballistic dive!
      showKael = u < 0.42;
      const kaelChaseU = clamp(u / 0.38, 0, 1);
      kaelX = lerp(roofCx - 228, roofCx - 70, easeOut(kaelChaseU));
      if (showKael) {
        kaelInput = { ...CALM_KEYS, right: true, shift: true };
        kaelMoveVx = 340;
      }
      player.inBattle = true;
      player.angryBlend = 1.0;

      bossFacing = 1; // Facing EAST — sleek athletic swimmer's head-first swan-dive off the Pagoda roof!
      if (u < 0.16) {
        // Fast 2-step running takeoff right to the curved Pagoda eave!
        const takeU = clamp(u / 0.16, 0, 1);
        bossX = lerp(edgeEastX - 18, edgeEastX + 20, takeU);
        bossY = roofY;
        bossState = 'approach';
        bossAnimRate = 1.75;
        bossTakeoffDust = takeU > 0.45;
        bossFight.diveAngleDeg = 0;
      } else {
        // True parabolic cliff-diver trajectory off the eastern roof edge: ZERO spinning — pure head-first swimmer dive!
        const airU = clamp((u - 0.16) / 0.84, 0, 1);
        const tAir = airU * 1.24;
        const vxDive = 310;
        const vy0Dive = -340;
        const gDive = 2240;
        bossX = edgeEastX + 20 + vxDive * tAir;
        bossY = roofY + vy0Dive * tAir + 0.5 * gDive * tAir * tAir;
        const vyNow = vy0Dive + gDive * tAir;
        // Tangent body angle: starts ~42° leaping up-forward, arcs smoothly over peak (90°) into sleek 162° head-first plunge!
        bossFight.diveAngleDeg = clamp(Math.atan2(vyNow, vxDive) * (180 / Math.PI) + 90, 38, 164);
        bossState = 'dive_plunge';
        bossStateTimer = airU;
        bossStateDur = 1.0;
      }

      camX = bossX - 640;
      camY = bossY - 380;
      zoom = lerp(1.22, 1.06, easeInOut(u));
      originX = 50;
      originY = 52;
    } else if (shotId === 4) {
      // SHOT 4: Giant Twilight Canyon River — Sleek head-first swimmer's plunge into the river -> MASSIVE splash & fast swimming escape!
      showKael = false;
      showPagoda = false;
      showRiverScene = true;
      showKurogane = u < 0.135;
      const plungeU = clamp(u / 0.12, 0, 1);
      bossX = lerp(555, 640, plungeU);
      bossY = lerp(-45, 502, plungeU * plungeU);
      bossFacing = 1;
      bossState = 'dive_plunge';
      bossFight.diveAngleDeg = lerp(156, 168, plungeU); // Clean steep head-first cliff-dive entry into water!
      bossStateTimer = 1.0;
      bossStateDur = 1.0;

      if (u >= 0.08 && u < 0.28) {
        const amp = (1 - (u - 0.08) / 0.20) * 14;
        shakeX = (Math.random() - 0.5) * amp;
        shakeY = (Math.random() - 0.5) * amp;
      }

      camX = 0;
      camY = 0;
      zoom = lerp(1.04, 1.18, easeOut(u));
      originX = 50;
      originY = 64;
    } else {
      // SHOT 5: Pagoda Summit Victory — Kael steps forward under the blazing golden Chaos Cave Key as Kiki swoops past!
      showKael = true;
      showKurogane = false;
      showKiki = true;
      const walkU = clamp(u / 0.24, 0, 1);
      kaelX = lerp(roofCx - 86, roofCx - 45, easeOut(walkU));
      if (u < 0.22) {
        kaelInput = { ...CALM_KEYS, right: true };
        kaelMoveVx = 175;
      }
      kaelReachKeyWeight = easeOut(clamp((u - 0.22) / 0.28, 0, 1));
      player.inBattle = false;
      player.angryBlend = 0;
      player.isTalking = frame.voiceSpeaking ?? (u > 0.04 && u < 0.94);

      camX = kaelX - 600;
      camY = roofY - 472;
      zoom = lerp(1.48, 1.92, easeOut(u));
      originX = 48.5;
      originY = 56.5;
    }

    // Native Crisp Vector Zoom (ZERO tilt/warp!)
    this.applyCinemaLens(originX, originY, zoom, 0, shakeX, shakeY, false, 0, 0);

    const camDeltaX = camX - this.camera.prevX;
    this.camera.prevX = camX;

    // 1. Render Real Pagoda Sunset World OR Custom Giant Twilight Canyon River Scene (Shot 4)
    if (showRiverScene) {
      this.skyRenderer.render(this.ctx, forest, 27580, -1800, t, true, 1);
      this.drawGiantCanyonRiverScene(this.ctx, u, t);
    } else {
      this.skyRenderer.render(this.ctx, forest, camX, camY, t, true, 1);
      this.drawPagodaBacklightRays(this.ctx, roofCx - camX, roofY - 120 - camY, t, shotId === 5 ? 1.05 : 0.72);
      if (showPagoda) {
        pagoda.renderBack(this.ctx, camX, camY, LOGICAL_W, LOGICAL_H, t);
      }

      this.ctx.save();
      this.ctx.translate(0, -camY);
      if (showKael) player.drawShadow(this.ctx, camX);
      if (showKurogane && Math.abs(bossY - roofY) < 40) {
        this.ctx.fillStyle = 'rgba(10, 6, 18, 0.50)';
        this.ctx.beginPath();
        this.ctx.ellipse(bossX - camX, roofY + 7, 32, 6, 0, 0, Math.PI * 2);
        this.ctx.fill();
      }
      this.ctx.restore();
    }

    // 2. Sync 100% REAL KAEL & REAL COMMANDER KUROGANE SVG RIGS
    const kaelRig = document.getElementById('kael-rig');
    if (kaelRig) kaelRig.style.display = showKael ? '' : 'none';
    if (showKael) {
      this.systems.ground.setActorFeetY(roofY);
      player.vx = kaelMoveVx;
      player.vy = 0;
      player.onGround = true;
      player.update(dt, kaelInput);
      player.x = kaelX;
      player.y = roofY - player.h;
      player.vx = kaelMoveVx;
      player.vy = 0;

      // Apply expressive physical combat poses on top of Kael's live rig!
      if (kaelSlashWeight > 0.01) {
        const w = kaelSlashWeight;
        player.pose.bobY = lerp(player.pose.bobY, 10, w);
        player.pose.torsoLean = lerp(player.pose.torsoLean, 24, w);
        player.pose.headTilt = lerp(player.pose.headTilt, -10, w);
        player.pose.secondary = lerp(player.pose.secondary, 30, w);
        player.pose.fHip = lerp(player.pose.fHip, -34, w);
        player.pose.fKnee = lerp(player.pose.fKnee, 48, w);
        player.pose.bHip = lerp(player.pose.bHip, 34, w);
        player.pose.bKnee = lerp(player.pose.bKnee, 22, w);
        player.pose.fShoulder = lerp(player.pose.fShoulder, -78, w);
        player.pose.fElbow = lerp(player.pose.fElbow, -12, w);
        player.pose.bShoulder = lerp(player.pose.bShoulder, -62, w);
        player.pose.bElbow = lerp(player.pose.bElbow, -24, w);
        player.swordAngleF = lerp(12, 46, w);
        player.swordAngleB = lerp(14, -34, w);
      } else if (kaelGuardSkidWeight > 0.01) {
        const w = kaelGuardSkidWeight;
        player.pose.bobY = lerp(player.pose.bobY, 15, w);
        player.pose.torsoLean = lerp(player.pose.torsoLean, -14, w);
        player.pose.headTilt = lerp(player.pose.headTilt, 10, w);
        player.pose.secondary = lerp(player.pose.secondary, -28, w);
        player.pose.fHip = lerp(player.pose.fHip, -38, w);
        player.pose.fKnee = lerp(player.pose.fKnee, 52, w);
        player.pose.bHip = lerp(player.pose.bHip, 28, w);
        player.pose.bKnee = lerp(player.pose.bKnee, 36, w);
        player.pose.fShoulder = lerp(player.pose.fShoulder, -58, w);
        player.pose.fElbow = lerp(player.pose.fElbow, -78, w);
        player.pose.bShoulder = lerp(player.pose.bShoulder, -42, w);
        player.pose.bElbow = lerp(player.pose.bElbow, -72, w);
        player.swordAngleF = lerp(12, -52, w);
        player.swordAngleB = lerp(14, 48, w);
      } else if (kaelReachKeyWeight > 0.01) {
        const w = kaelReachKeyWeight;
        player.pose.torsoLean = lerp(player.pose.torsoLean, 6, w);
        player.pose.headTilt = lerp(player.pose.headTilt, -8, w);
        player.pose.fShoulder = lerp(player.pose.fShoulder, -58, w);
        player.pose.fElbow = lerp(player.pose.fElbow, -22, w);
        player.swordAngleF = 12;
        player.swordAngleB = 14;
      } else {
        player.swordAngleF = 12;
        player.swordAngleB = 14;
      }

      player.syncSVG(camX, camY);
    }

    elaraRescue.syncSVG(-99999, camY, LOGICAL_W, LOGICAL_H);
    const banditsLayer = document.getElementById('bandits-svg-layer');
    if (banditsLayer) {
      banditsLayer.style.display = '';
      for (let i = 0; i < banditsLayer.children.length; i++) {
        const child = banditsLayer.children[i] as SVGElement;
        if (child.id === 'sakura-final-boss-root') continue;
        if (child.style.display !== 'none') child.style.display = 'none';
      }
    }

    bossFight.escapedToRiver = false;
    bossFight.x = bossX;
    bossFight.y = bossY;
    bossFight.facing = bossFacing;
    bossFight.hideHipKey = bossHideHipKey;
    bossFight.holdingHandKey = false;
    bossFight.state = bossState;
    bossFight.stateTimer = bossStateTimer;
    bossFight.stateDur = bossStateDur;
    bossFight.animT += dt * bossAnimRate;
    bossFight.cutsceneTalking = bossTalking;
    bossFight.cutsceneSmirk = bossSmirk;
    bossFight.cutsceneNarrowEyes = shotId === 2;
    bossFight.cutsceneHeadTilt = shotId === 2 ? 4 : undefined;
    bossFight.cutsceneTorsoLean = shotId === 2 ? 2 : undefined;
    if (bossFight.svgRoot) bossFight.svgRoot.style.filter = '';
    bossFight.syncSVG(showKurogane ? camX : -99999, camY, LOGICAL_W, LOGICAL_H, dt);

    // 3. Foreground Petals, Kiki, Slash FX, Rooftop Dust, Shadow Gale Shockwave, Giant River Splash & Blazing Chaos Cave Key!
    this.fgCtx.clearRect(-300, -300, LOGICAL_W + 600, LOGICAL_H + 600);
    forest.renderParticlesAndLighting(this.fgCtx, camX, camDeltaX, LOGICAL_W, LOGICAL_H, dt, t);

    if (showKiki) {
      pigeonGuide.stepCutsceneFlight?.(dt, kaelX + 95, roofY, t);
      pigeonGuide.render(this.fgCtx, camX, camY, LOGICAL_W, LOGICAL_H, t);
    }

    // Helper: realistic rooftop footwork dust puffs (skid / sprint / takeoff)
    const drawRoofDust = (wx: number, wy: number, dirX: number, count: number, seed: number) => {
      this.fgCtx.save();
      for (let i = 0; i < count; i++) {
        const p = ((t * 3.4 + i * 0.27 + seed) % 1);
        const dx = wx - camX + dirX * (8 + p * 54 + i * 7);
        const dy = wy - camY + 3 - p * (14 + (i % 3) * 7);
        const rad = (5 + (i % 3) * 3.2) * (0.65 + p * 0.9);
        const alpha = Math.sin(p * Math.PI) * 0.42;
        this.fgCtx.fillStyle = `rgba(255, 214, 186, ${alpha.toFixed(2)})`;
        this.fgCtx.beginPath();
        this.fgCtx.arc(dx, dy, rad, 0, Math.PI * 2);
        this.fgCtx.fill();
      }
      this.fgCtx.restore();
    };

    if (kaelSkiddingDust) {
      drawRoofDust(kaelX + 26, roofY, 1, 6, 0.2);
    }
    if (bossSprintDust) {
      drawRoofDust(bossX - 18, roofY, -1, 7, 1.4);
    }
    if (bossTakeoffDust) {
      drawRoofDust(edgeEastX + 4, roofY, -1, 8, 2.7);
    }

    // Shot 0: Crossing Twin-Blade Slash + Realistic Double-Bouncing Golden Chaos Cave Key!
    if (shotId === 0) {
      if (u < 0.28) {
        const slA = Math.sin((u / 0.28) * Math.PI);
        const sx = roofCx + 36 - camX;
        const sy = roofY - 58 - camY;
        this.fgCtx.save();
        this.fgCtx.globalAlpha = slA;
        this.fgCtx.strokeStyle = '#8ef6ff';
        this.fgCtx.lineWidth = 7 * (1 - u);
        this.fgCtx.lineCap = 'round';
        this.fgCtx.beginPath();
        this.fgCtx.moveTo(sx - 92, sy + 36);
        this.fgCtx.quadraticCurveTo(sx, sy - 30, sx + 96, sy - 44);
        this.fgCtx.stroke();
        this.fgCtx.strokeStyle = '#ffffff';
        this.fgCtx.lineWidth = 3;
        this.fgCtx.stroke();
        this.fgCtx.restore();
        this.drawCutsceneStarFlare(this.fgCtx, sx + 12, sy - 10, 44 * slA, '#ffe89c');
      }
      // Realistic ballistic arc + double tile bounce for the severed golden Chaos Cave Key!
      let keyWx = roofCx - 20;
      let keyWy = roofY - 10;
      let keyRot = 0.55;
      if (u < 0.48) {
        const b1 = u / 0.48;
        keyWx = lerp(roofCx + 88, roofCx - 2, b1);
        keyWy = roofY - 10 - Math.sin(b1 * Math.PI) * 145;
        keyRot = b1 * Math.PI * 3.1;
      } else if (u < 0.68) {
        const b2 = (u - 0.48) / 0.20;
        keyWx = lerp(roofCx - 2, roofCx - 16, b2);
        keyWy = roofY - 10 - Math.sin(b2 * Math.PI) * 34;
        keyRot = Math.PI * 3.1 + b2 * 1.1;
      } else if (u < 0.79) {
        const b3 = (u - 0.68) / 0.11;
        keyWx = lerp(roofCx - 16, roofCx - 20, b3);
        keyWy = roofY - 10 - Math.sin(b3 * Math.PI) * 9;
        keyRot = lerp(Math.PI * 3.1 + 1.1, 0.55 + Math.PI * 4, b3);
      }
      this.drawCutsceneChaosKey(this.fgCtx, keyWx - camX, keyWy - camY, 0.95, keyRot, t);
    }

    // Shot 1: Gleaming key resting on roof + Kurogane's Crimson-Silver Shadow Gale Crescent blasting Kael back!
    if (shotId === 1) {
      this.drawCutsceneChaosKey(this.fgCtx, roofCx - 20 - camX, roofY - 10 - camY, 0.92, 0.55, t);
      if (u >= 0.15 && u <= 0.50) {
        const wU = (u - 0.15) / 0.35;
        const wA = Math.sin(wU * Math.PI);
        const wx = lerp(roofCx + 125, roofCx - 310, easeOut(wU)) - camX;
        const wy = roofY - 56 - camY;
        this.fgCtx.save();
        this.fgCtx.globalAlpha = wA * 0.92;
        this.fgCtx.strokeStyle = '#ff3d5a';
        this.fgCtx.lineWidth = 14 * (1 - wU * 0.35);
        this.fgCtx.lineCap = 'round';
        this.fgCtx.beginPath();
        this.fgCtx.arc(wx + 32, wy, 74, Math.PI * 0.62, Math.PI * 1.38);
        this.fgCtx.stroke();
        this.fgCtx.strokeStyle = '#fff5f7';
        this.fgCtx.lineWidth = 4.5;
        this.fgCtx.stroke();
        this.fgCtx.restore();

        if (wU < 0.55) {
          this.drawCutsceneStarFlare(this.fgCtx, kaelX + 34 - camX, roofY - 52 - camY, 46 * wA, '#ffe28a');
        }
      }
    }

    // Shot 3: Vertical anime wind-plunge speed-lines rushing UP as Kurogane plummets down the 7-story Pagoda!
    if (shotId === 3) {
      this.fgCtx.save();
      this.fgCtx.strokeStyle = 'rgba(255, 224, 196, 0.30)';
      this.fgCtx.lineWidth = 2.0;
      for (let i = 0; i < 16; i++) {
        const lx = 90 + ((i * 77) % (LOGICAL_W - 180));
        const ly = LOGICAL_H + 120 - ((t * 1450 + i * 210) % (LOGICAL_H + 260));
        this.fgCtx.beginPath();
        this.fgCtx.moveTo(lx, ly);
        this.fgCtx.lineTo(lx, ly - (80 + (i % 3) * 45));
        this.fgCtx.stroke();
      }
      this.fgCtx.restore();
    }

    // Shot 4: Giant Foaming River Splash Plume & Fast Downstream Escape Wake!
    if (shotId === 4) {
      this.drawRiverSplashAndEscapeFX(this.fgCtx, u, t);
    }

    // Shot 5: Triumphant Blazing Golden Chaos Cave Key levitating into Kael's hand with Sky-Beams!
    if (shotId === 5) {
      const rise = easeOut(clamp(u / 0.45, 0, 1));
      const keyX = kaelX + 52 - camX;
      const keyY = roofY - lerp(16, 74, rise) + Math.sin(t * 4.5) * 3.5 - camY;
      const pulse = 0.80 + 0.20 * Math.sin(t * 6.5);

      this.fgCtx.save();
      const aura = this.fgCtx.createRadialGradient(keyX, keyY, 4, keyX, keyY, 150 * rise);
      aura.addColorStop(0, 'rgba(255, 244, 184, 0.72)');
      aura.addColorStop(0.45, 'rgba(255, 196, 86, 0.26)');
      aura.addColorStop(1, 'rgba(255, 140, 62, 0)');
      this.fgCtx.fillStyle = aura;
      this.fgCtx.beginPath();
      this.fgCtx.arc(keyX, keyY, 150 * rise, 0, Math.PI * 2);
      this.fgCtx.fill();

      this.fgCtx.fillStyle = `rgba(255, 232, 152, ${(0.20 * rise * pulse).toFixed(2)})`;
      for (let r = -2; r <= 2; r++) {
        const ang = -Math.PI * 0.5 + r * 0.34 + Math.sin(t * 1.5 + r) * 0.04;
        this.fgCtx.beginPath();
        this.fgCtx.moveTo(keyX, keyY);
        this.fgCtx.lineTo(keyX + Math.cos(ang - 0.07) * 230, keyY + Math.sin(ang - 0.07) * 230);
        this.fgCtx.lineTo(keyX + Math.cos(ang + 0.07) * 230, keyY + Math.sin(ang + 0.07) * 230);
        this.fgCtx.closePath();
        this.fgCtx.fill();
      }
      this.fgCtx.restore();

      this.drawCutsceneChaosKey(this.fgCtx, keyX, keyY, 1.15, -0.22 + Math.sin(t * 3) * 0.08, t);
      this.drawCutsceneStarFlare(this.fgCtx, keyX, keyY - 6, 36 * pulse * rise, '#fff3b8');

      for (let i = 0; i < 12; i++) {
        const pT = (t * 0.85 + i * 0.21) % 1;
        const sx = keyX + Math.sin(i * 2.3 + t * 2.2) * (18 + pT * 58);
        const sy = keyY + 20 - pT * 120;
        const a = Math.sin(pT * Math.PI) * 0.85 * rise;
        this.fgCtx.fillStyle = i % 2 === 0 ? `rgba(255, 234, 144, ${a.toFixed(2)})` : `rgba(255, 168, 196, ${a.toFixed(2)})`;
        this.fgCtx.beginPath();
        this.fgCtx.arc(sx, sy, 2.3, 0, Math.PI * 2);
        this.fgCtx.fill();
      }
    }
  }

  private drawGiantCanyonRiverScene(ctx: CanvasRenderingContext2D, _u: number, t: number): void {
    ctx.save();
    const waterTop = 432;

    // 1. Far Distant Sunset Mountain Peaks & Glowing Valley Horizon
    const farMtn = ctx.createLinearGradient(0, 190, 0, waterTop);
    farMtn.addColorStop(0, '#6a3356');
    farMtn.addColorStop(1, '#3e213f');
    ctx.fillStyle = farMtn;
    ctx.beginPath();
    ctx.moveTo(0, waterTop + 8);
    ctx.lineTo(180, 295);
    ctx.lineTo(390, 345);
    ctx.lineTo(540, 260);
    ctx.lineTo(680, 325);
    ctx.lineTo(835, 250);
    ctx.lineTo(1010, 320);
    ctx.lineTo(LOGICAL_W, 275);
    ctx.lineTo(LOGICAL_W, waterTop + 8);
    ctx.closePath();
    ctx.fill();

    // Warm sunset rim-glow along the distant canyon valley gap
    const sunHalo = ctx.createRadialGradient(640, waterTop - 18, 12, 640, waterTop - 18, 340);
    sunHalo.addColorStop(0, 'rgba(255, 206, 134, 0.56)');
    sunHalo.addColorStop(0.45, 'rgba(255, 138, 108, 0.24)');
    sunHalo.addColorStop(1, 'rgba(255, 110, 100, 0)');
    ctx.fillStyle = sunHalo;
    ctx.fillRect(280, 140, 720, waterTop - 120);

    // 2. Towering Layered Basalt Canyon Cliffs (Left Cliff + Perched 7-Story Pagoda + Cascading Waterfall!)
    const cliffL = ctx.createLinearGradient(0, 80, 410, 480);
    cliffL.addColorStop(0, '#3e213c');
    cliffL.addColorStop(0.55, '#27142b');
    cliffL.addColorStop(1, '#150c1b');
    ctx.fillStyle = cliffL;
    ctx.beginPath();
    ctx.moveTo(0, 476);
    ctx.lineTo(0, 82);
    ctx.lineTo(228, 118);
    ctx.lineTo(265, 152);
    ctx.lineTo(322, 224);
    ctx.lineTo(366, 318);
    ctx.lineTo(432, 438);
    ctx.lineTo(400, 476);
    ctx.closePath();
    ctx.fill();

    // Sunlit warm crimson-gold rock cliff facets on Left Cliff
    ctx.fillStyle = 'rgba(255, 148, 112, 0.16)';
    ctx.beginPath();
    ctx.moveTo(228, 118);
    ctx.lineTo(265, 152);
    ctx.lineTo(240, 260);
    ctx.lineTo(196, 198);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(322, 224);
    ctx.lineTo(366, 318);
    ctx.lineTo(318, 365);
    ctx.lineTo(286, 278);
    ctx.closePath();
    ctx.fill();

    // Ultra-Realistic Aerated Twilight Canyon Waterfall plunging down the left cliff into the river!
    const wfX = 304;
    const wfTop = 232;
    const wfH = waterTop + 6 - wfTop;
    // Wet recessed basalt cliff shadow behind the translucent torrent
    ctx.fillStyle = 'rgba(18, 12, 28, 0.44)';
    ctx.beginPath();
    ctx.moveTo(wfX - 24, wfTop + 2);
    ctx.lineTo(wfX - 4, wfTop + 2);
    ctx.quadraticCurveTo(wfX + 12, wfTop + wfH * 0.5, wfX + 20, waterTop + 5);
    ctx.lineTo(wfX - 24, waterTop + 5);
    ctx.closePath();
    ctx.fill();

    // Translucent twilight-aqua upper torrent transitioning into airy milky-white lower spray veil
    const wfGrad = ctx.createLinearGradient(wfX, wfTop, wfX, waterTop + 6);
    wfGrad.addColorStop(0.0, 'rgba(214, 236, 255, 0.62)');
    wfGrad.addColorStop(0.32, 'rgba(176, 214, 246, 0.42)');
    wfGrad.addColorStop(0.68, 'rgba(232, 242, 252, 0.34)');
    wfGrad.addColorStop(1.0, 'rgba(255, 250, 248, 0.56)');
    ctx.fillStyle = wfGrad;
    ctx.beginPath();
    ctx.moveTo(wfX - 20, wfTop + 2);
    ctx.quadraticCurveTo(wfX - 13, wfTop - 3, wfX - 6, wfTop + 2);
    ctx.quadraticCurveTo(wfX + 8, wfTop + wfH * 0.48, wfX + 16, waterTop + 4);
    ctx.lineTo(wfX - 21, waterTop + 4);
    ctx.quadraticCurveTo(wfX - 18, wfTop + wfH * 0.48, wfX - 20, wfTop + 2);
    ctx.closePath();
    ctx.fill();

    // Multi-speed organic cascading whitewater braids & airy gossamer mist filaments
    ctx.save();
    for (let b = 0; b < 9; b++) {
      const speed = 175 + (b % 3) * 65;
      const frac = ((t * speed + b * 31) % wfH) / wfH;
      const wy0 = wfTop + frac * wfH;
      const segLen = 22 + frac * 34;
      const sway = Math.sin(t * 4.5 + b * 1.9 + frac * 5) * (1.8 + frac * 2.8);
      const bx0 = wfX - 16 + (b / 8) * 14 + frac * (b * 1.9 - 2) + sway;
      ctx.strokeStyle = `rgba(255, 250, 248, ${(0.22 + (1 - Math.abs(frac - 0.55)) * 0.48).toFixed(2)})`;
      ctx.lineWidth = 1.1 + (b % 2) * 1.3 + frac * 1.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx0, wy0);
      ctx.lineTo(bx0 + 1.8 + frac * 1.4, Math.min(waterTop + 3, wy0 + segLen));
      ctx.stroke();
    }
    // Twinkling twilight diamond droplet glints
    ctx.fillStyle = 'rgba(255, 246, 236, 0.88)';
    for (let g = 0; g < 6; g++) {
      const gf = ((t * 1.35 + g * 0.17) % 1);
      const gx = wfX - 14 + ((g * 7) % 24) + gf * 6;
      const gy = wfTop + 10 + gf * (wfH - 18);
      const gr = 1.0 + Math.sin(gf * Math.PI) * 1.4;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Aerated luminous billowing plunge-pool mist cloud fusing seamlessly into the river
    for (let m = 0; m < 6; m++) {
      const mp = (t * 0.62 + m * 0.166) % 1;
      const mr = 14 + mp * 20;
      ctx.fillStyle = `rgba(250, 246, 252, ${(Math.sin(mp * Math.PI) * 0.34).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(wfX - 2 + Math.sin(t * 2.2 + m * 1.7) * 12, waterTop + 2 - mp * 22, mr * 1.65, mr * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Perched 7-Story Sakura Pagoda Silhouette on Left Cliff Crown with Glowing Golden Lantern Windows!
    ctx.fillStyle = '#1f0f24';
    for (let s = 0; s < 6; s++) {
      const w = 136 - s * 15;
      const y = 134 - s * 20;
      ctx.fillRect(102 - w * 0.40, y - 14, w * 0.80, 16);
      // Curved upturned Pagoda roof eaves
      ctx.beginPath();
      ctx.moveTo(102 - w * 0.65, y - 13);
      ctx.quadraticCurveTo(102 - w * 0.42, y - 16, 102 - w * 0.42, y - 22);
      ctx.lineTo(102 + w * 0.42, y - 22);
      ctx.quadraticCurveTo(102 + w * 0.42, y - 16, 102 + w * 0.65, y - 13);
      ctx.closePath();
      ctx.fill();
      // Warm glowing paper-lantern windows on each story
      ctx.fillStyle = '#ffcf74';
      ctx.fillRect(102 - 4, y - 10, 8, 6);
      if (s < 3) {
        ctx.fillRect(102 - w * 0.25, y - 9, 5, 5);
        ctx.fillRect(102 + w * 0.25 - 5, y - 9, 5, 5);
      }
      ctx.fillStyle = '#1f0f24';
    }
    // Pagoda Spire (Sorin)
    ctx.fillRect(100, -10, 4, 24);

    // Cliffside Sakura & Pine Trees clinging to the left & right canyon ledges
    const drawCliffTree = (tx: number, ty: number, scale: number, isSakura: boolean) => {
      ctx.fillStyle = '#1c0f1d';
      ctx.fillRect(tx - 2.5 * scale, ty - 22 * scale, 5 * scale, 24 * scale);
      ctx.fillStyle = isSakura ? '#a8476e' : '#1b2630';
      ctx.beginPath();
      ctx.arc(tx - 10 * scale, ty - 24 * scale, 13 * scale, 0, Math.PI * 2);
      ctx.arc(tx + 9 * scale, ty - 22 * scale, 11 * scale, 0, Math.PI * 2);
      ctx.arc(tx, ty - 31 * scale, 14 * scale, 0, Math.PI * 2);
      ctx.fill();
      if (isSakura) {
        ctx.fillStyle = 'rgba(255, 178, 198, 0.35)';
        ctx.beginPath();
        ctx.arc(tx + 3 * scale, ty - 33 * scale, 9 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    drawCliffTree(205, 122, 0.95, true);
    drawCliffTree(255, 158, 0.72, false);
    drawCliffTree(342, 248, 0.68, true);

    // Right Canyon Cliff Ridge + Riverside Shrine Torii & Stone Lantern
    const cliffR = ctx.createLinearGradient(LOGICAL_W, 160, 800, 470);
    cliffR.addColorStop(0, '#361b38');
    cliffR.addColorStop(1, '#180d20');
    ctx.fillStyle = cliffR;
    ctx.beginPath();
    ctx.moveTo(LOGICAL_W, 472);
    ctx.lineTo(LOGICAL_W, 152);
    ctx.lineTo(1085, 206);
    ctx.lineTo(975, 294);
    ctx.lineTo(875, 386);
    ctx.lineTo(796, 442);
    ctx.lineTo(824, 472);
    ctx.closePath();
    ctx.fill();

    // Sunlit facets on Right Cliff
    ctx.fillStyle = 'rgba(255, 156, 120, 0.14)';
    ctx.beginPath();
    ctx.moveTo(1085, 206);
    ctx.lineTo(975, 294);
    ctx.lineTo(1025, 336);
    ctx.lineTo(1120, 260);
    ctx.closePath();
    ctx.fill();
    drawCliffTree(1042, 232, 0.9, true);
    drawCliffTree(948, 322, 0.78, false);
    drawCliffTree(875, 392, 0.62, true);

    // Distant Glowing Torii Gate & Warm Lantern on Right Riverbank Outcrop
    const toriiX = 838;
    const toriiY = 424;
    ctx.fillStyle = '#5a192a';
    ctx.fillRect(toriiX - 18, toriiY - 32, 4, 34);
    ctx.fillRect(toriiX + 14, toriiY - 32, 4, 34);
    ctx.fillRect(toriiX - 24, toriiY - 34, 48, 5);
    ctx.fillRect(toriiX - 20, toriiY - 24, 40, 3.5);
    // Tiny warm shrine lantern glow
    const lGlow = ctx.createRadialGradient(toriiX - 32, toriiY - 8, 1, toriiX - 32, toriiY - 8, 22);
    lGlow.addColorStop(0, 'rgba(255, 226, 146, 0.92)');
    lGlow.addColorStop(1, 'rgba(255, 150, 74, 0)');
    ctx.fillStyle = lGlow;
    ctx.beginPath();
    ctx.arc(toriiX - 32, toriiY - 8, 22, 0, Math.PI * 2);
    ctx.fill();

    // 3. Vast Shimmering Sunset River ("Loku Ganga") with Depth Layers, Caustics, Rapids & River Boulders!
    const riverGrad = ctx.createLinearGradient(0, waterTop, 0, LOGICAL_H);
    riverGrad.addColorStop(0.0, '#9a435c');
    riverGrad.addColorStop(0.16, '#763458');
    riverGrad.addColorStop(0.42, '#432752');
    riverGrad.addColorStop(0.72, '#222146');
    riverGrad.addColorStop(1.0, '#10142a');
    ctx.fillStyle = riverGrad;
    ctx.fillRect(0, waterTop, LOGICAL_W, LOGICAL_H - waterTop);

    // Reflected cliff shadows on left & right water margins
    const sideRefL = ctx.createLinearGradient(0, waterTop, 360, waterTop);
    sideRefL.addColorStop(0, 'rgba(18, 10, 26, 0.62)');
    sideRefL.addColorStop(1, 'rgba(18, 10, 26, 0)');
    ctx.fillStyle = sideRefL;
    ctx.fillRect(0, waterTop, 360, LOGICAL_H - waterTop);
    const sideRefR = ctx.createLinearGradient(LOGICAL_W, waterTop, LOGICAL_W - 320, waterTop);
    sideRefR.addColorStop(0, 'rgba(18, 10, 26, 0.56)');
    sideRefR.addColorStop(1, 'rgba(18, 10, 26, 0)');
    ctx.fillStyle = sideRefR;
    ctx.fillRect(LOGICAL_W - 320, waterTop, 320, LOGICAL_H - waterTop);

    // Rich animated sunset reflection ribbons + molten golden glitter across the water!
    for (let i = 0; i < 34; i++) {
      const progress = i / 34;
      const ry = waterTop + 5 + Math.pow(progress, 1.25) * (LOGICAL_H - waterTop - 10);
      const rw = 120 + progress * 480 + Math.sin(t * 4.2 + i * 1.3) * 38;
      const rx = 640 + Math.sin(t * 2.6 + i * 0.85) * (18 + progress * 22) - rw * 0.5;
      const hBar = 1.8 + progress * 3.4;
      ctx.fillStyle = i % 3 === 0
        ? `rgba(255, 232, 160, ${(0.34 - progress * 0.20).toFixed(2)})`
        : i % 3 === 1
          ? `rgba(255, 166, 102, ${(0.28 - progress * 0.16).toFixed(2)})`
          : `rgba(255, 118, 134, ${(0.20 - progress * 0.11).toFixed(2)})`;
      ctx.fillRect(rx, ry, rw, hBar);
    }

    // Animated caustic water wave crests & swift downstream rapids (left -> right!)
    for (let i = 0; i < 32; i++) {
      const depth = (i % 10) / 10;
      const cy = waterTop + 10 + Math.pow(depth, 1.2) * (LOGICAL_H - waterTop - 22);
      const speed = 155 + depth * 210 + (i % 3) * 35;
      const cx = ((t * speed + i * 173) % (LOGICAL_W + 300)) - 150;
      const len = 48 + depth * 95 + (i % 4) * 20;
      const amp = 2.0 + depth * 3.2;

      ctx.strokeStyle = i % 3 === 0
        ? `rgba(255, 236, 218, ${(0.20 + depth * 0.16).toFixed(2)})`
        : `rgba(176, 214, 246, ${(0.14 + depth * 0.14).toFixed(2)})`;
      ctx.lineWidth = 1.2 + depth * 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.bezierCurveTo(
        cx + len * 0.33,
        cy - amp * Math.sin(t * 5 + i),
        cx + len * 0.66,
        cy + amp * Math.cos(t * 4.5 + i),
        cx + len,
        cy,
      );
      ctx.stroke();
    }

    // Sparkling specular sunset diamond glints dancing on the moving river waves
    for (let s = 0; s < 26; s++) {
      const depth = ((s * 0.19) % 1);
      const gy = waterTop + 12 + depth * (LOGICAL_H - waterTop - 36);
      const gx = 320 + ((s * 97 + t * (85 + depth * 110)) % 680);
      const tw = Math.max(0, Math.sin(t * 7.5 + s * 2.1));
      if (tw > 0.35) {
        ctx.fillStyle = `rgba(255, 244, 206, ${((tw - 0.35) * 1.1).toFixed(2)})`;
        const rad = 1.6 + depth * 2.4;
        ctx.beginPath();
        ctx.ellipse(gx, gy, rad * 2.8, rad * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Mossy River Boulders jutting out of the rushing rapids with animated whitewater foam collars!
    const boulders = [
      { x: 175, y: 558, rx: 68, ry: 28 },
      { x: 265, y: 598, rx: 46, ry: 20 },
      { x: 985, y: 542, rx: 58, ry: 24 },
      { x: 1125, y: 616, rx: 86, ry: 36 },
      { x: 430, y: 468, rx: 28, ry: 11 },
    ];
    for (const b of boulders) {
      // Animated whitewater foam collar wrapping downstream around each boulder
      const fPulse = Math.sin(t * 6.5 + b.x * 0.04) * 4;
      ctx.strokeStyle = 'rgba(232, 244, 255, 0.50)';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.ellipse(b.x + 6 + fPulse * 0.4, b.y + b.ry * 0.42, b.rx * 1.16 + fPulse, b.ry * 0.44, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Trailing foam streak downstream
      ctx.fillStyle = 'rgba(220, 238, 252, 0.24)';
      ctx.beginPath();
      ctx.ellipse(b.x + b.rx * 1.15, b.y + b.ry * 0.45, b.rx * 0.72, b.ry * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dark faceted wet river stone
      const bGrad = ctx.createLinearGradient(b.x, b.y - b.ry, b.x, b.y + b.ry);
      bGrad.addColorStop(0, '#3e2c42');
      bGrad.addColorStop(0.55, '#221a2d');
      bGrad.addColorStop(1, '#12101e');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.rx, b.ry, 0, Math.PI, Math.PI * 2);
      ctx.quadraticCurveTo(b.x, b.y + b.ry * 0.58, b.x - b.rx, b.y);
      ctx.closePath();
      ctx.fill();
      // Sunset rim-highlight on top edge of boulder
      ctx.strokeStyle = 'rgba(255, 178, 138, 0.34)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.rx * 0.92, b.ry * 0.9, 0, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // Drifting Pink Sakura Petals floating across the moving river surface
    for (let p = 0; p < 14; p++) {
      const px = ((t * (110 + (p % 3) * 35) + p * 115) % (LOGICAL_W + 80)) - 40;
      const py = waterTop + 26 + ((p * 23) % (LOGICAL_H - waterTop - 52)) + Math.sin(t * 4 + p) * 3;
      ctx.fillStyle = 'rgba(255, 186, 206, 0.72)';
      ctx.beginPath();
      ctx.ellipse(px, py, 4.2, 1.8, Math.sin(t * 2 + p) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Foreground Silhouetted Shoreline Rocks & Gently Swaying River Reeds framing left/right corners!
    ctx.fillStyle = '#0e0b18';
    ctx.beginPath();
    ctx.moveTo(0, LOGICAL_H);
    ctx.lineTo(0, 628);
    ctx.quadraticCurveTo(95, 650, 175, LOGICAL_H);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(LOGICAL_W, LOGICAL_H);
    ctx.lineTo(LOGICAL_W, 622);
    ctx.quadraticCurveTo(LOGICAL_W - 105, 654, LOGICAL_W - 195, LOGICAL_H);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#141022';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    const reeds = [22, 42, 64, 88, 114, LOGICAL_W - 28, LOGICAL_W - 52, LOGICAL_W - 78, LOGICAL_W - 108];
    for (let r = 0; r < reeds.length; r++) {
      const rx = reeds[r];
      const h = 68 + (r % 3) * 26;
      const sway = Math.sin(t * 2.8 + r * 0.9) * 11 + 6;
      ctx.beginPath();
      ctx.moveTo(rx, LOGICAL_H + 6);
      ctx.quadraticCurveTo(rx + sway * 0.4, LOGICAL_H - h * 0.55, rx + sway, LOGICAL_H - h);
      ctx.stroke();
    }

    // Soft glowing twilight canyon mist hovering over the far river horizon
    const mist = ctx.createLinearGradient(0, waterTop - 62, 0, waterTop + 42);
    mist.addColorStop(0, 'rgba(255, 178, 138, 0)');
    mist.addColorStop(0.48, 'rgba(255, 176, 146, 0.30)');
    mist.addColorStop(1, 'rgba(255, 176, 146, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, waterTop - 62, LOGICAL_W, 104);
    ctx.restore();
  }

  private drawRiverSplashAndEscapeFX(ctx: CanvasRenderingContext2D, u: number, t: number): void {
    const sx = 640;
    const sy = 496;

    // 1. Massive Multi-Tiered Foaming Splash Geyser (u = 0.08..0.68)
    if (u >= 0.08 && u <= 0.68) {
      const spU = clamp((u - 0.08) / 0.60, 0, 1);
      const plumeH = Math.sin(clamp(spU / 0.60, 0, 1) * Math.PI) * 255;
      const fade = 1 - clamp((spU - 0.44) / 0.56, 0, 1);

      ctx.save();
      ctx.globalAlpha = fade;

      // Soft warm sunlit mist halo around the splash burst
      const halo = ctx.createRadialGradient(sx, sy - plumeH * 0.35, 12, sx, sy - plumeH * 0.35, 185);
      halo.addColorStop(0, 'rgba(255, 240, 224, 0.44)');
      halo.addColorStop(0.6, 'rgba(182, 228, 250, 0.20)');
      halo.addColorStop(1, 'rgba(182, 228, 250, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy - plumeH * 0.35, 185, 0, Math.PI * 2);
      ctx.fill();

      // Central towering white-cyan water column
      const colGrad = ctx.createLinearGradient(sx, sy - plumeH, sx, sy + 12);
      colGrad.addColorStop(0, 'rgba(255, 248, 240, 0.98)');
      colGrad.addColorStop(0.5, 'rgba(196, 236, 252, 0.88)');
      colGrad.addColorStop(1, 'rgba(128, 178, 224, 0.48)');
      ctx.fillStyle = colGrad;
      ctx.beginPath();
      ctx.moveTo(sx - 64 - spU * 48, sy + 8);
      ctx.quadraticCurveTo(sx - 28, sy - plumeH * 0.76, sx, sy - plumeH);
      ctx.quadraticCurveTo(sx + 28, sy - plumeH * 0.76, sx + 64 + spU * 48, sy + 8);
      ctx.closePath();
      ctx.fill();

      // Side arching water-crown wings
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sx + side * 22, sy + 6);
        ctx.quadraticCurveTo(
          sx + side * (78 + spU * 82),
          sy - plumeH * 0.70,
          sx + side * (128 + spU * 124),
          sy - plumeH * 0.20 + spU * 56,
        );
        ctx.quadraticCurveTo(sx + side * (66 + spU * 50), sy - plumeH * 0.10, sx + side * 12, sy + 8);
        ctx.closePath();
        ctx.fill();
      }

      // Flying high-velocity sunlit water spray droplets
      for (let i = 0; i < 34; i++) {
        const ang = -Math.PI * 0.10 - (i / 33) * Math.PI * 0.80;
        const speed = 140 + (i % 6) * 56;
        const dx = Math.cos(ang) * speed * spU;
        const dy = Math.sin(ang) * speed * spU + 245 * spU * spU;
        const r = Math.max(1.4, (5.8 - (i % 3) * 1.2) * (1 - spU * 0.58));
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 242, 218, 0.94)' : 'rgba(232, 248, 255, 0.92)';
        ctx.beginPath();
        ctx.arc(sx + dx, sy + dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Expanding Concentric Impact Ripple Rings & Churning White Foam Boil
    if (u >= 0.08) {
      const rU = clamp((u - 0.08) / 0.84, 0, 1);
      ctx.save();
      for (let k = 0; k < 4; k++) {
        const p = clamp(rU * 1.4 - k * 0.16, 0, 1);
        if (p <= 0 || p >= 1) continue;
        ctx.strokeStyle = `rgba(238, 248, 255, ${((1 - p) * 0.72).toFixed(2)})`;
        ctx.lineWidth = 3.4 * (1 - p) + 0.8;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 6, 34 + p * 290, 9 + p * 50, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Churning white bubble foam patch right where Kurogane plunged in
      if (u < 0.52) {
        const boilA = Math.sin(clamp((u - 0.08) / 0.44, 0, 1) * Math.PI) * 0.65;
        ctx.fillStyle = `rgba(240, 249, 255, ${boilA.toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 6, 52 + rU * 38, 12 + rU * 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Downstream Fast Swimming Escape — Kurogane breaches & swims swiftly east with foaming strokes & twin V-wake!
    if (u >= 0.30) {
      const escU = clamp((u - 0.30) / 0.70, 0, 1);
      const ex = lerp(sx + 18, LOGICAL_W + 70, escU * escU * 0.32 + escU * 0.68);
      const ey = sy + 14 + Math.sin(t * 5.8) * 3.5;
      const alpha = 1 - clamp((escU - 0.58) / 0.42, 0, 1);

      ctx.save();
      ctx.globalAlpha = alpha;

      // Twin-layered foaming V-wake trailing behind Kurogane as he swims rapidly downstream!
      ctx.strokeStyle = 'rgba(236, 248, 255, 0.76)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex + 22, ey);
      ctx.quadraticCurveTo(ex - 44, ey - 12, ex - 145, ey - 28);
      ctx.moveTo(ex + 22, ey);
      ctx.quadraticCurveTo(ex - 44, ey + 12, ex - 145, ey + 30);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(202, 232, 252, 0.45)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(ex + 10, ey);
      ctx.quadraticCurveTo(ex - 36, ey - 7, ex - 110, ey - 16);
      ctx.moveTo(ex + 10, ey);
      ctx.quadraticCurveTo(ex - 36, ey + 7, ex - 110, ey + 18);
      ctx.stroke();

      // Animated freestyle swimming arm stroke arc + white splash burst!
      const strokePh = (t * 6.5) % (Math.PI * 2);
      const armReach = Math.sin(strokePh);
      if (armReach > 0) {
        ctx.strokeStyle = '#181e2c';
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex + 2, ey - 3);
        ctx.quadraticCurveTo(ex + 12, ey - 14 * armReach - 4, ex + 24, ey - 2);
        ctx.stroke();
        // Stroke splash droplets
        ctx.fillStyle = 'rgba(240, 250, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(ex + 24, ey - 4 * armReach, 3.2, 0, Math.PI * 2);
        ctx.arc(ex + 18, ey - 8 * armReach, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Trailing crimson shinobi scarf skimming the rushing current behind his shoulders
      ctx.strokeStyle = '#c8263b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex - 6, ey - 3);
      ctx.quadraticCurveTo(ex - 26, ey - 6 + Math.sin(t * 11) * 4, ex - 48, ey - 1 + Math.cos(t * 9) * 3);
      ctx.stroke();

      // Kurogane's dark swimmer shoulders & head breaking the foaming surface
      ctx.fillStyle = '#161b26';
      ctx.beginPath();
      ctx.ellipse(ex - 2, ey - 2, 16, 6.5, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + 8, ey - 7, 6.5, 0, Math.PI * 2);
      ctx.fill();
      // Ponytail streaming back in the water
      ctx.strokeStyle = '#141720';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ex + 2, ey - 8);
      ctx.quadraticCurveTo(ex - 10, ey - 10, ex - 18, ey - 4);
      ctx.stroke();

      // White foam collar hugging his chest as he cuts through the river
      ctx.strokeStyle = 'rgba(244, 250, 255, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(ex + 4, ey + 1, 20, 5.5, 0, 0.1, Math.PI - 0.1);
      ctx.stroke();

      ctx.restore();
    }
  }
}
