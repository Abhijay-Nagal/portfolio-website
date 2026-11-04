# Abhijay Nagal: Portfolio

An interactive portfolio set in a cosy room at golden hour. Visitors land on a desk scene:
my name on the wall, a live clock and calendar, a corkboard whose pinned cards will be the
site's sections, a coffee mug, a vine swaying in the breeze from the window, and a bookshelf.
Every object can be clicked, and most make a sound.

- **Domain:** abhijaynagal.com (registered on Cloudflare; hosting planned on Cloudflare Pages)
- **Repository:** https://github.com/Abhijay-Nagal/portfolio-website

## Running it

Requires Node 22 (see `.node-version`) and, only for re-processing images, Python 3 with
Pillow, NumPy and SciPy.

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # type-check + production build into dist/
npm run preview      # serve the production build
npm run clean-stickers   # re-process images from assets/layers into public/scene
```

To try it on a phone on the same Wi-Fi: `npm run dev -- --host`, then open the "Network" URL.

Dev-only pages and tools:
- `http://localhost:5173/?sounds`: the **sound lab**, with a button for every sound effect.
- The **Arrange** button (bottom-left, dev server only): drag and resize objects, then
  **Save positions** (see "Placing objects" below).

## How it is built

**Hybrid 2.5D scene.** The look comes from painted PNG "stickers" (made with ChatGPT);
everything live or interactive is code layered on top (React + TypeScript + Vite, no UI
libraries, plain CSS).

### Images: `assets/` â†’ `public/scene/`

`assets/layers/` holds the original stickers for wide screens and `assets/phone-assets/`
the set for phones held upright. **Never reference these from the site.** Run
`npm run clean-stickers` (`scripts/clean_stickers.py`) to produce the web versions in
`public/scene/` and `public/scene/phone/` as WebP. The script:

- removes the fake checkerboard/white backgrounds ChatGPT bakes into "transparent" PNGs;
- cuts out the window glass in the backgrounds (it arrives painted black, white, or as a
  fake grey checkerboard) so `scenery.png` shows through;
- crops the phone bookshelf and pinboard, which arrive on a solid black backdrop;
- turns the calendar's baked-in grey shadow into a real translucent shadow;
- crops each sticker to its contents and downsizes it (`MAX_WIDTH`) to save mobile data.

After re-processing, a sticker's **cropped** size may change. The script prints it, and the
height Ã· width ratio must match `ASPECT` in `src/scene/layout.ts`.

### Stage, layouts and phones

All positions are in **design pixels** on the background artwork: 1672Ã—941 for wide
screens, 941Ã—1672 for phones held upright. The stage always fills the screen height and is
scaled to fit (`src/scene/useStageScale.ts`).

- The room is drawn from three columns of the background (`ARTWORK` in `layout.ts`): the
  window side, a plain middle (wall + desk) that stretches or squeezes, and the shelf side
  (`src/scene/Background.tsx`). So the room fills any screen width without distortion.
- Each object has an **anchor** (`left` / `center` / `right`) so it moves with the part of
  the room it belongs to as the middle stretches.
- There are **three layouts**, each with its own positions in `DEFAULTS`:
  - `desktop`: computers, tablets held sideways.
  - `phoneLandscape`: phones held sideways (same artwork, own positions).
  - `phonePortrait`: phones held upright, with their own artwork: a window strip, a wall
    bookshelf, the name, the pinboard and the mug. The clock and calendar are left out.
- Wide screens can use one of two backgrounds (`BACKGROUNDS`): the original, or one with a
  bigger window.

### Placing objects (Arrange mode)

1. Run the dev server and tap the **"A" of the name 7 times** quickly to open Arrange mode. The panel title says which layout you are
   editing. To arrange on a real phone, run `npm run dev -- --host` and open the "Network"
   URL on a phone on the same Wi-Fi.
2. Drag, resize with the corner dot, nudge with arrow keys (Shift = 10px).
   - **Background** (wide layouts): switch between Background 1 and 2.
   - **Leaves**: hang them **outside the window** (seen through the glass) or **inside the room**,
     pick which vine (Leaves 1 old/new, 2 or 3), and set the **wind speed** and **wind strength**.
   - On a phone, **Move panel up/down** or **Hide panel** to see what is underneath.
3. **Save positions** writes the layout being shown to `src/scene/layout.saved.json`
   through a small endpoint in `vite.config.ts`, merged with what other devices saved.
   Saved values override `DEFAULTS`.
4. To make them permanent, copy them into `DEFAULTS` in `layout.ts` and reset
   `layout.saved.json` to `{}`.

### Interactions

| Object | Click | Notes |
|---|---|---|
| Coffee mug | warm glow + sip recording | steam rises from inside the rim; stronger on hover |
| Clock | swings on its nail + chime + greeting note | hands follow the visitor's local time |
| Calendar | swings on its pin + paper swish + full-date note | shows today's month, date and weekday; updates at midnight |
| Window | plays the next bird recording (cycles) | |
| Vine (leaves) | ripple travels down the vine (silent) | sways continuously in a breeze from the window; hover does nothing; when hung outside, a window click pushes it |
| Pinboard | cork tap | future home of the section cards |
| Bookshelf | wooden knock + "Books coming soon" | part of the room on wide screens, a wall shelf on upright phones; future books that open into a reader |
| Name | letters hop on hover | |

A mute button sits bottom-right (remembered per visitor). Notes always render at ~15px on
screen and slide back inside the screen edges on narrow phones.

### Sound (`src/audio/`)

- `sound.ts`: engine. Effects listed in `RECORDINGS` play files from `public/sounds/`;
  everything else is synthesized. The bird clips cycle on each click.
  `RECORDING_LEVELS` / `SYNTH_LEVELS` balance loudness (measured, roughly -21 dB short-term
  for effects and -24 dB for birds). A limiter on the master prevents clipping.
- `synths.ts`: the synthesized effects (chime, calendar flip, knock, cork, rustle, plus
  fallbacks for sip and birds), built from filtered noise and resonant tones, slightly
  randomized on every play.
- To add or replace a recording: put the original in `assets/`, copy it to
  `public/sounds/<name>.mp3`, register it in `RECORDINGS`, and set its level.

## Project layout

```
assets/            original stickers (layers/, phone-assets/) and sound recordings, never served directly
public/scene/      processed WebP stickers (generated by clean-stickers); phone/ for upright phones
public/sounds/     sound files served to the site
scripts/           clean_stickers.py
src/main.tsx       entry; /?sounds shows the sound lab
src/styles.css     all styles
src/scene/         the room: Scene, Background, layout, objects, Arrange mode
src/audio/         sound engine, synthesized effects, sound lab
vite.config.ts     React plugin + dev-only "save layout" endpoint
```

## Authorship

This project is written and owned by Abhijay Nagal, the sole author and contributor.

- Every commit is authored by Abhijay Nagal alone: no co-author trailers and no
  "generated with" lines.
- No AI assistant or tool is named or credited anywhere in this repository: not in code,
  comments, documentation, commit messages, pull requests, or the contributors list.
- Local tool settings and notes are kept out of version control (via `.git/info/exclude`)
  and must never be committed.

## Roadmap

- [ ] Pinboard cards (Software projects, Music journey, more later) that open into sections
- [ ] Books on the shelf that open into a page-flip reader
- [ ] Deploy to Cloudflare Pages and attach abhijaynagal.com
- [ ] Optional: sky that follows the visitor's time of day; lo-fi music toggle; contact note
