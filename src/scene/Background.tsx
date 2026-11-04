import { ARTWORK, artworkFor, baseWidth, sticker } from "./layout";
import { useLayout } from "./LayoutContext";
import { useStage } from "./useStageScale";

const OVERLAP = 8;

/**
 * The room drawn as three columns of the artwork: window side, stretchy middle, shelf side
 * (which columns depends on the orientation, see ARTWORK). When the stage is wider than its
 * base, only the plain wall/desk middle stretches. When narrower, the wide room crops both
 * sides evenly, while the upright-phone room squeezes the middle so the window stays.
 */
export function Background() {
  const { orientation, extra } = useStage();
  const { background } = useLayout();
  // Column splits add up to the same base width for every background of an orientation.
  const art = artworkFor(orientation, background);
  const crop = art.narrow === "crop";
  const leftWidth = art.left[1] - art.left[0];
  const rightWidth = art.right[1] - art.right[0];
  const shift = crop ? Math.min(extra, 0) / 2 : 0;
  const middleWidth = art.middleWidth + (crop ? Math.max(extra, 0) : extra);
  const middleLeft = shift + leftWidth;

  // The middle is drawn first and runs a few pixels under both side columns, so their
  // anti-aliased edges blend onto matching wall instead of showing a hairline seam.
  const srcPerDest = (art.middle[1] - art.middle[0]) / middleWidth;
  return (
    <>
      <Slice
        from={art.middle[0] - OVERLAP * srcPerDest}
        to={art.middle[1] + (rightWidth ? OVERLAP * srcPerDest : 0)}
        left={middleLeft - OVERLAP}
        width={middleWidth + OVERLAP * (rightWidth ? 2 : 1)}
      />
      <Slice from={art.left[0]} to={art.left[1]} left={shift} width={leftWidth} />
      {rightWidth > 0 && (
        <Slice
          from={art.right[0]}
          to={art.right[1]}
          left={shift + baseWidth(orientation) + middleWidth - art.middleWidth - rightWidth}
          width={rightWidth}
        />
      )}
    </>
  );
}

/** Shows artwork columns [from, to) squeezed or stretched to `width`, placed at `left`. */
function Slice({ from, to, left, width }: { from: number; to: number; left: number; width: number }) {
  const { orientation } = useStage();
  const { background } = useLayout();
  const art = ARTWORK[orientation];
  const stretch = width / (to - from);
  return (
    <div className="bg-slice" style={{ left, width, height: art.height }}>
      <img
        src={sticker(orientation, background)}
        alt=""
        draggable={false}
        style={{ left: -from * stretch, width: art.width * stretch, height: art.height }}
      />
    </div>
  );
}
