import { audioManager } from '@core/AudioManager';
import {
  COMMANDER_VOICE_DIR,
  COMMANDER_VOICES,
  CutsceneVoicePlayer,
  KAEL_VOICE_DIR,
  KAEL_VOICES,
} from '@ui/cutsceneVoice';

export const KUROGANE_INTRO_DURATION = 38.1;

export interface KuroganeIntroShotMeta {
  readonly id: 0 | 1 | 2 | 3 | 4 | 5;
  readonly start: number;
  readonly end: number;
  readonly angleTag: string;
  readonly speaker: string;
  readonly speakerIcon: string;
  readonly speakerAccent: string;
  readonly subtitle: string;
}

export const KUROGANE_INTRO_SHOTS: readonly KuroganeIntroShotMeta[] = [
  {
    id: 0,
    start: 0.0,
    end: 8.4,
    angleTag: 'PAGODA SUMMIT · ROOFTOP STANDOFF',
    speaker: 'COMMANDER KUROGANE',
    speakerIcon: 'bi-fire',
    speakerAccent: '#ff5268',
    subtitle:
      '"You cut through my bandits, my Crimson Shinobi, and my Shadow Lieutenant... Impressive, little ronin."',
  },
  {
    id: 1,
    start: 8.4,
    end: 14.9,
    angleTag: 'KAEL · CLOSE-UP',
    speaker: 'KAEL',
    speakerIcon: 'bi-person-fill',
    speakerAccent: '#78f0ff',
    subtitle:
      '"Enough talking, Kurogane! You stole the Chaos Cave Key from Mira — hand it over right now!"',
  },
  {
    id: 2,
    start: 14.9,
    end: 22.5,
    angleTag: 'KUROGANE · THE CHAOS CAVE KEY',
    speaker: 'COMMANDER KUROGANE',
    speakerIcon: 'bi-key-fill',
    speakerAccent: '#ffd166',
    subtitle:
      '"You mean this? The Chaos Cave Key belongs only to the strongest blade under this sunset!"',
  },
  {
    id: 3,
    start: 22.5,
    end: 28.1,
    angleTag: 'KAEL · TWIN BLADES DRAWN',
    speaker: 'KAEL',
    speakerIcon: 'bi-lightning-charge-fill',
    speakerAccent: '#78f0ff',
    subtitle:
      '"Then let\'s see whose steel breaks first — I\'m taking that key back for Mira!"',
  },
  {
    id: 4,
    start: 28.1,
    end: 35.2,
    angleTag: 'KUROGANE · ODACHI AWAKENING',
    speaker: 'COMMANDER KUROGANE',
    speakerIcon: 'bi-wind',
    speakerAccent: '#ff5268',
    subtitle:
      '"Show me your resolve, Kael! Let the Evening Sakura Pagoda witness our final duel!"',
  },
  {
    id: 5,
    start: 35.2,
    end: KUROGANE_INTRO_DURATION,
    angleTag: 'FINAL DUEL · BLADES UNDER THE SUNSET',
    speaker: 'KAEL',
    speakerIcon: 'bi-lightning-fill',
    speakerAccent: '#78f0ff',
    subtitle: '"Here I come, Kurogane!"',
  },
];

export interface KuroganeIntroDirectorFrame {
  readonly shotId: 0 | 1 | 2 | 3 | 4 | 5;
  readonly u: number;
  readonly elapsed: number;
  readonly dt: number;
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/**
 * Epic Final Boss Duel Procedural Audio Score:
 * Resonant Japanese Bronze Temple Bell (Bonsho), deep taiko war drums,
 * koto confrontation motif, key chime, twin-sword unsheath & odachi gale burst!
 */
class KuroganeIntroAudio {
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
      master.gain.value = 0.54;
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

      this.startRooftopWind();
    } catch {
      // Silent fallback
    }
  }

  private startRooftopWind(): void {
    if (this.disposed || !this.ctx || !this.master || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(380, now);
    bp.frequency.linearRampToValueAtTime(640, now + 28.0);
    bp.frequency.linearRampToValueAtTime(920, now + 35.0);
    bp.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.8);
    g.gain.setValueAtTime(0.11, now + 28.0);
    g.gain.linearRampToValueAtTime(0.22, now + 35.0);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 38.6);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 38.8);
    this.activeNodes.push(src);
  }

  public playTempleBell(delay = 0, vol = 0.34): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const freqs = [110.0, 220.0, 330.0, 494.0];
    const gains = [1.0, 0.42, 0.20, 0.09];
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freqs[i], now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol * gains[i], now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (i === 0 ? 3.8 : 2.2 - i * 0.35));
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 4.0);
      this.activeNodes.push(osc);
    }
  }

  public playTaiko(delay = 0, vol = 0.50, pitch = 78): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch * 1.5, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.42, now + 0.42);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.88);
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
    lp.frequency.setValueAtTime(3200, now);
    lp.frequency.exponentialRampToValueAtTime(420, now + 1.25);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 1.45);
    this.activeNodes.push(osc);
  }

  public playKeyChime(delay = 0): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const notes = [1174.66, 1567.98, 2093.0];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.master) return;
      const now = this.ctx.currentTime + delay + idx * 0.08;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.95);
      this.activeNodes.push(osc);
    });
  }

  public playSteelDraw(delay = 0, deep = false): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(deep ? 1400 : 2200, now);
    osc.frequency.exponentialRampToValueAtTime(deep ? 2800 : 4100, now + 0.32);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(deep ? 2100 : 3200, now);
    bp.Q.value = 5.4;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.20, now + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.62);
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

export interface KuroganeIntroCutsceneCallbacks {
  onStart?: () => void;
  onRenderFrame?: (frame: KuroganeIntroDirectorFrame) => void;
  onEnd?: () => void;
}

/**
 * 100% Real In-Engine 6-Shot Multi-Angle Final Boss Confrontation Cutscene:
 * "Final Duel at the Pagoda Summit"
 * Directs the real Evening Sakura Pagoda Top Roof, giant sunset sun,
 * real Kael & real Commander Kurogane with live talking lip-sync, Chaos Cave Key reveal,
 * Twin Short Swords draw, and Odachi Sakura Gale awakening!
 */
export class KuroganeIntroCutscene {
  private readonly callbacks: KuroganeIntroCutsceneCallbacks;

  private root: HTMLElement | null = null;
  private elFxOverlay: HTMLElement | null = null;
  private elAngleTag: HTMLElement | null = null;
  private elSpeaker: HTMLElement | null = null;
  private elSubtitle: HTMLElement | null = null;
  private elProgress: HTMLElement | null = null;

  private audio: KuroganeIntroAudio | null = null;
  private voices: CutsceneVoicePlayer | null = null;
  private active = false;
  private finishing = false;
  private elapsed = 0;
  private lastTs = 0;
  private rafId = 0;
  private lastShotIdx = -1;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(callbacks: KuroganeIntroCutsceneCallbacks = {}) {
    this.callbacks = callbacks;
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
  }

  public mount(): void {
    window.addEventListener('keydown', this.onKeyDownBound, true);
  }

  public isPlaying(): boolean {
    return this.active;
  }

  public play(): void {
    if (this.active) return;
    this.active = true;
    this.finishing = false;
    this.elapsed = 0;
    this.lastTs = performance.now();
    this.lastShotIdx = -1;

    audioManager.setCutsceneDucking(true);
    this.callbacks.onStart?.();

    this.mountOverlay();
    this.audio = new KuroganeIntroAudio();
    this.audio.start();
    this.voices = new CutsceneVoicePlayer();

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
    root.setAttribute('aria-label', 'Final Boss Confrontation — Commander Kurogane');
    root.innerHTML = `
      <div class="lf-stage mc-stage">
        <div id="mc-fx-overlay" class="mc-fx-overlay"></div>
        <div class="mc-letterbox mc-letterbox-top">
          <div class="mc-chapter-tag">
            <i class="bi bi-fire" aria-hidden="true"></i>
            <span>FINAL DUEL · EVENING SAKURA PAGODA</span>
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
    this.elFxOverlay = root.querySelector<HTMLElement>('#mc-fx-overlay');
    this.elAngleTag = root.querySelector<HTMLElement>('#mc-angle-tag');
    this.elSpeaker = root.querySelector<HTMLElement>('#mc-speaker');
    this.elSubtitle = root.querySelector<HTMLElement>('#mc-subtitle');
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

    if (this.elapsed >= KUROGANE_INTRO_DURATION) {
      this.finish();
      return;
    }

    this.renderFrame(this.elapsed, dt);
    this.rafId = requestAnimationFrame((nextTs) => this.loop(nextTs));
  }

  private getShotAt(t: number): KuroganeIntroShotMeta {
    for (let i = 0; i < KUROGANE_INTRO_SHOTS.length; i++) {
      const s = KUROGANE_INTRO_SHOTS[i];
      if (t >= s.start && t < s.end) return s;
    }
    return KUROGANE_INTRO_SHOTS[KUROGANE_INTRO_SHOTS.length - 1];
  }

  private onShotEnter(shot: KuroganeIntroShotMeta): void {
    if (this.elAngleTag) this.elAngleTag.textContent = shot.angleTag;
    if (this.elSpeaker) {
      this.elSpeaker.style.color = shot.speakerAccent;
      this.elSpeaker.innerHTML = `<i class="bi ${shot.speakerIcon}" aria-hidden="true"></i><span>${shot.speaker}</span>`;
    }
    if (this.elSubtitle) {
      this.elSubtitle.textContent = shot.subtitle;
    }

    this.voices?.stopCurrent();
    if (this.audio) {
      if (shot.id === 0) {
        this.audio.playTempleBell(0.08, 0.36);
        this.audio.playTaiko(0.04, 0.42, 74);
        this.audio.playKoto(220.0, 0.55, 0.20);
        this.voices?.play(COMMANDER_VOICE_DIR, COMMANDER_VOICES.impressiveRonin, 0.16, 0.98);
      } else if (shot.id === 1) {
        this.audio.playTaiko(0.04, 0.40, 86);
        this.audio.playKoto(293.66, 0.12, 0.22);
        this.voices?.play(KAEL_VOICE_DIR, KAEL_VOICES.bossDemandKey, 0.14, 0.96);
      } else if (shot.id === 2) {
        this.audio.playTaiko(0.05, 0.44, 70);
        this.audio.playKeyChime(0.42);
        this.audio.playKoto(261.63, 0.18, 0.18);
        this.voices?.play(COMMANDER_VOICE_DIR, COMMANDER_VOICES.strongestBlade, 0.16, 0.98);
      } else if (shot.id === 3) {
        this.audio.playSteelDraw(0.20, false);
        this.audio.playSteelDraw(0.36, false);
        this.audio.playTaiko(0.24, 0.48, 88);
        this.voices?.play(KAEL_VOICE_DIR, KAEL_VOICES.bossDrawBlades, 0.20, 0.96);
      } else if (shot.id === 4) {
        this.audio.playSteelDraw(0.22, true);
        this.audio.playTaiko(0.10, 0.54, 66);
        this.audio.playTaiko(0.60, 0.48, 72);
        this.audio.playKoto(196.0, 0.25, 0.24);
        this.voices?.play(COMMANDER_VOICE_DIR, COMMANDER_VOICES.finalDuel, 0.16, 0.98);
      } else if (shot.id === 5) {
        this.audio.playTempleBell(0.06, 0.34);
        this.audio.playTaiko(0.04, 0.56, 78);
        this.audio.playTaiko(0.42, 0.52, 86);
        this.audio.playSteelDraw(0.20, false);
        this.voices?.play(KAEL_VOICE_DIR, KAEL_VOICES.bossCharge, 0.16, 0.98);
      }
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
      this.elProgress.style.width = `${clamp((t / KUROGANE_INTRO_DURATION) * 100, 0, 100).toFixed(2)}%`;
    }

    if (this.elFxOverlay) {
      let fadeAlpha = 0;
      let flashAlpha = 0;
      let flashRgb = '255, 224, 152';
      if (t < 0.35) {
        fadeAlpha = 1 - t / 0.35;
      } else if (t > KUROGANE_INTRO_DURATION - 0.38) {
        fadeAlpha = (t - (KUROGANE_INTRO_DURATION - 0.38)) / 0.38;
      }
      if (shot.id === 3 && u >= 0.16 && u < 0.34) {
        flashAlpha = Math.sin(((u - 0.16) / 0.18) * Math.PI) * 0.24;
        flashRgb = '165, 246, 255';
      } else if (shot.id === 4 && u >= 0.12 && u < 0.34) {
        flashAlpha = Math.sin(((u - 0.12) / 0.22) * Math.PI) * 0.26;
        flashRgb = '255, 130, 110';
      } else if (shot.id === 5 && u < 0.14) {
        flashAlpha = (1 - u / 0.14) * 0.28;
        flashRgb = '255, 212, 128';
      }

      if (fadeAlpha > 0.01) {
        this.elFxOverlay.style.background = `rgba(8, 5, 14, ${fadeAlpha.toFixed(3)})`;
      } else if (flashAlpha > 0.01) {
        this.elFxOverlay.style.background = `rgba(${flashRgb}, ${flashAlpha.toFixed(3)})`;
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
    if (this.voices) {
      this.voices.dispose();
      this.voices = null;
    }

    const root = this.root;
    this.root = null;
    this.elFxOverlay = null;
    this.elAngleTag = null;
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
