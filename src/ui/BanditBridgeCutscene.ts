import { audioManager } from '@core/AudioManager';
import { STORAGE_SEEN_CUTSCENES } from '@ui/CutscenePlayer';
import {
  BANDIT_LEADER_VOICE_DIR,
  BANDIT_LEADER_VOICES,
  CutsceneVoicePlayer,
  KAEL_VOICE_DIR,
  KAEL_VOICES,
} from '@ui/cutsceneVoice';

export const BANDIT_CUTSCENE_DURATION = 27.4;

export interface BanditBridgeShotMeta {
  readonly id: 0 | 1 | 2 | 3 | 4;
  readonly start: number;
  readonly end: number;
  readonly angleTag: string;
  readonly speaker: string;
  readonly speakerIcon: string;
  readonly speakerAccent: string;
  readonly subtitle: string;
}

export const BANDIT_BRIDGE_SHOTS: readonly BanditBridgeShotMeta[] = [
  {
    id: 0,
    start: 0.0,
    end: 4.8,
    angleTag: 'BANDIT BRIDGE · WIDE REVEAL',
    speaker: 'BANDIT LEADER',
    speakerIcon: 'bi-exclamation-triangle-fill',
    speakerAccent: '#ffb35c',
    subtitle: '"Halt, traveler! Nobody crosses Bandit Bridge alive!"',
  },
  {
    id: 1,
    start: 4.8,
    end: 10.9,
    angleTag: 'FAR SHORE · CAPTIVE GLIMPSE',
    speaker: 'KAEL',
    speakerIcon: 'bi-person-fill',
    speakerAccent: '#78f0ff',
    subtitle: '"Mira...! Step aside — let her go right now, or you\'ll regret crossing my path!"',
  },
  {
    id: 2,
    start: 10.9,
    end: 19.1,
    angleTag: 'BANDIT LEADER · LOW ANGLE',
    speaker: 'BANDIT LEADER',
    speakerIcon: 'bi-fire',
    speakerAccent: '#ff785c',
    subtitle: '"Hahaha! Too late, little ronin! Our Commander already took the key — and my boys will crush you here!"',
  },
  {
    id: 3,
    start: 19.1,
    end: 24.3,
    angleTag: 'BRIDGE AMBUSH · SQUAD READY',
    speaker: 'BANDIT LEADER',
    speakerIcon: 'bi-crosshair',
    speakerAccent: '#ffb35c',
    subtitle: '"Archers! Blades! Surround him — don\'t let him take another step!"',
  },
  {
    id: 4,
    start: 24.3,
    end: BANDIT_CUTSCENE_DURATION,
    angleTag: 'KAEL · BATTLE STANCE',
    speaker: 'KAEL',
    speakerIcon: 'bi-lightning-charge-fill',
    speakerAccent: '#78f0ff',
    subtitle: '"Then come at me — all of you!"',
  },
];

export interface BanditBridgeDirectorFrame {
  readonly shotId: 0 | 1 | 2 | 3 | 4;
  readonly u: number;
  readonly elapsed: number;
  readonly dt: number;
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/**
 * Procedural Taiko War-Drum, Koto Tension & Steel Unsheathe Synthesizer
 * + Real Bandit Voice Clips (`Halt!`, `Attack!`) synced cleanly to each angle!
 */
class BanditCutsceneAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private activeNodes: AudioNode[] = [];
  private activeVoices: HTMLAudioElement[] = [];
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

  public playVoiceClip(url: string, vol = 0.72): void {
    if (this.disposed || audioManager.isMuted()) return;
    try {
      const el = new Audio(url);
      el.volume = vol;
      this.activeVoices.push(el);
      void el.play().catch(() => {});
    } catch {
      // Ignore audio element errors
    }
  }

  public playTaiko(delay = 0, vol = 0.46, pitch = 90): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch * 1.48, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.46, now + 0.38);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.75);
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

  public playSteelUnsheathe(delay = 0): void {
    if (this.disposed || !this.ctx || !this.master || !this.noiseBuf || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;

    const ring = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const rg = this.ctx.createGain();
    ring.type = 'sawtooth';
    ring.frequency.setValueAtTime(2150, now);
    ring.frequency.exponentialRampToValueAtTime(3400, now + 0.16);
    ring.frequency.exponentialRampToValueAtTime(1250, now + 0.55);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2800, now);
    bp.Q.value = 5.0;
    rg.gain.setValueAtTime(0.0001, now);
    rg.gain.linearRampToValueAtTime(0.18, now + 0.015);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);
    ring.connect(bp);
    bp.connect(rg);
    rg.connect(this.master);
    ring.start(now);
    ring.stop(now + 0.62);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const nbp = this.ctx.createBiquadFilter();
    nbp.type = 'bandpass';
    nbp.frequency.setValueAtTime(3800, now);
    nbp.Q.value = 2.0;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.24, now + 0.012);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    src.connect(nbp);
    nbp.connect(ng);
    ng.connect(this.master);
    src.start(now);
    src.stop(now + 0.28);
    this.activeNodes.push(ring, src);
  }

  public dispose(): void {
    this.disposed = true;
    for (const v of this.activeVoices) {
      try {
        v.pause();
        v.currentTime = 0;
      } catch {
        // Ignore
      }
    }
    this.activeVoices = [];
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

export interface BanditBridgeCutsceneCallbacks {
  persist?: boolean;
  onStart?: () => void;
  onRenderFrame?: (frame: BanditBridgeDirectorFrame) => void;
  onEnd?: () => void;
}

/**
 * 100% Real In-Engine Multi-Angle Pre-Fight Cutscene: "Ambush at Bandit Bridge"
 * Uses the actual Area 9 Alpine Lake, Bandit Bridge, PixiJS GPU Water, Kael, Kiki,
 * Kanabo Bandit Leader, 8-Bandit Squad, and Tied Mira across 5 cinema angles!
 */
export class BanditBridgeCutscene {
  private readonly callbacks: BanditBridgeCutsceneCallbacks;
  private readonly persist: boolean;
  private seen = false;

  private root: HTMLElement | null = null;
  private elFxOverlay: HTMLElement | null = null;
  private elAngleTag: HTMLElement | null = null;
  private elSpeaker: HTMLElement | null = null;
  private elSubtitle: HTMLElement | null = null;
  private elProgress: HTMLElement | null = null;

  private audio: BanditCutsceneAudio | null = null;
  private voices: CutsceneVoicePlayer | null = null;
  private active = false;
  private finishing = false;
  private elapsed = 0;
  private lastTs = 0;
  private rafId: number | null = null;
  private lastShotIdx = -1;
  private cuedEvents = new Set<string>();
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(callbacks: BanditBridgeCutsceneCallbacks = {}) {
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
      const arr = (JSON.parse(raw) as string[]).filter((id) => id !== 'bandit_bridge');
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
    root.setAttribute('aria-label', 'Ambush at Bandit Bridge Cutscene');
    root.innerHTML = `
      <div class="lf-stage mc-stage">
        <div id="mc-fx-overlay" class="mc-fx-overlay"></div>
        <div class="mc-letterbox mc-letterbox-top">
          <div class="mc-chapter-tag">
            <i class="bi bi-film" aria-hidden="true"></i>
            <span>AMBUSH AT BANDIT BRIDGE</span>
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

    this.audio = new BanditCutsceneAudio();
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
      if (cur.id < BANDIT_BRIDGE_SHOTS.length - 1) {
        this.voices?.stopCurrent();
        this.elapsed = BANDIT_BRIDGE_SHOTS[cur.id + 1].start + 0.01;
      } else {
        this.finish();
      }
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  }

  private getShot(t: number): BanditBridgeShotMeta {
    for (let i = 0; i < BANDIT_BRIDGE_SHOTS.length; i++) {
      if (t < BANDIT_BRIDGE_SHOTS[i].end) return BANDIT_BRIDGE_SHOTS[i];
    }
    return BANDIT_BRIDGE_SHOTS[BANDIT_BRIDGE_SHOTS.length - 1];
  }

  private cueOnce(key: string, fn: () => void): void {
    if (this.cuedEvents.has(key)) return;
    this.cuedEvents.add(key);
    fn();
  }

  private triggerAudioCues(t: number): void {
    const a = this.audio;
    if (!a) return;

    this.cueOnce('b0_halt', () => {
      a.playTaiko(0.02, 0.52, 82);
      a.playKoto(293.66, 0.35, 0.20);
      a.playKoto(311.13, 0.72, 0.18);
      this.voices?.play(BANDIT_LEADER_VOICE_DIR, BANDIT_LEADER_VOICES.haltBridge, 0.14, 0.96);
    });
    if (t >= 4.82) {
      this.cueOnce('b1_mira', () => {
        a.playKoto(587.33, 0.05, 0.22);
        a.playKoto(440.0, 0.36, 0.18);
        a.playTaiko(0.65, 0.34, 96);
        this.voices?.play(KAEL_VOICE_DIR, KAEL_VOICES.banditBridgeMira, 0.12, 0.96);
      });
    }
    if (t >= 10.92) {
      this.cueOnce('b2_taunt', () => {
        a.playTaiko(0.02, 0.50, 76);
        a.playTaiko(0.55, 0.36, 86);
        this.voices?.play(BANDIT_LEADER_VOICE_DIR, BANDIT_LEADER_VOICES.tooLateLaugh, 0.14, 0.96);
      });
    }
    if (t >= 19.12) {
      this.cueOnce('b3_squad', () => {
        a.playTaiko(0.0, 0.44, 94);
        a.playTaiko(0.45, 0.36, 108);
        a.playTaiko(0.90, 0.46, 90);
        a.playTaiko(1.35, 0.40, 112);
        this.voices?.play(BANDIT_LEADER_VOICE_DIR, BANDIT_LEADER_VOICES.archersBlades, 0.14, 0.96);
      });
    }
    if (t >= 24.32) {
      this.cueOnce('b4_draw', () => {
        a.playSteelUnsheathe(0.35);
        a.playTaiko(0.42, 0.52, 92);
        a.playKoto(293.66, 0.44, 0.22);
        a.playKoto(440.0, 0.60, 0.22);
        a.playKoto(587.33, 0.78, 0.24);
        this.voices?.play(KAEL_VOICE_DIR, KAEL_VOICES.banditBridgeReady, 0.14, 0.98);
      });
    }
  }

  private tick(ts: number): void {
    if (!this.active || this.finishing) return;
    const dt = clamp((ts - this.lastTs) / 1000, 0.001, 0.05);
    this.lastTs = ts;
    this.elapsed += dt;

    if (this.elapsed >= BANDIT_CUTSCENE_DURATION) {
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

  private syncOverlayHud(shot: BanditBridgeShotMeta): void {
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
      this.elProgress.style.width = `${((this.elapsed / BANDIT_CUTSCENE_DURATION) * 100).toFixed(2)}%`;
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
      if (Array.isArray(arr) && arr.includes('bandit_bridge')) {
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
      if (!arr.includes('bandit_bridge')) {
        arr.push('bandit_bridge');
        localStorage.setItem(STORAGE_SEEN_CUTSCENES, JSON.stringify(arr));
      }
    } catch {
      // Ignore
    }
  }
}
