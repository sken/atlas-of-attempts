// Builds a self-contained preview of the site in dist-preview/, for hosts that
// serve plain files under an unknown path (e.g. a claude.ai artifact):
//  - MapLibre comes from a CDN instead of the bundle (see astro.config.mjs)
//  - every root-relative link becomes relative, with index.html spelled out
// Run with `npm run build:preview`. The real site is still `npm run build`.
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, rmSync, statSync, mkdirSync, renameSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';

const OUT = 'dist-preview';
const CDN = 'https://cdn.jsdelivr.net/npm/maplibre-gl@6.21.0/dist/';

rmSync(OUT, { recursive: true, force: true });
execSync(`npx astro build --outDir ${OUT}`, { stdio: 'inherit', env: { ...process.env, PUBLIC_MAPLIBRE_CDN: CDN } });

const files = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));
// A site path like /muir/x/ or /_astro/a.css, relative to the root.
const page = (p) => (p === '' || p.endsWith('/') ? `${p}index.html` : p.startsWith('#') ? `index.html${p}` : p);

for (const file of files(OUT)) {
  if (file.endsWith('.html')) {
    const prefix = relative(dirname(file), OUT) ? `${relative(dirname(file), OUT)}/` : '';
    let html = readFileSync(file, 'utf8');
    html = html.replace(/(href|src)="\/([^"]*)"/g, (_, attr, p) => `${attr}="${prefix}${page(p)}"`);
    // Story links in the home page's JSON payload.
    html = html.replace(/"href":"\/([^"]*)"/g, (_, p) => `"href":"${prefix}${page(p)}"`);
    html = html.replace(
      '</head>',
      `<link rel="stylesheet" href="${CDN}maplibre-gl.css"><script>window.__ROOT=new URL(${JSON.stringify(prefix || './')},location.href).href</script></head>`,
    );
    if (file === join(OUT, 'index.html')) {
      // Search summary for the artifact gallery.
      html = html.replace(
        '</title>',
        '</title><meta name="claude:search" content="Preview of Atlas of Attempts, a website of animated explorer route maps. A spinning globe shows each expedition route coloured by outcome, with filters and a story list; each story replays the journey on a map with dates and turning points. Like an interactive historical atlas.">',
      );
    }
    writeFileSync(file, html);
  } else if (file.endsWith('.js')) {
    const js = readFileSync(file, 'utf8').replaceAll('`/basemap/', '`${window.__ROOT}basemap/').replaceAll('`/images/', '`${window.__ROOT}images/');
    writeFileSync(file, js);
  }
}
// Some hosts reserve names starting with "_": rename _astro/ and any _file.
const renames = [];
for (const f of files(OUT)) {
  const rel = relative(OUT, f);
  const fixed = rel.split('/').map((part) => (part.startsWith('_') ? `x${part}` : part)).join('/');
  if (fixed !== rel) renames.push([rel, fixed]);
}
for (const f of files(OUT)) {
  if (!/\.(html|js|css)$/.test(f)) continue;
  let text = readFileSync(f, 'utf8');
  for (const [from, to] of renames) text = text.replaceAll(from, to);
  // Paths inside _astro/ refer to siblings by bare file name.
  for (const [from, to] of renames) text = text.replaceAll(`/${from.split('/').pop()}`, `/${to.split('/').pop()}`);
  writeFileSync(f, text);
}
for (const [from, to] of renames) {
  mkdirSync(dirname(join(OUT, to)), { recursive: true });
  renameSync(join(OUT, from), join(OUT, to));
}
rmSync(join(OUT, '_astro'), { recursive: true, force: true });

// The bundled worker isn't used (it comes from the CDN): drop it.
for (const f of files(OUT)) if (/maplibre-gl-worker.*\.mjs$/.test(f)) rmSync(f);
console.log(`\nPreview in ${OUT}/`);
