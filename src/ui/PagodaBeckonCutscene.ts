import { audioManager } from '@core/AudioManager';
import { STORAGE_SEEN_CUTSCENES } from '@ui/CutscenePlayer';

export const PAGODA_BECKON_DURATION = 12.0;

export interface PagodaBeckonShotMeta {
  readonly id: 0 | 1 | 2 | 3;
  readonly start: number;
  readonly end: number;
  readonly angleTag: string;
  readonly speaker: string;
  readonly speakerIcon: string;
  readonly speakerAccent: string;
  readonly subtitle: string;
}

export const PAGODA_BECKON_SHOTS: readonly PagodaBeckonShotMeta[] = [
  {
    id: 0,
    start: 0.0,
    end: 3.1,
    angleTag: '',
    speaker: '',
    speakerIcon: '',
    speakerAccent: '',
    subtitle: '',
  },
  {
    id: 1,
    start: 3.1,
    end: 6.3,
    angleTag: '',
    speaker: '',
    speakerIcon: '',
    speakerAccent: '',
    subtitle: '',
  },
  {
    id: 2,
    start: 6.3,
    end: 9.6,
    angleTag: '',
    speaker: '',
    speakerIcon: '',
    speakerAccent: '',
    subtitle: '',
  },
  {
    id: 3,
    start: 9.6,
    end: PAGODA_BECKON_DURATION,
    angleTag: '',
    speaker: '',
    speakerIcon: '',
    speakerAccent: '',
    subtitle: '',
  },
];

export interface PagodaBeckonDirectorFrame {
  readonly shotId: 0 | 1 | 2 | 3;
  readonly u: number;
  readonly elapsed: number;
  readonly dt: number;
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/**
 * Atmospheric Rooftop Sunset Audio Score:
 * High-altitude pagoda wind gusts, resonant bronze temple bell (Bonsho),
 * tense koto resonance, and a sharp eye-glint chime on Kurogane's silent smirk!
 */
class PagodaBeckonAudio {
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
      master.gain.value = 0.50;
      master.connect(ctx.destination);
      this.master = master;

      const len = Math.floor(ctx.sampleRate * 2.0);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      // Continuous soft high-rooftop sunset wind bed
      this.startWindBed();
    } catch {
      // Silent fallback
    }
  }

  private startWindBed(): void {
    if (this.disposed || !this.ctx || !this.master || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, now);
    bp.frequency.linearRampToValueAtTime(620, now + 4.5);
    bp.frequency.linearRampToValueAtTime(420, now + 9.0);
    bp.frequency.linearRampToValueAtTime(780, now + 11.4);
    bp.Q.value = 1.8;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 1.2);
    g.gain.setValueAtTime(0.14, now + 9.4);
    g.gain.linearRampToValueAtTime(0.22, now + 10.6);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 12.2);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 12.4);
    this.activeNodes.push(src);
  }

  public playTempleBell(delay = 0, vol = 0.36): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const freqs = [116.54, 233.08, 349.6, 512.0];
    const gains = [1.0, 0.45, 0.22, 0.10];
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freqs[i], now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol * gains[i], now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (i === 0 ? 4.2 : 2.6 - i * 0.4));
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 4.4);
      this.activeNodes.push(osc);
    }
  }

  public playTaiko(delay = 0, vol = 0.46, pitch = 74): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.42, now + 0.48);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.92);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.95);
    this.activeNodes.push(osc);
  }

  public playKoto(freq: number, delay = 0, vol = 0.20): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2800, now);
    lp.frequency.exponentialRampToValueAtTime(360, now + 1.4);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 1.65);
    this.activeNodes.push(osc);
  }

  public playEyeGlint(delay = 0): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1680, now);
    osc.frequency.exponentialRampToValueAtTime(3240, now + 0.28);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, now);
    bp.Q.value = 3.5;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.65);
    this.activeNodes.push(osc);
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

export interface PagodaBeckonCutsceneCallbacks {
  persist?: boolean;
  onStart?: () => void;
  onRenderFrame?: (frame: PagodaBeckonDirectorFrame) => void;
  onEnd?: () => void;
}

const SEEN_STORAGE_KEY = 'pagoda_beckon_pov';

/**
 * 100% Real In-Engine 4-Shot First-Person POV Cutscene: "The Commander's Challenge"
 * Triggers right after Kael defeats the Shadow Blade Lieutenant (Ninja Leader).
 * Kael looks up from Crimson Bridge in First-Person View toward the real Evening Sakura
 * Pagoda Roof, where Commander Kurogane stands in blazing backlit sunset shadow silently
 * gesturing and smirking to beckon Kael up to the roof.
 */
export class PagodaBeckonCutscene {
  private readonly callbacks: PagodaBeckonCutsceneCallbacks;
  private readonly persist: boolean;
  private seen = false;

  private root: HTMLElement | null = null;
  private elFxOverlay: HTMLElement | null = null;
  private elAngleTag: HTMLElement | null = null;
  private elSubBox: HTMLElement | null = null;
  private elSpeaker: HTMLElement | null = null;
  private elSubtitle: HTMLElement | null = null;
  private elProgress: HTMLElement | null = null;

  private audio: PagodaBeckonAudio | null = null;
  private active = false;
  private finishing = false;
  private elapsed = 0;
  private lastTs = 0;
  private rafId = 0;
  private lastShotIdx = -1;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(callbacks: PagodaBeckonCutsceneCallbacks = {}) {
    this.callbacks = callbacks;
    this.persist = callbacks.persist !== false;
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
  }

  public mount(): void {
    if (this.persist) this.loadSeen();
    window.addEventListener('keydown', this.onKeyDownBound, true);
  }

  public isPlaying(): boolean {
    return this.active;
  }

  public hasSeen(): boolean {
    return this.seen;
  }

  public resetSeen(): void {
    this.seen = false;
    try {
      const raw = localStorage.getItem(STORAGE_SEEN_CUTSCENES);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          localStorage.setItem(
            STORAGE_SEEN_CUTSCENES,
            JSON.stringify(arr.filter((x) => x !== SEEN_STORAGE_KEY)),
          );
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  public markSeen(): void {
    this.seen = true;
    if (!this.persist) return;
    try {
      const raw = localStorage.getItem(STORAGE_SEEN_CUTSCENES);
      const list: string[] = raw ? JSON.parse(raw) : [];
      if (!list.includes(SEEN_STORAGE_KEY)) {
        list.push(SEEN_STORAGE_KEY);
        localStorage.setItem(STORAGE_SEEN_CUTSCENES, JSON.stringify(list));
      }
    } catch {
      // Ignore storage errors
    }
  }

  private loadSeen(): void {
    try {
      const raw = localStorage.getItem(STORAGE_SEEN_CUTSCENES);
      if (!raw) return;
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.includes(SEEN_STORAGE_KEY)) {
        this.seen = true;
      }
    } catch {
      // Ignore
    }
  }

  public play(): void {
    if (this.active) return;
    this.active = true;
    this.finishing = false;
    this.elapsed = 0;
    this.lastTs = performance.now();
    this.lastShotIdx = -1;
    this.markSeen();

    audioManager.setCutsceneDucking(true);
    this.callbacks.onStart?.();

    this.mountOverlay();
    this.audio = new PagodaBeckonAudio();
    this.audio.start();

    this.renderFrame(0, 0.016);
    this.rafId = requestAnimationFrame((ts) => this.loop(ts));
  }

  private mountOverlay(): void {
    const existing = document.getElementById('mira-cutscene-root');
    if (existing) existing.remove();

    const root = document.createElement('div');
    root.id = 'mira-cutscene-root';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', "The Commander's Challenge — First-Person POV");
    root.innerHTML = `
      <div class="lf-stage mc-stage">
        <div id="mc-fx-overlay" class="mc-fx-overlay"></div>
        <div class="mc-letterbox mc-letterbox-top"></div>
        <div class="mc-letterbox mc-letterbox-bottom">
          <div class="mc-sub-wrap"></div>
          <div class="mc-bottom-actions">
            <button type="button" id="mc-skip-btn" class="lf-pill-btn" aria-label="Skip">
              <i class="bi bi-skip-forward-fill" aria-hidden="true"></i>
            </button>
          </div>
          <div class="mc-progress-track"><div id="mc-progress-fill"></div></div>
        </div>
      </div>
    `;

    document.body.appendChild(root);
    this.root = root;
    this.elFxOverlay = root.querySelector<HTMLElement>('#mc-fx-overlay');
    this.elAngleTag = null;
    this.elSubBox = null;
    this.elSpeaker = null;
    this.elSubtitle = null;
    this.elProgress = root.querySelector<HTMLElement>('#mc-progress-fill');

    root.querySelector<HTMLButtonElement>('#mc-skip-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.finish();
    });

    requestAnimationFrame(() => root.classList.add('open'));
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (!this.active) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      this.finish();
    } else if (
      e.code === 'Space' ||
      e.code === 'KeyE' ||
      e.code === 'KeyF' ||
      e.code === 'KeyJ' ||
      e.code === 'KeyK' ||
      e.code === 'KeyL' ||
      e.code === 'KeyW' ||
      e.code === 'KeyA' ||
      e.code === 'KeyS' ||
      e.code === 'KeyD' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }

  private loop(ts: number): void {
    if (!this.active || this.finishing) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.elapsed += dt;

    if (this.elapsed >= PAGODA_BECKON_DURATION) {
      this.finish();
      return;
    }

    this.renderFrame(this.elapsed, dt);
    this.rafId = requestAnimationFrame((nextTs) => this.loop(nextTs));
  }

  private getShotAt(t: number): PagodaBeckonShotMeta {
    for (let i = 0; i < PAGODA_BECKON_SHOTS.length; i++) {
      const s = PAGODA_BECKON_SHOTS[i];
      if (t >= s.start && t < s.end) return s;
    }
    return PAGODA_BECKON_SHOTS[PAGODA_BECKON_SHOTS.length - 1];
  }

  private onShotEnter(shot: PagodaBeckonShotMeta): void {
    if (this.elAngleTag) this.elAngleTag.textContent = shot.angleTag;

    const hasSub = shot.subtitle.trim().length > 0;
    if (this.elSubBox) {
      this.elSubBox.style.opacity = hasSub ? '1' : '0';
      this.elSubBox.style.transition = 'opacity 0.35s ease';
    }
    if (this.elSpeaker) {
      this.elSpeaker.style.color = shot.speakerAccent;
      this.elSpeaker.innerHTML = shot.speaker
        ? `<i class="bi ${shot.speakerIcon}" aria-hidden="true"></i><span>${shot.speaker}</span>`
        : '';
    }
    if (this.elSubtitle) {
      this.elSubtitle.textContent = shot.subtitle;
    }

    if (!this.audio) return;
    if (shot.id === 0) {
      this.audio.playTempleBell(0.25, 0.36);
      this.audio.playTaiko(0.05, 0.34, 72);
    } else if (shot.id === 1) {
      this.audio.playKoto(220.0, 0.15, 0.22);
      this.audio.playKoto(293.66, 0.65, 0.18);
      this.audio.playTaiko(0.10, 0.42, 68);
    } else if (shot.id === 2) {
      this.audio.playTaiko(0.04, 0.48, 62);
      this.audio.playKoto(196.0, 0.30, 0.20);
      this.audio.playEyeGlint(1.25);
    } else if (shot.id === 3) {
      this.audio.playTempleBell(0.10, 0.30);
      this.audio.playTaiko(0.05, 0.44, 76);
    }
  }

  private renderFrame(t: number, dt: number): void {
    const shot = this.getShotAt(t);
    if (shot.id !== this.lastShotIdx) {
      this.lastShotIdx = shot.id;
      this.onShotEnter(shot);
    }

    const u = clamp((t - shot.start) / Math.max(0.001, shot.end - shot.start), 0, 1);
    if (this.elProgress) {
      this.elProgress.style.width = `${clamp((t / PAGODA_BECKON_DURATION) * 100, 0, 100).toFixed(2)}%`;
    }

    // Subtle warm sunset flash / Kael eye-blink fade on opening & ending
    if (this.elFxOverlay) {
      let fadeAlpha = 0;
      let warmFlash = 0;
      if (t < 0.45) {
        fadeAlpha = 1 - t / 0.45;
      } else if (t > PAGODA_BECKON_DURATION - 0.50) {
        fadeAlpha = (t - (PAGODA_BECKON_DURATION - 0.50)) / 0.50;
      }
      if (shot.id === 2 && u < 0.14) {
        warmFlash = (1 - u / 0.14) * 0.26;
      } else if (shot.id === 3 && u < 0.16) {
        warmFlash = (1 - u / 0.16) * 0.32;
      }
      if (fadeAlpha > 0.01) {
        this.elFxOverlay.style.background = `rgba(10, 5, 14, ${fadeAlpha.toFixed(3)})`;
      } else if (warmFlash > 0.01) {
        this.elFxOverlay.style.background = `rgba(255, 184, 92, ${warmFlash.toFixed(3)})`;
      } else {
        this.elFxOverlay.style.background = 'transparent';
      }
    }

    this.callbacks.onRenderFrame?.({
      shotId: shot.id,
      u,
      elapsed: t,
      dt,
    });
  }

  private finish(): void {
    if (this.finishing || !this.active) return;
    this.finishing = true;
    this.active = false;

    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }

    if (this.audio) {
      this.audio.dispose();
      this.audio = null;
    }

    const root = this.root;
    this.root = null;
    this.elFxOverlay = null;
    this.elAngleTag = null;
    this.elSubBox = null;
    this.elSpeaker = null;
    this.elSubtitle = null;
    this.elProgress = null;

    if (root) {
      root.classList.remove('open');
      window.setTimeout(() => root.remove(), 340);
    }

    audioManager.setCutsceneDucking(false);
    this.callbacks.onEnd?.();
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDownBound, true);
    if (this.active) {
      this.finish();
    } else if (this.root) {
      this.root.remove();
      this.root = null;
    }
  }
}
