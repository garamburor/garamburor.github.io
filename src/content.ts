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

export interface Job {
  title: string;
  company: string;
  companyUrl: string;
  dates: string;
  location: string;
}

/** A song for the TP-7: put the file in public/media/songs/ and its address in `url`. */
export interface Song {
  title: string;
  url: string;
}

export const content = {
  site: {
    footer: 'Hecho con amor © 2026',
  },

  about: {
    /** Step 1 */
    intro:
      "Thank you for visiting my website. I'm Guillermo, a DSP Engineer, specializing in audio. Currently based in Paris.",
    /** Step 2 */
    experience: {
      heading: 'EXPERIENCE',
      jobs: [
        {
          title: 'DSP Engineer',
          company: 'L-ACOUSTICS',
          companyUrl: 'https://www.l-acoustics.com/',
          dates: 'Dec 2023 - Present',
          location: 'Marcoussis, France',
        },
        {
          title: 'Internship - DSP',
          company: 'ARTURIA',
          companyUrl: 'https://www.arturia.com/',
          dates: 'Feb 2023 - Aug 2023',
          location: 'Grenoble, France',
        },
        {
          title: 'Internship - DSP',
          company: 'YAMAHA',
          companyUrl: 'https://www.yamaha.com/en/',
          dates: 'Jun 2022 - Sep 2022',
          location: 'Hamamatsu, Japan',
        },
      ] satisfies Job[],
      resume: { label: 'Resume', url: '/media/resume.pdf' } satisfies Link,
      linkedin: { label: 'LinkedIn', url: 'https://www.linkedin.com/in/aramburog/' } satisfies Link,
    },
    /** Step 3 */
    interests:
      "I enjoy the process of learning new things and there's always some new subject I want to take a stab at. For example, this website. Hopefully I'll share more projects in the near future.",
    /** Step 4 */
    portrait: {
      image: '/media/portrait.jpg',
      alt: 'Portrait',
      credit: {
        label: 'Photo by Inés Arámburo.',
        url: 'https://www.inesaramburo.com/',
      } satisfies Link,
    },
  },

  work: {
    /** The Instax stack, bottom photo first. Clicking it opens the Photo Page. */
    instax: [
      '/media/photos/DSCF1874.avif',
      '/media/photos/DSCF1881.avif',
      '/media/photos/DSCF2415.avif',
    ],
    photoTooltip: "I'm often moving about with a digital camera.🏃🏻‍♂️",
    mugTooltip: 'This website was fueled by ☕☕☕☕.',
    apc: {
      image: '/media/apc.svg',
      tooltip: "I specialize in VA models so, here's a simple one!🎛 The LED turns it on/off.",
    },
    tp7: {
      image: '/media/AP-7.svg',
      tooltip: 'I also make music as Too Tired.🥱 Press play to listen, or record this page!',
      /** In track order. Recordings made on the site come after these. */
      songs: [
        { title: 'Gökotta', url: '/media/songs/gokotta.mp3' },
        { title: 'Night Drive (feat. David Riaño)', url: '/media/songs/night-drive.mp3' },
        { title: 'Komorebi (木漏れ日)', url: '/media/songs/komorebi.mp3' },
        { title: 'Acere (feat. Mizu Asobi)', url: '/media/songs/acere.mp3' },
        { title: 'Querencia', url: '/media/songs/querencia.mp3' },
      ] satisfies Song[],
    },
  },

  contact: {
    links: [
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/aramburog/' },
      { label: 'Mail', url: 'mailto:hola@guillermo.works' },
      { label: 'Github', url: 'https://github.com/garamburor' },
    ] satisfies Link[],
  },
};
