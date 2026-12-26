import { fullscreenManager } from '@core/FullscreenManager';
import type { WeaponMode } from '@/types/game';
import { clamp } from '@utils/math';

export interface PlayerHudCallbacks {
  onToggleWeapon: () => void;
  onToggleSound: () => void;
  onToggleGpuWater: () => void;
  onResetFightGuides: () => void;
}

/**
 * Kael's authentic in-game SVG portrait (exact face, eyes, hair, ronin hat & crimson scarf
 * from the live Kael rig) framed cleanly inside the medallion.
 */
const KAEL_ANIME_PORTRAIT_SVG = `
<svg viewBox="-64 -336 146 146" width="60" height="60" aria-hidden="true">
  <defs>
    <radialGradient id="kp-bg" cx="50%" cy="42%" r="58%">
      <stop offset="0%" stop-color="#4e68a6" />
      <stop offset="58%" stop-color="#252c52" />
      <stop offset="100%" stop-color="#13162a" />
    </radialGradient>
    <clipPath id="kp-left-eye-clip">
      <path d="M 4.0,-266.2 Q 12.4,-272.8 20.4,-266.8 Q 12.4,-260.6 4.0,-266.2 Z" />
    </clipPath>
    <clipPath id="kp-right-eye-clip">
      <path d="M 31.0,-266.6 Q 36.6,-272.4 41.6,-267.2 Q 36.5,-261.2 31.0,-266.6 Z" />
    </clipPath>
  </defs>

  <!-- Soft Night-Sakura Medallion Backdrop -->
  <rect x="-74" y="-346" width="166" height="166" fill="url(#kp-bg)" />
  <circle cx="10" cy="-264" r="46" fill="#ffb3d1" opacity="0.14" />

  <!-- Kael Upper Torso & Coat Collar -->
  <g>
    <path d="M -22,-224 L 24,-222 L 29,-180 L -21,-180 Z" fill="#ebe3cf" />
    <path d="M -34,-225 L -12,-222 L 3,-180 L -36,-180 Z" fill="#1d2329" />
    <path d="M 19,-222 L 33,-218 L 40,-180 L 18,-180 Z" fill="#1d2329" />
  </g>

  <!-- Kael's Exact Flowing Crimson Scarf -->
  <g>
    <path d="M -22,-232 C -48,-234 -67,-224 -86,-210 L -98,-213 L -92,-198 C -70,-197 -49,-214 -21,-221 Z" fill="#521518" />
    <path d="M -21,-239 C -48,-251 -70,-249 -92,-235 C -109,-224 -125,-225 -141,-240 C -133,-222 -123,-209 -105,-209 C -84,-209 -67,-227 -45,-227 C -36,-227 -28,-225 -21,-223 Z" fill="#7d2428" />
    <path d="M -25,-235 C -50,-243 -70,-240 -91,-228" fill="none" stroke="#a83238" stroke-width="1.8" stroke-linecap="round" />
    <path d="M -33,-231 Q -16,-218 8,-215 Q 27,-214 35,-224 Q 39,-216 31,-209 Q 12,-201 -13,-211 Q -31,-219 -33,-231 Z" fill="#7d2428" />
    <path d="M -27,-240 Q 2,-223 31,-235 Q 36,-230 32,-222 Q 11,-212 -14,-221 Q -29,-227 -32,-234 Q -31,-238 -27,-240 Z" fill="#7d2428" />
    <path d="M -29,-232 Q 3,-214 32,-224 M -24,-217 Q 3,-204 30,-212" fill="none" stroke="#521518" stroke-width="2.2" stroke-linecap="round" />
    <path d="M -23,-236 Q 2,-223 27,-232 M -21,-222 Q 3,-212 28,-219" fill="none" stroke="#a83238" stroke-width="1.8" stroke-linecap="round" />
  </g>

  <!-- Kael's Exact In-Game Head, Face, Eyes, Hair & Ronin Hat -->
  <g>
    <path d="M -23,-288 L -51,-279 L -37,-273 L -53,-261 L -35,-258 L -44,-245 L -27,-249 L -28,-238 L -9,-244 L -5,-285 Z" fill="#11151a" />
    <path d="M 35,-283 L 47,-276 L 42,-269 L 37,-263 Z" fill="#11151a" />
    <path d="M -9,-245 L 13,-244 L 13,-227 Q 2,-223 -9,-230 Z" fill="#f0bc92" />
    <path d="M -9,-245 L 13,-244 L 13,-236 Q 1,-235 -9,-240 Z" fill="#d69260" />
    <ellipse cx="-25.5" cy="-262" rx="6.2" ry="8.5" fill="#f0bc92" />
    <path d="M -26.5,-265 Q -23.5,-262 -25.5,-258" fill="none" stroke="#d69260" stroke-width="1.4" stroke-linecap="round" />
    <path d="M -16,-285 L 39,-284 C 43,-277 44,-269 45.5,-263 C 46.5,-258 44.5,-251 41,-245 C 35.5,-236.5 26.5,-233.5 16,-234.5 C 1,-236 -11,-244 -16,-257 C -18,-267 -17.5,-277 -16,-285 Z" fill="#f0bc92" />
    <path d="M 4.0,-274.6 Q 12.5,-278.4 20.8,-275.4" fill="none" stroke="#11151a" stroke-width="2.6" stroke-linecap="round" />
    <path d="M 31.0,-275.5 Q 36.8,-277.8 42.2,-275.2" fill="none" stroke="#11151a" stroke-width="2.4" stroke-linecap="round" />
    <path d="M 30.5,-259.8 L 33.6,-255.8 Q 33.8,-254.4 30.8,-253.6" fill="none" stroke="#c47c4b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M 21.5,-248.2 Q 27.8,-244.5 33.5,-248.2" fill="none" stroke="#c47c4b" stroke-width="2.2" stroke-linecap="round" />

    <!-- Exact Luminous Cyan Eyes -->
    <g>
      <path d="M 4.0,-266.2 Q 12.4,-272.8 20.4,-266.8 Q 12.4,-260.6 4.0,-266.2 Z" fill="#ffffff" />
      <g clip-path="url(#kp-left-eye-clip)">
        <circle cx="14.0" cy="-266.4" r="6.2" fill="#48e5f5" opacity="0.32" />
        <circle cx="14.0" cy="-266.4" r="5.0" fill="#48e5f5" />
      </g>
      <path d="M 3.0,-266.2 Q 12.4,-273.6 21.2,-266.9" fill="none" stroke="#11151a" stroke-width="2.8" stroke-linecap="round" />
    </g>
    <g>
      <path d="M 31.0,-266.6 Q 36.6,-272.4 41.6,-267.2 Q 36.5,-261.2 31.0,-266.6 Z" fill="#ffffff" />
      <g clip-path="url(#kp-right-eye-clip)">
        <circle cx="37.6" cy="-266.6" r="5.2" fill="#48e5f5" opacity="0.32" />
        <circle cx="37.6" cy="-266.6" r="4.1" fill="#48e5f5" />
      </g>
      <path d="M 30.2,-266.6 Q 36.6,-273.1 42.3,-267.3" fill="none" stroke="#11151a" stroke-width="2.6" stroke-linecap="round" />
    </g>

    <!-- Exact Spiky Bangs & Conical Kasa Hat -->
    <path d="M -25,-288 L 41,-285 L 45,-272 L 38,-277 L 33,-272 L 28,-279 L 19,-268 L 18,-278 L 6,-271 L 4,-278 L -7,-270 L -10,-252 L -17,-262 L -19,-274 Z" fill="#11151a" />
    <path d="M -66,-286 Q 7,-266 81,-274 Q 84,-275 80,-277 Q 7,-270 -66,-288 Z" fill="#0c1015" />
    <path d="M 11,-329 L -67,-290 Q -71,-288 -67,-285 Q 7,-269 81,-275 Q 86,-276 82,-279 Z" fill="#14191f" />
    <path d="M -61,-292 Q 7,-276 76,-281" fill="none" stroke="#7d2428" stroke-width="3.2" stroke-linecap="round" />
  </g>
</svg>
`;

/**
 * Artistic Transparent Player HUD (Player Mode Only, 100% Bootstrap Icons, ZERO Emojis).
 */
export class PlayerHud {
  private readonly callbacks: PlayerHudCallbacks;
  private root: HTMLElement | null = null;
  private elCrestWrap: HTMLElement | null = null;
  private elAreaText: HTMLElement | null = null;
  private elHpFill: HTMLElement | null = null;
  private elHpTrail: HTMLElement | null = null;
  private elHpVal: HTMLElement | null = null;
  private elEnFill: HTMLElement | null = null;
  private elEnVal: HTMLElement | null = null;
  private elSuperBadge: HTMLElement | null = null;
  private elWeaponBtn: HTMLButtonElement | null = null;
  private elWeaponLabel: HTMLElement | null = null;
  private elSoundBtn: HTMLButtonElement | null = null;
  private elGpuBtn: HTMLButtonElement | null = null;
  private elControlsModal: HTMLElement | null = null;

  private lastHp = -1;
  private lastEnInt = -1;
  private lastEnRatio = -1;
  private lastRegen = false;

  constructor(callbacks: PlayerHudCallbacks) {
    this.callbacks = callbacks;
  }

  public mount(): void {
    const existing = document.getElementById('player-hud-root');
    if (existing) existing.remove();

    // Replace the parrot emoji inside #mission-timer-pill with a clean Bootstrap Icon in Player Mode
    const timerPill = document.getElementById('mission-timer-pill');
    const firstSpan = timerPill?.querySelector('span');
    if (firstSpan && !firstSpan.id) {
      firstSpan.innerHTML = '<i class="bi bi-compass p-timer-icon" aria-hidden="true"></i>';
    }

    const root = document.createElement('div');
    root.id = 'player-hud-root';
    root.innerHTML = `
      <!-- Top-Left Simple Transparent Frosted-Glass Kael Status -->
      <div class="p-hud-topleft" aria-label="Kael Status">
        <div id="p-crest-wrap" class="p-crest-wrap">
          <div class="p-crest-ring">
            <div class="p-crest-inner">
              ${KAEL_ANIME_PORTRAIT_SVG}
            </div>
          </div>
          <span class="p-crest-name">KAEL</span>
        </div>

        <div class="p-bars-stack">
          <div class="p-area-row">
            <div class="p-area-tag">
              <i class="bi bi-flower1 p-area-icon" aria-hidden="true"></i>
              <span id="p-area-text">Sakura Grassland</span>
            </div>
          </div>

          <!-- Sleek Silky Health Bar -->
          <div class="p-bar-row">
            <i class="bi bi-heart-fill p-bar-ico hp" aria-hidden="true"></i>
            <div class="p-bar-shell hp-shell">
              <div id="p-hp-trail"></div>
              <div id="p-hp-fill"></div>
              <div class="p-bar-gloss"></div>
            </div>
            <span id="p-hp-val" class="p-bar-num">200 / 200</span>
          </div>

          <!-- Sleek Spirit Energy Bar -->
          <div class="p-bar-row">
            <i class="bi bi-lightning-charge-fill p-bar-ico en" aria-hidden="true"></i>
            <div class="p-bar-shell en-shell">
              <div id="p-en-fill"></div>
              <div class="p-bar-gloss"></div>
            </div>
            <span id="p-en-val" class="p-bar-num en-num">100 / 100</span>
            <span id="p-super-badge"><i class="bi bi-stars" aria-hidden="true"></i> Super · G</span>
          </div>

          <button type="button" id="p-weapon-btn" class="p-weapon-pill" title="Switch Weapon (Q)">
            <span class="p-keycap-mini">Q</span>
            <span id="p-weapon-label"><i class="bi bi-hand-index-thumb" aria-hidden="true"></i> Unarmed Arts</span>
          </button>
        </div>
      </div>

      <!-- Top-Right Minimal Frosted-Glass Utility Pills -->
      <div class="p-hud-topright">
        <button type="button" id="p-sound-btn" class="p-util-btn" title="Toggle Sound (M)">
          <i class="bi bi-volume-up-fill" aria-hidden="true"></i><span>SFX</span>
        </button>
        <button type="button" id="p-gpu-btn" class="p-util-btn active" title="Toggle GPU Water Shader (V)">
          <i class="bi bi-droplet-half" aria-hidden="true"></i><span>Water</span>
        </button>
        <button type="button" id="p-guide-btn" class="p-util-btn" title="Controls & Moveset (H)">
          <i class="bi bi-book" aria-hidden="true"></i><span>Moveset</span>
        </button>
        <button type="button" id="p-fullscreen-btn" class="p-util-btn" title="Toggle Fullscreen">
          <i class="bi bi-arrows-fullscreen" aria-hidden="true"></i><span>Full</span>
        </button>
      </div>

      <!-- Quick Controls Reference Modal -->
      <div id="p-controls-modal" role="dialog" aria-modal="true" aria-label="Controls Guide">
        <div class="p-controls-sheet">
          <div class="p-controls-head">
            <h2><i class="bi bi-compass" aria-hidden="true"></i> Kael Moveset</h2>
            <button type="button" id="p-controls-close" class="p-tut-btn">
              <i class="bi bi-x-lg" aria-hidden="true"></i> Close
            </button>
          </div>
          <div class="p-controls-grid">
            <div class="p-ctrl-item"><span>Move Left / Right</span><span><span class="p-keycap-mini">A</span> <span class="p-keycap-mini">D</span></span></div>
            <div class="p-ctrl-item"><span>Sprint</span><span><span class="p-keycap-mini">Shift</span></span></div>
            <div class="p-ctrl-item"><span>Jump</span><span><span class="p-keycap-mini">W</span> / <span class="p-keycap-mini">Space</span></span></div>
            <div class="p-ctrl-item"><span>Kung-Fu Flip</span><span>Tap <span class="p-keycap-mini">A</span> / <span class="p-keycap-mini">D</span></span></div>
            <div class="p-ctrl-item"><span>Duck / Crouch</span><span><span class="p-keycap-mini">S</span> / <span class="p-keycap-mini">Down</span></span></div>
            <div class="p-ctrl-item"><span>Attack Combo</span><span><span class="p-keycap-mini">F</span> / <span class="p-keycap-mini">LMB</span></span></div>
            <div class="p-ctrl-item"><span>Switch Weapon</span><span><span class="p-keycap-mini">Q</span> / <span class="p-keycap-mini">1</span> <span class="p-keycap-mini">2</span></span></div>
            <div class="p-ctrl-item"><span>Guard &amp; Parry</span><span>Hold <span class="p-keycap-mini">E</span></span></div>
            <div class="p-ctrl-item"><span>Aerial Super</span><span><span class="p-keycap-mini">G</span> / <span class="p-keycap-mini">RMB</span></span></div>
            <div class="p-ctrl-item"><span>Interact / Talk</span><span><span class="p-keycap-mini">E</span></span></div>
          </div>
          <div class="p-controls-foot">
            <button type="button" id="p-reset-guides-btn" class="p-util-btn">
              <i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i><span>Reset Battle Tips</span>
            </button>
            <span style="font-size:11px;color:rgba(210,222,242,0.82);">Press <b>H</b> anytime to open or close</span>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(root);
    this.root = root;

    this.elCrestWrap = root.querySelector('#p-crest-wrap');
    this.elAreaText = root.querySelector('#p-area-text');
    this.elHpFill = root.querySelector('#p-hp-fill');
    this.elHpTrail = root.querySelector('#p-hp-trail');
    this.elHpVal = root.querySelector('#p-hp-val');
    this.elEnFill = root.querySelector('#p-en-fill');
    this.elEnVal = root.querySelector('#p-en-val');
    this.elSuperBadge = root.querySelector('#p-super-badge');
    this.elWeaponBtn = root.querySelector('#p-weapon-btn');
    this.elWeaponLabel = root.querySelector('#p-weapon-label');
    this.elSoundBtn = root.querySelector('#p-sound-btn');
    this.elGpuBtn = root.querySelector('#p-gpu-btn');
    this.elControlsModal = root.querySelector('#p-controls-modal');

    this.elWeaponBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.elWeaponBtn?.blur();
      this.callbacks.onToggleWeapon();
    });

    this.elSoundBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.elSoundBtn?.blur();
      this.callbacks.onToggleSound();
    });

    this.elGpuBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.elGpuBtn?.blur();
      this.callbacks.onToggleGpuWater();
    });

    const guideBtn = root.querySelector<HTMLButtonElement>('#p-guide-btn');
    guideBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      guideBtn.blur();
      this.toggleControlsModal();
    });

    const fsBtn = root.querySelector<HTMLButtonElement>('#p-fullscreen-btn');
    fsBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      fsBtn.blur();
      void fullscreenManager.toggleFullscreen();
    });
    fullscreenManager.onChange((isFs) => {
      if (!fsBtn) return;
      fsBtn.classList.toggle('active', isFs);
      fsBtn.innerHTML = isFs
        ? '<i class="bi bi-fullscreen-exit" aria-hidden="true"></i><span>Exit</span>'
        : '<i class="bi bi-arrows-fullscreen" aria-hidden="true"></i><span>Full</span>';
    });

    const closeBtn = root.querySelector<HTMLButtonElement>('#p-controls-close');
    closeBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setControlsModalOpen(false);
    });

    const resetBtn = root.querySelector<HTMLButtonElement>('#p-reset-guides-btn');
    resetBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setControlsModalOpen(false);
      this.callbacks.onResetFightGuides();
    });

    this.elControlsModal?.addEventListener('click', (e) => {
      if (e.target === this.elControlsModal) {
        this.setControlsModalOpen(false);
      }
    });
  }

  public isControlsModalOpen(): boolean {
    return !!this.elControlsModal?.classList.contains('open');
  }

  public setControlsModalOpen(open: boolean): void {
    this.elControlsModal?.classList.toggle('open', open);
  }

  public toggleControlsModal(): void {
    this.setControlsModalOpen(!this.isControlsModalOpen());
  }

  public syncArea(_areaNum: number, areaName: string): void {
    if (this.elAreaText) {
      this.elAreaText.textContent = areaName;
    }
  }

  public syncWeapon(weapon: WeaponMode): void {
    const hasSwords = weapon === 'dual-swords';
    this.elWeaponBtn?.classList.toggle('swords-active', hasSwords);
    if (this.elWeaponLabel) {
      this.elWeaponLabel.innerHTML = hasSwords
        ? '<i class="bi bi-slash-lg" aria-hidden="true"></i> Twin Short Swords'
        : '<i class="bi bi-hand-index-thumb" aria-hidden="true"></i> Unarmed Arts';
    }
  }

  public syncSound(muted: boolean): void {
    if (!this.elSoundBtn) return;
    this.elSoundBtn.innerHTML = muted
      ? '<i class="bi bi-volume-mute-fill" aria-hidden="true"></i><span>Muted</span>'
      : '<i class="bi bi-volume-up-fill" aria-hidden="true"></i><span>SFX</span>';
    this.elSoundBtn.style.opacity = muted ? '0.68' : '1';
  }

  public syncGpuWater(enabled: boolean): void {
    if (!this.elGpuBtn) return;
    this.elGpuBtn.innerHTML = enabled
      ? '<i class="bi bi-droplet-half" aria-hidden="true"></i><span>Water</span>'
      : '<i class="bi bi-droplet" aria-hidden="true"></i><span>2D Water</span>';
    this.elGpuBtn.classList.toggle('active', enabled);
  }

  public syncHealthAndEnergy(
    hp: number,
    maxHp: number,
    energy: number,
    maxEnergy: number,
    superCost: number,
    isRegenerating: boolean,
  ): void {
    if (hp !== this.lastHp) {
      this.lastHp = hp;
      const ratio = clamp(hp / Math.max(1, maxHp), 0, 1);
      const pct = ratio * 100;
      const tf = `scaleX(${ratio.toFixed(3)})`;
      if (this.elHpFill) {
        this.elHpFill.style.transform = tf;
        this.elHpFill.classList.toggle('hp-mid', pct <= 60 && pct > 30);
        this.elHpFill.classList.toggle('hp-low', pct <= 30);
      }
      if (this.elHpTrail) {
        this.elHpTrail.style.transform = tf;
      }
      if (this.elHpVal) {
        this.elHpVal.textContent = `${hp} / ${maxHp}`;
      }
      this.elCrestWrap?.classList.toggle('low-hp', pct <= 30);
    }

    if (isRegenerating !== this.lastRegen) {
      this.lastRegen = isRegenerating;
      this.elHpFill?.classList.toggle('regenerating', isRegenerating);
    }

    const enRatio = clamp(energy / Math.max(1, maxEnergy), 0, 1);
    if (Math.abs(enRatio - this.lastEnRatio) >= 0.004 || (energy >= maxEnergy && this.lastEnRatio !== 1)) {
      this.lastEnRatio = enRatio;
      if (this.elEnFill) {
        this.elEnFill.style.transform = `scaleX(${enRatio.toFixed(3)})`;
      }
    }

    const enInt = Math.floor(energy);
    if (enInt !== this.lastEnInt) {
      this.lastEnInt = enInt;
      const superReady = enInt >= superCost;
      if (this.elEnVal) {
        this.elEnVal.textContent = `${enInt} / ${maxEnergy}`;
      }
      if (this.elEnFill) {
        this.elEnFill.classList.toggle('super-ready', superReady);
        this.elEnFill.classList.toggle('en-low', !superReady);
      }
      this.elSuperBadge?.classList.toggle('ready', superReady);
      this.elCrestWrap?.classList.toggle('super-glow', superReady);
    }
  }

  public destroy(): void {
    this.root?.remove();
    this.root = null;
  }
}
