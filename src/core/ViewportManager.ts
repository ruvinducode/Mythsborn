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
    window.visualViewport?.addEventListener('resize', this.handleResize);
  }

  public fit(): void {
    const w = window.visualViewport?.width ?? window.innerWidth;
    const h = window.visualViewport?.height ?? window.innerHeight;
    let scale: number;
    if (h > w) {
      // Portrait mobile: contain-fit so neither Kael nor enemies are ever clipped off the edges
      scale = Math.min(w / LOGICAL_W, h / LOGICAL_H);
    } else {
      // Landscape desktop & mobile: seamless full-bleed cover, capped on ultrawide 20:9 phones
      // so vertical framing (sky, HUD, ground) stays balanced without over-cropping!
      const cover = Math.max(w / LOGICAL_W, h / LOGICAL_H);
      const maxSafeVertical = (h / LOGICAL_H) * 1.24;
      scale = Math.min(cover, maxSafeVertical);
    }
    this.scaler.style.transform = `scale(${scale.toFixed(4)})`;
  }

  public destroy(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
  }
}
