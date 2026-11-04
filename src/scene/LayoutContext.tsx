import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import {
  anchoredLeft,
  ARTWORK,
  BACKGROUND_CHOICE,
  DESK_LINE,
  itemHeight,
  LAYOUT_REF_WIDTH,
  LAYOUTS,
  type Box,
  type Boxes,
  type ItemId,
  type LayoutId,
  type Orientation,
  type Placement,
} from "./layout";
import { useStage, type StageSize } from "./useStageScale";

/** Gap kept between the arrangement and the right edge of a narrow phone, in design px. */
const FIT_MARGIN = 16;

/**
 * On phones narrower than the arrangement, shrink the centred objects (name, bookshelf,
 * pinboard...) together around the middle of the stage, just enough that nothing runs off
 * the right edge. Spacing and proportions stay as arranged; left-anchored objects (mug,
 * leaves) and the room itself are untouched.
 */
function fitToWidth(boxes: Boxes, width: number, extra: number, o: Orientation): Boxes {
  const centred = (Object.entries(boxes) as [ItemId, Box][]).filter(([, b]) => b.anchor === "center" && !b.hidden);
  if (!centred.length) return boxes;
  const middle = width / 2; // centred objects move with the stage's middle
  const right = Math.max(...centred.map(([, b]) => b.left + extra / 2 + b.width));
  const limit = width - FIT_MARGIN;
  if (right <= limit) return boxes;
  const k = (limit - middle) / (right - middle);

  const tops = centred.map(([id, b]) => [b.top, b.top + itemHeight(id, b, o)]);
  const midY = (Math.min(...tops.map((t) => t[0])) + Math.max(...tops.map((t) => t[1]))) / 2;

  const fitted: Boxes = { ...boxes };
  for (const [id, b] of centred) {
    const left = middle + (b.left + extra / 2 - middle) * k - extra / 2;
    fitted[id] = {
      ...b,
      left,
      top: midY + (b.top - midY) * k,
      width: b.width * k,
      ...(b.height !== undefined && { height: b.height * k }),
    };
  }
  return fitted;
}

/**
 * Wide layouts: show the arrangement exactly as it looked on the screen it was arranged on
 * (stage width `refWidth`), whatever the shape of this screen.
 * - Narrower screen: the whole arrangement shrinks together around the middle of the
 *   stage and towards the desk line, so spacing and overlaps never change and desk objects
 *   stay on the desk.
 * - Wider screen: the arrangement stays full size and centred; only objects anchored to the
 *   window (mug, leaves) stay beside it.
 * The room (window, wall, shelf) still fills the screen as before.
 */
function fitToReference(boxes: Boxes, width: number, extra: number, o: Orientation, refWidth: number): Boxes {
  const refExtra = refWidth - (width - extra);
  const cropShift = extra < 0 && ARTWORK[o].narrow === "crop" ? extra / 2 : 0;
  const k = Math.min(1, width / refWidth);
  const fitted: Boxes = {};
  for (const [id, b] of Object.entries(boxes) as [ItemId, Box][]) {
    const refLeft = anchoredLeft(b, refExtra, o); // where it was on the arranging screen
    let left: number;
    let scaled: Partial<Box> = {};
    if (k === 1) {
      left = refLeft + (b.anchor === "left" ? 0 : (width - refWidth) / 2);
    } else {
      left = width / 2 + (refLeft - refWidth / 2) * k;
      scaled = {
        top: DESK_LINE + (b.top - DESK_LINE) * k,
        width: b.width * k,
        ...(b.height !== undefined && { height: b.height * k }),
      };
    }
    // Positions are now final stage positions: anchor left, undoing the crop shift.
    fitted[id] = { ...b, ...scaled, anchor: "left", left: left - cropShift };
  }
  return fitted;
}

/** The positions to draw for a layout on this screen (unchanged while arranging). */
function displayed(boxes: Boxes, layout: LayoutId, stage: StageSize, arranging: boolean): Boxes {
  if (arranging) return boxes; // show true positions so dragging edits exactly what is saved
  if (layout === "phonePortrait") return fitToWidth(boxes, stage.width, stage.extra, stage.orientation);
  const refWidth = LAYOUT_REF_WIDTH[layout];
  return refWidth ? fitToReference(boxes, stage.width, stage.extra, stage.orientation, refWidth) : boxes;
}

type LayoutState = {
  /** Positions for the layout currently showing (desktop, phone sideways or upright). */
  boxes: Boxes;
  /** Background artwork file for the layout showing (see BACKGROUNDS). */
  background: string;
  setBackground: (file: string) => void;
  arranging: boolean;
  setArranging: (on: boolean) => void;
  move: (id: ItemId, placement: Partial<Placement>) => void;
  reset: () => void;
};

const LayoutContext = createContext<LayoutState | null>(null);

/** Live object positions. Normally fixed; arrange mode (dev only) edits them in place. */
export function LayoutProvider({ children }: { children: ReactNode }) {
  const stage = useStage();
  const { layout } = stage;
  const [all, setAll] = useState<Record<LayoutId, Boxes>>(LAYOUTS);
  const [backgrounds, setBackgrounds] = useState(BACKGROUND_CHOICE);
  const [arranging, setArranging] = useState(false);

  const value = useMemo<LayoutState>(
    () => ({
      boxes: displayed(all[layout], layout, stage, arranging),
      background: backgrounds[layout],
      setBackground: (file) => setBackgrounds((prev) => ({ ...prev, [layout]: file })),
      arranging,
      setArranging,
      move: (id, placement) =>
        setAll((prev) => {
          const box = prev[layout][id];
          return box ? { ...prev, [layout]: { ...prev[layout], [id]: { ...box, ...placement } } } : prev;
        }),
      reset: () => {
        setAll(LAYOUTS);
        setBackgrounds(BACKGROUND_CHOICE);
      },
    }),
    [all, backgrounds, arranging, layout, stage],
  );

  return <LayoutContext.Provider value={value}>{children}</LayoutContext.Provider>;
}

export function useLayout(): LayoutState {
  const state = useContext(LayoutContext);
  if (!state) throw new Error("useLayout must be used inside <LayoutProvider>");
  return state;
}

/**
 * Where an object sits in the current layout, or undefined if this layout doesn't show it
 * (not part of the layout, or removed in arrange mode).
 */
export const useBox = (id: ItemId): Box | undefined => {
  const box = useLayout().boxes[id];
  return box?.hidden ? undefined : box;
};
