/**
 * Runs after `vite build`.
 *
 * Vite produces a single dist/index.html. GitHub Pages only serves files that
 * exist, so a visitor opening www.guillermo.works/about directly would get a
 * 404. To avoid the old 404.html redirect trick, we copy index.html to one
 * file per Page (dist/about.html, ...). GitHub Pages serves /about from
 * about.html, keeping clean URLs with no trailing slash. We also write
 * dist/404.html, which GitHub Pages serves for any unknown URL with a real
 * 404 status.
 *
 * Each copy gets the right browser tab title so it is correct even before
 * React starts.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
// Node runs this TypeScript file directly (it only strips the type annotations).
import { pages, tabTitle } from '../src/pages.ts';

// fileURLToPath decodes the URL, so folders with spaces work ("Git Repositories").
const dist = fileURLToPath(new URL('../dist/', import.meta.url));

// Pages with their own URL (all but Not Found). Photo is not in the nav but still has a URL.
const routed = Object.values(pages).filter((page) => page.path);

const html = await readFile(join(dist, 'index.html'), 'utf8');
const withTitle = (id) => html.replace(/<title>.*<\/title>/, `<title>${tabTitle(id)}</title>`);

// "/" shows Work
await writeFile(join(dist, 'index.html'), withTitle('work'));

for (const page of routed) {
  await writeFile(join(dist, `${page.path.slice(1)}.html`), withTitle(page.id));
}

await writeFile(join(dist, '404.html'), withTitle('404'));

console.log(`Wrote HTML for /, ${routed.map((page) => page.path).join(', ')} and 404.html`);
