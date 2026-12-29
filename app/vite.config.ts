import { defineConfig } from 'vite';
import { svelte, vitePreprocess } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  root: 'web',
  plugins: [svelte({ preprocess: vitePreprocess() })],
  build: { outDir: '../dist', emptyOutDir: true, assetsInlineLimit: 0 },
});
