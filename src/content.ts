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

/**
 * A photo of the Photo sphere. It needs two files with the same name: the full
 * one in public/media/photos/, and a small copy in public/media/photos/small/
 * (see docs/structure.md, "The Photo sphere").
 */
export interface Photo {
  /** File name without ".avif" */
  name: string;
  /** Size of the full photo, in px */
  width: number;
  height: number;
  /** What it shows, for screen readers */
  alt: string;
}

/** A folder in the Finder window. Its projects are files in src/projects/, without ".md". */
export interface ProjectFolder {
  /** Its link: "hardware" opens at /work#hardware */
  id: string;
  name: string;
  projects: string[];
}

export const photoFile = ({ name }: Photo) => `/media/photos/${name}.avif`;
export const smallPhotoFile = ({ name }: Photo) => `/media/photos/small/${name}.avif`;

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
        label: 'Photo: Inés Arámburo.',
        url: 'https://www.inesaramburo.com/',
      } satisfies Link,
    },
  },

  work: {
    /** The Instax stack, bottom photo first, from the small copies. Clicking it opens the Photo Page. */
    instax: [
      '/media/photos/small/DSCF1874.avif',
      '/media/photos/small/DSCF1881.avif',
      '/media/photos/small/DSCF2415.avif',
    ],
    photoTooltip: "I'm often moving about with a digital camera.🏃🏻‍♂️",
    mugTooltip: 'This website was fueled by ☕🍪☕🍪.',
    usbTooltip: 'Portfolio_v12_actually_final 💾.',
    /**
     * What the Finder window shows, in this order. Each project is written in
     * src/projects/ (see _how-to-write.md there); README.txt comes last.
     */
    projects: {
      name: 'Projects',
      folders: [
        { id: 'hardware', name: 'Hardware', projects: ['sol', 'el-borracho'] },
        { id: 'software', name: 'Software', projects: ['haiku', 'monets-gard-gen'] },
        { id: 'misc', name: 'Misc', projects: ['desk', 'leathercraft', 'ikebana'] },
        { id: 'music', name: 'Music', projects: ['too-tired', 'playlists'] },
      ] satisfies ProjectFolder[],
    },
    apc: {
      image: '/media/apc.svg',
      tooltip: "I specialize in VA models so, here's a simple one!🎛 The LED turns it on/off.",
    },
    tp7: {
      image: '/media/AP-7.svg',
      tooltip: 'I also make music as too tired😴. Press play to listen, or record this page!',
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

  photo: {
    /** In the order they are scrolled through. The first is in Focus on arrival. */
    photos: [
      {
        name: 'DSCF1714',
        width: 2144,
        height: 2859,
        alt: 'Clouds and golden trees mirrored in a lake',
      },
      {
        name: 'DSCF1874',
        width: 1913,
        height: 2550,
        alt: 'Curved wooden bridge over a canal in front of a brick building',
      },
      {
        name: 'DSCF1881',
        width: 1904,
        height: 2539,
        alt: 'Café terrace at night in red light',
      },
      {
        name: 'DSCF2415',
        width: 2159,
        height: 2880,
        alt: 'Coastline at sunset, seen from a hill',
      },
      {
        name: 'DSCF2489',
        width: 2447,
        height: 1834,
        alt: 'Person standing on a moor under a purple sky',
      },
      {
        name: 'DSCF2494',
        width: 2160,
        height: 2882,
        alt: 'Pink and purple sunset over a bay',
      },
      {
        name: 'DSCF2534',
        width: 3106,
        height: 1552,
        alt: 'Birds flying over the sea at sunset',
      },
      {
        name: 'DSCF2577',
        width: 1927,
        height: 2570,
        alt: 'Two dogs running through shallow water',
      },
      {
        name: 'DSCF2769',
        width: 1892,
        height: 3364,
        alt: 'Brick apartment building on a street corner in the sun',
      },
      {
        name: 'DSCF2785',
        width: 1915,
        height: 2553,
        alt: 'Airplane wing over snowy land at dusk',
      },
      {
        name: 'DSCF2872',
        width: 2030,
        height: 3045,
        alt: 'White tiled facade above a courtyard with snow',
      },
      {
        name: 'DSCF2884',
        width: 1877,
        height: 2502,
        alt: 'Sweeping wooden roof of a modern building against a blue sky',
      },
      {
        name: 'DSCF3007',
        width: 3241,
        height: 2160,
        alt: 'Steel bridge across a city street',
      },
      {
        name: 'DSCF3114',
        width: 1996,
        height: 3549,
        alt: 'Windmill against a cloudy sky',
      },
      {
        name: 'DSCF3127',
        width: 2086,
        height: 2782,
        alt: 'Red brick building with a tower in warm light',
      },
    ] satisfies Photo[],
  },
};
