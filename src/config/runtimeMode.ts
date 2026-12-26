export type GameRuntimeMode = 'dev' | 'player';

function resolveGameMode(): GameRuntimeMode {
  // Allow optional URL override (?mode=player or ?mode=dev) for rapid side-by-side testing
  try {
    const params = new URLSearchParams(window.location.search);
    const paramMode = params.get('mode');
    if (paramMode === 'player' || paramMode === 'dev') {
      return paramMode;
    }
  } catch {
    // Ignore URL parsing edge cases
  }

  const envMode = import.meta.env.VITE_GAME_MODE;
  if (envMode === 'player') return 'player';
  if (envMode === 'dev') return 'dev';

  // Production builds default to real Player Mode; `vite` dev defaults to Developer Mode
  return import.meta.env.PROD ? 'player' : 'dev';
}

export const GAME_MODE: GameRuntimeMode = resolveGameMode();
export const IS_PLAYER_MODE = GAME_MODE === 'player';
export const IS_DEV_MODE = GAME_MODE === 'dev';

export function applyRuntimeModeToDocument(): void {
  document.body.dataset.gameMode = GAME_MODE;
}
