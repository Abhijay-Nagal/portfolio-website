import { useEffect, useRef, useState, type ReactNode } from "react";
import { play, warmUp } from "../audio/sound";
import { Background } from "./Background";
import { Calendar } from "./Calendar";
import { Clock, useNote } from "./Clock";
import { Hotspot, Note, place } from "./Hotspot";
import { ArrangeOverlay, ArrangePanel, type Selection } from "./Arrange";
import {
  backgroundOption,
  FIXED,
  nameFontSize,
  PINBOARD_FRAME,
  sticker,
  type Box,
  type Orientation,
} from "./layout";
import { LayoutProvider, useLayout } from "./LayoutContext";
import { Mug } from "./Mug";
import { SoundToggle } from "./SoundToggle";
import { StageContext, useStage, useStageSize } from "./useStageScale";
import { Vine, VINE_PUSH } from "./Vine";
import { ExamNote, ShelfBooks, TEMPORARY_DECOR_ENABLED } from "./TemporaryDecor";

const PRESS = {
  keyframes: [{ transform: "scale(1)" }, { transform: "scale(0.992)" }, { transform: "scale(1)" }],
  options: { duration: 220, easing: "ease-out" },
};

const SHUDDER = {
  keyframes: [
    { transform: "translateX(0)" },
    { transform: "translateX(-2px)" },
    { transform: "translateX(2px)" },
    { transform: "translateX(-1px)" },
    { transform: "translateX(0)" },
  ],
  options: { duration: 300, easing: "ease-out" },
};

const NAME = "Abhijay Nagal";

export function Scene() {
  const stage = useStageSize();
  return (
    <StageContext.Provider value={stage}>
      <LayoutProvider>
        <Room />
      </LayoutProvider>
    </StageContext.Provider>
  );
}

function Room() {
  const stage = useStage();
  const { orientation, scale, width, height } = stage;
  const { boxes, background, arranging, setArranging } = useLayout();
  const [selected, setSelected] = useState<Selection | null>(null);
  const onSecretTap = useSecretTaps(() => import.meta.env.DEV && setArranging(true));
  const fixed = FIXED[orientation];
  const option = backgroundOption(orientation, background);
  const windowBox = option.window ?? fixed.window;
  const sceneryBox = option.scenery ?? fixed.scenery;

  useEffect(() => {
    // Browsers only allow audio after a gesture; prepare it on the first one.
    window.addEventListener("pointerdown", warmUp, { once: true });
    return () => window.removeEventListener("pointerdown", warmUp);
  }, []);

  return (
    <main className="viewport">
      <div
        className="stage"
        style={{
          width,
          height,
          transform: `translate(-50%, -50%) scale(${scale})`,
          ["--stage-scale" as string]: scale,
        }}
      >
        {sceneryBox && (
          <img src="/scene/scenery.webp" alt="" draggable={false} className="sticker scenery" style={place(sceneryBox, stage)} />
        )}
        {/* Leaves hanging outside the window sit between the sky and the room. */}
        <Vine layer="outside" />
        <Background />

        {windowBox && <Window box={windowBox} />}
        {boxes.name && (
          <h1 className="wall-name" style={{ ...place(boxes.name, stage), fontSize: nameFontSize(boxes.name.width) }} aria-label={NAME}>
            {[...NAME].map((ch, i) => (
              // A plain space would collapse inside an inline-block letter.
              <span key={i} aria-hidden onClick={ch === "A" ? onSecretTap : undefined}>
                {ch === " " ? "\u00a0" : ch}
              </span>
            ))}
          </h1>
        )}
        <Clock />
        <Calendar />
        {boxes.bookshelf && (
          <Shelf box={boxes.bookshelf} className="bookshelf">
            <img src={sticker(orientation, "bookshelf")} alt="" draggable={false} />
          </Shelf>
        )}
        {boxes.pinboard && (
          <Hotspot box={boxes.pinboard} label="Pinboard" className="pinboard" animation={PRESS} onActivate={() => play("cork")}>
            <PinboardArt box={boxes.pinboard} orientation={orientation} />
          </Hotspot>
        )}
        {boxes.pinboard && <ExamNote board={boxes.pinboard} />}
        {fixed.shelf && <Shelf box={fixed.shelf} className="shelf" />}
        <Vine layer="inside" />
        <Mug />

        <div className="light" aria-hidden />
        {arranging && <ArrangeOverlay selected={selected} onSelect={setSelected} />}
      </div>
      <SoundToggle />
      {import.meta.env.DEV && <ArrangePanel selected={selected} onSelect={setSelected} />}
    </main>
  );
}

/**
 * The pinboard sticker. At its own proportions it is a plain image. When a layout gives it
 * its own height, it is drawn as nine pieces (CSS border-image): the corners stay as
 * painted, the frame stretches only along its length, and the cork fills the middle, so the
 * wood stays the same thickness all round at any shape.
 */
function PinboardArt({ box, orientation }: { box: Box; orientation: Orientation }) {
  const src = sticker(orientation, "pinboard");
  if (box.height === undefined) return <img src={src} alt="" draggable={false} />;
  const { slice, width } = PINBOARD_FRAME[orientation];
  const frame = (slice * box.width) / width; // same thickness as the unstretched board
  return (
    <span
      className="pinboard-art"
      style={{ borderWidth: frame, borderImage: `url(${src}) ${slice} fill / ${frame}px stretch` }}
    />
  );
}

/** Taps needed on the "A" of the name to open arrange mode (dev server only). */
const SECRET_TAPS = 7;
/** Longest pause between taps before the count starts over, in ms. */
const SECRET_TAP_GAP = 1500;

/** Returns a tap handler that calls `onUnlock` after SECRET_TAPS quick taps in a row. */
function useSecretTaps(onUnlock: () => void) {
  const taps = useRef({ count: 0, last: 0 });
  return () => {
    const now = performance.now();
    const t = taps.current;
    t.count = now - t.last > SECRET_TAP_GAP ? 1 : t.count + 1;
    t.last = now;
    if (t.count >= SECRET_TAPS) {
      t.count = 0;
      onUnlock();
    }
  };
}

/** Click the window to hear the birds outside; each click plays the next recording. */
function Window({ box }: { box: Box }) {
  return (
    <Hotspot
      box={box}
      label="Listen to the birds outside"
      className="window"
      onActivate={() => {
        play("birds");
        window.dispatchEvent(new Event(VINE_PUSH));
      }}
    />
  );
}

/** The bookshelf: built into the wide room's artwork, or a sticker on the upright phone's wall. */
function Shelf({ box, className, children }: { box: Box; className: string; children?: ReactNode }) {
  const [noteVisible, showNote] = useNote();
  return (
    <Hotspot
      box={box}
      label="Bookshelf"
      className={className}
      animation={SHUDDER}
      onActivate={() => {
        play("knock");
        showNote();
      }}
    >
      {children}
      <ShelfBooks />
      <Note text={TEMPORARY_DECOR_ENABLED ? "Harry Potter and the Bhagavad Gita" : "Books coming soon"} visible={noteVisible} />
    </Hotspot>
  );
}
