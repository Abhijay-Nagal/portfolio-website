import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { LAYOUTS, type Box, type ItemId, type Orientation, type Placement } from "./layout";
import { useStage } from "./useStageScale";

type LayoutState = {
  /** Positions for the composition currently showing (landscape or portrait). */
  boxes: Record<ItemId, Box>;
  /** Positions for both compositions (what "Save positions" writes). */
  all: Record<Orientation, Record<ItemId, Box>>;
  arranging: boolean;
  setArranging: (on: boolean) => void;
  move: (id: ItemId, placement: Partial<Placement>) => void;
  reset: () => void;
};

const LayoutContext = createContext<LayoutState | null>(null);

/** Live object positions. Normally fixed; arrange mode (dev only) edits them in place. */
export function LayoutProvider({ children }: { children: ReactNode }) {
  const { orientation } = useStage();
  const [all, setAll] = useState(LAYOUTS);
  const [arranging, setArranging] = useState(false);

  const value = useMemo<LayoutState>(
    () => ({
      boxes: all[orientation],
      all,
      arranging,
      setArranging,
      move: (id, placement) =>
        setAll((prev) => ({
          ...prev,
          [orientation]: { ...prev[orientation], [id]: { ...prev[orientation][id], ...placement } },
        })),
      reset: () => setAll(LAYOUTS),
    }),
    [all, arranging, orientation],
  );

  return <LayoutContext.Provider value={value}>{children}</LayoutContext.Provider>;
}

export function useLayout(): LayoutState {
  const state = useContext(LayoutContext);
  if (!state) throw new Error("useLayout must be used inside <LayoutProvider>");
  return state;
}

export const useBox = (id: ItemId) => useLayout().boxes[id];
