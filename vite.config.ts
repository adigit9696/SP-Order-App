import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import legacy from '@vitejs/plugin-legacy';

export default defineConfig({
  plugins: [
    react(),
    legacy({
      targets: ['chrome >= 67', 'edge >= 79', 'firefox >= 68', 'safari >= 13'],
      modernTargets: 'chrome >= 79, edge >= 79, firefox >= 68, safari >= 13',
      modernPolyfills: true,
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'lucide-react'],
          'xlsx-vendor': ['xlsx'],
          'peerjs-vendor': ['peerjs'],
        },
      },
    },
  },
});
