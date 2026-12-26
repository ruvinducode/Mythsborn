import { audioManager } from '@core/AudioManager';
import type { GpuWaterRenderer } from '@graphics/GpuWaterRenderer';
import { ShadowMasterCharacter } from '@story/ShadowMasterCharacter';
import {
  COMMANDER_VOICE_DIR,
  COMMANDER_VOICES,
  CutsceneVoicePlayer,
  KAEL_VOICE_DIR,
  KAEL_VOICES,
  MIRA_VOICE_DIR,
  MIRA_VOICES,
  STRANGER_VOICE_DIR,
  STRANGER_VOICES,
} from '@ui/cutsceneVoice';
import type { SakuraForestAtmosphereInstance } from '@/types/globals';

export interface ChapterOneStats {
  hullPct: number;
  logsSlashed: number;
  rocksDodged: number;
  ninjasDefeated: number;
}

export interface FinaleCastSyncParams {
  shot: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  u: number;
  t: number;
  dt: number;
  panX: number;
  lightningFlash: number;
  postFxCtx: CanvasRenderingContext2D;
  voiceSpeaking?: boolean | null;
}

export interface ChapterOneFinaleOptions {
  onStart?: () => void;
  onRenderFrame?: (elapsed: number, dt: number, inEndCard: boolean) => void;
  onSyncRealCast?: (params: FinaleCastSyncParams) => void;
  onEnd?: () => void;
  onReplayVoyage?: () => void;
  onContinueExplore?: () => void;
}

interface FinaleBeat {
  readonly id: number;
  readonly start: number;
  readonly end: number;
  readonly speaker: string;
  readonly accent: string;
  readonly subtitle: string;
}

const FINALE_DURATION = 44.6;

const FINALE_BEATS: readonly FinaleBeat[] = [
  {
    id: 0,
    start: 0.0,
    end: 5.8,
    speaker: 'MIRA',
    accent: '#ffb2d6',
    subtitle: '"We finally made it home, Kael... The Chaos Cave Key is safe at last."',
  },
  {
    id: 1,
    start: 5.8,
    end: 11.2,
    speaker: 'KAEL',
    accent: '#88f2ff',
    subtitle: '"Wait — the Key...! It\'s burning! Why is it glowing now?!"',
  },
  {
    id: 2,
    start: 11.2,
    end: 17.0,
    speaker: 'MIRA',
    accent: '#ffb2d6',
    subtitle: '"Kael! Look at the sky — the light is calling out to the Forbidden Mountain!"',
  },
  {
    id: 3,
    start: 17.0,
    end: 23.2,
    speaker: 'KAEL',
    accent: '#88f2ff',
    subtitle: '"Something far older... and far worse than Kurogane... just woke up."',
  },
  {
    id: 4,
    start: 23.2,
    end: 26.4,
    speaker: '',
    accent: '#ffd87e',
    subtitle: '',
  },
  {
    id: 5,
    start: 26.4,
    end: 32.3,
    speaker: 'COMMANDER KUROGANE (INJURED)',
    accent: '#ff6e7e',
    subtitle: '"Forgive me, Master... the boy took the Key... I could not stop him..."',
  },
  {
    id: 6,
    start: 32.3,
    end: 39.4,
    speaker: '???  (SHADOW MASTER)',
    accent: '#d682ff',
    subtitle: '"Good. The seal is already broken... Let the boy bring the Key straight into the Chaos Cave."',
  },
  {
    id: 7,
    start: 39.4,
    end: FINALE_DURATION,
    speaker: '',
    accent: '#ffd87e',
    subtitle: '',
  },
];

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / Math.max(0.0001, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

// =============================================================================
// PROCEDURAL THEATRICAL ANIME SCORE (Koto, Key Resonance, Seismic Rumble, Rain)
// =============================================================================
class FinaleScoreAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private rainNode: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private nodes: AudioNode[] = [];
  private disposed = false;

  public start(): void {
    if (audioManager.isMuted()) return;
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;
      const master = ctx.createGain();
      master.gain.value = 0.56;
      master.connect(ctx.destination);
      this.master = master;

      const len = Math.floor(ctx.sampleRate * 3.0);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;

      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    } catch {
      // Silent fallback
    }
  }

  public playKotoArpeggio(): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime;
    const notes = [293.66, 329.63, 440.0, 587.33, 659.25, 880.0];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.master) return;
      const t = now + idx * 0.42;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.85);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 1.9);
      this.nodes.push(osc);
    });
  }

  public playKeyAwakening(): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime;
    for (const [f0, f1, type, vol] of [
      [110, 146.8, 'sine', 0.34],
      [440, 880, 'sine', 0.14],
      [659.25, 1318.5, 'triangle', 0.11],
    ] as const) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + 4.8);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + 1.1);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 5.1);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 5.2);
      this.nodes.push(osc);
    }
  }

  public playSkyBeamBurst(): void {
    if (this.disposed || !this.ctx || !this.master || !this.noiseBuf || audioManager.isMuted()) return;
    const now = this.ctx.currentTime;
    this.playTaiko(0, 0.52, 68);
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(320, now);
    bp.frequency.exponentialRampToValueAtTime(1950, now + 1.2);
    bp.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 2.7);
    this.nodes.push(src);
  }

  public playCaveAwakenRumble(): void {
    if (this.disposed || !this.ctx || !this.master || !this.noiseBuf || audioManager.isMuted()) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(48, now);
    sub.frequency.exponentialRampToValueAtTime(29, now + 4.4);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 125;
    sg.gain.setValueAtTime(0.0001, now);
    sg.gain.linearRampToValueAtTime(0.42, now + 0.4);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);
    sub.connect(lp);
    lp.connect(sg);
    sg.connect(this.master);
    sub.start(now);
    sub.stop(now + 4.9);
    this.nodes.push(sub);
    this.playTaiko(0.05, 0.62, 56);
    this.playTaiko(1.6, 0.55, 48);
  }

  public playTempleGong(): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime;
    for (const [freq, vol, dur] of [
      [98, 0.42, 3.2],
      [147, 0.24, 2.7],
      [233, 0.14, 2.1],
      [392, 0.08, 1.5],
    ] as const) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + dur + 0.1);
      this.nodes.push(osc);
    }
  }

  public startRainStinger(): void {
    if (this.disposed || !this.ctx || !this.master || !this.noiseBuf || audioManager.isMuted()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 1450;
    hp.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.8);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.master);
    src.start(now);
    this.rainNode = src;
    this.rainGain = g;
    this.nodes.push(src);

    const drone = this.ctx.createOscillator();
    const dg = this.ctx.createGain();
    drone.type = 'triangle';
    drone.frequency.setValueAtTime(55, now);
    dg.gain.setValueAtTime(0.0001, now);
    dg.gain.linearRampToValueAtTime(0.20, now + 1.6);
    dg.gain.exponentialRampToValueAtTime(0.0001, now + 12.9);
    drone.connect(dg);
    dg.connect(this.master);
    drone.start(now);
    drone.stop(now + 13.0);
    this.nodes.push(drone);
  }

  public playThunderCrack(): void {
    if (this.disposed || !this.ctx || !this.master || !this.noiseBuf || audioManager.isMuted()) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + 1.8);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.45, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 2.3);
    this.nodes.push(src);
    this.playTaiko(0, 0.56, 52);
  }

  public playToBeContinuedStinger(): void {
    if (this.disposed || !this.ctx || !this.master || !this.noiseBuf || audioManager.isMuted()) return;
    const now = this.ctx.currentTime;
    // Smoothly fade out storm rain right as the final cliffhanger slash hits!
    if (this.rainGain) {
      try {
        this.rainGain.gain.cancelScheduledValues(now);
        this.rainGain.gain.setValueAtTime(Math.max(0.0001, this.rainGain.gain.value), now);
        this.rainGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
      } catch {
        // ignore audio scheduling edge cases
      }
    }
    // Crisp metallic katana light-slash shimmer at +0.35s
    const slashTime = now + 0.36;
    const slashSrc = this.ctx.createBufferSource();
    slashSrc.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2800, slashTime);
    bp.frequency.exponentialRampToValueAtTime(6400, slashTime + 0.22);
    bp.Q.value = 3.2;
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.0001, slashTime);
    sg.gain.linearRampToValueAtTime(0.32, slashTime + 0.03);
    sg.gain.exponentialRampToValueAtTime(0.0001, slashTime + 0.42);
    slashSrc.connect(bp);
    bp.connect(sg);
    sg.connect(this.master);
    slashSrc.start(slashTime);
    slashSrc.stop(slashTime + 0.45);
    this.nodes.push(slashSrc);

    // Deep iconic Anime Cliffhanger Taiko + Temple Bell Chord Swell!
    this.playTaiko(0.42, 0.64, 58);
    for (const [freq, vol, dur] of [
      [82.41, 0.34, 4.4],
      [123.47, 0.22, 4.0],
      [196.0, 0.14, 3.6],
      [329.63, 0.09, 3.0],
      [659.25, 0.05, 2.2],
    ] as const) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = freq < 150 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, slashTime + 0.05);
      g.gain.setValueAtTime(0.0001, slashTime + 0.05);
      g.gain.linearRampToValueAtTime(vol, slashTime + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, slashTime + 0.05 + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(slashTime + 0.05);
      osc.stop(slashTime + 0.15 + dur);
      this.nodes.push(osc);
    }
  }

  public playTaiko(delay = 0, vol = 0.52, pitch = 72): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch * 1.6, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.55, now + 0.42);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.7);
    this.nodes.push(osc);
  }

  public stop(): void {
    this.disposed = true;
    try {
      if (this.rainGain && this.ctx) {
        this.rainGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
      }
      if (this.rainNode) {
        try {
          this.rainNode.stop();
        } catch {
          // ignore
        }
      }
      for (const n of this.nodes) {
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
      this.nodes = [];
      if (this.ctx) {
        void this.ctx.close().catch(() => {});
        this.ctx = null;
      }
    } catch {
      // ignore
    }
  }
}

// =============================================================================
// SHARED ULTRA-REALISTIC STUDIO ENVIRONMENT PAINTERS (Pre-Baked ONCE -> 60 FPS!)
// =============================================================================
function makeRng(seedStart: number): () => number {
  let s = seedStart;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function paintDetailedCedar(
  g: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  h: number,
  w: number,
  bodyCol: string,
  rimCol: string,
  lean: number,
): void {
  const tiers = Math.max(6, Math.round(h / 4.2));
  g.save();
  g.translate(x, baseY);
  g.rotate(lean);
  g.strokeStyle = bodyCol;
  g.lineWidth = Math.max(1.2, w * 0.12);
  g.beginPath();
  g.moveTo(0, 2);
  g.lineTo(0, -h * 0.94);
  g.stroke();

  g.fillStyle = bodyCol;
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1);
    const ty = -h * (0.14 + u * 0.84);
    const span = w * (1 - u * 0.84) * (0.86 + Math.sin(i * 2.3) * 0.14);
    const droop = span * 0.34;
    g.beginPath();
    g.moveTo(0, ty - 3.6);
    g.quadraticCurveTo(span * 0.52, ty + droop * 0.25, span, ty + droop);
    g.quadraticCurveTo(span * 0.36, ty + droop * 0.72, 0, ty + 2.4);
    g.quadraticCurveTo(-span * 0.36, ty + droop * 0.72, -span, ty + droop);
    g.quadraticCurveTo(-span * 0.52, ty + droop * 0.25, 0, ty - 3.6);
    g.closePath();
    g.fill();
    if (u > 0.28) {
      g.strokeStyle = rimCol;
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(0, ty - 3.2);
      g.quadraticCurveTo(span * 0.48, ty + droop * 0.22, span * 0.86, ty + droop * 0.78);
      g.stroke();
    }
  }
  g.restore();
}

function paintAncientPine(
  g: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  sc: number,
  dir: number,
  bodyCol: string,
  rimCol: string,
): void {
  g.save();
  g.translate(x, baseY);
  g.scale(dir * sc, sc);
  g.strokeStyle = bodyCol;
  g.lineWidth = 3.8;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, 4);
  g.bezierCurveTo(-4, -14, 10, -28, 3, -48);
  g.stroke();
  for (const [bx, by, len, padW] of [
    [2, -20, -26, 17],
    [5, -30, 28, 19],
    [4, -40, -20, 15],
    [3, -49, 14, 15],
  ] as const) {
    g.strokeStyle = bodyCol;
    g.lineWidth = 2.1;
    g.beginPath();
    g.moveTo(bx, by);
    g.quadraticCurveTo(bx + len * 0.5, by - 2.5, bx + len, by + 2);
    g.stroke();
    const px = bx + len * 0.88;
    const py = by + 1;
    g.fillStyle = bodyCol;
    g.beginPath();
    g.moveTo(px - padW, py + 2);
    g.quadraticCurveTo(px - padW * 0.5, py - 7.5, px, py - 6.8);
    g.quadraticCurveTo(px + padW * 0.5, py - 7.8, px + padW, py + 2);
    g.quadraticCurveTo(px, py + 5.2, px - padW, py + 2);
    g.closePath();
    g.fill();
    g.strokeStyle = rimCol;
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(px - padW * 0.7, py - 2.5);
    g.quadraticCurveTo(px, py - 7.2, px + padW * 0.78, py - 2.0);
    g.stroke();
  }
  g.restore();
}

function paintFacetedAlpinePeak(
  g: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  halfW: number,
  h: number,
  crag: number,
  snowLine: number,
  litColTop: string,
  litColBot: string,
  shadColTop: string,
  shadColBot: string,
): void {
  const lx = cx - halfW;
  const rx = cx + halfW;
  const steps = 22;
  const leftPts: Array<[number, number]> = [];
  const rightPts: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const curve = Math.pow(u, 1.22);
    const jagL =
      u > 0.05 && u < 0.96
        ? (Math.sin(u * 23 + cx * 0.03) * 0.65 + Math.cos(u * 47 + cx * 0.07) * 0.35) * h * crag * 0.24
        : 0;
    const jagR =
      u > 0.05 && u < 0.96
        ? (Math.cos(u * 27 + cx * 0.05) * 0.65 + Math.sin(u * 53 + cx * 0.04) * 0.35) * h * crag * 0.22
        : 0;
    leftPts.push([lerp(lx, cx, u), baseY - curve * h + jagL]);
    rightPts.push([lerp(rx, cx, u), baseY - curve * h + jagR]);
  }
  const trace = (): void => {
    g.beginPath();
    g.moveTo(lx, baseY);
    for (const [x, y] of leftPts) g.lineTo(x, y);
    for (let i = rightPts.length - 1; i >= 0; i--) g.lineTo(rightPts[i][0], rightPts[i][1]);
    g.lineTo(rx, baseY);
    g.closePath();
  };
  const topY = baseY - h;
  const bg = g.createLinearGradient(cx, topY, cx, baseY);
  bg.addColorStop(0, shadColTop);
  bg.addColorStop(1, shadColBot);
  trace();
  g.fillStyle = bg;
  g.fill();

  g.save();
  trace();
  g.clip();

  // Primary jagged spine ridge dividing shadow face from lit eastern face
  const spinePts: Array<[number, number]> = [];
  for (let i = 0; i <= 10; i++) {
    const f = i / 10;
    const sx = cx + Math.sin(f * 8.4 + cx * 0.02) * halfW * 0.14 * f + f * halfW * 0.08;
    spinePts.push([sx, topY + f * (h + 10)]);
  }
  const lg = g.createLinearGradient(cx, topY, rx, baseY);
  lg.addColorStop(0, litColTop);
  lg.addColorStop(1, litColBot);
  g.fillStyle = lg;
  g.beginPath();
  g.moveTo(cx, topY - 4);
  for (const [sx, sy] of spinePts) g.lineTo(sx, sy);
  g.lineTo(rx + 20, baseY + 10);
  g.lineTo(rx + 20, topY - 4);
  g.closePath();
  g.fill();

  // Secondary craggy buttress spurs & shadowed erosion couloirs on both slopes!
  for (let b = 0; b < 5; b++) {
    const f = 0.18 + b * 0.16;
    const sy = topY + f * h;
    const spX = cx + Math.sin(f * 8.4 + cx * 0.02) * halfW * 0.12;
    // Left-slope sunlit sub-ridge
    g.fillStyle = 'rgba(255, 255, 255, 0.07)';
    g.beginPath();
    g.moveTo(spX, sy);
    g.lineTo(spX - halfW * (0.28 + b * 0.08), sy + h * 0.26);
    g.lineTo(spX - halfW * (0.12 + b * 0.06), sy + h * 0.30);
    g.closePath();
    g.fill();
    // Right-slope shadowed gully couloir
    g.fillStyle = 'rgba(4, 8, 22, 0.24)';
    g.beginPath();
    g.moveTo(spX + 4, sy + 6);
    g.lineTo(spX + halfW * (0.22 + b * 0.08), sy + h * 0.28);
    g.lineTo(spX + halfW * (0.34 + b * 0.08), sy + h * 0.22);
    g.closePath();
    g.fill();
  }

  // Organic serrated glacial snow cap + diagonal snow couloir ribbons!
  if (snowLine > 0.05) {
    const snowH = h * snowLine;
    const sg = g.createLinearGradient(cx, topY, cx, topY + snowH);
    sg.addColorStop(0, 'rgba(250, 252, 255, 0.94)');
    sg.addColorStop(0.58, 'rgba(196, 220, 250, 0.68)');
    sg.addColorStop(1, 'rgba(130, 168, 218, 0)');
    g.fillStyle = sg;
    g.beginPath();
    g.moveTo(cx - halfW * 0.68, topY - 8);
    g.lineTo(cx + halfW * 0.68, topY - 8);
    for (let s = 18; s >= 0; s--) {
      const f = s / 18;
      const sx = lerp(cx - halfW * 0.65, cx + halfW * 0.65, f);
      const tongue =
        (Math.sin(f * Math.PI * 7 + cx * 0.04) * 0.6 + Math.cos(f * Math.PI * 13) * 0.4) * snowH * 0.28;
      g.lineTo(sx, topY + snowH * 0.72 + tongue);
    }
    g.closePath();
    g.fill();
    // Cool indigo snow shadow on western side of summit ridge
    g.fillStyle = 'rgba(28, 46, 92, 0.34)';
    g.beginPath();
    g.moveTo(cx - halfW * 0.7, topY - 8);
    g.lineTo(cx, topY - 8);
    for (const [sx, sy] of spinePts) g.lineTo(sx, sy);
    g.lineTo(cx - halfW * 0.7, baseY);
    g.closePath();
    g.fill();
  }

  // Crisp eastern skyline catchlight rim
  g.strokeStyle = 'rgba(255, 232, 238, 0.22)';
  g.lineWidth = 1.6;
  g.beginPath();
  for (let i = 0; i < rightPts.length; i++) {
    if (i === 0) g.moveTo(rightPts[i][0], rightPts[i][1]);
    else g.lineTo(rightPts[i][0], rightPts[i][1]);
  }
  g.stroke();
  g.restore();
}

function paintVolumetricCumulus(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  span: number,
  thick: number,
  shadowCol: string,
  midCol: string,
  rimCol: string,
  rng: () => number,
): void {
  const puffs = 14;
  const pts: Array<{ x: number; y: number; r: number }> = [];
  for (let i = 0; i < puffs; i++) {
    const f = (i / (puffs - 1)) * 2 - 1;
    const bell = Math.max(0.22, 1 - f * f * 0.88);
    pts.push({
      x: cx + f * span * 0.48 + (rng() - 0.5) * 18,
      y: cy - bell * thick * 0.55 + (rng() - 0.5) * 8,
      r: bell * thick * (0.95 + rng() * 0.55),
    });
  }
  // Pass 1: Soft rim-lit upper crest glow
  for (const p of pts) {
    const rg = g.createRadialGradient(p.x, p.y - p.r * 0.35, p.r * 0.1, p.x, p.y, p.r * 1.9);
    rg.addColorStop(0.0, rimCol);
    rg.addColorStop(0.55, midCol);
    rg.addColorStop(1.0, 'rgba(18, 26, 52, 0)');
    g.save();
    g.translate(p.x, p.y);
    g.scale(1.85, 0.72);
    g.fillStyle = rg;
    g.beginPath();
    g.arc(0, 0, p.r * 1.9, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  // Pass 2: Sculpted dark cloud underbelly flattening along the condensation base
  for (const p of pts) {
    const sg = g.createRadialGradient(p.x, p.y + p.r * 0.45, p.r * 0.1, p.x, p.y + p.r * 0.35, p.r * 1.6);
    sg.addColorStop(0.0, shadowCol);
    sg.addColorStop(0.75, 'rgba(16, 20, 44, 0)');
    g.save();
    g.translate(p.x, p.y + p.r * 0.36);
    g.scale(2.1, 0.52);
    g.fillStyle = sg;
    g.beginPath();
    g.arc(0, 0, p.r * 1.6, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

function paintSculptedBasaltBoulder(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rng: () => number,
  wetRimCol: string,
  mossy: boolean,
): void {
  const verts: Array<[number, number]> = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rad = 0.78 + rng() * 0.34;
    verts.push([cx + Math.cos(a) * rx * rad, cy + Math.sin(a) * ry * rad]);
  }
  const trace = (): void => {
    g.beginPath();
    verts.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    g.closePath();
  };
  // Base dark basalt rock gradient
  const bg = g.createLinearGradient(cx, cy - ry, cx, cy + ry);
  bg.addColorStop(0.0, '#323f58');
  bg.addColorStop(0.45, '#1c2538');
  bg.addColorStop(1.0, '#0a0f1c');
  trace();
  g.fillStyle = bg;
  g.fill();

  g.save();
  trace();
  g.clip();
  // Chiseled upper-left lit plane
  g.fillStyle = 'rgba(148, 178, 224, 0.16)';
  g.beginPath();
  g.moveTo(cx - rx * 1.1, cy - ry * 1.1);
  g.lineTo(cx + rx * 0.55, cy - ry * 0.75);
  g.lineTo(cx + rx * 0.08, cy + ry * 0.05);
  g.lineTo(cx - rx * 0.9, cy + ry * 0.25);
  g.closePath();
  g.fill();
  // Deep shadow cleavage facet on lower right
  g.fillStyle = 'rgba(4, 7, 15, 0.58)';
  g.beginPath();
  g.moveTo(cx + rx * 0.05, cy - ry * 0.05);
  g.lineTo(cx + rx * 1.2, cy - ry * 0.35);
  g.lineTo(cx + rx * 1.2, cy + ry * 1.2);
  g.lineTo(cx - rx * 0.45, cy + ry * 1.2);
  g.closePath();
  g.fill();
  // Hairline rock fracture cracks
  g.strokeStyle = 'rgba(5, 8, 16, 0.65)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(cx - rx * 0.35, cy - ry * 0.4);
  g.lineTo(cx + rx * 0.05, cy + ry * 0.04);
  g.lineTo(cx + rx * 0.42, cy + ry * 0.32);
  g.stroke();
  // Emerald wet moss cushions clinging to upper pockets
  if (mossy) {
    g.fillStyle = 'rgba(34, 76, 62, 0.56)';
    for (let m = 0; m < 3; m++) {
      g.beginPath();
      g.ellipse(
        cx - rx * 0.35 + m * rx * 0.32,
        cy - ry * 0.52 + (m % 2) * ry * 0.14,
        rx * 0.28,
        ry * 0.16,
        -0.18 + m * 0.15,
        0,
        Math.PI * 2,
      );
      g.fill();
    }
  }
  g.restore();

  // Crisp silhouette & glistening wet specular rim along upper crown
  trace();
  g.strokeStyle = '#070b14';
  g.lineWidth = 1.8;
  g.stroke();
  g.strokeStyle = wetRimCol;
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(verts[5][0], verts[5][1]);
  g.lineTo(verts[6][0], verts[6][1]);
  g.lineTo(verts[7][0], verts[7][1]);
  g.lineTo(verts[8][0], verts[8][1]);
  g.stroke();
}

function paintStoneToroLantern(
  g: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  sc: number,
  tilt: number,
  flameCol: string | null,
): void {
  g.save();
  g.translate(x, baseY);
  g.rotate(tilt);
  g.scale(sc, sc);
  const stG = g.createLinearGradient(-18, -76, 18, 0);
  stG.addColorStop(0, '#5a667c');
  stG.addColorStop(0.5, '#354054');
  stG.addColorStop(1, '#1b2232');
  g.fillStyle = stG;
  g.strokeStyle = '#0c101a';
  g.lineWidth = 1.6;
  // Stepped stone plinth + shaft
  g.fillRect(-16, -8, 32, 10);
  g.strokeRect(-16, -8, 32, 10);
  g.fillRect(-7, -38, 14, 30);
  g.strokeRect(-7, -38, 14, 30);
  // Lotus platform shelf
  g.beginPath();
  g.moveTo(-15, -38);
  g.lineTo(15, -38);
  g.lineTo(19, -45);
  g.lineTo(-19, -45);
  g.closePath();
  g.fill();
  g.stroke();
  // Firebox chamber (lit or dark weathered)
  g.fillStyle = flameCol ?? '#0d1320';
  g.fillRect(-10, -61, 20, 16);
  g.fillStyle = stG;
  g.fillRect(-13, -61, 4, 16);
  g.fillRect(9, -61, 4, 16);
  g.strokeRect(-13, -61, 26, 16);
  // Flared pagoda roof cap (kasa) & lotus jewel finial (hoju)
  g.beginPath();
  g.moveTo(-24, -60);
  g.quadraticCurveTo(-10, -72, 0, -76);
  g.quadraticCurveTo(10, -72, 24, -60);
  g.closePath();
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(0, -79, 4, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // Moss cap on top of stone roof
  g.fillStyle = 'rgba(42, 86, 66, 0.58)';
  g.beginPath();
  g.ellipse(-6, -68, 9, 3.2, -0.35, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

// =============================================================================
// FAST ALLOCATION-FREE PROCEDURAL NOISE & 3D NORMAL-MAPPED PBR WET ROCK ENGINE
// (Pre-baked ONCE onto offscreen ImageData -> photorealistic rock & storm sky at 60 FPS!)
// =============================================================================
function hash2i(ix: number, iy: number): number {
  let n = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function valNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2i(ix, iy);
  const b = hash2i(ix + 1, iy);
  const c = hash2i(ix, iy + 1);
  const d = hash2i(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm4(x: number, y: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    sum += valNoise2D(x * freq, y * freq) * amp;
    freq *= 2.04;
    amp *= 0.5;
  }
  return sum;
}

function ridgedRock(x: number, y: number): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    const n = valNoise2D(x * freq, y * freq);
    const r = 1 - Math.abs(n * 2 - 1);
    sum += r * r * amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum;
}

/** Returns smooth dome height & crevice mask for organic interlocking stones/pebbles (0..1) */
function voronoiStone(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const cx = ix + ox;
      const cy = iy + oy;
      const px = cx + 0.14 + hash2i(cx, cy) * 0.72;
      const py = cy + 0.14 + hash2i(cx + 97, cy + 43) * 0.72;
      const dx = x - px;
      const dy = y - py;
      const d = dx * dx + dy * dy;
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  const edge = Math.sqrt(d2) - Math.sqrt(d1);
  // Smooth rounded stone dome that drops cleanly into dark recessed pebble crevices!
  return clamp(edge * 2.1, 0, 1);
}

/**
 * ============================================================================
 * MYTHSBORN — ULTRA-REALISTIC CHAPTER 1 FINALE CUTSCENE (WITH LIVE GPU WATER!)
 * ============================================================================
 * Renders directly onto the real engine's #world-canvas + #gpu-water-canvas +
 * #foreground-canvas so our PixiJS v8 WebGL Ultra-Realistic GPU Water reflects
 * the Pre-Dawn Sakura Village Harbor, real Studio Sakura Trees, Sky Beam &
 * Stormy Midnight Riverbank LIVE at locked 60 FPS!
 */
export class ChapterOneFinaleCutscene {
  private readonly opts: ChapterOneFinaleOptions;
  private overlay: HTMLDivElement | null = null;
  private subBox: HTMLDivElement | null = null;
  private subSpeaker: HTMLDivElement | null = null;
  private subText: HTMLDivElement | null = null;
  private skipBtn: HTMLButtonElement | null = null;
  private endCard: HTMLDivElement | null = null;
  private postFxCanvas: HTMLCanvasElement | null = null;
  private postFxCtx: CanvasRenderingContext2D | null = null;

  private readonly shadowMaster = new ShadowMasterCharacter();
  private lastDt = 1 / 60;

  private active = false;
  private inEndCard = false;
  private elapsed = 0;
  private lastTs = 0;
  private rafId = 0;
  private lastBeatId = -1;
  private audio: FinaleScoreAudio | null = null;
  private voices: CutsceneVoicePlayer | null = null;
  private stats: ChapterOneStats = { hullPct: 100, logsSlashed: 0, rocksDodged: 0, ninjasDefeated: 0 };
  private thunderPlayed = false;

  // Pre-baked ultra-detailed 1280x720 Studio Matte-Painted Environments (baked ONCE -> 60 FPS!)
  private envBaked = false;
  private harborDawnBg: HTMLCanvasElement | null = null;
  private harborPierFg: HTMLCanvasElement | null = null;
  private harborSkyBeamBg: HTMLCanvasElement | null = null;
  private harborSkyBeamPierFg: HTMLCanvasElement | null = null;
  private macroBokehBg: HTMLCanvasElement | null = null;
  private chaosMountainBg: HTMLCanvasElement | null = null;
  private stormRiverbankBg: HTMLCanvasElement | null = null;
  private stormRiverbankFg: HTMLCanvasElement | null = null;
  private glowAmber: HTMLCanvasElement | null = null;
  private glowViolet: HTMLCanvasElement | null = null;

  private readonly petals: Array<{ x: number; y: number; vx: number; vy: number; r: number; rot: number; ph: number }> = [];
  private readonly raindrops: Array<{ x: number; y: number; len: number; spd: number; depth: number }> = [];
  private readonly rainSplashes: Array<{ x: number; y: number; r: number; life: number; maxLife: number }> = [];
  private readonly floatingShards: Array<{ x: number; y: number; sz: number; spd: number; rot: number; ph: number }> = [];

  constructor(opts: ChapterOneFinaleOptions = {}) {
    this.opts = opts;
    const rng = makeRng(2026);
    for (let i = 0; i < 48; i++) {
      this.petals.push({
        x: rng() * 1280,
        y: rng() * 720,
        vx: -28 - rng() * 44,
        vy: 15 + rng() * 26,
        r: 3.2 + rng() * 4.2,
        rot: rng() * Math.PI * 2,
        ph: rng() * Math.PI * 2,
      });
    }
    for (let i = 0; i < 165; i++) {
      const depth = i < 55 ? 0 : i < 120 ? 1 : 2;
      this.raindrops.push({
        x: rng() * 1420,
        y: rng() * 720,
        len: depth === 0 ? 12 + rng() * 10 : depth === 1 ? 20 + rng() * 16 : 32 + rng() * 20,
        spd: depth === 0 ? 520 + rng() * 160 : depth === 1 ? 760 + rng() * 220 : 1020 + rng() * 280,
        depth,
      });
    }
    for (let i = 0; i < 28; i++) {
      this.floatingShards.push({
        x: 240 + rng() * 800,
        y: 160 + rng() * 480,
        sz: 4 + rng() * 11,
        spd: 14 + rng() * 34,
        rot: rng() * Math.PI * 2,
        ph: rng() * Math.PI * 2,
      });
    }
  }

  public mount(): void {
    if (typeof document === 'undefined' || this.overlay) return;

    // Transparent HUD overlay (sits ABOVE #foreground-canvas so real GPU Water & matte art shine cleanly!)
    const ov = document.createElement('div');
    ov.id = 'chapter1-finale-overlay';
    ov.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:520',
      'display:none',
      'pointer-events:none',
      'overflow:hidden',
      'user-select:none',
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif',
    ].join(';');

    const subBox = document.createElement('div');
    subBox.style.cssText = [
      'position:absolute',
      'left:50%',
      'bottom:46px',
      'transform:translateX(-50%)',
      'max-width:min(820px, 88vw)',
      'padding:14px 28px',
      'border-radius:16px',
      'background:rgba(7, 11, 22, 0.84)',
      'backdrop-filter:blur(8px)',
      'border:1px solid rgba(255, 220, 160, 0.28)',
      'text-align:center',
      'pointer-events:none',
      'transition:opacity 0.35s ease',
      'opacity:0',
    ].join(';');
    const subSpeaker = document.createElement('div');
    subSpeaker.style.cssText = 'font-size:11px;font-weight:900;letter-spacing:2.2px;margin-bottom:5px;text-transform:uppercase;';
    const subText = document.createElement('div');
    subText.style.cssText = 'font-size:16px;font-weight:600;line-height:1.45;color:#f5f7ff;text-shadow:0 2px 8px rgba(0,0,0,0.85);';
    subBox.appendChild(subSpeaker);
    subBox.appendChild(subText);
    ov.appendChild(subBox);

    const skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.textContent = 'SKIP  ››';
    skipBtn.style.cssText = [
      'position:absolute',
      'right:24px',
      'bottom:18px',
      'z-index:12',
      'pointer-events:auto',
      'padding:8px 16px',
      'border-radius:999px',
      'border:1px solid rgba(255,255,255,0.26)',
      'background:rgba(8,14,26,0.78)',
      'color:rgba(240,248,255,0.9)',
      'font-size:11px',
      'font-weight:800',
      'letter-spacing:1.4px',
      'cursor:pointer',
      'backdrop-filter:blur(6px)',
    ].join(';');
    skipBtn.addEventListener('click', () => this.jumpToEndCard());
    ov.appendChild(skipBtn);

    const endCard = document.createElement('div');
    endCard.style.cssText = [
      'position:absolute',
      'inset:0',
      'z-index:15',
      'pointer-events:auto',
      'display:none',
      'flex-direction:column',
      'align-items:center',
      'justify-content:center',
      'padding:28px',
      'background:radial-gradient(ellipse at 50% 42%, rgba(44, 18, 62, 0.56), rgba(4, 7, 16, 0.90) 72%)',
    ].join(';');
    ov.appendChild(endCard);

    document.body.appendChild(ov);
    this.overlay = ov;
    this.subBox = subBox;
    this.subSpeaker = subSpeaker;
    this.subText = subText;
    this.skipBtn = skipBtn;
    this.endCard = endCard;

    // Dedicated 1280x720 post-character FX canvas inside #stage-scaler (z-index: 5 -> sits ABOVE real SVG rigs!)
    const scaler = document.getElementById('stage-scaler');
    if (scaler && !this.postFxCanvas) {
      const fxC = document.createElement('canvas');
      fxC.id = 'finale-post-fx-canvas';
      fxC.width = 1280;
      fxC.height = 720;
      fxC.style.cssText =
        'position:absolute;inset:0;width:1280px;height:720px;z-index:5;pointer-events:none;display:none;transform:translateZ(0);';
      scaler.appendChild(fxC);
      this.postFxCanvas = fxC;
      this.postFxCtx = fxC.getContext('2d', { alpha: true });
    }
  }

  public isPlaying(): boolean {
    return this.active;
  }

  public play(stats?: Partial<ChapterOneStats>): void {
    if (!this.overlay) this.mount();
    if (!this.overlay) return;
    this.stats = {
      hullPct: Math.round(stats?.hullPct ?? 100),
      logsSlashed: stats?.logsSlashed ?? 0,
      rocksDodged: stats?.rocksDodged ?? 0,
      ninjasDefeated: stats?.ninjasDefeated ?? 0,
    };
    this.active = true;
    this.inEndCard = false;
    this.elapsed = 0;
    this.lastBeatId = -1;
    this.thunderPlayed = false;
    this.lastTs = performance.now();

    this.overlay.style.display = 'block';
    if (this.postFxCanvas) this.postFxCanvas.style.display = 'block';
    if (this.endCard) this.endCard.style.display = 'none';
    if (this.skipBtn) this.skipBtn.style.display = 'inline-block';
    if (this.subBox) this.subBox.style.opacity = '0';

    this.audio?.stop();
    this.audio = new FinaleScoreAudio();
    this.audio.start();
    this.voices?.dispose();
    this.voices = new CutsceneVoicePlayer();

    this.opts.onStart?.();
    cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame((ts) => this.tick(ts));
  }

  public close(): void {
    if (!this.active) return;
    this.active = false;
    this.inEndCard = false;
    cancelAnimationFrame(this.rafId);
    this.audio?.stop();
    this.audio = null;
    this.voices?.dispose();
    this.voices = null;
    if (this.overlay) this.overlay.style.display = 'none';
    if (this.postFxCanvas) {
      this.postFxCanvas.style.display = 'none';
      this.postFxCtx?.clearRect(0, 0, 1280, 720);
    }
    this.opts.onEnd?.();
  }

  public destroy(): void {
    this.close();
    this.overlay?.remove();
    this.overlay = null;
    this.postFxCanvas?.remove();
    this.postFxCanvas = null;
    this.postFxCtx = null;
  }

  private jumpToEndCard(): void {
    if (this.inEndCard) return;
    this.inEndCard = true;
    this.elapsed = FINALE_DURATION;
    this.voices?.stopCurrent();
    if (this.skipBtn) this.skipBtn.style.display = 'none';
    if (this.subBox) this.subBox.style.opacity = '0';
    this.renderEndCardDom();
  }

  private renderEndCardDom(): void {
    if (!this.endCard) return;
    this.endCard.style.display = 'flex';
    this.endCard.innerHTML = `
      <div style="text-align:center;max-width:680px;width:100%;">
        <div style="font-size:12px;font-weight:900;letter-spacing:5px;color:#d8a4ff;text-transform:uppercase;margin-bottom:10px;text-shadow:0 0 18px rgba(196,112,255,0.65);">
          END OF CHAPTER 1
        </div>
        <div style="font-size:clamp(38px, 6vw, 62px);font-weight:900;letter-spacing:8px;background:linear-gradient(180deg,#fff9e6 0%,#ffd878 52%,#e89a4a 100%);-webkit-background-clip:text;color:transparent;text-shadow:0 8px 34px rgba(255,180,82,0.28);margin-bottom:8px;">
          MYTHSBORN
        </div>
        <div style="display:inline-flex;align-items:center;gap:10px;padding:10px 24px;border-radius:999px;background:linear-gradient(90deg,rgba(126,34,206,0.34),rgba(225,29,72,0.34));border:1.5px solid rgba(226,158,255,0.68);box-shadow:0 0 32px rgba(168,85,247,0.35);margin:14px 0 22px;">
          <span style="width:9px;height:9px;border-radius:50%;background:#f0abfc;box-shadow:0 0 12px #e879f9;display:inline-block;"></span>
          <span style="font-size:13.5px;font-weight:900;letter-spacing:2.4px;color:#f8e8ff;text-transform:uppercase;">
            CHAPTER 2: THE CHAOS CAVE — COMING SOON
          </span>
        </div>
        <div style="font-size:14.5px;line-height:1.65;color:#cbd8ee;max-width:560px;margin:0 auto 24px;">
          The Chaos Cave Key has awakened an ancient force beneath the Forbidden Mountain — and Commander Kurogane's true Master waits in the shadows.
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:0 auto 28px;max-width:560px;">
          <div style="padding:12px 8px;border-radius:14px;background:rgba(12,18,36,0.78);border:1px solid rgba(255,214,132,0.24);">
            <div style="font-size:10px;font-weight:800;letter-spacing:1.2px;color:#9eb6d4;">FERRY HULL</div>
            <div style="font-size:20px;font-weight:900;color:#ffe296;margin-top:3px;">${this.stats.hullPct}%</div>
          </div>
          <div style="padding:12px 8px;border-radius:14px;background:rgba(12,18,36,0.78);border:1px solid rgba(132,226,255,0.24);">
            <div style="font-size:10px;font-weight:800;letter-spacing:1.2px;color:#9eb6d4;">LOGS SPLIT</div>
            <div style="font-size:20px;font-weight:900;color:#8ef2ff;margin-top:3px;">${this.stats.logsSlashed}</div>
          </div>
          <div style="padding:12px 8px;border-radius:14px;background:rgba(12,18,36,0.78);border:1px solid rgba(132,255,198,0.24);">
            <div style="font-size:10px;font-weight:800;letter-spacing:1.2px;color:#9eb6d4;">ROCKS DODGED</div>
            <div style="font-size:20px;font-weight:900;color:#84f6b8;margin-top:3px;">${this.stats.rocksDodged}</div>
          </div>
          <div style="padding:12px 8px;border-radius:14px;background:rgba(12,18,36,0.78);border:1px solid rgba(255,132,162,0.24);">
            <div style="font-size:10px;font-weight:800;letter-spacing:1.2px;color:#9eb6d4;">NINJAS KO'D</div>
            <div style="font-size:20px;font-weight:900;color:#ff94ac;margin-top:3px;">${this.stats.ninjasDefeated}</div>
          </div>
        </div>
        <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
          <button id="ch1-replay-finale-btn" type="button" style="padding:12px 24px;border-radius:999px;border:1.5px solid rgba(232,168,255,0.7);background:linear-gradient(135deg,#6d28d9,#be185d);color:#ffffff;font-size:12.5px;font-weight:900;letter-spacing:1.3px;cursor:pointer;box-shadow:0 8px 24px rgba(147,51,234,0.38);">
            REPLAY FINALE
          </button>
          <button id="ch1-replay-voyage-btn" type="button" style="padding:12px 24px;border-radius:999px;border:1.5px solid rgba(132,232,255,0.65);background:rgba(14,32,58,0.85);color:#d8f6ff;font-size:12.5px;font-weight:900;letter-spacing:1.3px;cursor:pointer;">
            REPLAY RIVER VOYAGE
          </button>
          <button id="ch1-continue-btn" type="button" style="padding:12px 24px;border-radius:999px;border:1px solid rgba(255,255,255,0.25);background:rgba(16,22,38,0.78);color:#dce6f6;font-size:12.5px;font-weight:800;letter-spacing:1.2px;cursor:pointer;">
            CLOSE
          </button>
        </div>
      </div>
    `;

    this.endCard.querySelector('#ch1-replay-finale-btn')?.addEventListener('click', () => {
      this.play(this.stats);
    });
    this.endCard.querySelector('#ch1-replay-voyage-btn')?.addEventListener('click', () => {
      this.close();
      this.opts.onReplayVoyage?.();
    });
    this.endCard.querySelector('#ch1-continue-btn')?.addEventListener('click', () => {
      this.close();
      this.opts.onContinueExplore?.();
    });
  }

  private tick(ts: number): void {
    if (!this.active) return;
    const dt = clamp((ts - this.lastTs) / 1000, 0.001, 0.05);
    this.lastTs = ts;
    this.lastDt = dt;

    if (!this.inEndCard) {
      this.elapsed += dt;
      this.syncBeatAndAudio();
      if (this.elapsed >= FINALE_DURATION) {
        this.jumpToEndCard();
      }
    }

    this.stepAtmosphere(dt);
    this.opts.onRenderFrame?.(this.elapsed, dt, this.inEndCard);
    this.rafId = requestAnimationFrame((next) => this.tick(next));
  }

  private stepAtmosphere(dt: number): void {
    const t = this.elapsed;
    for (const p of this.petals) {
      p.x += (p.vx + Math.sin(t * 2.2 + p.ph) * 18) * dt;
      p.y += p.vy * dt;
      p.rot += dt * 1.4;
      if (p.x < -20) p.x = 1300;
      if (p.y > 740) {
        p.y = -20;
        p.x = Math.random() * 1280;
      }
    }
    for (const r of this.raindrops) {
      r.x -= r.spd * 0.24 * dt;
      r.y += r.spd * dt;
      if (r.y > 740) {
        r.y = -30;
        r.x = Math.random() * 1440;
      }
    }
    if (this.elapsed >= 26.4 && this.elapsed < 39.4 && !this.inEndCard && Math.random() < dt * 28 && this.rainSplashes.length < 36) {
      this.rainSplashes.push({
        x: 60 + Math.random() * 1160,
        y: 486 + Math.random() * 130,
        r: 2,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.16,
      });
    }
    for (let i = this.rainSplashes.length - 1; i >= 0; i--) {
      const s = this.rainSplashes[i];
      s.life += dt;
      if (s.life >= s.maxLife) this.rainSplashes.splice(i, 1);
    }
  }

  private syncBeatAndAudio(): void {
    const t = this.elapsed;
    let cur: FinaleBeat = FINALE_BEATS[FINALE_BEATS.length - 1];
    for (const b of FINALE_BEATS) {
      if (t >= b.start && t < b.end) {
        cur = b;
        break;
      }
    }

    if (cur.id !== this.lastBeatId) {
      this.lastBeatId = cur.id;
      this.voices?.stopCurrent();
      if (cur.id === 0) {
        this.audio?.playKotoArpeggio();
        this.voices?.play(MIRA_VOICE_DIR, MIRA_VOICES.finaleHomeSafe, 0.22, 0.98);
      } else if (cur.id === 1) {
        this.audio?.playKeyAwakening();
        this.voices?.play(KAEL_VOICE_DIR, KAEL_VOICES.finaleKeyBurning, 0.22, 0.98);
      } else if (cur.id === 2) {
        this.audio?.playSkyBeamBurst();
        this.voices?.play(MIRA_VOICE_DIR, MIRA_VOICES.finaleSkyBeam, 0.20, 0.98);
      } else if (cur.id === 3) {
        this.audio?.playCaveAwakenRumble();
        this.voices?.play(KAEL_VOICE_DIR, KAEL_VOICES.finaleSomethingWokeUp, 0.24, 0.98);
      } else if (cur.id === 4) {
        this.audio?.playTempleGong();
      } else if (cur.id === 5) {
        this.audio?.startRainStinger();
        this.voices?.play(COMMANDER_VOICE_DIR, COMMANDER_VOICES.finaleForgiveMaster, 0.18, 0.98);
      } else if (cur.id === 6) {
        if (!this.thunderPlayed) {
          this.thunderPlayed = true;
          this.audio?.playThunderCrack();
        }
        this.voices?.play(STRANGER_VOICE_DIR, STRANGER_VOICES.sealBroken, 0.22, 1.0);
      } else if (cur.id === 7) {
        this.audio?.playToBeContinuedStinger();
      }

      if (this.subBox && this.subSpeaker && this.subText) {
        if (!cur.subtitle) {
          this.subBox.style.opacity = '0';
        } else {
          this.subSpeaker.textContent = cur.speaker;
          this.subSpeaker.style.color = cur.accent;
          this.subText.textContent = cur.subtitle;
          this.subBox.style.borderColor = `${cur.accent}55`;
          this.subBox.style.opacity = '1';
        }
      }
    }
  }

  // ===========================================================================
  // MASTER ENGINE RENDERER — USES REAL PIXIJS WEBGL GPU WATER ON WATER SHOTS!!
  // ===========================================================================
  public renderEngineFrame(
    worldCtx: CanvasRenderingContext2D,
    fgCtx: CanvasRenderingContext2D,
    forest: SakuraForestAtmosphereInstance,
    gpuWater: GpuWaterRenderer,
    W: number,
    H: number,
    ferrySprites?: { back: HTMLCanvasElement | null; front: HTMLCanvasElement | null },
  ): void {
    if (!this.envBaked) {
      this.bakeAllUltraEnvironments(forest);
      this.envBaked = true;
    }

    const t = this.elapsed;
    const dt = this.lastDt;
    const gpuEl = typeof document !== 'undefined' ? document.getElementById('gpu-water-canvas') : null;
    const postFxCtx = this.postFxCtx ?? fgCtx;
    fgCtx.clearRect(0, 0, W, H);
    if (this.postFxCtx) this.postFxCtx.clearRect(0, 0, W, H);

    const setGpuWaterAt = (
      screenWaterY: number | null,
      driftX = 0,
      screenWaterfalls?: ReadonlyArray<{ x: number; topY: number; bottomY: number; width: number }>,
    ): void => {
      if (!gpuEl) return;
      if (screenWaterY === null) {
        if (gpuEl.style.display !== 'none') gpuEl.style.display = 'none';
        return;
      }
      if (gpuEl.style.display === 'none') gpuEl.style.display = '';
      const camX = 44000 + driftX;
      const camY = 304 - screenWaterY;
      // Zone 'area12-moonlit-river' spans x=29730..95000 with waterY=304 -> camY = 304 - screenWaterY!
      gpuWater.render({
        camX,
        camY,
        time: t,
        playerX: 44640,
        playerY: 180,
        playerW: 34,
        playerH: 100,
        playerVx: 0,
        playerVy: 0,
        isSwimming: false,
        cutsceneWaterfalls: screenWaterfalls?.map((wf) => ({
          active: true,
          centerX: camX + wf.x,
          topY: camY + wf.topY,
          bottomY: camY + wf.bottomY,
          width: wf.width,
        })),
      });
    };

    if (this.inEndCard) {
      setGpuWaterAt(null);
      this.opts.onSyncRealCast?.({ shot: 6, u: 1, t, dt, panX: 0, lightningFlash: 0, postFxCtx });
      this.renderEndCardWorld(worldCtx, W, H, performance.now() * 0.001);
      return;
    }

    if (t < 5.8) {
      const u = clamp(t / 5.8, 0, 1);
      this.renderShot0Harbor(worldCtx, fgCtx, postFxCtx, W, H, u, t, dt, setGpuWaterAt, ferrySprites);
    } else if (t < 11.2) {
      setGpuWaterAt(null);
      const u = clamp((t - 5.8) / 5.4, 0, 1);
      this.opts.onSyncRealCast?.({ shot: 1, u, t, dt, panX: 0, lightningFlash: 0, postFxCtx, voiceSpeaking: this.voices?.isActivelySpeaking() ?? null });
      this.renderShot1MacroKey(worldCtx, fgCtx, postFxCtx, W, H, u, t);
    } else if (t < 17.0) {
      const u = clamp((t - 11.2) / 5.8, 0, 1);
      this.renderShot2SkyBeam(worldCtx, fgCtx, postFxCtx, W, H, u, t, dt, setGpuWaterAt);
    } else if (t < 23.2) {
      setGpuWaterAt(null);
      const u = clamp((t - 17.0) / 6.2, 0, 1);
      this.opts.onSyncRealCast?.({ shot: 3, u, t, dt, panX: 0, lightningFlash: 0, postFxCtx });
      this.renderShot3ChaosCave(worldCtx, postFxCtx, W, H, u, t);
    } else if (t < 26.4) {
      setGpuWaterAt(null);
      const u = clamp((t - 23.2) / 3.2, 0, 1);
      this.opts.onSyncRealCast?.({ shot: 4, u, t, dt, panX: 0, lightningFlash: 0, postFxCtx });
      this.renderShot4TitleCard(worldCtx, postFxCtx, W, H, u);
    } else if (t < 39.4) {
      const u = clamp((t - 26.4) / 13.0, 0, 1);
      this.renderShot5StormRiverbank(worldCtx, fgCtx, postFxCtx, W, H, u, t, dt, setGpuWaterAt);
    } else {
      setGpuWaterAt(null);
      const u = clamp((t - 39.4) / 5.2, 0, 1);
      this.opts.onSyncRealCast?.({ shot: 6, u, t, dt, panX: 0, lightningFlash: 0, postFxCtx });
      this.renderShot6ToBeContinued(worldCtx, postFxCtx, W, H, u, t);
    }

    // Theatrical 2.39:1 Anime Cinema Letterbox Bars on #finale-post-fx-canvas (ABOVE all SVG characters & weather!)
    const barH = 52;
    postFxCtx.fillStyle = '#03050a';
    postFxCtx.fillRect(0, 0, W, barH);
    postFxCtx.fillRect(0, H - barH, W, barH);
  }

  // ===========================================================================
  // SHOT 0: PRE-DAWN SAKURA VILLAGE LANTERN HARBOR (+ LIVE PIXIJS GPU WATER!)
  // ===========================================================================
  private renderShot0Harbor(
    worldCtx: CanvasRenderingContext2D,
    fgCtx: CanvasRenderingContext2D,
    postFxCtx: CanvasRenderingContext2D,
    W: number,
    H: number,
    u: number,
    t: number,
    dt: number,
    setGpuWaterAt: (y: number | null, driftX?: number) => void,
    ferrySprites?: { back: HTMLCanvasElement | null; front: HTMLCanvasElement | null },
  ): void {
    // Draw ultra-detailed matte-painted Pre-Dawn Sakura Village Harbor onto #world-canvas
    // (PixiJS WebGL GPU Water reads #world-canvas to reflect the dawn sky, glowing Machiya houses & real studio Sakura trees LIVE!)
    const panX = -u * 28;
    if (this.harborDawnBg) {
      worldCtx.drawImage(this.harborDawnBg, panX, 0);
    }

    // Live shimmering harbor lantern glows & rising dawn chimney smoke wisps on #world-canvas so GPU water reflects them!
    worldCtx.save();
    for (const [smx, smy, phase] of [
      [742, 306, 0.0],
      [918, 294, 1.9],
      [1108, 314, 3.7],
    ]) {
      for (let k = 0; k < 5; k++) {
        const cyc = ((t * 0.24 + k * 0.2 + phase) % 1);
        const sx = smx + panX + Math.sin(cyc * 5 + phase) * 14 + cyc * 18;
        const sy = smy - cyc * 68;
        const sr = 6 + cyc * 18;
        worldCtx.fillStyle = `rgba(238, 224, 236, ${((1 - cyc) * cyc * 0.32).toFixed(3)})`;
        worldCtx.beginPath();
        worldCtx.arc(sx, sy, sr, 0, Math.PI * 2);
        worldCtx.fill();
      }
    }
    worldCtx.restore();

    if (this.glowAmber) {
      const pulse = 0.62 + Math.sin(t * 3.6) * 0.12;
      worldCtx.save();
      worldCtx.globalAlpha = pulse;
      for (const [gx, gy, gr] of [
        [698, 386, 86],
        [868, 368, 98],
        [1048, 384, 88],
        [1188, 396, 78],
        [814, 242, 68],
      ]) {
        worldCtx.drawImage(this.glowAmber, gx + panX - gr, gy - gr, gr * 2, gr * 2);
      }
      worldCtx.restore();
    }

    // Trigger REAL PixiJS WebGL Ultra-Realistic GPU Water at exact harbor waterline (y = 478)!
    setGpuWaterAt(478, u * 160);

    // Foreground Ultra-Detailed Timber Harbor Pier, Lantern Garlands, Moored Ferry, Kael, Mira & Kiki on #foreground-canvas!
    fgCtx.save();
    fgCtx.translate(panX * 1.15, 0);
    if (this.harborPierFg) {
      fgCtx.drawImage(this.harborPierFg, 0, 0);
    }
    // Live warm pulsing pier lantern halos + garland chōchin glow
    if (this.glowAmber) {
      const lp = 0.64 + Math.sin(t * 4.1) * 0.12;
      fgCtx.globalAlpha = lp;
      for (const lx of [465, 705, 955, 1185]) {
        fgCtx.drawImage(this.glowAmber, lx - 68, 344 - 68, 136, 136);
      }
      fgCtx.globalAlpha = lp * 0.52;
      for (const [gx, gy] of [
        [530, 366],
        [585, 374],
        [640, 366],
        [770, 366],
        [830, 375],
        [890, 366],
        [1018, 366],
        [1072, 374],
        [1126, 366],
      ]) {
        fgCtx.drawImage(this.glowAmber, gx - 28, gy - 28, 56, 56);
      }
      fgCtx.globalAlpha = 1;
    }

    // OUR EXACT ALREADY-DEVELOPED FERRY BOAT (MoonlitRiverVoyage ferryHullBack + ferryHullFront) moored beside the Pier!
    const boatX = 224 + u * 18;
    const bob = Math.sin(t * 2.4) * 3.0;
    const pitch = Math.sin(t * 1.9 + 0.6) * 0.018;
    const boatY = 478 + bob;
    const boatSc = 0.80;

    // Braided Hemp Mooring Rope tying the Ferry Boat's bow ring straight up to the Pier's Stone Bollard (x=412, y=432)!
    const bowRingX = boatX + 162 * boatSc;
    const bowRingY = boatY - 22 * boatSc;
    fgCtx.save();
    fgCtx.strokeStyle = '#18100a';
    fgCtx.lineWidth = 5.2;
    fgCtx.lineCap = 'round';
    fgCtx.beginPath();
    fgCtx.moveTo(bowRingX, bowRingY);
    fgCtx.quadraticCurveTo((bowRingX + 412) * 0.5, Math.max(bowRingY, 446) + 12 + bob * 0.4, 412, 434);
    fgCtx.stroke();
    fgCtx.strokeStyle = '#c89e56';
    fgCtx.lineWidth = 2.8;
    fgCtx.stroke();
    fgCtx.restore();

    if (ferrySprites && (ferrySprites.back || ferrySprites.front)) {
      fgCtx.save();
      fgCtx.translate(boatX, boatY);
      fgCtx.rotate(pitch);
      fgCtx.scale(boatSc, boatSc);
      if (ferrySprites.back) {
        fgCtx.drawImage(ferrySprites.back, -230, -152);
      }
      if (ferrySprites.front) {
        fgCtx.drawImage(ferrySprites.front, -230, -152);
      }
      // Warm swaying halo around the Ferry Boat's real bow paper lantern!
      if (this.glowAmber) {
        fgCtx.globalAlpha = 0.68 + Math.sin(t * 4.4) * 0.12;
        fgCtx.drawImage(this.glowAmber, 165 - 64, -78 - 64, 128, 128);
        fgCtx.globalAlpha = 1;
      }
      fgCtx.restore();
      // Soft moonlight-white lapping ripples hugging the moored hull waterline!
      fgCtx.save();
      fgCtx.strokeStyle = 'rgba(218, 244, 255, 0.46)';
      fgCtx.lineWidth = 1.6;
      const rw = 126 + Math.sin(t * 2.8) * 8;
      fgCtx.beginPath();
      fgCtx.ellipse(boatX + 4, 486, rw, 5.2, 0, 0, Math.PI * 2);
      fgCtx.stroke();
      fgCtx.restore();
    } else {
      this.drawDetailedMooredFerry(fgCtx, boatX, boatY, t);
    }

    // Soft Grounded Contact Shadows directly beneath Real Kael & Real Mira's boots on the wooden pier boards (y = 456)!
    const walkMove = smoothstep(0.0, 0.72, u);
    const kaelScreenX = 468 + walkMove * 124;
    const miraScreenX = kaelScreenX - 68;
    for (const [sx, rx] of [
      [kaelScreenX, 24],
      [miraScreenX, 21],
    ]) {
      const shG = fgCtx.createRadialGradient(sx, 456, 2, sx, 456, rx);
      shG.addColorStop(0, 'rgba(6, 4, 10, 0.68)');
      shG.addColorStop(1, 'rgba(6, 4, 10, 0)');
      fgCtx.fillStyle = shG;
      fgCtx.beginPath();
      fgCtx.ellipse(sx, 456, rx, 4.8, 0, 0, Math.PI * 2);
      fgCtx.fill();
    }
    fgCtx.restore();

    // Sync OUR REAL DEVELOPED KAEL, MIRA & KIKI onto the Harbor Pier & Lantern Post!
    this.opts.onSyncRealCast?.({ shot: 0, u, t, dt, panX, lightningFlash: 0, postFxCtx, voiceSpeaking: this.voices?.isActivelySpeaking() ?? null });

    this.drawSakuraPetals(postFxCtx, 0.86);

    if (u < 0.14) {
      postFxCtx.fillStyle = `rgba(4,7,16,${(1 - u / 0.14).toFixed(2)})`;
      postFxCtx.fillRect(0, 0, W, H);
    }
  }

  // ===========================================================================
  // SHOT 1 (CLIP 2): REAL KAEL MEDIUM CLOSE-UP & PIXEL-LOCKED BURNING KEY FX!
  // ===========================================================================
  private renderShot1MacroKey(
    worldCtx: CanvasRenderingContext2D,
    fgCtx: CanvasRenderingContext2D,
    postFxCtx: CanvasRenderingContext2D,
    W: number,
    H: number,
    u: number,
    t: number,
  ): void {
    const ignite = smoothstep(0.12, 0.84, u);
    const shakeX = ignite > 0.32 ? Math.sin(t * 58) * 2.8 * ignite : 0;
    const shakeY = ignite > 0.32 ? Math.cos(t * 64) * 2.2 * ignite : 0;

    // 1. Live pixel-locked coordinates of Kael's REAL #kael-chaos-key-gem in 1280×720 stage space!
    let keyX = 682;
    let keyY = 448;
    const gemEl = document.getElementById('kael-chaos-key-gem');
    const stageEl = document.getElementById('stage-scaler');
    if (gemEl && stageEl) {
      const gR = gemEl.getBoundingClientRect();
      const sR = stageEl.getBoundingClientRect();
      if (gR.width > 0 && sR.width > 0 && sR.height > 0) {
        keyX = ((gR.left + gR.width * 0.5 - sR.left) / sR.width) * W;
        keyY = ((gR.top + gR.height * 0.5 - sR.top) / sR.height) * H;
      }
    }

    // 2. Backdrop: Dawn-Dusk Bokeh Harbor + Expanding Violet Arcane Ambient Wash behind Kael!
    if (this.macroBokehBg) {
      worldCtx.drawImage(this.macroBokehBg, shakeX * 0.5, shakeY * 0.5);
    }
    if (this.glowViolet) {
      worldCtx.save();
      worldCtx.globalAlpha = 0.28 + ignite * 0.68;
      const bgGlowR = 340 + ignite * 240;
      worldCtx.drawImage(this.glowViolet, keyX - bgGlowR, keyY - bgGlowR * 0.85, bgGlowR * 2, bgGlowR * 1.7);
      worldCtx.restore();
    }

    // 3. BACK HALF of 3D Orbiting Arcane Rune Rings on #foreground-canvas (BEHIND Real Kael's hand!)
    if (ignite > 0.04) {
      fgCtx.save();
      fgCtx.translate(keyX, keyY);
      this.draw3DOrbitRing(fgCtx, 134, 36, t * 2.4, -0.24, ignite, false);
      this.draw3DOrbitRing(fgCtx, 92, 25, -t * 3.3, 0.36, ignite, false);
      fgCtx.restore();
    }

    // 4. FRONT OVERLAY FX on #finale-post-fx-canvas (LOCKED PIXEL-EXACT ON KAEL'S REAL BURNING KEY!)
    postFxCtx.save();
    postFxCtx.globalCompositeOperation = 'lighter';

    // Blazing pulsing amethyst aura + brilliant white-violet core right on the Chaos Key crystal!
    if (this.glowViolet) {
      const gr = 78 + ignite * 112 + Math.sin(t * 18) * 10;
      postFxCtx.globalAlpha = 0.42 + ignite * 0.58;
      postFxCtx.drawImage(this.glowViolet, keyX - gr, keyY - gr, gr * 2, gr * 2);
    }
    const coreR = 14 + ignite * 28 + Math.sin(t * 24) * 4;
    const coreG = postFxCtx.createRadialGradient(keyX, keyY, 1, keyX, keyY, coreR);
    coreG.addColorStop(0, `rgba(255, 252, 255, ${(0.55 + ignite * 0.45).toFixed(2)})`);
    coreG.addColorStop(0.42, `rgba(232, 146, 255, ${(0.35 + ignite * 0.52).toFixed(2)})`);
    coreG.addColorStop(1, 'rgba(154, 48, 238, 0)');
    postFxCtx.globalAlpha = 1;
    postFxCtx.fillStyle = coreG;
    postFxCtx.beginPath();
    postFxCtx.arc(keyX, keyY, coreR, 0, Math.PI * 2);
    postFxCtx.fill();

    // Crisp 4-point anime star-flare glinting right off the awakening Chaos Crystal!
    if (ignite > 0.08) {
      const flareL = (36 + ignite * 76) * (0.86 + 0.14 * Math.sin(t * 20));
      postFxCtx.save();
      postFxCtx.translate(keyX, keyY);
      postFxCtx.rotate(t * 0.65);
      for (const ang of [0, Math.PI * 0.5]) {
        postFxCtx.save();
        postFxCtx.rotate(ang);
        const fg = postFxCtx.createLinearGradient(-flareL, 0, flareL, 0);
        fg.addColorStop(0, 'rgba(220, 128, 255, 0)');
        fg.addColorStop(0.5, `rgba(255, 248, 255, ${(0.45 + ignite * 0.52).toFixed(2)})`);
        fg.addColorStop(1, 'rgba(220, 128, 255, 0)');
        postFxCtx.fillStyle = fg;
        postFxCtx.beginPath();
        postFxCtx.moveTo(-flareL, 0);
        postFxCtx.lineTo(0, -3.6 * ignite - 1.2);
        postFxCtx.lineTo(flareL, 0);
        postFxCtx.lineTo(0, 3.6 * ignite + 1.2);
        postFxCtx.closePath();
        postFxCtx.fill();
        postFxCtx.restore();
      }
      postFxCtx.restore();
    }

    // Expanding Violet Heat-Shockwave Rings pulsing outward from Kael's burning hand!
    if (ignite > 0.15) {
      for (let r = 0; r < 2; r++) {
        const rp = (t * 0.95 + r * 0.5) % 1;
        const rad = 22 + rp * 155;
        postFxCtx.strokeStyle = `rgba(232, 162, 255, ${((1 - rp) * ignite * 0.42).toFixed(2)})`;
        postFxCtx.lineWidth = 2.6 * (1 - rp) + 0.6;
        postFxCtx.beginPath();
        postFxCtx.arc(keyX, keyY, rad, 0, Math.PI * 2);
        postFxCtx.stroke();
      }
    }

    // Crackling Electric Violet-White Arcane Lightning Arcs snapping off the Key around Kael's fingers!
    if (ignite > 0.22) {
      const boltCount = 4;
      for (let b = 0; b < boltCount; b++) {
        const seed = Math.floor(t * 16) * 19 + b * 41;
        const baseAng = ((seed % 360) * Math.PI) / 180;
        const len = 38 + (seed % 46) * ignite;
        postFxCtx.strokeStyle = b % 2 === 0
          ? `rgba(255, 244, 255, ${(ignite * 0.88).toFixed(2)})`
          : `rgba(218, 126, 255, ${(ignite * 0.78).toFixed(2)})`;
        postFxCtx.lineWidth = b % 2 === 0 ? 1.8 : 2.6;
        postFxCtx.beginPath();
        postFxCtx.moveTo(keyX, keyY);
        let px = keyX;
        let py = keyY;
        for (let seg = 1; seg <= 4; seg++) {
          const frac = seg / 4;
          const jitter = Math.sin(seed * 3.1 + seg * 7.7) * 16;
          px = keyX + Math.cos(baseAng) * len * frac - Math.sin(baseAng) * jitter;
          py = keyY + Math.sin(baseAng) * len * frac + Math.cos(baseAng) * jitter;
          postFxCtx.lineTo(px, py);
        }
        postFxCtx.stroke();
      }
    }

    // FRONT HALF of 3D Orbiting Arcane Rune Rings wrapping cleanly across Kael's real clenched hand!
    if (ignite > 0.04) {
      postFxCtx.save();
      postFxCtx.translate(keyX, keyY);
      this.draw3DOrbitRing(postFxCtx, 134, 36, t * 2.4, -0.24, ignite, true);
      this.draw3DOrbitRing(postFxCtx, 92, 25, -t * 3.3, 0.36, ignite, true);
      postFxCtx.restore();
    }

    // Soft violet bounce-light glow grazing Kael's shocked face from the right!
    if (ignite > 0.08) {
      const faceGlow = postFxCtx.createRadialGradient(keyX - 95, keyY - 58, 10, keyX - 95, keyY - 58, 220);
      faceGlow.addColorStop(0, `rgba(216, 126, 255, ${(ignite * 0.24).toFixed(2)})`);
      faceGlow.addColorStop(1, 'rgba(164, 62, 238, 0)');
      postFxCtx.fillStyle = faceGlow;
      postFxCtx.beginPath();
      postFxCtx.arc(keyX - 95, keyY - 58, 220, 0, Math.PI * 2);
      postFxCtx.fill();
    }

    // Reverse-Gravity Rising Violet & Gold Arcane Sparks floating up past Kael's face & burning hand!
    for (let i = 0; i < 32; i++) {
      const spU = (t * 0.72 + i * 0.13) % 1;
      const sx = keyX + Math.sin(i * 4.7 + t * 1.4) * (55 + spU * 145) - spU * 45;
      const sy = keyY + 70 - spU * 340;
      const alpha = Math.sin(spU * Math.PI) * (0.35 + ignite * 0.65);
      postFxCtx.fillStyle =
        i % 3 === 0
          ? `rgba(255, 232, 148, ${alpha.toFixed(2)})`
          : `rgba(232, 148, 255, ${alpha.toFixed(2)})`;
      postFxCtx.beginPath();
      postFxCtx.arc(sx, sy, 1.8 + (i % 3) * 0.9, 0, Math.PI * 2);
      postFxCtx.fill();
    }
    postFxCtx.restore();

    // Gentle floating Sakura Petals drifting across the close-up frame
    this.drawSakuraPetals(postFxCtx, 0.55);

    if (u > 0.86) {
      const f = (u - 0.86) / 0.14;
      postFxCtx.fillStyle = `rgba(242, 206, 255, ${(f * 0.88).toFixed(2)})`;
      postFxCtx.fillRect(0, 0, W, H);
    }
  }

  // ===========================================================================
  // SHOT 2: OVER-THE-SHOULDER PIER & SKY BEAM (+ LIVE PIXIJS GPU WATER!)
  // ===========================================================================
  private renderShot2SkyBeam(
    worldCtx: CanvasRenderingContext2D,
    fgCtx: CanvasRenderingContext2D,
    postFxCtx: CanvasRenderingContext2D,
    W: number,
    H: number,
    u: number,
    t: number,
    dt: number,
    setGpuWaterAt: (y: number | null, driftX?: number) => void,
  ): void {
    // Matte-painted Harbor Sky & Distant Jagged Forbidden Mountain on #world-canvas!
    if (this.harborSkyBeamBg) {
      worldCtx.drawImage(this.harborSkyBeamBg, 0, 0);
    }

    // Pre-baked Ultra-Detailed Perspective Harbor Pier, Guardrail, Bollard, Coiled Rope & Lantern Post!
    if (this.harborSkyBeamPierFg) {
      fgCtx.drawImage(this.harborSkyBeamPierFg, 0, 0);
    }
    // Soft Grounded Contact Shadows beneath Real Kael & Real Mira's boots on the perspective pier deck (y = 588)!
    for (const [sx, rx] of [
      [286, 38],
      [178, 34],
    ]) {
      const shG = fgCtx.createRadialGradient(sx, 588, 4, sx, 588, rx);
      shG.addColorStop(0, 'rgba(6, 4, 12, 0.72)');
      shG.addColorStop(1, 'rgba(6, 4, 12, 0)');
      fgCtx.fillStyle = shG;
      fgCtx.beginPath();
      fgCtx.ellipse(sx, 588, rx, 7.5, 0, 0, Math.PI * 2);
      fgCtx.fill();
    }
    if (this.glowAmber) {
      fgCtx.save();
      fgCtx.globalAlpha = 0.56 + Math.sin(t * 5) * 0.1;
      fgCtx.drawImage(this.glowAmber, 488 - 58, 434 - 58, 116, 116);
      fgCtx.restore();
    }

    // Sync OUR REAL DEVELOPED KAEL (holding the Chaos Cave Key!), REAL MIRA & REAL KIKI first
    // so we can read the EXACT live coordinates of #kael-chaos-key-gem in Kael's raised hand!!
    this.opts.onSyncRealCast?.({ shot: 2, u, t, dt, panX: 0, lightningFlash: 0, postFxCtx, voiceSpeaking: this.voices?.isActivelySpeaking() ?? null });

    let beamStartX = 342;
    let beamStartY = 472;
    if (typeof document !== 'undefined') {
      const gemEl = document.getElementById('kael-chaos-key-gem');
      const scalerEl = document.getElementById('stage-scaler');
      if (gemEl && scalerEl) {
        const gRect = gemEl.getBoundingClientRect();
        const sRect = scalerEl.getBoundingClientRect();
        if (sRect.width > 10 && sRect.height > 10 && gRect.width > 0) {
          beamStartX = ((gRect.left + gRect.width * 0.5 - sRect.left) / sRect.width) * W;
          beamStartY = ((gRect.top + gRect.height * 0.5 - sRect.top) / sRect.height) * H;
        }
      }
    }

    // =========================================================================
    // ULTRA-REALISTIC UFOTABLE-STYLE ANIME ARCANE POWER STREAM FROM THE KEY!!
    // (6 Additive Layers: Plasma Envelope + Turbulent Core + Dual Helical Ribbons
    //  + Crackling Branching Lightning + Surfing 3D Shockwave Rings + Mountain Impact Vortex!)
    // =========================================================================
    const peakX = 1005;
    const peakY = 216;
    const ctrlX = (beamStartX + peakX) * 0.5 - 15;
    const ctrlY = 128;
    const beamProg = smoothstep(0.0, 0.34, u);
    const impactProg = smoothstep(0.28, 0.52, u);
    const pulse = 1 + Math.sin(t * 22) * 0.12 + Math.cos(t * 37) * 0.06;

    // Sample quadratic curve + unit normals along active beam length
    const segs = 34;
    const pts: Array<{ x: number; y: number; nx: number; ny: number; s: number }> = [];
    for (let i = 0; i <= segs; i++) {
      const s = (i / segs) * beamProg;
      const omt = 1 - s;
      const x = omt * omt * beamStartX + 2 * omt * s * ctrlX + s * s * peakX;
      const y = omt * omt * beamStartY + 2 * omt * s * ctrlY + s * s * peakY;
      const tx = 2 * omt * (ctrlX - beamStartX) + 2 * s * (peakX - ctrlX);
      const ty = 2 * omt * (ctrlY - beamStartY) + 2 * s * (peakY - ctrlY);
      const tl = Math.max(0.001, Math.hypot(tx, ty));
      pts.push({ x, y, nx: -ty / tl, ny: tx / tl, s });
    }

    const drawEnergyStream = (ctx: CanvasRenderingContext2D, isFrontPass: boolean): void => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 1. Wide Atmospheric Violet-Magenta Plasma Haze Envelope
      ctx.strokeStyle = isFrontPass ? 'rgba(176, 62, 255, 0.24)' : 'rgba(168, 52, 255, 0.36)';
      ctx.lineWidth = (isFrontPass ? 34 : 58) * pulse;
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();

      // 2. Turbulent Organic Plasma Mid-Stream (subtle living wave ripple along the beam!)
      ctx.strokeStyle = 'rgba(232, 134, 255, 0.62)';
      ctx.lineWidth = 14 * pulse;
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const wob = Math.sin(p.s * 24 - t * 18) * 3.8 * Math.sin(p.s * Math.PI);
        const px = p.x + p.nx * wob;
        const py = p.y + p.ny * wob;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      // 3. Dual Counter-Rotating Helical Violet & Molten-Gold Arcane Energy Ribbons!
      for (const [phaseOff, freq, amp, col, lw] of [
        [0.0, 26, 16, 'rgba(255, 214, 126, 0.72)', 3.2],
        [Math.PI, 26, 16, 'rgba(218, 126, 255, 0.78)', 3.6],
        [1.4, 18, 24, 'rgba(148, 224, 255, 0.42)', 2.0],
      ] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.beginPath();
        pts.forEach((p, idx) => {
          const env = Math.sin(Math.min(1, p.s / Math.max(0.01, beamProg)) * Math.PI);
          const off = Math.sin(p.s * freq - t * 14 + phaseOff) * amp * (0.25 + env * 0.95);
          const px = p.x + p.nx * off;
          const py = p.y + p.ny * off;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }

      // 4. White-Hot Incandescent Inner Energy Filament (tapers smoothly from Key gem!)
      ctx.strokeStyle = 'rgba(255, 250, 255, 0.95)';
      ctx.lineWidth = 4.6 * pulse;
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const wob = Math.sin(p.s * 32 - t * 24) * 1.6 * Math.sin(p.s * Math.PI);
        const px = p.x + p.nx * wob;
        const py = p.y + p.ny * wob;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();

      // 5. Crackling Jagged Electric Arcane Lightning Arcs Leaping Off the Power Stream!
      for (let b = 0; b < 3; b++) {
        const startIdx = Math.floor(((t * 1.4 + b * 0.33) % 0.78) * segs);
        const endIdx = Math.min(segs, startIdx + 7);
        if (endIdx <= startIdx + 1) continue;
        ctx.strokeStyle = b === 0 ? 'rgba(255, 236, 182, 0.85)' : 'rgba(210, 178, 255, 0.78)';
        ctx.lineWidth = b === 0 ? 1.8 : 1.3;
        ctx.beginPath();
        for (let k = startIdx; k <= endIdx; k++) {
          const p = pts[k];
          const midFade = Math.sin(((k - startIdx) / (endIdx - startIdx)) * Math.PI);
          const jag = (hash2i(k * 13 + b * 7, Math.floor(t * 24)) - 0.5) * 44 * midFade;
          const px = p.x + p.nx * jag;
          const py = p.y + p.ny * jag;
          if (k === startIdx) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }

      // 6. 3D-Tilted Expanding Arcane Shockwave Rings Surfing Along the Beam From Kael's Key!
      for (let r = 0; r < 5; r++) {
        const rf = ((t * 0.95 + r * 0.2) % 1) * beamProg;
        const pIdx = Math.min(segs, Math.floor((rf / Math.max(0.01, beamProg)) * segs));
        const p = pts[pIdx];
        if (!p) continue;
        const ang = Math.atan2(p.ny, p.nx);
        const rad = 12 + (1 - rf) * 24;
        const al = Math.sin((rf / Math.max(0.01, beamProg)) * Math.PI) * 0.72;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.strokeStyle = r % 2 === 0 ? `rgba(255, 224, 154, ${al.toFixed(2)})` : `rgba(226, 146, 255, ${al.toFixed(2)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(0, 0, rad, rad * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 7. Streaming Golden & Violet Arcane Spark Motes Rushing Along the Energy Arc!
      for (let m = 0; m < 26; m++) {
        const mf = ((t * (0.72 + (m % 5) * 0.12) + m * 0.039) % 1) * beamProg;
        const omt = 1 - mf;
        const mx = omt * omt * beamStartX + 2 * omt * mf * ctrlX + mf * mf * peakX;
        const my = omt * omt * beamStartY + 2 * omt * mf * ctrlY + mf * mf * peakY;
        const spread = Math.sin(mf * 22 + m * 2.1 - t * 12) * (10 + (m % 4) * 7);
        ctx.fillStyle = m % 3 === 0 ? '#fff6cc' : m % 3 === 1 ? '#f2b8ff' : '#a8eeff';
        ctx.beginPath();
        ctx.arc(mx + spread * 0.5, my + spread, 1.4 + (m % 3) * 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    // Draw the full swirling power stream + Forbidden Mountain impact vortex ON #world-canvas (so REAL PixiJS GPU Water reflects it LIVE!!)
    if (impactProg > 0.02) {
      worldCtx.save();
      worldCtx.globalCompositeOperation = 'lighter';
      if (this.glowViolet) {
        worldCtx.globalAlpha = (0.74 + Math.sin(t * 14) * 0.14) * impactProg;
        worldCtx.drawImage(this.glowViolet, peakX - 310, peakY - 240, 620, 520);
      }
      // Swirling vortex shockwave rings + jagged upward plasma plumes erupting from the Forbidden Mountain Peak!
      for (let vr = 0; vr < 3; vr++) {
        const cyc = (t * 0.9 + vr * 0.33) % 1;
        const rx = 28 + cyc * 140;
        const ry = 10 + cyc * 42;
        worldCtx.strokeStyle = `rgba(236, 152, 255, ${((1 - cyc) * 0.65 * impactProg).toFixed(2)})`;
        worldCtx.lineWidth = 2.4 * (1 - cyc) + 0.8;
        worldCtx.beginPath();
        worldCtx.ellipse(peakX, peakY + 8, rx, ry, -0.08, 0, Math.PI * 2);
        worldCtx.stroke();
      }
      worldCtx.restore();
    }
    drawEnergyStream(worldCtx, false);

    // REAL PixiJS WebGL Ultra-Realistic GPU Water at y = 508 reflecting the swirling Sky Power & Glowing Mountain LIVE!!
    setGpuWaterAt(508, u * 220);

    // Crisp front pass of the power stream + dazzling Key Crystal Star-Flare right inside Kael's raised hand on #finale-post-fx-canvas!
    drawEnergyStream(postFxCtx, true);
    postFxCtx.save();
    postFxCtx.globalCompositeOperation = 'lighter';
    if (this.glowViolet) {
      postFxCtx.globalAlpha = 0.88;
      postFxCtx.drawImage(this.glowViolet, beamStartX - 88, beamStartY - 88, 176, 176);
    }
    if (this.glowAmber) {
      postFxCtx.globalAlpha = 0.68;
      postFxCtx.drawImage(this.glowAmber, beamStartX - 44, beamStartY - 44, 88, 88);
    }
    // 4-point cinema anamorphic lens flare right on the Chaos Cave Key crystal in Kael's hand!
    const flR = 46 * pulse;
    const flG = postFxCtx.createLinearGradient(beamStartX - flR, beamStartY, beamStartX + flR, beamStartY);
    flG.addColorStop(0, 'rgba(255, 224, 255, 0)');
    flG.addColorStop(0.5, 'rgba(255, 252, 255, 0.95)');
    flG.addColorStop(1, 'rgba(255, 224, 255, 0)');
    postFxCtx.strokeStyle = flG;
    postFxCtx.lineWidth = 3.0;
    postFxCtx.beginPath();
    postFxCtx.moveTo(beamStartX - flR, beamStartY);
    postFxCtx.lineTo(beamStartX + flR, beamStartY);
    postFxCtx.moveTo(beamStartX, beamStartY - flR * 0.72);
    postFxCtx.lineTo(beamStartX, beamStartY + flR * 0.72);
    postFxCtx.stroke();
    postFxCtx.restore();

    this.drawSakuraPetals(postFxCtx, 0.9);

    if (u < 0.12) {
      postFxCtx.fillStyle = `rgba(242,206,255,${((1 - u / 0.12) * 0.75).toFixed(2)})`;
      postFxCtx.fillRect(0, 0, W, H);
    }
  }

  // ===========================================================================
  // SHOT 3: ULTRA-DETAILED FORBIDDEN CHAOS MOUNTAIN & MEGALITHIC SEAL GATE!
  // ===========================================================================
  private renderShot3ChaosCave(
    worldCtx: CanvasRenderingContext2D,
    fgCtx: CanvasRenderingContext2D,
    W: number,
    H: number,
    u: number,
    t: number,
  ): void {
    const crackProg = smoothstep(0.12, 0.74, u);
    const eyesOpen = smoothstep(0.44, 0.86, u);
    const shake = crackProg > 0.05 && crackProg < 0.94 ? Math.sin(t * 62) * 7.5 * (1 - u * 0.4) : 0;

    worldCtx.save();
    const zoom = lerp(0.98, 1.15, u);
    worldCtx.translate(W * 0.5 + shake, H * 0.54 + shake * 0.55);
    worldCtx.scale(zoom, zoom);
    worldCtx.translate(-W * 0.5, -H * 0.54);

    if (this.chaosMountainBg) {
      worldCtx.drawImage(this.chaosMountainBg, 0, 0);
    }

    // Branching Forked Violet Lightning Bolts striking the Forbidden Peak!
    if (Math.sin(t * 9.5) > 0.52 || (u > 0.18 && u < 0.30)) {
      worldCtx.save();
      worldCtx.lineCap = 'round';
      worldCtx.strokeStyle = 'rgba(216, 136, 255, 0.42)';
      worldCtx.lineWidth = 11;
      worldCtx.beginPath();
      worldCtx.moveTo(640, 0);
      worldCtx.lineTo(612, 82);
      worldCtx.lineTo(658, 154);
      worldCtx.lineTo(626, 236);
      worldCtx.stroke();
      worldCtx.strokeStyle = 'rgba(220, 152, 255, 0.55)';
      worldCtx.lineWidth = 4;
      worldCtx.beginPath();
      worldCtx.moveTo(612, 82);
      worldCtx.lineTo(548, 146);
      worldCtx.lineTo(516, 186);
      worldCtx.moveTo(658, 154);
      worldCtx.lineTo(724, 206);
      worldCtx.stroke();
      worldCtx.strokeStyle = '#ffffff';
      worldCtx.lineWidth = 2.6;
      worldCtx.beginPath();
      worldCtx.moveTo(640, 0);
      worldCtx.lineTo(612, 82);
      worldCtx.lineTo(658, 154);
      worldCtx.lineTo(626, 236);
      worldCtx.stroke();
      worldCtx.restore();
    }

    // Center Megalithic Chaos Cave Gate Opening & TERRIFYING DEMONIC ONI SEAL DOORS!
    const cx = W * 0.5;
    const cy = 445;
    const archR = 118;
    const archY = cy - 26;
    const gateW = archR * 2;
    const gateH = 266;

    const clipCavernArch = (): void => {
      worldCtx.beginPath();
      worldCtx.arc(cx, archY, archR, Math.PI, 0);
      worldCtx.lineTo(cx + archR, cy + 124);
      worldCtx.lineTo(cx - archR, cy + 124);
      worldCtx.closePath();
    };

    // 1. Pitch-black Abyssal Cavern Interior + Jagged Obsidian Stalactite Fangs!
    worldCtx.save();
    clipCavernArch();
    worldCtx.fillStyle = '#020007';
    worldCtx.fill();
    worldCtx.clip();

    // Swirling blood-crimson & cursed-violet demonic miasma fog churning inside the abyss!
    const spread = crackProg * 86;
    if (crackProg > 0.01) {
      const miasmaG = worldCtx.createRadialGradient(cx, cy - 12, 10, cx, cy - 12, 185);
      miasmaG.addColorStop(0.0, `rgba(255, 64, 134, ${(crackProg * 0.62).toFixed(2)})`);
      miasmaG.addColorStop(0.42, `rgba(148, 22, 198, ${(crackProg * 0.48).toFixed(2)})`);
      miasmaG.addColorStop(1.0, 'rgba(6, 2, 14, 0)');
      worldCtx.fillStyle = miasmaG;
      worldCtx.fillRect(cx - archR, archY - archR, gateW, gateH + 40);

      // Jagged Obsidian Cave Stalactite Fangs hanging down from the dark upper vault!
      worldCtx.fillStyle = '#080412';
      worldCtx.beginPath();
      worldCtx.moveTo(cx - archR, archY - archR);
      for (const [fx, fy] of [
        [-94, -68],
        [-72, -104],
        [-54, -52],
        [-32, -108],
        [-14, -44],
        [4, -102],
        [24, -48],
        [48, -106],
        [68, -56],
        [92, -98],
      ]) {
        worldCtx.lineTo(cx + fx, archY + fy);
      }
      worldCtx.lineTo(cx + archR, archY - archR);
      worldCtx.closePath();
      worldCtx.fill();
    }

    // 2. TERRIFYING ANCIENT DRAGON-SLIT EYES WITH FIERY MOLTEN IRIS & TRAILING SPIRIT FLAMES!
    if (eyesOpen > 0.02) {
      const eyeH = 28 * eyesOpen;
      for (const side of [-1, 1]) {
        const ex = cx + side * 46;
        const ey = cy - 18;
        // Deep blood-crimson ocular aura + trailing flame wisp
        const eg = worldCtx.createRadialGradient(ex, ey, 3, ex, ey, 78);
        eg.addColorStop(0.0, `rgba(255, 192, 146, ${(0.95 * eyesOpen).toFixed(2)})`);
        eg.addColorStop(0.32, `rgba(236, 24, 78, ${(0.76 * eyesOpen).toFixed(2)})`);
        eg.addColorStop(0.68, `rgba(142, 12, 110, ${(0.32 * eyesOpen).toFixed(2)})`);
        eg.addColorStop(1.0, 'rgba(0,0,0,0)');
        worldCtx.fillStyle = eg;
        worldCtx.beginPath();
        worldCtx.arc(ex, ey, 78, 0, Math.PI * 2);
        worldCtx.fill();

        // Streaming crimson spirit-flame trails whipping from outer eye corners
        const wispWave = Math.sin(t * 14 + side * 2) * 7;
        worldCtx.fillStyle = `rgba(244, 42, 96, ${(0.62 * eyesOpen).toFixed(2)})`;
        worldCtx.beginPath();
        worldCtx.moveTo(ex + side * 20, ey - 8);
        worldCtx.quadraticCurveTo(ex + side * 46, ey - 18 + wispWave, ex + side * 70, ey - 24 + wispWave * 1.4);
        worldCtx.quadraticCurveTo(ex + side * 44, ey - 4 + wispWave * 0.5, ex + side * 18, ey + 3);
        worldCtx.closePath();
        worldCtx.fill();

        // Sharp demonic almond sclera + molten fiery orange-crimson iris!
        worldCtx.fillStyle = '#ffeef4';
        worldCtx.beginPath();
        worldCtx.moveTo(ex - side * 30, ey + 6);
        worldCtx.quadraticCurveTo(ex, ey - eyeH * 1.15, ex + side * 34, ey - 10);
        worldCtx.quadraticCurveTo(ex + side * 4, ey + eyeH * 0.72, ex - side * 30, ey + 6);
        worldCtx.closePath();
        worldCtx.fill();

        const irisG = worldCtx.createRadialGradient(ex + side * 2, ey - 1, 2, ex + side * 2, ey - 1, 14);
        irisG.addColorStop(0, '#fff4b8');
        irisG.addColorStop(0.45, '#ff3848');
        irisG.addColorStop(1, '#7a0422');
        worldCtx.fillStyle = irisG;
        worldCtx.beginPath();
        worldCtx.ellipse(ex + side * 2, ey - 1, 13, Math.max(3, eyeH * 0.58), 0, 0, Math.PI * 2);
        worldCtx.fill();

        // Razor-thin vertical obsidian dragon slit pupil!
        worldCtx.fillStyle = '#120008';
        worldCtx.beginPath();
        worldCtx.ellipse(ex + side * 2, ey - 1, 2.6, Math.max(2, eyeH * 0.54), 0, 0, Math.PI * 2);
        worldCtx.fill();
      }
    }

    // 3. MONUMENTAL ARCH-FITTED DEMONIC ONI OBSIDIAN & CURSED-BRONZE DOUBLE DOORS!
    // (Clipped inside the true stone archway so they slide authentically into the rock walls!)
    for (const side of [-1, 1]) {
      worldCtx.save();
      worldCtx.translate(cx + side * spread, cy);
      const dx = side < 0 ? -archR : 0;
      const dw = archR;
      const dg = worldCtx.createLinearGradient(dx, -148, dx + dw, 124);
      dg.addColorStop(0.0, '#2d233f');
      dg.addColorStop(0.35, '#191326');
      dg.addColorStop(0.75, '#100c1b');
      dg.addColorStop(1.0, '#07050e');
      worldCtx.fillStyle = dg;
      worldCtx.fillRect(dx, -148, dw, gateH + 14);

      // Forged Dark-Iron Horizontal Reinforcement Straps + Raised Iron Pyramid Studs!
      for (const sy of [-96, -24, 48, 102]) {
        worldCtx.fillStyle = '#241e30';
        worldCtx.fillRect(dx, sy, dw, 13);
        worldCtx.strokeStyle = '#090610';
        worldCtx.lineWidth = 1.4;
        worldCtx.strokeRect(dx, sy, dw, 13);
        // Specular bevel + iron pyramid studs along every band
        worldCtx.fillStyle = 'rgba(186, 154, 214, 0.22)';
        worldCtx.fillRect(dx, sy + 1, dw, 2);
        for (let sx = dx + 14; sx < dx + dw - 8; sx += 22) {
          worldCtx.fillStyle = '#584c6c';
          worldCtx.beginPath();
          worldCtx.arc(sx, sy + 6.5, 3.2, 0, Math.PI * 2);
          worldCtx.fill();
          worldCtx.fillStyle = '#120d1c';
          worldCtx.beginPath();
          worldCtx.arc(sx + 1, sy + 7.5, 1.5, 0, Math.PI * 2);
          worldCtx.fill();
        }
      }

      // Chiseled Recessed Obsidian Relief Panels with Cursed Ancient Kanji/Sigil Etchings!
      worldCtx.strokeStyle = 'rgba(154, 120, 194, 0.24)';
      worldCtx.lineWidth = 1.6;
      worldCtx.strokeRect(dx + 12, -80, dw - 24, 52);
      worldCtx.strokeRect(dx + 12, -6, dw - 24, 50);
      worldCtx.strokeRect(dx + 12, 65, dw - 24, 33);

      // SCULPTED DEMONIC ONI GUARDIAN RELIEF FACE SPLIT RIGHT DOWN THE CENTRAL SEAM!!
      // (As the doors split apart, the demonic face tears violently down the middle!)
      const oniCol = '#3b2e4c';
      const oniEdge = '#090512';
      worldCtx.fillStyle = oniCol;
      worldCtx.strokeStyle = oniEdge;
      worldCtx.lineWidth = 2.2;
      // Curved corrugated Demon Horn sweeping upward across upper door
      worldCtx.beginPath();
      worldCtx.moveTo(side * 16, -68);
      worldCtx.quadraticCurveTo(side * 58, -96, side * 78, -130);
      worldCtx.quadraticCurveTo(side * 42, -108, side * 12, -84);
      worldCtx.closePath();
      worldCtx.fill();
      worldCtx.stroke();
      // Armored Furrowed Oni Brow Plate & Cheek Fang Armor
      worldCtx.beginPath();
      worldCtx.moveTo(0, -68);
      worldCtx.lineTo(side * 52, -56);
      worldCtx.lineTo(side * 44, -18);
      worldCtx.lineTo(side * 58, 12);
      worldCtx.lineTo(side * 34, 42);
      worldCtx.lineTo(0, 48);
      worldCtx.closePath();
      worldCtx.fill();
      worldCtx.stroke();
      // Blazing Molten-Crimson Carved Oni Eye glowing hotter as the seal breaks!
      const sealHeat = 0.55 + crackProg * 0.45 + Math.sin(t * 9) * 0.12;
      worldCtx.fillStyle = `rgba(255, 62, 112, ${clamp(sealHeat, 0, 1).toFixed(2)})`;
      worldCtx.beginPath();
      worldCtx.moveTo(side * 10, -40);
      worldCtx.lineTo(side * 38, -48);
      worldCtx.lineTo(side * 28, -30);
      worldCtx.closePath();
      worldCtx.fill();
      worldCtx.fillStyle = '#fff2c8';
      worldCtx.beginPath();
      worldCtx.arc(side * 24, -40, 3.2, 0, Math.PI * 2);
      worldCtx.fill();
      // Snarling Bronze-Iron Demon Fangs biting across the lower jaw
      worldCtx.fillStyle = '#c4a678';
      for (const [fx, fy, fh] of [
        [8, 10, 18],
        [20, 8, 22],
        [33, 12, 15],
      ]) {
        worldCtx.beginPath();
        worldCtx.moveTo(side * (fx - 4), fy);
        worldCtx.lineTo(side * fx, fy + fh);
        worldCtx.lineTo(side * (fx + 4), fy);
        worldCtx.closePath();
        worldCtx.fill();
        worldCtx.stroke();
      }
      // Heavy Forged Bronze Demon-Ring Door Knocker hanging below the Oni jaw!
      const kx = side * 66;
      const ky = 22;
      worldCtx.fillStyle = '#5a4438';
      worldCtx.beginPath();
      worldCtx.arc(kx, ky - 8, 11, 0, Math.PI * 2);
      worldCtx.fill();
      worldCtx.stroke();
      worldCtx.strokeStyle = '#9e7a52';
      worldCtx.lineWidth = 4.2;
      worldCtx.beginPath();
      worldCtx.arc(kx, ky + 6, 13, 0, Math.PI * 2);
      worldCtx.stroke();

      // Blazing Arcane Mandala Seal Arcs & Cursed Rune Lines burning across the doors!
      const sealA = 0.52 + crackProg * 0.48;
      worldCtx.strokeStyle = `rgba(246, 98, 214, ${sealA.toFixed(2)})`;
      worldCtx.lineWidth = 2.6;
      worldCtx.beginPath();
      worldCtx.arc(0, -10, 74, side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, side < 0 ? Math.PI * 1.5 : Math.PI * 0.5);
      worldCtx.stroke();
      worldCtx.strokeStyle = `rgba(255, 196, 122, ${(sealA * 0.72).toFixed(2)})`;
      worldCtx.lineWidth = 1.4;
      worldCtx.beginPath();
      worldCtx.arc(0, -10, 62, side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, side < 0 ? Math.PI * 1.5 : Math.PI * 0.5);
      worldCtx.stroke();

      // Molten Glowing Split-Edge Seam Burning White-Hot!
      if (crackProg > 0.03) {
        worldCtx.strokeStyle = `rgba(255, 198, 244, ${clamp(crackProg * 1.3, 0, 1).toFixed(2)})`;
        worldCtx.lineWidth = 3.8;
        worldCtx.beginPath();
        worldCtx.moveTo(0, -148);
        worldCtx.lineTo(0, 124);
        worldCtx.stroke();
      }
      worldCtx.restore();
    }
    worldCtx.restore();

    // 4. VOLUMETRIC CRIMSON-VIOLET ENERGY RAYS & BILLOWING CURSED MIASMA POURING DOWN THE STAIRS!
    if (crackProg > 0.02) {
      worldCtx.save();
      for (let r = -3; r <= 3; r++) {
        const ang = r * 0.22 + Math.sin(t * 2 + r) * 0.04;
        const rayG = worldCtx.createLinearGradient(cx, cy - 10, cx + Math.sin(ang) * 460, cy - 10 + Math.cos(ang) * 340);
        rayG.addColorStop(0, `rgba(255, 146, 224, ${(crackProg * 0.38).toFixed(2)})`);
        rayG.addColorStop(0.45, `rgba(196, 42, 168, ${(crackProg * 0.18).toFixed(2)})`);
        rayG.addColorStop(1, 'rgba(110, 16, 160, 0)');
        worldCtx.fillStyle = rayG;
        worldCtx.beginPath();
        worldCtx.moveTo(cx - 12, cy - 28);
        worldCtx.lineTo(cx + 12, cy - 28);
        worldCtx.lineTo(cx + Math.sin(ang + 0.13) * 540, cy + 290);
        worldCtx.lineTo(cx + Math.sin(ang - 0.13) * 540, cy + 290);
        worldCtx.closePath();
        worldCtx.fill();
      }
      if (this.glowViolet) {
        worldCtx.globalAlpha = crackProg * 0.88;
        worldCtx.drawImage(this.glowViolet, cx - 360, cy - 340, 720, 680);
      }
      // Billowing dark cursed purple-crimson miasma mist rolling out over the temple stairs!
      for (let m = 0; m < 6; m++) {
        const mf = ((t * 0.35 + m * 0.17) % 1);
        const mx = cx + Math.sin(m * 2.1 + t) * (40 + mf * 165);
        const my = 550 + mf * 140;
        const mr = 42 + mf * 68;
        const mg = worldCtx.createRadialGradient(mx, my, 4, mx, my, mr);
        mg.addColorStop(0, `rgba(176, 46, 212, ${((1 - mf) * crackProg * 0.34).toFixed(2)})`);
        mg.addColorStop(1, 'rgba(40, 10, 64, 0)');
        worldCtx.fillStyle = mg;
        worldCtx.beginPath();
        worldCtx.arc(mx, my, mr, 0, Math.PI * 2);
        worldCtx.fill();
      }
      worldCtx.restore();
    }

    // 5. BURNING CURSED *OFUDA* SEAL TALISMANS & CRISSCROSSED IRON CHAINS SNAPPING UNDER TENSION!
    if (crackProg < 0.18) {
      // Intact taut crisscrossed heavy iron sealing chains straining & glowing red-hot right before snapping!
      const strain = clamp(crackProg / 0.18, 0, 1);
      for (const [ax, ay, bx, by] of [
        [cx - 144, cy - 52, cx + 144, cy + 36],
        [cx + 144, cy - 52, cx - 144, cy + 36],
      ]) {
        for (let lk = 0; lk < 15; lk++) {
          const lf = lk / 14;
          const lx = lerp(ax, bx, lf);
          const ly = lerp(ay, by, lf) + Math.sin(t * 70 + lk) * strain * 2.4;
          worldCtx.save();
          worldCtx.translate(lx, ly);
          worldCtx.rotate(Math.atan2(by - ay, bx - ax) + (lk % 2) * 0.5);
          worldCtx.strokeStyle = strain > 0.55 && lk >= 5 && lk <= 9 ? '#ff7854' : lk % 2 === 0 ? '#7684a0' : '#3e485e';
          worldCtx.lineWidth = 3.6;
          worldCtx.beginPath();
          worldCtx.ellipse(0, 0, 9.5, 5.2, 0, 0, Math.PI * 2);
          worldCtx.stroke();
          worldCtx.restore();
        }
      }
      // Glowing cursed paper *Ofuda* binding talismans burning bright crimson across the seam!
      for (const oy of [-86, -12, 58]) {
        worldCtx.save();
        worldCtx.translate(cx, cy + oy);
        worldCtx.rotate(oy * 0.002);
        worldCtx.fillStyle = '#f4e4c4';
        worldCtx.strokeStyle = '#ff3864';
        worldCtx.lineWidth = 1.8;
        worldCtx.fillRect(-34, -8, 68, 16);
        worldCtx.strokeRect(-34, -8, 68, 16);
        worldCtx.fillStyle = '#a8122e';
        worldCtx.fillRect(-20, -3, 40, 2);
        worldCtx.fillRect(-14, 2, 28, 2);
        worldCtx.restore();
      }
    } else {
      // Snapped Articulated Heavy Iron Chains whipping wildly outward from both monolith anchor rings!
      for (const side of [-1, 1]) {
        const sw = Math.sin(t * 8.2 + side) * 26 * crackProg;
        const ax = cx + side * 144;
        const ay = cy - 52;
        const bx = cx + side * (126 + sw);
        const by = cy + 78;
        for (let lk = 0; lk < 10; lk++) {
          const lf = lk / 9;
          const lx = lerp(ax, bx, lf) + Math.sin(lf * Math.PI) * side * -14;
          const ly = lerp(ay, by, lf) + Math.sin(lf * Math.PI) * 12;
          worldCtx.save();
          worldCtx.translate(lx, ly);
          worldCtx.rotate(side * 0.28 + (lk % 2) * 0.55);
          worldCtx.strokeStyle = lk > 7 ? '#ff8e62' : lk % 2 === 0 ? '#7684a0' : '#3a4458';
          worldCtx.lineWidth = 3.5;
          worldCtx.beginPath();
          worldCtx.ellipse(0, 0, 5.8, 9.8, 0, 0, Math.PI * 2);
          worldCtx.stroke();
          worldCtx.restore();
        }
      }
    }

    // 6. Levitating Shattered Basalt Rock Shards & Glowing Crimson-Violet Embers pulled skyward!
    if (crackProg > 0.05) {
      for (const sh of this.floatingShards) {
        const rise = ((t * sh.spd + sh.ph * 40) % 420);
        const sx = sh.x + Math.sin(t * 2.2 + sh.ph) * 14;
        const sy = 640 - rise;
        const al = clamp(crackProg * Math.sin((rise / 420) * Math.PI), 0, 0.92);
        worldCtx.save();
        worldCtx.globalAlpha = al;
        worldCtx.translate(sx, sy);
        worldCtx.rotate(sh.rot + t * 0.9);
        worldCtx.fillStyle = '#251e38';
        worldCtx.strokeStyle = 'rgba(240, 128, 255, 0.72)';
        worldCtx.lineWidth = 1.3;
        worldCtx.beginPath();
        worldCtx.moveTo(-sh.sz, -sh.sz * 0.4);
        worldCtx.lineTo(sh.sz * 0.3, -sh.sz * 0.9);
        worldCtx.lineTo(sh.sz, sh.sz * 0.2);
        worldCtx.lineTo(-sh.sz * 0.2, sh.sz * 0.8);
        worldCtx.closePath();
        worldCtx.fill();
        worldCtx.stroke();
        worldCtx.restore();
      }
    }
    worldCtx.restore();

    if (u > 0.88) {
      fgCtx.fillStyle = `rgba(3,5,10,${((u - 0.88) / 0.12).toFixed(2)})`;
      fgCtx.fillRect(0, 0, W, H);
    }
  }

  // ===========================================================================
  // SHOT 4: THEATRICAL "END OF CHAPTER 1" TITLE CARD
  // ===========================================================================
  private renderShot4TitleCard(
    worldCtx: CanvasRenderingContext2D,
    fgCtx: CanvasRenderingContext2D,
    W: number,
    H: number,
    u: number,
  ): void {
    worldCtx.fillStyle = '#03050a';
    worldCtx.fillRect(0, 0, W, H);
    const alpha = u < 0.2 ? u / 0.2 : u > 0.82 ? (1 - u) / 0.18 : 1;
    const scale = lerp(0.95, 1.04, u);

    this.drawSakuraPetals(fgCtx, alpha * 0.58);

    fgCtx.save();
    fgCtx.globalAlpha = clamp(alpha, 0, 1);
    fgCtx.translate(W * 0.5, H * 0.5);
    fgCtx.scale(scale, scale);

    fgCtx.fillStyle = '#d4a8ff';
    fgCtx.font = '800 14px -apple-system, BlinkMacSystemFont, sans-serif';
    fgCtx.textAlign = 'center';
    fgCtx.fillText('E N D   O F   C H A P T E R   1', 0, -44);

    const tg = fgCtx.createLinearGradient(0, -24, 0, 32);
    tg.addColorStop(0, '#fffaf0');
    tg.addColorStop(0.55, '#ffd878');
    tg.addColorStop(1, '#d68a3e');
    fgCtx.fillStyle = tg;
    fgCtx.font = '900 66px -apple-system, BlinkMacSystemFont, sans-serif';
    fgCtx.fillText('MYTHSBORN', 0, 22);

    fgCtx.strokeStyle = 'rgba(255, 214, 130, 0.45)';
    fgCtx.lineWidth = 1.5;
    fgCtx.beginPath();
    fgCtx.moveTo(-140, 48);
    fgCtx.lineTo(140, 48);
    fgCtx.stroke();
    fgCtx.restore();
  }

  // ===========================================================================
  // SHOT 5: POST-CREDITS RAINY CANYON RIVERBANK (+ LIVE PIXIJS GPU STORM WATER!)
  // ===========================================================================
  private renderShot5StormRiverbank(
    worldCtx: CanvasRenderingContext2D,
    fgCtx: CanvasRenderingContext2D,
    postFxCtx: CanvasRenderingContext2D,
    W: number,
    H: number,
    u: number,
    t: number,
    dt: number,
    setGpuWaterAt: (
      y: number | null,
      driftX?: number,
      screenWaterfalls?: ReadonlyArray<{ x: number; topY: number; bottomY: number; width: number }>,
    ) => void,
  ): void {
    // Double-pulse cinematic lightning flash (primary bolt + crisp after-flash)
    const flash1 = u > 0.44 && u < 0.52 ? Math.sin(((u - 0.44) / 0.08) * Math.PI) : 0;
    const flash2 = u > 0.54 && u < 0.58 ? Math.sin(((u - 0.54) / 0.04) * Math.PI) * 0.65 : 0;
    const lightningFlash = Math.max(flash1, flash2);

    // 1. Matte-painted 4-Layer Stormy Midnight Canyon Gorge on #world-canvas!
    if (this.stormRiverbankBg) {
      worldCtx.drawImage(this.stormRiverbankBg, 0, 0);
    }

    // Dynamic Multi-Branching Lightning Flash illuminating the storm sky & reflected LIVE in PixiJS GPU Water!!
    if (lightningFlash > 0.05) {
      worldCtx.save();
      worldCtx.fillStyle = `rgba(196, 178, 255, ${(lightningFlash * 0.36).toFixed(2)})`;
      worldCtx.fillRect(0, 0, W, 488);
      worldCtx.lineCap = 'round';
      worldCtx.strokeStyle = `rgba(210, 178, 255, ${(lightningFlash * 0.58).toFixed(2)})`;
      worldCtx.lineWidth = 11;
      worldCtx.beginPath();
      worldCtx.moveTo(892, 18);
      worldCtx.lineTo(848, 128);
      worldCtx.lineTo(896, 204);
      worldCtx.lineTo(852, 322);
      worldCtx.lineTo(874, 412);
      worldCtx.stroke();
      // Secondary jagged lightning branches
      worldCtx.lineWidth = 3.4;
      worldCtx.beginPath();
      worldCtx.moveTo(848, 128);
      worldCtx.lineTo(784, 194);
      worldCtx.lineTo(756, 252);
      worldCtx.moveTo(896, 204);
      worldCtx.lineTo(962, 266);
      worldCtx.moveTo(852, 322);
      worldCtx.lineTo(806, 376);
      worldCtx.stroke();
      worldCtx.strokeStyle = `rgba(255, 252, 255, ${lightningFlash.toFixed(2)})`;
      worldCtx.lineWidth = 2.8;
      worldCtx.beginPath();
      worldCtx.moveTo(892, 18);
      worldCtx.lineTo(848, 128);
      worldCtx.lineTo(896, 204);
      worldCtx.lineTo(852, 322);
      worldCtx.lineTo(874, 412);
      worldCtx.stroke();
      worldCtx.restore();
    }

    // Wind-Swept Gorge Rain-Mist Sheets Drifting Across the Canyon (reflected LIVE in GPU Water!)
    worldCtx.save();
    for (let m = 0; m < 5; m++) {
      const mxPos = ((m * 310 - t * (34 + m * 7)) % (W + 440) + (W + 440)) % (W + 440) - 220;
      const myPos = 442 + (m % 2) * 24;
      const mg = worldCtx.createRadialGradient(mxPos, myPos, 10, mxPos, myPos, 210);
      mg.addColorStop(0, `rgba(162, 196, 236, ${(0.14 + lightningFlash * 0.14).toFixed(2)})`);
      mg.addColorStop(1, 'rgba(110, 142, 188, 0)');
      worldCtx.fillStyle = mg;
      worldCtx.fillRect(mxPos - 210, myPos - 64, 420, 128);
    }
    worldCtx.restore();

    // Warm Brazier Firelight Reflection Glow on #world-canvas right above the waterline so GPU Water reflects it!
    if (this.glowAmber) {
      const flick = 0.32 + Math.sin(t * 17) * 0.08 + Math.cos(t * 29) * 0.05;
      worldCtx.save();
      worldCtx.globalAlpha = flick;
      worldCtx.drawImage(this.glowAmber, 744 - 135, 396 - 135, 270, 270);
      worldCtx.restore();
    }

    // 2. REAL PixiJS WebGL Ultra-Realistic GPU Storm River Water (y = 486) + OUR EXACT REAL GPU WATERFALLS!!
    // (Uses the exact same ANIME_WATERFALL_FRAGMENT Moonlit Night WebGL Shader developed for Area 11/12!)
    setGpuWaterAt(486, t * 58, [
      { x: 252, topY: 304, bottomY: 494, width: 46 },
      { x: 612, topY: 276, bottomY: 494, width: 62 },
      { x: 1036, topY: 292, bottomY: 494, width: 42 },
    ]);

    // 3. Foreground Photorealistic Wet Riverbank, Wrecked Skiff, Flickering Kagaribi Brazier, Kurogane & Shadow Master!
    fgCtx.save();
    if (this.stormRiverbankFg) {
      fgCtx.drawImage(this.stormRiverbankFg, 0, 0);
    }

    // Live Animated Shoreline Whitewater Surf Waves Lapping Rhythmically Against the Wrecked Boat & Wet Pebbles!
    fgCtx.save();
    const surfShift = Math.sin(t * 3.1) * 5;
    fgCtx.strokeStyle = `rgba(218, 244, 255, ${(0.44 + Math.sin(t * 3.1) * 0.16).toFixed(2)})`;
    fgCtx.lineWidth = 2.2;
    fgCtx.beginPath();
    fgCtx.moveTo(14, 520 + surfShift * 0.5);
    fgCtx.quadraticCurveTo(96, 512 - surfShift * 0.4, 178, 526 + surfShift * 0.6);
    fgCtx.quadraticCurveTo(246, 536 + surfShift * 0.4, 314, 518 - surfShift * 0.5);
    fgCtx.stroke();
    fgCtx.strokeStyle = `rgba(182, 224, 255, ${(0.24 + Math.cos(t * 2.5) * 0.1).toFixed(2)})`;
    fgCtx.lineWidth = 1.4;
    fgCtx.beginPath();
    fgCtx.moveTo(26, 528 - surfShift * 0.4);
    fgCtx.quadraticCurveTo(138, 534 + surfShift * 0.5, 278, 532 - surfShift * 0.4);
    fgCtx.stroke();
    fgCtx.restore();

    // Live Wind-Whipping Soaked Torn Crimson Banner on the Wrecked River Skiff (outline-free, realistic fabric folds!)
    fgCtx.save();
    const bw1 = Math.sin(t * 11.5) * 9;
    const bw2 = Math.cos(t * 15.2) * 12;
    const banG = fgCtx.createLinearGradient(132, 468, 72, 492);
    banG.addColorStop(0.0, '#6a1220');
    banG.addColorStop(0.55, '#460c16');
    banG.addColorStop(1.0, '#24070e');
    fgCtx.fillStyle = banG;
    fgCtx.beginPath();
    fgCtx.moveTo(132, 468);
    fgCtx.quadraticCurveTo(106, 464 + bw1 * 0.5, 76, 474 + bw2);
    fgCtx.lineTo(86, 484 + bw1);
    fgCtx.lineTo(74, 492 + bw2 * 0.8);
    fgCtx.quadraticCurveTo(104, 486 + bw1 * 0.4, 132, 486);
    fgCtx.closePath();
    fgCtx.fill();
    // Subtle wet moonlight specular highlight across the billowing crimson cloth fold
    fgCtx.strokeStyle = 'rgba(220, 148, 168, 0.24)';
    fgCtx.lineWidth = 1.2;
    fgCtx.beginPath();
    fgCtx.moveTo(130, 470);
    fgCtx.quadraticCurveTo(106, 466 + bw1 * 0.5, 80, 475 + bw2 * 0.9);
    fgCtx.stroke();
    fgCtx.restore();

    // LIVE Wind-Swaying Realistic Multi-Tone Waterfront Reeds & Dark Cattails!
    fgCtx.save();
    fgCtx.lineCap = 'round';
    for (let i = 0; i < 32; i++) {
      const rx = 204 + i * 15 + (i % 3) * 3;
      const ry = 532 - (i > 22 ? 18 : 0) + (i % 2) * 9;
      const gust = Math.sin(t * 6.8 + i * 0.7) * 9 + Math.sin(t * 11.2 + i) * 3.5;
      const h = 24 + (i % 5) * 9;
      const tipX = rx - 20 - (i % 4) * 7 + gust;
      const tipY = ry - h + Math.abs(gust) * 0.3;
      fgCtx.strokeStyle = i % 3 === 0 ? 'rgba(26, 56, 48, 0.82)' : i % 3 === 1 ? 'rgba(14, 34, 32, 0.88)' : 'rgba(42, 74, 62, 0.62)';
      fgCtx.lineWidth = 1.1 + (i % 2) * 0.7;
      fgCtx.beginPath();
      fgCtx.moveTo(rx, ry + 8);
      fgCtx.quadraticCurveTo(rx - 9 + gust * 0.4, ry - h * 0.45, tipX, tipY);
      fgCtx.stroke();
      if (i % 6 === 1) {
        fgCtx.strokeStyle = '#241816';
        fgCtx.lineWidth = 3.6;
        fgCtx.beginPath();
        fgCtx.moveTo(lerp(rx, tipX, 0.72), lerp(ry, tipY, 0.72));
        fgCtx.lineTo(lerp(rx, tipX, 0.94), lerp(ry, tipY, 0.94));
        fgCtx.stroke();
      }
    }
    fgCtx.restore();

    // LIVE Flickering Cliffside Iron Fire-Brazier (*Kagaribi*) at (744, 392) casting warm firelight on wet stones!
    const bx = 744;
    const by = 392;
    const fireFlick = 0.85 + Math.sin(t * 18.5) * 0.14 + Math.cos(t * 31.2) * 0.08;
    // Warm flickering orange-amber firelight spill bouncing across the wet basalt cliff & Kurogane's puddles!
    if (this.glowAmber) {
      fgCtx.save();
      fgCtx.globalAlpha = 0.62 * fireFlick;
      fgCtx.drawImage(this.glowAmber, bx - 145, by - 145, 290, 290);
      fgCtx.globalAlpha = 0.22 * fireFlick;
      fgCtx.drawImage(this.glowAmber, 520 - 150, 514 - 45, 300, 90);
      fgCtx.restore();
    }
    // Layered wind-bent leaping crimson/amber/white flames inside the iron brazier basket
    fgCtx.save();
    for (let fl = 0; fl < 3; fl++) {
      const fH = (26 - fl * 6) * fireFlick;
      const fW = 13 - fl * 3.2;
      const windLean = -14 - Math.sin(t * 14 + fl * 2.1) * 7;
      fgCtx.fillStyle = fl === 0 ? 'rgba(235, 58, 32, 0.86)' : fl === 1 ? 'rgba(255, 168, 52, 0.92)' : '#fff6d4';
      fgCtx.beginPath();
      fgCtx.moveTo(bx - fW, by + 2);
      fgCtx.quadraticCurveTo(bx - fW * 0.5 + windLean * 0.5, by - fH * 0.65, bx + windLean, by - fH);
      fgCtx.quadraticCurveTo(bx + fW * 0.6 + windLean * 0.3, by - fH * 0.55, bx + fW, by + 2);
      fgCtx.closePath();
      fgCtx.fill();
    }
    // Wind-blown glowing fire embers streaking diagonally left through the pouring rain!
    for (let em = 0; em < 12; em++) {
      const cyc = ((t * 0.85 + em * 0.083) % 1);
      const ex = bx - cyc * (180 + (em % 4) * 55) + Math.sin(t * 9 + em) * 6;
      const ey = by - 8 - cyc * (32 + (em % 3) * 18) + cyc * cyc * 44;
      fgCtx.fillStyle = `rgba(255, ${140 + (em % 3) * 35}, 72, ${((1 - cyc) * 0.85).toFixed(2)})`;
      fgCtx.beginPath();
      fgCtx.arc(ex, ey, 1.4 + (1 - cyc) * 1.4, 0, Math.PI * 2);
      fgCtx.fill();
    }
    fgCtx.restore();

    // LIVE Expanding Raindrop Rings Inside the Glistening Rainwater Puddles Under Kurogane!
    fgCtx.save();
    for (const [px, py, ph] of [
      [442, 514, 0.0],
      [482, 516, 0.35],
      [348, 525, 0.68],
      [564, 512, 0.18],
      [874, 434, 0.52],
    ]) {
      const cyc = ((t * 1.35 + ph) % 1);
      fgCtx.strokeStyle = `rgba(214, 236, 255, ${((1 - cyc) * 0.48).toFixed(2)})`;
      fgCtx.lineWidth = 1.1;
      fgCtx.beginPath();
      fgCtx.ellipse(px, py, 2 + cyc * 16, 0.8 + cyc * 3.6, 0, 0, Math.PI * 2);
      fgCtx.stroke();
    }
    fgCtx.restore();

    // Soft atmospheric lightning specular sheen illuminating the wet volcanic shore & puddles (NO hard cartoon stroke!)
    if (lightningFlash > 0.08) {
      fgCtx.save();
      const lWash = fgCtx.createRadialGradient(640, 460, 20, 640, 520, 560);
      lWash.addColorStop(0.0, `rgba(210, 218, 255, ${(lightningFlash * 0.24).toFixed(2)})`);
      lWash.addColorStop(0.6, `rgba(164, 178, 238, ${(lightningFlash * 0.10).toFixed(2)})`);
      lWash.addColorStop(1.0, 'rgba(80, 100, 160, 0)');
      fgCtx.fillStyle = lWash;
      fgCtx.fillRect(150, 410, 1130, 310);
      fgCtx.restore();
    }

    // Soft Grounded Contact Shadow right under Real Commander Kurogane's kneeling knees & planted katana on wet pebbles!
    const kSh = fgCtx.createRadialGradient(458, 515, 6, 458, 515, 58);
    kSh.addColorStop(0, 'rgba(2, 4, 10, 0.84)');
    kSh.addColorStop(0.65, 'rgba(4, 6, 14, 0.48)');
    kSh.addColorStop(1, 'rgba(4, 6, 14, 0)');
    fgCtx.fillStyle = kSh;
    fgCtx.beginPath();
    fgCtx.ellipse(458, 515, 58, 12, 0, 0, Math.PI * 2);
    fgCtx.fill();

    // BRAND-NEW SEPARATELY DEVELOPED MYSTERIOUS FACELESS SHADOW MASTER standing on the wet cliff ledge!
    // (Face 100% hidden beneath his low-tilted lacquered Roningasa war-hat & shadowed cowl!)
    const masterSpeakBlend = smoothstep(32.0, 32.9, t);
    this.shadowMaster.render(fgCtx, {
      x: 858,
      y: 434,
      scale: 1.06,
      facing: -1,
      time: t,
      lightningFlash,
      fireGlow: 0.72 * fireFlick,
      isSpeaking: t >= 32.3,
      speakBlend: masterSpeakBlend,
    });
    fgCtx.restore();

    // Sync OUR REAL DEVELOPED COMMANDER KUROGANE SVG RIG kneeling injured on the wet volcanic PBR shore!
    this.opts.onSyncRealCast?.({ shot: 5, u, t, dt, panX: 0, lightningFlash, postFxCtx, voiceSpeaking: this.voices?.isActivelySpeaking() ?? null });

    // 3-Depth Slanted Storm Rain + Live Raindrop Splash Ripples rendered ON #finale-post-fx-canvas (ABOVE Kurogane & Shadow Master!)
    postFxCtx.save();
    for (let d = 0; d < 3; d++) {
      postFxCtx.strokeStyle =
        d === 0
          ? 'rgba(148, 182, 224, 0.18)'
          : d === 1
            ? 'rgba(186, 218, 250, 0.34)'
            : 'rgba(226, 242, 255, 0.52)';
      postFxCtx.lineWidth = d === 0 ? 0.9 : d === 1 ? 1.25 : 1.7;
      postFxCtx.beginPath();
      for (const r of this.raindrops) {
        if (r.depth !== d) continue;
        postFxCtx.moveTo(r.x, r.y);
        postFxCtx.lineTo(r.x - r.len * 0.24, r.y + r.len);
      }
      postFxCtx.stroke();
    }
    // Micro raindrop rebound splashes bouncing physically off Kurogane's Kabuto/shoulders & Shadow Master's Roningasa hat!
    for (const [sx, sy, ph] of [
      [458, 412, 0.1],
      [436, 434, 0.52],
      [476, 438, 0.84],
      [856, 244, 0.25],
      [828, 256, 0.68],
      [884, 258, 0.41],
    ]) {
      const cyc = (t * 2.6 + ph) % 1;
      const al = (1 - cyc) * 0.62;
      postFxCtx.strokeStyle = `rgba(220, 240, 255, ${al.toFixed(2)})`;
      postFxCtx.lineWidth = 1.1;
      postFxCtx.beginPath();
      postFxCtx.moveTo(sx - cyc * 6, sy - Math.sin(cyc * Math.PI) * 5);
      postFxCtx.lineTo(sx - cyc * 9, sy - Math.sin(cyc * Math.PI) * 7);
      postFxCtx.moveTo(sx + cyc * 5, sy - Math.sin(cyc * Math.PI) * 4);
      postFxCtx.lineTo(sx + cyc * 8, sy - Math.sin(cyc * Math.PI) * 6);
      postFxCtx.stroke();
    }
    for (const sp of this.rainSplashes) {
      const su = sp.life / sp.maxLife;
      postFxCtx.strokeStyle = `rgba(218, 242, 255, ${((1 - su) * 0.58).toFixed(2)})`;
      postFxCtx.lineWidth = 1.2;
      postFxCtx.beginPath();
      postFxCtx.ellipse(sp.x, sp.y, 2 + su * 10, 1 + su * 2.8, 0, 0, Math.PI * 2);
      postFxCtx.stroke();
    }
    postFxCtx.restore();

    if (u < 0.08) {
      postFxCtx.fillStyle = `rgba(3,5,10,${(1 - u / 0.08).toFixed(2)})`;
      postFxCtx.fillRect(0, 0, W, H);
    } else if (u > 0.90) {
      postFxCtx.fillStyle = `rgba(3,5,10,${((u - 0.90) / 0.10).toFixed(2)})`;
      postFxCtx.fillRect(0, 0, W, H);
    }
  }

  // ===========================================================================
  // SHOT 6: THEATRICAL ANIME "TO BE CONTINUED..." CLIFFHANGER CLIP!
  // ===========================================================================
  private renderShot6ToBeContinued(
    worldCtx: CanvasRenderingContext2D,
    postFxCtx: CanvasRenderingContext2D,
    W: number,
    H: number,
    u: number,
    t: number,
  ): void {
    // 1. Deep Obsidian-Amethyst Void Backdrop with Breathing Forbidden Mountain Glow!
    const bgG = worldCtx.createRadialGradient(W * 0.5, H * 0.52, 24, W * 0.5, H * 0.52, W * 0.62);
    bgG.addColorStop(0.0, '#180c2c');
    bgG.addColorStop(0.45, '#0a0718');
    bgG.addColorStop(1.0, '#020308');
    worldCtx.fillStyle = bgG;
    worldCtx.fillRect(0, 0, W, H);

    const reveal = smoothstep(0.08, 0.28, u);
    const fadeOut = u > 0.86 ? 1 - (u - 0.86) / 0.14 : 1;
    const vis = reveal * fadeOut;

    // Ghosted Vertical Chaos Cave Key Emblem pulsing subtly behind the "TO BE CONTINUED..." title!
    if (vis > 0.01) {
      worldCtx.save();
      worldCtx.translate(W * 0.5, H * 0.5);
      worldCtx.scale(lerp(0.92, 1.04, u), lerp(0.92, 1.04, u));
      if (this.glowViolet) {
        const gr = 240 + Math.sin(t * 3.2) * 18;
        worldCtx.globalAlpha = vis * 0.42;
        worldCtx.drawImage(this.glowViolet, -gr, -gr, gr * 2, gr * 2);
      }
      // Subtle filigree Chaos Key silhouette rising vertically behind the typography
      worldCtx.globalAlpha = vis * 0.16;
      worldCtx.strokeStyle = '#d8a6ff';
      worldCtx.lineWidth = 2.4;
      worldCtx.beginPath();
      worldCtx.arc(0, -118, 42, 0, Math.PI * 2);
      worldCtx.stroke();
      worldCtx.lineWidth = 1.4;
      worldCtx.beginPath();
      worldCtx.arc(0, -118, 30, 0, Math.PI * 2);
      worldCtx.stroke();
      // Vertical shaft + ancient teeth
      worldCtx.lineWidth = 3.0;
      worldCtx.beginPath();
      worldCtx.moveTo(0, -76);
      worldCtx.lineTo(0, 148);
      worldCtx.moveTo(0, 96);
      worldCtx.lineTo(28, 96);
      worldCtx.lineTo(28, 112);
      worldCtx.lineTo(14, 112);
      worldCtx.lineTo(14, 126);
      worldCtx.lineTo(32, 126);
      worldCtx.lineTo(32, 144);
      worldCtx.lineTo(0, 144);
      worldCtx.stroke();
      // Glowing Amethyst Chaos Crystal Diamond at the Key Bow
      worldCtx.globalAlpha = vis * (0.48 + Math.sin(t * 6.5) * 0.16);
      worldCtx.fillStyle = '#f0a6ff';
      worldCtx.beginPath();
      worldCtx.moveTo(0, -138);
      worldCtx.lineTo(16, -118);
      worldCtx.lineTo(0, -98);
      worldCtx.lineTo(-16, -118);
      worldCtx.closePath();
      worldCtx.fill();
      worldCtx.restore();
    }

    // Colliding Chapter 1 Sakura Petals + Chapter 2 Rising Violet-Crimson Chaos Embers!
    this.drawSakuraPetals(postFxCtx, vis * 0.56);
    postFxCtx.save();
    postFxCtx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 34; i++) {
      const cyc = (t * 0.34 + i * 0.17) % 1;
      const ex = ((i * 137) % W) + Math.sin(t * 1.8 + i) * 28;
      const ey = H - 30 - cyc * (H - 80);
      const ea = Math.sin(cyc * Math.PI) * vis * 0.78;
      postFxCtx.fillStyle =
        i % 3 === 0
          ? `rgba(255, 198, 112, ${ea.toFixed(2)})`
          : i % 3 === 1
            ? `rgba(226, 124, 255, ${ea.toFixed(2)})`
            : `rgba(255, 92, 138, ${ea.toFixed(2)})`;
      postFxCtx.beginPath();
      postFxCtx.arc(ex, ey, 1.5 + (i % 3) * 0.9, 0, Math.PI * 2);
      postFxCtx.fill();
    }
    postFxCtx.restore();

    // 2. DRAMATIC HORIZONTAL KATANA LIGHT-SLASH REVEAL (u = 0.05..0.24)!
    if (u >= 0.05 && u <= 0.28) {
      const slU = clamp((u - 0.05) / 0.23, 0, 1);
      const slAlpha = Math.sin(slU * Math.PI);
      const slashW = lerp(80, W * 0.92, smoothstep(0, 0.45, slU));
      postFxCtx.save();
      postFxCtx.globalCompositeOperation = 'lighter';
      const slG = postFxCtx.createLinearGradient(W * 0.5 - slashW * 0.5, H * 0.5, W * 0.5 + slashW * 0.5, H * 0.5);
      slG.addColorStop(0.0, 'rgba(208, 118, 255, 0)');
      slG.addColorStop(0.28, `rgba(255, 206, 128, ${(slAlpha * 0.85).toFixed(2)})`);
      slG.addColorStop(0.5, `rgba(255, 252, 255, ${slAlpha.toFixed(2)})`);
      slG.addColorStop(0.72, `rgba(226, 134, 255, ${(slAlpha * 0.85).toFixed(2)})`);
      slG.addColorStop(1.0, 'rgba(208, 118, 255, 0)');
      postFxCtx.fillStyle = slG;
      postFxCtx.beginPath();
      postFxCtx.moveTo(W * 0.5 - slashW * 0.5, H * 0.5);
      postFxCtx.lineTo(W * 0.5, H * 0.5 - 5.5 * slAlpha);
      postFxCtx.lineTo(W * 0.5 + slashW * 0.5, H * 0.5);
      postFxCtx.lineTo(W * 0.5, H * 0.5 + 5.5 * slAlpha);
      postFxCtx.closePath();
      postFxCtx.fill();
      postFxCtx.restore();
    }

    // 3. HERO CINEMA TYPOGRAPHY — "TO BE CONTINUED..." WITH ANIMATED METALLIC GOLD SWEEP!
    if (vis > 0.01) {
      const textScale = lerp(0.95, 1.05, u);
      postFxCtx.save();
      postFxCtx.globalAlpha = clamp(vis, 0, 1);
      postFxCtx.translate(W * 0.5, H * 0.5);
      postFxCtx.scale(textScale, textScale);
      postFxCtx.textAlign = 'center';

      // Top Eyebrow Subtitle
      postFxCtx.fillStyle = '#d8a6ff';
      postFxCtx.font = '800 13px -apple-system, BlinkMacSystemFont, sans-serif';
      postFxCtx.fillText('M Y T H S B O R N   •   C H A P T E R   2   A W A I T S', 0, -54);

      // Main Hero Title: "TO BE CONTINUED..." with Animated Specular Gold Shimmer Sweep!
      const sweepX = lerp(-480, 480, clamp((u - 0.16) / 0.64, 0, 1));
      const titleG = postFxCtx.createLinearGradient(sweepX - 180, -34, sweepX + 180, 28);
      titleG.addColorStop(0.0, '#ffd982');
      titleG.addColorStop(0.35, '#f0a64c');
      titleG.addColorStop(0.5, '#fffdf4');
      titleG.addColorStop(0.68, '#f0a8ff');
      titleG.addColorStop(1.0, '#ffd982');

      postFxCtx.save();
      postFxCtx.shadowColor = 'rgba(196, 102, 255, 0.58)';
      postFxCtx.shadowBlur = 28;
      postFxCtx.fillStyle = titleG;
      postFxCtx.font = '900 58px -apple-system, BlinkMacSystemFont, sans-serif';
      postFxCtx.fillText('TO BE CONTINUED...', 0, 14);
      postFxCtx.restore();

      // Twin Ornamental Golden Divider Lines + Glowing Central Chaos Crystal Diamond!
      const lineW = lerp(40, 230, smoothstep(0.14, 0.42, u));
      const divG = postFxCtx.createLinearGradient(-lineW, 44, lineW, 44);
      divG.addColorStop(0.0, 'rgba(255, 214, 130, 0)');
      divG.addColorStop(0.35, 'rgba(255, 214, 130, 0.78)');
      divG.addColorStop(0.5, 'rgba(244, 178, 255, 0.95)');
      divG.addColorStop(0.65, 'rgba(255, 214, 130, 0.78)');
      divG.addColorStop(1.0, 'rgba(255, 214, 130, 0)');
      postFxCtx.strokeStyle = divG;
      postFxCtx.lineWidth = 1.8;
      postFxCtx.beginPath();
      postFxCtx.moveTo(-lineW, 44);
      postFxCtx.lineTo(-14, 44);
      postFxCtx.moveTo(14, 44);
      postFxCtx.lineTo(lineW, 44);
      postFxCtx.stroke();

      // Glowing Amethyst Diamond Jewel at center of divider
      postFxCtx.fillStyle = '#f6c2ff';
      postFxCtx.beginPath();
      postFxCtx.moveTo(0, 35);
      postFxCtx.lineTo(8, 44);
      postFxCtx.lineTo(0, 53);
      postFxCtx.lineTo(-8, 44);
      postFxCtx.closePath();
      postFxCtx.fill();

      // Teaser Tagline underneath
      const subVis = smoothstep(0.30, 0.54, u);
      postFxCtx.globalAlpha = clamp(vis * subVis, 0, 1);
      postFxCtx.fillStyle = 'rgba(222, 232, 252, 0.86)';
      postFxCtx.font = '700 14px -apple-system, BlinkMacSystemFont, sans-serif';
      postFxCtx.fillText('THE CHAOS CAVE HAS AWAKENED.', 0, 82);
      postFxCtx.restore();
    }

    // Smooth cinematic fade to black before opening the End Card
    if (u > 0.86) {
      const f = (u - 0.86) / 0.14;
      postFxCtx.fillStyle = `rgba(3,5,10,${f.toFixed(2)})`;
      postFxCtx.fillRect(0, 0, W, H);
    }
  }

  private renderEndCardWorld(worldCtx: CanvasRenderingContext2D, W: number, H: number, _t: number): void {
    if (this.chaosMountainBg) {
      worldCtx.drawImage(this.chaosMountainBg, 0, 0);
    } else {
      worldCtx.fillStyle = '#070514';
      worldCtx.fillRect(0, 0, W, H);
    }
    this.drawSakuraPetals(worldCtx, 0.72);
  }

  // ===========================================================================
  // PRE-BAKE ALL 4 ULTRA-REALISTIC STUDIO ENVIRONMENTS ONCE (60 FPS!)
  // ===========================================================================
  // PRE-BAKE ALL 5 ULTRA-REALISTIC STUDIO ENVIRONMENTS ONCE (60 FPS!)
  // ===========================================================================
  private bakeAllUltraEnvironments(forest: SakuraForestAtmosphereInstance): void {
    if (typeof document === 'undefined') return;
    const W = 1280;
    const H = 720;
    const rng = makeRng(9001);

    // Reusable soft radial glow sprites (zero per-frame gradient allocations!)
    const mkGlow = (c0: string, c1: string, c2: string): HTMLCanvasElement => {
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 160;
      const g = c.getContext('2d');
      if (g) {
        const rg = g.createRadialGradient(80, 80, 4, 80, 80, 78);
        rg.addColorStop(0.0, c0);
        rg.addColorStop(0.42, c1);
        rg.addColorStop(1.0, c2);
        g.fillStyle = rg;
        g.fillRect(0, 0, 160, 160);
      }
      return c;
    };
    this.glowAmber = mkGlow('rgba(255,244,186,0.92)', 'rgba(255,176,82,0.34)', 'rgba(255,120,40,0)');
    this.glowViolet = mkGlow('rgba(255,232,255,0.95)', 'rgba(196,82,255,0.44)', 'rgba(120,24,186,0)');

    // Access the game's REAL developed studio trees!
    const fAny = forest as unknown as {
      ultraSakuraSprites?: Record<string, { canvas: HTMLCanvasElement; w: number; h: number; ax: number; ay: number }>;
      midGreenSprites?: Array<{ canvas: HTMLCanvasElement; w: number; h: number; ax: number; ay: number }>;
    };
    const drawStudioTree = (
      g: CanvasRenderingContext2D,
      x: number,
      baseY: number,
      scale: number,
      isSakura: boolean,
      keyOrIdx: string | number,
      flip = 1,
      alpha = 0.92,
    ): void => {
      if (isSakura && fAny.ultraSakuraSprites) {
        const sp = fAny.ultraSakuraSprites[String(keyOrIdx)];
        if (sp && sp.canvas) {
          g.save();
          g.translate(x, baseY);
          if (flip < 0) g.scale(-1, 1);
          g.globalAlpha = alpha;
          g.drawImage(sp.canvas, -sp.ax * scale, -sp.ay * scale, sp.w * scale, sp.h * scale);
          g.restore();
        }
      } else if (!isSakura && fAny.midGreenSprites && fAny.midGreenSprites.length > 0) {
        const idx = Number(keyOrIdx) % fAny.midGreenSprites.length;
        const sp = fAny.midGreenSprites[idx];
        if (sp && sp.canvas) {
          g.save();
          g.translate(x, baseY);
          if (flip < 0) g.scale(-1, 1);
          g.globalAlpha = alpha;
          g.drawImage(sp.canvas, -sp.ax * scale, -sp.ay * scale, sp.w * scale, sp.h * scale);
          g.restore();
        }
      }
    };

    // Helper: Japanese Castle-Grade *Ishigaki* Dry-Stacked Polygonal Mossy Stone Seawall!
    const paintIshigakiSeawall = (
      g: CanvasRenderingContext2D,
      x1: number,
      yTop: number,
      w: number,
      h: number,
      wetLineY: number,
      mossy: boolean,
    ): void => {
      // Base recessed mortar backing
      const mortarG = g.createLinearGradient(0, yTop, 0, yTop + h);
      mortarG.addColorStop(0, '#121a2a');
      mortarG.addColorStop(1, '#070c16');
      g.fillStyle = mortarG;
      g.fillRect(x1, yTop, w, h);

      // Chiseled interlocking irregular granite/slate ashlar courses!
      const rows = Math.max(3, Math.round(h / 13));
      const rowH = h / rows;
      for (let r = 0; r < rows; r++) {
        const ry = yTop + r * rowH;
        let rx = x1 + (r % 2 === 0 ? 0 : -12);
        while (rx < x1 + w) {
          const bw = 20 + Math.floor(rng() * 24);
          const bh = rowH - 1.5;
          const sx1 = Math.max(x1, rx + 1);
          const sx2 = Math.min(x1 + w, rx + bw - 1);
          if (sx2 - sx1 > 4) {
            const shade = 0.78 + rng() * 0.42;
            const depthDim = 1 - (r / rows) * 0.48;
            const R = Math.round(62 * shade * depthDim);
            const G = Math.round(74 * shade * depthDim);
            const B = Math.round(98 * shade * depthDim);
            g.fillStyle = `rgb(${R},${G},${B})`;
            g.beginPath();
            g.moveTo(sx1 + 1, ry + 1);
            g.lineTo(sx2 - 1, ry + 1 + (rng() - 0.5) * 1.4);
            g.lineTo(sx2, ry + bh);
            g.lineTo(sx1, ry + bh + (rng() - 0.5) * 1.4);
            g.closePath();
            g.fill();
            // Chiseled upper-left sunlit stone bevel
            g.strokeStyle = 'rgba(220, 224, 246, 0.24)';
            g.lineWidth = 0.9;
            g.beginPath();
            g.moveTo(sx1 + 1, ry + bh - 1);
            g.lineTo(sx1 + 1, ry + 1.2);
            g.lineTo(sx2 - 1, ry + 1.2);
            g.stroke();
            // Moss patches tucked along mortar joints
            if (mossy && rng() < 0.34) {
              g.fillStyle = 'rgba(38, 86, 66, 0.56)';
              g.beginPath();
              g.ellipse(sx1 + (sx2 - sx1) * 0.5, ry + 2, (sx2 - sx1) * 0.36, 2.8, 0, 0, Math.PI * 2);
              g.fill();
            }
          }
          rx += bw;
        }
      }
      // Coping stone cap lip overhanging the top edge of the seawall
      g.fillStyle = '#52627c';
      g.fillRect(x1 - 3, yTop - 4, w + 6, 6);
      g.fillStyle = 'rgba(255, 224, 214, 0.26)';
      g.fillRect(x1 - 3, yTop - 4, w + 6, 1.8);
      g.strokeStyle = '#0d1422';
      g.lineWidth = 1.2;
      g.strokeRect(x1 - 3, yTop - 4, w + 6, 6);

      // Dark wet tide algae waterline band right above the river
      const wetH = Math.max(0, yTop + h - (wetLineY - 12));
      if (wetH > 0) {
        const wg = g.createLinearGradient(0, wetLineY - 12, 0, yTop + h);
        wg.addColorStop(0, 'rgba(10, 28, 30, 0)');
        wg.addColorStop(0.5, 'rgba(12, 34, 34, 0.55)');
        wg.addColorStop(1, 'rgba(6, 14, 22, 0.85)');
        g.fillStyle = wg;
        g.fillRect(x1, wetLineY - 12, w, wetH);
      }

      // Wrought-iron harbor mooring rings bolted into the seawall
      for (let mx = x1 + 56; mx < x1 + w - 40; mx += 132) {
        g.fillStyle = '#18202e';
        g.beginPath();
        g.arc(mx, yTop + 18, 4.2, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#6c7c94';
        g.lineWidth = 1.8;
        g.beginPath();
        g.arc(mx, yTop + 23, 5.5, 0, Math.PI * 2);
        g.stroke();
      }
    };

    // Helper: Studio-Grade Japanese *Machiya* Harbor Townhouse with Scalloped Kawara Tile Roofs, Balconies & Noren!
    const paintUltraMachiyaHouse = (
      g: CanvasRenderingContext2D,
      x: number,
      y: number,
      w: number,
      h: number,
      stories: number,
      norenCol = '#1c3b64',
      roofRimCol = 'rgba(248, 212, 222, 0.42)',
    ): void => {
      g.save();
      g.translate(x, y);

      // Chiseled granite stone foundation plinth (ishizue)
      g.fillStyle = '#3b465c';
      g.strokeStyle = '#0c101c';
      g.lineWidth = 1.5;
      g.fillRect(-w * 0.52, -7, w * 1.04, 8);
      g.strokeRect(-w * 0.52, -7, w * 1.04, 8);

      for (let s = 0; s < stories; s++) {
        const sw = w * (1 - s * 0.14);
        const sh = h - s * 4;
        const sy = -6 - s * (h + 16);

        // Plaster & dark-timber paneled wall with warm interior bounce gradient
        const wallG = g.createLinearGradient(-sw * 0.5, sy - sh, sw * 0.5, sy);
        wallG.addColorStop(0.0, s === 0 ? '#2a202c' : '#322836');
        wallG.addColorStop(0.5, s === 0 ? '#1f1722' : '#261e2c');
        wallG.addColorStop(1.0, '#140e18');
        g.fillStyle = wallG;
        g.strokeStyle = '#0a070f';
        g.lineWidth = 1.7;
        g.fillRect(-sw * 0.5, sy - sh, sw, sh);
        g.strokeRect(-sw * 0.5, sy - sh, sw, sh);

        // Exposed dark cedar corner posts, mid-beams & vertical *kōshi* timber slats
        g.fillStyle = '#150e16';
        g.fillRect(-sw * 0.5, sy - sh, 6, sh);
        g.fillRect(sw * 0.5 - 6, sy - sh, 6, sh);
        g.fillRect(-sw * 0.5, sy - sh, sw, 5);
        g.fillRect(-sw * 0.5, sy - 5, sw, 5);

        // Warm glowing *Shoji* windows with fine *Kumiko* wood lattice & subtle silhouetted interiors!
        const winCount = Math.max(2, Math.floor(sw / 30));
        const winW = (sw - 24) / winCount - 5;
        for (let k = 0; k < winCount; k++) {
          const wx = -sw * 0.5 + 12 + k * (winW + 5);
          const wy = sy - sh + 9;
          const wh = sh - 16;
          // Ground-floor middle bay becomes a doorway with split *Noren* cloth curtain!
          if (s === 0 && k === Math.floor(winCount / 2)) {
            const dg = g.createLinearGradient(wx, wy, wx, sy);
            dg.addColorStop(0, '#ffe29c');
            dg.addColorStop(1, '#d47c32');
            g.fillStyle = dg;
            g.fillRect(wx, wy + 2, winW, sy - wy - 2);
            // Split indigo/crimson *Noren* cloth doorway flaps with white clan circle emblem
            const flaps = 3;
            const fw = winW / flaps;
            for (let fl = 0; fl < flaps; fl++) {
              g.fillStyle = norenCol;
              g.fillRect(wx + fl * fw + 0.8, wy, fw - 1.6, 13);
              g.strokeStyle = 'rgba(255,240,220,0.55)';
              g.lineWidth = 0.8;
              g.beginPath();
              g.arc(wx + fl * fw + fw * 0.5, wy + 6.5, 2.2, 0, Math.PI * 2);
              g.stroke();
            }
            continue;
          }
          const wg = g.createLinearGradient(wx, wy, wx, wy + wh);
          wg.addColorStop(0.0, '#fff7cc');
          wg.addColorStop(0.55, '#ffd478');
          wg.addColorStop(1.0, '#e68c3a');
          g.fillStyle = wg;
          g.fillRect(wx, wy, winW, wh);
          // Subtle warm shadowed interior silhouette (shelf / potted bamboo)
          g.fillStyle = 'rgba(72, 34, 18, 0.24)';
          g.fillRect(wx + 2, wy + wh * 0.68, winW - 4, wh * 0.32);
          // Crisp *Kumiko* grid mullions
          g.strokeStyle = '#2a1812';
          g.lineWidth = 1.05;
          g.strokeRect(wx, wy, winW, wh);
          g.beginPath();
          g.moveTo(wx + winW * 0.5, wy);
          g.lineTo(wx + winW * 0.5, wy + wh);
          g.moveTo(wx, wy + wh * 0.34);
          g.lineTo(wx + winW, wy + wh * 0.34);
          g.moveTo(wx, wy + wh * 0.68);
          g.lineTo(wx + winW, wy + wh * 0.68);
          g.stroke();
        }

        // Second-floor projecting wooden *Engawa* balcony railing!
        if (s === 1) {
          const bw = sw + 14;
          g.fillStyle = '#38221a';
          g.fillRect(-bw * 0.5, sy - 2, bw, 5);
          g.fillRect(-bw * 0.5, sy - 13, bw, 3);
          g.strokeStyle = '#180e0a';
          g.lineWidth = 1.4;
          for (let bx = -bw * 0.48; bx <= bw * 0.48; bx += 7) {
            g.beginPath();
            g.moveTo(bx, sy - 12);
            g.lineTo(bx, sy);
            g.stroke();
          }
        }

        // Visible dark wooden under-eave rafters (*Taruki*)
        const roofW = sw * 0.72;
        const roofH = 28 - s * 2;
        g.strokeStyle = '#161018';
        g.lineWidth = 1.6;
        for (let rx = -roofW * 0.78; rx <= roofW * 0.78; rx += 8) {
          g.beginPath();
          g.moveTo(rx, sy - sh + 1);
          g.lineTo(rx * 1.04, sy - sh + 8);
          g.stroke();
        }

        // Sculpted Sweeping Curved *Kawara* Slate-Tile Roof with Upturned Eaves!
        const rg = g.createLinearGradient(0, sy - sh - roofH, 0, sy - sh + 6);
        rg.addColorStop(0.0, '#3a4e72');
        rg.addColorStop(0.45, '#202e4a');
        rg.addColorStop(1.0, '#0f182c');
        g.fillStyle = rg;
        g.beginPath();
        g.moveTo(-roofW, sy - sh + 4);
        g.quadraticCurveTo(-roofW * 0.46, sy - sh - roofH * 0.88, -sw * 0.16, sy - sh - roofH);
        g.lineTo(sw * 0.16, sy - sh - roofH);
        g.quadraticCurveTo(roofW * 0.46, sy - sh - roofH * 0.88, roofW, sy - sh + 4);
        g.lineTo(roofW * 0.86, sy - sh + 9);
        g.lineTo(-roofW * 0.86, sy - sh + 9);
        g.closePath();
        g.fill();
        g.strokeStyle = '#090e1c';
        g.lineWidth = 1.7;
        g.stroke();

        // Individual *Kawara* vertical tile ribs fanning down the roof slope!
        g.strokeStyle = 'rgba(10, 16, 30, 0.56)';
        g.lineWidth = 1.1;
        const ribs = Math.max(8, Math.floor(roofW / 7));
        for (let r = -ribs; r <= ribs; r++) {
          const rf = r / ribs;
          g.beginPath();
          g.moveTo(rf * sw * 0.18, sy - sh - roofH + 2);
          g.lineTo(rf * roofW * 0.88, sy - sh + 7);
          g.stroke();
        }
        // Individual scalloped circular eaves-tile end caps (*Nokigawara*) along the roofline!
        g.fillStyle = '#4c6288';
        for (let ex = -roofW * 0.84; ex <= roofW * 0.84; ex += 7.5) {
          g.beginPath();
          g.arc(ex, sy - sh + 7.5, 2.3, 0, Math.PI * 2);
          g.fill();
        }
        // Ornate Top Ridge Beam (*Mune*) + Gilded *Onigawara* End Finials + Dawn Rim Catchlight!
        g.fillStyle = '#2d3d5c';
        g.fillRect(-sw * 0.2, sy - sh - roofH - 4, sw * 0.4, 5);
        g.fillStyle = '#eab85c';
        g.fillRect(-sw * 0.22, sy - sh - roofH - 7, 4, 8);
        g.fillRect(sw * 0.22 - 4, sy - sh - roofH - 7, 4, 8);
        g.strokeStyle = roofRimCol;
        g.lineWidth = 1.3;
        g.beginPath();
        g.moveTo(-roofW * 0.96, sy - sh + 3);
        g.quadraticCurveTo(-roofW * 0.46, sy - sh - roofH * 0.88, -sw * 0.16, sy - sh - roofH - 1);
        g.lineTo(sw * 0.16, sy - sh - roofH - 1);
        g.quadraticCurveTo(roofW * 0.46, sy - sh - roofH * 0.88, roofW * 0.96, sy - sh + 3);
        g.stroke();

        // Hanging warm crimson-gold *Chōchin* paper lanterns dangling under the ground-floor eaves!
        if (s === 0) {
          for (const side of [-1, 1]) {
            const lx = side * (sw * 0.36);
            const ly = sy - sh + 12;
            g.strokeStyle = '#181014';
            g.lineWidth = 1.1;
            g.beginPath();
            g.moveTo(lx, ly - 5);
            g.lineTo(lx, ly + 2);
            g.stroke();
            g.fillStyle = side < 0 ? '#ff6452' : '#ffe896';
            g.beginPath();
            g.ellipse(lx, ly + 7, 4.5, 6.2, 0, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = '#2a1210';
            g.lineWidth = 0.8;
            g.stroke();
          }
        }
      }
      g.restore();
    };

    // Helper: Illuminated 5-Story Sakura Hilltop Pagoda!
    const paintHillsidePagoda = (
      g: CanvasRenderingContext2D,
      x: number,
      baseY: number,
      sc: number,
      rimCol: string,
    ): void => {
      g.save();
      g.translate(x, baseY);
      g.scale(sc, sc);
      for (let t = 0; t < 5; t++) {
        const tw = 56 - t * 6.5;
        const ty = -t * 24;
        g.fillStyle = '#1b1d32';
        g.fillRect(-tw * 0.46, ty - 18, tw * 0.92, 18);
        // Warm glowing pagoda gallery windows
        g.fillStyle = '#ffe292';
        g.fillRect(-tw * 0.24, ty - 13, tw * 0.48, 7);
        // Sweeping upturned curved roof tier
        const rw = tw * 0.88;
        g.fillStyle = '#25314d';
        g.beginPath();
        g.moveTo(-rw, ty - 16);
        g.quadraticCurveTo(-rw * 0.4, ty - 22, 0, ty - 28);
        g.quadraticCurveTo(rw * 0.4, ty - 22, rw, ty - 16);
        g.lineTo(rw * 0.78, ty - 12);
        g.lineTo(-rw * 0.78, ty - 12);
        g.closePath();
        g.fill();
        g.strokeStyle = rimCol;
        g.lineWidth = 1.0;
        g.beginPath();
        g.moveTo(-rw * 0.92, ty - 16);
        g.quadraticCurveTo(0, ty - 28, rw * 0.92, ty - 16);
        g.stroke();
      }
      // Gilded Pagoda Spire (*Sōrin*) with 9 rings
      g.strokeStyle = '#e8c26c';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(0, -124);
      g.lineTo(0, -162);
      g.stroke();
      for (let r = 0; r < 5; r++) {
        g.beginPath();
        g.moveTo(-4 + r * 0.4, -132 - r * 5);
        g.lineTo(4 - r * 0.4, -132 - r * 5);
        g.stroke();
      }
      g.restore();
    };

    // -------------------------------------------------------------------------
    // 1. ENVIRONMENT 1A: PRE-DAWN SAKURA VILLAGE LANTERN HARBOR BACKDROP (1340x720)
    // -------------------------------------------------------------------------
    const hBg = document.createElement('canvas');
    hBg.width = W + 60;
    hBg.height = H;
    const hg = hBg.getContext('2d');
    if (hg) {
      // Painterly Multi-Band Pre-Dawn Sky (deep indigo zenith -> violet dusk -> peach-rose-gold horizon!)
      const sky = hg.createLinearGradient(0, 0, 0, 482);
      sky.addColorStop(0.0, '#040b1e');
      sky.addColorStop(0.28, '#0e1d42');
      sky.addColorStop(0.56, '#282854');
      sky.addColorStop(0.78, '#744468');
      sky.addColorStop(0.92, '#c87c76');
      sky.addColorStop(1.0, '#f2b88c');
      hg.fillStyle = sky;
      hg.fillRect(0, 0, hBg.width, H);

      // Volumetric Diagonal Dawn God-Rays fanning softly from the rising sun behind the mountain pass!
      hg.save();
      for (let gr = 0; gr < 6; gr++) {
        const gx = 540 + gr * 145;
        const ray = hg.createLinearGradient(gx, 470, gx - 240, 40);
        ray.addColorStop(0.0, 'rgba(255, 206, 162, 0.14)');
        ray.addColorStop(0.5, 'rgba(242, 174, 178, 0.05)');
        ray.addColorStop(1.0, 'rgba(120, 140, 210, 0)');
        hg.fillStyle = ray;
        hg.beginPath();
        hg.moveTo(gx - 28, 470);
        hg.lineTo(gx + 34, 470);
        hg.lineTo(gx - 180, 40);
        hg.lineTo(gx - 285, 40);
        hg.closePath();
        hg.fill();
      }
      hg.restore();

      // 240 Twinkling Pre-Dawn Stars (with subtle 4-point cross glints on the brightest stars)
      for (let i = 0; i < 240; i++) {
        const sx = rng() * hBg.width;
        const sy = rng() * 330;
        const sa = (1 - sy / 350) * (0.25 + rng() * 0.7);
        const sr = 0.6 + rng() * 1.4;
        hg.fillStyle = `rgba(236,246,255,${sa.toFixed(2)})`;
        hg.beginPath();
        hg.arc(sx, sy, sr, 0, Math.PI * 2);
        hg.fill();
        if (sr > 1.75 && sy < 210) {
          hg.strokeStyle = `rgba(236,246,255,${(sa * 0.55).toFixed(2)})`;
          hg.lineWidth = 0.8;
          hg.beginPath();
          hg.moveTo(sx - 5, sy);
          hg.lineTo(sx + 5, sy);
          hg.moveTo(sx, sy - 5);
          hg.lineTo(sx, sy + 5);
          hg.stroke();
        }
      }

      // Setting Pearlescent Full Moon with Organic Lunar Maria & Double Atmospheric Ice Halo
      const mx = 228;
      const my = 148;
      const mHalo = hg.createRadialGradient(mx, my, 24, mx, my, 230);
      mHalo.addColorStop(0.0, 'rgba(255,252,242,0.52)');
      mHalo.addColorStop(0.3, 'rgba(202,226,255,0.20)');
      mHalo.addColorStop(0.65, 'rgba(130,158,220,0.06)');
      mHalo.addColorStop(1.0, 'rgba(80,120,200,0)');
      hg.fillStyle = mHalo;
      hg.beginPath();
      hg.arc(mx, my, 230, 0, Math.PI * 2);
      hg.fill();
      hg.save();
      hg.beginPath();
      hg.arc(mx, my, 46, 0, Math.PI * 2);
      hg.clip();
      const md = hg.createRadialGradient(mx - 12, my - 12, 4, mx, my, 52);
      md.addColorStop(0, '#ffffff');
      md.addColorStop(0.68, '#eef5ff');
      md.addColorStop(1, '#bfd4f5');
      hg.fillStyle = md;
      hg.fillRect(mx - 48, my - 48, 96, 96);
      for (let c = 0; c < 22; c++) {
        hg.fillStyle = 'rgba(128,154,198,0.13)';
        hg.beginPath();
        hg.arc(mx + (rng() - 0.5) * 64, my + (rng() - 0.5) * 64, 3 + rng() * 12, 0, Math.PI * 2);
        hg.fill();
      }
      hg.restore();

      // Sculpted 3-Pass Rose-Gold Backlit Cumulus Cloud Formations + Silky Cirrus Streaks!
      paintVolumetricCumulus(hg, 275, 226, 360, 26, 'rgba(42, 34, 72, 0.44)', 'rgba(116, 78, 120, 0.36)', 'rgba(255, 198, 178, 0.52)', rng);
      paintVolumetricCumulus(hg, 720, 178, 460, 28, 'rgba(38, 30, 68, 0.40)', 'rgba(112, 74, 118, 0.34)', 'rgba(255, 206, 172, 0.56)', rng);
      paintVolumetricCumulus(hg, 1120, 238, 350, 24, 'rgba(44, 30, 72, 0.46)', 'rgba(104, 66, 114, 0.36)', 'rgba(246, 180, 174, 0.48)', rng);

      // Distant Soaring Dawn Seabirds Silhouetted Against the Peach Horizon
      hg.strokeStyle = 'rgba(28, 22, 46, 0.65)';
      hg.lineWidth = 1.5;
      for (const [bx, by, bs] of [
        [365, 212, 7],
        [384, 222, 5.5],
        [406, 208, 6.2],
        [520, 192, 5],
        [542, 200, 4.5],
      ]) {
        hg.beginPath();
        hg.moveTo(bx - bs, by + 2);
        hg.quadraticCurveTo(bx - bs * 0.4, by - 4, bx, by);
        hg.quadraticCurveTo(bx + bs * 0.4, by - 4, bx + bs, by + 2);
        hg.stroke();
      }

      // Far Layered Craggy Japanese Alps + Towering Forbidden Chaos Mountain!
      paintFacetedAlpinePeak(hg, 145, 480, 275, 204, 0.25, 0.46, '#6a7ea8', '#242e52', '#263254', '#131b36');
      paintFacetedAlpinePeak(hg, 468, 480, 325, 238, 0.18, 0.46, '#848cb6', '#2e365c', '#2c3456', '#151d3a');
      paintFacetedAlpinePeak(hg, 815, 480, 250, 172, 0.24, 0.36, '#70749c', '#262c50', '#23284a', '#131834');
      // Towering Forbidden Chaos Mountain far right with ominous subtle violet haze!
      paintFacetedAlpinePeak(hg, 1110, 480, 315, 308, 0.36, 0.24, '#605288', '#1f1c3d', '#1e1936', '#0c0d22');

      // Mid-Range Misty Forested Harbor Hills (2 Depth Ridges!)
      const farHillG = hg.createLinearGradient(0, 290, 0, 485);
      farHillG.addColorStop(0, '#243254');
      farHillG.addColorStop(1, '#121d38');
      hg.fillStyle = farHillG;
      hg.beginPath();
      hg.moveTo(0, 486);
      for (let x = 0; x <= hBg.width; x += 12) {
        const y = 398 - Math.sin(x * 0.0048 + 0.6) * 32 - Math.cos(x * 0.009) * 18 - (x > 580 ? (x - 580) * 0.12 : 0);
        hg.lineTo(x, y);
      }
      hg.lineTo(hBg.width, 486);
      hg.closePath();
      hg.fill();

      // Illuminated 5-Story Sakura Village Hilltop Pagoda crowning the misty upper ridge!
      paintHillsidePagoda(hg, 814, 356, 0.72, 'rgba(246, 204, 218, 0.42)');

      // Upper-Tier Terraced Village Hillside Roofs & Stone Retaining Wall!
      paintIshigakiSeawall(hg, 680, 366, 560, 28, 490, true);
      paintUltraMachiyaHouse(hg, 745, 368, 86, 30, 1, '#58202c', 'rgba(244,202,216,0.34)');
      paintUltraMachiyaHouse(hg, 945, 368, 96, 34, 1, '#203c62', 'rgba(244,202,216,0.34)');
      paintUltraMachiyaHouse(hg, 1115, 368, 88, 30, 1, '#4c2638', 'rgba(244,202,216,0.34)');
      // Warm glowing winding hillside path lanterns ascending toward the Pagoda
      for (const [lx, ly] of [
        [784, 358],
        [814, 346],
        [846, 354],
        [882, 360],
        [1028, 358],
        [1068, 362],
      ]) {
        hg.fillStyle = '#ffe698';
        hg.beginPath();
        hg.arc(lx, ly, 2.8, 0, Math.PI * 2);
        hg.fill();
      }

      // Dense Feathered Japanese Cedars & Ancient Pines along the entire bay hillside!
      const nearHillG = hg.createLinearGradient(0, 340, 0, 485);
      nearHillG.addColorStop(0, '#182644');
      nearHillG.addColorStop(1, '#0a1428');
      hg.fillStyle = nearHillG;
      hg.beginPath();
      hg.moveTo(0, 486);
      for (let x = 0; x <= hBg.width; x += 12) {
        const y = 426 - Math.sin(x * 0.0056) * 28 - Math.cos(x * 0.012 + 1.2) * 14 - (x > 640 ? (x - 640) * 0.04 : 0);
        hg.lineTo(x, y);
      }
      hg.lineTo(hBg.width, 486);
      hg.closePath();
      hg.fill();

      for (let tx = 10; tx < hBg.width - 10; tx += 13 + Math.floor(rng() * 12)) {
        const hy = 428 - Math.sin(tx * 0.0056) * 28 - Math.cos(tx * 0.012 + 1.2) * 14 - (tx > 640 ? (tx - 640) * 0.04 : 0);
        if (rng() < 0.24) {
          paintAncientPine(hg, tx, hy + 4, 0.65 + rng() * 0.4, rng() < 0.5 ? 1 : -1, '#0b162c', 'rgba(232,206,226,0.28)');
        } else {
          paintDetailedCedar(hg, tx, hy + 5, 18 + rng() * 24, 10 + rng() * 7, '#0d1a34', 'rgba(222,206,232,0.22)', 0);
        }
      }

      // Silky Rose-Gold Dawn Valley Mist Separating the Hillside from the Waterfront!
      const mist = hg.createLinearGradient(0, 356, 0, 478);
      mist.addColorStop(0, 'rgba(246,194,180,0)');
      mist.addColorStop(0.55, 'rgba(236,184,186,0.22)');
      mist.addColorStop(1, 'rgba(38,54,88,0.16)');
      hg.fillStyle = mist;
      hg.fillRect(0, 356, hBg.width, 122);

      // Authentic Castle-Grade *Ishigaki* Polygonal Mossy Stone Harbor Seawall (x = 572..1340)!
      paintIshigakiSeawall(hg, 572, 434, 768, 52, 478, true);

      // Carved Stone Harbor Landing Steps Descending from the Seawall to the Waterline!
      for (let st = 0; st < 4; st++) {
        hg.fillStyle = st % 2 === 0 ? '#4e5f7c' : '#3a4862';
        hg.fillRect(542 + st * 9, 444 + st * 9, 34, 9);
        hg.strokeStyle = '#0c1322';
        hg.lineWidth = 1.1;
        hg.strokeRect(542 + st * 9, 444 + st * 9, 34, 9);
      }

      // REAL STUDIO SAKURA & GREEN TREES Lushly Framing the Harbor Promenade!
      drawStudioTree(hg, 608, 436, 0.36, true, 'tree-shidare', 1, 0.96);
      drawStudioTree(hg, 782, 436, 0.32, false, 0, -1, 0.94);
      drawStudioTree(hg, 962, 434, 0.38, true, 'tree-somei-yoshino', 1, 0.96);
      drawStudioTree(hg, 1126, 434, 0.34, true, 'tree-riverbank', -1, 0.94);
      drawStudioTree(hg, 1272, 436, 0.36, false, 2, 1, 0.94);

      // 4 Ultra-Detailed Multi-Tiered Sakura Village *Machiya* Harbor Inns & Teahouses!
      paintUltraMachiyaHouse(hg, 698, 434, 126, 46, 2, '#1e3c68');
      paintUltraMachiyaHouse(hg, 868, 434, 152, 52, 2, '#6c1f2e');
      paintUltraMachiyaHouse(hg, 1048, 434, 132, 46, 2, '#224448');
      paintUltraMachiyaHouse(hg, 1188, 434, 112, 42, 1, '#5c2432');

      // Grand Vermilion *Myōjin* Harbor Shrine Torii Gate with *Shimenawa* Rope, *Shide* & Stone *Tōrō* Lanterns!
      hg.fillStyle = '#b42634';
      hg.strokeStyle = '#1c090e';
      hg.lineWidth = 1.6;
      // Stone plinth bases (kamebara)
      hg.fillStyle = '#202634';
      hg.fillRect(598, 424, 15, 11);
      hg.fillRect(654, 424, 15, 11);
      hg.fillStyle = '#b42634';
      hg.fillRect(601, 358, 9, 67);
      hg.fillRect(657, 358, 9, 67);
      hg.strokeRect(601, 358, 9, 67);
      hg.strokeRect(657, 358, 9, 67);
      // Lower tie beam (nuki) + gilded shrine name plaque (gakuzuka)
      hg.fillRect(590, 374, 87, 7);
      hg.strokeRect(590, 374, 87, 7);
      hg.fillStyle = '#18141c';
      hg.fillRect(628, 364, 11, 16);
      hg.strokeStyle = '#eab85a';
      hg.lineWidth = 1.2;
      hg.strokeRect(628, 364, 11, 16);
      // Curved upper *Kasagi* lintel with black cap
      hg.fillStyle = '#b42634';
      hg.strokeStyle = '#1c090e';
      hg.lineWidth = 1.6;
      hg.beginPath();
      hg.moveTo(582, 356);
      hg.quadraticCurveTo(633, 366, 685, 356);
      hg.lineTo(680, 365);
      hg.quadraticCurveTo(633, 373, 587, 365);
      hg.closePath();
      hg.fill();
      hg.stroke();
      // Braided *Shimenawa* sacred rope + hanging white paper *Shide*
      hg.strokeStyle = '#d4b472';
      hg.lineWidth = 2.4;
      hg.beginPath();
      hg.moveTo(608, 381);
      hg.quadraticCurveTo(633, 391, 659, 381);
      hg.stroke();
      hg.fillStyle = '#f8f6f0';
      for (const sx of [618, 633, 648]) {
        hg.fillRect(sx - 1.5, 385, 3, 7);
      }
      // Carved stone *Tōrō* lantern standing beside the Torii steps!
      paintStoneToroLantern(hg, 579, 434, 0.56, 0, '#ffe896');

      // Deep Indigo Harbor Riverbed Backing (y = 478..720 -> gives PixiJS GPU Water rich depth!)
      hg.fillStyle = '#08142a';
      hg.fillRect(0, 478, hBg.width, H - 478);
    }
    this.harborDawnBg = hBg;

    // 1B. ULTRA-DETAILED FOREGROUND TIMBER HARBOR PIER + LANTERN GARLANDS (ABOVE GPU WATER!)
    const hPier = document.createElement('canvas');
    hPier.width = W + 60;
    hPier.height = H;
    const pg = hPier.getContext('2d');
    if (pg) {
      // Diagonal Under-Pier Heavy Cedar Cross-Bracing Timbers!
      pg.strokeStyle = '#2a1810';
      pg.lineWidth = 7;
      for (let px = 415; px <= 1185; px += 98) {
        pg.beginPath();
        pg.moveTo(px + 6, 464);
        pg.lineTo(px + 92, 520);
        pg.moveTo(px + 92, 464);
        pg.lineTo(px + 6, 520);
        pg.stroke();
      }
      // Heavy Mossy & Barnacle-Crusted Cedar Pier Pilings dipping into the GPU Water
      for (let px = 415; px <= 1280; px += 98) {
        const postG = pg.createLinearGradient(px - 9, 456, px + 9, 456);
        postG.addColorStop(0, '#140b08');
        postG.addColorStop(0.42, '#5a3826');
        postG.addColorStop(0.75, '#341e14');
        postG.addColorStop(1, '#100806');
        pg.fillStyle = postG;
        pg.fillRect(px - 9, 454, 18, 134);
        pg.strokeStyle = '#0a0605';
        pg.lineWidth = 1.6;
        pg.strokeRect(px - 9, 454, 18, 134);
        // Dark wet algae moss collar right at the waterline
        pg.fillStyle = 'rgba(26, 62, 50, 0.72)';
        pg.fillRect(px - 9, 472, 18, 12);
        // Braided hemp rope lashings + whitewater lapping ring at y = 478
        pg.strokeStyle = '#cfa258';
        pg.lineWidth = 2.4;
        for (let r = 0; r < 3; r++) {
          pg.beginPath();
          pg.moveTo(px - 10, 461 + r * 3.4);
          pg.lineTo(px + 10, 462 + r * 3.4);
          pg.stroke();
        }
        pg.strokeStyle = 'rgba(220,248,255,0.52)';
        pg.lineWidth = 1.6;
        pg.beginPath();
        pg.ellipse(px, 480, 17, 3.4, 0, 0, Math.PI * 2);
        pg.stroke();
      }

      // Thick Weathered Woodgrain Cedar Pier Deck Planks + Bevels + Rusted Iron Nail Heads!
      const deckG = pg.createLinearGradient(0, 444, 0, 468);
      deckG.addColorStop(0, '#966646');
      deckG.addColorStop(0.35, '#68422c');
      deckG.addColorStop(0.8, '#382016');
      deckG.addColorStop(1, '#1c0f0a');
      pg.fillStyle = deckG;
      pg.fillRect(382, 446, 958, 22);
      // Warm top edge bevel catchlight
      pg.fillStyle = 'rgba(255, 218, 176, 0.28)';
      pg.fillRect(382, 446, 958, 2.5);
      pg.strokeStyle = '#120907';
      pg.lineWidth = 2;
      pg.strokeRect(382, 446, 958, 22);
      for (let x = 404; x <= 1324; x += 24) {
        pg.strokeStyle = 'rgba(14, 7, 5, 0.65)';
        pg.lineWidth = 1.4;
        pg.beginPath();
        pg.moveTo(x, 446);
        pg.lineTo(x, 468);
        pg.stroke();
        // Fine horizontal wood-grain striations + twin rusted iron nail heads on every deck board!
        pg.strokeStyle = 'rgba(255, 224, 188, 0.12)';
        pg.lineWidth = 0.8;
        pg.beginPath();
        pg.moveTo(x + 2, 454 + (x % 3));
        pg.lineTo(x + 21, 454 + (x % 3));
        pg.stroke();
        pg.fillStyle = '#1a1c22';
        pg.fillRect(x + 5, 450, 2.2, 2.2);
        pg.fillRect(x + 15, 450, 2.2, 2.2);
      }
      // Rusted iron strap brackets bolted along the outer cedar girder edge
      for (let ix = 465; ix <= 1220; ix += 140) {
        pg.fillStyle = '#252a34';
        pg.fillRect(ix - 5, 446, 10, 22);
        pg.fillStyle = '#5c6678';
        pg.fillRect(ix - 2, 450, 4, 3);
        pg.fillRect(ix - 2, 460, 4, 3);
      }
      // Scattered Fallen Pink Sakura Petals Resting Directly on the Wooden Pier Boards!
      for (let p = 0; p < 34; p++) {
        const px = 408 + rng() * 880;
        const py = 445.5 + rng() * 3.5;
        pg.fillStyle = p % 2 === 0 ? 'rgba(255, 198, 222, 0.86)' : 'rgba(246, 152, 194, 0.78)';
        pg.beginPath();
        pg.ellipse(px, py, 3.2 + rng() * 2.2, 1.3, (rng() - 0.5) * 0.6, 0, Math.PI * 2);
        pg.fill();
      }
      // Woven Bamboo Fish-Basket (*Kago*) & Glazed Ceramic Sake Jugs (*Tokkuri*) near Pier Crates!
      pg.fillStyle = '#9a7444';
      pg.strokeStyle = '#1e130a';
      pg.lineWidth = 1.4;
      pg.beginPath();
      pg.roundRect(740, 428, 24, 18, 5);
      pg.fill();
      pg.stroke();
      pg.strokeStyle = 'rgba(34, 20, 10, 0.55)';
      pg.lineWidth = 0.9;
      for (let wy = 433; wy <= 443; wy += 4) {
        pg.beginPath();
        pg.moveTo(741, wy);
        pg.lineTo(763, wy);
        pg.stroke();
      }
      for (const [jx, jy] of [
        [726, 434],
        [734, 436],
      ]) {
        pg.fillStyle = '#d6d0c4';
        pg.strokeStyle = '#2a221c';
        pg.lineWidth = 1.1;
        pg.beginPath();
        pg.ellipse(jx, jy + 5, 4, 6, 0, 0, Math.PI * 2);
        pg.fill();
        pg.stroke();
        pg.fillRect(jx - 1.5, jy - 3, 3, 4);
      }

      // Carved Stone Mooring Bollards & Coiled Hemp Anchor Rope on the Pier Edge!
      for (const bx of [412, 876, 1118]) {
        pg.fillStyle = '#48546a';
        pg.strokeStyle = '#0e1420';
        pg.lineWidth = 1.6;
        pg.beginPath();
        pg.roundRect(bx - 8, 428, 16, 20, 4);
        pg.fill();
        pg.stroke();
        pg.fillRect(bx - 10, 426, 20, 5);
        pg.strokeRect(bx - 10, 426, 20, 5);
      }
      // Coiled hemp mooring rope resting beside the front bollard
      pg.strokeStyle = '#c89e56';
      pg.lineWidth = 2.6;
      for (let c = 0; c < 4; c++) {
        pg.beginPath();
        pg.ellipse(432, 444 - c * 2.5, 13 - c * 1.4, 3.6, 0, 0, Math.PI * 2);
        pg.stroke();
      }

      // Stacked Cedar Sake Barrels (with bamboo & iron hoops) + Wooden Harbor Cargo Crates!
      for (const [bx, by] of [
        [774, 420],
        [808, 420],
        [791, 395],
      ]) {
        const bg = pg.createLinearGradient(bx - 14, by, bx + 14, by);
        bg.addColorStop(0, '#462a1a');
        bg.addColorStop(0.4, '#88583a');
        bg.addColorStop(1, '#3a2214');
        pg.fillStyle = bg;
        pg.strokeStyle = '#140b08';
        pg.lineWidth = 1.6;
        pg.beginPath();
        pg.roundRect(bx - 14, by, 28, 27, 6);
        pg.fill();
        pg.stroke();
        // Vertical barrel staves + dark iron hoops
        pg.strokeStyle = 'rgba(20,10,6,0.45)';
        pg.lineWidth = 1;
        pg.beginPath();
        pg.moveTo(bx - 5, by + 2);
        pg.lineTo(bx - 5, by + 25);
        pg.moveTo(bx + 5, by + 2);
        pg.lineTo(bx + 5, by + 25);
        pg.stroke();
        pg.strokeStyle = '#262d3a';
        pg.lineWidth = 2.2;
        pg.beginPath();
        pg.moveTo(bx - 14, by + 7);
        pg.lineTo(bx + 14, by + 7);
        pg.moveTo(bx - 14, by + 20);
        pg.lineTo(bx + 14, by + 20);
        pg.stroke();
      }
      // Wooden harbor cargo crate with diagonal brace & straw cord tie
      pg.fillStyle = '#6c442c';
      pg.strokeStyle = '#160c08';
      pg.lineWidth = 1.7;
      pg.fillRect(830, 416, 32, 30);
      pg.strokeRect(830, 416, 32, 30);
      pg.beginPath();
      pg.moveTo(830, 416);
      pg.lineTo(862, 446);
      pg.moveTo(862, 416);
      pg.lineTo(830, 446);
      pg.stroke();

      // Draped Catenary Festival Lantern Garlands (*Chōchin*) Stringing Between Pier Posts!
      const posts = [465, 705, 955, 1185];
      for (let i = 0; i < posts.length - 1; i++) {
        const x1 = posts[i];
        const x2 = posts[i + 1];
        const midX = (x1 + x2) * 0.5;
        pg.strokeStyle = '#1c1210';
        pg.lineWidth = 1.6;
        pg.beginPath();
        pg.moveTo(x1, 354);
        pg.quadraticCurveTo(midX, 386, x2, 354);
        pg.stroke();
        for (let l = 1; l <= 3; l++) {
          const f = l / 4;
          const lx = lerp(x1, x2, f);
          const sag = 4 * f * (1 - f) * 18;
          const ly = 354 + sag;
          pg.fillStyle = l === 2 ? '#ffe694' : '#e84a42';
          pg.strokeStyle = '#200c0a';
          pg.lineWidth = 1.1;
          pg.beginPath();
          pg.ellipse(lx, ly + 7, 5.5, 7.5, 0, 0, Math.PI * 2);
          pg.fill();
          pg.stroke();
          pg.fillStyle = '#1a1210';
          pg.fillRect(lx - 3, ly - 1, 6, 2.5);
          pg.fillRect(lx - 3, ly + 13.5, 6, 2.5);
        }
      }

      // Sculpted Wooden Harbor *Andon* Lantern Posts lining the pier!
      for (const lx of posts) {
        pg.fillStyle = '#301c14';
        pg.strokeStyle = '#100806';
        pg.lineWidth = 1.6;
        pg.fillRect(lx - 5, 344, 10, 104);
        pg.strokeRect(lx - 5, 344, 10, 104);
        // Stone collar footing around post base
        pg.fillStyle = '#3c485c';
        pg.fillRect(lx - 8, 438, 16, 9);
        pg.strokeRect(lx - 8, 438, 16, 9);
        // Glowing lattice paper firebox + ornate curved tile roof cap
        const lg = pg.createLinearGradient(lx, 348, lx, 376);
        lg.addColorStop(0, '#fff9d6');
        lg.addColorStop(1, '#f4b456');
        pg.fillStyle = lg;
        pg.beginPath();
        pg.roundRect(lx - 11, 348, 22, 28, 3);
        pg.fill();
        pg.stroke();
        pg.strokeStyle = '#2a1812';
        pg.lineWidth = 1.1;
        pg.beginPath();
        pg.moveTo(lx, 348);
        pg.lineTo(lx, 376);
        pg.moveTo(lx - 11, 362);
        pg.lineTo(lx + 11, 362);
        pg.stroke();
        pg.fillStyle = '#1b263c';
        pg.strokeStyle = '#0c101a';
        pg.lineWidth = 1.5;
        pg.beginPath();
        pg.moveTo(lx - 20, 350);
        pg.quadraticCurveTo(lx, 334, lx + 20, 350);
        pg.closePath();
        pg.fill();
        pg.stroke();
      }

      // Foreground Cinema Depth-Framing Real Studio Sakura Canopy overhanging upper-right corner!
      drawStudioTree(pg, 1305, 355, 0.56, true, 'tree-shidare', -1, 0.88);
    }
    this.harborPierFg = hPier;

    // -------------------------------------------------------------------------
    // 2. ENVIRONMENT 2: SHOT 2 PANORAMIC SAKURA BAY & SKY BEAM (+ GPU WATER!)
    // -------------------------------------------------------------------------
    const s2 = document.createElement('canvas');
    s2.width = W;
    s2.height = H;
    const s2g = s2.getContext('2d');
    if (s2g) {
      const sky = s2g.createLinearGradient(0, 0, 0, 512);
      sky.addColorStop(0.0, '#050414');
      sky.addColorStop(0.38, '#161138');
      sky.addColorStop(0.74, '#361a4e');
      sky.addColorStop(1.0, '#622854');
      s2g.fillStyle = sky;
      s2g.fillRect(0, 0, W, H);

      for (let i = 0; i < 220; i++) {
        s2g.fillStyle = `rgba(228,240,255,${(0.24 + rng() * 0.65).toFixed(2)})`;
        s2g.beginPath();
        s2g.arc(rng() * W, rng() * 355, 0.65 + rng() * 1.45, 0, Math.PI * 2);
        s2g.fill();
      }

      // Swirling Violet-Crimson Arcane Storm Vortex Clouds gathering above the Forbidden Peak!
      paintVolumetricCumulus(s2g, 330, 198, 380, 26, 'rgba(32, 16, 56, 0.50)', 'rgba(84, 38, 118, 0.36)', 'rgba(210, 132, 255, 0.44)', rng);
      paintVolumetricCumulus(s2g, 990, 152, 520, 38, 'rgba(38, 12, 62, 0.62)', 'rgba(116, 36, 152, 0.42)', 'rgba(244, 146, 255, 0.56)', rng);

      // 3 Atmospheric Layered Mountain Ranges Stepping Across Sakura Bay!
      paintFacetedAlpinePeak(s2g, 210, 512, 300, 188, 0.22, 0.38, '#544e82', '#1a1a38', '#1c1b38', '#0c0e22');
      paintFacetedAlpinePeak(s2g, 565, 512, 280, 174, 0.24, 0.34, '#604e88', '#1e1a3a', '#1e1936', '#0d0e22');
      paintFacetedAlpinePeak(s2g, 790, 512, 220, 145, 0.26, 0.24, '#5a447e', '#1a1534', '#181430', '#0b0c1e');
      // Colossal Craggy Forbidden Chaos Mountain (x = 1005, y = 212) rim-lit in electric violet!
      paintFacetedAlpinePeak(s2g, 1005, 512, 335, 302, 0.38, 0.20, '#8e54b8', '#261844', '#22143a', '#0b0a1c');

      // Glowing arcane fissure veins already stirring across the distant Forbidden Peak!
      s2g.strokeStyle = 'rgba(240, 142, 255, 0.58)';
      s2g.lineWidth = 1.8;
      for (const [x1, y1, x2, y2, x3, y3] of [
        [995, 256, 956, 314, 922, 344],
        [1018, 268, 1068, 326, 1106, 358],
        [988, 330, 1024, 378, 1004, 428],
      ]) {
        s2g.beginPath();
        s2g.moveTo(x1, y1);
        s2g.lineTo(x2, y2);
        s2g.lineTo(x3, y3);
        s2g.stroke();
      }

      // Far Shoreline Forests + Tiny Glowing Distant Bay Village Lanterns!
      for (let tx = 14; tx < W - 14; tx += 15 + Math.floor(rng() * 14)) {
        paintDetailedCedar(s2g, tx, 510, 18 + rng() * 20, 9 + rng() * 6, '#0a0f24', 'rgba(214,154,250,0.26)', 0);
      }
      for (const [lx, ly] of [
        [458, 496],
        [478, 494],
        [512, 498],
        [635, 496],
        [658, 492],
        [726, 498],
      ]) {
        s2g.fillStyle = '#ffda88';
        s2g.beginPath();
        s2g.arc(lx, ly, 2.4, 0, Math.PI * 2);
        s2g.fill();
      }

      // Left Harbor Peninsula (Sakura Village Glowing Under the Erupting Beam!)
      paintIshigakiSeawall(s2g, 0, 480, 395, 32, 508, true);
      paintHillsidePagoda(s2g, 92, 444, 0.58, 'rgba(232,168,255,0.44)');
      drawStudioTree(s2g, 42, 482, 0.30, true, 'tree-shidare', 1, 0.92);
      drawStudioTree(s2g, 244, 482, 0.28, true, 'tree-somei-yoshino', -1, 0.92);
      paintUltraMachiyaHouse(s2g, 162, 480, 104, 36, 2, '#1f3862', 'rgba(236,164,255,0.48)');
      paintUltraMachiyaHouse(s2g, 308, 480, 96, 34, 1, '#5c1e2e', 'rgba(236,164,255,0.48)');

      // Silky Bay Horizon Mist + Deep Riverbed Backing for Real PixiJS GPU Water (y = 508..720)!
      const bayMist = s2g.createLinearGradient(0, 448, 0, 512);
      bayMist.addColorStop(0, 'rgba(186,118,224,0)');
      bayMist.addColorStop(1, 'rgba(164,102,216,0.24)');
      s2g.fillStyle = bayMist;
      s2g.fillRect(0, 448, W, 64);

      s2g.fillStyle = '#071024';
      s2g.fillRect(0, 508, W, H - 508);
    }
    this.harborSkyBeamBg = s2;

    // 2B. DETAILED FOREGROUND PERSPECTIVE HARBOR PIER FOR SHOT 2 (ABOVE GPU WATER!)
    const s2p = document.createElement('canvas');
    s2p.width = W;
    s2p.height = H;
    const s2pg = s2p.getContext('2d');
    if (s2pg) {
      // Heavy Perspective Cedar Pier Deck + Beveled Planks + Iron Mooring Bollard
      const deckG = s2pg.createLinearGradient(0, 548, 0, H);
      deckG.addColorStop(0, '#5a3a2a');
      deckG.addColorStop(0.25, '#342018');
      deckG.addColorStop(1, '#140c0a');
      s2pg.fillStyle = deckG;
      s2pg.beginPath();
      s2pg.moveTo(0, 548);
      s2pg.lineTo(548, 548);
      s2pg.lineTo(618, H);
      s2pg.lineTo(0, H);
      s2pg.closePath();
      s2pg.fill();
      s2pg.strokeStyle = '#0e0706';
      s2pg.lineWidth = 2.4;
      s2pg.stroke();
      // Violet beam rim-light gleaming along the top edge of the pier deck
      s2pg.strokeStyle = 'rgba(232, 168, 255, 0.36)';
      s2pg.lineWidth = 2;
      s2pg.beginPath();
      s2pg.moveTo(0, 550);
      s2pg.lineTo(548, 550);
      s2pg.stroke();
      // Perspective plank joints fanning toward the vanishing point
      s2pg.strokeStyle = 'rgba(10, 5, 4, 0.62)';
      s2pg.lineWidth = 1.6;
      for (let i = 0; i < 14; i++) {
        const xTop = 26 + i * 38;
        s2pg.beginPath();
        s2pg.moveTo(xTop, 548);
        s2pg.lineTo(xTop + (i - 4) * 8, H);
        s2pg.stroke();
      }
      // Pier Wooden Rail Posts + Horizontal Rail + Coiled Anchor Rope
      for (const rx of [68, 265, 442]) {
        s2pg.fillStyle = '#2c1a14';
        s2pg.strokeStyle = '#0c0605';
        s2pg.lineWidth = 1.8;
        s2pg.fillRect(rx - 7, 496, 14, 56);
        s2pg.strokeRect(rx - 7, 496, 14, 56);
      }
      s2pg.fillStyle = '#3a221a';
      s2pg.fillRect(0, 504, 460, 10);
      s2pg.strokeRect(0, 504, 460, 10);
      // Corner *Andon* Timber Pier Lantern Post on right edge of pier (x = 488)
      s2pg.fillStyle = '#281612';
      s2pg.fillRect(482, 424, 12, 128);
      s2pg.strokeRect(482, 424, 12, 128);
      s2pg.fillStyle = '#fff0b2';
      s2pg.beginPath();
      s2pg.roundRect(474, 428, 28, 34, 4);
      s2pg.fill();
      s2pg.stroke();
      s2pg.fillStyle = '#1a243a';
      s2pg.beginPath();
      s2pg.moveTo(462, 430);
      s2pg.quadraticCurveTo(488, 412, 514, 430);
      s2pg.closePath();
      s2pg.fill();
      s2pg.stroke();
      // Coiled hemp mooring rope on the pier corner
      s2pg.strokeStyle = '#c49652';
      s2pg.lineWidth = 3;
      for (let c = 0; c < 4; c++) {
        s2pg.beginPath();
        s2pg.ellipse(518, 558 - c * 3, 18 - c * 2, 5, 0, 0, Math.PI * 2);
        s2pg.stroke();
      }
      // Subtle foreground Sakura framing corner at top-left
      drawStudioTree(s2pg, -18, 310, 0.44, true, 'tree-shidare', 1, 0.72);
    }
    this.harborSkyBeamPierFg = s2p;

    // -------------------------------------------------------------------------
    // 3. ENVIRONMENT 3: MACRO TELEPHOTO BOKEH TWILIGHT HARBOR (Shot 1 Backdrop)
    // -------------------------------------------------------------------------
    const mBg = document.createElement('canvas');
    mBg.width = W;
    mBg.height = H;
    const mbg = mBg.getContext('2d');
    if (mbg) {
      const bg = mbg.createRadialGradient(W * 0.5, H * 0.46, 30, W * 0.5, H * 0.5, 780);
      bg.addColorStop(0.0, '#321c4e');
      bg.addColorStop(0.46, '#141834');
      bg.addColorStop(1.0, '#04060e');
      mbg.fillStyle = bg;
      mbg.fillRect(0, 0, W, H);
      // Soft out-of-focus harbor roofline & water reflection horizon silhouette
      mbg.fillStyle = 'rgba(10, 14, 28, 0.65)';
      mbg.beginPath();
      mbg.moveTo(0, 440);
      mbg.lineTo(240, 390);
      mbg.lineTo(460, 435);
      mbg.lineTo(790, 410);
      mbg.lineTo(1060, 380);
      mbg.lineTo(W, 430);
      mbg.lineTo(W, H);
      mbg.lineTo(0, H);
      mbg.closePath();
      mbg.fill();
      // 42 Layered Cinema Anamorphic Circular & Hexagonal Harbor Lantern Bokeh Lights!
      for (let i = 0; i < 42; i++) {
        const bx = rng() * W;
        const by = rng() * H;
        const br = 14 + rng() * 58;
        const col = i % 3 === 0 ? '255,204,126' : i % 3 === 1 ? '212,126,255' : '255,156,198';
        const og = mbg.createRadialGradient(bx, by, br * 0.15, bx, by, br);
        og.addColorStop(0, `rgba(${col}, 0.16)`);
        og.addColorStop(0.75, `rgba(${col}, 0.24)`);
        og.addColorStop(0.92, `rgba(${col}, 0.08)`);
        og.addColorStop(1, `rgba(${col}, 0)`);
        mbg.fillStyle = og;
        mbg.beginPath();
        if (i % 4 === 0) {
          for (let h = 0; h < 6; h++) {
            const a = (h / 6) * Math.PI * 2;
            if (h === 0) mbg.moveTo(bx + Math.cos(a) * br, by + Math.sin(a) * br);
            else mbg.lineTo(bx + Math.cos(a) * br, by + Math.sin(a) * br);
          }
          mbg.closePath();
        } else {
          mbg.arc(bx, by, br, 0, Math.PI * 2);
        }
        mbg.fill();
      }
      drawStudioTree(mbg, 88, 590, 0.56, true, 'tree-shidare', 1, 0.32);
      drawStudioTree(mbg, 1196, 570, 0.56, true, 'tree-somei-yoshino', -1, 0.32);
    }
    this.macroBokehBg = mBg;

    // -------------------------------------------------------------------------
    // 4. ENVIRONMENT 4: FORBIDDEN CHAOS MOUNTAIN & MEGALITHIC SEAL SHRINE (Shot 3!)
    // -------------------------------------------------------------------------
    const cBg = document.createElement('canvas');
    cBg.width = W;
    cBg.height = H;
    const cg = cBg.getContext('2d');
    if (cg) {
      const sky = cg.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0.0, '#05020e');
      sky.addColorStop(0.38, '#1a0b34');
      sky.addColorStop(0.74, '#3a123e');
      sky.addColorStop(1.0, '#120718');
      cg.fillStyle = sky;
      cg.fillRect(0, 0, W, H);

      // Swirling Backlit Supercell Violet-Crimson Storm Clouds!
      paintVolumetricCumulus(cg, 230, 128, 440, 36, 'rgba(26, 10, 48, 0.72)', 'rgba(68, 22, 104, 0.52)', 'rgba(222, 118, 255, 0.42)', rng);
      paintVolumetricCumulus(cg, 640, 96, 560, 44, 'rgba(32, 10, 56, 0.78)', 'rgba(84, 24, 118, 0.56)', 'rgba(248, 142, 255, 0.52)', rng);
      paintVolumetricCumulus(cg, 1060, 140, 440, 36, 'rgba(26, 10, 48, 0.72)', 'rgba(72, 20, 96, 0.52)', 'rgba(236, 98, 178, 0.42)', rng);

      // Towering Multi-Faceted Volcanic Basalt Mountain Massif!
      paintFacetedAlpinePeak(cg, 155, 720, 360, 470, 0.36, 0.0, '#443264', '#140e24', '#181228', '#080612');
      paintFacetedAlpinePeak(cg, 1125, 720, 360, 485, 0.34, 0.0, '#443064', '#140e24', '#181228', '#080612');
      paintFacetedAlpinePeak(cg, 640, 720, 595, 655, 0.32, 0.0, '#523c74', '#1a1230', '#1e1634', '#090714');

      // 26 Sculpted Overlapping Craggy Volcanic Basalt Cliffs & Overhangs framing the Shrine!
      for (const [bx, by, rx, ry] of [
        [240, 540, 115, 72],
        [355, 480, 96, 68],
        [435, 380, 82, 56],
        [475, 275, 74, 52],
        [1040, 540, 118, 74],
        [925, 478, 96, 68],
        [845, 378, 84, 58],
        [805, 272, 74, 52],
        [140, 640, 130, 82],
        [320, 655, 110, 64],
        [1140, 640, 132, 82],
        [960, 655, 112, 64],
        [520, 210, 68, 44],
        [760, 210, 68, 44],
        [640, 178, 86, 48],
      ]) {
        paintSculptedBasaltBoulder(cg, bx, by, rx, ry, rng, 'rgba(218, 138, 255, 0.28)', false);
      }

      // Spiderwebbing Glowing Magma-Amethyst Fracture Veins (bloom + bright violet + hot white core)!
      const veins = [
        [505, 386, 432, 336, 364, 358, 294, 326],
        [775, 380, 854, 328, 926, 350, 998, 314],
        [534, 286, 476, 224, 438, 192, 392, 168],
        [746, 282, 812, 218, 852, 188, 902, 162],
        [488, 478, 404, 456, 340, 488, 272, 466],
        [792, 474, 876, 452, 944, 484, 1012, 462],
      ];
      for (const v of veins) {
        cg.save();
        cg.lineCap = 'round';
        cg.lineJoin = 'round';
        cg.strokeStyle = 'rgba(192, 64, 255, 0.32)';
        cg.lineWidth = 8;
        cg.beginPath();
        cg.moveTo(v[0], v[1]);
        cg.lineTo(v[2], v[3]);
        cg.lineTo(v[4], v[5]);
        cg.lineTo(v[6], v[7]);
        cg.stroke();
        cg.strokeStyle = 'rgba(240, 152, 255, 0.82)';
        cg.lineWidth = 2.4;
        cg.stroke();
        cg.strokeStyle = '#ffffff';
        cg.lineWidth = 0.9;
        cg.stroke();
        cg.restore();
      }

      // Monumental Weathered Ancient Cracked Flagstone Temple Steps + Molten Floor Cracks + Ancient Weapons!
      const cx = W * 0.5;
      const cy = 445;
      for (let st = 0; st < 6; st++) {
        const sw = 324 + st * 56;
        const sy = 564 + st * 24;
        const blocks = 7 + st;
        const bw = sw / blocks;
        for (let b = 0; b < blocks; b++) {
          const bx = cx - sw * 0.5 + b * bw;
          const shade = 0.82 + rng() * 0.34;
          cg.fillStyle = `rgb(${Math.round(38 * shade)},${Math.round(30 * shade)},${Math.round(56 * shade)})`;
          cg.strokeStyle = '#090612';
          cg.lineWidth = 1.8;
          cg.fillRect(bx + 1, sy, bw - 2, 24);
          cg.strokeRect(bx + 1, sy, bw - 2, 24);
          // Chiseled chipped corner cracks & top violet catchlight bevel
          cg.fillStyle = 'rgba(218, 152, 250, 0.16)';
          cg.fillRect(bx + 2, sy + 1, bw - 4, 2.2);
          if (rng() < 0.45) {
            cg.strokeStyle = 'rgba(6, 4, 12, 0.72)';
            cg.lineWidth = 1.1;
            cg.beginPath();
            cg.moveTo(bx + bw * 0.3, sy + 2);
            cg.lineTo(bx + bw * 0.48, sy + 14);
            cg.lineTo(bx + bw * 0.65, sy + 22);
            cg.stroke();
          }
        }
      }
      // Blazing Molten-Crimson & Amethyst Ground Cracks splitting straight down the temple steps!
      for (const pts of [
        [cx - 42, 566, cx - 58, 608, cx - 26, 650, cx - 48, 708],
        [cx + 38, 568, cx + 64, 616, cx + 34, 662, cx + 72, 712],
      ]) {
        cg.save();
        cg.strokeStyle = 'rgba(232, 62, 168, 0.42)';
        cg.lineWidth = 6;
        cg.beginPath();
        cg.moveTo(pts[0], pts[1]);
        cg.lineTo(pts[2], pts[3]);
        cg.lineTo(pts[4], pts[5]);
        cg.lineTo(pts[6], pts[7]);
        cg.stroke();
        cg.strokeStyle = '#ffcdf4';
        cg.lineWidth = 1.5;
        cg.stroke();
        cg.restore();
      }
      // Fallen Shattered Stone Pillar Drums & Ancient Rusted Samurai Katanas/Spears Half-Buried in the Volcanic Ash!
      for (const [wx, wy, ang] of [
        [cx - 216, 646, -0.28],
        [cx + 224, 638, 0.34],
        [cx - 266, 678, 0.18],
        [cx + 272, 672, -0.22],
      ]) {
        cg.save();
        cg.translate(wx, wy);
        cg.rotate(ang);
        cg.strokeStyle = '#6c748a';
        cg.lineWidth = 3.2;
        cg.beginPath();
        cg.moveTo(0, 8);
        cg.lineTo(0, -42);
        cg.stroke();
        cg.fillStyle = '#3a2a24';
        cg.fillRect(-7, -28, 14, 3.5);
        cg.fillRect(-2.2, -48, 4.4, 20);
        cg.restore();
      }
      // Broken carved stone balustrade side walls flanking the stairs
      for (const side of [-1, 1]) {
        cg.fillStyle = '#261f38';
        cg.strokeStyle = '#0a0714';
        cg.lineWidth = 2.2;
        cg.beginPath();
        cg.moveTo(cx + side * 162, 554);
        cg.lineTo(cx + side * 296, 686);
        cg.lineTo(cx + side * 276, 718);
        cg.lineTo(cx + side * 148, 574);
        cg.closePath();
        cg.fill();
        cg.stroke();
        // Horned Obsidian Demon Gargoyle Sculptures perched atop each archway shoulder!
        const gx = cx + side * 158;
        const gy = 542;
        cg.fillStyle = '#2d2442';
        cg.beginPath();
        cg.arc(gx, gy - 12, 14, 0, Math.PI * 2);
        cg.fill();
        cg.stroke();
        cg.beginPath();
        cg.moveTo(gx - 8, gy - 22);
        cg.lineTo(gx - 18, gy - 38);
        cg.lineTo(gx - 2, gy - 25);
        cg.moveTo(gx + 8, gy - 22);
        cg.lineTo(gx + 18, gy - 38);
        cg.lineTo(gx + 2, gy - 25);
        cg.fill();
        cg.fillStyle = '#ff4478';
        cg.fillRect(gx - 6, gy - 14, 4, 2.5);
        cg.fillRect(gx + 2, gy - 14, 4, 2.5);
      }

      // Twin Carved Guardian Stone Monolith Pillars with Relief Rune Bands & Spirit-Fire *Tōrō* Crowns!
      for (const side of [-1, 1]) {
        const px = cx + side * 160;
        const pg2 = cg.createLinearGradient(px - 28, 250, px + 28, 574);
        pg2.addColorStop(0, '#463864');
        pg2.addColorStop(0.5, '#251e3a');
        pg2.addColorStop(1, '#100c1c');
        cg.fillStyle = pg2;
        cg.strokeStyle = '#090612';
        cg.lineWidth = 2.4;
        // Stepped base plinth + fluted monolith column
        cg.fillRect(px - 32, 542, 64, 30);
        cg.strokeRect(px - 32, 542, 64, 30);
        cg.fillRect(px - 25, 286, 50, 258);
        cg.strokeRect(px - 25, 286, 50, 258);
        // Individual carved stone block drums + etched glowing violet runes!
        for (let dr = 0; dr < 5; dr++) {
          const dy = 310 + dr * 46;
          cg.strokeStyle = 'rgba(8, 5, 16, 0.72)';
          cg.lineWidth = 1.8;
          cg.beginPath();
          cg.moveTo(px - 25, dy);
          cg.lineTo(px + 25, dy);
          cg.stroke();
          cg.strokeStyle = 'rgba(226, 128, 255, 0.62)';
          cg.lineWidth = 1.5;
          cg.strokeRect(px - 10, dy + 10, 20, 24);
          cg.beginPath();
          cg.moveTo(px, dy + 13);
          cg.lineTo(px, dy + 31);
          cg.moveTo(px - 7, dy + 22);
          cg.lineTo(px + 7, dy + 22);
          cg.stroke();
        }
        // Heavy wrought-iron chain anchor ring bolted to inner side of monolith!
        cg.strokeStyle = '#76849e';
        cg.lineWidth = 3.2;
        cg.beginPath();
        cg.arc(px - side * 18, cy - 52, 8, 0, Math.PI * 2);
        cg.stroke();
        // Carved Stone *Tōrō* Lantern Crown Blazing with Violet Spirit-Fire!
        paintStoneToroLantern(cg, px, 290, 1.05, 0, '#f0a8ff');
        if (this.glowViolet) {
          cg.save();
          cg.globalAlpha = 0.56;
          cg.drawImage(this.glowViolet, px - 64, 224 - 64, 128, 128);
          cg.restore();
        }
      }

      // Monumental Megalithic Archway Built from 15 Individual Interlocking Chiseled Keystone Voussoirs!
      const archR = 132;
      const archY = cy - 26;
      const stones = 15;
      for (let i = 0; i < stones; i++) {
        const a1 = Math.PI + (i / stones) * Math.PI;
        const a2 = Math.PI + ((i + 1) / stones) * Math.PI;
        const aMid = (a1 + a2) * 0.5;
        const isKey = i === Math.floor(stones / 2);
        const rIn = archR - (isKey ? 20 : 16);
        const rOut = archR + (isKey ? 28 : 20);
        const shade = 0.85 + (i % 3) * 0.1;
        cg.fillStyle = `rgb(${Math.round(58 * shade)},${Math.round(46 * shade)},${Math.round(84 * shade)})`;
        cg.strokeStyle = '#0a0714';
        cg.lineWidth = 2.2;
        cg.beginPath();
        cg.moveTo(cx + Math.cos(a1) * rIn, archY + Math.sin(a1) * rIn);
        cg.lineTo(cx + Math.cos(a1) * rOut, archY + Math.sin(a1) * rOut);
        cg.lineTo(cx + Math.cos(a2) * rOut, archY + Math.sin(a2) * rOut);
        cg.lineTo(cx + Math.cos(a2) * rIn, archY + Math.sin(a2) * rIn);
        cg.closePath();
        cg.fill();
        cg.stroke();
        // Etched glowing violet ancient rune sigil on every arch voussoir!
        const rx = cx + Math.cos(aMid) * archR;
        const ry = archY + Math.sin(aMid) * archR;
        cg.fillStyle = isKey ? '#ffd8ff' : 'rgba(226, 138, 255, 0.72)';
        cg.beginPath();
        cg.arc(rx, ry, isKey ? 5 : 2.8, 0, Math.PI * 2);
        cg.fill();
      }

      // Tattered Sacred *Shimenawa* Sealing Rope + White *Shide* Paper Talismans Draped Across the Arch!
      cg.strokeStyle = '#9c8664';
      cg.lineWidth = 4.5;
      cg.beginPath();
      cg.moveTo(cx - 122, archY - 12);
      cg.quadraticCurveTo(cx, archY + 26, cx + 122, archY - 12);
      cg.stroke();
      cg.fillStyle = '#e8e2f0';
      for (const sx of [-78, -32, 32, 78]) {
        cg.beginPath();
        cg.moveTo(cx + sx, archY + 6);
        cg.lineTo(cx + sx - 5, archY + 18);
        cg.lineTo(cx + sx + 4, archY + 24);
        cg.lineTo(cx + sx - 2, archY + 34);
        cg.lineTo(cx + sx + 7, archY + 22);
        cg.closePath();
        cg.fill();
      }

      // Windswept Ancient Gnarled Pines & Fallen Stone Rubble framing the lower cliffs
      paintAncientPine(cg, 212, 578, 1.48, 1, '#080614', 'rgba(216,138,255,0.32)');
      paintAncientPine(cg, 1068, 572, 1.52, -1, '#080614', 'rgba(216,138,255,0.32)');
      paintAncientPine(cg, 344, 444, 0.92, 1, '#0a0818', 'rgba(216,138,255,0.26)');
      paintAncientPine(cg, 938, 442, 0.96, -1, '#0a0818', 'rgba(216,138,255,0.26)');
    }
    this.chaosMountainBg = cBg;

    // -------------------------------------------------------------------------
    // -------------------------------------------------------------------------
    // 5. ENVIRONMENT 5: STORM-DRENCHED MIDNIGHT CANYON GORGE (+ REAL GPU WATER & WATERFALLS!)
    // -------------------------------------------------------------------------
    const stBg = document.createElement('canvas');
    stBg.width = W;
    stBg.height = H;
    const sbg = stBg.getContext('2d');
    if (sbg) {
      // Deep atmospheric midnight storm sky with pale silver-indigo horizon haze
      const sky = sbg.createLinearGradient(0, 0, 0, 490);
      sky.addColorStop(0.0, '#02050c');
      sky.addColorStop(0.32, '#081124');
      sky.addColorStop(0.68, '#14203c');
      sky.addColorStop(0.92, '#1d2c4c');
      sky.addColorStop(1.0, '#0f1b32');
      sbg.fillStyle = sky;
      sbg.fillRect(0, 0, W, H);

      // Ghostly Full Moon Veiled Behind Storm Clouds + Volumetric Diagonal Moonlight Shafts Through the Rain!
      const moonX = 278;
      const moonY = 128;
      const mGlow = sbg.createRadialGradient(moonX, moonY, 10, moonX, moonY, 220);
      mGlow.addColorStop(0.0, 'rgba(218, 234, 255, 0.34)');
      mGlow.addColorStop(0.35, 'rgba(136, 168, 222, 0.14)');
      mGlow.addColorStop(1.0, 'rgba(40, 62, 106, 0)');
      sbg.fillStyle = mGlow;
      sbg.beginPath();
      sbg.arc(moonX, moonY, 220, 0, Math.PI * 2);
      sbg.fill();
      sbg.fillStyle = 'rgba(232, 242, 255, 0.48)';
      sbg.beginPath();
      sbg.arc(moonX, moonY, 34, 0, Math.PI * 2);
      sbg.fill();
      // Diagonal silver moonlight rain-shafts cutting down through the parted storm clouds!
      for (let sr = 0; sr < 4; sr++) {
        const sx = 240 + sr * 95;
        const shG = sbg.createLinearGradient(sx, 110, sx + 140, 486);
        shG.addColorStop(0.0, 'rgba(186, 214, 252, 0.08)');
        shG.addColorStop(0.6, 'rgba(154, 190, 236, 0.04)');
        shG.addColorStop(1.0, 'rgba(100, 140, 198, 0)');
        sbg.fillStyle = shG;
        sbg.beginPath();
        sbg.moveTo(sx - 18, 110);
        sbg.lineTo(sx + 26, 110);
        sbg.lineTo(sx + 195, 486);
        sbg.lineTo(sx + 105, 486);
        sbg.closePath();
        sbg.fill();
      }

      // Heavy Rolling Volumetric Thunderhead Storm Cloud Decks!
      paintVolumetricCumulus(sbg, 180, 134, 460, 38, 'rgba(10, 16, 34, 0.78)', 'rgba(28, 40, 68, 0.56)', 'rgba(174, 202, 244, 0.34)', rng);
      paintVolumetricCumulus(sbg, 680, 104, 580, 46, 'rgba(12, 16, 36, 0.84)', 'rgba(32, 40, 74, 0.62)', 'rgba(176, 168, 236, 0.34)', rng);
      paintVolumetricCumulus(sbg, 1120, 138, 460, 38, 'rgba(12, 16, 36, 0.82)', 'rgba(30, 38, 70, 0.58)', 'rgba(154, 174, 228, 0.28)', rng);

      // LAYER 1 (FAR): Misty High Alpine Sierra Faintly Looming Through the Rain Haze
      paintFacetedAlpinePeak(sbg, 160, 490, 340, 286, 0.30, 0.0, '#263656', '#101a32', '#14203a', '#0a1224');
      paintFacetedAlpinePeak(sbg, 560, 490, 390, 310, 0.32, 0.0, '#2a3a5c', '#111c34', '#15203a', '#0a1224');
      paintFacetedAlpinePeak(sbg, 1010, 490, 360, 342, 0.34, 0.0, '#2c385e', '#101830', '#141c36', '#080e1e');
      // Soft atmospheric rain-fog veil between Far Alps & Mid Gorge Bluffs!
      const haze1 = sbg.createLinearGradient(0, 240, 0, 490);
      haze1.addColorStop(0, 'rgba(28, 42, 74, 0)');
      haze1.addColorStop(0.7, 'rgba(54, 78, 118, 0.24)');
      haze1.addColorStop(1, 'rgba(22, 34, 62, 0.42)');
      sbg.fillStyle = haze1;
      sbg.fillRect(0, 240, W, 250);

      // LAYER 2 (MID-GORGE): Sheer Craggy Dark Basalt Canyon Walls Across the Raging River!
      paintFacetedAlpinePeak(sbg, 252, 490, 280, 212, 0.36, 0.0, '#22304c', '#0b1224', '#0e162a', '#060a14');
      paintFacetedAlpinePeak(sbg, 680, 490, 330, 232, 0.38, 0.0, '#253352', '#0c1326', '#0f172c', '#060a16');
      paintFacetedAlpinePeak(sbg, 1140, 490, 290, 260, 0.34, 0.0, '#263052', '#0c1226', '#0e1528', '#060914');

      // Dark Wet Rocky Cliff Chutes Behind Our 3 Real PixiJS WebGL GPU Waterfalls (gives them deep contrast!)
      for (const [wx, wyTop, ww] of [
        [252, 304, 42],
        [612, 276, 56],
        [1036, 292, 38],
      ]) {
        const chG = sbg.createLinearGradient(wx - ww * 0.6, wyTop, wx + ww * 0.6, wyTop);
        chG.addColorStop(0, 'rgba(5, 10, 20, 0)');
        chG.addColorStop(0.5, 'rgba(4, 8, 18, 0.72)');
        chG.addColorStop(1, 'rgba(5, 10, 20, 0)');
        sbg.fillStyle = chG;
        sbg.fillRect(wx - ww * 0.6, wyTop, ww * 1.2, 488 - wyTop);
      }

      // Ancient Weathered Cliffside Shadow-Clan Watchtower, Ruined Shrine Torii & Sagging Rope Bridge!
      sbg.fillStyle = '#0a1122';
      sbg.strokeStyle = '#050812';
      sbg.lineWidth = 1.4;
      sbg.fillRect(418, 334, 5, 52);
      sbg.fillRect(452, 334, 5, 52);
      sbg.fillRect(410, 352, 54, 6);
      sbg.beginPath();
      sbg.moveTo(400, 336);
      sbg.quadraticCurveTo(437, 320, 474, 336);
      sbg.closePath();
      sbg.fill();
      sbg.fillStyle = 'rgba(255, 198, 122, 0.65)';
      sbg.beginPath();
      sbg.arc(437, 344, 2.8, 0, Math.PI * 2);
      sbg.fill();
      sbg.fillStyle = '#0b1020';
      sbg.fillRect(932, 344, 5, 34);
      sbg.fillRect(962, 344, 5, 34);
      sbg.fillRect(924, 350, 50, 4);
      sbg.fillRect(920, 342, 58, 5);
      sbg.strokeStyle = 'rgba(146, 178, 224, 0.34)';
      sbg.lineWidth = 1.3;
      sbg.beginPath();
      sbg.moveTo(464, 358);
      sbg.quadraticCurveTo(524, 390, 578, 366);
      sbg.moveTo(464, 364);
      sbg.quadraticCurveTo(524, 396, 578, 372);
      sbg.stroke();

      // LAYER 3 (NEAR FAR BANK): Rocky Riverbank Bluff + Dense Storm-Whipped Pines & Cedars!
      sbg.fillStyle = '#070e1c';
      sbg.beginPath();
      sbg.moveTo(0, 490);
      for (let x = 0; x <= W; x += 14) {
        const y = 468 - Math.sin(x * 0.008) * 14 - Math.cos(x * 0.023) * 7;
        sbg.lineTo(x, y);
      }
      sbg.lineTo(W, 490);
      sbg.closePath();
      sbg.fill();

      for (let tx = 8; tx < W - 8; tx += 12 + Math.floor(rng() * 11)) {
        const ty = 472 - Math.sin(tx * 0.008) * 12;
        if (rng() < 0.22) {
          paintAncientPine(sbg, tx, ty + 14, 0.72 + rng() * 0.44, rng() < 0.5 ? 1 : -1, '#070d1b', 'rgba(166,198,242,0.22)');
        } else {
          paintDetailedCedar(sbg, tx, ty + 14, 22 + rng() * 28, 10 + rng() * 7, '#081020', 'rgba(154,188,236,0.20)', -0.12);
        }
      }
      // Half-submerged weathered mossy wooden pier pilings sticking out of the far misty river left
      for (const [px, ph] of [
        [134, 24],
        [164, 18],
        [192, 14],
      ]) {
        sbg.fillStyle = '#141a26';
        sbg.fillRect(px - 4, 486 - ph, 8, ph + 8);
        sbg.fillStyle = 'rgba(176, 208, 248, 0.24)';
        sbg.fillRect(px - 4, 486 - ph, 2.5, ph);
      }

      // Stormy Gorge Waterline Mist + Deep Dark Riverbed Backing for Real PixiJS GPU Storm Water!
      const fog = sbg.createLinearGradient(0, 404, 0, 490);
      fog.addColorStop(0, 'rgba(128,162,208,0)');
      fog.addColorStop(0.75, 'rgba(116,154,202,0.26)');
      fog.addColorStop(1, 'rgba(16,28,52,0.38)');
      sbg.fillStyle = fog;
      sbg.fillRect(0, 404, W, 86);

      sbg.fillStyle = '#060e1e';
      sbg.fillRect(0, 486, W, H - 486);
    }
    this.stormRiverbankBg = stBg;

    // -------------------------------------------------------------------------
    // 5B. FULL 1280x720 PER-PIXEL 3D NORMAL-MAPPED PBR WET VOLCANIC RIVERBANK!
    // (Real heightfield normals, Blinn-Phong wet gloss, warm Kagaribi firelight bounce,
    //  cold moonlight speculars, Voronoi interlocking wet river pebbles, procedural moss,
    //  sculpted ancient mossy stone steps, mirror rainwater puddles — ZERO cartoon outlines!)
    // -------------------------------------------------------------------------
    const stFg = document.createElement('canvas');
    stFg.width = W;
    stFg.height = H;
    const sfg = stFg.getContext('2d');
    if (sfg) {
      const terrainY = (x: number): number => {
        if (x < 210) return 546 + (210 - x) * 0.48 + (fbm4(x * 0.04, 1.3) - 0.5) * 10;
        if (x < 596) {
          const f = (x - 210) / 386;
          return lerp(526, 498, f) + (fbm4(x * 0.035, 2.7) - 0.5) * 9;
        }
        if (x < 742) {
          // Ancient stone steps carved naturally into the rocky slope (602..738)
          const rawF = (x - 596) / 146;
          const stepped = Math.floor(rawF * 6) / 6 + smoothstep(0.7, 1.0, (rawF * 6) % 1) / 6;
          const blend = lerp(smoothstep(596, 742, x), stepped, 0.58);
          return lerp(498, 434, blend) + (fbm4(x * 0.06, 4.1) - 0.5) * 5;
        }
        const f = clamp((x - 742) / (W - 742), 0, 1);
        return lerp(434, 444, f) - Math.sin(f * Math.PI) * 14 + (fbm4(x * 0.032, 6.2) - 0.5) * 11;
      };

      const topYArr = new Float32Array(W);
      for (let x = 0; x < W; x++) topYArr[x] = terrainY(x);

      const xMin = 148;
      const yMin = 412;
      const rw = W - xMin;
      const rh = H - yMin;

      // Pass 1: Build Continuous Multi-Scale 3D Geological Heightfield + Material Masks!
      const hBuf = new Float32Array(rw * rh);
      const puddleBuf = new Float32Array(rw * rh);
      const mossBuf = new Float32Array(rw * rh);
      const pebbleBuf = new Float32Array(rw * rh);

      const sampleHeight = (gx: number, gy: number): number => {
        const surfY = topYArr[clamp(gx, 0, W - 1)];
        const depth = Math.max(0, gy - surfY);

        // Macro stratified volcanic cliff ledges & bedding planes
        const strata = ridgedRock(gx * 0.011, gy * 0.026 + fbm4(gx * 0.008, gy * 0.01) * 1.4);
        // Mid-scale angular fractured basalt slabs & boulders
        const boulders = voronoiStone(gx * 0.018 + fbm4(gx * 0.02, gy * 0.02) * 0.55, gy * 0.032);
        // Fine Voronoi interlocking wet river pebbles concentrated along Kurogane's shore beach!
        const beachZone = (1 - smoothstep(560, 745, gx)) * smoothstep(0, 12, depth) * (1 - smoothstep(95, 190, depth));
        const pebbles = beachZone > 0.02 ? voronoiStone(gx * 0.088, gy * 0.145) : 0.5;
        // Micro-scale porous basalt stone grit
        const grit = fbm4(gx * 0.14, gy * 0.14);

        // Deep cliff overhang shadow groove beneath the Shadow Master's upper ledge
        const cliffUndercut =
          smoothstep(690, 760, gx) * Math.exp(-Math.pow((gy - (surfY + 42)) / 24, 2)) * 0.55;

        return strata * 1.15 + boulders * 0.85 + pebbles * beachZone * 0.52 + grit * 0.24 - cliffUndercut;
      };

      for (let py = 0; py < rh; py++) {
        const gy = yMin + py;
        const rowOff = py * rw;
        for (let px = 0; px < rw; px++) {
          const gx = xMin + px;
          const surfY = topYArr[gx];
          if (gy < surfY - 2) continue;

          const idx = rowOff + px;
          const depth = Math.max(0, gy - surfY);
          const beachZone = (1 - smoothstep(560, 745, gx)) * smoothstep(0, 12, depth) * (1 - smoothstep(95, 190, depth));

          // Mirror rainwater puddles nestled cleanly in shallow flat shoreline & ledge pockets!
          const p1 = Math.exp(-Math.pow((gx - 458) / 76, 2) - Math.pow((gy - 515) / 11, 2));
          const p2 = Math.exp(-Math.pow((gx - 344) / 48, 2) - Math.pow((gy - 526) / 8, 2));
          const p3 = Math.exp(-Math.pow((gx - 562) / 46, 2) - Math.pow((gy - 511) / 7.5, 2));
          const p4 = Math.exp(-Math.pow((gx - 874) / 62, 2) - Math.pow((gy - 434) / 7, 2));
          const pud = clamp((p1 + p2 + p3 + p4) * 1.35 - 0.35, 0, 1);
          puddleBuf[idx] = pud;

          const h = sampleHeight(gx, gy);
          // Flatten heightfield smoothly inside mirror puddles
          hBuf[idx] = lerp(h, 1.35, pud * 0.92);
          pebbleBuf[idx] = beachZone;
          mossBuf[idx] = fbm4(gx * 0.032 + 9.4, gy * 0.048 + 3.7) * (1 - pud) * smoothstep(26, 4, Math.abs(depth - 14));
        }
      }

      // Pass 2: Compute REAL 3D Surface Normals & Multi-Light PBR Wet Shading Per Pixel!
      const fgImg = sfg.createImageData(rw, rh);
      const out = fgImg.data;

      // Light 1: Cold Storm Moonlight (upper-left directional)
      const L1x = -0.52;
      const L1y = -0.74;
      const L1z = 0.42;
      // Half-vector H1 = normalize(L1 + V) where V = (0, 0, 1)
      const H1len = Math.hypot(L1x, L1y, L1z + 1);
      const H1x = L1x / H1len;
      const H1y = L1y / H1len;
      const H1z = (L1z + 1) / H1len;

      // Light 2: Warm Flickering Kagaribi Iron Fire-Brazier at (744, 392, z=70)
      const F2x = 744;
      const F2y = 392;
      const F2z = 72;

      // Light 3: Cold Arcane Violet Glow from Shadow Master at (855, 340, z=90)
      const V3x = 855;
      const V3y = 340;
      const V3z = 92;

      for (let py = 1; py < rh - 1; py++) {
        const gy = yMin + py;
        const rowOff = py * rw;
        for (let px = 1; px < rw - 1; px++) {
          const gx = xMin + px;
          const surfY = topYArr[gx];
          const edgeDist = gy - surfY;
          if (edgeDist < -1.5) continue;

          const idx = rowOff + px;
          const alpha = Math.round(clamp((edgeDist + 1.5) * 0.55, 0, 1) * 255);
          if (alpha <= 0) continue;

          const pud = puddleBuf[idx];
          const hC = hBuf[idx];
          const dX = (hBuf[idx - 1] - hBuf[idx + 1]) * 3.8;
          const dY = (hBuf[idx - rw] - hBuf[idx + rw]) * 3.8;
          let nx = dX;
          let ny = dY;
          let nz = 1.0;
          const nLen = Math.hypot(nx, ny, nz);
          nx /= nLen;
          ny /= nLen;
          nz /= nLen;

          // Blend flat glossy mirror normal inside standing rainwater puddles
          if (pud > 0.01) {
            nx = lerp(nx, 0.0, pud * 0.92);
            ny = lerp(ny, -0.82, pud * 0.92);
            nz = lerp(nz, 0.57, pud * 0.92);
          }

          // Automatic Crevice Ambient Occlusion (deep stone crevices & lower foreground shadow falloff)
          const ao = clamp(0.32 + hC * 0.42, 0.22, 1.0) * (1 - smoothstep(130, 290, edgeDist) * 0.62);

          // Base volcanic wet basalt / river cobble / emerald velvet moss albedo!
          const varNoise = fbm4(gx * 0.025 + 1.7, gy * 0.035 + 4.2);
          const isStep = gx >= 598 && gx <= 740 && edgeDist < 22;
          let albR = isStep ? 34 + varNoise * 22 : 16 + varNoise * 18 + pebbleBuf[idx] * 8;
          let albG = isStep ? 40 + varNoise * 24 : 21 + varNoise * 22 + pebbleBuf[idx] * 10;
          let albB = isStep ? 54 + varNoise * 28 : 32 + varNoise * 30 + pebbleBuf[idx] * 14;

          // Organic procedural wet emerald moss growing naturally on upward-facing sheltered stone pockets!
          const mossMask = clamp((mossBuf[idx] - 0.34) * 3.2, 0, 1) * clamp(-ny * 1.4 + 0.55, 0, 1);
          if (mossMask > 0.02) {
            albR = lerp(albR, 14 + varNoise * 16, mossMask * 0.85);
            albG = lerp(albG, 44 + varNoise * 34, mossMask * 0.85);
            albB = lerp(albB, 30 + varNoise * 20, mossMask * 0.85);
          }

          // 1. Cold Storm Moonlight Diffuse + Crisp Wet Specular Gloss (Blinn-Phong!)
          const ndl1 = Math.max(0, nx * L1x + ny * L1y + nz * L1z);
          const ndh1 = Math.max(0, nx * H1x + ny * H1y + nz * H1z);
          const specPow1 = pud > 0.2 ? 18 : 34;
          const wetSpec1 = Math.pow(ndh1, specPow1) * (1 - mossMask * 0.78) * (0.65 + pud * 0.9);
          // Soft wet horizon Fresnel sheen right along the upper rocky silhouettes
          const crownRim = Math.exp(-edgeDist * 0.22) * 0.55;

          let r = albR * (0.28 + ndl1 * 1.25) * ao + (wetSpec1 + crownRim * 0.28) * 145;
          let g = albG * (0.32 + ndl1 * 1.32) * ao + (wetSpec1 + crownRim * 0.32) * 176;
          let b = albB * (0.42 + ndl1 * 1.48) * ao + (wetSpec1 + crownRim * 0.38) * 224;

          // 2. Warm Kagaribi Fire-Brazier Point Light + Wet Amber Specular Bounce!
          const fdx = F2x - gx;
          const fdy = F2y - gy;
          const fDist = Math.sqrt(fdx * fdx + fdy * fdy + F2z * F2z);
          if (fDist < 370) {
            const atten = Math.pow(1 - fDist / 370, 2.0);
            const flx = fdx / fDist;
            const fly = fdy / fDist;
            const flz = F2z / fDist;
            const ndl2 = Math.max(0, nx * flx + ny * fly + nz * flz);
            const h2Len = Math.hypot(flx, fly, flz + 1);
            const ndh2 = Math.max(0, (nx * flx + ny * fly + nz * (flz + 1)) / h2Len);
            const spec2 = Math.pow(ndh2, 22) * (1 - mossMask * 0.75) * (0.75 + pud * 1.1);
            r += atten * (albR * ndl2 * 2.4 + spec2 * 225) * ao;
            g += atten * (albG * ndl2 * 1.25 + spec2 * 124) * ao;
            b += atten * (albB * ndl2 * 0.45 + spec2 * 44) * ao;
          }

          // 3. Subtle Cold Arcane Violet Rim Glow beneath the Shadow Master!
          const vdx = V3x - gx;
          const vdy = V3y - gy;
          const vDist = Math.sqrt(vdx * vdx + vdy * vdy + V3z * V3z);
          if (vDist < 260) {
            const vAtten = Math.pow(1 - vDist / 260, 2.1) * 0.55;
            const ndl3 = Math.max(0, (nx * vdx + ny * vdy + nz * V3z) / vDist);
            r += vAtten * (58 * ndl3 + 22) * ao;
            g += vAtten * (24 * ndl3 + 8) * ao;
            b += vAtten * (96 * ndl3 + 38) * ao;
          }

          // Mirror Sky & Fire Reflection Inside Standing Rainwater Puddles!
          if (pud > 0.02) {
            const skyRefR = 54 + (fDist < 340 ? (1 - fDist / 340) * 86 : 0);
            const skyRefG = 78 + (fDist < 340 ? (1 - fDist / 340) * 44 : 0);
            const skyRefB = 122 + (fDist < 340 ? (1 - fDist / 340) * 16 : 0);
            r = lerp(r, skyRefR, pud * 0.58);
            g = lerp(g, skyRefG, pud * 0.58);
            b = lerp(b, skyRefB, pud * 0.58);
          }

          const oIdx = idx * 4;
          out[oIdx] = clamp(r, 0, 255);
          out[oIdx + 1] = clamp(g, 0, 255);
          out[oIdx + 2] = clamp(b, 0, 255);
          out[oIdx + 3] = alpha;
        }
      }
      sfg.putImageData(fgImg, xMin, yMin);

      // 5B-2. PHOTO-SHADED, OUTLINE-FREE CINEMA GROUND PROPS (Soft Directional Light + Grounded AO Shadows!)
      // Helper: Soft Ambient-Occlusion Ground Shadow under any grounded prop
      const softContactShadow = (cx: number, cy: number, rx: number, ry: number, op = 0.68): void => {
        const sg = sfg.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx);
        sg.addColorStop(0, `rgba(2, 4, 10, ${op})`);
        sg.addColorStop(1, 'rgba(2, 4, 10, 0)');
        sfg.save();
        sfg.translate(cx, cy);
        sfg.scale(1, ry / rx);
        sfg.fillStyle = sg;
        sfg.beginPath();
        sfg.arc(0, 0, rx, 0, Math.PI * 2);
        sfg.fill();
        sfg.restore();
      };

      // A. Waterlogged Half-Submerged Black Cedar Shadow-Clan Skiff Wrecked on Left Shore (NO cartoon outlines!)
      sfg.save();
      sfg.translate(146, 522);
      sfg.rotate(-0.14);
      softContactShadow(-10, 14, 96, 18, 0.72);
      const hullG = sfg.createLinearGradient(0, -26, 0, 22);
      hullG.addColorStop(0.0, '#3a2c2c');
      hullG.addColorStop(0.32, '#1e171c');
      hullG.addColorStop(0.72, '#0e0c12');
      hullG.addColorStop(1.0, '#05060a');
      sfg.fillStyle = hullG;
      sfg.beginPath();
      sfg.moveTo(-108, -14);
      sfg.quadraticCurveTo(-20, -2, 86, -24);
      sfg.lineTo(68, 12);
      sfg.quadraticCurveTo(-24, 22, -92, 10);
      sfg.closePath();
      sfg.fill();
      // Weathered clinker plank shadow grooves + wet silver moonlight gunwale specular sheen!
      sfg.strokeStyle = 'rgba(4, 5, 10, 0.65)';
      sfg.lineWidth = 1.2;
      for (const dy of [-5, 3, 10]) {
        sfg.beginPath();
        sfg.moveTo(-98, -10 + dy);
        sfg.quadraticCurveTo(-18, 2 + dy, 78, -19 + dy);
        sfg.stroke();
      }
      sfg.strokeStyle = 'rgba(136, 26, 42, 0.78)';
      sfg.lineWidth = 2.6;
      sfg.beginPath();
      sfg.moveTo(-100, -11);
      sfg.quadraticCurveTo(-18, 1, 80, -20);
      sfg.stroke();
      sfg.strokeStyle = 'rgba(196, 220, 250, 0.34)';
      sfg.lineWidth = 1.3;
      sfg.beginPath();
      sfg.moveTo(-104, -14);
      sfg.quadraticCurveTo(-20, -2, 84, -24);
      sfg.stroke();
      // Splintered waterlogged timber ribs + mast stump (softly shaded, zero black outlines)
      sfg.strokeStyle = '#302424';
      sfg.lineWidth = 2.6;
      for (const [rx, rh] of [
        [-42, -26],
        [-16, -22],
        [18, -28],
        [44, -24],
      ]) {
        sfg.beginPath();
        sfg.moveTo(rx, -4);
        sfg.lineTo(rx + 4, rh);
        sfg.stroke();
      }
      sfg.strokeStyle = '#22191c';
      sfg.lineWidth = 4.0;
      sfg.beginPath();
      sfg.moveTo(-10, -6);
      sfg.lineTo(-14, -56);
      sfg.stroke();
      sfg.restore();

      // B. Photo-Shaded Weathered Mossy Stone *Tōrō* Shrine Lantern (x = 294, y = 520 — ZERO black outlines!)
      sfg.save();
      sfg.translate(294, 520);
      softContactShadow(0, 3, 28, 8, 0.72);
      sfg.rotate(-0.14);
      sfg.scale(0.92, 0.92);
      const toroG = sfg.createLinearGradient(-20, -76, 22, 0);
      toroG.addColorStop(0.0, '#4c5c76');
      toroG.addColorStop(0.45, '#283348');
      toroG.addColorStop(1.0, '#101624');
      sfg.fillStyle = toroG;
      sfg.fillRect(-16, -8, 32, 10);
      sfg.fillRect(-7, -38, 14, 30);
      sfg.beginPath();
      sfg.moveTo(-15, -38);
      sfg.lineTo(15, -38);
      sfg.lineTo(19, -45);
      sfg.lineTo(-19, -45);
      sfg.closePath();
      sfg.fill();
      sfg.fillStyle = '#080c16';
      sfg.fillRect(-10, -61, 20, 16);
      sfg.fillStyle = toroG;
      sfg.fillRect(-13, -61, 4, 16);
      sfg.fillRect(9, -61, 4, 16);
      sfg.beginPath();
      sfg.moveTo(-24, -60);
      sfg.quadraticCurveTo(-10, -72, 0, -76);
      sfg.quadraticCurveTo(10, -72, 24, -60);
      sfg.closePath();
      sfg.fill();
      sfg.beginPath();
      sfg.arc(0, -79, 3.8, 0, Math.PI * 2);
      sfg.fill();
      // Wet silver moonlight grazing the left stone face + organic mossy speckles (NO stroke lines!)
      sfg.fillStyle = 'rgba(196, 222, 255, 0.24)';
      sfg.beginPath();
      sfg.moveTo(-22, -61);
      sfg.quadraticCurveTo(-10, -72, 0, -76);
      sfg.lineTo(-2, -71);
      sfg.quadraticCurveTo(-11, -67, -20, -59);
      sfg.closePath();
      sfg.fill();
      sfg.fillStyle = 'rgba(28, 72, 54, 0.62)';
      for (let m = 0; m < 18; m++) {
        sfg.fillRect(-14 + rng() * 24, -72 + rng() * 64, 2 + rng() * 3, 1.5 + rng() * 2.5);
      }
      sfg.restore();

      // C. Forged Soot-Black Cast-Iron *Kagaribi* Fire-Brazier (x = 744, y = 434) With Glowing Incandescent Coals!
      sfg.save();
      sfg.translate(744, 434);
      softContactShadow(0, 2, 26, 7, 0.78);
      const pedG = sfg.createLinearGradient(-16, -12, 16, 2);
      pedG.addColorStop(0, '#3e3844');
      pedG.addColorStop(0.5, '#24222c');
      pedG.addColorStop(1, '#10121c');
      sfg.fillStyle = pedG;
      sfg.fillRect(-16, -12, 32, 14);
      sfg.strokeStyle = '#14151c';
      sfg.lineWidth = 3.2;
      sfg.beginPath();
      sfg.moveTo(-10, -12);
      sfg.lineTo(-4, -38);
      sfg.moveTo(10, -12);
      sfg.lineTo(4, -38);
      sfg.moveTo(0, -12);
      sfg.lineTo(0, -38);
      sfg.stroke();
      // Incandescent glowing orange-white embers inside the forged iron fire-basket!
      const coalG = sfg.createRadialGradient(0, -40, 2, 0, -40, 14);
      coalG.addColorStop(0.0, '#fff4cc');
      coalG.addColorStop(0.5, '#ff7828');
      coalG.addColorStop(1.0, '#5a120a');
      sfg.fillStyle = coalG;
      sfg.beginPath();
      sfg.moveTo(-14, -45);
      sfg.lineTo(14, -45);
      sfg.lineTo(9, -34);
      sfg.lineTo(-9, -34);
      sfg.closePath();
      sfg.fill();
      // Cast-iron cage bars silhouetted in front of the glowing coals with warm orange metal rim glints
      sfg.strokeStyle = '#14141a';
      sfg.lineWidth = 2.0;
      sfg.beginPath();
      sfg.moveTo(-16, -46);
      sfg.lineTo(16, -46);
      sfg.moveTo(-11, -34);
      sfg.lineTo(11, -34);
      for (const rx of [-14, -8, -2, 4, 10, 14]) {
        sfg.moveTo(rx, -46);
        sfg.lineTo(rx * 0.72, -34);
      }
      sfg.stroke();
      sfg.restore();

      // D. Weathered Mossy Ruined Granite Torii Pillar Behind Shadow Master (x = 974 — Warm Firelight Graze, ZERO Outlines!)
      sfg.save();
      softContactShadow(976, 426, 22, 6, 0.65);
      const pilG = sfg.createLinearGradient(966, 286, 988, 426);
      pilG.addColorStop(0.0, '#443c4e');
      pilG.addColorStop(0.35, '#262e42');
      pilG.addColorStop(1.0, '#101522');
      sfg.fillStyle = pilG;
      sfg.fillRect(968, 286, 16, 140);
      sfg.beginPath();
      sfg.moveTo(924, 304);
      sfg.lineTo(1002, 294);
      sfg.lineTo(1002, 306);
      sfg.lineTo(932, 314);
      sfg.closePath();
      sfg.fill();
      // Pitted stone micro-grain & subtle wet moss specks on the ruined pillar
      for (let g = 0; g < 45; g++) {
        sfg.fillStyle = g % 3 === 0 ? 'rgba(28, 72, 54, 0.45)' : 'rgba(6, 10, 18, 0.42)';
        sfg.fillRect(968 + rng() * 15, 290 + rng() * 132, 1.5 + rng() * 2.5, 1.5 + rng() * 2.5);
      }
      sfg.restore();

      // E. Organic Gnarled Wet Tree Roots, Delicate Creeping Ivy Tendrils & Serrated Japanese Sword-Ferns!
      sfg.save();
      sfg.lineCap = 'round';
      for (const [sx, sy, ex, ey, w] of [
        [1055, 428, 976, 526, 5.2],
        [1082, 432, 1034, 556, 4.2],
        [1112, 438, 1142, 544, 3.8],
        [762, 440, 710, 514, 4.0],
      ]) {
        sfg.strokeStyle = '#181214';
        sfg.lineWidth = w;
        sfg.beginPath();
        sfg.moveTo(sx, sy);
        sfg.bezierCurveTo(lerp(sx, ex, 0.3) - 14, lerp(sy, ey, 0.35), lerp(sx, ex, 0.7) + 12, lerp(sy, ey, 0.72), ex, ey);
        sfg.stroke();
        sfg.strokeStyle = 'rgba(176, 206, 244, 0.18)';
        sfg.lineWidth = 1.0;
        sfg.stroke();
      }
      // Fine serrated sword-ferns (delicate individual leaflet pinnae, zero cartoon strokes!)
      for (const [fx, fy, dir] of [
        [632, 502, -1],
        [722, 446, -1],
        [1086, 436, 1],
        [334, 534, -1],
      ]) {
        for (let fr = 0; fr < 5; fr++) {
          const ang = -0.95 + fr * 0.36;
          const len = 26 + (fr % 2) * 10;
          const tx = fx + dir * Math.cos(ang) * len;
          const ty = fy + Math.sin(ang) * len - 8;
          sfg.strokeStyle = 'rgba(22, 56, 44, 0.85)';
          sfg.lineWidth = 1.3;
          sfg.beginPath();
          sfg.moveTo(fx, fy);
          sfg.quadraticCurveTo(lerp(fx, tx, 0.5), lerp(fy, ty, 0.5) - 6, tx, ty);
          sfg.stroke();
          for (let p = 1; p <= 6; p++) {
            const pf = p / 7;
            const px = lerp(fx, tx, pf);
            const py = lerp(fy, ty, pf) - Math.sin(pf * Math.PI) * 5;
            const pin = (1 - pf * 0.65) * 5.2;
            sfg.strokeStyle = 'rgba(34, 78, 60, 0.72)';
            sfg.lineWidth = 1.1;
            sfg.beginPath();
            sfg.moveTo(px - pin * 0.4, py - pin * 0.7);
            sfg.lineTo(px + pin * 0.4, py + pin * 0.7);
            sfg.stroke();
          }
        }
      }
      // Subtle soaked battlefield accents resting naturally in the mud (ZERO hard black outlines!)
      for (const [ax, ay, ang] of [
        [374, 517, -0.42],
        [528, 509, 0.36],
        [412, 526, 0.14],
      ]) {
        sfg.save();
        sfg.translate(ax, ay);
        sfg.rotate(ang);
        sfg.strokeStyle = 'rgba(72, 48, 36, 0.88)';
        sfg.lineWidth = 1.6;
        sfg.beginPath();
        sfg.moveTo(-16, 0);
        sfg.lineTo(13, 0);
        sfg.stroke();
        sfg.fillStyle = 'rgba(138, 28, 44, 0.82)';
        sfg.beginPath();
        sfg.moveTo(-16, 0);
        sfg.lineTo(-9, -3.5);
        sfg.lineTo(-7, 0);
        sfg.lineTo(-9, 3.5);
        sfg.closePath();
        sfg.fill();
        sfg.restore();
      }
      // Wet glistening rainwater runoff rivulets catching silver moonlight on the PBR cliff
      sfg.strokeStyle = 'rgba(196, 224, 255, 0.24)';
      sfg.lineWidth = 1.3;
      for (const [rx, ry1, ry2] of [
        [756, 438, 526],
        [832, 434, 542],
        [988, 426, 538],
        [648, 486, 588],
      ]) {
        sfg.beginPath();
        sfg.moveTo(rx, ry1);
        sfg.bezierCurveTo(rx - 5, lerp(ry1, ry2, 0.35), rx + 7, lerp(ry1, ry2, 0.7), rx - 2, ry2);
        sfg.stroke();
      }
      sfg.restore();

      // Storm-Bent Ancient Gnarled Pine & Dark Nocturnal Framing Foliage!
      drawStudioTree(sfg, 1218, 464, 0.44, false, 2, -1, 0.52);
      paintAncientPine(sfg, 1152, 438, 1.65, -1, '#060a14', 'rgba(166, 198, 240, 0.22)');
      drawStudioTree(sfg, -14, 240, 0.42, false, 1, 1, 0.52);
    }
    this.stormRiverbankFg = stFg;
  }

  // ===========================================================================
  // HELPER PAINTERS (Moored Ferry, 3D Orbit Rings, Silhouettes & Petals)
  // ===========================================================================
  private drawDetailedMooredFerry(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
    ctx.save();
    ctx.translate(x, y);
    // Stern woven bamboo canopy pavilion
    ctx.fillStyle = '#4a3222';
    ctx.strokeStyle = '#140b08';
    ctx.lineWidth = 2;
    ctx.fillRect(-108, -76, 6, 66);
    ctx.fillRect(-44, -76, 6, 66);
    ctx.fillStyle = '#7c5c3a';
    ctx.beginPath();
    ctx.moveTo(-120, -72);
    ctx.quadraticCurveTo(-74, -104, -28, -72);
    ctx.lineTo(-34, -64);
    ctx.quadraticCurveTo(-74, -88, -114, -64);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Sculpted clinker-planked Japanese cedar hull
    const hg = ctx.createLinearGradient(0, -24, 0, 28);
    hg.addColorStop(0, '#84563a');
    hg.addColorStop(0.55, '#4c2c1e');
    hg.addColorStop(1, '#1c100c');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(-136, -22);
    ctx.quadraticCurveTo(0, -6, 146, -26);
    ctx.quadraticCurveTo(132, 18, 86, 26);
    ctx.lineTo(-92, 26);
    ctx.quadraticCurveTo(-124, 18, -136, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Curved bow lantern davit + warm swaying paper lantern!
    ctx.strokeStyle = '#3a2218';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(116, -18);
    ctx.quadraticCurveTo(116, -62, 126, -80);
    ctx.lineTo(142, -80);
    ctx.stroke();
    const sw = Math.sin(t * 3.0) * 2.5;
    if (this.glowAmber) {
      ctx.globalAlpha = 0.72;
      ctx.drawImage(this.glowAmber, 142 + sw - 38, -62 - 38, 76, 76);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = '#fff0b2';
    ctx.beginPath();
    ctx.ellipse(142 + sw, -62, 8, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private draw3DOrbitRing(
    ctx: CanvasRenderingContext2D,
    rx: number,
    ry: number,
    phase: number,
    tilt: number,
    alpha: number,
    isFront: boolean,
  ): void {
    ctx.save();
    ctx.rotate(tilt);
    ctx.strokeStyle = isFront
      ? `rgba(236, 178, 255, ${(alpha * 0.85).toFixed(2)})`
      : `rgba(148, 72, 218, ${(alpha * 0.42).toFixed(2)})`;
    ctx.lineWidth = isFront ? 2.6 : 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, isFront ? 0 : Math.PI, isFront ? Math.PI : Math.PI * 2);
    ctx.stroke();

    for (let k = 0; k < 6; k++) {
      const ang = phase + (k / 6) * Math.PI * 2;
      const inFront = Math.sin(ang) >= 0;
      if (inFront !== isFront) continue;
      const ox = Math.cos(ang) * rx;
      const oy = Math.sin(ang) * ry;
      ctx.fillStyle = k % 2 === 0 ? '#fff2ff' : '#ffd878';
      ctx.beginPath();
      ctx.arc(ox, oy, isFront ? 4.4 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawSakuraPetals(ctx: CanvasRenderingContext2D, alpha: number): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    for (const p of this.petals) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = '#ffc4de';
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}
