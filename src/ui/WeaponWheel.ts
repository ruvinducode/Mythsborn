import { audioManager } from '@core/AudioManager';
import type { WeaponMode } from '@/types/game';

interface WeaponWheelItem {
  readonly mode: WeaponMode;
  readonly name: string;
  readonly tag: string;
  readonly stats: string;
  readonly keyHint: string;
  readonly angleDeg: number; // Position around the wheel
  readonly artSvg: string;
}

const UNARMED_ART_SVG = `
<svg viewBox="0 0 120 120" width="74" height="74" aria-hidden="true">
  <defs>
    <radialGradient id="ww-fist-aura" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffb8cf" stop-opacity="0.34" />
      <stop offset="100%" stop-color="#ffb8cf" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="ww-skin" x1="20%" y1="10%" x2="85%" y2="90%">
      <stop offset="0%" stop-color="#ffd9b5" />
      <stop offset="60%" stop-color="#f0bc92" />
      <stop offset="100%" stop-color="#cf8a58" />
    </linearGradient>
    <linearGradient id="ww-wrap" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f7f2e6" />
      <stop offset="65%" stop-color="#ded4be" />
      <stop offset="100%" stop-color="#bcae93" />
    </linearGradient>
  </defs>
  <circle cx="60" cy="60" r="46" fill="url(#ww-fist-aura)" />
  <!-- Dynamic martial arts ki sweep behind fist -->
  <path d="M 18,76 Q 22,28 68,20 Q 40,34 32,74 Z" fill="#ff8db5" opacity="0.38" />
  <path d="M 94,40 Q 106,68 78,96 Q 92,70 86,44 Z" fill="#ffd996" opacity="0.32" />
  <!-- Wrapped Forearm (Kael's exact linen bandage wraps) -->
  <g transform="rotate(-14 60 66)">
    <path d="M 42,66 L 78,66 L 83,104 L 38,104 Z" fill="url(#ww-wrap)" stroke="#1a1524" stroke-width="2.4" stroke-linejoin="round" />
    <path d="M 41,75 L 79,79 M 40,85 L 81,89 M 39,95 L 82,98" stroke="#9e9078" stroke-width="2.0" stroke-linecap="round" />
    <!-- Crimson wrist ribbon accent -->
    <path d="M 42,68 L 78,68 L 79,74 L 41,74 Z" fill="#8f252c" stroke="#1a1524" stroke-width="1.6" />
    <!-- Clenched Martial Arts Fist -->
    <rect x="34" y="34" width="50" height="36" rx="13" fill="url(#ww-skin)" stroke="#1a1524" stroke-width="2.5" />
    <!-- 4 Sculpted Clenched Knuckles -->
    <rect x="35" y="30" width="12" height="22" rx="5.5" fill="url(#ww-skin)" stroke="#1a1524" stroke-width="2.2" />
    <rect x="47" y="27" width="12.5" height="24" rx="5.8" fill="url(#ww-skin)" stroke="#1a1524" stroke-width="2.2" />
    <rect x="59.5" y="28" width="12.5" height="23" rx="5.8" fill="url(#ww-skin)" stroke="#1a1524" stroke-width="2.2" />
    <rect x="72" y="32" width="11.5" height="20" rx="5.2" fill="url(#ww-skin)" stroke="#1a1524" stroke-width="2.2" />
    <!-- Locking Thumb wrapped cleanly across fingers -->
    <path d="M 35,51 Q 50,45 66,49 Q 72,53 67,59 Q 52,61 36,59 Z" fill="#f5c69e" stroke="#1a1524" stroke-width="2.2" stroke-linejoin="round" />
    <!-- Crisp knuckle highlight -->
    <path d="M 40,34 L 44,34 M 52,31 L 56,31 M 64,32 L 68,32" stroke="#fff3e3" stroke-width="1.8" stroke-linecap="round" opacity="0.75" />
  </g>
</svg>
`;

const TWIN_SWORDS_ART_SVG = `
<svg viewBox="0 0 120 120" width="76" height="76" aria-hidden="true">
  <defs>
    <radialGradient id="ww-blade-aura" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#68ecff" stop-opacity="0.34" />
      <stop offset="100%" stop-color="#68ecff" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="ww-steel" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#8da2b8" />
      <stop offset="35%" stop-color="#eaf5ff" />
      <stop offset="70%" stop-color="#ffffff" />
      <stop offset="100%" stop-color="#63798f" />
    </linearGradient>
    <linearGradient id="ww-gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ffe296" />
      <stop offset="55%" stop-color="#c4a052" />
      <stop offset="100%" stop-color="#78591e" />
    </linearGradient>
  </defs>
  <circle cx="60" cy="60" r="48" fill="url(#ww-blade-aura)" />
  <!-- Subtle cyan slash arc behind crossed katanas -->
  <path d="M 18,34 Q 60,10 102,34 Q 60,22 18,34 Z" fill="#82f2ff" opacity="0.42" />

  <!-- Wakizashi #1 (Back Crossed Katana: bottom-left hilt -> top-right blade tip) -->
  <g transform="translate(60,60) rotate(-42)">
    <!-- Curved Steel Blade -->
    <path d="M -3.5,-6 L -4.5,-44 Q -2,-53 2,-56 Q 5,-44 4,-6 Z" fill="url(#ww-steel)" stroke="#1b2633" stroke-width="1.6" stroke-linejoin="round" />
    <path d="M -0.5,-8 L -0.5,-51" stroke="#ffffff" stroke-width="1.2" opacity="0.85" />
    <!-- Antique Gold Tsuba Guard -->
    <ellipse cx="0" cy="-5" rx="10.5" ry="3.4" fill="url(#ww-gold)" stroke="#1d160b" stroke-width="1.6" />
    <!-- Black Tsuka Hilt with Crimson Diamond Wrap (Kael's exact sword colors!) -->
    <rect x="-4" y="-2" width="8" height="32" rx="2.4" fill="#181e26" stroke="#0b0e14" stroke-width="1.6" />
    <path d="M -3.2,3 L 3.2,8 M -3.2,10 L 3.2,15 M -3.2,17 L 3.2,22 M -3.2,24 L 3.2,28" stroke="#8f252c" stroke-width="2.1" />
    <rect x="-4.4" y="28" width="8.8" height="4.2" rx="1.5" fill="url(#ww-gold)" stroke="#1d160b" stroke-width="1.2" />
  </g>

  <!-- Wakizashi #2 (Front Crossed Katana: bottom-right hilt -> top-left blade tip) -->
  <g transform="translate(60,60) rotate(42)">
    <path d="M -4,-6 L -4.5,-44 Q -1.5,-53 2.5,-56 Q 5,-44 3.5,-6 Z" fill="url(#ww-steel)" stroke="#1b2633" stroke-width="1.6" stroke-linejoin="round" />
    <path d="M 0,-8 L 0,-51" stroke="#ffffff" stroke-width="1.2" opacity="0.9" />
    <ellipse cx="0" cy="-5" rx="10.5" ry="3.4" fill="url(#ww-gold)" stroke="#1d160b" stroke-width="1.6" />
    <rect x="-4" y="-2" width="8" height="32" rx="2.4" fill="#181e26" stroke="#0b0e14" stroke-width="1.6" />
    <path d="M -3.2,3 L 3.2,8 M -3.2,10 L 3.2,15 M -3.2,17 L 3.2,22 M -3.2,24 L 3.2,28" stroke="#a62c34" stroke-width="2.1" />
    <rect x="-4.4" y="28" width="8.8" height="4.2" rx="1.5" fill="url(#ww-gold)" stroke="#1d160b" stroke-width="1.2" />
  </g>
</svg>
`;

const WHEEL_WEAPONS: readonly WeaponWheelItem[] = [
  {
    mode: 'unarmed',
    name: 'Unarmed Arts',
    tag: 'MARTIAL COMBO',
    stats: 'Fast Strikes · High Mobility',
    keyHint: '1',
    angleDeg: -90, // Left slot
    artSvg: UNARMED_ART_SVG,
  },
  {
    mode: 'dual-swords',
    name: 'Twin Short Swords',
    tag: 'DUAL WAKIZASHI',
    stats: 'Wide Slash Reach · Lethal Damage',
    keyHint: '2',
    angleDeg: 90, // Right slot
    artSvg: TWIN_SWORDS_ART_SVG,
  },
];

export interface WeaponWheelCallbacks {
  getCurrentWeapon: () => WeaponMode;
  onSelectWeapon: (mode: WeaponMode) => void;
  onStateChange?: (open: boolean) => void;
}

/**
 * Artistic Radial Weapon Wheel (Player Mode).
 * - Press Q (or click weapon HUD pill) to open/close.
 * - Scroll mouse wheel up/down to smoothly cycle weapons around the radial ring!
 * - Also supports clicking any weapon slice, pressing 1/2, or A/D / Arrows.
 */
export class WeaponWheel {
  private readonly callbacks: WeaponWheelCallbacks;
  private overlay: HTMLElement | null = null;
  private pointerRing: HTMLElement | null = null;
  private centerTitle: HTMLElement | null = null;
  private centerTag: HTMLElement | null = null;
  private centerStats: HTMLElement | null = null;
  private slotEls: HTMLElement[] = [];

  private openState = false;
  private selectedIdx = 0;
  private wheelCooldownUntil = 0;
  private readonly onWheelBound: (e: WheelEvent) => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(callbacks: WeaponWheelCallbacks) {
    this.callbacks = callbacks;
    this.onWheelBound = (e) => this.handleWheel(e);
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
  }

  public mount(): void {
    const existing = document.getElementById('p-weapon-wheel-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'p-weapon-wheel-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Weapon Wheel');

    const slotsHtml = WHEEL_WEAPONS.map(
      (w, idx) => `
        <button type="button" class="ww-slot ww-slot-${idx}" data-idx="${idx}" data-weapon="${w.mode}">
          <span class="ww-slot-key">${w.keyHint}</span>
          <div class="ww-slot-art">${w.artSvg}</div>
          <span class="ww-slot-name">${w.name}</span>
        </button>
      `,
    ).join('');

    overlay.innerHTML = `
      <div class="ww-wheel-container">
        <!-- Decorative SVG Radial Ring & Rotating Gold Selector Arc -->
        <svg class="ww-ring-svg" viewBox="0 0 360 360" aria-hidden="true">
          <circle cx="180" cy="180" r="168" fill="rgba(12, 16, 30, 0.56)" stroke="rgba(246, 214, 148, 0.28)" stroke-width="1.5" />
          <circle cx="180" cy="180" r="158" fill="none" stroke="rgba(255, 255, 255, 0.08)" stroke-width="1" stroke-dasharray="6 6" />
          <line x1="180" y1="16" x2="180" y2="96" stroke="rgba(246, 214, 148, 0.22)" stroke-width="1.2" />
          <line x1="180" y1="264" x2="180" y2="344" stroke="rgba(246, 214, 148, 0.22)" stroke-width="1.2" />
          <circle cx="180" cy="180" r="76" fill="rgba(14, 19, 34, 0.82)" stroke="rgba(246, 214, 148, 0.44)" stroke-width="1.6" />
        </svg>

        <!-- Rotating Selection Highlight Arc -->
        <div id="ww-pointer-ring" class="ww-pointer-ring">
          <svg viewBox="0 0 360 360" aria-hidden="true">
            <path d="M 180,14 A 166,166 0 0,1 180,346" fill="none" stroke="#f7d388" stroke-width="4" stroke-linecap="round" opacity="0.92" />
          </svg>
        </div>

        ${slotsHtml}

        <!-- Center Hub -->
        <div class="ww-center-hub" id="ww-center-hub">
          <span id="ww-center-tag" class="ww-center-tag">WEAPON WHEEL</span>
          <div id="ww-center-title" class="ww-center-title">Unarmed Arts</div>
          <div id="ww-center-stats" class="ww-center-stats">Fast Strikes · High Mobility</div>
        </div>

        <!-- Bottom Scroll Hint -->
        <div class="ww-hint-bar">
          <span><i class="bi bi-mouse" aria-hidden="true"></i> Scroll Wheel to Switch</span>
          <span><i class="bi bi-check2-circle" aria-hidden="true"></i> Press <b>Q</b> or Click to Equip</span>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.overlay = overlay;
    this.pointerRing = overlay.querySelector('#ww-pointer-ring');
    this.centerTitle = overlay.querySelector('#ww-center-title');
    this.centerTag = overlay.querySelector('#ww-center-tag');
    this.centerStats = overlay.querySelector('#ww-center-stats');
    this.slotEls = Array.from(overlay.querySelectorAll<HTMLElement>('.ww-slot'));

    for (const slot of this.slotEls) {
      slot.addEventListener('mouseenter', () => {
        const idx = Number(slot.dataset.idx);
        if (idx !== this.selectedIdx) {
          this.selectIndex(idx, true);
        }
      });
      slot.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number(slot.dataset.idx);
        this.selectIndex(idx, true);
        this.close();
      });
    }

    overlay.querySelector('#ww-center-hub')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.close();
    });

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) this.close();
    });

    window.addEventListener('wheel', this.onWheelBound, { passive: false });
    window.addEventListener('keydown', this.onKeyDownBound, true);
  }

  public isOpen(): boolean {
    return this.openState;
  }

  public toggle(): void {
    if (this.openState) this.close();
    else this.open();
  }

  public open(): void {
    if (this.openState) return;
    this.openState = true;
    const current = this.callbacks.getCurrentWeapon();
    const idx = WHEEL_WEAPONS.findIndex((w) => w.mode === current);
    this.selectedIdx = idx >= 0 ? idx : 0;
    this.syncVisuals();
    this.overlay?.classList.add('open');
    this.callbacks.onStateChange?.(true);
    audioManager.playUiClick(true);
  }

  public close(): void {
    if (!this.openState) return;
    this.openState = false;
    this.overlay?.classList.remove('open');
    this.callbacks.onStateChange?.(false);
  }

  private selectIndex(idx: number, applyNow: boolean): void {
    const wrapped = ((idx % WHEEL_WEAPONS.length) + WHEEL_WEAPONS.length) % WHEEL_WEAPONS.length;
    this.selectedIdx = wrapped;
    this.syncVisuals();
    if (applyNow) {
      this.callbacks.onSelectWeapon(WHEEL_WEAPONS[wrapped].mode);
    }
  }

  private syncVisuals(): void {
    const item = WHEEL_WEAPONS[this.selectedIdx];
    if (!item) return;

    this.slotEls.forEach((el, idx) => {
      el.classList.toggle('active', idx === this.selectedIdx);
    });

    if (this.pointerRing) {
      // Rotate selector arc cleanly: 180deg points Left (Unarmed), 0deg points Right (Twin Swords)
      const rot = this.selectedIdx === 0 ? 180 : 0;
      this.pointerRing.style.transform = `rotate(${rot}deg)`;
    }

    if (this.centerTag) this.centerTag.textContent = item.tag;
    if (this.centerTitle) this.centerTitle.textContent = item.name;
    if (this.centerStats) this.centerStats.textContent = item.stats;
  }

  private handleWheel(e: WheelEvent): void {
    if (!this.openState) return;
    e.preventDefault();
    const now = performance.now();
    if (now < this.wheelCooldownUntil) return;
    this.wheelCooldownUntil = now + 110;
    const step = e.deltaY > 0 || e.deltaX > 0 ? 1 : -1;
    this.selectIndex(this.selectedIdx + step, true);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (!this.openState) return;
    const c = e.code;
    if (c === 'KeyQ' || c === 'Escape' || c === 'Enter' || c === 'Space') {
      e.preventDefault();
      e.stopPropagation();
      this.close();
    } else if (c === 'Digit1') {
      e.preventDefault();
      e.stopPropagation();
      this.selectIndex(0, true);
      this.close();
    } else if (c === 'Digit2') {
      e.preventDefault();
      e.stopPropagation();
      this.selectIndex(1, true);
      this.close();
    } else if (c === 'ArrowLeft' || c === 'KeyA' || c === 'ArrowUp' || c === 'KeyW') {
      e.preventDefault();
      e.stopPropagation();
      this.selectIndex(this.selectedIdx - 1, true);
    } else if (c === 'ArrowRight' || c === 'KeyD' || c === 'ArrowDown' || c === 'KeyS') {
      e.preventDefault();
      e.stopPropagation();
      this.selectIndex(this.selectedIdx + 1, true);
    }
  }

  public destroy(): void {
    window.removeEventListener('wheel', this.onWheelBound);
    window.removeEventListener('keydown', this.onKeyDownBound, true);
    this.overlay?.remove();
    this.overlay = null;
  }
}
