/**
 * All the site's text and lists, kept apart from the components.
 * Edit this file to change what the site says; TypeScript checks that every
 * field is filled in and has the right shape.
 *
 * Filled in Page by Page as they are ported (see docs/structure.md, section 6).
 */

export interface Link {
  label: string;
  url: string;
}

export const content = {
  site: {
    footer: 'Hecho con amor © 2026',
  },

  contact: {
    links: [
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/aramburog/' },
      { label: 'Mail', url: 'mailto:hola@guillermo.works' },
      { label: 'Github', url: 'https://github.com/garamburor' },
    ] satisfies Link[],
  },
};
