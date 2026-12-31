# guillermo.works

Source for [www.guillermo.works](https://www.guillermo.works), built with React, TypeScript and Vite.
Domain terms (Page, Step, Banner, Motif, Theme, …) are defined in [CONTEXT.md](CONTEXT.md),
and how the site is organised is described in [docs/structure.md](docs/structure.md).

## First-time setup

1. Install **Node.js** (the current LTS version, see `.nvmrc`) from [nodejs.org](https://nodejs.org).
   This also installs `npm`, the tool that downloads the libraries the site uses.
2. In a terminal, from this folder, run:

   ```sh
   npm install
   ```

   This reads `package.json` and downloads every library into `node_modules/`
   (never committed). The exact versions are locked in `package-lock.json`,
   so every computer, and GitHub, installs exactly the same thing.

## Everyday commands

| Command             | What it does                                                                                 |
| ------------------- | -------------------------------------------------------------------------------------------- |
| `npm run dev`       | Starts a local server with live reload. Open the `Local:` URL it prints.                     |
| `npm run build`     | Builds the real website into `dist/` (this is what gets published).                          |
| `npm run preview`   | Serves the `dist/` build locally, to check it exactly as it will be published.               |
| `npm run lint`      | ESLint: looks for likely mistakes in the code.                                               |
| `npm run format`    | Prettier: reformats all files consistently. `npm run format:check` only reports differences. |
| `npm test`          | Runs the automated tests (the Navigation state machine).                                     |
| `npm run typecheck` | TypeScript: checks the types without building.                                               |

Stop a running server with `Ctrl + C`.

## Checking on your iPhone

1. Connect your computer and iPhone to the **same Wi-Fi network**.
2. Run `npm run dev` (or `npm run build` then `npm run preview`).
3. The terminal prints two addresses. Open the `Network:` one (for example
   `http://192.168.1.23:5173`) in Safari on the iPhone.
4. On macOS, if a popup asks whether Node may accept incoming connections, click **Allow**.

To hear the **APC synth** on the iPhone, use `npm run dev:https` instead of
`npm run dev`. Browsers only allow its audio code on secure (`https://`) pages,
and the phone reaches your computer by a plain address, so this serves the site
with a self-signed certificate. Open the `Network:` address (now `https://…`),
and when Safari warns that the connection isn't private, tap **Show Details →
visit this website**. The Sequencer works over plain `npm run dev` too.

## Folder layout

```
index.html          Entry HTML page; loads src/main.tsx
src/                The website's code
  main.tsx          Starts React and loads global styles
  App.tsx           Sets up the router
  Shell.tsx         Connects the URL, the state machine and the screen
  pages.ts          The list of Pages (URL, Banner text)
  navigation/       State machine (+ its tests) and Preloader
  components/       Nav, Banner, Page area, CanvasSketch
  pages/            One component per Page, plus how each is loaded
  audio/            AudioWorklet code (the APC synth's oscillator)
  projects/         The projects in the USB key, one Markdown file each
  sketches/         Canvas sketches (Motif, …)
  styles/           Global CSS (Themes) and self-hosted fonts
public/             Files copied as-is into the build (media, CNAME)
scripts/            Small build helpers
.github/workflows/  GitHub Actions: CI checks on PRs, deploy on main
```

## How publishing works

GitHub Pages serves whatever the **Deploy to GitHub Pages** workflow builds from `main`.
On each push to `main`, GitHub runs `npm run build` and publishes `dist/`. This requires
Settings → Pages → Source to be set to **GitHub Actions** (done at the Cutover).

To roll back to the Legacy site, set the Source back to **Deploy from a branch** and revert
the merge commit on `main`.

## Seeing the state machine

`src/navigation/machine.ts` holds all the Navigation and Banner rules. To see it as a
diagram, open [stately.ai/viz](https://stately.ai/viz) and paste the file's contents.
