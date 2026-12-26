import { HOLD_MOVE_MS } from '@config/worldConfig';
import { audioManager } from '@core/AudioManager';
import type { InputState, WeaponMode } from '@/types/game';

interface DirectionalTrack {
  down: boolean;
  downAt: number;
  heldMove: boolean;
  facingAtDown: number;
  codes: Set<string>;
}

export interface InputManagerHooks {
  getPlayerFacing: () => number;
  getPlayerWeapon: () => WeaponMode;
  isInstantSteerMode: () => boolean;
  isFlipBlocked: () => boolean;
  onToggleMute: () => void;
  onToggleGpuWater: () => void;
  onToggleGuide?: () => void;
  onToggleWeaponWheel?: () => void;
  onEquipWeapon: (mode: WeaponMode, showDrawer: boolean) => void;
}

export function createEmptyInputState(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    shift: false,
    jumpHeld: false,
    jumpPressed: false,
    interact: false,
    fightHeld: false,
    fightPressed: false,
    aerialPressed: false,
    ridePressed: false,
    dodgeDir: 0,
    dodgeFacing: 0,
  };
}

/**
 * Unified WASD & Arrow Keys Directional Controller:
 * - Arrow Keys mirror WASD 100% (W/Up Jump, S/Down Duck, A/Left, D/Right).
 * - Single Tap (< 155ms) of A/Left or D/Right triggers Kung-Fu Acrobatic Flip Jump.
 * - Holding (>= 155ms) moves Kael smoothly (instant steering on vines/ropes).
 */
export class InputManager {
  public readonly keys: InputState = createEmptyInputState();

  private readonly dirInput: { left: DirectionalTrack; right: DirectionalTrack } = {
    left: { down: false, downAt: 0, heldMove: false, facingAtDown: 1, codes: new Set() },
    right: { down: false, downAt: 0, heldMove: false, facingAtDown: 1, codes: new Set() },
  };

  private readonly hooks: InputManagerHooks;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onBlurBound: () => void;
  private readonly onMouseDownBound: (e: MouseEvent) => void;
  private readonly onMouseUpBound: (e: MouseEvent) => void;
  private readonly onTouchStartBound: () => void;
  private readonly onContextMenuBound: (e: MouseEvent) => void;
  private lastTouchMs = -10000;
  private dispatchingSyntheticKey = false;

  constructor(hooks: InputManagerHooks) {
    this.hooks = hooks;
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onBlurBound = () => this.resetAll();
    this.onMouseDownBound = (e) => this.handleMouseDown(e);
    this.onMouseUpBound = (e) => this.handleMouseUp(e);
    this.onTouchStartBound = () => {
      this.lastTouchMs = performance.now();
    };
    this.onContextMenuBound = (e) => e.preventDefault();
  }

  public mount(): void {
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    window.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    window.addEventListener('touchstart', this.onTouchStartBound, { passive: true });
    window.addEventListener('contextmenu', this.onContextMenuBound);
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    window.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    window.removeEventListener('touchstart', this.onTouchStartBound);
    window.removeEventListener('contextmenu', this.onContextMenuBound);
  }

  public syncDirectionalHold(nowMs: number): void {
    const instantSteer = this.hooks.isInstantSteerMode();
    if (
      this.dirInput.left.down &&
      !this.dirInput.left.heldMove &&
      (instantSteer || nowMs - this.dirInput.left.downAt >= HOLD_MOVE_MS)
    ) {
      this.dirInput.left.heldMove = true;
      this.keys.left = true;
    }
    if (
      this.dirInput.right.down &&
      !this.dirInput.right.heldMove &&
      (instantSteer || nowMs - this.dirInput.right.downAt >= HOLD_MOVE_MS)
    ) {
      this.dirInput.right.heldMove = true;
      this.keys.right = true;
    }
  }

  public clearEdgeTriggers(): void {
    this.keys.jumpPressed = false;
    this.keys.fightPressed = false;
    this.keys.aerialPressed = false;
    this.keys.ridePressed = false;
    this.keys.dodgeDir = 0;
    this.keys.dodgeFacing = 0;
  }

  public resetAll(): void {
    this.dirInput.left.down = false;
    this.dirInput.left.heldMove = false;
    this.dirInput.left.codes.clear();
    this.dirInput.right.down = false;
    this.dirInput.right.heldMove = false;
    this.dirInput.right.codes.clear();
    this.keys.left = false;
    this.keys.right = false;
    this.keys.up = false;
    this.keys.down = false;
    this.keys.shift = false;
    this.keys.jumpHeld = false;
    this.keys.interact = false;
    this.keys.fightHeld = false;
  }

  // --- Mobile Multi-Touch Injection API ---
  public setTouchMove(left: boolean, right: boolean, up: boolean, down: boolean, sprint: boolean): void {
    this.dirInput.left.down = false;
    this.dirInput.left.heldMove = false;
    this.dirInput.right.down = false;
    this.dirInput.right.heldMove = false;
    this.keys.left = left;
    this.keys.right = right;
    this.keys.up = up;
    this.keys.down = down;
    this.keys.shift = sprint;
  }

  public triggerTouchFlip(dir: -1 | 1): void {
    if (this.hooks.isFlipBlocked() || this.hooks.isInstantSteerMode()) return;
    this.keys.dodgeDir = dir;
    this.keys.dodgeFacing = this.hooks.getPlayerFacing() || 1;
  }

  public setTouchJump(down: boolean): void {
    if (down && !this.keys.jumpHeld) {
      this.keys.jumpPressed = true;
    }
    this.keys.jumpHeld = down;
  }

  public setTouchFight(down: boolean): void {
    if (down && !this.keys.fightHeld) {
      this.keys.fightPressed = true;
    }
    this.keys.fightHeld = down;
  }

  public setTouchInteract(down: boolean): void {
    const rising = down && !this.keys.interact;
    this.keys.interact = down;
    if (rising) {
      this.dispatchSyntheticKey('KeyE', 'e');
    }
  }

  public triggerTouchAdvanceDialogue(): void {
    this.dispatchSyntheticKey('KeyE', 'e');
  }

  private dispatchSyntheticKey(code: string, key: string): void {
    if (typeof window === 'undefined') return;
    this.dispatchingSyntheticKey = true;
    try {
      window.dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true }));
    } finally {
      this.dispatchingSyntheticKey = false;
    }
  }

  public triggerTouchSuper(): void {
    this.keys.aerialPressed = true;
  }

  public triggerTouchRide(): void {
    this.keys.ridePressed = true;
  }

  public triggerTouchWeapon(): void {
    if (this.hooks.onToggleWeaponWheel) {
      this.hooks.onToggleWeaponWheel();
    } else {
      const next: WeaponMode = this.hooks.getPlayerWeapon() === 'dual-swords' ? 'unarmed' : 'dual-swords';
      this.hooks.onEquipWeapon(next, true);
    }
  }

  private handleDirDown(side: 'left' | 'right', code: string): void {
    const st = this.dirInput[side];
    const wasDown = st.down;
    st.codes.add(code);
    if (!wasDown) {
      st.down = true;
      st.downAt = performance.now();
      st.facingAtDown = this.hooks.getPlayerFacing() || 1;
      if (this.hooks.isInstantSteerMode()) {
        st.heldMove = true;
        this.keys[side] = true;
      } else {
        st.heldMove = false;
      }
    }
  }

  private handleDirUp(side: 'left' | 'right', code: string): void {
    const st = this.dirInput[side];
    st.codes.delete(code);
    if (st.codes.size > 0) return;

    const heldMs = performance.now() - st.downAt;
    const shouldFlip =
      st.down &&
      !st.heldMove &&
      heldMs < HOLD_MOVE_MS &&
      !this.hooks.isInstantSteerMode() &&
      !this.hooks.isFlipBlocked();

    st.down = false;
    st.heldMove = false;
    this.keys[side] = false;

    if (shouldFlip) {
      this.keys.dodgeDir = side === 'left' ? -1 : 1;
      this.keys.dodgeFacing = st.facingAtDown;
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.dispatchingSyntheticKey) return;
    audioManager.unlock();
    const c = e.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(c)) {
      e.preventDefault();
    }
    if (e.repeat) return;

    if (c === 'KeyM') {
      this.hooks.onToggleMute();
      return;
    }

    if (c === 'KeyV') {
      this.hooks.onToggleGpuWater();
      return;
    }

    if (c === 'KeyH' && this.hooks.onToggleGuide) {
      this.hooks.onToggleGuide();
      return;
    }

    if (c === 'KeyA' || c === 'ArrowLeft') {
      this.handleDirDown('left', c);
    } else if (c === 'KeyD' || c === 'ArrowRight') {
      this.handleDirDown('right', c);
    } else if (c === 'ArrowDown' || c === 'KeyS') {
      this.keys.down = true;
    } else if (c === 'KeyE') {
      this.keys.interact = true;
    } else if (c === 'KeyF') {
      this.keys.fightHeld = true;
      this.keys.fightPressed = true;
    } else if (c === 'KeyG') {
      this.keys.aerialPressed = true;
    } else if (c === 'KeyR') {
      this.keys.ridePressed = true;
    } else if (c === 'KeyQ') {
      if (this.hooks.onToggleWeaponWheel) {
        this.hooks.onToggleWeaponWheel();
      } else {
        const next: WeaponMode = this.hooks.getPlayerWeapon() === 'dual-swords' ? 'unarmed' : 'dual-swords';
        this.hooks.onEquipWeapon(next, true);
      }
    } else if (c === 'Digit1') {
      this.hooks.onEquipWeapon('unarmed', true);
    } else if (c === 'Digit2') {
      this.hooks.onEquipWeapon('dual-swords', true);
    } else if (c === 'ShiftLeft' || c === 'ShiftRight') {
      this.keys.shift = true;
    } else if (c === 'ArrowUp' || c === 'KeyW' || c === 'Space' || c === 'Enter') {
      if (c === 'ArrowUp' || c === 'KeyW') this.keys.up = true;
      if (c !== 'Enter') this.keys.jumpHeld = true;
      this.keys.jumpPressed = true;
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    const c = e.code;
    if (c === 'KeyA' || c === 'ArrowLeft') {
      this.handleDirUp('left', c);
    } else if (c === 'KeyD' || c === 'ArrowRight') {
      this.handleDirUp('right', c);
    } else if (c === 'ArrowDown' || c === 'KeyS') {
      this.keys.down = false;
    } else if (c === 'KeyE') {
      this.keys.interact = false;
    } else if (c === 'KeyF') {
      this.keys.fightHeld = false;
    } else if (c === 'ShiftLeft' || c === 'ShiftRight') {
      this.keys.shift = false;
    } else if (c === 'ArrowUp' || c === 'KeyW' || c === 'Space') {
      if (c === 'ArrowUp' || c === 'KeyW') this.keys.up = false;
      this.keys.jumpHeld = false;
    }
  }

  private handleMouseDown(e: MouseEvent): void {
    audioManager.unlock();
    // Ignore browser-synthesized mouse events triggered right after touch taps on mobile
    if (performance.now() - this.lastTouchMs < 650) return;
    const target = e.target as HTMLElement | null;
    if (
      target?.closest &&
      (target.closest('#weapon-hud') ||
        target.closest('.journey-hud') ||
        target.closest('#sound-toggle-btn') ||
        target.closest('#gpu-water-toggle-btn') ||
        target.closest('#reunion-dialogue') ||
        target.closest('#pigeon-intro-dialogue') ||
        target.closest('#player-hud-root') ||
        target.closest('#p-fight-guide-overlay') ||
        target.closest('#p-weapon-wheel-overlay') ||
        target.closest('#mobile-touch-controls') ||
        target.closest('#mobile-dialogue-next-btn') ||
        target.closest('#mobile-rotate-overlay') ||
        target.closest('#p-fullscreen-btn') ||
        target.closest('#lf-fs-btn') ||
        target.closest('#boss-hints-wrap') ||
        target.closest('#boss-hints-modal') ||
        target.closest('#chapter1-finale-overlay') ||
        target.closest('#sprint-hint-pill') ||
        target.closest('#mission-fail-overlay'))
    ) {
      return;
    }
    if (e.button === 0) {
      this.keys.fightHeld = true;
      this.keys.fightPressed = true;
    } else if (e.button === 2) {
      this.keys.aerialPressed = true;
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    if (performance.now() - this.lastTouchMs < 650) return;
    if (e.button === 0) {
      this.keys.fightHeld = false;
    }
  }
}
