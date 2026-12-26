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
  }

  public fit(): void {
    const scale = Math.max(window.innerWidth / LOGICAL_W, window.innerHeight / LOGICAL_H);
    this.scaler.style.transform = `scale(${scale.toFixed(4)})`;
  }

  public destroy(): void {
    window.removeEventListener('resize', this.handleResize);
  }
}
