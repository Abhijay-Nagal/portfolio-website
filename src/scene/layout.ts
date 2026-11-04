import saved from "./layout.saved.json";

// Scene coordinates are in "design pixels" on the background artwork of the orientation
// showing: 1672×941 for wide screens, 941×1672 for phones held upright.
//
// The stage always fills the viewport height. The room is drawn from three columns of the
// artwork: the window side, a plain middle (wall + desk) that can stretch or squeeze
// without looking distorted, and the shelf side. Every object is anchored to one of those
// (left / center / right), so it moves with the part of the room it belongs to.
//
// There are three layouts, each with its own object positions:
// - desktop: computers, tablets and anything else that is wider than tall and not short.
// - phoneLandscape: phones held sideways. Same artwork as desktop, but the screen is
//   relatively wider, so objects get their own positions.
// - phonePortrait: phones (and tablets) held upright, with their own artwork
//   (assets/phone-assets): window strip on the left, bookshelf on the wall, no clock or calendar.

export type Orientation = "landscape" | "portrait";
export type LayoutId = "desktop" | "phoneLandscape" | "phonePortrait";

export const LAYOUT_IDS: LayoutId[] = ["desktop", "phoneLandscape", "phonePortrait"];

export const LAYOUT_NAMES: Record<LayoutId, string> = {
  desktop: "desktop",
  phoneLandscape: "phone, sideways",
  phonePortrait: "phone, upright",
};

/** Which artwork each layout is drawn with. */
export const ORIENTATION_OF: Record<LayoutId, Orientation> = {
  desktop: "landscape",
  phoneLandscape: "landscape",
  phonePortrait: "portrait",
};

/**
 * Touch-only devices whose screen's short side is at most this many CSS px are phones; held
 * sideways they get the phoneLandscape layout (see isSidewaysPhone). Computers never do.
 */
export const PHONE_LANDSCAPE_MAX_HEIGHT = 540;

type Artwork = {
  /** Folder of this orientation's stickers under public/. */
  dir: string;
  width: number;
  height: number;
  /** Artwork columns [from, to) for the window side, the stretchy middle and the shelf side. */
  left: readonly [number, number];
  middle: readonly [number, number];
  right: readonly [number, number];
  /** How wide the middle is drawn when the stage is exactly baseWidth wide. */
  middleWidth: number;
  /** Narrowest stage before the whole room is scaled down instead. */
  minWidth: number;
  /**
   * What happens when the screen is narrower than baseWidth: "crop" trims both sides
   * evenly (wide room), "squeeze" narrows the plain middle so the window always shows.
   */
  narrow: "crop" | "squeeze";
};

export const ARTWORK: Record<Orientation, Artwork> = {
  landscape: {
    dir: "/scene",
    width: 1672,
    height: 941,
    left: [0, 420],
    middle: [420, 1180],
    right: [1180, 1672],
    middleWidth: 760,
    minWidth: 1240,
    narrow: "crop",
  },
  portrait: {
    // Window strip, then plain wall and desk to the right edge (no side column).
    dir: "/scene/phone",
    width: 941,
    height: 1672,
    left: [0, 140],
    middle: [140, 941],
    right: [941, 941],
    middleWidth: 801,
    minWidth: 700,
    narrow: "squeeze",
  },
};

/** URL of a processed sticker for an orientation. */
export const sticker = (o: Orientation, name: string) => `${ARTWORK[o].dir}/${name}.webp`;

/** Stage width at which nothing is stretched or cropped. */
export const baseWidth = (o: Orientation) => {
  const a = ARTWORK[o];
  return a.left[1] - a.left[0] + a.middleWidth + (a.right[1] - a.right[0]);
};

export type Anchor = "left" | "center" | "right";

/** Leaves only: hanging outside the window (seen through the glass) or inside the room. */
export type Layer = "inside" | "outside";

export type Box = {
  left: number;
  top: number;
  width: number;
  height?: number;
  anchor: Anchor;
  /** Removed from this layout in arrange mode (see REMOVABLE). */
  hidden?: boolean;
  layer?: Layer;
  /** Leaves only: which vine sticker (see LEAVES). */
  sticker?: string;
  /** Leaves only: how fast the breeze moves them (1 = normal). */
  windSpeed?: number;
  /** Leaves only: how far the breeze moves them (1 = normal). */
  windStrength?: number;
};

type FixedId = "scenery" | "window" | "shelf";

/** Fixed parts of the room (tied to the background artwork, so not movable). */
export const FIXED: Record<Orientation, Partial<Record<FixedId, Box>>> = {
  landscape: {
    // Sits behind the background; only visible through the transparent window glass.
    scenery: { left: -40, top: -20, width: 1180, height: 820, anchor: "left" },
    window: { left: 0, top: 0, width: 214, height: 790, anchor: "left" },
    shelf: { left: 1440, top: 0, width: 232, height: 941, anchor: "right" },
  },
  portrait: {
    scenery: { left: -20, top: -20, width: 260, height: 1450, anchor: "left" },
    window: { left: 0, top: 0, width: 95, height: 1390, anchor: "left" },
  },
};

/**
 * Background artwork to choose from per layout (arrange mode, "Background"). Each option
 * can bring its own window click area and scenery box when its window is a different size,
 * and its own column split (so a wider window stays in the fixed, unstretched left column).
 */
type BackgroundOption = {
  file: string;
  label: string;
  window?: Box;
  scenery?: Box;
  columns?: Pick<Artwork, "left" | "middle" | "middleWidth">;
};

export const BACKGROUNDS: Record<Orientation, BackgroundOption[]> = {
  landscape: [
    { file: "background", label: "Background 1" },
    // Bigger window, supplied with its glass already transparent (reaches x 245, y 814;
    // the frame ends ~275).
    {
      file: "background2",
      label: "Background 2",
      window: { left: 0, top: 0, width: 290, height: 820, anchor: "left" },
      scenery: { left: -40, top: -20, width: 1180, height: 860, anchor: "left" },
    },
  ],
  portrait: [
    { file: "background", label: "Background 1" },
    // Wider window: glass reaches x 154 and y 1410, the frame ends ~190.
    {
      file: "background2",
      label: "Background 2",
      window: { left: 0, top: 0, width: 190, height: 1440, anchor: "left" },
      columns: { left: [0, 230], middle: [230, 941], middleWidth: 711 },
    },
  ],
};

/** The artwork of an orientation with a background option's column split applied. */
export const artworkFor = (o: Orientation, file: string): Artwork => ({
  ...ARTWORK[o],
  ...backgroundOption(o, file).columns,
});

export type ItemId = "name" | "clock" | "calendar" | "bookshelf" | "pinboard" | "leaves" | "mug";

/** Objects placed on the wall and desk. These can be moved in arrange mode (dev only). */
// Finalized by the owner on 2026-11-05.
const DESKTOP: Partial<Record<ItemId, Box>> = {
  name: { left: 456, top: 9, width: 502, anchor: "center" },
  clock: { left: 1188, top: 7, width: 199, anchor: "right" },
  pinboard: { left: 121, top: 99, width: 1194, anchor: "center" },
  leaves: { left: 43, top: -16, width: 279, anchor: "left", layer: "outside", windSpeed: 2, windStrength: 1.25 },
  calendar: { left: 1215, top: 297, width: 136, anchor: "right" },
  mug: { left: 223, top: 759, width: 185, anchor: "left" },
};

const DEFAULTS: Record<LayoutId, Partial<Record<ItemId, Box>>> = {
  desktop: DESKTOP,
  // Finalized by the owner on 2026-11-05 (arranged on a phone held sideways).
  phoneLandscape: {
    name: { left: 424, top: 16, width: 645, anchor: "center" },
    clock: { left: 1173, top: 5, width: 214, anchor: "right" },
    calendar: { left: 1203, top: 344, width: 162, anchor: "right" },
    pinboard: { left: -39, top: 120, width: 1572, height: 691, anchor: "center" },
    leaves: { left: 33, top: -73, width: 293, anchor: "left", layer: "outside", windSpeed: 1.95, windStrength: 1.5 },
    mug: { left: 262, top: 724, width: 210, anchor: "left" },
  },
  // Finalized by the owner on 2026-11-05 (arranged on a phone held upright). Centred
  // objects stay centred on the wall as phones get narrower.
  phonePortrait: {
    // Removed by the owner; "Put the clock/calendar back" in arrange mode restores them.
    clock: { left: 760, top: 12, width: 150, anchor: "center", hidden: true },
    calendar: { left: 720, top: 1220, width: 150, anchor: "center", hidden: true },
    name: { left: 268, top: 93, width: 574, anchor: "center" },
    bookshelf: { left: 241, top: 220, width: 636, anchor: "center" },
    pinboard: { left: 215, top: 702, width: 712, height: 641, anchor: "center" },
    leaves: { left: -28, top: -18, width: 393, anchor: "left", layer: "outside", windSpeed: 2.1, windStrength: 1.05 },
    mug: { left: 165, top: 1400, width: 186, anchor: "left" },
  },
};

/** Background chosen for each layout when nothing is saved (see BACKGROUNDS). */
const DEFAULT_BACKGROUND: Partial<Record<LayoutId, string>> = {
  phonePortrait: "background2",
};

export type Placement = Pick<
  Box,
  "left" | "top" | "width" | "height" | "hidden" | "layer" | "sticker" | "windSpeed" | "windStrength"
>;

/**
 * Objects whose height can be set separately from their width (arrange mode: the corner
 * dot then drags both). Everything else keeps its sticker's proportions.
 */
export const FREE_RESIZE: Partial<Record<LayoutId, ItemId[]>> = {
  phoneLandscape: ["pinboard"],
  phonePortrait: ["pinboard"],
};

/** Objects that can be removed from a layout in arrange mode (and put back). Phones only. */
export const REMOVABLE: Partial<Record<LayoutId, ItemId[]>> = {
  phoneLandscape: ["clock", "calendar"],
  phonePortrait: ["clock", "calendar"],
};

/**
 * The pinboard sticker's frame, for drawing it at any width and height without distorting
 * the wood: `slice` is the frame thickness in the sticker's pixels, `width` the sticker's width.
 */
export const PINBOARD_FRAME: Record<Orientation, { slice: number; width: number }> = {
  landscape: { slice: 62, width: 1425 },
  portrait: { slice: 44, width: 1100 },
};

/**
 * The vine stickers to choose from (arrange mode, "Leaves"), with each one's cropped
 * height ÷ width. The same files are in assets/layers and assets/phone-assets.
 */
export const LEAVES = [
  { file: "leaves", label: "Leaves 1 (new)", aspect: 1487 / 475 },
  { file: "leaves_old", label: "Leaves 1 (old)", aspect: 1489 / 474 },
  { file: "leaves2", label: "Leaves 2", aspect: 1503 / 544 },
  { file: "leaves3", label: "Leaves 3", aspect: 1519 / 619 },
] as const;

export const leavesOption = (file?: string) => LEAVES.find((l) => l.file === file) ?? LEAVES[0];

/** Every vine option exists in both sticker folders, so each orientation uses its own copy. */
export const leavesSrc = (o: Orientation, file?: string) => sticker(o, leavesOption(file).file);

/** Height ÷ width of each sticker (so a box can be drawn from its width alone). */
export const ASPECT: Record<Orientation, Partial<Record<ItemId, number>>> = {
  landscape: {
    clock: 1134 / 1099,
    pinboard: 852 / 1425,
    calendar: 1017 / 1082,
    mug: 869 / 1029,
  },
  portrait: {
    clock: 1134 / 1099,
    calendar: 1017 / 1082,
    bookshelf: 854 / 1375,
    pinboard: 999 / 1432,
    mug: 869 / 1029,
  },
};

export const ITEM_LABELS: Record<ItemId, string> = {
  name: "Name",
  clock: "Clock",
  calendar: "Calendar",
  bookshelf: "Bookshelf",
  pinboard: "Pinboard",
  leaves: "Leaves",
  mug: "Coffee mug",
};

// Text width per pixel of font size (Libre Caslon Text Bold with the letter spans, measured,
// including the space between the names).
const NAME_WIDTH_PER_PX = 7.586;

export const nameFontSize = (width: number) => width / NAME_WIDTH_PER_PX;

export function itemHeight(id: ItemId, box: Pick<Box, "width" | "height" | "sticker">, o: Orientation) {
  if (id === "name") return nameFontSize(box.width) * 1.2;
  if (box.height !== undefined) return box.height; // set separately (FREE_RESIZE)
  if (id === "leaves") return box.width * leavesOption(box.sticker).aspect;
  return box.width * (ASPECT[o][id] ?? 1);
}

export type Boxes = Partial<Record<ItemId, Box>>;
type Saved = Partial<
  Record<LayoutId, Partial<Record<ItemId, Placement>> & { background?: string; refWidth?: number }>
>;

/**
 * Stage width (design px) each wide layout was arranged at. Screens of another shape show
 * that same picture: narrower ones shrink the whole arrangement, wider ones centre it (see
 * fitToReference in LayoutContext.tsx). Arrange mode records it on every save; these are
 * estimates from the owner's arrangements until a save records the exact value.
 */
const REF_WIDTH: Partial<Record<LayoutId, number>> = {
  desktop: 1980,
  phoneLandscape: 2430,
};

export const LAYOUT_REF_WIDTH = Object.fromEntries(
  LAYOUT_IDS.map((l) => [l, (saved as Saved)[l]?.refWidth ?? REF_WIDTH[l]]),
) as Record<LayoutId, number | undefined>;

/** Height of the desk top in the wide room (design px): the arrangement shrinks towards it. */
export const DESK_LINE = 840;

/** Defaults with any positions saved from arrange mode applied on top. */
export const LAYOUTS = Object.fromEntries(
  LAYOUT_IDS.map((l) => [
    l,
    Object.fromEntries(
      Object.entries(DEFAULTS[l]).map(([id, box]) => [id, { ...box, ...(saved as Saved)[l]?.[id as ItemId] }]),
    ),
  ]),
) as Record<LayoutId, Boxes>;

/** Saved background choice for each layout (the first option if none, or if it no longer exists). */
export const BACKGROUND_CHOICE = Object.fromEntries(
  LAYOUT_IDS.map((l) => {
    const options = BACKGROUNDS[ORIENTATION_OF[l]];
    const chosen = (saved as Saved)[l]?.background ?? DEFAULT_BACKGROUND[l];
    return [l, options.some((o) => o.file === chosen) ? chosen : options[0].file];
  }),
) as Record<LayoutId, string>;

export const backgroundOption = (o: Orientation, file: string) =>
  BACKGROUNDS[o].find((b) => b.file === file) ?? BACKGROUNDS[o][0];

/** Horizontal position of a box once the stage is `extra` design pixels wider than its base. */
export function anchoredLeft(box: Box, extra: number, o: Orientation): number {
  if (extra < 0 && ARTWORK[o].narrow === "crop") return box.left + extra / 2; // keep the room centred
  if (box.anchor === "center") return box.left + extra / 2;
  if (box.anchor === "right") return box.left + extra;
  return box.left;
}
