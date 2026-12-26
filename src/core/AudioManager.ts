import type { SakuraSoundSystemInstance } from '@/types/globals';

/**
 * Typed facade over the Web Audio / voice sound engine.
 * Keeps `window.sakuraAudio` compatibility for legacy enemy/world modules
 * while giving all TypeScript modules strict typed access.
 */
export class AudioManager {
  public get instance(): SakuraSoundSystemInstance | null {
    return window.sakuraAudio ?? null;
  }

  public unlock(): void {
    this.instance?.unlock();
  }

  public toggleMute(): boolean {
    return this.instance ? this.instance.toggleMute() : false;
  }

  public isMuted(): boolean {
    return this.instance ? this.instance.isMuted() : false;
  }

  public setCutsceneDucking(ducked: boolean): void {
    this.instance?.setCutsceneDucking?.(ducked);
  }

  public playJump(): void {
    this.instance?.playJump();
  }

  public playLand(surface: string, velocityY: number): void {
    this.instance?.playLand(surface, velocityY);
  }

  public playWaterPlunge(intensity = 1.0): void {
    this.instance?.playWaterPlunge?.(intensity);
  }

  public playOarRow(power = 1.0): void {
    this.instance?.playOarRow?.(power);
  }

  public playFootstep(surface: string, running: boolean, crouching = false): void {
    this.instance?.playFootstep(surface, running, crouching);
  }

  public playPlayerHurt(heavy = false): void {
    this.instance?.playPlayerHurt(heavy);
  }

  public playAreaDiscovery(): void {
    this.instance?.playAreaDiscovery();
  }

  public playWeaponSwitch(hasSwords: boolean): void {
    this.instance?.playWeaponSwitch(hasSwords);
  }

  public playUiClick(secondary = false): void {
    this.instance?.playUiClick(secondary);
  }

  public updateAmbience(dt: number, x: number, y: number, time: number, inBattle: boolean): void {
    this.instance?.updateAmbience(dt, x, y, time, inBattle);
  }
}

export const audioManager = new AudioManager();
