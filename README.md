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

### Images: `assets/layers/` → `public/scene/`

`assets/layers/` holds the original stickers. **Never reference these from the site.** Run
`npm run clean-stickers` (`scripts/clean_stickers.py`) to produce the web versions in
`public/scene/` as WebP. The script:

- removes the fake checkerboard/white backgrounds ChatGPT bakes into "transparent" PNGs;
- cuts out the window glass in `background.png` (it arrives painted black or white) so
  `scenery.png` shows through;
- turns the calendar's baked-in grey shadow into a real translucent shadow;
- crops each sticker to its contents and downsizes it (`MAX_WIDTH`) to save mobile data.

After re-processing, a sticker's **cropped** size may change. The script prints it, and the
height ÷ width ratio must match `ASPECT` in `src/scene/layout.ts`.

### Stage, layout and phones

All positions are in **design pixels** on the 1672×941 background. The stage always fills
the screen height and is scaled to fit (`src/scene/useStageScale.ts`).

- The room is drawn from three columns of the background (`FRAMES` in `layout.ts`): the
  window side, a plain middle (wall + desk) that stretches or squeezes, and the shelf side
  (`src/scene/Background.tsx`). So the room fills any screen width without distortion.
- Each object has an **anchor** (`left` / `center` / `right`) so it moves with the part of
  the room it belongs to as the middle stretches.
- There are **two compositions**: `landscape` (desktop, tablet, sideways phone) and
  `portrait` (upright phone: a narrow slice of the room, name on two lines, objects
  re-arranged). Each has its own positions in `DEFAULTS` and its own `FIXED` regions
  (scenery, window and shelf click areas).

### Placing objects (Arrange mode)

1. Run the dev server and click **Arrange**. To edit the phone layout, make the window
   taller than it is wide (the panel title says which layout you are editing).
2. Drag, resize with the corner dot, nudge with arrow keys (Shift = 10px).
3. **Save positions** writes both layouts to `src/scene/layout.saved.json` through a small
   endpoint in `vite.config.ts`. Saved values override `DEFAULTS`.
4. To make them permanent, copy them into `DEFAULTS` in `layout.ts` and reset
   `layout.saved.json` to `{}`.

### Interactions

| Object | Click | Notes |
|---|---|---|
| Coffee mug | warm glow + sip recording | steam rises from inside the rim; stronger on hover |
| Clock | swings on its nail + chime + greeting note | hands follow the visitor's local time |
| Calendar | swings on its pin + paper swish + full-date note | shows today's month, date and weekday; updates at midnight |
| Window | plays the next bird recording (cycles) | |
| Vine (leaves) | ripple travels down the vine + rustle | sways continuously in a breeze from the window; hover does nothing |
| Pinboard | cork tap | future home of the section cards |
| Bookshelf | wooden knock + "Books coming soon" | future books that open into a reader |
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
assets/            original stickers (layers/) and sound recordings, never served directly
public/scene/      processed WebP stickers (generated by clean-stickers)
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
