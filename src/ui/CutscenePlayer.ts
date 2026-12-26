import { audioManager } from '@core/AudioManager';

export type CutsceneId = 'bandit_bridge' | 'ninja_leader';

interface CutsceneSpec {
  readonly src: string;
  readonly label: string;
}

const CUTSCENE_CLIPS: Record<CutsceneId, CutsceneSpec> = {
  bandit_bridge: {
    src: `./clips/${encodeURIComponent('Bandit Bridges')}/${encodeURIComponent(
      'Kael_confronting_bandits_on_bridge_be408842.mp4',
    )}`,
    label: 'Bandit Bridge Confrontation',
  },
  ninja_leader: {
    src: `./clips/${encodeURIComponent('ninja leader')}/${encodeURIComponent(
      'Anime_characters_speaking_on_bridge_f008a002.mp4',
    )}`,
    label: 'Shadow Blade Lieutenant Confrontation',
  },
};

export const STORAGE_SEEN_CUTSCENES = 'mythsborn_seen_cutscenes_v1';

export interface CutscenePlayerCallbacks {
  persist?: boolean;
  onStart?: (id: CutsceneId) => void;
  onEnd?: (id: CutsceneId) => void;
}

/**
 * Reusable In-Game Cinematic Cutscene Player (Player Mode Only).
 * - Smoothly fades into a 16:9 theater stage with full audio while pausing gameplay & ducking game ambience.
 * - Remembers played cutscenes in localStorage so they never repeat mid-run (cleared on New Game).
 * - Unloads the <video> element immediately after playback to keep gameplay memory & 60 FPS untouched.
 */
export class CutscenePlayer {
  private readonly callbacks: CutscenePlayerCallbacks;
  private readonly persist: boolean;
  private readonly seen = new Set<CutsceneId>();

  private activeId: CutsceneId | null = null;
  private root: HTMLElement | null = null;
  private video: HTMLVideoElement | null = null;
  private finishing = false;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(callbacks: CutscenePlayerCallbacks = {}) {
    this.callbacks = callbacks;
    this.persist = callbacks.persist !== false;
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
  }

  public mount(): void {
    if (this.persist) this.loadSeen();
    window.addEventListener('keydown', this.onKeyDownBound, true);
  }

  public isPlaying(): boolean {
    return this.activeId !== null;
  }

  public hasSeen(id: CutsceneId): boolean {
    return this.seen.has(id);
  }

  public markSeen(id: CutsceneId): void {
    if (this.seen.has(id)) return;
    this.seen.add(id);
    this.persistSeen();
  }

  public resetSeen(id?: CutsceneId): void {
    if (id) {
      this.seen.delete(id);
      this.persistSeen();
      return;
    }
    this.seen.clear();
    try {
      localStorage.removeItem(STORAGE_SEEN_CUTSCENES);
    } catch {
      // Ignore storage errors
    }
  }

  public play(id: CutsceneId): void {
    if (this.activeId !== null) return;
    const spec = CUTSCENE_CLIPS[id];
    if (!spec) return;

    this.activeId = id;
    this.finishing = false;
    this.markSeen(id);

    audioManager.setCutsceneDucking(true);
    this.callbacks.onStart?.(id);

    const existing = document.getElementById('ig-cutscene-root');
    if (existing) existing.remove();

    const root = document.createElement('div');
    root.id = 'ig-cutscene-root';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', spec.label);
    root.innerHTML = `
      <div class="lf-stage">
        <video id="ig-cutscene-video" class="lf-video active" src="${spec.src}" playsinline preload="auto"></video>
        <div class="lf-corner-controls">
          <button type="button" id="ig-cutscene-skip" class="lf-pill-btn">
            <i class="bi bi-skip-forward-fill" aria-hidden="true"></i><span>Skip</span>
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(root);
    this.root = root;

    const video = root.querySelector<HTMLVideoElement>('#ig-cutscene-video');
    this.video = video;

    const skipBtn = root.querySelector<HTMLButtonElement>('#ig-cutscene-skip');
    skipBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.finish();
    });

    // Trigger smooth fade-in on next frame
    requestAnimationFrame(() => {
      root.classList.add('open');
    });

    if (!video) {
      this.finish();
      return;
    }

    video.addEventListener('ended', () => this.finish(), { once: true });
    video.addEventListener('error', () => this.finish(), { once: true });

    video.currentTime = 0;
    video.muted = audioManager.isMuted();
    video.volume = 1;

    void video.play().catch(() => {
      if (!this.video || this.finishing) return;
      this.video.muted = true;
      void this.video.play().catch(() => this.finish());
    });
  }

  private finish(): void {
    if (this.finishing || this.activeId === null) return;
    this.finishing = true;
    const finishedId = this.activeId;

    if (this.video) {
      try {
        this.video.pause();
        this.video.removeAttribute('src');
        this.video.load();
      } catch {
        // Ignore cleanup errors
      }
      this.video = null;
    }

    const rootToRemove = this.root;
    this.root = null;
    if (rootToRemove) {
      rootToRemove.classList.remove('open');
      rootToRemove.classList.add('fading-out');
      setTimeout(() => {
        rootToRemove.remove();
      }, 380);
    }

    this.activeId = null;
    this.finishing = false;
    audioManager.setCutsceneDucking(false);
    this.callbacks.onEnd?.(finishedId);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.activeId === null) return;
    // Block gameplay keys while cutscene plays; Escape skips cleanly
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      this.finish();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  }

  private loadSeen(): void {
    try {
      const raw = localStorage.getItem(STORAGE_SEEN_CUTSCENES);
      if (!raw) return;
      const arr = JSON.parse(raw) as CutsceneId[];
      if (Array.isArray(arr)) {
        for (const id of arr) this.seen.add(id);
      }
    } catch {
      // Ignore storage errors
    }
  }

  private persistSeen(): void {
    if (!this.persist) return;
    try {
      localStorage.setItem(STORAGE_SEEN_CUTSCENES, JSON.stringify(Array.from(this.seen)));
    } catch {
      // Ignore storage errors
    }
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDownBound, true);
    if (this.activeId !== null) {
      this.finish();
    }
    this.root?.remove();
    this.root = null;
  }
}
