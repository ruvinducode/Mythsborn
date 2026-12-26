import { audioManager } from '@core/AudioManager';
import { STORAGE_SEEN_CUTSCENES } from '@ui/CutscenePlayer';
import {
  CutsceneVoicePlayer,
  KAEL_VOICE_DIR,
  KAEL_VOICES,
  NINJA_LEADER_VOICE_DIR,
  NINJA_LEADER_VOICES,
  NINJA_VOICES,
  NINJAS_VOICE_DIR,
} from '@ui/cutsceneVoice';

export const CRIMSON_SLOPE_DURATION = 28.8;

export interface CrimsonSlopeShotMeta {
  readonly id: 0 | 1 | 2 | 3 | 4;
  readonly start: number;
  readonly end: number;
  readonly angleTag: string;
  readonly speaker: string;
  readonly speakerIcon: string;
  readonly speakerAccent: string;
  readonly subtitle: string;
}

export const CRIMSON_SLOPE_SHOTS: readonly CrimsonSlopeShotMeta[] = [
  {
    id: 0,
    start: 0.0,
    end: 4.4,
    angleTag: 'CRIMSON BRIDGE · WIDE AMBUSH',
    speaker: 'AKAKAGE SHINOBI',
    speakerIcon: 'bi-exclamation-diamond-fill',
    speakerAccent: '#ff5266',
    subtitle: '"Stop right there, Ronin! None may cross Crimson Bridge!"',
  },
  {
    id: 1,
    start: 4.4,
    end: 10.5,
    angleTag: 'SHADOW BLADE LIEUTENANT · ENTRANCE',
    speaker: 'SHADOW BLADE LIEUTENANT',
    speakerIcon: 'bi-lightning-fill',
    speakerAccent: '#facc15',
    subtitle: '"So you\'re the ronin who broke our bandits. You will not reach the Pagoda alive!"',
  },
  {
    id: 2,
    start: 10.5,
    end: 17.4,
    angleTag: 'KAEL · REVERSE CLOSE-UP',
    speaker: 'KAEL',
    speakerIcon: 'bi-person-fill',
    speakerAccent: '#78f0ff',
    subtitle: '"Your Commander stole the Chaos Cave Key! Stand aside — or I\'ll cut straight through your shadows!"',
  },
  {
    id: 3,
    start: 17.4,
    end: 25.5,
    angleTag: 'NINJA LEADER · AMBUSH ORDER',
    speaker: 'SHADOW BLADE LIEUTENANT',
    speakerIcon: 'bi-fire',
    speakerAccent: '#facc15',
    subtitle: '"Raijin! Akakage! Test his steel — if he survives you five, I\'ll finish him myself!"',
  },
  {
    id: 4,
    start: 25.5,
    end: CRIMSON_SLOPE_DURATION,
    angleTag: 'KAEL · TWIN BLADES READY',
    speaker: 'KAEL',
    speakerIcon: 'bi-lightning-charge-fill',
    speakerAccent: '#78f0ff',
    subtitle: '"Five against one? Bring it on!"',
  },
];

export interface CrimsonSlopeDirectorFrame {
  readonly shotId: 0 | 1 | 2 | 3 | 4;
  readonly u: number;
  readonly elapsed: number;
  readonly dt: number;
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/**
 * Procedural Shinobi Audio Score:
 * Japanese shakuhachi/koto tension, shadow-smoke bursts, twin-blade steel clangs & taiko war drums!
 */
class CrimsonSlopeAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private activeNodes: AudioNode[] = [];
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
      master.gain.value = 0.52;
      master.connect(ctx.destination);
      this.master = master;

      const len = Math.floor(ctx.sampleRate * 1.2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // Silent fallback
    }
  }

  public playSmokePoof(delay = 0, vol = 0.30): void {
    if (this.disposed || !this.ctx || !this.master || !this.noiseBuf || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(780, now);
    lp.frequency.exponentialRampToValueAtTime(190, now + 0.36);
    lp.Q.value = 0.9;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.42);
    this.activeNodes.push(src);
  }

  public playTaiko(delay = 0, vol = 0.48, pitch = 88): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch * 1.48, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, now + 0.40);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.78);
    this.activeNodes.push(osc);
  }

  public playKoto(freq: number, delay = 0, vol = 0.22): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3400, now);
    lp.frequency.exponentialRampToValueAtTime(420, now + 1.1);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 1.3);
    this.activeNodes.push(osc);
  }

  public playSteelRing(delay = 0, high = false): void {
    if (this.disposed || !this.ctx || !this.master || !this.noiseBuf || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const ring = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const rg = this.ctx.createGain();
    ring.type = 'sawtooth';
    ring.frequency.setValueAtTime(high ? 2600 : 2100, now);
    ring.frequency.exponentialRampToValueAtTime(high ? 3800 : 1200, now + 0.35);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(high ? 3200 : 2500, now);
    bp.Q.value = 5.2;
    rg.gain.setValueAtTime(0.0001, now);
    rg.gain.linearRampToValueAtTime(0.18, now + 0.012);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
    ring.connect(bp);
    bp.connect(rg);
    rg.connect(this.master);
    ring.start(now);
    ring.stop(now + 0.56);
    this.activeNodes.push(ring);
  }

  public dispose(): void {
    this.disposed = true;
    for (const n of this.activeNodes) {
      try {
        (n as OscillatorNode).stop?.();
      } catch {
        // Ignore
      }
    }
    this.activeNodes = [];
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.master = null;
    this.noiseBuf = null;
  }
}

export interface CrimsonSlopeCutsceneCallbacks {
  persist?: boolean;
  onStart?: () => void;
  onRenderFrame?: (frame: CrimsonSlopeDirectorFrame) => void;
  onEnd?: () => void;
}

/**
 * 100% Real In-Engine 5-Shot Multi-Angle Pre-Fight Cutscene: "Ambush at Crimson Slope"
 * Directs the real Crimson Bridge, PixiJS Crimson Pond water, all 5 Red & Yellow Shinobi,
 * the Shadow Blade Lieutenant (Ninja Leader), and Kael with live talking mouth lip-sync!
 */
export class CrimsonSlopeCutscene {
  private readonly callbacks: CrimsonSlopeCutsceneCallbacks;
  private readonly persist: boolean;
  private seen = false;

  private root: HTMLElement | null = null;
  private elFxOverlay: HTMLElement | null = null;
  private elAngleTag: HTMLElement | null = null;
  private elSpeaker: HTMLElement | null = null;
  private elSubtitle: HTMLElement | null = null;
  private elProgress: HTMLElement | null = null;

  private audio: CrimsonSlopeAudio | null = null;
  private voices: CutsceneVoicePlayer | null = null;
  private active = false;
  private finishing = false;
  private elapsed = 0;
  private lastTs = 0;
  private rafId: number | null = null;
  private lastShotIdx = -1;
  private cuedEvents = new Set<string>();
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(callbacks: CrimsonSlopeCutsceneCallbacks = {}) {
    this.callbacks = callbacks;
    this.persist = callbacks.persist !== false;
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
  }

  public mount(): void {
    if (this.persist) this.loadSeen();
  }

  public isPlaying(): boolean {
    return this.active;
  }

  public hasSeen(): boolean {
    return this.seen;
  }

  public markSeen(): void {
    this.seen = true;
    this.persistSeen();
  }

  public resetSeen(): void {
    this.seen = false;
    if (!this.persist) return;
    try {
      const raw = localStorage.getItem(STORAGE_SEEN_CUTSCENES);
      if (!raw) return;
      const arr = (JSON.parse(raw) as string[]).filter((id) => id !== 'crimson_slope');
      localStorage.setItem(STORAGE_SEEN_CUTSCENES, JSON.stringify(arr));
    } catch {
      // Ignore storage errors
    }
  }

  public play(): void {
    if (this.active) return;
    this.active = true;
    this.finishing = false;
    this.elapsed = 0;
    this.lastShotIdx = -1;
    this.cuedEvents.clear();
    this.markSeen();

    document.body.classList.add('mira-cutscene-active');
    audioManager.setCutsceneDucking(true);
    this.callbacks.onStart?.();

    const existing = document.getElementById('mira-cutscene-root');
    if (existing) existing.remove();

    const root = document.createElement('div');
    root.id = 'mira-cutscene-root';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Ambush at Crimson Slope Cutscene');
    root.innerHTML = `
      <div class="lf-stage mc-stage">
        <div id="mc-fx-overlay" class="mc-fx-overlay"></div>
        <div class="mc-letterbox mc-letterbox-top">
          <div class="mc-chapter-tag">
            <i class="bi bi-film" aria-hidden="true"></i>
            <span>AMBUSH AT CRIMSON SLOPE</span>
          </div>
          <div id="mc-angle-tag" class="mc-angle-tag"></div>
        </div>
        <div class="mc-letterbox mc-letterbox-bottom">
          <div class="mc-sub-wrap">
            <div id="mc-speaker" class="mc-speaker"></div>
            <div id="mc-subtitle" class="mc-subtitle"></div>
          </div>
          <div class="mc-bottom-actions">
            <button type="button" id="mc-skip-btn" class="lf-pill-btn">
              <i class="bi bi-skip-forward-fill" aria-hidden="true"></i><span>Skip</span>
            </button>
          </div>
          <div class="mc-progress-track"><div id="mc-progress-fill"></div></div>
        </div>
      </div>
    `;

    document.body.appendChild(root);
    this.root = root;
    this.elFxOverlay = root.querySelector('#mc-fx-overlay');
    this.elAngleTag = root.querySelector('#mc-angle-tag');
    this.elSpeaker = root.querySelector('#mc-speaker');
    this.elSubtitle = root.querySelector('#mc-subtitle');
    this.elProgress = root.querySelector('#mc-progress-fill');

    root.querySelector<HTMLButtonElement>('#mc-skip-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.finish();
    });

    window.addEventListener('keydown', this.onKeyDownBound, true);

    this.audio = new CrimsonSlopeAudio();
    this.audio.start();
    this.voices = new CutsceneVoicePlayer();

    requestAnimationFrame(() => {
      root.classList.add('open');
    });

    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame((ts) => this.tick(ts));
  }

  private finish(): void {
    if (this.finishing || !this.active) return;
    this.finishing = true;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.onKeyDownBound, true);

    this.audio?.dispose();
    this.audio = null;
    this.voices?.dispose();
    this.voices = null;

    const rootToRemove = this.root;
    this.root = null;
    this.elFxOverlay = null;
    if (rootToRemove) {
      rootToRemove.classList.remove('open');
      rootToRemove.classList.add('fading-out');
      setTimeout(() => rootToRemove.remove(), 360);
    }

    document.body.classList.remove('mira-cutscene-active');
    this.active = false;
    this.finishing = false;
    audioManager.setCutsceneDucking(false);
    this.callbacks.onEnd?.();
  }

  public destroy(): void {
    if (this.active) this.finish();
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (!this.active) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.finish();
      return;
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      const cur = this.getShot(this.elapsed);
      if (cur.id < CRIMSON_SLOPE_SHOTS.length - 1) {
        this.voices?.stopCurrent();
        this.elapsed = CRIMSON_SLOPE_SHOTS[cur.id + 1].start + 0.01;
      } else {
        this.finish();
      }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  }

  private getShot(t: number): CrimsonSlopeShotMeta {
    for (let i = 0; i < CRIMSON_SLOPE_SHOTS.length; i++) {
      if (t < CRIMSON_SLOPE_SHOTS[i].end) return CRIMSON_SLOPE_SHOTS[i];
    }
    return CRIMSON_SLOPE_SHOTS[CRIMSON_SLOPE_SHOTS.length - 1];
  }

  private cueOnce(key: string, fn: () => void): void {
    if (this.cuedEvents.has(key)) return;
    this.cuedEvents.add(key);
    fn();
  }

  private triggerAudioCues(t: number): void {
    const a = this.audio;
    if (!a) return;

    this.cueOnce('cs0_smoke', () => {
      a.playSmokePoof(0.05, 0.34);
      a.playTaiko(0.08, 0.48, 86);
      a.playSteelRing(0.45, false);
      a.playKoto(293.66, 0.50, 0.20);
      a.playKoto(311.13, 0.85, 0.18);
      this.voices?.play(NINJAS_VOICE_DIR, NINJA_VOICES.akakageStopBridge, 0.16, 0.96);
    });
    if (t >= 4.42) {
      this.cueOnce('cs1_leader', () => {
        a.playSmokePoof(0.0, 0.38);
        a.playTaiko(0.28, 0.56, 74);
        a.playSteelRing(0.40, true);
        a.playKoto(220.0, 0.65, 0.22);
        this.voices?.play(NINJA_LEADER_VOICE_DIR, NINJA_LEADER_VOICES.brokeBandits, 0.16, 0.96);
      });
    }
    if (t >= 10.52) {
      this.cueOnce('cs2_kael', () => {
        a.playKoto(440.0, 0.06, 0.22);
        a.playKoto(587.33, 0.38, 0.20);
        a.playTaiko(0.55, 0.38, 96);
        this.voices?.play(KAEL_VOICE_DIR, KAEL_VOICES.crimsonConfront, 0.14, 0.96);
      });
    }
    if (t >= 17.42) {
      this.cueOnce('cs3_order', () => {
        a.playTaiko(0.0, 0.44, 92);
        a.playSteelRing(0.32, true);
        a.playTaiko(0.65, 0.38, 108);
        a.playSmokePoof(1.55, 0.34);
        a.playTaiko(1.62, 0.46, 84);
        this.voices?.play(NINJA_LEADER_VOICE_DIR, NINJA_LEADER_VOICES.testHisSteel, 0.14, 0.96);
      });
    }
    if (t >= 25.52) {
      this.cueOnce('cs4_ready', () => {
        a.playSteelRing(0.28, true);
        a.playTaiko(0.34, 0.54, 90);
        a.playKoto(293.66, 0.38, 0.22);
        a.playKoto(440.0, 0.56, 0.22);
        a.playKoto(587.33, 0.76, 0.24);
        this.voices?.play(KAEL_VOICE_DIR, KAEL_VOICES.crimsonReady, 0.14, 0.98);
      });
    }
  }

  private tick(ts: number): void {
    if (!this.active || this.finishing) return;
    const dt = clamp((ts - this.lastTs) / 1000, 0.001, 0.05);
    this.lastTs = ts;
    this.elapsed += dt;

    if (this.elapsed >= CRIMSON_SLOPE_DURATION) {
      this.finish();
      return;
    }

    const shot = this.getShot(this.elapsed);
    const u = clamp((this.elapsed - shot.start) / Math.max(0.01, shot.end - shot.start), 0, 1);

    this.triggerAudioCues(this.elapsed);
    this.syncOverlayHud(shot);
    this.callbacks.onRenderFrame?.({
      shotId: shot.id,
      u,
      elapsed: this.elapsed,
      dt,
    });

    this.rafId = requestAnimationFrame((nextTs) => this.tick(nextTs));
  }

  private syncOverlayHud(shot: CrimsonSlopeShotMeta): void {
    const localT = this.elapsed - shot.start;
    const secOut = shot.end - this.elapsed;

    if (shot.id !== this.lastShotIdx) {
      this.lastShotIdx = shot.id;
      if (this.elAngleTag) this.elAngleTag.textContent = shot.angleTag;
      if (this.elSpeaker) {
        this.elSpeaker.style.color = shot.speakerAccent;
        this.elSpeaker.innerHTML = `<i class="bi ${shot.speakerIcon}" aria-hidden="true"></i><span>${shot.speaker}</span>`;
      }
    }

    if (this.elSubtitle) {
      const chars = Math.min(shot.subtitle.length, Math.floor(Math.max(0, localT - 0.12) * 56));
      this.elSubtitle.textContent = shot.subtitle.slice(0, chars);
    }

    if (this.elProgress) {
      this.elProgress.style.width = `${((this.elapsed / CRIMSON_SLOPE_DURATION) * 100).toFixed(2)}%`;
    }

    if (this.elFxOverlay) {
      let bg = 'transparent';
      if (localT < 0.20) {
        const a = 1 - localT / 0.20;
        bg = `rgba(6, 8, 16, ${(a * 0.86).toFixed(3)})`;
      } else if (secOut < 0.18) {
        const a = 1 - secOut / 0.18;
        bg = `rgba(6, 8, 16, ${(a * 0.82).toFixed(3)})`;
      }
      this.elFxOverlay.style.background = bg;
    }
  }

  private loadSeen(): void {
    try {
      const raw = localStorage.getItem(STORAGE_SEEN_CUTSCENES);
      if (!raw) return;
      const arr = JSON.parse(raw) as string[];
      if (Array.isArray(arr) && arr.includes('crimson_slope')) {
        this.seen = true;
      }
    } catch {
      // Ignore
    }
  }

  private persistSeen(): void {
    if (!this.persist) return;
    try {
      const raw = localStorage.getItem(STORAGE_SEEN_CUTSCENES);
      const arr = raw ? (JSON.parse(raw) as string[]) : [];
      if (!arr.includes('crimson_slope')) {
        arr.push('crimson_slope');
        localStorage.setItem(STORAGE_SEEN_CUTSCENES, JSON.stringify(arr));
      }
    } catch {
      // Ignore
    }
  }
}
