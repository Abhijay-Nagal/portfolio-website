import { createContext, useContext, useEffect, useState } from "react";
import {
  ARTWORK,
  baseWidth,
  ORIENTATION_OF,
  PHONE_LANDSCAPE_MAX_HEIGHT,
  type LayoutId,
  type Orientation,
} from "./layout";

export type StageSize = {
  /** Which set of object positions is showing. */
  layout: LayoutId;
  /** Which artwork is showing: phones held upright get "portrait". */
  orientation: Orientation;
  /** Screen pixels per design pixel. */
  scale: number;
  /** Stage width in design pixels. */
  width: number;
  /** Stage height in design pixels (the artwork's height). */
  height: number;
  /** How much wider (positive) or narrower (negative) the stage is than its base width. */
  extra: number;
};

/** Fill the viewport height; widen, squeeze or crop the room horizontally to fill the width. */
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
  const layout: LayoutId = vw < vh ? "phonePortrait" : isSidewaysPhone() ? "phoneLandscape" : "desktop";
  const orientation = ORIENTATION_OF[layout];
  const art = ARTWORK[orientation];
  // Very narrow windows: stop cropping or squeezing and shrink instead.
  const scale = Math.min(vh / art.height, vw / art.minWidth);
  const width = vw / scale;
  return { layout, orientation, scale, width, height: art.height, extra: width - baseWidth(orientation) };
}

/**
 * A phone held sideways: a touch screen (no mouse) whose physical screen is phone-sized.
 * Window height alone is not enough: a laptop browser at 125-150% display scaling can be
 * under 540 CSS px tall, and it must still get the desktop layout.
 */
function isSidewaysPhone() {
  const touchOnly = matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches;
  return touchOnly && Math.min(screen.width, screen.height) <= PHONE_LANDSCAPE_MAX_HEIGHT;
}

export const StageContext = createContext<StageSize>({
  layout: "desktop",
  orientation: "landscape",
  scale: 1,
  width: ARTWORK.landscape.width,
  height: ARTWORK.landscape.height,
  extra: 0,
});

export const useStage = () => useContext(StageContext);
