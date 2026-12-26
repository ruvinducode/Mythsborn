import { defineConfig } from 'vite';
import path from 'node:path';

export default defineConfig({
  base: './',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@config': path.resolve(__dirname, 'src/config'),
      '@core': path.resolve(__dirname, 'src/core'),
      '@graphics': path.resolve(__dirname, 'src/graphics'),
      '@player': path.resolve(__dirname, 'src/player'),
      '@world': path.resolve(__dirname, 'src/world'),
      '@enemies': path.resolve(__dirname, 'src/enemies'),
      '@story': path.resolve(__dirname, 'src/story'),
      '@systems': path.resolve(__dirname, 'src/systems'),
      '@ui': path.resolve(__dirname, 'src/ui'),
      '@utils': path.resolve(__dirname, 'src/utils'),
    },
  },
  server: {
    port: 5173,
    open: false,
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    chunkSizeWarningLimit: 5000,
  },
});
