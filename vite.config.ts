import { defineConfig } from 'vite';

// base './' so the build works from any static host path.
// Port 5174 so it can run next to the 2D Ultraguy (5173).
export default defineConfig({
  base: './',
  server: { port: 5174 },
  build: {
    chunkSizeWarningLimit: 1500,
    // Three.js in its own file: it rarely changes, so browsers keep it cached across updates.
    rollupOptions: { output: { manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined) } },
  },
});
