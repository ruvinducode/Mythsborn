import 'bootstrap-icons/font/bootstrap-icons.css';
import '@ui/styles.css';
import '@ui/playerHud.css';
import '@ui/launchMenu.css';
import '@ui/mobileControls.css';
import '@systems/registerModules';
import { IS_PLAYER_MODE, applyRuntimeModeToDocument } from '@config/runtimeMode';
import { fullscreenManager } from '@core/FullscreenManager';
import { GameEngine } from '@core/GameEngine';
import { LaunchMenuFlow } from '@ui/LaunchMenuFlow';

function bootstrap(): void {
  applyRuntimeModeToDocument();
  fullscreenManager.mount();

  // Developer Mode: skip intro/menu videos and launch directly into Area 1!
  if (!IS_PLAYER_MODE) {
    const engine = new GameEngine();
    engine.start();
    return;
  }

  // Player Mode: Cinematic Start.mp4 -> Looping Main Menu -> Single Player (Resume / New Game -> initial story.mp4)
  const launchFlow = new LaunchMenuFlow({
    onStartNewGame: () => {
      const engine = new GameEngine();
      engine.start(null);
    },
    onResumeGame: (savedCheckpoint) => {
      const engine = new GameEngine();
      engine.start(savedCheckpoint);
    },
  });
  launchFlow.mount();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
