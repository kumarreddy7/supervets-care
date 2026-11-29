import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), ...(mode === 'demo' || mode === 'clinic' ? [viteSingleFile()] : [])],
  resolve: { alias: { '@svc/core': fileURLToPath(new URL('../core/src/index.ts', import.meta.url)) } },
  define: { __DEMO__: JSON.stringify(mode === 'demo' || mode === 'clinic' || process.env.VITE_DEMO === 'true'), __CLINIC__: JSON.stringify(mode === 'clinic') },
  build: { outDir: mode === 'demo' ? 'dist-demo' : mode === 'clinic' ? 'dist-clinic' : 'dist', chunkSizeWarningLimit: 1500 },
  server: { port: 5173, proxy: { '/api': 'http://localhost:8080' }, fs: { allow: ['..'] } },
}));
