import { describe, expect, it } from 'vitest';
import { articleHtml } from './articleHtml';

const count = (html: string, part: string) => html.split(part).length - 1;

describe('project page', () => {
  it('puts photos in a row in one grid, apart from the text above them', () => {
    const html = articleHtml('Some *text*.\n![One](/a.jpg)\n![](/b.jpg)\n\n![Three](/c.jpg)');
    expect(html).toContain('<p>Some <em>text</em>.');
    expect(count(html, 'data-gallery')).toBe(1);
    expect(count(html, 'data-photo')).toBe(3);
    expect(count(html, '<span>')).toBe(2); // no caption, no line for it
  });

  it('starts another grid after text', () => {
    expect(count(articleHtml('![](/a.jpg)\n\nLater:\n![](/b.jpg)'), 'data-gallery')).toBe(2);
  });

  it('has grids in lists too', () => {
    const html = articleHtml('- Wallet\n  ![](/a.jpg)\n  ![](/b.jpg)\n- Belt & co');
    expect(html).toMatch(/<li>Wallet\s*<div data-gallery>/);
    expect(count(html, 'data-photo')).toBe(2);
    expect(html).toContain('<li>Belt &amp; co</li>');
  });

  it('escapes captions', () => {
    expect(articleHtml('![A "big" <b>](/a.jpg)')).toContain(
      '<span>A &quot;big&quot; &lt;b></span>',
    );
  });

  it('keeps the proportions of videos, and leaves other players alone', () => {
    expect(articleHtml('<iframe width="560" height="315" src="x"></iframe>')).toContain(
      'style="height: auto; aspect-ratio: 560 / 315"',
    );
    expect(articleHtml('<iframe\n width="315"\n height="560"\n src="x"></iframe>')).toContain(
      'max-width: 315px',
    );
    const player = '<iframe style="border: 0" width="100%" height="152" src="x"></iframe>';
    expect(articleHtml(player)).toContain(player);
  });
});
