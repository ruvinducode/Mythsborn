import type { InputState, SurfaceType } from './game';

export interface UserPrefabEntry {
  id?: string;
  source?: string;
  viewBox?: string;
  w?: number;
  h?: number;
  svg?: string;
}

export interface PlayerLike {
  w: number;
  h: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  visualFacing: number;
  onGround: boolean;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  weapon: 'unarmed' | 'dual-swords';
  isDead: boolean;
  isSwimming: boolean;
  isGuarding?: boolean;
  isCrouching?: boolean;
  isDodging?: boolean;
  isUnderLowCeiling?: boolean;
  isAttacking?: boolean;
  inBattle?: boolean;
  spinAngle: number;
  yawAngle: number;
  angryTimer: number;
  angryBlend: number;
  crouchBlend: number;
  animTime: number;
  squashX: number;
  squashY: number;
  revive(): void;
}

export interface SakuraSoundSystemInstance {
  playTempleBell?(): void;
  playVictoryChime?(): void;
  playHitEnemy?(hasSwords?: boolean, crit?: boolean, killed?: boolean): void;
  playGuardBlock?(): void;
  unlock(): void;
  toggleMute(): boolean;
  isMuted(): boolean;
  setCutsceneDucking?(ducked: boolean): void;
  playJump(): void;
  playLand(surface: SurfaceType | string, velocityY: number): void;
  playWaterPlunge?(intensity?: number): void;
  playOarRow?(power?: number): void;
  playFootstep(surface: SurfaceType | string, running: boolean, crouching?: boolean): void;
  playPlayerHurt(heavy?: boolean): void;
  playAreaDiscovery(): void;
  playWeaponSwitch(hasSwords: boolean): void;
  playUiClick(secondary?: boolean): void;
  updateAmbience(dt: number, x: number, y: number, time: number, inBattle: boolean): void;
}

export interface SakuraGroundFoundationInstance {
  attachRiverSystem(rivers: SakuraRiverSystemInstance): void;
  attachObstacleSystem(obstacles: SakuraObstacleSystemInstance): void;
  attachBastionSystem(bastion: SakuraTimberBastionInstance): void;
  getSurfaceY(x: number, feetY?: number): number;
  getTerrainY(x: number): number;
  setActorFeetY(y: number): void;
  render(ctx: CanvasRenderingContext2D, camX: number, w: number, h: number, time: number): void;
}

export interface SakuraRiverSystemInstance {
  deathFlashTimer: number;
  hazardMessageTimer: number;
  hazardMessage: string;
  getCrocodileWakes?(): Array<{ x: number; waterY: number; dir: number; strength: number }>;
  resolveBankCollisions(player: PlayerLike, ground: SakuraGroundFoundationInstance): void;
  checkWaterHazard(player: PlayerLike, ground: SakuraGroundFoundationInstance, dt: number): string | null;
  renderBack(ctx: CanvasRenderingContext2D, camX: number, w: number, h: number, time: number): void;
  renderStructures(
    ctx: CanvasRenderingContext2D,
    camX: number,
    w: number,
    time: number,
    ground: SakuraGroundFoundationInstance,
  ): void;
  renderFront(ctx: CanvasRenderingContext2D, camX: number, w: number, time: number): void;
}

export interface SakuraObstacleSystemInstance {
  isUnderLowCeiling(player: PlayerLike): boolean;
  resolveSolidCollisions(player: PlayerLike): void;
  renderBack(ctx: CanvasRenderingContext2D, camX: number, w: number, time: number): void;
  renderObstacles(ctx: CanvasRenderingContext2D, camX: number, w: number, time: number): void;
  renderFront(ctx: CanvasRenderingContext2D, camX: number, w: number, time: number): void;
}

export interface SakuraVineSystemInstance {
  activeVine: { angle: number } | null;
  isSwinging(): boolean;
  update(dt: number, player: PlayerLike, keys: InputState, time: number): boolean;
  render(ctx: CanvasRenderingContext2D, camX: number, w: number, time: number): void;
  renderFrontGrip(ctx: CanvasRenderingContext2D, camX: number, player: PlayerLike): void;
}

export interface SakuraTimberBastionInstance {
  summitY: number;
  activeRope: unknown;
  pagodaRef: SakuraPagodaCitadelInstance | null;
  moonlitCliffRef?: unknown;
  trapFlashTimer: number;
  trapMessageTimer: number;
  trapMessage: string;
  attachForest(forest: SakuraForestAtmosphereInstance): void;
  getCrimsonIsletY(x: number): number | null;
  getBridgeY?(x: number): number | null;
  getSupportY?(x: number, feetY?: number): number | null;
  getUpperPlateauY(x: number): number;
  _getBasePlateauY?(x: number): number;
  isClimbingRope(): boolean;
  updateRopeClimb(dt: number, player: PlayerLike, keys: InputState, time: number): boolean;
  resolveWallCollisions(player: PlayerLike): void;
  updateTraps(dt: number, player: PlayerLike, time: number): void;
  renderBack(ctx: CanvasRenderingContext2D, camX: number, camY: number, w: number, h: number, time: number): void;
  renderFrontRopeGrip(ctx: CanvasRenderingContext2D, camX: number, player: PlayerLike, time: number): void;
  renderFrontHighlandFlowers(ctx: CanvasRenderingContext2D, camX: number, w: number, time: number): void;
}

export interface SakuraPagodaCitadelInstance {
  bossArena: { x1: number; x2: number; y: number; cx: number };
  lanternSwing?: { grabbed: boolean };
  bell?: { rung: boolean; nearPlayer: boolean };
  archers?: Array<{ alive: boolean }>;
  flashTimer: number;
  toastTimer: number;
  toastText: string;
  peacefulDescent?: boolean;
  isSwingingLantern(): boolean;
  setPeacefulDescent?(enabled: boolean): void;
  update(
    dt: number,
    player: PlayerLike,
    keys: InputState,
    time: number,
    combat: KaelCombatSystemInstance,
    aerialCombo: KaelAerialComboInstance,
  ): boolean;
  renderBack(ctx: CanvasRenderingContext2D, camX: number, camY: number, w: number, h: number, time: number): void;
  syncSVGs(camX: number, camY: number, w: number, h: number, dt: number): void;
  renderFrontHUD(ctx: CanvasRenderingContext2D, camX: number, camY: number, w: number, h: number, time: number): void;
}

export interface KaelCombatSystemInstance {
  activeAttack: unknown;
  dodgeActive: boolean;
  counterLeapActive: boolean;
  crouching: boolean;
  guarding: boolean;
  slowMoTimer: number;
  recoilTimer: number;
  recoilDur: number;
  camKickX: number;
  camKickY: number;
  comboDirty: boolean;
  comboHits: number;
  attachBanditSystem(bandits: SakuraBanditSystemInstance): void;
  isAttacking(): boolean;
  isDodging(): boolean;
  getTimeScale(): number;
  triggerKoSlowMo(): void;
  triggerHurtRecoil?(player: PlayerLike, dir: number): void;
  update(dt: number, player: PlayerLike, keys: InputState): void;
  applyPose(player: PlayerLike, dt: number): void;
  renderFX(ctx: CanvasRenderingContext2D, camX: number, player: PlayerLike): void;
  getLabel(player: PlayerLike): string | null;
}

export interface KaelAerialComboInstance {
  energyCost: number;
  noEnergyTimer: number;
  attachBanditSystem(bandits: SakuraBanditSystemInstance): void;
  isActive(): boolean;
  update(dt: number, player: PlayerLike, keys: InputState, combat: KaelCombatSystemInstance): void;
  applyPose(player: PlayerLike, dt: number): boolean;
  renderFX(ctx: CanvasRenderingContext2D, camX: number, player: PlayerLike): void;
  getLabel(player: PlayerLike): string | null;
}

export interface SakuraBanditSystemInstance {
  ambushTriggered: boolean;
  damageFlashTimer: number;
  ambushToastTimer: number;
  ambushToast: string;
  shinobiRef: SakuraCrimsonShinobiInstance | null;
  miniBossRef: SakuraShadowLieutenantInstance | null;
  bossRef: SakuraBossFightInstance | null;
  enemies?: Array<{
    type: string;
    x: number;
    y: number;
    w: number;
    h: number;
    hp: number;
    maxHp: number;
    facing: number;
    state: string;
    deadTimer: number;
    fallingIntoWater?: boolean;
    animTime: number;
    walkPhase?: number;
    isActuallyMoving?: boolean;
    handoverProg?: number;
    holdingKey?: boolean;
    cutsceneTalk?: boolean;
    _vis?: boolean;
    dom?: { wrap?: SVGElement | null } | null;
  }>;
  getAliveCount(): number;
  resetAll?(): void;
  resolvePlayerBodyCollisions(player: PlayerLike): void;
  update(dt: number, player: PlayerLike, time: number): void;
  renderShadows(ctx: CanvasRenderingContext2D, camX: number): void;
  syncSVGs(camX: number, camY: number, w: number, h: number, dt: number): void;
  renderWorldFX(ctx: CanvasRenderingContext2D, camX: number, w: number): void;
  renderScreenHUD(ctx: CanvasRenderingContext2D, w: number): void;
}

export interface SakuraCrimsonShinobiInstance {
  ambushTriggered: boolean;
  damageFlashTimer: number;
  ambushToastTimer: number;
  ambushToast: string;
  enemies?: Array<{
    hp: number;
    x: number;
    y: number;
    h: number;
    facing: number;
    state: string;
    deadTimer: number;
    fighter?: {
      homeX: number;
      groundY: number;
      facing: number;
      offsetX: number;
      offsetY: number;
      state: string;
      setAction(action: string): void;
      update(dt: number, time: number, homeX: number, groundY: number): void;
      draw(ctx: CanvasRenderingContext2D, shadow?: boolean): void;
    };
  }>;
  isActive(): boolean;
  getAliveCount?(): number;
  resetAll?(): void;
  resolvePlayerBodyCollisions(player: PlayerLike): void;
  update(dt: number, player: PlayerLike, time: number): void;
  renderShadows(ctx: CanvasRenderingContext2D, camX: number): void;
  syncSVGs(camX: number, camY: number, w: number, h: number, dt: number): void;
  renderWorldFX(ctx: CanvasRenderingContext2D, camX: number, w: number): void;
  renderScreenHUD(ctx: CanvasRenderingContext2D, w: number): void;
}

export interface SakuraShadowLieutenantInstance {
  phase: string;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  facing?: number;
  fighter?: {
    homeX: number;
    groundY: number;
    facing: number;
    offsetX: number;
    offsetY: number;
    state: string;
    phase2?: boolean;
    cutsceneTalk?: boolean;
    setAction(action: string): void;
    update(dt: number, time: number, homeX: number, groundY: number): void;
    draw(ctx: CanvasRenderingContext2D, shadow?: boolean): void;
  };
  damageFlashTimer: number;
  deadTimer?: number;
  toastTimer: number;
  toastText: string;
  pendingCutscene?: boolean;
  beginFightAfterCutscene?(player: PlayerLike): void;
  isActive(): boolean;
  isDialogueActive(): boolean;
  canInteract?(player: PlayerLike): boolean;
  resetAll?(): void;
  resolvePlayerBodyCollision(player: PlayerLike): void;
  update(dt: number, player: PlayerLike, keys: InputState, time: number): void;
  renderShadows(ctx: CanvasRenderingContext2D, camX: number): void;
  renderWorldFX(ctx: CanvasRenderingContext2D, camX: number, w: number): void;
  renderScreenHUD(ctx: CanvasRenderingContext2D, w: number, h: number): void;
}

export interface SakuraBossFightInstance {
  x: number;
  y: number;
  facing: number;
  state: string;
  stateTimer: number;
  stateDur: number;
  animT: number;
  hideHipKey?: boolean;
  holdingHandKey?: boolean;
  receiveProg?: number;
  beckonProg?: number;
  beckonCurl?: number;
  cutsceneHeadTilt?: number;
  cutsceneTorsoLean?: number;
  cutsceneSmirk?: boolean;
  cutsceneNarrowEyes?: boolean;
  cutsceneTalking?: boolean;
  cutsceneActive?: boolean;
  pendingIntroCutscene?: boolean;
  escapedToRiver?: boolean;
  diveAngleDeg?: number;
  victoryTimer?: number;
  jumpMode?: string;
  jumpFlipSign?: number;
  beginFightAfterIntroCutscene?(player: PlayerLike): void;
  completeEscapeFinale?(player: PlayerLike): void;
  svgRoot?: SVGGElement | null;
  active: boolean;
  dialogueActive: boolean;
  dialogueDone?: boolean;
  defeated: boolean;
  playerDead: boolean;
  hp?: number;
  trailHp?: number;
  unguardedTimer?: number;
  decisionTimer?: number;
  _receivePlayerHit?(player: PlayerLike, baseDmg: number, isHeavy?: boolean, hitType?: string, isSpaceCombo?: boolean): number;
  screenShake: number;
  damageFlashTimer: number;
  deadTimer?: number;
  toastTimer: number;
  toastText: string;
  isBossActive(): boolean;
  isDialogueActive(): boolean;
  canInteract?(player: PlayerLike): boolean;
  resetForRematch(): void;
  update(
    dt: number,
    player: PlayerLike,
    keys: InputState,
    time: number,
    combat: KaelCombatSystemInstance,
  ): void;
  renderBack(ctx: CanvasRenderingContext2D, camX: number, camY: number, w: number, h: number, time: number): void;
  syncSVG(camX: number, camY: number, w: number, h: number, dt: number): void;
  renderFrontFX(ctx: CanvasRenderingContext2D, camX: number, camY: number, w: number, h: number, time: number): void;
}

export interface SakuraElaraRescueInstance {
  state: string;
  elaraX: number;
  facing: number;
  visualFacing: number;
  courtyardMode?: boolean;
  courtyardReunionDone?: boolean;
  customGroundY?: number | null;
  activatePagodaCourtyardReunion?(): void;
  resetCourtyardReunion?(): void;
  syncWithMoonlitCliff?(dt: number, player: PlayerLike, cliff: unknown, time: number): void;
  snappedRopes?: unknown[];
  pose?: {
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
  dom?: {
    worried?: SVGElement | null;
    happy?: SVGElement | null;
    mouthTalk?: SVGElement | null;
    mouthTalkWorried?: SVGElement | null;
    ropes?: SVGElement | null;
    ankleRopes?: SVGElement | null;
  } | null;
  pendingKeyCutscene?: boolean;
  completeKeyCutscene?(): void;
  isDialogueActive(): boolean;
  isCuttingRopes(): boolean;
  isNearRescue(player: PlayerLike): boolean;
  applyKaelPose(player: PlayerLike, dt: number): void;
  update(dt: number, player: PlayerLike, keys: InputState, time: number): void;
  renderBack(ctx: CanvasRenderingContext2D, camX: number, camY: number, w: number, h: number, time: number): void;
  syncSVG(camX: number, camY: number, w: number, h: number): void;
  renderFrontFX(ctx: CanvasRenderingContext2D, camX: number, camY: number, w: number, h: number, time: number): void;
}

export interface SakuraPigeonGuideCallbacks {
  onRetryStart: () => void;
  onRetryBridge: () => void;
}

export interface SakuraPigeonGuideInstance {
  moonlitCliff?: unknown;
  x?: number;
  y?: number;
  facing?: number;
  mode?: string;
  simPhase?: number;
  waitingAtEdge?: boolean;
  stepCutsceneFlight?(dt: number, anchorX: number, anchorY: number, time: number): void;
  stepBoatPerch?(
    dt: number,
    perchX: number,
    perchY: number,
    facing: number,
    tiltRad: number,
    time: number,
  ): void;
  stepBoatFlutter?(dt: number, x: number, y: number, facing: number, time: number): void;
  initForPlayer(player: PlayerLike, restoredMidGame: boolean): void;
  resetForTeleport(player: PlayerLike, showIntro: boolean, durationSec?: number): void;
  isBlockingControls(): boolean;
  update(
    dt: number,
    player: PlayerLike,
    keys: InputState,
    time: number,
    camX: number,
    camY: number,
    logicalW: number,
  ): void;
  render(ctx: CanvasRenderingContext2D, camX: number, camY: number, w: number, h: number, time: number): void;
}

export interface SakuraForestAtmosphereInstance {
  renderFarBackdrop(
    ctx: CanvasRenderingContext2D,
    camX: number,
    w: number,
    h: number,
    time: number,
    skyCanvas: HTMLCanvasElement | null,
  ): void;
  renderMidForest(ctx: CanvasRenderingContext2D, camX: number, w: number, time: number): void;
  renderGroundShadows(ctx: CanvasRenderingContext2D, camX: number, w: number): void;
  renderGroundFlowers(ctx: CanvasRenderingContext2D, camX: number, w: number, front: boolean, time: number): void;
  renderForegroundBranches(ctx: CanvasRenderingContext2D, camX: number, w: number, time: number): void;
  renderParticlesAndLighting(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camDeltaX: number,
    w: number,
    h: number,
    dt: number,
    time: number,
  ): void;
}

export interface ShinobiVfxInstance {
  dusts: unknown[];
  sparks: unknown[];
  steelArcs: unknown[];
  thrustStreaks: unknown[];
  spawnDust(x: number, y: number, count?: number, scale?: number): void;
  spawnSteelSparks(x: number, y: number, count?: number, scale?: number): void;
  update(dt: number): void;
  draw(ctx: CanvasRenderingContext2D): void;
}

export interface ShinobiFighterInstance {
  scale: number;
  facing: number;
  homeX: number;
  groundY: number;
  offsetX: number;
  offsetY: number;
  hitFlash: number;
  state: string;
  physicsReady: boolean;
  pose: { opacity: number };
  setAction(action: string): void;
  update(dt: number, time: number, x: number, y: number): void;
  draw(ctx: CanvasRenderingContext2D, shadow?: boolean): void;
}

export interface SakuraShinobiRigLib {
  PureSteelVFX: new () => ShinobiVfxInstance;
  ShinobiFighter: new (variant: string, vfx: ShinobiVfxInstance | null) => ShinobiFighterInstance;
}

declare global {
  interface Window {
    USER_PREFABS?: Record<string, UserPrefabEntry>;
    SakuraShinobiRig?: SakuraShinobiRigLib;
    sakuraAudio?: SakuraSoundSystemInstance;
    SakuraSoundSystem: new () => SakuraSoundSystemInstance;
    SakuraGroundFoundation: new (baseGroundY: number) => SakuraGroundFoundationInstance;
    SakuraRiverSystem: new () => SakuraRiverSystemInstance;
    SakuraObstacleSystem: new (
      ground: SakuraGroundFoundationInstance,
      rivers: SakuraRiverSystemInstance,
    ) => SakuraObstacleSystemInstance;
    SakuraVineSystem: new () => SakuraVineSystemInstance;
    SakuraTimberBastion: new () => SakuraTimberBastionInstance;
    SakuraPagodaCitadel: new (bastion: SakuraTimberBastionInstance) => SakuraPagodaCitadelInstance;
    KaelCombatSystem: new () => KaelCombatSystemInstance;
    KaelAerialCombo: new () => KaelAerialComboInstance;
    SakuraBanditSystem: new (
      ground: SakuraGroundFoundationInstance,
      bastion: SakuraTimberBastionInstance,
    ) => SakuraBanditSystemInstance;
    SakuraCrimsonShinobi: new (
      ground: SakuraGroundFoundationInstance,
      bastion: SakuraTimberBastionInstance,
    ) => SakuraCrimsonShinobiInstance;
    SakuraShadowLieutenant: new (
      ground: SakuraGroundFoundationInstance,
      bastion: SakuraTimberBastionInstance,
      crimsonShinobi: SakuraCrimsonShinobiInstance,
    ) => SakuraShadowLieutenantInstance;
    SakuraBossFight: new (
      pagoda: SakuraPagodaCitadelInstance,
      bandits: SakuraBanditSystemInstance,
    ) => SakuraBossFightInstance;
    SakuraElaraRescue: new (
      bastion: SakuraTimberBastionInstance,
      bandits: SakuraBanditSystemInstance,
    ) => SakuraElaraRescueInstance;
    SakuraForestAtmosphere: new (
      ground: SakuraGroundFoundationInstance,
      rivers: SakuraRiverSystemInstance,
      worldSpan: number,
    ) => SakuraForestAtmosphereInstance;
    SakuraPigeonGuide: new (
      ground: SakuraGroundFoundationInstance,
      bastion: SakuraTimberBastionInstance,
      bandits: SakuraBanditSystemInstance,
      elaraRescue: SakuraElaraRescueInstance,
      callbacks: SakuraPigeonGuideCallbacks,
    ) => SakuraPigeonGuideInstance;
  }
}

export {};
