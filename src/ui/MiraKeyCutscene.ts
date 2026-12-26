import { audioManager } from '@core/AudioManager';
import {
  BANDIT_LEADER_VOICE_DIR,
  BANDIT_LEADER_VOICES,
  COMMANDER_VOICE_DIR,
  COMMANDER_VOICES,
  CutsceneVoicePlayer,
  KAEL_VOICE_DIR,
  KAEL_VOICES,
  MIRA_VOICE_DIR,
  MIRA_VOICES,
} from '@ui/cutsceneVoice';

export const MIRA_CUTSCENE_DURATION = 38.2;

export interface MiraCutsceneShotMeta {
  readonly id: 0 | 1 | 2 | 3 | 4 | 5;
  readonly start: number;
  readonly end: number;
  readonly angleTag: string;
  readonly speaker: string;
  readonly speakerIcon: string;
  readonly speakerAccent: string;
  readonly subtitle: string;
  readonly isFlashback?: boolean;
}

export const MIRA_CUTSCENE_SHOTS: readonly MiraCutsceneShotMeta[] = [
  {
    id: 0,
    start: 0.0,
    end: 7.2,
    angleTag: 'SANCTUARY · MEDIUM PUSH',
    speaker: 'MIRA',
    speakerIcon: 'bi-flower1',
    speakerAccent: '#ff9ec4',
    subtitle: 'Kael... thank you! Wait — the Chaos Cave Key! They handed it to their Commander!',
  },
  {
    id: 1,
    start: 7.2,
    end: 13.3,
    angleTag: 'FLASHBACK · DUTCH ANGLE',
    speaker: 'MIRA · FLASHBACK',
    speakerIcon: 'bi-clock-history',
    speakerAccent: '#f5c26b',
    subtitle: 'After the bandits tied me to the Sakura Tree, their Commander arrived with his masked ninjas...',
    isFlashback: true,
  },
  {
    id: 2,
    start: 13.3,
    end: 18.7,
    angleTag: 'FLASHBACK · KEY HANDOVER',
    speaker: 'BANDIT LEADER',
    speakerIcon: 'bi-key-fill',
    speakerAccent: '#ffd46e',
    subtitle: '"Commander — the girl is bound to the tree. Here is the Chaos Cave Key!"',
    isFlashback: true,
  },
  {
    id: 3,
    start: 18.7,
    end: 24.9,
    angleTag: 'FLASHBACK · TRACKING EAST',
    speaker: 'MIRA · FLASHBACK',
    speakerIcon: 'bi-compass-fill',
    speakerAccent: '#ff9ec4',
    subtitle: 'With the key claimed, he led his masked ninjas east toward the Evening Sakura Pagoda!',
    isFlashback: true,
  },
  {
    id: 4,
    start: 24.9,
    end: 32.7,
    angleTag: 'FLASHBACK · PAGODA ROOFTOP',
    speaker: 'KUROGANE',
    speakerIcon: 'bi-fire',
    speakerAccent: '#ff5266',
    subtitle: '"Hahaha! The Chaos Cave Key is mine — the ancient seal will open at last!"',
    isFlashback: true,
  },
  {
    id: 5,
    start: 32.7,
    end: MIRA_CUTSCENE_DURATION,
    angleTag: 'PRESENT · HERO CLOSE-UP',
    speaker: 'KAEL',
    speakerIcon: 'bi-lightning-charge-fill',
    speakerAccent: '#78f0ff',
    subtitle: "Stay safe, Mira — I'm climbing that Pagoda and taking the Chaos Cave Key back!",
  },
];

export interface MiraCutsceneDirectorFrame {
  readonly shotId: 0 | 1 | 2 | 3 | 4 | 5;
  readonly u: number;
  readonly elapsed: number;
  readonly dt: number;
  readonly isFlashback: boolean;
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/**
 * Procedural Japanese Anime Score & Foley Synthesizer
 * Syncs koto plucks, low tension drone, katana steel slice, key chime,
 * war taiko booms & shadow dash whooshes to every camera cut!
 */
class CutsceneAudioSynth {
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

      const len = Math.floor(ctx.sampleRate * 1.5);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // Silent fallback if AudioContext unavailable
    }
  }

  public playKotoPluck(freq: number, delay = 0, vol = 0.24): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    harm.type = 'sine';
    harm.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + 1.3);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

    osc.connect(filter);
    harm.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    osc.start(now);
    harm.start(now);
    osc.stop(now + 1.5);
    harm.stop(now + 1.5);
    this.activeNodes.push(osc, harm);
  }

  public playTaikoBoom(delay = 0, vol = 0.48, pitch = 92): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.48, now + 0.42);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.82);
    this.activeNodes.push(osc);
  }

  public playBladeSlice(delay = 0): void {
    if (this.disposed || !this.ctx || !this.master || !this.noiseBuf || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;

    const ring = this.ctx.createOscillator();
    const ringGain = this.ctx.createGain();
    ring.type = 'sawtooth';
    ring.frequency.setValueAtTime(2400, now);
    ring.frequency.exponentialRampToValueAtTime(880, now + 0.45);
    ringGain.gain.setValueAtTime(0.0001, now);
    ringGain.gain.linearRampToValueAtTime(0.16, now + 0.01);
    ringGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2600, now);
    hp.Q.value = 4.2;

    ring.connect(hp);
    hp.connect(ringGain);
    ringGain.connect(this.master);
    ring.start(now);
    ring.stop(now + 0.5);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(4200, now);
    bp.frequency.exponentialRampToValueAtTime(900, now + 0.24);
    bp.Q.value = 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.32, now + 0.015);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.master);
    src.start(now);
    src.stop(now + 0.3);
    this.activeNodes.push(ring, src);
  }

  public playKeyChime(delay = 0): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const freqs = [1174.66, 1567.98, 2349.32];
    for (let i = 0; i < freqs.length; i++) {
      this.playKotoPluck(freqs[i], delay + i * 0.055, 0.14);
    }
  }

  public playShadowWhoosh(delay = 0, vol = 0.22): void {
    if (this.disposed || !this.ctx || !this.master || !this.noiseBuf || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, now);
    bp.frequency.exponentialRampToValueAtTime(1650, now + 0.14);
    bp.frequency.exponentialRampToValueAtTime(280, now + 0.42);
    bp.Q.value = 1.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.09);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.48);
    this.activeNodes.push(src);
  }

  public playTensionDrone(duration = 3.2): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(73.42, now);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.55);
    gain.gain.setValueAtTime(0.13, now + Math.max(0.6, duration - 0.65));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.05);
    this.activeNodes.push(osc);
  }

  public dispose(): void {
    this.disposed = true;
    for (const node of this.activeNodes) {
      try {
        (node as OscillatorNode).stop?.();
      } catch {
        // Already stopped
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

export interface MiraKeyCutsceneCallbacks {
  onStart?: () => void;
  onRenderFrame?: (frame: MiraCutsceneDirectorFrame) => void;
  onEnd?: () => void;
}

/**
 * 100% Real In-Engine Multi-Angle Cinema Director: "The Stolen Chaos Cave Key"
 * Directs the REAL game engine (real Kael, Mira, Kurogane SVG rigs + real Area 9/10/Pagoda environments)
 * through 6 dramatic cinema camera angles with letterbox bars, subtitles, transitions, and anime score!
 */
export class MiraKeyCutscene {
  private readonly callbacks: MiraKeyCutsceneCallbacks;
  private root: HTMLElement | null = null;
  private elFxOverlay: HTMLElement | null = null;
  private elAngleTag: HTMLElement | null = null;
  private elSpeaker: HTMLElement | null = null;
  private elSubtitle: HTMLElement | null = null;
  private elProgress: HTMLElement | null = null;

  private synth: CutsceneAudioSynth | null = null;
  private voices: CutsceneVoicePlayer | null = null;
  private active = false;
  private finishing = false;
  private elapsed = 0;
  private lastTs = 0;
  private rafId: number | null = null;
  private lastShotIdx = -1;
  private cuedEvents = new Set<string>();
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(callbacks: MiraKeyCutsceneCallbacks = {}) {
    this.callbacks = callbacks;
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
  }

  public isPlaying(): boolean {
    return this.active;
  }

  public play(): void {
    if (this.active) return;
    this.active = true;
    this.finishing = false;
    this.elapsed = 0;
    this.lastShotIdx = -1;
    this.cuedEvents.clear();

    document.body.classList.add('mira-cutscene-active');
    audioManager.setCutsceneDucking(true);
    this.callbacks.onStart?.();

    const existing = document.getElementById('mira-cutscene-root');
    if (existing) existing.remove();

    const root = document.createElement('div');
    root.id = 'mira-cutscene-root';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'The Stolen Chaos Cave Key Cutscene');
    root.innerHTML = `
      <div class="lf-stage mc-stage">
        <div id="mc-fx-overlay" class="mc-fx-overlay"></div>
        <div class="mc-letterbox mc-letterbox-top">
          <div class="mc-chapter-tag">
            <i class="bi bi-film" aria-hidden="true"></i>
            <span>THE STOLEN CHAOS CAVE KEY</span>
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

    this.synth = new CutsceneAudioSynth();
    this.synth.start();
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

    this.synth?.dispose();
    this.synth = null;
    this.voices?.dispose();
    this.voices = null;

    const rootToRemove = this.root;
    this.root = null;
    this.elFxOverlay = null;

    if (rootToRemove) {
      rootToRemove.classList.remove('open');
      rootToRemove.classList.add('fading-out');
      setTimeout(() => rootToRemove.remove(), 380);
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
      if (cur.id < MIRA_CUTSCENE_SHOTS.length - 1) {
        this.voices?.stopCurrent();
        this.elapsed = MIRA_CUTSCENE_SHOTS[cur.id + 1].start + 0.01;
      } else {
        this.finish();
      }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  }

  private getShot(t: number): MiraCutsceneShotMeta {
    for (let i = 0; i < MIRA_CUTSCENE_SHOTS.length; i++) {
      if (t < MIRA_CUTSCENE_SHOTS[i].end) return MIRA_CUTSCENE_SHOTS[i];
    }
    return MIRA_CUTSCENE_SHOTS[MIRA_CUTSCENE_SHOTS.length - 1];
  }

  private cueOnce(key: string, fn: () => void): void {
    if (this.cuedEvents.has(key)) return;
    this.cuedEvents.add(key);
    fn();
  }

  private triggerAudioCues(t: number): void {
    const s = this.synth;
    if (!s) return;

    this.cueOnce('s1_open', () => {
      s.playKotoPluck(587.33, 0.05, 0.22);
      s.playKotoPluck(659.25, 0.28, 0.18);
      s.playKotoPluck(880.0, 0.52, 0.16);
      this.voices?.play(MIRA_VOICE_DIR, MIRA_VOICES.thankYou, 0.14, 0.96);
    });
    if (t >= 2.85) {
      this.cueOnce('s1_gasp', () => {
        s.playTaikoBoom(0, 0.36, 102);
        s.playKotoPluck(311.13, 0.04, 0.22);
      });
    }
    if (t >= 7.22) {
      this.cueOnce('s2_enter', () => {
        s.playShadowWhoosh(0, 0.28);
        s.playTensionDrone(10.2);
        s.playTaikoBoom(0.42, 0.44, 86);
        this.voices?.play(MIRA_VOICE_DIR, MIRA_VOICES.flashbackTied, 0.14, 0.96);
      });
    }
    if (t >= 13.32) {
      this.cueOnce('s3_glow', () => {
        s.playKeyChime(0.05);
        this.voices?.play(BANDIT_LEADER_VOICE_DIR, BANDIT_LEADER_VOICES.handoverKey, 0.14, 0.96);
      });
    }
    if (t >= 16.00) {
      this.cueOnce('s3_handover', () => {
        s.playKeyChime(0);
        s.playTaikoBoom(0.08, 0.46, 82);
      });
    }
    if (t >= 18.72) {
      this.cueOnce('s4_chase', () => {
        s.playShadowWhoosh(0, 0.28);
        s.playTaikoBoom(0.05, 0.42, 96);
        s.playTaikoBoom(0.45, 0.34, 116);
        s.playShadowWhoosh(1.25, 0.24);
        s.playTaikoBoom(1.45, 0.46, 92);
        s.playTaikoBoom(2.25, 0.36, 110);
        this.voices?.play(MIRA_VOICE_DIR, MIRA_VOICES.flashbackPagoda, 0.14, 0.96);
      });
    }
    if (t >= 24.92) {
      this.cueOnce('s5_roof_leap', () => {
        s.playShadowWhoosh(0, 0.30);
        s.playTaikoBoom(0.55, 0.56, 72);
        s.playKeyChime(0.68);
        s.playKotoPluck(293.66, 0.90, 0.24);
        s.playKotoPluck(440.0, 1.25, 0.24);
        s.playKotoPluck(587.33, 1.62, 0.22);
        this.voices?.play(COMMANDER_VOICE_DIR, COMMANDER_VOICES.keyIsMine, 0.22, 0.98);
      });
    }
    if (t >= 32.72) {
      this.cueOnce('s6_vow', () => {
        s.playBladeSlice(0.32);
        s.playTaikoBoom(0.40, 0.48, 98);
        s.playKotoPluck(293.66, 0.44, 0.24);
        s.playKotoPluck(440.0, 0.60, 0.22);
        s.playKotoPluck(587.33, 0.78, 0.24);
        s.playKotoPluck(880.0, 1.02, 0.20);
        this.voices?.play(KAEL_VOICE_DIR, KAEL_VOICES.miraVow, 0.14, 0.96);
      });
    }
  }

  private tick(ts: number): void {
    if (!this.active || this.finishing) return;
    const dt = clamp((ts - this.lastTs) / 1000, 0.001, 0.05);
    this.lastTs = ts;
    this.elapsed += dt;

    if (this.elapsed >= MIRA_CUTSCENE_DURATION) {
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
      isFlashback: !!shot.isFlashback,
    });

    this.rafId = requestAnimationFrame((nextTs) => this.tick(nextTs));
  }

  private syncOverlayHud(shot: MiraCutsceneShotMeta): void {
    const localT = this.elapsed - shot.start;
    const secOut = shot.end - this.elapsed;

    if (shot.id !== this.lastShotIdx) {
      this.lastShotIdx = shot.id;
      if (this.elAngleTag) this.elAngleTag.textContent = shot.angleTag;
      if (this.elSpeaker) {
        this.elSpeaker.style.color = shot.speakerAccent;
        this.elSpeaker.innerHTML = `<i class="bi ${shot.speakerIcon}" aria-hidden="true"></i><span>${shot.speaker}</span>`;
      }
      this.root?.classList.toggle('mc-flashback', !!shot.isFlashback);
    }

    if (this.elSubtitle) {
      const chars = Math.min(shot.subtitle.length, Math.floor(Math.max(0, localT - 0.14) * 54));
      this.elSubtitle.textContent = shot.subtitle.slice(0, chars);
    }

    if (this.elProgress) {
      this.elProgress.style.width = `${((this.elapsed / MIRA_CUTSCENE_DURATION) * 100).toFixed(2)}%`;
    }

    // Crisp cinema cut fades & white flashback flash-cuts
    if (this.elFxOverlay) {
      let bg = 'transparent';
      if (localT < 0.22) {
        const a = 1 - localT / 0.22;
        const whiteFlash = shot.id === 1 || shot.id === 5;
        bg = whiteFlash
          ? `rgba(255, 236, 218, ${(a * 0.85).toFixed(3)})`
          : `rgba(6, 8, 16, ${(a * 0.88).toFixed(3)})`;
      } else if (secOut < 0.20) {
        const a = 1 - secOut / 0.20;
        const whiteFlash = shot.id === 0 || shot.id === 4;
        bg = whiteFlash
          ? `rgba(255, 230, 210, ${(a * 0.78).toFixed(3)})`
          : `rgba(6, 8, 16, ${(a * 0.85).toFixed(3)})`;
      }
      this.elFxOverlay.style.background = bg;
    }
  }
}
