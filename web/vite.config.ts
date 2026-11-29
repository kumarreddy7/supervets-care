import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), ...(mode === 'demo' ? [viteSingleFile()] : [])],
  resolve: { alias: { '@svc/core': fileURLToPath(new URL('../core/src/index.ts', import.meta.url)) } },
  define: { __DEMO__: JSON.stringify(mode === 'demo' || process.env.VITE_DEMO === 'true') },
  build: { outDir: mode === 'demo' ? 'dist-demo' : 'dist', chunkSizeWarningLimit: 1500 },
  server: { port: 5173, proxy: { '/api': 'http://localhost:8080' }, fs: { allow: ['..'] } },
}));
