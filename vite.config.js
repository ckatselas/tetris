import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' makes the build work from any GitHub Pages sub-path
// (e.g. https://ckatselas.github.io/tetris/).
export default defineConfig({
  plugins: [react()],
  base: './',
});
