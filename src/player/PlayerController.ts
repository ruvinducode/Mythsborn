import { GRAVITY, WORLD_WIDTH, getSurfaceType } from '@config/worldConfig';
import { audioManager } from '@core/AudioManager';
import type {
  BlinkState,
  DeathDustParticle,
  DeathOptions,
  InputState,
  KaelPose,
  PlayerDOMRefs,
  WeaponMode,
} from '@/types/game';
import type {
  PlayerLike,
  SakuraGroundFoundationInstance,
  SakuraTimberBastionInstance,
} from '@/types/globals';
import { clamp, createBlink, lerp, stepBlink } from '@utils/math';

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

export class PlayerController implements PlayerLike {
  public readonly w = 34;
  public readonly h = 100;
  public x: number;
  public y: number;
  public vx = 0;
  public vy = 0;
  public facing = 1;
  public visualFacing = 1;
  public onGround = true;
  public coyote = 0;
  public jumpBuf = 0;
  public squashX = 1;
  public squashY = 1;
  public spinAngle = 0;
  public yawAngle = 0;
  public turnTimer = 0;
  public angryTimer = 0;
  public angryBlend = 0;
  public crouchBlend = 0;
  public animTime = 0;
  public stridePhase = 0;
  public blink: BlinkState = createBlink();

  public maxHp = 200;
  public hp = 200;
  public maxEnergy = 100;
  public energy = 100;
  public weapon: WeaponMode = 'unarmed';

  public isDead = false;
  public isSwimming = false;
  public swimPhase = 0;
  public swimBodyRot = 0;
  public isGuarding = false;
  public isCrouching = false;
  public isDodging = false;
  public isUnderLowCeiling = false;
  public isAttacking = false;
  public inBattle = false;
  public isTalking = false;

  public deathTimer = 0;
  public deathDuration = 1.75;
  public deathFallAngle = 0;
  public deathDropY = 0;
  public deathImpactDone = false;
  public deathStayDead = false;
  public deathFloorY: number | null = null;
  private _onDeathComplete: (() => void) | null = null;
  private readonly _deathDust: DeathDustParticle[] = [];

  public pose: KaelPose = {
    bobY: 0,
    torsoLean: 0,
    headTilt: 0,
    secondary: 0,
    katanaAngle: 0,
    fHip: 0,
    fKnee: 4,
    bHip: 0,
    bKnee: 4,
    fShoulder: -6,
    fElbow: -18,
    bShoulder: 6,
    bElbow: -20,
  };

  public swordAngleF = 12;
  public swordAngleB = 14;

  private readonly ground: SakuraGroundFoundationInstance;
  private readonly bastion: SakuraTimberBastionInstance;
  private readonly _tf: Record<string, string> = Object.create(null);
  private _angryMouth: boolean | undefined = undefined;
  public readonly dom: PlayerDOMRefs;

  constructor(
    startX: number,
    ground: SakuraGroundFoundationInstance,
    bastion: SakuraTimberBastionInstance,
  ) {
    this.ground = ground;
    this.bastion = bastion;
    this.x = startX;
    this.y = ground.getSurfaceY(startX + this.w * 0.5) - this.h;

    const g = (id: string): HTMLElement | null => document.getElementById(id);
    this.dom = {
      rig: g('kael-rig'),
      body: g('kael-body'),
      torso: g('kael-torso'),
      coatSkirt: g('kael-coat-skirt'),
      scarf: g('kael-scarf'),
      head: g('kael-head-pivot'),
      secondary: g('kael-scarf-tail'),
      katana: g('kael-katana-back'),
      swordR: g('kael-sword-right'),
      swordL: g('kael-sword-left'),
      fHip: g('kael-front-leg-hip'),
      fKnee: g('kael-front-leg-knee'),
      bHip: g('kael-back-leg-hip'),
      bKnee: g('kael-back-leg-knee'),
      fSh: g('kael-right-arm-shoulder'),
      fEl: g('kael-right-arm-elbow'),
      bSh: g('kael-left-arm-shoulder'),
      bEl: g('kael-left-arm-elbow'),
      eyeL: g('kael-eye-left-lid'),
      eyeR: g('kael-eye-right-lid'),
      browL: g('kael-brow-left'),
      browR: g('kael-brow-right'),
      mouthCalm: g('kael-mouth-calm'),
      mouthAngry: g('kael-mouth-angry'),
      mouthTalk: g('kael-mouth-talk'),
    };
  }

  private _setTf(key: string, el: HTMLElement | null, val: string): void {
    if (!el) return;
    if (this._tf[key] !== val) {
      this._tf[key] = val;
      el.setAttribute('transform', val);
    }
  }

  public update(dt: number, keys: InputState): void {
    this.animTime += dt;
    stepBlink(this.blink, dt);
    this.squashX = lerp(this.squashX, 1, Math.min(1, dt * 14));
    this.squashY = lerp(this.squashY, 1, Math.min(1, dt * 14));

    if (keys.jumpPressed) this.jumpBuf = 0.14;
    else if (this.jumpBuf > 0) this.jumpBuf -= dt;

    const moveDir =
      this.isGuarding || this.isCrouching || this.isDodging
        ? 0
        : (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const maxSpd = keys.shift ? 355 : 215;
    const accel = this.onGround ? 2350 : 1550;

    if (moveDir !== 0) {
      this.vx += moveDir * accel * dt;
      if (Math.abs(this.vx) > maxSpd) {
        this.vx = lerp(this.vx, Math.sign(this.vx) * maxSpd, Math.min(1, dt * 11));
      }
      if (moveDir !== this.facing) {
        this.facing = moveDir;
        this.visualFacing = moveDir;
        this.turnTimer = 0.14;
        this.squashX = 0.9;
        this.squashY = 1.07;
        this.pose.secondary = 28;
        this.pose.torsoLean = -12;
        this.pose.headTilt = 8;
        this.pose.katanaAngle = -10;
      }
    } else if (!(this.isCrouching && (keys.left || keys.right))) {
      const fric = this.onGround ? 2100 : 480;
      if (Math.abs(this.vx) <= fric * dt) this.vx = 0;
      else this.vx -= Math.sign(this.vx) * fric * dt;
    }

    this.vy += GRAVITY * dt;
    if (this.vy > 1000) this.vy = 1000;

    if (this.onGround) this.coyote = 0.12;
    else if (this.coyote > 0) this.coyote -= dt;

    if (this.jumpBuf > 0 && this.coyote > 0 && !this.isUnderLowCeiling) {
      this.vy = -640;
      this.onGround = false;
      this.coyote = 0;
      this.jumpBuf = 0;
      this.squashX = 0.85;
      this.squashY = 1.18;
      audioManager.playJump();
    }

    if (!keys.jumpHeld && !this.isDodging && this.vy < -240) this.vy *= 0.88;

    const wasGround = this.onGround;
    const prevVy = this.vy;
    this.x = clamp(this.x + this.vx * dt, 18, WORLD_WIDTH - this.w - 18);
    this.y += this.vy * dt;

    const cx = this.x + this.w * 0.5;
    const surfY = this.ground.getSurfaceY(cx);
    const isletY = this.bastion.getCrimsonIsletY(cx);
    const supportY =
      isletY !== null && this.y + this.h <= isletY + 14 ? Math.min(surfY, isletY) : surfY;

    if (this.y + this.h >= supportY && this.vy >= 0) {
      this.y = supportY - this.h;
      this.vy = 0;
      this.onGround = true;
      if (!wasGround) {
        this.squashX = 1.16;
        this.squashY = 0.85;
        if (prevVy > 130) audioManager.playLand(getSurfaceType(cx, this.y), prevVy);
      }
    } else if (wasGround && this.y + this.h < supportY - 4) {
      if (supportY - (this.y + this.h) < 16 && this.vy >= 0) {
        this.y = supportY - this.h;
        this.onGround = true;
      } else {
        this.onGround = false;
      }
    }

    const speedAbs = Math.abs(this.vx);
    if (this.onGround && !this.isSwimming && speedAbs > 16) {
      const prevStep = Math.floor(this.stridePhase / Math.PI);
      this.stridePhase += dt * (speedAbs > 250 ? 12.2 : 8.0);
      if (Math.floor(this.stridePhase / Math.PI) !== prevStep) {
        audioManager.playFootstep(getSurfaceType(cx, this.y), speedAbs > 250, this.isCrouching);
      }
    }

    if (this.turnTimer > 0) this.turnTimer = Math.max(0, this.turnTimer - dt);
    this.crouchBlend = lerp(this.crouchBlend, this.isCrouching ? 1 : 0, Math.min(1, dt * 20));
    this.visualFacing = this.facing;
    this._updatePose(dt, speedAbs);
  }

  private _updatePose(dt: number, speedAbs: number): void {
    const running = speedAbs > 250;
    const moving = this.onGround && speedAbs > 16;
    const t: KaelPose = {
      bobY: 0,
      torsoLean: 0,
      headTilt: 0,
      secondary: 0,
      katanaAngle: 0,
      fHip: 0,
      fKnee: 4,
      bHip: 0,
      bKnee: 4,
      fShoulder: -6,
      fElbow: -18,
      bShoulder: 6,
      bElbow: -20,
    };

    const targetSwimRot = this.isSwimming ? (speedAbs > 16 ? 56 : 8) : 0;
    this.swimBodyRot = lerp(
      this.swimBodyRot || 0,
      targetSwimRot,
      Math.min(1, dt * (this.isSwimming ? 10 : 18)),
    );

    if (this.isSwimming) {
      const sp = this.swimPhase || 0;
      const activeSwim = speedAbs > 16;
      if (activeSwim) {
        const strokeF = Math.sin(sp);
        const strokeB = Math.sin(sp + Math.PI);
        const recF = Math.max(0, Math.cos(sp));
        const recB = Math.max(0, Math.cos(sp + Math.PI));
        const kickF = Math.sin(sp * 2.1);
        const kickB = Math.sin(sp * 2.1 + Math.PI);
        t.bobY = 12 + Math.sin(sp * 2) * 3.0;
        t.torsoLean = Math.sin(sp) * 4.5;
        t.headTilt = -this.swimBodyRot + 2 + Math.sin(sp * 2) * 2.0;
        t.fHip = -4 + kickF * 18;
        t.fKnee = 14 + Math.max(0, -kickF) * 26;
        t.bHip = -4 + kickB * 18;
        t.bKnee = 14 + Math.max(0, -kickB) * 26;
        t.fShoulder = -110 + strokeF * 76;
        t.fElbow = -16 - recF * 62;
        t.bShoulder = -110 + strokeB * 76;
        t.bElbow = -16 - recB * 62;
        t.secondary = -46 + Math.sin(sp * 2) * 10;
        t.katanaAngle = 12;
      } else {
        const scull = Math.sin(sp);
        const kick = Math.sin(sp * 1.5);
        t.bobY = 6 + Math.sin(sp * 1.2) * 4.0;
        t.torsoLean = 2 + scull * 2.5;
        t.headTilt = -this.swimBodyRot + 1;
        t.fHip = -12 + kick * 20;
        t.fKnee = 34 + Math.max(0, kick) * 24;
        t.bHip = 12 - kick * 20;
        t.bKnee = 34 + Math.max(0, -kick) * 24;
        t.fShoulder = -42 + scull * 26;
        t.fElbow = -36 - Math.abs(scull) * 20;
        t.bShoulder = -26 - scull * 26;
        t.bElbow = -36 - Math.abs(scull) * 20;
        t.secondary = -14 + Math.sin(sp) * 8;
      }
    } else if (!this.onGround) {
      const rising = this.vy < 0;
      t.torsoLean = rising ? 7 : 2;
      t.headTilt = rising ? -4 : 4;
      t.secondary = rising ? 16 : -23;
      t.fHip = rising ? -32 : -17;
      t.fKnee = rising ? 60 : 28;
      t.bHip = rising ? 19 : 12;
      t.bKnee = rising ? 50 : 36;
      t.fShoulder = rising ? -28 : -44;
      t.fElbow = rising ? -40 : -24;
      t.bShoulder = rising ? 26 : -22;
      t.bElbow = rising ? -34 : -22;
    } else if (moving) {
      const p = this.stridePhase;
      const amp = Math.min(1, speedAbs / (running ? 340 : 210));
      const legAmp = (running ? 42 : 25) * amp;
      const armAmp = (running ? 42 : 22) * amp;
      const fSw = Math.sin(p);
      const bSw = Math.sin(p + Math.PI);
      t.bobY = (-Math.abs(Math.sin(p)) * (running ? 8 : 4) + (running ? 5 : 2)) * amp;
      t.torsoLean = (running ? 7.5 : 3.0) * amp + Math.sin(p * 2) * (running ? 1.4 : 0.7);
      t.headTilt = -(running ? 2.5 : 1.0) * amp;
      t.fHip = -fSw * legAmp;
      t.bHip = -bSw * legAmp;
      t.fKnee = Math.max(0, Math.cos(p)) * (running ? 60 : 30) * amp + 5;
      t.bKnee = Math.max(0, Math.cos(p + Math.PI)) * (running ? 60 : 30) * amp + 5;
      t.fShoulder = fSw * armAmp;
      t.bShoulder = bSw * armAmp;
      t.fElbow = -(running ? 50 : 21) * amp - Math.max(0, -fSw) * 18;
      t.bElbow = -(running ? 50 : 21) * amp - Math.max(0, -bSw) * 18;
      t.secondary = (running ? -17 : -6.5) * amp + Math.sin(p * 2 - 0.5) * (running ? 8.5 : 3.8);
      t.katanaAngle = Math.sin(p * 2) * (running ? 4 : 2);
    } else if (this.inBattle) {
      const breath = Math.sin(this.animTime * 3.8);
      const swords = this.weapon === 'dual-swords';
      t.bobY = 10 + breath * 2.2;
      t.torsoLean = 7.5 + breath * 1.0;
      t.headTilt = -5.5 - breath * 0.8;
      t.fHip = -16;
      t.fKnee = 28;
      t.bHip = 18;
      t.bKnee = 24;
      t.fShoulder = (swords ? -46 : -54) + breath * 2.6;
      t.fElbow = (swords ? -48 : -64) - breath * 2.0;
      t.bShoulder = (swords ? 28 : -28) - breath * 2.2;
      t.bElbow = (swords ? -38 : -54) + breath * 1.8;
      t.secondary = -10 + Math.sin(this.animTime * 3.2) * 5.5;
      t.katanaAngle = 4 + breath * 1.5;
    } else {
      const breath = Math.sin(this.animTime * 2.4);
      t.bobY = breath * 1.6;
      t.torsoLean = -1.5 + breath * 0.65;
      t.headTilt = -breath * 0.8;
      t.fShoulder = -6 + breath * 1.8;
      t.fElbow = -18 - breath * 1.5;
      t.bShoulder = 6 - breath * 1.8;
      t.bElbow = -20 + breath * 1.3;
      t.secondary = Math.sin(this.animTime * 2.0) * 4.5;
    }

    const blend = Math.min(1, dt * 16);
    for (const k of POSE_KEYS) {
      this.pose[k] = lerp(this.pose[k], t[k], blend);
    }
    this.swordAngleF = lerp(this.swordAngleF ?? 12, 12, blend);
    this.swordAngleB = lerp(this.swordAngleB ?? 14, 14, blend);
  }

  public getStateLabel(): string {
    if (this.isDead) return 'DEAD';
    if (this.isSwimming) return 'SWIM';
    if (!this.onGround) return this.vy < 0 ? 'JUMP' : 'FALL';
    const sp = Math.abs(this.vx);
    if (sp > 250) return 'RUN';
    if (sp > 16) return 'WALK';
    return 'IDLE';
  }

  public triggerDeath(onComplete?: () => void, opts?: DeathOptions): void {
    if (this.isDead) return;
    const o = opts ?? {};
    this.isDead = true;
    this.hp = 0;
    this.deathTimer = 0;
    this.deathDuration = typeof o.duration === 'number' ? o.duration : 1.75;
    this.deathStayDead = !!o.stayDead;
    this.deathFloorY = typeof o.floorY === 'number' ? o.floorY : null;
    this.deathFallAngle = 0;
    this.deathDropY = 0;
    this.deathImpactDone = false;
    this._onDeathComplete = typeof onComplete === 'function' ? onComplete : null;
    this._deathDust.length = 0;
    this.isGuarding = false;
    this.isCrouching = false;
    this.isDodging = false;
    this.spinAngle = 0;
    this.yawAngle = 0;
    this.turnTimer = 0;
    this.angryTimer = 0;
    this.angryBlend = 0;

    const kd = o.knockDir || -(this.facing || 1);
    if (this.onGround && !o.noLaunch) {
      this.vx = kd * 145;
      this.vy = -175;
      this.onGround = false;
    } else {
      this.vx = clamp(this.vx, -240, 240);
    }
    audioManager.playPlayerHurt(true);
  }

  public revive(): void {
    this.isDead = false;
    this.isSwimming = false;
    this.swimPhase = 0;
    this.swimBodyRot = 0;
    this.deathTimer = 0;
    this.deathFallAngle = 0;
    this.deathDropY = 0;
    this.deathImpactDone = false;
    this.deathStayDead = false;
    this.deathFloorY = null;
    this._onDeathComplete = null;
    this._deathDust.length = 0;
    this.spinAngle = 0;
    this.yawAngle = 0;
    this.turnTimer = 0;
    this.isGuarding = false;
    this.isCrouching = false;
    this.isDodging = false;
    this.squashX = 1;
    this.squashY = 1;
  }

  public updateDeath(dt: number): void {
    if (!this.isDead) return;
    this.deathTimer += dt;
    this.animTime += dt;
    this.squashX = lerp(this.squashX, 1, Math.min(1, dt * 12));
    this.squashY = lerp(this.squashY, 1, Math.min(1, dt * 12));
    this.crouchBlend = lerp(this.crouchBlend, 0, Math.min(1, dt * 14));
    this.angryBlend = lerp(this.angryBlend, 0, Math.min(1, dt * 12));

    this.vy += GRAVITY * dt;
    if (this.vy > 1000) this.vy = 1000;
    const fric = this.onGround ? 1550 : 280;
    if (Math.abs(this.vx) <= fric * dt) this.vx = 0;
    else this.vx -= Math.sign(this.vx) * fric * dt;

    this.x = clamp(this.x + this.vx * dt, 18, WORLD_WIDTH - this.w - 18);
    this.y += this.vy * dt;

    const cx = this.x + this.w * 0.5;
    let supportY = this.deathFloorY;
    if (supportY === null) {
      const surfY = this.ground.getSurfaceY(cx);
      const isletY = this.bastion.getCrimsonIsletY(cx);
      supportY =
        isletY !== null && this.y + this.h <= isletY + 14 ? Math.min(surfY, isletY) : surfY;
    }
    if (this.y + this.h >= supportY && this.vy >= 0) {
      this.y = supportY - this.h;
      this.vy = 0;
      this.onGround = true;
    }

    const t = this.deathTimer;
    const targetPose: KaelPose = {
      bobY: 0,
      torsoLean: -6,
      headTilt: -16,
      secondary: -46,
      katanaAngle: 8,
      fHip: -6,
      fKnee: 16,
      bHip: 8,
      bKnee: 22,
      fShoulder: 56,
      fElbow: -12,
      bShoulder: -36,
      bElbow: -16,
    };

    if (t < 0.3) {
      const p1 = clamp(t / 0.3, 0, 1);
      const e1 = 1 - (1 - p1) * (1 - p1);
      this.deathFallAngle = -20 * e1;
      this.deathDropY = 0;
      targetPose.bobY = 22 * e1;
      targetPose.torsoLean = -16 * e1;
      targetPose.headTilt = -26 * e1;
      targetPose.secondary = -20 * e1;
      targetPose.fHip = -16 * e1;
      targetPose.fKnee = 56 * e1;
      targetPose.bHip = 12 * e1;
      targetPose.bKnee = 48 * e1;
      targetPose.fShoulder = -48 * e1;
      targetPose.fElbow = -28 * e1;
      targetPose.bShoulder = 38 * e1;
      targetPose.bElbow = -22 * e1;
    } else if (t < 0.74) {
      const p2 = clamp((t - 0.3) / 0.44, 0, 1);
      const e2 = p2 * p2;
      this.deathFallAngle = lerp(-20, -88, e2);
      this.deathDropY = lerp(0, 14, e2);
      targetPose.bobY = lerp(22, 0, p2);
      targetPose.torsoLean = lerp(-16, -6, p2);
      targetPose.headTilt = lerp(-26, -16, p2);
      targetPose.secondary = lerp(-20, -46, p2);
      targetPose.fHip = lerp(-16, -6, p2);
      targetPose.fKnee = lerp(56, 16, p2);
      targetPose.bHip = lerp(12, 8, p2);
      targetPose.bKnee = lerp(48, 22, p2);
      targetPose.fShoulder = lerp(-48, 56, p2);
      targetPose.fElbow = lerp(-28, -12, p2);
      targetPose.bShoulder = lerp(38, -36, p2);
      targetPose.bElbow = lerp(-22, -16, p2);
    } else {
      if (!this.deathImpactDone) {
        this.deathImpactDone = true;
        this.squashX = 1.1;
        this.squashY = 0.9;
        audioManager.playLand('stone', 520);
        const dir = -(this.facing || 1);
        for (let i = 0; i < 9; i++) {
          this._deathDust.push({
            x: cx + dir * (10 + i * 7.5 + (Math.random() - 0.5) * 10),
            y: this.y + this.h - 2,
            vx: dir * (18 + Math.random() * 55) + (Math.random() - 0.5) * 32,
            vy: -(24 + Math.random() * 52),
            r: 5 + Math.random() * 7,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.32,
          });
        }
      }
      const bt = t - 0.74;
      const bounce = bt < 0.24 ? Math.sin((bt / 0.24) * Math.PI) * 6.5 * (1 - bt / 0.24) : 0;
      this.deathFallAngle = -88 + bounce;
      this.deathDropY = 14 - bounce * 0.4;
    }

    const blend = Math.min(1, dt * 20);
    for (const k of POSE_KEYS) {
      this.pose[k] = lerp(this.pose[k], targetPose[k], blend);
    }

    for (let i = this._deathDust.length - 1; i >= 0; i--) {
      const d = this._deathDust[i];
      d.life += dt;
      if (d.life >= d.maxLife) {
        this._deathDust.splice(i, 1);
        continue;
      }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 85 * dt;
      d.r += 14 * dt;
    }

    if (!this.deathStayDead && this.deathTimer >= this.deathDuration) {
      const cb = this._onDeathComplete;
      this.revive();
      if (cb) cb();
    }
  }

  public drawDeathFX(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    if (!this._deathDust.length) return;
    ctx.save();
    for (let i = 0; i < this._deathDust.length; i++) {
      const d = this._deathDust[i];
      const a = (1 - d.life / d.maxLife) * 0.46;
      ctx.fillStyle = `rgba(218, 206, 198, ${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(d.x - camX, d.y - (camY || 0), d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  public drawShadow(ctx: CanvasRenderingContext2D, camX: number): void {
    const sx = this.x + this.w * 0.5 - camX;
    const sy = this.y + this.h;
    const surfY =
      this.deathFloorY !== null ? this.deathFloorY : this.ground.getSurfaceY(this.x + this.w * 0.5);
    const hFactor = clamp(1 - (surfY - sy) / 240, 0.35, 1);
    const fallRatio = this.isDead ? clamp(Math.abs(this.deathFallAngle) / 88, 0, 1) : 0;
    const shX = sx - (this.facing || 1) * 28 * fallRatio;
    const shRx = lerp(24, 54, fallRatio) * hFactor;
    ctx.fillStyle = `rgba(14, 22, 12, ${(0.42 * hFactor).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(shX, surfY + 7, shRx, 5.5 * hFactor, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  public syncSVG(camX: number, camY: number): void {
    const d = this.dom;
    const sx = this.x + this.w * 0.5 - camX;
    const sy = this.y + this.h + 7 - (camY || 0);
    let faceScale = this.facing || 1;
    let turnSkew = 0;

    if (this.turnTimer > 0) {
      const tp = this.turnTimer / 0.14;
      turnSkew = -tp * 7.5;
    }

    if (Math.abs(this.yawAngle) > 0.01) {
      const c = Math.cos(this.yawAngle);
      const s = Math.sin(this.yawAngle);
      const sign = c >= 0 ? 1 : -1;
      const volWidth = 0.72 + 0.28 * Math.abs(c);
      faceScale = (this.facing || 1) * sign * volWidth;
      turnSkew = s * 10;
    }

    const cb = this.crouchBlend || 0;
    const crouchSx = 1 + cb * 0.06;
    const crouchSy = 1 - cb * 0.14;
    const q2 = (v: number): number => Math.round(v * 2) * 0.5;
    const skewTf = Math.abs(turnSkew) > 0.25 ? ` skewX(${q2(turnSkew)})` : '';
    this._setTf(
      'rig',
      d.rig,
      `translate(${q2(sx)}, ${q2(sy)}) scale(${(faceScale * this.squashX * crouchSx).toFixed(3)}, ${(this.squashY * crouchSy).toFixed(3)})${skewTf}`,
    );

    const p = this.pose;
    const rawLean = p.torsoLean;
    const uprightLean = rawLean > 0 ? Math.min(14, rawLean * 0.48) : Math.max(-15, rawLean * 0.62);
    const combatLean = clamp(rawLean, -26, 30);
    const baseLean = this.isSwimming
      ? clamp(rawLean, -18, 66)
      : this.isAttacking
        ? combatLean
        : uprightLean;
    const lean = q2(lerp(baseLean, rawLean, cb));
    const spinTf = Math.abs(this.spinAngle) > 0.5 ? ` rotate(${Math.round(this.spinAngle)}, 0, -162)` : '';
    const swimTf = Math.abs(this.swimBodyRot) > 0.3 ? ` rotate(${q2(this.swimBodyRot)}, 0, -188)` : '';
    const deathTf = Math.abs(this.deathFallAngle) > 0.2 ? ` rotate(${q2(this.deathFallAngle)}, 0, -24)` : '';
    this._setTf('body', d.body, `translate(0, ${q2(p.bobY + (this.deathDropY || 0))})${spinTf}${swimTf}${deathTf}`);
    this._setTf('torso', d.torso, `rotate(${lean}, 0, -145)`);
    this._setTf('coatSkirt', d.coatSkirt, `rotate(${q2(lean * 0.25)}, 0, -145)`);

    const rad = (lean * Math.PI) / 180;
    const cT = Math.cos(rad);
    const sT = Math.sin(rad);
    const torsoDx = (jx: number, jy: number): number => q2(jx * (cT - 1) - (jy + 145) * sT);
    const torsoDy = (jx: number, jy: number): number => q2(jx * sT + (jy + 145) * (cT - 1));
    const crouchDrop = cb > 0.01 ? q2(cb * 14) : 0;

    this._setTf(
      'scarf',
      d.scarf,
      crouchDrop ? `translate(0, ${crouchDrop}) rotate(${lean}, 0, -145)` : `rotate(${lean}, 0, -145)`,
    );

    const talkNod = this.isTalking && !this.isDead ? Math.sin(this.animTime * 8.2) * 2.2 : 0;
    const hDx = torsoDx(2, -235);
    const hDy = q2(torsoDy(2, -235) + crouchDrop);
    this._setTf('head', d.head, `translate(${hDx}, ${hDy}) rotate(${q2(p.headTilt + talkNod)}, 2, -235)`);
    this._setTf('sec', d.secondary, `rotate(${q2(p.secondary)}, -22, -230)`);
    this._setTf('kat', d.katana, `rotate(${lean}, 0, -145) rotate(${q2(p.katanaAngle)}, -26, -134)`);
    this._setTf('fHip', d.fHip, `rotate(${q2(p.fHip)}, -16, -114)`);
    this._setTf('fKnee', d.fKnee, `rotate(${q2(p.fKnee)}, -17, -52)`);
    this._setTf('bHip', d.bHip, `rotate(${q2(p.bHip)}, 14, -114)`);
    this._setTf('bKnee', d.bKnee, `rotate(${q2(p.bKnee)}, 15, -52)`);

    const fShDx = torsoDx(-26, -212);
    const fShDy = q2(torsoDy(-26, -212) + crouchDrop * 0.7);
    this._setTf('fSh', d.fSh, `translate(${fShDx}, ${fShDy}) rotate(${q2(p.fShoulder)}, -26, -212)`);
    this._setTf('fEl', d.fEl, `rotate(${q2(p.fElbow)}, -32, -158)`);

    const bShDx = torsoDx(18, -212);
    const bShDy = q2(torsoDy(18, -212) + crouchDrop * 0.7);
    this._setTf('bSh', d.bSh, `translate(${bShDx}, ${bShDy}) rotate(${q2(p.bShoulder)}, 18, -212)`);
    this._setTf('bEl', d.bEl, `rotate(${q2(p.bElbow)}, 26, -158)`);
    this._setTf('swordR', d.swordR, `translate(-33, -104) rotate(${q2(this.swordAngleF ?? 12)})`);
    this._setTf('swordL', d.swordL, `translate(28, -104) rotate(${q2(this.swordAngleB ?? 14)})`);

    const angry = this.isDead ? 0 : this.angryBlend || 0;
    const eyeScale = this.isDead ? 0.04 : this.blink.eyeScaleY * (1 - angry * 0.24);
    const eyeTf = `translate(0, -266.5) scale(1, ${eyeScale.toFixed(2)}) translate(0, 266.5)`;
    this._setTf('eyeL', d.eyeL, eyeTf);
    this._setTf('eyeR', d.eyeR, eyeTf);

    this._setTf(
      'browL',
      d.browL,
      angry > 0.02
        ? `translate(0, ${(angry * 3.4).toFixed(1)}) rotate(${(angry * 22).toFixed(1)}, 12.5, -276)`
        : '',
    );
    this._setTf(
      'browR',
      d.browR,
      angry > 0.02
        ? `translate(0, ${(angry * 3.2).toFixed(1)}) rotate(${(-angry * 18).toFixed(1)}, 36.6, -276)`
        : '',
    );

    const showAngryMouth = angry > 0.38;
    const talkWave = this.isTalking && !this.isDead
      ? 0.52 + 0.48 * Math.sin(this.animTime * 22) * Math.cos(this.animTime * 7.6)
      : 0;
    const showTalkMouth = !!(this.isTalking && !this.isDead && d.mouthTalk && talkWave > 0.30);

    if (showTalkMouth && d.mouthTalk) {
      if (d.mouthCalm) d.mouthCalm.style.display = 'none';
      if (d.mouthAngry) d.mouthAngry.style.display = 'none';
      d.mouthTalk.style.display = 'inline';
      const syMouth = (0.48 + talkWave * 0.72).toFixed(2);
      this._setTf('mouthTalk', d.mouthTalk, `translate(0, -246.0) scale(1, ${syMouth}) translate(0, 246.0)`);
      this._angryMouth = undefined;
    } else {
      if (d.mouthTalk && d.mouthTalk.style.display !== 'none') {
        d.mouthTalk.style.display = 'none';
      }
      if (d.mouthCalm && this._angryMouth !== showAngryMouth) {
        this._angryMouth = showAngryMouth;
        d.mouthCalm.style.display = showAngryMouth ? 'none' : 'inline';
        if (d.mouthAngry) d.mouthAngry.style.display = showAngryMouth ? 'inline' : 'none';
      }
    }
  }
}
