/** Turns a project's Markdown into the HTML of its page. */
import { Marked, type Token, type Tokens } from 'marked';

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** A photo as a tile of the grid: a button, as pressing it opens Preview. Its text is the caption. */
const tile = (src: string, caption: string) =>
  `<button type="button" data-photo aria-label="${escape(`Open photo ${caption}`.trim())}">` +
  `<img src="${escape(src)}" alt="" loading="lazy">` +
  (caption ? `<span>${escape(caption)}</span>` : '') +
  '</button>';

const isPhoto = (token: Token): token is Tokens.Image => token.type === 'image';
const isBlank = (token: Token) => token.type === 'br' || !token.raw.trim();

/** Splits a paragraph into its text and its photos: those in a row share a grid. */
function splitPhotos(tokens: Token[], text: (tokens: Token[]) => string): string {
  const parts: { photos: boolean; tokens: Token[] }[] = [];
  for (const token of tokens) {
    const last = parts.at(-1);
    if (isBlank(token) && (!last || last.photos)) continue;
    const photos = isPhoto(token);
    if (last?.photos === photos) last.tokens.push(token);
    else parts.push({ photos, tokens: [token] });
  }
  return parts
    .map(({ photos, tokens }) =>
      photos
        ? `<div data-gallery>${tokens
            .filter(isPhoto)
            .map((photo) => tile(photo.href, photo.text))
            .join('')}</div>`
        : text(tokens),
    )
    .join('');
}

const markdown = new Marked({
  renderer: {
    // Links to other sites open in a new tab
    link({ href, tokens }) {
      const elsewhere = /^https?:/.test(href) ? ' target="_blank" rel="noopener"' : '';
      return `<a href="${href}"${elsewhere}>${this.parser.parseInline(tokens)}</a>`;
    },
    paragraph({ tokens }) {
      return splitPhotos(tokens, (text) => `<p>${this.parser.parseInline(text)}</p>\n`);
    },
    // The text of a list's item
    text(token) {
      if (!('tokens' in token) || !token.tokens?.some(isPhoto)) return false;
      return splitPhotos(token.tokens, (text) => this.parser.parseInline(text));
    },
  },
});

/**
 * Embedded videos with a size in px keep its proportions at any width: a wide
 * one fills the page, a tall one doesn't.
 */
const fitVideos = (html: string) =>
  html.replace(/<iframe\b[^>]*>/g, (tag) => {
    const width = /\bwidth="(\d+)"/.exec(tag)?.[1];
    const height = /\bheight="(\d+)"/.exec(tag)?.[1];
    if (!width || !height || tag.includes('style=')) return tag;
    const limit = Number(height) > Number(width) ? `max-width: ${width}px; ` : '';
    return tag.replace(
      '<iframe',
      `<iframe style="${limit}height: auto; aspect-ratio: ${width} / ${height}"`,
    );
  });

export const articleHtml = (body: string): string =>
  fitVideos(markdown.parse(body, { async: false }))
    // Photos with only an empty line between them are one grid
    .replace(/<\/div>\s*<div data-gallery>/g, '');
