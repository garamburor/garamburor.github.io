/**
 * The Preloader (docs/structure.md, section 4c).
 *
 * - `request(page)` loads a Page now and reports it Ready through `onReady`.
 * - `preloadRest()` loads every other Page in the background, one at a time,
 *   when the browser is idle, so it never slows down the Page being viewed.
 *
 * Each Page is only ever loaded once; asking again returns the same work.
 */
import { pages, type PageId } from '../pages';
import { arrivalMedia, laterMedia, pageLoaders } from '../pages/registry';

function loadFile(url: string, lowPriority: boolean): Promise<void> {
  if (/\.(avif|jpe?g|png|webp|gif)$/i.test(url)) {
    const img = new Image();
    if (lowPriority) img.fetchPriority = 'low';
    img.src = url;
    // decode() waits until the image is ready to draw, so it appears without a flash.
    return img.decode();
  }
  // SVG and other files: fetch once so the browser cache has them.
  return fetch(url, { priority: lowPriority ? 'low' : 'auto' }).then(() => undefined);
}

/** Run `task` when the browser has nothing better to do (Safari has no requestIdleCallback). */
function whenIdle(task: () => void) {
  if ('requestIdleCallback' in window) window.requestIdleCallback(task, { timeout: 2000 });
  else setTimeout(task, 200);
}

export class Preloader {
  private loads = new Map<PageId, Promise<void>>();
  private backgroundStarted = false;

  constructor(private onReady: (page: PageId) => void) {}

  request(page: PageId, lowPriority = false): Promise<void> {
    const existing = this.loads.get(page);
    if (existing) return existing;

    const load = (async () => {
      await pageLoaders[page]();
      // A missing image must not block the site: failures count as "done".
      await Promise.allSettled(arrivalMedia[page].map((url) => loadFile(url, lowPriority)));
      this.onReady(page);
      // Media needed later (e.g. the Portrait) loads after the Page is Ready.
      void Promise.allSettled(laterMedia[page].map((url) => loadFile(url, true)));
    })();

    // If the code itself fails to download (offline), forget it so a later request retries.
    load.catch(() => this.loads.delete(page));
    this.loads.set(page, load);
    return load;
  }

  preloadRest() {
    if (this.backgroundStarted) return;
    this.backgroundStarted = true;

    const queue = (Object.keys(pages) as PageId[]).filter((page) => !this.loads.has(page));
    const next = () => {
      const page = queue.shift();
      if (!page) return;
      whenIdle(() => {
        this.request(page, true)
          .catch(() => undefined)
          .finally(next);
      });
    };
    next();
  }
}
