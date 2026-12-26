import { LOGICAL_H, LOGICAL_W } from '@config/worldConfig';

export class ViewportManager {
  private readonly scaler: HTMLElement;
  private readonly handleResize: () => void;

  constructor(scalerId = 'stage-scaler') {
    const el = document.getElementById(scalerId);
    if (!el) {
      throw new Error(`ViewportManager: Missing #${scalerId} element`);
    }
    this.scaler = el;
    this.handleResize = () => this.fit();
  }

  public mount(): void {
    this.fit();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    document.addEventListener('fullscreenchange', this.handleResize);
    document.addEventListener('webkitfullscreenchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
  }

  public fit(): void {
    const w = window.visualViewport?.width ?? window.innerWidth;
    const h = window.visualViewport?.height ?? window.innerHeight;
    // Full-bleed edge-to-edge fill on both PC and horizontal Landscape Mobile (zero black bars!)
    const scale = Math.max(w / LOGICAL_W, h / LOGICAL_H);
    this.scaler.style.transform = `scale(${scale.toFixed(4)})`;
  }

  public destroy(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    document.removeEventListener('fullscreenchange', this.handleResize);
    document.removeEventListener('webkitfullscreenchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
  }
}
