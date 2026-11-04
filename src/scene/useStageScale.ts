import { createContext, useContext, useEffect, useState } from "react";
import { baseWidth, FRAMES, STAGE, type Orientation } from "./layout";

export type StageSize = {
  /** Which composition is showing: phones held upright get "portrait". */
  orientation: Orientation;
  /** Screen pixels per design pixel. */
  scale: number;
  /** Stage width in design pixels (height is always STAGE.height). */
  width: number;
  /** How much wider (positive) or narrower (negative) the stage is than its base width. */
  extra: number;
};

/** Fill the viewport height; widen or crop the room horizontally to fill the width. */
export function useStageSize(): StageSize {
  const [size, setSize] = useState(compute);

  useEffect(() => {
    // "resize" also fires when a phone rotates or its browser bars slide in and out.
    const onResize = () => setSize(compute());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return size;
}

function compute(): StageSize {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const orientation: Orientation = vw < vh ? "portrait" : "landscape";
  // Very narrow windows: stop cropping and shrink instead, so the board stays whole.
  const scale = Math.min(vh / STAGE.height, vw / FRAMES[orientation].minWidth);
  const width = vw / scale;
  return { orientation, scale, width, extra: width - baseWidth(orientation) };
}

export const StageContext = createContext<StageSize>({
  orientation: "landscape",
  scale: 1,
  width: STAGE.width,
  extra: 0,
});

export const useStage = () => useContext(StageContext);
