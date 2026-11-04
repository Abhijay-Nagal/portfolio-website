import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { BACKGROUND_CHOICE, LAYOUTS, type Box, type Boxes, type ItemId, type LayoutId, type Placement } from "./layout";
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
  const { layout } = useStage();
  const [all, setAll] = useState<Record<LayoutId, Boxes>>(LAYOUTS);
  const [backgrounds, setBackgrounds] = useState(BACKGROUND_CHOICE);
  const [arranging, setArranging] = useState(false);

  const value = useMemo<LayoutState>(
    () => ({
      boxes: all[layout],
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
    [all, backgrounds, arranging, layout],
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
