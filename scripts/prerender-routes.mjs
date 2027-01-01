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
 * React starts, and the tags that search engines and link previews read: they
 * rarely run the site's code, so these can't be added by React.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
// Node runs this TypeScript file directly (it only strips the type annotations).
import { pages, SITE_NAME, SITE_URL, tabTitle } from '../src/pages.ts';

// fileURLToPath decodes the URL, so folders with spaces work ("Git Repositories").
const dist = fileURLToPath(new URL('../dist/', import.meta.url));

// Pages with their own URL (all but Not Found). Photo is not in the nav but still has a URL.
const routed = Object.values(pages).filter((page) => page.path);

const html = await readFile(join(dist, 'index.html'), 'utf8');

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

/** The tags of a Page's <head>, its title included. */
function headOf(id) {
  const title = `<title>${tabTitle(id)}</title>`;
  const { path, description, preview } = pages[id];
  if (!path) return [title, '<meta name="robots" content="noindex" />'];
  const meta = (attribute, name, content) =>
    `<meta ${attribute}="${name}" content="${escape(content)}" />`;
  return [
    title,
    `<link rel="canonical" href="${SITE_URL}${path}" />`,
    meta('name', 'description', description),
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', SITE_NAME),
    meta('property', 'og:title', tabTitle(id)),
    meta('property', 'og:description', description),
    meta('property', 'og:url', SITE_URL + path),
    meta('property', 'og:image', `${SITE_URL}/media/preview/${preview.file}`),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('property', 'og:image:alt', preview.alt),
    meta('name', 'twitter:card', 'summary_large_image'),
  ];
}

const withHead = (id) => html.replace(/<title>.*<\/title>/, () => headOf(id).join('\n    '));

// "/" shows Work
await writeFile(join(dist, 'index.html'), withHead('work'));

for (const page of routed) {
  await writeFile(join(dist, `${page.path.slice(1)}.html`), withHead(page.id));
}

await writeFile(join(dist, '404.html'), withHead('404'));

console.log(`Wrote HTML for /, ${routed.map((page) => page.path).join(', ')} and 404.html`);
