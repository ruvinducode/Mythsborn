import { audioManager } from '@core/AudioManager';
import { fullscreenManager } from '@core/FullscreenManager';
import { SaveSystem } from '@core/SaveSystem';
import { STORAGE_SEEN_CUTSCENES } from '@ui/CutscenePlayer';
import type { CheckpointData } from '@/types/game';

const CLIP_START = './clips/Initiatement/Start.mp4';
const CLIP_MENU_LOOP = `./clips/Initiatement/${encodeURIComponent('Loop for Game menu.mp4')}`;
const CLIP_INITIAL_STORY = `./clips/Initiatement/${encodeURIComponent('initial story.mp4')}`;

type LaunchPhase = 'await_gesture' | 'start_intro' | 'main_menu' | 'single_player_menu' | 'story_intro' | 'quit';

export interface LaunchFlowCallbacks {
  onStartNewGame: () => void;
  onResumeGame: (saved: CheckpointData) => void;
}

/**
 * Player Mode Cinematic Video Launch & Main Menu Controller:
 * - Attempts unmuted playback of `Start.mp4` immediately.
 * - If the browser's autoplay policy blocks unmuted video on first load, presents
 *   a sleek 1-click/any-key Mythsborn title gate so `Start.mp4` plays from 0:00
 *   with 100% FULL SOUND (no muted intro or "Click for Sound" banner!).
 * - Seamlessly crossfades `Start.mp4` -> looping `Loop for Game menu.mp4` with full audio.
 */
export class LaunchMenuFlow {
  private readonly saveSystem = new SaveSystem();
  private readonly callbacks: LaunchFlowCallbacks;

  private root: HTMLElement | null = null;
  private vidStart: HTMLVideoElement | null = null;
  private vidLoop: HTMLVideoElement | null = null;
  private vidStory: HTMLVideoElement | null = null;
  private enterGate: HTMLElement | null = null;
  private menuLayer: HTMLElement | null = null;
  private menuColumn: HTMLElement | null = null;
  private btnSkip: HTMLButtonElement | null = null;
  private noticeOverlay: HTMLElement | null = null;
  private noticeIcon: HTMLElement | null = null;
  private noticeTitle: HTMLElement | null = null;
  private noticeText: HTMLElement | null = null;
  private noticeBtn: HTMLButtonElement | null = null;

  private phase: LaunchPhase = 'start_intro';
  private transitioningToMenu = false;
  private finishingFlow = false;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(callbacks: LaunchFlowCallbacks) {
    this.callbacks = callbacks;
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
  }

  public mount(): void {
    const existing = document.getElementById('launch-flow-root');
    if (existing) existing.remove();

    const root = document.createElement('div');
    root.id = 'launch-flow-root';
    root.innerHTML = `
      <div class="lf-stage">
        <video id="lf-video-loop" class="lf-video" src="${CLIP_MENU_LOOP}" loop playsinline preload="auto"></video>
        <video id="lf-video-start" class="lf-video active" src="${CLIP_START}" playsinline preload="auto"></video>
        <video id="lf-video-story" class="lf-video" src="${CLIP_INITIAL_STORY}" playsinline preload="metadata"></video>

        <!-- Minimalist Audio-Unlock Gate (only shown if browser blocks unmuted autoplay) -->
        <div id="lf-enter-gate" role="button" tabindex="0" aria-label="Click anywhere or press any key to start Mythsborn with sound">
          <div class="lf-gate-logo">MYTHSBORN</div>
          <div class="lf-gate-prompt">
            <i class="bi bi-volume-up-fill" aria-hidden="true"></i>
            <span>Click Anywhere or Press Any Key</span>
          </div>
        </div>

        <div id="lf-menu-layer" aria-label="Mythsborn Main Menu">
          <nav id="lf-menu-column" class="lf-menu-column"></nav>
        </div>

        <div class="lf-corner-controls">
          <button type="button" id="lf-fs-btn" class="lf-pill-btn" title="Toggle Fullscreen">
            <i class="bi bi-arrows-fullscreen" aria-hidden="true"></i><span>Fullscreen</span>
          </button>
          <button type="button" id="lf-skip-btn" class="lf-pill-btn hidden">
            <i class="bi bi-skip-forward-fill" aria-hidden="true"></i><span>Skip</span>
          </button>
        </div>

        <div id="lf-notice-overlay" role="dialog" aria-modal="true">
          <div class="lf-notice-card">
            <i id="lf-notice-icon" class="bi bi-info-circle lf-notice-icon" aria-hidden="true"></i>
            <div id="lf-notice-title">Notice</div>
            <div id="lf-notice-text">Not available yet.</div>
            <div class="lf-notice-actions">
              <button type="button" id="lf-notice-ok" class="lf-notice-btn">
                <i class="bi bi-check2" aria-hidden="true"></i><span>OK</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(root);
    this.root = root;

    this.vidStart = root.querySelector('#lf-video-start');
    this.vidLoop = root.querySelector('#lf-video-loop');
    this.vidStory = root.querySelector('#lf-video-story');
    this.enterGate = root.querySelector('#lf-enter-gate');
    this.menuLayer = root.querySelector('#lf-menu-layer');
    this.menuColumn = root.querySelector('#lf-menu-column');
    this.btnSkip = root.querySelector('#lf-skip-btn');
    this.noticeOverlay = root.querySelector('#lf-notice-overlay');
    this.noticeIcon = root.querySelector('#lf-notice-icon');
    this.noticeTitle = root.querySelector('#lf-notice-title');
    this.noticeText = root.querySelector('#lf-notice-text');
    this.noticeBtn = root.querySelector('#lf-notice-ok');

    this.enterGate?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      void fullscreenManager.enterFullscreen();
      this.enterWithFullSound();
    });

    const fsBtn = root.querySelector<HTMLButtonElement>('#lf-fs-btn');
    fsBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      void fullscreenManager.toggleFullscreen();
    });
    fullscreenManager.onChange((isFs) => {
      if (!fsBtn) return;
      fsBtn.innerHTML = isFs
        ? '<i class="bi bi-fullscreen-exit" aria-hidden="true"></i><span>Exit</span>'
        : '<i class="bi bi-arrows-fullscreen" aria-hidden="true"></i><span>Fullscreen</span>';
    });

    this.btnSkip?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.phase === 'start_intro') {
        this.transitionStartToMainMenu();
      } else if (this.phase === 'story_intro') {
        this.finishStoryIntoNewGame();
      }
    });

    this.noticeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.closeNotice();
    });

    this.noticeOverlay?.addEventListener('click', (e) => {
      if (e.target === this.noticeOverlay) {
        this.closeNotice();
      }
    });

    window.addEventListener('keydown', this.onKeyDownBound, true);

    this.wireVideoEvents();
    void this.tryImmediateUnmutedLaunch();
  }

  private wireVideoEvents(): void {
    // Seamless overlap transition: start the loop video a split-second before Start.mp4 ends!
    this.vidStart?.addEventListener('timeupdate', () => {
      if (
        this.phase === 'start_intro' &&
        !this.transitioningToMenu &&
        this.vidStart &&
        Number.isFinite(this.vidStart.duration) &&
        this.vidStart.duration > 0.5 &&
        this.vidStart.currentTime >= this.vidStart.duration - 0.14
      ) {
        this.transitionStartToMainMenu();
      }
    });

    this.vidStart?.addEventListener('ended', () => {
      if (this.phase === 'start_intro') {
        this.transitionStartToMainMenu();
      }
    });

    this.vidStart?.addEventListener('error', () => {
      if (this.phase === 'start_intro') {
        this.transitionStartToMainMenu();
      }
    });

    this.vidStory?.addEventListener('ended', () => {
      if (this.phase === 'story_intro') {
        this.finishStoryIntoNewGame();
      }
    });

    this.vidStory?.addEventListener('error', () => {
      if (this.phase === 'story_intro') {
        this.finishStoryIntoNewGame();
      }
    });
  }

  private async tryImmediateUnmutedLaunch(): Promise<void> {
    this.vidLoop?.load();
    if (!this.vidStart) {
      this.transitionStartToMainMenu();
      return;
    }

    this.vidStart.muted = false;
    this.vidStart.volume = 1;
    try {
      await this.vidStart.play();
      // Browser permitted unmuted autoplay right away!
      this.phase = 'start_intro';
      this.btnSkip?.classList.remove('hidden');
    } catch {
      // Browser blocked unmuted autoplay -> show sleek 1-click/any-key gate so Start.mp4 plays from 0:00 WITH FULL SOUND!
      this.vidStart.pause();
      this.vidStart.currentTime = 0;
      this.phase = 'await_gesture';
      this.enterGate?.classList.add('open');
    }
  }

  private enterWithFullSound(): void {
    if (this.phase !== 'await_gesture') return;
    this.phase = 'start_intro';

    // Hide gate cleanly
    if (this.enterGate) {
      this.enterGate.classList.add('hiding');
      setTimeout(() => {
        this.enterGate?.classList.remove('open', 'hiding');
      }, 360);
    }

    this.btnSkip?.classList.remove('hidden');

    if (this.vidStart) {
      this.vidStart.currentTime = 0;
      this.vidStart.muted = false;
      this.vidStart.volume = 1;
      void this.vidStart.play().catch(() => {
        this.transitionStartToMainMenu();
      });
    } else {
      this.transitionStartToMainMenu();
    }
  }

  private transitionStartToMainMenu(): void {
    if (this.transitioningToMenu) return;
    this.transitioningToMenu = true;
    this.phase = 'main_menu';

    if (this.vidLoop) {
      this.vidLoop.currentTime = 0;
      this.vidLoop.muted = false;
      this.vidLoop.volume = 1;
      this.vidLoop.classList.add('active');
      void this.vidLoop.play().catch(() => {
        if (this.vidLoop) {
          this.vidLoop.muted = true;
          void this.vidLoop.play();
        }
      });
    }

    if (this.vidStart) {
      this.vidStart.classList.remove('active');
      setTimeout(() => {
        if (this.vidStart) {
          this.vidStart.pause();
          this.vidStart.currentTime = 0;
        }
      }, 360);
    }

    this.btnSkip?.classList.add('hidden');
    this.renderMainMenu();
    this.menuLayer?.classList.add('visible');
  }

  private renderMainMenu(): void {
    this.phase = 'main_menu';
    if (!this.menuColumn) return;

    this.menuColumn.innerHTML = `
      <button type="button" class="lf-menu-btn primary" data-action="single-player">
        <i class="bi bi-person-fill" aria-hidden="true"></i><span>Single Player</span>
      </button>
      <button type="button" class="lf-menu-btn" data-action="multi-player">
        <i class="bi bi-people-fill" aria-hidden="true"></i><span>Multi Player</span>
      </button>
      <button type="button" class="lf-menu-btn" data-action="options">
        <i class="bi bi-sliders" aria-hidden="true"></i><span>Options</span>
      </button>
      <button type="button" class="lf-menu-btn subtle" data-action="quit">
        <i class="bi bi-box-arrow-left" aria-hidden="true"></i><span>Quit Game</span>
      </button>
    `;

    this.bindMenuButtons();
  }

  private renderSinglePlayerMenu(): void {
    this.phase = 'single_player_menu';
    if (!this.menuColumn) return;

    const hasSave = this.saveSystem.hasPlayerSave();
    const savedData = hasSave ? this.saveSystem.loadPlayerProgress() : null;
    const canResume = !!savedData;

    const resumeHtml = canResume
      ? `
        <button type="button" class="lf-menu-btn primary" data-action="resume-game">
          <i class="bi bi-play-circle-fill" aria-hidden="true"></i><span>Resume Game</span>
        </button>
      `
      : '';

    this.menuColumn.innerHTML = `
      <div class="lf-submenu-label">
        <i class="bi bi-compass" aria-hidden="true"></i><span>Single Player</span>
      </div>
      ${resumeHtml}
      <button type="button" class="lf-menu-btn ${canResume ? '' : 'primary'}" data-action="new-game">
        <i class="bi bi-stars" aria-hidden="true"></i><span>New Game</span>
      </button>
      <button type="button" class="lf-menu-btn" data-action="options">
        <i class="bi bi-sliders" aria-hidden="true"></i><span>Options</span>
      </button>
      <button type="button" class="lf-menu-btn subtle" data-action="quit">
        <i class="bi bi-box-arrow-left" aria-hidden="true"></i><span>Quit Game</span>
      </button>
      <button type="button" class="lf-menu-btn subtle" data-action="back">
        <i class="bi bi-arrow-left" aria-hidden="true"></i><span>Back</span>
      </button>
    `;

    this.bindMenuButtons();
  }

  private bindMenuButtons(): void {
    if (!this.menuColumn) return;
    const buttons = this.menuColumn.querySelectorAll<HTMLButtonElement>('[data-action]');
    for (const btn of buttons) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        void fullscreenManager.enterFullscreen();
        if (this.vidLoop && this.vidLoop.muted) {
          this.vidLoop.muted = false;
        }
        const action = btn.dataset.action;

        switch (action) {
          case 'single-player':
            this.renderSinglePlayerMenu();
            break;
          case 'multi-player':
            this.openNotice(
              'bi-people-fill',
              'Multi Player',
              'Multi Player is not available yet. Stay tuned for future Mythsborn updates!',
            );
            break;
          case 'options':
            this.openNotice(
              'bi-sliders',
              'Options',
              'Options menu is not available yet. You can toggle SFX (M) and GPU Water (V) directly in-game.',
            );
            break;
          case 'quit':
            this.handleQuitGame();
            break;
          case 'back':
            this.renderMainMenu();
            break;
          case 'new-game':
            void this.playInitialStoryAndStart();
            break;
          case 'resume-game':
            this.handleResumeGame();
            break;
        }
      });
    }
  }

  private openNotice(iconClass: string, title: string, message: string, buttonLabel = 'OK'): void {
    if (this.noticeIcon) this.noticeIcon.className = `bi ${iconClass} lf-notice-icon`;
    if (this.noticeTitle) this.noticeTitle.textContent = title;
    if (this.noticeText) this.noticeText.textContent = message;
    if (this.noticeBtn) {
      this.noticeBtn.innerHTML = `<i class="bi bi-check2" aria-hidden="true"></i><span>${buttonLabel}</span>`;
    }
    this.noticeOverlay?.classList.add('open');
  }

  private closeNotice(): void {
    this.noticeOverlay?.classList.remove('open');
    if (this.phase === 'quit') {
      this.phase = 'main_menu';
      this.renderMainMenu();
    }
  }

  private handleQuitGame(): void {
    this.phase = 'quit';
    try {
      window.close();
    } catch {
      // Browsers restrict window.close() on user-opened tabs
    }
    this.openNotice(
      'bi-moon-stars-fill',
      'Farewell, Ronin',
      'Thank you for playing Mythsborn. You may now close this tab, or return to the menu anytime.',
      'Return to Menu',
    );
  }

  private async playInitialStoryAndStart(): Promise<void> {
    this.phase = 'story_intro';
    this.saveSystem.clearPlayerSave();
    try {
      localStorage.removeItem('mythsborn_seen_fight_guides_v1');
      localStorage.removeItem(STORAGE_SEEN_CUTSCENES);
    } catch {
      // Ignore storage errors
    }

    this.menuLayer?.classList.remove('visible');
    this.btnSkip?.classList.remove('hidden');

    if (this.vidLoop) {
      this.vidLoop.pause();
      this.vidLoop.classList.remove('active');
    }

    if (this.vidStory) {
      this.vidStory.currentTime = 0;
      this.vidStory.muted = false;
      this.vidStory.volume = 1;
      this.vidStory.classList.add('active');
      try {
        await this.vidStory.play();
      } catch {
        this.finishStoryIntoNewGame();
      }
    } else {
      this.finishStoryIntoNewGame();
    }
  }

  private finishStoryIntoNewGame(): void {
    if (this.finishingFlow) return;
    this.finishingFlow = true;
    this.teardownAndRun(() => this.callbacks.onStartNewGame());
  }

  private handleResumeGame(): void {
    if (this.finishingFlow) return;
    const saved = this.saveSystem.loadPlayerProgress();
    if (!saved) {
      void this.playInitialStoryAndStart();
      return;
    }
    this.finishingFlow = true;
    this.teardownAndRun(() => this.callbacks.onResumeGame(saved));
  }

  private teardownAndRun(launchGame: () => void): void {
    window.removeEventListener('keydown', this.onKeyDownBound, true);
    if (this.vidStart) this.vidStart.pause();
    if (this.vidLoop) this.vidLoop.pause();
    if (this.vidStory) this.vidStory.pause();

    // Unlock Web Audio cleanly right as gameplay starts so game SFX & ambience play immediately ON by default!
    audioManager.unlock();
    launchGame();

    this.root?.classList.add('fading-out');
    setTimeout(() => {
      this.root?.remove();
      this.root = null;
    }, 520);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.phase === 'await_gesture') {
      e.preventDefault();
      e.stopPropagation();
      this.enterWithFullSound();
      return;
    }

    if (this.noticeOverlay?.classList.contains('open')) {
      if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        this.closeNotice();
      }
      return;
    }

    if (e.code === 'Escape') {
      if (this.phase === 'start_intro') {
        e.preventDefault();
        e.stopPropagation();
        this.transitionStartToMainMenu();
      } else if (this.phase === 'story_intro') {
        e.preventDefault();
        e.stopPropagation();
        this.finishStoryIntoNewGame();
      } else if (this.phase === 'single_player_menu') {
        e.preventDefault();
        e.stopPropagation();
        this.renderMainMenu();
      }
    }
  }
}
