import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import {
  BACKGROUND_CHOICE,
  itemHeight,
  LAYOUTS,
  type Box,
  type Boxes,
  type ItemId,
  type LayoutId,
  type Orientation,
  type Placement,
} from "./layout";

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
import { useStage } from "./useStageScale";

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
  const { layout, width, extra, orientation } = useStage();
  const [all, setAll] = useState<Record<LayoutId, Boxes>>(LAYOUTS);
  const [backgrounds, setBackgrounds] = useState(BACKGROUND_CHOICE);
  const [arranging, setArranging] = useState(false);

  const value = useMemo<LayoutState>(
    () => ({
      // While arranging, show true positions so dragging edits exactly what is saved.
      boxes: layout === "phonePortrait" && !arranging ? fitToWidth(all[layout], width, extra, orientation) : all[layout],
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
    [all, backgrounds, arranging, layout, width, extra, orientation],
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
