import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';

// PUBLIC_MAPLIBRE_CDN set (npm run build:preview): MapLibre is loaded from that CDN
// folder instead of being bundled, for previews hosted where only the site's own
// code is uploaded. Normal builds bundle it.
const cdn = process.env.PUBLIC_MAPLIBRE_CDN;

export default defineConfig({
  site: 'https://atlasofattempts.com',
  vite: cdn
    ? {
        resolve: {
          alias: [
            { find: /^maplibre-gl$/, replacement: `${cdn}maplibre-gl.mjs` },
            { find: /^maplibre-gl\/dist\/maplibre-gl\.css$/, replacement: fileURLToPath(new URL('./src/styles/empty.css', import.meta.url)) },
          ],
        },
        build: { rollupOptions: { external: [/^https:\/\//] } },
      }
    : {},
});
