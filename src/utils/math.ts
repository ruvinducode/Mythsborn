import type { BlinkState } from '@/types/game';

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export function createBlink(): BlinkState {
  return {
    eyeScaleY: 1,
    phase: 'OPEN',
    timer: 2.2 + Math.random() * 2.5,
    duration: 0.11,
    pendingDouble: false,
    doublePause: 0,
  };
}

export function stepBlink(b: BlinkState, dt: number): void {
  if (b.doublePause > 0) {
    b.doublePause = Math.max(0, b.doublePause - dt);
    if (b.doublePause === 0) {
      b.phase = 'CLOSING';
      b.timer = 0;
    }
    return;
  }

  if (b.phase === 'OPEN') {
    b.timer -= dt;
    b.eyeScaleY = 1;
    if (b.timer <= 0) {
      b.phase = 'CLOSING';
      b.timer = 0;
      b.pendingDouble = Math.random() < 0.22;
    }
  } else if (b.phase === 'CLOSING') {
    b.timer += dt;
    const p = clamp(b.timer / b.duration, 0, 1);
    b.eyeScaleY = lerp(1, 0.05, p * p * (3 - 2 * p));
    if (p >= 1) {
      b.phase = 'OPENING';
      b.timer = 0;
    }
  } else {
    b.timer += dt;
    const p = clamp(b.timer / b.duration, 0, 1);
    b.eyeScaleY = lerp(0.05, 1, p * p * (3 - 2 * p));
    if (p >= 1) {
      b.eyeScaleY = 1;
      b.phase = 'OPEN';
      if (b.pendingDouble) {
        b.pendingDouble = false;
        b.doublePause = 0.13;
      } else {
        b.timer = 2.4 + Math.random() * 3.0;
      }
    }
  }
}
