/**
 * Unified PC Fullscreen + Mobile Landscape-Fullscreen Manager:
 * - On PC: Enters normal full-bleed browser Fullscreen on the first user gesture
 *   (click / tap / keydown) and provides a one-click Fullscreen toggle button.
 * - On Mobile Phones: Enforces horizontal Landscape ("rectangle") Fullscreen from
 *   the very first screen (Launch Menu, Intro Videos, Cutscenes, and Gameplay) using
 *   `requestFullscreen()` + `screen.orientation.lock('landscape')` + a sleek
 *   Landscape Fullscreen Gate whenever the phone is held vertically.
 */
class FullscreenManager {
  private mounted = false;
  private isMobile = false;
  private autoAttempted = false;
  private rotateOverlay: HTMLDivElement | null = null;
  private fsListeners: Set<(isFs: boolean) => void> = new Set();

  public mount(): void {
    if (this.mounted || typeof window === 'undefined' || typeof document === 'undefined') return;
    this.mounted = true;
    this.isMobile = FullscreenManager.detectMobileDevice();

    if (this.isMobile) {
      document.body.classList.add('is-mobile-device');
      this.mountLandscapeOverlay();
    }

    // Auto-enter fullscreen on the very first user gesture (browser security requires a gesture).
    // Works seamlessly on both PC (normal fullscreen) and Mobile (fullscreen + landscape lock)!
    const onFirstGesture = (e: Event): void => {
      if (this.autoAttempted) return;
      // Don't consume gesture if user clicked an explicit fullscreen toggle button (let the toggle handle it)
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('#p-fullscreen-btn') || target?.closest?.('#lf-fs-btn')) {
        this.autoAttempted = true;
        return;
      }
      this.autoAttempted = true;
      void this.enterFullscreen();
    };

    window.addEventListener('pointerdown', onFirstGesture, { capture: true, passive: true });
    window.addEventListener('keydown', onFirstGesture, { capture: true, passive: true });

    const notifyFs = (): void => {
      const active = this.isFullscreen();
      document.body.classList.toggle('is-fullscreen', active);
      this.syncLandscapeOverlay();
      for (const cb of this.fsListeners) {
        cb(active);
      }
    };

    document.addEventListener('fullscreenchange', notifyFs);
    document.addEventListener('webkitfullscreenchange', notifyFs);
    window.addEventListener('resize', () => this.syncLandscapeOverlay());
    window.addEventListener('orientationchange', () => {
      this.syncLandscapeOverlay();
      window.setTimeout(() => this.syncLandscapeOverlay(), 180);
    });
    window.visualViewport?.addEventListener('resize', () => this.syncLandscapeOverlay());

    this.syncLandscapeOverlay();
  }

  public static detectMobileDevice(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mobile') === '1') return true;
      if (params.get('mobile') === '0') return false;
    } catch {
      // ignore
    }
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    return coarse || mobileUa;
  }

  public isMobileDevice(): boolean {
    return this.isMobile;
  }

  public isFullscreen(): boolean {
    if (typeof document === 'undefined') return false;
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    return !!(document.fullscreenElement || doc.webkitFullscreenElement);
  }

  public onChange(listener: (isFs: boolean) => void): () => void {
    this.fsListeners.add(listener);
    listener(this.isFullscreen());
    return () => {
      this.fsListeners.delete(listener);
    };
  }

  public async enterFullscreen(): Promise<void> {
    if (typeof document === 'undefined') return;
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };

    if (!this.isFullscreen()) {
      try {
        if (typeof root.requestFullscreen === 'function') {
          await root.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
        } else if (typeof root.webkitRequestFullscreen === 'function') {
          await root.webkitRequestFullscreen();
        }
      } catch {
        // Browsers like iOS Safari restrict requestFullscreen on non-video elements — silently fall back to full-bleed 100dvh
      }
    }

    if (this.isMobile) {
      await this.tryLockLandscape();
      try {
        window.scrollTo(0, 1);
      } catch {
        // ignore
      }
    }
    this.syncLandscapeOverlay();
  }

  public async exitFullscreen(): Promise<void> {
    if (typeof document === 'undefined' || !this.isFullscreen()) return;
    const doc = document as Document & {
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    try {
      if (typeof document.exitFullscreen === 'function') {
        await document.exitFullscreen();
      } else if (typeof doc.webkitExitFullscreen === 'function') {
        await doc.webkitExitFullscreen();
      }
    } catch {
      // ignore
    }
  }

  public async toggleFullscreen(): Promise<void> {
    if (this.isFullscreen()) {
      await this.exitFullscreen();
    } else {
      await this.enterFullscreen();
    }
  }

  private async tryLockLandscape(): Promise<void> {
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
      };
      if (orientation && typeof orientation.lock === 'function') {
        await orientation.lock('landscape');
      }
    } catch {
      // iOS Safari or desktop browsers without orientation lock support
    }
  }

  private mountLandscapeOverlay(): void {
    if (this.rotateOverlay || typeof document === 'undefined') return;
    const rot = document.createElement('div');
    rot.id = 'mobile-rotate-overlay';
    rot.innerHTML = `
      <div class="mro-card">
        <div class="mro-icon"><i class="bi bi-phone" aria-hidden="true"></i></div>
        <div class="mro-title">PLAY IN LANDSCAPE FULLSCREEN</div>
        <div class="mro-sub">Turn your phone sideways (horizontal) for the full-screen widescreen Mythsborn experience.</div>
        <button id="mro-fs-btn" class="mro-fs-btn" type="button">
          <i class="bi bi-arrows-fullscreen" aria-hidden="true"></i>
          <span>Enter Fullscreen Landscape</span>
        </button>
        <div class="mro-hint">If your screen doesn't auto-rotate, unlock rotation and turn your phone sideways.</div>
      </div>
    `;
    rot.querySelector('#mro-fs-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      void this.enterFullscreen();
    });
    document.body.appendChild(rot);
    this.rotateOverlay = rot;
  }

  private syncLandscapeOverlay(): void {
    if (!this.isMobile || !this.rotateOverlay) return;
    const w = window.visualViewport?.width ?? window.innerWidth;
    const h = window.visualViewport?.height ?? window.innerHeight;
    const isPortrait = h > w + 16;
    this.rotateOverlay.classList.toggle('open', isPortrait);
    document.body.classList.toggle('mobile-is-portrait', isPortrait);
  }
}

export const fullscreenManager = new FullscreenManager();
