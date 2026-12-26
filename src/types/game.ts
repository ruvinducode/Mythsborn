export type WeaponMode = 'unarmed' | 'dual-swords';
export type SurfaceType = 'grass' | 'wood' | 'stone';
export type FacingDir = 1 | -1;

export interface AreaDefinition {
  readonly num: number;
  readonly x1: number;
  readonly x2: number;
  readonly name: string;
  readonly sub: string;
}

export interface BlinkState {
  eyeScaleY: number;
  phase: 'OPEN' | 'CLOSING' | 'OPENING';
  timer: number;
  duration: number;
  pendingDouble: boolean;
  doublePause: number;
}

export interface KaelPose {
  bobY: number;
  torsoLean: number;
  headTilt: number;
  secondary: number;
  katanaAngle: number;
  fHip: number;
  fKnee: number;
  bHip: number;
  bKnee: number;
  fShoulder: number;
  fElbow: number;
  bShoulder: number;
  bElbow: number;
}

export interface DeathOptions {
  duration?: number;
  stayDead?: boolean;
  floorY?: number | null;
  knockDir?: number;
  noLaunch?: boolean;
}

export interface DeathDustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  shift: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
  interact: boolean;
  fightHeld: boolean;
  fightPressed: boolean;
  aerialPressed: boolean;
  ridePressed?: boolean;
  dodgeDir: number;
  dodgeFacing: number;
}

export interface PlayerDOMRefs {
  rig: HTMLElement | null;
  body: HTMLElement | null;
  torso: HTMLElement | null;
  coatSkirt: HTMLElement | null;
  scarf: HTMLElement | null;
  head: HTMLElement | null;
  secondary: HTMLElement | null;
  katana: HTMLElement | null;
  swordR: HTMLElement | null;
  swordL: HTMLElement | null;
  fHip: HTMLElement | null;
  fKnee: HTMLElement | null;
  bHip: HTMLElement | null;
  bKnee: HTMLElement | null;
  fSh: HTMLElement | null;
  fEl: HTMLElement | null;
  bSh: HTMLElement | null;
  bEl: HTMLElement | null;
  eyeL: HTMLElement | null;
  eyeR: HTMLElement | null;
  browL: HTMLElement | null;
  browR: HTMLElement | null;
  mouthCalm: HTMLElement | null;
  mouthAngry: HTMLElement | null;
  mouthTalk: HTMLElement | null;
}

export interface CheckpointProgress {
  banditsCleared: boolean;
  shinobiCleared: boolean;
  miniBossDefeated: boolean;
  pagodaBellRung: boolean;
  pagodaNinjasDead: boolean[];
  bossDefeated: boolean;
}

export interface CheckpointData {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  energy: number;
  weapon: WeaponMode;
  facing: number;
  progress: CheckpointProgress;
}

export interface EveningCloudInstance {
  readonly x0: number;
  readonly y: number;
  readonly scale: number;
  readonly speed: number;
  readonly parallax: number;
  readonly alpha: number;
}

export interface CameraState {
  x: number;
  y: number;
  prevX: number;
}
