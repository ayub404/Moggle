// Build a single self-contained facemetric.html from dist/ by inlining the
// bundled JS/CSS. The result runs from file:// (MediaPipe WASM/model fall
// back to CDN — see src/engine/landmarker.ts and src/vision/faceLandmarker.ts).
// Usage: npm run build && node scripts/make-standalone.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const distDir = join(root, 'dist');

let html = readFileSync(join(distDir, 'index.html'), 'utf8');

// Drop PWA bits that are meaningless (and 404) outside a served origin.
html = html.replace(/<link rel="manifest"[^>]*>/g, '');
html = html.replace(/<script id="vite-plugin-pwa:register-sw"[^>]*><\/script>/g, '');

const jsSrc = html.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/)?.[1];
const cssHref = html.match(/<link rel="stylesheet" crossorigin href="([^"]+)">/)?.[1];
if (!jsSrc || !cssHref) {
  throw new Error('Could not find bundled JS/CSS tags in dist/index.html — did `npm run build` succeed?');
}

const js = readFileSync(join(distDir, jsSrc), 'utf8').replaceAll('</script', '<\\/script');
const css = readFileSync(join(distDir, cssHref), 'utf8').replaceAll('</style', '<\\/style');

// Replacer FUNCTIONS are required: with a plain string replacement, `$&`/`$'`
// sequences in the minified JS would be treated as substitution patterns and
// corrupt the bundle.
html = html.replace(/<script type="module" crossorigin src="[^"]+"><\/script>/, () => `<script type="module">\n${js}\n</script>`);
html = html.replace(/<link rel="stylesheet" crossorigin href="[^"]+">/, () => `<style>\n${css}\n</style>`);

const out = join(root, 'facemetric.html');
writeFileSync(out, html);
console.log(`Wrote ${out} (${(html.length / 1024).toFixed(0)} KB, JS ${(js.length / 1024).toFixed(0)} KB inlined)`);
