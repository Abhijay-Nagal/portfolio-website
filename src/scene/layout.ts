import saved from "./layout.saved.json";

// Scene coordinates are in "design pixels" on the 1672×941 background sticker.
//
// The stage always fills the viewport height. The room is drawn from three columns of the
// artwork: the window side, a plain middle (wall + desk) that can stretch or squeeze
// without looking distorted, and the shelf side. Every object is anchored to one of those
// (left / center / right), so it moves with the part of the room it belongs to.
//
// There are two compositions:
// - landscape (desktops, tablets, phones held sideways): the whole room, as arranged.
// - portrait (phones held upright): a narrow slice of the room, with only the edge of the
//   window and the side of the shelf showing, and the objects re-arranged to fit.
export const STAGE = { width: 1672, height: 941 } as const;

export type Orientation = "landscape" | "portrait";

type Frame = {
  /** Artwork columns [from, to) for the window side, the stretchy middle and the shelf side. */
  left: readonly [number, number];
  middle: readonly [number, number];
  right: readonly [number, number];
  /** How wide the middle is drawn when the stage is exactly baseWidth wide. */
  middleWidth: number;
  /** Narrowest stage before the whole room is scaled down instead of cropped further. */
  minWidth: number;
};

export const FRAMES: Record<Orientation, Frame> = {
  landscape: { left: [0, 420], middle: [420, 1180], right: [1180, 1672], middleWidth: 760, minWidth: 1240 },
  // The window's last pane and frame, a squeezed wall, and the side of the shelf.
  portrait: { left: [110, 290], middle: [290, 1425], right: [1425, 1480], middleWidth: 205, minWidth: 400 },
};

/** Stage width at which nothing is stretched or cropped. */
export const baseWidth = (o: Orientation) => {
  const f = FRAMES[o];
  return f.left[1] - f.left[0] + f.middleWidth + (f.right[1] - f.right[0]);
};

export type Anchor = "left" | "center" | "right";

export type Box = { left: number; top: number; width: number; height?: number; anchor: Anchor };

type FixedId = "scenery" | "window" | "shelf";

/** Fixed parts of the room (tied to the background artwork, so not movable). */
export const FIXED: Record<Orientation, Record<FixedId, Box>> = {
  landscape: {
    // Sits behind the background; only visible through the transparent window glass.
    scenery: { left: -40, top: -20, width: 1180, height: 820, anchor: "left" },
    window: { left: 0, top: 0, width: 214, height: 790, anchor: "left" },
    shelf: { left: 1440, top: 0, width: 232, height: 941, anchor: "right" },
  },
  portrait: {
    scenery: { left: -60, top: -20, width: 700, height: 820, anchor: "left" },
    window: { left: 0, top: 0, width: 110, height: 790, anchor: "left" },
    shelf: { left: 385, top: 0, width: 55, height: 941, anchor: "right" },
  },
};

/** Objects placed on the wall and desk. These can be moved in arrange mode (dev only). */
const DEFAULTS = {
  landscape: {
    name: { left: 468, top: 6, width: 511, anchor: "center" },
    clock: { left: 1200, top: 14, width: 199, anchor: "right" },
    pinboard: { left: 158, top: 94, width: 1196, anchor: "center" },
    leaves: { left: 165, top: -10, width: 269, anchor: "left" },
    calendar: { left: 1211, top: 325, width: 180, anchor: "right" },
    mug: { left: 282, top: 759, width: 185, anchor: "left" },
  },
  portrait: {
    // Name on two lines at the top, clock and calendar side by side under it, then the
    // pinboard across the full width; the vine hangs in front of the window.
    name: { left: 120, top: 34, width: 240, anchor: "center" },
    clock: { left: 140, top: 226, width: 112, anchor: "center" },
    pinboard: { left: 16, top: 400, width: 404, anchor: "center" },
    leaves: { left: -20, top: -10, width: 120, anchor: "left" },
    calendar: { left: 268, top: 232, width: 106, anchor: "center" },
    mug: { left: 150, top: 772, width: 140, anchor: "center" },
  },
} satisfies Record<Orientation, Record<string, Box>>;

export type ItemId = keyof (typeof DEFAULTS)["landscape"];

export type Placement = Pick<Box, "left" | "top" | "width">;

/** Height ÷ width of each object (so a box can be drawn from its width alone). */
export const ASPECT: Record<ItemId, number> = {
  name: 0, // text: height comes from the font size (see nameFontSize)
  clock: 1134 / 1099,
  pinboard: 852 / 1425,
  leaves: 1489 / 474,
  calendar: 1017 / 1082,
  mug: 869 / 1029,
};

export const ITEM_LABELS: Record<ItemId, string> = {
  name: "Name",
  clock: "Clock",
  pinboard: "Pinboard",
  leaves: "Leaves",
  calendar: "Calendar",
  mug: "Coffee mug",
};

// Text width per pixel of font size (Libre Caslon Text Bold, measured). In portrait the
// name is set on two lines, so its width is set by the longer word, "Abhijay".
const NAME_WIDTH_PER_PX = 7.28;
const FIRST_NAME_WIDTH_PER_PX = 4.0;
const STACKED_LINE_HEIGHT = 1.1;

export const nameFontSize = (width: number, o: Orientation) =>
  width / (o === "portrait" ? FIRST_NAME_WIDTH_PER_PX : NAME_WIDTH_PER_PX);

export function itemHeight(id: ItemId, width: number, o: Orientation) {
  if (id !== "name") return width * ASPECT[id];
  return o === "portrait" ? nameFontSize(width, o) * STACKED_LINE_HEIGHT * 2 : nameFontSize(width, o) * 1.2;
}

type Saved = Partial<Record<Orientation, Partial<Record<ItemId, Placement>>>>;

/** Defaults with any positions saved from arrange mode applied on top. */
export const LAYOUTS = Object.fromEntries(
  (Object.keys(DEFAULTS) as Orientation[]).map((o) => [
    o,
    Object.fromEntries(
      Object.entries(DEFAULTS[o]).map(([id, box]) => [id, { ...box, ...(saved as Saved)[o]?.[id as ItemId] }]),
    ),
  ]),
) as Record<Orientation, Record<ItemId, Box>>;

/** Horizontal position of a box once the stage is `extra` design pixels wider than its base. */
export function anchoredLeft(box: Box, extra: number): number {
  if (extra < 0) return box.left + extra / 2; // cropping: keep the room centred
  if (box.anchor === "center") return box.left + extra / 2;
  if (box.anchor === "right") return box.left + extra;
  return box.left;
}
