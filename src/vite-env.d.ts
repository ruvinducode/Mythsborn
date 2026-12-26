/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GAME_MODE?: 'dev' | 'player';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
