# Site structure

How the website is organised and how it behaves. This is the reference for every
porting stage; terms are defined in [CONTEXT.md](../CONTEXT.md).

Status: **confirmed** (18 Dec 2026).

## 1. Pages

| Page      | URL(s)                       | In nav | Theme     | Banner text | How you get there              |
| --------- | ---------------------------- | ------ | --------- | ----------- | ------------------------------ |
| Work      | `/work` (`/` rewrites to it) | yes    | `work`    | WORK        | nav, first visit               |
| About     | `/about`                     | yes    | `about`   | ABOUT       | nav                            |
| Contact   | `/contact`                   | yes    | `contact` | CONTACT     | nav                            |
| Photo     | `/photo`                     | no     | `photo`   | PHOTO       | clicking the photos on Work    |
| Not Found | any other URL                | no     | `404`     | 4O4         | typing or following a bad link |

- The Banner splits its text at the first "O" and draws the Motif in its place
  (WORK becomes W·RK, 4O4 becomes 4·4).
- The nav always shows WORK, ABOUT, CONTACT. The link of the displayed Page is
  blurred and not clickable; on Photo and Not Found no link is blurred.
- The browser tab title is `<BANNER TEXT> - Guillermo A. R.` (Not Found: `404 - …`).
- Each Page has a description and a preview image for search engines and for links shared in
  chats, in `pages.ts`; the build writes them into its HTML (`prerender-routes.mjs`). Work, About and
  Contact share the picture of Work's desk, Photo has its own (`public/media/preview/`, 1200 × 630 px).
  Everything in the Finder window shares Work's. Not Found has none, and asks not to be indexed.
- Back and Forward move between Pages exactly like nav clicks. Steps have no URL.
- Scrolling goes through Work, About's four Steps and Contact, in that order and back. It plays
  the Exits and Enters itself, back and forth (section 5, "The scroll track"). The address changes
  once it rests on another Page. Photo and Not Found are not on the way.
- Everything in the Finder window has a link: Work's URL with its id (`/work#sol`). It is not
  a Page: following one is no Navigation.
- Opening `/` replaces the address with `/work` without adding a history entry.

## 2. Screen layout

```
┌──────────────────────────────────────────────┐
│                           WORK ABOUT CONTACT │  Nav (fixed layer, top right)
│                                              │
│                  W  ◎  RK                    │  Banner with the Motif (fixed layer)
│                                              │
│   ┌──────────────────────────────────────┐   │
│   │        Displayed Page                │   │  Page area (full screen, under the
│   │   (never scrolls by itself)          │   │  fixed layer)
│   └──────────────────────────────────────┘   │
└──────────────────────────────────────────────┘
```

The Nav and Banner live in a fixed layer. Nothing on the site is scrolled by the
browser, except inside the Finder window: a wheel, a trackpad, a finger or the
keys move a position along the scroll track (section 5), and everything on
screen is drawn from that position. About's Steps lie on top of each other and
take turns.

## 3. Component tree

```
App
└─ Router (React Router, BrowserRouter)
   └─ Shell                      reads the URL, owns the state machine and the Scroller
      ├─ Nav                     WORK / ABOUT / CONTACT links, hover → Preview
      ├─ Banner                  split text + Motif
      │  └─ CanvasSketch(motif)
      └─ PageArea                shows the displayed Page, runs its Exit/Enter
         ├─ WorkPage             siblings, layered:
         │  ├─ Sequencer         CanvasSketch(sequencer): grid filling the Page; silent
         │  │                    until a square or the mug is pressed, which starts
         │  │                    the audio
         │  ├─ Finder            the Finder window, while open; outside the Page's element
         │  │  └─ FinderWindow   FolderView or DocumentView, ContextMenu, InfoPanel, PreviewWindow
         │  ├─ Columns           row 2: plain blocks in landscape, an endless sideways
         │  │  │                 row in portrait, with chevrons
         │  │  ├─ UsbKey         SVG button + tooltip, click → Finder window
         │  │  ├─ InstaxStack    3 photos + tooltip, click → Photo
         │  │  └─ Tp7            SVG recorder: plays songs, records the Page
         │  ├─ ApcSynth          SVG knobs + LED + tooltip, AudioWorklet
         │  └─ CoffeeMug         SVG + tooltip, cut off by the top left corner;
         │                       click → random sequence
         ├─ AboutPage
         │  └─ stage             the Steps, on top of each other
         │     ├─ Step 1  TextStep      intro paragraph
         │     ├─ Step 2  ExperienceStep jobs table + Resume / LinkedIn
         │     ├─ Step 3  TextStep      second paragraph
         │     ├─ Step 4  PortraitStep  text laid out over the photo, moves while it shows
         │     └─ ScrollCue             chevron; click → next Step
         ├─ ContactPage          LinkedIn / Mail / GitHub links + footer
         ├─ PhotoPage
         │  └─ PhotoSphere       15 small photos, moved with CSS transforms
         │     └─ PhotoViewer    the clicked photo, at 85% of the window
         └─ NotFoundPage         empty; the Banner carries "4O4"
```

Shared pieces:

- **`pages.ts`**: the single list of Pages (id, URL, Banner text, in nav or not,
  Theme). Nav, router, build script and state machine all read from it.
- **`content.ts`**: all text and lists (see section 6).
- **`CanvasSketch`**: one component that starts a sketch on a canvas when it
  appears and stops it (loops, timers, listeners) when it disappears. The
  sketches use the browser's Canvas 2D API; `sketches/canvas.ts` sizes the
  canvas for the screen and runs the draw loop. This replaces the
  four hand-written lifecycles and the leaked listeners.

## 4. The state machine

One XState machine with two regions that run side by side. You'll be able to see
it as a live diagram in Stately's visualiser.

### 4a. Navigation region

```mermaid
stateDiagram-v2
    [*] --> Showing
    Showing --> Exiting: NAVIGATE(to ≠ displayed) / start Exit, request target
    Showing --> Scrolling: SCROLL(part of the way)
    Scrolling --> Scrolling: SCROLL(other Page) / swap
    Scrolling --> Showing: SCROLL(whole)
    Scrolling --> Exiting: NAVIGATE(to ≠ displayed)
    Scrolling --> Entering: NAVIGATE(displayed)
    Exiting --> Exiting: NAVIGATE / remember latest target, request it
    Exiting --> Entering: EXIT_DONE [target Ready] / swap
    Exiting --> Waiting: EXIT_DONE [target not Ready] / swap Theme only
    Waiting --> Waiting: NAVIGATE / new target, switch Theme, restart 3 s
    Waiting --> Entering: READY(target) or after 3 s / mount Page
    Entering --> Entering: NAVIGATE / remember latest target, request it
    Entering --> Exiting: ENTER_DONE [target ≠ displayed]
    Entering --> Showing: ENTER_DONE [target = displayed]
```

- **Context**: `displayed` (the Page on screen), `previous` (the Page it was reached
  from) and `target` (the latest Page requested).
- **NAVIGATE** is sent whenever the URL changes: nav click, photo click on Work,
  Back/Forward. The URL leads, the machine follows. The Exit starts on the
  click itself; there is no delay (the Legacy 250 ms debounce is dropped). The
  "remember latest target" rule handles rapid clicks.
- **SCROLL** is the other way round: the Scroller has moved, and the machine and then the URL follow.
  The Pages are swapped where they meet on the track, which is when nothing of either shows. In
  Scrolling the Page draws as much of itself as the Scroller says. A click takes over from there with the
  timed Exit or Enter. If the next Page isn't Ready where they meet, it is opened as by a click.
- **EXIT_DONE / ENTER_DONE** are sent by PageArea when the Exit or Enter
  animation finishes. A Page with no animation sends them immediately.
- **READY(page)** is sent by the Preloader (section 4c) when a Page is Ready.
- **At the swap** the old Page unmounts and the Theme, blurred nav link and tab
  title change together. If the target is Ready the new Page mounts and Enters
  straight away; otherwise the Page area stays empty in the new Theme until
  the target is Ready, or for at most 3 s, then the Page Enters anyway (any
  image still missing appears when it arrives).
- Leaving Work unmounts the Sequencer, APC synth and TP-7 and closes the audio
  they share. Recordings stay in memory until the site is closed.
- About always mounts fresh, on Step 1, or on the Step the scroll is at.
- The Banner and Nav text colour changes over as long as the Enter it goes with,
  or the Exit when leaving Work or Photo (`transitionTimes.ts`). Arriving by URL sets
  it at once. While scrolling, the colours are mixed by how far along it is.

### 4c. Preloader

Not a state machine region; a small helper the machine talks to.

A Page is **Ready** when its code and everything it shows on arrival are
loaded:

| Page      | Ready when loaded                                               |
| --------- | --------------------------------------------------------------- |
| Work      | code, Instax stack photos (3), APC synth and TP-7 SVGs          |
| About     | code (Step 1 is text); the Portrait image loads while scrolling |
| Contact   | code                                                            |
| Photo     | code, the Photo sphere's 15 small photos                        |
| Not Found | code                                                            |

Loading order:

1. The Page from the URL loads first.
2. After that Page has finished its Enter, every other Page is Preloaded in the
   background at low priority (about 1 MB in total, including the Portrait
   image and the small photos). The full photos (about 2 MB) are **not**
   Preloaded: each loads when it is opened.
3. Hovering a nav link or the Instax stack (devices with a real pointer), or a
   click/tap, moves that Page to the front of the queue.

### 4b. Banner region

The Banner shows a **wanted text**: the Preview if a nav link is hovered on a
device with a real pointer, otherwise the target Page's Banner text. The target changes the moment
NAVIGATE arrives. A Navigation Conceals the Banner at the click, alongside the
Exit, even if hovering had already opened it on the new Page's name, and it only
Reveals once the new Page has finished its Enter (the Navigation region is back
in Showing). The same goes for arriving by URL: it starts closed. Hovering while
no Navigation is under way doesn't wait for any Page. The Banner region never
blocks the Navigation region.

While scrolling between two Pages, the scroll closes and opens the Banner too: it is
closed while less than 40% of its Page shows, and its word changes where the Pages meet.

```mermaid
stateDiagram-v2
    [*] --> Concealing
    Revealed --> Scrolled: the Page is Scrolling
    Scrolled --> Revealed: the Page is Showing
    Scrolled --> Concealing: NAVIGATE
    Revealed --> Concealing: NAVIGATE / Conceal at once
    Revealed --> Waiting: wanted text changed
    Waiting --> Waiting: wanted text changed (restart 410 ms)
    Waiting --> Concealing: after 410 ms, or NAVIGATE / Conceal: shrink both halves to 0
    Concealing --> Concealing: wanted text changed (restart 410 ms)
    Concealing --> Concealed: after 410 ms
    Concealed --> Revealed: [Page is Showing] / set new text, Reveal: grow halves back
```

- These timings (410 ms waits, 400 ms width animation) are the Legacy site's,
  kept identical.
- If the wanted text changes back to what is already shown while Waiting, the
  Banner returns to Revealed without Concealing.
- On touch screens there is no Preview; hover events are ignored unless the
  device reports `(hover: hover)`.

## 5. Exit and Enter per Page

These are the timed ones, played by a click, Back or an address. Scrolling plays the same movements
by itself, as far as it has gone.

| Page      | Exit                                                                                                                                                                                                                                                                                                    | Enter                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Work      | Enter in reverse, about 1.5 s. The background switches to the next Page's at the click, hidden under the canvas until the squares vanish and reveal it                                                                                                                                                  | squares fill the Sequencer's cells in a random order (palette colours in turn), each switching to green at once 200 ms later, while the grid draws from the top right corner, and the margin beyond the grid is covered the same way by squares the window cuts off; then the Instax stack slides in from the left, the USB key from the top, the TP-7 from the right, the APC synth from the bottom, and the Coffee mug from the top left corner, each slowing down and turning 25° (the USB key 150°) into its place (about 1.6 s). The background switches only when it ends (on a first visit it starts as About's); the Banner and Nav text colour starts changing at the click, going into or out of Work. Instant with reduced motion |
| About     | visible Step and Scroll cue fade out, 300 ms                                                                                                                                                                                                                                                            | Step 1 text and Scroll cue fade in, 440 ms linear                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Contact   | content fades out, 300 ms                                                                                                                                                                                                                                                                               | content fades in, 440 ms linear, text scrambling                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Photo     | every photo turns into its Photo square, then flies to its cell of the Sequencer's grid (1.3 s). To Work, its Enter takes over there; to any other Page, squares fill the window as in Work's Enter, without the grid lines, and settle to that Page's background (0.85 s). Instant with reduced motion | the Photo squares fly from the grid to the sphere (1 s) and those around Focus turn into photos. From Work they are there from the start; by URL or from any other Page they fade in on the grid first (0.75 s). Instant with reduced motion                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Not Found | none                                                                                                                                                                                                                                                                                                    | none                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

### The scroll track

Six stops in a row, with a leg between each two (`navigation/scrollTrack.ts`): Work, Steps 1 to 4, Contact.
Everything on screen is a function of the position on it, so scrolling back undoes exactly what
scrolling did, and stopping stops it.

| Leg               | Scroll, in screen heights | By itself | The stop it leaves is gone by | The next one appears from |
| ----------------- | ------------------------- | --------- | ----------------------------- | ------------------------- |
| Work to Step 1    | 1.5                       | 1.7 s     | 72%                           | 72%                       |
| Step 1 to Step 2  | 0.9                       | 1.1 s     | 36%                           | 42%                       |
| Step 2 to Step 3  | 0.9                       | 1.1 s     | 58%                           | 64%                       |
| Step 3 to Step 4  | 0.8                       | 0.9 s     | 46%                           | 54%                       |
| Step 4 to Contact | 0.9                       | 1 s       | 50%                           | 50%                       |

The distances are ×0.7 in portrait. "By itself" is without the soft start and landing, which add about half a second.

- **Rest**: one gesture never goes past the next stop (`navigation/scroller.ts`). What is left of a
  swipe is ignored there, and a mouse wheel that keeps turning rests for 0.7 s. A second swipe counts.
- **Letting go** on the way (`navigation/useScrollTrack.ts`): a trackpad goes on to the stop it was
  heading for, or back if it had moved less than 40 px. A finger goes on from 30% of the
  way or with a flick, and back otherwise.
- **Mouse wheel**: one notch plays the whole leg at its pace; turning it on makes that faster,
  turning it back goes back.
- The hardest swipe plays a leg at most three times as fast as its pace.
- **Off** while the Finder window is open, while zoomed in, and for a finger on the APC synth or the TP-7.
- **Work**: the elements slide out in the first 45% of its Exit, then the squares clear the grid. Sound goes on
  until the Page is gone, except that the TP-7 stops once the elements are.
- **Steps 1, 3 and 4** fade, and their text scrambles as it comes and as it goes.
- **Step 2** (`about/stepMotion.ts`): rows rise, fade in and draw their top line, staggered. On the Conceal the
  lines first shrink from right to left, top line first, then the rows rise and fade, top row first.

About's details:

- A Step ignores clicks, hovers and Tab until half of it shows.
- Every piece of text (Steps 1 and 3, each table row) scrambles as it comes
  into view. On the timed Page Enter that is
  four 55 ms rounds of random letters of the same case, then the real letters
  settle in from left to right over four more (440 ms in all, as long as the
  Enter fade). Scrolling plays the same rounds as far as it has gone. The random letters are drawn over the
  real text, which keeps its layout, so nothing changes size. Skipped with
  reduced motion.
- Contact's links and footer play the same scramble, each on its own, during
  the Page Enter. Hovering a link (not touching it) mixes up the order of
  its own letters three times, 90 ms each, then puts them back, while its
  underline redraws from left to right and it grows by 5%; leaving the link puts
  the letters back at once. Skipped with reduced motion.
- The Portrait is real text, one element per character in 40 rows, sharing one
  box with the photo that shows on hover. The box is 60% of the window's height,
  or less if that would be wider than the window. CSS sizes the grid and the
  font from the box, so they resize with it. The characters change 5 times a second.
  The text can be selected and copied: the photo hides while pressing and while text is selected.
- The photo's credit, a link in the bottom left corner (Contact's footer mirrored,
  text blue at 60%), scrambles and fades in with the Portrait and fades out with it.
  Hovering it plays the same effect as Contact's links, without the underline.
- The Scroll cue (text blue at 70%, bobbing 6 px every 2 s) fades out with the
  Portrait's Reveal and back in with its Conceal. A click goes on to the next Step at the track's pace.

### Sizes

Two screens are the reference for how the site looks: a 14" MacBook Pro in
fullscreen (1512 × 860) for landscape and a Pixel 9 Pro (427 × 876) for portrait.
Every other window shows the same composition, scaled.

- Text and widths (except the Banner in portrait, larger on tablets) are measured in `--u` (`global.css`), which is 1% of the
  window's width, or less in a window wider than the reference, so that they
  always fit its height too. Use it instead of `dvw`.
- Positions down the screen are shares of the window's height (`dvh`).
- The nav is never smaller than 14 px, the Pixel's size. The tooltips' text is
  never smaller than 13 px in portrait and 12 px in landscape.
- About's four Steps all start 33% down the screen. Steps 1 and 3 share one area,
  in landscape as wide as the table. The Scroll cue has the bottom of the screen to itself.

### Sizes on Work

The elements are drawn to one scale, from their real sizes. `--mm` in
`Work.module.css` is that scale (one millimetre), set from the window's size
once for landscape and once for portrait; change it to make everything larger
or smaller together.

| Element      | Real size                                 | Tilt           |
| ------------ | ----------------------------------------- | -------------- |
| Instax stack | Instax Mini: 54 × 86 mm, image 46 × 62 mm | 4°, -15°, -13° |
| USB key      | 45 × 18 mm, plug included                 | -12°           |
| TP-7         | 68 × 96 mm, without the plug and rocker   | 4°             |
| APC synth    | half-size breadboard: 82.6 × 55 mm        | -3°            |
| Coffee mug   | 80 mm wide, with a 28 mm handle           | -9°            |

The elements are centred in their grid blocks and may be larger than them, except
the Coffee mug: the window's top left corner cuts it off. It never touches the
Banner or the Nav, and its tooltip shows over the coffee for the same reason. While the
Sequencer runs the mug slides out of the corner, where the stop square is, and it
slides back once the Sequencer stops, but not during the Exit. Clicking the mug
starts the Sequencer with a random sequence (`randomSequence.ts`): 5 single notes in
landscape and 3 in portrait, on half beats, within 8 rows of the middle one and only on
squares that no element covers. The
knobs and the volume read their device's tilt from the CSS (`tilt.ts`), so
they follow the pointer at any tilt.

They slide in turned 25° and turn back on the way: the Instax stack clockwise, the
other three counterclockwise (and the USB key 150°, clockwise), which keeps them clear of each other at every window
size (`TURN` in `WorkPage.tsx`). The Exit is the same path backwards.

While the mouse is over one of the five, it is 5% larger. Not on touch screens,
nor with reduced motion.

In portrait, row 2 is an endless row of three: the USB key, which shows first, the
Instax stack and the TP-7.

### Keyboard

The same keys mean the same thing everywhere (`navigation/useItemKeys.ts`):

| Key           | What it does                                                                          |
| ------------- | ------------------------------------------------------------------------------------- |
| Up / Down     | the same as scrolling: the previous or next Page, Step or photo (also Page Up / Down) |
| Left / Right  | the previous or next item: Work's elements, the links of About and Contact, photos    |
| Tab           | also goes through the items, and the Nav                                              |
| Enter / Space | opens or presses the selected item                                                    |
| Escape        | one level back: closes the Viewer or the Finder window, or goes from Photo to Work    |
| Backspace     | the same as Escape, but goes up one folder in the Finder window                       |

- The selected item has the browser's own focus, so it has an outline, but not after
  a click or a tap. On Work its tooltip shows too.
- **Work's items**, from left to right: Coffee mug, Instax stack, USB key, APC synth, TP-7.
  In portrait, row 2 moves to the one selected.
- **APC synth and TP-7**: Enter goes in (to the LED, and to play), Left and Right go through the
  buttons, and Escape comes back out. On a knob or the volume all four arrows turn it.
- **Sequencer**: Enter on the Coffee mug plays a random sequence, as a click does, and puts a
  cursor on the grid (`SequencerKeys.tsx`). The arrows move it, past the squares that the elements cover; Enter adds
  or removes a note. Escape leaves the grid with the Sequencer still playing; the grid then
  has the mug's place among the items, and Enter goes back in. Enter on the stop square stops it, and
  selects the mug again.
- The Finder window has its own arrows (below).

### Tooltips on touch screens

Holding a finger still on one of Work's elements for 0.45 s shows its tooltip, until the next touch or for 4 s;
letting go then doesn't press the element. A tap presses it, without the tooltip. The knobs, the
volume and the TP-7's wheel don't count, as they are held to be played (`useHoldTooltips.ts`).

### Zooming in

The page can be zoomed with two fingers, up to the browser's own limit. While it is
(`navigation/pageZoom.ts`, `data-zoomed` on the document), a finger or a trackpad moves
around the zoomed page: it doesn't change Page or Step, turn the Photo sphere or swipe
Work's row 2. Taps, the Scroll cue, the knobs and the TP-7 still work. A pinch that starts
on the APC synth or the TP-7 doesn't zoom, so that they can be played with two fingers.

### Reduced motion

For visitors whose device asks for less motion ("Reduce motion" on Apple devices, "Remove
animations" on Android, "Animation effects" off on Windows). Everyone else gets the full
site. Nothing is removed; what moves is still, instant or a fade:

| Element                 | With reduced motion                                                    |
| ----------------------- | ---------------------------------------------------------------------- |
| Motif                   | stands still as a full sphere; a click still switches lines / dots     |
| Banner                  | the word fades out and in instead of closing and opening               |
| Nav                     | links don't grow on hover; the wavy line stays                         |
| Work's Enter and Exit   | instant, the Coffee mug's hiding too; scrolling fades the whole Page   |
| Work's row 2 (portrait) | the chevrons jump to the next column; swiping still follows the finger |
| About's Step 2          | the whole table fades in place, without rising rows or drawn lines     |
| Scroll cue              | doesn't bob                                                            |
| Portrait                | the characters don't change                                            |
| Scrambled letters       | none                                                                   |
| Photo                   | Enter, Exit, turns and zooms are instant; never turns on its own       |
| Finder window           | opens, closes and fills the page instantly                             |

The TP-7's wheel, meters and scrolling title still move, as they only do while the visitor
runs it, and show what it is doing.

### The Finder window

The USB key opens it on the folder "Projects". What it shows follows the URL's hash,
so Back and Forward work in it, and a Project's link opens it there once Work's Enter
has finished. An unknown hash opens nothing. Leaving Work closes it.

- **Content**: the folders and their order are in `content.ts`; each Project is a
  Markdown file in `src/projects/` (`_how-to-write.md` there explains them), and so is
  `README.txt`. A Project without text says that it isn't written yet.
- **Window**: comes out of the USB key and goes back in. Dragged by its bar, resized
  from any edge or corner. Red and yellow both close it. Green (or a double click on the
  bar) makes it fill the page and back.
- **Opening**: double click, or a tap on touch screens. The arrow goes to the folder above.
- **Icons** can be dragged anywhere. The arrangement, the view and the window's place are
  kept until the site is reloaded.
- **Right click**, or holding a finger still for 0.45 s. On an item: Open, Get Info, Copy
  Link. On empty space: Clean Up (to the nearest free cells), Sort by Name or Kind, View
  as Icons or List. In a Project it is the browser's own menu.
- **Keyboard**: arrows select, Enter or Space opens, Escape closes what is on top, Backspace goes up
  one folder (and closes what is on top of the window first).
- **Phones** (up to 600 px wide or 480 px high): a sheet over the whole screen, with
  only the red button. Holding and then dragging an icon changes the icons' order.
- **Photos** of a Project are square tiles in a grid, all the same size. Pressing one opens
  it in a second window, like macOS's Preview, at up to 85% of the browser window as on the
  Photo Page. Its arrows, or the arrow keys, go through the Project's photos.
- **Songs**: a Project can have a player with the TP-7's songs. It plays into the
  shared audio bus, so the TP-7 records it too.

### The TP-7

- **On / off**: the screen turns it on without playing, and off again, which
  stops playing and saves a Recording in progress. Play also turns it
  on, playing, and record turns it on, armed. Turned on, a track is at its start. Leaving Work turns it off.
- **Tooltip**: below the device in landscape, above it in portrait, never over it.
- **Play** plays forwards; again while playing turns the tape around. At either
  end it stops; play then starts over.
- **Stop** pauses; again goes back to the start. While recording, it ends the
  Recording.
- **Plus / minus** go to the next / previous track, around the ends.
- **Wheel**: 33⅓ turns a minute with the tape. Dragging it scrubs, playing or
  paused; letting go carries on.
- **Screen**: the track's length while at its start, otherwise the position;
  below it the track number and title, which scrolls if too long.
- **VU meters**: left and right peak level, top 36 dB, orange for the last 6.
- **Volume**: dragging the line across the VU meters up or down sets the TP-7's
  volume only, from silence to full. The meters show the track's own level, before
  the volume.
- **Record** arms the TP-7 (the LED blinks) and disarms it. Play then starts the
  Recording (the LED stays on). It takes what the Sequencer and APC synth play (not the TP-7) for 4
  Sequencer loops, or until stop or record is pressed. The
  Recording is added after the songs and selected. A hidden tab or leaving Work
  ends it early.

Portrait's row 2 scrolls by swiping an element, with a trackpad or with the
chevrons. The squares around the elements stay the Sequencer's, and dragging
the wheel of a TP-7 that is on scrubs instead.

### The Photo squares

Work and Photo share one square per photo, so that one Page turns into the other.

- Work's Exit to Photo leaves 15 squares behind, spread at random over the grid, one for
  each photo. They fly to their photo's place on the sphere, which is already turning.
- On the way back they fly to the same cells (new ones if the grid has changed), and
  Work's Enter plays as always, except that these squares are there from its start.
- They stay on screen between the Pages, also while the next one isn't Ready yet
  (`PhotoSquares.tsx`). The Viewer, if open, closes first.
- Arriving at Photo any other way, they fade in on their cells one after the other, then fly.
- Leaving Photo for any Page but Work, they fly to their cells, and then squares fill the
  window around them and settle to the next Page's background (`pageCover.ts`). A click
  on another Page meanwhile changes the colour they settle to; one on Work takes
  the squares away again until only the Photo squares are left.
- Their colours are the Sequencer's, except the cream one, which is Photo's background.
- `squareCells.ts` holds their cells and colours, `photoFlight.ts` the timing.

### The Photo sphere

- The photos are spread evenly over a sphere centred in the window. The
  sphere only sets where each goes: the photos themselves are flat, facing the
  visitor, and those further back are smaller and fainter.
- **Squares**: only the photo in Focus and those one step from it on the sphere (four to
  six) are shown. The others are their Photo squares, and turn into photos as Focus nears them. A
  square is always as large as on the Sequencer's grid, wherever it is on the sphere, and
  only grows as it turns into its photo, over 800 ms. Meanwhile the
  colour and the photo share one outline, which stretches from the square to the photo's
  shape. It fades less with depth than a
  photo (80% at the back, photos 30%), to keep its colour.
- **Scrolling** brings the next or previous photo into Focus: one notch of a mouse
  wheel is one photo, and the scroll always ends on a photo. The photos form a
  loop where each is beside the one before, and the next one always comes up from
  below. The arrow keys do the same.
- **Dragging** turns the sphere freely; it glides to a stop and stays there. The
  next scroll carries on from the photo nearest the front.
- **On its own**: the sphere turns on arrival, swaying over all three axes, about 25 s
  a turn. Any scroll, press or drag stops it, and it starts again after 2 s without
  input (the Legacy timing). It stays still while the Viewer is open.
- **On touch screens** a swipe that starts up or down scrolls, one that starts
  sideways turns the sphere, and so does any drag after holding still for 200 ms.
- **Clicking** any photo zooms it into the Viewer, at 85% of the window. The rest
  of the site stays behind it at 50% opacity. Another
  click, Escape, Enter or Space zooms it back, into Focus.
- With reduced motion, turns and zooms are instant and it never turns on its own.
- **Memory**: a photo takes 4 bytes per pixel once decoded, however small its file.
  The 15 full photos take about 340 MB, which crashed phones; the small ones take
  29 MB. The Viewer holds one full photo at a time. Each frame only moves 15 elements.
- **Adding a photo**: put the full one in `public/media/photos/`, a copy resized to
  about 480,000 pixels (600 × 800 for a 3:4 photo) with the same name in
  `public/media/photos/small/`, and add it to `content.ts`.

## 6. Content file (`content.ts`)

```
site        name ("Guillermo A. R."), footer ("Hecho con amor © 2026")
work        instax photos (3 small files), photo tooltip, mug tooltip, USB key tooltip, APC tooltip,
            TP-7 tooltip, TP-7 songs [title, file],
            projects: folders [id, name, Projects], each Project a file in src/projects/
about       step 1 text
            experience: jobs [title, company, company URL, dates, location],
                        resume link, LinkedIn link
            step 3 text
            portrait image, photo credit [label, URL]
contact     links [label, URL]: LinkedIn, Mail, GitHub
photo       photos [file name, size, description], in scroll order
```

Themes stay in CSS (`global.css`), since they are styling, not content.

## 7. Legacy bugs and what removes them

| Legacy bug                                              | Removed by                                                |
| ------------------------------------------------------- | --------------------------------------------------------- |
| Two swaps run at once on fast clicks                    | Navigation region: one Exit at a time, latest target wins |
| Banner out of sync with the Page                        | Banner region: one wanted text, one timer chain           |
| Listeners pile up on each visit to Work                 | React effect cleanups, `CanvasSketch`                     |
| New AudioContext per visit, broken Safari fallback      | Audio created once per mount, closed on unmount           |
| About skips Steps, differs per OS                       | One position on the scroll track, one stop per gesture    |
| Sticky + nested snap containers break in Safari/Firefox | Fixed layer, no scroll containers                         |
| Unknown URLs show an empty Work                         | Not Found Page                                            |
| Font flash                                              | Self-hosted fonts, `font-display: block` (Stage 1)        |

## 8. Migration plan

### Stack

React + Vite + TypeScript, installed with npm. React Router (simple
`<BrowserRouter>` mode) owns the URL; one XState machine owns what is on screen.
The sketches are drawn with the Canvas 2D API, CSS Modules ported from the Legacy CSS, fonts
self-hosted. ESLint, Prettier and Vitest (state machine tests) run on every PR.
Hosted on GitHub Pages at `www.guillermo.works`.

### Workflow

- All work lands on the `next` branch; `main` keeps serving the Legacy site
  until the Cutover.
- One pull request per stage, merged into `next`. Each PR explains every change
  in plain terms and lists what to check.
- After each stage, Guillermo checks it manually (`npm run dev`, desktop and
  iPhone) before the next stage starts. There are no automated look & feel
  comparisons.
- Each stage deletes the Legacy files it replaces.

### Stages

| #   | Stage                 | Scope                                                                                           | Status    |
| --- | --------------------- | ----------------------------------------------------------------------------------------------- | --------- |
| 1   | Scaffold              | npm project, Vite, TypeScript, fonts, lint/format/tests, per-Page HTML, CI and deploy workflows | done      |
| 2   | App shell             | Nav, Banner, Motif, Page area, state machine, Preloader, router, Not Found                      | done      |
| 3   | Contact and Not Found | Contact Page, `content.ts` started                                                              | done      |
| 4   | About                 | four Steps with scroll-snap, experience table, Portrait                                         | done      |
| 5   | Work                  | Sequencer, Instax stack, APC synth, HTTPS dev server for iPhone audio                           | done      |
| 6   | Photo                 | Carousel                                                                                        | in review |
| 7   | Cutover               | switch Pages to GitHub Actions, merge `next` into `main`, delete Legacy files                   | to do     |

### Cutover

1. Guillermo sets Settings → Pages → Source to **GitHub Actions**. The Legacy
   site stays up until the next deploy.
2. `next` is merged into `main`; the deploy workflow builds and publishes it.
3. Rollback: set the Source back to **Deploy from a branch** and revert the
   merge on `main`.

## 9. Future ideas (out of scope for the port)

- Investigate why going from About to Contact takes much longer than any other
  Navigation.
- A settings menu for the Sequencer: play / stop, BPM, scale and sound.
- Remove `DSCF3222.avif` (1.35 MB, not used anywhere) and other unused media.
