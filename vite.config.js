import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths also work when the dist folder is hosted in a subdirectory.
  base: '/motoran-pekanbaru/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2020'
  }
});
