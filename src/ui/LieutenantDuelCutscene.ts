import { audioManager } from '@core/AudioManager';
import {
  CutsceneVoicePlayer,
  KAEL_VOICE_DIR,
  KAEL_VOICES,
  NINJA_LEADER_VOICE_DIR,
  NINJA_LEADER_VOICES,
} from '@ui/cutsceneVoice';

export const LIEUTENANT_DUEL_DURATION = 30.6;

export interface LieutenantDuelShotMeta {
  readonly id: 0 | 1 | 2 | 3 | 4;
  readonly start: number;
  readonly end: number;
  readonly angleTag: string;
  readonly speaker: string;
  readonly speakerIcon: string;
  readonly speakerAccent: string;
  readonly subtitle: string;
}

export const LIEUTENANT_DUEL_SHOTS: readonly LieutenantDuelShotMeta[] = [
  {
    id: 0,
    start: 0.0,
    end: 7.3,
    angleTag: 'CRIMSON BRIDGE · STANDOFF',
    speaker: 'SHADOW BLADE LIEUTENANT',
    speakerIcon: 'bi-lightning-fill',
    speakerAccent: '#facc15',
    subtitle:
      '"Hmph... You actually cut down all five of my Raijin and Akakage shinobi on Crimson Bridge."',
  },
  {
    id: 1,
    start: 7.3,
    end: 14.3,
    angleTag: 'KAEL · CLOSE-UP',
    speaker: 'KAEL',
    speakerIcon: 'bi-person-fill',
    speakerAccent: '#78f0ff',
    subtitle:
      '"Stand aside! Your Commander stole the Chaos Cave Key — I won\'t let anyone block my path!"',
  },
  {
    id: 2,
    start: 14.3,
    end: 22.9,
    angleTag: 'SHADOW BLADE LIEUTENANT · TWIN STEEL',
    speaker: 'SHADOW BLADE LIEUTENANT',
    speakerIcon: 'bi-fire',
    speakerAccent: '#facc15',
    subtitle:
      '"I am the Shadow Blade Lieutenant, Commander of the Yellow Shinobi. Show me if your steel deserves to face the Pagoda!"',
  },
  {
    id: 3,
    start: 22.9,
    end: 28.2,
    angleTag: 'KAEL · BLADES DRAWN',
    speaker: 'KAEL',
    speakerIcon: 'bi-lightning-charge-fill',
    speakerAccent: '#78f0ff',
    subtitle:
      '"Then draw your twin blades — I\'ll cut straight through your shadows right here!"',
  },
  {
    id: 4,
    start: 28.2,
    end: LIEUTENANT_DUEL_DURATION,
    angleTag: 'MINI-BOSS DUEL · CRIMSON BRIDGE',
    speaker: 'DUEL START',
    speakerIcon: 'bi-lightning-fill',
    speakerAccent: '#ffd166',
    subtitle: 'Steel meets steel above the Crimson Pond!',
  },
];

export interface LieutenantDuelDirectorFrame {
  readonly shotId: 0 | 1 | 2 | 3 | 4;
  readonly u: number;
  readonly elapsed: number;
  readonly dt: number;
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/**
 * Procedural Crimson Bridge Shinobi Duel Score:
 * Tense koto standoff plucks, deep taiko heartbeat, golden twin-blade steel rings & shadow gusts!
 */
class LieutenantDuelAudio {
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

      const len = Math.floor(ctx.sampleRate * 1.4);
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

  public playTaiko(delay = 0, vol = 0.48, pitch = 82): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch * 1.48, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.44, now + 0.40);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.82);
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
    lp.frequency.exponentialRampToValueAtTime(400, now + 1.15);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 1.35);
    this.activeNodes.push(osc);
  }

  public playSteelRing(delay = 0, high = false): void {
    if (this.disposed || !this.ctx || !this.master || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const ring = this.ctx.createOscillator();
    const bp = this.ctx.createBiquadFilter();
    const rg = this.ctx.createGain();
    ring.type = 'sawtooth';
    ring.frequency.setValueAtTime(high ? 2500 : 1950, now);
    ring.frequency.exponentialRampToValueAtTime(high ? 3900 : 1200, now + 0.34);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(high ? 3200 : 2400, now);
    bp.Q.value = 5.2;
    rg.gain.setValueAtTime(0.0001, now);
    rg.gain.linearRampToValueAtTime(0.18, now + 0.012);
    rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);
    ring.connect(bp);
    bp.connect(rg);
    rg.connect(this.master);
    ring.start(now);
    ring.stop(now + 0.58);
    this.activeNodes.push(ring);
  }

  public playWindGust(delay = 0, vol = 0.24): void {
    if (this.disposed || !this.ctx || !this.master || !this.noiseBuf || audioManager.isMuted()) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.exponentialRampToValueAtTime(1150, now + 0.45);
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.76);
    this.activeNodes.push(src);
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

export interface LieutenantDuelCutsceneCallbacks {
  onStart?: () => void;
  onRenderFrame?: (frame: LieutenantDuelDirectorFrame) => void;
  onEnd?: () => void;
}

/**
 * 100% Real In-Engine 5-Shot Multi-Angle Pre-Fight Anime Cutscene:
 * "Duel on Crimson Bridge — Shadow Blade Lieutenant"
 * Replaces the old external MP4 clip when pressing [E] next to the Shadow Blade Lieutenant!
 */
export class LieutenantDuelCutscene {
  private readonly callbacks: LieutenantDuelCutsceneCallbacks;

  private root: HTMLElement | null = null;
  private elFxOverlay: HTMLElement | null = null;
  private elAngleTag: HTMLElement | null = null;
  private elSpeaker: HTMLElement | null = null;
  private elSubtitle: HTMLElement | null = null;
  private elProgress: HTMLElement | null = null;

  private audio: LieutenantDuelAudio | null = null;
  private voices: CutsceneVoicePlayer | null = null;
  private active = false;
  private finishing = false;
  private elapsed = 0;
  private lastTs = 0;
  private rafId = 0;
  private lastShotIdx = -1;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(callbacks: LieutenantDuelCutsceneCallbacks = {}) {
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
    this.audio = new LieutenantDuelAudio();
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
    root.setAttribute('aria-label', 'Shadow Blade Lieutenant Confrontation');
    root.innerHTML = `
      <div class="lf-stage mc-stage">
        <div id="mc-fx-overlay" class="mc-fx-overlay"></div>
        <div class="mc-letterbox mc-letterbox-top">
          <div class="mc-chapter-tag">
            <i class="bi bi-lightning-fill" aria-hidden="true"></i>
            <span>CRIMSON BRIDGE · SHADOW BLADE DUEL</span>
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
    } else if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      e.stopImmediatePropagation();
      const cur = this.getShotAt(this.elapsed);
      if (cur.id < LIEUTENANT_DUEL_SHOTS.length - 1) {
        this.voices?.stopCurrent();
        this.elapsed = LIEUTENANT_DUEL_SHOTS[cur.id + 1].start + 0.01;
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

    if (this.elapsed >= LIEUTENANT_DUEL_DURATION) {
      this.finish();
      return;
    }

    this.renderFrame(this.elapsed, dt);
    this.rafId = requestAnimationFrame((nextTs) => this.loop(nextTs));
  }

  private getShotAt(t: number): LieutenantDuelShotMeta {
    for (let i = 0; i < LIEUTENANT_DUEL_SHOTS.length; i++) {
      const s = LIEUTENANT_DUEL_SHOTS[i];
      if (t >= s.start && t < s.end) return s;
    }
    return LIEUTENANT_DUEL_SHOTS[LIEUTENANT_DUEL_SHOTS.length - 1];
  }

  private onShotEnter(shot: LieutenantDuelShotMeta): void {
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
        this.audio.playTaiko(0.04, 0.44, 78);
        this.audio.playKoto(220.0, 0.20, 0.22);
        this.audio.playKoto(293.66, 0.65, 0.18);
        this.voices?.play(NINJA_LEADER_VOICE_DIR, NINJA_LEADER_VOICES.cutDownFive, 0.14, 0.96);
      } else if (shot.id === 1) {
        this.audio.playTaiko(0.05, 0.40, 88);
        this.audio.playKoto(440.0, 0.14, 0.20);
        this.voices?.play(KAEL_VOICE_DIR, KAEL_VOICES.lieutenantStandAside, 0.14, 0.96);
      } else if (shot.id === 2) {
        this.audio.playSteelRing(0.24, true);
        this.audio.playTaiko(0.18, 0.50, 74);
        this.audio.playKoto(261.63, 0.40, 0.20);
        this.voices?.play(NINJA_LEADER_VOICE_DIR, NINJA_LEADER_VOICES.yellowShinobi, 0.14, 0.96);
      } else if (shot.id === 3) {
        this.audio.playSteelRing(0.18, false);
        this.audio.playSteelRing(0.32, true);
        this.audio.playTaiko(0.22, 0.50, 90);
        this.voices?.play(KAEL_VOICE_DIR, KAEL_VOICES.lieutenantDrawBlades, 0.18, 0.96);
      } else if (shot.id === 4) {
        this.audio.playWindGust(0.04, 0.26);
        this.audio.playTaiko(0.04, 0.56, 78);
        this.audio.playTaiko(0.42, 0.52, 92);
        this.audio.playSteelRing(0.22, true);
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
      this.elProgress.style.width = `${clamp((t / LIEUTENANT_DUEL_DURATION) * 100, 0, 100).toFixed(2)}%`;
    }

    if (this.elFxOverlay) {
      let fadeAlpha = 0;
      let flashAlpha = 0;
      let flashRgb = '255, 224, 130';
      if (t < 0.30) {
        fadeAlpha = 1 - t / 0.30;
      } else if (t > LIEUTENANT_DUEL_DURATION - 0.32) {
        fadeAlpha = (t - (LIEUTENANT_DUEL_DURATION - 0.32)) / 0.32;
      }
      if (shot.id === 2 && u >= 0.14 && u < 0.32) {
        flashAlpha = Math.sin(((u - 0.14) / 0.18) * Math.PI) * 0.22;
        flashRgb = '250, 204, 21';
      } else if (shot.id === 3 && u >= 0.16 && u < 0.34) {
        flashAlpha = Math.sin(((u - 0.16) / 0.18) * Math.PI) * 0.22;
        flashRgb = '165, 246, 255';
      } else if (shot.id === 4 && u < 0.16) {
        flashAlpha = (1 - u / 0.16) * 0.26;
        flashRgb = '255, 226, 148';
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
