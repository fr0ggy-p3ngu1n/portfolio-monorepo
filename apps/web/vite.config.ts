import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const BUILD_TIME = new Date().toISOString();

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [
    react(),
    tailwindcss(),
    // /version.json names this build, so open pages can tell a new deploy is
    // live (src/lib/updateCheck.ts)
    {
      name: 'version-file',
      apply: 'build',
      generateBundle() {
        if (!isSsrBuild) this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_TIME }) });
      },
    },
  ],
  // Build time for the homepage's live status card and the update check (the
  // commit comes from VITE_BUILD_SHA, set by the deploy workflow)
  define: { __BUILD_TIME__: JSON.stringify(BUILD_TIME) },
  build: {
    rollupOptions: {
      output: {
        // Split large vendor libs into separate cached chunks.
        // These rarely change, so browsers can reuse them across deploys.
        // (Client build only: the prerender's SSR build leaves dependencies external.)
        manualChunks: isSsrBuild ? undefined : {
          'vendor-react':  ['react', 'react-dom', 'react-router-dom'],
          'vendor-motion': ['framer-motion'],
        },
      },
    },
  },
  server: {
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
}));
