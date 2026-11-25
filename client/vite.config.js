import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// One build, one self-contained index.html (+ two area CSVs). It runs the real engine in the browser,
// fetches live weather/AQI from public APIs, and falls back to saved snapshots where the network is blocked
// (e.g. inside a sandboxed preview). Server-only modules are swapped for small browser shims.
const SHIMS = { 'db.js': 'db.js', 'http.js': 'http.js', 'cache.js': 'cache.js', 'config.js': 'config.js', 'fx.js': 'fx.js', pdfkit: 'pdfkit.js' };
const shimPlugin = {
  name: 'glowcast-browser-shims',
  enforce: 'pre',
  resolveId(id, importer) {
    if (!importer || !importer.includes(`${path.sep}server${path.sep}`)) return null;
    const base = id === 'pdfkit' ? 'pdfkit' : path.basename(id);
    if (SHIMS[base] && (id === 'pdfkit' || id.startsWith('.'))) return path.resolve(__dirname, 'src/demo/shims', SHIMS[base]);
    return null;
  },
};

export default defineConfig({
  plugins: [shimPlugin, react(), tailwindcss(), viteSingleFile()],
  // engine files live in ../server; make sure they resolve shared packages from the client's install
  resolve: { alias: { zod: path.dirname(require.resolve('zod/package.json')) } },
  build: { outDir: 'dist', emptyOutDir: true },
  server: { port: 5173, fs: { allow: ['..'] } },
});
