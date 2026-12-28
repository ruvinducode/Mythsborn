import { audioManager } from '@core/AudioManager';
import { STORAGE_SEEN_CUTSCENES } from '@ui/CutscenePlayer';
import {
  COMMANDER_VOICE_DIR,
  COMMANDER_VOICES,
  CutsceneVoicePlayer,
  KAEL_VOICE_DIR,
  KAEL_VOICES,
} from '@ui/cutsceneVoice';

export const KUROGANE_ESCAPE_DURATION = 33.4;

export interface KuroganeEscapeShotMeta {
  readonly id: 0 | 1 | 2 | 3 | 4 | 5;
  readonly start: number;
  readonly end: number;
  readonly angleTag: string;
  readonly speaker: string;
  readonly speakerIcon: string;
  readonly speakerAccent: string;
  readonly subtitle: string;
}

export const KUROGANE_ESCAPE_SHOTS: readonly KuroganeEscapeShotMeta[] = [
  {
    id: 0,
    start: 0.0,
    end: 5.9,
    angleTag: 'PAGODA SUMMIT · FINAL CLASH',
    speaker: 'COMMANDER KUROGANE',
    speakerIcon: 'bi-fire',
    speakerAccent: '#ff5268',
    subtitle: '"Gah...! Impossible... my blade — and the Chaos Cave Key!"',
  },
  {
    id: 1,
    start: 5.9,
    end: 9.7,
    angleTag: 'SHADOW GALE · DESPERATE COUNTER',
    speaker: 'KAEL',
    speakerIcon: 'bi-lightning-charge-fill',
    speakerAccent: '#78f0ff',
    subtitle: '"Ngh—! He\'s trying to break away!"',
  },
  {
    id: 2,
    start: 9.7,
    end: 18.1,
    angleTag: 'ROOFTOP EDGE · KUROGANE\'S WARNING',
    speaker: 'COMMANDER KUROGANE',
    speakerIcon: 'bi-exclamation-diamond-fill',
    speakerAccent: '#ff5268',
    subtitle:
      '"Keep the key, Kael... You have no idea what sleeps inside the Chaos Cave. We will meet again!"',
  },
  {
    id: 3,
    start: 18.1,
    end: 21.5,
    angleTag: '7-STORY PAGODA · THE PLUNGE',
    speaker: 'ROOFTOP ESCAPE',
    speakerIcon: 'bi-wind',
    speakerAccent: '#ffd166',
    subtitle: 'Commander Kurogane leaps off the towering Pagoda roof!',
  },
  {
    id: 4,
    start: 21.5,
    end: 25.9,
    angleTag: 'TWILIGHT CANYON RIVER · ESCAPE',
    speaker: 'KAEL',
    speakerIcon: 'bi-water',
    speakerAccent: '#78f0ff',
    subtitle: '"He jumped into the river... and vanished into the current!"',
  },
  {
    id: 5,
    start: 25.9,
    end: KUROGANE_ESCAPE_DURATION,
    angleTag: 'CHAPTER 1 COMPLETE · KEY RECLAIMED',
    speaker: 'KAEL',
    speakerIcon: 'bi-key-fill',
    speakerAccent: '#ffd46e',
    subtitle:
      '"The Chaos Cave Key is finally ours... Mira, wait for me — our real journey begins now!"',
  },
];

export interface KuroganeEscapeDirectorFrame {
  readonly shotId: 0 | 1 | 2 | 3 | 4 | 5;
  readonly u: number;
  readonly elapsed: number;
  readonly dt: number;
  readonly voiceSpeaking?: boolean | null;
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/**
 * Epic Chapter 1 Finale Procedural Audio Score:
 * Final steel clash, Shadow Gale shockwave, wind plunge whoosh,
 * massive canyon river splash roar, golden key chime & victorious koto/taiko finale!
 */
class KuroganeEscapeAudio {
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
      master.gain.value = 0.56;
      master.connect(ctx.destination);
      this.master = master;

      const len = Math.floor(ctx.sampleRate * 2.4);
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

  public playSteelClash(delay = 0): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    for (const [f0, f1] of [[2400, 4200], [1800, 1100]]) {
      const osc = this.ctx.createOscillator();
      const bp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f1, now + 0.38);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2900, now);
      bp.Q.value = 4.6;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.20, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.66);
      this.activeNodes.push(osc);
    }
  }

  public playTaiko(delay = 0, vol = 0.54, pitch = 74): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch * 1.5, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.42, now + 0.45);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.92);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.96);
    this.activeNodes.push(osc);
  }

  public playWindPlunge(delay = 0, dur = 2.6): void {
    if (this.disposed || !this.ctx || !this.master || !this.noiseBuf || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(980, now);
    bp.frequency.exponentialRampToValueAtTime(280, now + dur);
    bp.Q.value = 1.3;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.25);
    g.gain.setValueAtTime(0.30, now + dur - 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + dur + 0.05);
    this.activeNodes.push(src);
  }

  public playRiverSplash(delay = 0): void {
    if (this.disposed || !this.ctx || !this.master || !this.noiseBuf || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;

    // Deep sub-water impact thump
    const thump = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(128, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.45);
    tg.gain.setValueAtTime(0.0001, now);
    tg.gain.linearRampToValueAtTime(0.62, now + 0.02);
    tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    thump.connect(tg);
    tg.connect(this.master);
    thump.start(now);
    thump.stop(now + 0.7);

    // Massive foaming water plume burst + rushing river spray
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3600, now);
    lp.frequency.exponentialRampToValueAtTime(480, now + 2.1);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.55, now + 0.04);
    ng.gain.exponentialRampToValueAtTime(0.14, now + 1.1);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 2.3);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.master);
    src.start(now);
    src.stop(now + 2.35);

    this.activeNodes.push(thump, src);
  }

  public playVictoryChime(delay = 0): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.master) return;
      const now = this.ctx.currentTime + delay + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 1.6);
      this.activeNodes.push(osc);
    });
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
    lp.frequency.setValueAtTime(3100, now);
    lp.frequency.exponentialRampToValueAtTime(420, now + 1.3);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 1.5);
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

export interface KuroganeEscapeCutsceneCallbacks {
  persist?: boolean;
  onStart?: () => void;
  onRenderFrame?: (frame: KuroganeEscapeDirectorFrame) => void;
  onEnd?: () => void;
}

const SEEN_STORAGE_KEY = 'kurogane_escape_finale';

/**
 * 100% Real In-Engine 6-Shot Chapter 1 Finale Cutscene:
 * "Rooftop Escape & The Chaos Cave Key"
 * Triggers when Commander Kurogane's HP hits 0:
 * Kael severs the Chaos Cave Key -> Kurogane fires a desperate Shadow Gale counter ->
 * delivers his Chaos Cave warning -> leaps backward off the 7-story Pagoda roof ->
 * plunges into the giant twilight canyon river with a massive splash and escapes downstream ->
 * Kael claims the blazing golden Chaos Cave Key!
 */
export class KuroganeEscapeCutscene {
  private readonly callbacks: KuroganeEscapeCutsceneCallbacks;
  private readonly persist: boolean;
  private seen = false;

  private root: HTMLElement | null = null;
  private elFxOverlay: HTMLElement | null = null;
  private elAngleTag: HTMLElement | null = null;
  private elSpeaker: HTMLElement | null = null;
  private elSubtitle: HTMLElement | null = null;
  private elProgress: HTMLElement | null = null;

  private audio: KuroganeEscapeAudio | null = null;
  private voices: CutsceneVoicePlayer | null = null;
  private active = false;
  private finishing = false;
  private elapsed = 0;
  private lastTs = 0;
  private rafId = 0;
  private lastShotIdx = -1;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(callbacks: KuroganeEscapeCutsceneCallbacks = {}) {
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
      // Ignore
    }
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
      // Ignore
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
    this.audio = new KuroganeEscapeAudio();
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
    root.setAttribute('aria-label', 'Chapter 1 Finale — Rooftop Escape');
    root.innerHTML = `
      <div class="lf-stage mc-stage">
        <div id="mc-fx-overlay" class="mc-fx-overlay"></div>
        <div class="mc-letterbox mc-letterbox-top">
          <div class="mc-chapter-tag">
            <i class="bi bi-stars" aria-hidden="true"></i>
            <span>CHAPTER 1 FINALE · THE CHAOS CAVE KEY</span>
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
      if (e.repeat || this.elapsed < 0.75) return;
      this.finish();
    } else if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat || this.elapsed < 0.75) return;
      const cur = this.getShotAt(this.elapsed);
      if (cur.id < KUROGANE_ESCAPE_SHOTS.length - 1) {
        this.voices?.stopCurrent();
        this.elapsed = KUROGANE_ESCAPE_SHOTS[cur.id + 1].start + 0.01;
      } else {
        this.finish();
      }
    } else if (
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

    if (this.elapsed >= KUROGANE_ESCAPE_DURATION) {
      this.finish();
      return;
    }

    this.renderFrame(this.elapsed, dt);
    this.rafId = requestAnimationFrame((nextTs) => this.loop(nextTs));
  }

  private getShotAt(t: number): KuroganeEscapeShotMeta {
    for (let i = 0; i < KUROGANE_ESCAPE_SHOTS.length; i++) {
      const s = KUROGANE_ESCAPE_SHOTS[i];
      if (t >= s.start && t < s.end) return s;
    }
    return KUROGANE_ESCAPE_SHOTS[KUROGANE_ESCAPE_SHOTS.length - 1];
  }

  private onShotEnter(shot: KuroganeEscapeShotMeta): void {
    if (this.elAngleTag) this.elAngleTag.textContent = shot.angleTag;
    if (this.elSpeaker) {
      this.elSpeaker.style.color = shot.speakerAccent;
      this.elSpeaker.innerHTML = `<i class="bi ${shot.speakerIcon}" aria-hidden="true"></i><span>${shot.speaker}</span>`;
    }
    if (this.elSubtitle) {
      this.elSubtitle.textContent = shot.subtitle;
    }

    this.voices?.stopCurrent();
    if (shot.id === 0) {
      this.voices?.play(COMMANDER_VOICE_DIR, COMMANDER_VOICES.escapeImpossible, 0.16, 0.98);
    } else if (shot.id === 1) {
      this.voices?.play(KAEL_VOICE_DIR, KAEL_VOICES.escapeBreakAway, 0.30, 0.96);
    } else if (shot.id === 2) {
      this.voices?.play(COMMANDER_VOICE_DIR, COMMANDER_VOICES.escapeMeetAgain, 0.14, 0.98);
    } else if (shot.id === 4) {
      this.voices?.play(KAEL_VOICE_DIR, KAEL_VOICES.escapeJumpedRiver, 0.55, 0.98);
    } else if (shot.id === 5) {
      this.voices?.play(KAEL_VOICE_DIR, KAEL_VOICES.escapeKeyOurs, 0.25, 0.98);
    }
    if (!this.audio) return;
    if (shot.id === 0) {
      this.audio.playSteelClash(0.06);
      this.audio.playTaiko(0.08, 0.56, 76);
      this.audio.playKoto(293.66, 0.45, 0.22);
    } else if (shot.id === 1) {
      this.audio.playSteelClash(0.45);
      this.audio.playTaiko(0.42, 0.62, 64);
      this.audio.playWindPlunge(0.40, 1.3);
    } else if (shot.id === 2) {
      this.audio.playTaiko(0.06, 0.44, 72);
      this.audio.playKoto(220.0, 0.22, 0.20);
      this.audio.playKoto(196.0, 0.78, 0.18);
    } else if (shot.id === 3) {
      this.audio.playWindPlunge(0.05, 3.2);
      this.audio.playTaiko(0.10, 0.52, 82);
      this.audio.playKoto(587.33, 0.18, 0.20);
      this.audio.playKoto(440.0, 0.42, 0.18);
      this.audio.playKoto(293.66, 0.68, 0.18);
    } else if (shot.id === 4) {
      this.audio.playRiverSplash(0.28);
      this.audio.playTaiko(0.30, 0.56, 62);
    } else if (shot.id === 5) {
      this.audio.playVictoryChime(0.20);
      this.audio.playTaiko(0.18, 0.48, 86);
      this.audio.playKoto(587.33, 0.48, 0.22);
      this.audio.playKoto(880.0, 0.85, 0.22);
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
      this.elProgress.style.width = `${clamp((t / KUROGANE_ESCAPE_DURATION) * 100, 0, 100).toFixed(2)}%`;
    }

    if (this.elFxOverlay) {
      let fadeAlpha = 0;
      let flashAlpha = 0;
      let flashRgb = '255, 224, 152';
      if (t < 0.28) {
        fadeAlpha = 1 - t / 0.28;
      } else if (t > KUROGANE_ESCAPE_DURATION - 0.45) {
        fadeAlpha = (t - (KUROGANE_ESCAPE_DURATION - 0.45)) / 0.45;
      }
      if (shot.id === 0 && u < 0.16) {
        flashAlpha = (1 - u / 0.16) * 0.36;
        flashRgb = '255, 244, 196';
      } else if (shot.id === 1 && u >= 0.12 && u < 0.30) {
        flashAlpha = Math.sin(((u - 0.12) / 0.18) * Math.PI) * 0.42;
        flashRgb = '255, 110, 128';
      } else if (shot.id === 4 && u >= 0.06 && u < 0.24) {
        flashAlpha = Math.sin(((u - 0.06) / 0.18) * Math.PI) * 0.34;
        flashRgb = '210, 240, 255';
      } else if (shot.id === 5 && u < 0.18) {
        flashAlpha = (1 - u / 0.18) * 0.32;
        flashRgb = '255, 232, 162';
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
      voiceSpeaking: this.voices ? this.voices.isActivelySpeaking() : null,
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
