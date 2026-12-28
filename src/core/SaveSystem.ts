import { IS_PLAYER_MODE } from '@config/runtimeMode';
import { CHECKPOINT_KEY } from '@config/worldConfig';
import type { CheckpointData } from '@/types/game';
import type { PlayerController } from '@player/PlayerController';
import type { WorldSystems } from '@systems/createWorldSystems';

const PLAYER_SAVE_KEY = 'mythsborn_player_save_v1';
const PLAYER_COOKIE_NAME = 'mythsborn_has_save';

function setSaveCookie(hasSave: boolean): void {
  try {
    if (hasSave) {
      const maxAge = 60 * 60 * 24 * 365; // 1 year
      document.cookie = `${PLAYER_COOKIE_NAME}=1; path=/; max-age=${maxAge}; SameSite=Lax`;
    } else {
      document.cookie = `${PLAYER_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
    }
  } catch {
    // Ignore cookie restrictions
  }
}

export class SaveSystem {
  private cookieWritten = false;
  private lastSavedX = -9999;

  public clearSession(): void {
    try {
      sessionStorage.removeItem(CHECKPOINT_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }

  public hasPlayerSave(): boolean {
    try {
      const hasLocal = !!localStorage.getItem(PLAYER_SAVE_KEY);
      const hasCookie = document.cookie.split(';').some((c) => c.trim().startsWith(`${PLAYER_COOKIE_NAME}=1`));
      return hasLocal || hasCookie;
    } catch {
      return false;
    }
  }

  public loadPlayerProgress(): CheckpointData | null {
    try {
      const raw = localStorage.getItem(PLAYER_SAVE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as CheckpointData;
    } catch {
      return null;
    }
  }

  public clearPlayerSave(): void {
    try {
      this.cookieWritten = false;
      this.lastSavedX = -9999;
      localStorage.removeItem(PLAYER_SAVE_KEY);
      setSaveCookie(false);
    } catch {
      // Ignore storage restrictions
    }
  }

  public saveCheckpoint(
    player: PlayerController,
    systems: WorldSystems,
    force = false,
    overridePos?: { x: number; y: number },
  ): void {
    try {
      const rawX = overridePos ? overridePos.x : player.x;
      const rawY = overridePos ? overridePos.y : player.y;
      if (!Number.isFinite(rawX) || !Number.isFinite(rawY)) return;
      if (!force && !overridePos && Math.abs(rawX - this.lastSavedX) < 120 && this.cookieWritten) return;

      // Any save inside the ending section (Moonlit Watermill Cliff, Lantern Pier, River Voyage, or Finale)
      // normalizes cleanly to the Waterwheel Setup entrance (x = 28615, y = -784 - h) so reloading
      // always restarts cleanly at the Waterwheel setup with zero stuck/frozen state!
      const isEndingZone = rawX >= 28380 || !!(systems.riverVoyage && systems.riverVoyage.isActive());
      const saveX = isEndingZone ? 28615 : Math.round(rawX);
      const saveY = isEndingZone ? Math.round(-784 - player.h) : Math.round(rawY);
      this.lastSavedX = saveX;

      const { bandits, crimsonShinobi, shadowLieutenant, pagoda, bossFight } = systems;
      const data: CheckpointData = {
        x: saveX,
        y: saveY,
        hp: player.hp,
        maxHp: player.maxHp,
        energy: Math.round(player.energy || 0),
        weapon: player.weapon,
        facing: isEndingZone ? 1 : (player.facing || 1),
        progress: {
          banditsCleared: isEndingZone || !!(bandits && bandits.ambushTriggered && bandits.getAliveCount() === 0),
          shinobiCleared:
            isEndingZone ||
            !!(
              crimsonShinobi &&
              crimsonShinobi.ambushTriggered &&
              (typeof crimsonShinobi.getAliveCount === 'function'
                ? crimsonShinobi.getAliveCount() === 0
                : false)
            ),
          miniBossDefeated: isEndingZone || !!(shadowLieutenant && shadowLieutenant.phase === 'defeated'),
          pagodaBellRung: isEndingZone || !!(pagoda && pagoda.bell && pagoda.bell.rung),
          pagodaNinjasDead: pagoda && pagoda.archers ? pagoda.archers.map((a) => isEndingZone || !a.alive) : [],
          bossDefeated: isEndingZone || !!(bossFight && bossFight.defeated && bossFight.escapedToRiver),
        },
      };

      const serialized = JSON.stringify(data);
      sessionStorage.setItem(CHECKPOINT_KEY, serialized);

      // In Player Mode, persist to localStorage + cookie (write cookie once to avoid main-thread hitches)
      if (IS_PLAYER_MODE) {
        localStorage.setItem(PLAYER_SAVE_KEY, serialized);
        if (!this.cookieWritten) {
          setSaveCookie(true);
          this.cookieWritten = true;
        }
      }
    } catch {
      // Ignore storage quota or private-mode failures
    }
  }
}
