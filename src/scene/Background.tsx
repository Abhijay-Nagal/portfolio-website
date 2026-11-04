import { baseWidth, FRAMES, STAGE } from "./layout";
import { useStage } from "./useStageScale";

const SRC = "/scene/background.webp";
const OVERLAP = 8;

/**
 * The room drawn as three columns of the artwork: window side, stretchy middle, shelf side
 * (which columns depends on the orientation, see FRAMES). When the stage is wider than its
 * base, only the plain wall/desk middle stretches; when narrower, everything shifts so the
 * sides crop evenly.
 */
export function Background() {
  const { orientation, extra } = useStage();
  const frame = FRAMES[orientation];
  const leftWidth = frame.left[1] - frame.left[0];
  const rightWidth = frame.right[1] - frame.right[0];
  const shift = Math.min(extra, 0) / 2;
  const middleWidth = frame.middleWidth + Math.max(extra, 0);
  const middleLeft = shift + leftWidth;

  // The middle is drawn first and runs a few pixels under both side columns, so their
  // anti-aliased edges blend onto matching wall instead of showing a hairline seam.
  const srcPerDest = (frame.middle[1] - frame.middle[0]) / middleWidth;
  return (
    <>
      <Slice
        from={frame.middle[0] - OVERLAP * srcPerDest}
        to={frame.middle[1] + OVERLAP * srcPerDest}
        left={middleLeft - OVERLAP}
        width={middleWidth + OVERLAP * 2}
      />
      <Slice from={frame.left[0]} to={frame.left[1]} left={shift} width={leftWidth} />
      <Slice
        from={frame.right[0]}
        to={frame.right[1]}
        left={shift + baseWidth(orientation) + Math.max(extra, 0) - rightWidth}
        width={rightWidth}
      />
    </>
  );
}

/** Shows artwork columns [from, to) squeezed or stretched to `width`, placed at `left`. */
function Slice({ from, to, left, width }: { from: number; to: number; left: number; width: number }) {
  const stretch = width / (to - from);
  return (
    <div className="bg-slice" style={{ left, width, height: STAGE.height }}>
      <img
        src={SRC}
        alt=""
        draggable={false}
        style={{ left: -from * stretch, width: STAGE.width * stretch, height: STAGE.height }}
      />
    </div>
  );
}
