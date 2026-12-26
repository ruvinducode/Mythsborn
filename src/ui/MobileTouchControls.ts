import { audioManager } from '@core/AudioManager';
import type { InputManager } from '@core/InputManager';

export interface MobileTouchSyncState {
  hidden: boolean;
  energy: number;
  inRiverVoyage: boolean;
  isRidingBoat: boolean;
  facing: number;
  hasInteractPrompt?: boolean;
  canvasDialogueActive?: boolean;
}

/**
 * Full Multi-Touch Mobile Gamepad Controller (Genshin Impact / Dead Cells style):
 * - Auto-activates on touch/mobile devices (or `?mobile=1` URL parameter for desktop testing).
 * - Left Thumb: Smooth Analog Joystick (inner = walk, outer ring = auto-sprint, up/down = climb/duck) + Quick Flip pill.
 * - Right Thumb: Multi-touch curved Action Arc (ATK [F], JUMP [Space], GUARD/INTERACT [E], SUPER [G], SWORD [Q], + contextual RIDE [R]).
 * - Automatically hides during cutscenes, dialogues, menus, Boss Hints modal, and End Cards.
 */
export class MobileTouchControls {
  private readonly input: InputManager;
  private readonly enabled: boolean;

  private root: HTMLDivElement | null = null;
  private rotateOverlay: HTMLDivElement | null = null;
  private joyZone: HTMLDivElement | null = null;
  private joyKnob: HTMLDivElement | null = null;
  private superBtn: HTMLButtonElement | null = null;
  private rideBtn: HTMLButtonElement | null = null;
  private guardLabel: HTMLSpanElement | null = null;
  private dialogueNextBtn: HTMLButtonElement | null = null;

  private joyPointerId: number | null = null;
  private joyCenterX = 0;
  private joyCenterY = 0;
  private joyDirX = 0;
  private lastFacing = 1;
  private visible = false;

  constructor(input: InputManager) {
    this.input = input;
    this.enabled = MobileTouchControls.detectTouchMobile();
  }

  public static detectTouchMobile(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mobile') === '1') return true;
      if (params.get('mobile') === '0') return false;
    } catch {
      // ignore
    }
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const touchPoints = navigator.maxTouchPoints > 0;
    const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    return coarse || mobileUa || (touchPoints && window.innerWidth <= 1180);
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public mount(): void {
    if (!this.enabled || typeof document === 'undefined' || this.root) return;
    document.body.classList.add('is-touch-device');

    // 1. Sleek Portrait Rotation Helper Overlay (auto-shows via CSS only on portrait phones!)
    const rot = document.createElement('div');
    rot.id = 'mobile-rotate-overlay';
    rot.innerHTML = `
      <div class="mro-card">
        <div class="mro-icon"><i class="bi bi-phone" aria-hidden="true"></i></div>
        <div class="mro-title">ROTATE TO LANDSCAPE</div>
        <div class="mro-sub">Turn your phone sideways for the full widescreen Mythsborn experience and comfortable touch controls.</div>
        <button id="mro-bypass-btn" class="mro-bypass-btn" type="button">Continue in Portrait</button>
      </div>
    `;
    rot.querySelector('#mro-bypass-btn')?.addEventListener('click', () => {
      document.body.classList.add('mobile-portrait-ok');
      audioManager.unlock();
    });
    document.body.appendChild(rot);
    this.rotateOverlay = rot;

    // 2. Multi-Touch Gamepad Overlay
    const root = document.createElement('div');
    root.id = 'mobile-touch-controls';
    root.innerHTML = `
      <div class="mtc-left-zone">
        <button type="button" class="mtc-btn mtc-btn-flip" data-action="flip" aria-label="Flip Jump">
          <i class="bi bi-arrow-repeat" aria-hidden="true"></i>
          <span>Flip</span>
        </button>
        <div class="mtc-joy-zone" aria-label="Movement Joystick">
          <div class="mtc-sprint-badge">SPRINT</div>
          <div class="mtc-joy-arrows">
            <span class="ja-u">▲</span>
            <span class="ja-d">▼</span>
            <span class="ja-l">◀</span>
            <span class="ja-r">▶</span>
          </div>
          <div class="mtc-joy-knob"></div>
        </div>
      </div>

      <div class="mtc-right-zone">
        <button type="button" class="mtc-btn mtc-btn-atk" data-action="atk" aria-label="Attack">
          <i class="bi bi-lightning-fill" aria-hidden="true"></i>
          <span>Attack</span>
        </button>
        <button type="button" class="mtc-btn mtc-btn-jump" data-action="jump" aria-label="Jump">
          <i class="bi bi-chevron-up" aria-hidden="true"></i>
          <span>Jump</span>
        </button>
        <button type="button" class="mtc-btn mtc-btn-guard" data-action="guard" aria-label="Guard or Interact">
          <i class="bi bi-shield-fill" aria-hidden="true"></i>
          <span id="mtc-guard-lbl">Guard / E</span>
        </button>
        <button type="button" class="mtc-btn mtc-btn-super" data-action="super" aria-label="Super Attack">
          <i class="bi bi-stars" aria-hidden="true"></i>
          <span>Super</span>
        </button>
        <button type="button" class="mtc-btn mtc-btn-weapon" data-action="weapon" aria-label="Switch Weapon">
          <i class="bi bi-slash-lg" aria-hidden="true"></i>
          <span>Sword</span>
        </button>
        <button type="button" class="mtc-btn mtc-btn-ride" data-action="ride" aria-label="Ride Boat Oar">
          <i class="bi bi-compass" aria-hidden="true"></i>
          <span>Ride</span>
        </button>
      </div>
    `;

    document.body.appendChild(root);
    this.root = root;
    this.joyZone = root.querySelector('.mtc-joy-zone');
    this.joyKnob = root.querySelector('.mtc-joy-knob');
    this.superBtn = root.querySelector('.mtc-btn-super');
    this.rideBtn = root.querySelector('.mtc-btn-ride');
    this.guardLabel = root.querySelector('#mtc-guard-lbl');

    this.bindJoystick();
    this.bindHoldButton(root.querySelector('.mtc-btn-atk'), (down) => this.input.setTouchFight(down));
    this.bindHoldButton(root.querySelector('.mtc-btn-jump'), (down) => this.input.setTouchJump(down));
    this.bindHoldButton(root.querySelector('.mtc-btn-guard'), (down) => this.input.setTouchInteract(down));
    this.bindTapButton(root.querySelector('.mtc-btn-flip'), () => {
      const dir: -1 | 1 = this.joyDirX < -0.15 ? -1 : this.joyDirX > 0.15 ? 1 : (this.lastFacing >= 0 ? 1 : -1);
      this.input.triggerTouchFlip(dir);
    });
    this.bindTapButton(root.querySelector('.mtc-btn-super'), () => this.input.triggerTouchSuper());
    this.bindTapButton(root.querySelector('.mtc-btn-weapon'), () => this.input.triggerTouchWeapon());
    this.bindTapButton(root.querySelector('.mtc-btn-ride'), () => this.input.triggerTouchRide());

    // 3. Floating Tap-to-Continue pill for Canvas-drawn dialogues (Commander Kurogane / Shadow Lieutenant)
    const nextBtn = document.createElement('button');
    nextBtn.id = 'mobile-dialogue-next-btn';
    nextBtn.type = 'button';
    nextBtn.innerHTML = '<span>Tap to Continue</span> <i class="bi bi-chevron-right" aria-hidden="true"></i>';
    nextBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      audioManager.unlock();
      this.input.triggerTouchAdvanceDialogue();
    });
    document.body.appendChild(nextBtn);
    this.dialogueNextBtn = nextBtn;
  }

  private bindJoystick(): void {
    const zone = this.joyZone;
    const knob = this.joyKnob;
    if (!zone || !knob) return;

    const maxR = 44;
    const updateFromPointer = (clientX: number, clientY: number): void => {
      const dx = clientX - this.joyCenterX;
      const dy = clientY - this.joyCenterY;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const ang = Math.atan2(dy, dx);
      const kx = dist > 0.01 ? Math.cos(ang) * clamped : 0;
      const ky = dist > 0.01 ? Math.sin(ang) * clamped : 0;
      knob.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0)`;

      const normX = kx / maxR;
      const normY = ky / maxR;
      this.joyDirX = normX;

      const left = normX < -0.22;
      const right = normX > 0.22;
      const sprint = Math.abs(normX) > 0.62;
      const up = normY < -0.58;
      const down = normY > 0.58;

      zone.classList.toggle('is-sprinting', sprint);
      this.input.setTouchMove(left, right, up, down, sprint);
    };

    const resetJoy = (): void => {
      this.joyPointerId = null;
      this.joyDirX = 0;
      knob.style.transform = 'translate3d(0px, 0px, 0)';
      zone.classList.remove('is-sprinting');
      this.input.setTouchMove(false, false, false, false, false);
    };

    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      audioManager.unlock();
      if (this.joyPointerId !== null) return;
      this.joyPointerId = e.pointerId;
      try {
        zone.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      const rect = zone.getBoundingClientRect();
      this.joyCenterX = rect.left + rect.width * 0.5;
      this.joyCenterY = rect.top + rect.height * 0.5;
      updateFromPointer(e.clientX, e.clientY);
    });

    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      updateFromPointer(e.clientX, e.clientY);
    });

    zone.addEventListener('pointerup', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      resetJoy();
    });

    zone.addEventListener('pointercancel', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      resetJoy();
    });
  }

  private bindHoldButton(btn: HTMLButtonElement | null, onChange: (down: boolean) => void): void {
    if (!btn) return;
    let activePid: number | null = null;
    const release = (): void => {
      if (activePid === null) return;
      activePid = null;
      btn.classList.remove('pressed');
      onChange(false);
    };

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      audioManager.unlock();
      if (activePid !== null) return;
      activePid = e.pointerId;
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      btn.classList.add('pressed');
      onChange(true);
    });
    btn.addEventListener('pointerup', (e) => {
      if (e.pointerId !== activePid) return;
      e.preventDefault();
      release();
    });
    btn.addEventListener('pointercancel', (e) => {
      if (e.pointerId !== activePid) return;
      release();
    });
  }

  private bindTapButton(btn: HTMLButtonElement | null, onTap: () => void): void {
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      audioManager.unlock();
      btn.classList.add('pressed');
      onTap();
      window.setTimeout(() => btn.classList.remove('pressed'), 120);
    });
  }

  public sync(state: MobileTouchSyncState): void {
    if (!this.enabled || !this.root) return;
    this.lastFacing = state.facing || 1;

    if (this.dialogueNextBtn) {
      this.dialogueNextBtn.classList.toggle('visible', !!state.canvasDialogueActive);
    }

    const shouldShow = !state.hidden;
    if (shouldShow !== this.visible) {
      this.visible = shouldShow;
      this.root.classList.toggle('active', shouldShow);
      if (!shouldShow) {
        // Clear any held touch state cleanly when hiding for a cutscene/menu!
        this.joyPointerId = null;
        this.joyDirX = 0;
        if (this.joyKnob) this.joyKnob.style.transform = 'translate3d(0px, 0px, 0)';
        this.joyZone?.classList.remove('is-sprinting');
      }
    }
    if (!shouldShow) return;

    if (this.superBtn) {
      this.superBtn.classList.toggle('ready', state.energy >= 60);
    }
    if (this.rideBtn) {
      this.rideBtn.classList.toggle('visible', state.inRiverVoyage && !state.isRidingBoat);
    }
    if (this.guardLabel) {
      this.guardLabel.textContent = state.inRiverVoyage
        ? 'Steer / E'
        : state.hasInteractPrompt
          ? 'Action E'
          : 'Guard / E';
    }
  }

  public destroy(): void {
    this.root?.remove();
    this.root = null;
    this.rotateOverlay?.remove();
    this.rotateOverlay = null;
    this.dialogueNextBtn?.remove();
    this.dialogueNextBtn = null;
    this.joyZone = null;
    this.joyKnob = null;
    this.superBtn = null;
    this.rideBtn = null;
    this.guardLabel = null;
  }
}
